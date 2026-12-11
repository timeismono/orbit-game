// ============================================================
// ORBIT 3.0 · 第 20.4B 阶段 · 双客户端操作录像（交付证据）
// ------------------------------------------------------------
// 运行：node test\engine3d-204b-video.mjs
//   可选环境变量：
//     ORBIT_TEST_BASE     测试服务（默认 http://127.0.0.1:8788）
//     ORBIT_204B_HEADLESS 0 = 有头浏览器（默认无头）
//
// 产出（stage20.4b/videos/）：
//   204b-dual-a1.webm / 204b-dual-a2.webm  两台「设备」各一段录像
//   ../logs/204b-video-<ts>.json            逐条断言与观察记录
//
// 录像内容：双方进入同一个情侣世界 → A1 走动 → A2 走动 → A1 放置方块
//           → 两端互见、远端角色跟随移动、方块实时出现在对方世界里。
//
// 诚实边界：
//   · 浏览器模拟（系统 Edge / headless），**不是真机**；
//   · Chromium 同一浏览器实例里只有**前台页面**会产生画面帧，
//     所以脚本在每个阶段把对应页面 bringToFront，两段录像各记录
//     自己那一段的操作（这是浏览器限制，不是产品行为）；
//   · 只写独立测试库，不触碰生产。
// ============================================================
import { mkdirSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import {
  TEST_BASE,
  REPO_ROOT,
  createFreshCouple,
  sessionCookieValue,
  loadPlaywright,
  launchBrowser,
} from "./support/orbit3-test-env.mjs";

const HEADLESS = process.env.ORBIT_204B_HEADLESS !== "0";
const VIDEO_DIR = join(REPO_ROOT, "stage20.4b", "videos");
const LOG_DIR = join(REPO_ROOT, "stage20.4b", "logs");
const TMP_DIR = join(REPO_ROOT, "stage20.4b", "logs", "_video_tmp");
for (const dir of [VIDEO_DIR, LOG_DIR, TMP_DIR]) mkdirSync(dir, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log("[video]", ...a);

async function waitFor(fn, timeoutMs = 40000, label = "condition") {
  const t0 = Date.now();
  for (;;) {
    let v = null;
    try { v = await fn(); } catch { v = null; }
    if (v) return v;
    if (Date.now() - t0 > timeoutMs) throw new Error(`timeout waiting for ${label}`);
    await sleep(300);
  }
}

const observations = [];
function record(name, ok, detail) {
  observations.push({ name, ok: Boolean(ok), detail: detail || "" });
  log(`${ok ? "PASS" : "FAIL"} ${name}${ok || !detail ? "" : ` :: ${detail}`}`);
}

const probe = (page) => page.evaluate(() => {
  const e = window.__orbit3d;
  const mp = e && e.multiplayer;
  const remotes = e && e._remoteEntities
    ? Array.from(e._remoteEntities.values()).map((entry) => ({
      nickname: entry.player?.nickname || null,
      playerId: entry.player?.playerId || null,
      x: entry.player?.position?.x ?? null,
      y: entry.player?.position?.y ?? null,
      z: entry.player?.position?.z ?? null
    }))
    : [];
  return {
    state: mp ? mp.state : null,
    worldId: mp ? mp.worldId : null,
    actor: e && e.character && e.character.body ? {
      x: e.character.body.position?.x ?? null,
      y: e.character.body.position?.y ?? null,
      z: e.character.body.position?.z ?? null
    } : null,
    remoteCount: remotes.length,
    remotes,
    partnerText: (document.querySelector("#partnerStatus") || {}).textContent || "",
    netText: (document.querySelector("#netState") || {}).textContent || ""
  };
});

const pair = await createFreshCouple({ base: TEST_BASE });
log("couple =", pair.coupleId);
const sids = pair.members.map((m) => sessionCookieValue(m));

const browser = await launchBrowser({ headless: HEADLESS, channel: "msedge" });

async function openClient(sid, label) {
  const ctx = await browser.newContext({
    viewport: { width: 932, height: 430 },
    recordVideo: { dir: TMP_DIR, size: { width: 932, height: 430 } }
  });
  await ctx.addCookies([{ name: "wm_sid", value: sid, domain: "127.0.0.1", path: "/" }]);
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String((e && e.message) || e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
  // 测试服务可能被其它套件并发压测占用 → 导航给足超时并重试一次
  let navOk = false;
  for (let attempt = 0; attempt < 2 && !navOk; attempt += 1) {
    try {
      await page.goto(`${TEST_BASE}/world`, { waitUntil: "domcontentloaded", timeout: 60000 });
      navOk = true;
    } catch (err) {
      log(`[${label}] 导航失败（第 ${attempt + 1} 次）：${String((err && err.message) || err).slice(0, 120)}`);
      await sleep(3000);
    }
  }
  if (!navOk) throw new Error(`${label} 无法打开 ${TEST_BASE}/world`);
  await page.waitForSelector("#enterBtn", { timeout: 20000 });
  await page.click("#enterBtn");
  await page.waitForFunction(() => !!window.__orbit3d, null, { timeout: 40000 });
  return { ctx, page, errors, label };
}

const a1 = await openClient(sids[0], "A1");
const a2 = await openClient(sids[1], "A2");
log("both clients entered the world");

await waitFor(async () => (await probe(a1.page)).state === "online", 40000, "A1 online");
await waitFor(async () => (await probe(a2.page)).state === "online", 40000, "A2 online");
const pa = await probe(a1.page);
const pb = await probe(a2.page);
record("双方进入同一个世界", pa.worldId && pa.worldId === pb.worldId, `${pa.worldId} / ${pb.worldId}`);
record("双方各自看到 1 个远端角色", pa.remoteCount === 1 && pb.remoteCount === 1,
  `A1=${pa.remoteCount} A2=${pb.remoteCount}`);

// --- 阶段 1：A1 走动，A2 观察 ---------------------------------------
await a1.page.bringToFront();
await sleep(800);
const a2RemoteBefore = (await probe(a2.page)).remotes[0] || null;
await a1.page.keyboard.down("w");
await sleep(3500);
await a1.page.keyboard.up("w");
await sleep(1200);
const a2RemoteAfter = (await probe(a2.page)).remotes[0] || null;
const moved = a2RemoteBefore && a2RemoteAfter
  && (Math.abs((a2RemoteAfter.x ?? 0) - (a2RemoteBefore.x ?? 0)) > 0.2
    || Math.abs((a2RemoteAfter.z ?? 0) - (a2RemoteBefore.z ?? 0)) > 0.2);
record("A2 实时看到 A1 的位置变化", moved,
  `before=${JSON.stringify(a2RemoteBefore)} after=${JSON.stringify(a2RemoteAfter)}`);

// --- 阶段 2：A2 走动，A1 观察 ---------------------------------------
await a2.page.bringToFront();
await sleep(800);
const a1RemoteBefore = (await probe(a1.page)).remotes[0] || null;
await a2.page.keyboard.down("w");
await sleep(3500);
await a2.page.keyboard.up("w");
await sleep(1200);
const a1RemoteAfter = (await probe(a1.page)).remotes[0] || null;
const moved2 = a1RemoteBefore && a1RemoteAfter
  && (Math.abs((a1RemoteAfter.x ?? 0) - (a1RemoteBefore.x ?? 0)) > 0.2
    || Math.abs((a1RemoteAfter.z ?? 0) - (a1RemoteBefore.z ?? 0)) > 0.2);
record("A1 实时看到 A2 的位置变化", moved2,
  `before=${JSON.stringify(a1RemoteBefore)} after=${JSON.stringify(a1RemoteAfter)}`);

// --- 阶段 3：A1 在世界里放一块方块，A2 应当实时看到 ------------------
await a1.page.bringToFront();
await sleep(600);
const target = await a1.page.evaluate(() => {
  const e = window.__orbit3d;
  const origin = e.character && e.character.body ? e.character.body.position : null;
  if (!origin) return null;
  // 本地角色、伙伴 NPC、猫都占位 → 放在它们身上会被规则正确地拒绝（ACTOR_OCCUPIED）
  const snap = e.debugSnapshot ? e.debugSnapshot() : null;
  const others = (snap && snap.entities) || [];
  const ax = Math.round(origin.x);
  const az = Math.round(origin.z);
  for (let r = 1; r <= 3; r += 1) {
    for (const [dx, dz] of [[r, 0], [-r, 0], [0, r], [0, -r], [r, r], [-r, -r]]) {
      const x = ax + dx;
      const z = az + dz;
      let top = -1;
      for (let y = 0; y < 16; y += 1) if (e.world.get(x, y, z)) top = y;
      if (top < 0) continue;
      const cell = { x, y: top + 1, z };
      if (e.world.get(cell.x, cell.y, cell.z) !== 0) continue;
      const dist = Math.hypot(origin.x - (cell.x + 0.5), origin.z - (cell.z + 0.5));
      if (dist > 4.2) continue;
      const blocked = others.some((o) => Math.abs((o.x ?? 0) - (cell.x + 0.5)) < 1.0
        && Math.abs((o.z ?? 0) - (cell.z + 0.5)) < 1.0
        && Math.abs((o.y ?? 0) - cell.y) < 1.5);
      if (blocked) continue;
      return { ...cell, dist: Math.round(dist * 100) / 100 };
    }
  }
  return null;
});
record("找到可放置的目标格", !!target, JSON.stringify(target));

let placed = null;
if (target) {
  await a1.page.click("#btnBuild");
  await a1.page.waitForTimeout(400);
  await a1.page.evaluate(({ x, z }) => {
    const cc = window.__orbit3d.cameraController;
    cc.setMode("free");
    cc.freePos.set(x + 0.5, 24, z + 0.5);
    cc.freeYaw = 0;
    cc.freePitch = -Math.PI / 2;
  }, { x: target.x, z: target.z });
  await a1.page.waitForTimeout(400);
  const rect = await a1.page.evaluate(() => {
    const r = document.getElementById("stage").getBoundingClientRect();
    return { cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
  });
  await a1.page.mouse.click(rect.cx, rect.cy);
  // 服务端确认 + 广播回来需要时间 → 轮询等本地世界落地（最多 6 秒）
  let localValue = 0;
  for (let i = 0; i < 20 && !localValue; i += 1) {
    await a1.page.waitForTimeout(300);
    localValue = await a1.page.evaluate((cell) => window.__orbit3d.world.get(cell.x, cell.y, cell.z) || 0, target);
  }
  placed = await a1.page.evaluate((cell) => {
    const e = window.__orbit3d;
    return { value: e.world.get(cell.x, cell.y, cell.z), err: e.build?.lastError ?? null, pending: e.stats?.pendingOps ?? null };
  }, target);
  record("A1 放置方块成功（服务端确认后落地）", placed.value !== 0, JSON.stringify(placed));
} else {
  record("A1 放置方块成功（服务端确认后落地）", false, "no target cell");
}

// A2 侧应当实时看到该方块（对方页面读自己的本地世界副本）
await sleep(1200);
const seenByA2 = target
  ? await a2.page.evaluate((cell) => (window.__orbit3d.world.get(cell.x, cell.y, cell.z) || 0), target)
  : 0;
record("A2 实时看到 A1 放的方块", !!seenByA2, `cell=${JSON.stringify(target)} seen=${seenByA2}`);

await a1.page.screenshot({ path: join(VIDEO_DIR, "204b-video-a1.png") });
await a2.page.screenshot({ path: join(VIDEO_DIR, "204b-video-a2.png") });

const finalA = await probe(a1.page);
const finalB = await probe(a2.page);
record("两端零页面错误", a1.errors.length === 0 && a2.errors.length === 0,
  `A1=${a1.errors.slice(0, 3).join(" | ")} A2=${a2.errors.slice(0, 3).join(" | ")}`);

// --- 保存录像（关闭 context 后视频文件才落盘） -----------------------
const videos = [];
async function saveVideo(client, name) {
  const page = client.page;
  const video = page.video();
  await client.ctx.close();
  if (!video) return null;
  const path = join(VIDEO_DIR, name);
  await video.saveAs(path);
  videos.push(name);
  return path;
}
await saveVideo(a1, "204b-dual-a1.webm");
await saveVideo(a2, "204b-dual-a2.webm");
await browser.close();

const out = {
  recordedAt: new Date().toISOString(),
  base: TEST_BASE,
  browser: `system Edge (channel msedge), headless=${HEADLESS}`,
  coupleId: pair.coupleId,
  note: "浏览器模拟 / 非真机；两段录像各记录该客户端在前台时的操作段",
  observations,
  videos,
  final: { a1: finalA, a2: finalB },
  errors: { a1: a1.errors, a2: a2.errors }
};
const file = join(LOG_DIR, `204b-video-${Date.now()}.json`);
writeFileSync(file, JSON.stringify(out, null, 2), "utf8");
try { rmSync(TMP_DIR, { recursive: true, force: true }); } catch { /* 忽略 */ }
const failed = observations.filter((o) => !o.ok);
log(`observations: ${observations.length - failed.length}/${observations.length} ok`);
log("videos:", videos.join(", "));
log("written:", file);
if (failed.length) process.exitCode = 1;
