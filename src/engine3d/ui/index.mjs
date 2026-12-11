// ============================================================
// ORBIT 3.0 · engine3d/ui
// 职责：服务端页面渲染：
// - renderWorldPage()：/world 游戏页（竖屏落落页 + 横屏游戏
//   stage + HUD 结构 + 旋转引导 + 加载层），脚本为自托管打包
//   的 /world/engine3d.js（Three.js 引擎，见 tools/build-engine）。
// - renderInspectPage()：/world/inspect GLB 检验工具页。
// - renderWorldPlaceholder()：20.0 占位页，保留作历史兼容
//   （20.1 起 /world 已由游戏页接管，本函数不再被路由使用）。
// HUD 布局（横屏游戏）：左上情侣信息、右上资源/设置/退出、
// 左下虚拟摇杆、右下跳跃/交互/建造、底部中央工具快捷栏、
// 空白区为镜头手势区。未开放功能一律标注「未开放」。
// 依赖方向：无（纯模板）。
// 阶段：第 20.1。
// ============================================================

export const MODULE = Object.freeze({
  name: "ui",
  stage: "20.2B",
  dependsOn: Object.freeze(["engine", "rendering", "camera"])
});

export const HUD_SLOTS = Object.freeze(["status", "actions", "drawer"]);

const SHARED_CSS = `
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; }
  html { height: 100%; }
  body { font-family: system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif;
    background: #0e1510; color: #eef5e6; }
  /* 20.3B-02：进入游戏后锁掉页面滚动。
     落落页 #landing 用了 display:flex，作者样式会盖过 UA 的 [hidden]{display:none}，
     于是隐藏后它仍留在文档流里 —— 390px 高的横屏视口文档实际高度达 496px，
     触屏拖动会连带滚动页面，干扰触控操作。 */
  body.in-game { height: 100dvh; overflow: hidden; overscroll-behavior: none; }
`;

const GAME_CSS = `
  #landing { min-height: 100dvh; display: flex; align-items: center; justify-content: center;
    padding: calc(20px + env(safe-area-inset-top)) 20px calc(20px + env(safe-area-inset-bottom));
    background: radial-gradient(120% 90% at 50% 0%, #274435 0%, #14231a 55%, #0e1510 100%); }
  /* 20.3B-02：作者样式里的 display:flex 会盖过 UA 的 [hidden]{display:none}，
     于是落落页隐藏后仍留在文档流里，把横屏视口撑出多余高度（390 → 496px）。 */
  #landing[hidden] { display: none; }
  #landing main { max-width: 34rem; text-align: center; }
  #landing h1 { font-size: 1.65rem; margin: 0 0 .4rem; letter-spacing: .04em; }
  #landing .sub { color: #b9c9ae; line-height: 1.75; margin: .35rem 0; font-size: .95rem; }
  #landingStatus { color: #ffd98a; min-height: 1.4em; font-size: .9rem; }
  #enterBtn { margin-top: 1.1rem; font-size: 1.08rem; padding: .85rem 2.6rem; border: 0;
    border-radius: 999px; background: linear-gradient(180deg, #ffd98a, #f0b85c); color: #3a2a10;
    font-weight: 700; cursor: pointer; box-shadow: 0 8px 24px rgba(0,0,0,.35); min-height: 48px; }
  #enterBtn:active { transform: translateY(1px); }
  #enterBtn:disabled { opacity: .55; cursor: default; box-shadow: none; transform: none; }
  #landing nav { margin-top: 1.4rem; display: flex; gap: 1.2rem; justify-content: center; flex-wrap: wrap; }
  #landing nav a { color: #a7d08a; font-size: .92rem; }
  .stage-note { margin-top: 1.2rem; font-size: .8rem; color: #8fa583; line-height: 1.7; }

  #stage { position: fixed; inset: 0; background: #0e1510; overflow: hidden;
    touch-action: none; -webkit-user-select: none; user-select: none; }
  #gl { position: absolute; inset: 0; width: 100%; height: 100%; display: block; touch-action: none; }
  .glass { background: rgba(20, 32, 22, .55); backdrop-filter: blur(10px) saturate(1.2);
    -webkit-backdrop-filter: blur(10px) saturate(1.2);
    border: 1px solid rgba(255,255,255,.16); border-radius: 16px;
    box-shadow: 0 6px 20px rgba(0,0,0,.28); }
  #hud { position: absolute; inset: 0; pointer-events: none;
    padding: calc(10px + env(safe-area-inset-top)) calc(12px + env(safe-area-inset-right))
             calc(10px + env(safe-area-inset-bottom)) calc(12px + env(safe-area-inset-left)); }
  #hud [data-hud] { pointer-events: auto; }
  #hudCouple { position: absolute; top: calc(10px + env(safe-area-inset-top));
    left: calc(12px + env(safe-area-inset-left)); display: flex; align-items: center; gap: 6px;
    padding: 7px 12px 7px 8px; max-width: 46vw; }
  .avatar { width: 34px; height: 34px; border-radius: 50%; object-fit: cover; flex: none;
    background: rgba(255,255,255,.14); display: inline-flex; align-items: center; justify-content: center;
    font-size: 19px; border: 1.5px solid rgba(255,255,255,.35); }
  .couple-meta { display: flex; flex-direction: column; line-height: 1.25; min-width: 0; }
  .couple-meta b { font-size: .86rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .couple-meta small { font-size: .68rem; color: #c4d4b8; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  #hudMode { position: absolute; top: calc(10px + env(safe-area-inset-top)); left: 50%;
    transform: translateX(-50%); padding: 5px 14px; font-size: .75rem; color: #dcebd2; border-radius: 999px; }
  #hudTopRight { position: absolute; top: calc(10px + env(safe-area-inset-top));
    right: calc(12px + env(safe-area-inset-right)); display: flex; gap: 8px; }
  .hud-btn { min-width: 46px; height: 46px; padding: 0 13px; border-radius: 14px; border: 1px solid rgba(255,255,255,.16);
    background: rgba(20,32,22,.55); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px);
    color: #eef5e6; font-size: .85rem; cursor: pointer; }
  .hud-btn:active { background: rgba(70,100,70,.6); }
  #settingsPanel { position: absolute; top: calc(64px + env(safe-area-inset-top));
    right: calc(12px + env(safe-area-inset-right)); padding: 12px; width: 228px; z-index: 30; }
  #settingsPanel h3 { margin: 2px 0 8px; font-size: .85rem; }
  #settingsPanel .row { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 10px; }
  #settingsPanel .row button { flex: 1; min-height: 38px; border-radius: 10px; border: 1px solid rgba(255,255,255,.2);
    background: rgba(255,255,255,.08); color: #eef5e6; font-size: .8rem; cursor: pointer; padding: 4px 2px; }
  #settingsPanel .row button.on { background: #f0b85c; color: #3a2a10; border-color: transparent; font-weight: 700; }
  #settingsPanel p { font-size: .72rem; color: #b9c9ae; line-height: 1.6; margin: 4px 0; }
  #joyBase { position: absolute; left: calc(18px + env(safe-area-inset-left));
    bottom: calc(20px + env(safe-area-inset-bottom)); width: 124px; height: 124px; border-radius: 50%;
    display: flex; align-items: center; justify-content: center; touch-action: none; }
  #joyKnob { width: 54px; height: 54px; border-radius: 50%; background: rgba(255,255,255,.35);
    border: 1.5px solid rgba(255,255,255,.5); pointer-events: none; }
  /* 20.3B-02：右侧操作键改为「竖排」布局（紧凑横屏）。
     DOM 顺序 建造/拆除/交互/跳跃 → column-reverse 后视觉自下而上排列，
     横向只占 ~72px，给中间空白带让位。 */
  #hudActions { position: absolute; right: calc(16px + env(safe-area-inset-right));
    bottom: calc(20px + env(safe-area-inset-bottom)); display: flex; align-items: flex-end; gap: 10px;
    z-index: 30; }
  /* 竖屏窄手机（比紧凑横屏更高）：摇杆占左下，快捷栏与建造面板依次上移，互不遮挡。
     注：具体规则见文件末尾的 @media (max-width: 700px) and (min-height: 481px) 块
     —— 必须排在 #hotbar/#buildPanel 基础规则之后才能覆盖（层叠顺序）。 */
  .act-btn { width: 58px; height: 58px; border-radius: 50%; border: 1px solid rgba(255,255,255,.2);
    background: rgba(20,32,22,.55); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px);
    color: #eef5e6; font-size: .8rem; cursor: pointer; position: relative; }
  .act-btn.big { width: 72px; height: 72px; font-size: .92rem; }
  /* 操作模式高亮：建造 / 拆除 / 探索 三态互斥时给出明确视觉反馈 */
  .act-btn.on, .hud-btn.on { background: rgba(240,184,92,.85); color: #3a2a10;
    border-color: transparent; font-weight: 700; }
  #hudOpMode { position: absolute; top: calc(44px + env(safe-area-inset-top)); left: 50%;
    transform: translateX(-50%); padding: 4px 13px; font-size: .7rem; color: #ffe9b8;
    background: rgba(94,52,30,.5); border-radius: 999px; }
  /* 20.4A：世界状态位（游客试玩 / 情侣共享世界 / 正在连接 / 正在保存 / 已保存 /
     网络已断开 / 正在恢复世界状态 / 操作冲突）。
     放在「操作模式」下方、屏幕居中，pointer-events:none —— 只做提示，绝不挡住画面与点击。 */
  #netState { position: absolute; top: calc(70px + env(safe-area-inset-top)); left: 50%;
    transform: translateX(-50%); max-width: 62vw; padding: 4px 13px; font-size: .68rem;
    color: #dcebd2; background: rgba(20,32,22,.55); border-radius: 999px;
    pointer-events: none; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  #netState[hidden] { display: none; }
  #netState[data-tone="busy"] { color: #ffe9b8; background: rgba(94,52,30,.55); }
  #netState[data-tone="ok"] { color: #d8f0cf; }
  #netState[data-tone="warn"] { color: #ffd8d8; background: rgba(120,44,44,.6); }
  /* 20.4B：情侣 / 远端玩家状态位（在线 · 同世界 · 距离）。
     紧凑单行放在情侣信息条下方，pointer-events:none —— 只做提示，绝不遮挡画面。 */
  #partnerStatus { position: absolute; top: calc(60px + env(safe-area-inset-top));
    left: calc(12px + env(safe-area-inset-left)); max-width: 46vw; padding: 3px 10px;
    font-size: .64rem; color: #dcebd2; background: rgba(20,32,22,.5); border-radius: 999px;
    pointer-events: none; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  #partnerStatus[hidden] { display: none; }
  #partnerStatus[data-tone="busy"] { color: #ffe9b8; background: rgba(94,52,30,.5); }
  #partnerStatus[data-tone="warn"] { color: #ffd8d8; background: rgba(120,44,44,.55); }
  /* 第一人称准星：屏幕中心辅助选取方块 */
  #crosshair { position: absolute; left: 50%; top: 50%; width: 18px; height: 18px;
    margin: -9px 0 0 -9px; pointer-events: none; opacity: 0; transition: opacity .22s; }
  #crosshair.on { opacity: .9; }
  #crosshair::before, #crosshair::after { content: ""; position: absolute;
    background: rgba(255,255,255,.9); box-shadow: 0 0 3px rgba(0,0,0,.65); border-radius: 1px; }
  #crosshair::before { left: 8px; top: 0; width: 2px; height: 18px; }
  #crosshair::after { top: 8px; left: 0; height: 2px; width: 18px; }
  .act-btn .tag { position: absolute; top: -7px; right: -10px; background: #8a6d3b; color: #ffe9b8;
    font-size: .6rem; padding: 1px 6px; border-radius: 999px; }
  /* 20.3B-02：快捷栏不再「居中」，改为锚定在「摇杆」与「右侧操作键」之间的空白带，
     这样任何宽度下都不会与右侧按钮重叠。 */
  #hotbar { position: absolute;
    left: calc(152px + env(safe-area-inset-left));
    right: calc(300px + env(safe-area-inset-right));
    bottom: calc(14px + env(safe-area-inset-bottom)); display: flex; gap: 6px; padding: 7px 9px; align-items: center;
    justify-content: center; overflow-x: auto; scrollbar-width: none; }
  #hotbar::-webkit-scrollbar { display: none; }
  .slot { width: 40px; height: 40px; border-radius: 10px; border: 1.5px solid rgba(255,255,255,.22);
    display: flex; align-items: flex-end; justify-content: center; font-size: .58rem; color: #fff;
    text-shadow: 0 1px 3px rgba(0,0,0,.7); padding-bottom: 3px; cursor: pointer; }
  .slot.on { border-color: #f0b85c; box-shadow: 0 0 0 2px rgba(240,184,92,.45); }
  .slot.on::after { content: ""; position: absolute; }
  #hotbar .slot { flex: 0 0 auto; }
  /* 20.3B-02：建造面板与快捷栏同一条锚定规则（右侧留出操作键列的宽度）。 */
  #buildPanel { position: absolute;
    left: calc(152px + env(safe-area-inset-left));
    right: calc(300px + env(safe-area-inset-right));
    bottom: calc(66px + env(safe-area-inset-bottom)); display: flex; gap: 6px; padding: 7px 9px; align-items: center;
    justify-content: center; overflow-x: auto; scrollbar-width: none; z-index: 12; }
  #buildPanel::-webkit-scrollbar { display: none; }
  #buildPanel[hidden] { display: none; }
  .build-btn { min-width: 44px; min-height: 44px; padding: 0 12px; border-radius: 10px; cursor: pointer;
    border: 1px solid rgba(255,255,255,.22); background: rgba(255,255,255,.08); color: #eef5e6; font-size: .8rem;
    flex: none; }
  .build-btn.on { background: #f0b85c; color: #3a2a10; border-color: transparent; font-weight: 700; }
  /* 20.3B-02：提示文字允许被压缩并省略，不再把按钮挤出可视区 */
  #buildHint { font-size: .7rem; color: #cfe0c0; max-width: 34vw; line-height: 1.5;
    flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  #hudToast { position: absolute; left: 50%; bottom: calc(86px + env(safe-area-inset-bottom));
    transform: translateX(-50%) translateY(8px); padding: 9px 18px; border-radius: 999px;
    font-size: .85rem; opacity: 0; transition: opacity .25s, transform .25s; pointer-events: none;
    max-width: 82vw; text-align: center; }
  #hudToast.show { opacity: 1; transform: translateX(-50%) translateY(0); }
  #hudToast[data-kind="warn"] { background: rgba(94, 52, 30, .78); }

  /* 20.3B-02：中等宽度下缩小快捷栏格，避免需要横向滚动才能看全。 */
  @media (max-width: 1280px) {
    .slot { width: 34px; height: 34px; font-size: .54rem; border-radius: 9px; }
    #hotbar { gap: 5px; padding: 6px 7px; }
  }

  /* 20.3B-02：紧凑横屏 HUD（667×375 / 844×390 / 932×430 等）。
     · 右侧四个操作键改竖排（column-reverse → 视觉自下而上：跳跃/交互/拆除/建造），
       横向只占 ~72px，不再压住快捷栏；
     · 快捷栏与建造面板锚定在「摇杆」与「操作键列」之间的空白带（left 124 / right 80）；
     · 摇杆、按钮、提示文字整体缩小，保证有效游戏操作区域不被遮挡。 */
  @media (max-height: 480px) {
    #hudActions { flex-direction: column-reverse; align-items: center;
      bottom: calc(10px + env(safe-area-inset-bottom));
      right: calc(10px + env(safe-area-inset-right)); gap: 8px; }
    .act-btn { width: 52px; height: 52px; font-size: .74rem; }
    .act-btn.big { width: 62px; height: 62px; font-size: .84rem; }
    .act-btn .tag { top: -5px; right: -8px; font-size: .54rem; padding: 1px 5px; }
    #joyBase { width: 104px; height: 104px; left: calc(12px + env(safe-area-inset-left));
      bottom: calc(14px + env(safe-area-inset-bottom)); }
    #joyKnob { width: 46px; height: 46px; }
    #hotbar { left: calc(124px + env(safe-area-inset-left));
      right: calc(80px + env(safe-area-inset-right));
      bottom: calc(10px + env(safe-area-inset-bottom)); padding: 5px 7px; gap: 5px; }
    .slot { width: 32px; height: 32px; font-size: .5rem; border-radius: 8px; }
    #buildPanel { left: calc(124px + env(safe-area-inset-left));
      right: calc(80px + env(safe-area-inset-right));
      bottom: calc(56px + env(safe-area-inset-bottom)); padding: 5px 7px; gap: 5px; }
    .build-btn { min-width: 38px; min-height: 36px; padding: 0 9px; font-size: .72rem; border-radius: 8px; }
    #buildHint { font-size: .62rem; max-width: 100%; }
    #hudToast { bottom: calc(104px + env(safe-area-inset-bottom)); font-size: .78rem; padding: 7px 14px; }
    #hudCouple { padding: 4px 9px 4px 6px; }
    .avatar { width: 26px; height: 26px; font-size: 15px; }
    .couple-meta b { font-size: .74rem; }
    .couple-meta small { font-size: .58rem; }
    .hud-btn { min-width: 38px; height: 38px; font-size: .74rem; padding: 0 9px; border-radius: 11px; }
    #hudOpMode { top: calc(38px + env(safe-area-inset-top)); font-size: .62rem; padding: 3px 10px; }
    #netState { top: calc(60px + env(safe-area-inset-top)); font-size: .6rem; padding: 3px 10px; max-width: 58vw; }
    #partnerStatus { top: calc(52px + env(safe-area-inset-top)); font-size: .58rem;
      padding: 2px 8px; max-width: 42vw; }
    #settingsPanel { top: calc(56px + env(safe-area-inset-top)); width: 208px; padding: 10px; }
  }

  /* 20.3B-02：竖屏窄手机（≤700px 宽且 >480px 高）。
     与紧凑横屏同样的「三段式」布局：
       左下摇杆（104px） | 中间空白带（快捷栏 + 建造面板） | 右侧竖排操作键（~62px）
     顶部：情侣信息（左）与系统按钮（右）各自压缩，互不重叠。
     本块必须位于 #hotbar/#buildPanel 基础规则之后，否则会被基础规则覆盖
     （此前竖屏媒体查询写在基础规则之前，导致 left/right 失效、快捷栏被压成 16px）。 */
  @media (max-width: 700px) and (min-height: 481px) {
    #hudActions { flex-direction: column-reverse; align-items: center; gap: 8px;
      bottom: calc(16px + env(safe-area-inset-bottom));
      right: calc(10px + env(safe-area-inset-right)); }
    .act-btn { width: 52px; height: 52px; font-size: .74rem; }
    .act-btn.big { width: 60px; height: 60px; font-size: .84rem; }
    .act-btn .tag { top: -5px; right: -8px; font-size: .54rem; padding: 1px 5px; }
    #joyBase { width: 104px; height: 104px; left: calc(10px + env(safe-area-inset-left));
      bottom: calc(14px + env(safe-area-inset-bottom)); }
    #joyKnob { width: 46px; height: 46px; }
    #hotbar { left: calc(124px + env(safe-area-inset-left));
      right: calc(78px + env(safe-area-inset-right));
      bottom: calc(12px + env(safe-area-inset-bottom)); padding: 5px 7px; gap: 5px; }
    .slot { width: 34px; height: 34px; font-size: .52rem; border-radius: 8px; }
    #buildPanel { left: calc(124px + env(safe-area-inset-left));
      right: calc(78px + env(safe-area-inset-right));
      bottom: calc(72px + env(safe-area-inset-bottom)); padding: 5px 7px; gap: 5px; }
    .build-btn { min-width: 38px; min-height: 36px; padding: 0 9px; font-size: .72rem; border-radius: 8px; }
    #buildHint { font-size: .62rem; max-width: 100%; }
    #hudToast { bottom: calc(140px + env(safe-area-inset-bottom)); font-size: .78rem; padding: 7px 14px; }
    #hudCouple { max-width: 42vw; padding: 4px 9px 4px 6px; gap: 5px; }
    .avatar { width: 26px; height: 26px; font-size: 15px; }
    .couple-meta b { font-size: .74rem; }
    .couple-meta small { font-size: .58rem; }
    #hudTopRight { gap: 6px; }
    .hud-btn { min-width: 38px; height: 38px; font-size: .74rem; padding: 0 9px; border-radius: 11px; }
    #hudOpMode { top: calc(38px + env(safe-area-inset-top)); font-size: .62rem; padding: 3px 10px; }
    #netState { top: calc(60px + env(safe-area-inset-top)); font-size: .6rem; padding: 3px 10px; max-width: 58vw; }
    #partnerStatus { top: calc(52px + env(safe-area-inset-top)); font-size: .58rem;
      padding: 2px 8px; max-width: 42vw; }
    #settingsPanel { top: calc(56px + env(safe-area-inset-top)); width: 208px; padding: 10px; }
  }
  .overlay { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center;
    background: rgba(8, 14, 9, .72); backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); z-index: 40;
    padding: 20px; text-align: center; }
  .overlay[hidden] { display: none; }
  .overlay .card { max-width: 26rem; }
  .overlay h2 { margin: 0 0 .5rem; font-size: 1.3rem; }
  .overlay p { color: #c4d4b8; line-height: 1.7; font-size: .92rem; }
  .overlay .row { display: flex; gap: 10px; justify-content: center; margin-top: 1rem; flex-wrap: wrap; }
  .overlay button { min-height: 46px; padding: 0 22px; border-radius: 999px; border: 1px solid rgba(255,255,255,.3);
    background: rgba(255,255,255,.1); color: #eef5e6; font-size: .95rem; cursor: pointer; }
  .overlay button.primary { background: linear-gradient(180deg, #ffd98a, #f0b85c); color: #3a2a10; font-weight: 700; border: 0; }
  .rotate-icon { font-size: 3rem; display: block; margin-bottom: .6rem; animation: rot 2.2s ease-in-out infinite; }
  @keyframes rot { 0%,20% { transform: rotate(0deg); } 55%,80% { transform: rotate(90deg); } 100% { transform: rotate(90deg); } }
  #loadingBar { height: 6px; background: rgba(255,255,255,.15); border-radius: 99px; overflow: hidden; margin-top: 14px; }
  #loadingFill { height: 100%; width: 8%; background: #f0b85c; border-radius: 99px; transition: width .3s; }
  .dbg-panel { position: absolute; left: calc(12px + env(safe-area-inset-left));
    top: calc(64px + env(safe-area-inset-top)); z-index: 25; padding: 9px 12px; font-size: .7rem;
    line-height: 1.65; display: flex; flex-direction: column; pointer-events: none;
    background: rgba(10,16,11,.72); border-radius: 12px; border: 1px solid rgba(255,255,255,.14); }
  .dbg-panel b { color: #ffd98a; }
  .dbg-panel[hidden] { display: none; }
  /* 20.3B-01：拆除调试面板（仅 ?debug=1 开发模式挂载）——放左下角，避开性能面板 */
  .dbg-panel.dbg-demolition { top: auto; bottom: calc(12px + env(safe-area-inset-bottom)); }
  @media (prefers-reduced-motion: reduce) { .rotate-icon { animation: none; } }
`;

export function renderWorldPage() {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8"><link rel="icon" href="data:,">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>ORBIT 3.0 · 我们的小世界</title>
<style>${SHARED_CSS}${GAME_CSS}</style>
</head>
<body data-app="game">
<div id="landing">
  <main>
    <h1>ORBIT 3.0 · 我们的小世界</h1>
    <p class="sub">实时 3D 体素世界（第 20.3B-02 阶段：唯一操作状态源、紧凑横屏 HUD、拆除稳定性修复、跳跃与镜头重构、六面放置、拆除进度、基岩层）</p>
    <p id="landingStatus">正在确认登录状态…</p>
    <button id="enterBtn" type="button">进入世界</button>
    <nav>
      <a href="/">回到首页</a>
      <a href="/couple">我们的空间</a>
      <a href="/world/inspect">GLB 模型检验工具</a>
    </nav>
    <nav>
      <a href="/world?scene=home">家园测试地图</a>
      <a href="/world?scene=showcase">材质验收场景</a>
      <a href="/world">地形测试世界</a>
    </nav>
    <p class="stage-note">地形已接入软陶风材质图集（非占位色）；男孩、女孩与猫咪为我们自制的
    正式 3D 模型，经资产注册表接入：角色带骨骼动画（待机/行走/奔跑/跳跃/挥手），
    猫咪「蓝铃」同样带骨骼动画（待机/行走/奔跑），会在家园里闲逛、跟随并回到猫屋（均为本地行为，不联网同步）。三个世界（家园/验收/测试）
    均为本地场景，与情侣真实存档隔离。自由建造（第 20.3B 阶段：六面吸附放置、长按进度拆除、不可破坏基岩层、第一/第三人称切换、建造与镜头解耦）
已开放，资源经济与双人联网尚未开放，界面中会明确标注「未开放」。</p>
  </main>
</div>

<div id="stage" hidden>
  <canvas id="gl"></canvas>
  <div id="hud">
    <div id="hudCouple" class="glass" data-hud></div>
    <!-- 20.4B：情侣 / 远端玩家状态位（在线 · 同世界 · 距离）。不拦截点击。 -->
    <div id="partnerStatus" hidden></div>
    <div id="hudMode" class="glass">跟随镜头</div>
    <div id="hudOpMode" class="glass" data-hud>探索</div>
    <!-- 20.4A：世界状态位（游客试玩 / 情侣共享世界 / 正在连接 / 正在保存 / 已保存 /
         网络已断开 / 正在恢复世界状态 / 操作冲突）。不拦截点击。 -->
    <div id="netState" hidden></div>
    <div id="hudTopRight" data-hud>
      <button class="hud-btn" id="btnViewMode" type="button">第一人称</button>
      <button class="hud-btn" id="btnSettings" type="button">设置</button>
      <button class="hud-btn" id="btnExit" type="button">退出</button>
    </div>
    <div id="settingsPanel" class="glass" data-hud hidden>
      <h3>画质</h3>
      <div class="row" id="qualityRow">
        <button type="button" data-quality="low">低</button>
        <button type="button" data-quality="medium">中</button>
        <button type="button" data-quality="high">高</button>
      </div>
      <h3>镜头</h3>
      <div class="row" id="cameraRow">
        <button type="button" data-cam="follow">跟随</button>
        <button type="button" data-cam="overhead">俯视</button>
        <button type="button" data-cam="free">自由</button>
      </div>
      <div class="row">
        <button type="button" id="btnResetView">镜头复位</button>
        <button type="button" id="btnDebug">调试面板</button>
      </div>
      <h3>法线强度</h3>
      <div class="row" id="normalRow">
        <button type="button" data-normal="0.4">弱 0.4</button>
        <button type="button" data-normal="0.7">中 0.7</button>
        <button type="button" data-normal="1.0">强 1.0</button>
      </div>
      <h3>动作</h3>
      <div class="row">
        <button type="button" id="btnEmoteWave">挥手</button>
        <button type="button" id="btnEmoteSit">坐下（待补）</button>
      </div>
      <div class="row">
        <button type="button" id="btnResetWorld">重置本地世界</button>
      </div>
      <p>猫咪「蓝铃」是本地伙伴（闲逛/跟随/停留/回猫屋，不联网同步），带骨骼动画（待机/行走/奔跑），点按它会主动凑近。女孩为本地陪伴展示，双人联网尚未开放。</p>
      <p>重置世界只清除本机上的本地测试存档（种子与方块编辑），不影响账号与情侣数据。</p>
      <p>操作：左摇杆移动 · 拖动空白区旋转镜头（电脑端右键拖动同样转镜头）· 双指缩放 / 滚轮缩放 · 点按地面寻路 · 空格跳跃（键盘 WASD 亦可）· 右上角可切换第一 / 第三人称。</p>
    </div>
    <div id="joyBase" class="glass" data-hud><div id="joyKnob"></div></div>
    <div id="hudActions" data-hud>
      <button class="act-btn" id="btnBuild" type="button">建造</button>
      <button class="act-btn" id="btnDemolish" type="button">拆除</button>
      <button class="act-btn" id="btnInteract" type="button">交互</button>
      <button class="act-btn big" id="btnJump" type="button">跳跃</button>
    </div>
    <div id="crosshair"></div>
    <div id="buildPanel" class="glass" data-hud hidden>
      <button class="build-btn on" id="btnToolPlace" type="button" data-tool="place">放置</button>
      <button class="build-btn" id="btnToolRemove" type="button" data-tool="remove">拆除</button>
      <button class="build-btn" id="btnToolRotate" type="button" data-tool="rotate">转向</button>
      <button class="build-btn" id="btnRotate90" type="button">旋 90°</button>
      <button class="build-btn" id="btnUndo" type="button">撤销</button>
      <button class="build-btn" id="btnRedo" type="button">重做</button>
      <span id="buildHint">建造模式：点按方块表面放置（拖动只转镜头，不会误放）；拆除模式长按方块才能拆</span>
    </div>
    <div id="hotbar" class="glass" data-hud></div>
    <div id="hudToast" class="glass"></div>
    <div id="dbgMount"></div>
  </div>
  <div id="loadingOverlay" class="overlay" data-hud hidden>
    <div class="card">
      <h2>正在进入世界…</h2>
      <p id="loadingText">准备中</p>
      <div id="loadingBar"><div id="loadingFill"></div></div>
    </div>
  </div>
  <div id="guideOverlay" class="overlay" data-hud hidden>
    <div class="card">
      <span class="rotate-icon">📱</span>
      <h2>请横放手机</h2>
      <p>小世界是横屏游戏。请把手机横过来，进入后即可开始探索。</p>
      <p id="guideNote"></p>
      <div class="row">
        <button type="button" class="primary" id="btnGuideRetry">重新尝试</button>
        <button type="button" id="btnGuideBack">返回网站</button>
      </div>
    </div>
  </div>
  <div id="contextOverlay" class="overlay" data-hud hidden>
    <div class="card">
      <h2>画面暂时中断</h2>
      <p>WebGL 上下文丢失（常见于切后台或系统回收显存），正在等待恢复…</p>
      <div class="row"><button type="button" id="btnContextBack">返回网站</button></div>
    </div>
  </div>
</div>
<script src="/world/engine3d.js"></script>
</body>
</html>`;
}

const INSPECT_CSS = `
  body { padding: calc(16px + env(safe-area-inset-top)) 16px calc(16px + env(safe-area-inset-bottom)); }
  main { max-width: 60rem; margin: 0 auto; }
  h1 { font-size: 1.3rem; margin: 0 0 .3rem; }
  .sub { color: #b9c9ae; line-height: 1.7; font-size: .9rem; }
  #dropZone { margin: 14px 0; border: 1.5px dashed rgba(255,255,255,.35); border-radius: 14px;
    padding: 22px; text-align: center; color: #c4d4b8; cursor: pointer; }
  #dropZone.over { border-color: #f0b85c; color: #ffd98a; }
  #wrap { position: relative; height: 52dvh; min-height: 300px; border-radius: 14px; overflow: hidden;
    background: #16211a; border: 1px solid rgba(255,255,255,.12); }
  #inspectCanvas { width: 100%; height: 100%; display: block; }
  .toolbar { display: flex; gap: 8px; flex-wrap: wrap; margin: 12px 0; }
  .toolbar button { min-height: 40px; padding: 0 16px; border-radius: 10px; cursor: pointer;
    border: 1px solid rgba(255,255,255,.25); background: rgba(255,255,255,.08); color: #eef5e6; }
  .toolbar button.on { background: #f0b85c; color: #3a2a10; font-weight: 700; border-color: transparent; }
  table { width: 100%; border-collapse: collapse; font-size: .88rem; }
  th, td { text-align: left; padding: 7px 9px; border-bottom: 1px solid rgba(255,255,255,.1); vertical-align: top; }
  th { color: #ffd98a; width: 8.5rem; font-weight: 600; }
  td { color: #e6efdd; word-break: break-word; }
  a { color: #a7d08a; }
`;

export function renderInspectPage() {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8"><link rel="icon" href="data:,">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>ORBIT 3.0 · GLB 模型检验工具</title>
<style>${SHARED_CSS}${INSPECT_CSS}</style>
</head>
<body data-app="inspect">
<main>
  <h1>GLB 模型检验工具</h1>
  <p class="sub">把 .glb 文件拖到下方或点击选择，即可在本地解析并查看尺寸、原点、朝向、
  材质、骨骼、动画片段与三角面数；文件只在本机浏览器内解析，不上传。
  场景中的 1×1×1 参考方块与 1.8 高占位人形用于比对比例（坐标规范见《模型制作及接入规范》：
  Y 轴向上、1 单位 = 1 体素、角色原点在脚底中心、正前方 +Z）。</p>
  <div id="dropZone">点击选择或拖入 .glb 文件<input type="file" id="fileInput" accept=".glb,model/gltf-binary" hidden></div>
  <div id="wrap"><canvas id="inspectCanvas"></canvas></div>
  <div class="toolbar">
    <button type="button" id="btnGrid" class="on">网格线</button>
    <button type="button" id="btnAxes" class="on">坐标轴</button>
    <button type="button" id="btnRef" class="on">比例参考</button>
    <button type="button" id="btnSplice">拼接测试：并置第二个模型</button>
    <button type="button" id="btnPlayAnim">播放动画</button>
  </div>
  <table>
    <tr><th>文件</th><td id="rFile">—</td></tr>
    <tr><th>尺寸（单位）</th><td id="rSize">—</td></tr>
    <tr><th>原点偏移</th><td id="rOrigin">—</td></tr>
    <tr><th>三角面数</th><td id="rTriangles">—</td></tr>
    <tr><th>网格 / 材质</th><td id="rMaterials">—</td></tr>
    <tr><th>骨骼</th><td id="rBones">—</td></tr>
    <tr><th>动画片段</th><td id="rAnimations">—</td></tr>
    <tr><th>碰撞体（估算）</th><td id="rCollider">—</td></tr>
    <tr><th>登记建议</th><td id="rAdvice">—</td></tr>
  </table>
  <p class="sub"><a href="/world">← 返回世界入口</a> · 检验通过后，按《模型制作及接入规范》在
  src/engine3d/assets/registry.mjs 登记即可接入游戏，无需改动引擎。</p>
</main>
<script src="/world/engine3d-inspect.js"></script>
</body>
</html>`;
}

/** 20.0 占位页（历史兼容保留，不再被路由使用）。 */
export function renderWorldPlaceholder() {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8"><link rel="icon" href="data:,">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>ORBIT 3.0 · 开发中</title>
<style>
body { margin:0; font-family: system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif;
background:#101812; color:#e9f2e4; display:flex; min-height:100dvh; align-items:center; justify-content:center;}
main { max-width:32rem; padding:2rem 1.5rem; text-align:center;}
h1 { font-size:1.5rem; margin:0 0 0.75rem;}
p { line-height:1.7; color:#b9c9ae; margin:0.5rem 0;}
nav { margin-top:1.5rem; display:flex; gap:1rem; justify-content:center;}
a { color:#a7d08a;}
</style>
</head>
<body>
<main>
<h1>ORBIT 3.0 正在开发中</h1>
<p>小世界正在从 2.5D 升级为实时 3D 体素世界，新的世界还没有开放进入。</p>
<p>你们的账号、情侣关系与生活记录（相册、日记、情书、纪念日、共同愿望）都完好保留，不受影响。旧世界存档已只读归档。</p>
<nav><a href="/">回到首页</a><a href="/couple">我们的空间</a></nav>
</main>
</body>
</html>`;
}

/** 挂载正式游戏 HUD（20.1 起 HUD 结构在 renderWorldPage 中声明，本函数保留签名兼容）。 */
export function mountGameUI(root) {
  return root;
}
