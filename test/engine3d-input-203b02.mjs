// ============================================================
// ORBIT 3.0 · test/engine3d-input-203b02 —— 输入层状态残留 / 视角一致性专项单测（20.3B-02）
// 纯 Node（假 EventTarget + 假 engine），不依赖浏览器 / three。
//
// 覆盖用户报告「拆除 → 交互 → 建造 → 点击方块 → 提示不在拆除模式」的输入侧根因：
//  1) 长按拆除的生命周期必须由「指针」和「模式」两个维度共同收尾：
//     pointerup / pointercancel / 手指滑出画布后抬起 / blur /
//     visibilitychange / touchcancel / 模式被切换 —— 任何一条路径结束后，
//     活跃指针数、待触发计时器数、长按状态必须全部归零；
//  2) 模式切换（enterInteract / openModal / exitToNormal）必须**立刻**停止长按，
//     并清掉待触发的计时器 —— 绝不能在下一帧又发一次拆除请求；
//  3) 第一人称命中一律走屏幕中心准星 NDC(0,0)，第三人称走指针位置：
//     两套视角命中同一格 → 拆除结果一致；
//  4) 50 轮「建造 → 拆除 → 交互 → 建造 → 面板开关」后仍然零残留。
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

// ---------- 假引擎 ----------
/** 由 NDC 推出方块格：便于断言「命中的是哪一格」。 */
function cellFromNdc(ndc) {
  return {
    x: Math.round((ndc.x + 1) * 10),
    y: 5,
    z: Math.round((ndc.y + 1) * 10),
    id: 3
  };
}

function makeEngine(opts = {}) {
  const calls = {
    beginHold: [],
    endHold: 0,
    endHoldReasons: [],
    probeNdcs: [],
    orbits: [],
    zooms: [],
    buildActions: [],
    previews: [],
    taps: []
  };
  const listeners = new Set();
  const engine = {
    calls,
    viewMode: opts.viewMode || "third",
    input: { moveX: 0, moveZ: 0, run: false, jump: false },
    build: { enabled: true, tool: opts.tool || "remove" },
    modes: {
      mode: opts.mode || "demolish",
      _listeners: listeners,
      subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
      /** 模拟状态机 set()（会通知订阅者）。 */
      set(mode, reason = "test") {
        if (this.mode === mode) return false;
        const prev = this.mode;
        this.mode = mode;
        for (const fn of [...this._listeners]) fn(mode, prev, reason);
        return true;
      },
      isBuilding() { return this.mode === "build" || this.mode === "demolish"; },
      isNormal() { return this.mode === "normal"; },
      acceptsBuildInput() { return this.mode === "build" || this.mode === "demolish"; },
      acceptsWorldInput() { return this.mode !== "ui-modal"; },
      canRotateCamera() { return true; }
    },
    cameraController: {
      mode: "follow",
      viewMode: opts.viewMode || "third",
      _rotate: null,
      onRotate(fn) { this._rotate = fn; return () => { this._rotate = null; }; },
      orbit(dy, dp) { calls.orbits.push([dy, dp]); if (this._rotate) this._rotate("orbit", this); },
      zoom(f) { calls.zooms.push(f); if (this._rotate) this._rotate("zoom", this); },
      reset() {},
      toggleViewMode() { return "first"; },
      setViewMode(m) { this.viewMode = m; return true; }
    },
    probeBuildHit(ndc) {
      calls.probeNdcs.push(ndc);
      if (opts.probeResult) return opts.probeResult(ndc);
      const block = cellFromNdc(ndc);
      return {
        block: { ...block, def: { name: "stone" } },
        point: { x: block.x + 0.5, y: block.y + 0.5, z: block.z + 0.5 },
        face: { x: 0, y: 1, z: 0 },
        distance: 1.5
      };
    },
    updateBuildPreview(ndc) { calls.previews.push(ndc); return { cell: { x: 1, y: 2, z: 3 }, valid: true }; },
    beginBuildGesture() {},
    endBuildGesture() {},
    handleBuildAction(ndc, o) { calls.buildActions.push({ ndc, o }); return { ok: true }; },
    beginDemolishHold(cell) {
      calls.beginHold.push(cell);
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

function downAt(dom, { id = 1, type = "mouse", button = 0, x = 400, y = 300, target } = {}) {
  dom.stage.dispatchEvent(makeEvent("pointerdown", {
    pointerId: id, pointerType: type, button, clientX: x, clientY: y, target: target || dom.stage
  }));
}
function moveAt(dom, { id = 1, type = "mouse", button = 0, x = 400, y = 300 } = {}) {
  dom.stage.dispatchEvent(makeEvent("pointermove", {
    pointerId: id, pointerType: type, button, clientX: x, clientY: y, target: dom.stage
  }));
}
function upAt(dom, { id = 1, type = "mouse", button = 0, x = 400, y = 300 } = {}) {
  dom.stage.dispatchEvent(makeEvent("pointerup", {
    pointerId: id, pointerType: type, button, clientX: x, clientY: y, target: dom.stage
  }));
}
/** 画布外抬手：直接派发到 window（画布收不到）。 */
function upOnWindow(dom, { id = 1, type = "mouse", x = 400, y = 300 } = {}) {
  dom.win.dispatchEvent(makeEvent("pointerup", {
    pointerId: id, pointerType: type, clientX: x, clientY: y, target: dom.win
  }));
}
function cancelOnWindow(dom, { id = 1, type = "mouse" } = {}) {
  dom.win.dispatchEvent(makeEvent("pointercancel", {
    pointerId: id, pointerType: type, clientX: 400, clientY: 300, target: dom.win
  }));
}

// ============================================================
// 1) 阈值与调试口
// ============================================================
ok("长按阈值仍来自 TUNING.demolition",
  INPUT_CONSTANTS.HOLD_MS === HOLD_MS && INPUT_CONSTANTS.HOLD_MS_TOUCH === HOLD_MS_TOUCH);
ok("长按抖动容差仍与 dragThresholdPx 解耦",
  HOLD_TOLERANCE_PX === 12 && TUNE.dragThresholdPx === 10);
{
  const { im } = setup();
  ok("输入层提供无残留调试口",
    typeof im.activePointerCount === "number" &&
    typeof im.pendingHoldTimers === "number" &&
    typeof im.holdActive === "boolean" &&
    im.holdPointerId === null &&
    im.debugState && typeof im.debugState === "object");
}

// ============================================================
// 2) 长按生命周期：pointerup / pointercancel / 画布外抬手 / blur /
//    visibilitychange / touchcancel —— 结束后必须零残留
// ============================================================
{
  const { dom, im, calls } = setup();
  downAt(dom, { id: 10 });
  await wait(HOLD_MS + 80);
  ok("长按已成立", calls.beginHold.length === 1 && im.holdActive === true);
  upAt(dom, { id: 10 });
  ok("pointerup 后长按结束", calls.endHold === 1 && im.holdActive === false);
  ok("pointerup 后无残留指针", im.activePointerCount === 0);
  ok("pointerup 后无残留计时器", im.pendingHoldTimers === 0);
  ok("pointerup 后归属指针已清空", im.holdPointerId === null);
}
{
  const { dom, im, calls } = setup();
  downAt(dom, { id: 11 });
  await wait(HOLD_MS + 80);
  ok("长按已成立（canvas-out 用例）", calls.beginHold.length === 1 && im.holdActive === true);
  upOnWindow(dom, { id: 11 });
  ok("画布外抬起（window 兜底）结束长按", calls.endHold === 1 && im.holdActive === false);
  ok("画布外抬起后无残留指针", im.activePointerCount === 0);
  ok("画布外抬起后无残留计时器", im.pendingHoldTimers === 0);
}
{
  const { dom, im, calls } = setup();
  downAt(dom, { id: 12 });
  await wait(HOLD_MS + 80);
  cancelOnWindow(dom, { id: 12 });
  ok("pointercancel 结束长按", calls.endHold === 1 && im.holdActive === false);
  ok("pointercancel 后无残留指针", im.activePointerCount === 0);
  ok("pointercancel 后无残留计时器", im.pendingHoldTimers === 0);
}
{
  const { dom, im, calls } = setup();
  downAt(dom, { id: 13 });
  await wait(HOLD_MS + 80);
  dom.win.dispatchEvent(makeEvent("blur", { target: dom.win }));
  ok("窗口失焦结束长按", calls.endHold === 1 && im.holdActive === false);
  ok("窗口失焦后无残留指针", im.activePointerCount === 0);
  ok("窗口失焦后无残留计时器", im.pendingHoldTimers === 0);
}
{
  const { dom, im, calls } = setup();
  downAt(dom, { id: 14 });
  await wait(HOLD_MS + 80);
  rootDocument.hidden = true;
  rootDocument.dispatchEvent(makeEvent("visibilitychange", { target: rootDocument }));
  rootDocument.hidden = false;
  ok("页面隐藏结束长按", calls.endHold === 1 && im.holdActive === false);
  ok("页面隐藏后无残留指针", im.activePointerCount === 0);
  ok("页面隐藏后无残留计时器", im.pendingHoldTimers === 0);
}
{
  const { dom, im, calls } = setup();
  downAt(dom, { id: 15, type: "touch" });
  await wait(HOLD_MS_TOUCH + 80);
  dom.win.dispatchEvent(makeEvent("touchcancel", { target: dom.win }));
  ok("touchcancel 结束长按", calls.endHold === 1 && im.holdActive === false);
  ok("touchcancel 后无残留指针", im.activePointerCount === 0);
  ok("touchcancel 后无残留计时器", im.pendingHoldTimers === 0);
}

// ============================================================
// 3) 长按进行中的位移：5px 继续 / 20px 取消并升级镜头
// ============================================================
{
  const { dom, im, calls } = setup();
  downAt(dom, { id: 20 });
  await wait(HOLD_MS + 80);
  moveAt(dom, { id: 20, x: 405, y: 300 });
  ok("长按中位移 5px 不取消拆除", calls.endHold === 0 && im.holdActive === true);
  ok("长按中位移 5px 不转镜头", calls.orbits.length === 0);
  ok("长按中位移 5px 仍保持点按角色", im.pointerRoles[20] === POINTER_ROLE.BUILD_TAP);
}
{
  const { dom, im, calls } = setup();
  downAt(dom, { id: 21 });
  await wait(HOLD_MS + 80);
  moveAt(dom, { id: 21, x: 420, y: 300 });
  ok("长按中位移 20px 取消拆除一次", calls.endHold === 1);
  ok("长按中位移 20px 理由为 camera-move", calls.endHoldReasons[0] === "camera-move");
  ok("长按中位移 20px 升级为镜头手势", im.pointerRoles[21] === POINTER_ROLE.CAMERA);
  ok("长按中位移 20px 后长按状态复位", im.holdActive === false);
  ok("长按中位移 20px 触发一次镜头旋转", calls.orbits.length === 1);
  ok("长按中位移 20px 不调用 handleBuildAction", calls.buildActions.length === 0);
}

// ============================================================
// 4) 模式切换：长按中切换模式 → 立刻停长按 + 清状态 + 不再发拆除请求
// ============================================================
{
  const { dom, engine, im, calls } = setup();
  downAt(dom, { id: 30 });
  await wait(HOLD_MS + 80);
  ok("模式切换前长按成立", calls.beginHold.length === 1 && im.holdActive === true);
  engine.modes.set("interact");
  ok("切到交互模式立刻结束长按", calls.endHold === 1 && im.holdActive === false);
  ok("切模式取消理由为 mode-exit", calls.endHoldReasons[0] === "mode-exit");
  ok("切模式后无残留计时器", im.pendingHoldTimers === 0);
  upAt(dom, { id: 30 });
  ok("切模式后抬手不再发拆除请求", calls.beginHold.length === 1);
  ok("切模式后抬手无残留指针", im.activePointerCount === 0);
}
{
  // 模式切换发生在长按**成立之前** → 待触发的计时器必须被清掉
  const { dom, engine, im, calls } = setup();
  downAt(dom, { id: 31 });
  ok("按下后长按计时器已挂起", im.pendingHoldTimers === 1);
  engine.modes.set("normal");
  ok("模式切换清掉待触发的长按计时器", im.pendingHoldTimers === 0);
  await wait(HOLD_MS + 80);
  ok("模式切换后不会发出拆除请求", calls.beginHold.length === 0);
  upAt(dom, { id: 31 });
  ok("模式切换后抬手无残留", im.activePointerCount === 0 && im.holdActive === false);
}
{
  // 打开遮罩面板 → 理由 modal-open
  const { dom, engine, im, calls } = setup();
  downAt(dom, { id: 32 });
  await wait(HOLD_MS + 80);
  engine.modes.set("ui-modal");
  ok("打开面板立刻结束长按", calls.endHold === 1 && im.holdActive === false);
  ok("打开面板取消理由为 modal-open", calls.endHoldReasons[0] === "modal-open");
}
{
  // 没有 subscribe 时靠每帧轮询兜底
  const { dom, engine, im, calls } = setup();
  engine.modes.subscribe = undefined;
  downAt(dom, { id: 33 });
  await wait(HOLD_MS + 80);
  engine.modes.mode = "interact";   // 绕过 set() 直接改
  im.updateFreeCamera(0.016);
  ok("轮询兜底也能在下一帧结束长按", calls.endHold === 1 && im.holdActive === false);
  ok("轮询兜底后无残留计时器", im.pendingHoldTimers === 0);
}

// ============================================================
// 5) 第一 / 第三人称一致性：命中同一格 → 拆除结果一致
// ============================================================
{
  const { dom, engine, im, calls } = setup();
  // 第三人称：指针落在屏幕正中（NDC 0,0）
  downAt(dom, { id: 40, x: 400, y: 300 });
  await wait(HOLD_MS + 80);
  ok("第三人称命中屏幕正中的方块", calls.beginHold.length === 1 && calls.beginHold[0].x === 10);
  const thirdCell = { ...calls.beginHold[0] };
  upAt(dom, { id: 40 });
  ok("第三人称探测用的是指针 NDC", calls.probeNdcs.length > 0);
}
{
  const { dom, engine, im, calls } = setup({ viewMode: "first" });
  engine.viewMode = "first";
  engine.cameraController.viewMode = "first";
  // 第一人称：指针在任意位置，命中一律走屏幕中心 (0,0)
  downAt(dom, { id: 41, x: 120, y: 90 });
  await wait(HOLD_MS + 80);
  ok("第一人称长按命中准星方块", calls.beginHold.length === 1 && calls.beginHold[0].x === 10);
  ok("第一人称探测用的是屏幕中心 NDC",
    calls.probeNdcs.length > 0 && calls.probeNdcs.every(n => n.x === 0 && n.y === 0));
  upAt(dom, { id: 41 });
}
{
  // 同一格、同样失败原因：引擎拒绝时两套视角行为一致
  const results = [];
  for (const viewMode of ["third", "first"]) {
    const { dom, engine, im, calls } = setup({
      viewMode,
      beginResult: { ok: false, code: "OUT_OF_RANGE", reason: "距离太远" }
    });
    engine.viewMode = viewMode;
    engine.cameraController.viewMode = viewMode;
    downAt(dom, { id: 50, x: 400, y: 300 });
    await wait(HOLD_MS + 80);
    results.push({
      begin: calls.beginHold.length,
      holdActive: im.holdActive,
      end: calls.endHold,
      timers: im.pendingHoldTimers
    });
    upAt(dom, { id: 50 });
  }
  ok("两套视角命中同一格（失败原因一致）",
    results[0].begin === results[1].begin &&
    results[0].begin === 1 &&
    results[0].holdActive === results[1].holdActive &&
    results[0].timers === results[1].timers);
  ok("引擎拒绝时两套视角都不留下长按状态",
    results[0].holdActive === false && results[1].holdActive === false);
}
{
  // 第一人称的放置点按也走准星
  const { dom, engine, im, calls } = setup({ viewMode: "first", mode: "build", tool: "place" });
  engine.viewMode = "first";
  engine.cameraController.viewMode = "first";
  downAt(dom, { id: 60, x: 100, y: 80 });
  upAt(dom, { id: 60, x: 100, y: 80 });
  ok("第一人称放置使用准星 NDC",
    calls.buildActions.length === 1 && calls.buildActions[0].ndc.x === 0 && calls.buildActions[0].ndc.y === 0);
}

// ============================================================
// 6) 50 轮模式切换：每轮结束后零残留，且不产生多余拆除请求
// ============================================================
{
  const { dom, engine, im, calls } = setup();
  let legalHolds = 0;
  let residue = 0;
  let extra = 0;
  for (let i = 0; i < 50; i++) {
    const id = 1000 + i;
    // 进入拆除模式
    engine.modes.set("demolish");
    engine.build.enabled = true;
    engine.build.tool = "remove";
    im.updateFreeCamera(0.016);
    downAt(dom, { id, x: 400, y: 300 });

    if (i % 2 === 0) {
      // 偶数轮：长按先成立，再切模式 → 应当恰好一次 begin + 一次 end
      await wait(HOLD_MS + 80);
      if (calls.beginHold.length !== legalHolds + 1) extra += 1;
      legalHolds += 1;
      engine.modes.set("interact");
      if (calls.endHold !== legalHolds) extra += 1;
    } else {
      // 奇数轮：长按还没成立就切模式 → 计时器被清掉，绝不产生拆除请求
      engine.modes.set("build");
      await wait(HOLD_MS + 80);
      if (calls.beginHold.length !== legalHolds) extra += 1;
      engine.modes.set("normal");
    }
    upAt(dom, { id, x: 400, y: 300 });
    // 面板开关一轮
    engine.modes.set("ui-modal");
    engine.modes.set("build");
    engine.modes.set("demolish");

    const st = im.debugState;
    if (st.worldPointers !== 0 || st.timers !== 0 || st.holdActive !== false || st.holdPointerId !== null) {
      residue += 1;
      console.log("  残留：", i, JSON.stringify(st));
    }
  }
  ok("50 轮模式切换后每轮都零残留", residue === 0);
  ok("50 轮后拆除请求数 == 合法长按次数", calls.beginHold.length === legalHolds && legalHolds === 25);
  ok("50 轮后没有多余的拆除请求", extra === 0);
  ok("50 轮后长按结束次数 == 合法长按次数", calls.endHold === legalHolds);
  ok("50 轮后输入层完全空闲",
    im.debugState.pointers === 0 && im.debugState.timers === 0 && im.debugState.holdActive === false);
}

console.log("ALL engine3d-input-203b02 PASSED (" + passed + ")");
