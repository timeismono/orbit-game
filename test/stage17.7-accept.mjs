// 第 17.7 阶段真实联机验收（Playwright 双浏览器会话 + 双账号，本地服务）：
// 1 移动同步 / 2 跨高度同步 / 3 建筑编辑同步 / 4 地形修改同步 /
// 5 刷新恢复 / 6 断线恢复 / 7 情侣世界隔离。
// 运行：node test/stage17.7-accept.mjs（需要本地 wrangler dev 在 127.0.0.1:8787）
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
async function register(cli, suffix, nick) {
  const res = await cli.call("/api/auth/register", { email: `orbit-acc17-${stamp}-${suffix}@example.com`, password, nickName: nick });
  if (!res.data.ok) throw new Error("register " + suffix + " " + res.status);
}
async function bind(a, b) {
  const inv = await a.call("/api/couple/invites", {});
  const acc = await b.call("/api/couple/accept", { code: inv.data.invite.code });
  if (!acc.data.ok) throw new Error("bind " + acc.status);
}

// ---- 账号：情侣一（A/B）与情侣二（C/D，隔离组） ----
const A = client(), B = client(), C = client(), D = client();
await register(A, "a", "验收甲"); await register(B, "b", "验收乙");
await register(C, "c", "隔离丙"); await register(D, "d", "隔离丁");
await bind(A, B); await bind(C, D);
check("setup two couples bound", true);

const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });
async function openWorld(cli, url) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addCookies([{ name: "wm_sid", value: cli.jar.get("wm_sid"), url: base, httpOnly: true, sameSite: "Lax" }]);
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e && e.message || e)));
  await page.goto(base + (url || "/world"), { waitUntil: "domcontentloaded" });
  return { ctx, page, errors };
}
const netReady = (page) => until(page, () => window.__orbitNet && window.__orbitNet.status === "open" && window.__orbitMap && window.__orbitMap.netState().remote && window.__orbitMap.netState().remote.online, null, 20000);

const aW = await openWorld(A);
const bW = await openWorld(B);
check("both sessions online", !!(await netReady(aW.page)) && !!(await netReady(bW.page)));
// 18.1 适配：情侣真实世界按 home_map 决定（新情侣为 yard-2），本验收的
// 地形/放置 op 一律打到情侣实际所在的世界，不再写死 yard-1。
const homeMap = await aW.page.evaluate(() => window.__orbitMap.interactState().mapId);

// ---- 1. 双方移动同步 ----
await aW.page.evaluate(() => window.__orbitMap.moveTo(6, 5));
const aArrived = await until(aW.page, () => { const s = window.__orbitMap.actorState(); return s && Math.abs(s.x - 6) < 0.3 && Math.abs(s.y - 5) < 0.3 && s.pose.state === "idle" ? s : null; }, null, 15000);
const tA = Date.now();
const bSees = await until(bW.page, (goal) => { const r = window.__orbitMap.netState().remote; return r && Math.abs(r.x - goal.x) < 0.35 && Math.abs(r.y - goal.y) < 0.35 ? r : null; }, { x: aArrived.x, y: aArrived.y }, 8000);
check("1 movement sync (B sees A at goal)", !!aArrived && !!bSees, bSees ? `lag after A stopped <= ${Date.now() - tA}ms, remote=(${bSees.x.toFixed(2)},${bSees.y.toFixed(2)})` : "B remote never matched");

// ---- 2. 跨高度移动同步 ----
// 设计事实（本阶段查证）：?map=demo-1 是游客/演示入口；登录用户的角色被存档位置
// 锚定（boot 在房间自信息 mapId 与当前场景不一致时自动切回存档地图），情侣无法
// 以登录态进入 demo-1。因此跨高度同步在情侣真实世界（当前 home 模板）内驗证：A 用地形
// op 抬升一格并设台阶连接，走上去，B 端位置与高度一致。demo-1 本身的地形
// 完整性由游客态在 stage17.7-visual.mjs 中另行核查。
let heightCell = null;
for (const [tx, ty] of [[13, 7], [14, 7], [13, 8], [14, 8], [2, 8], [1, 7], [12, 8]]) {
  const cur = await A.call("/api/world/build");
  const res = await A.call("/api/world/build", { op: "terrain", revision: cur.data.revision, mapId: homeMap, x: tx, y: ty, dz: 1 });
  if (res.data.ok) { heightCell = { x: tx, y: ty }; break; }
}
check("2a A raises a cell for the height test", !!heightCell, heightCell ? `cell=(${heightCell.x},${heightCell.y})` : "no candidate accepted");
let linkOk = false;
if (heightCell) {
  const cur = await A.call("/api/world/build");
  const res = await A.call("/api/world/build", { op: "terrain", revision: cur.data.revision, mapId: homeMap, x: heightCell.x, y: heightCell.y, set: { link: "stairs" } });
  linkOk = !!res.data.ok;
  if (!linkOk) {
    const cur2 = await A.call("/api/world/build");
    const res2 = await A.call("/api/world/build", { op: "place", revision: cur2.data.revision, itemId: "stairs-wood", mapId: homeMap, x: heightCell.x, y: heightCell.y, rot: 0 });
    linkOk = !!res2.data.ok;
  }
}
check("2b stairs link established on the raised cell", linkOk);
let aTop = null;
if (heightCell) {
  // 等 A 页面经房间广播应用完两条地形 op（z=1 且 link=stairs）再出发，
  // 否则页面本地地形尚无台阶连接，寻路必然失败（时序问题，非产品缺陷）。
  await until(aW.page, (cell) => { const c = window.__orbitMap.terrainCellAt(cell.x, cell.y); return c && c.z === 1 && c.link === "stairs" ? c : null; }, heightCell, 15000);
  await aW.page.evaluate((cell) => window.__orbitMap.moveTo(cell.x, cell.y), heightCell);
  aTop = await until(aW.page, (cell) => { const st = window.__orbitMap.actorState(); return st && Math.abs(st.x - cell.x) < 0.6 && Math.abs(st.y - cell.y) < 0.6 && st.pose.state === "idle" ? st : null; }, heightCell, 20000);
}
check("2c A climbs onto the raised cell", !!aTop);
const bTop = aTop && heightCell ? await until(bW.page, (cell) => { const r = window.__orbitMap.netState().remote; return r && Math.abs(r.x - cell.x) < 0.5 && Math.abs(r.y - cell.y) < 0.5 ? r : null; }, heightCell, 8000) : null;
check("2d B sees A on the raised cell (cross-height sync)", !!bTop);
let aCellZ = null;
if (heightCell) aCellZ = await aW.page.evaluate((cell) => window.__orbitMap.terrainCellAt(cell.x, cell.y), heightCell);
check("2e raised cell reads z=1 in A's world", !!aCellZ && aCellZ.z === 1, JSON.stringify(aCellZ));
if (bTop) await bW.page.screenshot({ path: shotsDir + "/stage17.7-height-sync.png" });
if (heightCell) { await aW.page.evaluate(() => window.__orbitMap.moveTo(6, 5)); await until(aW.page, () => { const st = window.__orbitMap.actorState(); return st && Math.abs(st.x - 6) < 0.4 && st.pose.state === "idle" ? st : null; }, null, 15000); }

// ---- 3. 建筑编辑同步（A 经 API 放置，B 页面不刷新可见） ----
const beforeDoc = await A.call("/api/world/build");
const placeRes = await A.call("/api/world/build", { op: "place", revision: beforeDoc.data.revision, itemId: "road-stone", mapId: homeMap, x: 4, y: 8, rot: 0 });
check("3a A place accepted", !!placeRes.data.ok, JSON.stringify(placeRes.data).slice(0, 160));
const bPlaced = await until(bW.page, () => { const s = window.__orbitMap.buildState(); return s && s.placed.some((i) => i.itemId === "road-stone" && i.x === 4 && i.y === 8) ? s : null; }, null, 12000);
check("3b B sees the placement without reload", !!bPlaced);
const aDocAfterPlace = await A.call("/api/world/build");
check("3c revisions agree", !!bPlaced && bPlaced.revision === aDocAfterPlace.data.revision, `B rev=${bPlaced && bPlaced.revision} server rev=${aDocAfterPlace.data.revision}`);

// ---- 4. 地形修改同步（A 抬升一格，B 地形一致） ----
let raisedCell = null, terrainRes = null;
for (const [tx, ty] of [[13, 7], [14, 7], [13, 8], [14, 8], [2, 8], [1, 7], [12, 8]]) {
  if (heightCell && tx === heightCell.x && ty === heightCell.y) continue;
  const cur = await A.call("/api/world/build");
  const res = await A.call("/api/world/build", { op: "terrain", revision: cur.data.revision, mapId: homeMap, x: tx, y: ty, dz: 1 });
  if (res.data.ok) { raisedCell = { x: tx, y: ty }; terrainRes = res; break; }
  terrainRes = res;
}
check("4a A terrain raise accepted", !!raisedCell, JSON.stringify(terrainRes && terrainRes.data).slice(0, 160));
let bTerrain = null;
if (raisedCell) {
  bTerrain = await until(bW.page, (cell) => { const z = window.__orbitMap.terrainCellAt(cell.x, cell.y); const s = window.__orbitMap.buildState(); return z && z.z === 1 && s ? { z, revision: s.revision } : null; }, raisedCell, 12000);
}
const aDocAfterTerrain = await A.call("/api/world/build");
check("4b B terrain matches (z=1, same revision)", !!bTerrain && bTerrain.revision === aDocAfterTerrain.data.revision, JSON.stringify(bTerrain));

// ---- 5. 刷新恢复 ----
const aPosBefore = await aW.page.evaluate(() => window.__orbitMap.actorState());
await aW.page.reload({ waitUntil: "domcontentloaded" });
await bW.page.reload({ waitUntil: "domcontentloaded" });
await netReady(aW.page); await netReady(bW.page);
const aRestored = await until(aW.page, (p) => { const s = window.__orbitMap.actorState(); const bs = window.__orbitMap.buildState(); return s && bs && bs.ready && Math.abs(s.x - p.x) < 0.6 && Math.abs(s.y - p.y) < 0.6 && bs.placed.some((i) => i.itemId === "road-stone") ? { s, bs } : null; }, { x: aPosBefore.x, y: aPosBefore.y }, 15000);
let aTerrainAfterReload = null;
if (raisedCell) aTerrainAfterReload = await aW.page.evaluate((cell) => window.__orbitMap.terrainCellAt(cell.x, cell.y), raisedCell);
check("5 refresh restores position, placement and terrain", !!aRestored && !!aTerrainAfterReload && aTerrainAfterReload.z === 1,
  `pos=(${aRestored && aRestored.s.x.toFixed(2)},${aRestored && aRestored.s.y.toFixed(2)}) terrainZ=${aTerrainAfterReload && aTerrainAfterReload.z}`);

// ---- 6. 断线恢复 ----
const docBeforeDrop = await A.call("/api/world/build");
await bW.ctx.close();
const bOffline = await until(aW.page, () => { const r = window.__orbitMap.netState().remote; return r && !r.online ? r : null; }, null, 15000);
check("6a A sees B offline after disconnect", !!bOffline);
const bW2 = await openWorld(B);
check("6b B reconnects and is seen online", !!(await netReady(bW2.page)));
const bResync = await until(bW2.page, (cell) => { const bs = window.__orbitMap.buildState(); if (!bs || !bs.ready) return null; const z = cell ? window.__orbitMap.terrainCellAt(cell.x, cell.y) : { z: 1 }; return bs.placed.filter((i) => i.itemId === "road-stone").length === 1 && z.z === 1 ? bs : null; }, raisedCell, 15000);
const docAfterReconnect = await A.call("/api/world/build");
check("6c state resynced, no duplicate placement, no extra charge",
  !!bResync && docAfterReconnect.data.revision === docBeforeDrop.data.revision && docAfterReconnect.data.dust === docBeforeDrop.data.dust && docAfterReconnect.data.placed.filter((i) => i.itemId === "road-stone").length === 1,
  `dust ${docBeforeDrop.data.dust} -> ${docAfterReconnect.data.dust}, rev ${docBeforeDrop.data.revision} -> ${docAfterReconnect.data.revision}`);

// ---- 7. 情侣隔离 ----
const cDoc = await C.call("/api/world/build");
const cW = await openWorld(C);
const cState = await until(cW.page, () => { const bs = window.__orbitMap.buildState(); return bs && bs.ready ? bs : null; }, null, 15000);
let cTerrain = null;
if (raisedCell) cTerrain = await cW.page.evaluate((cell) => window.__orbitMap.terrainCellAt(cell.x, cell.y), raisedCell);
check("7 couple isolation (no foreign placement, terrain untouched, own doc empty)",
  !!cState && cState.placed.length === 0 && !!cDoc.data.ok && (cDoc.data.placed || []).length === 0 && !!cTerrain && cTerrain.z === 0,
  `C placed=${cState && cState.placed.length} C terrainZ=${cTerrain && cTerrain.z}`);

const pageErrors = [...aW.errors, ...bW.errors, ...bW2.errors, ...cW.errors];
check("no page errors across sessions", pageErrors.length === 0, pageErrors.slice(0, 2).join(" | "));
console.log(failed ? `ACCEPT PROBLEMS ${failed}` : "ALL STAGE17.7 ACCEPT PASSED");
await browser.close();
process.exit(failed ? 1 : 0);
