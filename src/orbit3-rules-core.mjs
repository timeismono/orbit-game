// ============================================================
// ORBIT 3.0 · orbit3-rules-core —— 共享建造规则核心（单一实现）
// ------------------------------------------------------------
// 定位：客户端（src/engine3d/building/rules.mjs）与服务端
// （src/orbit3-rules.mjs）**共同 import** 的纯逻辑规则内核。
// 目的：消灭「两套建造规则引擎」造成的分叉（规格 §08）。
//
// 硬性约束：
//   · 无 three 依赖、无浏览器 API（window/document/navigator）、
//     无 D1 依赖 —— 客户端引擎、Node 单测、Cloudflare Worker
//     都能直接跑同一份代码。
//   · 所有可调参数一律取自 src/engine3d/config/tuning.mjs 的 TUNING，
//     禁止硬编码（放置 5 / 拆除 4 / 交互 2 / 垂直权重 / 视线要求 /
//     拆除耗时表全部集中在 TUNING）。
//   · 世界真值通过**最小视图接口**获取：
//       { get(x, y, z) -> blockId, inBounds(x, y, z) -> boolean }
//     客户端传 VoxelWorld，服务端传 chunk 视图。
//
// 判定顺序（放置 / 拆除）两端完全一致，是跨实现一致性的基础：
//   放置：可建白名单 -> 整数格 -> 界内 -> 受保护层 -> 目标占用
//         -> 距离 -> 视线 -> 六面依附支撑 -> 角色占位
//   拆除：整数格 -> 界内 -> 受保护层 -> 空 -> 水 -> 非实体
//         -> 不可破坏 -> 距离 -> 视线
// 返回码是**中性码**（NEUTRAL_CODES），两端各自映射成自己的
// 错误码（客户端 code / 服务端 ORBIT3_CODES），映射关系见
// src/orbit3-rules.mjs 的 NEUTRAL_TO_SERVER_CODE。
// ============================================================

import { BLOCK, blockDef, isSolid, isLiquid, shapeOf } from "./engine3d/voxel/blocks.mjs";
import { TUNING } from "./engine3d/config/tuning.mjs";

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
 * 支撑方向：正下方 + 四个水平方向（**级联拆除**用）。
 * 正上方不算支撑 —— 否则竖直柱子会互相「支撑」，拆底部时整根柱子不塌。
 */
export const SUPPORT_DIRS = Object.freeze([
  Object.freeze({ x: 0, y: -1, z: 0 }),
  Object.freeze({ x: 1, y: 0, z: 0 }),
  Object.freeze({ x: -1, y: 0, z: 0 }),
  Object.freeze({ x: 0, y: 0, z: 1 }),
  Object.freeze({ x: 0, y: 0, z: -1 })
]);

/**
 * 依附方向（**放置**用）：六面，含正上方。
 * 目标格只要与任意一个实体方块六向相邻即可放置；
 * 六向都没有实体 -> 虚空放置，必须拒绝（NO_SUPPORT）。
 */
export const ATTACH_DIRS = Object.freeze([
  Object.freeze({ x: 1, y: 0, z: 0, name: "east" }),
  Object.freeze({ x: -1, y: 0, z: 0, name: "west" }),
  Object.freeze({ x: 0, y: 1, z: 0, name: "top" }),
  Object.freeze({ x: 0, y: -1, z: 0, name: "bottom" }),
  Object.freeze({ x: 0, y: 0, z: 1, name: "south" }),
  Object.freeze({ x: 0, y: 0, z: -1, name: "north" })
]);

/** 规则层统一文案（客户端 HUD 直接展示；服务端另有自己的措辞）。 */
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
  /** 不可破坏方块（基岩）文案。 */
  indestructible: "基岩无法破坏",
  /** 受保护区域（基岩层）文案。 */
  protectedCell: "基岩层不可建造"
});

/**
 * 中性判定码（客户端 / 服务端共用的判定语义）。
 * 客户端直接把它当 code 用；服务端映射成 ORBIT3_CODES。
 */
export const NEUTRAL_CODES = Object.freeze({
  INVALID: "INVALID",
  BLOCK_NOT_BUILDABLE: "BLOCK_NOT_BUILDABLE",
  OUT_OF_BOUNDS: "OUT_OF_BOUNDS",
  PROTECTED: "PROTECTED",
  INDESTRUCTIBLE: "INDESTRUCTIBLE",
  OCCUPIED: "OCCUPIED",
  EMPTY: "EMPTY",
  LIQUID: "LIQUID",
  NOT_SOLID: "NOT_SOLID",
  NO_SUPPORT: "NO_SUPPORT",
  OUT_OF_REACH: "OUT_OF_REACH",
  OCCLUDED: "OCCLUDED",
  ACTOR_OCCUPIED: "ACTOR_OCCUPIED"
});

/**
 * 拾取用途：决定「射线是否把水体当作命中面」。
 * REMOVE 用途下水面**永远不是**命中面（20.3B-02 修的 bug：
 * 水面后的方块点不到，玩家看到的是「这块怎么拆不动」）。
 */
export const PICK_PURPOSE = Object.freeze({
  PLACE: "place",
  REMOVE: "remove"
});

/** 某用途下是否把水体当作命中面。 */
export function hitLiquidForPurpose(purpose) {
  return purpose !== PICK_PURPOSE.REMOVE;
}

/** 工具名 -> 拾取用途。 */
export function pickPurposeForTool(tool) {
  return tool === "remove" ? PICK_PURPOSE.REMOVE : PICK_PURPOSE.PLACE;
}

/**
 * 解析拾取射线选项（用途 + 显式覆盖）。
 * REMOVE 用途强制 hitLiquid=false：调用方无法用 hitLiquid=true 改回去。
 */
export function pickRayOptions(purpose = PICK_PURPOSE.PLACE, {
  hitLiquid = null, ignore = null, maxDistance = 60
} = {}) {
  const liquid = purpose === PICK_PURPOSE.REMOVE
    ? false
    : (hitLiquid === null ? hitLiquidForPurpose(purpose) : !!hitLiquid);
  return { purpose, hitLiquid: liquid, ignore, maxDistance };
}

// ------------------------------------------------------------
// 方块属性判定
// ------------------------------------------------------------

/**
 * 不可破坏方块的显式登记表（测试与特殊场景用）。
 * 基岩由 voxel/blocks.mjs 的 def.indestructible === true 标记，
 * 本表只是补充通道（字段不存在时视为 false）。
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

/** 是否基岩（def.bedrock === true 或 id === BLOCK.BEDROCK）。 */
export function isBedrockBlock(blockId) {
  const id = Number(blockId);
  if (id === BLOCK.BEDROCK) return true;
  const def = blockDef(id);
  return !!(def && def.bedrock === true);
}

/**
 * 形态是否只是「原型形态」（半高板 / 楔形 / 台阶：尚未做碰撞适配，
 * 因此 def.solid=false）。这类方块并非「不可拆」—— 只是还没接入物理系统。
 */
export function isPrototypeShape(blockId) {
  const shape = shapeOf(blockId);
  return !!(shape && shape.prototype);
}

/** 实体方块（参与碰撞）。 */
export function isSolidBlock(blockId) {
  return isSolid(blockId);
}

/** 液体方块。 */
export function isLiquidBlock(blockId) {
  return isLiquid(blockId);
}

/**
 * 可放置方块白名单（客户端与服务端**同一份**）：
 * 实体、非液体、非仅预览、非原型形态、非不可破坏。
 * 产出：GRASS / DIRT / STONE / SAND / PLANK / SNOW / FARMLAND_DRY /
 *      FARMLAND_WET / STONE_BRICK / MOSS_ROCK
 * 排除：AIR、WATER、STONE_PATH / GRASS_SLOPE / STONE_STEPS（原型形态）、
 *      BEDROCK（不可破坏）。
 */
export function isBuildableBlock(blockId) {
  const def = blockDef(blockId);
  if (!def) return false;
  if (!def.solid || def.liquid || def.previewOnly) return false;
  if (def.indestructible === true) return false;
  if (isIndestructibleBlock(blockId)) return false;
  if (isPrototypeShape(blockId)) return false;
  return true;
}

/** 与 isBuildableBlock 同义（服务端旧名，保持兼容）。 */
export function isPlaceableBlock(blockId) {
  return isBuildableBlock(blockId);
}

/** 全部可建造方块 id 集合。 */
export function buildableBlockIds() {
  const ids = new Set();
  for (const id of Object.values(BLOCK)) {
    if (isBuildableBlock(id)) ids.add(id);
  }
  return ids;
}

/** 可旋转方块：实体、非液体、非不可破坏（当前均为立方体，rot 只是朝向元数据）。 */
export function isRotatableBlock(blockId) {
  const id = Number(blockId);
  if (!Number.isFinite(id)) return false;
  if (id === BLOCK.AIR) return false;
  if (isLiquid(id)) return false;
  if (isIndestructibleBlock(id)) return false;
  if (!isSolid(id) && !isPrototypeShape(id)) return false;
  return true;
}

/** 朝向归一化到 0..3。 */
export function normalizeRotation(rot) {
  if (!Number.isFinite(Number(rot))) return 0;
  return ((Math.trunc(Number(rot)) % 4) + 4) % 4;
}

/** 基岩层厚度（保护层高度）；目标格低于该值不可建造 / 不可拆除。 */
export function bedrockLayerThickness() {
  return Number.isFinite(TUNING.bedrock?.layerThickness) ? TUNING.bedrock.layerThickness : 0;
}

/**
 * 拆除该方块所需时长（秒）；Infinity 表示不可破坏。
 * @param {number} blockId
 */
export function demolitionSecondsFor(blockId) {
  const def = blockDef(Number(blockId));
  if (!def) return TUNING.demolition.defaultSeconds;
  if (def.indestructible === true) return TUNING.demolition.unbreakable;
  const table = TUNING.demolition.seconds || {};
  const s = table[def.id];
  if (s === undefined) return TUNING.demolition.defaultSeconds;
  return s;
}

// ------------------------------------------------------------
// 几何：格中心 / 距离 / 最近可见点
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

/**
 * 目标格内「离视线起点最近的那个点」（把射线终点钳制在目标格 AABB 内）。
 * 目的：避免射线瞄准格中心时先擦过目标格自己的棱角，把相邻格误判成遮挡。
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

/** 默认眼高（角色眼高 = 脚底 + targetHeight）。 */
export const EYE_HEIGHT_FALLBACK = 1.55;

/**
 * 视线起点（角色眼高）。
 * @param {{x:number,y:number,z:number}} origin 角色脚底位置
 * @param {object} [opts]
 * @param {number} [opts.eyeHeight] 眼高覆盖
 */
export function eyeOrigin(origin, { eyeHeight } = {}) {
  const eye = Number.isFinite(eyeHeight)
    ? eyeHeight
    : (Number.isFinite(TUNING.camera?.follow?.targetHeight)
      ? TUNING.camera.follow.targetHeight
      : EYE_HEIGHT_FALLBACK);
  return { x: origin.x, y: origin.y + eye, z: origin.z };
}

// ------------------------------------------------------------
// 射线（DDA）与视线遮挡
// ------------------------------------------------------------

/**
 * 体素 DDA 遍历：按进入顺序返回格子列表，命中第一个实体格即停止。
 * 每项 {x,y,z,nx,ny,nz,t,blockId,solid}（nx/ny/nz = 命中面法线）。
 */
export function raycastCells(world, origin, direction, maxDistance, {
  hitLiquid = false, ignore = null, limit = 256, ignoreColumn = null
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
    const ignored = (ignore ? ignore.has(`${x},${y},${z}`) : false)
      || (ignoreColumn ? (x === ignoreColumn.x && z === ignoreColumn.z) : false);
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
 * 带忽略集合的体素射线检测（纯 DDA）。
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
 * 按「用途」取样命中格（纯 DDA）。
 * REMOVE 用途下水面永远不会被命中，射线会穿过水面打到水面之后的实体方块。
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
 * 视线遮挡判定：从角色的「眼睛高度」射向**目标格内离角色最近的那个点**，
 * 若在抵达目标格之前先撞上实体方块 -> 被遮挡。
 * 距离用「角色位置」而不是相机位置（禁止拆相机看得见但角色够不到的方块）。
 *
 * 20.3B-01 修复（假阳性）：
 *   ① 忽略「与角色同一竖直列（x 与 z 都相同）」的格 —— 角色自己所在列
 *      的方块永远不算遮挡（不同列的墙依旧算遮挡，不影响穿墙保护）。
 *   ② 视线终点用目标格的最近可见点（钳制在目标格 AABB 内）。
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
    : (Number.isFinite(TUNING.camera?.follow?.targetHeight) ? TUNING.camera.follow.targetHeight : EYE_HEIGHT_FALLBACK);
  const ox = origin.x;
  const oy = origin.y + eye;
  const oz = origin.z;
  const end = nearestVisiblePoint(cell, ox, oy, oz);
  let dx = end.x - ox;
  let dy = end.y - oy;
  let dz = end.z - oz;
  const dist = Math.hypot(dx, dy, dz);
  if (!(dist > 1e-6)) return false;
  if (Number.isFinite(maxDistance) && dist > maxDistance) return false;
  const len = dist || 1;
  dx /= len; dy /= len; dz /= len;
  const columnX = Math.floor(ox);
  const columnZ = Math.floor(oz);
  const cells = raycastCells(world, { x: ox, y: oy, z: oz }, { x: dx, y: dy, z: dz }, dist + 1e-3, { limit: 256 });
  for (let i = 0; i < cells.length; i += 1) {
    const c2 = cells[i];
    if (i === 0) continue;                       // 起点所在格不算遮挡
    if (c2.x === cell.x && c2.y === cell.y && c2.z === cell.z) return false;  // 先抵达目标格 -> 可见
    if (ignoreColumn && c2.x === columnX && c2.z === columnZ) continue;       // 自己所在列 -> 不算遮挡
    if (c2.solid) return true;                  // 先撞上实体 -> 遮挡
  }
  return false;
}

// ------------------------------------------------------------
// 支撑与依附
// ------------------------------------------------------------

/** 由命中面推出放置目标格（面法线方向的一格）。 */
export function targetCellFromHit(hit) {
  if (!hit || !hit.block) return null;
  const face = hit.face || (hit.nx !== undefined ? { x: hit.nx, y: hit.ny, z: hit.nz } : null);
  if (!face) return null;
  return { x: hit.block.x + face.x, y: hit.block.y + face.y, z: hit.block.z + face.z };
}

/**
 * 旧语义「支撑」：正下方或四侧任意一个实体即可（级联拆除使用）。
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
// 角色占位
// ------------------------------------------------------------

/** 角色碰撞体默认参数（服务端只有位置时使用）。 */
export const ACTOR_BODY_DEFAULTS = Object.freeze({ halfWidth: 0.32, height: 1.8 });

/**
 * 取角色的碰撞体。
 * 客户端角色控制器：actor.body = { position, halfWidth, height }；
 * 服务端角色：actor = { id, position }（没有 body）-> 用默认体型。
 */
export function actorBoxOf(actor, overrides = {}) {
  if (!actor) return null;
  const body = actor.body || null;
  const position = body ? body.position : actor.position;
  if (!position) return null;
  return {
    position,
    halfWidth: Number.isFinite(body?.halfWidth)
      ? body.halfWidth
      : (Number.isFinite(overrides.halfWidth) ? overrides.halfWidth : ACTOR_BODY_DEFAULTS.halfWidth),
    height: Number.isFinite(body?.height)
      ? body.height
      : (Number.isFinite(overrides.height) ? overrides.height : ACTOR_BODY_DEFAULTS.height)
  };
}

/** 角色 AABB 覆盖到的格子集合（由下至上展开）。 */
export function actorCells(actor, overrides = {}) {
  const cells = [];
  const box = actorBoxOf(actor, overrides);
  if (!box) return cells;
  const { position, halfWidth, height } = box;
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

/** 角色 AABB 与格子的重叠判定（建造占位检测）。 */
export function actorOverlapsCell(actor, x, y, z, overrides = {}) {
  const box = actorBoxOf(actor, overrides);
  if (!box) return false;
  const { position, halfWidth, height } = box;
  if (position.x + halfWidth <= x || position.x - halfWidth >= x + 1) return false;
  if (position.z + halfWidth <= z || position.z - halfWidth >= z + 1) return false;
  if (position.y + height <= y || position.y >= y + 1) return false;
  return true;
}

// ------------------------------------------------------------
// 放置 / 拆除 / 旋转 合法性判定（客户端与服务端共用）
// ------------------------------------------------------------

/**
 * 世界越界判定（最小视图）。
 * 视图若不提供 inBounds，则不做越界判定（由调用方保证坐标合法）。
 */
export function worldInBounds(world, x, y, z) {
  if (world && typeof world.inBounds === "function") return !!world.inBounds(x, y, z);
  return true;
}

/**
 * 放置合法性判定。
 *
 * 判定顺序（两端一致）：
 *   白名单 -> 整数格 -> 界内 -> 受保护层 -> 目标占用 -> 距离 -> 视线
 *   -> 六面依附支撑 -> 角色占位
 *
 * @param {object} world 最小视图：{ get(x,y,z), inBounds(x,y,z) }
 * @param {{x:number,y:number,z:number}} cell 目标格（整数格）
 * @param {number} blockId 待放置方块 id
 * @param {object} [opts]
 * @param {Array} [opts.actors] 占位检测用的角色数组（客户端控制器 / 服务端角色均可）
 * @param {{x:number,y:number,z:number}} [opts.origin] 角色脚底位置（给了才做距离/视线判定）
 * @param {number} [opts.maxDistance] 最大距离，默认 TUNING.range.place
 * @param {boolean} [opts.requireLineOfSight] 是否要求视线通畅，默认 TUNING.range.requireLineOfSightForPlace
 * @param {number} [opts.verticalWeight] 垂直权重，默认 TUNING.range.verticalWeight
 * @param {Set<string>} [opts.ignore] 忽略格集合（依附判定用）
 * @param {{halfWidth:number,height:number}} [opts.actorBody] 角色体型覆盖（服务端用）
 * @param {(actor:object,x:number,y:number,z:number)=>boolean} [opts.actorOverlap] 角色占位判定覆盖（客户端注入自己的实现）
 * @returns {{ok:boolean, reason?:string, code?:string}}
 */
export function canPlace(world, cell, blockId, opts = {}) {
  if (!cell) return { ok: false, reason: BUILD_MESSAGES.invalidCell, code: NEUTRAL_CODES.INVALID };
  if (!isBuildableBlock(blockId)) {
    return { ok: false, reason: BUILD_MESSAGES.blockNotBuildable, code: NEUTRAL_CODES.BLOCK_NOT_BUILDABLE };
  }
  const { x, y, z } = cell;
  if (!Number.isInteger(x) || !Number.isInteger(y) || !Number.isInteger(z)) {
    return { ok: false, reason: BUILD_MESSAGES.nonIntegerCell, code: NEUTRAL_CODES.INVALID };
  }
  if (!worldInBounds(world, x, y, z)) {
    return { ok: false, reason: BUILD_MESSAGES.outOfBounds, code: NEUTRAL_CODES.OUT_OF_BOUNDS };
  }
  // 基岩层（受保护区域）不可建造 / 不可替换
  if (y < bedrockLayerThickness()) {
    return { ok: false, reason: BUILD_MESSAGES.protectedCell, code: NEUTRAL_CODES.PROTECTED };
  }
  const current = world.get(x, y, z);
  if (current !== 0) {
    if (isIndestructibleBlock(current)) {
      return { ok: false, reason: BUILD_MESSAGES.protectedCell, code: NEUTRAL_CODES.PROTECTED };
    }
    return { ok: false, reason: BUILD_MESSAGES.occupied, code: NEUTRAL_CODES.OCCUPIED };
  }
  // 距离（角色位置 -> 目标格中心）
  const origin = opts.origin || null;
  const verticalWeight = Number.isFinite(opts.verticalWeight)
    ? opts.verticalWeight : TUNING.range.verticalWeight;
  const maxDistance = Number.isFinite(opts.maxDistance) ? opts.maxDistance : TUNING.range.place;
  if (origin && !withinReach(origin, cell, maxDistance, verticalWeight)) {
    return { ok: false, reason: TUNING.range.messages.placeTooFar, code: NEUTRAL_CODES.OUT_OF_REACH };
  }
  // 视线（放置默认不要求）
  const requireLineOfSight = opts.requireLineOfSight === undefined
    ? TUNING.range.requireLineOfSightForPlace : !!opts.requireLineOfSight;
  if (origin && requireLineOfSight && isOccluded(world, origin, cell, { maxDistance })) {
    return { ok: false, reason: TUNING.range.messages.occluded, code: NEUTRAL_CODES.OCCLUDED };
  }
  // 六面依附：目标格与任意实体方块相邻即可（虚空放置被拒）
  if (!hasNeighborSupport(world, x, y, z, opts.ignore || null)) {
    return { ok: false, reason: BUILD_MESSAGES.noSupport, code: NEUTRAL_CODES.NO_SUPPORT };
  }
  // 角色占位
  if (TUNING.placement.blockActorOverlap !== false) {
    const actors = opts.actors || [];
    for (const actor of actors) {
      // 客户端可注入自己的占位判定（保持 20.3B 行为逐位一致）；
      // 服务端用默认体型（actor.position + 默认 halfWidth/height）。
      const overlaps = typeof opts.actorOverlap === "function"
        ? !!opts.actorOverlap(actor, x, y, z)
        : actorOverlapsCell(actor, x, y, z, opts.actorBody || {});
      if (overlaps) {
        return { ok: false, reason: BUILD_MESSAGES.actorOccupied, code: NEUTRAL_CODES.ACTOR_OCCUPIED };
      }
    }
  }
  return { ok: true };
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
  if (!cell) return { ok: false, reason: BUILD_MESSAGES.invalidCell, code: NEUTRAL_CODES.INVALID };
  const { x, y, z } = cell;
  if (!Number.isInteger(x) || !Number.isInteger(y) || !Number.isInteger(z)) {
    return { ok: false, reason: BUILD_MESSAGES.nonIntegerCell, code: NEUTRAL_CODES.INVALID };
  }
  if (!worldInBounds(world, x, y, z)) {
    return { ok: false, reason: BUILD_MESSAGES.outOfBounds, code: NEUTRAL_CODES.OUT_OF_BOUNDS };
  }
  const current = world.get(x, y, z);
  if (current === 0) return { ok: false, reason: BUILD_MESSAGES.emptyCell, code: NEUTRAL_CODES.EMPTY };
  if (isLiquid(current)) return { ok: false, reason: BUILD_MESSAGES.liquid, code: NEUTRAL_CODES.LIQUID };
  // 非实体方块：只有「原型形态」（石板路/草坡/石阶）允许拆 ——
  // 它们 solid=false 只是因为尚未做碰撞适配，不等于不可拆。
  if (!isSolid(current) && !isPrototypeShape(current)) {
    return { ok: false, reason: BUILD_MESSAGES.notSolid, code: NEUTRAL_CODES.NOT_SOLID };
  }
  if (isIndestructibleBlock(current)) {
    return { ok: false, reason: BUILD_MESSAGES.indestructible, code: NEUTRAL_CODES.INDESTRUCTIBLE };
  }
  const origin = opts.origin || null;
  const verticalWeight = Number.isFinite(opts.verticalWeight)
    ? opts.verticalWeight : TUNING.range.verticalWeight;
  const maxDistance = Number.isFinite(opts.maxDistance) ? opts.maxDistance : TUNING.range.remove;
  if (origin && !withinReach(origin, cell, maxDistance, verticalWeight)) {
    return { ok: false, reason: TUNING.range.messages.removeTooFar, code: NEUTRAL_CODES.OUT_OF_REACH };
  }
  const requireLineOfSight = opts.requireLineOfSight === undefined
    ? TUNING.range.requireLineOfSightForRemove : !!opts.requireLineOfSight;
  if (origin && requireLineOfSight && isOccluded(world, origin, cell, { maxDistance })) {
    return { ok: false, reason: TUNING.range.messages.occluded, code: NEUTRAL_CODES.OCCLUDED };
  }
  return { ok: true };
}

/**
 * 旋转（朝向）合法性判定。
 * 旋转不改变占位，只改朝向元数据，因此**不做角色占位检查**，
 * 但仍要求：目标格存在实体方块、非液体、非不可破坏、在可达距离内。
 *
 * @param {object} world
 * @param {{x:number,y:number,z:number}} cell 目标格
 * @param {object} [opts]
 * @param {{x:number,y:number,z:number}} [opts.origin] 角色脚底位置
 * @param {number} [opts.maxDistance] 最大距离，默认 TUNING.range.place
 * @param {number} [opts.verticalWeight] 垂直权重
 * @returns {{ok:boolean, reason?:string, code?:string}}
 */
export function canRotate(world, cell, opts = {}) {
  if (!cell) return { ok: false, reason: BUILD_MESSAGES.invalidCell, code: NEUTRAL_CODES.INVALID };
  const { x, y, z } = cell;
  if (!Number.isInteger(x) || !Number.isInteger(y) || !Number.isInteger(z)) {
    return { ok: false, reason: BUILD_MESSAGES.nonIntegerCell, code: NEUTRAL_CODES.INVALID };
  }
  if (!worldInBounds(world, x, y, z)) {
    return { ok: false, reason: BUILD_MESSAGES.outOfBounds, code: NEUTRAL_CODES.OUT_OF_BOUNDS };
  }
  const current = world.get(x, y, z);
  if (current === 0) return { ok: false, reason: BUILD_MESSAGES.emptyCell, code: NEUTRAL_CODES.EMPTY };
  if (isLiquid(current)) return { ok: false, reason: BUILD_MESSAGES.liquid, code: NEUTRAL_CODES.LIQUID };
  if (isIndestructibleBlock(current)) {
    return { ok: false, reason: BUILD_MESSAGES.indestructible, code: NEUTRAL_CODES.INDESTRUCTIBLE };
  }
  if (!isRotatableBlock(current)) {
    return { ok: false, reason: BUILD_MESSAGES.notSolid, code: NEUTRAL_CODES.NOT_SOLID };
  }
  const origin = opts.origin || null;
  const verticalWeight = Number.isFinite(opts.verticalWeight)
    ? opts.verticalWeight : TUNING.range.verticalWeight;
  const maxDistance = Number.isFinite(opts.maxDistance) ? opts.maxDistance : TUNING.range.place;
  if (origin && !withinReach(origin, cell, maxDistance, verticalWeight)) {
    return { ok: false, reason: TUNING.range.messages.placeTooFar, code: NEUTRAL_CODES.OUT_OF_REACH };
  }
  return { ok: true };
}

/**
 * 级联拆除：拆除目标格后，扫描受影响的支撑链，把失去全部支撑的
 * 方块一并移除（避免悬空）。返回需要一并移除的格子列表
 * （含目标格自身，按高度由低到高排序）。
 *
 * 语义：支撑判定沿用旧语义（正下方 + 四侧，SUPPORT_DIRS）；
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
    const candidates = new Map();
    for (const cur of removed.values()) {
      for (const n of NEIGHBORS) {
        const nx = cur.x + n.x, ny = cur.y + n.y, nz = cur.z + n.z;
        const key = `${nx},${ny},${nz}`;
        if (removed.has(key)) continue;
        if (!worldInBounds(world, nx, ny, nz)) continue;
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
