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
// 硬规则（契约 §6）：
//   · 服务端确认之前，**本地世界不得发生任何写入**（由引擎保证：
//     先 prepare 命令 → 提交 → 确认后 applyRemote）。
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
  repoOk,
  repoFail
} from "./world-repository.mjs";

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
  demolitionCancel: "/api/orbit3/demolition/cancel"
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
   */
  constructor({ baseUrl = "", fetchImpl = null, endpoints = null, onState = null, worldId = null } = {}) {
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
  toTransportCommand(internal, { actorPosition = null } = {}) {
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
      expectedTargetVersion: this._targetVersion(target),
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
      this._applied.set(cmd.operationId, {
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
  async completeRemoval({ cell, blockId = null, actorPosition = null } = {}) {
    if (!cell) return repoFail(ORBIT3_CODES.INVALID_TARGET, orbit3Message(ORBIT3_CODES.INVALID_TARGET));
    const key = `${cell.x},${cell.y},${cell.z}`;
    const session = this._removals.get(key) || null;
    if (!session || !session.sessionId) {
      return repoFail(ORBIT3_CODES.INVALID_COMMAND, "还没有开始拆除，请先长按目标方块");
    }
    const position = actorPosition || this._lastPosition;
    const operationId = makeOperationId("rm");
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
          expectedTargetVersion: this._targetVersion(cell),
          ...(position ? { actorPosition: position } : {})
        }
      });
      if (res.ok) {
        const data = res.body || {};
        if (Number.isFinite(data.worldRevision)) this._revision = data.worldRevision;
        this._bumpTargetVersion(cell);
        this._removals.delete(key);
        this._applied.set(operationId, {
          accepted: [operationId],
          rejected: [],
          worldRevision: this._revision,
          operationId
        });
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
    if (res.ok) return repoOk({ serverCancelled: true, sessionId: sid });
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
