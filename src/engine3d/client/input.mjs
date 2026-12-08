// ============================================================
// ORBIT 3.0 · client/input —— InputManager（输入管理）
// 统一触控/鼠标/键盘：
// - 左下虚拟摇杆（多点触控独立 pointerId，与镜头拖拽并行）
// - 空白区单指拖拽旋转镜头（俯视模式为平移）、双指捏合缩放
// - 点按（短时、小位移）与拖拽按阈值分离：点按 -> 点击寻路
// - 建造模式（20.3A）：命中方块的单指拖拽 -> 连续放置/拆除，
//   不会旋转镜头；双指仍为缩放；未命中方块时才允许转镜头
// - PC：WASD/方向键移动、Shift 奔跑、空格跳跃、1/2/3 镜头、
//   R 复位镜头、鼠标拖拽旋转、滚轮缩放；自由模式 WASD 移镜头
// 全部监听登记在册，dispose 时逐一移除（多次进出无泄漏）。
// ============================================================

const TAP_MAX_MS = 260;
const TAP_MAX_PX = 9;
const JOYSTICK_RADIUS = 52;

export class InputManager {
  /**
   * @param {object} deps
   * @param {HTMLElement} deps.surface 接收镜头手势的区域（canvas 容器）
   * @param {HTMLElement} deps.joystickBase / deps.joystickKnob 摇杆元素
   * @param {Engine} deps.engine
   */
  constructor({ surface, joystickBase, joystickKnob, engine, onTap }) {
    this.surface = surface;
    this.joyBase = joystickBase;
    this.joyKnob = joystickKnob;
    this.engine = engine;
    this.onTap = onTap || (() => {});
    this._listeners = [];
    this._joyPointer = null;
    this._lookPointers = new Map(); // pointerId -> {x, y, startX, startY, startT, moved}
    this._pinchDist = 0;
    this._paintKey = null; // 建造涂抹：上一次落地的目标格
    this._keys = new Set();
    this._disposed = false;
    this._attach();
  }

  _on(target, type, fn, options) {
    target.addEventListener(type, fn, options);
    this._listeners.push([target, type, fn, options]);
  }

  get listenerCount() { return this._listeners.length; }

  _attach() {
    const s = this.surface;
    this._on(s, "pointerdown", (e) => this._pointerDown(e));
    this._on(s, "pointermove", (e) => this._pointerMove(e));
    this._on(s, "pointerup", (e) => this._pointerUp(e));
    this._on(s, "pointercancel", (e) => this._pointerUp(e));
    this._on(s, "wheel", (e) => {
      e.preventDefault();
      this.engine.cameraController.zoom(e.deltaY > 0 ? 1.12 : 0.9);
    }, { passive: false });
    this._on(this.joyBase, "pointerdown", (e) => this._joyDown(e));
    this._on(window, "pointermove", (e) => this._joyMove(e));
    this._on(window, "pointerup", (e) => this._joyUp(e));
    this._on(window, "pointercancel", (e) => this._joyUp(e));
    this._on(window, "keydown", (e) => this._key(e, true));
    this._on(window, "keyup", (e) => this._key(e, false));
    this._on(window, "blur", () => { this._keys.clear(); this._applyKeys(); });
  }

  // ---------- 摇杆 ----------
  _joyDown(e) {
    if (this._joyPointer !== null) return;
    this._joyPointer = e.pointerId;
    this.joyBase.setPointerCapture && this.joyBase.setPointerCapture(e.pointerId);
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
    input.moveX = dx / max;
    input.moveZ = dy / max;
  }

  _joyUp(e) {
    if (e.pointerId !== this._joyPointer) return;
    this._joyPointer = null;
    this.joyKnob.style.transform = "translate(0px, 0px)";
    if (!this._keys.size) {
      this.engine.input.moveX = 0;
      this.engine.input.moveZ = 0;
    } else this._applyKeys();
  }

  // ---------- 镜头手势 / 点按 ----------
  _ndc(e) {
    const rect = this.surface.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * 2 - 1,
      y: -(((e.clientY - rect.top) / rect.height) * 2 - 1)
    };
  }

  _pointerDown(e) {
    if (e.target !== this.surface && !this.surface.contains(e.target)) return;
    // 只处理画布空白区：HUD 控件有自己的处理且会 stopPropagation
    if (e.target.closest && e.target.closest("[data-hud]")) return;
    const buildOn = !!(this.engine.build && this.engine.build.enabled);
    // 建造模式：命中方块 -> 涂抹手势（不旋转镜头）；未命中 -> 允许转镜头
    let paint = false;
    if (buildOn) {
      const hit = this.engine.probeBuildHit(this._ndc(e));
      if (hit) {
        paint = true;
        this.engine.beginBuildGesture();
      }
    }
    this._lookPointers.set(e.pointerId, {
      x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY,
      startT: performance.now(), moved: 0, paint
    });
    if (this._lookPointers.size === 2) {
      const [p1, p2] = [...this._lookPointers.values()];
      this._pinchDist = Math.hypot(p1.x - p2.x, p1.y - p2.y);
    }
    e.preventDefault();
  }

  _pointerMove(e) {
    const p = this._lookPointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    p.moved = Math.max(p.moved, Math.hypot(e.clientX - p.startX, e.clientY - p.startY));
    const cc = this.engine.cameraController;
    if (this._lookPointers.size === 2) {
      const [p1, p2] = [...this._lookPointers.values()];
      const dist = Math.hypot(p1.x - p2.x, p1.y - p2.y);
      if (this._pinchDist > 0 && dist > 0) cc.zoom(this._pinchDist / dist);
      this._pinchDist = dist;
      return;
    }
    // 建造涂抹：命中目标格变化才落地，镜头保持不动
    if (p.paint && this.engine.build && this.engine.build.enabled) {
      const res = this.engine.updateBuildPreview(this._ndc(e));
      if (res && res.cell) {
        const key = `${res.cell.x},${res.cell.y},${res.cell.z}`;
        if (key !== this._paintKey) {
          this._paintKey = key;
          this.engine.handleBuildAction(this._ndc(e), { continuous: true });
        }
      }
      return;
    }
    if (cc.mode === "overhead") {
      const scale = this.engine.cameraController.overheadHeight / Math.max(200, this.surface.clientHeight);
      cc.pan(-dx * scale, -dy * scale);
    } else {
      cc.orbit(dx * 0.0052, dy * 0.0052);
    }
  }

  _pointerUp(e) {
    const p = this._lookPointers.get(e.pointerId);
    if (!p) return;
    this._lookPointers.delete(e.pointerId);
    if (this._lookPointers.size < 2) this._pinchDist = 0;
    const dt = performance.now() - p.startT;
    const isTap = dt <= TAP_MAX_MS && p.moved <= TAP_MAX_PX && this._lookPointers.size === 0;
    // 建造模式：单击直接落地一次（涂抹已落地的格子不重复处理）
    if (p.paint && this.engine.build && this.engine.build.enabled) {
      if (isTap) this.engine.handleBuildAction(this._ndc(e), { continuous: false });
      this.engine.endBuildGesture();
      this._paintKey = null;
      return;
    }
    if (isTap) {
      this.onTap(this._ndc(e));
    }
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
      if (code === "KeyR") cc.reset();
    }
    if (down) this._keys.add(code); else this._keys.delete(code);
    this._applyKeys();
  }

  _applyKeys() {
    if (this.engine.cameraController.mode === "free") {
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
    if (cc.mode !== "free") return;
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
    for (const [target, type, fn, options] of this._listeners) {
      target.removeEventListener(type, fn, options);
    }
    this._listeners = [];
    this._lookPointers.clear();
    this._keys.clear();
  }
}

export function createInputManager(deps) { return new InputManager(deps); }
