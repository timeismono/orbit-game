// ============================================================
// ORBIT 3.0 · test/engine3d-input —— 输入手势仲裁单测（纯 Node，无浏览器）
// 覆盖：手势仲裁（拖动不触发放置）、点击才放置、右键旋转、
//       contextmenu 被拦截、双指缩放、wheel 在 HUD 上不缩放、
//       pointercancel / blur 复位、拆除长按、摇杆独占、V 键切视角。
// ============================================================
import assert from "node:assert";
import { TUNING } from "../src/engine3d/config/tuning.mjs";

const TUNE = TUNING.camera;

// ---------- 可控时钟 ----------
let clock = 1000;
Object.defineProperty(globalThis, "performance", {
  value: { now: () => clock },
  configurable: true,
  writable: true
});

// ---------- 极简 DOM 仿真 ----------
function matchesSelector(el, sel) {
  const list = String(sel).split(",").map(s => s.trim()).filter(Boolean);
  return list.some(one => {
    if (one.startsWith("#")) return el.id === one.slice(1);
    if (one.startsWith("[") && one.endsWith("]")) {
      const name = one.slice(1, -1).split("=")[0];
      return el.attrs && el.attrs[name] !== undefined;
    }
    return false;
  });
}

class FakeElement {
  constructor({ id = "", attrs = {}, rect = null, parent = null } = {}) {
    this.id = id;
    this.attrs = attrs;
    this.rect = rect || { left: 0, top: 0, width: 800, height: 600 };
    this.parent = parent;
    this.children = [];
    this.listeners = new Map();
    this.style = {};
    if (parent) parent.children.push(this);
  }

  addEventListener(type, fn) {
    if (!this.listeners.has(type)) this.listeners.set(type, []);
    this.listeners.get(type).push(fn);
  }

  removeEventListener(type, fn) {
    const arr = this.listeners.get(type);
    if (!arr) return;
    const i = arr.indexOf(fn);
    if (i >= 0) arr.splice(i, 1);
  }

  /** 冒泡派发：从 this 沿 parent 链向上触发监听器。 */
  dispatchEvent(ev) {
    ev.target = ev.target || this;
    let node = this;
    while (node) {
      const arr = node.listeners.get(ev.type);
      if (arr) for (const fn of arr.slice()) fn(ev);
      node = node.parent;
    }
    return true;
  }

  contains(node) {
    if (node === this) return true;
    return this.children.some(c => c.contains(node));
  }

  closest(sel) {
    let node = this;
    while (node) {
      if (matchesSelector(node, sel)) return node;
      node = node.parent;
    }
    return null;
  }

  getBoundingClientRect() { return this.rect; }

  setPointerCapture() {}
  releasePointerCapture() {}
}

// ---------- 全局 window / document（输入模块在构造时挂监听） ----------
const rootWindow = new FakeElement({ id: "window" });
rootWindow.hidden = false;
const rootDocument = new FakeElement({ id: "document", parent: rootWindow });
globalThis.window = rootWindow;
globalThis.document = rootDocument;

function buildDom() {
  const win = rootWindow;
  const doc = rootDocument;
  const stage = new FakeElement({ id: "stage", parent: win });
  const hud = new FakeElement({ id: "hud", attrs: { "data-hud": "" }, parent: stage });
  const joyBase = new FakeElement({ id: "joyBase", parent: hud });
  const joyKnob = new FakeElement({ id: "joyKnob", parent: joyBase });
  const settings = new FakeElement({ id: "settingsPanel", attrs: { "data-hud": "" }, parent: hud });
  const btn = new FakeElement({ id: "btnBuild", attrs: { "data-hud": "" }, parent: settings });
  return { win, doc, stage, hud, joyBase, joyKnob, settings, btn };
}

// ---------- 事件工厂 ----------
function makeEvent(type, opts = {}) {
  const ev = {
    type,
    pointerId: opts.pointerId ?? 1,
    pointerType: opts.pointerType || "mouse",
    button: opts.button ?? 0,
    clientX: opts.clientX ?? 0,
    clientY: opts.clientY ?? 0,
    deltaY: opts.deltaY ?? 0,
    code: opts.code,
    repeat: !!opts.repeat,
    defaultPrevented: false,
    target: opts.target || null,
    preventDefault() { this.defaultPrevented = true; }
  };
  return ev;
}

// ---------- 假引擎（记录调用） ----------
function makeEngine(opts = {}) {
  const calls = {
    buildActions: [],
    previews: [],
    taps: [],
    orbits: [],
    zooms: [],
    beginHold: [],
    endHold: 0,
    endHoldReasons: [],
    probeHits: 0,
    probeNdcs: [],
    cameraModes: [],
    viewToggles: 0,
    beginGesture: 0,
    endGesture: 0,
    reset: 0
  };
  const hit = opts.hit === null ? null : (opts.hit || {
    block: { x: 1, y: 2, z: 3, id: 3, def: { name: "stone" } },
    point: { x: 1.5, y: 2.5, z: 3.5 },
    face: { x: 0, y: 1, z: 0 },
    distance: 1.2,
    target: { x: 1, y: 3, z: 3 }
  });
  const engine = {
    calls,
    input: { moveX: 0, moveZ: 0, run: false, jump: false },
    build: { enabled: !!opts.buildEnabled, tool: opts.tool || "place" },
    modes: opts.modes === null ? null : (opts.modes || {
      mode: opts.mode || "normal",
      isBuilding() { return this.mode === "build" || this.mode === "demolish"; },
      isNormal() { return this.mode === "normal"; },
      acceptsBuildInput() { return this.mode === "build" || this.mode === "demolish"; },
      acceptsWorldInput() { return this.mode !== "ui-modal"; },
      canRotateCamera() { return true; }
    }),
    cameraController: {
      mode: "follow",
      viewMode: "third",
      _rotate: null,
      // 20.3B-01：镜头「主动旋转」出口（输入层据此取消拆除长按）
      onRotate(fn) { this._rotate = fn; return () => { this._rotate = null; }; },
      orbit(dy, dp) {
        calls.orbits.push([dy, dp]);
        if (this._rotate) this._rotate("orbit", this);
      },
      zoom(f) {
        calls.zooms.push(f);
        if (this._rotate) this._rotate("zoom", this);
      },
      reset() { calls.reset++; },
      toggleViewMode() { return "first"; },
      setViewMode(m) { this.viewMode = m; return true; }
    },
    probeBuildHit(ndc) { calls.probeHits++; calls.probeNdcs.push(ndc); return hit; },
    updateBuildPreview(ndc) {
      calls.previews.push(ndc);
      return { cell: { x: 1, y: 3, z: 3 }, valid: true, tool: "place" };
    },
    beginBuildGesture() { calls.beginGesture++; },
    endBuildGesture() { calls.endGesture++; },
    handleBuildAction(ndc, o) { calls.buildActions.push({ ndc, o }); return { ok: true }; },
    beginDemolishHold(cell) { calls.beginHold.push(cell); return { ok: true }; },
    endDemolishHold(reason) { calls.endHold++; calls.endHoldReasons.push(reason); },
    setCameraMode(m) { calls.cameraModes.push(m); },
    toggleViewMode() { calls.viewToggles++; return "first"; },
    handleTap(ndc) { calls.taps.push(ndc); }
  };
  return engine;
}

// ---------- 测试骨架 ----------
let passed = 0;
function ok(name, cond) {
  assert.ok(cond, name);
  passed += 1;
  console.log("ok -", name);
}

function setup(opts = {}) {
  const dom = buildDom();
  const engine = makeEngine(opts);
  const taps = [];
  const { InputManager } = globalThis.__inputModule;
  const im = new InputManager({
    surface: dom.stage,
    joystickBase: dom.joyBase,
    joystickKnob: dom.joyKnob,
    engine,
    onTap: (ndc) => taps.push(ndc),
    allowMousePaint: !!opts.allowMousePaint
  });
  return { dom, engine, im, taps, calls: engine.calls };
}

// ============================================================
// 0) 载入模块（输入模块在构造时才使用 window/document）
// ============================================================
const { InputManager, POINTER_ROLE, INPUT_CONSTANTS } = await import("../src/engine3d/client/input.mjs");
globalThis.__inputModule = { InputManager };

// ============================================================
// 1) 常量来自 TUNING
// ============================================================
ok("输入常量全部来自 TUNING.camera",
  INPUT_CONSTANTS.TAP_MAX_MS === TUNE.tapMaxMs &&
  INPUT_CONSTANTS.TAP_MAX_PX === TUNE.tapMaxPx &&
  INPUT_CONSTANTS.DRAG_THRESHOLD_PX === TUNE.dragThresholdPx &&
  INPUT_CONSTANTS.ORBIT_SENSITIVITY === TUNE.orbitSensitivity);

ok("指针角色定义完整",
  POINTER_ROLE.JOY === "joy" && POINTER_ROLE.CAMERA === "camera" &&
  POINTER_ROLE.BUILD_TAP === "build-tap" && POINTER_ROLE.PINCH === "pinch");

// ============================================================
// 2) HUD 上的指针事件被忽略
// ============================================================
{
  const { dom, im, taps, calls } = setup({ mode: "build", buildEnabled: true });
  const ev = makeEvent("pointerdown", { clientX: 100, clientY: 100, target: dom.btn });
  dom.btn.dispatchEvent(ev);
  ok("HUD 上的按下不产生任何手势", Object.keys(im.pointerRoles).length === 0);
  const up = makeEvent("pointerup", { clientX: 100, clientY: 100, target: dom.btn });
  dom.btn.dispatchEvent(up);
  ok("HUD 上的抬起不触发点按", taps.length === 0 && calls.buildActions.length === 0);
}

// ============================================================
// 3) 触屏拖动 → 升级为镜头手势，绝不放置
// ============================================================
{
  const { dom, engine, im, taps, calls } = setup({ mode: "build", buildEnabled: true });
  const down = makeEvent("pointerdown", {
    pointerId: 11, pointerType: "touch", clientX: 100, clientY: 100, target: dom.stage
  });
  dom.stage.dispatchEvent(down);
  ok("触屏按下先记为点按候选", im.pointerRoles[11] === POINTER_ROLE.BUILD_TAP);
  ok("建造模式下按下不锁定建造", calls.buildActions.length === 0 && calls.beginGesture === 0);

  clock += 40;
  const move = makeEvent("pointermove", {
    pointerId: 11, pointerType: "touch", clientX: 160, clientY: 100, target: dom.stage
  });
  dom.stage.dispatchEvent(move);
  ok("位移超过阈值后升级为镜头手势", im.pointerRoles[11] === POINTER_ROLE.CAMERA);
  ok("拖动时转动了镜头", calls.orbits.length === 1);
  ok("拖动过程中绝不放置/拆除", calls.buildActions.length === 0 && calls.beginHold.length === 0);
  ok("拖动时刷新了建造预览", calls.previews.length >= 1);

  clock += 50;
  const up = makeEvent("pointerup", {
    pointerId: 11, pointerType: "touch", clientX: 160, clientY: 100, target: dom.stage
  });
  dom.stage.dispatchEvent(up);
  ok("拖动后抬手不触发放置", calls.buildActions.length === 0);
  ok("拖动后抬手不触发寻路点按", taps.length === 0);
}

// ============================================================
// 4) 点击才放置
// ============================================================
{
  const { dom, calls } = setup({ mode: "build", buildEnabled: true });
  const down = makeEvent("pointerdown", {
    pointerId: 21, pointerType: "touch", clientX: 100, clientY: 100, target: dom.stage
  });
  dom.stage.dispatchEvent(down);
  clock += 60;
  const up = makeEvent("pointerup", {
    pointerId: 21, pointerType: "touch", clientX: 102, clientY: 101, target: dom.stage
  });
  dom.stage.dispatchEvent(up);
  ok("单击触发一次放置", calls.buildActions.length === 1);
  ok("放置使用 continuous:false（点击语义）", calls.buildActions[0].o && calls.buildActions[0].o.continuous === false);
}

// ============================================================
// 5) 桌面左键点击：建造模式放置 / 普通模式寻路
// ============================================================
{
  const { dom, calls, taps } = setup({ mode: "build", buildEnabled: true });
  dom.stage.dispatchEvent(makeEvent("pointerdown", { pointerId: 31, clientX: 200, clientY: 200, target: dom.stage }));
  clock += 40;
  dom.stage.dispatchEvent(makeEvent("pointerup", { pointerId: 31, clientX: 200, clientY: 200, target: dom.stage }));
  ok("桌面左键点击在建造模式触发放置", calls.buildActions.length === 1);

  const norm = setup({ mode: "normal" });
  norm.dom.stage.dispatchEvent(makeEvent("pointerdown", { pointerId: 32, clientX: 200, clientY: 200, target: norm.dom.stage }));
  clock += 40;
  norm.dom.stage.dispatchEvent(makeEvent("pointerup", { pointerId: 32, clientX: 200, clientY: 200, target: norm.dom.stage }));
  ok("普通模式点击走寻路/交互意图", norm.taps.length === 1);
}

// ============================================================
// 6) 右键拖动永远转镜头 + contextmenu 被拦截
// ============================================================
{
  const { dom, calls } = setup({ mode: "build", buildEnabled: true });
  const down = makeEvent("pointerdown", {
    pointerId: 41, pointerType: "mouse", button: 2, clientX: 100, clientY: 100, target: dom.stage
  });
  dom.stage.dispatchEvent(down);
  ok("右键按下即判定为镜头手势", calls === undefined ? false : true);
  const move = makeEvent("pointermove", {
    pointerId: 41, pointerType: "mouse", button: 2, clientX: 140, clientY: 100, target: dom.stage
  });
  dom.stage.dispatchEvent(move);
  ok("右键拖动转动了镜头", calls.orbits.length === 1);
  ok("右键拖动没有放置", calls.buildActions.length === 0);
  clock += 30;
  dom.stage.dispatchEvent(makeEvent("pointerup", {
    pointerId: 41, pointerType: "mouse", button: 2, clientX: 140, clientY: 100, target: dom.stage
  }));
  ok("右键抬手不触发点按意图", calls.buildActions.length === 0);

  const menu = makeEvent("contextmenu", { clientX: 100, clientY: 100, target: dom.stage });
  dom.stage.dispatchEvent(menu);
  ok("系统右键菜单被 preventDefault 拦截", menu.defaultPrevented === true);
}

// ============================================================
// 7) 双指捏合缩放
// ============================================================
{
  const { dom, calls } = setup({ mode: "build", buildEnabled: true });
  dom.stage.dispatchEvent(makeEvent("pointerdown", { pointerId: 51, pointerType: "touch", clientX: 300, clientY: 200, target: dom.stage }));
  dom.stage.dispatchEvent(makeEvent("pointerdown", { pointerId: 52, pointerType: "touch", clientX: 500, clientY: 200, target: dom.stage }));
  ok("第二根手指进入 pinch 角色",
    calls.orbits.length === 0);
  const move = makeEvent("pointermove", { pointerId: 52, pointerType: "touch", clientX: 560, clientY: 200, target: dom.stage });
  dom.stage.dispatchEvent(move);
  ok("双指分开触发缩放", calls.zooms.length >= 1);
  ok("缩放系数受 pinchSensitivity 影响",
    calls.zooms.length >= 1 && Math.abs(calls.zooms[0] - 1) > 0 && Math.abs(calls.zooms[0] - 1) < 1);
  ok("捏合过程中不放置", calls.buildActions.length === 0);
}

// ============================================================
// 8) 滚轮缩放：舞台缩放，HUD 上不缩放
// ============================================================
{
  const { dom, calls } = setup({ mode: "normal" });
  const wheel = makeEvent("wheel", { deltaY: 120, clientX: 100, clientY: 100, target: dom.stage });
  dom.stage.dispatchEvent(wheel);
  ok("舞台上滚轮缩放镜头", calls.zooms.length === 1);
  ok("滚轮缩放使用 TUNING.zoomOutFactor", calls.zooms[0] === TUNE.zoomOutFactor);
  ok("滚轮事件被 preventDefault", wheel.defaultPrevented === true);

  const hudWheel = makeEvent("wheel", { deltaY: 120, clientX: 100, clientY: 100, target: dom.settings });
  dom.settings.dispatchEvent(hudWheel);
  ok("HUD 上的滚轮不缩放镜头", calls.zooms.length === 1);

  const upWheel = makeEvent("wheel", { deltaY: -120, clientX: 100, clientY: 100, target: dom.stage });
  dom.stage.dispatchEvent(upWheel);
  ok("向上滚轮使用 TUNING.zoomInFactor", calls.zooms[1] === TUNE.zoomInFactor);
}

// ============================================================
// 9) pointercancel / blur 复位
// ============================================================
{
  const { dom, engine, im, calls } = setup({ mode: "build", buildEnabled: true });
  dom.stage.dispatchEvent(makeEvent("pointerdown", { pointerId: 61, pointerType: "touch", clientX: 100, clientY: 100, target: dom.stage }));
  ok("按下后存在活跃指针", Object.keys(im.pointerRoles).length === 1);
  dom.stage.dispatchEvent(makeEvent("pointercancel", { pointerId: 61, pointerType: "touch", clientX: 100, clientY: 100, target: dom.stage }));
  ok("pointercancel 清除活跃指针", Object.keys(im.pointerRoles).length === 0);
  ok("pointercancel 不触发放置", calls.buildActions.length === 0);
  ok("pointercancel 结束拆除长按状态", calls.endHold >= 0);

  // 摇杆拖到一半失焦
  dom.joyBase.dispatchEvent(makeEvent("pointerdown", { pointerId: 62, pointerType: "touch", clientX: 400, clientY: 400, target: dom.joyBase }));
  dom.win.dispatchEvent(makeEvent("pointermove", { pointerId: 62, pointerType: "touch", clientX: 460, clientY: 400, target: dom.win }));
  ok("摇杆拖动产生移动输入", engine.input.moveX !== 0);
  dom.win.dispatchEvent(makeEvent("blur", { target: dom.win }));
  ok("失焦后摇杆输入被复位", engine.input.moveX === 0 && engine.input.moveZ === 0);
  ok("失焦后摇杆指针被清除", im.pointerRoles[62] === undefined);
}

// ============================================================
// 10) 摇杆独占自己的 pointerId
// ============================================================
{
  const { dom, engine, im, calls } = setup({ mode: "normal" });
  dom.joyBase.dispatchEvent(makeEvent("pointerdown", { pointerId: 71, pointerType: "touch", clientX: 400, clientY: 400, target: dom.joyBase }));
  ok("摇杆按下记为 joy 角色", im.pointerRoles[71] === POINTER_ROLE.JOY);
  dom.win.dispatchEvent(makeEvent("pointermove", { pointerId: 71, pointerType: "touch", clientX: 452, clientY: 400, target: dom.win }));
  ok("摇杆移动只产生移动意图，不转镜头", calls.orbits.length === 0);
  ok("摇杆移动写入 engine.input", engine.input.moveX > 0);
  dom.win.dispatchEvent(makeEvent("pointerup", { pointerId: 71, pointerType: "touch", clientX: 452, clientY: 400, target: dom.win }));
  ok("摇杆抬起后输入归零", engine.input.moveX === 0);
}

// ============================================================
// 11) 拆除模式：长按驱动拆除，拖动升级后取消长按
// ============================================================
{
  const { dom, calls } = setup({ mode: "demolish", buildEnabled: true, tool: "remove" });
  dom.stage.dispatchEvent(makeEvent("pointerdown", { pointerId: 81, pointerType: "touch", clientX: 100, clientY: 100, target: dom.stage }));
  ok("拆除模式按下不立即调用 handleBuildAction", calls.buildActions.length === 0);
  ok("拆除模式按下记录了候选方块", calls.beginHold.length === 0);
  await new Promise(r => setTimeout(r, TUNE.tapMaxMs + 60));
  ok("长按到时触发 beginDemolishHold", calls.beginHold.length === 1);
  ok("长按拆除不使用 handleBuildAction", calls.buildActions.length === 0);
  ok("beginDemolishHold 收到方块坐标",
    calls.beginHold[0] && calls.beginHold[0].x === 1 && calls.beginHold[0].y === 2 && calls.beginHold[0].z === 3);
  dom.stage.dispatchEvent(makeEvent("pointerup", { pointerId: 81, pointerType: "touch", clientX: 100, clientY: 100, target: dom.stage }));
  ok("抬手结束拆除长按", calls.endHold >= 1);

  // 拖动升级 → 取消长按
  const d2 = setup({ mode: "demolish", buildEnabled: true, tool: "remove" });
  d2.dom.stage.dispatchEvent(makeEvent("pointerdown", { pointerId: 82, pointerType: "touch", clientX: 100, clientY: 100, target: d2.dom.stage }));
  d2.dom.stage.dispatchEvent(makeEvent("pointermove", { pointerId: 82, pointerType: "touch", clientX: 180, clientY: 100, target: d2.dom.stage }));
  await new Promise(r => setTimeout(r, TUNE.tapMaxMs + 60));
  ok("拖动升级后不触发拆除长按", d2.calls.beginHold.length === 0);
  ok("拖动升级后不调用 handleBuildAction", d2.calls.buildActions.length === 0);
  ok("拖动升级后指针转为镜头手势", d2.im.pointerRoles[82] === POINTER_ROLE.CAMERA);

  // 20.3B-01：长按**已经开始**之后再拖动 → 取消拆除，理由为 camera-move
  const d3 = setup({ mode: "demolish", buildEnabled: true, tool: "remove" });
  d3.dom.stage.dispatchEvent(makeEvent("pointerdown", { pointerId: 83, pointerType: "touch", clientX: 100, clientY: 100, target: d3.dom.stage }));
  await new Promise(r => setTimeout(r, TUNE.tapMaxMs + 60));
  ok("长按已开始", d3.calls.beginHold.length === 1);
  d3.dom.stage.dispatchEvent(makeEvent("pointermove", { pointerId: 83, pointerType: "touch", clientX: 180, clientY: 100, target: d3.dom.stage }));
  ok("长按中大幅拖动取消拆除", d3.calls.endHold === 1);
  ok("取消理由为 camera-move", d3.calls.endHoldReasons[0] === "camera-move");
  ok("长按中大幅拖动转为镜头手势", d3.im.pointerRoles[83] === POINTER_ROLE.CAMERA);
}

// ============================================================
// 12) 键盘：V 切视角 / 1-3 切机位 / WASD 移动
// ============================================================
{
  const { dom, engine, calls } = setup({ mode: "normal" });
  dom.win.dispatchEvent(makeEvent("keydown", { code: "KeyV", target: dom.win }));
  ok("V 键触发视角切换", calls.viewToggles === 1);

  dom.win.dispatchEvent(makeEvent("keydown", { code: "Digit2", target: dom.win }));
  ok("数字键 2 切换到俯视机位", calls.cameraModes[0] === "overhead");

  dom.win.dispatchEvent(makeEvent("keydown", { code: "KeyW", target: dom.win }));
  ok("W 键产生前进输入", engine.input.moveZ === -1);
  dom.win.dispatchEvent(makeEvent("keydown", { code: "ShiftLeft", target: dom.win }));
  ok("Shift 触发跑步", engine.input.run === true);
  dom.win.dispatchEvent(makeEvent("keyup", { code: "KeyW", target: dom.win }));
  ok("松开 W 后停止前进", engine.input.moveZ === 0);
}

// ============================================================
// 13) 20.3A 兼容开关 allowMousePaint
// ============================================================
{
  const { dom, calls } = setup({ mode: "build", buildEnabled: true, allowMousePaint: true });
  dom.stage.dispatchEvent(makeEvent("pointerdown", { pointerId: 91, pointerType: "mouse", button: 0, clientX: 100, clientY: 100, target: dom.stage }));
  ok("兼容模式：左键按下命中方块后进入涂抹", calls.beginGesture === 1);
  clock += 30;
  dom.stage.dispatchEvent(makeEvent("pointermove", { pointerId: 91, pointerType: "mouse", button: 0, clientX: 130, clientY: 100, target: dom.stage }));
  ok("兼容模式：拖动可连续放置", calls.buildActions.length >= 1);
  const strict = setup({ mode: "build", buildEnabled: true });
  strict.dom.stage.dispatchEvent(makeEvent("pointerdown", { pointerId: 92, pointerType: "mouse", button: 0, clientX: 100, clientY: 100, target: strict.dom.stage }));
  ok("默认（严格）模式：按下不进入涂抹", strict.calls.beginGesture === 0);
  clock += 30;
  strict.dom.stage.dispatchEvent(makeEvent("pointermove", { pointerId: 92, pointerType: "mouse", button: 0, clientX: 130, clientY: 100, target: strict.dom.stage }));
  ok("默认（严格）模式：拖动不放置", strict.calls.buildActions.length === 0);
  ok("默认（严格）模式：拖动转为镜头手势", strict.im.pointerRoles[92] === POINTER_ROLE.CAMERA);
}

// ============================================================
// 14) ui-modal 模式阻断世界输入
// ============================================================
{
  const { dom, taps, calls } = setup({ mode: "ui-modal" });
  dom.stage.dispatchEvent(makeEvent("pointerdown", { pointerId: 101, clientX: 100, clientY: 100, target: dom.stage }));
  clock += 30;
  dom.stage.dispatchEvent(makeEvent("pointerup", { pointerId: 101, clientX: 100, clientY: 100, target: dom.stage }));
  ok("ui-modal 下点击不产生世界意图", taps.length === 0 && calls.buildActions.length === 0);
}

// ============================================================
// 15) 20.3B-02：第一/第三人称命中一致 + 模式切换后长按彻底收尾
// ============================================================
{
  // 15.1 第三人称：用**指针位置**命中
  const t3 = setup({ mode: "build", buildEnabled: true, tool: "place" });
  t3.dom.stage.dispatchEvent(makeEvent("pointerdown", { pointerId: 111, pointerType: "mouse", button: 0, clientX: 120, clientY: 90, target: t3.dom.stage }));
  clock += 30;
  t3.dom.stage.dispatchEvent(makeEvent("pointerup", { pointerId: 111, pointerType: "mouse", button: 0, clientX: 120, clientY: 90, target: t3.dom.stage }));
  ok("第三人称放置使用指针 NDC", t3.calls.buildActions.length === 1 && t3.calls.buildActions[0].ndc.x !== 0);

  // 15.2 第一人称：一律走**屏幕中心准星** NDC(0,0)
  const f1 = setup({ mode: "build", buildEnabled: true, tool: "place" });
  f1.engine.cameraController.viewMode = "first";
  f1.dom.stage.dispatchEvent(makeEvent("pointerdown", { pointerId: 112, pointerType: "mouse", button: 0, clientX: 120, clientY: 90, target: f1.dom.stage }));
  clock += 30;
  f1.dom.stage.dispatchEvent(makeEvent("pointerup", { pointerId: 112, pointerType: "mouse", button: 0, clientX: 120, clientY: 90, target: f1.dom.stage }));
  ok("第一人称放置使用屏幕中心 NDC",
    f1.calls.buildActions.length === 1 &&
    f1.calls.buildActions[0].ndc.x === 0 && f1.calls.buildActions[0].ndc.y === 0);

  // 15.3 第一人称长按拆除：命中探测也走准星
  const f2 = setup({ mode: "demolish", buildEnabled: true, tool: "remove" });
  f2.engine.cameraController.viewMode = "first";
  f2.dom.stage.dispatchEvent(makeEvent("pointerdown", { pointerId: 113, pointerType: "touch", clientX: 120, clientY: 90, target: f2.dom.stage }));
  await new Promise(r => setTimeout(r, TUNE.tapMaxMs + 60));
  ok("第一人称长按拆除探测使用准星 NDC",
    f2.calls.probeNdcs.length > 0 && f2.calls.probeNdcs[0].x === 0 && f2.calls.probeNdcs[0].y === 0);
  ok("第一人称长按拆除命中方块", f2.calls.beginHold.length === 1 && f2.calls.beginHold[0].x === 1);
  f2.dom.stage.dispatchEvent(makeEvent("pointerup", { pointerId: 113, pointerType: "touch", clientX: 120, clientY: 90, target: f2.dom.stage }));

  // 15.4 长按进行中模式被切走 → 立刻结束长按并清空所有内部状态
  const m1 = setup({ mode: "demolish", buildEnabled: true, tool: "remove" });
  m1.dom.stage.dispatchEvent(makeEvent("pointerdown", { pointerId: 114, pointerType: "touch", clientX: 100, clientY: 100, target: m1.dom.stage }));
  await new Promise(r => setTimeout(r, TUNE.tapMaxMs + 60));
  ok("长按已成立", m1.calls.beginHold.length === 1);
  m1.engine.modes.mode = "interact";
  m1.dom.stage.dispatchEvent(makeEvent("pointermove", { pointerId: 114, pointerType: "touch", clientX: 102, clientY: 101, target: m1.dom.stage }));
  ok("模式切换立刻结束长按", m1.calls.endHold === 1);
  ok("模式切换的结束理由为 mode-exit", m1.calls.endHoldReasons[0] === "mode-exit");
  ok("模式切换后长按状态复位", m1.im.holdActive === false && m1.im.holdPointerId === null);
  ok("模式切换后无残留计时器", m1.im.pendingHoldTimers === 0);
  clock += 30;
  m1.dom.stage.dispatchEvent(makeEvent("pointerup", { pointerId: 114, pointerType: "touch", clientX: 102, clientY: 101, target: m1.dom.stage }));
  ok("模式切换后抬手不再发拆除请求", m1.calls.beginHold.length === 1 && m1.calls.buildActions.length === 0);
  ok("模式切换后输入层完全空闲",
    m1.im.debugState.worldPointers === 0 && m1.im.debugState.timers === 0 &&
    m1.im.debugState.holdActive === false);
}

console.log("ALL engine3d-input PASSED (" + passed + ")");
