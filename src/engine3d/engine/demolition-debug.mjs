// ============================================================
// ORBIT 3.0 · engine/demolition-debug —— 拆除调试面板（20.3B-01）
// ------------------------------------------------------------
// 用途（用户要求第 6 节「增加开发调试面板」）：
//   仅在**开发模式**提供拆除相关的即时信息：
//     - 当前操作模式
//     - 射线命中对象
//     - 方块世界坐标
//     - 方块类型
//     - 当前距离与允许距离
//     - 拆除进度
//     - 方块保护状态（基岩等不可破坏方块）
//     - 拆除请求结果
//     - 最近一次失败原因
//
// 生产环境默认隐藏：面板**只在 URL 带 ?debug=1 时**才被挂载
// （见 client/game.mjs），正式站点不带该参数 → 面板根本不存在。
// 数据全部来自 Engine.demolitionDebug()，不造数、不估算。
// ============================================================

export function createDemolitionDebugPanel(root) {
  const el = document.createElement("div");
  el.className = "dbg-panel dbg-demolition";
  // 面板在 HUD 内 → 指针事件不参与世界手势（输入层按 [data-hud] 过滤）
  el.dataset.hud = "1";
  el.hidden = true;
  root.appendChild(el);
  let visible = false;

  const cellText = (c) => (c ? `${c.x}, ${c.y}, ${c.z}` : "—");

  return {
    el,
    /** 显示 / 隐藏（开发模式下由设置面板按钮或 URL 参数控制）。 */
    toggle(force = null) {
      visible = force === null ? !visible : !!force;
      el.hidden = !visible;
      return visible;
    },
    show() { return this.toggle(true); },
    hide() { return this.toggle(false); },
    get visible() { return visible; },

    /**
     * 更新面板内容。
     * @param {object} info Engine.demolitionDebug() 的返回值
     */
    update(info) {
      if (!info) return;
      if (!visible) { el.hidden = true; return; }
      el.hidden = false;
      const hit = info.lastHit;
      const cell = info.cell;
      const pct = Math.round((info.progress || 0) * 100);
      const req = info.lastRequest;
      const fail = info.lastFailure;
      el.innerHTML =
        `<b>DEBUG · 拆除</b>` +
        `<span>操作模式 ${info.opMode || "—"} · 视角 ${info.viewMode || "—"}</span>` +
        `<span>射线命中 ${hit ? cellText(hit.cell) : "—"}` +
        `${hit ? ` · ${hit.name || hit.blockId} · ${hit.distance}格` : ""}</span>` +
        `<span>目标 ${cell ? cellText(cell) : "—"}` +
        `${cell ? ` · ${info.blockName || info.blockId} · ${info.protected ? "受保护" : "可破坏"}` : ""}</span>` +
        `<span>距离 ${info.distance === null ? "—" : info.distance} / 允许 ${info.allowedDistance}` +
        `${info.inReach === null ? "" : (info.inReach ? " · 可达" : " · 超距")}</span>` +
        `<span>进度 ${pct}%` +
        `${info.required ? ` · ${(info.elapsed || 0).toFixed(2)}/${Number(info.required).toFixed(2)}s` : ""}</span>` +
        `<span>请求 ${req ? `${req.ok ? "成功" : "失败"} · ${req.code || "—"}` : "—"}</span>` +
        `<span>最近失败 ${fail ? `${fail.code || "—"} · ${fail.reason || ""}` : "—"}</span>`;
    },

    dispose() { el.remove(); }
  };
}

export default createDemolitionDebugPanel;
