// ============================================================
// ORBIT 3.0 · engine3d/building/rules —— 建造合法性规则（纯逻辑）
// 职责：放置/拆除/旋转的规则判定，与渲染完全解耦。
//   放置（20.3B 第八节）：目标格由「命中面法线」算出；依附判定
//         改为「六面任一相邻实体面」（ATTACH_DIRS，含正上方），
//         因此点方块底面 -> 可在其下方放置；六向都无实体 -> NO_SUPPORT。
//         严禁用「目标格下方是否有方块」一刀切（桥梁/悬挑/屋顶）。
//   距离与遮挡（第四节）：放置 TUNING.range.place 格、拆除
//         TUNING.range.remove 格；拆除默认要求视线通畅（禁止穿墙拆）。
//   拆除：目标格必须是实体方块；不可破坏方块（def.indestructible）
//         一律不可拆；拆除后失去「下方+四侧」支撑的方块级联移除。
//   拾取用途（20.3B-02）：PICK_PURPOSE.REMOVE 下水面永远不是命中面，
//         射线穿过水面打到水面之后的实体方块（水面后的方块必须点得到）。
// 该模块不 import three，可在 Node 中直接单测。
// 所有可调参数一律取自 config/tuning.mjs 的 TUNING。
// ============================================================

import { BLOCK, isSolid, isLiquid, shapeOf, blockDef } from "../voxel/blocks.mjs";
import { TUNING } from "../config/tuning.mjs";

/** 六个面方向（放置吸附用）。 */
export const FACE_DIRS = Object.freeze([
  Object.freeze({ x: 1, y: 0, z: 0, name: "east" }),
  Object.freeze({ x: -1, y: 0, z: 0, name: "west" }),
  Object.freeze({ x: 0, y: 1, z: 0, name: "top" }),
  Object.freeze({ x: 0, y: -1, z: 0, name: "bottom" }),
  Object.freeze({ x: 0, y: 0, z: 1, name: "south" }),
  Object.freeze({ x: 0, y: 0, z: -1, name: "north" })
]);

/** 六邻偏移。 */
export const NEIGHBORS = Object.freeze([
  Object.freeze({ x: 1, y: 0, z: 0 }),
  Object.freeze({ x: -1, y: 0, z: 0 }),
  Object.freeze({ x: 0, y: 1, z: 0 }),
  Object.freeze({ x: 0, y: -1, z: 0 }),
  Object.freeze({ x: 0, y: 0, z: 1 }),
  Object.freeze({ x: 0, y: 0, z: -1 })
]);

/**
 * 支撑方向：正下方 + 四个水平方向。
 * 正上方不算支撑 —— 否则竖直柱子会互相「支撑」，
 * 拆掉底部时整根柱子不会塌落。
 * 语义拆分（20.3B）：本表只服务「级联拆除」；
 * 放置判定请用 ATTACH_DIRS / hasNeighborSupport。
 */
export const SUPPORT_DIRS = Object.freeze([
  Object.freeze({ x: 0, y: -1, z: 0 }),
  Object.freeze({ x: 1, y: 0, z: 0 }),
  Object.freeze({ x: -1, y: 0, z: 0 }),
  Object.freeze({ x: 0, y: 0, z: 1 }),
  Object.freeze({ x: 0, y: 0, z: -1 })
]);

/**
 * 依附方向（六面放置用）：包含正上方。
 * 目标格只要与任意一个实体方块六向相邻即可放置。
 */
export const ATTACH_DIRS = Object.freeze([
  Object.freeze({ x: 1, y: 0, z: 0, name: "east" }),
  Object.freeze({ x: -1, y: 0, z: 0, name: "west" }),
  Object.freeze({ x: 0, y: 1, z: 0, name: "top" }),
  Object.freeze({ x: 0, y: -1, z: 0, name: "bottom" }),
  Object.freeze({ x: 0, y: 0, z: 1, name: "south" }),
  Object.freeze({ x: 0, y: 0, z: -1, name: "north" })
]);

/** 规则层统一文案（HUD 提示用；距离/遮挡文案取自 TUNING.range.messages）。 */
export const BUILD_MESSAGES = Object.freeze({
  invalidCell: "无效目标格",
  nonIntegerCell: "坐标不是整数格",
  outOfBounds: "超出世界范围",
  blockNotBuildable: "该方块不可建造",
  occupied: "目标格已被占用",
  noSupport: "缺少支撑（需贴靠已有方块）",
  actorOccupied: "该位置被角色占据",
  emptyCell: "该格没有方块",
  liquid: "水域不可拆除",
  notSolid: "该方块不可拆除",
  /** 不可破坏方块（基岩）文案 —— Lead 需进 HUD 提示。 */
  indestructible: "基岩无法破坏",
  /** 受保护区域（基岩层）文案 —— Lead 需进 HUD 提示。 */
  protectedCell: "基岩层不可建造"
});

/**
 * 不可破坏方块的本地覆盖表（测试与特殊场景用）。
 * 基岩由 voxel/blocks.mjs 的 def.indestructible === true 标记，
 * 本表只是「显式登记」的补充通道（字段不存在时视为 false）。
 */
const INDESTRUCTIBLE_OVERRIDES = new Set();

/** 显式登记一个不可破坏方块 id（返回是否登记成功）。 */
export function registerIndestructible(blockId) {
  const id = Number(blockId);
  if (!Number.isFinite(id)) return false;
  INDESTRUCTIBLE_OVERRIDES.add(id);
  return true;
}

/** 取消不可破坏登记。 */
export function unregisterIndestructible(blockId) {
  return INDESTRUCTIBLE_OVERRIDES.delete(Number(blockId));
}

/**
 * 方块是否不可破坏（防御式：字段不存在视为 false）。
 * 判定顺序：本地覆盖表 -> def.indestructible === true。
 */
export function isIndestructibleBlock(blockId) {
  const id = Number(blockId);
  if (!Number.isFinite(id)) return false;
  if (INDESTRUCTIBLE_OVERRIDES.has(id)) return true;
  const def = blockDef(id);
  return !!(def && def.indestructible === true);
}

/**
 * 可建造方块白名单：实体、非液体、非仅预览、非原型形态、非不可破坏。
 * 实际产出：GRASS / DIRT / STONE / SAND / PLANK / SNOW /
 *          FARMLAND_DRY / FARMLAND_WET / STONE_BRICK / MOSS_ROCK
 * 排除：AIR、WATER（液体）、STONE_PATH / GRASS_SLOPE /
 *      STONE_STEPS（原型形态，仅预览）、基岩（indestructible）。
 */
export function buildableBlockIds() {
  const ids = new Set();
  for (const id of Object.values(BLOCK)) {
    if (isBuildableBlock(id)) ids.add(id);
  }
  return ids;
}

/** 单个方块 id 是否可建造。 */
export function isBuildableBlock(blockId) {
  const def = blockDef(blockId);
  if (!def) return false;
  if (!def.solid || def.liquid || def.previewOnly) return false;
  if (def.indestructible === true) return false;
  if (isIndestructibleBlock(blockId)) return false;
  const shape = shapeOf(blockId);
  if (shape && shape.prototype) return false;
  return true;
}

/** 由命中面推出放置目标格（面法线方向的一格）。 */
export function targetCellFromHit(hit) {
  if (!hit || !hit.block) return null;
  const face = hit.face || (hit.nx !== undefined ? { x: hit.nx, y: hit.ny, z: hit.nz } : null);
  if (!face) return null;
  return { x: hit.block.x + face.x, y: hit.block.y + face.y, z: hit.block.z + face.z };
}

/**
 * 旧语义「支撑」：正下方或四侧任意一个实体即可（级联拆除使用）。
 * @param {object} world
 * @param {number} x @param {number} y @param {number} z
 * @param {Set<string>} [ignore] "x,y,z" 形式的忽略集合
 */
export function hasSupport(world, x, y, z, ignore = null) {
  for (const n of SUPPORT_DIRS) {
    const id = world.get(x + n.x, y + n.y, z + n.z);
    if (ignore && ignore.has(`${x + n.x},${y + n.y},${z + n.z}`)) continue;
    if (isSolid(id)) return true;
  }
  return false;
}

/**
 * 六面依附判定（放置用）：目标格与任意实体方块六向相邻即可。
 * 点方块底面 -> 目标格在下方 -> 与该方块相邻 -> 允许放置。
 * 六向都没有实体 -> 虚空放置，必须拒绝。
 * @param {object} world
 * @param {number} x @param {number} y @param {number} z
 * @param {Set<string>} [ignore] "x,y,z" 形式的忽略集合
 */
export function hasNeighborSupport(world, x, y, z, ignore = null) {
  for (const n of ATTACH_DIRS) {
    const id = world.get(x + n.x, y + n.y, z + n.z);
    if (ignore && ignore.has(`${x + n.x},${y + n.y},${z + n.z}`)) continue;
    if (isSolid(id)) return true;
  }
  return false;
}

// ------------------------------------------------------------
// 距离与遮挡（第四节）
// ------------------------------------------------------------

/** 格的中心点坐标。 */
export function cellCenter(cell) {
  return { x: cell.x + 0.5, y: cell.y + 0.5, z: cell.z + 0.5 };
}

/**
 * 角色位置到格中心的距离：hypot(水平距离, 垂直距离 × 垂直权重)。
 * @param {{x:number,y:number,z:number}} origin 角色脚底位置
 * @param {{x:number,y:number,z:number}} cell 目标格
 * @param {number} [verticalWeight] 垂直权重（TUNING.range.verticalWeight）
 * @returns {number} 距离（格）；参数非法时返回 Infinity
 */
export function distanceToCell(origin, cell, verticalWeight = TUNING.range.verticalWeight) {
  if (!origin || !cell) return Infinity;
  if (!Number.isFinite(origin.x) || !Number.isFinite(origin.y) || !Number.isFinite(origin.z)) {
    return Infinity;
  }
  const c = cellCenter(cell);
  const weight = Number.isFinite(verticalWeight) ? verticalWeight : 1;
  const dx = c.x - origin.x;
  const dy = (c.y - origin.y) * weight;
  const dz = c.z - origin.z;
  return Math.hypot(dx, dy, dz);
}

/**
 * 目标格是否在可达范围内（<= maxDistance 为可达）。
 * @param {{x:number,y:number,z:number}} origin
 * @param {{x:number,y:number,z:number}} cell
 * @param {number} maxDistance 最大距离（格）；Infinity 表示不限
 * @param {number} [verticalWeight]
 */
export function withinReach(origin, cell, maxDistance, verticalWeight = TUNING.range.verticalWeight) {
  if (!Number.isFinite(maxDistance)) return true;
  return distanceToCell(origin, cell, verticalWeight) <= maxDistance;
}

// ------------------------------------------------------------
// 拾取用途与命中体一致性（20.3B-02）
// ------------------------------------------------------------

/**
 * 拾取用途：决定「射线是否把水体当作命中面」。
 *
 * 背景（bug：「有时能拆、有时不能拆」）：
 *   拆除取样时如果把水体当作命中面，水会先被射线命中，
 *   水面后的方块根本点不到（玩家看到的却是「这块怎么拆不动」）。
 *   因此规则层把「用途」显式化：REMOVE 用途下水面**永远不是**命中面。
 *
 * - PLACE：水面是合法命中面（可以在水面上方 / 水边放置方块）。
 * - REMOVE：水面不是命中面（拆除永远取样水面之后的实体方块）。
 */
export const PICK_PURPOSE = Object.freeze({
  PLACE: "place",
  REMOVE: "remove"
});

/** 某用途下是否把水体当作命中面。 */
export function hitLiquidForPurpose(purpose) {
  return purpose !== PICK_PURPOSE.REMOVE;
}

/**
 * 工具名 -> 拾取用途（建造工具名与拾取用途解耦，字符串兼容）。
 * @param {string} tool "place" | "remove" | "rotate"
 * @returns {string} PICK_PURPOSE 之一
 */
export function pickPurposeForTool(tool) {
  return tool === "remove" ? PICK_PURPOSE.REMOVE : PICK_PURPOSE.PLACE;
}

/**
 * 解析拾取射线选项（用途 + 显式覆盖）。
 * 优先级：REMOVE 用途 > 显式 hitLiquid > 用途默认。
 * 也就是说「拆除取样永远不把水当命中面」这条规则在规则层是强制的，
 * 调用方无法用 hitLiquid=true 把它改回去（水面后的方块必须点得到）。
 * @param {string} [purpose] PICK_PURPOSE 之一
 * @param {object} [opts]
 * @param {boolean|null} [opts.hitLiquid] 显式覆盖（null = 按用途决定；REMOVE 用途下无效）
 * @param {Set<string>|null} [opts.ignore] 忽略格集合
 * @param {number} [opts.maxDistance]
 */
export function pickRayOptions(purpose = PICK_PURPOSE.PLACE, {
  hitLiquid = null, ignore = null, maxDistance = 60
} = {}) {
  const liquid = purpose === PICK_PURPOSE.REMOVE
    ? false
    : (hitLiquid === null ? hitLiquidForPurpose(purpose) : !!hitLiquid);
  return {
    purpose,
    hitLiquid: liquid,
    ignore,
    maxDistance
  };
}

/**
 * 体素 DDA 遍历：按进入顺序返回格子列表，命中第一个实体格即停止。
 * 每项 {x,y,z,nx,ny,nz,t,blockId,solid}（nx/ny/nz = 命中面法线）。
 */
export function raycastCells(world, origin, direction, maxDistance, {
  hitLiquid = false, ignore = null, limit = 256
} = {}) {
  const cells = [];
  const len = Math.hypot(direction.x, direction.y, direction.z) || 1;
  const dx = direction.x / len, dy = direction.y / len, dz = direction.z / len;
  let x = Math.floor(origin.x), y = Math.floor(origin.y), z = Math.floor(origin.z);
  const stepX = dx > 0 ? 1 : -1, stepY = dy > 0 ? 1 : -1, stepZ = dz > 0 ? 1 : -1;
  const tDeltaX = dx !== 0 ? Math.abs(1 / dx) : Infinity;
  const tDeltaY = dy !== 0 ? Math.abs(1 / dy) : Infinity;
  const tDeltaZ = dz !== 0 ? Math.abs(1 / dz) : Infinity;
  const fracX = origin.x - x, fracY = origin.y - y, fracZ = origin.z - z;
  let tMaxX = dx !== 0 ? (dx > 0 ? 1 - fracX : fracX) * tDeltaX : Infinity;
  let tMaxY = dy !== 0 ? (dy > 0 ? 1 - fracY : fracY) * tDeltaY : Infinity;
  let tMaxZ = dz !== 0 ? (dz > 0 ? 1 - fracZ : fracZ) * tDeltaZ : Infinity;
  let nx = 0, ny = 0, nz = 0, t = 0;
  for (let i = 0; i < limit; i += 1) {
    const id = world.get(x, y, z);
    const ignored = ignore ? ignore.has(`${x},${y},${z}`) : false;
    const solid = !ignored && id !== BLOCK.AIR && (isSolid(id) || (hitLiquid && isLiquid(id)));
    cells.push({ x, y, z, nx, ny, nz, t, blockId: id, solid });
    if (solid) return cells;
    if (tMaxX < tMaxY && tMaxX < tMaxZ) {
      x += stepX; t = tMaxX; tMaxX += tDeltaX; nx = -stepX; ny = 0; nz = 0;
    } else if (tMaxY < tMaxZ) {
      y += stepY; t = tMaxY; tMaxY += tDeltaY; nx = 0; ny = -stepY; nz = 0;
    } else {
      z += stepZ; t = tMaxZ; tMaxZ += tDeltaZ; nx = 0; ny = 0; nz = -stepZ;
    }
    if (t > maxDistance) break;
  }
  return cells;
}

/**
 * 带忽略集合的体素射线检测（纯 DDA；从 picker.mjs 迁到此处，
 * 使规则层可在 Node 中单测而不必 import three）。
 * @param {Set<string>} [ignore] "x,y,z" 形式的待忽略格集合
 * @returns {null|{x:number,y:number,z:number,nx:number,ny:number,nz:number,distance:number,blockId:number}}
 */
export function raycastIgnore(world, origin, direction, maxDistance, {
  hitLiquid = false, ignore = null
} = {}) {
  const cells = raycastCells(world, origin, direction, maxDistance, { hitLiquid, ignore });
  const hit = cells.find((c) => c.solid);
  if (!hit) return null;
  return {
    x: hit.x, y: hit.y, z: hit.z,
    nx: hit.nx, ny: hit.ny, nz: hit.nz,
    distance: hit.t,
    blockId: hit.blockId
  };
}

/**
 * 按「用途」取样命中格（纯 DDA；不依赖 three，可在 Node 中单测）。
 *
 * 这是拆除取样的唯一口径：purpose = PICK_PURPOSE.REMOVE 时
 * 水面永远不会被命中，射线会穿过水面打到水面之后的实体方块。
 *
 * @param {object} world
 * @param {{x:number,y:number,z:number}} origin 射线起点
 * @param {{x:number,y:number,z:number}} direction 射线方向（无需归一化）
 * @param {object} [opts]
 * @param {string} [opts.purpose] PICK_PURPOSE 之一（默认 PLACE）
 * @param {boolean|null} [opts.hitLiquid] 显式覆盖水体命中语义
 * @param {Set<string>|null} [opts.ignore] 忽略格集合
 * @param {number} [opts.maxDistance] 最大距离（默认 60）
 * @returns {null|{x:number,y:number,z:number,blockId:number,face:{x:number,y:number,z:number},distance:number}}
 */
export function pickCell(world, origin, direction, {
  purpose = PICK_PURPOSE.PLACE, hitLiquid = null, ignore = null, maxDistance = 60
} = {}) {
  if (!world || !origin || !direction) return null;
  const opts = pickRayOptions(purpose, { hitLiquid, ignore, maxDistance });
  const hit = raycastIgnore(world, origin, direction, opts.maxDistance, {
    hitLiquid: opts.hitLiquid,
    ignore: opts.ignore
  });
  if (!hit) return null;
  return {
    x: hit.x, y: hit.y, z: hit.z,
    blockId: hit.blockId,
    face: { x: hit.nx, y: hit.ny, z: hit.nz },
    distance: hit.distance
  };
}

/**
 * 目标格内「离视线起点最近的那个点」（把射线终点钳制在目标格 AABB 内）。
 * 目的：避免射线瞄准格中心时先擦过目标格自己的棱角，把相邻格误判成遮挡。
 * @param {{x:number,y:number,z:number}} cell
 * @param {number} ox @param {number} oy @param {number} oz 视线起点
 */
export function nearestVisiblePoint(cell, ox, oy, oz) {
  const e = 1e-4;                       // 内缩一点，确保终点严格落在目标格内部
  const minX = cell.x + e, maxX = cell.x + 1 - e;
  const minY = cell.y + e, maxY = cell.y + 1 - e;
  const minZ = cell.z + e, maxZ = cell.z + 1 - e;
  return {
    x: Math.min(Math.max(ox, minX), maxX),
    y: Math.min(Math.max(oy, minY), maxY),
    z: Math.min(Math.max(oz, minZ), maxZ)
  };
}

/**
 * 视线遮挡判定：从角色的「眼睛高度」射向**目标格内离角色最近的那个点**，
 * 若在抵达目标格之前先撞上实体方块 -> 被遮挡。
 * 距离用「角色位置」而不是相机位置（禁止拆相机看得见但角色够不到的方块）。
 *
 * 20.3B-01 修复（假阳性）：
 *   角色站在 1 格高的方块 / 台阶 / 矮墙上时，脚底那一列的实体方块
 *   （自己脚下的支撑块、头顶的块）会先被射线命中 -> 身边所有地面方块
 *   都被误判成 OCCLUDED -> 长按拆除永远点不动（「有时能拆有时不能拆」）。
 *   修法：
 *   ① 忽略「与角色同一竖直列（x 与 z 都相同）」的格 —— 角色自己所在列
 *      的方块永远不算遮挡（不同列的墙依旧算遮挡，不影响穿墙保护）。
 *   ② 视线终点用目标格的最近可见点（钳制在目标格 AABB 内），避免瞄准
 *      格中心时把目标格自己的棱角算作遮挡。
 *
 * @param {object} world
 * @param {{x:number,y:number,z:number}} origin 角色脚底位置
 * @param {{x:number,y:number,z:number}} cell 目标格
 * @param {object} [opts]
 * @param {number} [opts.maxDistance] 超出则不判遮挡（交给距离规则）
 * @param {number} [opts.eyeHeight] 眼高，默认取 TUNING.camera.follow.targetHeight
 * @param {boolean} [opts.ignoreColumn] 是否忽略角色所在竖直列，默认 true
 * @returns {boolean} true = 被遮挡
 */
export function isOccluded(world, origin, cell, {
  maxDistance, eyeHeight, ignoreColumn = true
} = {}) {
  if (!world || !origin || !cell) return false;
  const eye = Number.isFinite(eyeHeight)
    ? eyeHeight
    : (Number.isFinite(TUNING.camera?.follow?.targetHeight) ? TUNING.camera.follow.targetHeight : 1.55);
  const ox = origin.x;
  const oy = origin.y + eye;
  const oz = origin.z;
  // 终点：目标格内离角色最近的那个点（钳制在 AABB 内）
  const end = nearestVisiblePoint(cell, ox, oy, oz);
  let dx = end.x - ox;
  let dy = end.y - oy;
  let dz = end.z - oz;
  const dist = Math.hypot(dx, dy, dz);
  if (!(dist > 1e-6)) return false;
  if (Number.isFinite(maxDistance) && dist > maxDistance) return false;
  const len = dist || 1;
  dx /= len; dy /= len; dz /= len;
  // 角色所在竖直列（x、z 都相同）：这些格永远不算遮挡
  const columnX = Math.floor(ox);
  const columnZ = Math.floor(oz);
  const cells = raycastCells(world, { x: ox, y: oy, z: oz }, { x: dx, y: dy, z: dz }, dist + 1e-3, { limit: 256 });
  for (let i = 0; i < cells.length; i += 1) {
    const c2 = cells[i];
    if (i === 0) continue;                       // 起点所在格不算遮挡（角色可能贴在墙里）
    if (c2.x === cell.x && c2.y === cell.y && c2.z === cell.z) return false;  // 先抵达目标格 -> 可见
    if (ignoreColumn && c2.x === columnX && c2.z === columnZ) continue;       // 自己所在列 -> 不算遮挡
    if (c2.solid) return true;                  // 先撞上实体 -> 遮挡
  }
  return false;
}

// ------------------------------------------------------------
// 放置 / 拆除
// ------------------------------------------------------------

/** 基岩层厚度（保护层高度）；目标格低于该值不可建造。 */
export function bedrockLayerThickness() {
  return Number.isFinite(TUNING.bedrock?.layerThickness) ? TUNING.bedrock.layerThickness : 0;
}

/**
 * 放置合法性判定。
 *
 * @param {object} world
 * @param {{x:number,y:number,z:number}} cell 目标格（整数格）
 * @param {number} blockId 待放置方块 id
 * @param {object} [opts]
 * @param {Array} [opts.actors] 占位检测用的角色控制器数组
 * @param {{x:number,y:number,z:number}} [opts.origin] 角色脚底位置（给了才做距离/视线判定）
 * @param {number} [opts.maxDistance] 最大距离，默认 TUNING.range.place
 * @param {boolean} [opts.requireLineOfSight] 是否要求视线通畅，默认 TUNING.range.requireLineOfSightForPlace
 * @param {number} [opts.verticalWeight] 垂直权重，默认 TUNING.range.verticalWeight
 * @param {Set<string>} [opts.ignore] 忽略格集合（依附判定用）
 * @returns {{ok:boolean, reason?:string, code?:string}}
 */
export function canPlace(world, cell, blockId, opts = {}) {
  if (!cell) return { ok: false, reason: BUILD_MESSAGES.invalidCell, code: "INVALID" };
  if (!isBuildableBlock(blockId)) {
    return { ok: false, reason: BUILD_MESSAGES.blockNotBuildable, code: "BLOCK_NOT_BUILDABLE" };
  }
  const { x, y, z } = cell;
  if (!Number.isInteger(x) || !Number.isInteger(y) || !Number.isInteger(z)) {
    return { ok: false, reason: BUILD_MESSAGES.nonIntegerCell, code: "INVALID" };
  }
  if (!world.inBounds(x, y, z)) {
    return { ok: false, reason: BUILD_MESSAGES.outOfBounds, code: "OUT_OF_BOUNDS" };
  }
  // 基岩层（受保护区域）不可建造 / 不可替换
  if (y < bedrockLayerThickness()) {
    return { ok: false, reason: BUILD_MESSAGES.protectedCell, code: "PROTECTED" };
  }
  const current = world.get(x, y, z);
  if (current !== 0) {
    if (isIndestructibleBlock(current)) {
      return { ok: false, reason: BUILD_MESSAGES.protectedCell, code: "PROTECTED" };
    }
    return { ok: false, reason: BUILD_MESSAGES.occupied, code: "OCCUPIED" };
  }
  // 距离（角色位置 -> 目标格中心）
  const origin = opts.origin || null;
  const verticalWeight = Number.isFinite(opts.verticalWeight)
    ? opts.verticalWeight : TUNING.range.verticalWeight;
  const maxDistance = Number.isFinite(opts.maxDistance) ? opts.maxDistance : TUNING.range.place;
  if (origin && !withinReach(origin, cell, maxDistance, verticalWeight)) {
    return { ok: false, reason: TUNING.range.messages.placeTooFar, code: "OUT_OF_REACH" };
  }
  // 视线（放置默认不要求）
  const requireLineOfSight = opts.requireLineOfSight === undefined
    ? TUNING.range.requireLineOfSightForPlace : !!opts.requireLineOfSight;
  if (origin && requireLineOfSight && isOccluded(world, origin, cell, { maxDistance })) {
    return { ok: false, reason: TUNING.range.messages.occluded, code: "OCCLUDED" };
  }
  // 六面依附：目标格与任意实体方块相邻即可（虚空放置被拒）
  if (!hasNeighborSupport(world, x, y, z, opts.ignore || null)) {
    return { ok: false, reason: BUILD_MESSAGES.noSupport, code: "NO_SUPPORT" };
  }
  // 角色占位
  if (TUNING.placement.blockActorOverlap !== false) {
    const actors = opts.actors || [];
    for (const actor of actors) {
      if (actorOverlapsCell(actor, x, y, z)) {
        return { ok: false, reason: BUILD_MESSAGES.actorOccupied, code: "ACTOR_OCCUPIED" };
      }
    }
  }
  return { ok: true };
}

/**
 * 形态是否只是「原型形态」（半高板 / 楔形 / 台阶：尚未做碰撞适配，
 * 因此 def.solid=false）。这类方块并非「不可拆」—— 它们只是还没接入
 * 物理系统；玩家若在世界里看到它们，应当允许拆掉。
 */
export function isPrototypeShape(blockId) {
  const shape = shapeOf(blockId);
  return !!(shape && shape.prototype);
}

/**
 * 拆除合法性判定（水体与空格不可拆；不可破坏方块不可拆；
 * 距离与遮挡用「角色位置」判定）。
 *
 * @param {object} world
 * @param {{x:number,y:number,z:number}} cell 目标格
 * @param {object} [opts]
 * @param {{x:number,y:number,z:number}} [opts.origin] 角色脚底位置
 * @param {number} [opts.maxDistance] 最大距离，默认 TUNING.range.remove
 * @param {boolean} [opts.requireLineOfSight] 是否要求视线通畅，默认 TUNING.range.requireLineOfSightForRemove
 * @param {number} [opts.verticalWeight] 垂直权重，默认 TUNING.range.verticalWeight
 * @returns {{ok:boolean, reason?:string, code?:string}}
 */
export function canRemove(world, cell, opts = {}) {
  if (!cell) return { ok: false, reason: BUILD_MESSAGES.invalidCell, code: "INVALID" };
  const { x, y, z } = cell;
  if (!Number.isInteger(x) || !Number.isInteger(y) || !Number.isInteger(z)) {
    return { ok: false, reason: BUILD_MESSAGES.nonIntegerCell, code: "INVALID" };
  }
  if (!world.inBounds(x, y, z)) {
    return { ok: false, reason: BUILD_MESSAGES.outOfBounds, code: "OUT_OF_BOUNDS" };
  }
  const current = world.get(x, y, z);
  if (current === 0) return { ok: false, reason: BUILD_MESSAGES.emptyCell, code: "EMPTY" };
  if (isLiquid(current)) return { ok: false, reason: BUILD_MESSAGES.liquid, code: "LIQUID" };
  // 非实体方块：只有「原型形态」（石板路/草坡/石阶）允许拆 ——
  // 它们 solid=false 只是因为尚未做碰撞适配，不等于不可拆。
  if (!isSolid(current) && !isPrototypeShape(current)) {
    return { ok: false, reason: BUILD_MESSAGES.notSolid, code: "NOT_SOLID" };
  }
  if (isIndestructibleBlock(current)) {
    return { ok: false, reason: BUILD_MESSAGES.indestructible, code: "INDESTRUCTIBLE" };
  }
  const origin = opts.origin || null;
  const verticalWeight = Number.isFinite(opts.verticalWeight)
    ? opts.verticalWeight : TUNING.range.verticalWeight;
  const maxDistance = Number.isFinite(opts.maxDistance) ? opts.maxDistance : TUNING.range.remove;
  if (origin && !withinReach(origin, cell, maxDistance, verticalWeight)) {
    return { ok: false, reason: TUNING.range.messages.removeTooFar, code: "OUT_OF_REACH" };
  }
  const requireLineOfSight = opts.requireLineOfSight === undefined
    ? TUNING.range.requireLineOfSightForRemove : !!opts.requireLineOfSight;
  if (origin && requireLineOfSight && isOccluded(world, origin, cell, { maxDistance })) {
    return { ok: false, reason: TUNING.range.messages.occluded, code: "OCCLUDED" };
  }
  return { ok: true };
}

/**
 * 级联拆除：拆除目标格后，扫描受影响的支撑链，把失去全部支撑的
 * 方块一并移除（避免悬空）。返回需要一并移除的格子列表
 * （含目标格自身，按高度由低到高排序）。
 *
 * 语义（20.3B）：支撑判定沿用旧语义（正下方 + 四侧，SUPPORT_DIRS）；
 * 不可破坏方块（基岩）既不会被连带清掉，也不会被当作「可拆对象」。
 *
 * @param {object} world
 * @param {{x:number,y:number,z:number}} cell 目标格
 * @param {number} [limit] 上限，默认 TUNING.demolition.cascadeLimit
 */
export function cascadeRemoval(world, cell, limit = TUNING.demolition.cascadeLimit) {
  const targetId = world.get(cell.x, cell.y, cell.z);
  if (isIndestructibleBlock(targetId)) return [];   // 基岩不可拆，也不做级联
  const removed = new Map();
  removed.set(`${cell.x},${cell.y},${cell.z}`, { x: cell.x, y: cell.y, z: cell.z });
  let changed = true;
  while (changed && removed.size < limit) {
    changed = false;
    // 收集被移除格四周的候选方块
    const candidates = new Map();
    for (const cur of removed.values()) {
      for (const n of NEIGHBORS) {
        const nx = cur.x + n.x, ny = cur.y + n.y, nz = cur.z + n.z;
        const key = `${nx},${ny},${nz}`;
        if (removed.has(key)) continue;
        if (!world.inBounds(nx, ny, nz)) continue;
        const id = world.get(nx, ny, nz);
        if (id === 0 || !isSolid(id)) continue;
        if (isIndestructibleBlock(id)) continue;     // 基岩不被连带清掉
        candidates.set(key, { x: nx, y: ny, z: nz });
      }
    }
    for (const [key, cand] of candidates) {
      // 还在原地的支撑（正下方 + 四侧）全部消失 -> 该方块失去支撑
      let supported = false;
      for (const d of SUPPORT_DIRS) {
        const sx = cand.x + d.x, sy = cand.y + d.y, sz = cand.z + d.z;
        if (removed.has(`${sx},${sy},${sz}`)) continue;
        if (isSolid(world.get(sx, sy, sz))) { supported = true; break; }
      }
      if (!supported) {
        removed.set(key, cand);
        changed = true;
      }
    }
  }
  const list = [...removed.values()];
  list.sort((a, b) => (a.y - b.y) || (a.x - b.x) || (a.z - b.z));
  return list;
}

/** 角色 AABB 覆盖到的格子集合（由下至上展开）。 */
export function actorCells(actor) {
  const cells = [];
  if (!actor || !actor.body) return cells;
  const { position, halfWidth, height } = actor.body;
  const x0 = Math.floor(position.x - halfWidth);
  const x1 = Math.floor(position.x + halfWidth);
  const z0 = Math.floor(position.z - halfWidth);
  const z1 = Math.floor(position.z + halfWidth);
  const y0 = Math.floor(position.y + 0.05);
  const y1 = Math.floor(position.y + height - 0.05);
  for (let x = x0; x <= x1; x += 1) {
    for (let z = z0; z <= z1; z += 1) {
      for (let y = y0; y <= y1; y += 1) cells.push({ x, y, z });
    }
  }
  return cells;
}

/**
 * 角色 AABB 与格子的重叠判定（建造占位检测）。
 */
export function actorOverlapsCell(actor, x, y, z) {
  if (!actor || !actor.body) return false;
  const { position, halfWidth, height } = actor.body;
  if (position.x + halfWidth <= x || position.x - halfWidth >= x + 1) return false;
  if (position.z + halfWidth <= z || position.z - halfWidth >= z + 1) return false;
  if (position.y + height <= y || position.y >= y + 1) return false;
  return true;
}
