// ============================================================
// ORBIT 3.0 · engine3d/multiplayer/net-client
// 职责：实时联机的**传输层**（WebSocket 连接管理）。
//   - 协议唯一来源：./protocol.mjs（NET_PROTOCOL_VERSION / MESSAGE_TYPES /
//     NET_CODES / NET_CONFIG / buildEnvelope / parseIncoming …）。
//     本文件**不保留任何协议常量副本**，一切从 protocol.mjs 导入。
//   - 本文件只做：连接、连接状态机、指数退避重连、心跳 RTT、
//     收发计数与字节统计、收派发。
// 依赖方向：./protocol.mjs。
// 阶段：第 20.4B。
// ============================================================
import {
  NET_PROTOCOL_VERSION,
  NET_SUPPORTED_PROTOCOL_VERSIONS,
  NET_CONFIG,
  MESSAGE_TYPES,
  NET_CODES,
  netMessage,
  buildEnvelope,
  validatePayload,
  validateEnvelope,
  parseIncoming,
  serializeEnvelope,
  messageBytes,
  isClientMessageType
} from "./protocol.mjs";

export const MODULE = Object.freeze({
  name: "net-client",
  stage: "20.4B",
  dependsOn: Object.freeze(["protocol"])
});

/**
 * 客户端**连接状态机**（本地语义，不是线上协议消息）：
 * connecting → syncing → online → (reconnecting → syncing)…
 * offline = 放弃重连；unauthorized = 鉴权/顶号，**不再自动重连**。
 */
export const NET_STATE = Object.freeze({
  CONNECTING: "connecting",
  SYNCING: "syncing",
  ONLINE: "online",
  RECONNECTING: "reconnecting",
  OFFLINE: "offline",
  UNAUTHORIZED: "unauthorized"
});

/** 本地拒绝事件名（只是**本地**事件，不是线上消息类型）。 */
export const NET_REJECT_EVENT = "net.reject";

/** 默认连接路径（服务端契约：/api/world/ws）。 */
export const DEFAULT_SOCKET_PATH = "/api/world/ws";

/**
 * 由 location 推导 WebSocket 地址。
 * http → ws，https → wss。**令牌绝不进 URL**（服务端用同源 cookie 鉴权）。
 * @param {{protocol?:string, host?:string}} location
 * @param {string} [path]
 * @returns {string}
 */
export function deriveSocketUrl(location, path = DEFAULT_SOCKET_PATH) {
  if (!location) return "";
  const secure = String(location.protocol || "") === "https:";
  const host = location.host || "";
  let p = String(path || DEFAULT_SOCKET_PATH);
  if (!p.startsWith("/")) p = `/${p}`;
  return `${secure ? "wss:" : "ws:"}//${host}${p}`;
}

/**
 * 实时联机传输客户端。
 *
 * 构造参数：
 * @param {object} [options]
 * @param {string} [options.url] 直接指定地址（缺省由 location 推导）
 * @param {object} [options.location] window.location
 * @param {string} [options.path] 连接路径（默认 /api/world/ws）
 * @param {string} [options.protocolVersion] 协议版本（默认 NET_PROTOCOL_VERSION）
 * @param {(envelope: object) => void} [options.onMessage] 收到**合法**信封
 * @param {(state: string, info: object) => void} [options.onState] 连接状态变化
 * @param {(code: string, message: string, info: object) => void} [options.onReject] 本地拒绝/非法消息
 * @param {(url: string) => object} [options.socketFactory] 注入假 WebSocket（单测）
 * @param {() => number} [options.now]
 * @param {() => number} [options.random]
 * @param {object} [options.timers] {setTimeout, clearTimeout, setInterval, clearInterval}
 */
export class NetClient {
  constructor(options = {}) {
    const cfg = NET_CONFIG || {};
    this.protocolVersion = options.protocolVersion || NET_PROTOCOL_VERSION;
    this.path = options.path || cfg.socketPath || DEFAULT_SOCKET_PATH;
    this.url = options.url || deriveSocketUrl(options.location, this.path);
    this.onMessage = typeof options.onMessage === "function" ? options.onMessage : null;
    this.onState = typeof options.onState === "function" ? options.onState : null;
    this.onReject = typeof options.onReject === "function" ? options.onReject : null;
    /**
     * 20.4B P4：socket 真正 open 的回调（首次连接 + 每次重连都会触发）。
     * 会话层在这里补发 session.join —— 连接发起时 socket 还没 open，
     * 那时直接发送会被丢弃（readyState !== 1）。
     * @param {{url:string}} info
     */
    this.onOpen = typeof options.onOpen === "function" ? options.onOpen : null;

    this._socketFactory = typeof options.socketFactory === "function"
      ? options.socketFactory
      : (url) => new WebSocket(url);
    this._now = typeof options.now === "function" ? options.now : () => Date.now();
    this._random = typeof options.random === "function" ? options.random : () => Math.random();

    const timers = options.timers || {};
    this._setTimeout = timers.setTimeout || ((fn, ms) => setTimeout(fn, ms));
    this._clearTimeout = timers.clearTimeout || ((id) => clearTimeout(id));
    this._setInterval = timers.setInterval || ((fn, ms) => setInterval(fn, ms));
    this._clearInterval = timers.clearInterval || ((id) => clearInterval(id));

    // —— 参数单一来源：NET_CONFIG（协议模块）；缺项用本地兜底值 ——
    this.heartbeatIntervalMs = options.heartbeatIntervalMs ?? cfg.heartbeatIntervalMs ?? 15000;
    this.heartbeatTimeoutMs = options.heartbeatTimeoutMs ?? cfg.heartbeatTimeoutMs ?? 45000;
    this.maxMessageBytes = options.maxMessageBytes ?? cfg.maxMessageBytes ?? 32768;
    this.reconnectBaseMs = options.reconnectBaseMs ?? cfg.reconnectBaseMs ?? 1000;
    this.reconnectFactor = options.reconnectFactor ?? cfg.reconnectFactor ?? 2;
    this.reconnectMaxMs = options.reconnectMaxMs ?? cfg.reconnectMaxMs ?? 15000;
    this.reconnectJitterMs = options.reconnectJitterMs ?? cfg.reconnectJitterMs ?? 500;
    this.maxReconnectAttempts = options.maxReconnectAttempts ?? cfg.maxReconnectAttempts ?? 8;

    this._state = NET_STATE.OFFLINE;
    this._socket = null;
    this._disposed = false;
    this._manualClose = false;
    this._closingForReconnect = false;
    this._attempts = 0;
    this._sequence = 0;
    this._sessionId = "";
    this._worldId = "";
    this._rttMs = null;
    this._lastPongAt = 0;
    this._lastPingAt = 0;
    this._sentCount = 0;
    this._receivedCount = 0;
    this._sentBytes = 0;
    this._receivedBytes = 0;
    this._rejectedCount = 0;
    this._lastError = null;
    this._replaced = false;
    this._heartbeatTimer = null;
    this._reconnectTimer = null;
    this._watchdogTimer = null;
    // 20.4B-3d：最近收到的消息类型（调试用，环形缓冲，最长 48 条）
    this._recentMessages = [];
  }

  /** 记一条收到的消息类型（调试面板 / e2e 排障用）。 */
  _noteMessage(type, note) {
    this._recentMessages.push({ type: String(type || "?"), note: note || "", at: this._now() });
    if (this._recentMessages.length > 48) this._recentMessages.shift();
  }

  // —— 只读状态 ——
  get state() { return this._state; }
  get rttMs() { return this._rttMs; }
  get sentCount() { return this._sentCount; }
  get receivedCount() { return this._receivedCount; }
  get sentBytes() { return this._sentBytes; }
  get receivedBytes() { return this._receivedBytes; }
  get rejectedCount() { return this._rejectedCount; }
  get lastError() { return this._lastError; }
  get reconnectAttempts() { return this._attempts; }
  get sessionId() { return this._sessionId; }
  get worldId() { return this._worldId; }
  get isOnline() { return this._state === NET_STATE.ONLINE; }
  get isUnauthorized() { return this._state === NET_STATE.UNAUTHORIZED; }
  get replaced() { return this._replaced; }
  /** 最近收到的消息类型（调试用）。 */
  get recentMessages() { return this._recentMessages.slice(); }

  /**
   * 指数退避 + 抖动（纯函数，便于单测）。
   * @param {number} attempt 第几次重连（从 0 开始）
   * @returns {number} 毫秒
   */
  backoffDelayMs(attempt) {
    const n = Math.max(0, Number(attempt) || 0);
    const base = this.reconnectBaseMs * Math.pow(this.reconnectFactor, n);
    const capped = Math.min(base, this.reconnectMaxMs);
    return capped + Math.floor(this._random() * this.reconnectJitterMs);
  }

  /** 建立连接（幂等）。 */
  connect() {
    if (this._disposed) return false;
    if (this._socket && (this._state === NET_STATE.CONNECTING || this._state === NET_STATE.SYNCING
      || this._state === NET_STATE.ONLINE)) return true;
    if (this._state === NET_STATE.UNAUTHORIZED) return false;
    this._manualClose = false;
    this._closingForReconnect = false;
    this._setState(NET_STATE.CONNECTING, { url: this.url });
    let socket = null;
    try {
      socket = this._socketFactory(this.url);
    } catch (err) {
      this._lastError = { code: NET_CODES.INTERNAL_ERROR, message: `连接失败：${err && err.message ? err.message : err}` };
      this._scheduleReconnect("socket-factory-error");
      return false;
    }
    if (!socket) {
      this._lastError = { code: NET_CODES.INTERNAL_ERROR, message: "连接失败：没有可用的 WebSocket" };
      this._scheduleReconnect("no-socket");
      return false;
    }
    this._socket = socket;
    socket.onopen = () => this._handleOpen();
    socket.onmessage = (event) => this._handleRaw(event && event.data);
    socket.onerror = () => { this._lastError = { code: NET_CODES.INTERNAL_ERROR, message: "连接出现异常" }; };
    socket.onclose = (event) => this._handleClose(event);
    return true;
  }

  /** 主动关闭（不重连）。 */
  close(code = 1000, reason = "client-close") {
    this._manualClose = true;
    this._clearTimers();
    try {
      if (this._socket) this._socket.close(code, reason);
    } catch { /* 忽略关闭异常 */ }
    this._socket = null;
    this._setState(NET_STATE.OFFLINE, { reason });
  }

  /** 释放（与 close 相同，但标记不可再用）。 */
  dispose() {
    this._disposed = true;
    this.close(1000, "dispose");
  }

  /**
   * 发送一条协议消息。
   * @param {string} messageType 协议消息类型（必须是客户端可发送类型）
   * @param {object} [payload]
   * @param {object} [envelope] {worldId, sessionId, sequence}
   * @returns {{ok:boolean, reason?:string, code?:string, message?:string, bytes?:number, messageId?:string}}
   */
  send(messageType, payload = {}, envelope = {}) {
    if (this._disposed) return { ok: false, reason: "disposed" };
    if (!isClientMessageType(messageType)) {
      return this._rejectLocal(NET_CODES.NOT_ALLOWED, `这条消息不能由客户端发送：${messageType}`);
    }
    const checked = validatePayload(messageType, payload);
    if (!checked.ok) {
      return this._rejectLocal(checked.code, checked.message || netMessage(checked.code));
    }
    const env = buildEnvelope({
      messageType,
      payload: checked.payload,
      worldId: envelope.worldId || "",
      sessionId: envelope.sessionId || this._sessionId || "",
      sequence: Number.isInteger(envelope.sequence) ? envelope.sequence : this._nextSequence(),
      worldRevision: 0
    });
    const text = serializeEnvelope(env);
    const bytes = messageBytes(text);
    if (bytes > this.maxMessageBytes) {
      return this._rejectLocal(NET_CODES.MESSAGE_TOO_LARGE, `消息太长（${bytes} 字节），已被拒绝`);
    }
    if (!this._socket || this._socket.readyState !== 1) {
      return { ok: false, reason: "not-open" };
    }
    try {
      this._socket.send(text);
    } catch (err) {
      return this._rejectLocal(NET_CODES.INTERNAL_ERROR, `发送失败：${err && err.message ? err.message : err}`);
    }
    this._sentCount += 1;
    this._sentBytes += bytes;
    return { ok: true, bytes, messageId: env.messageId };
  }

  // ------------------------------------------------------------
  // 内部
  // ------------------------------------------------------------
  _nextSequence() {
    this._sequence += 1;
    return this._sequence;
  }

  _setState(state, info = {}) {
    if (this._state === state) return;
    this._state = state;
    if (this.onState) this.onState(state, info);
  }

  _handleOpen() {
    if (this._manualClose) return;
    this._attempts = 0;
    this._setState(NET_STATE.SYNCING, { url: this.url });
    this._startHeartbeat();
    // 20.4B P4：socket 已 open —— 通知会话层（补发 session.join / 重新入会）
    if (this.onOpen) {
      try {
        this.onOpen({ url: this.url });
      } catch (err) {
        this._lastError = {
          code: NET_CODES.INTERNAL_ERROR,
          message: `连接回调异常：${err && err.message ? err.message : err}`
        };
      }
    }
  }

  _handleClose(event) {
    this._clearTimers();
    this._socket = null;
    const code = event && Number.isInteger(event.code) ? event.code : 0;
    if (this._manualClose || this._closingForReconnect || this._disposed) return;
    // 顶号 / 鉴权失败 → 终态，不再自动重连
    if (code === 1008 || code === 4001 || code === 4401 || this._replaced) {
      this._replaced = code === 4001 || code === 4401 ? true : this._replaced;
      this._lastError = { code: NET_CODES.SESSION_REPLACED, message: netMessage(NET_CODES.SESSION_REPLACED) };
      this._setState(NET_STATE.UNAUTHORIZED, { code, reason: "session-replaced" });
      return;
    }
    this._scheduleReconnect("closed");
  }

  _scheduleReconnect(reason) {
    if (this._disposed || this._manualClose) return;
    if (this._attempts >= this.maxReconnectAttempts) {
      this._lastError = { code: NET_CODES.INTERNAL_ERROR, message: "连接已断开，重连次数用尽" };
      this._setState(NET_STATE.OFFLINE, { reason: "attempts-exhausted" });
      return;
    }
    const delay = this.backoffDelayMs(this._attempts);
    this._attempts += 1;
    this._setState(NET_STATE.RECONNECTING, { reason, delay, attempt: this._attempts });
    this._closingForReconnect = true;
    this._reconnectTimer = this._setTimeout(() => {
      this._reconnectTimer = null;
      this._closingForReconnect = false;
      if (this._disposed || this._manualClose) return;
      this.connect();
    }, delay);
  }

  _startHeartbeat() {
    this._stopHeartbeat();
    this._lastPongAt = this._now();
    this._heartbeatTimer = this._setInterval(() => this._tickHeartbeat(), this.heartbeatIntervalMs);
    this._armWatchdog();
  }

  _stopHeartbeat() {
    if (this._heartbeatTimer) { this._clearInterval(this._heartbeatTimer); this._heartbeatTimer = null; }
    if (this._watchdogTimer) { this._clearTimeout(this._watchdogTimer); this._watchdogTimer = null; }
  }

  _armWatchdog() {
    if (this._watchdogTimer) this._clearTimeout(this._watchdogTimer);
    this._watchdogTimer = this._setTimeout(() => {
      this._watchdogTimer = null;
      this._checkHeartbeat();
    }, this.heartbeatTimeoutMs);
  }

  /** 心跳超时判定：按「距上次 pong 的沉默时长」，不是每次 ping 重置。 */
  _checkHeartbeat() {
    if (this._state !== NET_STATE.ONLINE && this._state !== NET_STATE.SYNCING) return;
    const silence = this._now() - (this._lastPongAt || this._now());
    if (silence > this.heartbeatTimeoutMs) {
      this._lastError = { code: NET_CODES.INTERNAL_ERROR, message: "心跳超时，连接可能已断开" };
      try {
        if (this._socket) this._socket.close(4000, "heartbeat-timeout");
      } catch { /* 忽略 */ }
      this._socket = null;
      this._scheduleReconnect("heartbeat-timeout");
      return;
    }
    this._armWatchdog();
  }

  _tickHeartbeat() {
    if (this._state !== NET_STATE.ONLINE && this._state !== NET_STATE.SYNCING) return;
    const clientTime = Math.max(0, Math.round(this._now()));
    const res = this.send(MESSAGE_TYPES.HEARTBEAT_PING, { clientTime });
    if (res.ok) this._lastPingAt = clientTime;
  }

  _handleRaw(data) {
    if (data && typeof data === "object" && typeof data.text === "function" && typeof data.byteLength === "number") {
      // 浏览器二进制帧（Blob）：异步读取后再解析
      Promise.resolve(data.text()).then((text) => this._handleRaw(text)).catch(() => {
        this._rejectLocal(NET_CODES.BAD_JSON, "无法读取消息内容");
      });
      return;
    }
    this._receivedCount += 1;
    const bytes = typeof data === "string" ? messageBytes(data) : (data && data.byteLength) || 0;
    this._receivedBytes += bytes;
    // 20.4B-3：收到的都是**服务端**消息 → 反伪造校验按服务端方向走。
    // 协议自带的 parseIncoming 默认按「客户端方向」校验，会把服务端广播里的
    // player.state.userId / playerId 当成「客户端自报」拒掉（服务端广播本来就带
    // 发送者身份，见 protocol.mjs PLAYER_STATE schema 注释）。
    if (typeof data === "string") {
      if (messageBytes(data) > NET_CONFIG.maxMessageBytes) {
        this._reject(NET_CODES.MESSAGE_TOO_LARGE, netMessage(NET_CODES.MESSAGE_TOO_LARGE), { receivedType: null });
        return;
      }
      let obj = null;
      try {
        obj = JSON.parse(data);
      } catch {
        this._reject(NET_CODES.BAD_JSON, netMessage(NET_CODES.BAD_JSON), { receivedType: null });
        return;
      }
      const checked = validateEnvelope(obj, { fromClient: false });
      if (!checked.ok) {
        this._noteMessage("reject", checked.code);
        this._reject(checked.code, checked.message || netMessage(checked.code), { receivedType: null });
        if (checked.code === NET_CODES.PROTOCOL_VERSION_MISMATCH) this._abortOnVersionMismatch();
        return;
      }
      this._noteMessage(checked.envelope.messageType);
      this._dispatch(checked.envelope);
      return;
    }
    const parsed = parseIncoming(data);
    if (!parsed.ok) {
      this._noteMessage("reject", parsed.code);
      this._reject(parsed.code, parsed.message || netMessage(parsed.code), { receivedType: null });
      if (parsed.code === NET_CODES.PROTOCOL_VERSION_MISMATCH) this._abortOnVersionMismatch();
      return;
    }
    this._noteMessage(parsed.envelope.messageType);
    this._dispatch(parsed.envelope);
  }

  /** 协议版本不兼容：明确失败，不自动重连（重连也没用）。 */
  _abortOnVersionMismatch() {
    this._manualClose = true;
    try {
      if (this._socket) this._socket.close(4002, "protocol-incompatible");
    } catch { /* 忽略 */ }
    this._socket = null;
    this._setState(NET_STATE.OFFLINE, { reason: "protocol-incompatible" });
  }

  _dispatch(envelope) {
    const payload = envelope.payload || {};
    switch (envelope.messageType) {
      case MESSAGE_TYPES.SESSION_ACCEPTED: {
        this._sessionId = payload.playerId || envelope.sessionId || this._sessionId;
        this._worldId = payload.worldId || envelope.worldId || this._worldId;
        this._lastPongAt = this._now();
        this._attempts = 0;
        this._setState(NET_STATE.ONLINE, {
          worldId: this._worldId,
          worldRevision: payload.worldRevision,
          playerId: payload.playerId
        });
        break;
      }
      case MESSAGE_TYPES.SESSION_REJECTED: {
        const code = payload.code || NET_CODES.NOT_JOINED;
        this._lastError = { code, message: payload.message || netMessage(code) };
        const authLike = code === NET_CODES.NOT_AUTHENTICATED
          || code === NET_CODES.NOT_MEMBER
          || code === NET_CODES.FORBIDDEN_WORLD;
        // 会话被拒：终态，**不再自动重连**。
        this._manualClose = true;
        this._clearTimers();
        this._setState(authLike ? NET_STATE.UNAUTHORIZED : NET_STATE.OFFLINE, {
          reason: "session-rejected",
          code
        });
        break;
      }
      case MESSAGE_TYPES.SESSION_REPLACED: {
        this._replaced = true;
        this._lastError = { code: NET_CODES.SESSION_REPLACED, message: payload.message || netMessage(NET_CODES.SESSION_REPLACED) };
        this._manualClose = true;
        this._clearTimers();
        this._setState(NET_STATE.UNAUTHORIZED, { reason: "session-replaced" });
        break;
      }
      case MESSAGE_TYPES.HEARTBEAT_PONG: {
        const sent = Number.isFinite(payload.clientTime) ? payload.clientTime : this._lastPingAt;
        this._rttMs = Math.max(0, Math.round(this._now() - sent));
        this._lastPongAt = this._now();
        break;
      }
      default:
        break;
    }
    if (this.onMessage) this.onMessage(envelope);
  }

  _reject(code, message, info = {}) {
    this._rejectedCount += 1;
    this._lastError = { code, message: message || netMessage(code) };
    if (this.onReject) this.onReject(code, this._lastError.message, info || {});
  }

  _rejectLocal(code, message) {
    this._reject(code, message, { local: true });
    return { ok: false, reason: code, code, message: this._lastError.message };
  }

  _clearTimers() {
    this._stopHeartbeat();
    if (this._reconnectTimer) { this._clearTimeout(this._reconnectTimer); this._reconnectTimer = null; }
  }
}

/**
 * 工厂函数。
 * @param {object} [options] 同 NetClient 构造参数
 * @returns {NetClient}
 */
export function createNetClient(options = {}) {
  return new NetClient(options);
}

export {
  NET_PROTOCOL_VERSION,
  NET_SUPPORTED_PROTOCOL_VERSIONS,
  NET_CONFIG,
  MESSAGE_TYPES,
  NET_CODES,
  netMessage
};

export default NetClient;
