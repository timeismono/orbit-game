// ============================================================
// ORBIT 3.0 · engine3d/engine/modes —— 玩家操作状态机（20.3B）
// ------------------------------------------------------------
// 目标（规格第九节）：建造 / 拆除 / 普通交互 / 遮罩面板四类操作
// 必须互斥，任何时刻只有一个系统在处理"点击"，避免建造、拆除、
// 交互同时响应同一次点击。
//
// 状态：
//   normal   普通探索
//   build    建造模式（放置工具）
//   demolish 拆除模式（长按进度拆除）
//   interact 物体交互（家具 / 猫咪 / 农田等面板）
//   ui-modal 功能面板遮罩（设置、背包等）—— 叠加态，关闭后回到
//           进入遮罩前的模式
//
// 关键规则：
//   1. 任何状态下都允许镜头控制（相机与操作解耦）。
//   2. 角色能否移动由状态决定（normal/build/demolish 可动，
//      interact / ui-modal 不可动）。
//   3. 只有 build / demolish 接受建造输入。
//   4. 退出建造时必须清除放置框、目标描边与未完成的拆除进度
//      —— 通过 onExit 回调交给引擎执行。
//   5. 遮罩面板打开期间，世界输入被吞掉（防止误触）。
//
// 20.3B：实现从 client/modes.mjs 迁到 engine/ 层（引擎是状态机
// 的持有者，不能反向依赖 client/）；client/modes.mjs 改为再导出，
// 保持既有 import 路径可用。
// ============================================================

import { TUNING } from "../config/tuning.mjs";

export const OPERATION_MODE = Object.freeze({
  NORMAL: TUNING.modes.NORMAL,
  BUILD: TUNING.modes.BUILD,
  DEMOLISH: TUNING.modes.DEMOLISH,
  INTERACT: TUNING.modes.INTERACT,
  UI_MODAL: TUNING.modes.UI_MODAL
});

export const OPERATION_MODES = Object.freeze(Object.values(OPERATION_MODE));

/**
 * 操作状态机。
 * 用法：
 *   const modes = new OperationModes({ onExitBuild, onChange });
 *   modes.enterBuild();
 *   modes.enterDemolish();
 *   modes.enterInteract();
 *   modes.openModal();  modes.closeModal();
 *   modes.exitToNormal();
 */
export class OperationModes {
  /**
   * @param {{onChange?:(mode:string, prev:string, reason:string)=>void,
   *          onExitBuild?:(reason:string)=>void}} [options]
   */
  constructor(options = {}) {
    this._mode = OPERATION_MODE.NORMAL;
    /** 遮罩打开前的模式（closeModal 恢复用）。 */
    this._returnMode = OPERATION_MODE.NORMAL;
    this._onChange = options.onChange || null;
    this._onExitBuild = options.onExitBuild || null;
    this._listeners = new Set();
  }

  get mode() { return this._mode; }
  get isNormal() { return this._mode === OPERATION_MODE.NORMAL; }
  get isBuild() { return this._mode === OPERATION_MODE.BUILD; }
  get isDemolish() { return this._mode === OPERATION_MODE.DEMOLISH; }
  get isInteract() { return this._mode === OPERATION_MODE.INTERACT; }
  get isModal() { return this._mode === OPERATION_MODE.UI_MODAL; }

  /** 当前状态是否属于"建造类"（放置或拆除）。 */
  get isBuilding() { return this.isBuild || this.isDemolish; }

  /** 角色是否可移动。 */
  canMove() { return !!TUNING.modes.movable[this._mode]; }

  /** 是否接受建造输入（放置 / 拆除拾取）。 */
  acceptsBuildInput() { return !!TUNING.modes.acceptsBuildInput[this._mode]; }

  /** 是否允许世界输入（遮罩时为 false，防止误触）。 */
  acceptsWorldInput() { return this._mode !== OPERATION_MODE.UI_MODAL; }

  /** 所有状态都允许镜头控制（相机与操作解耦）。 */
  canRotateCamera() { return true; }

  /**
   * 直接设置模式（内部使用；外部请用语义化方法）。
   * @param {string} mode
   * @param {string} reason
   */
  set(mode, reason = "set") {
    if (!OPERATION_MODES.includes(mode)) return false;
    const prev = this._mode;
    if (prev === mode) return false;
    // 离开"建造类"模式时（含 BUILD <-> DEMOLISH 互切），必须清理建造态
    // 资源（放置框 / 描边 / 未完成的拆除进度）—— 通过 onExit 回调交给引擎。
    if (prev === OPERATION_MODE.BUILD || prev === OPERATION_MODE.DEMOLISH) {
      if (this._onExitBuild) this._onExitBuild(reason);
    }
    this._mode = mode;
    if (this._onChange) this._onChange(mode, prev, reason);
    for (const fn of this._listeners) {
      try { fn(mode, prev, reason); } catch (err) { /* 监听器异常不影响状态机 */ }
    }
    return true;
  }

  /** 进入建造模式（点"建造"按钮）。 */
  enterBuild(reason = "enter-build") {
    if (this.isModal) return false;
    return this.set(OPERATION_MODE.BUILD, reason);
  }

  /**
   * 进入拆除模式（点"拆除"按钮）。
   * 进入前必须结束当前建造预览（由引擎的 onExitBuild 回调处理）。
   */
  enterDemolish(reason = "enter-demolish") {
    if (this.isModal) return false;
    return this.set(OPERATION_MODE.DEMOLISH, reason);
  }

  /** 进入交互模式（点"交互"按钮）—— 自动退出建造 / 拆除。 */
  enterInteract(reason = "enter-interact") {
    if (this.isModal) return false;
    return this.set(OPERATION_MODE.INTERACT, reason);
  }

  /** 打开遮罩面板（设置 / 背包等），记住返回目标。 */
  openModal(reason = "open-modal") {
    if (this.isModal) return false;
    this._returnMode = this._mode;
    return this.set(OPERATION_MODE.UI_MODAL, reason);
  }

  /** 关闭遮罩面板，回到打开前的模式。 */
  closeModal(reason = "close-modal") {
    if (!this.isModal) return false;
    const target = this._returnMode || OPERATION_MODE.NORMAL;
    this._returnMode = OPERATION_MODE.NORMAL;
    return this.set(target, reason);
  }

  /** 退出建造 / 拆除，回到普通探索。 */
  exitToNormal(reason = "exit-normal") {
    if (this.isModal) return this.closeModal(reason);
    return this.set(OPERATION_MODE.NORMAL, reason);
  }

  /**
   * 订阅状态变化。
   * @param {(mode:string, prev:string, reason:string)=>void} fn
   * @returns {()=>void} 取消订阅
   */
  subscribe(fn) {
    this._listeners.add(fn);
    return () => this._listeners.delete(fn);
  }
}

export default OperationModes;
