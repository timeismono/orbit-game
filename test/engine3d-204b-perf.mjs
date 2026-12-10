// ============================================================
// ORBIT 3.0 · 第 20.4B 阶段 · 双客户端实时联机性能采样
// ------------------------------------------------------------
// 运行：node test\engine3d-204b-perf.mjs
//   可选环境变量：
//     ORBIT_TEST_BASE      测试服务（默认 http://127.0.0.1:8788）
//     ORBIT_204B_PERF_SECS 采样时长（秒，默认 60）
//     ORBIT_204B_HEADLESS  0 = 有头浏览器（默认无头）
//
// 测什么（只读采样，不写业务数据）：
//   1. 双客户端连上 /api/world/ws 后的渲染开销（FPS / 帧时 / P95 /
//      DrawCall / 三角面 / 区块数 / JS 堆）；
//   2. WebSocket 侧的 RTT、收发条数与字节数、插值缓冲长度、
//      权威纠正误差；
//   3. 移动状态上行频率（走动 vs 静止）。
//
// 诚实边界：浏览器模拟（系统 Edge，非真机），软渲染；
//          真机帧率/内存/触控仍需 20.4B 的真机清单实测。
// ============================================================
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  TEST_BASE,
  REPO_ROOT,
  createFreshCouple,
  sessionCookieValue,
  loadPlaywright,
  launchBrowser,
} from "./support/orbit3-test-env.mjs";

const SECS = Number(process.env.ORBIT_204B_PERF_SECS || 60);
const HEADLESS = process.env.ORBIT_204B_HEADLESS !== "0";
const OUT_DIR = join(REPO_ROOT, "stage20.4b", "logs");
const SHOT_DIR = join(REPO_ROOT, "stage20.4b", "screenshots");
mkdirSync(OUT_DIR, { recursive: true });
mkdirSync(SHOT_DIR, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitFor(fn, timeoutMs = 40000, label = "condition") {
  const t0 = Date.now();
  for (;;) {
    const v = await fn().catch(() => null);
    if (v) return v;
    if (Date.now() - t0 > timeoutMs) throw new Error(`timeout waiting for ${label}`);
    await sleep(300);
  }
}

function statsOf(page) {
  return page.evaluate(() => {
    const e = window.__orbit3d;
    const s = (e && e.stats) || {};
    const mp = e && e.multiplayer;
    const st = mp && mp.stats ? mp.stats : {};
    return {
      fps: s.fps ?? null,
      frameMs: s.frameMs ?? null,
      frameMsP95: s.frameMsP95 ?? null,
      drawCalls: s.drawCalls ?? null,
      triangles: s.triangles ?? null,
      chunks: s.chunks ?? null,
      heapMB: s.heapMB ?? null,
      chunkRebuildMs: s.chunkRebuildMs ?? null,
      chunkRebuilds: s.chunkRebuilds ?? null,
      pendingOps: s.pendingOps ?? null,
      worldRevision: s.worldRevision ?? null,
      multiplayerState: mp ? mp.state : null,
      netRttMs: st.rttMs ?? null,
      sentMessages: st.sentMessages ?? null,
      receivedMessages: st.receivedMessages ?? null,
      sentBytes: st.sentBytes ?? null,
      receivedBytes: st.receivedBytes ?? null,
      interpolationBufferLength: st.interpolationBufferLength ?? null,
      lastCorrectionError: st.lastCorrectionError ?? null,
      stateUploadHz: st.stateUploadHz ?? null,
      idleStateUploadHz: st.idleStateUploadHz ?? null,
      onlinePlayers: st.onlinePlayers ?? null,
      remoteEntities: e && e._remoteEntities ? e._remoteEntities.size : null,
      partnerText: (document.querySelector("#partnerStatus") || {}).textContent || ""
    };
  });
}

const pair = await createFreshCouple({ base: TEST_BASE });
console.log("[perf] couple =", pair.coupleId);
const sids = pair.members.map((c) => sessionCookieValue(c));

const playwright = await loadPlaywright();
const browser = await launchBrowser({ headless: HEADLESS, channel: "msedge" });

async function open(sid) {
  const ctx = await browser.newContext({ viewport: { width: 932, height: 430 } });
  await ctx.addCookies([{ name: "wm_sid", value: sid, domain: "127.0.0.1", path: "/" }]);
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String((e && e.message) || e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
  await page.goto(`${TEST_BASE}/world`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#enterBtn", { timeout: 20000 });
  await page.click("#enterBtn");
  await page.waitForFunction(() => !!window.__orbit3d, null, { timeout: 40000 });
  return { page, errors };
}

const a = await open(sids[0]);
const b = await open(sids[1]);
await waitFor(async () => (await statsOf(a.page)).multiplayerState === "online", 40000, "A online");
await waitFor(async () => (await statsOf(b.page)).multiplayerState === "online", 40000, "B online");
console.log("[perf] both online");

// 走动 12 秒（键盘 W），然后静止 8 秒，采样 uplink 频率差异
const t0 = Date.now();
await a.page.keyboard.down("w");
await sleep(12000);
await a.page.keyboard.up("w");
await sleep(8000);
const moving = await statsOf(a.page);
const other = await statsOf(b.page);
await sleep(Math.max(0, SECS * 1000 - (Date.now() - t0)));
const finalA = await statsOf(a.page);
const finalB = await statsOf(b.page);

await a.page.screenshot({ path: join(SHOT_DIR, "204b-perf-a1.png") });
await b.page.screenshot({ path: join(SHOT_DIR, "204b-perf-a2.png") });

const out = {
  sampledAt: new Date().toISOString(),
  base: TEST_BASE,
  durationSecs: SECS,
  browser: "system Edge (channel msedge), headless=" + HEADLESS,
  note: "浏览器模拟 / 软渲染 / 非真机；每客户端 1 个本地角色 + 1 个远端角色 + 1 只共享宠物实体",
  coupleId: pair.coupleId,
  afterMove: { a1: moving, a2: other },
  final: { a1: finalA, a2: finalB },
  errors: { a1: a.errors, a2: b.errors }
};
const file = join(OUT_DIR, `204b-perf-${Date.now()}.json`);
writeFileSync(file, JSON.stringify(out, null, 2), "utf8");
console.log("[perf] a1:", JSON.stringify(finalA));
console.log("[perf] a2:", JSON.stringify(finalB));
console.log("[perf] errors:", finalA ? a.errors.length : 0, b.errors.length);
console.log("[perf] written:", file);
await browser.close();
