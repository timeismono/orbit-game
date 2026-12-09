// ============================================================
// ORBIT 3.0 · orbit3-protocol —— 20.4A 世界命令传输契约
// ------------------------------------------------------------
// 本模块是「客户端 ↔ 服务端」之间世界修改命令的唯一契约来源，
// 被两侧共同 import：
//   · 服务端：src/orbit3-api.mjs / src/orbit3-rules.mjs / src/orbit3-world.mjs
//   · 客户端：src/engine3d/world/remote-provider.mjs（20.4A-3）
//
// 与 src/engine3d/building/protocol.mjs 的关系：
//   building/protocol.mjs 是**引擎内部**命令模型（用于 undo/redo、
//   本地幂等 ledger、序列化调试）；本文件是**传输层**契约。
//   两者格式不同，转换在 provider 层完成，不要混用。
//
// 设计约束（来自 20.4A 规格）：
//   §07 身份/情侣/权限/可信时间一律由服务端取得，命令体不得携带。
//   §10 operationId 在世界内唯一；相同 operationId 重复提交返回已记录结果。
//   §08 所有可调参数集中维护。
//
// 本模块无 D1 / three 依赖，可在 Node 中直接单测。
// ============================================================

/** 传输层协议版本。客户端与服务端必须完全一致，否则拒绝。 */
export const ORBIT3_PROTOCOL_VERSION = "orbit3-world/v1";

/** 兼容的旧版本（目前无历史版本，仅占位以便后续演进）。 */
export const ORBIT3_SUPPORTED_PROTOCOL_VERSIONS = Object.freeze([ORBIT3_PROTOCOL_VERSION]);

/** 世界类型（§03）。 */
export const WORLD_TYPE = Object.freeze({
  /** 游客试玩：无需登录，存档只在该浏览器，不进正式情侣世界。 */
  GUEST: "guest",
  /** 个人世界：登录用户独占，与他人隔离。 */
  PERSONAL: "personal",
  /** 情侣共享世界：按情侣关系 ID 唯一，双方平等建造权限。 */
  COUPLE: "couple",
  /** 开发测试世界：仅开发/测试环境，禁止与生产情侣世界混用。 */
  DEV: "dev"
});

export const WORLD_TYPES = Object.freeze(Object.values(WORLD_TYPE));

/** 世界状态。 */
export const WORLD_STATUS = Object.freeze({
  ACTIVE: "active",
  FROZEN: "frozen",
  ARCHIVED: "archived"
});

/**
 * 命令类型（§07）。
 * 本阶段只开放实际实现并经过测试的三个；其余类型明确拒绝，
 * 不得返回虚假成功。
 */
export const OPERATION_TYPE = Object.freeze({
  PLACE_BLOCK: "placeBlock",
  REMOVE_BLOCK: "removeBlock",
  ROTATE_BLOCK: "rotateBlock"
});

export const OPERATION_TYPES = Object.freeze(Object.values(OPERATION_TYPE));

/**
 * 为未来预留的操作类型（§07 / §13）。
 * **本阶段一律拒绝**，调用方不得因为常量存在就认为可用。
 */
export const RESERVED_OPERATION_TYPES = Object.freeze([
  "placeEntity",
  "removeEntity",
  "moveEntity",
  "collectResource",
  "placeBlueprint",
  "interactEntity"
]);

/** 批量上限（§15 请求体大小限制）。 */
export const MAX_COMMANDS_PER_BATCH = 64;
export const MAX_BODY_BYTES = 64 * 1024;

/** 单次拆除会话有效期（毫秒）；超时必须重新开始拆除。 */
export const DEMOLITION_SESSION_TTL_MS = 60 * 1000;

/** 角色位置上报的最大间隔（毫秒）；超过则按速度约束判定为瞬移风险。 */
export const MAX_ACTOR_POSITION_REPORT_GAP_MS = 5000;

/**
 * 错误码全集。HTTP 状态映射见 src/orbit3-api.mjs 的 statusForCode。
 * 这里集中定义，服务端与客户端共用同一张表（避免文案与码值分叉）。
 */
export const ORBIT3_CODES = Object.freeze({
  // —— 命令格式 ——
  INVALID_COMMAND: "INVALID_COMMAND",
  UNTRUSTED: "UNTRUSTED",
  UNKNOWN_OP: "UNKNOWN_OP",
  OPERATION_NOT_IMPLEMENTED: "OPERATION_NOT_IMPLEMENTED",
  INVALID_TARGET: "INVALID_TARGET",
  BAD_JSON: "BAD_JSON",
  LARGE: "LARGE",
  METHOD: "METHOD",

  // —— 身份与权限 ——
  AUTH: "AUTH",
  NOT_MEMBER: "NOT_MEMBER",
  WORLD_NOT_FOUND: "WORLD_NOT_FOUND",
  WORLD_STORE_UNAVAILABLE: "WORLD_STORE_UNAVAILABLE",

  // —— 世界规则 ——
  OUT_OF_BOUNDS: "OUT_OF_BOUNDS",
  BEDROCK_LOCKED: "BEDROCK_LOCKED",
  BLOCK_NOT_ALLOWED: "BLOCK_NOT_ALLOWED",
  OCCUPIED: "OCCUPIED",
  EMPTY_CELL: "EMPTY_CELL",
  OUT_OF_REACH: "OUT_OF_REACH",
  OCCLUDED: "OCCLUDED",
  NO_SUPPORT: "NO_SUPPORT",

  // —— 角色位置信任边界 ——
  TELEPORT: "TELEPORT",
  ACTOR_POSITION_UNKNOWN: "ACTOR_POSITION_UNKNOWN",

  // —— 并发与幂等 ——
  CONFLICT: "CONFLICT",
  TARGET_CONFLICT: "TARGET_CONFLICT",
  DUPLICATE_OPERATION: "DUPLICATE_OPERATION",
  OPERATION_MISMATCH: "OPERATION_MISMATCH",
  REMOVAL_NOT_READY: "REMOVAL_NOT_READY",

  // —— 限流与内部 ——
  RATE_LIMITED: "RATE_LIMITED",
  SERVER: "SERVER"
});

/** 默认中文文案（客户端可直接展示；服务端错误体同时带 error 与 message）。 */
const MESSAGES = Object.freeze({
  [ORBIT3_CODES.INVALID_COMMAND]: "命令格式非法",
  [ORBIT3_CODES.UNTRUSTED]: "命令携带了不允许自报的数据",
  [ORBIT3_CODES.UNKNOWN_OP]: "不支持的操作类型",
  [ORBIT3_CODES.OPERATION_NOT_IMPLEMENTED]: "该操作尚未开放",
  [ORBIT3_CODES.INVALID_TARGET]: "目标格坐标非法",
  [ORBIT3_CODES.BAD_JSON]: "无法读取请求内容",
  [ORBIT3_CODES.LARGE]: "内容太长",
  [ORBIT3_CODES.METHOD]: "不支持的请求",
  [ORBIT3_CODES.AUTH]: "请先登录",
  [ORBIT3_CODES.NOT_MEMBER]: "匹配之后才能一起布置",
  [ORBIT3_CODES.WORLD_NOT_FOUND]: "找不到这个世界",
  [ORBIT3_CODES.WORLD_STORE_UNAVAILABLE]: "服务端世界数据暂不可用",
  [ORBIT3_CODES.OUT_OF_BOUNDS]: "目标格超出世界范围",
  [ORBIT3_CODES.BEDROCK_LOCKED]: "基岩层不可建造或破坏",
  [ORBIT3_CODES.BLOCK_NOT_ALLOWED]: "该方块不可放置",
  [ORBIT3_CODES.OCCUPIED]: "目标格已被占用",
  [ORBIT3_CODES.EMPTY_CELL]: "目标格没有可交互的内容",
  [ORBIT3_CODES.OUT_OF_REACH]: "距离太远，走近一点再操作",
  [ORBIT3_CODES.OCCLUDED]: "目标被挡住了",
  [ORBIT3_CODES.NO_SUPPORT]: "缺少支撑（需贴靠已有方块）",
  [ORBIT3_CODES.TELEPORT]: "位置校验失败（速度超出合理范围）",
  [ORBIT3_CODES.ACTOR_POSITION_UNKNOWN]: "服务端尚未记录角色位置",
  [ORBIT3_CODES.CONFLICT]: "世界已被别人改动，请刷新后重试",
  [ORBIT3_CODES.TARGET_CONFLICT]: "目标方块已被别人改动，请重新选择",
  [ORBIT3_CODES.DUPLICATE_OPERATION]: "该操作已处理",
  [ORBIT3_CODES.OPERATION_MISMATCH]: "操作编号重复但内容不同",
  [ORBIT3_CODES.REMOVAL_NOT_READY]: "拆除进行中，还没到拆除时间",
  [ORBIT3_CODES.RATE_LIMITED]: "操作太频繁，请稍后再试",
  [ORBIT3_CODES.SERVER]: "服务端处理失败"
});

/** 错误码 -> 中文文案。 */
export function orbit3Message(code) {
  return MESSAGES[code] || "校验失败";
}

/**
 * 命令体中禁止出现的字段（§07 反伪造）。
 * 客户端不得自报这些服务端事实；出现即 UNTRUSTED。
 */
export const ORBIT3_FORBIDDEN_FIELDS = Object.freeze([
  "coupleId", "couple_id", "userId", "user_id", "actorUserId", "actor_user_id",
  "ownerUserId", "owner_user_id", "worldType", "world_type",
  "seed", "revision", "worldRevision", "dust", "qty", "balance", "cost",
  "items", "inventory", "currency", "price", "reward", "startedAt", "durationMs"
]);

/** 命令体是否携带了禁止自报的字段。 */
export function isUntrustedPayload(obj) {
  if (!obj || typeof obj !== "object") return false;
  for (const key of ORBIT3_FORBIDDEN_FIELDS) {
    if (obj[key] !== undefined && obj[key] !== null) return true;
  }
  return false;
}

// ------------------------------------------------------------
// 目标格
// ------------------------------------------------------------

/**
 * 归一化目标格：接受 {target:{x,y,z}} 或扁平的 {x,y,z}。
 * 严格整数：NaN / Infinity / 小数 / 非数字一律拒绝（§15）。
 * @returns {{x:number,y:number,z:number}|null}
 */
export function normalizeTarget(cmd) {
  const src = (cmd && cmd.target && typeof cmd.target === "object") ? cmd.target : cmd;
  if (!src || typeof src !== "object") return null;
  const x = Number(src.x), y = Number(src.y), z = Number(src.z);
  if (!Number.isInteger(x) || !Number.isInteger(y) || !Number.isInteger(z)) return null;
  return { x, y, z };
}

/** 格坐标 -> "x,y,z" 键（与客户端 world.edits 键格式一致）。 */
export function cellKey(cell) {
  return `${cell.x},${cell.y},${cell.z}`;
}

/** "x,y,z" -> {x,y,z}；非法返回 null。 */
export function parseCellKey(key) {
  if (typeof key !== "string") return null;
  const parts = key.split(",");
  if (parts.length !== 3) return null;
  const x = Number(parts[0]), y = Number(parts[1]), z = Number(parts[2]);
  if (!Number.isInteger(x) || !Number.isInteger(y) || !Number.isInteger(z)) return null;
  return { x, y, z };
}

// ------------------------------------------------------------
// operationId
// ------------------------------------------------------------

/**
 * 生成 operationId（§10：世界内唯一）。
 * 不依赖 crypto.randomUUID（Worker 与浏览器都支持，但测试环境可能没有），
 * 优先用 crypto.randomUUID，缺失时退化为时间戳 + 随机串。
 */
export function makeOperationId(prefix = "op") {
  const g = typeof globalThis !== "undefined" ? globalThis : {};
  const c = g.crypto;
  if (c && typeof c.randomUUID === "function") return `${prefix}_${c.randomUUID()}`;
  if (c && typeof c.getRandomValues === "function") {
    const buf = new Uint8Array(16);
    c.getRandomValues(buf);
    let s = "";
    for (let i = 0; i < buf.length; i += 1) s += buf[i].toString(16).padStart(2, "0");
    return `${prefix}_${s}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
}

/** operationId 合法性：非空字符串，长度 8..128，字符集受限。 */
export function isValidOperationId(id) {
  if (typeof id !== "string") return false;
  const t = id.trim();
  if (t.length < 8 || t.length > 128) return false;
  return /^[A-Za-z0-9_.:-]+$/.test(t);
}

// ------------------------------------------------------------
// 命令构造与校验
// ------------------------------------------------------------

/**
 * 构造一条世界命令（传输层）。
 * 只做形状构造与本地校验，**不代表服务端已接受**。
 */
export function buildWorldCommand({
  operationId = null,
  worldId = null,
  operationType = null,
  target = null,
  blockId = null,
  rotation = null,
  expectedTargetVersion = null,
  actorPosition = null,
  issuedAt = null
} = {}) {
  const cmd = {
    protocol: ORBIT3_PROTOCOL_VERSION,
    operationId: operationId || makeOperationId(),
    worldId: worldId || null,
    operationType: operationType || null,
    target: normalizeTarget(target),
    blockId: blockId === null || blockId === undefined ? null : Number(blockId),
    rotation: rotation === null || rotation === undefined ? null : Number(rotation),
    expectedTargetVersion:
      expectedTargetVersion === null || expectedTargetVersion === undefined
        ? null
        : Number(expectedTargetVersion),
    actorPosition: actorPosition ? { x: Number(actorPosition.x), y: Number(actorPosition.y), z: Number(actorPosition.z) } : null,
    issuedAt: issuedAt || Date.now()
  };
  return Object.freeze(cmd);
}

/**
 * 命令形状校验（不涉及世界真值）。
 * @returns {{ok:true}|{ok:false, code:string, message:string}}
 */
export function validateWorldCommandShape(cmd) {
  if (!cmd || typeof cmd !== "object") {
    return { ok: false, code: ORBIT3_CODES.INVALID_COMMAND, message: orbit3Message(ORBIT3_CODES.INVALID_COMMAND) };
  }
  if (cmd.protocol !== ORBIT3_PROTOCOL_VERSION) {
    return { ok: false, code: ORBIT3_CODES.INVALID_COMMAND, message: "协议版本不匹配" };
  }
  if (!isValidOperationId(cmd.operationId)) {
    return { ok: false, code: ORBIT3_CODES.INVALID_COMMAND, message: "操作编号非法" };
  }
  if (RESERVED_OPERATION_TYPES.includes(cmd.operationType)) {
    return {
      ok: false,
      code: ORBIT3_CODES.OPERATION_NOT_IMPLEMENTED,
      message: orbit3Message(ORBIT3_CODES.OPERATION_NOT_IMPLEMENTED)
    };
  }
  if (!OPERATION_TYPES.includes(cmd.operationType)) {
    return { ok: false, code: ORBIT3_CODES.UNKNOWN_OP, message: orbit3Message(ORBIT3_CODES.UNKNOWN_OP) };
  }
  if (!normalizeTarget(cmd)) {
    return { ok: false, code: ORBIT3_CODES.INVALID_TARGET, message: orbit3Message(ORBIT3_CODES.INVALID_TARGET) };
  }
  if (isUntrustedPayload(cmd)) {
    return { ok: false, code: ORBIT3_CODES.UNTRUSTED, message: orbit3Message(ORBIT3_CODES.UNTRUSTED) };
  }
  if (cmd.operationType === OPERATION_TYPE.PLACE_BLOCK) {
    if (!Number.isInteger(cmd.blockId) || cmd.blockId < 0) {
      return { ok: false, code: ORBIT3_CODES.INVALID_COMMAND, message: "方块编号非法" };
    }
    if (cmd.rotation !== null && (!Number.isInteger(cmd.rotation) || cmd.rotation < 0 || cmd.rotation > 3)) {
      return { ok: false, code: ORBIT3_CODES.INVALID_COMMAND, message: "朝向值非法" };
    }
  }
  if (cmd.expectedTargetVersion !== null && !Number.isInteger(cmd.expectedTargetVersion)) {
    return { ok: false, code: ORBIT3_CODES.INVALID_COMMAND, message: "目标版本非法" };
  }
  if (cmd.actorPosition) {
    const p = cmd.actorPosition;
    if (![p.x, p.y, p.z].every((v) => Number.isFinite(v))) {
      return { ok: false, code: ORBIT3_CODES.INVALID_COMMAND, message: "角色位置非法" };
    }
  }
  return { ok: true };
}

/**
 * 命令指纹：用于「相同 operationId 但内容不同」的判定（§10 规则 4）。
 * 只覆盖影响结果的字段，忽略时间戳。
 */
export function commandFingerprint(cmd) {
  const t = normalizeTarget(cmd);
  const parts = [
    ORBIT3_PROTOCOL_VERSION,
    String(cmd.operationType || ""),
    t ? `${t.x},${t.y},${t.z}` : "?",
    cmd.blockId === null || cmd.blockId === undefined ? "" : String(cmd.blockId),
    cmd.rotation === null || cmd.rotation === undefined ? "" : String(cmd.rotation),
    cmd.expectedTargetVersion === null || cmd.expectedTargetVersion === undefined ? "" : String(cmd.expectedTargetVersion)
  ];
  return hashString(parts.join("|"));
}

/** 稳定字符串哈希（FNV-1a 32 位，十六进制）。 */
export function hashString(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

/**
 * 批量命令校验（§15：条数上限）。
 * @returns {{ok:true, commands:Array}|{ok:false, code, message}}
 */
export function validateBatch(batch) {
  if (!batch || typeof batch !== "object") {
    return { ok: false, code: ORBIT3_CODES.INVALID_COMMAND, message: orbit3Message(ORBIT3_CODES.INVALID_COMMAND) };
  }
  if (batch.protocol && batch.protocol !== ORBIT3_PROTOCOL_VERSION) {
    return { ok: false, code: ORBIT3_CODES.INVALID_COMMAND, message: "协议版本不匹配" };
  }
  const commands = Array.isArray(batch.commands) ? batch.commands : [];
  if (commands.length === 0) {
    return { ok: false, code: ORBIT3_CODES.INVALID_COMMAND, message: "没有要执行的命令" };
  }
  if (commands.length > MAX_COMMANDS_PER_BATCH) {
    return { ok: false, code: ORBIT3_CODES.LARGE, message: `一次最多提交 ${MAX_COMMANDS_PER_BATCH} 条命令` };
  }
  for (const cmd of commands) {
    const shape = validateWorldCommandShape(cmd);
    if (!shape.ok) return shape;
  }
  return { ok: true, commands };
}

/**
 * 请求体顶层也做反伪造检查（§15）。
 * 审计发现：旧实现只逐条校验 commands，顶层可夹带服务端字段。
 */
export function validateBatchEnvelope(batch) {
  if (!batch || typeof batch !== "object") {
    return { ok: false, code: ORBIT3_CODES.INVALID_COMMAND, message: orbit3Message(ORBIT3_CODES.INVALID_COMMAND) };
  }
  if (isUntrustedPayload(batch)) {
    return { ok: false, code: ORBIT3_CODES.UNTRUSTED, message: orbit3Message(ORBIT3_CODES.UNTRUSTED) };
  }
  return validateBatch(batch);
}

/**
 * 响应体构造（成功）。
 */
export function buildWorldResponse({ worldId, worldRevision, results, accepted = null, rejected = null }) {
  return {
    ok: true,
    protocol: ORBIT3_PROTOCOL_VERSION,
    worldId: worldId || null,
    worldRevision: Number.isFinite(worldRevision) ? worldRevision : 0,
    accepted: accepted || [],
    rejected: rejected || [],
    results: results || [],
    serverTime: Date.now()
  };
}
