// 第 18.2.1 第二轮校准验收探针：
// - 同机位前后对比图（默认进入 + 河畔），场景覆盖率复测
// - 地面分层对照（A）：base / 关纹理 / 关装饰 / 关路径 / 关岸线
// - 色板采样（草地/水体像素均值 vs design-tokens）
// - 帧时 P50/P95（frameTimes 序列）+ 首屏请求/体积 + JS 堆内存（可得则报）
// - 建造网格 / 选中高亮证据图
// - 四视口（320×700 / 390×844 / 430×900 / 844×390）普通/抽屉/建造状态图
// - 参考包 preview.html 本地实测（四视口 + 抽屉/选中/镜头/反馈）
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
  const file = "/tmp/orbit-1821r-sql.sql";
  writeFileSync(file, statement);
  const out = execFileSync(WRANGLER, ["d1", "execute", "waimai-db", "--local", "--persist-to", "/tmp/orbit-state", "--file", file, "--json"], { cwd: "/home/hatch/workspace/orbit-game", encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  return JSON.parse(out)[0].results;
}

const a = client();
const regA = await a.call("/api/auth/register", { email: "orbit-182-shot-a@example.com", password, nickName: "星星" });
if (!regA.data.ok) await a.call("/api/auth/login", { email: "orbit-182-shot-a@example.com", password });
sql("UPDATE couple_builds SET dust = 999 WHERE dust < 999");
log("account ready");

const browser = await chromium.launch({ args: ["--no-sandbox"] });
const DAY = new Date("2026-12-09T13:00:00+08:00").getTime();

async function openWorld(jar, fixedMs, viewport, net) {
  const context = await browser.newContext({ viewport: viewport || { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true });
  if (fixedMs) await context.addInitScript((fixed) => { Date.now = () => fixed; }, fixedMs);
  await context.addCookies([{ name: "wm_sid", value: jar.get("wm_sid"), url: base, httpOnly: true, sameSite: "Lax" }]);
  const page = await context.newPage();
  page.on("pageerror", (error) => log("PAGEERROR", String(error && error.message || error)));
  if (net) page.on("response", async (res) => {
    try {
      const buf = await res.body();
      net.push({ url: res.url().replace(base, ""), status: res.status(), bytes: buf.length });
    } catch { /* body unavailable */ }
  });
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
  const guide = page.locator("#guideClose");
  if (await guide.isVisible().catch(() => false)) await guide.click().catch(() => {});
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
// 采样指定世界格中心附近的画布像素均值（避开物体：调用方选空地/水面格）
async function sampleCells(page, cells) {
  return page.evaluate((list) => {
    const view = window.__orbitMap;
    const c = document.getElementById("map");
    const t = document.createElement("canvas");
    t.width = c.width; t.height = c.height;
    const g = t.getContext("2d");
    g.drawImage(c, 0, 0);
    const dpr = c.width / c.clientWidth;
    const out = {};
    for (const [gx, gy] of list) {
      const p = view.worldToClient(gx + 0.5, gy + 0.5);
      const cx = Math.round(p.x * dpr);
      const cy = Math.round(p.y * dpr);
      let r = 0, gg = 0, b = 0, n = 0;
      const img = g.getImageData(Math.max(0, cx - 6), Math.max(0, cy - 3), 13, 7).data;
      for (let i = 0; i < img.length; i += 4) { r += img[i]; gg += img[i + 1]; b += img[i + 2]; n += 1; }
      out[gx + "," + gy] = [Math.round(r / n), Math.round(gg / n), Math.round(b / n)];
    }
    return out;
  }, cells);
}
function pct(sorted, p) { return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))]; }

// ---------- 主场景：进入 + 覆盖率 + 色板 + 分层 + 性能 ----------
{
  const net = [];
  const { context, page } = await openWorld(a.jar, DAY, null, net);
  await ensureOutdoors(page);
  await page.evaluate(() => window.__orbitMap.focusHome());
  await settle(page, 20000);
  const cov = await coverage(page);
  log("COVERAGE scenery ratio:", (cov.scenery * 100).toFixed(1) + "%", "(round1: 89.8%)");
  await shot(page, "stage18.2.1r-after-entry");
  // 首屏口径在此快照：进入世界并稳定后的累计响应（文档+引擎+按需素材）。
  {
    const totalBytes = net.reduce((s, r) => s + r.bytes, 0);
    log("NET entry-load responses:", net.length, "total bytes:", totalBytes, "(" + (totalBytes / 1024).toFixed(0) + " KB)");
    const big = [...net].sort((x, y) => y.bytes - x.bytes).slice(0, 8);
    for (const r of big) log("NET big:", r.url.slice(0, 60), r.status, (r.bytes / 1024).toFixed(0) + "KB");
  }

  // 色板采样：草地空地（出生点南侧草坪）与河流水面（需镜头内，先记录当前可见者）
  const grass = await sampleCells(page, [[5, 10], [6, 11], [7, 10], [5, 11]]);
  log("PALETTE grass samples:", JSON.stringify(grass), "token grassBase #829D54=(130,157,84) grassLight #A7BD69=(167,189,105)");

  // 分层对照（A）：同一机位逐层关闭
  await page.evaluate(() => window.__orbitMap.setLayerFlags({ texture: true, decor: true, path: true, shore: true }));
  await settle(page);
  await page.screenshot({ path: outDir + "/stage18.2.1r-layer-base.png" });
  for (const [key, name] of [["texture", "notexture"], ["decor", "nodecor"], ["path", "nopath"], ["shore", "noshore"]]) {
    await page.evaluate((k) => window.__orbitMap.setLayerFlags({ texture: true, decor: true, path: true, shore: true, [k]: false }), key);
    await settle(page);
    await page.screenshot({ path: outDir + "/stage18.2.1r-layer-" + name + ".png" });
    log("layer shot", name, JSON.stringify(await page.evaluate(() => window.__orbitMap.layerFlags())));
  }
  await page.evaluate(() => window.__orbitMap.setLayerFlags({ texture: true, decor: true, path: true, shore: true }));
  await settle(page);

  // 选中高亮证据：点住宅（approach 触发选中/互动气泡）
  await page.evaluate(() => window.__orbitMap.approach("obj-house"));
  await page.waitForTimeout(2500);
  await page.screenshot({ path: outDir + "/stage18.2.1r-highlight.png" });
  log("highlight shot done; interactState:", JSON.stringify(await page.evaluate(() => window.__orbitMap.interactState())));

  // 建造模式网格证据
  await page.locator("#buildToggle").click();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: outDir + "/stage18.2.1r-buildgrid.png" });
  log("buildgrid shot done; buildbar hidden:", await page.evaluate(() => document.getElementById("buildbar").hidden));
  await page.locator("#buildToggle").click();
  await page.waitForTimeout(800);

  // 河畔同机位（与第一轮 06 同走位）
  const w1 = await walkTo(page, 10, 7, 60000);
  const w2 = await walkTo(page, 12, 7, 60000);
  const river = await walkTo(page, 13, 4, 60000);
  log("OPS bridge+river:", (w1 ? w1.x + "," + w1.y : "timeout"), "->", (w2 ? w2.x + "," + w2.y : "timeout"), "->", river ? river.x + "," + river.y : "timeout");
  await page.waitForTimeout(700);
  await shot(page, "stage18.2.1r-after-river");
  const water = await sampleCells(page, [[11, 3], [11, 4], [12, 3]]);
  log("PALETTE water samples:", JSON.stringify(water), "token waterShallow #87CDBF=(135,205,191) waterDeep #357D80=(53,125,128)");

  // 住宅近景（台地石墙/门比例目视证据）
  const home = await walkTo(page, 3, 9, 60000);
  log("OPS walk home:", home ? home.x + "," + home.y : "timeout");
  await page.evaluate(() => { window.__orbitMap.focusHome(); window.__orbitMap.zoomBy(1.7); });
  await page.waitForTimeout(700);
  await shot(page, "stage18.2.1r-after-house");
  await page.evaluate(() => window.__orbitMap.focusHome());

  // 性能：平移/缩放 8 秒后读帧时序列
  await page.evaluate(() => { window.__orbitMap.zoomBy(1.15); });
  for (let i = 0; i < 8; i += 1) {
    await page.mouse.move(200, 420);
    await page.mouse.down();
    await page.mouse.move(200 + (i % 2 ? 60 : -60), 420 + (i % 2 ? 30 : -30), { steps: 6 });
    await page.mouse.up();
    await page.waitForTimeout(500);
  }
  const times = await page.evaluate(() => window.__orbitMap.frameTimes());
  const sorted = [...times].sort((x, y) => x - y);
  if (sorted.length) {
    log("PERF frameTimes n=" + sorted.length, "P50=" + pct(sorted, 0.5).toFixed(1) + "ms", "P95=" + pct(sorted, 0.95).toFixed(1) + "ms", "max=" + sorted[sorted.length - 1].toFixed(1) + "ms", "(headless software rendering)");
  } else log("PERF frameTimes EMPTY");
  const heap = await page.evaluate(() => (performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : -1)).catch(() => -1);
  log("PERF usedJSHeapSize MB:", heap);
  await context.close();
}

// ---------- 四视口状态图 ----------
const viewports = [
  { tag: "320", width: 320, height: 700 },
  { tag: "390", width: 390, height: 844 },
  { tag: "430", width: 430, height: 900 },
  { tag: "844", width: 844, height: 390 }
];
for (const vp of viewports) {
  const { context, page } = await openWorld(a.jar, DAY, { width: vp.width, height: vp.height });
  await ensureOutdoors(page);
  await settle(page);
  await page.screenshot({ path: outDir + "/stage18.2.1r-vp-" + vp.tag + "-normal.png" });
  await page.locator("#livingToggle").click();
  await page.waitForTimeout(900);
  await page.screenshot({ path: outDir + "/stage18.2.1r-vp-" + vp.tag + "-drawer.png" });
  const drawerInfo = await page.evaluate(() => {
    const sheet = document.getElementById("sheet");
    const bar = document.getElementById("tabBar");
    return { sheetH: Math.round(sheet.getBoundingClientRect().height), sheetOpen: !sheet.classList.contains("shut"), tabBarH: Math.round(bar.getBoundingClientRect().height) };
  });
  log("VP", vp.tag, "drawer:", JSON.stringify(drawerInfo));
  await page.locator("#buildToggle").click();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: outDir + "/stage18.2.1r-vp-" + vp.tag + "-build.png" });
  log("VP", vp.tag, "buildbar hidden:", await page.evaluate(() => document.getElementById("buildbar").hidden));
  await context.close();
}

// ---------- preview.html 本地实测（补 prototype-check 的 BLOCKED） ----------
{
  const url = "file:///home/hatch/workspace/orbit-ref1821/ORBIT-18.2.1-%E8%A7%86%E8%A7%89%E5%8F%82%E8%80%83%E5%8C%85/preview.html";
  for (const vp of viewports) {
    const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, hasTouch: true });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e && e.message || e)));
    await page.goto(url, { waitUntil: "load" });
    await page.waitForTimeout(1200);
    const probe = await page.evaluate(() => {
      const nav = document.querySelector("nav, .nav, .bottom-nav");
      const all = [...document.querySelectorAll("button")];
      return {
        buttons: all.length,
        sheetExists: !!document.getElementById("sheet"),
        toastText: (document.getElementById("toast") || {}).textContent || "",
        hintText: ((document.getElementById("hint") || {}).textContent || "").slice(0, 40)
      };
    });
    log("PREVIEW", vp.tag, JSON.stringify(probe), "errors:", errors.length);
    if (vp.tag === "390") {
      await page.screenshot({ path: outDir + "/stage18.2.1r-preview-normal.png" });
      // 点底部导航任一按钮开抽屉
      const navBtn = page.locator("nav button, .hud button").last();
      // 场景点击 → marker 反馈
      await page.mouse.click(195, 400);
      await page.waitForTimeout(900);
      const marker = await page.evaluate(() => {
        const m = document.getElementById("marker");
        return m ? getComputedStyle(m).display + "/" + m.className : "none";
      });
      log("PREVIEW marker after scene tap:", marker);
      await page.screenshot({ path: outDir + "/stage18.2.1r-preview-marker.png" });
      // 拖拽场景 → 相机变量变化
      const before = await page.evaluate(() => {
        const art = document.getElementById("art");
        const s = getComputedStyle(art);
        return s.getPropertyValue("--x") + "," + s.getPropertyValue("--y") + "," + s.getPropertyValue("--zoom");
      });
      await page.mouse.move(195, 420);
      await page.mouse.down();
      await page.mouse.move(120, 460, { steps: 8 });
      await page.mouse.up();
      await page.waitForTimeout(600);
      const after = await page.evaluate(() => {
        const art = document.getElementById("art");
        const s = getComputedStyle(art);
        return s.getPropertyValue("--x") + "," + s.getPropertyValue("--y") + "," + s.getPropertyValue("--zoom");
      });
      log("PREVIEW drag vars:", before, "->", after);
      await page.screenshot({ path: outDir + "/stage18.2.1r-preview-drag.png" });
    }
    await context.close();
  }
}

writeFileSync(outDir + "/stage18.2.1r-evidence.log", evidence.join("\n") + "\n");
log("DONE");
await browser.close();
