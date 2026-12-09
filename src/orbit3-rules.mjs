// ============================================================
// ORBIT 3.0 · orbit3-rules —— 3D 世界服务端权威校验（纯函数层）
// ------------------------------------------------------------
// 定位：**不信任客户端**。客户端上报的一切（位置、目标格、
// 方块 id、耗时）都只是「待验证的声明」，本模块只回答
// 「这条命令在服务端真值下是否成立」。
//
// 设计原则：
//   1. 距离/遮挡一律用**服务端记录的角色位置** ctx.actor.position，
//      绝不使用 cmd 里带的坐标。
//   2. 客户端上报的位置只能通过「速度约束」才被接受为新的
//      服务端真值（反传送），见 validateActorPosition。
//   3. 反伪造：命令体不得携带服务端字段（coupleId / dust / qty …），
//      见 isUntrustedPayload。
//   4. 基岩硬拒：目标 y < 基岩层厚度，或目标格当前就是基岩，
//      一律 BEDROCK_LOCKED。
//   5. 所有可调参数取自 src/engine3d/config/tuning.mjs（TUNING）。
//
// 本模块无 D1 依赖、无 three 依赖，可在 Node 中直接单测。
// ============================================================

import { TUNING } from "./engine3d/config/tuning.mjs";
import { BLOCK, BLOCK_DEFS, isLiquid, isSolid } from "./engine3d/voxel/blocks.mjs";

/** 服务端支持的命令类型。 */
export const ORBIT3_OPS = Object.freeze(["place", "remove", "interact"]);

/** 命令体中禁止出现的字段（客户端自报的服务端事实 → 反伪造）。 */
export const ORBIT3_FORBIDDEN_FIELDS = Object.freeze([
  "coupleId", "couple_id", "dust", "qty", "balance", "cost", "items",
  "inventory", "currency", "price", "reward", "revision", "seed"
]);

/** 错误码（与 src/orbit3-api.mjs 的 HTTP 状态映射配套）。 */
export const ORBIT3_CODES = Object.freeze({
  INVALID_COMMAND: "INVALID_COMMAND",
  UNTRUSTED: "UNTRUSTED",
  UNKNOWN_OP: "UNKNOWN_OP",
  INVALID_TARGET: "INVALID_TARGET",
  OUT_OF_BOUNDS: "OUT_OF_BOUNDS",
  BEDROCK_LOCKED: "BEDROCK_LOCKED",
  BLOCK_NOT_ALLOWED: "BLOCK_NOT_ALLOWED",
  OCCUPIED: "OCCUPIED",
  EMPTY_CELL: "EMPTY_CELL",
  OUT_OF_REACH: "OUT_OF_REACH",
  OCCLUDED: "OCCLUDED",
  TELEPORT: "TELEPORT",
  ACTOR_POSITION_UNKNOWN: "ACTOR_POSITION_UNKNOWN",
  WORLD_STORE_UNAVAILABLE: "WORLD_STORE_UNAVAILABLE"
});

/** 默认文案（全部中文，客户端可直接展示）。 */
const MESSAGES = Object.freeze({
  [ORBIT3_CODES.INVALID_COMMAND]: "命令格式非法",
  [ORBIT3_CODES.UNTRUSTED]: "命令携带了不允许自报的数据",
  [ORBIT3_CODES.UNKNOWN_OP]: "不支持的操作类型",
  [ORBIT3_CODES.INVALID_TARGET]: "目标格坐标非法",
  [ORBIT3_CODES.OUT_OF_BOUNDS]: "目标格超出世界范围",
  [ORBIT3_CODES.BEDROCK_LOCKED]: "基岩层不可建造或破坏",
  [ORBIT3_CODES.BLOCK_NOT_ALLOWED]: "该方块不可放置",
  [ORBIT3_CODES.OCCUPIED]: "目标格已被占用",
  [ORBIT3_CODES.EMPTY_CELL]: "目标格没有可交互的内容",
  [ORBIT3_CODES.OUT_OF_REACH]: "距离太远，走近一点再操作",
  [ORBIT3_CODES.OCCLUDED]: "目标被挡住了",
  [ORBIT3_CODES.TELEPORT]: "位置校验失败（速度超出合理范围）",
  [ORBIT3_CODES.ACTOR_POSITION_UNKNOWN]: "服务端尚未记录角色位置",
  [ORBIT3_CODES.WORLD_STORE_UNAVAILABLE]: "服务端世界数据暂不可用",
  // —— API 层错误码（src/orbit3-api.mjs）——
  AUTH: "请先登录",
  NOT_MEMBER: "匹配之后才能一起布置",
  CONFLICT: "世界已被别人改动，请刷新后重试",
  REMOVAL_NOT_READY: "拆除进行中，还没到拆除时间",
  WORLD_NOT_FOUND: "找不到这个世界",
  METHOD: "不支持的请求",
  LARGE: "内容太长",
  BAD_JSON: "无法读取请求内容",
  SERVER: "服务端处理失败"
});

function fail(code, message) {
  return { ok: false, code, message: message || MESSAGES[code] || "校验失败" };
}

/** 错误码 -> 文案（供 API 层复用）。 */
export function orbit3Message(code) {
  return MESSAGES[code] || "校验失败";
}

// ------------------------------------------------------------
// 基础工具
// ------------------------------------------------------------

/** 命令体是否携带了禁止自报的字段（反伪造）。 */
export function isUntrustedPayload(obj) {
  if (!obj || typeof obj !== "object") return false;
  for (const key of ORBIT3_FORBIDDEN_FIELDS) {
    if (obj[key] !== undefined && obj[key] !== null) return true;
  }
  return false;
}

/** 目标格中心点。 */
export function cellCenter(cell) {
  return { x: cell.x + 0.5, y: cell.y + 0.5, z: cell.z + 0.5 };
}

/** 角色位置 -> 格中心距离（垂直方向带权重），语义同客户端 rules.mjs。 */
export function distanceToCell(origin, cell, verticalWeight = TUNING.range.verticalWeight) {
  if (!origin || !cell) return Infinity;
  if (!Number.isFinite(origin.x) || !Number.isFinite(origin.y) || !Number.isFinite(origin.z)) {
    return Infinity;
  }
  const c = cellCenter(cell);
  const weight = Number.isFinite(verticalWeight) ? verticalWeight : 1;
  return Math.hypot(c.x - origin.x, (c.y - origin.y) * weight, c.z - origin.z);
}

/** 该方块 id 是否是玩家可放置的方块（服务端白名单）。 */
export function isPlaceableBlock(blockId) {
  const id = Number(blockId);
  if (!Number.isInteger(id)) return false;
  const def = BLOCK_DEFS[id];
  if (!def) return false;
  if (!def.solid || def.liquid) return false;
  if (def.previewOnly) return false;
  if (def.indestructible === true) return false;
  if (def.bedrock === true) return false;
  if (def.editable === false) return false;
  return true;
}

/** 该方块 id 是否为基岩（含通用不可破坏判定）。 */
export function isBedrockId(blockId) {
  const id = Number(blockId);
  if (id === BLOCK.BEDROCK) return true;
  const def = BLOCK_DEFS[id];
  return !!(def && def.bedrock === true);
}

/** 该方块 id 是否不可破坏（通用标记，兼容后续扩展）。 */
export function isIndestructibleId(blockId) {
  const id = Number(blockId);
  if (id === BLOCK.BEDROCK) return true;
  const def = BLOCK_DEFS[id];
  return !!(def && def.indestructible === true);
}

// ------------------------------------------------------------
// 服务端版体素 DDA 射线（语义与客户端 building/picker.mjs 一致）
// ------------------------------------------------------------

/**
 * 沿主轴步进的 DDA 射线，返回经过的格子直到命中第一个实体格。
 * @param {{get:(x:number,y:number,z:number)=>number}} world
 * @param {{x:number,y:number,z:number}} origin 起点（眼高）
 * @param {{x:number,y:number,z:number}} direction 方向（无需归一）
 * @param {number} maxDistance
 * @param {{hitLiquid?:boolean, limit?:number, ignore?:Set<string>, ignoreColumn?:{x:number,z:number}}} [opts]
 *        ignore：需要跳过的格（"x,y,z" 键集合，语义同客户端 raycastCells）
 *        ignoreColumn：整列忽略（角色自身所在竖直列 x/z 相同的所有格）
 */
export function serverRaycast(world, origin, direction, maxDistance, opts = {}) {
  const hitLiquid = !!opts.hitLiquid;
  const limit = Number.isFinite(opts.limit) ? opts.limit : 256;
  const ignore = opts.ignore instanceof Set ? opts.ignore : null;
  const ignoreColumn = opts.ignoreColumn || null;
  const cells = [];
  if (!world || typeof world.get !== "function" || !origin) return cells;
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
    const skipped = (ignore ? ignore.has(`${x},${y},${z}`) : false)
      || (ignoreColumn ? (x === ignoreColumn.x && z === ignoreColumn.z) : false);
    const solid = !skipped && id !== BLOCK.AIR && (isSolid(id) || (hitLiquid && isLiquid(id)));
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
 * 默认眼高（与客户端 src/engine3d/building/rules.mjs 的 fallback 常量一致）。
 */
export const EYE_HEIGHT_FALLBACK = 1.55;

/**
 * 视线起点 = 角色脚底位置 + 眼高。
 * 与客户端 src/engine3d/building/rules.mjs 的 isOccluded 完全同源同语义：
 * 客户端是内联写的 `origin.y + eye`，本函数把它抽成可复用的纯函数，
 * 供服务端与测试共用（跨实现一致性断言会逐值比较）。
 * @param {{x:number,y:number,z:number}} origin 角色脚底位置
 * @param {{eyeHeight?:number}} [opts]
 * @returns {{x:number,y:number,z:number}} 眼点（世界坐标）
 */
export function eyeOrigin(origin, opts = {}) {
  const eye = Number.isFinite(opts.eyeHeight)
    ? opts.eyeHeight
    : (Number.isFinite(TUNING.camera?.follow?.targetHeight) ? TUNING.camera.follow.targetHeight : EYE_HEIGHT_FALLBACK);
  return { x: origin.x, y: origin.y + eye, z: origin.z };
}

/**
 * 目标格内「离视线起点最近的那个点」（把终点钳制在目标格 AABB 内）。
 * 与客户端 src/engine3d/building/rules.mjs 的 nearestVisiblePoint 同源同算法。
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
 * 视线遮挡判定（服务端版，**与客户端 building/rules.mjs 逐行同算法**）。
 *
 * 20.3B-01 统一语义（客户端与服务端必须完全一致）：
 *   1. 起点是**眼高**（origin.y + eyeHeight，默认 TUNING.camera.follow.targetHeight ?? 1.55）；
 *   2. 终点是**目标格内离观察者最近的可见点**（nearestVisiblePoint：把眼点
 *      钳制进目标格 AABB 内缩 1e-4），不取格中心；
 *   3. **忽略角色自身所在竖直列**（x 与 z 都相同的格）：角色站在台阶/方块上时，
 *      射线不再穿过自己脚下的支撑块造成假阳性遮挡（不同列的墙依旧算遮挡）；
 *   4. 距离超出 maxDistance 直接判「不遮挡」（交给距离规则）。
 *
 * 判定顺序与客户端一致：先抵达目标格 -> 可见；再跳过同列格；再判实体 -> 遮挡。
 *
 * @param {object} world
 * @param {{x:number,y:number,z:number}} origin 角色脚底位置
 * @param {{x:number,y:number,z:number}} cell 目标格
 * @param {{maxDistance?:number, eyeHeight?:number, ignoreColumn?:boolean}} [opts]
 * @returns {boolean} true = 被遮挡
 */
export function isOccluded(world, origin, cell, opts = {}) {
  if (!world || !origin || !cell) return false;
  // 起点：眼高（origin.y + eyeHeight），与客户端完全一致
  const eyePoint = eyeOrigin(origin, { eyeHeight: opts.eyeHeight });
  const ox = eyePoint.x;
  const oy = eyePoint.y;
  const oz = eyePoint.z;
  // 终点：目标格内离角色最近的那个点（钳制在 AABB 内）
  const end = nearestVisiblePoint(cell, ox, oy, oz);
  let dx = end.x - ox;
  let dy = end.y - oy;
  let dz = end.z - oz;
  const dist = Math.hypot(dx, dy, dz);
  if (!(dist > 1e-6)) return false;
  if (Number.isFinite(opts.maxDistance) && dist > opts.maxDistance) return false;
  const len = dist || 1;
  dx /= len; dy /= len; dz /= len;
  // 角色所在竖直列（x、z 都相同）：这些格永远不算遮挡
  const columnX = Math.floor(ox);
  const columnZ = Math.floor(oz);
  const ignoreColumn = opts.ignoreColumn !== false;
  const cells = serverRaycast(world, { x: ox, y: oy, z: oz }, { x: dx, y: dy, z: dz }, dist + 1e-3, { limit: 256 });
  for (let i = 1; i < cells.length; i += 1) {
    const c2 = cells[i];
    if (c2.x === cell.x && c2.y === cell.y && c2.z === cell.z) return false;  // 先抵达目标格 -> 可见
    if (ignoreColumn && c2.x === columnX && c2.z === columnZ) continue;       // 自己所在列 -> 不算遮挡
    if (c2.solid) return true;                                              // 先撞上实体 -> 遮挡
  }
  return false;
}

// ------------------------------------------------------------
// 反传送：客户端位置 -> 服务端真值
// ------------------------------------------------------------

/**
 * 校验客户端上报的新位置是否「速度可达」。
 *
 * 规则：新位置必须落在「上次被接受的位置 + maxSpeed × elapsed + 容差」
 * 的球内；否则视为传送（TELEPORT）。校验通过后，调用方应把该位置
 * 写入服务端真值（actor.position / actor.lastPosition / actor.lastMoveAt）。
 *
 * @param {{x:number,y:number,z:number}} claimed 客户端上报位置
 * @param {{position?:object,lastPosition?:object,lastMoveAt?:number,maxSpeed?:number}} actor 服务端记录
 * @param {{now?:number, tolerance?:number, maxSpeed?:number, world?:object}} [opts]
 * @returns {{ok:true, position:{x:number,y:number,z:number}} | {ok:false, code:string, message:string}}
 */
export function validateActorPosition(claimed, actor, opts = {}) {
  if (!claimed) return fail(ORBIT3_CODES.INVALID_COMMAND, "缺少位置");
  const px = Number(claimed.x), py = Number(claimed.y), pz = Number(claimed.z);
  if (!Number.isFinite(px) || !Number.isFinite(py) || !Number.isFinite(pz)) {
    return fail(ORBIT3_CODES.INVALID_COMMAND, "位置坐标非法");
  }
  const base = (actor && (actor.lastPosition || actor.position)) || null;
  if (!base) {
    // 首次上报：没有速度约束的基准，只做世界边界检查。
    const world = opts.world || null;
    if (world && typeof world.inBounds === "function"
      && !world.inBounds(Math.floor(px), Math.floor(py), Math.floor(pz))) {
      return fail(ORBIT3_CODES.OUT_OF_BOUNDS, "位置超出世界范围");
    }
    return { ok: true, position: { x: px, y: py, z: pz } };
  }
  const now = Number.isFinite(opts.now) ? opts.now : Date.now();
  const lastMoveAt = Number.isFinite(actor.lastMoveAt) ? actor.lastMoveAt : now;
  const elapsed = Math.max(0, (now - lastMoveAt) / 1000);
  const maxSpeed = Number.isFinite(opts.maxSpeed)
    ? opts.maxSpeed
    : (Number.isFinite(actor.maxSpeed) ? actor.maxSpeed : TUNING.motion.runSpeed);
  const tolerance = Number.isFinite(opts.tolerance) ? opts.tolerance : 0.75;
  const allowed = maxSpeed * elapsed + tolerance;
  const moved = Math.hypot(px - base.x, py - base.y, pz - base.z);
  if (moved > allowed) return fail(ORBIT3_CODES.TELEPORT);
  return { ok: true, position: { x: px, y: py, z: pz } };
}

// ------------------------------------------------------------
// 主校验入口
// ------------------------------------------------------------

/**
 * 校验一条 3D 建造/交互命令。
 *
 * @param {object} cmd 命令体：
 *   { op:"place"|"remove"|"interact",
 *     target:{x,y,z}, blockId?:number, position?:{x,y,z} }
 * @param {object} ctx 上下文：
 *   { world,                                  // 服务端世界真值（get/inBounds）
 *     actor:{ id, position, lastPosition, lastMoveAt, maxSpeed },
 *     range?:{place,remove,interact,verticalWeight},
 *     bedrock?:{layerThickness},
 *     now?:number }
 * @returns {{ok:true} | {ok:false, code:string, message:string}}
 */
export function validateOrbit3Command(cmd, ctx = {}) {
  if (!cmd || typeof cmd !== "object" || Array.isArray(cmd)) {
    return fail(ORBIT3_CODES.INVALID_COMMAND);
  }
  if (isUntrustedPayload(cmd)) return fail(ORBIT3_CODES.UNTRUSTED);
  if (typeof cmd.op !== "string" || !ORBIT3_OPS.includes(cmd.op)) {
    return fail(ORBIT3_CODES.UNKNOWN_OP);
  }
  const target = normalizeTarget(cmd);
  if (!target) return fail(ORBIT3_CODES.INVALID_TARGET);
  if (cmd.blockId !== undefined && !Number.isInteger(Number(cmd.blockId))) {
    return fail(ORBIT3_CODES.INVALID_COMMAND, "方块 id 非法");
  }

  // ---- 反传送（若客户端同时上报了位置）：优先于一切世界规则 ----
  if (cmd.position) {
    const posCheck = validateActorPosition(cmd.position, ctx.actor, { now: ctx.now });
    if (!posCheck.ok) return posCheck;
  }

  const world = ctx.world;
  if (!world || typeof world.get !== "function") {
    return fail(ORBIT3_CODES.WORLD_STORE_UNAVAILABLE);
  }

  // ---- 边界 ----
  if (typeof world.inBounds === "function" && !world.inBounds(target.x, target.y, target.z)) {
    return fail(ORBIT3_CODES.OUT_OF_BOUNDS);
  }

  // ---- 基岩硬拒 ----
  const layerThickness = Number.isFinite(ctx.bedrock?.layerThickness)
    ? ctx.bedrock.layerThickness
    : TUNING.bedrock.layerThickness;
  if (target.y < layerThickness) return fail(ORBIT3_CODES.BEDROCK_LOCKED);
  const currentId = world.get(target.x, target.y, target.z);
  if (isBedrockId(currentId) || isIndestructibleId(currentId)) {
    return fail(ORBIT3_CODES.BEDROCK_LOCKED);
  }

  // ---- 距离：用服务端真值位置 ----
  const range = ctx.range || TUNING.range;
  const verticalWeight = Number.isFinite(range.verticalWeight) ? range.verticalWeight : 1;
  const maxDistance = Number.isFinite(range[cmd.op]) ? range[cmd.op] : TUNING.range[cmd.op];
  const origin = ctx.actor && ctx.actor.position ? ctx.actor.position : null;
  if (!origin) return fail(ORBIT3_CODES.ACTOR_POSITION_UNKNOWN);
  if (!Number.isFinite(origin.x) || !Number.isFinite(origin.y) || !Number.isFinite(origin.z)) {
    return fail(ORBIT3_CODES.ACTOR_POSITION_UNKNOWN);
  }
  if (Number.isFinite(maxDistance)) {
    const dist = distanceToCell(origin, target, verticalWeight);
    if (dist > maxDistance) return fail(ORBIT3_CODES.OUT_OF_REACH);
  }

  // ---- 视线（拆除默认要求；放置按配置） ----
  const requireLos = cmd.op === "remove"
    ? TUNING.range.requireLineOfSightForRemove
    : (cmd.op === "place" ? TUNING.range.requireLineOfSightForPlace : false);
  if (requireLos && isOccluded(world, origin, target, { maxDistance })) {
    return fail(ORBIT3_CODES.OCCLUDED);
  }

  // ---- 操作专属规则 ----
  if (cmd.op === "place") {
    const blockId = Number(cmd.blockId);
    if (!isPlaceableBlock(blockId)) {
      if (isBedrockId(blockId) || isIndestructibleId(blockId)) {
        return fail(ORBIT3_CODES.BEDROCK_LOCKED);
      }
      return fail(ORBIT3_CODES.BLOCK_NOT_ALLOWED);
    }
    if (currentId !== BLOCK.AIR) return fail(ORBIT3_CODES.OCCUPIED);
  } else if (cmd.op === "remove") {
    if (currentId === BLOCK.AIR) return fail(ORBIT3_CODES.EMPTY_CELL);
  }

  return { ok: true };
}

/** 归一化目标格：接受 {target:{x,y,z}} 或扁平的 {x,y,z}。 */
export function normalizeTarget(cmd) {
  const src = (cmd && cmd.target && typeof cmd.target === "object") ? cmd.target : cmd;
  if (!src) return null;
  const x = Number(src.x), y = Number(src.y), z = Number(src.z);
  if (!Number.isInteger(x) || !Number.isInteger(y) || !Number.isInteger(z)) return null;
  return { x, y, z };
}

/**
 * 拆除该方块所需时长（秒）；Infinity 表示不可破坏。
 * @param {number} blockId
 */
export function demolitionSecondsForId(blockId) {
  const def = BLOCK_DEFS[Number(blockId)];
  if (!def) return TUNING.demolition.defaultSeconds;
  if (def.indestructible === true) return TUNING.demolition.unbreakable;
  const table = TUNING.demolition.seconds || {};
  const s = table[def.id];
  if (s === undefined) return TUNING.demolition.defaultSeconds;
  return s;
}

export { BLOCK, BLOCK_DEFS };
