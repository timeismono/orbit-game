// ============================================================
// ORBIT 20.4B-1 · 实时协议单测（src/engine3d/multiplayer/protocol.mjs）
// ------------------------------------------------------------
// 「一份协议定义，两端共用」：这里锁定它的行为，
// 防止客户端与服务端偷偷分叉。
// 运行：node test\orbit3-204b-protocol.mjs
// ============================================================

import {
  NET_PROTOCOL_VERSION,
  NET_SUPPORTED_PROTOCOL_VERSIONS,
  NET_CONFIG,
  MESSAGE_TYPES,
  MESSAGE_TYPE_VALUES,
  MESSAGE_CATEGORIES,
  MESSAGE_TYPE_CATEGORY,
  CLIENT_MESSAGE_TYPES,
  SERVER_MESSAGE_TYPES,
  PLAYER_ANIMATIONS,
  PLAYER_ACTIONS,
  INTERACTION_KINDS,
  NET_CODES,
  netMessage,
  FORBIDDEN_CLIENT_PAYLOAD_FIELDS,
  makeMessageId,
  messageBytes,
  buildEnvelope,
  validateEnvelope,
  validatePayload,
  parseIncoming,
  parseClientIncoming,
  serializeEnvelope,
  isClientMessageType
} from "../src/engine3d/multiplayer/protocol.mjs";
import { buildWorldCommand } from "../src/orbit3-protocol.mjs";

let passed = 0;
let failed = 0;
const failures = [];

function ok(name, cond, detail) {
  if (cond) {
    passed += 1;
    console.log(`ok - ${name}`);
  } else {
    failed += 1;
    failures.push(name);
    console.log(`not ok - ${name}${detail !== undefined ? ` :: ${JSON.stringify(detail)}` : ""}`);
  }
}

function eq(name, actual, expected) {
  ok(name, actual === expected, { actual, expected });
}

function cmd(over = {}) {
  return buildWorldCommand({
    operationId: "op_test_0000001",
    operationType: "placeBlock",
    target: { x: 1, y: 2, z: 3 },
    blockId: 5,
    rotation: 0,
    ...over
  });
}

// ------------------------------------------------------------
// 1) 常量与版本
// ------------------------------------------------------------
console.log("\n## 1. 常量与版本");
eq("协议版本", NET_PROTOCOL_VERSION, "orbit3-realtime/v1");
eq("兼容版本只有一个", NET_SUPPORTED_PROTOCOL_VERSIONS.length, 1);
ok("兼容版本包含当前版本", NET_SUPPORTED_PROTOCOL_VERSIONS.includes(NET_PROTOCOL_VERSION));
eq("消息类型总数 27", MESSAGE_TYPE_VALUES.length, 27);
eq("session.join 在类型表里", MESSAGE_TYPES.SESSION_JOIN, "session.join");
eq("world.operation.accepted 在类型表里", MESSAGE_TYPES.WORLD_OPERATION_ACCEPTED, "world.operation.accepted");
ok("每个消息类型都有分类", MESSAGE_TYPE_VALUES.every((t) => !!MESSAGE_TYPE_CATEGORY[t]));
eq("分类数量 6", Object.keys(MESSAGE_CATEGORIES).length, 6);
ok("客户端类型都是已知类型", CLIENT_MESSAGE_TYPES.every((t) => MESSAGE_TYPE_VALUES.includes(t)));
ok("服务端类型都是已知类型", SERVER_MESSAGE_TYPES.every((t) => MESSAGE_TYPE_VALUES.includes(t)));
eq("客户端类型数 8", CLIENT_MESSAGE_TYPES.length, 8);
eq("客户端与服务端类型不重叠",
  CLIENT_MESSAGE_TYPES.filter((t) => SERVER_MESSAGE_TYPES.includes(t)).length, 0);
ok("客户端类型不含服务端专用类型", !CLIENT_MESSAGE_TYPES.includes(MESSAGE_TYPES.SESSION_ACCEPTED));
ok("isClientMessageType 正确", isClientMessageType(MESSAGE_TYPES.PLAYER_STATE) === true
  && isClientMessageType(MESSAGE_TYPES.SESSION_ACCEPTED) === false);

// 网络参数集中配置
ok("maxMessageBytes 是正整数", Number.isInteger(NET_CONFIG.maxMessageBytes) && NET_CONFIG.maxMessageBytes > 0);
ok("心跳间隔在 5–60 秒之间", NET_CONFIG.heartbeatIntervalMs >= 5000 && NET_CONFIG.heartbeatIntervalMs <= 60000);
ok("上传频率 10–15Hz", NET_CONFIG.stateUploadIntervalMs >= 66 && NET_CONFIG.stateUploadIntervalMs <= 100);
ok("广播频率 10–20Hz", NET_CONFIG.broadcastIntervalMs >= 50 && NET_CONFIG.broadcastIntervalMs <= 100);
ok("插值缓冲 100–180ms", NET_CONFIG.interpolationBufferMs >= 100 && NET_CONFIG.interpolationBufferMs <= 180);
ok("外推上限 150–250ms", NET_CONFIG.extrapolationLimitMs >= 150 && NET_CONFIG.extrapolationLimitMs <= 250);
ok("位置落库间隔 >= 1 秒（禁止逐帧写 D1）", NET_CONFIG.playerStatePersistMs >= 1000);

// 客户端重连 / 表现参数（Lead 指定，必须与客户端共用同一份）
eq("重连退避初始 1000ms", NET_CONFIG.reconnectBaseMs, 1000);
eq("重连退避倍数 2", NET_CONFIG.reconnectFactor, 2);
eq("重连退避上限 15000ms", NET_CONFIG.reconnectMaxMs, 15000);
eq("重连抖动上限 500ms", NET_CONFIG.reconnectJitterMs, 500);
eq("最大自动重连次数 8", NET_CONFIG.maxReconnectAttempts, 8);
eq("静止阈值 0.15", NET_CONFIG.idleSpeedThreshold, 0.15);
eq("位置对齐阈值 2.5", NET_CONFIG.snapDistance, 2.5);
eq("朝向对齐阈值 1.2", NET_CONFIG.snapAngle, 1.2);
eq("位置收敛速率 12", NET_CONFIG.positionLerpRate, 12);
eq("事件去重窗口 32", NET_CONFIG.eventHistorySize, 32);
eq("LOD 切换距离 24", NET_CONFIG.lodDistance, 24);
eq("快照提交宽限 2000ms", NET_CONFIG.snapshotCommitGraceMs, 2000);
eq("单条 delta 格子上限 4096", NET_CONFIG.maxDeltaCellsPerMessage, 4096);
ok("重连退避是递增的", NET_CONFIG.reconnectBaseMs * NET_CONFIG.reconnectFactor <= NET_CONFIG.reconnectMaxMs);

// 错误码与文案
ok("每个错误码都有中文文案",
  Object.values(NET_CODES).every((code) => typeof netMessage(code) === "string" && netMessage(code).length > 0));
ok("未知错误码有兜底文案", typeof netMessage("NOT_A_CODE") === "string" && netMessage("NOT_A_CODE").length > 0);
ok("错误码里含消息过大", !!NET_CODES.MESSAGE_TOO_LARGE);
ok("错误码里含版本不兼容", !!NET_CODES.PROTOCOL_VERSION_MISMATCH);
ok("错误码里含未知类型", !!NET_CODES.UNKNOWN_MESSAGE_TYPE);
ok("错误码里含反伪造", !!NET_CODES.UNTRUSTED);

// ------------------------------------------------------------
// 2) buildEnvelope
// ------------------------------------------------------------
console.log("\n## 2. buildEnvelope");
const env0 = buildEnvelope({ messageType: MESSAGE_TYPES.SESSION_JOIN, worldId: "couple-c1", sessionId: "s1" });
eq("信封协议版本", env0.protocolVersion, NET_PROTOCOL_VERSION);
eq("信封消息类型", env0.messageType, MESSAGE_TYPES.SESSION_JOIN);
ok("自动生成消息编号", typeof env0.messageId === "string" && env0.messageId.length > 0);
eq("信封 worldId", env0.worldId, "couple-c1");
eq("信封 sessionId", env0.sessionId, "s1");
eq("默认序号 0", env0.sequence, 0);
eq("默认世界版本 0", env0.worldRevision, 0);
ok("默认 payload 是对象", !!env0.payload && typeof env0.payload === "object");
const env1 = buildEnvelope({
  messageType: MESSAGE_TYPES.PLAYER_STATE,
  sequence: 12,
  worldRevision: 34,
  payload: { position: { x: 1, y: 2, z: 3 } }
});
eq("信封序号", env1.sequence, 12);
eq("信封世界版本", env1.worldRevision, 34);
eq("信封 payload 透传", env1.payload.position.x, 1);
ok("消息编号唯一", makeMessageId() !== makeMessageId());
ok("serializeEnvelope 是字符串", typeof serializeEnvelope(env0) === "string");
ok("序列化后能解析回来", parseIncoming(serializeEnvelope(env0)).ok === true);

// ------------------------------------------------------------
// 3) validateEnvelope
// ------------------------------------------------------------
console.log("\n## 3. validateEnvelope");
ok("合法信封通过", validateEnvelope(env0).ok === true);
ok("非对象拒绝", validateEnvelope(null).ok === false);
ok("非对象错误码 INVALID_ENVELOPE", validateEnvelope(null).code === NET_CODES.INVALID_ENVELOPE);
ok("版本不兼容拒绝", validateEnvelope({ ...env0, protocolVersion: "orbit3-realtime/v0" }).code === NET_CODES.PROTOCOL_VERSION_MISMATCH);
ok("缺版本拒绝", validateEnvelope({ ...env0, protocolVersion: undefined }).ok === false);
ok("未知类型拒绝", validateEnvelope({ ...env0, messageType: "nope.nope" }).code === NET_CODES.UNKNOWN_MESSAGE_TYPE);
ok("缺消息编号拒绝", validateEnvelope({ ...env0, messageId: "" }).ok === false);
ok("消息编号过长拒绝", validateEnvelope({ ...env0, messageId: "x".repeat(129) }).ok === false);
ok("worldId 类型非法拒绝", validateEnvelope({ ...env0, worldId: 42 }).ok === false);
ok("worldId 过长拒绝", validateEnvelope({ ...env0, worldId: "w".repeat(129) }).ok === false);
ok("sessionId 类型非法拒绝", validateEnvelope({ ...env0, sessionId: {} }).ok === false);
ok("序号非整数拒绝", validateEnvelope({ ...env0, sequence: 1.5 }).ok === false);
ok("负序号拒绝", validateEnvelope({ ...env0, sequence: -1 }).ok === false);
ok("世界版本非整数拒绝", validateEnvelope({ ...env0, worldRevision: "3" }).ok === false);
ok("payload 非对象拒绝", validateEnvelope({ ...env0, payload: [] }).ok === false);
ok("缺 payload 视为空对象", validateEnvelope({ ...env0, payload: undefined }).ok === true);
const envChecked = validateEnvelope(env0);
eq("校验通过的信封补齐默认值", envChecked.envelope.sequence, 0);
eq("校验通过的信封保留消息类型", envChecked.envelope.messageType, MESSAGE_TYPES.SESSION_JOIN);

// ------------------------------------------------------------
// 4) validatePayload —— 逐类型
// ------------------------------------------------------------
console.log("\n## 4. validatePayload");
ok("session.join 空 payload 合法", validatePayload(MESSAGE_TYPES.SESSION_JOIN, {}).ok === true);
ok("session.join 名字过长拒绝",
  validatePayload(MESSAGE_TYPES.SESSION_JOIN, { playerName: "x".repeat(25) }).code === NET_CODES.INVALID_PAYLOAD);
ok("session.join 不允许的字段拒绝",
  validatePayload(MESSAGE_TYPES.SESSION_JOIN, { nope: 1 }).code === NET_CODES.INVALID_PAYLOAD);
ok("session.resume 缺 sessionId 拒绝",
  validatePayload(MESSAGE_TYPES.SESSION_RESUME, {}).code === NET_CODES.INVALID_PAYLOAD);
ok("session.resume 合法", validatePayload(MESSAGE_TYPES.SESSION_RESUME, { sessionId: "s1" }).ok === true);
ok("session.resume 版本负数拒绝",
  validatePayload(MESSAGE_TYPES.SESSION_RESUME, { sessionId: "s1", lastWorldRevision: -1 }).ok === false);
ok("player.state 缺 position 拒绝",
  validatePayload(MESSAGE_TYPES.PLAYER_STATE, {}).code === NET_CODES.INVALID_PAYLOAD);
ok("player.state 合法",
  validatePayload(MESSAGE_TYPES.PLAYER_STATE, { position: { x: 1.5, y: 0, z: -2 } }).ok === true);
ok("player.state NaN 拒绝",
  validatePayload(MESSAGE_TYPES.PLAYER_STATE, { position: { x: NaN, y: 0, z: 0 } }).ok === false);
ok("player.state Infinity 拒绝",
  validatePayload(MESSAGE_TYPES.PLAYER_STATE, { position: { x: Infinity, y: 0, z: 0 } }).ok === false);
ok("player.state 缺分量拒绝",
  validatePayload(MESSAGE_TYPES.PLAYER_STATE, { position: { x: 1, y: 2 } }).ok === false);
ok("player.state 字符串坐标拒绝",
  validatePayload(MESSAGE_TYPES.PLAYER_STATE, { position: { x: "1", y: 2, z: 3 } }).ok === false);
ok("player.animation 合法枚举",
  validatePayload(MESSAGE_TYPES.PLAYER_ANIMATION, { animation: "walk" }).ok === true);
ok("player.animation 非法枚举拒绝",
  validatePayload(MESSAGE_TYPES.PLAYER_ANIMATION, { animation: "fly" }).ok === false);
ok("player.animation 缺字段拒绝",
  validatePayload(MESSAGE_TYPES.PLAYER_ANIMATION, {}).ok === false);
ok("player.action 合法",
  validatePayload(MESSAGE_TYPES.PLAYER_ACTION, { action: "hug" }).ok === true);
ok("player.action 非法动作拒绝",
  validatePayload(MESSAGE_TYPES.PLAYER_ACTION, { action: "fly" }).ok === false);
ok("world.command 缺命令拒绝",
  validatePayload(MESSAGE_TYPES.WORLD_COMMAND, {}).ok === false);
ok("world.command 合法命令",
  validatePayload(MESSAGE_TYPES.WORLD_COMMAND, { commands: [cmd()] }).ok === true);
ok("world.command 空命令数组拒绝",
  validatePayload(MESSAGE_TYPES.WORLD_COMMAND, { commands: [] }).ok === false);
ok("world.command 命令超量拒绝",
  validatePayload(MESSAGE_TYPES.WORLD_COMMAND, { commands: Array.from({ length: 65 }, () => cmd()) }).ok === false);
ok("world.command 命令缺协议拒绝",
  validatePayload(MESSAGE_TYPES.WORLD_COMMAND, { commands: [{ ...cmd(), protocol: "x" }] }).ok === false);
ok("world.command 顶层协议不匹配拒绝",
  validatePayload(MESSAGE_TYPES.WORLD_COMMAND, { protocol: "bad/v9", commands: [cmd()] }).ok === false);
ok("world.command 顶层协议匹配通过",
  validatePayload(MESSAGE_TYPES.WORLD_COMMAND, { protocol: "orbit3-world/v1", commands: [cmd()] }).ok === true);
ok("world.delta 合法",
  validatePayload(MESSAGE_TYPES.WORLD_DELTA, { worldRevision: 3, cells: [{ x: 1, y: 2, z: 3, blockId: 4 }] }).ok === true);
ok("world.delta 缺 cells 拒绝",
  validatePayload(MESSAGE_TYPES.WORLD_DELTA, { worldRevision: 3 }).ok === false);
ok("world.delta 格坐标非整数拒绝",
  validatePayload(MESSAGE_TYPES.WORLD_DELTA, { worldRevision: 3, cells: [{ x: 1.5, y: 2, z: 3, blockId: 4 }] }).ok === false);
ok("world.delta 格缺方块编号拒绝",
  validatePayload(MESSAGE_TYPES.WORLD_DELTA, { worldRevision: 3, cells: [{ x: 1, y: 2, z: 3 }] }).ok === false);
ok("world.operation.rejected 缺文案拒绝",
  validatePayload(MESSAGE_TYPES.WORLD_OPERATION_REJECTED, { operationId: "op1" }).ok === false);
ok("world.operation.rejected 合法",
  validatePayload(MESSAGE_TYPES.WORLD_OPERATION_REJECTED, { operationId: "op1", code: "X", message: "不行" }).ok === true);
ok("entity.spawn 缺 entityId 拒绝",
  validatePayload(MESSAGE_TYPES.ENTITY_SPAWN, { kind: "cat" }).ok === false);
ok("entity.spawn 合法",
  validatePayload(MESSAGE_TYPES.ENTITY_SPAWN, { entityId: "e1", kind: "cat", position: { x: 1, y: 0, z: 2 } }).ok === true);
ok("entity.remove 缺 entityId 拒绝",
  validatePayload(MESSAGE_TYPES.ENTITY_REMOVE, {}).ok === false);
ok("interaction.request 缺 kind 拒绝",
  validatePayload(MESSAGE_TYPES.INTERACTION_REQUEST, {}).ok === false);
ok("interaction.request 非法 kind 拒绝",
  validatePayload(MESSAGE_TYPES.INTERACTION_REQUEST, { kind: "kick" }).ok === false);
ok("interaction.request 合法",
  validatePayload(MESSAGE_TYPES.INTERACTION_REQUEST, { kind: "hug" }).ok === true);
ok("heartbeat.ping 空 payload 合法", validatePayload(MESSAGE_TYPES.HEARTBEAT_PING, {}).ok === true);
ok("未知消息类型拒绝",
  validatePayload("nope.nope", {}).code === NET_CODES.UNKNOWN_MESSAGE_TYPE);
ok("payload 非对象拒绝", validatePayload(MESSAGE_TYPES.SESSION_JOIN, "x").ok === false);

// 反伪造：客户端不得自报身份
ok("客户端消息夹带 userId 拒绝",
  validatePayload(MESSAGE_TYPES.SESSION_JOIN, { userId: "u1" }).code === NET_CODES.UNTRUSTED);
ok("客户端消息夹带 coupleId 拒绝",
  validatePayload(MESSAGE_TYPES.SESSION_JOIN, { coupleId: "c1" }).code === NET_CODES.UNTRUSTED);
ok("客户端消息夹带 worldRevision 拒绝",
  validatePayload(MESSAGE_TYPES.PLAYER_STATE, { position: { x: 0, y: 0, z: 0 }, worldRevision: 5 }).code === NET_CODES.UNTRUSTED);
ok("客户端消息夹带 seed 拒绝",
  validatePayload(MESSAGE_TYPES.PLAYER_STATE, { position: { x: 0, y: 0, z: 0 }, seed: 1 }).code === NET_CODES.UNTRUSTED);
ok("服务端消息允许带 userId",
  validatePayload(MESSAGE_TYPES.PLAYER_JOIN, { userId: "u1" }).ok === true);
ok("禁用字段表覆盖 userId/coupleId",
  FORBIDDEN_CLIENT_PAYLOAD_FIELDS.includes("userId") && FORBIDDEN_CLIENT_PAYLOAD_FIELDS.includes("coupleId"));

// 增量超限语义：truncated / resyncRequired（20.4B-1 收尾）
ok("world.delta 允许 truncated 标记",
  validatePayload(MESSAGE_TYPES.WORLD_DELTA, {
    worldRevision: 3,
    cells: [{ x: 1, y: 2, z: 3, blockId: 4 }],
    truncated: true
  }).ok === true);
ok("world.delta 的 truncated 必须是布尔",
  validatePayload(MESSAGE_TYPES.WORLD_DELTA, {
    worldRevision: 3,
    cells: [{ x: 1, y: 2, z: 3, blockId: 4 }],
    truncated: "yes"
  }).ok === false);
ok("world.delta 仍然拒绝未知字段",
  validatePayload(MESSAGE_TYPES.WORLD_DELTA, {
    worldRevision: 3,
    cells: [{ x: 1, y: 2, z: 3, blockId: 4 }],
    whatever: 1
  }).code === NET_CODES.INVALID_PAYLOAD);
ok("world.resync 允许 resyncRequired/resyncReason",
  validatePayload(MESSAGE_TYPES.WORLD_RESYNC, {
    worldRevision: 3,
    resyncRequired: true,
    resyncReason: "delta-too-large"
  }).ok === true);
ok("world.resync 的 resyncRequired 必须是布尔",
  validatePayload(MESSAGE_TYPES.WORLD_RESYNC, { worldRevision: 3, resyncRequired: 1 }).ok === false);
ok("session.resync 允许 resyncRequired",
  validatePayload(MESSAGE_TYPES.SESSION_RESYNC, { worldRevision: 3, resyncRequired: true }).ok === true);
ok("world.snapshot 允许 resyncRequired",
  validatePayload(MESSAGE_TYPES.WORLD_SNAPSHOT, { worldRevision: 3, resyncRequired: false }).ok === true);
ok("world.operation.accepted 允许 truncated",
  validatePayload(MESSAGE_TYPES.WORLD_OPERATION_ACCEPTED, { operationId: "op1", worldRevision: 3, truncated: true }).ok === true);

// 广播身份字段：服务端在 player.* 广播里带 userId / playerId（客户端据此归属远端玩家）
ok("player.state 允许带 userId/playerId（服务端广播方向）",
  validatePayload(MESSAGE_TYPES.PLAYER_STATE, {
    position: { x: 1, y: 2, z: 3 },
    userId: "u1",
    playerId: "p_u1"
  }, { fromClient: false }).ok === true);
ok("player.animation 允许带 userId/playerId（服务端广播方向）",
  validatePayload(MESSAGE_TYPES.PLAYER_ANIMATION, { animation: "walk", userId: "u1", playerId: "p_u1" }, { fromClient: false }).ok === true);
ok("player.action 允许带 userId/playerId（服务端广播方向）",
  validatePayload(MESSAGE_TYPES.PLAYER_ACTION, { action: "hug", userId: "u1", playerId: "p_u1" }, { fromClient: false }).ok === true);
ok("客户端方向仍然禁止自报 userId（反伪造不放松）",
  validatePayload(MESSAGE_TYPES.PLAYER_STATE, { position: { x: 1, y: 2, z: 3 }, userId: "u1" }).code === NET_CODES.UNTRUSTED);
ok("客户端方向仍然禁止自报 playerId",
  validatePayload(MESSAGE_TYPES.PLAYER_STATE, { position: { x: 1, y: 2, z: 3 }, playerId: "p_u1" }).code === NET_CODES.UNTRUSTED);
ok("收到的服务端消息默认不做反伪造（parseIncoming 方向）",
  parseIncoming(JSON.stringify({
    protocolVersion: NET_PROTOCOL_VERSION,
    messageType: MESSAGE_TYPES.PLAYER_STATE,
    messageId: "m1",
    worldId: "couple-c1",
    payload: { position: { x: 1, y: 2, z: 3 }, userId: "u1", playerId: "p_u1" }
  })).ok === true);
ok("player.state 的 userId 仍是字符串",
  validatePayload(MESSAGE_TYPES.PLAYER_STATE, { position: { x: 1, y: 2, z: 3 }, userId: 7 }, { fromClient: false }).ok === false);
ok("session.resync 允许带 worldId/playerId/sessionId/serverTime",
  validatePayload(MESSAGE_TYPES.SESSION_RESYNC, {
    worldRevision: 3,
    worldId: "couple-c1",
    playerId: "p_u1",
    sessionId: "s1",
    serverTime: 1700000000000
  }, { fromClient: false }).ok === true);
ok("world.resync 允许带 worldId/serverTime",
  validatePayload(MESSAGE_TYPES.WORLD_RESYNC, { worldRevision: 3, worldId: "couple-c1", serverTime: 1700000000000 }, { fromClient: false }).ok === true);

// 位置类拒绝码（与 20.4A 同名同义）
eq("NET_CODES 有 TELEPORT", NET_CODES.TELEPORT, "TELEPORT");
eq("NET_CODES 有 OUT_OF_BOUNDS", NET_CODES.OUT_OF_BOUNDS, "OUT_OF_BOUNDS");
eq("NET_CODES 有 ACTOR_POSITION_UNKNOWN", NET_CODES.ACTOR_POSITION_UNKNOWN, "ACTOR_POSITION_UNKNOWN");
eq("NET_CODES 有 WORLD_STORE_UNAVAILABLE", NET_CODES.WORLD_STORE_UNAVAILABLE, "WORLD_STORE_UNAVAILABLE");
ok("TELEPORT 有中文文案", /[一-龥]/.test(netMessage(NET_CODES.TELEPORT)));
ok("OUT_OF_BOUNDS 有中文文案", /[一-龥]/.test(netMessage(NET_CODES.OUT_OF_BOUNDS)));
ok("ACTOR_POSITION_UNKNOWN 有中文文案", /[一-龥]/.test(netMessage(NET_CODES.ACTOR_POSITION_UNKNOWN)));
ok("WORLD_STORE_UNAVAILABLE 有中文文案", /[一-龥]/.test(netMessage(NET_CODES.WORLD_STORE_UNAVAILABLE)));

// ------------------------------------------------------------
// 5) parseIncoming
// ------------------------------------------------------------
console.log("\n## 5. parseIncoming");
ok("解析合法文本", parseIncoming(JSON.stringify(env0)).ok === true);
ok("解析非法 JSON 拒绝", parseIncoming("{not json").code === NET_CODES.BAD_JSON);
ok("超大消息拒绝", parseIncoming(JSON.stringify({ ...env0, messageId: "x".repeat(40000) })).code === NET_CODES.MESSAGE_TOO_LARGE);
ok("非文本拒绝", parseIncoming(42).ok === false);
ok("解析 Uint8Array", parseIncoming(new TextEncoder().encode(JSON.stringify(env0))).ok === true);
const parsedText = parseIncoming(JSON.stringify(env0));
eq("解析后消息类型一致", parsedText.envelope.messageType, MESSAGE_TYPES.SESSION_JOIN);
ok("解析后 payload 被补齐", !!parsedText.envelope.payload && typeof parsedText.envelope.payload === "object");
ok("messageBytes 计算字节数", messageBytes("abc") === 3);
ok("messageBytes 中文按 UTF-8 算", messageBytes("中") === 3);

// 5b) parseClientIncoming：与 parseIncoming 的方向差异
const clientSelfReport = JSON.stringify({
  protocolVersion: NET_PROTOCOL_VERSION,
  messageType: MESSAGE_TYPES.PLAYER_STATE,
  messageId: "m_dir_1",
  worldId: "couple-c1",
  payload: { position: { x: 1, y: 2, z: 3 }, userId: "u1" }
});
ok("parseIncoming 默认按收到的消息处理（服务端方向，不套反伪造）",
  parseIncoming(clientSelfReport).ok === true);
ok("parseClientIncoming 按客户端方向处理（自报 userId 被拒）",
  parseClientIncoming(clientSelfReport).code === NET_CODES.UNTRUSTED);
ok("parseClientIncoming 解析合法客户端消息",
  parseClientIncoming(JSON.stringify(env0)).ok === true);
ok("parseClientIncoming 同样拒绝坏 JSON",
  parseClientIncoming("{not json").code === NET_CODES.BAD_JSON);

// ------------------------------------------------------------
// 6) 安全与边界
// ------------------------------------------------------------
console.log("\n## 6. 安全与边界");
ok("会话令牌字段在禁用表里", FORBIDDEN_CLIENT_PAYLOAD_FIELDS.includes("token"));
ok("sessionId 不在禁用表里（由服务端分配，不是凭证）", !FORBIDDEN_CLIENT_PAYLOAD_FIELDS.includes("sessionId"));
ok("信封里没有 token 字段", !("token" in env0));
ok("动画枚举至少 8 个", PLAYER_ANIMATIONS.length >= 8);
ok("动作枚举至少 8 个", PLAYER_ACTIONS.length >= 8);
ok("互动类型至少 4 个", INTERACTION_KINDS.length >= 4);
ok("动画枚举里没有未知动作", !PLAYER_ANIMATIONS.includes("unknown"));
ok("玩家状态消息分类正确", MESSAGE_TYPE_CATEGORY[MESSAGE_TYPES.PLAYER_STATE] === MESSAGE_CATEGORIES.PLAYER);
ok("世界命令消息分类正确", MESSAGE_TYPE_CATEGORY[MESSAGE_TYPES.WORLD_COMMAND] === MESSAGE_CATEGORIES.WORLD);
ok("心跳消息分类正确", MESSAGE_TYPE_CATEGORY[MESSAGE_TYPES.HEARTBEAT_PING] === MESSAGE_CATEGORIES.HEARTBEAT);

console.log(`\n通过 ${passed} / 失败 ${failed}`);
if (failed) {
  console.log(`失败用例：\n- ${failures.join("\n- ")}`);
  process.exit(1);
}
