// ============================================================
// ORBIT 3.0 · client/game —— /world 游戏入口
// 流程：落落页（竖屏）-> 点击「进入世界」（用户手势）-> 全屏 +
// 横屏锁定尝试（OrientationManager）-> 引擎装配（加载步骤真实
// 推进）-> 横屏则开始游戏，竖屏显示旋转引导且暂停本人输入。
// 退出：释放方向锁/全屏、销毁输入监听与引擎（GPU 资源释放），
// 回到网站首页。多次进出不重复登记监听（每次进入新建、退出
// 销毁），window.__orbit3d 暴露引擎供调试与自动化验收。
// ============================================================
import { Engine } from "../engine/index.mjs";
import { createInputManager } from "./input.mjs";
import { createOrientationManager } from "./orientation.mjs";
import { createHud } from "./hud.mjs";
import { createDebugPanel } from "../engine/debug.mjs";
import { createDemolitionDebugPanel } from "../engine/demolition-debug.mjs";
import { BLOCK_IDS, blockDef } from "../voxel/index.mjs";

const $ = (id) => document.getElementById(id);

let coupleData = null;
// /api/world 的请求句柄：模块级立即发起，enterWorld 里 await 它，
// 这样「点击早于接口返回」时按钮不会失效。
let couplePromise = fetchCouple();

async function fetchCouple() {
  try {
    const res = await fetch("/api/world", { headers: { accept: "application/json" } });
    if (!res.ok) return null;
    return await res.json();
  } catch { return null; }
}

function setLandingStatus() {
  const el = $("landingStatus");
  if (!el) return;
  if (!coupleData) { el.textContent = "登录状态未确认（可游客试玩本地世界）"; return; }
  if (coupleData.state === "guest") el.textContent = "当前未登录：将以游客身份试玩本地世界";
  else if (coupleData.state === "bound") el.textContent = `欢迎回来，${coupleData.home.me.nickName}`;
  else el.textContent = `欢迎回来，${coupleData.user ? coupleData.user.nickName : ""}（尚未绑定伴侣，可单人试玩）`;
}

function bindEnterButton() {
  const btn = $("enterBtn");
  if (!btn || btn.dataset.enterBound) return;
  btn.dataset.enterBound = "1";
  btn.addEventListener("click", enterWorld);
}

async function boot() {
  // 先挂监听、再等网络：旧实现是「等 /api/world 返回后才 addEventListener」，
  // 弱网下用户点「进入世界」会被静默吞掉（表现为要点第二次），生产实测复现。
  bindEnterButton();
  const status = $("landingStatus");
  if (status) status.textContent = "正在确认登录状态…";
  coupleData = await couplePromise;
  setLandingStatus();
}

async function enterWorld() {
  const enterBtn = $("enterBtn");
  if (enterBtn.disabled) return; // 防重复进入
  enterBtn.disabled = true;
  // 等登录状态就绪（游客态也会正常返回），期间不丢点击
  coupleData = await couplePromise;
  setLandingStatus();

  const landing = $("landing");
  const stage = $("stage");
  landing.hidden = true;
  stage.hidden = false;
  // 20.3B-02：进入游戏后锁掉页面滚动（横屏 390px 视口下文档实际高度
  // 曾达 496px —— 落落页 hidden 被 display:flex 覆盖导致仍在文档流里，
  // 触屏拖动会连带滚动页面，干扰触控操作）。
  document.body.classList.add("in-game");

  const loading = $("loadingOverlay");
  const loadingText = $("loadingText");
  const loadingFill = $("loadingFill");
  const setProgress = (text, frac) => {
    loadingText.textContent = text;
    loadingFill.style.width = `${Math.round(frac * 100)}%`;
  };
  loading.hidden = false;
  setProgress("请求全屏与横屏…", 0.08);

  const hud = createHud(stage);
  hud.setCoupleInfo(coupleData);
  const debugPanel = createDebugPanel($("dbgMount"));
  // 20.3B-01：拆除调试面板 —— **仅开发模式**挂载（?debug=1）。
  // 正式生产环境不带该参数 → 面板根本不存在（默认隐藏）。
  const devDebug = new URLSearchParams(location.search).get("debug") === "1";
  const demolitionDebug = devDebug ? createDemolitionDebugPanel($("dbgMount")) : null;
  if (demolitionDebug) demolitionDebug.toggle(true);

  let engine = null;
  let input = null;
  let exiting = false;

  const exitWorld = async () => {
    if (exiting) return;
    exiting = true;
    try { engine && engine.saveWorld(); } catch { /* 存档失败不阻断退出 */ }
    if (input) input.dispose();
    if (orientation) await orientation.exit();
    if (engine) engine.dispose();
    if (window.__orbit3d === engine) delete window.__orbit3d;
    hud.dispose();
    debugPanel.dispose();
    if (demolitionDebug) demolitionDebug.dispose();
    location.href = "/";
  };

  const orientation = createOrientationManager({
    root: stage,
    onGuide: (isGuide, info) => {
      const guide = $("guideOverlay");
      guide.hidden = !isGuide;
      if (engine) engine.inputEnabled = !isGuide;
      if (isGuide) {
        $("guideNote").textContent = info.lockSupported
          ? "自动横屏锁定未生效（浏览器限制），横放后将自动进入。"
          : "此浏览器不支持自动横屏锁定，横放后将自动进入。";
      }
    },
    onResize: () => {
      if (engine) engine.resize(stage.clientWidth, stage.clientHeight);
    }
  });

  // 先在手势内完成全屏/锁定尝试，再装配引擎（保证手势时效）
  await orientation.enter();

  try {
    setProgress("生成体素世界…", 0.3);
    const sceneParam = new URLSearchParams(location.search).get("scene");
    // 20.4A：世界归属由服务端按登录会话决定（契约 §2）。
    //   游客（未登录）→ LocalWorldProvider：存档只在本浏览器，绝不写正式世界表。
    //   已登录（情侣 / 个人）→ RemoteWorldProvider：世界 id 由服务端下发，客户端不自选。
    // 两种模式**共用同一套**渲染 / 网格 / 碰撞寻路 / 建造预览 / 状态机 /
    // 角色猫模型 / 镜头与输入 —— 差异只在数据访问层。
    const useRemote = !!(coupleData && coupleData.state && coupleData.state !== "guest");
    engine = new Engine({
      canvas: $("gl"),
      quality: "medium",
      scene: sceneParam || "test",
      remote: useRemote,
      onEvent: (type, payload) => {
        if (type === "toast") hud.toast(payload.text, payload.kind, payload.ms || 2600);
        if (type === "path") hud.toast("正在前往目的地…", "info", 1400);
        if (type === "camera-mode") hud.setModeLabel({ follow: "跟随镜头", overhead: "俯视镜头", free: "自由镜头" }[payload.mode] || "");
        if (type === "context-lost") $("contextOverlay").hidden = false;
        if (type === "context-restored") { $("contextOverlay").hidden = true; hud.toast("画面已恢复", "info"); }
        if (type === "tick") {
          debugPanel.update(engine.debugSnapshot());
          if (demolitionDebug) demolitionDebug.update(engine.demolitionDebug());
        }
        if (type === "build-mode") {
          // 20.3B-02：高亮与可见性统一由 op-state 驱动，
          // 这里只保留兼容处理（不再自行 toggle 任何按钮高亮）。
          if (!payload || !payload.enabled) {
            $("buildPanel").hidden = true;
          }
        }
        // 20.3B-02：**唯一操作状态事件** —— 所有按钮高亮、建造面板
        // 可见性、快捷栏选中态都由它决定（不再由各按钮自行 toggle）。
        if (type === "op-state") hud.setOperationState(payload);
        // 20.3B：操作状态机 / 视角
        if (type === "op-mode") hud.setOpMode(payload.mode);
        if (type === "view-mode") {
          hud.setViewMode(payload.viewMode);
          hud.setCrosshair(payload.viewMode === "first");
        }
        // 20.4A：世界状态位（游客试玩 / 情侣共享世界 / 正在连接 / 正在保存 /
        // 已保存 / 网络已断开 / 正在恢复世界状态 / 操作冲突）。
        // 只有一行短提示，**不出现阻挡画面的连接弹窗**。
        if (type === "net-state") hud.setWorldState({ ...payload, netState: payload.state });
        if (type === "save-state") hud.setWorldState({ ...payload, saveState: payload.state });
      },
      onFrame: (dt) => { if (input) input.updateFreeCamera(dt); }
    });
    await engine.init();
    setProgress("加载角色…", 0.75);
    engine.resize(stage.clientWidth, stage.clientHeight);
    window.__orbit3d = engine;
    // 20.3B-02：进入世界后先把唯一操作状态推给 HUD（否则首屏按钮高亮错位）。
    hud.setOperationState(engine.operationState());
    setProgress("完成", 1);
  } catch (err) {
    loading.hidden = true;
    hud.toast(`进入世界失败：${err && err.message || err}`, "warn", 5000);
    // 失败后回到落落页并恢复按钮，允许用户重试
    stage.hidden = true;
    landing.hidden = false;
    enterBtn.disabled = false;
    return;
  }

  // 输入：摇杆 + 镜头手势 + 键盘
  input = createInputManager({
    surface: stage,
    joystickBase: $("joyBase"),
    joystickKnob: $("joyKnob"),
    engine,
    onTap: (ndc) => engine.handleTap(ndc)
  });
  window.__orbit3dInput = input;

  // HUD 接线
  buildHotbar(hud, engine);
  $("btnJump").addEventListener("pointerdown", (e) => { e.preventDefault(); input.pressJump(); });
  $("btnInteract").addEventListener("click", () => engine.interactAhead());
  $("btnBuild").addEventListener("click", () => {
    const on = engine.toggleBuildMode();
    hud.toast(on ? "已进入建造模式：点按方块表面放置，拖动只转镜头" : "已退出建造模式", "info");
  });
  // 20.3B：拆除模式（长按方块才拆，单击不拆）
  $("btnDemolish").addEventListener("click", () => {
    // 20.3B-02：模式切换与工具切换由引擎统一处理（setBuildTool
    // 会把模式切到 demolish 并把工具锁定为 remove）。
    engine.setBuildTool("remove");
    hud.toast("拆除模式：长按方块才能拆除", "info");
  });
  // 20.3B：第一 / 第三人称切换
  $("btnViewMode").addEventListener("click", () => {
    const mode = engine.toggleViewMode();
    hud.toast(mode === "first" ? "已切换到第一人称" : "已切换到第三人称", "info", 1400);
  });
  for (const btn of document.querySelectorAll("#buildPanel [data-tool]")) {
    btn.addEventListener("click", () => {
      // 20.3B-02：高亮不再自行 toggle，交给引擎的 op-state 统一广播。
      engine.setBuildTool(btn.dataset.tool);
    });
  }
  $("btnRotate90").addEventListener("click", () => {
    engine.rotateBuild();
    hud.toast("朝向已旋转 90°", "info", 1200);
  });
  $("btnUndo").addEventListener("click", () => engine.undoBuild());
  $("btnRedo").addEventListener("click", () => engine.redoBuild());
  $("btnExit").addEventListener("click", exitWorld);
  $("btnSettings").addEventListener("click", () => {
    const panel = $("settingsPanel");
    panel.hidden = !panel.hidden;
    // 20.3B：遮罩面板打开时进入 UI_MODAL（世界输入被吞掉，防止误触）
    if (panel.hidden) engine.modes.closeModal("settings");
    else engine.modes.openModal("settings");
  });
  for (const btn of document.querySelectorAll("#qualityRow [data-quality]")) {
    if (btn.dataset.quality === engine.quality) btn.classList.add("on");
    btn.addEventListener("click", () => {
      engine.setQuality(btn.dataset.quality);
      for (const b of document.querySelectorAll("#qualityRow [data-quality]")) b.classList.toggle("on", b === btn);
    });
  }
  for (const btn of document.querySelectorAll("#cameraRow [data-cam]")) {
    if (btn.dataset.cam === "follow") btn.classList.add("on");
    btn.addEventListener("click", () => {
      engine.setCameraMode(btn.dataset.cam);
      for (const b of document.querySelectorAll("#cameraRow [data-cam]")) b.classList.toggle("on", b === btn);
    });
  }
  $("btnResetView").addEventListener("click", () => engine.cameraController.reset());
  for (const btn of document.querySelectorAll("#normalRow [data-normal]")) {
    if (btn.dataset.normal === "0.7") btn.classList.add("on");
    btn.addEventListener("click", () => {
      engine.setNormalStrength(parseFloat(btn.dataset.normal));
      for (const b of document.querySelectorAll("#normalRow [data-normal]")) b.classList.toggle("on", b === btn);
    });
  }
  $("btnEmoteWave").addEventListener("click", () => engine.triggerEmote("wave"));
  $("btnEmoteSit").addEventListener("click", () => engine.triggerEmote("sit"));
  $("btnDebug").addEventListener("click", () => {
    const on = debugPanel.toggle();
    $("btnDebug").classList.toggle("on", on);
    if (on) debugPanel.update(engine.debugSnapshot());
  });
  $("btnResetWorld").addEventListener("click", async () => {
    await engine.resetWorld();
    hud.toast("本地世界已重置（默认种子重新生成）", "info");
  });
  $("btnGuideRetry").addEventListener("click", () => orientation.retry());
  $("btnGuideBack").addEventListener("click", exitWorld);
  $("btnContextBack").addEventListener("click", exitWorld);

  loading.hidden = true;
  orientation.evaluate();
  engine.inputEnabled = orientation.state !== "guide";
  engine.start();
  hud.toast("点按地面可自动寻路 · 拖动空白处旋转镜头", "info", 3400);
}

function buildHotbar(hud, engine) {
  const bar = $("hotbar");
  const colors = {
    grass: "#77b255", dirt: "#8a6844", stone: "#8d8d94", sand: "#e3d29b",
    water: "#3f8fbf", plank: "#b08954", snow: "#f2f7f5",
    farmland_dry: "#9a6b43", farmland_wet: "#6f4c30",
    stone_brick: "#9a938a", moss_rock: "#7d8f6d"
  };
  for (const id of BLOCK_IDS) {
    const def = blockDef(id);
    if (def.previewOnly) continue; // 预览形态只在验收场景展示台陈列
    if (def.indestructible === true) continue; // 20.3B：基岩不可建造，不进快捷栏
    const slot = document.createElement("div");
    slot.className = "slot";
    slot.style.background = colors[def.id] || "#888";
    slot.textContent = def.name;
    slot.setAttribute("data-hud", "");
    slot.dataset.blockId = String(id);
    slot.addEventListener("click", () => {
      if (!engine.setBuildBlock(id)) {
        hud.toast(`${def.name} 暂不可建造`, "warn");
        return;
      }
      // 20.3B-02：切到放置工具并（必要时）进入建造模式，
      // 高亮统一由 op-state 广播，UI 侧不再自行 toggle。
      engine.setBuildTool("place");
      hud.toast(`已选择 ${def.name}`, "info", 1200);
    });
    bar.appendChild(slot);
  }
  // 20.3B-02：把快捷栏按钮登记给 HUD，操作状态变化时统一高亮选中方块。
  hud.registerSlots(bar.querySelectorAll(".slot"));
  // 注意：不要往快捷栏行里再塞任何文字节点。快捷栏是居中的 flex 行，
  // 右端会伸到右下角操作按钮（#hudActions / #btnBuild）下面，
  // 那样既挡住真人点按建造按钮，也会让自动化点击被判为被遮挡。
  // 操作提示统一放在建造面板的 #buildHint 里。
}

if (document.readyState === "loading") {
  // 脚本在 body 末尾执行，#enterBtn 此时已在 DOM 里 → 立刻挂载，
  // 不等 DOMContentLoaded，避免「元素可见但监听还没挂上」的空窗期。
  bindEnterButton();
  document.addEventListener("DOMContentLoaded", boot);
} else {
  boot();
}
