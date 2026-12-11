// ============================================================
// ORBIT 3.0 · test/engine3d-input-203b01 —— 拆除系统专项单测（20.3B-01）
// 纯 Node（假 EventTarget + 假 engine），不依赖浏览器 / three。
//
// 覆盖用户报告「方块有时能拆、有时不能拆（移动端尤其明显）」的根因：
//  1) 长按进行中手指轻微漂移（≤ holdMoveTolerancePx）不再取消拆除；
//  2) 漂移超过容差 → 判定为「玩家主动转镜头」→ 取消拆除（camera-move）+ 升级镜头手势；
//  3) pointerdown 当帧没命中方块 → 长按到期时用当前指针位置重新探测；
//  4) 手指滑出画布再松开 → window 级 pointerup 兜底收尾；
//  5) pointerleave 不再无条件取消拆除；
//  6) 鼠标右键永远是镜头手势（不会被当成第二根手指 → pinch）；
//     触屏第二指才是 pinch（并取消拆除）；
//  7) 鼠标 / 触屏使用不同的长按阈值（holdMs / holdMsTouch）。
// ============================================================
import assert from "node:assert";
import { TUNING } from "../src/engine3d/config/tuning.mjs";

const TUNE = TUNING.camera;
const DEMO = TUNING.demolition || {};
const HOLD_MS = DEMO.holdMs ?? 220;
const HOLD_MS_TOUCH = DEMO.holdMsTouch ?? 120;
const HOLD_TOLERANCE_PX = DEMO.holdMoveTolerancePx ?? 12;

// ---------- 极简 DOM 仿真（冒泡派发） ----------
function matchesSelector(el, sel) {
  const list = String(sel).split(",").map(s => s.trim()).filter(Boolean);
  return list.some(one => {
    if (one.startsWith("#")) return el.id === one.slice(1);
    if (one.startsWith("[") && one.endsWith("]")) {
      const name = one.slice(1, -1).split("=")[0];
      return !!(el.attrs && el.attrs[name] !== undefined);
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

  /** 冒泡派发：沿 parent 链向上触发监听器。 */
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

// ---------- 全局 window / document ----------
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
  return { win, doc, stage, hud, joyBase, joyKnob, settings };
}

// ---------- 事件工厂 ----------
function makeEvent(type, opts = {}) {
  return {
    type,
    pointerId: opts.pointerId ?? 1,
    pointerType: opts.pointerType || "mouse",
    button: opts.button ?? 0,
    clientX: opts.clientX ?? 0,
    clientY: opts.clientY ?? 0,
    buttons: opts.buttons ?? 0,
    deltaY: opts.deltaY ?? 0,
    code: opts.code,
    repeat: !!opts.repeat,
    defaultPrevented: false,
    target: opts.target || null,
    preventDefault() { this.defaultPrevented = true; }
  };
}

// ---------- 假引擎（记录调用） ----------
/**
 * @param {object} opts
 * @param {null|object} opts.hit probeBuildHit 的返回（null = 永远没命中）
 * @param {number} opts.hitAfter 前 opts.hitAfter 次调用返回 null，之后返回命中
 */
function makeEngine(opts = {}) {
  const calls = {
    beginHold: [],
    beginHoldAt: [],
    endHold: 0,
    endHoldReasons: [],
    probeHits: 0,
    orbits: [],
    zooms: [],
    buildActions: [],
    previews: [],
    taps: []
  };
  const hit = opts.hit === null ? null : (opts.hit || {
    block: { x: 4, y: 5, z: 6, id: 3, def: { name: "stone" } },
    point: { x: 4.5, y: 5.5, z: 6.5 },
    face: { x: 0, y: 1, z: 0 },
    distance: 1.5
  });
  const engine = {
    calls,
    input: { moveX: 0, moveZ: 0, run: false, jump: false },
    build: { enabled: true, tool: "remove" },
    modes: {
      mode: opts.mode || "demolish",
      isBuilding() { return this.mode === "build" || this.mode === "demolish"; },
      isNormal() { return this.mode === "normal"; },
      acceptsBuildInput() { return this.mode === "build" || this.mode === "demolish"; },
      acceptsWorldInput() { return this.mode !== "ui-modal"; },
      canRotateCamera() { return true; }
    },
    cameraController: {
      mode: "follow",
      viewMode: "third",
      _rotate: null,
      onRotate(fn) { this._rotate = fn; return () => { this._rotate = null; }; },
      orbit(dy, dp) {
        calls.orbits.push([dy, dp]);
        if (this._rotate) this._rotate("orbit", this);
      },
      zoom(f) {
        calls.zooms.push(f);
        if (this._rotate) this._rotate("zoom", this);
      },
      reset() {},
      toggleViewMode() { return "first"; },
      setViewMode(m) { this.viewMode = m; return true; }
    },
    probeBuildHit() {
      calls.probeHits += 1;
      if (opts.hitAfter !== undefined && calls.probeHits <= opts.hitAfter) return null;
      return hit;
    },
    updateBuildPreview(ndc) { calls.previews.push(ndc); return { cell: { x: 4, y: 6, z: 6 }, valid: true }; },
    beginBuildGesture() {},
    endBuildGesture() {},
    handleBuildAction(ndc, o) { calls.buildActions.push({ ndc, o }); return { ok: true }; },
    beginDemolishHold(cell) {
      calls.beginHold.push(cell);
      calls.beginHoldAt.push(performance.now());
      if (typeof opts.beginResult === "function") return opts.beginResult(cell, calls.beginHold.length);
      if (opts.beginResult) return opts.beginResult;
      return { ok: true };
    },
    endDemolishHold(reason) { calls.endHold += 1; calls.endHoldReasons.push(reason); },
    setCameraMode() {},
    toggleViewMode() { return "first"; },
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

const wait = (ms) => new Promise(r => setTimeout(r, ms));

const { InputManager, POINTER_ROLE, INPUT_CONSTANTS } = await import("../src/engine3d/client/input.mjs");

function setup(opts = {}) {
  const dom = buildDom();
  const engine = makeEngine(opts);
  const taps = [];
  const im = new InputManager({
    surface: dom.stage,
    joystickBase: dom.joyBase,
    joystickKnob: dom.joyKnob,
    engine,
    onTap: (ndc) => taps.push(ndc)
  });
  return { dom, engine, im, taps, calls: engine.calls };
}

/** 在舞台上按下并拖动（返回派发用的事件工厂闭包）。 */
function downAt(dom, { id = 1, type = "touch", button = 0, x = 100, y = 100 }) {
  dom.stage.dispatchEvent(makeEvent("pointerdown", {
    pointerId: id, pointerType: type, button, clientX: x, clientY: y, target: dom.stage
  }));
}
function moveAt(dom, { id = 1, type = "touch", button = 0, x = 100, y = 100 }) {
  dom.stage.dispatchEvent(makeEvent("pointermove", {
    pointerId: id, pointerType: type, button, clientX: x, clientY: y, target: dom.stage
  }));
}
function upAt(dom, { id = 1, type = "touch", button = 0, x = 100, y = 100 }) {
  dom.stage.dispatchEvent(makeEvent("pointerup", {
    pointerId: id, pointerType: type, button, clientX: x, clientY: y, target: dom.stage
  }));
}

// ============================================================
// 1) 阈值来自 TUNING（鼠标 220 / 触屏 120 / 抖动容差 12）
// ============================================================
ok("长按阈值来自 TUNING.demolition",
  INPUT_CONSTANTS.HOLD_MS === HOLD_MS &&
  INPUT_CONSTANTS.HOLD_MS_TOUCH === HOLD_MS_TOUCH &&
  INPUT_CONSTANTS.HOLD_MOVE_TOLERANCE_PX === HOLD_TOLERANCE_PX);
ok("鼠标与触屏长按阈值（触屏 120ms 起算，乐观拆除改造）", HOLD_MS === 220 && HOLD_MS_TOUCH === 120);
ok("长按抖动容差与 dragThresholdPx 解耦", HOLD_TOLERANCE_PX === 12 && TUNE.dragThresholdPx === 10);

// ============================================================
// 2) 长按进行中：轻微漂移（6px）不取消拆除、不转镜头
// ============================================================
{
  const { dom, im, calls } = setup();
  downAt(dom, { id: 1, type: "touch" });
  await wait(HOLD_MS_TOUCH + 90);
  ok("长按已开始（触屏）", calls.beginHold.length === 1 && im._holdActive === true);

  moveAt(dom, { id: 1, type: "touch", x: 106, y: 100 });
  ok("长按中漂移 6px 不取消拆除", calls.endHold === 0 && calls.endHoldReasons.length === 0);
  ok("长按中漂移 6px 仍保持长按状态", im._holdActive === true);
  ok("长按中漂移 6px 不升级为镜头手势", im.pointerRoles[1] === POINTER_ROLE.BUILD_TAP);
  ok("长按中漂移 6px 不调用 cc.orbit（镜头不晃）", calls.orbits.length === 0);
  ok("长按中漂移 6px 不放置/不拆除", calls.buildActions.length === 0);

  // 容差边界：12px 之内仍然不取消
  moveAt(dom, { id: 1, type: "touch", x: 112, y: 100 });
  ok("长按中漂移 12px（容差边界）不取消拆除", calls.endHold === 0 && im._holdActive === true);
  ok("长按中漂移 12px 仍不转镜头", calls.orbits.length === 0);
}

// ============================================================
// 3) 长按进行中：漂移超过容差（15px）→ 取消拆除（camera-move）+ 转镜头
// ============================================================
{
  const { dom, im, calls } = setup();
  downAt(dom, { id: 2, type: "touch" });
  await wait(HOLD_MS_TOUCH + 90);
  ok("长按已开始", calls.beginHold.length === 1 && im._holdActive === true);

  moveAt(dom, { id: 2, type: "touch", x: 115, y: 100 });
  ok("长按中漂移 15px 取消拆除一次", calls.endHold === 1);
  ok("取消理由为 camera-move", calls.endHoldReasons[0] === "camera-move");
  ok("长按中漂移 15px 后指针升级为镜头手势", im.pointerRoles[2] === POINTER_ROLE.CAMERA);
  ok("长按中漂移 15px 后长按状态复位", im._holdActive === false);
  ok("长按中漂移 15px 触发一次镜头旋转", calls.orbits.length === 1);
  ok("长按中漂移 15px 不调用 handleBuildAction", calls.buildActions.length === 0);

  upAt(dom, { id: 2, type: "touch", x: 115, y: 100 });
  ok("升级为镜头手势后抬手不产生拆除动作", calls.beginHold.length === 1);
}

// ============================================================
// 4) pointerdown 当帧没命中 → 到期时用当前指针位置重新探测
// ============================================================
{
  const { dom, calls } = setup({ hitAfter: 1 }); // 第一次（按下时）没命中
  downAt(dom, { id: 3, type: "touch" });
  ok("按下时探测过一次", calls.probeHits === 1);
  ok("按下时没命中不会立即开始拆除", calls.beginHold.length === 0);

  await wait(HOLD_MS_TOUCH + 90);
  ok("到期后重新探测（probeBuildHit 调用 ≥ 2 次）", calls.probeHits >= 2);
  ok("重新探测命中后开始拆除", calls.beginHold.length === 1);
  ok("重新探测拿到的方块坐标正确",
    calls.beginHold[0] && calls.beginHold[0].x === 4 && calls.beginHold[0].y === 5 && calls.beginHold[0].z === 6);
}
{
  // 重新探测仍然没命中 → 静默不开始（不弹提示、不误拆）
  const { dom, calls } = setup({ hit: null });
  downAt(dom, { id: 4, type: "touch" });
  await wait(HOLD_MS_TOUCH + 90);
  ok("重新探测仍未命中 → 静默不开始拆除", calls.beginHold.length === 0);
  ok("静默不开始时不调用 endDemolishHold", calls.endHold === 0);
}

// ============================================================
// 5) 手指滑出画布再松开 → window 级 pointerup 兜底收尾
// ============================================================
{
  const { dom, im, calls } = setup();
  downAt(dom, { id: 5, type: "touch" });
  await wait(HOLD_MS_TOUCH + 90);
  ok("长按已开始", calls.beginHold.length === 1 && im._holdActive === true);

  // 只在 window 上收到 pointerup（画布收不到）
  dom.win.dispatchEvent(makeEvent("pointerup", {
    pointerId: 5, pointerType: "touch", clientX: 100, clientY: 100, target: dom.win
  }));
  ok("window 级 pointerup 收尾了拆除长按", im._holdActive === false);
  ok("window 级 pointerup 通知了引擎结束长按", calls.endHold >= 1);
  ok("window 级 pointerup 的结束理由为 release", calls.endHoldReasons[0] === "release");
  ok("window 级 pointerup 清掉了活跃指针", im.pointerRoles[5] === undefined);
}
{
  // pointercancel 的窗口兜底
  const { dom, im, calls } = setup();
  downAt(dom, { id: 6, type: "touch" });
  await wait(HOLD_MS_TOUCH + 90);
  dom.win.dispatchEvent(makeEvent("pointercancel", {
    pointerId: 6, pointerType: "touch", clientX: 100, clientY: 100, target: dom.win
  }));
  ok("window 级 pointercancel 收尾了拆除长按", im._holdActive === false);
  ok("window 级 pointercancel 清掉了活跃指针", im.pointerRoles[6] === undefined);
}

// ============================================================
// 6) pointerleave 不再无条件取消拆除（长按进行中）
// ============================================================
{
  const { dom, im, calls } = setup();
  downAt(dom, { id: 7, type: "touch" });
  await wait(HOLD_MS_TOUCH + 90);
  ok("长按已开始", calls.beginHold.length === 1 && im._holdActive === true);

  dom.stage.dispatchEvent(makeEvent("pointerleave", {
    pointerId: 7, pointerType: "touch", clientX: 100, clientY: 100, target: dom.stage
  }));
  ok("长按进行中 pointerleave 不取消拆除", calls.endHold === 0);
  ok("长按进行中 pointerleave 保持长按状态", im._holdActive === true);
}

// ============================================================
// 7) 鼠标右键永远是镜头手势（不会被当成第二根手指 → pinch）
// ============================================================
{
  const { dom, im, calls } = setup({ mode: "demolish" });
  downAt(dom, { id: 8, type: "mouse", button: 0 });
  ok("鼠标左键按下是点按候选", im.pointerRoles[8] === POINTER_ROLE.BUILD_TAP);

  // 左手按住的同时按下右键
  dom.stage.dispatchEvent(makeEvent("pointerdown", {
    pointerId: 9, pointerType: "mouse", button: 2, clientX: 200, clientY: 200, target: dom.stage
  }));
  ok("鼠标右键角色是 camera（不是 pinch）", im.pointerRoles[9] === POINTER_ROLE.CAMERA);
  ok("鼠标右键不影响已按下的左键角色", im.pointerRoles[8] === POINTER_ROLE.BUILD_TAP);
  ok("鼠标右键不触发 pinch 缩放", calls.zooms.length === 0);

  // 右键拖动 → 转镜头
  moveAt(dom, { id: 9, type: "mouse", button: 2, x: 240, y: 200 });
  ok("鼠标右键拖动旋转镜头", calls.orbits.length === 1);
}
{
  // 鼠标右键按下时若有进行中的拆除长按 → 旋转镜头取消拆除
  const { dom, calls } = setup({ mode: "demolish" });
  downAt(dom, { id: 10, type: "mouse", button: 0 });
  await wait(HOLD_MS + 90);
  ok("鼠标长按已开始", calls.beginHold.length === 1);
  dom.stage.dispatchEvent(makeEvent("pointerdown", {
    pointerId: 11, pointerType: "mouse", button: 2, clientX: 200, clientY: 200, target: dom.stage
  }));
  moveAt(dom, { id: 11, type: "mouse", button: 2, x: 240, y: 200 });
  ok("鼠标右键转镜头取消拆除长按", calls.endHold === 1);
  ok("取消理由为 camera-move", calls.endHoldReasons[0] === "camera-move");
}

// ============================================================
// 8) 触屏第二指 → pinch，并取消拆除
// ============================================================
{
  const { dom, im, calls } = setup();
  downAt(dom, { id: 12, type: "touch" });
  await wait(HOLD_MS_TOUCH + 90);
  ok("长按已开始", calls.beginHold.length === 1 && im._holdActive === true);

  downAt(dom, { id: 13, type: "touch", x: 300, y: 100 });
  ok("触屏第二指进入 pinch", im.pointerRoles[13] === POINTER_ROLE.PINCH);
  ok("第一指也转入 pinch", im.pointerRoles[12] === POINTER_ROLE.PINCH);
  ok("双指缩放取消拆除长按", calls.endHold === 1);
  ok("取消理由为 pinch", calls.endHoldReasons[0] === "pinch");
  ok("双指缩放后长按状态复位", im._holdActive === false);
}

// ============================================================
// 9) 鼠标 / 触屏的长按阈值确实不同
// ============================================================
{
  const { dom, calls } = setup();
  const t0 = performance.now();
  downAt(dom, { id: 14, type: "mouse", button: 0 });
  await wait(HOLD_MS + 90);
  const elapsed = calls.beginHoldAt.length ? calls.beginHoldAt[0] - t0 : Infinity;
  ok("鼠标长按在 holdMs 左右触发",
    calls.beginHold.length === 1 && elapsed >= HOLD_MS - 20 && elapsed <= HOLD_MS + 150);
}
{
  const { dom, calls } = setup();
  const t0 = performance.now();
  downAt(dom, { id: 15, type: "touch" });
  await wait(HOLD_MS_TOUCH + 60);
  ok("触屏在 holdMsTouch(120ms) 起算，早于鼠标 holdMs", calls.beginHold.length === 1);
  const elapsed = calls.beginHoldAt.length ? calls.beginHoldAt[0] - t0 : Infinity;
  ok("触屏长按在 holdMsTouch 左右触发",
    calls.beginHold.length === 1 && elapsed >= HOLD_MS_TOUCH - 20 && elapsed <= HOLD_MS_TOUCH + 150);
}

// ============================================================
// 10) 其它取消路径：引擎主动取消 / 相机旋转事件 / 复位
// ============================================================
{
  const { dom, im, calls } = setup();
  downAt(dom, { id: 16, type: "touch" });
  await wait(HOLD_MS_TOUCH + 90);
  ok("长按已开始", calls.beginHold.length === 1);
  im.cancelDemolishHold("modal-open");
  ok("引擎可主动取消拆除长按", im._holdActive === false);
  ok("引擎主动取消的理由被透传", calls.endHoldReasons[calls.endHoldReasons.length - 1] === "modal-open");
}
{
  // 相机「主动旋转」事件 → 取消拆除
  const { dom, engine, im, calls } = setup();
  downAt(dom, { id: 17, type: "touch" });
  await wait(HOLD_MS_TOUCH + 90);
  ok("长按已开始", calls.beginHold.length === 1);
  engine.cameraController._rotate("orbit", engine.cameraController);
  ok("镜头主动旋转事件取消拆除长按", calls.endHold === 1 && im._holdActive === false);
  ok("镜头旋转取消的理由为 camera-move", calls.endHoldReasons[0] === "camera-move");
}
{
  // 失焦复位 → 结束长按
  const { dom, im, calls } = setup();
  downAt(dom, { id: 18, type: "touch" });
  await wait(HOLD_MS_TOUCH + 90);
  dom.win.dispatchEvent(makeEvent("blur", { target: dom.win }));
  ok("失焦复位结束拆除长按", im._holdActive === false && calls.endHold >= 1);
  ok("失焦复位清掉活跃指针", im.pointerRoles[18] === undefined);
}

// ============================================================
// 11) 引擎返回值契约（Lead 20.3B-01 联调反馈）
//     beginDemolishHold 返回 {ok:false,...} 时，输入层不得
//     误置 _holdActive、不得抢归属指针、不得误杀别人的长按。
// ============================================================
{
  // 11.1 拆除被拒（基岩 / 超距 / 遮挡 …）→ 本次长按不成立
  const { dom, im, calls } = setup({
    beginResult: { ok: false, code: "INDESTRUCTIBLE", reason: "基岩不可破坏" }
  });
  downAt(dom, { id: 20, type: "touch" });
  await wait(HOLD_MS_TOUCH + 90);
  ok("引擎拒绝后不置 _holdActive", im._holdActive === false);
  ok("引擎拒绝后不登记归属指针", im._holdPointerId === null);
  ok("引擎拒绝后调用了 beginDemolishHold（让引擎给反馈）", calls.beginHold.length === 1);

  upAt(dom, { id: 20, type: "touch" });
  ok("引擎拒绝后抬手不调用 endDemolishHold（不误杀别人的长按）", calls.endHold === 0);
}
{
  // 11.2 ALREADY_ACTIVE → 保持原状态，不抢归属指针
  const { dom, im, calls } = setup({
    beginResult: { ok: false, code: "ALREADY_ACTIVE", reason: "正在拆除该方块，请保持按住" }
  });
  downAt(dom, { id: 21, type: "touch" });
  await wait(HOLD_MS_TOUCH + 90);
  ok("ALREADY_ACTIVE 时不置 _holdActive（不抢别人的长按）", im._holdActive === false);
  ok("ALREADY_ACTIVE 时不抢归属指针", im._holdPointerId === null);

  upAt(dom, { id: 21, type: "touch" });
  ok("ALREADY_ACTIVE 时抬手不调用 endDemolishHold", calls.endHold === 0);
}
{
  // 11.3 两个鼠标指针：A 拥有长按，B 命中 ALREADY_ACTIVE
  //      → B 抬手不能取消 A 的长按；A 抬手才收尾
  let n = 0;
  const { dom, im, calls } = setup({
    beginResult: () => {
      n += 1;
      return n === 1 ? { ok: true } : { ok: false, code: "ALREADY_ACTIVE" };
    }
  });
  downAt(dom, { id: 22, type: "mouse", button: 0 });
  await wait(HOLD_MS + 90);
  ok("A 的长按已开始", calls.beginHold.length === 1 && im._holdActive === true);
  ok("A 是长按的归属指针", im._holdPointerId === 22);

  downAt(dom, { id: 23, type: "mouse", button: 0, x: 220, y: 220 });
  await wait(HOLD_MS + 90);
  ok("B 的长按请求返回 ALREADY_ACTIVE", calls.beginHold.length === 2);
  ok("ALREADY_ACTIVE 后归属指针仍然是 A", im._holdPointerId === 22);

  upAt(dom, { id: 23, type: "mouse", button: 0, x: 220, y: 220 });
  ok("B 抬手不取消 A 的长按", calls.endHold === 0 && im._holdActive === true);

  upAt(dom, { id: 22, type: "mouse", button: 0 });
  ok("A 抬手才结束长按", calls.endHold === 1);
  ok("A 抬手的结束理由为 release", calls.endHoldReasons[0] === "release");
  ok("A 抬手后长按状态复位", im._holdActive === false);
}
{
  // 11.4 pointercancel 同样只收尾"自己的"长按
  const { dom, im, calls } = setup({
    beginResult: { ok: false, code: "ALREADY_ACTIVE" }
  });
  downAt(dom, { id: 24, type: "touch" });
  await wait(HOLD_MS_TOUCH + 90);
  dom.stage.dispatchEvent(makeEvent("pointercancel", {
    pointerId: 24, pointerType: "touch", clientX: 100, clientY: 100, target: dom.stage
  }));
  ok("非归属指针的 pointercancel 不调用 endDemolishHold", calls.endHold === 0);
}

console.log("ALL engine3d-input-203b01 PASSED (" + passed + ")");
