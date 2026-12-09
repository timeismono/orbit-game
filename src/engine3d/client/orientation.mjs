// ============================================================
// ORBIT 3.0 · client/orientation —— OrientationManager（横竖屏）
// 只作用于 /world 游戏模块，不影响网站其他页面（无全站 CSS
// 旋转、无全局锁定）。职责：
// - enter() 必须由用户点击手势直接调用：先请求全屏（Fullscreen
//   API），再尝试 screen.orientation.lock('landscape')；全部
//   异常捕获并记录降级原因，不抛错。
// - 方向评估：宽 >= 高视为横屏可用；竖屏时回调 onGuide(true)，
//   由 game 层显示旋转引导并暂停本人输入（不暂停服务器/对方）。
// - resize / orientationchange / fullscreenchange 统一回调
//   onResize（game 层据此更新 renderer/camera/HUD/触控映射）。
// - exit()：释放方向锁、退出由游戏开启的全屏、移除监听。
// 兼容性：iOS Safari 无 orientation.lock、iPhone 无元素全屏，
// 均走「引导 + 手动横放后自动进入」的降级路径。
// 20.3B：横竖屏逻辑本身不变（引导/全屏/方向锁行为与回调契约保持
// 原样，game.mjs 的 onGuide(isGuide, info) 消费方式不受影响）；
// 仅新增只读的 blocking 状态（引导页展示时为 true），供输入层
// 在竖屏引导期间忽略镜头手势。第一人称不改变 DOM/HUD 的命中测试，
// 因此第一人称下 HUD 仍可点击——本模块无需为此改动行为。
// ============================================================

export class OrientationManager {
  /**
   * @param {object} deps
   * @param {HTMLElement} deps.root 全屏目标（游戏 stage 根）
   * @param {(isGuide: boolean, info: object) => void} deps.onGuide
   * @param {() => void} deps.onResize
   */
  constructor({ root, onGuide, onResize }) {
    this.root = root;
    this.onGuide = onGuide || (() => {});
    this.onResize = onResize || (() => {});
    this.state = "idle"; // idle | landscape | guide
    this.fullscreenByGame = false;
    this.lockSupported = typeof screen !== "undefined" && !!screen.orientation && typeof screen.orientation.lock === "function";
    this.lastError = null;
    this._listeners = [];
    this._disposed = false;
  }

  _on(target, type, fn, options) {
    target.addEventListener(type, fn, options);
    this._listeners.push([target, type, fn, options]);
  }

  isLandscape() {
    return window.innerWidth >= window.innerHeight;
  }

  /** 是否处于「阻塞输入」状态（竖屏引导页展示中）。 */
  get blocking() {
    return this.state === "guide";
  }

  /** 由用户点击手势直接调用。返回最终状态。 */
  async enter() {
    // 1) 全屏（部分浏览器要求恰在手势内调用，失败不阻断流程）
    try {
      if (!document.fullscreenElement && this.root.requestFullscreen) {
        await this.root.requestFullscreen({ navigationUI: "hide" }).catch(async () => {
          await this.root.requestFullscreen();
        });
        this.fullscreenByGame = !!document.fullscreenElement;
      }
    } catch (err) {
      this.lastError = `fullscreen: ${err && err.name || err}`;
    }
    // 2) 方向锁定（不支持/被拒都记录，走引导降级）
    if (this.lockSupported) {
      try {
        await screen.orientation.lock("landscape");
      } catch (err) {
        this.lastError = `orientation-lock: ${err && err.name || err}`;
      }
    } else {
      this.lastError = "orientation-lock: unsupported";
    }
    // 3) 监听与首次评估
    this._on(window, "resize", () => { this.evaluate(); this.onResize(); });
    this._on(window, "orientationchange", () => { this.evaluate(); this.onResize(); });
    this._on(document, "fullscreenchange", () => {
      if (!document.fullscreenElement) this.fullscreenByGame = false;
      this.evaluate();
      this.onResize();
    });
    this.evaluate();
    return this.state;
  }

  evaluate() {
    const landscape = this.isLandscape();
    const next = landscape ? "landscape" : "guide";
    if (next !== this.state) {
      this.state = next;
      this.onGuide(next === "guide", {
        lockSupported: this.lockSupported,
        fullscreen: !!document.fullscreenElement,
        lastError: this.lastError
      });
    }
    return this.state;
  }

  /** 引导页「重新尝试」：再次尝试全屏 + 锁定（仍需用户手势，直接绑定点击）。 */
  async retry() {
    this.lastError = null;
    await this.enter();
    return this.state;
  }

  async exit() {
    try {
      if (screen.orientation && typeof screen.orientation.unlock === "function") screen.orientation.unlock();
    } catch { /* 不支持时忽略 */ }
    try {
      if (this.fullscreenByGame && document.fullscreenElement) await document.exitFullscreen();
    } catch { /* 已退出时忽略 */ }
    this.fullscreenByGame = false;
    this.dispose();
  }

  dispose() {
    if (this._disposed) return;
    this._disposed = true;
    for (const [target, type, fn, options] of this._listeners) target.removeEventListener(type, fn, options);
    this._listeners = [];
    this.state = "idle";
  }
}

export function createOrientationManager(deps) { return new OrientationManager(deps); }
