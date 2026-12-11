// ============================================================
// ORBIT 20.4B-1 · WorldRoom（实时房间）离线单测
// ------------------------------------------------------------
// 用「假 ctx + 假 D1」把 Durable Object 跑在 Node 里：
//   * 鉴权 / 归属 / 协议版本 / 升级
//   * 权威建造（复用 20.4A 的 executeBatch：幂等 + 两级 CAS）
//   * 高频状态只广播不落库、心跳节流落库
//   * 连接接管 / 断开广播 / 跨情侣隔离 / 会话恢复
// 运行：node test\world-room.test.mjs
// ============================================================

import { WorldRoom, CLOSE_CODES, handleWorldRoom } from "../src/world-room.js";
import {
  MESSAGE_TYPES,
  NET_CODES,
  NET_CONFIG,
  NET_PROTOCOL_VERSION,
  buildEnvelope,
  serializeEnvelope,
  messageBytes
} from "../src/engine3d/multiplayer/protocol.mjs";
import * as proto from "../src/orbit3-protocol.mjs";
import * as world from "../src/orbit3-world.mjs";
import * as store from "../src/orbit3-store.mjs";
import { BLOCK } from "../src/engine3d/voxel/blocks.mjs";
import { sha256Hex } from "../src/session.js";
import { makeFakeEnv, nowMs } from "./support/fake-d1.mjs";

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

// ------------------------------------------------------------
// 假 WebSocket / 假 Durable Object 上下文
// ------------------------------------------------------------

class FakeSocket {
  constructor(label = "ws") {
    this.label = label;
    this.sent = [];
    this.closed = null;
    this.attachment = null;
  }

  send(text) {
    this.sent.push(text);
  }

  close(code, reason) {
    this.closed = { code, reason };
  }

  serializeAttachment(obj) {
    this.attachment = obj;
  }

  /** 取最近一条指定类型的消息（已解析）。 */
  last(type) {
    for (let i = this.sent.length - 1; i >= 0; i -= 1) {
      const env = JSON.parse(this.sent[i]);
      if (env.messageType === type) return env;
    }
    return null;
  }

  /** 取全部指定类型的消息。 */
  all(type) {
    return this.sent
      .map((text) => JSON.parse(text))
      .filter((env) => env.messageType === type);
  }

  clear() {
    this.sent = [];
  }
}

class FakeStorage {
  constructor() {
    this.map = new Map();
  }

  async get(key) {
    return this.map.has(key) ? this.map.get(key) : undefined;
  }

  async put(key, value) {
    this.map.set(key, value);
  }

  async delete(key) {
    this.map.delete(key);
  }
}

class FakeCtx {
  constructor() {
    this.storage = new FakeStorage();
    this.accepted = [];
  }

  acceptWebSocket(ws) {
    this.accepted.push(ws);
  }

  getWebSockets() {
    return this.accepted.slice();
  }

  blockConcurrencyWhile(fn) {
    return fn();
  }
}

/** 全局的 WebSocketPair 替身（Node 里没有）。 */
globalThis.WebSocketPair = function FakeWebSocketPair() {
  return { 0: new FakeSocket("client"), 1: new FakeSocket("server") };
};

/** 造一个升级请求。 */
function upgradeRequest(path = "/api/world/ws", { cookie = "wm_sid=tok", protocol = "", worldId = "" } = {}) {
  const headers = { Upgrade: "websocket" };
  if (cookie) headers.cookie = cookie;
  if (protocol) headers["x-orbit3-protocol"] = protocol;
  const query = [];
  if (protocol) query.push(`protocol=${encodeURIComponent(protocol)}`);
  if (worldId) query.push(`worldId=${encodeURIComponent(worldId)}`);
  const url = "http://127.0.0.1:8787" + path + (query.length ? "?" + query.join("&") : "");
  return new Request(url, { headers });
}

/** 造一个房间实例（并覆写升级响应，Node 没有 101 响应）。 */
function makeRoom(env, ctx = new FakeCtx()) {
  const room = new WorldRoom(ctx, env);
  room.buildUpgradeResponse = (client) => ({ status: 101, webSocket: client });
  return { room, ctx };
}

/** 发一条消息给房间。 */
async function send(room, socket, messageType, payload = {}, extra = null) {
  const envelope = buildEnvelope({
    messageType,
    worldId: room.worldId,
    sequence: 1,
    payload
  });
  if (extra && typeof extra === "object") Object.assign(envelope, extra);
  await room.webSocketMessage(socket, serializeEnvelope(envelope));
  return envelope;
}

/** 直接塞一条原始文本（测坏 JSON / 超大消息）。 */
async function sendRaw(room, socket, text) {
  await room.webSocketMessage(socket, text);
}

/** 加一个用户 + 登录会话（返回 cookie）。 */
async function addUser(tables, userId, nick, token, coupleId = null) {
  tables.users.push({ id: userId, email: `${userId}@b.c`, nick_name: nick, status: "active" });
  tables.sessions.push({
    id: `sess_${userId}`,
    user_id: userId,
    token_hash: await sha256Hex(token),
    expires_at: nowMs() + 3600000,
    revoked_at: 0,
    last_seen_at: nowMs()
  });
  if (coupleId) {
    tables.couple_members.push({
      id: `m_${userId}`,
      couple_id: coupleId,
      user_id: userId,
      status: "active",
      joined_at: 1
    });
  }
  return `wm_sid=${token}`;
}

/** 在真实生成的世界里找「地面 + 相邻可放格」。 */
function findSpots(state) {
  const w = state.world;
  const solid = (x, y, z) => {
    const id = w.get(x, y, z);
    return id !== BLOCK.AIR && id !== BLOCK.WATER;
  };
  for (let z = 1; z < w.sizeZ - 2; z += 1) {
    for (let x = 1; x < w.sizeX - 2; x += 1) {
      const y = w.standHeight(x, z);
      if (!Number.isFinite(y) || y < 2) continue;
      const groundY = y - 1;
      if (!solid(x, groundY, z)) continue;
      const nx = x + 1;
      if (w.standHeight(nx, z) !== y) continue;
      if (!solid(nx, groundY, z)) continue;
      if (w.get(nx, groundY + 1, z) !== BLOCK.AIR) continue;
      return {
        actor: { x: x + 0.5, y, z: z + 0.5 },
        placeTarget: { x: nx, y: groundY + 1, z },
        removeTarget: { x: nx, y: groundY, z },
        groundY
      };
    }
  }
  return null;
}

// ============================================================
// 1) 接入：鉴权 / 归属 / 协议版本 / 升级
// ============================================================
console.log("\n## 1. 接入与鉴权");
{
  const { env } = makeFakeEnv({ coupleId: "c1" });
  const { room, ctx } = makeRoom(env);

  const plain = await room.fetch(new Request("http://127.0.0.1:8787/api/world/ws"));
  eq("非 WebSocket 请求被拒（426）", plain.status, 426);

  const noAuth = await room.fetch(upgradeRequest("/api/world/ws", { cookie: "" }));
  eq("未登录被拒（401）", noAuth.status, 401);
  const noAuthBody = await noAuth.json();
  eq("未登录错误码", noAuthBody.code, NET_CODES.NOT_AUTHENTICATED);
  ok("未登录错误有中文文案", typeof noAuthBody.message === "string" && /[一-龥]/.test(noAuthBody.message));

  const badProto = await room.fetch(upgradeRequest("/api/world/ws", { protocol: "orbit3-realtime/v0" }));
  eq("协议版本不兼容被拒（426）", badProto.status, 426);
  const badProtoBody = await badProto.json();
  eq("协议不兼容错误码", badProtoBody.code, NET_CODES.PROTOCOL_VERSION_MISMATCH);

  const foreign = await room.fetch(upgradeRequest("/api/world/ws", { worldId: "couple-c2" }));
  eq("指定别人的世界被拒（403）", foreign.status, 403);
  const foreignBody = await foreign.json();
  eq("越权世界错误码", foreignBody.code, NET_CODES.FORBIDDEN_WORLD);

  const res = await room.fetch(upgradeRequest());
  eq("正常连接返回 101", res.status, 101);
  eq("服务端 socket 已交给运行时", ctx.accepted.length, 1);
  const server = ctx.accepted[0];
  ok("连接携带了归属信息", !!server.attachment && server.attachment.userId === "u1");
  eq("连接上的世界由服务端推导", room.worldId, "couple-c1");
  ok("房间只登记了一条连接", room.sockets.size === 1);
  ok("令牌没有出现在 URL 里", !upgradeRequest().url.includes("tok"));
  ok("房间状态已写入 DO 存储", !!(await ctx.storage.get("world-room-state")));
}

// ============================================================
// 2) 会话加入与在线状态广播
// ============================================================
console.log("\n## 2. 会话加入与广播");
{
  const { env, tables } = makeFakeEnv({ coupleId: "c1" });
  const cookieB = await addUser(tables, "u2", "B", "tok2", "c1");
  const { room, ctx } = makeRoom(env);

  const resA = await room.fetch(upgradeRequest("/api/world/ws"));
  const serverA = ctx.accepted[0];
  const resB = await room.fetch(upgradeRequest("/api/world/ws", { cookie: cookieB }));
  const serverB = ctx.accepted[1];
  eq("两个用户都能连上", resA.status === 101 && resB.status === 101, true);

  await send(room, serverA, MESSAGE_TYPES.SESSION_JOIN, { playerName: "阿离" });
  const accepted = serverA.last(MESSAGE_TYPES.SESSION_ACCEPTED);
  ok("新人收到 session.accepted", !!accepted);
  eq("session.accepted 带 playerId", typeof accepted.payload.playerId, "string");
  eq("session.accepted 带世界 id", accepted.payload.worldId, "couple-c1");
  eq("session.accepted 带协议版本", accepted.payload.protocolVersion, NET_PROTOCOL_VERSION);
  ok("session.accepted 带在线玩家快照", Array.isArray(accepted.payload.players) && accepted.payload.players.length >= 1);
  ok("广播内容里没有令牌", !JSON.stringify(accepted.payload).includes("tok2"));
  const snapshot = serverA.last(MESSAGE_TYPES.WORLD_SNAPSHOT);
  ok("入会后收到 world.snapshot", !!snapshot);
  ok("快照带世界版本", snapshot && Number.isFinite(snapshot.payload.worldRevision));
  ok("快照带玩家表", snapshot && Array.isArray(snapshot.payload.players));
  ok("快照带实体表", snapshot && Array.isArray(snapshot.payload.entities));

  await send(room, serverB, MESSAGE_TYPES.SESSION_JOIN, { playerName: "小星" });
  const join = serverA.last(MESSAGE_TYPES.PLAYER_JOIN);
  ok("别人收到 player.join", !!join);
  eq("player.join 是新玩家", join.payload.userId, "u2");
  const presence = serverA.last(MESSAGE_TYPES.PLAYER_PRESENCE);
  ok("别人收到 player.presence", !!presence);
  eq("在线人数正确", presence.payload.players.length, 2);
  const acceptedB = serverB.last(MESSAGE_TYPES.SESSION_ACCEPTED);
  eq("新人快照里能看到自己", acceptedB.payload.players.some((p) => p.userId === "u2"), true);
}

// ============================================================
// 3) 心跳：会话与情侣关系复查 + 位置节流落库
// ============================================================
console.log("\n## 3. 心跳与落库节流");
{
  const { env, tables } = makeFakeEnv({ coupleId: "c1" });
  const { room, ctx } = makeRoom(env);
  await room.fetch(upgradeRequest());
  const server = ctx.accepted[0];
  await send(room, server, MESSAGE_TYPES.SESSION_JOIN, {});

  await send(room, server, MESSAGE_TYPES.HEARTBEAT_PING, { clientTime: 123 });
  const pong = server.last(MESSAGE_TYPES.HEARTBEAT_PONG);
  ok("心跳有 pong", !!pong);
  eq("pong 回显客户端时间", pong.payload.clientTime, 123);
  ok("pong 带服务端时间", Number.isFinite(pong.payload.serverTime));

  // 高频状态：只在内存广播，落库按窗口
  const pos = { x: 1.5, y: 4, z: 1.5 };
  for (let i = 0; i < 5; i += 1) {
    await send(room, server, MESSAGE_TYPES.PLAYER_STATE, { position: pos });
  }
  const actorRows = tables.orbit3_entities.filter((r) => r.kind === "actor");
  ok("高频状态不会每帧写库", actorRows.length <= 1, actorRows.length);
  const chunkRows = tables.orbit3_chunks.filter((r) => r.world_id === "couple-c1");
  eq("玩家状态不写世界区块", chunkRows.length, 0);

  // 情侣关系失效 → 主动断开
  tables.couple_members[0].status = "left";
  await send(room, server, MESSAGE_TYPES.HEARTBEAT_PING, { clientTime: 1 });
  ok("解绑后心跳会断开连接", !!server.closed, server.closed);
  eq("断开码是 NOT_MEMBER", server.closed && server.closed.code, CLOSE_CODES.NOT_MEMBER);
}

// ============================================================
// 4) 权威建造：复用 20.4A 的 executeBatch
// ============================================================
console.log("\n## 4. 权威建造");
{
  const { env, tables } = makeFakeEnv({ coupleId: "c1" });
  const cookieB = await addUser(tables, "u2", "B", "tok2", "c1");
  const { room, ctx } = makeRoom(env);
  await room.fetch(upgradeRequest());
  const serverA = ctx.accepted[0];
  await room.fetch(upgradeRequest("/api/world/ws", { cookie: cookieB }));
  const serverB = ctx.accepted[1];
  await send(room, serverA, MESSAGE_TYPES.SESSION_JOIN, {});
  await send(room, serverB, MESSAGE_TYPES.SESSION_JOIN, {});

  // 准备一个真实世界
  const own = await world.resolveOwnership(env, { user: { id: "u1" } });
  const meta = (await world.ensureWorld(env, own.ownership)).meta;
  const state = (await store.getOrbit3World(env, meta.id)).world;
  const spots = findSpots(state);
  ok("能在世界里找到可操作取点", !!spots);

  // 先上报位置（服务端据此做距离判定）
  await send(room, serverA, MESSAGE_TYPES.PLAYER_STATE, { position: spots.actor });
  serverA.clear();
  serverB.clear();

  const cmd = (operationId, target, blockId, expectedTargetVersion = null) => proto.buildWorldCommand({
    operationId,
    worldId: meta.id,
    operationType: proto.OPERATION_TYPE.PLACE_BLOCK,
    target,
    blockId,
    rotation: null,
    expectedTargetVersion
  });

  await send(room, serverA, MESSAGE_TYPES.WORLD_COMMAND, {
    protocol: proto.ORBIT3_PROTOCOL_VERSION,
    commands: [cmd("op_room_000001", spots.placeTarget, BLOCK.PLANK)]
  });
  const opOk = serverA.last(MESSAGE_TYPES.WORLD_OPERATION_ACCEPTED);
  ok("权威命令成功回执", !!opOk, opOk && opOk.payload);
  const delta = serverB.last(MESSAGE_TYPES.WORLD_DELTA);
  ok("其他玩家收到 world.delta", !!delta);
  ok("delta 带目标格", !!delta && delta.payload.cells.length === 1
    && delta.payload.cells[0].x === spots.placeTarget.x
    && delta.payload.cells[0].z === spots.placeTarget.z);
  ok("delta 带发起人", !!delta && delta.payload.actorUserId === "u1");
  ok("delta 带世界版本", !!delta && Number(delta.payload.worldRevision) >= 1);

  // 真的落地了
  const after = (await store.getOrbit3World(env, meta.id)).world;
  eq("方块真的写进世界", after.world.get(spots.placeTarget.x, spots.placeTarget.y, spots.placeTarget.z), BLOCK.PLANK);

  // 幂等：同 operationId 再来一次 → 不重复修改、不重复广播
  const revBefore = Number(tables.orbit3_worlds.find((r) => r.id === meta.id).revision);
  serverB.clear();
  await send(room, serverA, MESSAGE_TYPES.WORLD_COMMAND, {
    protocol: proto.ORBIT3_PROTOCOL_VERSION,
    commands: [cmd("op_room_000001", spots.placeTarget, BLOCK.PLANK)]
  });
  const revAfter = Number(tables.orbit3_worlds.find((r) => r.id === meta.id).revision);
  eq("重复 operationId 不重复修改", revAfter, revBefore);
  eq("重复 operationId 不重复广播", serverB.all(MESSAGE_TYPES.WORLD_DELTA).length, 0);

  // 规则层拒绝 → 明确回执
  serverA.clear();
  await send(room, serverA, MESSAGE_TYPES.WORLD_COMMAND, {
    protocol: proto.ORBIT3_PROTOCOL_VERSION,
    commands: [cmd("op_room_000002", spots.placeTarget, 999)]
  });
  const opBad = serverA.last(MESSAGE_TYPES.WORLD_OPERATION_REJECTED);
  ok("非法方块被拒", !!opBad, opBad && opBad.payload);
  ok("拒绝回执带中文文案", !!opBad && /[一-龥]/.test(opBad.payload.message));

  // 超距 → 拒绝
  serverA.clear();
  await send(room, serverA, MESSAGE_TYPES.WORLD_COMMAND, {
    protocol: proto.ORBIT3_PROTOCOL_VERSION,
    commands: [cmd("op_room_000003", { x: 28, y: 12, z: 28 }, BLOCK.PLANK)]
  });
  ok("超距被拒", !!serverA.last(MESSAGE_TYPES.WORLD_OPERATION_REJECTED));

  // 基岩 → 拒绝
  serverA.clear();
  await send(room, serverA, MESSAGE_TYPES.WORLD_COMMAND, {
    protocol: proto.ORBIT3_PROTOCOL_VERSION,
    commands: [cmd("op_room_000004", { x: 1, y: 0, z: 1 }, BLOCK.PLANK)]
  });
  const bedrock = serverA.last(MESSAGE_TYPES.WORLD_OPERATION_REJECTED);
  ok("基岩不能被操作", !!bedrock, bedrock && bedrock.payload);
  eq("基岩错误码", bedrock && bedrock.payload.code, "BEDROCK_LOCKED");

  // 目标版本冲突 → 拒绝
  serverA.clear();
  await send(room, serverA, MESSAGE_TYPES.WORLD_COMMAND, {
    protocol: proto.ORBIT3_PROTOCOL_VERSION,
    commands: [cmd("op_room_000005", spots.placeTarget, BLOCK.PLANK, 99)]
  });
  const conflict = serverA.last(MESSAGE_TYPES.WORLD_OPERATION_REJECTED);
  ok("目标版本不符被拒", !!conflict, conflict && conflict.payload);
  eq("目标冲突错误码", conflict && conflict.payload.code, "TARGET_CONFLICT");
}

// ============================================================
// 5) 断开广播与连接接管
// ============================================================
console.log("\n## 5. 断开与接管");
{
  const { env, tables } = makeFakeEnv({ coupleId: "c1" });
  const cookieB = await addUser(tables, "u2", "B", "tok2", "c1");
  const { room, ctx } = makeRoom(env);
  await room.fetch(upgradeRequest());
  const serverA = ctx.accepted[0];
  await room.fetch(upgradeRequest("/api/world/ws", { cookie: cookieB }));
  const serverB = ctx.accepted[1];
  await send(room, serverA, MESSAGE_TYPES.SESSION_JOIN, {});
  await send(room, serverB, MESSAGE_TYPES.SESSION_JOIN, {});
  serverA.clear();

  await room.webSocketClose(serverB, 1000, "bye");
  const leave = serverA.last(MESSAGE_TYPES.PLAYER_LEAVE);
  ok("别人收到 player.leave", !!leave);
  eq("leave 是离开的那个人", leave && leave.payload.userId, "u2");
  ok("离开后收到 player.presence", !!serverA.last(MESSAGE_TYPES.PLAYER_PRESENCE));
  eq("在线人数减少", room.playerSnapshot().length, 1);

  // 同账号新连接接管旧连接
  serverA.clear();
  const res2 = await room.fetch(upgradeRequest());
  const serverA2 = ctx.accepted[ctx.accepted.length - 1];
  eq("新连接成功", res2.status, 101);
  const replaced = serverA.last(MESSAGE_TYPES.SESSION_REPLACED);
  ok("旧连接收到 session.replaced", !!replaced);
  eq("旧连接被关闭", serverA.closed && serverA.closed.code, CLOSE_CODES.REPLACED);
  eq("同一账号只保留一个连接", room.byUser.size, 1);
  await send(room, serverA2, MESSAGE_TYPES.SESSION_JOIN, {});
  ok("新连接可以正常入会", !!serverA2.last(MESSAGE_TYPES.SESSION_ACCEPTED));
}

// ============================================================
// 6) 消息健壮性：非法输入必须有明确回包
// ============================================================
console.log("\n## 6. 消息健壮性");
{
  const { env } = makeFakeEnv({ coupleId: "c1" });
  const { room, ctx } = makeRoom(env);
  await room.fetch(upgradeRequest());
  const server = ctx.accepted[0];
  await send(room, server, MESSAGE_TYPES.SESSION_JOIN, {});
  server.clear();

  // 超大消息
  await sendRaw(room, server, "x".repeat(NET_CONFIG.maxMessageBytes + 100));
  const tooBig = server.last(MESSAGE_TYPES.SESSION_REJECTED);
  ok("超大消息被明确拒绝", !!tooBig);
  eq("超大消息错误码", tooBig && tooBig.payload.code, NET_CODES.MESSAGE_TOO_LARGE);
  ok("超大消息后连接被关闭", !!server.closed);
  eq("超大消息关闭码", server.closed && server.closed.code, CLOSE_CODES.TOO_LARGE);

  // 换一条连接继续测其它错误
  const { room: room2, ctx: ctx2 } = makeRoom(env);
  await room2.fetch(upgradeRequest());
  const s2 = ctx2.accepted[0];
  await send(room2, s2, MESSAGE_TYPES.SESSION_JOIN, {});
  s2.clear();

  await sendRaw(room2, s2, "{not json");
  const badJson = s2.last(MESSAGE_TYPES.SESSION_REJECTED);
  ok("坏 JSON 被明确拒绝", !!badJson);
  eq("坏 JSON 错误码", badJson && badJson.payload.code, NET_CODES.BAD_JSON);

  s2.clear();
  await send(room2, s2, "totally.unknown", {});
  const unknown = s2.last(MESSAGE_TYPES.SESSION_REJECTED);
  ok("未知消息类型被拒绝", !!unknown);
  eq("未知类型错误码", unknown && unknown.payload.code, NET_CODES.UNKNOWN_MESSAGE_TYPE);

  s2.clear();
  await send(room2, s2, MESSAGE_TYPES.SESSION_ACCEPTED, {});
  const notAllowed = s2.last(MESSAGE_TYPES.SESSION_REJECTED);
  ok("客户端不能发服务端专用消息", !!notAllowed);
  eq("专用消息错误码", notAllowed && notAllowed.payload.code, NET_CODES.NOT_ALLOWED);

  s2.clear();
  await send(room2, s2, MESSAGE_TYPES.PLAYER_STATE, { position: { x: "a", y: 0, z: 0 } });
  const badPayload = s2.last(MESSAGE_TYPES.SESSION_REJECTED);
  ok("非法负载被拒绝", !!badPayload);
  eq("非法负载错误码", badPayload && badPayload.payload.code, NET_CODES.INVALID_PAYLOAD);

  s2.clear();
  await send(room2, s2, MESSAGE_TYPES.SESSION_JOIN, { userId: "u9" });
  const untrusted = s2.last(MESSAGE_TYPES.SESSION_REJECTED);
  ok("客户端夹带身份字段被拒绝", !!untrusted);
  eq("夹带身份字段错误码", untrusted && untrusted.payload.code, NET_CODES.UNTRUSTED);

  s2.clear();
  await send(room2, s2, MESSAGE_TYPES.HEARTBEAT_PING, {}, { protocolVersion: "orbit3-realtime/v0" });
  const badVersion = s2.last(MESSAGE_TYPES.SESSION_REJECTED);
  ok("信封协议版本不兼容被拒绝", !!badVersion);
  eq("信封版本错误码", badVersion && badVersion.payload.code, NET_CODES.PROTOCOL_VERSION_MISMATCH);

  // 频率限制
  s2.clear();
  let limited = null;
  for (let i = 0; i < NET_CONFIG.maxMessagesPerSecond + 5; i += 1) {
    await send(room2, s2, MESSAGE_TYPES.HEARTBEAT_PING, {});
    const r = s2.last(MESSAGE_TYPES.SESSION_REJECTED);
    if (r && r.payload.code === NET_CODES.RATE_LIMITED) { limited = r; break; }
  }
  ok("超频被明确拒绝", !!limited);
}

// ============================================================
// 7) 会话恢复与跨情侣隔离
// ============================================================
console.log("\n## 7. 会话恢复与隔离");
{
  const { env, tables } = makeFakeEnv({ coupleId: "c1" });
  const { room, ctx } = makeRoom(env);
  await room.fetch(upgradeRequest());
  const server = ctx.accepted[0];
  await send(room, server, MESSAGE_TYPES.SESSION_JOIN, {});
  server.clear();

  await send(room, server, MESSAGE_TYPES.SESSION_RESUME, { sessionId: "s1", lastWorldRevision: 0 });
  const resync = server.last(MESSAGE_TYPES.SESSION_RESYNC);
  ok("恢复请求收到 session.resync", !!resync);
  ok("resync 带玩家快照", !!resync && Array.isArray(resync.payload.players));
  ok("resync 带世界版本", !!resync && Number.isFinite(resync.payload.worldRevision));

  server.clear();
  await send(room, server, MESSAGE_TYPES.SESSION_RESUME, { sessionId: "s1", lastWorldRevision: 999 });
  ok("客户端版本超前时要求重拉", !!server.last(MESSAGE_TYPES.WORLD_RESYNC));

  // 跨情侣隔离：另一个情侣 = 另一个房间
  const other = makeFakeEnv({ coupleId: "c2", user: { id: "u3", email: "c@b.c", nick_name: "C", status: "active" } });
  const { room: roomB, ctx: ctxB } = makeRoom(other.env);
  await roomB.fetch(upgradeRequest("/api/world/ws", { cookie: "wm_sid=tok" }));
  const serverB = ctxB.accepted[0];
  await send(roomB, serverB, MESSAGE_TYPES.SESSION_JOIN, {});
  ok("两个情侣的房间 id 不同", room.worldId !== roomB.worldId, `${room.worldId} vs ${roomB.worldId}`);
  eq("另一个房间的世界是它自己的", roomB.worldId, "couple-c2");
  ok("A 房间看不到 B 的玩家", !room.playerSnapshot().some((p) => p.userId === "u3"));
  ok("B 房间看不到 A 的玩家", !roomB.playerSnapshot().some((p) => p.userId === "u1"));
  const cross = await roomB.fetch(upgradeRequest("/api/world/ws", { cookie: "wm_sid=tok", worldId: "couple-c1" }));
  eq("B 不能连 A 的世界", cross.status, 403);
}

// ============================================================
// 8) 房间状态恢复（DO 存储）
// ============================================================
console.log("\n## 8. 房间状态恢复");
{
  const { env } = makeFakeEnv({ coupleId: "c1" });
  const ctx = new FakeCtx();
  const { room } = makeRoom(env, ctx);
  await room.fetch(upgradeRequest());
  const server = ctx.accepted[0];
  await send(room, server, MESSAGE_TYPES.SESSION_JOIN, {});
  await send(room, server, MESSAGE_TYPES.PLAYER_STATE, { position: { x: 2.5, y: 4, z: 2.5 } });
  await room.persist();
  const saved = await ctx.storage.get("world-room-state");
  ok("存储里有房间世界 id", saved && saved.worldId === "couple-c1");
  ok("存储里有序号", saved && Number(saved.sequence) > 0);

  // 换一个实例（模拟 DO 重建）→ 状态恢复
  const ctx2 = new FakeCtx();
  ctx2.storage = ctx.storage;
  const room2 = new WorldRoom(ctx2, env);
  await room2.ready;
  eq("新实例恢复了世界 id", room2.worldId, "couple-c1");
  eq("新实例恢复了序号", room2.sequence, saved.sequence);
  ok("新实例恢复了玩家", room2.players.size >= 1);
}

// ============================================================
// 9) Worker 侧入口（src/index.js 的 /api/world/ws）
// ============================================================
console.log("\n## 9. Worker 侧入口");
{
  const { env } = makeFakeEnv({ coupleId: "c1" });
  const calls = [];
  const withRooms = {
    ...env,
    WORLD_ROOMS: {
      idFromName: (name) => { calls.push({ op: "idFromName", name }); return { name }; },
      get: (id) => ({
        fetch: async (request) => {
          calls.push({ op: "fetch", id, url: request.url });
          return { status: 101, upgraded: true, id };
        }
      })
    }
  };

  const noAuth = await handleWorldRoom(upgradeRequest("/api/world/ws", { cookie: "" }), withRooms);
  eq("未登录在升级前被拒（401）", noAuth.status, 401);
  ok("未登录不会调到 Durable Object", calls.length === 0, calls);

  const lonely = makeFakeEnv({});
  const noCouple = await handleWorldRoom(upgradeRequest("/api/world/ws"), { ...withRooms, DB: lonely.db });
  eq("没有情侣关系被拒（403）", noCouple.status, 403);

  const res = await handleWorldRoom(upgradeRequest("/api/world/ws"), withRooms);
  ok("鉴权通过后转交 Durable Object", res && res.status === 101, res);
  const idCall = calls.find((c) => c.op === "idFromName");
  eq("worldId 由服务端推导", idCall && idCall.name, "couple-c1");
  ok("转交时带上了原请求", calls.some((c) => c.op === "fetch" && c.url.includes("/api/world/ws")));

  const foreign = await handleWorldRoom(upgradeRequest("/api/world/ws", { worldId: "couple-c9" }), withRooms);
  eq("客户端指定别人的世界被拒（403）", foreign.status, 403);

  const noBinding = await handleWorldRoom(upgradeRequest("/api/world/ws"), { ...env });
  eq("未绑定 WORLD_ROOMS 时 503", noBinding.status, 503);
}

// ============================================================
// 10) P3：宠物实体骨架（entity.spawn / update / remove）
// ============================================================
console.log("\n## 10. 宠物实体骨架");
{
  const { env, tables } = makeFakeEnv({ coupleId: "c1" });
  const cookieB = await addUser(tables, "u2", "B", "tok2", "c1");
  const { room, ctx } = makeRoom(env);
  await room.fetch(upgradeRequest());
  const serverA = ctx.accepted[0];
  await room.fetch(upgradeRequest("/api/world/ws", { cookie: cookieB }));
  const serverB = ctx.accepted[1];
  await send(room, serverA, MESSAGE_TYPES.SESSION_JOIN, { playerName: "阿离" });
  await send(room, serverB, MESSAGE_TYPES.SESSION_JOIN, { playerName: "小星" });

  const spawns = serverB.all(MESSAGE_TYPES.ENTITY_SPAWN);
  ok("进房会生成宠物实体", spawns.length >= 1, spawns.length);
  const pet = spawns[0];
  ok("实体 id 里带 worldId", String(pet.payload.entityId).startsWith("couple-c1:"), pet.payload.entityId);
  eq("实体类型是 pet", pet.payload.kind, "pet");
  ok("行为决策标记为未共享", pet.payload.state && pet.payload.state.ai === "pending-shared", pet.payload.state);
  eq("行为未共享的显式标记", pet.payload.state.behaviorShared, false);
  eq("宠物有跟随目标", pet.payload.state.followTarget, "p_u1");
  eq("宠物有动画状态", pet.payload.state.animation, "idle");
  ok("宠物有猫屋位置（可选）", "home" in pet.payload.state);
  eq("房间里存着这只宠物", room.entities.size, 2);

  // 玩家移动 → 宠物跟随（entity.update）
  serverA.clear();
  serverB.clear();
  await send(room, serverA, MESSAGE_TYPES.PLAYER_STATE, {
    position: { x: 3, y: 4, z: 5 }, rotation: { x: 0, y: 0, z: 0 }, velocity: { x: 0, y: 0, z: 0 }, moving: true
  });
  const updates = serverB.all(MESSAGE_TYPES.ENTITY_UPDATE);
  ok("宠物跟随会广播 entity.update", updates.length >= 1, updates.length);
  const follow = updates.find((u) => u.payload.entityId === pet.payload.entityId);
  ok("跟的是自己那只宠物", !!follow);
  eq("宠物位置跟到玩家身上", follow && follow.payload.position.x, 3);

  // 客户端不能发实体消息
  serverA.clear();
  await send(room, serverA, MESSAGE_TYPES.ENTITY_SPAWN, { entityId: "couple-c1:pet:x", kind: "pet" });
  const rejected = serverA.last(MESSAGE_TYPES.SESSION_REJECTED);
  ok("客户端发 entity.spawn 被拒", !!rejected);
  eq("拒绝码是 NOT_ALLOWED", rejected && rejected.payload.code, NET_CODES.NOT_ALLOWED);

  // 别人的世界的实体不能被本房间改动
  eq("跨世界的实体改不动", room.updateEntity("couple-c9:pet:z", { position: { x: 0, y: 0, z: 0 } }), null);
  eq("跨世界的实体删不掉", room.removeEntity("couple-c9:pet:z"), false);

  // 玩家下线 → 宠物被收走
  serverB.clear();
  await room.webSocketClose(serverA, 1000, "bye");
  const removals = serverB.all(MESSAGE_TYPES.ENTITY_REMOVE);
  ok("玩家下线会移除他的宠物", removals.length >= 1, removals.length);
  eq("移除的是那一只", removals[0] && removals[0].payload.entityId, pet.payload.entityId);
  eq("房间里只剩一只宠物", room.entities.size, 1);
}

// ============================================================
// 11) P2：会话恢复（session.resume → session.resync / world.resync）
// ============================================================
console.log("\n## 11. 会话恢复");
{
  const { env, tables } = makeFakeEnv({ coupleId: "c1" });
  const cookieB = await addUser(tables, "u2", "B", "tok2", "c1");
  const { room, ctx } = makeRoom(env);
  await room.fetch(upgradeRequest());
  const serverA = ctx.accepted[0];
  await room.fetch(upgradeRequest("/api/world/ws", { cookie: cookieB }));
  const serverB = ctx.accepted[1];
  await send(room, serverA, MESSAGE_TYPES.SESSION_JOIN, { playerName: "阿离" });
  await send(room, serverB, MESSAGE_TYPES.SESSION_JOIN, { playerName: "小星" });
  await send(room, serverA, MESSAGE_TYPES.PLAYER_STATE, {
    position: { x: 1, y: 2, z: 3 }, rotation: { x: 0, y: 0, z: 0 }, velocity: { x: 0, y: 0, z: 0 }, moving: false
  });
  serverA.clear();
  serverB.clear();

  await send(room, serverA, MESSAGE_TYPES.SESSION_RESUME, { sessionId: "s1", lastWorldRevision: 0 });
  const resync = serverA.last(MESSAGE_TYPES.SESSION_RESYNC);
  ok("恢复时回 session.resync", !!resync);
  ok("resync 带世界版本", Number.isFinite(resync.payload.worldRevision));
  ok("resync 带在线玩家", Array.isArray(resync.payload.players) && resync.payload.players.length >= 2);
  ok("resync 带实体列表", Array.isArray(resync.payload.entities));
  eq("resync 的世界 id 正确", resync.payload.worldId, "couple-c1");

  // 客户端世界版本超前 → 要求整包重拉
  await send(room, serverA, MESSAGE_TYPES.SESSION_RESUME, { sessionId: "s1", lastWorldRevision: 999999 });
  ok("版本超前时给 world.resync", !!serverA.last(MESSAGE_TYPES.WORLD_RESYNC));

  // 断线后重连 → 恢复会话（sessionId 沿用）
  await room.webSocketClose(serverA, 1000, "bye");
  const serverA2 = ctx.accepted[ctx.accepted.length - 1] || null;
  const res2 = await room.fetch(upgradeRequest());
  const serverA3 = ctx.accepted[ctx.accepted.length - 1];
  eq("重连成功", res2.status, 101);
  serverA3.clear();
  await send(room, serverA3, MESSAGE_TYPES.SESSION_RESUME, { sessionId: "s1", lastWorldRevision: room.worldRevision });
  ok("重连后可以恢复会话", !!serverA3.last(MESSAGE_TYPES.SESSION_RESYNC));
  ok("恢复不会把别人的连接顶掉", room.byUser.size >= 1);
  void serverA2;

  // 断线超过恢复窗口（sessionResumeTtlMs）→ 视为新连接，要求重新 join
  await room.webSocketClose(serverA3, 1000, "bye");
  const realNow = room.now.bind(room);
  room.now = () => realNow() + NET_CONFIG.sessionResumeTtlMs + 5000;
  await room.fetch(upgradeRequest());
  const serverLate = ctx.accepted[ctx.accepted.length - 1];
  serverLate.clear();
  await send(room, serverLate, MESSAGE_TYPES.SESSION_RESUME, { sessionId: "s1", lastWorldRevision: 0 });
  const expired = serverLate.last(MESSAGE_TYPES.SESSION_REPLACED);
  ok("超过恢复窗口的 resume 被拒", !!expired);
  eq("过期错误码是 SESSION_EXPIRED", expired && expired.payload.code, NET_CODES.SESSION_EXPIRED);
  eq("过期后连接被关闭", serverLate.closed && serverLate.closed.code, CLOSE_CODES.EXPIRED);
  ok("过期后不会回 resync", !serverLate.last(MESSAGE_TYPES.SESSION_RESYNC));
  room.now = realNow;
}

// ============================================================
// 12) 高频状态消息单独限流（maxStateMessagesPerSecond）
// ============================================================
console.log("\n## 12. 状态消息单独限流");
{
  const { env } = makeFakeEnv({ coupleId: "c1" });
  const { room, ctx } = makeRoom(env);
  await room.fetch(upgradeRequest());
  const server = ctx.accepted[0];
  await send(room, server, MESSAGE_TYPES.SESSION_JOIN, {});
  server.clear();

  let rejectedAt = -1;
  for (let i = 0; i < NET_CONFIG.maxStateMessagesPerSecond + 5; i += 1) {
    await send(room, server, MESSAGE_TYPES.PLAYER_STATE, {
      position: { x: i * 0.01, y: 1, z: 0 }, rotation: { x: 0, y: 0, z: 0 }, velocity: { x: 0, y: 0, z: 0 }, moving: true
    });
    const rej = server.last(MESSAGE_TYPES.SESSION_REJECTED);
    if (rej && rej.payload.code === NET_CODES.RATE_LIMITED) { rejectedAt = i; break; }
  }
  ok("状态消息超频会被限流", rejectedAt >= 0, rejectedAt);
  ok("限流在超过上限后才触发", rejectedAt === NET_CONFIG.maxStateMessagesPerSecond, rejectedAt);
  const rej = server.last(MESSAGE_TYPES.SESSION_REJECTED);
  eq("限流错误码是 RATE_LIMITED", rej && rej.payload.code, NET_CODES.RATE_LIMITED);
}

// ============================================================
// 13) 增量超限：截断 + 明确要求整包重拉（绝不静默丢格子）
// ============================================================
console.log("\n## 13. 增量超限处理");
{
  const { env, tables } = makeFakeEnv({ coupleId: "c1" });
  const cookieB = await addUser(tables, "u2", "B", "tok2", "c1");
  const cookieC = await addUser(tables, "u3", "C", "tok3", "c1");
  const { room, ctx } = makeRoom(env);
  await room.fetch(upgradeRequest());
  const serverA = ctx.accepted[0];
  await room.fetch(upgradeRequest("/api/world/ws", { cookie: cookieB }));
  const serverB = ctx.accepted[1];

  // ---- (a) fitCells 单测：超大格子列表会被截断到塞得下为止 ----
  const many = [];
  for (let i = 0; i < 2000; i += 1) {
    many.push({ x: i % 32, y: 1 + (i % 10), z: Math.floor(i / 32) % 32, blockId: BLOCK.PLANK });
  }
  const fitted = room.fitCells(many, { operationId: "op_room_000001", actorUserId: "u1" });
  ok("超量增量会被截断", fitted.truncated === true);
  ok("截断后格子数变少", fitted.cells.length < many.length, fitted.cells.length);
  ok("截断后不超过协议格子上限", fitted.cells.length <= NET_CONFIG.maxDeltaCellsPerMessage);
  const fittedSize = messageBytes(serializeEnvelope(buildEnvelope({
    messageType: MESSAGE_TYPES.WORLD_DELTA,
    worldId: "couple-c1",
    sequence: 1,
    worldRevision: 1,
    payload: {
      worldRevision: 1,
      cells: fitted.cells,
      operationId: "op_room_000001",
      actorUserId: "u1",
      truncated: true
    }
  })));
  ok("截断后的消息不超过单条上限", fittedSize <= NET_CONFIG.maxMessageBytes, fittedSize);
  const small = room.fitCells(many.slice(0, 3), {});
  ok("正常大小的增量不会被截断", small.truncated === false && small.cells.length === 3);

  // ---- (b) 端到端：把单条上限调小 → 广播被截断 + 发 world.resync ----
  await send(room, serverA, MESSAGE_TYPES.SESSION_JOIN, {});
  await send(room, serverB, MESSAGE_TYPES.SESSION_JOIN, {});
  const own = await world.resolveOwnership(env, { user: { id: "u1" } });
  const meta = (await world.ensureWorld(env, own.ownership)).meta;
  const state = (await store.getOrbit3World(env, meta.id)).world;
  const spots = findSpots(state);
  ok("能在世界里找到可操作取点", !!spots);
  await send(room, serverA, MESSAGE_TYPES.PLAYER_STATE, { position: spots.actor });

  room.messageBytesLimit = 256; // 测试钩子：把单条下行消息上限调到很小
  serverA.clear();
  serverB.clear();
  await send(room, serverA, MESSAGE_TYPES.WORLD_COMMAND, {
    protocol: proto.ORBIT3_PROTOCOL_VERSION,
    commands: [proto.buildWorldCommand({
      operationId: "op_room_trunc_1",
      worldId: meta.id,
      operationType: proto.OPERATION_TYPE.PLACE_BLOCK,
      target: spots.placeTarget,
      blockId: BLOCK.PLANK,
      rotation: null,
      expectedTargetVersion: null
    })]
  });
  const delta = serverB.last(MESSAGE_TYPES.WORLD_DELTA);
  ok("超限时增量仍然广播（不静默丢弃）", !!delta);
  ok("超限的增量带 truncated 标记", !!delta && delta.payload.truncated === true);
  const resync = serverB.last(MESSAGE_TYPES.WORLD_RESYNC);
  ok("超限会要求客户端整包重拉", !!resync);
  eq("重拉标记为 true", resync && resync.payload.resyncRequired, true);
  eq("重拉原因可辨识", resync && resync.payload.resyncReason, "delta-too-large");
  const ack = serverA.last(MESSAGE_TYPES.WORLD_OPERATION_ACCEPTED);
  ok("发起者仍收到受理回执", !!ack);
  ok("受理回执也带 truncated 标记", !!ack && ack.payload.truncated === true);

  // 权威数据没丢（丢的只是这一次 WS 广播）
  const after = (await store.getOrbit3World(env, meta.id)).world;
  eq("截断不影响权威数据落地", after.world.get(spots.placeTarget.x, spots.placeTarget.y, spots.placeTarget.z), BLOCK.PLANK);

  // 恢复消息 / 新人快照都带上重拉标记
  serverB.clear();
  await send(room, serverB, MESSAGE_TYPES.SESSION_RESUME, { sessionId: "s1", lastWorldRevision: 0 });
  const resyncMsg = serverB.last(MESSAGE_TYPES.SESSION_RESYNC);
  ok("会话恢复消息带重拉标记", !!resyncMsg && resyncMsg.payload.resyncRequired === true);
  eq("会话恢复消息带重拉原因", resyncMsg && resyncMsg.payload.resyncReason, "delta-too-large");

  await room.fetch(upgradeRequest("/api/world/ws", { cookie: cookieC }));
  const serverC = ctx.accepted[2];
  await send(room, serverC, MESSAGE_TYPES.SESSION_JOIN, {});
  const snapshot = serverC.last(MESSAGE_TYPES.WORLD_SNAPSHOT);
  ok("新人快照带重拉标记", !!snapshot && snapshot.payload.resyncRequired === true);
  eq("新人快照带重拉原因", snapshot && snapshot.payload.resyncReason, "delta-too-large");
}

// ============================================================
// 14) 位置约束（服务端权威）+ 广播身份字段
// ------------------------------------------------------------
// 规格 §9：player.state 的位置是客户端上报的，服务端必须做
// 「速度可达 + 世界边界」校验，非法坐标既不采纳也不广播。
// 同时广播里要带 playerId / userId，客户端才能把状态归属到正确的远端玩家。
// ============================================================
console.log("\n## 14. 位置约束与广播身份");
{
  const { env, tables } = makeFakeEnv({ coupleId: "c1" });
  const cookieB = await addUser(tables, "u2", "B", "tok2", "c1");
  const { room, ctx } = makeRoom(env);
  // 可控时钟：让广播节流（broadcastIntervalMs）与速度校验的 elapsed 都能被精确控制
  let clock = Date.now();
  room.now = () => clock;

  await room.fetch(upgradeRequest());
  const serverA = ctx.accepted[0];
  await room.fetch(upgradeRequest("/api/world/ws", { cookie: cookieB }));
  const serverB = ctx.accepted[1];
  await send(room, serverA, MESSAGE_TYPES.SESSION_JOIN, {});
  await send(room, serverB, MESSAGE_TYPES.SESSION_JOIN, {});

  // 准备一个真实世界（边界检查需要世界尺寸）
  const own = await world.resolveOwnership(env, { user: { id: "u1" } });
  const meta = (await world.ensureWorld(env, own.ownership)).meta;
  const state = (await store.getOrbit3World(env, meta.id)).world;
  const spots = findSpots(state);
  ok("能找到基准位置", !!spots);

  // ---- (a) 正常步频：接受并广播，且广播带身份字段 ----
  clock += 200;
  await send(room, serverA, MESSAGE_TYPES.PLAYER_STATE, { position: spots.actor });
  const stateMsg = serverB.last(MESSAGE_TYPES.PLAYER_STATE);
  ok("正常位置被广播给其他玩家", !!stateMsg, stateMsg && stateMsg.payload);
  eq("广播带发送者 userId", stateMsg && stateMsg.payload.userId, "u1");
  eq("广播带发送者 playerId", stateMsg && stateMsg.payload.playerId, "p_u1");
  eq("广播位置与上报一致", stateMsg && stateMsg.payload.position.x, spots.actor.x);
  ok("正常上报没有被拒绝", !serverA.last(MESSAGE_TYPES.WORLD_OPERATION_REJECTED));

  // ---- (b) 跨玩家不串号：B 上报后，A 收到的是 B 的身份 ----
  clock += 200;
  serverA.clear();
  const bPos = { x: spots.actor.x + 0.4, y: spots.actor.y, z: spots.actor.z + 0.2 };
  await send(room, serverB, MESSAGE_TYPES.PLAYER_STATE, { position: bPos });
  const fromB = serverA.last(MESSAGE_TYPES.PLAYER_STATE);
  ok("B 的位置广播给 A", !!fromB);
  eq("A 收到的广播是 B 的 userId", fromB && fromB.payload.userId, "u2");
  eq("A 收到的广播是 B 的 playerId", fromB && fromB.payload.playerId, "p_u2");

  // ---- (c) 瞬移：一次跳 50 米 → 拒绝，且非法坐标不广播 ----
  clock += 200;
  serverA.clear();
  serverB.clear();
  // 跳 15 米（仍在世界范围内，但远超速度上限）→ 速度约束拒绝
  const far = { x: spots.actor.x + 15, y: spots.actor.y, z: spots.actor.z };
  await send(room, serverA, MESSAGE_TYPES.PLAYER_STATE, { position: far });
  const reject = serverA.last(MESSAGE_TYPES.WORLD_OPERATION_REJECTED);
  ok("瞬移被拒绝并回执", !!reject, reject && reject.payload);
  eq("瞬移错误码是 TELEPORT", reject && reject.payload.code, NET_CODES.TELEPORT);
  ok("回执带中文文案", reject && /[一-龥]/.test(reject.payload.message || ""));
  const leaked = serverB.all(MESSAGE_TYPES.PLAYER_STATE)
    .some((env) => env.payload && env.payload.position && Math.abs(env.payload.position.x - far.x) < 0.001);
  eq("非法坐标没有广播给对方", leaked, false);
  const roomPlayer = room.players.get("u1");
  ok("非法坐标没有被采纳", roomPlayer && Math.abs(roomPlayer.position.x - far.x) > 0.001);

  // ---- (d) 合法但较快（跑动）：仍在容差内 → 接受 ----
  clock += 200;
  serverA.clear();
  serverB.clear();
  const fast = { x: spots.actor.x + 0.5, y: spots.actor.y, z: spots.actor.z };
  await send(room, serverA, MESSAGE_TYPES.PLAYER_STATE, { position: fast });
  ok("跑动速度被接受", !serverA.last(MESSAGE_TYPES.WORLD_OPERATION_REJECTED));
  const fastMsg = serverB.last(MESSAGE_TYPES.PLAYER_STATE);
  ok("跑动位置被广播", !!fastMsg);
  eq("跑动广播位置正确", fastMsg && fastMsg.payload.position.x, fast.x);

  // ---- (e) 越界坐标：拒绝（OUT_OF_BOUNDS） ----
  clock += 200;
  serverA.clear();
  serverB.clear();
  const outside = { x: 9999, y: spots.actor.y, z: 9999 };
  await send(room, serverA, MESSAGE_TYPES.PLAYER_STATE, { position: outside });
  const outReject = serverA.last(MESSAGE_TYPES.WORLD_OPERATION_REJECTED);
  ok("越界位置被拒绝", !!outReject);
  eq("越界错误码是 OUT_OF_BOUNDS", outReject && outReject.payload.code, NET_CODES.OUT_OF_BOUNDS);
  eq("越界坐标没有广播", serverB.all(MESSAGE_TYPES.PLAYER_STATE).length, 0);

  // ---- (f) 连续违规 → 断开连接 ----
  clock += 200;
  for (let i = 0; i < 4; i += 1) {
    clock += 200;
    await send(room, serverA, MESSAGE_TYPES.PLAYER_STATE, { position: far });
  }
  ok("连续违规后连接被断开", !!serverA.closed, serverA.closed);
  eq("断开码是策略违规", serverA.closed && serverA.closed.code, CLOSE_CODES.POLICY);
}

console.log(`\n通过 ${passed} / 失败 ${failed}`);
if (failed) {
  console.log(`失败用例：\n- ${failures.join("\n- ")}`);
  process.exit(1);
}
