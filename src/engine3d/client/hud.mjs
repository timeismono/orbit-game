// ============================================================
// ORBIT 3.0 · client/hud —— GameUI（游戏 HUD 数据与反馈）
// HUD 结构在 ui 页模板中声明（左上情侣 / 右上功能 / 左下摇杆 /
// 右下动作 / 底部快捷栏），本模块负责：
// - 情侣信息条：数据来自真实接口 GET /api/world（me/partner/
//   days），不伪造在线状态——presence 接口（/api/world/live）
//   的实时状态属于多人阶段，本阶段如实标注「状态未接入」。
// - toast 反馈队列；加载进度文案；未开放功能的统一标注。
// ============================================================

function avatarHtml(person, fallbackEmoji) {
  if (!person) return `<span class="avatar avatar-emoji">${fallbackEmoji}</span>`;
  if (person.avatarUrl) {
    return `<img class="avatar" alt="" src="${person.avatarUrl.replace(/"/g, "%22")}">`;
  }
  return `<span class="avatar avatar-emoji">${person.emoji || fallbackEmoji}</span>`;
}

function esc(text) {
  return String(text ?? "").replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[ch]));
}

export class GameHud {
  constructor(root) {
    this.root = root;
    this.coupleEl = root.querySelector("#hudCouple");
    this.toastEl = root.querySelector("#hudToast");
    this.modeEl = root.querySelector("#hudMode");
    this.opModeEl = root.querySelector("#hudOpMode");
    this.crosshairEl = root.querySelector("#crosshair");
    this.viewBtn = root.querySelector("#btnViewMode");
    this.buildBtn = root.querySelector("#btnBuild");
    this.demolishBtn = root.querySelector("#btnDemolish");
    this.interactBtn = root.querySelector("#btnInteract");
    this.buildPanelEl = root.querySelector("#buildPanel");
    this.hotbarEl = root.querySelector("#hotbar");
    this.toolBtns = Array.from(root.querySelectorAll("#buildPanel [data-tool]"));
    this.slotBtns = [];
    this._toastTimer = 0;
  }

  /** 用 GET /api/world 的真实响应渲染情侣信息条。 */
  setCoupleInfo(data) {
    if (!this.coupleEl) return;
    if (!data || data.state === "guest") {
      this.coupleEl.innerHTML =
        `${avatarHtml(null, "🌙")}<div class="couple-meta"><b>游客试玩</b>` +
        `<small>未登录 · 本地测试世界</small></div>`;
      return;
    }
    const me = data.home ? data.home.me : data.user;
    if (data.state !== "bound" || !data.home) {
      this.coupleEl.innerHTML =
        `${avatarHtml(me, "🌙")}<div class="couple-meta"><b>${esc(me ? me.nickName : "我")}</b>` +
        `<small>尚未绑定伴侣 · 世界可单人试玩</small></div>`;
      return;
    }
    const partner = data.home.partner;
    this.coupleEl.innerHTML =
      `${avatarHtml(me, "🌙")}${avatarHtml(partner, "⭐")}` +
      `<div class="couple-meta"><b>${esc(me.nickName)} ♥ ${esc(partner ? partner.nickName : "伴侣")}</b>` +
      `<small>${esc(data.home.daysLabel)} ${data.home.days} 天 · 对方状态未接入（多人阶段）</small></div>`;
  }

  setModeLabel(text) {
    if (this.modeEl) this.modeEl.textContent = text;
  }

  /**
   * 操作状态机（NORMAL / BUILD / DEMOLISH / INTERACT / UI_MODAL）的
   * HUD 反馈：三态互斥，建造与拆除按钮的选中态互斥，遮罩态下两者都熄灭。
   *
   * 20.3B-02 修复：这里只更新**与模式有关**的部分（徽标 + 右侧三个
   * 动作按钮高亮）。此前它转调 setOperationState({mode})，而后者会
   * 把缺失的 tool 兜底成 "place"，于是在 op-state（工具=remove）之后
   * 跟发的 op-mode 事件又把工具栏高亮改回「放置」—— 这正是
   * 「右侧显示拆除、工具栏却亮着放置」不同步的根因。
   */
  setOpMode(mode) {
    this._applyModeHighlight(mode || "normal");
  }

  /** 模式高亮（徽标文案 + 右侧动作按钮互斥高亮）。 */
  _applyModeHighlight(mode) {
    const label = {
      normal: "探索",
      build: "建造模式",
      demolish: "拆除模式",
      interact: "交互模式",
      "ui-modal": "面板打开"
    }[mode] || "探索";
    if (this.opModeEl) this.opModeEl.textContent = label;
    // 右侧动作按钮：模式互斥（建造 / 拆除 / 交互 只有一个亮）
    if (this.buildBtn) this.buildBtn.classList.toggle("on", mode === "build");
    if (this.demolishBtn) this.demolishBtn.classList.toggle("on", mode === "demolish");
    if (this.interactBtn) this.interactBtn.classList.toggle("on", mode === "interact");
  }

  /**
   * 20.3B-02：**唯一操作状态的应用点**。
   * 引擎广播的 op-state 是唯一状态源，HUD 只负责把状态画出来 ——
   * 右侧动作按钮、建造面板里的工具按钮、快捷栏选中方块、建造面板可见性
   * 全部由这一份状态推导，UI 侧不再自行 toggle（那正是「建造与拆除
   * 同时高亮」「界面显示建造模式却报不在拆除模式」的根因）。
   *
   * @param {{mode?:string, tool?:string, buildEnabled?:boolean,
   *          blockId?:number, viewMode?:string}} state
   */
  setOperationState(state = {}) {
    const mode = state.mode || "normal";
    const tool = state.tool || "place";
    const buildEnabled = state.buildEnabled !== undefined
      ? !!state.buildEnabled
      : (mode === "build" || mode === "demolish");
    const label = {
      normal: "探索",
      build: "建造模式",
      demolish: "拆除模式",
      interact: "交互模式",
      "ui-modal": "面板打开"
    }[mode] || "探索";
    if (this.opModeEl) this.opModeEl.textContent = label;
    // 右侧动作按钮：模式互斥（建造 / 拆除 / 交互 只有一个亮）
    if (this.buildBtn) this.buildBtn.classList.toggle("on", mode === "build");
    if (this.demolishBtn) this.demolishBtn.classList.toggle("on", mode === "demolish");
    if (this.interactBtn) this.interactBtn.classList.toggle("on", mode === "interact");
    // 建造面板里的工具按钮：跟随 tool（拆除模式只亮「拆除」）
    for (const b of this.toolBtns) {
      b.classList.toggle("on", buildEnabled && b.dataset.tool === tool);
    }
    // 快捷栏：当前选中的方块
    if (state.blockId !== undefined && state.blockId !== null) {
      for (const s of this.slotBtns) {
        s.classList.toggle("on", Number(s.dataset.blockId) === Number(state.blockId));
      }
    }
    // 建造面板可见性（建造 / 拆除时显示）
    if (this.buildPanelEl) this.buildPanelEl.hidden = !buildEnabled;
    if (this.hotbarEl) this.hotbarEl.style.opacity = buildEnabled ? "1" : ".72";
    return { mode, tool, buildEnabled };
  }

  /** 快捷栏建成之后登记按钮引用（供 setOperationState 高亮选中方块）。 */
  registerSlots(slots) {
    this.slotBtns = Array.from(slots || []);
  }

  /** 视角（第一 / 第三人称）切换反馈：按钮文案随状态改变，并同步准星显隐。 */
  setViewMode(viewMode) {
    const first = viewMode === "first";
    if (this.viewBtn) this.viewBtn.textContent = first ? "第三人称" : "第一人称";
    this.setCrosshair(first);
  }

  /** 第一人称时显示屏幕中心准星（辅助选取方块）。 */
  setCrosshair(visible) {
    if (this.crosshairEl) this.crosshairEl.classList.toggle("on", !!visible);
  }

  toast(text, kind = "info", ms = 2600) {
    if (!this.toastEl) return;
    this.toastEl.textContent = text;
    this.toastEl.dataset.kind = kind;
    this.toastEl.classList.add("show");
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => this.toastEl.classList.remove("show"), ms);
  }

  dispose() {
    clearTimeout(this._toastTimer);
  }
}

export function createHud(root) { return new GameHud(root); }
