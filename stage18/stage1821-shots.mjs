// 第 18.2.1 阶段验收截图脚本：真实登录 + 已绑定情侣、yard-2 本地服务。
// 产出 12 张编号截图 + 季节证据 2 张 + 操作证据日志（移动/跨桥/台阶/
// 拖拽缩放/进屋/双人同步）+ 默认视角场景覆盖率像素抽样。
//   node stage18/stage1821-shots.mjs
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
const require = createRequire("/home/hatch/workspace/tools/pw/package.json");
const { chromium } = require("playwright-core");

const base = "http://127.0.0.1:8787";
const outDir = "/home/hatch/workspace/orbit-game/stage18";
const WRANGLER = "/home/hatch/workspace/tools/wrangler4/node_modules/.bin/wrangler";
const password = "Orbit-s182-Key9";
const evidence = [];
function log(...args) { evidence.push(args.join(" ")); console.log(...args); }

function client() {
  const jar = new Map();
  async function call(path, body) {
    const headers = { cookie: [...jar].map(([k, v]) => k + "=" + v).join("; ") };
    if (body) headers["content-type"] = "application/json";
    const res = await fetch(base + path, { method: body ? "POST" : "GET", headers, body: body ? JSON.stringify(body) : undefined });
    const list = typeof res.headers.getSetCookie === "function" ? res.headers.getSetCookie() : [];
    for (const line of list) {
      const pair = line.split(";")[0];
      const cut = pair.indexOf("=");
      if (cut > 0) jar.set(pair.slice(0, cut).trim(), pair.slice(cut + 1).trim());
    }
    const text = await res.text();
    let data = {};
    try { data = text ? JSON.parse(text) : {}; } catch { data = {}; }
    return { status: res.status, data };
  }
  return { call, jar };
}
function sql(statement) {
  const file = "/tmp/orbit-1821-sql.sql";
  writeFileSync(file, statement);
  const out = execFileSync(WRANGLER, ["d1", "execute", "waimai-db", "--local", "--persist-to", "/tmp/orbit-state", "--file", file, "--json"], { cwd: "/home/hatch/workspace/orbit-game", encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  return JSON.parse(out)[0].results;
}

const a = client();
const b = client();
const regA = await a.call("/api/auth/register", { email: "orbit-182-shot-a@example.com", password, nickName: "星星" });
if (!regA.data.ok) await a.call("/api/auth/login", { email: "orbit-182-shot-a@example.com", password });
const regB = await b.call("/api/auth/register", { email: "orbit-182-shot-b@example.com", password, nickName: "月月" });
if (!regB.data.ok) await b.call("/api/auth/login", { email: "orbit-182-shot-b@example.com", password });
const who = await a.call("/api/world");
if (!who.data.home) {
  const invite = await a.call("/api/couple/invites", {});
  if (invite.data.invite) await b.call("/api/couple/accept", { code: invite.data.invite.code });
}
sql("UPDATE couple_builds SET dust = 999 WHERE dust < 999");
await a.call("/api/world/build");
sql("UPDATE couple_builds SET dust = 999 WHERE dust < 999");
log("couple ready:", who.data.home ? who.data.home.name : "(bound in a previous run)");
// 室内布置（与 18.2 截图同口径）：摆满家具供室内景截图；已摆的会被拒，忽略。
async function place(itemId, x, y) {
  const docNow = (await a.call("/api/world/build")).data;
  const res = await a.call("/api/world/build", { op: "place", revision: docNow.revision, itemId, mapId: "house-1", x, y, rot: 0 });
  log("place", itemId, res.status, res.data.ok ? "ok" : JSON.stringify(res.data).slice(0, 100));
}
{
  const doc = (await a.call("/api/world/build")).data;
  const placedIds = new Set((doc.placed || []).filter((p) => p.mapId === "house-1").map((p) => p.itemId));
  if (!placedIds.has("bed-soft")) await place("bed-soft", 1, 1);
  if (!placedIds.has("sofa-soft")) await place("sofa-soft", 4, 1);
  if (!placedIds.has("shelf-book")) await place("shelf-book", 6, 1);
  if (!placedIds.has("table-small")) await place("table-small", 5, 3);
  if (!placedIds.has("chair-wood")) await place("chair-wood", 4, 3);
  if (!placedIds.has("kitchen-set")) await place("kitchen-set", 1, 4);
}

const browser = await chromium.launch({ args: ["--no-sandbox"] });
const T = (s) => new Date(s).getTime();
const DAY = T("2026-12-09T13:00:00+08:00");

async function openWorld(jar, fixedMs, viewport) {
  const context = await browser.newContext({ viewport: viewport || { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true });
  if (fixedMs) await context.addInitScript((fixed) => { Date.now = () => fixed; }, fixedMs);
  await context.addCookies([{ name: "wm_sid", value: jar.get("wm_sid"), url: base, httpOnly: true, sameSite: "Lax" }]);
  const page = await context.newPage();
  page.on("pageerror", (error) => log("PAGEERROR", String(error && error.message || error)));
  await page.goto(base + "/world", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.__orbitMap && window.__orbitMap.interactState && window.__orbitMap.interactState().mapId, null, { timeout: 20000 });
  await page.waitForTimeout(3000);
  return { context, page };
}
async function until(page, fn, ms) {
  const end = Date.now() + (ms || 10000);
  while (Date.now() < end) {
    const v = await page.evaluate(fn).catch(() => null);
    if (v) return v;
    await page.waitForTimeout(200);
  }
  return null;
}
async function ensureOutdoors(page) {
  // 先关掉首次引导卡，避免它的按钮挡住互动菜单的点击。
  const guide = page.locator("#guideClose");
  if (await guide.isVisible().catch(() => false)) await guide.click().catch(() => {});
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const mapId = await page.evaluate(() => window.__orbitMap.interactState().mapId);
    if (mapId !== "house-1") { log("ensureOutdoors ok:", mapId); return; }
    await page.evaluate(() => window.__orbitMap.approach("int-door"));
    const box = await until(page, () => {
      const el = document.getElementById("interact");
      return el && !el.hidden && el.textContent.includes("离开") ? true : null;
    }, 15000);
    if (box) {
      await page.locator("#interact button").first().click();
      await until(page, () => window.__orbitMap.interactState().mapId === "yard-2" ? true : null, 10000);
      await page.waitForTimeout(1200);
    }
  }
  log("ensureOutdoors final:", await page.evaluate(() => window.__orbitMap.interactState().mapId));
}
async function walkTo(page, tx, ty, timeout) {
  const started = Date.now();
  while (Date.now() - started < (timeout || 60000)) {
    const info = await page.evaluate(([gx, gy]) => {
      const view = window.__orbitMap;
      const state = view.actorState();
      const dx = gx - state.x;
      const dy = gy - state.y;
      const dist = Math.hypot(dx, dy) || 1;
      let click = null;
      for (let step = Math.min(4, dist); step >= 0.6; step *= 0.6) {
        const candidate = view.worldToClient(state.x + 0.5 + (dx / dist) * step, state.y + 0.5 + (dy / dist) * step);
        if (candidate.x >= 16 && candidate.x <= 330 && candidate.y >= 16 && candidate.y <= 700) { click = candidate; break; }
        click = candidate;
      }
      return { x: state.x, y: state.y, click, arrived: dist < 1.3 };
    }, [tx, ty]);
    if (info.arrived) return info;
    await page.mouse.click(info.click.x, info.click.y);
    await page.waitForTimeout(2200);
  }
  return null;
}
async function settle(page, ms) {
  // 等地面分块烤制完成（帧时回落）再截图，避免拍到预热中的半成品画面。
  const end = Date.now() + (ms || 16000);
  while (Date.now() < end) {
    const st = await page.evaluate(() => window.__orbitMap ? window.__orbitMap.stats() : null).catch(() => null);
    if (st && st.frames >= 40 && st.avgMs < 60) break;
    await page.waitForTimeout(500);
  }
  await page.waitForTimeout(800);
}
async function shot(page, name) {
  await settle(page);
  await page.screenshot({ path: outDir + "/" + name + ".png" });
  log("shot", name);
}

// 覆盖率：采样画布像素，与天空渐变（冬：#d7e0da → #9db98a）在该行的
// 期望色比对，通道差 <16 记为背景。只统计画布本身（HUD 是 DOM 不计）。
async function coverage(page) {
  return page.evaluate(() => {
    const c = document.getElementById("map");
    const w = c.width;
    const h = c.height;
    const t = document.createElement("canvas");
    t.width = w; t.height = h;
    const g = t.getContext("2d");
    g.drawImage(c, 0, 0);
    const data = g.getImageData(0, 0, w, h).data;
    const top = [0xd7, 0xe0, 0xda];
    const bot = [0x9d, 0xb9, 0x8a];
    let bg = 0;
    let total = 0;
    for (let y = 0; y < h; y += 6) {
      const f = y / h;
      const er = top[0] + (bot[0] - top[0]) * f;
      const eg = top[1] + (bot[1] - top[1]) * f;
      const eb = top[2] + (bot[2] - top[2]) * f;
      for (let x = 0; x < w; x += 6) {
        const i = (y * w + x) * 4;
        total += 1;
        if (Math.abs(data[i] - er) < 16 && Math.abs(data[i + 1] - eg) < 16 && Math.abs(data[i + 2] - eb) < 16) bg += 1;
      }
    }
    return { bg, total, scenery: 1 - bg / total };
  });
}

// ---------- 主场景（白天，竖屏） ----------
{
  const { context, page } = await openWorld(a.jar, DAY);
  await ensureOutdoors(page);
  const start = await page.evaluate(() => window.__orbitMap.actorState());
  log("entry actor at", start.x + "," + start.y, "zoom", start.camera.zoom.toFixed(3));
  await settle(page, 20000);
  const cov = await coverage(page);
  log("COVERAGE scenery ratio:", (cov.scenery * 100).toFixed(1) + "%", "(bg " + cov.bg + "/" + cov.total + ")");
  const stats0 = await page.evaluate(() => window.__orbitMap.stats());
  log("stats at entry:", JSON.stringify(stats0));
  await shot(page, "stage18.2.1-01");

  // 拖拽 + 缩放证据：拖动改变相机中心，zoomBy 改变缩放
  const cam0 = await page.evaluate(() => window.__orbitMap.actorState().camera);
  await page.mouse.move(200, 420);
  await page.mouse.down();
  await page.mouse.move(120, 470, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(400);
  await page.evaluate(() => window.__orbitMap.zoomBy(1.25));
  await page.waitForTimeout(300);
  const cam1 = await page.evaluate(() => window.__orbitMap.actorState().camera);
  log("OPS drag+zoom: cam", JSON.stringify(cam0), "->", JSON.stringify(cam1));
  await page.evaluate(() => window.__orbitMap.focusHome());
  await page.waitForTimeout(400);

  // 04 住宅近景：走到门前再放大
  const home = await walkTo(page, 3, 9, 45000);
  log("OPS walk to house door:", home ? home.x + "," + home.y : "timeout");
  await page.evaluate(() => { window.__orbitMap.focusHome(); window.__orbitMap.zoomBy(1.7); });
  await page.waitForTimeout(700);
  await shot(page, "stage18.2.1-04");
  await page.evaluate(() => window.__orbitMap.focusHome());

  // 05 高地花园：经台阶 (4,3)/(4,4) 上高地到纪念树区 (6,2)
  const high = await walkTo(page, 6, 2, 90000);
  log("OPS stairs up to highland garden:", high ? high.x + "," + high.y : "timeout");
  await page.waitForTimeout(700);
  await shot(page, "stage18.2.1-05");

  // 06 河流与瀑布：分段走位点——先到木桥西口 (10,7)，过桥到东口 (12,7)，再沿东岸北上到瀑布边 (13,4)
  const w1 = await walkTo(page, 10, 7, 60000);
  const w2 = await walkTo(page, 12, 7, 60000);
  const river = await walkTo(page, 13, 4, 60000);
  log("OPS bridge crossing + riverbank to waterfall:", (w1 ? w1.x + "," + w1.y : "timeout"), "->", (w2 ? w2.x + "," + w2.y : "timeout"), "->", river ? river.x + "," + river.y : "timeout");
  await page.waitForTimeout(700);
  await shot(page, "stage18.2.1-06");

  // 08 农田：回西岸南下到农田 (2,12)
  const farm = await walkTo(page, 2, 12, 120000);
  log("OPS walk to farm:", farm ? farm.x + "," + farm.y : "timeout");
  await page.waitForTimeout(700);
  await shot(page, "stage18.2.1-08");

  // 09 猫咪活动区 (19,12)
  const cat = await walkTo(page, 19, 12, 120000);
  log("OPS walk to cat park:", cat ? cat.x + "," + cat.y : "timeout");
  await page.waitForTimeout(900);
  await shot(page, "stage18.2.1-09");

  // 12 建造模式
  await page.locator("#buildToggle").click();
  await page.waitForSelector("#buildbar:not([hidden])", { timeout: 15000 }).catch(() => null);
  await page.waitForTimeout(1200);
  await shot(page, "stage18.2.1-12");
  await page.locator("#buildToggle").click();
  await page.waitForTimeout(600);

  // 11 室内：回住宅进入
  await page.evaluate(() => window.__orbitMap.approach("y2-int-house"));
  const doorBox = await until(page, () => {
    const el = document.getElementById("interact");
    return el && !el.hidden && el.textContent.includes("进入") ? true : null;
  }, 30000);
  if (doorBox) {
    await page.getByRole("button", { name: "进入", exact: true }).click();
    const inside = await until(page, () => window.__orbitMap.interactState().mapId === "house-1" ? true : null, 10000);
    log("OPS enter house:", !!inside);
    await page.waitForTimeout(1600);
    await shot(page, "stage18.2.1-11");
  } else log("OPS enter house: door not reached");
  await context.close();
}

// ---------- 03 全景（同日白天） ----------
{
  const { context, page } = await openWorld(a.jar, DAY);
  await ensureOutdoors(page);
  await page.locator("#panoramaToggle").click();
  await page.waitForTimeout(900);
  const mode = await page.evaluate(() => window.__orbitMap.camMode());
  log("panorama mode:", mode);
  await shot(page, "stage18.2.1-03");
  await page.locator("#panoramaToggle").click();
  await page.waitForTimeout(500);
  const back = await page.evaluate(() => window.__orbitMap.camMode());
  log("panorama exit back to:", back);
  await context.close();
}

// ---------- 02 横屏 ----------
{
  const { context, page } = await openWorld(a.jar, DAY, { width: 844, height: 390 });
  await ensureOutdoors(page);
  await shot(page, "stage18.2.1-02");
  await context.close();
}

// ---------- 07 双人同框（双页实时同步） ----------
{
  const one = await openWorld(a.jar, DAY);
  const two = await openWorld(b.jar, DAY);
  await ensureOutdoors(one.page);
  await ensureOutdoors(two.page);
  const posA = await one.page.evaluate(() => window.__orbitMap.actorState());
  const joined = await walkTo(two.page, Math.round(posA.x), Math.round(posA.y) + 1, 120000);
  log("OPS partner walked to actor:", joined ? joined.x + "," + joined.y : "timeout", "actor at", posA.x + "," + posA.y);
  await one.page.waitForTimeout(2500);
  const seen = await one.page.evaluate(() => {
    const el = document.getElementById("presence");
    return el ? el.textContent : "";
  });
  log("OPS sync presence on A page:", seen);
  await shot(one.page, "stage18.2.1-07");
  await one.context.close();
  await two.context.close();
}

// ---------- 10 夜晚 ----------
{
  const { context, page } = await openWorld(a.jar, T("2026-12-09T22:40:00+08:00"));
  await ensureOutdoors(page);
  await shot(page, "stage18.2.1-10");
  await context.close();
}

// ---------- 季节证据：秋季（10 月）与冬季（12 月雪日）植被特写 ----------
{
  const { context, page } = await openWorld(a.jar, T("2026-10-15T13:00:00+08:00"));
  await ensureOutdoors(page);
  const lookA = await page.evaluate(() => window.__orbitMap.lookState());
  log("autumn look:", JSON.stringify({ season: lookA.season, weather: lookA.weather }));
  const t1 = await walkTo(page, 6, 2, 90000);
  log("autumn walk to memorial tree area:", t1 ? t1.x + "," + t1.y : "timeout");
  await page.evaluate(() => window.__orbitMap.zoomBy(1.5));
  await page.waitForTimeout(800);
  await shot(page, "stage18.2.1-season-autumn");
  await context.close();
}
{
  const { context, page } = await openWorld(a.jar, T("2026-12-12T13:00:00+08:00"));
  await ensureOutdoors(page);
  const lookW = await page.evaluate(() => window.__orbitMap.lookState());
  log("winter look:", JSON.stringify({ season: lookW.season, weather: lookW.weather }));
  const t2 = await walkTo(page, 6, 2, 90000);
  log("winter walk to memorial tree area:", t2 ? t2.x + "," + t2.y : "timeout");
  await page.evaluate(() => window.__orbitMap.zoomBy(1.5));
  await page.waitForTimeout(800);
  await shot(page, "stage18.2.1-season-winter");
  await context.close();
}

writeFileSync(outDir + "/stage18.2.1-evidence.log", evidence.join("\n") + "\n");
await browser.close();
log("DONE");
