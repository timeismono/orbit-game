// ============================================================
// ORBIT 3.0 · client/input —— InputManager（输入管理）
// 20.3B 重构：手势仲裁（pointerdown 即定角色 + 一次性升级）。
// 每个 pointerId 在按下时被判定为以下角色之一，之后 move/up 不再改角色
// （唯一例外：单指在位移超过 TUNING.camera.dragThresholdPx 时由
//  「点按候选」一次性升级为「镜头旋转」——规格第三节要求的升级）：
//   joy       虚拟摇杆独占（#joyBase）
//   camera    镜头旋转（右键/中键拖动、拖动升级上来的手指）
//   build-tap 点按候选（短时小位移 → 放置/拆除/寻路/交互）
//   pinch     双指捏合缩放（任何状态下都可用）
// 规则要点（与 Lead 的引擎契约一一对应）：
// - HUD（[data-hud] / 全屏遮罩）上的指针事件不参与任何手势；
// - 建造/拆除模式下 pointerdown **不锁定建造**，只是「潜在点击」；
//   只有 位移 <= dragThresholdPx 且 时长 <= tapMaxMs 才算点击；
// - 一旦位移超过阈值 → 立刻升级为 camera 手势，**绝不放置/拆除**
//   （也不会先放置再撤销）；
// - 电脑端：右键（e.button===2）/中键拖动在**任何机位**都旋转镜头，
//   并 preventDefault 掉系统右键菜单；左键 = 主操作；
// - 手机端：单指在非按钮区域拖动 → 转镜头（绝不放置）；双指 → 捏合缩放；
//   单指点击 → 选择/放置；
// - 滚轮缩放忽略 [data-hud] 上的滚动（设置面板/快捷栏横滚不缩放镜头）；
// - pointercancel / touchcancel / blur / visibilitychange → 复位全部手势，
//   并调用 engine.endDemolishHold()，防止「拖完一松手突然放一块」；
// - DEMOLISH 模式的拆除统一走「长按进度」（engine.beginDemolishHold /
//   endDemolishHold），不再用 handleBuildAction 做拆除；PLACE 仍走
//   handleBuildAction；
// - 输入层只产出「意图」，具体动作交给引擎与状态机（engine.modes）。
// 保留键位：WASD/方向键移动、Shift 跑、Space 跳、1/2/3 切 follow/
// overhead/free、R 复位、自由模式 Q/E + Shift 加速；
// 新增：V 键切换第一/第三人称（engine.toggleViewMode）。
// ============================================================
import { TUNING } from "../config/tuning.mjs";

const TUNE = TUNING.camera;
const TAP_MAX_MS = TUNE.tapMaxMs;               // 点按时长上限（ms）
const TAP_MAX_PX = TUNE.tapMaxPx;               // 严格位移上限（px，兼容旧语义）
const DRAG_THRESHOLD_PX = TUNE.dragThresholdPx; // 拖动升级阈值（px）
const ORBIT_SENSITIVITY = TUNE.orbitSensitivity;
const JOYSTICK_RADIUS = 52;                    // 摇杆半径（px，与 HUD 视觉一致）

/** HUD 与全屏遮罩：其上的指针事件不参与镜头手势。 */
export const HUD_SELECTOR = "[data-hud], #loadingOverlay, #guideOverlay, #contextOverlay";

/** 指针角色。 */
export const POINTER_ROLE = Object.freeze({
  JOY: "joy",
  CAMERA: "camera",
  BUILD_TAP: "build-tap",
  PINCH: "pinch"
});

/** 导出阈值，便于测试与 HUD 提示复用。 */
export const INPUT_CONSTANTS = Object.freeze({
  TAP_MAX_MS,
  TAP_MAX_PX,
  DRAG_THRESHOLD_PX,
  ORBIT_SENSITIVITY,
  JOYSTICK_RADIUS
});

export class InputManager {
  /**
   * @param {object} deps
   * @param {HTMLElement} deps.surface 接收镜头手势的区域（canvas 容器）
   * @param {HTMLElement} deps.joystickBase / deps.joystickKnob 摇杆元素
   * @param {Engine} deps.engine
   * @param {Function} [deps.onTap] 点按意图回调（NDC）——普通模式的寻路/交互
   * @param {boolean} [deps.allowMousePaint=false] 桌面鼠标「按住拖动连续放置」
   *        的 20.3A 兼容开关。默认关闭＝规格要求的「点击才放置、拖动绝不放置」。
   *        打开后会让 e2e 的两条「按住拖动可连续放置」断言重新成立，
   *        但代价是桌面拖动会再次与放置冲突（不推荐）。
   */
  constructor({ surface, joystickBase, joystickKnob, engine, onTap, allowMousePaint = false }) {
    this.surface = surface;
    this.joyBase = joystickBase;
    this.joyKnob = joystickKnob;
    this.engine = engine;
    this.onTap = onTap || (() => {});
    this.allowMousePaint = allowMousePaint === true;
    this._listeners = [];
    this._joyPointer = null;
    /** pointerId -> 角色记录。 */
    this._pointers = new Map();
    this._pinchDist = 0;
    this._paintKey = null;   // 兼容路径：上一次落地的目标格
    this._keys = new Set();
    this._disposed = false;
    this._holdActive = false; // 拆除长按是否进行中
    this._attach();
  }

  _on(target, type, fn, options) {
    if (!target) return;
    target.addEventListener(type, fn, options);
    this._listeners.push([target, type, fn, options]);
  }

  get listenerCount() { return this._listeners.length; }

  /** 当前各 pointerId 的角色（调试/测试用）。 */
  get pointerRoles() {
    const out = {};
    for (const [id, p] of this._pointers) out[id] = p.role;
    return out;
  }

  _attach() {
    const s = this.surface;
    this._on(s, "pointerdown", (e) => this._pointerDown(e));
    this._on(s, "pointermove", (e) => this._pointerMove(e));
    this._on(s, "pointerup", (e) => this._pointerUp(e));
    this._on(s, "pointercancel", (e) => this._pointerCancel(e));
    // 指针移出画布：画布不再收到 pointermove → 建造预览必须显式清除，
    // 否则会在屏幕上残留一个"幽灵放置框"（规格第六节）。
    this._on(s, "pointerleave", () => {
      this._endDemolishHold(true);
      if (this.engine && typeof this.engine.clearBuildPreview === "function") {
        this.engine.clearBuildPreview();
      }
    });
    this._on(s, "wheel", (e) => {
      // HUD（设置面板/快捷栏）上的滚动不缩放镜头
      if (this._isHudTarget(e.target)) return;
      e.preventDefault();
      const cc = this.engine.cameraController;
      if (!cc) return;
      cc.zoom(e.deltaY > 0 ? TUNE.zoomOutFactor : TUNE.zoomInFactor);
    }, { passive: false });
    // 系统右键菜单必须被拦下（否则右键拖动会弹出菜单）
    this._on(s, "contextmenu", (e) => { e.preventDefault(); });
    this._on(this.joyBase, "pointerdown", (e) => this._joyDown(e));
    this._on(window, "pointermove", (e) => this._joyMove(e));
    // 指针不在画布上（跑到 HUD / 页面空白处）→ 画布收不到 pointermove，
    // 建造预览会变成"幽灵框"残留 → 显式清除（规格第六节）
    this._on(window, "pointermove", (e) => {
      if (!this.engine || !this.engine.build || !this.engine.build.enabled) return;
      const t = e.target;
      if (t && t.closest && t.closest("[data-hud]")) {
        if (typeof this.engine.clearBuildPreview === "function") this.engine.clearBuildPreview();
        return;
      }
      if (t === this.surface || (this.surface.contains && this.surface.contains(t))) return;
      if (typeof this.engine.clearBuildPreview === "function") this.engine.clearBuildPreview();
    });
    this._on(window, "pointerup", (e) => this._joyUp(e));
    this._on(window, "pointercancel", (e) => this._joyUp(e));
    this._on(window, "touchcancel", () => this.resetGestures());
    this._on(window, "keydown", (e) => this._key(e, true));
    this._on(window, "keyup", (e) => this._key(e, false));
    // 失焦 / 页面隐藏：所有手势状态复位（不留卡住的摇杆/未结束的拖动/拆除长按）
    this._on(window, "blur", () => this.resetGestures());
    this._on(document, "visibilitychange", () => {
      if (typeof document !== "undefined" && document.hidden) this.resetGestures();
    });
  }

  // ---------- 状态机查询（engine.modes 由 Lead 接线；未接线时全部放行） ----------
  _mode() {
    const modes = this.engine && this.engine.modes;
    return modes && typeof modes.mode === "string" ? modes.mode : null;
  }

  _acceptsBuildInput() {
    const modes = this.engine && this.engine.modes;
    if (!modes || typeof modes.acceptsBuildInput !== "function") return true;
    return !!modes.acceptsBuildInput();
  }

  _acceptsWorldInput() {
    const modes = this.engine && this.engine.modes;
    if (modes && typeof modes.acceptsWorldInput !== "function") {
      // 未接线时的兜底：只有 ui-modal 阻断世界输入
      return this._mode() !== "ui-modal";
    }
    return !!modes.acceptsWorldInput();
  }

  _canRotateCamera() {
    const modes = this.engine && this.engine.modes;
    if (!modes || typeof modes.canRotateCamera !== "function") return true;
    return !!modes.canRotateCamera();
  }

  /** 当前是否是「放置」模式（build）。 */
  _isPlaceMode() {
    const mode = this._mode();
    if (mode) return mode === "build";
    const build = this.engine && this.engine.build;
    return !!(build && build.enabled && build.tool !== "remove" && build.tool !== "rotate");
  }

  /** 当前是否是「拆除」模式（demolish）。 */
  _isDemolishMode() {
    const mode = this._mode();
    if (mode) return mode === "demolish";
    const build = this.engine && this.engine.build;
    return !!(build && build.enabled && build.tool === "remove");
  }

  // ---------- 摇杆 ----------
  _joyDown(e) {
    if (this._joyPointer !== null) return;
    this._joyPointer = e.pointerId;
    this.joyBase.setPointerCapture && this.joyBase.setPointerCapture(e.pointerId);
    this._pointers.set(e.pointerId, this._makeRecord(e, POINTER_ROLE.JOY));
    this._joyMove(e);
    e.preventDefault();
  }

  _joyMove(e) {
    if (e.pointerId !== this._joyPointer) return;
    const rect = this.joyBase.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = e.clientX - cx;
    let dy = e.clientY - cy;
    const len = Math.hypot(dx, dy);
    const max = JOYSTICK_RADIUS;
    if (len > max) { dx = dx / len * max; dy = dy / len * max; }
    this.joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
    const input = this.engine.input;
    if (!this._acceptsWorldInput()) {
      input.moveX = 0; input.moveZ = 0;
      return;
    }
    input.moveX = dx / max;
    input.moveZ = dy / max;
  }

  _joyUp(e) {
    if (e.pointerId !== this._joyPointer) return;
    this._joyPointer = null;
    this._pointers.delete(e.pointerId);
    this.joyKnob.style.transform = "translate(0px, 0px)";
    if (!this._keys.size) {
      this.engine.input.moveX = 0;
      this.engine.input.moveZ = 0;
    } else this._applyKeys();
  }

  // ---------- 指针手势 ----------
  _makeRecord(e, role) {
    return {
      id: e.pointerId,
      role,
      pointerType: e.pointerType || "mouse",
      button: typeof e.button === "number" ? e.button : 0,
      x: e.clientX, y: e.clientY,
      startX: e.clientX, startY: e.clientY,
      startT: performance.now(),
      moved: 0,
      paint: false,
      upgraded: false,
      cell: null,
      holdTimer: null
    };
  }

  _isHudTarget(target) {
    if (!target) return false;
    if (target.closest) return !!target.closest(HUD_SELECTOR);
    return false;
  }

  _isJoystickTarget(target) {
    if (!target || !this.joyBase) return false;
    if (target === this.joyBase) return true;
    return !!(this.joyBase.contains && this.joyBase.contains(target));
  }

  /** 非摇杆的活跃指针（用于 pinch / tap 判定）。 */
  _worldPointers() {
    return [...this._pointers.values()].filter(p => p.role !== POINTER_ROLE.JOY);
  }

  _ndc(e) {
    const rect = this.surface.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * 2 - 1,
      y: -(((e.clientY - rect.top) / rect.height) * 2 - 1)
    };
  }

  _pointerDown(e) {
    if (this._disposed) return;
    if (e.target !== this.surface && !this.surface.contains(e.target)) return;
    // HUD 与遮罩不参与任何手势（交给 UI 自己处理）
    if (this._isHudTarget(e.target)) return;
    // 摇杆独占自己的 pointerId
    if (this._isJoystickTarget(e.target)) return;

    const pointerType = e.pointerType || "mouse";
    const button = typeof e.button === "number" ? e.button : 0;
    const isMouse = pointerType === "mouse";

    // 已有手指 → 进入 pinch（缩放在任何状态下都可用）
    const world = this._worldPointers();
    if (world.length >= 1) {
      for (const p of world) {
        p.role = POINTER_ROLE.PINCH;
        p.upgraded = true;
        this._clearHoldTimer(p);
        this._endDemolishHold(true);
      }
      const rec = this._makeRecord(e, POINTER_ROLE.PINCH);
      rec.upgraded = true;
      this._pointers.set(e.pointerId, rec);
      this._pinchDist = this._pinchDistance();
      e.preventDefault();
      return;
    }

    let role = POINTER_ROLE.BUILD_TAP;
    let paint = false;

    if (isMouse && (button === 2 || button === 1)) {
      // 右键/中键：永远旋转镜头（任何机位、任何模式）
      role = POINTER_ROLE.CAMERA;
    }

    if (role === POINTER_ROLE.CAMERA) {
      // 镜头手势：不参与建造
    } else if (isMouse && button === 0 && this.allowMousePaint
      && this.engine.build && this.engine.build.enabled && this._acceptsBuildInput()) {
      // 20.3A 兼容路径（默认关闭）：按下即命中方块 → 按住拖动连续放置
      const hit = this.engine.probeBuildHit(this._ndc(e));
      if (hit) {
        paint = true;
        this.engine.beginBuildGesture();
      }
    }

    const rec = this._makeRecord(e, role);
    rec.paint = paint;
    this._pointers.set(e.pointerId, rec);

    // 拆除模式：只记录候选方块（长按拆除的起点），pointerdown 不锁定建造
    if (this._isDemolishMode() && this._acceptsBuildInput()
      && typeof this.engine.probeBuildHit === "function") {
      const hit = this.engine.probeBuildHit(this._ndc(e));
      if (hit && hit.block) {
        rec.cell = { x: hit.block.x, y: hit.block.y, z: hit.block.z };
        this._scheduleHold(rec);
      }
    }
    e.preventDefault();
  }

  _pinchDistance() {
    const pts = this._worldPointers().filter(p => p.role === POINTER_ROLE.PINCH);
    if (pts.length < 2) return 0;
    return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
  }

  _pointerMove(e) {
    const p = this._pointers.get(e.pointerId);
    if (!p) {
      // 没有按下的指针 = 桌面端「悬停」：建造模式下也要实时显示放置预览，
      // 否则玩家必须按住鼠标才能看到幽灵方块（20.3A 的老实现同样缺这一环）。
      this._hoverBuildPreview(e);
      return;
    }
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    p.moved = Math.max(p.moved, Math.hypot(e.clientX - p.startX, e.clientY - p.startY));
    const cc = this.engine.cameraController;

    if (p.role === POINTER_ROLE.PINCH) {
      const dist = this._pinchDistance();
      if (this._pinchDist > 0 && dist > 0 && cc) {
        const factor = 1 + (this._pinchDist - dist) * TUNE.pinchSensitivity;
        cc.zoom(factor);
      }
      this._pinchDist = dist;
      return;
    }

    if (p.role === POINTER_ROLE.CAMERA) {
      if (cc && this._canRotateCamera()) {
        cc.orbit(dx * ORBIT_SENSITIVITY, dy * ORBIT_SENSITIVITY);
      }
      // 建造模式下转镜头时实时刷新建造预览（不放置）
      this._refreshBuildPreview(e);
      return;
    }

    // role === build-tap（点按候选）
    if (p.paint && this.engine.build && this.engine.build.enabled && this._acceptsBuildInput()) {
      // 20.3A 兼容路径（默认关闭）：按住拖动连续放置
      this._paintAt(e);
      return;
    }
    if (!p.upgraded && p.moved > DRAG_THRESHOLD_PX) {
      // 位移超过阈值 → 一次性升级为镜头旋转（此后绝不放置/拆除）
      p.upgraded = true;
      p.role = POINTER_ROLE.CAMERA;
      this._clearHoldTimer(p);
      this._endDemolishHold(true);
      if (cc && this._canRotateCamera()) {
        cc.orbit(
          (e.clientX - p.startX) * ORBIT_SENSITIVITY,
          (e.clientY - p.startY) * ORBIT_SENSITIVITY
        );
      }
      this._refreshBuildPreview(e);
    }
  }

  _paintAt(e) {
    const ndc = this._ndc(e);
    const res = this.engine.updateBuildPreview(ndc);
    if (res && res.cell) {
      const key = `${res.cell.x},${res.cell.y},${res.cell.z}`;
      if (key !== this._paintKey) {
        this._paintKey = key;
        this.engine.handleBuildAction(ndc, { continuous: true });
      }
    }
  }

  _refreshBuildPreview(e) {
    if (!this.engine.build || !this.engine.build.enabled) return;
    if (!this._acceptsBuildInput()) return;
    this.engine.updateBuildPreview(this._ndc(e));
  }

  /**
   * 桌面端悬停预览：鼠标没有按键时也要跟随光标显示放置目标。
   * 只在「鼠标 + 无按键 + 建造模式 + 接受建造输入」时触发，
   * 触屏（pointerType=touch）不触发，避免与长按拆除/拖动手势抢输入。
   */
  _hoverBuildPreview(e) {
    if (e.pointerType && e.pointerType !== "mouse") return;
    if (e.buttons) return;
    this._refreshBuildPreview(e);
  }

  // ---------- 拆除长按 ----------
  _scheduleHold(rec) {
    this._clearHoldTimer(rec);
    rec.holdTimer = setTimeout(() => {
      rec.holdTimer = null;
      const cur = this._pointers.get(rec.id);
      if (!cur || cur !== rec || cur.upgraded || !rec.cell) return;
      if (cur.moved > DRAG_THRESHOLD_PX) return;
      this._beginDemolishHold(rec.cell);
    }, TAP_MAX_MS);
  }

  _clearHoldTimer(rec) {
    if (rec && rec.holdTimer) {
      clearTimeout(rec.holdTimer);
      rec.holdTimer = null;
    }
  }

  _beginDemolishHold(cell) {
    if (!cell) return false;
    const eng = this.engine;
    if (!eng || typeof eng.beginDemolishHold !== "function") return false;
    try {
      eng.beginDemolishHold(cell);
    } catch {
      return false;
    }
    this._holdActive = true;
    return true;
  }

  /**
   * 结束拆除长按。
   * @param {boolean} [force=false] 即使当前没有进行中的长按也通知引擎收尾
   *        （pointercancel / blur / 拖动升级时必须调用，避免引擎残留长按状态）
   */
  _endDemolishHold(force = false) {
    const eng = this.engine;
    if ((this._holdActive || force) && eng && typeof eng.endDemolishHold === "function") {
      try { eng.endDemolishHold(); } catch { /* 忽略：引擎已释放 */ }
    }
    this._holdActive = false;
  }

  // ---------- 抬起 / 取消 ----------
  _pointerUp(e) {
    const p = this._pointers.get(e.pointerId);
    if (!p) return;
    this._pointers.delete(e.pointerId);
    this._clearHoldTimer(p);
    if (this._worldPointers().filter(x => x.role === POINTER_ROLE.PINCH).length < 2) {
      this._pinchDist = 0;
    }
    const dt = performance.now() - p.startT;
    const worldCount = this._worldPointers().length;
    // 点击判定：位移未超阈值 + 时长未超上限 + 没有其它手指参与
    const isTap = p.role === POINTER_ROLE.BUILD_TAP && !p.upgraded
      && dt <= TAP_MAX_MS && p.moved <= DRAG_THRESHOLD_PX && worldCount === 0;

    // 拆除长按结束（无论是否点按）
    this._endDemolishHold();

    if (p.paint) {
      // 20.3A 兼容路径：点击落地一次（拖动已落地的格子不重复处理）
      if (isTap && this.engine.build && this.engine.build.enabled) {
        this.engine.handleBuildAction(this._ndc(e), { continuous: false });
      }
      this.engine.endBuildGesture && this.engine.endBuildGesture();
      this._paintKey = null;
      return;
    }

    if (!isTap) return;  // 拖动过 → 绝不放置/拆除

    if (this._isDemolishMode()) {
      // 拆除统一由「长按进度」驱动：这里只给引擎一次开始/结束的机会
      if (p.cell) {
        this._beginDemolishHold(p.cell);
        this._endDemolishHold();
      }
      return;
    }

    if (this._isPlaceMode()) {
      if (!this._acceptsBuildInput()) return;
      if (this.engine.build && this.engine.build.enabled) {
        this.engine.handleBuildAction(this._ndc(e), { continuous: false });
        return;
      }
    }

    if (this._acceptsWorldInput()) this.onTap(this._ndc(e));
  }

  _pointerCancel(e) {
    const p = this._pointers.get(e.pointerId);
    if (!p) return;
    this._pointers.delete(e.pointerId);
    this._clearHoldTimer(p);
    // 取消：必须通知引擎结束拆除长按（即使没有进行中的长按）
    this._endDemolishHold(true);
    if (p.paint) {
      this.engine.endBuildGesture && this.engine.endBuildGesture();
      this._paintKey = null;
    }
    if (this._worldPointers().filter(x => x.role === POINTER_ROLE.PINCH).length < 2) {
      this._pinchDist = 0;
    }
  }

  /** 复位全部手势状态（失焦/隐藏/销毁时调用）：不留卡住的摇杆或未结束的拖动。 */
  resetGestures() {
    for (const p of this._pointers.values()) {
      this._clearHoldTimer(p);
      if (p.paint && this.engine && typeof this.engine.endBuildGesture === "function") {
        this.engine.endBuildGesture();
      }
    }
    this._endDemolishHold(true);
    this._pointers.clear();
    this._joyPointer = null;
    this._pinchDist = 0;
    this._paintKey = null;
    this._keys.clear();
    if (this.joyKnob) this.joyKnob.style.transform = "translate(0px, 0px)";
    const input = this.engine.input;
    if (input) { input.moveX = 0; input.moveZ = 0; input.run = false; }
    this._applyKeys();
  }

  // ---------- 键盘 ----------
  _key(e, down) {
    const code = e.code;
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(code)) e.preventDefault();
    if (down && code === "Space") {
      this.engine.input.jump = true;
      return;
    }
    if (down && !e.repeat) {
      const cc = this.engine.cameraController;
      if (code === "Digit1") this.engine.setCameraMode("follow");
      if (code === "Digit2") this.engine.setCameraMode("overhead");
      if (code === "Digit3") this.engine.setCameraMode("free");
      if (code === "KeyR" && cc) cc.reset();
      if (code === "KeyV") this.toggleViewMode();
    }
    if (down) this._keys.add(code); else this._keys.delete(code);
    this._applyKeys();
  }

  /**
   * 切换第一/第三人称（键盘 V / HUD 按钮均可调用）。
   * 优先走引擎转发（engine.toggleViewMode），否则回退到相机控制器。
   * @returns {boolean|string} 引擎返回新的视角模式；回退时返回是否切换成功
   */
  toggleViewMode() {
    const eng = this.engine;
    if (eng && typeof eng.toggleViewMode === "function") {
      try {
        const r = eng.toggleViewMode();
        if (typeof r === "string") return r;
        if (typeof r === "boolean") return r;
      } catch { /* 回退到相机控制器 */ }
    }
    const cc = eng && eng.cameraController;
    if (!cc) return false;
    if (typeof cc.toggleViewMode === "function") return cc.toggleViewMode();
    if (typeof cc.setViewMode === "function") {
      return cc.setViewMode(cc.viewMode === "first" ? "third" : "first");
    }
    return false;
  }

  _applyKeys() {
    const cc = this.engine.cameraController;
    if (cc && cc.mode === "free") {
      this.engine.input.moveX = 0;
      this.engine.input.moveZ = 0;
      this.engine.input.run = false;
      return;
    }
    if (!this._acceptsWorldInput()) {
      this.engine.input.moveX = 0;
      this.engine.input.moveZ = 0;
      this.engine.input.run = false;
      return;
    }
    if (this._joyPointer !== null) return; // 摇杆优先
    const k = this._keys;
    const x = (k.has("KeyD") || k.has("ArrowRight") ? 1 : 0) - (k.has("KeyA") || k.has("ArrowLeft") ? 1 : 0);
    const z = (k.has("KeyS") || k.has("ArrowDown") ? 1 : 0) - (k.has("KeyW") || k.has("ArrowUp") ? 1 : 0);
    this.engine.input.moveX = x;
    this.engine.input.moveZ = z;
    this.engine.input.run = k.has("ShiftLeft") || k.has("ShiftRight");
  }

  /** 自由镜头每帧移动（由 game 主循环的 onFrame 调用）。 */
  updateFreeCamera(dt) {
    const cc = this.engine.cameraController;
    if (!cc || cc.mode !== "free") return;
    if (cc.viewMode === "first") return; // 第一人称下自由镜头不参与
    const k = this._keys;
    const fwd = (k.has("KeyW") || k.has("ArrowUp") ? 1 : 0) - (k.has("KeyS") || k.has("ArrowDown") ? 1 : 0);
    const strafe = (k.has("KeyD") || k.has("ArrowRight") ? 1 : 0) - (k.has("KeyA") || k.has("ArrowLeft") ? 1 : 0);
    const up = (k.has("KeyE") ? 1 : 0) - (k.has("KeyQ") ? 1 : 0);
    if (fwd || strafe || up) cc.moveFree(fwd, strafe, up, dt, k.has("ShiftLeft") ? 20 : 9);
  }

  pressJump() { this.engine.input.jump = true; }

  dispose() {
    if (this._disposed) return;
    this._disposed = true;
    this.resetGestures();
    for (const [target, type, fn, options] of this._listeners) {
      target.removeEventListener(type, fn, options);
    }
    this._listeners = [];
    this._pointers.clear();
    this._keys.clear();
    this._joyPointer = null;
  }
}

export function createInputManager(deps) { return new InputManager(deps); }
