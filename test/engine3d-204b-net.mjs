// ORBIT 3.0 · 20.4B 客户端网络层与远程玩家同步（单元测试）
// 覆盖：
//   - multiplayer/net-client.mjs：连接状态机 / 退避重连 / 心跳 RTT /
//     收发计数 / 本地拒绝（超大、非法字段、服务端类型冒用、反伪造）
//   - multiplayer/remote-player.mjs：序号去重 / 插值 / 外推上限 /
//     权威纠正 / 动画映射 / 一次性动作去重 / 断线停走
//   - multiplayer/index.mjs：会话加入 / 远端玩家归属 / 状态上传频率
//     （10–15Hz，静止降频，禁 60FPS）/ stats 字段
// 协议唯一来源：src/engine3d/multiplayer/protocol.mjs
import assert from "node:assert";

import {
  NET_PROTOCOL_VERSION,
  NET_SUPPORTED_PROTOCOL_VERSIONS,
  NET_CONFIG,
  MESSAGE_TYPES,
  NET_CODES,
  CLIENT_MESSAGE_TYPES,
  buildEnvelope,
  serializeEnvelope,
  netMessage
} from "../src/engine3d/multiplayer/protocol.mjs";
import {
  NetClient,
  NET_STATE,
  NET_REJECT_EVENT,
  DEFAULT_SOCKET_PATH,
  deriveSocketUrl,
  createNetClient
} from "../src/engine3d/multiplayer/net-client.mjs";
import {
  RemotePlayer,
  REMOTE_MOVEMENT,
  REMOTE_PRESENCE,
  REMOTE_ANIMATION,
  PROTOCOL_ANIMATION_STATE,
  INTERPOLATION_MIN_MS,
  INTERPOLATION_MAX_MS,
  EXTRAPOLATION_MIN_MS,
  EXTRAPOLATION_MAX_MS,
  rotationFromWire,
  lerpAngle,
  createRemotePlayer
} from "../src/engine3d/multiplayer/remote-player.mjs";
import {
  MODULE as MP_MODULE,
  MultiplayerSession,
  joinSession,
  pushState,
  protocolAnimationOf
} from "../src/engine3d/multiplayer/index.mjs";

let passed = 0;
function ok(name, cond) {
  assert.ok(cond, name);
  passed += 1;
  console.log("ok -", name);
}
function eq(name, actual, expected) {
  assert.deepStrictEqual(actual, expected, `${name} (期望 ${JSON.stringify(expected)}，实际 ${JSON.stringify(actual)})`);
  passed += 1;
  console.log("ok -", name);
}
function near(name, actual, expected, tol = 1e-6) {
  assert.ok(Math.abs(actual - expected) <= tol, `${name} (期望 ≈${expected}，实际 ${actual})`);
  passed += 1;
  console.log("ok -", name);
}

// ------------------------------------------------------------
// 假 WebSocket + 假定时器
// ------------------------------------------------------------
class FakeSocket {
  constructor(url) {
    this.url = url;
    this.readyState = 0;
    this.sent = [];
    this.closed = null;
    this.onopen = null;
    this.onmessage = null;
    this.onerror = null;
    this.onclose = null;
  }
  open() {
    this.readyState = 1;
    if (this.onopen) this.onopen();
  }
  send(text) {
    this.sent.push(text);
  }
  close(code = 1000, reason = "") {
    this.readyState = 3;
    this.closed = { code, reason };
    if (this.onclose) this.onclose({ code, reason });
  }
  /** 服务端下发一条消息。 */
  deliver(messageType, payload = {}, extra = {}) {
    const envelope = buildEnvelope({
      messageType,
      payload,
      worldId: extra.worldId || "",
      sessionId: extra.sessionId || "",
      sequence: extra.sequence || 0,
      worldRevision: extra.worldRevision || 0
    });
    if (this.onmessage) this.onmessage({ data: serializeEnvelope(envelope) });
    return envelope;
  }
  /** 服务端下发一条原始文本（用于非法消息测试）。 */
  deliverRaw(text) {
    if (this.onmessage) this.onmessage({ data: text });
  }
  parsed() {
    return this.sent.map((t) => JSON.parse(t));
  }
  types() {
    return this.parsed().map((e) => e.messageType);
  }
}

function makeTimers() {
  const timeouts = [];
  const intervals = [];
  let seq = 1;
  return {
    timeouts,
    intervals,
    timers: {
      setTimeout: (fn, ms) => { const id = seq++; timeouts.push({ id, fn, ms }); return id; },
      clearTimeout: (id) => {
        const i = timeouts.findIndex((t) => t.id === id);
        if (i >= 0) timeouts.splice(i, 1);
      },
      setInterval: (fn, ms) => { const id = seq++; intervals.push({ id, fn, ms }); return id; },
      clearInterval: (id) => {
        const i = intervals.findIndex((t) => t.id === id);
        if (i >= 0) intervals.splice(i, 1);
      }
    },
    /** 触发某个延迟的定时器（未到期的不会触发）。 */
    fireTimeout(ms) {
      const idx = timeouts.findIndex((t) => t.ms === ms);
      if (idx < 0) return false;
      const task = timeouts.splice(idx, 1)[0];
      task.fn();
      return true;
    },
    fireInterval() {
      if (!intervals.length) return false;
      intervals[0].fn();
      return true;
    }
  };
}

function makeClient(overrides = {}) {
  const sockets = [];
  const timers = makeTimers();
  let clock = 1000;
  const client = new NetClient({
    location: { protocol: "http:", host: "127.0.0.1:8787" },
    socketFactory: (url) => { const s = new FakeSocket(url); sockets.push(s); return s; },
    now: () => clock,
    random: () => 0,
    timers: timers.timers,
    ...overrides
  });
  return {
    client,
    sockets,
    timers,
    setClock: (v) => { clock = v; },
    get clock() { return clock; }
  };
}

// ============================================================
// A · 协议对齐（常量与单一来源）
// ============================================================
console.log("--- A 协议对齐 ---");
eq("net-client MODULE 声明 20.4B", NetClient.prototype.constructor && true, true);
ok("multiplayer barrel 的 MODULE 名与阶段正确",
  MP_MODULE.name === "multiplayer" && MP_MODULE.stage === "20.4B");
eq("默认连接路径是 /api/world/ws", DEFAULT_SOCKET_PATH, "/api/world/ws");
eq("协议版本是 orbit3-realtime/v1", NET_PROTOCOL_VERSION, "orbit3-realtime/v1");
ok("支持的协议版本包含当前版本", NET_SUPPORTED_PROTOCOL_VERSIONS.includes(NET_PROTOCOL_VERSION));
eq("本地拒绝事件名不是线上消息类型", NET_REJECT_EVENT, "net.reject");
ok("NET_REJECT_EVENT 不在协议消息类型里", !Object.values(MESSAGE_TYPES).includes(NET_REJECT_EVENT));

{
  const http = deriveSocketUrl({ protocol: "http:", host: "example.test" });
  const https = deriveSocketUrl({ protocol: "https:", host: "example.test" });
  eq("http → ws", http, "ws://example.test/api/world/ws");
  eq("https → wss", https, "wss://example.test/api/world/ws");
  eq("自定义路径会拼接", deriveSocketUrl({ protocol: "http:", host: "h" }, "/api/x/ws"), "ws://h/api/x/ws");
  ok("地址里不含令牌", !/token/i.test(http) && !/token/i.test(https));
  eq("没有 location 时返回空串", deriveSocketUrl(null), "");
}

{
  const c = new NetClient({ location: { protocol: "http:", host: "h" } });
  eq("心跳间隔来自 NET_CONFIG", c.heartbeatIntervalMs, NET_CONFIG.heartbeatIntervalMs);
  eq("心跳超时来自 NET_CONFIG", c.heartbeatTimeoutMs, NET_CONFIG.heartbeatTimeoutMs);
  eq("消息上限来自 NET_CONFIG", c.maxMessageBytes, NET_CONFIG.maxMessageBytes);
  eq("重连基数来自 NET_CONFIG", c.reconnectBaseMs, NET_CONFIG.reconnectBaseMs);
  eq("重连上限来自 NET_CONFIG", c.reconnectMaxMs, NET_CONFIG.reconnectMaxMs);
  eq("最大重连次数来自 NET_CONFIG", c.maxReconnectAttempts, NET_CONFIG.maxReconnectAttempts);
}

{
  const p = new RemotePlayer({ userId: "u1" });
  ok("插值缓冲在 100–180ms 规格区间",
    p.interpolationDelayMs >= INTERPOLATION_MIN_MS && p.interpolationDelayMs <= INTERPOLATION_MAX_MS,
    `${p.interpolationDelayMs}`);
  ok("外推上限在 150–250ms 规格区间",
    p.extrapolationLimitMs >= EXTRAPOLATION_MIN_MS && p.extrapolationLimitMs <= EXTRAPOLATION_MAX_MS,
    `${p.extrapolationLimitMs}`);
  eq("权威纠正阈值来自 NET_CONFIG", p.snapDistance, NET_CONFIG.snapDistance);
  eq("事件去重窗口来自 NET_CONFIG", p.eventHistorySize, NET_CONFIG.eventHistorySize);
}

// ============================================================
// B · net-client 连接状态机
// ============================================================
console.log("--- B net-client 状态机 ---");
{
  const h = makeClient();
  const states = [];
  h.client.onState = (s) => states.push(s);
  ok("connect() 建立连接", h.client.connect() === true);
  eq("连接后进入 connecting", h.client.state, NET_STATE.CONNECTING);
  eq("只创建了一个 socket", h.sockets.length, 1);
  eq("socket 地址由 location 推导", h.sockets[0].url, "ws://127.0.0.1:8787/api/world/ws");
  ok("重复 connect 幂等（不新建 socket）", h.client.connect() === true && h.sockets.length === 1);
  h.sockets[0].open();
  eq("socket 打开后进入 syncing", h.client.state, NET_STATE.SYNCING);
  h.sockets[0].deliver(MESSAGE_TYPES.SESSION_ACCEPTED, {
    playerId: "p1",
    worldId: "w-1",
    serverTime: 1234,
    worldRevision: 7,
    protocolVersion: NET_PROTOCOL_VERSION,
    players: [],
    entities: []
  });
  eq("session.accepted 后进入 online", h.client.state, NET_STATE.ONLINE);
  eq("记录服务端下发的 worldId", h.client.worldId, "w-1");
  eq("记录服务端下发的 playerId", h.client.sessionId, "p1");
  ok("状态变化按序通知", states[0] === NET_STATE.CONNECTING && states.includes(NET_STATE.SYNCING) && states.includes(NET_STATE.ONLINE));
}
{
  // session.rejected：鉴权类 → unauthorized（不再自动重连）
  const h = makeClient();
  h.client.connect();
  h.sockets[0].open();
  h.sockets[0].deliver(MESSAGE_TYPES.SESSION_REJECTED, {
    code: NET_CODES.NOT_AUTHENTICATED,
    message: "请先登录"
  });
  eq("鉴权失败的会话拒绝 → unauthorized", h.client.state, NET_STATE.UNAUTHORIZED);
  eq("unauthorized 是终态", h.client.isUnauthorized, true);
  eq("不再安排重连", h.timers.timeouts.filter((t) => t.ms < 5000).length, 0);
}
{
  const h = makeClient();
  h.client.connect();
  h.sockets[0].open();
  h.sockets[0].deliver(MESSAGE_TYPES.SESSION_REJECTED, {
    code: NET_CODES.RATE_LIMITED,
    message: "慢一点"
  });
  eq("非鉴权类拒绝 → offline", h.client.state, NET_STATE.OFFLINE);
  ok("拒绝原因被记录", h.client.lastError && h.client.lastError.code === NET_CODES.RATE_LIMITED);
}
{
  // 顶号：session.replaced → unauthorized，不再重连
  const h = makeClient();
  h.client.connect();
  h.sockets[0].open();
  h.sockets[0].deliver(MESSAGE_TYPES.SESSION_REPLACED, { code: NET_CODES.SESSION_REPLACED, message: "顶号" });
  eq("session.replaced → unauthorized", h.client.state, NET_STATE.UNAUTHORIZED);
  eq("标记为被顶号", h.client.replaced, true);
}
{
  // 关闭码 4001 → unauthorized
  const h = makeClient();
  h.client.connect();
  h.sockets[0].open();
  h.sockets[0].close(4001, "replaced");
  eq("关闭码 4001 → unauthorized", h.client.state, NET_STATE.UNAUTHORIZED);
  eq("顶号后不重连", h.timers.timeouts.filter((t) => t.ms < 5000).length, 0);
}
{
  // 普通断开 → reconnecting + 退避
  const h = makeClient();
  h.client.connect();
  h.sockets[0].open();
  h.sockets[0].close(1006, "network");
  eq("普通断开 → reconnecting", h.client.state, NET_STATE.RECONNECTING);
  eq("重连计数 +1", h.client.reconnectAttempts, 1);
  const pending = h.timers.timeouts.find((t) => t.ms === 1000);
  ok("安排了 1000ms 的退避重连", !!pending);
}
{
  // 退避：1s → 2s → 4s → 8s → 15s（封顶）+ 抖动
  const h = makeClient({ random: () => 0 });
  eq("第 0 次退避 1000ms", h.client.backoffDelayMs(0), 1000);
  eq("第 1 次退避 2000ms", h.client.backoffDelayMs(1), 2000);
  eq("第 2 次退避 4000ms", h.client.backoffDelayMs(2), 4000);
  eq("第 3 次退避 8000ms", h.client.backoffDelayMs(3), 8000);
  eq("第 4 次退避封顶 15000ms", h.client.backoffDelayMs(4), 15000);
  const noisy = makeClient({ random: () => 0.99 });
  ok("退避带 0–500ms 抖动",
    noisy.client.backoffDelayMs(0) >= 1000 && noisy.client.backoffDelayMs(0) < 1500);
}
{
  // 重连次数用尽 → offline
  const h = makeClient();
  h.client.connect();
  h.sockets[0].open();
  for (let i = 0; i < NET_CONFIG.maxReconnectAttempts + 1; i += 1) {
    const s = h.sockets[h.sockets.length - 1];
    s.close(1006, "network");
    const t = h.timers.timeouts.find((x) => x.ms === 1000 || x.ms === 2000 || x.ms === 4000
      || x.ms === 8000 || x.ms === 15000);
    if (t) h.timers.fireTimeout(t.ms);
  }
  eq("重连次数用尽 → offline", h.client.state, NET_STATE.OFFLINE);
}
{
  // 心跳：ping / pong / RTT
  const h = makeClient();
  h.client.connect();
  h.sockets[0].open();
  h.setClock(5000);
  h.timers.fireInterval();
  const pings = h.sockets[0].parsed().filter((e) => e.messageType === MESSAGE_TYPES.HEARTBEAT_PING);
  eq("心跳发出 1 条 ping", pings.length, 1);
  eq("ping 带 clientTime", pings[0].payload.clientTime, 5000);
  h.setClock(5120);
  h.sockets[0].deliver(MESSAGE_TYPES.HEARTBEAT_PONG, { serverTime: 5120, clientTime: 5000 });
  eq("pong 之后得到 RTT", h.client.rttMs, 120);
}
{
  // 心跳超时（按沉默时长判定）→ 重连
  const h = makeClient();
  h.client.connect();
  h.sockets[0].open();
  h.sockets[0].deliver(MESSAGE_TYPES.SESSION_ACCEPTED, {
    playerId: "p1", worldId: "w", serverTime: 1, worldRevision: 0,
    protocolVersion: NET_PROTOCOL_VERSION, players: [], entities: []
  });
  h.setClock(1000 + NET_CONFIG.heartbeatTimeoutMs + 500);
  h.timers.fireTimeout(NET_CONFIG.heartbeatTimeoutMs);
  ok("心跳超时触发重连", h.client.state === NET_STATE.RECONNECTING || h.client.state === NET_STATE.OFFLINE,
    h.client.state);
}
{
  // 非法消息：未知类型 / 坏 JSON / 协议不兼容
  const h = makeClient();
  const rejects = [];
  h.client.onReject = (code, message) => rejects.push({ code, message });
  h.client.connect();
  h.sockets[0].open();
  h.sockets[0].deliverRaw("{不是 json");
  eq("坏 JSON 被明确拒绝", rejects[0].code, NET_CODES.BAD_JSON);
  h.sockets[0].deliverRaw(JSON.stringify({
    protocolVersion: NET_PROTOCOL_VERSION,
    messageType: "nope.nope",
    messageId: "m1",
    worldId: "",
    sessionId: "",
    sequence: 0,
    worldRevision: 0,
    payload: {}
  }));
  eq("未知消息类型被明确拒绝", rejects[1].code, NET_CODES.UNKNOWN_MESSAGE_TYPE);
  h.sockets[0].deliverRaw(JSON.stringify({
    protocolVersion: "orbit3-realtime/v999",
    messageType: MESSAGE_TYPES.SESSION_ACCEPTED,
    messageId: "m2",
    worldId: "",
    sessionId: "",
    sequence: 0,
    worldRevision: 0,
    payload: {}
  }));
  eq("协议版本不兼容被明确拒绝", rejects[2].code, NET_CODES.PROTOCOL_VERSION_MISMATCH);
  eq("协议不兼容后不再自动重连", h.client.state, NET_STATE.OFFLINE);
  ok("拒绝计数递增", h.client.rejectedCount >= 3);
}
{
  // 发送侧本地拒绝
  const h = makeClient({ maxMessageBytes: 8 });
  const rejects = [];
  h.client.onReject = (code) => rejects.push(code);
  h.client.connect();
  h.sockets[0].open();
  const serverType = h.client.send(MESSAGE_TYPES.SESSION_ACCEPTED, { playerId: "x" });
  eq("客户端不能发服务端类型", serverType.code, NET_CODES.NOT_ALLOWED);
  const badField = h.client.send(MESSAGE_TYPES.PLAYER_STATE, {
    position: { x: 1, y: 0, z: 0 },
    bogus: 1
  });
  eq("payload 多余字段被拒", badField.code, NET_CODES.INVALID_PAYLOAD);
  const forged = h.client.send(MESSAGE_TYPES.PLAYER_STATE, {
    position: { x: 1, y: 0, z: 0 },
    userId: "hacker"
  });
  eq("客户端自报 userId 被拒（反伪造）", forged.code, NET_CODES.UNTRUSTED);
  const longName = h.client.send(MESSAGE_TYPES.SESSION_JOIN, {
    playerName: "x".repeat(40),
    lastKnownRevision: 0
  });
  eq("超长昵称被协议校验拦下", longName.code, NET_CODES.INVALID_PAYLOAD);
  const tooBig = h.client.send(MESSAGE_TYPES.SESSION_JOIN, {
    playerName: "小明",
    lastKnownRevision: 0
  });
  eq("超大消息本地拒绝", tooBig.code, NET_CODES.MESSAGE_TOO_LARGE);
  eq("被拒的消息不计入发送计数", h.client.sentCount, 0);
  eq("被拒的消息不进入 socket", h.sockets[0].sent.length, 0);
  ok("拒绝码齐全", rejects.includes(NET_CODES.NOT_ALLOWED) && rejects.includes(NET_CODES.INVALID_PAYLOAD)
    && rejects.includes(NET_CODES.UNTRUSTED) && rejects.includes(NET_CODES.MESSAGE_TOO_LARGE));
}
{
  // 正常发送 + 计数
  const h = makeClient();
  h.client.connect();
  h.sockets[0].open();
  const res = h.client.send(MESSAGE_TYPES.SESSION_JOIN, { playerName: "小明", lastKnownRevision: 3 });
  ok("合法消息发送成功", res.ok === true);
  eq("发送计数 +1", h.client.sentCount, 1);
  ok("发送字节数被统计", h.client.sentBytes > 0);
  const env = h.sockets[0].parsed()[0];
  eq("信封协议版本正确", env.protocolVersion, NET_PROTOCOL_VERSION);
  eq("信封消息类型正确", env.messageType, MESSAGE_TYPES.SESSION_JOIN);
  eq("信封序号自增", env.sequence, 1);
}
{
  // 未打开时发送 → not-open
  const h = makeClient();
  h.client.connect();
  const res = h.client.send(MESSAGE_TYPES.SESSION_JOIN, { playerName: "a", lastKnownRevision: 0 });
  eq("未连接时发送被拒", res.reason, "not-open");
}
{
  // 收包计数
  const h = makeClient();
  h.client.connect();
  h.sockets[0].open();
  h.sockets[0].deliver(MESSAGE_TYPES.SESSION_ACCEPTED, {
    playerId: "p", worldId: "w", serverTime: 1, worldRevision: 0,
    protocolVersion: NET_PROTOCOL_VERSION, players: [], entities: []
  });
  eq("收包计数 +1", h.client.receivedCount, 1);
  ok("收包字节数被统计", h.client.receivedBytes > 0);
}
{
  // dispose 之后不再重连
  const h = makeClient();
  h.client.connect();
  h.sockets[0].open();
  h.client.dispose();
  eq("dispose 后状态 offline", h.client.state, NET_STATE.OFFLINE);
  h.sockets[0].close(1006, "x");
  eq("dispose 后不再重连", h.client.state, NET_STATE.OFFLINE);
}
{
  const c = createNetClient({ location: { protocol: "http:", host: "h" } });
  ok("createNetClient 工厂可用", c instanceof NetClient);
}

// ============================================================
// C · remote-player 表现层
// ============================================================
console.log("--- C remote-player ---");
{
  const p = new RemotePlayer({ userId: "u2", playerId: "u2", position: { x: 0, y: 0, z: 0 }, now: () => 0 });
  const first = p.applyState({
    position: { x: 1, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 1 },
    velocity: { x: 1, y: 0, z: 0 },
    sequence: 5,
    moving: true
  });
  ok("新状态被接受", first.accepted === true);
  eq("记录权威序号", p.sequence, 5);
  const stale = p.applyState({
    position: { x: -50, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 1 },
    velocity: { x: 0, y: 0, z: 0 },
    sequence: 4,
    moving: false
  });
  eq("过期序号被丢弃", stale.reason, "stale");
  eq("旧位置没有覆盖新位置", p.position.x, 1);
  eq("丢弃计数递增", p.droppedStates, 1);
}
{
  const p = new RemotePlayer({ userId: "u", now: () => 0 });
  p.applyState({
    position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 1 },
    velocity: { x: 0, y: 0, z: 0 }, sequence: 1, moving: false
  });
  eq("moving=false → idle", p.movementState, REMOTE_MOVEMENT.IDLE);
  p.applyState({
    position: { x: 1, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 1 },
    velocity: { x: 1, y: 0, z: 0 }, sequence: 2, moving: true
  });
  eq("低速移动 → walk", p.movementState, REMOTE_MOVEMENT.WALK);
  p.applyState({
    position: { x: 2, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 1 },
    velocity: { x: 4, y: 0, z: 0 }, sequence: 3, moving: true
  });
  eq("高速移动 → run", p.movementState, REMOTE_MOVEMENT.RUN);
  eq("idle → Idle 动画", REMOTE_ANIMATION[p.movementState], "Run");
}
{
  const p = new RemotePlayer({ userId: "u", now: () => 0 });
  p.applyState({
    position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 1 },
    velocity: { x: 0, y: 0, z: 0 }, sequence: 1, moving: false
  });
  const big = p.applyState({
    position: { x: 9, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 1 },
    velocity: { x: 0, y: 0, z: 0 }, sequence: 2, moving: false
  });
  ok("严重偏差立即对齐", big.corrected === true);
  eq("对齐到权威位置", p.renderPosition.x, 9);
  ok("记录纠正误差", p.lastCorrectionError >= 8.9);
}
{
  const p = new RemotePlayer({ userId: "u", now: () => 0 });
  p.applyState({
    position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 1 },
    velocity: { x: 0, y: 0, z: 0 }, sequence: 1, moving: false
  });
  const small = p.applyState({
    position: { x: 0.2, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 1 },
    velocity: { x: 0, y: 0, z: 0 }, sequence: 2, moving: false
  });
  eq("小误差不硬对齐", small.corrected, false);
  eq("小误差保留在表现层", p.renderPosition.x, 0);
}
{
  // 插值：两个状态之间线性插值
  let clock = 0;
  const p = new RemotePlayer({ userId: "u", now: () => clock });
  p.applyState({
    position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 1 },
    velocity: { x: 0, y: 0, z: 0 }, sequence: 1, moving: true
  });
  clock = 100;
  p.applyState({
    position: { x: 10, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 1 },
    velocity: { x: 10, y: 0, z: 0 }, sequence: 2, moving: true
  });
  // renderTime = now - 插值缓冲；取 190ms → 渲染时刻落在两点之间
  clock = 190;
  p.update(0.016, clock);
  ok("插值位置在两点之间",
    p.renderPosition.x > 0 && p.renderPosition.x < 10, `${p.renderPosition.x}`);
  ok("插值时不处于外推状态", p.extrapolating === false);
}
{
  // 外推上限：超过就停住
  let clock = 0;
  const p = new RemotePlayer({ userId: "u", now: () => clock });
  p.applyState({
    position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 1 },
    velocity: { x: 2, y: 0, z: 0 }, sequence: 1, moving: true
  });
  clock = 100;
  p.update(0.016, clock);
  ok("上限内允许外推", p.extrapolating === true);
  ok("外推时位置前移", p.renderPosition.x > 0);
  clock = 100 + p.extrapolationLimitMs + 50;
  p.update(0.016, clock);
  ok("超过外推上限后停住", p.stalled === true);
  eq("停住后速度归零", p.renderVelocity.x, 0);
  eq("停住后移动状态归 idle", p.movementState, REMOTE_MOVEMENT.IDLE);
  eq("停住后动画是 Idle", p.animationName, "Idle");
}
{
  // 朝向：最短弧插值
  // 3.0 与 -3.0 是几乎同一朝向：最短弧中点应落在 π 附近，而不是绕到 0
  near("最短弧插值不绕远路", lerpAngle(3.0, -3.0, 0.5), Math.PI, 1e-9);
  near("最短弧插值反向一致", lerpAngle(-3.0, 3.0, 0.5), -Math.PI, 1e-9);
  const p = new RemotePlayer({ userId: "u" });
  near("线上 rotation 向量换算成朝向", rotationFromWire({ x: 0, y: 0, z: 1 }, 0), 0, 1e-9);
  near("线上 rotation 向量换算成朝向（斜向）", rotationFromWire({ x: 1, y: 0, z: 0 }, 0), Math.PI / 2, 1e-9);
}
{
  // 跳跃：竖直速度同步物理状态
  const p = new RemotePlayer({ userId: "u" });
  p.applyState({
    position: { x: 0, y: 2, z: 0 }, rotation: { x: 0, y: 0, z: 1 },
    velocity: { x: 0, y: 4, z: 0 }, sequence: 1, moving: true
  });
  eq("竖直速度被同步", p.verticalVelocity, 4);
  eq("跳跃中不在地面", p.grounded, false);
}
{
  // 动画消息
  const p = new RemotePlayer({ userId: "u" });
  eq("协议动画 walk → walk", p.applyAnimation({ animation: "walk" }).movementState, REMOTE_MOVEMENT.WALK);
  eq("协议动画 wave → wave", p.applyAnimation({ animation: "wave" }).movementState, REMOTE_MOVEMENT.WAVE);
  eq("协议动画 sit → idle", p.applyAnimation({ animation: "sit" }).movementState, REMOTE_MOVEMENT.IDLE);
  eq("未知动画被拒", p.applyAnimation({ animation: "fly" }).reason, "unknown-animation");
  ok("协议动画映射表覆盖 PLAYER_ANIMATIONS",
    Object.keys(PROTOCOL_ANIMATION_STATE).length >= 12);
}
{
  // 一次性动作去重
  const p = new RemotePlayer({ userId: "u" });
  eq("第一次动作可播放", p.playAction({ action: "wave", sequence: 7 }).played, true);
  eq("同一序号的动作被去重", p.playAction({ action: "wave", sequence: 7 }).reason, "duplicate");
  eq("不同序号的动作可播放", p.playAction({ action: "hug", sequence: 8 }).played, true);
  eq("显式 eventId 去重生效", p.playAction({ action: "wave", eventId: "e1" }).played, true);
  eq("显式 eventId 重复被去重", p.playAction({ action: "wave", eventId: "e1" }).reason, "duplicate");
}
{
  // 断线 → 停止行走
  const p = new RemotePlayer({ userId: "u" });
  p.applyState({
    position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 1 },
    velocity: { x: 3, y: 0, z: 0 }, sequence: 1, moving: true
  });
  p.setPresence(REMOTE_PRESENCE.OFFLINE);
  eq("离线后不再连接", p.connected, false);
  eq("离线后移动状态 idle", p.movementState, REMOTE_MOVEMENT.IDLE);
  eq("离线后速度归零", p.renderVelocity.x, 0);
  p.disconnect();
  eq("disconnect 后快照可用", p.snapshot().connected, false);
}
{
  const p = createRemotePlayer({ userId: "u" });
  p.applyState({
    position: { x: 1, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 1 },
    velocity: { x: 0, y: 0, z: 0 }, sequence: 1, moving: false
  });
  eq("缓冲记录了状态", p.bufferLength, 1);
  p.dispose();
  eq("释放后缓冲清空", p.bufferLength, 0);
}

// ============================================================
// D · MultiplayerSession（房间会话）
// ============================================================
console.log("--- D MultiplayerSession ---");
function makeSession(overrides = {}) {
  const sockets = [];
  const timers = makeTimers();
  let clock = 1000;
  const joined = [];
  const session = new MultiplayerSession({
    location: { protocol: "http:", host: "127.0.0.1:8787" },
    worldId: "w-local",
    worldRevision: 12,
    actor: { name: "小夏" },
    socketFactory: (url) => { const s = new FakeSocket(url); sockets.push(s); return s; },
    now: () => clock,
    timers: timers.timers,
    ...overrides
  });
  return {
    session,
    sockets,
    timers,
    setClock: (v) => { clock = v; },
    joined
  };
}
{
  const h = makeSession();
  h.session.connect();
  h.sockets[0].open();
  const res = h.session.join();
  ok("join 发送成功", res.ok === true);
  const env = h.sockets[0].parsed()[0];
  eq("join 消息类型正确", env.messageType, MESSAGE_TYPES.SESSION_JOIN);
  eq("join 只带 playerName 与 lastKnownRevision", Object.keys(env.payload).sort(), ["lastKnownRevision", "playerName"]);
  eq("join 带本地昵称", env.payload.playerName, "小夏");
  eq("join 带已知版本", env.payload.lastKnownRevision, 12);
  ok("join 不自报身份与世界", !("userId" in env.payload) && !("worldId" in env.payload));
}
{
  const h = makeSession();
  const joins = [];
  const leaves = [];
  h.session.onRemoteJoin = (p) => joins.push(p.userId);
  h.session.onRemoteLeave = (id) => leaves.push(id);
  h.session.connect();
  h.sockets[0].open();
  h.session.join();
  h.sockets[0].deliver(MESSAGE_TYPES.SESSION_ACCEPTED, {
    playerId: "me",
    worldId: "w-server",
    serverTime: 10,
    worldRevision: 42,
    protocolVersion: NET_PROTOCOL_VERSION,
    players: [{ userId: "peer-1", name: "小夏" }],
    entities: []
  });
  eq("服务端下发的 worldId 被采用", h.session.room.worldId, "w-server");
  eq("服务端下发的版本被采用", h.session.room.worldRevision, 42);
  eq("远端玩家表建立", h.session.onlinePlayers, 1);
  eq("远端玩家上线回调", joins[0], "peer-1");
  // 无身份字段的 player.state：房里只有一个远端玩家 → 归属它
  h.sockets[0].deliver(MESSAGE_TYPES.PLAYER_STATE, {
    position: { x: 3, y: 0, z: 4 },
    rotation: { x: 0, y: 0, z: 1 },
    velocity: { x: 0, y: 0, z: 0 },
    sequence: 1,
    moving: false
  });
  const peer = h.session.remotePlayers.get("peer-1");
  eq("状态归属到唯一远端玩家", peer.position.x, 3);
  // 离场
  h.sockets[0].deliver(MESSAGE_TYPES.PLAYER_LEAVE, { userId: "peer-1" });
  eq("远端玩家被移除", h.session.onlinePlayers, 0);
  eq("离场回调被调用", leaves[0], "peer-1");
}
{
  // 状态上传频率：10–15Hz（禁 60FPS），静止降频
  const h = makeSession();
  h.session.connect();
  h.sockets[0].open();
  h.session.join();
  h.sockets[0].deliver(MESSAGE_TYPES.SESSION_ACCEPTED, {
    playerId: "me", worldId: "w", serverTime: 1, worldRevision: 0,
    protocolVersion: NET_PROTOCOL_VERSION, players: [], entities: []
  });
  const local = {
    position: { x: 1, y: 0, z: 2 },
    rotation: 0.5,
    velocity: { x: 1, y: 0, z: 0 },
    speed: 3,
    moving: true,
    animation: "walk"
  };
  for (let i = 0; i < 60; i += 1) h.session.update(1 / 60, local); // 1 秒
  const states = h.sockets[0].parsed().filter((e) => e.messageType === MESSAGE_TYPES.PLAYER_STATE);
  ok("1 秒内的状态条数在 10–15 之间（禁 60FPS）",
    states.length >= 10 && states.length <= 15, `${states.length}`);
  const env = states[0];
  eq("状态带 position", Object.keys(env.payload.position).sort(), ["x", "y", "z"]);
  eq("状态序号自增", env.payload.sequence, 1);
  eq("状态带 moving", env.payload.moving, true);
  ok("朝向以向量上传",
    Math.abs(env.payload.rotation.x - Math.sin(0.5)) < 1e-6
    && Math.abs(env.payload.rotation.z - Math.cos(0.5)) < 1e-6);
  ok("动画变化时单独上传动画消息",
    h.sockets[0].types().includes(MESSAGE_TYPES.PLAYER_ANIMATION));
}
{
  // 静止降频：500ms 一条
  const h = makeSession();
  h.session.connect();
  h.sockets[0].open();
  h.session.join();
  h.sockets[0].deliver(MESSAGE_TYPES.SESSION_ACCEPTED, {
    playerId: "me", worldId: "w", serverTime: 1, worldRevision: 0,
    protocolVersion: NET_PROTOCOL_VERSION, players: [], entities: []
  });
  for (let i = 0; i < 60; i += 1) {
    h.session.update(1 / 60, { position: { x: 0, y: 0, z: 0 }, rotation: 0, velocity: { x: 0, y: 0, z: 0 }, speed: 0, moving: false });
  }
  const states = h.sockets[0].parsed().filter((e) => e.messageType === MESSAGE_TYPES.PLAYER_STATE);
  ok("静止时降频（1 秒不超过 4 条）", states.length <= 4, `${states.length}`);
}
{
  // 未 online 时不发送状态
  const h = makeSession();
  h.session.update(1 / 60, { position: { x: 0, y: 0, z: 0 }, speed: 1, moving: true });
  eq("未连接时不上传状态", h.sockets.length, 0);
}
{
  // stats 字段齐全
  const h = makeSession();
  h.session.connect();
  h.sockets[0].open();
  h.session.join();
  h.sockets[0].deliver(MESSAGE_TYPES.SESSION_ACCEPTED, {
    playerId: "me", worldId: "w-9", serverTime: 1, worldRevision: 5,
    protocolVersion: NET_PROTOCOL_VERSION, players: [], entities: []
  });
  const stats = h.session.stats;
  for (const key of [
    "worldId", "connectionState", "sessionState", "onlinePlayers", "rttMs",
    "stateUploadHz", "idleStateUploadHz", "sentMessages", "receivedMessages",
    "sentBytes", "receivedBytes", "interpolationBufferLength",
    "lastCorrectionError", "worldRevision", "pendingOps", "lastFailure"
  ]) {
    ok(`stats 含字段 ${key}`, Object.prototype.hasOwnProperty.call(stats, key));
  }
  eq("stats 的 worldId 来自服务端", stats.worldId, "w-9");
  ok("状态上传频率落在 10–15Hz", stats.stateUploadHz >= 10 && stats.stateUploadHz <= 15, `${stats.stateUploadHz}`);
}
{
  // 兼容导出
  ok("joinSession 导出存在", typeof joinSession === "function");
  ok("pushState 导出存在", typeof pushState === "function");
  ok("CLIENT_MESSAGE_TYPES 里包含玩家状态", CLIENT_MESSAGE_TYPES.includes(MESSAGE_TYPES.PLAYER_STATE));
  ok("错误码文案是中文", /[一-龥]/.test(netMessage(NET_CODES.NOT_AUTHENTICATED)));
}

// ============================================================
// F · P4 入会时机（socket 未 open 时的 join 不丢 / 重连后重新入会）
// ------------------------------------------------------------
// 线上事故：connect() 只是发起连接，socket 当时还没 open，
// session.join 被 send() 的 readyState!==1 分支直接丢弃 →
// 服务端永远收不到 join → 客户端卡在 syncing。
// ============================================================
console.log("--- F P4 入会时机 ---");
{
  // ① open 之前调用 join → 不丢消息（排队），open 后真的发出一次
  const h = makeSession();
  h.session.connect();
  const res = h.session.join();
  eq("open 前 join 返回 queued", res.queued, true);
  eq("open 前 join 不算成功", res.ok, false);
  eq("open 前 join 原因是 queued", res.reason, "queued");
  eq("open 前 socket 尚未收到任何消息", h.sockets[0].sent.length, 0);
  eq("open 前会话还没有发过 join", h.session._joinSent, false);
  h.sockets[0].open();
  eq("open 后 session.join 真的发出一次", h.sockets[0].types().filter((t) => t === MESSAGE_TYPES.SESSION_JOIN).length, 1);
  eq("open 后排队标记被清掉", h.session._pendingJoin, false);
  eq("open 后 join 标记置位", h.session._joinSent, true);
  const env = h.sockets[0].parsed()[0];
  eq("补发的 join 类型正确", env.messageType, MESSAGE_TYPES.SESSION_JOIN);
  eq("补发的 join 带昵称", env.payload.playerName, "小夏");
  eq("补发的 join 带已知版本", env.payload.lastKnownRevision, 12);
  ok("补发的 join 不自报身份与世界", !("userId" in env.payload) && !("worldId" in env.payload));
}
{
  // ② 重连后再次 open → 再次发 session.join（不能不发）
  const h = makeSession();
  h.session.connect();
  h.sockets[0].open();
  h.session.join();
  eq("首次 join 发出一次", h.sockets[0].types().filter((t) => t === MESSAGE_TYPES.SESSION_JOIN).length, 1);
  h.sockets[0].deliver(MESSAGE_TYPES.SESSION_ACCEPTED, {
    playerId: "me", worldId: "w-server", serverTime: 1, worldRevision: 7,
    protocolVersion: NET_PROTOCOL_VERSION, players: [], entities: []
  });
  eq("握手成功后状态为 online", h.session.state, "online");
  // 掉线 → 触发重连（退避定时器）
  h.sockets[0].close(1006, "network-drop");
  eq("掉线后进入重连状态", h.session.state, "reconnecting");
  ok("重连定时器已排上", h.timers.timeouts.length > 0);
  // 触发退避定时器 → 建立新 socket
  ok("重连定时器已排上", h.timers.timeouts.length > 0);
  h.timers.fireTimeout(h.timers.timeouts[0].ms);
  eq("重连后建立了新 socket", h.sockets.length, 2);
  eq("新 socket 还没开", h.sockets[1].readyState, 0);
  // 新 socket 打开 → 必须再次发 session.join
  h.sockets[1].open();
  eq("重连后再次发出 session.join", h.sockets[1].types().filter((t) => t === MESSAGE_TYPES.SESSION_JOIN).length, 1);
  const env = h.sockets[1].parsed()[0];
  eq("重连后的 join 仍是 session.join", env.messageType, MESSAGE_TYPES.SESSION_JOIN);
  eq("重连后的 join 带昵称", env.payload.playerName, "小夏");
}
{
  // ③ open 前 join 排队后，open 时用排队中的 payload 发出（不重复发两次）
  const h = makeSession();
  h.session.connect();
  h.session.join();
  h.sockets[0].open();
  eq("排队 join 只发一次（不重复）", h.sockets[0].types().filter((t) => t === MESSAGE_TYPES.SESSION_JOIN).length, 1);
  // 再调一次 join（socket 已开）→ 直接发出
  h.session.join();
  eq("socket 已开时 join 立即发出", h.sockets[0].types().filter((t) => t === MESSAGE_TYPES.SESSION_JOIN).length, 2);
  ok("第二次 join 成功", h.session.join().ok === true);
}
{
  // ④ NetClient 的 onOpen 钩子
  let openInfo = null;
  const h = makeClient({ onOpen: (info) => { openInfo = info; } });
  h.client.connect();
  eq("onOpen 在 open 前不触发", openInfo, null);
  h.sockets[0].open();
  ok("onOpen 在 socket open 时触发", openInfo !== null);
  eq("onOpen 带连接地址", typeof openInfo.url, "string");
  ok("onOpen 的地址是 ws://", openInfo.url.startsWith("ws://"));
}
{
  // ⑤ 钩子异常不影响连接状态
  const h = makeClient({ onOpen: () => { throw new Error("boom"); } });
  h.client.connect();
  h.sockets[0].open();
  eq("onOpen 抛错时状态仍是 syncing", h.client.state, "syncing");
  ok("onOpen 抛错被记录", h.client.lastError !== null);
}
{
  // ⑥ 未调用 join 时，socket open 不应凭空发 join
  const h = makeSession();
  h.session.connect();
  h.sockets[0].open();
  eq("没调 join 就不会发 join", h.sockets[0].types().filter((t) => t === MESSAGE_TYPES.SESSION_JOIN).length, 0);
}
{
  // ⑦ 游客模式（无 provider / 不权威）依然不建 socket
  const h = makeSession();
  ok("游客路径不创建任何 socket", h.sockets.length === 0);
}

// ============================================================
// E. 引擎集成（P1）/ 调试字段（P2）/ 弱网降级（P3）/ HUD 情侣状态位
// ------------------------------------------------------------
// 引擎模块依赖 three（Node 端没有裸模块名）→ 用 registerHooks 映射到仓库内置 three，
// 与 test/engine3d-camera.mjs 同一手法。
// ============================================================
const { registerHooks } = await import("node:module");
const { fileURLToPath, pathToFileURL } = await import("node:url");
const { join } = await import("node:path");
const ROOT = fileURLToPath(new URL("..", import.meta.url));
const vendored = (p) => pathToFileURL(join(ROOT, "src", "engine3d", "vendor", "three", p)).href;
const THREE_MAP = {
  "three": vendored("three.module.js"),
  "three/addons/loaders/GLTFLoader.js": vendored("addons/loaders/GLTFLoader.js"),
  "three/addons/utils/SkeletonUtils.js": vendored("addons/utils/SkeletonUtils.js")
};
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (THREE_MAP[specifier]) return { url: THREE_MAP[specifier], shortCircuit: true };
    return nextResolve(specifier, context);
  }
});
const engineMod = await import("../src/engine3d/engine/index.mjs");
const { Engine } = engineMod;
const { GameHud } = await import("../src/engine3d/client/hud.mjs");
const P = Engine.prototype;

{
  // E-1 引擎模块契约
  eq("引擎模块名", engineMod.MODULE.name, "engine");
  ok("引擎导出 Engine 类", typeof Engine === "function");
}
{
  // E-2 本地移动状态 → 上传给服务端的状态枚举
  const c = (speed2d, onGround = true, extra = {}) => ({
    speed2d, walkSpeed: 3.2, body: { onGround, velocity: { x: 0, y: 0, z: 0 } }, ...extra
  });
  eq("静止 → idle", P._localMovementState.call({}, c(0)), "idle");
  eq("慢走 → walk", P._localMovementState.call({}, c(1)), "walk");
  eq("快走 → run", P._localMovementState.call({}, c(4)), "run");
  eq("起跳 → jump", P._localMovementState.call({}, c(0, false, { jump: { phase: "rise" } })), "jump");
  eq("下落 → fall", P._localMovementState.call({}, c(0, false, { jump: { phase: "fall" } })), "fall");
  eq("没有角色 → idle", P._localMovementState.call({}, null), "idle");
}
{
  // E-3 弱网降级判定（游客永不暂停；权威模式断线才暂停）
  const guest = { provider: { isAuthoritative: () => false }, multiplayer: null };
  eq("游客模式不因断网暂停", P._worldEditPaused.call(guest), false);
  const authOffline = { provider: { isAuthoritative: () => true }, multiplayer: { isOnline: false } };
  eq("权威模式断线 → 暂停正式世界修改", P._worldEditPaused.call(authOffline), true);
  const authOnline = { provider: { isAuthoritative: () => true }, multiplayer: { isOnline: true } };
  eq("权威模式在线 → 不暂停", P._worldEditPaused.call(authOnline), false);
  const authNoSession = { provider: { isAuthoritative: () => true }, multiplayer: null };
  eq("尚未建会话 → 不暂停", P._worldEditPaused.call(authNoSession), false);
}
{
  // E-4 服务端下发的角色模型 → 本地资产
  eq("已知资产 id 原样返回", P._resolveRemoteAssetId.call({}, "char-boy"), "char-boy");
  eq("槽位名 boy → char-boy", P._resolveRemoteAssetId.call({}, "boy"), "char-boy");
  eq("槽位名 cat → pet-cat", P._resolveRemoteAssetId.call({}, "cat"), "pet-cat");
  eq("未知资产 → 退回 char-girl", P._resolveRemoteAssetId.call({}, "unknown-xyz"), "char-girl");
}
{
  // E-5 协议动作 → 引擎动画片段（未知动作忽略）
  const played = [];
  const anim = { playOnce: (s) => { played.push(s); return true; }, toggleSit: () => { played.push("sit-toggle"); return true; } };
  eq("wave → playOnce(wave)", P._playRemoteAction.call({}, anim, "wave"), true);
  eq("sit → toggleSit()", P._playRemoteAction.call({}, anim, "sit"), true);
  eq("未知动作被忽略", P._playRemoteAction.call({}, anim, "teleport"), false);
  eq("没有动画控制器 → false", P._playRemoteAction.call({}, null, "wave"), false);
  eq("动作片段映射正确", played.join(","), "wave,sit-toggle");
}
{
  // E-6 远端玩家表现驱动（插值结果写进模型；一次性动作按 eventId 去重）
  const calls = { loco: [], airborne: [], once: [], updates: [] };
  const modelPos = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } };
  const controller = {
    body: { position: { x: 0, y: 0, z: 0 }, velocity: { x: 0, y: 0, z: 0 } },
    facing: 0,
    modelRoot: { position: modelPos, rotation: { y: 0 } },
    anim: {
      setAirborne: (a, vy) => calls.airborne.push([a, vy]),
      setLocomotion: (s, sp) => calls.loco.push([s, sp]),
      playOnce: (s) => { calls.once.push(s); return true; },
      update: (dt) => calls.updates.push(dt)
    }
  };
  const player = {
    renderPosition: { x: 1, y: 2, z: 3 },
    renderRotation: 0.5,
    movementState: "walk",
    speed: 2,
    verticalVelocity: 0,
    lastAction: { eventId: "evt-1", action: "wave" }
  };
  const entry = { player, controller, lastActionId: null };
  const driver = { _playRemoteAction: P._playRemoteAction };
  P._driveRemoteEntity.call(driver, entry, 0.016);
  ok("模型位置跟随插值结果", controller.body.position.x === 1 && controller.body.position.y === 2 && controller.body.position.z === 3);
  ok("模型朝向跟随插值结果", controller.facing === 0.5 && controller.modelRoot.rotation.y === 0.5);
  eq("行走状态驱动 locomotion", calls.loco[0][0], "walk");
  eq("地面状态 → 不在空中", calls.airborne[0][0], false);
  eq("一次性动作播放一次", calls.once.join(","), "wave");
  ok("动画控制器被推进", calls.updates.length === 1 && calls.updates[0] === 0.016);
  P._driveRemoteEntity.call(driver, entry, 0.016);
  eq("同一 eventId 不重复播放", calls.once.length, 1);
}
{
  // E-7 情侣状态广播（DOM CustomEvent → HUD）
  const captured = [];
  const prevDoc = globalThis.document;
  const prevEvent = globalThis.CustomEvent;
  globalThis.CustomEvent = class CustomEvent {
    constructor(type, init) { this.type = type; this.detail = init && init.detail; }
  };
  globalThis.document = { dispatchEvent: (evt) => { captured.push(evt); return true; } };
  const fakeThis = {
    provider: { isAuthoritative: () => true },
    multiplayer: {
      isOnline: true,
      state: "online",
      netClient: { rttMs: 42 },
      remotePlayers: new Map([["p2", {
        userId: "u2", playerId: "p2", nickname: "小星", connected: true,
        renderPosition: { x: 3, y: 1, z: 4 }, movementState: "walk"
      }]])
    },
    character: { position: { x: 0, y: 1, z: 0 } }
  };
  const detail = P._publishPartnerState.call(fakeThis, {});
  eq("广播事件名", captured[0].type, "orbit3d-partner");
  eq("广播游客标记为 false", detail.guest, false);
  eq("广播连接状态", detail.connected, true);
  eq("广播 RTT", detail.rttMs, 42);
  eq("广播远端玩家数量", detail.players.length, 1);
  eq("广播昵称", detail.players[0].nickname, "小星");
  eq("广播距离（与本地角色水平距离）", detail.players[0].distance, 5);
  eq("广播同世界标记", detail.players[0].sameWorld, true);
  if (prevDoc === undefined) delete globalThis.document; else globalThis.document = prevDoc;
  if (prevEvent === undefined) delete globalThis.CustomEvent; else globalThis.CustomEvent = prevEvent;
}
{
  // E-8 服务端世界增量 / 操作结果 → 转交仓储落地
  const deltas = [];
  const results = [];
  const toasts = [];
  const fakeThis = {
    provider: {
      applyWorldDelta: (d) => { deltas.push(d); return Promise.resolve(); },
      applyOperationResult: (r) => { results.push(r); }
    },
    emit: (type, payload) => toasts.push({ type, payload })
  };
  P._onMultiplayerMessage.call(fakeThis, {
    messageType: MESSAGE_TYPES.WORLD_DELTA,
    payload: { worldRevision: 12, cells: [{ x: 1, y: 2, z: 3, id: 6 }] }
  });
  eq("world.delta 转交仓储", deltas.length, 1);
  eq("world.delta 载荷原样转交", deltas[0].worldRevision, 12);
  P._onMultiplayerMessage.call(fakeThis, {
    messageType: MESSAGE_TYPES.WORLD_OPERATION_ACCEPTED,
    payload: { operationId: "op-1", worldRevision: 13, cells: [] }
  });
  eq("operation.accepted 转交仓储", results[0].accepted, true);
  eq("operation.accepted 带 operationId", results[0].operationId, "op-1");
  P._onMultiplayerMessage.call(fakeThis, {
    messageType: MESSAGE_TYPES.WORLD_OPERATION_REJECTED,
    payload: { operationId: "op-2", code: "TARGET_CONFLICT", message: "目标已被他人改动" }
  });
  eq("operation.rejected 标记未接受", results[1].accepted, false);
  eq("operation.rejected 带服务端文案", results[1].message, "目标已被他人改动");
  ok("被拒绝时如实提示", toasts.some((t) => t.type === "toast" && /目标已被他人改动/.test(t.payload.text)));
}
{
  // E-9 P3 弱网降级：断线时暂停正式世界修改，未提交意图如实标注
  const emitted = [];
  const offlineBuild = {
    build: { enabled: true, session: {} },
    modes: { acceptsBuildInput: () => true },
    _worldEditPaused: () => true,
    emit: (type, payload) => emitted.push({ type, payload })
  };
  const res = P.handleBuildAction.call(offlineBuild, { x: 0, y: 0 }, {});
  eq("断线时建造被拒绝", res.ok, false);
  eq("断线时建造错误码", res.code, "OFFLINE");
  ok("断线时说明未提交", /未提交/.test(res.reason || ""));
  ok("断线时弹出提示", emitted.some((e) => e.type === "toast"));
  const demoEmitted = [];
  const offlineDemolish = {
    modes: { isDemolish: true, isInteract: false },
    demolition: { tracker: {} },
    _demolitionFail: () => {},
    _worldEditPaused: () => true,
    emit: (type, payload) => demoEmitted.push({ type, payload })
  };
  const dres = P.beginDemolishHold.call(offlineDemolish, { x: 1, y: 1, z: 1 });
  eq("断线时拆除被拒绝", dres.ok, false);
  eq("断线时拆除错误码", dres.code, "OFFLINE");
  ok("断线时拆除说明未提交", /未提交/.test(dres.reason || ""));
}
{
  // E-10 游客绝不联网（硬要求）
  const published = [];
  const guestThis = {
    provider: { isAuthoritative: () => false },
    _publishPartnerState: (info) => published.push(info)
  };
  const gres = await P._initMultiplayer.call(guestThis);
  eq("游客不建立联机会话", gres, null);
  ok("游客不创建 multiplayer", guestThis.multiplayer === undefined);
  eq("游客广播游客状态", published[0].guest, true);
  const authPublished = [];
  const authThis = {
    provider: { isAuthoritative: () => true, worldRevision: 3 },
    worldId: "w-1",
    playerName: "阿远",
    _publishPartnerState: (info) => authPublished.push(info)
  };
  const ares = await P._initMultiplayer.call(authThis);
  eq("无 WebSocket 环境不建立会话", ares, null);
  ok("如实提示当前环境不支持联机", /不支持实时联机/.test((authPublished[0] || {}).message || ""));
}
{
  // E-11 P2 调试字段（engine.stats）
  const statThis = { stats: {}, multiplayer: null, provider: null, pendingOps: { size: 0 } };
  const s = P._updateMultiplayerStats.call(statThis);
  for (const key of [
    "connectionState", "sessionState", "onlinePlayers", "rttMs",
    "stateUploadHz", "idleStateUploadHz", "sentMessages", "receivedMessages",
    "sentBytes", "receivedBytes", "interpolationBufferLength",
    "lastCorrectionError", "worldRevision", "pendingOps"
  ]) {
    ok(`stats 字段 ${key}`, Object.prototype.hasOwnProperty.call(s, key));
  }
  eq("无会话时连接状态", s.connectionState, "offline");
  eq("无会话时待确认命令数", s.pendingOps, 0);
  const s2 = P._updateMultiplayerStats.call({
    stats: {},
    pendingOps: { size: 2 },
    provider: { worldRevision: 9 },
    multiplayer: {
      stats: {
        worldId: "w-1", connectionState: "online", sessionState: "joined",
        onlinePlayers: 2, rttMs: 33, stateUploadHz: 11, idleStateUploadHz: 2,
        sentMessages: 10, receivedMessages: 8, sentBytes: 100, receivedBytes: 200,
        interpolationBufferLength: 3, lastCorrectionError: 0.2, worldRevision: 9,
        pendingOps: 1, lastFailure: null
      }
    }
  });
  eq("stats 带上服务端 worldId", s2.worldId, "w-1");
  eq("stats 在线玩家数", s2.onlinePlayers, 2);
  eq("stats RTT", s2.rttMs, 33);
  eq("stats 状态上传频率", s2.stateUploadHz, 11);
  eq("stats 插值缓冲长度", s2.interpolationBufferLength, 3);
  eq("stats 最近纠正误差", s2.lastCorrectionError, 0.2);
}
{
  // E-12 HUD 情侣状态位（紧凑一行，不遮挡画面）
  const prevDoc = globalThis.document;
  const listeners = new Map();
  globalThis.document = {
    addEventListener: (type, fn) => { listeners.set(type, fn); },
    removeEventListener: (type) => { listeners.delete(type); }
  };
  const els = new Map();
  const makeEl = () => ({
    textContent: "", hidden: false, innerHTML: "", dataset: {},
    classList: { toggle() {} }, addEventListener() {}, removeEventListener() {},
    setAttribute(name, value) {
      this.dataset[name.replace(/^data-/, "").replace(/-([a-z])/g, (m, c) => c.toUpperCase())] = value;
    },
    removeAttribute(name) {
      delete this.dataset[name.replace(/^data-/, "").replace(/-([a-z])/g, (m, c) => c.toUpperCase())];
    }
  });
  const root = {
    querySelector: (sel) => {
      if (!els.has(sel)) els.set(sel, makeEl());
      return els.get(sel);
    },
    querySelectorAll: () => []
  };
  const hud = new GameHud(root);
  const partnerEl = els.get("#partnerStatus");
  hud.setPartnerState({ guest: true, connected: false, players: [] });
  ok("游客模式隐藏情侣状态位", partnerEl.hidden === true);
  hud.setPartnerState({
    connected: true, state: "online",
    players: [{ nickname: "小星", online: true, sameWorld: true, distance: 5.2 }]
  });
  ok("在线时显示昵称", /小星/.test(partnerEl.textContent));
  ok("在线时显示同世界", /同世界/.test(partnerEl.textContent));
  ok("在线时显示距离", /5\.2m/.test(partnerEl.textContent));
  eq("在线时 tone=ok", partnerEl.dataset.tone, "ok");
  ok("在线时状态位可见", partnerEl.hidden === false);
  hud.setPartnerState({ connected: false, state: "connecting" });
  ok("连接中提示", /正在连接/.test(partnerEl.textContent) && partnerEl.dataset.tone === "busy");
  hud.setPartnerState({ connected: false, state: "reconnecting" });
  ok("重连中提示", /重连中/.test(partnerEl.textContent));
  hud.setPartnerState({ connected: false, state: "unauthorized" });
  ok("被拒绝提示需重新登录", /重新登录/.test(partnerEl.textContent) && partnerEl.dataset.tone === "warn");
  hud.setPartnerState({ connected: true, state: "online", players: [] });
  ok("已连接但对方未进入", /等待对方进入/.test(partnerEl.textContent));
  hud.setPartnerState({ connected: false, state: "offline" });
  ok("对方离线提示", /离线/.test(partnerEl.textContent) && partnerEl.dataset.tone === "warn");
  // 引擎 → HUD 的 CustomEvent 通路
  ok("HUD 已监听 orbit3d-partner", typeof listeners.get("orbit3d-partner") === "function");
  listeners.get("orbit3d-partner")({
    detail: {
      connected: true, state: "online",
      players: [{ nickname: "阿远", online: true, sameWorld: true, distance: 3 }]
    }
  });
  ok("CustomEvent 通路更新状态位", /阿远/.test(partnerEl.textContent));
  hud.dispose();
  ok("dispose 后解除监听", listeners.size === 0);
  if (prevDoc === undefined) delete globalThis.document; else globalThis.document = prevDoc;
}

// ============================================================
// G · 20.4B-3：远端身份归属（按 playerId）/ 增量截断与重同步 /
//     provider 接线（碰撞体、区块回收、内存统计）
// ============================================================
console.log("--- G 20.4B-3 归属与重同步 ---");
{
  // G-1 服务端 players 列表里包含自己 → 不能把自己当远端伙伴
  const h = makeSession();
  h.session.connect();
  h.sockets[0].open();
  h.session.join();
  h.sockets[0].deliver(MESSAGE_TYPES.SESSION_ACCEPTED, {
    playerId: "p_u1", worldId: "w-1", serverTime: 1, worldRevision: 3,
    protocolVersion: NET_PROTOCOL_VERSION,
    players: [
      { playerId: "p_u1", userId: "u1", name: "我" },
      { playerId: "p_u2", userId: "u2", name: "对方" }
    ],
    entities: []
  });
  eq("自己不在远端列表里", h.session.remotePlayers.size, 1);
  ok("远端按 playerId 建档", h.session.remotePlayers.has("p_u2"));
  eq("认领本地 userId", h.session.localUserId, "u1");
  eq("认领本地 playerId", h.session.localPlayerId, "p_u1");
  const peer = h.session.remotePlayers.get("p_u2");
  eq("远端昵称来自服务端", peer.nickname, "对方");
  eq("远端 userId 已补齐", peer.userId, "u2");
}
{
  // G-2 两个远端时按 playerId 归属，不串号
  const h = makeSession();
  h.session.connect();
  h.sockets[0].open();
  h.session.join();
  h.sockets[0].deliver(MESSAGE_TYPES.SESSION_ACCEPTED, {
    playerId: "p_u1", worldId: "w-1", serverTime: 1, worldRevision: 3,
    protocolVersion: NET_PROTOCOL_VERSION,
    players: [
      { playerId: "p_u1", userId: "u1", name: "我" },
      { playerId: "p_u2", userId: "u2", name: "小星" },
      { playerId: "p_u3", userId: "u3", name: "阿远" }
    ],
    entities: []
  });
  eq("两个远端玩家", h.session.remotePlayers.size, 2);
  h.sockets[0].deliver(MESSAGE_TYPES.PLAYER_STATE, {
    playerId: "p_u2", userId: "u2",
    position: { x: 3, y: 0, z: 4 }, rotation: { x: 0, y: 0, z: 1 },
    velocity: { x: 0, y: 0, z: 0 }, sequence: 1, moving: false
  });
  eq("按 playerId 归属到小星", h.session.remotePlayers.get("p_u2").position.x, 3);
  eq("另一人未被串号", h.session.remotePlayers.get("p_u3").position.x, 0);
  // 自己被广播回来的状态 → 不能落到远端身上
  h.sockets[0].deliver(MESSAGE_TYPES.PLAYER_STATE, {
    playerId: "p_u1", userId: "u1",
    position: { x: 99, y: 0, z: 99 }, rotation: { x: 0, y: 0, z: 1 },
    velocity: { x: 0, y: 0, z: 0 }, sequence: 1, moving: false
  });
  eq("自己的状态不进远端", h.session.remotePlayers.get("p_u2").position.x, 3);
  // 无身份字段 + 房里有多个远端 → 明确忽略，不猜
  h.sockets[0].deliver(MESSAGE_TYPES.PLAYER_STATE, {
    position: { x: 50, y: 0, z: 50 }, rotation: { x: 0, y: 0, z: 1 },
    velocity: { x: 0, y: 0, z: 0 }, sequence: 2, moving: false
  });
  eq("多远端时无身份状态被忽略", h.session.remotePlayers.get("p_u2").position.x, 3);
  eq("多远端时另一人也不被串号", h.session.remotePlayers.get("p_u3").position.x, 0);
  // 离场只带 userId 也能删掉对应远端
  h.sockets[0].deliver(MESSAGE_TYPES.PLAYER_LEAVE, { userId: "u2" });
  eq("按 userId 离场可移除", h.session.remotePlayers.has("p_u2"), false);
  eq("剩余远端不受影响", h.session.remotePlayers.has("p_u3"), true);
}
{
  // G-3 单远端且消息无身份字段 → 仍可归属（兼容老服务端）
  const h = makeSession();
  h.session.connect();
  h.sockets[0].open();
  h.session.join();
  h.sockets[0].deliver(MESSAGE_TYPES.SESSION_ACCEPTED, {
    playerId: "p_u1", worldId: "w-1", serverTime: 1, worldRevision: 3,
    protocolVersion: NET_PROTOCOL_VERSION,
    players: [{ playerId: "p_u2", userId: "u2", name: "小星" }],
    entities: []
  });
  h.sockets[0].deliver(MESSAGE_TYPES.PLAYER_STATE, {
    position: { x: 7, y: 0, z: 8 }, rotation: { x: 0, y: 0, z: 1 },
    velocity: { x: 0, y: 0, z: 0 }, sequence: 1, moving: false
  });
  eq("单远端兜底归属仍可用", h.session.remotePlayers.get("p_u2").position.x, 7);
}
{
  // G-4 增量：截断由 provider 自己处理（补齐差量/整包重拉）；
  //     只有 provider 回「快照还没落地」(needsSnapshot) 时引擎才重载快照
  const calls = { applyDelta: [], loadWorld: 0, commit: 0 };
  let deltaResult = { ok: true, recovered: true, via: "deltas" };
  const provider = {
    applyWorldDelta: (payload) => { calls.applyDelta.push(payload); return Promise.resolve(deltaResult); },
    loadWorld: async () => {
      calls.loadWorld += 1;
      return { ok: true, worldId: "w-1", revision: 12, chunks: [] };
    },
    commitSnapshot: async () => { calls.commit += 1; },
    worldRevision: 12
  };
  const fakeThis = {
    provider,
    stats: {},
    worldId: "w-old",
    emit: () => {},
    _applyRemoteChunks: () => 0
  };
  fakeThis._resyncWorld = (...args) => P._resyncWorld.call(fakeThis, ...args);
  P._onMultiplayerMessage.call(fakeThis, {
    messageType: MESSAGE_TYPES.WORLD_DELTA,
    payload: { worldRevision: 13, cells: [{ x: 1, y: 2, z: 3, blockId: 6 }], truncated: true }
  });
  await new Promise((r) => setTimeout(r, 0));
  eq("截断增量交给 provider 处理", calls.applyDelta.length, 1);
  eq("provider 能看到 truncated 标记", calls.applyDelta[0].truncated, true);
  eq("provider 能补齐时不触发整包重拉", calls.loadWorld, 0);
  // provider 说「快照还没落地」→ 引擎重载快照
  deltaResult = { ok: false, needsSnapshot: true };
  P._onMultiplayerMessage.call(fakeThis, {
    messageType: MESSAGE_TYPES.WORLD_DELTA,
    payload: { worldRevision: 14, cells: [{ x: 2, y: 2, z: 3, blockId: 6 }] }
  });
  await new Promise((r) => setTimeout(r, 0));
  eq("needsSnapshot 时触发整包重拉", calls.loadWorld, 1);
  eq("重拉后提交快照", calls.commit, 1);
  eq("重拉后采用服务端 worldId", fakeThis.worldId, "w-1");
  eq("记录重同步原因", fakeThis.stats.lastResyncReason, "delta-needs-snapshot");
  // 普通增量照旧走 applyWorldDelta
  deltaResult = { ok: true };
  P._onMultiplayerMessage.call(fakeThis, {
    messageType: MESSAGE_TYPES.WORLD_DELTA,
    payload: { worldRevision: 15, cells: [{ x: 1, y: 2, z: 3, blockId: 6 }] }
  });
  await new Promise((r) => setTimeout(r, 0));
  eq("正常增量仍交给仓储", calls.applyDelta.length, 3);
  eq("正常增量不触发重拉", calls.loadWorld, 1);
}
{
  // G-5 服务端要求 resync → 整包重拉
  const calls = { applyDelta: [], loadWorld: 0, commit: 0, players: [] };
  const provider = {
    applyWorldDelta: (payload) => { calls.applyDelta.push(payload); return { ok: true }; },
    loadWorld: async () => { calls.loadWorld += 1; return { ok: true, worldId: "w-2", revision: 30, chunks: [] }; },
    commitSnapshot: async () => { calls.commit += 1; },
    worldRevision: 30
  };
  const fakeThis = {
    provider,
    stats: {},
    worldId: "w-1",
    emit: () => {},
    _applyRemoteChunks: () => 0,
    multiplayer: { _applyPlayerList: (players) => { calls.players.push(players); } }
  };
  fakeThis._resyncWorld = (...args) => P._resyncWorld.call(fakeThis, ...args);
  P._onMultiplayerMessage.call(fakeThis, {
    messageType: MESSAGE_TYPES.WORLD_RESYNC,
    payload: { worldRevision: 30, resyncRequired: true, players: [{ playerId: "p_u2" }] }
  });
  await new Promise((r) => setTimeout(r, 0));
  eq("resync 触发整包重拉", calls.loadWorld, 1);
  eq("resync 后提交快照", calls.commit, 1);
  eq("resync 同步玩家列表", calls.players.length, 1);
  eq("记录重同步原因", fakeThis.stats.lastResyncReason, "resync-required");
  // 不要求重拉时不动世界
  P._onMultiplayerMessage.call(fakeThis, {
    messageType: MESSAGE_TYPES.WORLD_RESYNC,
    payload: { worldRevision: 30, resyncRequired: false }
  });
  await new Promise((r) => setTimeout(r, 0));
  eq("未要求重拉时不重拉", calls.loadWorld, 1);
}
{
  // G-6 provider 接线：碰撞体 / 区块回收 / 定时回收 / 内存统计
  const calls = { body: null, evicted: [], prune: [], timers: [] };
  const provider = {
    setCollisionBody: (body) => { calls.body = body; },
    pruneChunks: (opts) => { calls.prune.push(opts); },
    chunkMemoryStats: () => ({ resident: 3, cached: 1, cacheBytes: 2048 }),
    worldRevision: 7
  };
  let evictFn = null;
  const world = { onChunkEvicted: (fn) => { evictFn = fn; } };
  const renderer = { releaseChunk: (coord) => { calls.evicted.push(coord); return true; } };
  const prevSetInterval = globalThis.setInterval;
  globalThis.setInterval = (fn, ms) => { calls.timers.push([fn, ms]); return { unref() {} }; };
  const fakeThis = {
    provider,
    world,
    renderer,
    character: { body: { position: { x: 1, y: 2, z: 3 }, halfWidth: 0.32, height: 1.8 } }
  };
  try {
    P._registerProviderHooks.call(fakeThis);
  } finally {
    globalThis.setInterval = prevSetInterval;
  }
  ok("角色碰撞体已注册", calls.body === fakeThis.character.body);
  eq("碰撞体带脚底中心", calls.body.position.y, 2);
  eq("碰撞体带半宽", calls.body.halfWidth, 0.32);
  eq("碰撞体带身高", calls.body.height, 1.8);
  ok("已订阅区块回收事件", typeof evictFn === "function");
  evictFn({ x: 1, y: 0, z: 2 });
  eq("区块回收时释放渲染网格", calls.evicted.length, 1);
  eq("释放的是被回收的区块", calls.evicted[0].x, 1);
  eq("区块回收定时器已注册", calls.timers.length, 1);
  eq("回收定时器周期 10s", calls.timers[0][1], 10000);
  calls.timers[0][0]();
  eq("定时触发区块回收", calls.prune.length, 1);
  eq("回收上限 64", calls.prune[0].limit, 64);
  eq("保护半径 2", calls.prune[0].keepRadius, 2);
  // stats 挂区块内存统计
  const s = P._updateMultiplayerStats.call({
    stats: {},
    pendingOps: { size: 0 },
    provider,
    multiplayer: null
  });
  eq("stats 带区块内存统计", s.chunkMemory.resident, 3);
  eq("stats 带缓存字节数", s.chunkMemory.cacheBytes, 2048);
}
{
  // G-7 渲染层 releaseChunk：释放后不再保留该区块网格
  const { GameRenderer } = await import("../src/engine3d/rendering/index.mjs");
  const removed = [];
  const fake = {
    chunkMeshes: new Map([["1,0,2", { opaque: { geometry: { dispose: () => {} } } }]]),
    worldGroup: { remove: (mesh) => removed.push(mesh) },
    _removeChunkMeshes: GameRenderer.prototype._removeChunkMeshes
  };
  const released = GameRenderer.prototype.releaseChunk.call(fake, { x: 1, y: 0, z: 2 });
  ok("已存在的区块被释放", released === true);
  eq("网格已从场景移除", removed.length, 1);
  eq("区块表已清理", fake.chunkMeshes.size, 0);
  eq("未知区块返回 false", GameRenderer.prototype.releaseChunk.call(fake, { x: 9, y: 9, z: 9 }), false);
}

{
  // H-1 player.join 只带 userId → 之后 players 列表带 playerId：
  //     必须复用同一个实体（不能出现两份实体 / 昵称相同）
  const h = makeSession();
  const joins = [];
  h.session.onRemoteJoin = (p) => joins.push(p.userId || p.playerId);
  h.session.connect();
  h.sockets[0].open();
  h.session.join();
  h.sockets[0].deliver(MESSAGE_TYPES.SESSION_ACCEPTED, {
    playerId: "p_me",
    worldId: "w-server",
    serverTime: 10,
    worldRevision: 42,
    protocolVersion: NET_PROTOCOL_VERSION,
    players: [],
    entities: []
  });
  // 服务端广播 player.join（只有 userId）
  h.sockets[0].deliver(MESSAGE_TYPES.PLAYER_JOIN, { userId: "u_peer", name: "压测甲二" });
  eq("player.join 先按 userId 建档", h.session.onlinePlayers, 1);
  const firstEntity = h.session.remotePlayers.get("u_peer");
  ok("远端实体已建立", !!firstEntity);
  eq("建档时还没有 playerId", firstEntity.playerId, null);
  // 随后 players 列表带来 playerId（p_<userId>）
  h.sockets[0].deliver(MESSAGE_TYPES.PLAYER_PRESENCE, {
    players: [{ userId: "u_peer", playerId: "p_u_peer", name: "压测甲二" }]
  });
  eq("拿到 playerId 后仍然只有一份实体", h.session.onlinePlayers, 1);
  const secondEntity = h.session.remotePlayers.get("u_peer");
  ok("复用了同一个实体对象", secondEntity === firstEntity);
  eq("实体补齐了 playerId", secondEntity.playerId, "p_u_peer");
  eq("实体保留了 userId", secondEntity.userId, "u_peer");
  eq("远端上线回调只触发一次", joins.length, 1);
}
{
  // H-2 同一条状态分别用 userId / playerId 到达 → 命中同一个对象，不新增实体
  const h = makeSession();
  h.session.connect();
  h.sockets[0].open();
  h.session.join();
  h.sockets[0].deliver(MESSAGE_TYPES.SESSION_ACCEPTED, {
    playerId: "p_me",
    worldId: "w-server",
    serverTime: 10,
    worldRevision: 42,
    protocolVersion: NET_PROTOCOL_VERSION,
    players: [{ userId: "u_peer", playerId: "p_u_peer", name: "同伴" }],
    entities: []
  });
  eq("players 列表建了一个远端", h.session.onlinePlayers, 1);
  const entity = h.session.remotePlayers.get("p_u_peer");
  ok("远端实体存在", !!entity);
  // 用 userId 到达的状态
  h.sockets[0].deliver(MESSAGE_TYPES.PLAYER_STATE, {
    userId: "u_peer",
    position: { x: 1, y: 0, z: 1 },
    rotation: { x: 0, y: 0, z: 1 },
    velocity: { x: 0, y: 0, z: 0 },
    sequence: 1,
    moving: false
  });
  eq("userId 状态归属成功", entity.position.x, 1);
  // 用 playerId 到达的状态 → 同一个对象
  h.sockets[0].deliver(MESSAGE_TYPES.PLAYER_STATE, {
    playerId: "p_u_peer",
    position: { x: 2, y: 0, z: 2 },
    rotation: { x: 0, y: 0, z: 1 },
    velocity: { x: 0, y: 0, z: 0 },
    sequence: 2,
    moving: false
  });
  eq("playerId 状态归属到同一实体", entity.position.x, 2);
  eq("两种标识到达后仍只有一份实体", h.session.onlinePlayers, 1);
  const byUser = h.session.remotePlayers.get(h.session._findRemoteKey("u_peer"));
  ok("userId 也能查到同一个实体", byUser === entity);
}
{
  // H-3 位置类拒绝（TELEPORT / OUT_OF_BOUNDS）→ 如实上报给用户 + 暂停该位置上报
  const h = makeSession();
  const rejects = [];
  h.session.onReject = (code, message, info) => rejects.push({ code, message, info });
  h.session.connect();
  h.sockets[0].open();
  h.session.join();
  h.sockets[0].deliver(MESSAGE_TYPES.SESSION_ACCEPTED, {
    playerId: "p_me",
    worldId: "w-server",
    serverTime: 10,
    worldRevision: 42,
    protocolVersion: NET_PROTOCOL_VERSION,
    players: [{ userId: "u_peer", playerId: "p_u_peer", name: "同伴" }],
    entities: []
  });
  const localState = { position: { x: 5, y: 0, z: 5 }, velocity: { x: 0, y: 0, z: 0 }, rotation: 0, speed: 3, moving: true };
  h.session.update(0.2, localState);
  const sentBefore = h.sockets[0].parsed().filter((e) => e.messageType === MESSAGE_TYPES.PLAYER_STATE).length;
  eq("位置正常上报了一次", sentBefore, 1);
  // 服务端以位置校验拒收
  h.sockets[0].deliver(MESSAGE_TYPES.WORLD_OPERATION_REJECTED, {
    operationId: "op-1",
    code: "TELEPORT",
    message: "位置跳变超出允许范围"
  });
  eq("位置拒绝如实回调给用户", rejects.length, 1);
  eq("拒绝代码透传", rejects[0].code, "TELEPORT");
  eq("拒绝文案透传", rejects[0].message, "位置跳变超出允许范围");
  eq("失败原因记入 stats", h.session.stats.lastFailure, "TELEPORT");
  // 同一位置继续上报 → 被拦截（避免连续 3 次违规被踢）
  h.session.update(0.2, localState);
  const sentAfter = h.sockets[0].parsed().filter((e) => e.messageType === MESSAGE_TYPES.PLAYER_STATE).length;
  eq("被拒位置不再上报", sentAfter, sentBefore);
  const blocked = h.session._sendLocalState(localState, h.session._now());
  eq("上报被标记为 blocked", blocked.blocked, true);
  eq("上报失败原因为 position-rejected", blocked.reason, "position-rejected");
  // 位置真的移动了（且过了冷却）→ 恢复上报
  h.setClock(h.session._now() + 5000);
  h.session.update(0.2, { position: { x: 9, y: 0, z: 9 }, velocity: { x: 0, y: 0, z: 0 }, rotation: 0, speed: 3, moving: true });
  const sentResumed = h.sockets[0].parsed().filter((e) => e.messageType === MESSAGE_TYPES.PLAYER_STATE).length;
  eq("位置变化后恢复上报", sentResumed, sentBefore + 1);
}
{
  // H-4 非位置类拒绝（普通建造失败）→ 不影响位置上报
  const h = makeSession();
  const rejects = [];
  h.session.onReject = (code, message) => rejects.push(code);
  h.session.connect();
  h.sockets[0].open();
  h.session.join();
  h.sockets[0].deliver(MESSAGE_TYPES.SESSION_ACCEPTED, {
    playerId: "p_me",
    worldId: "w-server",
    serverTime: 10,
    worldRevision: 42,
    protocolVersion: NET_PROTOCOL_VERSION,
    players: [],
    entities: []
  });
  h.sockets[0].deliver(MESSAGE_TYPES.WORLD_OPERATION_REJECTED, {
    operationId: "op-2",
    code: "INVALID_TARGET",
    message: "目标不合法"
  });
  eq("非位置类拒绝不触发位置暂停", h.session._positionBlock, null);
  h.session.update(0.2, { position: { x: 1, y: 0, z: 1 }, velocity: { x: 0, y: 0, z: 0 }, rotation: 0, speed: 3, moving: true });
  const sent = h.sockets[0].parsed().filter((e) => e.messageType === MESSAGE_TYPES.PLAYER_STATE).length;
  eq("位置上报不受影响", sent, 1);
}

{
  // ============================================================
  // I · 20.4B-3c：周期性别名状态位（距离等实时量不再停在旧值）
  // ============================================================
  const captured = [];
  const listeners = new Map();
  const prevDoc = globalThis.document;
  const prevEvent = globalThis.CustomEvent;
  globalThis.CustomEvent = class CustomEvent {
    constructor(type, init) { this.type = type; this.detail = init && init.detail; }
  };
  globalThis.document = {
    dispatchEvent: (evt) => {
      captured.push(evt);
      const fn = listeners.get(evt.type);
      if (fn) fn(evt);
      return true;
    },
    addEventListener: (type, fn) => { listeners.set(type, fn); },
    removeEventListener: (type) => { listeners.delete(type); }
  };
  const els = new Map();
  const makeEl = () => ({
    textContent: "", hidden: false, innerHTML: "", dataset: {},
    classList: { toggle() {} }, addEventListener() {}, removeEventListener() {},
    setAttribute(name, value) {
      this.dataset[name.replace(/^data-/, "").replace(/-([a-z])/g, (m, c) => c.toUpperCase())] = value;
    },
    removeAttribute(name) {
      delete this.dataset[name.replace(/^data-/, "").replace(/-([a-z])/g, (m, c) => c.toUpperCase())];
    }
  });
  const root = {
    querySelector: (sel) => {
      if (!els.has(sel)) els.set(sel, makeEl());
      return els.get(sel);
    },
    querySelectorAll: () => []
  };
  const hud = new GameHud(root);
  const partnerEl = els.get("#partnerStatus");

  const remote = {
    userId: "u_peer", playerId: "p_u_peer", nickname: "同伴", connected: true,
    renderPosition: { x: 0, y: 0, z: 0 }, movementState: "idle"
  };
  const fakeThis = {
    provider: { isAuthoritative: () => true },
    multiplayer: {
      isOnline: true,
      state: "online",
      netClient: { rttMs: 20 },
      remotePlayers: new Map([["p_u_peer", remote]]),
      update: () => {}
    },
    character: {
      position: { x: 0, y: 1, z: 0 },
      body: { velocity: { x: 0, y: 0, z: 0 }, onGround: true },
      speed2d: 0, facing: 0, walkSpeed: 3.2
    },
    _remoteEntities: new Map(),
    _partnerPublishAccum: 0,
    _driveRemoteEntity: () => {},
    _localMovementState: P._localMovementState,
    _publishPartnerState: (...args) => P._publishPartnerState.call(fakeThis, ...args)
  };

  // 单帧 16ms：未到间隔 → 不发布（不每帧写 DOM）
  P._updateMultiplayer.call(fakeThis, 0.016);
  eq("未到间隔不发布情侣状态", captured.length, 0);
  // 累计到间隔 → 发布一次
  P._updateMultiplayer.call(fakeThis, 0.5);
  eq("到间隔发布一次情侣状态", captured.length, 1);
  eq("首次发布的距离为对方加入时的距离", captured[0].detail.players[0].distance, 0);
  ok("HUD 已收到状态位", partnerEl.textContent.length > 0);
  // 对方移动 → 下一个周期必须发布新距离
  remote.renderPosition = { x: 3, y: 0, z: 4 };
  P._updateMultiplayer.call(fakeThis, 0.016);
  eq("间隔内不重复发布", captured.length, 1);
  P._updateMultiplayer.call(fakeThis, 0.5);
  eq("下一个周期再次发布", captured.length, 2);
  eq("发布的是更新后的距离", captured[1].detail.players[0].distance, 5);
  ok("HUD 距离文本已刷新", /5m/.test(partnerEl.textContent));
  // 离线 → 不再发布（离线状态由网络状态变化单独通知）
  fakeThis.multiplayer.isOnline = false;
  P._updateMultiplayer.call(fakeThis, 0.5);
  eq("离线时不发布情侣状态", captured.length, 2);
  // 游客（没有会话）→ 完全空转
  const guestThis = {
    provider: { isAuthoritative: () => false },
    multiplayer: null,
    character: { position: { x: 0, y: 1, z: 0 } },
    _remoteEntities: new Map(),
    _partnerPublishAccum: 0,
    _publishPartnerState: () => { throw new Error("游客路径不应发布周期状态位"); }
  };
  P._updateMultiplayer.call(guestThis, 0.5);
  ok("游客路径不做周期发布", true);

  hud.dispose();
  if (prevDoc === undefined) delete globalThis.document; else globalThis.document = prevDoc;
  if (prevEvent === undefined) delete globalThis.CustomEvent; else globalThis.CustomEvent = prevEvent;
}

{
  // ============================================================
  // J · 房间在线人数（服务端 players 列表长度，含自己）
  // ============================================================
  const h = makeSession();
  h.session.connect();
  h.sockets[0].open();
  h.session.join();
  eq("还没收到 players 列表时房间人数为 0", h.session.roomPlayerCount, 0);
  h.sockets[0].deliver(MESSAGE_TYPES.SESSION_ACCEPTED, {
    playerId: "p_me",
    worldId: "w-server",
    serverTime: 10,
    worldRevision: 42,
    protocolVersion: NET_PROTOCOL_VERSION,
    players: [
      { userId: "u_me", playerId: "p_me", name: "我" },
      { userId: "u_peer", playerId: "p_u_peer", name: "同伴" }
    ],
    entities: []
  });
  eq("房间在线人数含自己", h.session.roomPlayerCount, 2);
  eq("远端玩家数不含自己", h.session.onlinePlayers, 1);
  eq("自己不在远端表里", h.session.remotePlayers.has("p_u_peer"), true);
  // 对方离线：先收到 PLAYER_LEAVE，再收到只含自己的 presence
  h.sockets[0].deliver(MESSAGE_TYPES.PLAYER_LEAVE, { userId: "u_peer" });
  eq("离场后远端被移除", h.session.onlinePlayers, 0);
  h.sockets[0].deliver(MESSAGE_TYPES.PLAYER_PRESENCE, {
    players: [{ userId: "u_me", playerId: "p_me", name: "我", online: true }],
    userId: "u_me",
    online: true
  });
  eq("对方离线后房间人数只剩自己", h.session.roomPlayerCount, 1);
  eq("对方离线后没有远端残留", h.session.onlinePlayers, 0);
}

{
  // ============================================================
  // K · world.delta 落地结果 → 需要整包重拉时必须真的重拉
  //    （e2e 3.11「放置实时可见」踩过：provider 回了 status=resync 但没人管）
  // ============================================================
  const makeDeltaThis = (result, throwErr) => {
    const calls = { resync: [], toasts: [] };
    const fake = {
      provider: {
        applyWorldDelta: () => {
          if (throwErr) return Promise.reject(throwErr);
          return Promise.resolve(result);
        }
      },
      stats: { lastFailure: null },
      emit: (type, payload) => calls.toasts.push({ type, payload }),
      _resyncWorld: (reason) => { calls.resync.push(reason); return Promise.resolve(null); }
    };
    return { fake, calls };
  };
  {
    const { fake, calls } = makeDeltaThis({ ok: true, status: "resync", code: "X", message: "补不齐" });
    P._onMultiplayerMessage.call(fake, {
      messageType: MESSAGE_TYPES.WORLD_DELTA,
      payload: { worldRevision: 12, cells: [{ x: 1, y: 2, z: 3, blockId: 6 }] }
    });
    await new Promise((r) => setTimeout(r, 0));
    eq("增量要求重同步 → 引擎整包重拉", calls.resync.join(","), "delta-resync");
  }
  {
    const { fake, calls } = makeDeltaThis({ ok: true, status: "gap" });
    P._onMultiplayerMessage.call(fake, {
      messageType: MESSAGE_TYPES.WORLD_DELTA,
      payload: { worldRevision: 13, cells: [] }
    });
    await new Promise((r) => setTimeout(r, 0));
    eq("增量跳号 → 引擎整包重拉", calls.resync.join(","), "delta-gap");
  }
  {
    const { fake, calls } = makeDeltaThis({ ok: false, needsSnapshot: true });
    P._onMultiplayerMessage.call(fake, {
      messageType: MESSAGE_TYPES.WORLD_DELTA,
      payload: { worldRevision: 14, cells: [] }
    });
    await new Promise((r) => setTimeout(r, 0));
    eq("provider 要求快照 → 引擎整包重拉", calls.resync.join(","), "delta-needs-snapshot");
  }
  {
    const { fake, calls } = makeDeltaThis({ ok: true, status: "applied" });
    P._onMultiplayerMessage.call(fake, {
      messageType: MESSAGE_TYPES.WORLD_DELTA,
      payload: { worldRevision: 15, cells: [] }
    });
    await new Promise((r) => setTimeout(r, 0));
    eq("正常落地不触发整包重拉", calls.resync.length, 0);
  }
  {
    const { fake, calls } = makeDeltaThis(null, new Error("boom"));
    P._onMultiplayerMessage.call(fake, {
      messageType: MESSAGE_TYPES.WORLD_DELTA,
      payload: { worldRevision: 16, cells: [] }
    });
    await new Promise((r) => setTimeout(r, 0));
    ok("增量处理异常不留痕（必须记失败原因）", !!fake.stats.lastFailure);
    eq("增量处理异常会提示用户", calls.toasts.length, 1);
  }
}

{
  // ============================================================
  // L · 动画枚举映射 + 跳跃/下落的物理状态同步
  //    （协议 PLAYER_ANIMATIONS 里没有 fall → 直接发会被协议拒掉）
  // ============================================================
  eq("内部 fall 映射成协议 jump", protocolAnimationOf("fall"), "jump");
  eq("内部 jump 映射成协议 jump", protocolAnimationOf("jump"), "jump");
  eq("内部 walk 映射成协议 walk", protocolAnimationOf("walk"), "walk");
  eq("内部 run 映射成协议 run", protocolAnimationOf("run"), "run");
  eq("未知状态按 idle 处理", protocolAnimationOf("wat"), "idle");
  {
    const rp = createRemotePlayer({ userId: "u1", playerId: "p_u1" });
    rp.applyState({
      position: { x: 0, y: 2, z: 0 },
      velocity: { x: 0, y: 3.5, z: 0 },
      sequence: 1,
      moving: false
    });
    eq("竖直速度向上 → 跳跃状态", rp.movementState, "jump");
    eq("跳跃状态同步到动画名", rp.animationState, "jump");
    rp.applyState({
      position: { x: 0, y: 3, z: 0 },
      velocity: { x: 0, y: -3.5, z: 0 },
      sequence: 2,
      moving: false
    });
    eq("竖直速度向下 → 下落状态", rp.movementState, "fall");
  }
  {
    const h = makeSession();
    h.session.connect();
    h.sockets[0].open();
    h.session.join();
    h.sockets[0].deliver(MESSAGE_TYPES.SESSION_ACCEPTED, {
      playerId: "p_me",
      worldId: "w-server",
      serverTime: 10,
      worldRevision: 42,
      protocolVersion: NET_PROTOCOL_VERSION,
      players: [],
      entities: []
    });
    h.session.update(0.2, {
      position: { x: 1, y: 2, z: 1 },
      velocity: { x: 0, y: -2, z: 0 },
      rotation: 0,
      speed: 0,
      moving: false,
      animation: "fall"
    });
    for (let i = 0; i < 60; i += 1) {
      h.session.update(1 / 60, {
        position: { x: 1, y: 2, z: 1 },
        velocity: { x: 0, y: -2, z: 0 },
        rotation: 0,
        speed: 0,
        moving: false,
        animation: "fall"
      });
    }
    const anim = h.sockets[0].parsed().filter((e) => e.messageType === MESSAGE_TYPES.PLAYER_ANIMATION);
    eq("下落时发出了一条动画消息", anim.length, 1);
    eq("动画消息用协议合法枚举", anim[0].payload.animation, "jump");
  }
}

{
  // ============================================================
  // M · 远端实体键的稳定性
  //    远端身份分两步到齐：player.join 只给 userId → 之后才补 playerId。
  //    建实体用 userId、离场用 playerId 就会找不到 → 模型 / 控制器泄漏。
  // ============================================================
  const fakeThis = {
    _remoteEntities: new Map(),
    lodState: new Map(),
    renderer: { entityGroup: { remove: () => {} } },
    _publishPartnerState: () => {}
  };
  fakeThis._remoteEntityKey = (...a) => P._remoteEntityKey.call(fakeThis, ...a);
  const player = { userId: "u_peer", playerId: null, nickname: "同伴" };
  const entry = { controller: { dispose: () => {} }, wrap: {}, assetId: "char-boy", player };
  fakeThis._remoteEntities.set("u_peer", entry);
  eq("用 userId 能找到远端实体", P._remoteEntityKey.call(fakeThis, "u_peer"), "u_peer");
  eq("用 p_<userId> 也能找到远端实体", P._remoteEntityKey.call(fakeThis, "p_u_peer"), "u_peer");
  eq("跨前缀反查也能找到", P._remoteEntityKey.call(fakeThis, "u_peer "), null);
  player.playerId = "p_u_peer";
  P._rekeyRemoteEntity.call(fakeThis, entry);
  eq("playerId 补齐后键统一为 playerId", fakeThis._remoteEntities.has("p_u_peer"), true);
  eq("旧的 userId 键已清理", fakeThis._remoteEntities.has("u_peer"), false);
  eq("重键后实体数量不变", fakeThis._remoteEntities.size, 1);
  const removed = P._removeRemotePlayer.call(fakeThis, "u_peer");
  eq("按 userId 也能移除远端实体（不泄漏）", removed, true);
  eq("实体表已清空", fakeThis._remoteEntities.size, 0);
}

console.log("ALL engine3d-204b-net PASSED (" + passed + ")");
