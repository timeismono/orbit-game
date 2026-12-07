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
