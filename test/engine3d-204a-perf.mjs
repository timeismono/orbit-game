// 20.4A 性能采样（游客本地 + 情侣共享世界）：
// 帧率 / 帧时间 / P95 / draw call / 区块重建 / 网络往返 / 世界重载耗时。
// 复现：先起独立测试库（8788，C:\Temp\orbit-state-test，LOCAL_AUTH=1），
//      再 ORBIT_TEST_BASE=http://127.0.0.1:8788 node test\engine3d-204a-perf.mjs
// 结果见 stage20.4a/PERFORMANCE-REPORT-204A.md。
import {
  ensureUser, bindCouple, sessionCookieValue, loadPlaywright, launchBrowser
} from "./support/orbit3-test-env.mjs";

const BASE = process.env.ORBIT_TEST_BASE || "http://127.0.0.1:8788";
const stamp = Date.now().toString(36);
const out = { base: BASE, at: new Date().toISOString() };

const a1 = await ensureUser(BASE, "perf1", stamp, "PerfA1");
const a2 = await ensureUser(BASE, "perf2", stamp, "PerfA2");
const couple = await bindCouple(a1.client, a2.client);
out.coupleId = couple.coupleId;

const playwright = await loadPlaywright();
const browser = await launchBrowser({ headless: true });

async function open(ctxClient) {
  const ctx = await browser.newContext({ viewport: { width: 932, height: 430 } });
  if (ctxClient) {
    const sid = sessionCookieValue(ctxClient);
    await ctx.addCookies([{ name: "wm_sid", value: sid, domain: "127.0.0.1", path: "/" }]);
  }
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e && e.message)));
  page.on("console", (m) => { if (m.type() === "error") errors.push("console:" + m.text()); });
  const t0 = Date.now();
  await page.goto(`${BASE}/world`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1200);
  if (await page.locator("#enterBtn").count()) await page.click("#enterBtn");
  await page.waitForFunction(() => window.__orbit3d, null, { timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(5000);
  return { page, ctx, errors, bootMs: Date.now() - t0 };
}

const A = await open(a1.client);
out.couple = await A.page.evaluate(() => {
  const e = window.__orbit3d;
  return {
    kind: e.provider.kind,
    worldId: e.provider.worldId,
    net: e.provider.netState,
    stats: { ...e.stats },
    build: {
      chunkRebuilds: e.build.chunkRebuilds,
      lastChunkRebuildMs: e.build.lastChunkRebuildMs
    }
  };
});

// 单次放置往返延迟（服务端权威：提交 → 确认 → 落地）
out.placeRtt = await A.page.evaluate(async () => {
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
      const cell = { x: x2, y: top + 1, z: z2 };
      const t0 = performance.now();
      const res = await e._submitPlace({ cell, face: { x: 0, y: 1, z: 0 }, blockId: 6 });
      const t1 = performance.now();
      return { cell, ok: !!(res && res.ok !== false), ms: Math.round(t1 - t0) };
    }
  }
  return { skipped: true };
});

// 连续 20 次放置 → 平均往返
out.placeRttAvg = await A.page.evaluate(async () => {
  const e = window.__orbit3d;
  const p = e.character.position;
  const bx = Math.floor(p.x), bz = Math.floor(p.z);
  const cells = [];
  for (let dx = 1; dx <= 4 && cells.length < 20; dx += 1) {
    for (const dz of [0, 1, -1, -2, 2]) {
      if (cells.length >= 20) break;
      const x2 = bx + dx, z2 = bz + dz;
      let top = -1;
      for (let yy = 0; yy < 16; yy += 1) if (e.world.get(x2, yy, z2)) top = yy;
      if (top < 0) continue;
      const cell = { x: x2, y: top + 1, z: z2 };
      if (e.world.get(cell.x, cell.y, cell.z) !== 0) continue;
      cells.push(cell);
    }
  }
  const samples = [];
  let okCount = 0;
  for (const cell of cells) {
    const t0 = performance.now();
    const res = await e._submitPlace({ cell, face: { x: 0, y: 1, z: 0 }, blockId: 6 });
    const t1 = performance.now();
    if (res && res.ok !== false) { okCount += 1; samples.push(t1 - t0); }
    await new Promise((r) => setTimeout(r, 60));
  }
  samples.sort((a, b) => a - b);
  const avg = samples.length ? samples.reduce((a, b) => a + b, 0) / samples.length : null;
  const p95 = samples.length ? samples[Math.min(samples.length - 1, Math.floor(samples.length * 0.95))] : null;
  return { attempts: cells.length, okCount, avgMs: avg ? Math.round(avg * 10) / 10 : null, p95Ms: p95 ? Math.round(p95 * 10) / 10 : null };
});

// 位置上报往返
out.positionRtt = await A.page.evaluate(async () => {
  const e = window.__orbit3d;
  const p = e.character.position;
  const t0 = performance.now();
  const res = await e.provider.reportPosition({ x: p.x, y: p.y, z: p.z });
  return { ms: Math.round(performance.now() - t0), ok: !!(res && res.ok) };
});

// 世界重载耗时（拉取 + 应用区块）
out.reloadMs = await A.page.evaluate(async () => {
  const e = window.__orbit3d;
  const t0 = performance.now();
  const res = await e.provider.loadWorld();
  const t1 = performance.now();
  return { ok: !!(res && res.ok), ms: Math.round(t1 - t0), chunks: res && res.chunks ? res.chunks.length : 0 };
});

// 稳定 10s 采样
await A.page.waitForTimeout(10000);
out.coupleAfter = await A.page.evaluate(() => ({ ...window.__orbit3d.stats }));
out.errors = A.errors.slice(0, 10);

await A.page.screenshot({ path: "stage20.4a/screenshots/perf-couple-mode.png" });

// 游客模式
const G = await open(null);
await G.page.waitForTimeout(5000);
out.guest = await G.page.evaluate(() => ({ ...window.__orbit3d.stats }));
out.guestErrors = G.errors.slice(0, 10);

console.log(JSON.stringify(out, null, 1));
await browser.close();
