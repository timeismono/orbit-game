// ORBIT 3.0 · 20.4B 生产游客模式浏览器核验（**只读，不写生产库**）
//
// 用途：在生产站点以**游客**（未登录）身份开真实浏览器，核验 8 项：
//   provider=local / netState=guest / saveState=idle / HUD 世界状态位 /
//   **游客模式完全不建立 WebSocket**（注入 WebSocket 构造器计数，必须为 0）/
//   情侣状态条在游客下不出现 / 渲染正常（fps>0）/ 真实鼠标点击放置成功（仅本地内存）/
//   零 console error。
//
// 为什么必须在生产做：20.4B 新增了实时通道，必须证明**游客模式不会被联网**，
// 且不会因为联机改造而破坏既有游客建造路径。
//
// 游客放置只落本地内存（LocalWorldProvider 不假装服务端权威）→ 不写生产 D1。
//
// 复现：
//   node test\engine3d-204b-prod-guest.mjs
// 退出码：0 = 全部通过；1 = 有失败项。
import { launchBrowser } from "./support/orbit3-test-env.mjs";

const BASE = process.env.ORBIT_BASE || "https://tiantianhuzhu.top";
const SHOT = "stage20.4b/screenshots/09-production-guest-204b.png";

const browser = await launchBrowser({ headless: true });
const results = [];
function rec(name, ok, detail) {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? " :: " + detail : ""}`);
}

try {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } });
  // 记录 WebSocket 尝试次数：游客模式**必须一次都不建立**（20.4B 硬要求）
  await ctx.addInitScript(() => {
    window.__wsAttempts = [];
    const Native = window.WebSocket;
    window.WebSocket = function (url, protocols) {
      window.__wsAttempts.push(String(url));
      return new Native(url, protocols);
    };
    window.WebSocket.prototype = Native.prototype;
    Object.assign(window.WebSocket, Native);
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });

  await page.goto(BASE + "/world", { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForSelector("#enterBtn", { timeout: 30000 });
  await page.click("#enterBtn");
  await page.waitForFunction(() => !!window.__orbit3d, null, { timeout: 40000 });
  await page.waitForTimeout(3000);

  const snap = await page.evaluate(() => {
    const e = window.__orbit3d;
    const net = document.querySelector("#netState");
    const op = document.querySelector("#hudOpMode");
    const partner = document.querySelector("#partnerStatus");
    const partnerStyle = partner ? getComputedStyle(partner) : null;
    return {
      providerKind: e.provider?.kind ?? null,
      isAuthoritative: e.provider?.isAuthoritative?.() ?? null,
      netState: e.provider?.netState ?? null,
      saveState: e.provider?.saveState ?? null,
      hudNet: net ? net.textContent.trim() : null,
      hudOp: op ? op.textContent.trim() : null,
      partnerPresent: !!partner,
      partnerVisible: !!partner && !!partnerStyle && partnerStyle.display !== "none" && partnerStyle.visibility !== "hidden",
      partnerText: partner ? partner.textContent.trim() : null,
      multiplayerPresent: !!e.multiplayer,
      fps: e.stats?.fps ?? null,
      p95: e.stats?.frameMsP95 ?? null,
      chunks: e.stats?.chunks ?? null,
      wsAttempts: window.__wsAttempts || []
    };
  });
  rec("游客模式 provider=local（不假装服务端权威）", snap.providerKind === "local", `provider=${snap.providerKind} authoritative=${snap.isAuthoritative}`);
  rec("游客模式 netState=guest / saveState=idle",
    snap.netState === "guest" && snap.saveState === "idle", `net=${snap.netState} save=${snap.saveState}`);
  rec("HUD #netState 显示「游客试玩」", /游客试玩/.test(snap.hudNet || ""), `text=${snap.hudNet}`);
  rec("HUD #hudOpMode 存在", !!snap.hudOp, `text=${snap.hudOp}`);
  rec("游客模式完全不建立 WebSocket（20.4B 硬要求）", snap.wsAttempts.length === 0,
    `wsAttempts=${JSON.stringify(snap.wsAttempts)}`);
  rec("游客模式无联机会话对象", !snap.multiplayerPresent, `multiplayer=${snap.multiplayerPresent}`);
  rec("情侣状态条在游客下不显示", !snap.partnerVisible, `present=${snap.partnerPresent} visible=${snap.partnerVisible} text=${snap.partnerText}`);
  rec("渲染仍正常（fps>0）", snap.fps > 0, `fps=${snap.fps} p95=${snap.p95} chunks=${snap.chunks}`);

  // 游客本地建造（只落本地内存，不写生产 D1）
  const target = await page.evaluate(() => {
    const e = window.__orbit3d;
    const p = e.character.position;
    const bx = Math.floor(p.x), bz = Math.floor(p.z);
    for (let dx = 1; dx <= 4; dx += 1) {
      for (const dz of [0, 1, -1]) {
        const x2 = bx + dx, z2 = bz + dz;
        let top = -1;
        for (let yy = 0; yy < 16; yy += 1) if (e.world.get(x2, yy, z2)) top = yy;
        if (top < 0) continue;
        if (e.world.get(x2, top + 1, z2) !== 0) continue;
        return { x: x2, z: z2, cell: { x: x2, y: top + 1, z: z2 } };
      }
    }
    return null;
  });
  if (!target) {
    rec("游客本地放置成功（世界格 0 -> 6）", false, "no placeable cell");
  } else {
    await page.click("#btnBuild");
    await page.waitForTimeout(500);
    const mode = await page.evaluate(() => {
      const e = window.__orbit3d;
      return { opMode: e.debugSnapshot?.().opMode ?? null, tool: e.build?.tool ?? null, blockId: e.build?.blockId ?? null };
    });
    await page.evaluate(({ x, z }) => {
      const cc = window.__orbit3d.cameraController;
      cc.setMode("free");
      cc.freePos.set(x + 0.5, 24, z + 0.5);
      cc.freeYaw = 0;
      cc.freePitch = -Math.PI / 2;
    }, { x: target.x, z: target.z });
    await page.waitForTimeout(500);
    const rect = await page.evaluate(() => {
      const r = document.getElementById("stage").getBoundingClientRect();
      return { cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
    });
    await page.mouse.click(rect.cx, rect.cy);
    await page.waitForTimeout(900);
    const after = await page.evaluate((cell) => {
      const e = window.__orbit3d;
      return { v: e.world.get(cell.x, cell.y, cell.z), err: e.build?.lastError ?? null };
    }, target.cell);
    rec("游客本地放置成功（世界格 0 -> 6）", after.v === 6, JSON.stringify({ cell: target.cell, mode, ...after }));
  }

  rec("生产控制台零 error", errors.length === 0, errors.slice(0, 3).join(" | "));

  await page.screenshot({ path: SHOT });
  await ctx.close();
} finally {
  await browser.close();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n=== 20.4B 生产游客模式核验 ${results.length - failed.length}/${results.length} 通过 ===`);
console.log(`证据截图：${SHOT}`);
if (failed.length) process.exit(1);
