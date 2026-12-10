/**
 * 20.4B-3c/3d 收尾自测：双客户端「权威纠正误差 + HUD 伙伴距离」专项。
 *
 * 目标（lead 要求贴数据）：
 *   - 两端 stats.lastCorrectionError（远端实体与权威位置的纠正误差）
 *   - 两端 HUD #partnerStatus 的文本（昵称 / 在线 / 同世界 / 距离）
 *   - 远端玩家移动后，HUD 距离是否**跟着刷新**（节流发布是否生效）
 *
 * 独立实例：端口 8791 + 独立 persist 目录 → 不与别人的 8788 测试互相干扰。
 * 用法：node stage20.4b\_check-correction.mjs
 */
import { rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import {
  REPO_ROOT,
  applySchema,
  startDevServer,
  waitForServer,
  setupCouples,
  launchBrowser,
  openDualContexts,
  sleep
} from "./support/orbit3-test-env.mjs";

const PORT = Number(process.env.ORBIT_CHECK_PORT || 8791);
const PERSIST = process.env.ORBIT_CHECK_PERSIST || "C:\\Temp\\orbit-state-corr";
const BASE = `http://127.0.0.1:${PORT}`;

function log(...args) {
  console.log("[check-corr]", ...args);
}

async function readSide(page) {
  return page.evaluate(() => {
    const engine = window.__orbit3d;
    const snap = engine && engine.debugSnapshot ? engine.debugSnapshot() : {};
    const remotes = engine && engine.multiplayer && engine.multiplayer.remotePlayers
      ? Array.from(engine.multiplayer.remotePlayers.values()).map((p) => ({
        userId: p.userId || null,
        playerId: p.playerId || null,
        pos: p.renderPosition || p.position || null,
        correction: typeof p.lastCorrectionError === "number" ? Number(p.lastCorrectionError.toFixed(3)) : null,
        movement: p.movementState || null
      }))
      : [];
    const hudEl = document.querySelector("#partnerStatus");
    const netEl = document.querySelector("#netState");
    return {
      state: engine && engine.multiplayer ? engine.multiplayer.state : null,
      isOnline: Boolean(engine && engine.multiplayer && engine.multiplayer.isOnline),
      worldId: snap.worldId || null,
      rttMs: engine && engine.stats ? engine.stats.rttMs : null,
      statsCorrection: engine && engine.stats && typeof engine.stats.lastCorrectionError === "number"
        ? Number(engine.stats.lastCorrectionError.toFixed(3))
        : null,
      multiplayer: snap.multiplayer || null,
      remotes,
      hud: hudEl ? hudEl.textContent : null,
      net: netEl ? netEl.textContent : null
    };
  });
}

let server = null;
let browser = null;
try {
  rmSync(PERSIST, { recursive: true, force: true });
  const schema = applySchema(PERSIST);
  log("schema:", schema.map((s) => `${s.file}:${s.ok ? "ok" : "FAIL"}`).join(" "));
  server = startDevServer({ port: PORT, persistDir: PERSIST, cwd: REPO_ROOT });
  await waitForServer(BASE, { timeoutMs: 90000, intervalMs: 500 });
  log(`dev server on ${BASE} (pid ${server.pid})`);

  const setup = await setupCouples({ base: BASE, stamp: Date.now().toString(36), count: 1, forceNew: true });
  const couple = setup.couples[0];
  log("coupleId:", couple.coupleId, "reused:", couple.reused);

  browser = await launchBrowser({ headless: true });
  const { contextA, contextB } = await openDualContexts(browser, couple.members[0], couple.members[1]);
  const pageA = await contextA.newPage();
  const pageB = await contextB.newPage();
  const errors = [];
  pageA.on("pageerror", (e) => errors.push("A:" + String(e && e.message)));
  pageB.on("pageerror", (e) => errors.push("B:" + String(e && e.message)));

  async function enter(page) {
    await page.goto(`${BASE}/world`, { waitUntil: "load" });
    await page.waitForSelector("#enterBtn", { timeout: 30000 });
    await page.click("#enterBtn");
    await page.waitForFunction(() => Boolean(window.__orbit3d), null, { timeout: 60000 });
  }
  await enter(pageA);
  await enter(pageB);
  const online = (page) => page.waitForFunction(
    () => Boolean(window.__orbit3d && window.__orbit3d.multiplayer && window.__orbit3d.multiplayer.isOnline),
    null,
    { timeout: 45000 }
  );
  await Promise.all([online(pageA), online(pageB)]);
  log("两端已 online");
  await sleep(3000);

  const before = { A: await readSide(pageA), B: await readSide(pageB) };
  log("--- 初始 ---");
  log("A:", JSON.stringify(before.A));
  log("B:", JSON.stringify(before.B));

  // A 走一段路 → B 侧的 HUD 距离必须跟着变（节流发布）
  await pageA.bringToFront();
  await pageA.keyboard.down("w");
  await sleep(1800);
  await pageA.keyboard.up("w");
  await sleep(2500);

  const after = { A: await readSide(pageA), B: await readSide(pageB) };
  log("--- A 移动后 ---");
  log("A:", JSON.stringify(after.A));
  log("B:", JSON.stringify(after.B));

  const distOf = (side) => {
    const m = /([0-9.]+)m/.exec(side.hud || "");
    return m ? Number(m[1]) : null;
  };
  const beforeB = distOf(before.B);
  const afterB = distOf(after.B);
  log(`B 侧 HUD 距离：${beforeB} → ${afterB}`);
  log(`A 侧纠正误差：${before.A.statsCorrection} → ${after.A.statsCorrection}`);
  log(`B 侧纠正误差：${before.B.statsCorrection} → ${after.B.statsCorrection}`);
  log(`远端实体数：A=${before.A.multiplayer && before.A.multiplayer.remoteEntities} / B=${before.B.multiplayer && before.B.multiplayer.remoteEntities}`);
  log(`房间人数：A=${before.A.multiplayer && before.A.multiplayer.players} / B=${before.B.multiplayer && before.B.multiplayer.players}`);
  if (errors.length) log("页面错误:", errors.slice(0, 6).join(" | "));
} catch (error) {
  console.error("[check-corr] 失败:", error && error.stack ? error.stack : error);
  process.exitCode = 1;
} finally {
  if (browser) {
    try { await browser.close(); } catch { /* 忽略 */ }
  }
  if (server && server.pid) {
    try {
      spawnSync("taskkill", ["/PID", String(server.pid), "/T", "/F"], { encoding: "utf8" });
    } catch { /* 忽略 */ }
  }
}
