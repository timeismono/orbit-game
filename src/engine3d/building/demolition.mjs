// ============================================================
// ORBIT 3.0 · engine3d/building/demolition —— 拆除进度（纯逻辑）
// 职责：把「长按拆除」这件事变成可测的纯状态机：
//   - 按材质查拆除耗时（TUNING.demolition.seconds，工具函数
//     demolitionSecondsFor）
//   - 进度推进与钳位
//   - 取消条件：松手 / 换目标 / 超距 / 退出拆除模式 / 世界版本变化
//     / 镜头移动 / 捏合缩放 / 打开面板 / 目标被改 / 丢失视线
//   - 不可破坏方块（基岩）拒绝开始
//   - 目标锁定（20.3B-01）：begin 之后目标与进度不再被射线重算改写；
//     tick() 自身不做任何射线检测，视线/存在性由外部 validate 回调负责。
//   - 进度不可被外部状态重置（20.3B-02）：begin/retarget 之后，
//     每帧 tick() 只累加 elapsed；重复 begin（同一目标或换目标）
//     在 lockTarget 模式下都被拒绝，进度原样保留。
// 该模块不 import three，可在 Node 中直接单测。
// 引擎接线方式见同目录 README 注释与最终报告（§⑤）。
// ============================================================

import { TUNING, demolitionSecondsFor } from "../config/tuning.mjs";
import { blockDef } from "../voxel/blocks.mjs";
import { distanceToCell, isIndestructibleBlock } from "./rules.mjs";

/** 拆除流程的固定理由字符串（HUD 提示按此映射）。 */
export const DEMOLISH_REASONS = Object.freeze({
  /** 松开操作（长按结束）。 */
  RELEASE: "release",
  /** 目标格切换。 */
  TARGET_CHANGE: "target-change",
  /** 超出拆除距离。 */
  OUT_OF_RANGE: "out-of-range",
  /** 退出拆除模式。 */
  MODE_EXIT: "mode-exit",
  /** 目标版本（世界 revision）发生变化。 */
  VERSION_CHANGE: "version-change",
  /** 正常完成（拆除成功）。 */
  COMPLETED: "completed",
  /** 不可破坏方块（基岩）：拒绝开始。 */
  INDESTRUCTIBLE: "indestructible",
  /** 不可破坏的兼容别名（旧口径）。 */
  UNBREAKABLE: "unbreakable",
  // ---- 20.3B-01：长按手势相关的新增取消理由 ----
  /** 玩家主动旋转镜头（拖动超出抖动容差）。 */
  CAMERA_MOVE: "camera-move",
  /** 双指缩放（捏合）。 */
  PINCH: "pinch",
  /** 打开了面板 / 弹窗（输入焦点被夺走）。 */
  MODAL_OPEN: "modal-open",
  /** 目标被其它操作修改或移除。 */
  TARGET_MODIFIED: "target-modified",
  /** 目标不再满足合法视线（被新方块挡住等）。 */
  LOST_SIGHT: "lost-sight",
  /** 处于不接受拆除输入的状态（交互模式 / UI 抢占等）。 */
  MODE_BLOCKED: "mode-blocked",
  /** 目标本身已失效（方块没了 / 不是实体格）。 */
  INVALID_TARGET: "invalid-target"
});

/** 理由 -> TUNING.demolition.cancelOn* 开关名。 */
const REASON_SWITCH = Object.freeze({
  [DEMOLISH_REASONS.RELEASE]: "cancelOnRelease",
  [DEMOLISH_REASONS.TARGET_CHANGE]: "cancelOnTargetChange",
  [DEMOLISH_REASONS.OUT_OF_RANGE]: "cancelOnOutOfRange",
  [DEMOLISH_REASONS.MODE_EXIT]: "cancelOnModeExit",
  [DEMOLISH_REASONS.VERSION_CHANGE]: "cancelOnVersionChange",
  [DEMOLISH_REASONS.CAMERA_MOVE]: "cancelOnCameraMove",
  [DEMOLISH_REASONS.PINCH]: "cancelOnPinch",
  [DEMOLISH_REASONS.MODAL_OPEN]: "cancelOnModalOpen",
  [DEMOLISH_REASONS.TARGET_MODIFIED]: "cancelOnTargetModified",
  [DEMOLISH_REASONS.LOST_SIGHT]: "cancelOnLostSight"
});

/** 该取消理由是否被 TUNING 开关允许（未登记的理由一律允许）。 */
function cancelEnabled(reason) {
  const key = REASON_SWITCH[reason];
  if (!key) return true;
  return TUNING.demolition[key] !== false;
}

/**
 * 进度计算（0..1 钳位）。
 * @param {number} elapsedSeconds 已用时间（秒）
 * @param {number} durationSeconds 总耗时（秒）；Infinity = 永不完成
 * @returns {number} 0..1
 */
export function removalProgress(elapsedSeconds, durationSeconds) {
  const e = Number.isFinite(elapsedSeconds) ? Math.max(0, elapsedSeconds) : 0;
  if (!Number.isFinite(durationSeconds)) return 0;   // 无限耗时（不可破坏）永不推进
  if (durationSeconds <= 0) return 1;                // 零耗时 = 立即完成
  const p = e / durationSeconds;
  if (!Number.isFinite(p) || p <= 0) return 0;
  return p >= 1 ? 1 : p;
}

/**
 * 方块的拆除耗时（秒）。不可破坏返回 Infinity。
 * @param {number} blockId 方块 id（数值）
 * @returns {number} 秒；Infinity = 不可破坏
 */
export function removalSecondsForBlock(blockId) {
  if (isIndestructibleBlock(blockId)) return TUNING.demolition.unbreakable;
  const def = blockDef(blockId);
  const seconds = demolitionSecondsFor(def ? def.id : "");
  return Number.isFinite(seconds) ? seconds : TUNING.demolition.unbreakable;
}

/** 方块是否不可破坏（防御式：def.indestructible === true）。 */
export function isUnbreakableBlock(blockId) {
  if (isIndestructibleBlock(blockId)) return true;
  return !Number.isFinite(removalSecondsForBlock(blockId));
}

function sameCell(a, b) {
  return !!a && !!b && a.x === b.x && a.y === b.y && a.z === b.z;
}

/**
 * 拆除进度跟踪器（一次长按 = 一个目标格）。
 *
 * 构造参数：
 * @param {object} [opts]
 * @param {Function} [opts.getRevision] 返回世界版本号（用于版本变化取消）
 * @param {Function} [opts.getActorPosition] 返回角色脚底位置 {x,y,z}（用于超距取消）
 * @param {Function} [opts.onComplete] 完成回调 (cell, blockId)
 * @param {Function} [opts.onCancel] 取消回调 (reason, cell)
 * @param {Function} [opts.onProgress] 进度回调 (progress 0..1, cell)
 * @param {Function} [opts.validate] 目标持续校验回调 (locked) => null | reason
 *   返回 null 表示继续推进；返回理由字符串（如 "target-modified" / "lost-sight"）
 *   表示取消拆除。**本模块自身不做任何射线检测**，视线/存在性由调用方校验。
 * @param {boolean} [opts.lockTarget] 锁定目标（20.3B-01 默认 true）：
 *   一旦 begin 成功，后续任何「射线重算」都不能改变目标，也不能重置进度。
 * @param {number} [opts.maxDistance] 拆除距离上限，默认 TUNING.range.remove
 * @param {number} [opts.verticalWeight] 垂直权重，默认 TUNING.range.verticalWeight
 */
export class DemolitionTracker {
  constructor({
    getRevision = () => 0,
    getActorPosition = () => null,
    onComplete = null,
    onCancel = null,
    onProgress = null,
    validate = null,
    lockTarget = true,
    maxDistance = TUNING.range.remove,
    verticalWeight = TUNING.range.verticalWeight
  } = {}) {
    this.getRevision = getRevision;
    this.getActorPosition = getActorPosition;
    this.onComplete = onComplete;
    this.onCancel = onCancel;
    this.onProgress = onProgress;
    this.validate = typeof validate === "function" ? validate : null;
    this.lockTarget = lockTarget !== false;
    this.maxDistance = Number.isFinite(maxDistance) ? maxDistance : TUNING.range.remove;
    this.verticalWeight = Number.isFinite(verticalWeight) ? verticalWeight : TUNING.range.verticalWeight;
    /** @type {null | {cell:object, blockId:number, duration:number, elapsed:number, revision:number, meta:object}} */
    this.active = null;
    this.lastReason = null;
  }

  /** 当前是否正在拆除。 */
  get isActive() { return !!this.active; }

  /** 当前进度 0..1（无目标时为 0）。 */
  get progress() {
    if (!this.active) return 0;
    return removalProgress(this.active.elapsed, this.active.duration);
  }

  /** 当前目标 {cell, blockId} 或 null。 */
  get target() {
    if (!this.active) return null;
    return { cell: { ...this.active.cell }, blockId: this.active.blockId };
  }

  /**
   * 锁定中的目标快照（20.3B-01）：
   * {cell, blockId, revision, meta} 或 null。
   * begin 之后该对象不再变化 —— 射线重算不得改写它。
   */
  get locked() {
    if (!this.active) return null;
    return {
      cell: { ...this.active.cell },
      blockId: this.active.blockId,
      revision: this.active.revision,
      meta: { ...(this.active.meta || {}) }
    };
  }

  /** 当前目标已用时间（秒）。 */
  get elapsed() { return this.active ? this.active.elapsed : 0; }

  /**
   * 状态快照（调试面板 / HUD 用）。
   * 20.3B-02：便于引擎确认「进度是否被外部状态重置」——
   * 快照里的 elapsed 只增不减（除取消/完成后归零）。
   */
  snapshot() {
    return {
      isActive: this.isActive,
      progress: this.progress,
      elapsed: this.elapsed,
      target: this.target,
      locked: this.locked,
      lastReason: this.lastReason
    };
  }

  /**
   * 开始一次拆除。
   * @param {{x:number,y:number,z:number}} cell 目标格
   * @param {number} blockId 目标方块 id
   * @param {number} durationSeconds 拆除耗时（秒）；Infinity = 不可破坏
   * @param {object} [meta] 附加信息（如 { sightOrigin }），随目标一起锁定
   * @returns {boolean} 是否成功开始（false = 拒绝 / 未开始 / 目标已锁定）
   */
  begin(cell, blockId, durationSeconds, meta = {}) {
    if (!cell || !Number.isFinite(cell.x) || !Number.isFinite(cell.y) || !Number.isFinite(cell.z)) {
      this._fireCancel(DEMOLISH_REASONS.INVALID_TARGET, cell);
      return false;
    }
    const duration = Number(durationSeconds);
    // 不可破坏：时长无穷 或 方块被标记 indestructible
    if (!Number.isFinite(duration) || duration < 0) {
      this._fireCancel(DEMOLISH_REASONS.INDESTRUCTIBLE, cell);
      return false;
    }
    if (isUnbreakableBlock(blockId)) {
      this._fireCancel(DEMOLISH_REASONS.INDESTRUCTIBLE, cell);
      return false;
    }
    if (this.active) {
      // 同一目标：进度继续（重复 begin 不得重置进度）
      if (sameCell(this.active.cell, cell)) return false;
      // 换目标：20.3B-01 起默认「锁定」—— 射线重算不得改写正在拆除的目标，
      // 进度也不重置；确需切换请显式调用 retarget()。
      if (this.lockTarget) return false;
      if (!TUNING.demolition.cancelOnTargetChange) return false;
      this.cancel(DEMOLISH_REASONS.TARGET_CHANGE);
    }
    this.active = {
      cell: { x: cell.x, y: cell.y, z: cell.z },
      blockId,
      duration,
      elapsed: 0,
      revision: this._revision(),
      meta: { ...(meta || {}) }
    };
    this.lastReason = null;
    if (this._outOfRange()) {
      this.cancel(DEMOLISH_REASONS.OUT_OF_RANGE);
      return false;
    }
    this._fireProgress(this.progress);
    return true;
  }

  /**
   * 显式切换拆除目标（先取消旧目标，再开始新目标）。
   * 与 begin() 的区别：begin() 在锁定模式下拒绝换目标，retarget() 一定切换。
   * @returns {boolean} 是否切换成功
   */
  retarget(cell, blockId, durationSeconds, meta = {}) {
    if (this.active) {
      if (!TUNING.demolition.cancelOnTargetChange) return false;
      this.cancel(DEMOLISH_REASONS.TARGET_CHANGE);
    }
    return this.begin(cell, blockId, durationSeconds, meta);
  }

  /**
   * 推进进度（每帧调用）。
   * **本方法不做任何射线检测**：只校验 ①世界版本 ②拆除距离 ③外部 validate 回调。
   * @param {number} dt 帧间隔（秒）
   * @returns {number} 当前进度 0..1
   */
  tick(dt) {
    if (!this.active) return 0;
    const step = Number.isFinite(dt) ? Math.max(0, dt) : 0;
    if (TUNING.demolition.cancelOnVersionChange) {
      const rev = this._revision();
      if (rev !== this.active.revision) {
        this.cancel(DEMOLISH_REASONS.VERSION_CHANGE);
        return 0;
      }
    }
    if (TUNING.demolition.cancelOnOutOfRange && this._outOfRange()) {
      this.cancel(DEMOLISH_REASONS.OUT_OF_RANGE);
      return 0;
    }
    // ③ 外部校验器（目标是否还在 / 视线是否仍成立）：返回理由字符串即取消
    const reason = this._runValidate();
    if (reason) {
      this.cancel(reason);
      return 0;
    }
    this.active.elapsed += step;
    const progress = this.progress;
    this._fireProgress(progress);
    const ratio = Number.isFinite(TUNING.demolition.completeRatio)
      ? TUNING.demolition.completeRatio : 1;
    if (progress >= ratio) {
      const cell = { ...this.active.cell };
      const blockId = this.active.blockId;
      this.active = null;
      this.lastReason = DEMOLISH_REASONS.COMPLETED;
      if (this.onComplete) this.onComplete(cell, blockId);
      return 1;
    }
    return progress;
  }

  /**
   * 取消当前拆除（无目标时只记录理由）。
   *
   * 取消理由受 TUNING.demolition.cancelOn* 开关控制：
   * release / target-change / out-of-range / mode-exit / version-change
   * 对应开关为 false 时该理由不生效（进度继续）。
   *
   * @param {string} [reason] DEMOLISH_REASONS 之一
   * @returns {boolean} 是否真的取消了进行中的拆除
   */
  cancel(reason = DEMOLISH_REASONS.RELEASE) {
    if (!this.active) {
      this.lastReason = reason;
      return false;
    }
    if (!cancelEnabled(reason)) return false;
    const cell = { ...this.active.cell };
    this.active = null;
    this.lastReason = reason;
    if (this.onCancel) this.onCancel(reason, cell);
    return true;
  }

  /** 复位（无视开关，强制清空）。 */
  reset() {
    if (this.active) {
      const cell = { ...this.active.cell };
      this.active = null;
      if (this.onCancel) this.onCancel(DEMOLISH_REASONS.RELEASE, cell);
    }
    this.lastReason = null;
    return this;
  }

  _revision() {
    const rev = this.getRevision ? this.getRevision() : 0;
    return Number.isFinite(rev) ? rev : 0;
  }

  _outOfRange() {
    if (!this.active) return false;
    const origin = this.getActorPosition ? this.getActorPosition() : null;
    if (!origin) return false;
    const d = distanceToCell(origin, this.active.cell, this.verticalWeight);
    return d > this.maxDistance;
  }

  /**
   * 调用外部校验器（validate）。返回取消理由字符串或 null。
   * 校验器抛异常时按「继续」处理（不因引擎异常误杀拆除）。
   */
  _runValidate() {
    if (!this.validate || !this.active) return null;
    let reason = null;
    try {
      reason = this.validate(this.locked);
    } catch (err) {
      return null;
    }
    if (!reason) return null;
    return typeof reason === "string" ? reason : null;
  }

  _fireCancel(reason, cell) {
    this.lastReason = reason;
    if (this.onCancel) this.onCancel(reason, cell ? { ...cell } : null);
  }

  _fireProgress(progress) {
    if (!this.onProgress) return;
    const cell = this.active ? { ...this.active.cell } : null;
    this.onProgress(progress, cell);
  }
}
