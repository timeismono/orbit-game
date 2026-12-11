// ============================================================
// ORBIT 3.0 · engine3d/world/remote-provider
// 职责：**服务端权威**模式的世界仓储 —— 正式情侣世界。
//
// 协议分层（20.4A §1 / §5）：
//   · 传输层契约 = src/orbit3-protocol.mjs（唯一事实来源）
//     —— 命令用 buildWorldCommand 构造，用 validateBatchEnvelope 预校验，
//        operationId 在世界内唯一（§10）。
//   · 线上接口 = src/orbit3-api.mjs（Worker 端点）
//     GET  /api/orbit3/world          取世界真值（种子 / 版本 / 区块）
//     POST /api/orbit3/build          提交命令批次（权威校验）
//     POST /api/orbit3/position       上报角色位置（可选端点，缺失时随命令上报）
//     POST /api/orbit3/demolition/cancel 取消拆除会话（可选端点）
//   · 两种命令格式的**转换在本文件完成**（协议格式 ⇄ 线上格式），
//     引擎内部命令（orbit3d-build/v2）不与传输层混用。
//
// 硬规则（20.4B 乐观建造起修订）：
//   · 乐观模式：prepare → 本地乐观落地（session.applyOptimistic）→
//     异步提交 → 确认只对账 / 拒绝条件回滚 + 明示原因。
//     服务端仍是最终裁决者；本地写入永远可逆且回滚可见。
//   · 自有回声：乐观落地时 operationId 预登记进 _seenOperations，
//     WS delta 回声先于 HTTP 响应到达时不重复应用、只推进游标。
//   · 任何失败都必须给出明确 code + 中文 message，
//     **绝不静默假成功**（接口未就绪 → WORLD_STORE_UNAVAILABLE）。
//   · 世界 id 由服务端下发，客户端不得自选（不主动传 worldId）。
// ============================================================

import {
  ORBIT3_PROTOCOL_VERSION,
  ORBIT3_CODES,
  OPERATION_TYPE,
  WORLD_TYPE,
  buildWorldCommand,
  makeOperationId,
  validateWorldCommandShape,
  validateBatchEnvelope,
  orbit3Message
} from "../../orbit3-protocol.mjs";
import {
  WorldRepository,
  WORLD_REPO_KIND,
  NET_STATE,
  SAVE_STATE,
  DELTA_STATUS,
  repoOk,
  repoFail
} from "./world-repository.mjs";
import { chunkKey, chunkCoordOf } from "../voxel/index.mjs";

export const MODULE = Object.freeze({
  name: "world-remote-provider",
  stage: "20.4A",
  dependsOn: Object.freeze(["orbit3-protocol"])
});

/** 默认端点（相对路径，交给同源 fetch）。 */
export const DEFAULT_ENDPOINTS = Object.freeze({
  world: "/api/orbit3/world",
  build: "/api/orbit3/build",
  position: "/api/orbit3/position",
  demolitionStart: "/api/orbit3/demolition/start",
  demolitionComplete: "/api/orbit3/demolition/complete",
  demolitionCancel: "/api/orbit3/demolition/cancel",
  /** 增量补齐（跳号时按 since 拉取缺失的增量）。 */
  deltas: "/api/orbit3/world/deltas"
});

/** HTTP 状态 → 协议错误码。 */
function codeForStatus(status) {
  switch (status) {
    case 401: return ORBIT3_CODES.AUTH;
    case 403: return ORBIT3_CODES.NOT_MEMBER;
    case 404: return ORBIT3_CODES.WORLD_NOT_FOUND;
    case 405: return ORBIT3_CODES.METHOD;
    case 409: return ORBIT3_CODES.CONFLICT;
    case 413: return ORBIT3_CODES.LARGE;
    case 429: return ORBIT3_CODES.RATE_LIMITED;
    case 503: return ORBIT3_CODES.WORLD_STORE_UNAVAILABLE;
    case 500:
    case 502:
    case 504: return ORBIT3_CODES.SERVER;
    default: return ORBIT3_CODES.INVALID_COMMAND;
  }
}

/** 距离请求开始过去了多少毫秒（浏览器用 performance.now，Node 回退 Date.now）。 */
function rttSince(startedAt) {
  const now = (typeof performance !== "undefined" && performance.now)
    ? performance.now() : Date.now();
  const dt = now - startedAt;
  return Number.isFinite(dt) && dt >= 0 ? Math.round(dt * 10) / 10 : null;
}

/** base64 → Uint8Array（浏览器 atob / Node Buffer 都支持）。 */
export function decodeChunkBase64(text) {
  if (typeof text !== "string" || !text.length) return new Uint8Array(0);
  let bin = "";
  if (typeof atob === "function") {
    bin = atob(text);
  } else if (typeof Buffer !== "undefined") {
    const buf = Buffer.from(text, "base64");
    return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
  } else {
    return new Uint8Array(0);
  }
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return out;
}

export class RemoteWorldProvider extends WorldRepository {
  /**
   * @param {object} opts
   * @param {string} [opts.baseUrl] 前缀（默认同源）
   * @param {Function} [opts.fetchImpl] 注入的 fetch（测试用假 fetch）
   * @param {object} [opts.endpoints] 端点覆盖
   * @param {(evt:object)=>void} [opts.onState]
   * @param {object} [opts.world] 绑定的体素世界（增量直接落地）
   * @param {number} [opts.snapshotCommitGraceMs=2000] 快照落地等待时长
   * @param {number} [opts.chunkLimit=0] 世界区块驻留上限（0 = 不限制；LRU 回收目标）
   * @param {number} [opts.chunkCacheLimit=64] 客户端区块字节缓存上限（LRU）
   * @param {number} [opts.operationHistoryLimit=4096] 操作幂等历史上限（长时运行内存治理）
   */
  constructor({
    baseUrl = "",
    fetchImpl = null,
    endpoints = null,
    onState = null,
    worldId = null,
    world = null,
    snapshotCommitGraceMs = 2000,
    chunkLimit = 0,
    chunkCacheLimit = 64,
    operationHistoryLimit = 4096
  } = {}) {
    super({ worldId: null, kind: WORLD_REPO_KIND.REMOTE, onState });
    this.baseUrl = baseUrl || "";
    this.endpoints = { ...DEFAULT_ENDPOINTS, ...(endpoints || {}) };
    this._fetchImpl = fetchImpl || null;
    /** 服务端下发的世界 id（客户端不自选）。 */
    this._worldId = null;
    /** 服务端世界版本游标。 */
    this._revision = 0;
    /** 世界类型（服务端决定：couple / personal / guest），HUD 用它显示「情侣共享世界」。 */
    this._worldMode = WORLD_TYPE.PERSONAL;
    /** 每格的本地版本号（expectedTargetVersion 用）。 */
    this._targetVersions = new Map();
    /** 已确认的操作（operationId → 结果）：本地幂等，重复提交不重复应用。 */
    this._applied = new Map();
    /** 待确认的操作 id 集合（save-state 用）。 */
    this._pending = new Set();
    /** 最近一次角色位置（随命令上报，服务端做反传送校验）。 */
    this._lastPosition = null;
    /** 拆除会话：cellKey → {operationId, startedAt, requiredSeconds}。 */
    this._removals = new Map();
    /**
     * 20.4A §17：最近一次请求的网络往返延迟（毫秒）。
     * 性能面板用它显示「网络往返延迟」，不估算、不造数。
     */
    this._lastRttMs = null;
    /** 20.4A §17：最近一次失败原因（{code,message,at}），供性能面板显示。 */
    this._lastFailure = null;

    // ------------------------------------------------------------
    // 20.4B-3：世界增量广播与客户端一致性
    // ------------------------------------------------------------
    /** 绑定的体素世界（增量直接写进它；未绑定时以「延迟应用」模式工作）。 */
    this._world = world || null;
    /** 快照锚点：拉取快照时的 worldRevision（增量缓冲的放行基准）。 */
    this._anchorRevision = null;
    /** 快照是否已落地（调用方写完快照区块后调 commitSnapshot() 放行缓冲增量）。 */
    this._snapshotCommitted = false;
    /** 快照落地等待时长（超过则自动放行，避免调用方忘记 commit 导致增量卡住）。 */
    this._snapshotCommitGraceMs = Number.isFinite(snapshotCommitGraceMs) ? snapshotCommitGraceMs : 2000;
    this._snapshotLoadedAt = 0;
    /** 快照期间缓冲的增量（按 worldRevision 升序）。 */
    this._deltaBuffer = [];
    /** 已见过的 operationId（远端幂等；断线重连后补齐的增量不会重复执行）。 */
    this._seenOperations = new Set();
    /** 乐观待确认操作的 operationId（自有回声识别）。 */
    this._optimisticEchoes = new Set();
    /** 已收到自有回声 delta 的 operationId（= 服务端已接受的证据）。 */
    this._echoConfirmed = new Set();
    /** 进行中的拆除会话建立请求：cellKey -> Promise（提前建立/去重/取消等待）。 */
    this._removalStarts = new Map();
    /** 拆除会话统计（NOT_READY 重试次数应恒为 0，兜底路径留痕）。 */
    this._removalStats = { started: 0, deduped: 0, completed: 0, notReadyRetries: 0, cancelled: 0 };
    /** 增量统计（调试面板 / 自测用）。 */
    this._deltaStats = {
      applied: 0, duplicate: 0, stale: 0, buffered: 0, gap: 0, resync: 0, invalid: 0, rejected: 0,
      truncated: 0
    };
    // ------------------------------------------------------------
    // 20.4B-3b：长时运行内存治理（区块 LRU + 操作历史上限）
    // ------------------------------------------------------------
    /** 世界区块驻留上限（0 = 不限制）。 */
    this._chunkLimit = Number.isFinite(chunkLimit) && chunkLimit > 0 ? chunkLimit | 0 : 0;
    /** 客户端区块字节缓存上限（LRU：key -> {coord, bytes, worldRevision}）。 */
    this._chunkCacheLimit = Number.isFinite(chunkCacheLimit) && chunkCacheLimit > 0 ? chunkCacheLimit | 0 : 64;
    this._chunkCache = new Map();
    /** 区块键 -> 该区块最后一次被改动时的全局版本（用于缓存安全套用判定）。 */
    this._chunkRevision = new Map();
    /** 被 LRU 回收过的区块键（只有这些区块才需要按需恢复；从未回收过的区块本地本来就没有数据）。 */
    this._evictedChunks = new Set();
    /** 操作幂等历史上限（_seenOperations / _applied 共用）。 */
    this._operationHistoryLimit = Number.isFinite(operationHistoryLimit) && operationHistoryLimit > 0
      ? operationHistoryLimit | 0
      : 4096;
    /** 本地角色碰撞体（远端增量落地后立即做穿插解算）。 */
    this._collisionBody = null;
    /** 最近一次穿插解算结果（调试面板用）。 */
    this._lastCollisionFix = null;
    /** 穿插解算事件订阅。 */
    this._collisionFixListeners = [];
    // 构造期传入的 world 也要套用区块驻留上限（与 attachWorld 一致）
    if (this._world) this.attachWorld(this._world);
  }

  /** 最近一次请求的网络往返延迟（毫秒，无请求时为 null）。 */
  get netRttMs() { return this._lastRttMs; }

  /** 最近一次失败原因（{code,message,at} 或 null）。 */
  get lastFailure() { return this._lastFailure; }

  /** 服务端下发的世界 id。 */
  get worldId() { return this._worldId; }

  /** 世界模式（服务端下发的 personal / couple / dev）。 */
  get mode() { return this._worldMode || WORLD_TYPE.PERSONAL; }

  /** 服务端世界版本。 */
  get worldRevision() { return this._revision; }

  /** 服务端权威：修改必须先过服务端确认。 */
  isAuthoritative() { return true; }

  // ------------------------------------------------------------
  // 内部：HTTP
  // ------------------------------------------------------------

  _url(path) {
    if (/^https?:\/\//i.test(path)) return path;
    return `${this.baseUrl}${path}`;
  }

  _fetch() {
    const impl = this._fetchImpl || (typeof fetch === "function" ? fetch : null);
    if (!impl) throw new Error("当前环境没有 fetch");
    return impl;
  }

  /**
   * 统一请求：网络异常 → OFFLINE + WORLD_STORE_UNAVAILABLE；
   * 非 2xx → 明确错误码 + 服务端中文文案。
   * @returns {{ok:true, body:object, status:number}|{ok:false, code:string, message:string, status:number, extra:object}}
   */
  async _request(path, { method = "GET", body = null, allowMissing = false } = {}) {
    const url = this._url(path);
    const startedAt = (typeof performance !== "undefined" && performance.now)
      ? performance.now() : Date.now();
    let res;
    try {
      const init = { method, credentials: "same-origin" };
      if (body !== null) {
        init.headers = { "content-type": "application/json" };
        init.body = JSON.stringify(body);
      }
      res = await this._fetch()(url, init);
    } catch (err) {
      this._setNetState(NET_STATE.OFFLINE, { message: "网络已断开，请检查网络后重试" });
      return {
        ok: false,
        code: ORBIT3_CODES.WORLD_STORE_UNAVAILABLE,
        message: "网络已断开，请检查网络后重试",
        status: 0,
        extra: { offline: true, reason: String((err && err.message) || err) }
      };
    }
    let payload = null;
    try {
      const text = await res.text();
      payload = text ? JSON.parse(text) : null;
    } catch {
      payload = null;
    }
    if (!res.ok) {
      const code = (payload && payload.code) || codeForStatus(res.status);
      const message = (payload && (payload.message || payload.error)) || orbit3Message(code);
      this._lastRttMs = rttSince(startedAt);
      this._lastFailure = { code, message, at: Date.now() };
      const extra = {};
      if (payload && typeof payload === "object") {
        for (const k of ["requiredSeconds", "elapsedSeconds"]) {
          if (payload[k] !== undefined) extra[k] = payload[k];
        }
      }
      if (code === ORBIT3_CODES.RATE_LIMITED || code === ORBIT3_CODES.WORLD_STORE_UNAVAILABLE) {
        this._setNetState(NET_STATE.OFFLINE, { message });
      } else if (code === ORBIT3_CODES.CONFLICT || code === ORBIT3_CODES.TARGET_CONFLICT) {
        this._setNetState(NET_STATE.CONFLICT, { message });
      }
      if (allowMissing && (res.status === 404 || res.status === 405 || res.status === 501)) {
        return { ok: false, code, message, status: res.status, extra, missing: true };
      }
      return { ok: false, code, message, status: res.status, extra };
    }
    if (payload && payload.ok === false) {
      const code = payload.code || ORBIT3_CODES.SERVER;
      this._lastRttMs = rttSince(startedAt);
      this._lastFailure = {
        code,
        message: payload.message || payload.error || orbit3Message(code),
        at: Date.now()
      };
      return {
        ok: false,
        code,
        message: payload.message || payload.error || orbit3Message(code),
        status: res.status,
        extra: {}
      };
    }
    this._lastRttMs = rttSince(startedAt);
    this._setNetState(NET_STATE.ONLINE, { worldRevision: this._revision, mode: this._worldMode });
    return { ok: true, body: payload || {}, status: res.status };
  }

  // ------------------------------------------------------------
  // 命令转换（内部命令 ⇄ 传输层 ⇄ 线上格式）
  // ------------------------------------------------------------

  /** 目标格的本地版本号（expectedTargetVersion）。 */
  _targetVersion(cell) {
    if (!cell) return 0;
    return this._targetVersions.get(`${cell.x},${cell.y},${cell.z}`) || 0;
  }

  /** 接受后自增该格版本。 */
  _bumpTargetVersion(cell) {
    if (!cell) return;
    const key = `${cell.x},${cell.y},${cell.z}`;
    this._targetVersions.set(key, (this._targetVersions.get(key) || 0) + 1);
  }

  /**
   * 引擎内部命令（orbit3d-build/v2）→ 传输层命令（orbit3-world/v1）。
   * @param {object} internal {type:"place"|"remove"|"rotate", opId, x, y, z, blockId, rot, ts}
   * @param {object} [opts] {actorPosition}
   * @returns {object|null} 传输层命令（frozen）；不支持的类型返回 null
   */
  /** 某格服务端已确认的目标版本（乐观预测链的基准）。 */
  confirmedTargetVersion(cell) {
    return this._targetVersion(cell);
  }

  /** 拆除会话统计（副本）。 */
  get removalStats() { return { ...this._removalStats }; }

  /**
   * 乐观落地登记：operationId 预登记进幂等集合。
   * 此后自有回声 delta（服务端广播给房间所有连接，含发送者）
   * 无论先于还是后于 HTTP 响应到达，都不会重复应用。
   */
  registerOptimistic(operationId) {
    if (!operationId) return false;
    this._rememberSeenOperation(operationId);
    this._optimisticEchoes.add(operationId);
    this._pending.add(operationId);
    this._setSaveState(SAVE_STATE.PENDING, { worldRevision: this._revision });
    return true;
  }

  /** 是否已收到自有回声（服务端已接受该操作的证据）。 */
  wasEchoConfirmed(operationId) {
    return !!operationId && this._echoConfirmed.has(operationId);
  }

  /** 乐观操作确认对账（版本推进已在 submit/completeRemoval 成功路径完成）。 */
  confirmOptimistic(operationId) {
    if (!operationId) return;
    this._optimisticEchoes.delete(operationId);
    this._echoConfirmed.delete(operationId);
    this._pending.delete(operationId);
    this._setSaveState(this._pending.size ? SAVE_STATE.PENDING : SAVE_STATE.SAVED, {
      worldRevision: this._revision
    });
  }

  /** 乐观操作被拒对账（_seenOperations 保留：回声不应再来，来了也去重）。 */
  rejectOptimistic(operationId) {
    if (!operationId) return;
    this._optimisticEchoes.delete(operationId);
    this._echoConfirmed.delete(operationId);
    this._pending.delete(operationId);
    this._setSaveState(this._pending.size ? SAVE_STATE.PENDING : SAVE_STATE.SAVED, {
      worldRevision: this._revision
    });
  }

  toTransportCommand(internal, { actorPosition = null, expectedTargetVersion = null } = {}) {
    if (!internal) return null;
    let operationType = null;
    if (internal.type === "place") operationType = OPERATION_TYPE.PLACE_BLOCK;
    else if (internal.type === "remove") operationType = OPERATION_TYPE.REMOVE_BLOCK;
    else if (internal.type === "rotate") operationType = OPERATION_TYPE.ROTATE_BLOCK;
    if (!operationType) return null;
    const target = { x: internal.x, y: internal.y, z: internal.z };
    return buildWorldCommand({
      operationId: internal.opId || null,
      worldId: this._worldId,
      operationType,
      target,
      blockId: internal.type === "place" ? internal.blockId : null,
      rotation: internal.rot === undefined || internal.rot === null ? null : internal.rot,
      expectedTargetVersion: Number.isFinite(expectedTargetVersion)
        ? expectedTargetVersion : this._targetVersion(target),
      actorPosition: actorPosition || this._lastPosition,
      issuedAt: internal.ts || Date.now()
    });
  }

  /**
   * 传输层命令 → 线上格式。
   *
   * 20.4A-3 集成修正：线上格式**就是传输层格式**（src/orbit3-protocol.mjs 的
   * WorldCommand）。服务端 `/api/orbit3/build` 的新协议分支用
   * `validateBatchEnvelope` → `validateWorldCommandShape` 逐条校验，
   * 要求每条命令带 `protocol` / `operationType` / `operationId` / `target` /
   * `expectedTargetVersion`；早先这里发的是旧格式 `{op,target,blockId}`，
   * 会被服务端判成「协议版本不匹配」而全部拒绝。
   *
   * @param {object} transportCmd buildWorldCommand 的产物
   * @returns {object|null}
   */
  toWireCommand(transportCmd) {
    if (!transportCmd) return null;
    if (!validateWorldCommandShape(transportCmd).ok) return null;
    return { ...transportCmd };
  }

  // ------------------------------------------------------------
  // 世界读取
  // ------------------------------------------------------------

  /**
   * 拉取服务端世界真值。
   * @returns {{ok:boolean, worldId:string, seed:number, revision:number,
   *            size:object, chunks:Array, entities:Array, worldType:string}}
   */
  async loadWorld() {
    this._setNetState(NET_STATE.CONNECTING, { message: "正在连接世界服务" });
    this._setNetState(NET_STATE.RECOVERING, { message: "正在恢复世界状态" });
    // 不传 worldId —— 世界归属由服务端按登录会话决定（契约 §2）
    const res = await this._request(this.endpoints.world, { method: "GET" });
    if (!res.ok) {
      return repoFail(res.code, res.message, { status: res.status, extra: res.extra });
    }
    const w = (res.body && res.body.world) || null;
    if (!w) {
      return repoFail(ORBIT3_CODES.SERVER, "服务端没有返回世界数据");
    }
    this._worldId = w.worldId || null;
    this._revision = Number.isFinite(w.revision) ? w.revision : 0;
    // —— 快照锚点（20.4B-3 / 规格 §13）——
    // 拉取快照这一刻的 worldRevision：此后到达的增量先缓冲，
    // 等调用方把快照写进世界并调用 commitSnapshot() 后再按序补齐，
    // 避免「读快照期间发生的建造」既不在快照里、也没被应用。
    this._anchorRevision = this._revision;
    this._snapshotCommitted = false;
    this._snapshotLoadedAt = Date.now();
    // 世界类型由服务端决定（couple / personal / guest），客户端只如实展示
    this._worldMode = w.worldType || (w.coupleId ? WORLD_TYPE.COUPLE : WORLD_TYPE.PERSONAL);
    // 重新广播一次 net-state：把「情侣共享世界 / 个人世界」如实带给 HUD
    this._emitState("net", NET_STATE.ONLINE, {
      worldRevision: this._revision, mode: this._worldMode, worldId: this._worldId
    });
    const chunks = Array.isArray(w.chunks) ? w.chunks : [];
    return repoOk({
      worldId: this._worldId,
      coupleId: w.coupleId || null,
      seed: Number.isFinite(w.seed) ? w.seed : null,
      revision: this._revision,
      anchorRevision: this._anchorRevision,
      size: w.size || null,
      format: w.format || null,
      chunks: chunks.map((c) => ({
        cx: c.cx, cy: c.cy, cz: c.cz,
        bytes: decodeChunkBase64(c.data)
      })),
      entities: Array.isArray(w.entities) ? w.entities : [],
      worldType: WORLD_TYPE.COUPLE
    });
  }

  /**
   * 提交一批命令，等待权威确认。
   *
   * 语义：**服务端全批接受或全批拒绝**（服务端逐条校验，第一条不合法
   * 即整批失败）。确认之前不得写本地世界。
   *
   * @param {Array<object>} commands 传输层命令（buildWorldCommand 的产物）
   * @returns {{ok:boolean, accepted:string[], rejected:Array, worldRevision:number}}
   */
  async submit(commands) {
    const list = Array.isArray(commands) ? commands.filter(Boolean) : [];
    if (!list.length) {
      return repoFail(ORBIT3_CODES.INVALID_COMMAND, orbit3Message(ORBIT3_CODES.INVALID_COMMAND));
    }
    // —— 本地幂等：已确认过的 operationId 直接回放既有结果 ——
    const fresh = [];
    const replay = [];
    for (const cmd of list) {
      const recorded = cmd && cmd.operationId ? this._applied.get(cmd.operationId) : null;
      if (recorded) replay.push(recorded);
      else fresh.push(cmd);
    }
    if (!fresh.length) {
      const accepted = replay.flatMap((r) => r.accepted || []);
      return repoOk({ accepted, rejected: [], worldRevision: this._revision, replayed: true });
    }
    // —— 批次预校验（协议层；失败不发起任何请求）——
    const protocolBatch = {
      protocol: ORBIT3_PROTOCOL_VERSION,
      worldId: this._worldId,
      commands: fresh
    };
    const envelope = validateBatchEnvelope(protocolBatch);
    if (!envelope.ok) {
      this._setSaveState(SAVE_STATE.ERROR, { message: envelope.message });
      return repoFail(envelope.code, envelope.message, {
        rejected: fresh.map((c) => ({
          operationId: c.operationId,
          code: envelope.code,
          message: envelope.message
        }))
      });
    }
    for (const cmd of fresh) {
      const shape = validateWorldCommandShape(cmd);
      if (!shape.ok) {
        return repoFail(shape.code, shape.message, {
          rejected: fresh.map((c) => ({ operationId: c.operationId, code: shape.code, message: shape.message }))
        });
      }
    }
    // —— 线上格式 ——
    const wire = [];
    for (const cmd of fresh) {
      const w = this.toWireCommand(cmd);
      if (!w) continue;
      if (w.operationType === OPERATION_TYPE.ROTATE_BLOCK) continue; // 服务端尚未开放旋转（§07 预留）
      wire.push(w);
    }
    if (!wire.length) {
      return repoOk({ accepted: [], rejected: [], worldRevision: this._revision, skipped: true });
    }
    this._setSaveState(SAVE_STATE.SAVING, { message: "正在提交建造改动" });
    for (const cmd of fresh) this._pending.add(cmd.operationId);
    const body = {
      protocol: ORBIT3_PROTOCOL_VERSION,
      worldId: this._worldId,
      commands: wire
    };
    if (this._lastPosition) body.actorPosition = this._lastPosition;
    const res = await this._request(this.endpoints.build, { method: "POST", body });
    if (!res.ok) {
      for (const cmd of fresh) this._pending.delete(cmd.operationId);
      this._setSaveState(SAVE_STATE.ERROR, { message: res.message });
      const rejected = fresh.map((c) => ({
        operationId: c.operationId,
        code: res.code,
        message: res.message
      }));
      return repoFail(res.code, res.message, { rejected, status: res.status, extra: res.extra });
    }
    // —— 接受：推进版本游标与目标版本 ——
    const data = res.body || {};
    const newRevision = Number.isFinite(data.worldRevision) ? data.worldRevision : data.revision;
    if (Number.isFinite(newRevision)) this._revision = newRevision;
    const accepted = [];
    for (const cmd of fresh) {
      if (cmd.operationType === OPERATION_TYPE.ROTATE_BLOCK) {
        // 旋转不改变体素真值：不推进版本，仅本地元数据
        continue;
      }
      accepted.push(cmd.operationId);
      this._bumpTargetVersion(cmd.target);
      this._pending.delete(cmd.operationId);
      this._rememberOperation(cmd.operationId, {
        accepted: [cmd.operationId],
        rejected: [],
        worldRevision: this._revision,
        operationId: cmd.operationId
      });
    }
    this._setSaveState(this._pending.size ? SAVE_STATE.PENDING : SAVE_STATE.SAVED, {
      worldRevision: this._revision
    });
    return repoOk({
      accepted,
      rejected: [],
      worldRevision: this._revision,
      applied: Array.isArray(data.applied) ? data.applied : []
    });
  }

  // ------------------------------------------------------------
  // 拆除会话（契约 §4）
  // ------------------------------------------------------------

  /**
   * 开始一次服务端拆除会话（服务端校验目标 / 权限 / 位置 / 距离 / 视线，
   * 并记录方块类型与最早允许完成时间）。
   *
   * 服务端用「同一 (角色, 格) 的累计拆除时间」实现会话：
   * 第一次提交会被 REMOVAL_NOT_READY 拒绝（会话已建立、计时开始）。
   *
   * @param {object} params {cell, blockId, actorPosition}
   * @returns {{ok:boolean, removalId:string, requiredSeconds:number, elapsedSeconds:number}}
   */
  async startRemoval({ cell, blockId = null, actorPosition = null } = {}) {
    if (!cell) return repoFail(ORBIT3_CODES.INVALID_TARGET, orbit3Message(ORBIT3_CODES.INVALID_TARGET));
    const dedupeKey = `${cell.x},${cell.y},${cell.z}`;
    // 提前建立（pointerdown）+ 长按到期再次调用：同格已有未过期会话直接复用，
    // 服务端时钟从第一次建立起算，complete 时不再 REMOVAL_NOT_READY。
    const existing = this._removals.get(dedupeKey);
    if (existing && existing.sessionId
      && (!existing.expiresAt || existing.expiresAt > Date.now())) {
      this._removalStats.deduped += 1;
      return repoOk({
        removalId: existing.sessionId, sessionId: existing.sessionId,
        started: true, completed: false, deduped: true,
        requiredSeconds: existing.requiredSeconds, elapsedSeconds: 0,
        earliestCompleteAt: existing.earliestCompleteAt,
        expiresAt: existing.expiresAt, blockId: existing.blockId
      });
    }
    const inflight = this._removalStarts.get(dedupeKey);
    if (inflight) {
      this._removalStats.deduped += 1;
      return inflight;
    }
    const promise = this._startRemovalNow({ cell, blockId, actorPosition });
    this._removalStarts.set(dedupeKey, promise);
    try {
      return await promise;
    } finally {
      if (this._removalStarts.get(dedupeKey) === promise) this._removalStarts.delete(dedupeKey);
    }
  }

  async _startRemovalNow({ cell, blockId = null, actorPosition = null } = {}) {
    const position = actorPosition || this._lastPosition;
    const res = await this._request(this.endpoints.demolitionStart, {
      method: "POST",
      body: {
        protocol: ORBIT3_PROTOCOL_VERSION,
        worldId: this._worldId,
        target: { x: cell.x, y: cell.y, z: cell.z },
        ...(position ? { actorPosition: position } : {})
      }
    });
    const key = `${cell.x},${cell.y},${cell.z}`;
    if (!res.ok) {
      this._setSaveState(SAVE_STATE.ERROR, { message: res.message });
      return repoFail(res.code, res.message, { status: res.status, extra: res.extra });
    }
    // 服务端已建立拆除会话：记录方块类型与最早允许完成时间（服务端时钟）。
    const data = res.body || {};
    const requiredSeconds = Number(data.requiredSeconds) || 0;
    const session = {
      sessionId: String(data.sessionId || ""),
      removalId: String(data.sessionId || ""),
      blockId: Number(data.blockId) || blockId || 0,
      startedAt: Number(data.earliestCompleteAt) ? Number(data.earliestCompleteAt) - requiredSeconds * 1000 : Date.now(),
      earliestCompleteAt: Number(data.earliestCompleteAt) || 0,
      expiresAt: Number(data.expiresAt) || 0,
      requiredSeconds
    };
    this._removals.set(key, session);
    this._removalStats.started += 1;
    return repoOk({
      removalId: session.sessionId,
      sessionId: session.sessionId,
      started: true,
      completed: false,
      requiredSeconds,
      elapsedSeconds: 0,
      earliestCompleteAt: session.earliestCompleteAt,
      expiresAt: session.expiresAt,
      blockId: session.blockId
    });
  }

  /**
   * 完成拆除（服务端二次校验目标版本与规则后正式拆除）。
   * REMOVAL_NOT_READY 时按服务端给出的剩余时间自动重试（最多 3 次）。
   * @param {object} params {cell, blockId, actorPosition}
   */
  async completeRemoval({
    cell, blockId = null, actorPosition = null,
    operationId: givenOperationId = null, expectedTargetVersion = null
  } = {}) {
    if (!cell) return repoFail(ORBIT3_CODES.INVALID_TARGET, orbit3Message(ORBIT3_CODES.INVALID_TARGET));
    const key = `${cell.x},${cell.y},${cell.z}`;
    // 提前建立的会话可能还在路上（pointerdown 发出、进度已满）→ 等它落地
    const inflight = this._removalStarts.get(key);
    if (inflight) { try { await inflight; } catch { /* 失败由下方无会话分支明示 */ } }
    const session = this._removals.get(key) || null;
    if (!session || !session.sessionId) {
      return repoFail(ORBIT3_CODES.INVALID_COMMAND, "还没有开始拆除，请先长按目标方块");
    }
    const position = actorPosition || this._lastPosition;
    const operationId = givenOperationId || makeOperationId("rm");
    const attempts = 3;
    let last = null;
    for (let i = 0; i < attempts; i += 1) {
      const res = await this._request(this.endpoints.demolitionComplete, {
        method: "POST",
        body: {
          protocol: ORBIT3_PROTOCOL_VERSION,
          worldId: this._worldId,
          sessionId: session.sessionId,
          operationId,
          target: { x: cell.x, y: cell.y, z: cell.z },
          expectedTargetVersion: Number.isFinite(expectedTargetVersion)
            ? expectedTargetVersion : this._targetVersion(cell),
          ...(position ? { actorPosition: position } : {})
        }
      });
      if (res.ok) {
        const data = res.body || {};
        if (Number.isFinite(data.worldRevision)) this._revision = data.worldRevision;
        this._bumpTargetVersion(cell);
        this._removals.delete(key);
        this._rememberOperation(operationId, {
          accepted: [operationId],
          rejected: [],
          worldRevision: this._revision,
          operationId
        });
        this._removalStats.completed += 1;
        this._setSaveState(SAVE_STATE.SAVED, { worldRevision: this._revision });
        return repoOk({
          removalId: session.sessionId,
          operationId,
          completed: true,
          worldRevision: this._revision,
          applied: Array.isArray(data.accepted) ? data.accepted : []
        });
      }
      last = res;
      const code = res.code;
      if (code === "REMOVAL_NOT_READY" || code === ORBIT3_CODES.REMOVAL_NOT_READY) {
        // 兜底路径：会话提前建立后正常不应触发（removalStats.notReadyRetries 留痕）
        this._removalStats.notReadyRetries += 1;
        const required = Number(res.extra && res.extra.requiredSeconds) || 0;
        const elapsed = Number(res.extra && res.extra.elapsedSeconds) || 0;
        const waitMs = Math.max(0, (required - elapsed) * 1000) + 60;
        if (waitMs > 3000) {
          return repoFail(code, res.message, { extra: res.extra, waitMs });
        }
        await new Promise((resolve) => setTimeout(resolve, waitMs));
        continue;
      }
      break;
    }
    const code = last ? last.code : ORBIT3_CODES.SERVER;
    const message = last ? last.message : orbit3Message(code);
    this._setSaveState(SAVE_STATE.ERROR, { message });
    return repoFail(code, message, { status: last ? last.status : 0, extra: last ? last.extra : {} });
  }

  /**
   * 取消拆除会话。服务端未提供取消端点时，拆除会话按有效期自动过期
   * （本地取消照常生效，明确告知服务端未取消）。
   */
  async cancelRemoval({ cell = null, sessionId = null } = {}) {
    const key = cell ? `${cell.x},${cell.y},${cell.z}` : null;
    // 误触点按：提前建立的会话可能还在路上 → 等它建立后再取消，不留孤儿会话
    if (key && this._removalStarts.has(key)) {
      try { await this._removalStarts.get(key); } catch { /* 建立失败则无会话可取消 */ }
    }
    const session = key ? this._removals.get(key) : null;
    const sid = sessionId || (session && session.sessionId) || null;
    if (key) this._removals.delete(key);
    if (!sid) {
      return repoOk({ serverCancelled: false, message: "没有进行中的拆除会话" });
    }
    const res = await this._request(this.endpoints.demolitionCancel, {
      method: "POST",
      body: {
        protocol: ORBIT3_PROTOCOL_VERSION,
        worldId: this._worldId,
        sessionId: sid
      },
      allowMissing: true
    });
    if (res.ok) {
      this._removalStats.cancelled += 1;
      return repoOk({ serverCancelled: true, sessionId: sid });
    }
    if (res.missing) {
      return repoOk({
        serverCancelled: false,
        message: "服务端未提供取消接口，拆除会话将按有效期自动过期"
      });
    }
    return repoFail(res.code, res.message, { status: res.status });
  }

  /**
   * 上报角色位置（服务端用速度约束做反传送校验）。
   * 服务端未提供独立位置端点时，位置会随下一条建造命令上报。
   */
  async reportPosition(position) {
    if (!position || ![position.x, position.y, position.z].every((v) => Number.isFinite(v))) {
      return repoFail(ORBIT3_CODES.INVALID_COMMAND, "位置坐标非法");
    }
    this._lastPosition = { x: position.x, y: position.y, z: position.z };
    const res = await this._request(this.endpoints.position, {
      method: "POST",
      body: {
        protocol: ORBIT3_PROTOCOL_VERSION,
        worldId: this._worldId,
        position: this._lastPosition
      },
      allowMissing: true
    });
    if (res.ok) return repoOk({ serverAccepted: true });
    if (res.missing) {
      return repoOk({
        serverAccepted: false,
        message: "服务端未提供独立位置上报接口（位置随建造命令上报）"
      });
    }
    return repoFail(res.code, res.message, { status: res.status });
  }

  // ------------------------------------------------------------
  // 20.4B-3：世界增量广播与客户端一致性
  // ------------------------------------------------------------

  /** 绑定的体素世界（增量写入目标）。 */
  get world() { return this._world; }

  /**
   * 绑定体素世界：provider 把服务端增量**直接写进世界真值**，
   * 只标脏受影响 chunk（渲染层按 chunk.dirty 局部重建，不整图重建）。
   * @param {object|null} world VoxelWorld 实例
   * @returns {boolean}
   */
  attachWorld(world) {
    this._world = world || null;
    // provider 拥有远端世界的区块驻留上限（本地世界不回收：没有服务端可按需重拉）
    if (this._world && typeof this._world === "object" && "chunkLimit" in this._world) {
      this._world.chunkLimit = this._chunkLimit;
    }
    return !!this._world;
  }

  /** 快照锚点版本（拉取快照时的 worldRevision；增量缓冲的放行基准）。 */
  get anchorRevision() { return this._anchorRevision; }

  /** 待确认操作数（调试面板）。 */
  get pendingOperationCount() { return this._pending.size; }

  /** 增量统计（副本：applied/duplicate/stale/buffered/gap/resync/invalid/rejected）。 */
  get deltaStats() { return { ...this._deltaStats }; }

  /** 缓冲中的增量条数（快照尚未落地时 > 0）。 */
  get bufferedDeltaCount() { return this._deltaBuffer.length; }

  /**
   * 归一化一条服务端增量。
   *
   * 兼容三种形态：
   *   ① 传输层信封 `{worldRevision, payload:{...}}`；
   *   ② 裸 payload `{worldRevision, operationId, cells:[{x,y,z,blockId}]}`；
   *   ③ 服务端操作账本项（`GET /api/orbit3/world/deltas` 的 operations/deltas 元素）
   *      `{operationId, actorUserId, operationType, resultingRevision, cells:[...], rotations:[...]}`。
   *
   * 版本号取 `worldRevision`，服务端操作项用 `resultingRevision`（= 落盘后的全局 worldRevision）。
   *
   * @returns {{ok:boolean, reason?:string, worldRevision?:number, operationId?:string|null,
   *            sourceUserId?:string|null, operationType?:string|null, cells?:Array, rotations?:Array}}
   */
  _normalizeDelta(delta) {
    if (!delta || typeof delta !== "object") return { ok: false, reason: "增量不是对象" };
    const payload = (delta.payload && typeof delta.payload === "object") ? delta.payload : delta;
    const rawRevision = payload.worldRevision !== undefined ? payload.worldRevision
      : (payload.resultingRevision !== undefined ? payload.resultingRevision : delta.worldRevision);
    const worldRevision = Number(rawRevision);
    if (!Number.isFinite(worldRevision)) return { ok: false, reason: "增量缺少 worldRevision" };
    const rawCells = Array.isArray(payload.cells) ? payload.cells : [];
    const cells = [];
    for (const cell of rawCells) {
      if (!cell) continue;
      const x = Number(cell.x);
      const y = Number(cell.y);
      const z = Number(cell.z);
      const rawId = cell.blockId !== undefined ? cell.blockId : cell.id;
      const blockId = Number(rawId);
      if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) continue;
      if (!Number.isFinite(blockId)) continue;
      cells.push({ x, y, z, blockId: blockId | 0 });
    }
    // rotateBlock 不改体素，只改朝向（体素世界本身不存朝向 → 由调用方消费）
    const rawRotations = Array.isArray(payload.rotations) ? payload.rotations : [];
    const rotations = [];
    for (const rot of rawRotations) {
      if (!rot) continue;
      const x = Number(rot.x);
      const y = Number(rot.y);
      const z = Number(rot.z);
      const rotation = Number(rot.rotation !== undefined ? rot.rotation : rot.rot);
      if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) continue;
      if (!Number.isFinite(rotation)) continue;
      rotations.push({ x, y, z, rotation: rotation | 0 });
    }
    // —— 截断增量 / 服务端要求整包重拉 ——
    // `truncated:true` 表示这条增量**不完整**（服务端只发了部分操作）→ 不能直接落地，
    // 必须先补齐（/world/deltas），补不齐才整包重拉。
    // `resyncRequired:true` 表示服务端明确要求整包重拉（游标有缺口）。
    const truncated = payload.truncated === true || delta.truncated === true
      || payload.resyncRequired === true || delta.resyncRequired === true;
    const rawSince = payload.sinceRevision !== undefined ? payload.sinceRevision
      : (payload.truncatedSince !== undefined ? payload.truncatedSince : payload.since);
    const since = Number(rawSince);
    return {
      ok: true,
      worldRevision,
      operationId: payload.operationId || delta.operationId || null,
      sourceUserId: payload.sourceUserId || payload.actorUserId || payload.userId
        || delta.sourceUserId || delta.actorUserId || null,
      operationType: payload.operationType || payload.type || delta.operationType || null,
      messageId: delta.messageId || payload.messageId || null,
      truncated,
      since: Number.isFinite(since) ? since : null,
      cells,
      rotations
    };
  }

  /**
   * 应用一条**服务端权威增量**。
   *
   * 规则（契约 §2.2 / 规格 §11）：
   *   · **幂等**：同一 operationId 重复到达 → 忽略（duplicate），不重复执行；
   *   · **版本连续**：worldRevision 必须大于本地游标；
   *       - 等于（重复广播）→ 忽略；小于（乱序/过期）→ 忽略并计数 stale；
   *       - 跳号（> 游标+1）→ 先申请补齐增量（/world/deltas），
   *         补不齐则重拉快照（resync）；
   *   · **权威**：远端增量可覆盖本地；本地未确认操作不得覆盖远端增量；
   *   · **不整图重建**：只写变化的格子、只标脏受影响 chunk；
   *   · **不写本地存档**：world.edits 不变（远端真值不是本地编辑）。
   *   · **截断增量**（`truncated:true`）不直接落地 → 先补齐，补不齐才整包重拉。
   *
   * @param {object} delta {worldRevision, operationId, cells:[{x,y,z,blockId}], sourceUserId}
   * @param {object} [opts] {world} 覆盖绑定的世界
   * @returns {Promise<object>} {ok, status, worldRevision, cells?, chunks?}
   */
  async applyWorldDelta(delta, { world = this._world } = {}) {
    const norm = this._normalizeDelta(delta);
    if (!norm.ok) {
      this._deltaStats.invalid += 1;
      const message = `服务端增量结构不合法：${norm.reason}`;
      this._lastFailure = { code: "INVALID_COMMAND", message, at: Date.now() };
      return repoFail("INVALID_COMMAND", message, { status: DELTA_STATUS.INVALID });
    }
    // —— 截断增量 → 不落地残缺数据，走补齐 / 整包重拉 ——
    if (norm.truncated) {
      return await this._handleTruncatedDelta(norm, world);
    }
    // —— 快照尚未落地 → 缓冲（防止增量先于快照落地，被旧快照覆盖；规格 §13）——
    // 没有拉过快照（anchorRevision === null）时不缓冲，直接应用。
    if (!this._snapshotCommitted && this._anchorRevision !== null) {
      this._deltaBuffer.push(norm);
      this._deltaStats.buffered += 1;
      // 调用方忘了 commitSnapshot() 时的兜底：超时后自动放行（宁可晚一点，也不能永远卡住）
      if (this._snapshotLoadedAt && (Date.now() - this._snapshotLoadedAt) > this._snapshotCommitGraceMs) {
        await this.commitSnapshot();
        const applied = this._deltaBuffer.length;
        return repoOk({
          status: DELTA_STATUS.APPLIED,
          worldRevision: this._revision,
          autoCommitted: true,
          cells: norm.cells
        });
      }
      return repoOk({
        status: DELTA_STATUS.BUFFERED,
        worldRevision: this._revision,
        buffered: this._deltaBuffer.length
      });
    }
    const rev = norm.worldRevision;
    // —— operationId 幂等（已执行过就不再执行）——
    // 乐观自有回声：本地已落地，delta 只推进版本游标、不重复应用、
    // 不重复 bump 目标版本（bump 由 HTTP 确认路径负责，避免双计）。
    // 回声 rev 恰为游标+1 时推进游标；rev 更大说明中间有未到的
    // 对方增量 → 落入下方跳号补齐（补齐后本条按 duplicate 收尾）。
    if (norm.operationId && this._seenOperations.has(norm.operationId)) {
      const isEcho = this._optimisticEchoes.has(norm.operationId);
      if (isEcho) this._echoConfirmed.add(norm.operationId);
      if (rev === this._revision + 1) {
        this._revision = rev;
        this._deltaStats.duplicate += 1;
        this._setNetState(NET_STATE.ONLINE, { worldRevision: this._revision });
        return repoOk({
          status: DELTA_STATUS.DUPLICATE, echo: isEcho,
          worldRevision: this._revision, operationId: norm.operationId
        });
      }
      if (rev <= this._revision) {
        this._deltaStats.duplicate += 1;
        return repoOk({
          status: DELTA_STATUS.DUPLICATE, echo: isEcho,
          worldRevision: this._revision, operationId: norm.operationId
        });
      }
      // rev > 游标+1：继续走跳号补齐
    } else if (rev <= this._revision) {
      const status = rev === this._revision ? DELTA_STATUS.DUPLICATE : DELTA_STATUS.STALE;
      this._deltaStats[status] += 1;
      return repoOk({ status, worldRevision: this._revision, operationId: norm.operationId });
    }
    // —— 跳号 → 补齐 ——
    if (rev > this._revision + 1) {
      this._deltaStats.gap += 1;
      const caught = await this._catchUpDeltas(rev);
      if (!caught.ok) {
        return repoOk({
          status: DELTA_STATUS.RESYNC,
          worldRevision: this._revision,
          code: caught.code,
          message: caught.message || "增量补齐失败，已请求重新同步世界"
        });
      }
      // 补齐过程中可能已经把这条增量应用过了（含在重拉的快照里）
      if (norm.operationId && this._seenOperations.has(norm.operationId)) {
        this._deltaStats.duplicate += 1;
        return repoOk({ status: DELTA_STATUS.DUPLICATE, worldRevision: this._revision, operationId: norm.operationId });
      }
      if (norm.worldRevision <= this._revision) {
        this._deltaStats.duplicate += 1;
        return repoOk({ status: DELTA_STATUS.DUPLICATE, worldRevision: this._revision, operationId: norm.operationId });
      }
    }
    return await this._applyDeltaNow(norm, world);
  }

  /**
   * 立即应用一条增量（版本连续时）。写格子 → 标脏受影响 chunk → 推进版本游标。
   * @private
   */
  async _applyDeltaNow(norm, world = this._world) {
    const cells = norm.cells || [];
    const rotations = norm.rotations || [];
    let applied = [];
    let chunks = [];
    let restored = [];
    if (world) {
      // ① 目标区块可能已被 LRU 回收 → 先按需恢复，否则区块内其他格子会丢
      restored = await this._ensureChunkResidency(world, cells);
      if (typeof world.applyCells === "function") {
        const res = world.applyCells(cells);
        applied = res.applied || [];
        chunks = res.chunks || [];
      } else if (typeof world.set === "function") {
        // 退化路径：世界实现没有 applyCells（自己拼脏区块集合）
        const touched = new Set();
        for (const cell of cells) {
          const keys = world.set(cell.x, cell.y, cell.z, cell.blockId | 0, false);
          if (!keys || !keys.length) continue;
          for (const key of keys) touched.add(key);
          applied.push(cell);
        }
        chunks = [...touched];
      }
    }
    // 只对**真正变化**的格子推进目标版本（值没变不重复 bump）
    for (const cell of applied) this._bumpTargetVersion(cell);
    // 旋转不改变体素，但该格的状态变了 → 推进目标版本（避免乐观锁漏检）
    for (const rot of rotations) this._bumpTargetVersion(rot);
    // 记录「该区块最后一次被改动的全局版本」→ 区块缓存安全套用的判据
    for (const cell of applied.concat(rotations)) {
      const key = chunkKey(chunkCoordOf(cell.x, cell.y, cell.z));
      const prev = this._chunkRevision.get(key);
      if (prev === undefined || prev < norm.worldRevision) this._chunkRevision.set(key, norm.worldRevision);
    }
    this._revision = Math.max(this._revision, norm.worldRevision);
    if (norm.operationId) {
      this._rememberSeenOperation(norm.operationId);
      this._rememberOperation(norm.operationId, {
        accepted: [norm.operationId],
        rejected: [],
        worldRevision: this._revision,
        operationId: norm.operationId,
        remote: true
      });
    }
    this._deltaStats.applied += 1;
    this._setNetState(NET_STATE.ONLINE, { worldRevision: this._revision });
    this._setSaveState(this._pending.size ? SAVE_STATE.PENDING : SAVE_STATE.SAVED, {
      worldRevision: this._revision
    });
    // ② 远端权威增量落地后：本地角色的碰撞必须**立即**与新方块一致
    //    （对方把方块放在我脚下/身上 → 解穿插，不卡死、不穿模、不掉进去）
    const collisionFix = this._reconcileCollision();
    // 没有绑定世界时（延迟应用模式）：把**增量里的格子**交给调用方落格
    const eventCells = world ? applied : cells;
    const payload = this._emitDelta({
      status: DELTA_STATUS.APPLIED,
      operationId: norm.operationId,
      sourceUserId: norm.sourceUserId,
      operationType: norm.operationType || null,
      cells: eventCells,
      rotations,
      chunks,
      worldRevision: this._revision,
      restoredChunks: restored,
      collisionFix,
      // 没有绑定世界时由调用方负责落格（延迟应用模式）
      deferred: !world
    });
    return repoOk({
      status: DELTA_STATUS.APPLIED,
      operationId: norm.operationId,
      cells: eventCells,
      rotations,
      chunks,
      restoredChunks: restored,
      collisionFix,
      worldRevision: this._revision,
      deferred: !world,
      event: payload
    });
  }

  /**
   * 记录一次已确认的操作（幂等回放表）。
   * 20.4B-3b：**有上限**（长时运行不能让 Map 无限增长）。
   * @private
   */
  _rememberOperation(operationId, record) {
    if (!operationId) return;
    this._applied.set(operationId, record);
    while (this._applied.size > this._operationHistoryLimit) {
      const oldest = this._applied.keys().next();
      if (oldest.done) break;
      this._applied.delete(oldest.value);
    }
  }

  /**
   * 记录已见过的远端 operationId（幂等）。
   * 20.4B-3b：**有上限**（Set 按插入顺序，超限丢最旧的）。
   * @private
   */
  _rememberSeenOperation(operationId) {
    if (!operationId) return;
    this._seenOperations.add(operationId);
    while (this._seenOperations.size > this._operationHistoryLimit) {
      const oldest = this._seenOperations.values().next();
      if (oldest.done) break;
      this._seenOperations.delete(oldest.value);
    }
  }

  /**
   * 处理**截断增量**（服务端只发了部分操作，或明确要求整包重拉）。
   *
   * 截断增量里的 `cells` 是**残缺**的 → 绝不能直接落地（会得到一个"半截世界"）。
   * 处理顺序：
   *   ① 快照尚未落地 → 不补齐（增量早于快照落地会被旧快照覆盖）→ 让调用方重载快照；
   *   ② 尝试补齐缺失增量（/world/deltas?since=本地游标[&until=目标版本]）；
   *   ③ 补不齐 → 整包重拉快照（provider 持有世界时自己落区块）。
   *
   * @private
   */
  async _handleTruncatedDelta(norm, world = this._world) {
    this._deltaStats.truncated += 1;
    // 快照还没落地 → 补齐出来的增量也会被旧快照覆盖 → 交给调用方重载快照
    if (!this._snapshotCommitted && this._anchorRevision !== null) {
      const message = "服务端增量被截断，且世界快照尚未落地，需要重新加载快照";
      this._lastFailure = { code: "WORLD_STORE_UNAVAILABLE", message, at: Date.now() };
      return repoFail("WORLD_STORE_UNAVAILABLE", message, {
        status: DELTA_STATUS.RESYNC,
        truncated: true,
        needsSnapshot: true
      });
    }
    // 目标版本：以服务端当前游标为准（服务端会返回 worldRevision），
    // 补不齐（仍有缺口 / 接口不可用）→ 整包重拉。
    const caught = await this._catchUpDeltas(null, world, { inclusive: true });
    if (!caught.ok) {
      return repoFail(caught.code || "SERVER", caught.message || "增量补齐失败，世界同步未恢复", {
        status: DELTA_STATUS.RESYNC,
        truncated: true
      });
    }
    const via = caught.via || "deltas";
    return repoOk({
      status: via === "snapshot" ? DELTA_STATUS.RESYNC : DELTA_STATUS.APPLIED,
      worldRevision: this._revision,
      truncated: true,
      recovered: true,
      via,
      applied: caught.applied || 0
    });
  }

  /**
   * **公开入口**：补齐缺失的增量（引擎收到截断增量时可先试补齐，补不齐再整包重拉）。
   *
   * 语义：补齐**总是从本地游标开始**（增量必须版本连续才能落地），
   * `since` 只用于诊断/对齐；`until` 指定要补齐到的目标版本。
   *
   * @param {number|null} [since] 调用方认为缺失的起始版本（缺省用本地游标）
   * @param {object} [opts] {until, world}
   * @returns {Promise<object>} {ok, via:"deltas"|"snapshot", worldRevision, applied, recovered}
   */
  async catchUpDeltas(since = null, { until = null, world = this._world } = {}) {
    // 注意：Number(null) === 0 → 必须显式排除 null/undefined
    const hasUntil = until !== null && until !== undefined && Number.isFinite(Number(until));
    const hasSince = since !== null && since !== undefined && Number.isFinite(Number(since));
    const target = hasUntil ? Number(until) : (hasSince ? Number(since) : null);
    const res = await this._catchUpDeltas(target, world, { inclusive: true });
    if (!res.ok) return res;
    return repoOk({
      ...res,
      since: hasSince ? Number(since) : this._revision
    });
  }

  /**
   * **公开入口**：应用一条可能是**截断**的增量。
   *
   * 截断 → 走补齐 / 整包重拉（不落地残缺数据）；完整 → 等价于 `applyWorldDelta`。
   *
   * @param {object} delta 服务端下发的增量（可能带 `truncated:true`）
   * @param {object} [opts] {world}
   */
  async applyTruncatedDelta(delta, { world = this._world } = {}) {
    const norm = this._normalizeDelta(delta);
    if (!norm.ok) {
      this._deltaStats.invalid += 1;
      const message = `服务端增量结构不合法：${norm.reason}`;
      this._lastFailure = { code: "INVALID_COMMAND", message, at: Date.now() };
      return repoFail("INVALID_COMMAND", message, { status: DELTA_STATUS.INVALID });
    }
    if (norm.truncated) return await this._handleTruncatedDelta(norm, world);
    return await this.applyWorldDelta(delta, { world });
  }

  /**
   * 跳号补齐：先按 since 拉缺失增量；补不齐则重拉快照（resync）。
   *
   * 服务端口径（Lead 拍板，`GET /api/orbit3/world/deltas?since=&until=`）：
   *   · `since`/`until` 都是**全局 worldRevision**；
   *   · `resyncRequired === true` 表示游标有缺口 → **必须整包重拉**（不做差量补）；
   *   · `operations` 与 `deltas` 是同内容别名，任选其一读即可；
   *   · 每条操作项的版本号取 `resultingRevision`。
   *
   * @param {number|null} [targetRevision] 补齐到的目标版本（缺省 = 以服务端返回的当前游标为准）
   * @param {object} [world] 覆盖绑定的世界
   * @param {object} [opts] {inclusive} 目标版本是否**含**在本次补齐范围内
   *        （inclusive=false：补到 target-1 即可，目标增量由调用方随后自己应用；
   *          inclusive=true ：补到 target（含）为止）
   * @private
   */
  async _catchUpDeltas(targetRevision = null, world = this._world, opts = {}) {
    const since = this._revision;
    const inclusive = opts.inclusive === true;
    // 注意：Number(null) === 0 → 必须显式排除 null/undefined
    const hasTarget = targetRevision !== null && targetRevision !== undefined
      && Number.isFinite(Number(targetRevision));
    const target = hasTarget ? Number(targetRevision) : null;
    const url = hasTarget
      ? `${this.endpoints.deltas}?since=${since}&until=${target}`
      : `${this.endpoints.deltas}?since=${since}`;
    const res = await this._request(url, { method: "GET", allowMissing: true });
    if (res.ok) {
      const body = res.body || {};
      // 服务端明确要求整包重拉（游标缺口）→ 不做差量补
      if (body.resyncRequired === true) {
        this._deltaStats.resync += 1;
        const reason = body.resyncReason || "服务端要求重新同步世界";
        const snap = await this._resyncSnapshot();
        if (!snap.ok) {
          return repoFail(snap.code || "SERVER", snap.message || reason, { status: DELTA_STATUS.RESYNC });
        }
        return repoOk({ recovered: true, via: "snapshot", worldRevision: this._revision, reason });
      }
      const list = Array.isArray(body.deltas) ? body.deltas
        : (Array.isArray(body.operations) ? body.operations : []);
      const norms = [];
      for (const raw of list) {
        const n = this._normalizeDelta(raw);
        if (n.ok) norms.push(n);
      }
      norms.sort((a, b) => a.worldRevision - b.worldRevision);
      let applied = 0;
      let gapRemains = false;
      for (const n of norms) {
        if (n.worldRevision <= this._revision) continue;
        if (n.operationId && this._seenOperations.has(n.operationId)) {
          // 自有回声/已应用：不重复落地，但游标必须推进，否则后续增量假跳号
          if (n.worldRevision === this._revision + 1) {
            if (this._optimisticEchoes.has(n.operationId)) this._echoConfirmed.add(n.operationId);
            this._revision = n.worldRevision;
            applied += 1;
          }
          continue;
        }
        if (n.worldRevision > this._revision + 1) { gapRemains = true; break; } // 仍然跳号 → 交给 resync
        await this._applyDeltaNow(n, world);
        applied += 1;
      }
      // 响应里可能带「受影响区块的最新整块数据」
      // （Lead 口径：chunks + worldRevision 判定安全套用）
      const chunkList = Array.isArray(body.chunks) ? body.chunks : [];
      for (const chunk of chunkList) {
        if (!chunk) continue;
        const coord = { x: chunk.cx | 0, y: chunk.cy | 0, z: chunk.cz | 0 };
        const bytes = decodeChunkBase64(chunk.data);
        const rev = Number.isFinite(chunk.worldRevision) ? chunk.worldRevision : this._revision;
        this._cacheChunkBytes(coord, bytes, rev);
        const key = chunkKey(coord);
        const localRev = this._chunkRevision.get(key);
        const localNotNewer = localRev === undefined || localRev <= rev;
        if (!this._chunkResident(this._world, coord) && localNotNewer) {
          // 被回收的区块 → 用服务端整块数据恢复（本地没有比它更新的状态）
          if (this._world && typeof this._world.restoreChunkBytes === "function") {
            this._world.restoreChunkBytes(coord, bytes);
          }
        }
      }
      // 补齐判定：
      //   · 有明确目标 → 补到 target-1 即可（目标增量本身随后由调用方应用）；
      //   · 无明确目标 → 以服务端返回的当前游标为准；补不上去就是缺口 → resync。
      const serverCursor = Number.isFinite(Number(body.worldRevision)) ? Number(body.worldRevision) : null;
      if (target !== null) {
        if (this._revision >= target - (inclusive ? 0 : 1)) {
          return repoOk({ recovered: true, via: "deltas", worldRevision: this._revision, applied });
        }
      } else if (serverCursor !== null) {
        if (this._revision >= serverCursor) {
          return repoOk({ recovered: true, via: "deltas", worldRevision: this._revision, applied });
        }
      } else if (!gapRemains) {
        return repoOk({ recovered: true, via: "deltas", worldRevision: this._revision, applied });
      }
    }
    // —— 补不齐 → 重拉快照 ——
    this._deltaStats.resync += 1;
    const snap = await this._resyncSnapshot();
    if (!snap.ok) {
      return repoFail(snap.code || "SERVER", snap.message || "增量补齐失败，世界同步未恢复");
    }
    return repoOk({ recovered: true, via: "snapshot", worldRevision: this._revision });
  }

  /**
   * 重拉快照并落进世界（provider 持有世界时自己落；否则交给调用方重载）。
   * @private
   */
  async _resyncSnapshot() {
    this._setNetState(NET_STATE.RECOVERING, { message: "正在重新同步世界" });
    const res = await this._request(this.endpoints.world, { method: "GET" });
    if (!res.ok) return repoFail(res.code, res.message, { status: res.status });
    const w = (res.body && res.body.world) || null;
    if (!w) return repoFail("SERVER", "服务端没有返回世界数据");
    const revision = Number.isFinite(w.revision) ? w.revision : 0;
    const chunks = Array.isArray(w.chunks) ? w.chunks : [];
    for (const chunk of chunks) {
      const bytes = decodeChunkBase64(chunk.data);
      // 快照区块同时进 LRU 缓存（之后被回收时可按需恢复，不必整包重拉）
      this._cacheChunkBytes({ x: chunk.cx, y: chunk.cy, z: chunk.cz }, bytes, revision);
      if (this._world && typeof this._world.applyChunkBytes === "function") {
        this._world.applyChunkBytes({ x: chunk.cx, y: chunk.cy, z: chunk.cz }, bytes);
      }
    }
    this._worldId = w.worldId || this._worldId;
    this._revision = revision;
    this._anchorRevision = revision;
    this._snapshotLoadedAt = Date.now();
    // provider 自己落的快照 → 可以立即放行缓冲增量
    this._snapshotCommitted = true;
    const flushed = await this._flushDeltaBuffer();
    this._setNetState(NET_STATE.ONLINE, { worldRevision: this._revision });
    return repoOk({ worldRevision: revision, chunks: chunks.length, flushed: flushed.flushed });
  }

  /**
   * 放行缓冲增量：按 worldRevision 升序应用 > 锚点的增量。
   * @private
   */
  async _flushDeltaBuffer() {
    if (!this._deltaBuffer.length) return { flushed: 0, pending: 0 };
    const sorted = this._deltaBuffer.slice().sort((a, b) => a.worldRevision - b.worldRevision);
    this._deltaBuffer = [];
    let flushed = 0;
    for (const n of sorted) {
      if (n.worldRevision <= (this._anchorRevision || 0)) { flushed += 1; continue; } // 快照里已经有了
      if (n.operationId && this._seenOperations.has(n.operationId)) {
        if (n.worldRevision === this._revision + 1) {
          if (this._optimisticEchoes.has(n.operationId)) this._echoConfirmed.add(n.operationId);
          this._revision = n.worldRevision;
        }
        flushed += 1; continue;
      }
      if (n.worldRevision <= this._revision) { flushed += 1; continue; } // 已经应用过
      if (n.worldRevision > this._revision + 1) {
        // 仍然跳号 → 放回缓冲区，等补齐
        this._deltaBuffer.push(n);
        continue;
      }
      await this._applyDeltaNow(n, this._world);
      flushed += 1;
    }
    this._deltaBuffer.sort((a, b) => a.worldRevision - b.worldRevision);
    return { flushed, pending: this._deltaBuffer.length };
  }

  /**
   * **快照落地确认**（增量缓冲的放行闸门）。
   *
   * 调用方必须在「把快照区块写进世界之后」调用：
   *   const res = await provider.loadWorld();   // 快照（含 anchorRevision）
   *   engine._applyRemoteChunks(res.chunks);     // 快照落地
   *   provider.commitSnapshot();                 // ← 放行缓冲中的增量
   * 顺序反了会让新修改被旧快照覆盖（规格 §13）。
   *
   * @returns {Promise<object>} {ok, flushed, pending, worldRevision}
   */
  async commitSnapshot() {
    this._snapshotCommitted = true;
    const flushed = await this._flushDeltaBuffer();
    return repoOk({
      flushed: flushed.flushed,
      pending: flushed.pending,
      worldRevision: this._revision,
      anchorRevision: this._anchorRevision
    });
  }

  /**
   * 处理服务端操作结果（world.operation.accepted / world.operation.rejected）。
   * 被拒绝时**本地不发生任何改变**（世界真值由服务端掌握）。
   *
   * @param {object} evt {operationId, accepted|status, code, message, worldRevision}
   */
  applyOperationResult(evt = {}) {
    const operationId = evt.operationId || null;
    const accepted = evt.accepted === true
      || evt.status === "accepted"
      || evt.status === "accepted_operation";
    const code = evt.code || null;
    const message = evt.message || (code ? orbit3Message(code) : "");
    if (operationId) {
      this._pending.delete(operationId);
      if (accepted) {
        this._rememberOperation(operationId, {
          accepted: [operationId],
          rejected: [],
          worldRevision: Number.isFinite(evt.worldRevision) ? evt.worldRevision : this._revision,
          operationId
        });
      }
    }
    if (Number.isFinite(evt.worldRevision)) {
      this._revision = Math.max(this._revision, evt.worldRevision);
    }
    if (!accepted) {
      this._deltaStats.rejected += 1;
      if (code) {
        this._lastFailure = { code, message, at: Date.now() };
        if (code === ORBIT3_CODES.CONFLICT || code === ORBIT3_CODES.TARGET_CONFLICT) {
          this._setNetState(NET_STATE.CONFLICT, { message });
        }
      }
      this._setSaveState(SAVE_STATE.ERROR, { message });
    } else {
      this._setSaveState(this._pending.size ? SAVE_STATE.PENDING : SAVE_STATE.SAVED, {
        worldRevision: this._revision
      });
    }
    const payload = this._emitOperationResult({
      accepted,
      operationId,
      code,
      message,
      worldRevision: this._revision,
      pending: this._pending.size
    });
    return repoOk(payload);
  }

  // ------------------------------------------------------------
  // 20.4B-3b：碰撞一致性 + 区块 LRU 内存治理
  // ------------------------------------------------------------

  /**
   * 注册本地角色碰撞体。
   * 远端权威增量落地后会**立即**对该身体做穿插解算
   * （对方把方块放在我脚下/身上时，不得卡死 / 不得穿模 / 不得掉进去）。
   *
   * @param {object|null} body {position:{x,y,z}, halfWidth, height, velocity?, onGround?}
   * @returns {object|null} 注册后的碰撞体
   */
  setCollisionBody(body) {
    this._collisionBody = body || null;
    return this._collisionBody;
  }

  /**
   * 订阅「穿插解算」事件（引擎侧可据此微调角色状态 / 提示）。
   * @param {(evt:object)=>void} fn
   * @returns {()=>void} 取消订阅
   */
  onCollisionFix(fn) {
    if (typeof fn !== "function") return () => {};
    this._collisionFixListeners.push(fn);
    return () => {
      const i = this._collisionFixListeners.indexOf(fn);
      if (i >= 0) this._collisionFixListeners.splice(i, 1);
    };
  }

  /**
   * 立即做一次穿插解算（没有身体 / 没有重叠时返回 null）。
   * @private
   */
  _reconcileCollision() {
    const body = this._collisionBody;
    if (!body || !this._world) return null;
    if (typeof this._world.resolveBodyPenetration !== "function") return null;
    let fix = null;
    try {
      fix = this._world.resolveBodyPenetration(body, {
        halfWidth: Number.isFinite(body.halfWidth) ? body.halfWidth : null,
        height: Number.isFinite(body.height) ? body.height : null
      });
    } catch {
      return null;
    }
    if (!fix || !fix.resolved) return null;
    this._lastCollisionFix = { ...fix, at: Date.now() };
    for (const fn of this._collisionFixListeners) {
      try { fn({ ...fix }); } catch { /* 监听者异常不影响同步 */ }
    }
    return { ...fix };
  }

  /**
   * 把区块字节放进 LRU 缓存（回收后按需恢复用）。
   * @private
   */
  _cacheChunkBytes(coord, bytes, worldRevision = null) {
    if (!coord || !bytes) return null;
    const key = chunkKey(coord);
    const rev = Number.isFinite(worldRevision)
      ? worldRevision
      : (this._chunkRevision.get(key) ?? this._revision);
    this._chunkCache.delete(key);
    this._chunkCache.set(key, {
      coord: { x: coord.x, y: coord.y, z: coord.z },
      bytes,
      worldRevision: rev
    });
    while (this._chunkCache.size > this._chunkCacheLimit) {
      const oldest = this._chunkCache.keys().next();
      if (oldest.done) break;
      this._chunkCache.delete(oldest.value);
    }
    return key;
  }

  /**
   * 读缓存里的区块字节（命中即刷新 LRU 顺序）。
   * @param {{x:number,y:number,z:number}} coord
   * @returns {{coord:object, bytes:Uint8Array, worldRevision:number}|null}
   */
  getCachedChunkBytes(coord) {
    if (!coord) return null;
    const key = chunkKey(coord);
    const entry = this._chunkCache.get(key);
    if (!entry) return null;
    this._chunkCache.delete(key);
    this._chunkCache.set(key, entry);
    return entry;
  }

  /**
   * 该区块是否仍驻留在世界里。
   * @private
   */
  _chunkResident(world, coord) {
    if (!world || typeof world.chunkAt !== "function") return true;
    const probe = world.chunkAt(coord.x * 16, coord.y * 16, coord.z * 16, false);
    return !!probe;
  }

  /**
   * **应用增量前**确保目标格所在区块都驻留。
   * 被 LRU 回收过的区块若不先恢复，区块里其它格子会一起丢。
   * @private
   */
  async _ensureChunkResidency(world, cells) {
    if (!world || typeof world.chunkAt !== "function") return [];
    const coords = new Map();
    for (const cell of cells || []) {
      const coord = chunkCoordOf(cell.x, cell.y, cell.z);
      coords.set(chunkKey(coord), coord);
    }
    const restored = [];
    for (const coord of coords.values()) {
      if (this._chunkResident(world, coord)) continue;
      const res = await this.rehydrateChunk(coord);
      // via === "absent"：该区块从未被回收过 → 本地本来就没有它 → 不算"恢复"
      if (res && res.ok && res.via !== "absent") restored.push(coord);
    }
    return restored;
  }

  /**
   * **按需恢复被回收的区块**（长时运行内存治理的重拉口径）。
   *
   * 规则（与 Lead 口径一致：`/api/orbit3/world/deltas` 的 chunks + `worldRevision` 判定）：
   *   ① 区块仍驻留 → 直接返回（无需网络）；
   *   ② 本地缓存里有该区块，且**该区块本地最后一次改动版本 <= 缓存版本**
   *      → 缓存数据可以直接套用（不会丢掉本地已应用的更新）；
   *   ③ 缓存比本地已应用的新鲜度更旧（本地之后又改过这个区块）
   *      → 缓存不可用 → 整包重拉 `GET /api/orbit3/world`；
   *   ④ 什么都没有 → 整包重拉。
   *
   * @param {{x:number,y:number,z:number}} coord 区块坐标
   * @returns {Promise<object>} {ok, coord, via, worldRevision}
   */
  async rehydrateChunk(coord) {
    const world = this._world;
    if (!world) return repoFail("NO_WORLD", "没有绑定世界，无法恢复区块");
    if (!coord) return repoFail("INVALID_TARGET", "区块坐标无效");
    if (this._chunkResident(world, coord)) {
      if (typeof world.markChunkUsed === "function") world.markChunkUsed(coord);
      return repoOk({ coord, via: "resident", worldRevision: this._revision });
    }
    const key = chunkKey(coord);
    const entry = this.getCachedChunkBytes(coord);
    if (entry) {
      const localRev = this._chunkRevision.get(key);
      const localFresh = localRev === undefined || localRev <= entry.worldRevision;
      if (localFresh) {
        if (typeof world.restoreChunkBytes === "function") world.restoreChunkBytes(coord, entry.bytes);
        else if (typeof world.applyChunkBytes === "function") world.applyChunkBytes(coord, entry.bytes);
        this._evictedChunks.delete(key);
        return repoOk({ coord, via: "cache", worldRevision: entry.worldRevision });
      }
    }
    // 从未被回收过 → 本地本来就没有这块数据 → 无需恢复（直接写入即可；
    // 也避免"整包重拉后服务端仍然没有该区块"造成的反复重拉循环）
    if (!this._evictedChunks.has(key)) {
      return repoOk({ coord, via: "absent", worldRevision: this._revision });
    }
    // 缓存不可用 → 整包重拉（重拉会顺带把全部区块重新缓存）
    const snap = await this._resyncSnapshot();
    if (!snap.ok) return repoFail(snap.code || "SERVER", snap.message || "区块恢复失败");
    this._evictedChunks.delete(key);
    return repoOk({
      coord,
      via: "snapshot",
      restored: this._chunkResident(world, coord),
      worldRevision: this._revision
    });
  }

  /**
   * 确保某个区块驻留（对外别名）。
   * @param {{x:number,y:number,z:number}} coord
   */
  async ensureChunkResident(coord) {
    return await this.rehydrateChunk(coord);
  }

  /**
   * **回收超出上限的区块**（长时运行内存治理）。
   * 回收只删数据，字节进 LRU 缓存，需要时可按需恢复（不必整包重拉）。
   *
   * @param {object} [opts]
   * @param {number} [opts.limit] 驻留上限（默认构造时的 chunkLimit；0 = 不限制）
   * @param {number} [opts.keepRadius=1] 角色所在区块的保护半径（块）
   * @returns {Promise<object>} {ok, evicted, resident, cached}
   */
  async pruneChunks({ limit = this._chunkLimit, keepRadius = 1 } = {}) {
    const world = this._world;
    if (!world || typeof world.pruneChunks !== "function") {
      return repoOk({ evicted: [], resident: 0, skipped: true });
    }
    const keep = new Set();
    const body = this._collisionBody;
    if (body && body.position) {
      const c = chunkCoordOf(body.position.x, body.position.y, body.position.z);
      const r = Math.max(0, keepRadius | 0);
      for (let dx = -r; dx <= r; dx += 1) {
        for (let dy = -r; dy <= r; dy += 1) {
          for (let dz = -r; dz <= r; dz += 1) {
            keep.add(chunkKey({ x: c.x + dx, y: c.y + dy, z: c.z + dz }));
          }
        }
      }
    }
    const res = world.pruneChunks({ limit, keep });
    // 回收的字节进缓存（按需恢复用）；并记录"这块被回收过"
    for (const item of res.evicted || []) {
      this._cacheChunkBytes(item.coord, item.bytes, this._chunkRevision.get(item.key) ?? this._revision);
      this._evictedChunks.add(item.key);
    }
    return repoOk({
      evicted: (res.evicted || []).map((e) => ({ key: e.key, coord: e.coord })),
      resident: res.resident,
      cached: this._chunkCache.size
    });
  }

  /**
   * 客户端内存统计（调试面板 / 自测用）。
   */
  chunkMemoryStats() {
    const world = this._world;
    const residency = world && typeof world.chunkResidency === "function"
      ? world.chunkResidency()
      : { resident: 0, limit: this._chunkLimit, tracked: 0 };
    let cacheBytes = 0;
    for (const entry of this._chunkCache.values()) {
      cacheBytes += entry.bytes ? entry.bytes.length : 0;
    }
    return {
      resident: residency.resident,
      limit: residency.limit,
      tracked: residency.tracked,
      cached: this._chunkCache.size,
      cacheLimit: this._chunkCacheLimit,
      cacheBytes,
      appliedHistory: this._applied.size,
      seenOperations: this._seenOperations.size,
      operationHistoryLimit: this._operationHistoryLimit,
      pending: this._pending.size,
      worldRevision: this._revision
    };
  }

  // ------------------------------------------------------------
  // 本地存档（服务端权威模式下不写本地存档）
  // ------------------------------------------------------------

  saveLocal() {
    // 服务端权威：世界真值在服务端，客户端不落本地存档，
    // 也不得把未确认的修改伪装成已保存（契约 §6）。
    this._setSaveState(SAVE_STATE.IDLE, { message: "服务端权威世界，无需本地存档" });
    return repoOk({ skipped: true });
  }

  clearLocal() {
    this._applied.clear();
    this._pending.clear();
    this._targetVersions.clear();
    this._removals.clear();
    return repoOk();
  }
}

/** 便捷工厂。 */
export function createRemoteWorldProvider(options = {}) {
  return new RemoteWorldProvider(options);
}
