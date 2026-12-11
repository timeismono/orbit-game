// ============================================================
// ORBIT 3.0 · engine3d/multiplayer
// 职责：双人实时联机的**唯一入口**：房间会话（连接 / 加入 / 状态
// 上传）+ 远程玩家实体表 + 远端表现数据。
//   - 传输：net-client.mjs（WebSocket 状态机 / 退避重连 / 心跳）
//   - 表现：remote-player.mjs（状态缓冲 / 插值 / 外推 / 动画）
//   - 协议：protocol.mjs（**唯一协议来源**：消息名 / 错误码 / 参数）
// 游客（本地仓储）模式**完全不联网**：引擎不会创建 MultiplayerSession，
// 也就不会有任何 WebSocket。
// 依赖方向：protocol。
// 阶段：第 20.4B —— 真实实现（替代 20.0 的空壳骨架）。
// ============================================================
import {
  NET_PROTOCOL_VERSION,
  NET_CONFIG,
  MESSAGE_TYPES,
  NET_CODES
} from "./protocol.mjs";
import {
  NetClient,
  NET_STATE,
  DEFAULT_SOCKET_PATH,
  deriveSocketUrl,
  createNetClient
} from "./net-client.mjs";
import {
  RemotePlayer,
  REMOTE_MOVEMENT,
  REMOTE_PRESENCE,
  REMOTE_ANIMATION,
  PROTOCOL_ANIMATION_STATE,
  createRemotePlayer
} from "./remote-player.mjs";

export const MODULE = Object.freeze({
  name: "multiplayer",
  stage: "20.4B",
  // 协议是本模块的内部子模块（./protocol.mjs），不跨顶层模块目录
  dependsOn: Object.freeze([])
});

/**
 * HUD「情侣状态位」的周期刷新间隔（毫秒）。
 * 远端玩家的距离、在线人数等是**实时量**，只在「实体增删 / 网络状态变化」
 * 时发布一次会让 HUD 停在旧值（例如永远显示对方刚加入时的距离）。
 * 引擎主循环按本间隔节流调用一次发布，避免每帧写 DOM。
 * 说明：这是纯客户端 UI 节奏参数，与线上协议无关；若后续 NET_CONFIG
 * 收录同类字段，可改为读 NET_CONFIG（届时由 world-server-lead 提供）。
 */
export const PARTNER_STATUS_INTERVAL_MS = 500;

/**
 * 内部移动状态 → 协议动画枚举（PLAYER_ANIMATIONS）。
 *
 * 协议枚举是 idle/walk/run/jump/sit/wave/hug/pet/sleep/eat/play/dance，
 * **没有 fall / land** → 直接把内部状态发出去会被协议校验拒掉
 * （客户端本地拒 + 服务端拒）→ 对方就看不到「对方在下落」。
 * 空中统一映射成 jump，下落的具体阶段由接收端按竖直速度再区分。
 */
export const PROTOCOL_ANIMATION_BY_MOVEMENT = Object.freeze({
  idle: "idle",
  walk: "walk",
  run: "run",
  jump: "jump",
  fall: "jump",
  land: "idle",
  wave: "wave"
});

/** 把内部移动状态映射成协议允许的动画名（未知值按 idle 处理）。 */
export function protocolAnimationOf(state) {
  const key = String(state || "").toLowerCase();
  return PROTOCOL_ANIMATION_BY_MOVEMENT[key] || "idle";
}

export {
  NetClient,
  NET_STATE,
  NET_REJECT_EVENT,
  DEFAULT_SOCKET_PATH,
  deriveSocketUrl,
  createNetClient,
  RemotePlayer,
  REMOTE_MOVEMENT,
  REMOTE_PRESENCE,
  REMOTE_ANIMATION,
  PROTOCOL_ANIMATION_STATE,
  createRemotePlayer,
  MESSAGE_TYPES,
  NET_CODES,
  NET_PROTOCOL_VERSION
};

import { NET_REJECT_EVENT } from "./net-client.mjs";

const NET = NET_CONFIG || {};

function num(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

/** 位置向量（协议 vector）。 */
function vec(x, y, z) {
  return { x: num(x), y: num(y), z: num(z) };
}

/**
 * 服务端因「位置校验」拒绝的命令代码。
 *
 * 20.4B-3b：WS 通道现在有服务端位置约束（越界 → OUT_OF_BOUNDS、超速 →
 * TELEPORT，连续 3 次违规直接 close(1008)）。客户端必须**如实显示**给用户，
 * 并在被拒后**停止继续上报该位置**，否则会被连续拒绝踢下线。
 */
export const POSITION_REJECT_CODES = Object.freeze(["TELEPORT", "OUT_OF_BOUNDS", "ACTOR_POSITION_UNKNOWN"]);
/** 被拒后至少冷却这么久，才允许重新上报位置。 */
const POSITION_REJECT_COOLDOWN_MS = 3000;
/** 被拒后位置必须变化这么多格，才允许重新上报（避免原地重复上报被连续拒绝）。 */
const POSITION_REJECT_RELEASE_DISTANCE = 1;

/**
 * 房间会话：把「连接层」和「表现层」缝在一起。
 *
 * 构造参数：
 * @param {object} [options]
 * @param {string} [options.url] 连接地址（缺省由 location 推导）
 * @param {object} [options.location] window.location
 * @param {string} [options.path] 连接路径（默认 /api/world/ws）
 * @param {string} [options.worldId] 服务端权威世界 id（客户端不自选）
 * @param {number} [options.worldRevision] 权威世界版本
 * @param {object} [options.actor] 本地身份 {userId, playerId, name, characterAssetId}
 * @param {object} [options.netClient] 注入自定义传输层（单测）
 * @param {(player: RemotePlayer) => void} [options.onRemoteJoin]
 * @param {(playerId: string) => void} [options.onRemoteLeave]
 * @param {(state: string, info: object) => void} [options.onState]
 * @param {(envelope: object) => void} [options.onMessage]
 * @param {(code: string, message: string, info: object) => void} [options.onReject]
 */
export class MultiplayerSession {
  constructor(options = {}) {
    this.worldId = options.worldId || null;
    this.worldRevision = options.worldRevision ?? null;
    this.actor = options.actor || null;
    this.onRemoteJoin = typeof options.onRemoteJoin === "function" ? options.onRemoteJoin : null;
    this.onRemoteLeave = typeof options.onRemoteLeave === "function" ? options.onRemoteLeave : null;
    this.onState = typeof options.onState === "function" ? options.onState : null;
    this.onMessage = typeof options.onMessage === "function" ? options.onMessage : null;
    this.onReject = typeof options.onReject === "function" ? options.onReject : null;
    this._now = options.now || (() => Date.now());

    /** 房间上下文（session.accepted 之后由服务端下发）。 */
    this.room = null;
    /** 本地玩家 id（服务端下发，客户端不自选）。 */
    this.localPlayerId = null;
    /** 本地玩家 userId（从服务端 players 列表里按 playerId 反查）。 */
    this.localUserId = null;
    /** 远端玩家表：userId → RemotePlayer */
    this.remotePlayers = new Map();
    this._state = "idle";
    this._lastFailure = null;
    this._uploadAccum = 0;
    this._lastUploadAt = 0;
    this._pendingOps = 0;
    this._stateSequence = 0;
    this._animationSequence = 0;
    this._lastAnimation = null;
    // 20.4B-3b：位置被服务端拒绝后的「暂停上报」状态
    this._positionBlock = null;   // { code, position, at }
    this._lastSentPosition = null; // 最近一次真正上报出去的位置
    // 20.4B P4：入会时机 —— connect() 只是发起连接，socket 此刻还没 open，
    // 那时直接发 session.join 会被丢弃（readyState !== 1）→ 缓存，等 onOpen 补发。
    this._joinPayload = null;   // 最近一次 join 的 payload（重连时复用）
    this._pendingJoin = false;  // 是否有排队中的 join
    this._joinSent = false;     // 是否已经成功发出过一次 join
    // 20.4B-3c：房间在线人数（服务端 players 列表长度，含自己）
    this._roomPlayerCount = 0;
    // 上传节奏（单一来源 NET_CONFIG）
    this._uploadIntervalMs = NET.stateUploadIntervalMs ?? 90;   // ≈11Hz
    this._idleUploadIntervalMs = NET.idleStateIntervalMs ?? 500; // 静止降频
    this._idleSpeedThreshold = NET.idleSpeedThreshold ?? 0.15;

    this._net = options.netClient || new NetClient({
      url: options.url,
      location: options.location,
      path: options.path,
      protocolVersion: options.protocolVersion,
      // 传输层的可注入点（单测用假 WebSocket / 假定时器 / 可控时钟）
      socketFactory: options.socketFactory,
      timers: options.timers,
      random: options.random,
      now: options.netNow || (options.now ? () => options.now() : undefined),
      onMessage: (envelope) => this._onNetMessage(envelope),
      onState: (state, info) => this._onNetState(state, info),
      // 20.4B P4：socket 真正 open 时补发 join（首次连接 + 每次重连）
      onOpen: (info) => this._onSocketOpen(info),
      onReject: (code, message, info) => {
        if (this.onReject) this.onReject(code, message, info);
      }
    });
    // 注入的传输层：若它没有 onOpen 钩子，就补一个（兼容单测假客户端）
    if (options.netClient && this._net && !this._net.onOpen) {
      try {
        this._net.onOpen = (info) => this._onSocketOpen(info);
      } catch { /* 假客户端可能是冻结对象，忽略 */ }
    }
  }

  /** 传输层（调试面板 / 引擎读取计数用）。 */
  get netClient() { return this._net; }

  /** 会话状态：idle / connecting / syncing / online / reconnecting / offline / unauthorized / rejected */
  get state() { return this._state; }

  /** 远端玩家数量。 */
  get onlinePlayers() { return this.remotePlayers.size; }

  /**
   * 房间在线人数（**含自己**）—— 服务端 playerSnapshot() 的长度。
   *
   * 服务端广播的 players 列表包含自己，所以它的长度就是「房里一共几个人」。
   * 远端玩家数（onlinePlayers）不含自己，两者不要混用。
   */
  get roomPlayerCount() { return this._roomPlayerCount; }

  /** 是否已连上并完成握手（可以安全提交世界修改）。 */
  get isOnline() {
    return this._net.isOnline === true && this._state === "online";
  }

  /** 建立连接。 */
  connect() {
    this._state = "connecting";
    const res = this._net.connect();
    this._emitState(this._state, { url: this._net.url });
    return res;
  }

  /**
   * 加入房间（发送 session.join）。
   * payload 字段以协议 PAYLOAD_SCHEMAS.SESSION_JOIN 为准：
   *   playerName（≤24 字符）、lastKnownRevision（int ≥0）。
   * **不自报** userId / worldId / worldRevision（反伪造，服务端按会话推导）。
   *
   * 20.4B P4：若 socket 还没 open（连接刚发起 / 正在重连），本次 join 会被
   * 缓存（`_pendingJoin`），等 socket open 时由 `_onSocketOpen()` 真正发出。
   * 返回 `{ ok:false, reason:"queued", queued:true }` 表示「已排队」，**不算失败**。
   * @param {object} [extra] 附加字段
   */
  join(extra = {}) {
    const payload = {
      playerName: String((this.actor && (this.actor.name || this.actor.playerName)) || "").slice(0, 24),
      lastKnownRevision: Math.max(0, Math.round(num(this.worldRevision, 0)))
    };
    this._joinPayload = { ...payload, ...extra };
    return this._sendJoin();
  }

  /**
   * 发出 session.join（payload 缺失时无效）。
   * socket 未 open → 排队，不报错。
   */
  _sendJoin() {
    if (!this._joinPayload) return { ok: false, reason: "no-join-payload" };
    const res = this._net.send(MESSAGE_TYPES.SESSION_JOIN, { ...this._joinPayload });
    if (!res.ok) {
      if (res.reason === "not-open") {
        // socket 还没打开 → 排队，等 onOpen 补发（不算失败，也不弹 toast）
        this._pendingJoin = true;
        return { ok: false, reason: "queued", queued: true };
      }
      this._lastFailure = res.reason || "join-failed";
      return res;
    }
    this._pendingJoin = false;
    this._joinSent = true;
    return res;
  }

  /**
   * socket 打开回调（首次连接 + 每次重连都会触发）。
   * 每次都必须重新发 session.join —— 服务端 handleSessionJoin 幂等（重发
   * SESSION_ACCEPTED + PLAYER_JOIN 广播），否则客户端会一直停在 syncing。
   */
  _onSocketOpen(info) {
    if (!this._joinPayload) return null;
    const wasSent = this._joinSent;
    const res = this._sendJoin();
    this._emitState(this._state, {
      socketOpen: true,
      url: info && info.url ? info.url : this._net.url,
      rejoined: wasSent === true,
      queued: !!(res && res.queued)
    });
    return res;
  }

  /**
   * 每帧推进：插值远端玩家 + 按频率上传本地状态。
   * @param {number} dt 秒
   * @param {object|null} localState {position, rotation, velocity, speed, moving}
   */
  update(dt, localState) {
    const step = Math.max(0, num(dt, 0));
    const now = this._now();
    for (const player of this.remotePlayers.values()) {
      player.update(step, now);
    }
    if (!this.isOnline || !localState) return;
    const speed = num(localState.speed, 0);
    // 静止降频；**禁止按 60FPS 发送**。
    const interval = speed > this._idleSpeedThreshold ? this._uploadIntervalMs : this._idleUploadIntervalMs;
    this._uploadAccum += step * 1000;
    if (this._uploadAccum < interval) return;
    this._uploadAccum = 0;
    this._sendLocalState(localState, now);
  }

  /** 主动断开并释放。 */
  dispose() {
    for (const playerId of Array.from(this.remotePlayers.keys())) {
      this._removeRemote(playerId);
    }
    this._net.dispose();
    this._state = "idle";
  }

  /** 调试面板数据（规格 §18）。 */
  get stats() {
    let bufferLength = 0;
    let correction = 0;
    for (const player of this.remotePlayers.values()) {
      bufferLength += player.bufferLength;
      if (player.lastCorrectionError > correction) correction = player.lastCorrectionError;
    }
    return {
      worldId: (this.room && this.room.worldId) || this.worldId,
      connectionState: this._net.state,
      sessionState: this._state,
      onlinePlayers: this.remotePlayers.size,
      rttMs: this._net.rttMs,
      stateUploadHz: Math.round(1000 / Math.max(1, this._uploadIntervalMs) * 10) / 10,
      idleStateUploadHz: Math.round(1000 / Math.max(1, this._idleUploadIntervalMs) * 10) / 10,
      sentMessages: this._net.sentCount,
      receivedMessages: this._net.receivedCount,
      sentBytes: this._net.sentBytes,
      receivedBytes: this._net.receivedBytes,
      interpolationBufferLength: bufferLength,
      lastCorrectionError: correction,
      worldRevision: (this.room && this.room.worldRevision) ?? this.worldRevision,
      pendingOps: this._pendingOps,
      lastFailure: this._lastFailure
    };
  }

  // ------------------------------------------------------------
  // 内部
  // ------------------------------------------------------------
  _sendLocalState(localState, now) {
    const position = localState.position || {};
    // 20.4B-3b：位置刚被服务端拒绝 → 暂停上报（连续 3 次违规会被 close(1008)）
    if (this._positionBlocked(position, now)) {
      return { ok: false, reason: "position-rejected", blocked: true };
    }
    const velocity = localState.velocity || {};
    const rotation = num(localState.rotation, 0);
    this._stateSequence += 1;
    const moving = localState.moving !== undefined
      ? !!localState.moving
      : num(localState.speed, 0) > this._idleSpeedThreshold;
    const res = this._net.send(MESSAGE_TYPES.PLAYER_STATE, {
      position: vec(position.x, position.y, position.z),
      // 协议里 rotation 是向量（引擎用 atan2(x,z) 约定）
      rotation: { x: Math.sin(rotation), y: 0, z: Math.cos(rotation) },
      velocity: vec(velocity.x, velocity.y, velocity.z),
      sequence: this._stateSequence,
      moving
    });
    if (!res.ok) {
      this._lastFailure = res.reason || "upload-failed";
      return res;
    }
    this._lastUploadAt = now;
    this._lastSentPosition = vec(position.x, position.y, position.z);
    // 动画变化时单独发一条（协议 player.animation）
    // 协议动画枚举里没有 fall / land → 必须先映射成合法枚举值，
    // 否则这条消息会被协议校验拒掉（客户端本地拒 + 服务端拒），对方就看不到跳跃。
    const rawAnimation = localState.animation || localState.movementState || null;
    const animation = rawAnimation ? protocolAnimationOf(rawAnimation) : null;
    if (animation && animation !== this._lastAnimation) {
      this._lastAnimation = animation;
      this._animationSequence += 1;
      this._net.send(MESSAGE_TYPES.PLAYER_ANIMATION, {
        animation: String(animation),
        sequence: this._animationSequence
      });
    }
    return res;
  }

  _onNetState(state, info) {
    if (state === NET_STATE.ONLINE) {
      this._state = "online";
    } else if (state === NET_STATE.UNAUTHORIZED) {
      this._state = "unauthorized";
      this._lastFailure = (info && info.reason) || "unauthorized";
    } else if (state === NET_STATE.OFFLINE) {
      this._state = "offline";
      this._lastFailure = (info && info.reason) || this._lastFailure;
    } else if (state === NET_STATE.RECONNECTING) {
      this._state = "reconnecting";
    } else {
      this._state = state;
    }
    this._emitState(state, info || {});
  }

  _onNetMessage(envelope) {
    const payload = (envelope && envelope.payload) || {};
    switch (envelope && envelope.messageType) {
      case MESSAGE_TYPES.SESSION_ACCEPTED: {
        this.localPlayerId = payload.playerId || envelope.sessionId || null;
        this.room = {
          sessionId: envelope.sessionId || this._net.sessionId || null,
          worldId: payload.worldId || envelope.worldId || this.worldId,
          worldRevision: payload.worldRevision ?? envelope.worldRevision ?? this.worldRevision
        };
        this._state = "online";
        this._applyPlayerList(payload.players);
        this._emitState("online", this.room);
        break;
      }
      case MESSAGE_TYPES.SESSION_REJECTED: {
        this._state = "rejected";
        this._lastFailure = payload.code || "session-rejected";
        this._emitState("rejected", payload);
        break;
      }
      case MESSAGE_TYPES.SESSION_RESYNC: {
        if (payload.worldRevision !== undefined) this.worldRevision = payload.worldRevision;
        this._applyPlayerList(payload.players);
        this._emitState("resync", payload);
        break;
      }
      case MESSAGE_TYPES.PLAYER_JOIN: {
        const player = this._ensureRemote(payload);
        if (player && payload.position) {
          player.applyState({
            position: payload.position,
            sequence: Number.isInteger(payload.sequence) ? payload.sequence : undefined
          });
        }
        if (player) this._emitState("player-join", player);
        break;
      }
      case MESSAGE_TYPES.PLAYER_LEAVE: {
        const playerId = payload.userId || payload.playerId;
        if (playerId) this._removeRemote(playerId);
        break;
      }
      case MESSAGE_TYPES.PLAYER_STATE: {
        const player = this._attributeState(payload);
        if (player) player.applyState(payload);
        break;
      }
      case MESSAGE_TYPES.PLAYER_ANIMATION: {
        const player = this._attributeState(payload);
        if (player) player.applyAnimation(payload);
        break;
      }
      case MESSAGE_TYPES.PLAYER_ACTION: {
        const player = this._attributeState(payload);
        if (player) player.playAction(payload);
        break;
      }
      case MESSAGE_TYPES.PLAYER_PRESENCE: {
        if (Array.isArray(payload.players)) this._applyPlayerList(payload.players);
        const key = this._findRemoteKey(payload.userId || payload.playerId);
        const player = key ? this.remotePlayers.get(key) : null;
        if (player) {
          player.setPresence(payload.online === false ? REMOTE_PRESENCE.OFFLINE : REMOTE_PRESENCE.ONLINE);
        }
        break;
      }
      case MESSAGE_TYPES.WORLD_OPERATION_REJECTED: {
        // 20.4B-3b：位置类拒绝要如实告诉用户，并暂停该位置的上报
        const code = String(payload.code || "");
        if (POSITION_REJECT_CODES.includes(code)) {
          this._onPositionRejected(code, payload);
        }
        break;
      }
      default:
        break;
    }
    if (this.onMessage) this.onMessage(envelope);
  }

  /**
   * 服务端以位置校验拒收了本次状态上报。
   * - 如实显示（交给引擎 onReject → toast），**不静默丢弃**；
   * - 暂停上报该位置（等位置真的变了再恢复），否则连续 3 次违规会被 close(1008)。
   */
  _onPositionRejected(code, payload) {
    const sent = this._lastSentPosition || { x: 0, y: 0, z: 0 };
    this._positionBlock = {
      code,
      position: { x: num(sent.x), y: num(sent.y), z: num(sent.z) },
      at: this._now()
    };
    this._lastFailure = code;
    const message = (payload && payload.message)
      ? String(payload.message)
      : `位置上报被服务端拒绝（${code}），已暂停同步位置`;
    if (this.onReject) this.onReject(code, message, { source: "position" });
  }

  /** 当前位置是否被「暂停上报」。位置变化足够大且过了冷却 → 恢复上报。 */
  _positionBlocked(position, now) {
    const block = this._positionBlock;
    if (!block) return false;
    const dx = num(position.x) - block.position.x;
    const dy = num(position.y) - block.position.y;
    const dz = num(position.z) - block.position.z;
    const moved = Math.hypot(dx, dy, dz);
    const cooled = num(now) - block.at >= POSITION_REJECT_COOLDOWN_MS;
    if (moved >= POSITION_REJECT_RELEASE_DISTANCE && cooled) {
      this._positionBlock = null;
      return false;
    }
    return true;
  }

  /** 协议 players 数组（session.accepted / player.presence / session.resync）。 */
  _applyPlayerList(players) {
    if (!Array.isArray(players)) return;
    // 服务端的 players 列表**包含自己** → 它的长度就是房间在线人数（含自己）。
    this._roomPlayerCount = players.length;
    for (const info of players) {
      if (!info) continue;
      const playerId = info.playerId || info.userId;
      if (!playerId) continue;
      // ① 先认领自己的身份（服务端 players 列表里包含自己）
      if (this._isLocalPlayer(info)) {
        if (info.userId) this.localUserId = info.userId;
        continue;
      }
      // ② 远端玩家
      const player = this._ensureRemote(info);
      if (!player) continue;
      if (info.position) {
        player.applyState({
          position: info.position,
          rotation: info.rotation,
          velocity: info.velocity,
          sequence: Number.isInteger(info.sequence) ? info.sequence : undefined,
          moving: info.moving,
          animation: info.animation
        });
      }
    }
  }

  /**
   * 这条 players 记录是不是**我自己**。
   *
   * 服务端的 players 列表包含自己（handleSessionJoin 会把自己也放进 players），
   * 客户端如果不排除，就会「把自己当成远端伙伴」→ HUD 显示错名字、距离算成 0。
   */
  _isLocalPlayer(info) {
    const src = info || {};
    const pid = src.playerId || "";
    const uid = src.userId || "";
    if (this.localPlayerId && (pid === this.localPlayerId || uid === this.localPlayerId)) return true;
    if (this.localUserId && uid === this.localUserId) return true;
    // 服务端 playerId 形如 p_<userId>
    if (this.localPlayerId && this.localPlayerId.startsWith("p_") && uid === this.localPlayerId.slice(2)) return true;
    return false;
  }

  /**
   * 把一条状态消息归属到某个远端玩家。
   *
   * 20.4B：服务端广播的 player.state / player.animation / player.action 已带
   * **服务端自己知道的** playerId / userId（不是客户端自报）→ 直接按 playerId
   * 定位，不再用「房里只有一个远端」的兜底假设（那会把两个人的消息串号）。
   * 只有在消息里完全没有身份字段时，才退回到单远端兜底。
   */
  _attributeState(payload) {
    if (!payload) return null;
    // 服务端广播会带 playerId 与 userId（服务端自己知道的身份，不是客户端自报）
    // → 逐个尝试定位；顺序：playerId → userId。
    const ids = [payload.playerId, payload.userId, payload.actorUserId].filter(Boolean);
    for (const id of ids) {
      const key = this._findRemoteKey(id);
      if (!key) continue;
      const player = this.remotePlayers.get(key);
      if (!player) continue;
      // 补齐后到的身份字段（player.join 只有 userId，players 列表才有 playerId）
      if (payload.playerId && !player.playerId) player.playerId = payload.playerId;
      if (payload.userId && !player.userId) player.userId = payload.userId;
      return player;
    }
    // 没有任何身份字段 → 仅当房里恰好只有一个远端玩家时才归属（否则明确忽略，不猜）
    if (this.remotePlayers.size === 1) {
      const only = this.remotePlayers.values().next().value;
      if (only) return only;
    }
    return null;
  }

  /**
   * 按 playerId 或 userId 找到远端玩家在表里的键。
   *
   * 20.4B-3b：**双向**匹配 —— 同一个人的两种标识必须命中同一条记录，
   * 否则会出现「两份实体」（player.join 只带 userId 建档一次，players 列表
   * 再带 playerId 又建一次 → 同一个人两个远端实体、昵称相同）。
   * 服务端 playerId 形如 `p_<userId>`，所以还要能跨前缀互认。
   */
  _findRemoteKey(id) {
    if (!id) return null;
    if (this.remotePlayers.has(id)) return id;
    const raw = String(id);
    const stripped = raw.startsWith("p_") ? raw.slice(2) : raw;
    for (const [key, player] of this.remotePlayers) {
      if (player.playerId === raw || player.userId === raw) return key;
      // 服务端 playerId 形如 p_<userId>：只有 playerId 时也能用 userId 命中
      if (player.userId && (player.userId === stripped || raw === `p_${player.userId}`)) return key;
      // 只有 userId 时也能用已知的 p_<userId> 命中
      if (player.playerId && (player.playerId === `p_${stripped}` || player.playerId.slice(2) === stripped)) return key;
    }
    return null;
  }

  _ensureRemote(info) {
    const src = info || {};
    // 20.4B：服务端 players 列表里包含自己 → 绝不把自己建成远端实体
    if (this._isLocalPlayer(src)) return null;
    const playerId = src.playerId || null;
    const userId = src.userId || null;
    if (!playerId && !userId) return null;
    // 已存在则复用（playerId / userId 任一命中都算同一个人；键保持首次建档时的那个）
    let key = this._findRemoteKey(playerId);
    if (!key) key = this._findRemoteKey(userId);
    let player = key ? this.remotePlayers.get(key) : null;
    if (!player) {
      player = createRemotePlayer({
        userId,
        playerId,
        characterAssetId: src.characterAssetId || null,
        nickname: src.nickname || src.name || "",
        position: src.position || undefined
      });
      this.remotePlayers.set(playerId || userId, player);
      if (this.onRemoteJoin) this.onRemoteJoin(player);
    }
    if (src.characterAssetId && !player.characterAssetId) {
      player.characterAssetId = src.characterAssetId;
    }
    if (userId && !player.userId) player.userId = userId;
    // 拿到 playerId 就补上（**键不变**，避免同一个人出现两份实体）
    if (playerId && !player.playerId) player.playerId = playerId;
    if ((src.nickname || src.name) && !player.nickname) {
      player.nickname = src.nickname || src.name;
    }
    return player;
  }

  _removeRemote(playerId) {
    const key = this._findRemoteKey(playerId);
    if (!key) return false;
    const player = this.remotePlayers.get(key);
    if (!player) return false;
    this.remotePlayers.delete(key);
    player.dispose();
    if (this.onRemoteLeave) this.onRemoteLeave(key);
    this._emitState("player-leave", { playerId: key });
    return true;
  }

  _emitState(state, info) {
    if (this.onState) this.onState(state, info || {});
  }
}

/**
 * 兼容旧接口：加入情侣房间会话（20.0 骨架遗留签名）。
 * @param {{worldId?: string, worldRevision?: number, actor?: object, location?: object}} options
 * @returns {MultiplayerSession}
 */
export function joinSession(options = {}) {
  const session = new MultiplayerSession(options);
  session.connect();
  session.join();
  return session;
}

/**
 * 兼容旧接口：提交本地状态增量（位置/朝向）。
 * @param {MultiplayerSession} session
 * @param {object} delta
 */
export function pushState(session, delta) {
  if (!session || typeof session._sendLocalState !== "function") return { ok: false };
  return session._sendLocalState(delta || {}, Date.now());
}

export default MultiplayerSession;
