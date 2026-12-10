// ============================================================
// ORBIT 3.0 · engine3d/multiplayer/remote-player
// 职责：远程玩家（对方）的**状态实体**与插值表现：
//   - 持有 userId / playerId / characterAssetId / position /
//     rotation / velocity / movementState / animationState /
//     presenceState；
//   - 状态缓冲按 sequence 排序，**丢弃过期 / 乱序**的旧状态
//     （旧位置绝不允许覆盖新位置）；
//   - 插值缓冲 100–180ms（集中配置），外推上限 150–250ms；
//     超出外推上限后停住（断网时不许无限行走）；
//   - 位置线性插值 + 朝向最短弧插值 + 速度平滑；
//   - 权威纠正：小误差平滑修正，严重偏差立即对齐（不靠插值掩盖
//     服务端错误）；
//   - 动画按 movementState 选择 Idle/Walk/Run/Jump/Land/Wave；
//     一次性动作按 eventId 去重，**不得重复播放**。
// 本模块是纯逻辑（不依赖 three）：渲染由引擎侧的 CharacterController
// 承担（远端玩家复用现有模型与 LOD）。
// 依赖方向：./protocol.mjs（参数与枚举的唯一来源是协议模块）。
// 阶段：第 20.4B —— 真实实现。
// ============================================================
import { NET_CONFIG, PLAYER_ANIMATIONS, PLAYER_ACTIONS } from "./protocol.mjs";

export const MODULE = Object.freeze({
  name: "remote-player",
  stage: "20.4B",
  dependsOn: Object.freeze(["protocol"])
});

/** 远端玩家的移动状态（与服务端一致）。 */
export const REMOTE_MOVEMENT = Object.freeze({
  IDLE: "idle",
  WALK: "walk",
  RUN: "run",
  JUMP: "jump",
  FALL: "fall",
  LAND: "land",
  WAVE: "wave"
});

/** 在线状态。 */
export const REMOTE_PRESENCE = Object.freeze({
  ONLINE: "online",
  AWAY: "away",
  OFFLINE: "offline"
});

/** 移动状态 → 动画片段名（对齐现有 AnimationController 的片段名）。 */
export const REMOTE_ANIMATION = Object.freeze({
  idle: "Idle",
  walk: "Walk",
  run: "Run",
  jump: "Jump",
  fall: "Jump",
  land: "Land",
  wave: "Wave"
});

/** 协议动画枚举（PLAYER_ANIMATIONS）→ 内部移动状态。 */
export const PROTOCOL_ANIMATION_STATE = Object.freeze({
  idle: REMOTE_MOVEMENT.IDLE,
  sit: REMOTE_MOVEMENT.IDLE,
  sleep: REMOTE_MOVEMENT.IDLE,
  walk: REMOTE_MOVEMENT.WALK,
  run: REMOTE_MOVEMENT.RUN,
  jump: REMOTE_MOVEMENT.JUMP,
  wave: REMOTE_MOVEMENT.WAVE,
  hug: REMOTE_MOVEMENT.WAVE,
  pet: REMOTE_MOVEMENT.WAVE,
  eat: REMOTE_MOVEMENT.WAVE,
  play: REMOTE_MOVEMENT.WAVE,
  dance: REMOTE_MOVEMENT.WAVE
});

const NET = NET_CONFIG || {};

/** 插值/外推的规格区间（协议 §09：插值 100–180ms，外推 150–250ms）。 */
export const INTERPOLATION_MIN_MS = 100;
export const INTERPOLATION_MAX_MS = 180;
export const EXTRAPOLATION_MIN_MS = 150;
export const EXTRAPOLATION_MAX_MS = 250;
/** 跑动判定阈值（水平速度，米/秒）。 */
export const RUN_SPEED_THRESHOLD = 2.5;

function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

/** 线性插值。 */
export function lerp(a, b, t) { return a + (b - a) * t; }

/** 角度插值（走最短弧，避免 ±π 绕圈）。 */
export function lerpAngle(a, b, t) {
  let diff = (b - a) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

function distance3(a, b) {
  const dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

function normVec(v) {
  return { x: Number(v && v.x) || 0, y: Number(v && v.y) || 0, z: Number(v && v.z) || 0 };
}

/**
 * 线上 rotation 是**向量**（协议 player.state.rotation: vector），
 * 这里换算成引擎用的弧度朝向（atan2(x, z) 约定）。
 * 同时兼容直接给弧度数的本地形状。
 */
export function rotationFromWire(rotation, fallback = 0) {
  if (typeof rotation === "number" && Number.isFinite(rotation)) return rotation;
  if (rotation && typeof rotation === "object") {
    const x = Number(rotation.x);
    const z = Number(rotation.z);
    if (Number.isFinite(x) && Number.isFinite(z) && (x !== 0 || z !== 0)) {
      return Math.atan2(x, z);
    }
  }
  return fallback;
}

/** 协议动画枚举 → 内部移动状态（未知枚举返回 null）。 */
export function movementFromProtocolAnimation(animation) {
  if (!animation) return null;
  const key = String(animation);
  if (!PLAYER_ANIMATIONS.includes(key) && !PLAYER_ACTIONS.includes(key)) return null;
  return PROTOCOL_ANIMATION_STATE[key] || REMOTE_MOVEMENT.IDLE;
}

/**
 * 远程玩家实体。
 *
 * @param {object} options
 * @param {string} options.userId 服务端下发的用户标识
 * @param {string} options.playerId 房间内玩家标识
 * @param {string} [options.characterAssetId] 角色模型资产 id（服务端下发）
 * @param {{x,y,z}} [options.position]
 * @param {number} [options.rotation] 朝向（弧度，atan2(x,z) 约定）
 */
export class RemotePlayer {
  constructor(options = {}) {
    this.userId = options.userId || null;
    this.playerId = options.playerId || null;
    this.characterAssetId = options.characterAssetId || null;
    this.nickname = options.nickname || "";

    this.position = normVec(options.position);
    this.rotation = Number(options.rotation) || 0;
    this.velocity = normVec(options.velocity);
    this.movementState = options.movementState || REMOTE_MOVEMENT.IDLE;
    this.animationState = options.animationState || REMOTE_MOVEMENT.IDLE;
    this.presenceState = options.presenceState || REMOTE_PRESENCE.ONLINE;
    this.verticalVelocity = Number(options.verticalVelocity) || 0;
    this.grounded = options.grounded !== false;

    /** 最近一次收到的权威序号（用于丢弃乱序 / 过期状态）。 */
    this.sequence = -1;
    /** 无上游序号时使用的本地序号。 */
    this._localSeq = -1;
    /** 状态缓冲（按 sequence 升序）。 */
    this.buffer = [];
    /** 插值后的表现位置（渲染用）。 */
    this.renderPosition = { ...this.position };
    this.renderRotation = this.rotation;
    this.renderVelocity = { ...this.velocity };
    /** 是否正在外推（最后一个状态之后还没等到新状态）。 */
    this.extrapolating = false;
    /** 外推是否已超时停住。 */
    this.stalled = false;
    /** 最近一次权威纠正的误差（米，调试面板用）。 */
    this.lastCorrectionError = 0;
    /** 最近一次纠正时间（本地时钟）。 */
    this.lastCorrectionAt = 0;
    /** 收到的新状态数 / 丢弃的旧状态数（调试面板用）。 */
    this.acceptedStates = 0;
    this.droppedStates = 0;

    this._now = options.now || (() => Date.now());
    // 参数单一来源 = protocol.mjs 的 NET_CONFIG。
    // 【待切换】reconnect*/snap*/lerp*/idle*/lod* 等表现参数由 Lead 追加进
    // NET_CONFIG 后，这里会**自动**读取到新值；此处的常量只是兜底。
    this.interpolationDelayMs = clamp(
      options.interpolationDelayMs ?? NET.interpolationBufferMs ?? 140,
      INTERPOLATION_MIN_MS,
      INTERPOLATION_MAX_MS
    );
    this.extrapolationLimitMs = clamp(
      options.extrapolationLimitMs ?? NET.extrapolationLimitMs ?? 200,
      EXTRAPOLATION_MIN_MS,
      EXTRAPOLATION_MAX_MS
    );
    this.snapDistance = options.snapDistance ?? NET.snapDistance ?? 2.5;
    this.snapAngle = options.snapAngle ?? NET.snapAngle ?? 1.2;
    this.positionLerpRate = options.positionLerpRate ?? NET.positionLerpRate ?? 12;
    this.eventHistorySize = options.eventHistorySize ?? NET.eventHistorySize ?? 32;
    this.idleSpeedThreshold = options.idleSpeedThreshold ?? NET.idleSpeedThreshold ?? 0.15;
    this.runSpeedThreshold = options.runSpeedThreshold ?? NET.runSpeedThreshold ?? RUN_SPEED_THRESHOLD;

    /** 已播放的一次性动作事件 id（去重窗口）。 */
    this._eventIds = new Set();
    this._eventOrder = [];
    /** 最近一次一次性动作。 */
    this.lastAction = null;
    /** 连接是否仍然有效（断线后停住）。 */
    this.connected = true;
  }

  /** 当前应播放的动画片段名。 */
  get animationName() {
    if (!this.connected) return REMOTE_ANIMATION.idle;
    if (this.stalled) return REMOTE_ANIMATION.idle;
    return REMOTE_ANIMATION[this.movementState] || REMOTE_ANIMATION.idle;
  }

  /** 插值缓冲长度（调试面板）。 */
  get bufferLength() { return this.buffer.length; }

  /** 水平速度大小（调试面板 / 距离显示）。 */
  get speed() {
    return Math.sqrt(this.renderVelocity.x ** 2 + this.renderVelocity.z ** 2);
  }

  /**
   * 收到一条权威状态。
   *
   * 线上形状（协议 player.state）：
   *   { position:{x,y,z}, rotation:{x,y,z}, velocity:{x,y,z},
   *     sequence:int, moving:bool }
   * 也接受本地/扩展形状（rotation 为弧度数、movementState、animationState、
   * verticalVelocity、grounded）。
   *
   * @param {object} state
   * @returns {{accepted:boolean, reason?:string, error?:number, corrected?:boolean}}
   */
  applyState(state) {
    if (!state || typeof state !== "object") {
      return { accepted: false, reason: "invalid" };
    }
    const rawSeq = Number(state.sequence);
    const seq = Number.isFinite(rawSeq) ? rawSeq : this._localSeq + 1;
    if (seq <= this.sequence) {
      // 过期 / 乱序：直接丢弃，**旧位置不得覆盖新位置**。
      this.droppedStates += 1;
      return { accepted: false, reason: "stale" };
    }
    const pos = normVec(state.position);
    const vel = normVec(state.velocity);
    const rotation = rotationFromWire(state.rotation, this.rotation);
    const speed = Math.sqrt(vel.x ** 2 + vel.z ** 2);
    let movementState = state.movementState || null;
    if (!movementState) {
      // 线上只给 moving 布尔 + 速度：据此推导移动状态。
      if (state.moving === false) movementState = REMOTE_MOVEMENT.IDLE;
      else if (state.moving === true) {
        movementState = speed >= this.runSpeedThreshold ? REMOTE_MOVEMENT.RUN : REMOTE_MOVEMENT.WALK;
      } else {
        movementState = speed < this.idleSpeedThreshold ? REMOTE_MOVEMENT.IDLE
          : (speed >= this.runSpeedThreshold ? REMOTE_MOVEMENT.RUN : REMOTE_MOVEMENT.WALK);
      }
    }

    // 权威纠正：与当前表现位置偏差过大 → 立即对齐（不靠插值掩盖）。
    const error = distance3(this.renderPosition, pos);
    this.lastCorrectionError = error;
    let corrected = false;
    if (error > this.snapDistance) {
      this.renderPosition = { ...pos };
      this.renderRotation = rotation;
      this.renderVelocity = { ...vel };
      corrected = true;
      this.lastCorrectionAt = this._now();
    }

    this.sequence = seq;
    this._localSeq = seq;
    this.position = pos;
    this.velocity = vel;
    this.rotation = rotation;
    // 竖直速度 → 物理状态（跳跃 / 下落）：线上没有专门的跳跃消息，只能靠速度推导
    if (state.verticalVelocity !== undefined) {
      this.verticalVelocity = Number(state.verticalVelocity) || 0;
      if (this.verticalVelocity !== 0) this.grounded = false;
    } else if (vel.y !== 0) {
      // 线上只有速度向量：用竖直分量同步**物理状态**（跳跃 / 下落）。
      this.verticalVelocity = vel.y;
      this.grounded = false;
    }
    // 空中 → 跳跃 / 下落（协议没有 fall，接收端按竖直速度方向区分）
    // 只在没有显式 movementState 时推导；线上只给 moving + 速度，
    // 所以「站着起跳」（moving=false）也要被识别成跳跃。
    if (!state.movementState && Math.abs(this.verticalVelocity) > 0.05) {
      movementState = this.verticalVelocity > 0 ? REMOTE_MOVEMENT.JUMP : REMOTE_MOVEMENT.FALL;
    }
    this.movementState = movementState;
    this.animationState = state.animationState || movementState;
    if (state.animation) {
      const mapped = movementFromProtocolAnimation(state.animation);
      if (mapped) {
        this.movementState = mapped;
        this.animationState = String(state.animation);
      }
    }
    if (state.grounded !== undefined) this.grounded = !!state.grounded;
    this.connected = true;
    this.stalled = false;
    this.acceptedStates += 1;

    // 缓冲：按序号插入（服务端一般递增，乱序插入也要保证有序）。
    const entry = {
      sequence: seq,
      time: this._now(),
      serverTime: Number(state.timestamp) || 0,
      position: pos,
      rotation,
      velocity: vel,
      movementState
    };
    let index = this.buffer.length;
    while (index > 0 && this.buffer[index - 1].sequence > seq) index -= 1;
    if (index > 0 && this.buffer[index - 1].sequence === seq) {
      this.buffer.splice(index - 1, 1);
    }
    this.buffer.splice(index, 0, entry);
    // 缓冲上限：超出部分丢弃最旧的（避免无限增长）。
    const maxBuffer = Math.max(8, this.eventHistorySize);
    while (this.buffer.length > maxBuffer) this.buffer.shift();

    return { accepted: true, error, corrected };
  }

  /**
   * 应用一条动画消息（协议 player.animation：{animation, sequence, duration}）。
   * @param {object} message
   * @returns {{accepted:boolean, movementState?:string, reason?:string}}
   */
  applyAnimation(message) {
    if (!message || typeof message !== "object") return { accepted: false, reason: "invalid" };
    const animation = message.animation || message.state || message.action;
    const mapped = movementFromProtocolAnimation(animation);
    if (!mapped) return { accepted: false, reason: "unknown-animation" };
    this.movementState = mapped;
    this.animationState = String(animation);
    this.connected = true;
    this.stalled = false;
    return { accepted: true, movementState: mapped };
  }

  /**
   * 推进表现（插值 / 外推）。
   * @param {number} dt 秒
   * @param {number} [now] 本地时钟（毫秒）
   */
  update(dt, now = this._now()) {
    const delta = Math.max(0, Number(dt) || 0);
    if (!this.buffer.length) {
      this.extrapolating = false;
      this._decayToIdle(delta);
      return;
    }
    const renderTime = now - this.interpolationDelayMs;
    const buf = this.buffer;
    let older = null;
    let newer = null;
    for (let i = buf.length - 1; i >= 0; i -= 1) {
      if (buf[i].time <= renderTime) {
        older = buf[i];
        newer = buf[i + 1] || null;
        break;
      }
    }
    if (!older) {
      // 渲染时间早于最早的状态：直接用最早的状态（不外推未来）。
      older = buf[0];
      newer = buf[1] || null;
    }
    if (older && newer) {
      const span = newer.time - older.time;
      const t = span > 0 ? clamp((renderTime - older.time) / span, 0, 1) : 0;
      this.renderPosition = {
        x: lerp(older.position.x, newer.position.x, t),
        y: lerp(older.position.y, newer.position.y, t),
        z: lerp(older.position.z, newer.position.z, t)
      };
      this.renderRotation = lerpAngle(older.rotation, newer.rotation, t);
      this.renderVelocity = {
        x: lerp(older.velocity.x, newer.velocity.x, t),
        y: lerp(older.velocity.y, newer.velocity.y, t),
        z: lerp(older.velocity.z, newer.velocity.z, t)
      };
      this.extrapolating = false;
      this.stalled = false;
      this.movementState = newer.movementState;
      return;
    }
    // 渲染时间晚于最后一个状态 → 外推（受上限约束）。
    const last = buf[buf.length - 1];
    const elapsed = now - last.time;
    if (elapsed > this.extrapolationLimitMs) {
      // 超出外推上限：停住（断线 / 丢包时**不许无限行走**）。
      this.extrapolating = false;
      this.stalled = true;
      this.renderVelocity = { x: 0, y: 0, z: 0 };
      this.movementState = REMOTE_MOVEMENT.IDLE;
      return;
    }
    const k = elapsed / 1000;
    this.renderPosition = {
      x: last.position.x + last.velocity.x * k,
      y: last.position.y + last.velocity.y * k,
      z: last.position.z + last.velocity.z * k
    };
    this.renderRotation = last.rotation;
    this.renderVelocity = { ...last.velocity };
    this.extrapolating = true;
    this.stalled = false;
    this.movementState = last.movementState;
  }

  /**
   * 一次性动作（挥手 / 坐下 / 庆祝…）：按 eventId 去重，**不得重复播放**。
   * @param {object} event {eventId, action}
   * @returns {{played:boolean, reason?:string}}
   */
  playAction(event) {
    if (!event || typeof event !== "object") return { played: false, reason: "invalid" };
    const action = event.action || event.type || null;
    let id = event.eventId !== undefined && event.eventId !== null
      ? String(event.eventId)
      : null;
    if (!id && Number.isInteger(event.sequence)) {
      // 协议 player.action 没有 eventId：按「动作 + 序号」去重，
      // 同一条序号不会被重复播放。
      id = `seq-${action}-${event.sequence}`;
    }
    if (id && this._eventIds.has(id)) {
      this.droppedStates += 1;
      return { played: false, reason: "duplicate" };
    }
    if (id) {
      this._eventIds.add(id);
      this._eventOrder.push(id);
      while (this._eventOrder.length > this.eventHistorySize) {
        const old = this._eventOrder.shift();
        this._eventIds.delete(old);
      }
    }
    this.lastAction = {
      eventId: id,
      action,
      at: this._now()
    };
    return { played: true, action: this.lastAction.action };
  }

  /**
   * 在线状态变化（离线 → 停止走动）。
   * @param {string} presence REMOTE_PRESENCE.*
   */
  setPresence(presence) {
    this.presenceState = presence || REMOTE_PRESENCE.ONLINE;
    if (this.presenceState === REMOTE_PRESENCE.OFFLINE) {
      this.connected = false;
      this.stalled = true;
      this.movementState = REMOTE_MOVEMENT.IDLE;
      this.renderVelocity = { x: 0, y: 0, z: 0 };
    } else {
      this.connected = true;
      this.stalled = false;
    }
    return this.presenceState;
  }

  /** 网络断开：停住（外推上限之外不再移动）。 */
  disconnect() {
    this.connected = false;
    this.setPresence(REMOTE_PRESENCE.OFFLINE);
    return true;
  }

  /** 释放缓冲（实体销毁时调用，避免残留引用）。 */
  dispose() {
    this.buffer.length = 0;
    this._eventIds.clear();
    this._eventOrder.length = 0;
    this.connected = false;
  }

  /** 调试快照（引擎 stats / 调试面板）。 */
  snapshot() {
    return {
      userId: this.userId,
      playerId: this.playerId,
      characterAssetId: this.characterAssetId,
      position: { ...this.renderPosition },
      rotation: this.renderRotation,
      velocity: { ...this.renderVelocity },
      movementState: this.movementState,
      animationState: this.animationState,
      animationName: this.animationName,
      presenceState: this.presenceState,
      sequence: this.sequence,
      bufferLength: this.bufferLength,
      extrapolating: this.extrapolating,
      stalled: this.stalled,
      connected: this.connected,
      lastCorrectionError: this.lastCorrectionError,
      acceptedStates: this.acceptedStates,
      droppedStates: this.droppedStates
    };
  }

  _decayToIdle(dt) {
    // 没有缓冲数据时速度平滑衰减到 0（不瞬移）。
    const k = Math.min(1, this.positionLerpRate * dt);
    this.renderVelocity.x = lerp(this.renderVelocity.x, 0, k);
    this.renderVelocity.y = lerp(this.renderVelocity.y, 0, k);
    this.renderVelocity.z = lerp(this.renderVelocity.z, 0, k);
    if (this.speed < this.idleSpeedThreshold) {
      this.movementState = REMOTE_MOVEMENT.IDLE;
    }
  }
}

/** 便捷工厂。 */
export function createRemotePlayer(options = {}) {
  return new RemotePlayer(options);
}

export default RemotePlayer;
