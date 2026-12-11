// ============================================================
// ORBIT 3.0 · engine3d/world/world-repository —— 世界仓储抽象
// 职责：定义「世界数据访问层」的**唯一接口形状**。
//   引擎（engine/index.mjs）只面向本抽象编程：
//     - 游客试玩 → LocalWorldProvider（存档只在本浏览器）
//     - 正式情侣世界 → RemoteWorldProvider（服务端权威）
//   两种模式**共用同一套**体素渲染 / 区块网格 / 碰撞寻路 /
//   建造预览 / 操作状态机 / 角色猫模型 / 镜头与输入 ——
//   本文件只替换「数据从哪里来、谁能拍板」，不复制引擎。
//
// 状态机（20.4A §16）：
//   net-state  guest / connecting / online / recovering /
//              offline / conflict
//   save-state idle / pending / saving / saved / error
//
// 依赖方向：world → persistence / orbit3-protocol（纯模块，不依赖 three）。
// ============================================================

/** 仓储种类。 */
export const WORLD_REPO_KIND = Object.freeze({
  LOCAL: "local",
  REMOTE: "remote"
});

/** 网络状态（HUD 状态位）。 */
export const NET_STATE = Object.freeze({
  /** 游客试玩：完全本地，不连正式世界。 */
  GUEST: "guest",
  /** 正在连接正式世界。 */
  CONNECTING: "connecting",
  /** 已连接，服务端权威生效。 */
  ONLINE: "online",
  /** 正在恢复世界状态（拉取快照 / 增量）。 */
  RECOVERING: "recovering",
  /** 网络已断开（未确认的修改不会落盘）。 */
  OFFLINE: "offline",
  /** 操作冲突（目标已被别人改动，请重新选择）。 */
  CONFLICT: "conflict"
});

/** 存档状态（HUD 状态位）。 */
export const SAVE_STATE = Object.freeze({
  IDLE: "idle",
  /** 有未落盘的改动。 */
  PENDING: "pending",
  /** 正在落盘 / 正在提交。 */
  SAVING: "saving",
  /** 已保存（本地存档或服务端已确认）。 */
  SAVED: "saved",
  /** 落盘失败。 */
  ERROR: "error"
});

/**
 * 增量应用结果状态（20.4B-3）。
 * 客户端据此区分「已应用 / 重复 / 过期 / 缓冲中 / 跳号待补齐 / 已重同步」。
 */
export const DELTA_STATUS = Object.freeze({
  /** 已写入世界（权威真值）。 */
  APPLIED: "applied",
  /** 同一 operationId 重复到达 → 幂等忽略。 */
  DUPLICATE: "duplicate",
  /** worldRevision 比本地游标旧 → 乱序/过期，忽略。 */
  STALE: "stale",
  /** 快照尚未落地 → 增量进缓冲区，等待 commitSnapshot()。 */
  BUFFERED: "buffered",
  /** worldRevision 跳号 → 已发起补齐（deltas 接口 / 快照重拉）。 */
  GAP: "gap",
  /** 补齐失败 → 已重拉快照（resync）。 */
  RESYNC: "resync",
  /** 增量本身不合法（缺字段 / 结构错误）。 */
  INVALID: "invalid",
  /** 服务端明确拒绝了这次操作 → 本地不改变。 */
  REJECTED: "rejected"
});

/** 统一的成功结果。 */
export function repoOk(data = {}) {
  return { ok: true, ...data };
}

/** 统一的失败结果（错误码取自 ORBIT3_CODES 的同一张表）。 */
export function repoFail(code, message = "", extra = {}) {
  return { ok: false, code: code || "SERVER", message: message || "", ...extra };
}

/**
 * 世界仓储抽象基类。
 *
 * 子类契约（Local / Remote 必须同构）：
 *   loadWorld()                  → {ok, worldId, seed, edits, revision, worldType, ...}
 *   submit(commands)             → {ok, accepted:[operationId], rejected:[{operationId,code,message}], worldRevision}
 *   startRemoval(params)         → {ok, removalId, earliestCompleteAt, seconds}
 *   completeRemoval(params)      → {ok, worldRevision}
 *   cancelRemoval(params)        → {ok}
 *   reportPosition(position)     → {ok}
 *   saveLocal(doc)               → {ok, revision}
 *   clearLocal()                 → {ok}
 *
 * 语义约定：
 *   - `submit` 返回 accepted 之前，**本地世界不得发生任何写入**
 *     （远端权威模式的硬要求；本地模式由引擎直接走会话落地）。
 *   - 任何失败都必须给出明确 code + 中文 message，
 *     **不得静默假成功**（契约 §6）。
 */
export class WorldRepository {
  /**
   * @param {object} opts
   * @param {string|null} [opts.worldId] 世界 id（服务端模式下由服务端下发）
   * @param {string} [opts.kind] WORLD_REPO_KIND
   * @param {(evt:object)=>void} [opts.onState] 状态变化回调
   */
  constructor({ worldId = null, kind = WORLD_REPO_KIND.LOCAL, onState = null } = {}) {
    // 注意：子类（远端仓储）会用 getter 覆盖 worldId，所以基类只写内部字段，
    // 绝不直接 `this.worldId = ...`（严格模式下会抛 TypeError）。
    this._worldId = worldId || null;
    this.kind = kind;
    this.onState = onState || null;
    this._netState = kind === WORLD_REPO_KIND.LOCAL ? NET_STATE.GUEST : NET_STATE.IDLE;
    this._saveState = SAVE_STATE.IDLE;
    this._listeners = new Set();
    /** 增量订阅者（20.4B-3：net-client 把服务端广播的 world.delta 喂进来）。 */
    this._deltaListeners = new Set();
    /** 操作结果订阅者（world.operation.accepted / rejected）。 */
    this._operationListeners = new Set();
  }

  /** 当前网络状态。 */
  get netState() { return this._netState; }

  /** 当前世界 id（服务端模式下由服务端下发）。 */
  get worldId() { return this._worldId; }

  set worldId(value) { this._worldId = value; }

  /** 当前存档状态。 */
  get saveState() { return this._saveState; }

  /**
   * 世界模式（游客 / 正式世界）。
   * 游客 = "guest"；远端仓储会覆盖成服务端下发的 personal / couple / dev。
   */
  get mode() {
    return this.kind === WORLD_REPO_KIND.REMOTE ? "remote" : "guest";
  }

  /** 是否服务端权威（true = 修改必须先过服务端确认）。 */
  isAuthoritative() {
    return this.kind === WORLD_REPO_KIND.REMOTE;
  }

  /**
   * 订阅状态变化（net-state / save-state）。
   * @param {(evt:object)=>void} fn
   * @returns {()=>void} 取消订阅
   */
  onStateChange(fn) {
    if (typeof fn !== "function") return () => {};
    this._listeners.add(fn);
    return () => { this._listeners.delete(fn); };
  }

  // ------------------------------------------------------------
  // 增量与操作结果（20.4B-3）
  // ------------------------------------------------------------

  /**
   * 订阅「已应用的权威增量」。
   * net-client 收到服务端广播 world.delta 时调用 `applyWorldDelta()`，
   * 落库成功后这里会广播 {status:"applied", cells, chunks, worldRevision}。
   * @param {(evt:object)=>void} fn
   * @returns {()=>void} 取消订阅
   */
  onDelta(fn) {
    if (typeof fn !== "function") return () => {};
    this._deltaListeners.add(fn);
    return () => { this._deltaListeners.delete(fn); };
  }

  /**
   * 订阅「服务端操作结果」（world.operation.accepted / world.operation.rejected）。
   * @param {(evt:object)=>void} fn
   * @returns {()=>void} 取消订阅
   */
  onOperationResult(fn) {
    if (typeof fn !== "function") return () => {};
    this._operationListeners.add(fn);
    return () => { this._operationListeners.delete(fn); };
  }

  /** 派发一次增量事件。 */
  _emitDelta(evt) {
    const payload = { at: Date.now(), ...evt };
    for (const fn of this._deltaListeners) {
      try { fn(payload); } catch { /* 订阅者异常不影响仓储 */ }
    }
    return payload;
  }

  /** 派发一次操作结果事件。 */
  _emitOperationResult(evt) {
    const payload = { at: Date.now(), ...evt };
    for (const fn of this._operationListeners) {
      try { fn(payload); } catch { /* 同上 */ }
    }
    return payload;
  }

  /**
   * 应用一条服务端权威增量。
   * 本地仓储（游客模式）没有服务端增量，默认不支持。
   * @param {object} delta
   */
  async applyWorldDelta(delta) { // eslint-disable-line no-unused-vars
    return repoFail("INVALID_COMMAND", "当前仓储模式不支持服务端增量");
  }

  /**
   * 绑定体素世界（远端仓储据此把增量直接写进世界真值）。
   * @param {object|null} world
   */
  attachWorld(world) { // eslint-disable-line no-unused-vars
    return false;
  }

  /**
   * 快照落地确认（增量缓冲的放行闸门）。
   * 调用方必须在**把快照区块写进世界之后**调用，否则缓冲中的增量
   * 会先于快照落地，导致新修改被旧快照覆盖（规格 §13）。
   */
  commitSnapshot() {
    return repoOk({ flushed: 0 });
  }

  /** 当前待确认操作数（调试面板用）。 */
  get pendingOperationCount() { return 0; }

  /** 快照锚点版本（拉取快照时的 worldRevision）。 */
  get anchorRevision() { return null; }

  /** 派发状态变化。 */
  _emitState(kind, state, detail = {}) {
    const evt = {
      kind,
      state,
      mode: detail.mode || (this.kind === WORLD_REPO_KIND.REMOTE ? "remote" : "guest"),
      worldId: detail.worldId !== undefined ? detail.worldId : this.worldId,
      worldRevision: detail.worldRevision !== undefined ? detail.worldRevision : null,
      message: detail.message || "",
      at: Date.now()
    };
    for (const fn of this._listeners) {
      try { fn(evt); } catch { /* 订阅者异常不影响仓储 */ }
    }
    if (this.onState) {
      try { this.onState(evt); } catch { /* 同上 */ }
    }
    return evt;
  }

  /** 设置网络状态（相同值不重复广播）。 */
  _setNetState(state, detail = {}) {
    if (this._netState === state) return this._netState;
    this._netState = state;
    this._emitState("net", state, detail);
    return state;
  }

  /** 设置存档状态（相同值不重复广播）。 */
  _setSaveState(state, detail = {}) {
    if (this._saveState === state) return this._saveState;
    this._saveState = state;
    this._emitState("save", state, detail);
    return state;
  }

  // ------------------------------------------------------------
  // 抽象接口（子类必须实现）
  // ------------------------------------------------------------

  /** 载入世界（种子 + 编辑增量 + 版本）。 */
  async loadWorld() { // eslint-disable-line no-unused-vars
    throw new Error("WorldRepository.loadWorld 未实现");
  }

  /** 提交一批世界命令，等待权威确认。 */
  async submit(commands) { // eslint-disable-line no-unused-vars
    throw new Error("WorldRepository.submit 未实现");
  }

  /** 开始一次服务端拆除会话。 */
  async startRemoval(params) { // eslint-disable-line no-unused-vars
    throw new Error("WorldRepository.startRemoval 未实现");
  }

  /** 完成拆除（服务端二次校验后正式拆除）。 */
  async completeRemoval(params) { // eslint-disable-line no-unused-vars
    throw new Error("WorldRepository.completeRemoval 未实现");
  }

  /** 取消拆除会话。 */
  async cancelRemoval(params) { // eslint-disable-line no-unused-vars
    throw new Error("WorldRepository.cancelRemoval 未实现");
  }

  /** 上报角色位置（服务端做距离 / 视线校验的依据）。 */
  async reportPosition(position) { // eslint-disable-line no-unused-vars
    throw new Error("WorldRepository.reportPosition 未实现");
  }

  /** 落盘（本地存档；服务端权威模式下由服务端负责）。 */
  saveLocal(doc) { // eslint-disable-line no-unused-vars
    throw new Error("WorldRepository.saveLocal 未实现");
  }

  /** 清空本地存档。 */
  clearLocal() {
    return repoOk();
  }
}
