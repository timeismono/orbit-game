// ============================================================
// ORBIT 3.0 · engine/debug —— Debug 模块：性能监控面板
// 显示 FPS / 帧时（JS 侧）/ DrawCall / 三角面 / 几何与纹理数 /
// 区块数 / JS 堆（可得时）/ 角色坐标与状态 / 镜头模式 / 画质。
// 数据来自 Engine.stats 与 debugSnapshot，不估算、不造数；
// 浏览器不提供的数据（如 performance.memory 缺失）显示 —。
// ============================================================

export function createDebugPanel(root) {
  const el = document.createElement("div");
  el.className = "dbg-panel";
  el.hidden = true;
  root.appendChild(el);
  let visible = false;
  return {
    el,
    toggle() {
      visible = !visible;
      el.hidden = !visible;
      return visible;
    },
    get visible() { return visible; },
    update(snapshot) {
      if (!visible || !snapshot) return;
      const s = snapshot.stats || {};
      const c = snapshot.character || {};
      const f = (v, d = 1) => (v === null || v === undefined ? "—" : Number(v).toFixed(d));
      // 20.4A §17：网络往返 / 待确认命令 / 最近失败原因 / 区块重建耗时
      const rtt = s.netRttMs === null || s.netRttMs === undefined ? "—" : `${f(s.netRttMs)}ms`;
      const fail = s.lastFailure
        ? `${s.lastFailure.code} ${s.lastFailure.message || ""}`.trim() : "无";
      el.innerHTML =
        `<b>DEBUG · 性能</b>` +
        `<span>FPS ${s.fps ?? "—"} · 帧时 ${f(s.frameMs)}ms · P95 ${f(s.frameMsP95)}ms</span>` +
        `<span>DrawCall ${s.drawCalls ?? "—"} · 三角面 ${s.triangles ?? "—"}</span>` +
        `<span>几何 ${s.geometries ?? "—"} · 纹理 ${s.textures ?? "—"} · 区块 ${s.chunks ?? "—"}</span>` +
        `<span>区块重建 ${f(s.chunkRebuildMs)}ms（${s.chunkRebuilds ?? 0} 次）</span>` +
        `<span>网络往返 ${rtt} · 待确认命令 ${s.pendingOps ?? 0}</span>` +
        `<span>最近失败：${fail}</span>` +
        `<span>JS 堆 ${s.heapMB === null || s.heapMB === undefined ? "—" : s.heapMB + "MB"} · 画质 ${snapshot.quality}</span>` +
        `<span>实体 ${snapshot.entityCount ?? "—"} · 骨骼动画 ${snapshot.activeAnimations ?? "—"} · 法线 ${snapshot.material ? snapshot.material.normalStrength : "—"}</span>` +
        `<span>角色 ${f(c.x)}, ${f(c.y)}, ${f(c.z)} · ${snapshot.cameraMode} · ` +
        `${c.onGround ? "接地" : "空中"}${c.inWater ? " · 水面" : ""}</span>` +
        `<span>资产 ${snapshot.characterAssetId || "—"}${snapshot.contextLost ? " · 上下文丢失" : ""}</span>` +
        `<span>${(snapshot.entities || []).map((e) => `${e.slot}:${e.animState || "—"}${e.fallback ? "(降级占位)" : ""}`).join(" · ")}${snapshot.pet ? ` · 猫行为:${snapshot.pet.state}` : ""}</span>`;
    },
    dispose() { el.remove(); }
  };
}
