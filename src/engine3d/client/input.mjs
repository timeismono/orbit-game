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
// 20.3B-01（拆除专项修复）：
// - 长按阈值：鼠标 TUNING.demolition.holdMs、触屏 holdMsTouch；
// - 长按**进行中**的抖动容差是 TUNING.demolition.holdMoveTolerancePx（12px），
//   与「点按 vs 转镜头」的 dragThresholdPx（10px）**解耦**：
//   容差内的漂移不升级、不取消、也不调用 cc.orbit（镜头不晃）；
//   超过容差 → 判定为主动转镜头 → endDemolishHold("camera-move") + 升级镜头手势；
// - pointerdown **不再要求当场命中**才能长按：到期时用当前指针位置重新
//   probeBuildHit 一次，命中才开始拆除（没命中则静默不开始）；
// - pointerup / pointercancel 增加 window 级兜底（手指滑出画布再松开也能收尾）；
// - pointerleave 不再取消拆除，只清建造预览；
// - 只有**触屏**的第二根手指才进 pinch；鼠标右键/中键永远是镜头手势；
// - 取消理由只使用引擎登记过的固定字符串：release / camera-move /
//   pinch / modal-open；
// - 输入层只产出「意图」，具体动作交给引擎与状态机（engine.modes）。
// 20.3B-02（拆除 / 交互 / 建造互斥 + 第一人称一致性）：
// - 长按拆除的生命周期由「指针」和「模式」两个维度共同收尾：
//   pointerup / pointercancel / 手指滑出画布后抬起 / blur /
//   visibilitychange / touchcancel / 模式被切换（enterInteract /
//   openModal / exitToNormal）都会清掉长按计时器、归属指针、命中目标与
//   _holdActive —— 不留任何残留状态（否则下一帧会再发一次拆除请求，
//   表现为「点方块提示不在拆除模式」）；
// - 模式变化由 _syncModeWatch() 侦测：modes.subscribe 立即回调 + 每帧轮询
//   兜底（updateFreeCamera 由主循环调用）。一旦离开「可拆除」状态，
//   立刻 endDemolishHold("mode-exit" / "modal-open")，并清掉所有待触发的
//   长按计时器与命中目标；
// - 第一人称命中一律走**屏幕中心准星 NDC(0,0)**，第三人称走指针位置：
//   两套视角因此命中同一格、拆除结果一致（同样成功 / 同样失败原因）；
// - 新增只读调试口（activePointerCount / pendingHoldTimers / holdActive /
//   holdPointerId / debugState），供回归测试断言「无残留」。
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

// ---------- 拆除长按（20.3B-01） ----------
// Lead 负责 TUNING.demolition；这里全部从 TUNING 读，并给出兜底默认值，
// 以便在 Lead 补齐配置前行为依然正确。
const DEMO = TUNING.demolition || {};
/** 鼠标长按拆除阈值（ms）。 */
const HOLD_MS = DEMO.holdMs ?? 220;
/** 触屏长按拆除阈值（ms）。 */
const HOLD_MS_TOUCH = DEMO.holdMsTouch ?? 120;
/**
 * 长按进行中的抖动容差（px）。
 * 与 DRAG_THRESHOLD_PX **解耦**：后者是「点按 vs 转镜头」的分界，
 * 前者才是「按住时拇指漂移不算主动转镜头」的容差。
 */
const HOLD_MOVE_TOLERANCE_PX = DEMO.holdMoveTolerancePx ?? 12;
/** 玩家主动旋转镜头时取消拆除。 */
const CANCEL_ON_CAMERA_MOVE = DEMO.cancelOnCameraMove !== false;
/** 双指缩放时取消拆除。 */
const CANCEL_ON_PINCH = DEMO.cancelOnPinch !== false;
/** 打开 UI_MODAL 时取消拆除。 */
const CANCEL_ON_MODAL_OPEN = DEMO.cancelOnModalOpen !== false;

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
  JOYSTICK_RADIUS,
  HOLD_MS,
  HOLD_MS_TOUCH,
  HOLD_MOVE_TOLERANCE_PX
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
    this._holdPointerId = null; // 正在进行长按的 pointerId
    this._rotateUnsub = null;  // 镜头「主动旋转」订阅的取消函数
    this._modeUnsub = null;    // 操作模式变化订阅的取消函数
    this._opSnapshot = null;   // 最近一次看到的操作状态快照
    this._attach();
    this._subscribeCameraRotate();
    this._subscribeModeWatch();
    this._syncModeWatch();
  }

  _on(target, type, fn, options) {
    if (!target) return;
    target.addEventListener(type, fn, options);
    this._listeners.push([target, type, fn, options]);
  }

  get listenerCount() { return this._listeners.length; }

  /**
   * 订阅相机的「玩家主动操作镜头」事件（20.3B-01）。
   * 引擎/相机在真正发生旋转或缩放时回调 → 输入层据此取消拆除长按
   * （规格：只有「主动旋转镜头或双指缩放」才取消拆除）。
   */
  _subscribeCameraRotate() {
    const cc = this.engine && this.engine.cameraController;
    if (!cc || typeof cc.onRotate !== "function") return;
    try {
      this._rotateUnsub = cc.onRotate((reason) => this._onCameraRotate(reason));
    } catch {
      this._rotateUnsub = null;
    }
  }

  /** 镜头被玩家主动操作（旋转/缩放）→ 取消进行中的拆除长按。 */
  _onCameraRotate(reason) {
    if (!this._holdActive) return;
    if (!CANCEL_ON_CAMERA_MOVE) return;
    this._endDemolishHold(false, "camera-move");
  }

  // ---------- 操作模式变化侦测（20.3B-02） ----------
  /**
   * 订阅引擎操作模式的变化（engine.modes.subscribe）。
   * 引擎未接线时静默跳过 —— 模式侦测退化为每帧轮询。
   */
  _subscribeModeWatch() {
    const modes = this.engine && this.engine.modes;
    if (!modes || typeof modes.subscribe !== "function") return;
    try {
      this._modeUnsub = modes.subscribe(() => this._syncModeWatch());
    } catch {
      this._modeUnsub = null;
    }
  }

  /**
   * 当前操作状态快照（模式 + 建造开关 + 工具）。
   * 工具也纳入快照：拆除工具被切走（remove → place）同样意味着
   * 「这次长按不再成立」。
   */
  _operationSnapshot() {
    const eng = this.engine;
    const modes = eng && eng.modes;
    const mode = modes && typeof modes.mode === "string" ? modes.mode : null;
    const build = eng && eng.build;
    const enabled = !!(build && build.enabled);
    const tool = build && typeof build.tool === "string" ? build.tool : "";
    return { mode, enabled, tool, key: `${mode || "?"}|${enabled ? 1 : 0}|${tool}` };
  }

  /** 判定「这次状态变化是否让进行中的长按失效」。 */
  _breaksHold(prev, next) {
    if (!prev || !next) return true;
    if (next.mode !== prev.mode) return true;                          // 模式切换
    if (next.enabled !== prev.enabled) return true;                    // 进出建造
    if (prev.tool === "remove" && next.tool !== "remove") return true; // 工具被切走
    return false;
  }

  /**
   * 侦测操作模式变化（20.3B-02）。
   * 任何「让长按失效」的变化都会：结束拆除长按（带明确理由）→ 清掉所有
   * 待触发的长按计时器与命中目标 → 把旧手势标记为已消费（抬手不再触发
   * 任何放置 / 拆除动作），从根上消除「点方块提示不在拆除模式」这类
   * 上一帧状态残留导致的问题。
   */
  _syncModeWatch() {
    const next = this._operationSnapshot();
    const prev = this._opSnapshot;
    this._opSnapshot = next;
    if (!prev) return;
    if (prev.key === next.key) return;
    if (!this._breaksHold(prev, next)) return;
    this._cancelHoldForModeChange(next);
  }

  /** 模式变化导致长按失效时的统一收尾。 */
  _cancelHoldForModeChange(next) {
    const reason = next && next.mode === "ui-modal" ? "modal-open" : "mode-exit";
    // 只结束**本输入自己发起**的长按（force=false），不误杀别人的。
    this._endDemolishHold(false, reason);
    this._releasePressFeedback(true);
    // 清掉所有待触发的长按计时器与命中目标 → 模式切换后不会再发拆除请求。
    for (const p of this._pointers.values()) {
      if (p.role === POINTER_ROLE.JOY) continue;
      this._clearHoldTimer(p);
      p.cell = null;
      // 旧手势作废：抬手时不再产生放置 / 拆除动作。
      p.upgraded = true;
    }
  }

  // ---------- 只读调试口（20.3B-02，供回归测试断言「无残留」） ----------
  /** 活跃的世界指针数（不含摇杆）。 */
  get activePointerCount() { return this._worldPointers().length; }
  /** 全部活跃指针数（含摇杆）。 */
  get pointerCount() { return this._pointers.size; }
  /** 待触发的长按计时器数量。 */
  get pendingHoldTimers() {
    let n = 0;
    for (const p of this._pointers.values()) if (p.holdTimer) n += 1;
    return n;
  }
  /** 是否处于拆除长按中。 */
  get holdActive() { return this._holdActive; }
  /** 长按归属指针 id（null = 无归属）。 */
  get holdPointerId() { return this._holdPointerId; }
  /** 输入层状态快照（调试 / 测试用）。 */
  get debugState() {
    return {
      pointers: this._pointers.size,
      worldPointers: this.activePointerCount,
      timers: this.pendingHoldTimers,
      holdActive: this._holdActive,
      holdPointerId: this._holdPointerId,
      viewMode: this._isFirstPerson() ? "first" : "third"
    };
  }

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
    // 20.3B-01：**长按拆除进行中不再取消拆除**（目标已锁定，射线不再重算），
    // 只清预览——PC 上按住鼠标稍微移出画布不该把拆除进度清零。
    this._on(s, "pointerleave", () => {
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
    this._on(window, "pointerup", (e) => {
      this._joyUp(e);
      // 20.3B-01：兜底收尾（手指按住后滑出画布再松开 → 画布收不到 pointerup）
      this._worldPointerFallback(e, "up");
    });
    this._on(window, "pointercancel", (e) => {
      this._joyUp(e);
      this._worldPointerFallback(e, "cancel");
    });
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
    return this._ndcFromClient(e.clientX, e.clientY);
  }

  /** 屏幕坐标 → NDC（不依赖事件对象，便于用记录里的坐标重新探测）。 */
  _ndcFromClient(x, y) {
    const rect = this.surface.getBoundingClientRect();
    return {
      x: ((x - rect.left) / rect.width) * 2 - 1,
      y: -(((y - rect.top) / rect.height) * 2 - 1)
    };
  }

  /**
   * 当前是否第一人称（20.3B-02）。
   * 相机控制器是**渲染真相**（它会在构造时从 localStorage 恢复视角偏好）；
   * 引擎的 viewMode 只在 setViewMode / toggleViewMode 时同步，可能落后一帧，
   * 因此优先问相机控制器，再回退到引擎。
   */
  _isFirstPerson() {
    const eng = this.engine;
    if (!eng) return false;
    const cc = eng.cameraController;
    if (cc && typeof cc.viewMode === "string") return cc.viewMode === "first";
    if (typeof eng.viewMode === "string") return eng.viewMode === "first";
    return false;
  }

  /**
   * 瞄准 NDC（20.3B-02）。
   * 第一人称：固定屏幕中心 (0,0)（准星）—— 视角由镜头决定，指针落在哪里
   *   与命中无关；这样第一 / 第三人称命中的是同一格，拆除结果完全一致
   *   （同样成功 / 同样失败原因）。
   * 第三人称：指针所在位置。
   */
  _aimNdc(clientX, clientY) {
    if (this._isFirstPerson()) return { x: 0, y: 0 };
    return this._ndcFromClient(clientX, clientY);
  }

  _pointerDown(e) {
    if (this._disposed) return;
    if (e.target !== this.surface && !this.surface.contains(e.target)) return;
    // HUD 与遮罩不参与任何手势（交给 UI 自己处理）
    if (this._isHudTarget(e.target)) return;
    // 摇杆独占自己的 pointerId
    if (this._isJoystickTarget(e.target)) return;
    // 模式可能在本帧之前被改过（enterInteract / openModal …）→ 先同步一次，
    // 避免用旧模式派生出新的手势。
    this._syncModeWatch();

    const pointerType = e.pointerType || "mouse";
    const button = typeof e.button === "number" ? e.button : 0;
    const isMouse = pointerType === "mouse";

    // 20.3B-01：鼠标右键/中键**任何时候**都是镜头手势——
    // 不能被当成「第二根手指」进 pinch（否则左手长按拆除会被误判成缩放，
    // 右键也不会转镜头）。它也不影响已经按下的其它指针。
    if (isMouse && (button === 2 || button === 1)) {
      const rec = this._makeRecord(e, POINTER_ROLE.CAMERA);
      this._pointers.set(e.pointerId, rec);
      e.preventDefault();
      return;
    }

    // 已有手指 → 进入 pinch（**只有触屏**的第二根手指；缩放在任何状态下都可用）
    const world = this._worldPointers();
    if (world.length >= 1 && !isMouse) {
      for (const p of world) {
        p.role = POINTER_ROLE.PINCH;
        p.upgraded = true;
        this._clearHoldTimer(p);
      }
      // 双指缩放 = 主动操作镜头 → 取消拆除（规格：双指缩放才取消拆除）
      if (CANCEL_ON_PINCH) this._endDemolishHold(false, "pinch");
      this._releasePressFeedback(true);
      const rec = this._makeRecord(e, POINTER_ROLE.PINCH);
      rec.upgraded = true;
      this._pointers.set(e.pointerId, rec);
      this._pinchDist = this._pinchDistance();
      e.preventDefault();
      return;
    }

    // 走到这里的指针只有一种角色：点按候选（build-tap）。
    // 鼠标右键/中键在上面已提前返回（camera），触屏第二指也已转成 pinch。
    const role = POINTER_ROLE.BUILD_TAP;
    let paint = false;

    // 20.3A 兼容路径（默认关闭）：按下即命中方块 → 按住拖动连续放置
    if (isMouse && button === 0 && this.allowMousePaint
      && this.engine.build && this.engine.build.enabled && this._acceptsBuildInput()) {
      const hit = this.engine.probeBuildHit(this._aimNdc(e.clientX, e.clientY));
      if (hit) {
        paint = true;
        this.engine.beginBuildGesture();
      }
    }

    const rec = this._makeRecord(e, role);
    rec.paint = paint;
    this._pointers.set(e.pointerId, rec);

    // 拆除模式：**无条件**启动长按计时器（不再要求按下当场命中）。
    // 20.3B-01：按下那一帧可能因为手指遮挡 / 相机矩阵未更新而没命中，
    // 旧实现直接「没有长按」→ 表现为「按住没反应」。
    // 现在到期时用**当前指针位置**重新探测一次，命中才开始拆除。
    if (role === POINTER_ROLE.BUILD_TAP && this._isDemolishMode() && this._acceptsBuildInput()) {
      rec.cell = this._probeCell(this._aimNdc(e.clientX, e.clientY));
      // 拆除会话提前建立（pointerdown 发出，与 120ms 阈值+进度并行）；
      // 误触点按在 pointerup/取消路径主动 cancel。
      if (rec.cell && typeof this.engine.prewarmDemolition === "function") {
        try { this.engine.prewarmDemolition(rec.cell); } catch { /* 引擎未就绪 */ }
      }
      this._scheduleHold(rec);
    }
    // 按下即反馈（放置模式）：幽灵转实感；提交仍在 pointerup 点按判定后，
    // 位移超阈值升级转镜头时复位预览、不误放。
    if (role === POINTER_ROLE.BUILD_TAP && this._isPlaceMode() && this._acceptsBuildInput()
      && typeof this.engine.pressBuildPreview === "function") {
      try { this.engine.pressBuildPreview(this._aimNdc(e.clientX, e.clientY)); } catch { /* 忽略 */ }
    }
    e.preventDefault();
  }

  /**
   * 兜底收尾（20.3B-01）：手指按住后滑出画布再松开 → 画布收不到 pointerup，
   * 拆除长按会卡住（_holdActive 永远为 true）。这里在 window 层补一次。
   * surface 已经处理过的 pointerId 记录已被删除 → 不会重复处理同一次事件。
   */
  _worldPointerFallback(e, kind) {
    const p = this._pointers.get(e.pointerId);
    if (!p || p.role === POINTER_ROLE.JOY) return;
    if (kind === "up") this._pointerUp(e);
    else this._pointerCancel(e);
  }

  /** 用 NDC 探测方块格坐标（没命中返回 null）。 */
  _probeCell(ndc) {
    const eng = this.engine;
    if (!eng || typeof eng.probeBuildHit !== "function" || !ndc) return null;
    try {
      const hit = eng.probeBuildHit(ndc);
      if (hit && hit.block) {
        return { x: hit.block.x, y: hit.block.y, z: hit.block.z };
      }
    } catch {
      /* 引擎未就绪 → 当作没命中 */
    }
    return null;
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
    this._syncModeWatch();
    this._syncModalCancel();
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    p.moved = Math.max(p.moved, Math.hypot(e.clientX - p.startX, e.clientY - p.startY));
    const cc = this.engine.cameraController;

    if (p.role === POINTER_ROLE.PINCH) {
      // 双指缩放 = 主动操作镜头 → 取消拆除（规格）
      if (this._holdActive && CANCEL_ON_PINCH) this._endDemolishHold(false, "pinch");
      const dist = this._pinchDistance();
      if (this._pinchDist > 0 && dist > 0 && cc) {
        const factor = 1 + (this._pinchDist - dist) * TUNE.pinchSensitivity;
        cc.zoom(factor);
      }
      this._pinchDist = dist;
      return;
    }

    if (p.role === POINTER_ROLE.CAMERA) {
      // 主动旋转镜头 → 取消拆除（兼容没有 onRotate 的引擎实现）
      if (this._holdActive && CANCEL_ON_CAMERA_MOVE) this._endDemolishHold(false, "camera-move");
      if (cc && this._canRotateCamera()) {
        cc.orbit(dx * ORBIT_SENSITIVITY, dy * ORBIT_SENSITIVITY);
      }
      // 建造模式下转镜头时实时刷新建造预览（不放置）
      this._refreshBuildPreview(e);
      return;
    }

    // ---- role === build-tap（点按候选） ----

    // 20.3B-01：**长按拆除进行中**的抖动容差与「点按 vs 转镜头」阈值解耦。
    // 拇指轻微漂移（≤ holdMoveTolerancePx）不升级、不取消、也**不转镜头**
    // （镜头晃动会影响瞄准）；超过容差才判定为「玩家主动旋转镜头」。
    if (this._holdActive && p.role === POINTER_ROLE.BUILD_TAP
      && (this._holdPointerId === null || this._holdPointerId === p.id)) {
      if (p.moved <= HOLD_MOVE_TOLERANCE_PX) return;
      if (CANCEL_ON_CAMERA_MOVE) this._endDemolishHold(false, "camera-move");
      p.upgraded = true;
      p.role = POINTER_ROLE.CAMERA;
      this._clearHoldTimer(p);
      this._releasePressFeedback(true);
      if (cc && this._canRotateCamera()) {
        cc.orbit(
          (e.clientX - p.startX) * ORBIT_SENSITIVITY,
          (e.clientY - p.startY) * ORBIT_SENSITIVITY
        );
      }
      this._refreshBuildPreview(e);
      return;
    }

    if (p.paint && this.engine.build && this.engine.build.enabled && this._acceptsBuildInput()) {
      // 20.3A 兼容路径（默认关闭）：按住拖动连续放置
      this._paintAt(e);
      return;
    }
    const threshold = this._upgradeThreshold(p);
    if (!p.upgraded && p.moved > threshold) {
      // 位移超过阈值 → 一次性升级为镜头旋转（此后绝不放置/拆除）
      p.upgraded = true;
      p.role = POINTER_ROLE.CAMERA;
      this._clearHoldTimer(p);
      this._releasePressFeedback(true);
      if (CANCEL_ON_CAMERA_MOVE) this._endDemolishHold(false, "camera-move");
      if (cc && this._canRotateCamera()) {
        cc.orbit(
          (e.clientX - p.startX) * ORBIT_SENSITIVITY,
          (e.clientY - p.startY) * ORBIT_SENSITIVITY
        );
      }
      this._refreshBuildPreview(e);
    }
  }

  /**
   * 「点按 → 转镜头」的升级阈值。
   * 拆除模式下正处于长按计时中时，用长按抖动容差（而不是 dragThresholdPx），
   * 避免玩家按住不放时拇指轻微漂移就丢掉长按。
   */
  _upgradeThreshold(p) {
    if (p && p.holdTimer && this._isDemolishMode()) {
      return Math.max(DRAG_THRESHOLD_PX, HOLD_MOVE_TOLERANCE_PX);
    }
    return DRAG_THRESHOLD_PX;
  }

  _paintAt(e) {
    const ndc = this._aimNdc(e.clientX, e.clientY);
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
    this.engine.updateBuildPreview(this._aimNdc(e.clientX, e.clientY));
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
  /**
   * 启动长按计时器（鼠标 holdMs / 触屏 holdMsTouch）。
   * 计时器到期不代表立刻拆除——到期后还要用当前指针位置重新探测方块。
   */
  _scheduleHold(rec) {
    this._clearHoldTimer(rec);
    const delay = rec.pointerType === "touch" ? HOLD_MS_TOUCH : HOLD_MS;
    rec.holdTimer = setTimeout(() => { this._fireHold(rec); }, delay);
  }

  /**
   * 长按到期：用**当前**指针位置重新探测一次方块，命中才开始拆除。
   * 20.3B-01：按下那一帧可能因为手指遮挡 / 相机矩阵未更新而没命中，
   * 旧实现直接「没有长按」→ 表现为「按住没反应」。
   * 没命中 → 静默不开始（玩家本来就没瞄准方块，不该弹提示）。
   */
  _fireHold(rec) {
    rec.holdTimer = null;
    const cur = this._pointers.get(rec.id);
    if (!cur || cur !== rec || cur.upgraded) return;
    if (cur.role !== POINTER_ROLE.BUILD_TAP) return;
    // 长按期间的抖动容差（与 dragThresholdPx 解耦）
    if (cur.moved > HOLD_MOVE_TOLERANCE_PX) return;
    const cell = this._probeCell(this._aimNdc(cur.x, cur.y));
    if (!cell) return; // 静默不开始
    cur.cell = cell;
    // 引擎拒绝时**不调用** endDemolishHold：否则会误杀「另一个正在进行的长按」
    this._beginDemolishHold(cell, cur.id);
  }

  _clearHoldTimer(rec) {
    if (rec && rec.holdTimer) {
      clearTimeout(rec.holdTimer);
      rec.holdTimer = null;
    }
  }

  /**
   * 启动一次拆除长按（调用引擎 beginDemolishHold）。
   *
   * 20.3B-01：引擎现在会返回明确结果，必须**尊重返回值**：
   *   - `{ ok: true }`                         → 长按成立，登记归属指针
   *   - `{ ok: false, code: "ALREADY_ACTIVE" }` → 同一格已有长按在进行中：
   *     **保持原状态不动**（不重置进度、不抢 _holdPointerId、不再结束它）
   *   - `{ ok: false, code: 其它 }`             → 本次长按不成立
   *     （基岩 / 超距 / 遮挡 / 空 / 模式不对 …）
   *
   * 关键：失败时**绝不能**把 `_holdActive` 置真，也不能顺手调
   * `endDemolishHold()` —— 否则抬手/取消时会误杀「另一个正在进行的长按」。
   *
   * @param {{x:number,y:number,z:number}} cell 目标格
   * @param {number|null} [pointerId] 发起该长按的指针
   * @returns {boolean} 本次输入是否"拥有"了一个进行中的长按
   */
  _beginDemolishHold(cell, pointerId = null) {
    if (!cell) return false;
    const eng = this.engine;
    if (!eng || typeof eng.beginDemolishHold !== "function") return false;
    let res = null;
    try {
      res = eng.beginDemolishHold(cell);
    } catch {
      return false;
    }
    if (res && res.ok === false) {
      // 同一目标已有长按在进行 → 保持原状态不动（不重置进度、不抢归属指针）
      if (res.code === "ALREADY_ACTIVE") return true;
      // 其它拒绝原因 → 本次长按不成立
      return false;
    }
    this._holdActive = true;
    this._holdPointerId = pointerId;
    return true;
  }

  /**
   * 结束拆除长按。
   * @param {boolean} [force=false] 即使当前没有进行中的长按也通知引擎收尾
   *        （pointercancel / blur / 复位时必须调用，避免引擎残留长按状态）
   * @param {string} [reason="release"] 取消理由，会原样传给
   *        engine.endDemolishHold(reason)，引擎据此做 HUD 反馈。
   *        只用引擎登记过的固定字符串：
   *        "release"（松手/取消/复位）、"camera-move"（主动转镜头）、
   *        "pinch"（双指缩放）、"modal-open"（打开面板）。
   */
  _endDemolishHold(force = false, reason = "release") {
    const eng = this.engine;
    if ((this._holdActive || force) && eng && typeof eng.endDemolishHold === "function") {
      try { eng.endDemolishHold(reason); } catch { /* 忽略：引擎已释放 */ }
    }
    // 20.3B-02：清掉归属指针上的长按残留（计时器 / 命中目标），
    // 否则「长按已结束」但计时器还在 → 稍后又发一次拆除请求。
    if (this._holdPointerId !== null) {
      const owner = this._pointers.get(this._holdPointerId);
      if (owner) {
        this._clearHoldTimer(owner);
        owner.cell = null;
      }
    }
    this._holdActive = false;
    this._holdPointerId = null;
  }

  /**
   * 供引擎在打开 UI_MODAL 等场景取消拆除长按（Lead 接线）。
   * @param {string} [reason="modal-open"] 取消理由
   */
  cancelDemolishHold(reason = "modal-open") {
    this._endDemolishHold(false, reason);
  }

  /** UI_MODAL 打开时必须结束拆除长按（与引擎侧 cancelDemolishHold 双保险）。 */
  _syncModalCancel() {
    if (!this._holdActive) return;
    if (!CANCEL_ON_MODAL_OPEN) return;
    if (this._mode() === "ui-modal") this._endDemolishHold(false, "modal-open");
  }

  /** 复位按下实感 + 清理未消费的提前拆除会话（可选引擎钩子）。 */
  _releasePressFeedback(cancelPrewarm = false) {
    const eng = this.engine;
    if (!eng) return;
    if (typeof eng.releaseBuildPreview === "function") {
      try { eng.releaseBuildPreview(); } catch { /* 忽略 */ }
    }
    if (cancelPrewarm && typeof eng.cancelPrewarmedDemolition === "function") {
      try { eng.cancelPrewarmedDemolition("gesture-cancel"); } catch { /* 忽略 */ }
    }
  }

  // ---------- 抬起 / 取消 ----------
  _pointerUp(e) {
    this._syncModeWatch();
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

    // 拆除长按结束（只有"确实是本指针发起的那个长按"才收尾）
    // 20.3B-01：不能无条件 endDemolishHold —— 否则抬手会误杀
    // 「另一个指针 / 另一处」正在进行的长按（多指、快速换目标场景）。
    const ownsHold = this._holdActive && this._holdPointerId === p.id;
    if (ownsHold) this._endDemolishHold(false, "release");

    if (p.paint) {
      // 20.3A 兼容路径：点击落地一次（拖动已落地的格子不重复处理）
      if (isTap && this.engine.build && this.engine.build.enabled) {
        this.engine.handleBuildAction(this._aimNdc(e.clientX, e.clientY), { continuous: false });
      }
      this.engine.endBuildGesture && this.engine.endBuildGesture();
      this._paintKey = null;
      return;
    }

    if (!isTap) {
      // 长按未成立/已取消：清理提前建立的会话与按下实感，不留孤儿会话
      if (!ownsHold) this._releasePressFeedback(true);
      else this._releasePressFeedback(false);
      return;  // 拖动过 → 绝不放置/拆除
    }

    if (this._isDemolishMode()) {
      // 拆除统一由「长按进度」驱动：这里只给引擎一次开始/结束的机会。
      // 20.3B-01：点按时可能还没到长按阈值 → 用当前指针位置重新探测一次，
      // 保证「点一下也能拆」的老行为不至于彻底失效。
      // 但若本指针已经拥有进行中的长按（ownsHold），上面已经收尾过了，
      // 这里**不能**再 begin+end —— 否则刚成立的长按会被立刻取消。
      if (ownsHold) return;
      const cell = p.cell || this._probeCell(this._aimNdc(p.x, p.y));
      if (cell) {
        const started = this._beginDemolishHold(cell, p.id);
        // 只有真的由本指针发起的才收尾（ALREADY_ACTIVE 时归属指针是别人）；
        // endDemolishHold 会同步取消提前建立的服务端会话（点按误触清理）。
        if (started && this._holdPointerId === p.id) this._endDemolishHold(false, "release");
        else if (!started) this._releasePressFeedback(true);
      } else {
        this._releasePressFeedback(true);
      }
      return;
    }

    if (this._isPlaceMode()) {
      if (!this._acceptsBuildInput()) return;
      if (this.engine.build && this.engine.build.enabled) {
        this.engine.handleBuildAction(this._aimNdc(e.clientX, e.clientY), { continuous: false });
        this._releasePressFeedback(false);
        return;
      }
    }

    if (this._acceptsWorldInput()) this.onTap(this._aimNdc(e.clientX, e.clientY));
  }

  _pointerCancel(e) {
    this._syncModeWatch();
    const p = this._pointers.get(e.pointerId);
    if (!p) return;
    this._pointers.delete(e.pointerId);
    this._clearHoldTimer(p);
    // 取消：只有"确实是本指针发起的那个长按"才通知引擎结束，
    // 不要用 force=true 无条件打断（会误杀别人的长按）。
    // 理由用 DEMOLISH_REASONS 里的 "release"（引擎只登记了 release /
    // camera-move / pinch / modal-open 等固定字符串，未登记的理由一律允许取消）
    if (this._holdActive && this._holdPointerId === p.id) {
      this._endDemolishHold(false, "release");
    }
    this._releasePressFeedback(true);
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
    // 复位时结束**本输入自己发起**的长按（force=false）：
    // 不去打断「不是本输入发起」的长按（例如引擎侧或另一处输入）。
    this._endDemolishHold(false, "release");
    this._releasePressFeedback(true);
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
    this._syncModeWatch();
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
    this._syncModalCancel();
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
    // 20.3B-02：每帧轮询一次操作模式 —— 引擎没有接 modes.subscribe 时，
    // 也能在模式切换后的**下一帧**就结束拆除长按（不留残留状态）。
    this._syncModeWatch();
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
    if (this._rotateUnsub) {
      try { this._rotateUnsub(); } catch { /* 忽略 */ }
      this._rotateUnsub = null;
    }
    if (this._modeUnsub) {
      try { this._modeUnsub(); } catch { /* 忽略 */ }
      this._modeUnsub = null;
    }
  }
}

export function createInputManager(deps) { return new InputManager(deps); }
