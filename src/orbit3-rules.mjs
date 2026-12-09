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
// ★ 20.4A-2b：**建造规则内核不再有两份实现**。
//   本模块只保留「服务端职责」：反伪造、反传送、错误码映射、
//   命令结构校验；所有**几何与判定**（距离、视线遮挡、六面依附、
//   方块白名单、不可破坏、级联、角色占位、拆除耗时、旋转）一律
//   委托给共享核心 src/orbit3-rules-core.mjs —— 客户端
//   src/engine3d/building/rules.mjs import 的是**同一个文件**。
//   跨实现一致性由 test/orbit3-rules-parity.mjs 逐场景守住。
//
// 本模块无 D1 依赖、无 three 依赖，可在 Node 中直接单测。
// ============================================================

import { TUNING } from "./engine3d/config/tuning.mjs";
import { BLOCK, BLOCK_DEFS } from "./engine3d/voxel/blocks.mjs";
import {
  // —— 共享核心（客户端/服务端同一份实现）——
  ACTOR_BODY_DEFAULTS,
  ATTACH_DIRS,
  BUILD_MESSAGES,
  EYE_HEIGHT_FALLBACK,
  NEUTRAL_CODES,
  PICK_PURPOSE,
  SUPPORT_DIRS,
  bedrockLayerThickness,
  canPlace,
  canRemove,
  canRotate,
  cascadeRemoval,
  cellCenter,
  demolitionSecondsFor,
  distanceToCell,
  eyeOrigin,
  hasNeighborSupport,
  hasSupport,
  hitLiquidForPurpose,
  isBedrockBlock,
  isBuildableBlock,
  isIndestructibleBlock,
  isLiquidBlock,
  isOccluded,
  isPrototypeShape,
  isRotatableBlock,
  nearestVisiblePoint,
  normalizeRotation,
  pickCell,
  pickPurposeForTool,
  pickRayOptions,
  raycastCells,
  raycastIgnore,
  registerIndestructible,
  unregisterIndestructible,
  withinReach,
  actorCells,
  actorOverlapsCell
} from "./orbit3-rules-core.mjs";

/** 服务端支持的命令类型（传输层 placeBlock/removeBlock/rotateBlock 由 provider 层转换）。 */
export const ORBIT3_OPS = Object.freeze(["place", "remove", "interact", "rotate"]);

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
  WORLD_STORE_UNAVAILABLE: "WORLD_STORE_UNAVAILABLE",
  // —— 20.4A-2b 新增（共享核心的中性码映射）——
  NO_SUPPORT: "NO_SUPPORT",
  ACTOR_OCCUPIED: "ACTOR_OCCUPIED",
  LIQUID: "LIQUID",
  NOT_SOLID: "NOT_SOLID",
  // 契约 §3：同一格被改动 -> TARGET_CONFLICT（与传输层 orbit3-protocol.mjs 同名）
  TARGET_CONFLICT: "TARGET_CONFLICT"
});

/** 中性码（共享核心）-> 服务端错误码。两端判定同源，只是文案/协议码不同。 */
export const NEUTRAL_TO_SERVER_CODE = Object.freeze({
  [NEUTRAL_CODES.INVALID]: ORBIT3_CODES.INVALID_TARGET,
  [NEUTRAL_CODES.BLOCK_NOT_BUILDABLE]: ORBIT3_CODES.BLOCK_NOT_ALLOWED,
  [NEUTRAL_CODES.OUT_OF_BOUNDS]: ORBIT3_CODES.OUT_OF_BOUNDS,
  [NEUTRAL_CODES.PROTECTED]: ORBIT3_CODES.BEDROCK_LOCKED,
  [NEUTRAL_CODES.INDESTRUCTIBLE]: ORBIT3_CODES.BEDROCK_LOCKED,
  [NEUTRAL_CODES.OCCUPIED]: ORBIT3_CODES.OCCUPIED,
  [NEUTRAL_CODES.EMPTY]: ORBIT3_CODES.EMPTY_CELL,
  [NEUTRAL_CODES.LIQUID]: ORBIT3_CODES.LIQUID,
  [NEUTRAL_CODES.NOT_SOLID]: ORBIT3_CODES.NOT_SOLID,
  [NEUTRAL_CODES.NO_SUPPORT]: ORBIT3_CODES.NO_SUPPORT,
  [NEUTRAL_CODES.OUT_OF_REACH]: ORBIT3_CODES.OUT_OF_REACH,
  [NEUTRAL_CODES.OCCLUDED]: ORBIT3_CODES.OCCLUDED,
  [NEUTRAL_CODES.ACTOR_OCCUPIED]: ORBIT3_CODES.ACTOR_OCCUPIED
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
  [ORBIT3_CODES.NO_SUPPORT]: "缺少支撑（需贴靠已有方块）",
  [ORBIT3_CODES.ACTOR_OCCUPIED]: "这个位置站着人",
  [ORBIT3_CODES.LIQUID]: "水域不可拆除",
  [ORBIT3_CODES.NOT_SOLID]: "该方块不可拆除",
  [ORBIT3_CODES.TARGET_CONFLICT]: "目标已被改动，请刷新后重试",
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

/**
 * 带「中性码」的失败结果。
 * 服务端错误码面向安全语义（如 BEDROCK_LOCKED），中性码面向**跨端一致性对比**
 * （与客户端规则的 code 同名空间），两者同时返回，互不替代。
 */
function failNeutral(code, neutral, message) {
  return { ok: false, code, neutral, message: message || MESSAGES[code] || "校验失败" };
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

/**
 * 服务端版体素 DDA 射线（**直接复用共享核心**，与客户端同算法）。
 * @param {{get:(x:number,y:number,z:number)=>number}} world
 * @param {{x:number,y:number,z:number}} origin 起点（眼高）
 * @param {{x:number,y:number,z:number}} direction 方向（无需归一）
 * @param {number} maxDistance
 * @param {{hitLiquid?:boolean, limit?:number, ignore?:Set<string>, ignoreColumn?:{x:number,z:number}}} [opts]
 */
export function serverRaycast(world, origin, direction, maxDistance, opts = {}) {
  if (!world || typeof world.get !== "function" || !origin) return [];
  return raycastCells(world, origin, direction, maxDistance, {
    hitLiquid: !!opts.hitLiquid,
    limit: Number.isFinite(opts.limit) ? opts.limit : 256,
    ignore: opts.ignore instanceof Set ? opts.ignore : null,
    ignoreColumn: opts.ignoreColumn || null
  });
}

// —— 以下均为共享核心的直接再导出（服务端与客户端同一份实现）——
export {
  ACTOR_BODY_DEFAULTS,
  ATTACH_DIRS,
  BUILD_MESSAGES,
  EYE_HEIGHT_FALLBACK,
  NEUTRAL_CODES,
  PICK_PURPOSE,
  SUPPORT_DIRS,
  bedrockLayerThickness,
  canPlace,
  canRemove,
  canRotate,
  cascadeRemoval,
  cellCenter,
  distanceToCell,
  eyeOrigin,
  hasNeighborSupport,
  hasSupport,
  hitLiquidForPurpose,
  isOccluded,
  nearestVisiblePoint,
  normalizeRotation,
  pickCell,
  pickPurposeForTool,
  pickRayOptions,
  raycastIgnore,
  registerIndestructible,
  unregisterIndestructible,
  withinReach,
  actorCells,
  actorOverlapsCell
};

/**
 * 该方块 id 是否是玩家可放置的方块（服务端白名单 = 共享核心白名单）。
 */
export function isPlaceableBlock(blockId) {
  return isBuildableBlock(blockId);
}

/** 该方块 id 是否为基岩（含通用不可破坏判定）。 */
export function isBedrockId(blockId) {
  return isBedrockBlock(blockId);
}

/** 该方块 id 是否不可破坏（通用标记，兼容后续扩展）。 */
export function isIndestructibleId(blockId) {
  return isIndestructibleBlock(blockId);
}

/** 该方块 id 是否为原型形态（半高板/楔形/台阶：可拆但不可建造）。 */
export function isPrototypeBlockId(blockId) {
  return isPrototypeShape(blockId);
}

/** 该方块 id 是否可旋转。 */
export function isRotatableId(blockId) {
  return isRotatableBlock(blockId);
}

/** 该方块 id 是否是液体。 */
export function isLiquidId(blockId) {
  return isLiquidBlock(blockId);
}

/**
 * 拆除该方块所需时长（秒）；Infinity 表示不可破坏。
 * @param {number} blockId
 */
export function demolitionSecondsForId(blockId) {
  return demolitionSecondsFor(blockId);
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
 * 归一化目标格：接受 {target:{x,y,z}} 或扁平的 {x,y,z}。
 */
export function normalizeTarget(cmd) {
  const src = (cmd && cmd.target && typeof cmd.target === "object") ? cmd.target : cmd;
  if (!src) return null;
  const x = Number(src.x), y = Number(src.y), z = Number(src.z);
  if (!Number.isInteger(x) || !Number.isInteger(y) || !Number.isInteger(z)) return null;
  return { x, y, z };
}

/**
 * 把共享核心的中性判定结果映射成服务端错误码。
 * @param {{ok:boolean, reason?:string, code?:string}} check
 */
export function neutralToServerFailure(check) {
  const neutral = check.code || NEUTRAL_CODES.INVALID;
  const code = NEUTRAL_TO_SERVER_CODE[neutral] || ORBIT3_CODES.INVALID_COMMAND;
  return { ok: false, code, neutral, message: MESSAGES[code] || check.reason || "校验失败" };
}

/**
 * 校验一条 3D 建造/交互命令。
 *
 * 判定顺序与**客户端完全一致**（共享核心 canPlace/canRemove/canRotate）：
 *   放置：白名单 -> 整数格 -> 界内 -> 受保护层 -> 占用 -> 距离 -> 视线
 *         -> 六面依附 -> 角色占位
 *   拆除：整数格 -> 界内 -> 空 -> 水 -> 非实体 -> 不可破坏 -> 距离 -> 视线
 *   旋转：整数格 -> 界内 -> 空 -> 水 -> 不可破坏 -> 可旋转 -> 距离
 *
 * 服务端额外保留的硬规则（客户端不适用）：
 *   · 受保护层（基岩层，y < layerThickness）一律 BEDROCK_LOCKED。
 *   · 放置基岩 / 拆除基岩一律 BEDROCK_LOCKED。
 *   · 乐观锁：cmd.expectedTargetVersion 与 ctx.currentTargetVersion 不一致
 *     -> TARGET_CONFLICT（契约 §3）。
 *
 * @param {object} cmd 命令体：
 *   { op:"place"|"remove"|"interact"|"rotate",
 *     target:{x,y,z}, blockId?:number, rot?:number,
 *     expectedTargetVersion?:number, position?:{x,y,z} }
 * @param {object} ctx 上下文：
 *   { world,                                  // 服务端世界真值（get/inBounds）
 *     actor:{ id, position, lastPosition, lastMoveAt, maxSpeed },
 *     range?:{place,remove,interact,verticalWeight},
 *     bedrock?:{layerThickness},
 *     now?:number,
 *     currentTargetVersion?:number,           // 服务端记录的目标格版本
 *     requireLineOfSight?:boolean,            // 覆盖 TUNING 的视线要求（跨端一致性测试用）
 *     ignore?:Set<string>,                    // 忽略格集合（依附判定）
 *     actorBody?:{halfWidth:number,height:number} }
 * @returns {{ok:true} | {ok:false, code:string, message:string, neutral?:string}}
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

  // ---- 基岩层硬拒（受保护区域） ----
  // 放置：直接拒绝（中性码 PROTECTED，与客户端 canPlace 的受保护层判定一致）。
  // 拆除 / 旋转：交由共享核心先判（基岩会得到 INDESTRUCTIBLE），
  //   只有在核心判定「本来可以拆」时才叠加层保护（中性码 PROTECTED）。
  const layerThickness = Number.isFinite(ctx.bedrock?.layerThickness)
    ? ctx.bedrock.layerThickness
    : TUNING.bedrock.layerThickness;
  const inProtectedLayer = target.y < layerThickness;
  if (inProtectedLayer && cmd.op === "place") {
    return failNeutral(ORBIT3_CODES.BEDROCK_LOCKED, NEUTRAL_CODES.PROTECTED);
  }

  // ---- 距离基准：服务端记录的角色位置（绝不用客户端上报的坐标） ----
  const range = ctx.range || TUNING.range;
  const verticalWeight = Number.isFinite(range.verticalWeight) ? range.verticalWeight : 1;
  const origin = ctx.actor && ctx.actor.position ? ctx.actor.position : null;
  if (!origin) return fail(ORBIT3_CODES.ACTOR_POSITION_UNKNOWN);
  if (!Number.isFinite(origin.x) || !Number.isFinite(origin.y) || !Number.isFinite(origin.z)) {
    return fail(ORBIT3_CODES.ACTOR_POSITION_UNKNOWN);
  }

  // ---- 乐观锁：目标格版本（契约 §3：局部冲突检测） ----
  const expectedVersion = Number(cmd.expectedTargetVersion);
  if (Number.isFinite(expectedVersion) && Number.isFinite(ctx.currentTargetVersion)
    && expectedVersion !== ctx.currentTargetVersion) {
    return fail(ORBIT3_CODES.TARGET_CONFLICT, MESSAGES[ORBIT3_CODES.TARGET_CONFLICT]);
  }

  /** 某个操作的最大可达距离（rotate 复用 place 的距离口径）。 */
  const maxDistanceFor = (op) => {
    const v = range[op];
    if (Number.isFinite(v)) return v;
    if (op === "rotate") {
      return Number.isFinite(range.place) ? range.place : TUNING.range.place;
    }
    return TUNING.range[op];
  };

  /**
   * 是否要求视线通畅。
   * 默认取 TUNING（拆除 true / 放置 false），ctx.requireLineOfSight 可显式覆盖
   * （供跨端一致性测试与后续策略开关使用）。
   */
  const requireLineOfSightFor = (op) => {
    if (typeof ctx.requireLineOfSight === "boolean") return ctx.requireLineOfSight;
    if (op === "remove") return TUNING.range.requireLineOfSightForRemove;
    if (op === "place") return TUNING.range.requireLineOfSightForPlace;
    return false;
  };

  // ---- 操作专属规则（全部走共享核心，保证两端同源） ----
  if (cmd.op === "place") {
    const blockId = Number(cmd.blockId);
    if (isBedrockId(blockId) || isIndestructibleId(blockId)) {
      // 安全码 BEDROCK_LOCKED；中性码与客户端白名单判定一致（BLOCK_NOT_BUILDABLE）
      return failNeutral(ORBIT3_CODES.BEDROCK_LOCKED, NEUTRAL_CODES.BLOCK_NOT_BUILDABLE);
    }
    const check = canPlace(world, target, blockId, {
      origin,
      maxDistance: maxDistanceFor("place"),
      requireLineOfSight: requireLineOfSightFor("place"),
      verticalWeight,
      actors: ctx.actor ? [ctx.actor] : [],
      actorBody: ctx.actorBody || null,
      ignore: ctx.ignore || null
    });
    if (!check.ok) return neutralToServerFailure(check);
    return { ok: true };
  }

  if (cmd.op === "remove") {
    const check = canRemove(world, target, {
      origin,
      maxDistance: maxDistanceFor("remove"),
      requireLineOfSight: requireLineOfSightFor("remove"),
      verticalWeight
    });
    if (!check.ok) return neutralToServerFailure(check);
    // 受保护层：核心判定「本来可以拆」时才叠加层保护（基岩本身已由核心判为 INDESTRUCTIBLE）
    if (inProtectedLayer) {
      return failNeutral(ORBIT3_CODES.BEDROCK_LOCKED, NEUTRAL_CODES.PROTECTED);
    }
    return { ok: true };
  }

  if (cmd.op === "rotate") {
    const check = canRotate(world, target, {
      origin,
      maxDistance: maxDistanceFor("rotate"),
      verticalWeight
    });
    if (!check.ok) return neutralToServerFailure(check);
    if (inProtectedLayer) {
      return failNeutral(ORBIT3_CODES.BEDROCK_LOCKED, NEUTRAL_CODES.PROTECTED);
    }
    return { ok: true };
  }

  // ---- interact：只做距离校验（不改世界） ----
  const interactDistance = maxDistanceFor("interact");
  if (Number.isFinite(interactDistance)) {
    const dist = distanceToCell(origin, target, verticalWeight);
    if (dist > interactDistance) return fail(ORBIT3_CODES.OUT_OF_REACH);
  }
  return { ok: true };
}

export { BLOCK, BLOCK_DEFS };
