// ============================================================
// ORBIT 3.0 · engine3d/multiplayer/protocol —— 20.4B 实时协议
// ------------------------------------------------------------
// 「一份协议定义，两端共用」：
//   · 服务端：src/world-room.js（WorldRoom Durable Object）
//   · 客户端：src/engine3d/multiplayer/net-client.mjs（20.4B-2）
//
// 本模块**纯函数**：无 D1、无 three、无浏览器专属 API，
// Node（单测 / Worker / DO）与浏览器都能直接 import。
//
// 统一信封（规格 §05）：
//   { protocolVersion, messageType, messageId, worldId, sessionId,
//     sequence, worldRevision, payload }
//
// 硬约束（规格 §06 §15）：
//   * 未知消息类型 / 非法字段 / 超大消息 / 不兼容协议 → **明确拒绝并给原因**，
//     不得静默丢弃（可静默丢弃的只有心跳噪声类）。
//   * 客户端不得自报身份（userId / coupleId / worldRevision …）→ UNTRUSTED。
//   * 会话令牌**绝不进 URL**，也不出现在任何日志字段里。
// ============================================================

import {
  ORBIT3_PROTOCOL_VERSION,
  MAX_COMMANDS_PER_BATCH,
  validateWorldCommandShape
} from "../../orbit3-protocol.mjs";

/** 实时协议版本（客户端与服务端必须完全一致）。 */
export const NET_PROTOCOL_VERSION = "orbit3-realtime/v1";

/** 兼容的协议版本（目前只有一个；演进时在这里并列旧版本）。 */
export const NET_SUPPORTED_PROTOCOL_VERSIONS = Object.freeze([NET_PROTOCOL_VERSION]);

/**
 * 全部网络参数**集中配置**（规格 §08 §09 §15）。
 * 不散落在业务代码里；客户端调频率、服务端调节流都读这一份。
 */
export const NET_CONFIG = Object.freeze({
  /** 单条消息的字节上限（超过直接拒绝，不做分片）。 */
  maxMessageBytes: 32 * 1024,
  /** 客户端心跳间隔（毫秒）。 */
  heartbeatIntervalMs: 15000,
  /** 服务端判定连接失活的超时（毫秒）。 */
  heartbeatTimeoutMs: 45000,
  /** 移动状态上传间隔（毫秒）≈ 11Hz（规格要求 10–15Hz）。 */
  stateUploadIntervalMs: 90,
  /** 服务端广播间隔（毫秒）≈ 14Hz（规格要求 10–20Hz）。 */
  broadcastIntervalMs: 70,
  /** 静止降频后的上传间隔（毫秒）。 */
  idleStateIntervalMs: 500,
  /** 客户端插值缓冲（毫秒），规格要求 100–180ms。 */
  interpolationBufferMs: 140,
  /** 客户端外推上限（毫秒），规格要求 150–250ms。 */
  extrapolationLimitMs: 200,
  /** 单批世界命令上限（与 20.4A 传输层一致）。 */
  maxCommandsPerBatch: MAX_COMMANDS_PER_BATCH,
  /** 单连接每秒允许的消息数（超过 → RATE_LIMITED）。 */
  maxMessagesPerSecond: 120,
  /** 单连接每秒允许的玩家状态消息数（高频噪声单独计数）。 */
  maxStateMessagesPerSecond: 30,
  /** 玩家位置落库间隔（毫秒）：心跳时落一次，**绝不逐帧写 D1**。 */
  playerStatePersistMs: 5000,
  /** 会话恢复（session.resume）允许的最大间隔（毫秒）。 */
  sessionResumeTtlMs: 120000,
  /** 客户端重连退避：初始 1000ms，每轮 ×2，上限 15000ms。 */
  reconnectBaseMs: 1000,
  /** 重连退避倍数。 */
  reconnectFactor: 2,
  /** 重连退避上限（毫秒）。 */
  reconnectMaxMs: 15000,
  /** 重连抖动上限（毫秒）：错开同时重连，避免雪崩。 */
  reconnectJitterMs: 500,
  /** 最大自动重连次数；超过后进入 OFFLINE（不再自动重连）。 */
  maxReconnectAttempts: 8,
  /** 移动状态判定阈值（米/秒）：低于该值视为静止（静止降频）。 */
  idleSpeedThreshold: 0.15,
  /** 权威纠正：位置偏差超过该值（米）立即对齐，不做插值掩盖。 */
  snapDistance: 2.5,
  /** 权威纠正：朝向偏差超过该值（弧度）立即对齐。 */
  snapAngle: 1.2,
  /** 位置收敛速率（每秒）。 */
  positionLerpRate: 12,
  /** 一次性动作事件去重窗口（条）。 */
  eventHistorySize: 32,
  /** 远端玩家模型 LOD 切换距离（米）。 */
  lodDistance: 24,
  /** 快照提交宽限（毫秒）：引擎忘记调 commitSnapshot() 时的兜底放行窗口。 */
  snapshotCommitGraceMs: 2000,
  /** 单条 world.delta 的格子数上限（与 PAYLOAD_SCHEMAS 的 cells 上限一致）。 */
  maxDeltaCellsPerMessage: 4096
});

/** 消息类型全集（规格 §05 第一批）。 */
export const MESSAGE_TYPES = Object.freeze({
  // —— 连接会话 ——
  SESSION_JOIN: "session.join",
  SESSION_ACCEPTED: "session.accepted",
  SESSION_REJECTED: "session.rejected",
  SESSION_RESUME: "session.resume",
  SESSION_RESYNC: "session.resync",
  SESSION_REPLACED: "session.replaced",
  // —— 心跳 ——
  HEARTBEAT_PING: "heartbeat.ping",
  HEARTBEAT_PONG: "heartbeat.pong",
  // —— 玩家状态 ——
  PLAYER_JOIN: "player.join",
  PLAYER_LEAVE: "player.leave",
  PLAYER_STATE: "player.state",
  PLAYER_ANIMATION: "player.animation",
  PLAYER_ACTION: "player.action",
  PLAYER_PRESENCE: "player.presence",
  // —— 世界状态 ——
  WORLD_SNAPSHOT: "world.snapshot",
  WORLD_DELTA: "world.delta",
  WORLD_COMMAND: "world.command",
  WORLD_OPERATION_ACCEPTED: "world.operation.accepted",
  WORLD_OPERATION_REJECTED: "world.operation.rejected",
  WORLD_RESYNC: "world.resync",
  // —— 实体（共享宠物骨架）——
  ENTITY_SPAWN: "entity.spawn",
  ENTITY_UPDATE: "entity.update",
  ENTITY_REMOVE: "entity.remove",
  // —— 互动 ——
  INTERACTION_REQUEST: "interaction.request",
  INTERACTION_ACCEPTED: "interaction.accepted",
  INTERACTION_REJECTED: "interaction.rejected",
  INTERACTION_COMPLETED: "interaction.completed"
});

/** 全部消息类型（数组）。 */
export const MESSAGE_TYPE_VALUES = Object.freeze(Object.values(MESSAGE_TYPES));

/** 消息分类（便于客户端分派与统计）。 */
export const MESSAGE_CATEGORIES = Object.freeze({
  SESSION: "session",
  HEARTBEAT: "heartbeat",
  PLAYER: "player",
  WORLD: "world",
  ENTITY: "entity",
  INTERACTION: "interaction"
});

/** 消息类型 -> 分类。 */
export const MESSAGE_TYPE_CATEGORY = Object.freeze({
  [MESSAGE_TYPES.SESSION_JOIN]: MESSAGE_CATEGORIES.SESSION,
  [MESSAGE_TYPES.SESSION_ACCEPTED]: MESSAGE_CATEGORIES.SESSION,
  [MESSAGE_TYPES.SESSION_REJECTED]: MESSAGE_CATEGORIES.SESSION,
  [MESSAGE_TYPES.SESSION_RESUME]: MESSAGE_CATEGORIES.SESSION,
  [MESSAGE_TYPES.SESSION_RESYNC]: MESSAGE_CATEGORIES.SESSION,
  [MESSAGE_TYPES.SESSION_REPLACED]: MESSAGE_CATEGORIES.SESSION,
  [MESSAGE_TYPES.HEARTBEAT_PING]: MESSAGE_CATEGORIES.HEARTBEAT,
  [MESSAGE_TYPES.HEARTBEAT_PONG]: MESSAGE_CATEGORIES.HEARTBEAT,
  [MESSAGE_TYPES.PLAYER_JOIN]: MESSAGE_CATEGORIES.PLAYER,
  [MESSAGE_TYPES.PLAYER_LEAVE]: MESSAGE_CATEGORIES.PLAYER,
  [MESSAGE_TYPES.PLAYER_STATE]: MESSAGE_CATEGORIES.PLAYER,
  [MESSAGE_TYPES.PLAYER_ANIMATION]: MESSAGE_CATEGORIES.PLAYER,
  [MESSAGE_TYPES.PLAYER_ACTION]: MESSAGE_CATEGORIES.PLAYER,
  [MESSAGE_TYPES.PLAYER_PRESENCE]: MESSAGE_CATEGORIES.PLAYER,
  [MESSAGE_TYPES.WORLD_SNAPSHOT]: MESSAGE_CATEGORIES.WORLD,
  [MESSAGE_TYPES.WORLD_DELTA]: MESSAGE_CATEGORIES.WORLD,
  [MESSAGE_TYPES.WORLD_COMMAND]: MESSAGE_CATEGORIES.WORLD,
  [MESSAGE_TYPES.WORLD_OPERATION_ACCEPTED]: MESSAGE_CATEGORIES.WORLD,
  [MESSAGE_TYPES.WORLD_OPERATION_REJECTED]: MESSAGE_CATEGORIES.WORLD,
  [MESSAGE_TYPES.WORLD_RESYNC]: MESSAGE_CATEGORIES.WORLD,
  [MESSAGE_TYPES.ENTITY_SPAWN]: MESSAGE_CATEGORIES.ENTITY,
  [MESSAGE_TYPES.ENTITY_UPDATE]: MESSAGE_CATEGORIES.ENTITY,
  [MESSAGE_TYPES.ENTITY_REMOVE]: MESSAGE_CATEGORIES.ENTITY,
  [MESSAGE_TYPES.INTERACTION_REQUEST]: MESSAGE_CATEGORIES.INTERACTION,
  [MESSAGE_TYPES.INTERACTION_ACCEPTED]: MESSAGE_CATEGORIES.INTERACTION,
  [MESSAGE_TYPES.INTERACTION_REJECTED]: MESSAGE_CATEGORIES.INTERACTION,
  [MESSAGE_TYPES.INTERACTION_COMPLETED]: MESSAGE_CATEGORIES.INTERACTION
});

/**
 * 客户端**可以发送**的消息类型。
 * 服务端类型被客户端冒用时 → NOT_ALLOWED（明确拒绝，不静默丢弃）。
 */
export const CLIENT_MESSAGE_TYPES = Object.freeze([
  MESSAGE_TYPES.SESSION_JOIN,
  MESSAGE_TYPES.SESSION_RESUME,
  MESSAGE_TYPES.HEARTBEAT_PING,
  MESSAGE_TYPES.PLAYER_STATE,
  MESSAGE_TYPES.PLAYER_ANIMATION,
  MESSAGE_TYPES.PLAYER_ACTION,
  MESSAGE_TYPES.WORLD_COMMAND,
  MESSAGE_TYPES.INTERACTION_REQUEST
]);

/** 服务端 → 客户端的消息类型。 */
export const SERVER_MESSAGE_TYPES = Object.freeze(
  MESSAGE_TYPE_VALUES.filter((type) => !CLIENT_MESSAGE_TYPES.includes(type))
);

/** 玩家动画枚举（远端角色的插值/表现层）。 */
export const PLAYER_ANIMATIONS = Object.freeze([
  "idle", "walk", "run", "jump", "sit", "wave", "hug", "pet", "sleep", "eat", "play", "dance"
]);

/** 玩家互动动作枚举。 */
export const PLAYER_ACTIONS = Object.freeze([
  "wave", "hug", "hand", "pet", "photo", "sit", "stand", "give", "follow", "stop"
]);

/** 互动请求类型枚举。 */
export const INTERACTION_KINDS = Object.freeze(["wave", "hug", "hand", "pet", "photo", "give"]);

/** 错误码全集（服务端与客户端共用，避免文案分叉）。 */
export const NET_CODES = Object.freeze({
  BAD_JSON: "BAD_JSON",
  MESSAGE_TOO_LARGE: "MESSAGE_TOO_LARGE",
  UNKNOWN_MESSAGE_TYPE: "UNKNOWN_MESSAGE_TYPE",
  INVALID_ENVELOPE: "INVALID_ENVELOPE",
  PROTOCOL_VERSION_MISMATCH: "PROTOCOL_VERSION_MISMATCH",
  INVALID_PAYLOAD: "INVALID_PAYLOAD",
  NOT_ALLOWED: "NOT_ALLOWED",
  UNTRUSTED: "UNTRUSTED",
  NOT_AUTHENTICATED: "NOT_AUTHENTICATED",
  NOT_MEMBER: "NOT_MEMBER",
  FORBIDDEN_WORLD: "FORBIDDEN_WORLD",
  NOT_JOINED: "NOT_JOINED",
  SESSION_REPLACED: "SESSION_REPLACED",
  SESSION_EXPIRED: "SESSION_EXPIRED",
  RATE_LIMITED: "RATE_LIMITED",
  UNKNOWN_OPERATION: "UNKNOWN_OPERATION",
  // 位置类拒绝码（与 20.4A 的 ORBIT3_CODES 同名同义，服务端/客户端共用一套）
  TELEPORT: "TELEPORT",
  OUT_OF_BOUNDS: "OUT_OF_BOUNDS",
  // 20.4A 权威世界的码，实时通道沿用同一套名字
  ACTOR_POSITION_UNKNOWN: "ACTOR_POSITION_UNKNOWN",
  WORLD_STORE_UNAVAILABLE: "WORLD_STORE_UNAVAILABLE",
  INTERNAL_ERROR: "INTERNAL_ERROR"
});

const NET_MESSAGES = Object.freeze({
  [NET_CODES.BAD_JSON]: "无法读取消息内容",
  [NET_CODES.MESSAGE_TOO_LARGE]: "消息太长，已被拒绝",
  [NET_CODES.UNKNOWN_MESSAGE_TYPE]: "不认识的消息类型",
  [NET_CODES.INVALID_ENVELOPE]: "消息信封格式非法",
  [NET_CODES.PROTOCOL_VERSION_MISMATCH]: "协议版本不兼容，请刷新页面",
  [NET_CODES.INVALID_PAYLOAD]: "消息内容格式非法",
  [NET_CODES.NOT_ALLOWED]: "这条消息不能由客户端发送",
  [NET_CODES.UNTRUSTED]: "消息携带了不允许自报的数据",
  [NET_CODES.NOT_AUTHENTICATED]: "请先登录",
  [NET_CODES.NOT_MEMBER]: "匹配之后才能一起进入这个世界",
  [NET_CODES.FORBIDDEN_WORLD]: "不能进入别人的世界",
  [NET_CODES.NOT_JOINED]: "还没有加入房间",
  [NET_CODES.SESSION_REPLACED]: "这个账号已在别处登录",
  [NET_CODES.SESSION_EXPIRED]: "登录已过期，请重新登录",
  [NET_CODES.RATE_LIMITED]: "发送太频繁，请稍后再试",
  [NET_CODES.UNKNOWN_OPERATION]: "找不到对应的操作",
  [NET_CODES.TELEPORT]: "位置跳得太快，已被拒绝",
  [NET_CODES.OUT_OF_BOUNDS]: "位置超出世界范围",
  [NET_CODES.ACTOR_POSITION_UNKNOWN]: "服务端还没有记录角色位置",
  [NET_CODES.WORLD_STORE_UNAVAILABLE]: "世界数据暂时不可用",
  [NET_CODES.INTERNAL_ERROR]: "服务端处理失败"
});

/** 错误码 -> 中文文案（客户端可直接展示）。 */
export function netMessage(code) {
  return NET_MESSAGES[code] || "处理失败";
}

/**
 * 客户端消息里**禁止自报**的字段（反伪造）。
 * 身份、世界归属、版本号都由服务端推导。
 */
export const FORBIDDEN_CLIENT_PAYLOAD_FIELDS = Object.freeze([
  "userId", "user_id", "coupleId", "couple_id", "ownerUserId", "owner_user_id",
  "actorUserId", "actor_user_id", "worldType", "world_type", "worldRevision",
  "revision", "seed", "serverTime", "status", "token", "sessionToken", "wm_sid",
  "password", "passwordHash",
  // 玩家身份由服务端分配（p_<userId>），客户端不得自报
  "playerId", "player_id"
]);

// ------------------------------------------------------------
// 基础工具
// ------------------------------------------------------------

let messageCounter = 0;

/** 生成消息 id（不依赖 crypto，Node/浏览器都能用）。 */
export function makeMessageId(prefix = "msg") {
  messageCounter = (messageCounter + 1) % 1000000;
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${messageCounter.toString(36)}_${rand}`;
}

function isPlainObject(value) {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function isFiniteNumber(value) {
  return typeof value === "number" && Number.isFinite(value);
}

function isVector(value) {
  return isPlainObject(value)
    && isFiniteNumber(value.x) && isFiniteNumber(value.y) && isFiniteNumber(value.z);
}

function isCell(value) {
  return isPlainObject(value)
    && Number.isInteger(value.x) && Number.isInteger(value.y) && Number.isInteger(value.z);
}

/** 文本的 UTF-8 字节数（用于消息大小上限判定）。 */
export function messageBytes(text) {
  const str = String(text == null ? "" : text);
  if (typeof TextEncoder === "function") return new TextEncoder().encode(str).length;
  // 兜底：按 UTF-8 手工估算（无 TextEncoder 的极老环境）
  let bytes = 0;
  for (let i = 0; i < str.length; i += 1) {
    const code = str.codePointAt(i);
    if (code <= 0x7f) bytes += 1;
    else if (code <= 0x7ff) bytes += 2;
    else if (code <= 0xffff) bytes += 3;
    else { bytes += 4; i += 1; }
  }
  return bytes;
}

function fail(code, message) {
  return { ok: false, code, message: message || netMessage(code) };
}

// ------------------------------------------------------------
// payload 字段校验
// ------------------------------------------------------------

/**
 * 字段规格：
 *   { type, required, min, max, maxLength, values, items }
 * type: string | int | number | bool | enum | vector | cell | cells | commands
 *       | players | entities | object
 */
const PAYLOAD_SCHEMAS = Object.freeze({
  [MESSAGE_TYPES.SESSION_JOIN]: {
    fields: {
      playerName: { type: "string", maxLength: 24 },
      lastKnownRevision: { type: "int", min: 0 }
    }
  },
  [MESSAGE_TYPES.SESSION_ACCEPTED]: {
    fields: {
      playerId: { type: "string", maxLength: 64 },
      worldId: { type: "string", maxLength: 128 },
      serverTime: { type: "int", min: 0 },
      worldRevision: { type: "int", min: 0 },
      protocolVersion: { type: "string", maxLength: 32 },
      players: { type: "players" },
      entities: { type: "entities" }
    }
  },
  [MESSAGE_TYPES.SESSION_REJECTED]: {
    fields: {
      code: { type: "string", required: true, maxLength: 48 },
      message: { type: "string", required: true, maxLength: 200 }
    }
  },
  [MESSAGE_TYPES.SESSION_RESUME]: {
    fields: {
      sessionId: { type: "string", required: true, maxLength: 64 },
      lastWorldRevision: { type: "int", min: 0 }
    }
  },
  [MESSAGE_TYPES.SESSION_RESYNC]: {
    fields: {
      worldRevision: { type: "int", required: true, min: 0 },
      players: { type: "players" },
      entities: { type: "entities" },
      worldId: { type: "string", maxLength: 128 },
      playerId: { type: "string", maxLength: 64 },
      sessionId: { type: "string", maxLength: 128 },
      serverTime: { type: "int", min: 0 },
      // 断线期间发生过「增量过大被截断」→ 客户端需要整包重拉（Lead 的 HTTP deltas 语义）
      resyncRequired: { type: "bool" },
      resyncReason: { type: "string", maxLength: 64 }
    }
  },
  [MESSAGE_TYPES.SESSION_REPLACED]: {
    fields: {
      code: { type: "string", maxLength: 48 },
      message: { type: "string", maxLength: 200 }
    }
  },
  [MESSAGE_TYPES.HEARTBEAT_PING]: {
    fields: {
      clientTime: { type: "int", min: 0 }
    }
  },
  [MESSAGE_TYPES.HEARTBEAT_PONG]: {
    fields: {
      serverTime: { type: "int", required: true, min: 0 },
      clientTime: { type: "int", min: 0 }
    }
  },
  [MESSAGE_TYPES.PLAYER_JOIN]: {
    fields: {
      userId: { type: "string", required: true, maxLength: 64 },
      name: { type: "string", maxLength: 24 },
      position: { type: "vector" }
    }
  },
  [MESSAGE_TYPES.PLAYER_LEAVE]: {
    fields: {
      userId: { type: "string", required: true, maxLength: 64 }
    }
  },
  [MESSAGE_TYPES.PLAYER_STATE]: {
    fields: {
      position: { type: "vector", required: true },
      rotation: { type: "vector" },
      velocity: { type: "vector" },
      sequence: { type: "int", min: 0 },
      moving: { type: "bool" },
      // 服务端广播时带上**发送者身份**（服务端自己知道是谁发的，不违反反伪造）：
      // 客户端据此把状态归属到正确的远端玩家（房间里 3+ 人时不能再靠"只有一个远端"猜）。
      userId: { type: "string", maxLength: 64 },
      playerId: { type: "string", maxLength: 64 }
    }
  },
  [MESSAGE_TYPES.PLAYER_ANIMATION]: {
    fields: {
      animation: { type: "enum", required: true, values: PLAYER_ANIMATIONS },
      sequence: { type: "int", min: 0 },
      duration: { type: "int", min: 0 },
      userId: { type: "string", maxLength: 64 },
      playerId: { type: "string", maxLength: 64 }
    }
  },
  [MESSAGE_TYPES.PLAYER_ACTION]: {
    fields: {
      action: { type: "enum", required: true, values: PLAYER_ACTIONS },
      targetUserId: { type: "string", maxLength: 64 },
      sequence: { type: "int", min: 0 },
      userId: { type: "string", maxLength: 64 },
      playerId: { type: "string", maxLength: 64 }
    }
  },
  [MESSAGE_TYPES.PLAYER_PRESENCE]: {
    fields: {
      userId: { type: "string", maxLength: 64 },
      online: { type: "bool" },
      players: { type: "players" }
    }
  },
  [MESSAGE_TYPES.WORLD_SNAPSHOT]: {
    fields: {
      worldRevision: { type: "int", required: true, min: 0 },
      players: { type: "players" },
      entities: { type: "entities" },
      resyncRequired: { type: "bool" },
      resyncReason: { type: "string", maxLength: 64 }
    }
  },
  [MESSAGE_TYPES.WORLD_DELTA]: {
    fields: {
      worldRevision: { type: "int", required: true, min: 0 },
      cells: { type: "cells", required: true },
      operationId: { type: "string", maxLength: 128 },
      actorUserId: { type: "string", maxLength: 64 },
      // true 表示这条增量被**截断**（超出单条消息上限）→ 客户端必须整包重拉，不能当完整增量用
      truncated: { type: "bool" }
    }
  },
  [MESSAGE_TYPES.WORLD_COMMAND]: {
    fields: {
      protocol: { type: "string", maxLength: 32 },
      commands: { type: "commands", required: true }
    }
  },
  [MESSAGE_TYPES.WORLD_OPERATION_ACCEPTED]: {
    fields: {
      operationId: { type: "string", required: true, maxLength: 128 },
      worldRevision: { type: "int", required: true, min: 0 },
      cells: { type: "cells" },
      truncated: { type: "bool" }
    }
  },
  [MESSAGE_TYPES.WORLD_OPERATION_REJECTED]: {
    fields: {
      operationId: { type: "string", required: true, maxLength: 128 },
      code: { type: "string", required: true, maxLength: 48 },
      message: { type: "string", required: true, maxLength: 200 }
    }
  },
  [MESSAGE_TYPES.WORLD_RESYNC]: {
    fields: {
      worldRevision: { type: "int", required: true, min: 0 },
      players: { type: "players" },
      entities: { type: "entities" },
      worldId: { type: "string", maxLength: 128 },
      serverTime: { type: "int", min: 0 },
      resyncRequired: { type: "bool" },
      resyncReason: { type: "string", maxLength: 64 }
    }
  },
  [MESSAGE_TYPES.ENTITY_SPAWN]: {
    fields: {
      entityId: { type: "string", required: true, maxLength: 128 },
      kind: { type: "string", required: true, maxLength: 32 },
      position: { type: "vector" },
      state: { type: "object" }
    }
  },
  [MESSAGE_TYPES.ENTITY_UPDATE]: {
    fields: {
      entityId: { type: "string", required: true, maxLength: 128 },
      position: { type: "vector" },
      state: { type: "object" }
    }
  },
  [MESSAGE_TYPES.ENTITY_REMOVE]: {
    fields: {
      entityId: { type: "string", required: true, maxLength: 128 }
    }
  },
  [MESSAGE_TYPES.INTERACTION_REQUEST]: {
    fields: {
      interactionId: { type: "string", maxLength: 64 },
      kind: { type: "enum", required: true, values: INTERACTION_KINDS },
      targetUserId: { type: "string", maxLength: 64 },
      targetEntityId: { type: "string", maxLength: 128 }
    }
  },
  [MESSAGE_TYPES.INTERACTION_ACCEPTED]: {
    fields: {
      interactionId: { type: "string", required: true, maxLength: 64 }
    }
  },
  [MESSAGE_TYPES.INTERACTION_REJECTED]: {
    fields: {
      interactionId: { type: "string", maxLength: 64 },
      code: { type: "string", required: true, maxLength: 48 },
      message: { type: "string", required: true, maxLength: 200 }
    }
  },
  [MESSAGE_TYPES.INTERACTION_COMPLETED]: {
    fields: {
      interactionId: { type: "string", required: true, maxLength: 64 }
    }
  }
});

function checkFieldValue(spec, value) {
  switch (spec.type) {
    case "string":
      if (typeof value !== "string") return "必须是字符串";
      if (spec.maxLength && value.length > spec.maxLength) return `长度不能超过 ${spec.maxLength}`;
      return null;
    case "int":
      if (!Number.isInteger(value)) return "必须是整数";
      if (spec.min !== undefined && value < spec.min) return `不能小于 ${spec.min}`;
      if (spec.max !== undefined && value > spec.max) return `不能大于 ${spec.max}`;
      return null;
    case "number":
      if (!isFiniteNumber(value)) return "必须是有限数字";
      if (spec.min !== undefined && value < spec.min) return `不能小于 ${spec.min}`;
      if (spec.max !== undefined && value > spec.max) return `不能大于 ${spec.max}`;
      return null;
    case "bool":
      if (typeof value !== "boolean") return "必须是布尔值";
      return null;
    case "enum":
      if (typeof value !== "string" || !spec.values.includes(value)) return "取值不在允许范围内";
      return null;
    case "vector":
      if (!isVector(value)) return "必须是 x/y/z 三个有限数字";
      return null;
    case "cell":
      if (!isCell(value)) return "必须是整数格坐标";
      return null;
    case "cells": {
      if (!Array.isArray(value)) return "必须是数组";
      if (value.length > NET_CONFIG.maxDeltaCellsPerMessage) return "格子数量过多";
      for (const cell of value) {
        if (!isCell(cell)) return "格子坐标必须是整数";
        if (!Number.isInteger(cell.blockId)) return "格子方块编号必须是整数";
      }
      return null;
    }
    case "commands": {
      if (!Array.isArray(value)) return "必须是数组";
      if (value.length === 0) return "至少要有一条命令";
      if (value.length > NET_CONFIG.maxCommandsPerBatch) {
        return `一次最多提交 ${NET_CONFIG.maxCommandsPerBatch} 条命令`;
      }
      for (const cmd of value) {
        const shape = validateWorldCommandShape(cmd);
        if (!shape.ok) return shape.message || "命令格式非法";
      }
      return null;
    }
    case "players": {
      if (!Array.isArray(value)) return "必须是数组";
      if (value.length > 64) return "玩家数量过多";
      for (const player of value) {
        if (!isPlainObject(player)) return "玩家数据必须是对象";
        if (typeof player.userId !== "string" || !player.userId) return "玩家缺少 userId";
      }
      return null;
    }
    case "entities": {
      if (!Array.isArray(value)) return "必须是数组";
      if (value.length > 256) return "实体数量过多";
      for (const entity of value) {
        if (!isPlainObject(entity)) return "实体数据必须是对象";
        if (typeof entity.entityId !== "string" || !entity.entityId) return "实体缺少 entityId";
      }
      return null;
    }
    case "object":
      if (!isPlainObject(value)) return "必须是对象";
      return null;
    default:
      return "不支持的字段类型";
  }
}

/**
 * 逐类型校验 payload。
 * @param {string} messageType
 * @param {object} payload
 * @param {{fromClient?:boolean}} [opts] fromClient=false 表示这是**服务端发来的**消息：
 *        不再套用「客户端不得自报服务端事实」的反伪造检查
 *        （服务端广播的 player.state 会带 userId/playerId，方向不同不能一刀切）。
 * @returns {{ok:true, payload:object}|{ok:false, code:string, message:string}}
 */
export function validatePayload(messageType, payload, opts = {}) {
  if (!MESSAGE_TYPE_VALUES.includes(messageType)) {
    return fail(NET_CODES.UNKNOWN_MESSAGE_TYPE);
  }
  const body = payload === undefined || payload === null ? {} : payload;
  if (!isPlainObject(body)) {
    return fail(NET_CODES.INVALID_PAYLOAD, "消息内容必须是对象");
  }
  // 反伪造：只有**客户端发出**的消息才不得自报服务端事实（先于字段白名单，给出更明确的错误码）
  const fromClient = opts.fromClient !== false;
  if (fromClient && CLIENT_MESSAGE_TYPES.includes(messageType)) {
    for (const key of FORBIDDEN_CLIENT_PAYLOAD_FIELDS) {
      if (body[key] !== undefined && body[key] !== null) {
        return fail(NET_CODES.UNTRUSTED, `不允许客户端自报：${key}`);
      }
    }
  }
  const schema = PAYLOAD_SCHEMAS[messageType] || { fields: {} };
  const fields = schema.fields || {};
  for (const key of Object.keys(body)) {
    if (!Object.prototype.hasOwnProperty.call(fields, key)) {
      return fail(NET_CODES.INVALID_PAYLOAD, `不允许的字段：${key}`);
    }
  }
  for (const [key, spec] of Object.entries(fields)) {
    const value = body[key];
    if (value === undefined || value === null) {
      if (spec.required) return fail(NET_CODES.INVALID_PAYLOAD, `缺少字段：${key}`);
      continue;
    }
    const problem = checkFieldValue(spec, value);
    if (problem) return fail(NET_CODES.INVALID_PAYLOAD, `${key} ${problem}`);
  }
  // world.command 的顶层协议标记必须与 20.4A 传输层一致
  if (messageType === MESSAGE_TYPES.WORLD_COMMAND
    && body.protocol !== undefined && body.protocol !== null
    && body.protocol !== ORBIT3_PROTOCOL_VERSION) {
    return fail(NET_CODES.INVALID_PAYLOAD, "世界命令协议版本不匹配");
  }
  return { ok: true, payload: body };
}

// ------------------------------------------------------------
// 信封
// ------------------------------------------------------------

/**
 * 构造统一信封。
 * @param {{messageType:string, worldId?:string, sessionId?:string, sequence?:number,
 *          worldRevision?:number, payload?:object, messageId?:string}} input
 */
export function buildEnvelope(input = {}) {
  const source = isPlainObject(input) ? input : {};
  const envelope = {
    protocolVersion: NET_PROTOCOL_VERSION,
    messageType: String(source.messageType || ""),
    messageId: source.messageId ? String(source.messageId) : makeMessageId(),
    worldId: source.worldId ? String(source.worldId) : "",
    sessionId: source.sessionId ? String(source.sessionId) : "",
    sequence: Number.isInteger(source.sequence) ? source.sequence : 0,
    worldRevision: Number.isInteger(source.worldRevision) ? source.worldRevision : 0,
    payload: isPlainObject(source.payload) ? source.payload : {}
  };
  return envelope;
}

/**
 * 校验信封（字段 + 版本 + 类型 + payload）。
 * @param {object} obj
 * @param {{fromClient?:boolean}} [opts] 透传给 payload 校验（见 validatePayload）。
 * @returns {{ok:true, envelope:object}|{ok:false, code:string, message:string}}
 */
export function validateEnvelope(obj, opts = {}) {
  if (!isPlainObject(obj)) {
    return fail(NET_CODES.INVALID_ENVELOPE);
  }
  const version = obj.protocolVersion;
  if (typeof version !== "string" || !version) {
    return fail(NET_CODES.INVALID_ENVELOPE, "缺少协议版本");
  }
  if (!NET_SUPPORTED_PROTOCOL_VERSIONS.includes(version)) {
    return fail(NET_CODES.PROTOCOL_VERSION_MISMATCH);
  }
  const messageType = obj.messageType;
  if (typeof messageType !== "string" || !messageType) {
    return fail(NET_CODES.INVALID_ENVELOPE, "缺少消息类型");
  }
  if (!MESSAGE_TYPE_VALUES.includes(messageType)) {
    return fail(NET_CODES.UNKNOWN_MESSAGE_TYPE);
  }
  if (typeof obj.messageId !== "string" || !obj.messageId || obj.messageId.length > 128) {
    return fail(NET_CODES.INVALID_ENVELOPE, "消息编号非法");
  }
  if (obj.worldId !== undefined && obj.worldId !== null && typeof obj.worldId !== "string") {
    return fail(NET_CODES.INVALID_ENVELOPE, "世界编号非法");
  }
  if (typeof obj.worldId === "string" && obj.worldId.length > 128) {
    return fail(NET_CODES.INVALID_ENVELOPE, "世界编号过长");
  }
  if (obj.sessionId !== undefined && obj.sessionId !== null && typeof obj.sessionId !== "string") {
    return fail(NET_CODES.INVALID_ENVELOPE, "会话编号非法");
  }
  if (typeof obj.sessionId === "string" && obj.sessionId.length > 128) {
    return fail(NET_CODES.INVALID_ENVELOPE, "会话编号过长");
  }
  if (obj.sequence !== undefined && obj.sequence !== null && !Number.isInteger(obj.sequence)) {
    return fail(NET_CODES.INVALID_ENVELOPE, "序号非法");
  }
  if (obj.sequence !== undefined && obj.sequence !== null && obj.sequence < 0) {
    return fail(NET_CODES.INVALID_ENVELOPE, "序号非法");
  }
  if (obj.worldRevision !== undefined && obj.worldRevision !== null && !Number.isInteger(obj.worldRevision)) {
    return fail(NET_CODES.INVALID_ENVELOPE, "世界版本非法");
  }
  if (obj.worldRevision !== undefined && obj.worldRevision !== null && obj.worldRevision < 0) {
    return fail(NET_CODES.INVALID_ENVELOPE, "世界版本非法");
  }
  if (obj.payload !== undefined && obj.payload !== null && !isPlainObject(obj.payload)) {
    return fail(NET_CODES.INVALID_PAYLOAD, "消息内容必须是对象");
  }
  const checked = validatePayload(messageType, obj.payload, opts);
  if (!checked.ok) return checked;
  return {
    ok: true,
    envelope: {
      protocolVersion: version,
      messageType,
      messageId: obj.messageId,
      worldId: typeof obj.worldId === "string" ? obj.worldId : "",
      sessionId: typeof obj.sessionId === "string" ? obj.sessionId : "",
      sequence: Number.isInteger(obj.sequence) ? obj.sequence : 0,
      worldRevision: Number.isInteger(obj.worldRevision) ? obj.worldRevision : 0,
      payload: checked.payload
    }
  };
}

/**
 * 解析并校验一条**收到的**消息。
 *
 * 方向说明：默认按「收到的消息不是客户端自报」处理 —— 即**不**套用
 * 「客户端不得自报 userId/coupleId/worldRevision…」的反伪造检查。
 * 因为服务端广播的 player.state / player.animation / player.action 会带
 * userId + playerId（服务端自己知道是谁发的），若一刀切会被判成 UNTRUSTED 而整条丢弃。
 * 服务端自己收客户端消息时，仍会用 validatePayload 的默认方向（fromClient=true）做反伪造。
 *
 * @param {string|Uint8Array|ArrayBuffer} text
 * @param {{fromClient?:boolean}} [opts] fromClient=true 时按「客户端发来的」处理。
 * @returns {{ok:true, envelope:object}|{ok:false, code:string, message:string}}
 */
export function parseIncoming(text, opts = {}) {
  let raw = "";
  if (typeof text === "string") raw = text;
  else if (text instanceof Uint8Array) raw = new TextDecoder().decode(text);
  else if (text instanceof ArrayBuffer) raw = new TextDecoder().decode(new Uint8Array(text));
  else if (text && typeof text === "object" && typeof text.byteLength === "number") {
    raw = new TextDecoder().decode(new Uint8Array(text));
  } else {
    return fail(NET_CODES.INVALID_ENVELOPE, "消息必须是文本");
  }
  if (messageBytes(raw) > NET_CONFIG.maxMessageBytes) {
    return fail(NET_CODES.MESSAGE_TOO_LARGE);
  }
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return fail(NET_CODES.BAD_JSON);
  }
  return validateEnvelope(parsed, { fromClient: false, ...opts });
}

/**
 * 解析并校验一条**客户端发来的**消息（始终按客户端方向做反伪造）。
 *
 * 与 parseIncoming 的区别只在于「方向」：
 * - parseIncoming(text)            → 收到的消息（默认服务端方向，不套反伪造）
 * - parseClientIncoming(text)      → 客户端发来的消息（套用 FORBIDDEN_CLIENT_PAYLOAD_FIELDS）
 *
 * 服务端（src/world-room.js）统一用这个入口收客户端消息，避免同一函数两种语义。
 *
 * @param {string|Uint8Array|ArrayBuffer} text
 * @returns {{ok:true, envelope:object}|{ok:false, code:string, message:string}}
 */
export function parseClientIncoming(text) {
  return parseIncoming(text, { fromClient: true });
}

/** 信封序列化（服务端广播 / 客户端发送共用）。 */
export function serializeEnvelope(envelope) {
  return JSON.stringify(envelope);
}

/** 该消息类型是否允许由客户端发送。 */
export function isClientMessageType(messageType) {
  return CLIENT_MESSAGE_TYPES.includes(messageType);
}
