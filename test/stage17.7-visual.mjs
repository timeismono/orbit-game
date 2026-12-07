// 第 17.7 阶段视觉与设备验收（Playwright，本地服务）：
// - yard-1 探索/建造截图、角色与猫动画帧采样、遮挡构图
// - demo-1 游客态地形完整性抽查（登录态被存档位置锚定，见 accept 脚本注释）
// - 四种视口设备矩阵：截图 + 点按移动/拖动/捏合/打开建造/高处命中
// 运行：node test/stage17.7-visual.mjs（需要本地 wrangler dev 在 127.0.0.1:8787）
import { createRequire } from "node:module";
const require = createRequire("/home/hatch/workspace/tools/pw/package.json");
const { chromium } = require("playwright-core");
const exe = "/home/hatch/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell";
const base = "http://127.0.0.1:8787";
const shotsDir = "/home/hatch/workspace/orbit-game/stage17";
const stamp = Date.now().toString(36);
const password = "Orbit-" + stamp + "-Key9";
let failed = 0;
function check(name, cond, extra) {
  if (!cond) { failed += 1; console.log("FAIL", name, extra || ""); }
  else console.log("PASS", name, extra || "");
}
function client() {
  const jar = new Map();
  async function call(path, body) {
    const headers = { cookie: [...jar].map(([k, v]) => k + "=" + v).join("; ") };
    if (body) headers["content-type"] = "application/json";
    const res = await fetch(base + path, { method: body ? "POST" : "GET", headers, body: body ? JSON.stringify(body) : undefined });
    for (const line of res.headers.getSetCookie()) { const p = line.split(";")[0]; const i = p.indexOf("="); if (i > 0) jar.set(p.slice(0, i).trim(), p.slice(i + 1).trim()); }
    const text = await res.text(); let data = {}; try { data = text ? JSON.parse(text) : {}; } catch { data = {}; }
    return { status: res.status, data };
  }
  return { call, jar };
}
async function until(page, fn, arg, ms) {
  const end = Date.now() + (ms || 10000);
  while (Date.now() < end) { const v = await page.evaluate(fn, arg).catch(() => null); if (v) return v; await page.waitForTimeout(150); }
  return null;
}
const A = client(), B = client();
await A.call("/api/auth/register", { email: `orbit-vis17-${stamp}-a@example.com`, password, nickName: "视觉甲" });
await B.call("/api/auth/register", { email: `orbit-vis17-${stamp}-b@example.com`, password, nickName: "视觉乙" });
const inv = await A.call("/api/couple/invites", {});
await B.call("/api/couple/accept", { code: inv.data.invite.code });

const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });
async function openWorld(cli, viewport, url) {
  const ctx = await browser.newContext({ viewport });
  if (cli) await ctx.addCookies([{ name: "wm_sid", value: cli.jar.get("wm_sid"), url: base, httpOnly: true, sameSite: "Lax" }]);
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e && e.message || e)));
  await page.goto(base + (url || "/world"), { waitUntil: "domcontentloaded" });
  return { ctx, page, errors };
}

// ---------- yard-1 视觉 ----------
const main = await openWorld(A, { width: 390, height: 844 });
await until(main.page, () => window.__orbitMap && window.__orbitMap.buildState && window.__orbitMap.buildState().ready, null, 20000);
await main.page.waitForTimeout(1500);
await main.page.screenshot({ path: shotsDir + "/stage17.7-yard.png" });
check("yard explore shot saved", true);

// 动画在播：行走时 pose.frame 推进 + 猫帧变化 + 画布局部两帧不同
await main.page.evaluate(() => window.__orbitMap.moveTo(13, 7));
const frameSamples = await main.page.evaluate(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const f0 = window.__orbitMap.actorState().pose.frame;
  await sleep(450);
  const mid = window.__orbitMap.actorState();
  const f1 = mid.pose.frame;
  return { f0, f1, state: mid.pose.state };
});
check("walk cycle frame advances while walking", frameSamples.state === "walk" && frameSamples.f1 > frameSamples.f0, JSON.stringify(frameSamples));
const clip = await main.page.evaluate(() => {
  const p = window.__orbitMap.worldToClient(window.__orbitMap.actorState().x + 0.5, window.__orbitMap.actorState().y + 0.5);
  return { x: Math.max(0, p.x - 70), y: Math.max(0, p.y - 130), width: 140, height: 160 };
});
const shotA = await main.page.screenshot({ clip });
await main.page.waitForTimeout(320);
const shotB = await main.page.screenshot({ clip });
check("canvas pixels change between walk frames", !shotA.equals(shotB), `clip bytes ${shotA.length}/${shotB.length}`);
await main.page.screenshot({ path: shotsDir + "/stage17.7-anim.png" });
await until(main.page, () => { const s = window.__orbitMap.actorState(); return s && s.pose.state === "idle" ? s : null; }, null, 15000);
const petFrames = await main.page.evaluate(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const seen = new Set();
  for (let i = 0; i < 10; i++) { seen.add(window.__orbitMap.petState().frame); await sleep(160); }
  return [...seen];
});
check("cat atlas frame varies over time", petFrames.length >= 2, "frames=" + petFrames.join(","));

// 建造界面
await main.page.locator("#buildToggle").click();
await main.page.waitForSelector("#buildbar:not([hidden])", { timeout: 10000 }).catch(() => null);
await main.page.waitForTimeout(1200);
await main.page.screenshot({ path: shotsDir + "/stage17.7-yard-build.png" });
const railInfo = await main.page.evaluate(() => {
  const rail = document.querySelector(".build-rail");
  const imgs = rail ? [...rail.querySelectorAll("img")] : [];
  return { items: rail ? rail.children.length : 0, loaded: imgs.filter((i) => i.complete && i.naturalWidth > 0).length };
});
check("build rail shows real asset thumbnails", railInfo.items >= 10 && railInfo.loaded >= 10, JSON.stringify(railInfo));
await main.page.locator("#buildToggle").click();

// 遮挡构图：角色走到住宅南侧近旁，建筑应压住角色上缘（深度排序）
await main.page.evaluate(() => window.__orbitMap.moveTo(1, 9));
await until(main.page, () => { const s = window.__orbitMap.actorState(); return s && Math.abs(s.x - 1) < 0.5 && s.pose.state === "idle" ? s : null; }, null, 15000);
await main.page.waitForTimeout(400);
await main.page.screenshot({ path: shotsDir + "/stage17.7-occlusion.png" });
check("occlusion shot saved", true);
await main.ctx.close();

// ---------- demo-1 游客态地形完整性 ----------
const demo = await openWorld(null, { width: 844, height: 390 }, "/world?map=demo-1");
const demoReady = await until(demo.page, () => window.__orbitMap && window.__orbitMap.interactState && window.__orbitMap.interactState().mapId === "demo-1", null, 20000);
const demoCells = demoReady ? await demo.page.evaluate(() => ({
  plateau: window.__orbitMap.terrainCellAt(5, 1),
  stairs: window.__orbitMap.terrainCellAt(4, 3),
  deck: window.__orbitMap.terrainCellAt(9, 7),
  water: window.__orbitMap.terrainCellAt(9, 5)
})) : null;
check("demo-1 terrain intact (plateau/stairs/deck/water)",
  !!demoCells && demoCells.plateau.z === 1 && demoCells.stairs.link === "stairs" && demoCells.deck.link === "deck" && demoCells.water.t === "water",
  JSON.stringify(demoCells));
await demo.page.waitForTimeout(1200);
await demo.page.screenshot({ path: shotsDir + "/stage17.7-demo.png" });
await demo.ctx.close();

// ---------- 设备矩阵 ----------
const devices = [
  { name: "320x700", width: 320, height: 700 },
  { name: "390x844", width: 390, height: 844 },
  { name: "430x900", width: 430, height: 900 },
  { name: "844x390", width: 844, height: 390 }
];
for (const dev of devices) {
  const w = await openWorld(A, { width: dev.width, height: dev.height });
  const ready = await until(w.page, () => window.__orbitMap && window.__orbitMap.actorState(), null, 20000);
  await w.page.waitForTimeout(1200);
  await w.page.screenshot({ path: `${shotsDir}/stage17.7-dev-${dev.name}.png` });
  // 点地面移动：点角色右侧 2.5 格处
  const before = ready;
  const tapPt = await w.page.evaluate(() => {
    const s = window.__orbitMap.actorState();
    const r = document.getElementById("map").getBoundingClientRect();
    const p = window.__orbitMap.worldToClient(s.x + 2.5, s.y + 0.5);
    return { x: p.x - r.left, y: p.y - r.top };
  });
  await w.page.locator("#map").click({ position: tapPt, force: true });
  const moved = await until(w.page, (b) => { const s = window.__orbitMap.actorState(); return s && (Math.abs(s.x - b.x) > 0.8 || s.pose.state === "walk") ? s : null; }, before, 8000);
  check(`dev ${dev.name} tap-to-move`, !!moved);
  await until(w.page, () => { const s = window.__orbitMap.actorState(); return s && s.pose.state === "idle" ? s : null; }, null, 15000);
  // 拖动平移：相机变化
  const cam0 = await w.page.evaluate(() => window.__orbitMap.actorState().camera);
  await w.page.mouse.move(dev.width / 2, dev.height / 2);
  await w.page.mouse.down();
  await w.page.mouse.move(dev.width / 2 - 90, dev.height / 2 - 40, { steps: 8 });
  await w.page.mouse.up();
  await w.page.waitForTimeout(400);
  const cam1 = await w.page.evaluate(() => window.__orbitMap.actorState().camera);
  check(`dev ${dev.name} drag pans camera`, Math.abs(cam1.x - cam0.x) > 0.01 || Math.abs(cam1.y - cam0.y) > 0.01, `cam ${cam0.x},${cam0.y} -> ${cam1.x},${cam1.y}`);
  // 捏合缩放
  const pinch = await w.page.evaluate(() => {
    const beforeState = window.__orbitMap.actorState();
    const canvas = document.getElementById("map");
    const rect = canvas.getBoundingClientRect();
    const fire = (type, id, x, y) => canvas.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: id, pointerType: "touch", clientX: x, clientY: y, isPrimary: id === 1 }));
    fire("pointerdown", 1, rect.left + 110, rect.top + 260);
    fire("pointerdown", 2, rect.left + 180, rect.top + 300);
    fire("pointermove", 2, rect.left + 260, rect.top + 380);
    fire("pointerup", 1, rect.left + 110, rect.top + 260);
    fire("pointerup", 2, rect.left + 260, rect.top + 380);
    const afterState = window.__orbitMap.actorState();
    return { zoom: beforeState.camera.zoom, next: afterState.camera.zoom };
  });
  check(`dev ${dev.name} pinch zooms`, Math.abs(pinch.next - pinch.zoom) > 0.01, JSON.stringify(pinch));
  // 打开建造
  await w.page.locator("#buildToggle").click();
  const buildOpen = await w.page.waitForSelector("#buildbar:not([hidden])", { timeout: 8000 }).then(() => true).catch(() => false);
  check(`dev ${dev.name} build opens`, buildOpen);
  await w.page.locator("#buildToggle").click().catch(() => {});
  check(`dev ${dev.name} no page errors`, w.errors.length === 0, w.errors.slice(0, 1).join(""));
  await w.ctx.close();
}

// ---------- 高处命中（390x844，进阶）：点抬升格的投影点应命中高台 ----------
const hit = await openWorld(A, { width: 390, height: 844 });
await until(hit.page, () => window.__orbitMap && window.__orbitMap.buildState && window.__orbitMap.buildState().ready, null, 20000);
const homeMap = await hit.page.evaluate(() => window.__orbitMap.interactState().mapId);
// 等房间 WS 真正连上再发 API 地形 op：build 广播不补发，socket 未加入时
// 发出的编辑会永远错过（17.7 accept 的 netReady 等待同理）。
await until(hit.page, () => window.__orbitNet && window.__orbitNet.status === "open", null, 15000);
// 本情侣自有抬升格（accept 脚本之外独立准备）：找一格可抬升
let cell = null;
// 候选格避开模板互动区（猫咪活动区域占 (12..14,6..7)、花园占 (1..3,8)），否则点按会先命中互动点而非地形。
for (const [tx, ty] of [[15, 9], [15, 8], [14, 9], [6, 9], [5, 9]]) {
  const cur = await A.call("/api/world/build");
  if ((cur.data.terrain && cur.data.terrain[homeMap] && cur.data.terrain[homeMap][tx + "," + ty]) || (cur.data.terrainEdits && cur.data.terrainEdits[tx + "," + ty])) { cell = { x: tx, y: ty }; break; }
  const res = await A.call("/api/world/build", { op: "terrain", revision: cur.data.revision, mapId: homeMap, x: tx, y: ty, dz: 1 });
  if (res.data.ok) { cell = { x: tx, y: ty }; break; }
}
if (cell) {
  const cur = await A.call("/api/world/build");
  await A.call("/api/world/build", { op: "terrain", revision: cur.data.revision, mapId: homeMap, x: cell.x, y: cell.y, set: { link: "stairs" } });
  await until(hit.page, (c) => { const t = window.__orbitMap.terrainCellAt(c.x, c.y); return t && t.z === 1 && t.link === "stairs" ? t : null; }, cell, 15000);
  // 先走到高台附近并等镜头停稳再点：镜头跟随缓动期间投影点会漂移，
  // 远处直接点算出的坐标会偏一格（实测目标偏到相邻格），属测试程序问题。
  // 18.1 适配：接近点按地图取——yard-1 的 (cell.x-4, cell.y-1) 在 yard-2
  // 是河道水面，改用东岸草地 (13,8)；yard-1 保持原公式。
  await hit.page.evaluate((c) => {
    const near = window.__orbitMap.interactState().mapId === "yard-2" ? { x: 13, y: 8 } : { x: Math.max(0, c.x - 4), y: Math.max(0, c.y - 1) };
    window.__orbitMap.moveTo(near.x, near.y);
  }, cell);
  await until(hit.page, () => { const st = window.__orbitMap.actorState(); return st && st.pose.state === "idle" ? st : null; }, null, 20000);
  await hit.page.waitForTimeout(700);
  const pt = await hit.page.evaluate((c) => {
    const s = window.__orbitMap.actorState();
    const r = document.getElementById("map").getBoundingClientRect();
    const p = window.__orbitMap.worldToClient(c.x + 0.5, c.y + 0.5);
    // 高台格的屏幕位置比 z=0 投影高 LEVEL_H*zoom（24 * zoom）
    return { x: p.x - r.left, y: p.y - r.top - 24 * s.camera.zoom };
  }, cell);
  await hit.page.locator("#map").click({ position: pt, force: true });
  const onTop = await until(hit.page, (c) => { const s = window.__orbitMap.actorState(); return s && Math.abs(s.x - c.x) < 0.6 && Math.abs(s.y - c.y) < 0.6 && s.pose.state === "idle" ? s : null; }, cell, 20000);
  check("elevated tap hits the raised cell (actor climbs)", !!onTop, `cell=(${cell.x},${cell.y})`);
  await hit.page.screenshot({ path: shotsDir + "/stage17.7-elevated.png" });
} else check("elevated tap hits the raised cell (actor climbs)", false, "no cell could be raised");
await hit.ctx.close();

console.log(failed ? `VISUAL PROBLEMS ${failed}` : "ALL STAGE17.7 VISUAL PASSED");
await browser.close();
process.exit(failed ? 1 : 0);
