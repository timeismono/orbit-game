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
