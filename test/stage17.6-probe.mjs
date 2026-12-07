// 第 17.6 阶段交互自测（Playwright，本地服务 + 本地库）：
// 点地面移动 / 点伴侣出互动菜单 / 捏合缩放 / 建造资产栏可见，并产出四张验收截图。
// 运行：node test/stage17.6-probe.mjs（需要本地 wrangler dev 在 127.0.0.1:8787）
import { createRequire } from "node:module";
const require = createRequire("/home/hatch/workspace/tools/pw/package.json");
const { chromium } = require("playwright-core");

const base = "http://127.0.0.1:8787";
const shotsDir = "/home/hatch/workspace/orbit-game/stage17";
const stamp = Date.now().toString(36);
const password = "Orbit-" + stamp + "-Key9";
let failed = 0;
function check(name, cond, extra) {
  if (!cond) { failed += 1; console.log("FAIL", name, extra || ""); }
  else console.log("PASS", name);
}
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

const a = client();
const b = client();
await a.call("/api/auth/register", { email: "orbit-probe176-" + stamp + "-a@example.com", password, nickName: "星星" });
await b.call("/api/auth/register", { email: "orbit-probe176-" + stamp + "-b@example.com", password, nickName: "月月" });
const invite = await a.call("/api/couple/invites", {});
await b.call("/api/couple/accept", { code: invite.data.invite.code });

const browser = await chromium.launch({ args: ["--no-sandbox"] });
async function openWorld(jar, extra) {
  const context = await browser.newContext(Object.assign({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true }, extra || {}));
  await context.addCookies([{ name: "wm_sid", value: jar.get("wm_sid"), url: base, httpOnly: true, sameSite: "Lax" }]);
  const page = await context.newPage();
  page.on("pageerror", (error) => console.log("PAGEERROR", String(error && error.message || error)));
  await page.goto(base + "/world", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.__orbitMap && window.__orbitMap.actorState, null, { timeout: 20000 });
  return { context, page };
}

const A = await openWorld(a.jar);
const B = await openWorld(b.jar);
await A.page.waitForFunction(() => window.__orbitNet && window.__orbitNet.ready, null, { timeout: 20000 });
await B.page.waitForFunction(() => window.__orbitNet && window.__orbitNet.ready, null, { timeout: 20000 });
await A.page.waitForTimeout(3500);

// HUD 全貌检查 + 竖屏探索截图
const hud = await A.page.evaluate(() => {
  const label = (node) => ((node.querySelector(".btn-label") || node).textContent || "").trim();
  return {
    left: [...document.querySelectorAll("#tabBar .tab-btn")].map(label),
    right: [...document.querySelectorAll("#camCluster .cam-btn")].map(label),
    weather: (document.getElementById("weatherChip").textContent || "").trim(),
    home: (document.getElementById("homeName").textContent || "").trim(),
    days: (document.getElementById("homeDays").textContent || "").trim(),
    mapH: document.getElementById("map").getBoundingClientRect().height,
    look: window.__orbitMap.lookState()
  };
});
check("tab bar entries", hud.left.join(",") === "生活,建造,互动,手账,背包", hud.left.join(","));
check("camera cluster entries", hud.right.length === 4 && hud.right.includes("全景") && hud.right.includes("跟随"), hud.right.join(","));
check("weather chip filled", hud.weather.length >= 5 && hud.weather.includes("·"), hud.weather);
check("home chip filled", hud.home.length > 0 && hud.home !== "ORBIT · OUR LIFE", hud.home + " / " + hud.days);
check("canvas is fullscreen", Math.abs(hud.mapH - 844) <= 1, String(hud.mapH));
check("look exposes phase", ["dawn", "noon", "dusk", "night"].includes(hud.look.phase), hud.look.phase);
await A.page.screenshot({ path: shotsDir + "/stage17.6-hud.png" });
console.log("hud shot saved");

// 点地面 -> 角色移动
const before = await A.page.evaluate(() => window.__orbitMap.actorState());
const tapPoint = await A.page.evaluate((pos) => window.__orbitMap.worldToClient(pos.x + 2.6, pos.y + 1.6), before);
await A.page.mouse.click(tapPoint.x, tapPoint.y);
let moved = false;
for (let i = 0; i < 30 && !moved; i += 1) {
  await A.page.waitForTimeout(250);
  const now = await A.page.evaluate(() => window.__orbitMap.actorState());
  if (Math.abs(now.x - before.x) + Math.abs(now.y - before.y) > 0.3) moved = true;
}
check("tap ground moves actor", moved);

// 点伴侣 -> 互动菜单
await A.page.waitForFunction(() => {
  const net = window.__orbitMap.netState();
  return net && net.remote && net.remote.x != null;
}, null, { timeout: 15000 });
const partnerPoint = await A.page.evaluate(() => {
  const remote = window.__orbitMap.netState().remote;
  return window.__orbitMap.worldToClient(remote.x + 0.4, remote.y + 0.4);
});
await A.page.mouse.click(partnerPoint.x, partnerPoint.y);
let menuShown = false;
for (let i = 0; i < 20 && !menuShown; i += 1) {
  await A.page.waitForTimeout(250);
  menuShown = await A.page.evaluate(() => {
    const box = document.getElementById("coopbox");
    return box && !box.hidden && box.children.length > 0;
  });
}
check("tap partner opens coop menu", menuShown);
if (menuShown) await A.page.keyboard.press("Escape").catch(() => {});
await A.page.evaluate(() => { const box = document.getElementById("coopbox"); if (box) box.hidden = true; });

// 捏合 -> zoom 变化且不触发走路（先等角色站稳，避免上一步走向伴侣的余程干扰）
for (let i = 0; i < 40; i += 1) {
  const pose = await A.page.evaluate(() => window.__orbitMap.actorState().pose.state);
  if (pose === "idle") break;
  await A.page.waitForTimeout(250);
}
const pinch = await A.page.evaluate(() => {
  const beforeState = window.__orbitMap.actorState();
  const canvas = document.getElementById("map");
  const rect = canvas.getBoundingClientRect();
  const fire = (type, id, x, y) => canvas.dispatchEvent(new PointerEvent(type, {
    bubbles: true, pointerId: id, pointerType: "touch", clientX: x, clientY: y, isPrimary: id === 1
  }));
  fire("pointerdown", 1, rect.left + 120, rect.top + 300);
  fire("pointerdown", 2, rect.left + 190, rect.top + 340);
  fire("pointermove", 2, rect.left + 280, rect.top + 420);
  fire("pointerup", 1, rect.left + 120, rect.top + 300);
  fire("pointerup", 2, rect.left + 280, rect.top + 420);
  const afterState = window.__orbitMap.actorState();
  return { zoom: beforeState.camera.zoom, next: afterState.camera.zoom, state: afterState.pose.state, was: beforeState.pose.state };
});
check("pinch zooms without walking", Math.abs(pinch.next - pinch.zoom) > 0.01 && pinch.state === pinch.was && pinch.state === "idle", JSON.stringify(pinch));

// 建造模式 -> 底部资产栏 + 工具行 + 建造截图
await A.page.locator("#buildToggle").click();
await A.page.waitForFunction(() => window.__orbitMap.buildState().mode === true && !document.getElementById("buildbar").hidden, null, { timeout: 10000 });
await A.page.waitForTimeout(1200);
const build = await A.page.evaluate(() => {
  const rail = document.querySelector(".build-rail");
  const imgs = rail ? [...rail.querySelectorAll("img")] : [];
  return {
    items: rail ? rail.children.length : 0,
    loadedImgs: imgs.filter((img) => img.complete && img.naturalWidth > 0).length,
    confirm: !!document.getElementById("buildConfirm"),
    cats: document.querySelectorAll(".build-cats button").length,
    tools: [...document.querySelectorAll(".build-toolsrow button")].map((n) => n.textContent.trim())
  };
});
check("build asset rail has items", build.items >= 5, JSON.stringify(build));
check("build thumbnails are real images", build.loadedImgs >= 3, String(build.loadedImgs));
check("build tools present", build.confirm && build.cats === 10 && build.tools.join(",").includes("旋转") && build.tools.join(",").includes("撤销"), JSON.stringify(build.tools));
await A.page.screenshot({ path: shotsDir + "/stage17.6-build.png" });
console.log("build shot saved");
await A.page.locator("#buildToggle").click();
await A.page.waitForTimeout(600);

// 横屏截图
await A.page.setViewportSize({ width: 844, height: 390 });
await A.page.waitForTimeout(1500);
await A.page.screenshot({ path: shotsDir + "/stage17.6-wide.png" });
console.log("wide shot saved");
await A.context.close();
await B.context.close();

// 夜晚截图：注入固定时间（本地 22:40）覆盖 Date.now，引擎时段判定走 applyLook(Date.now())
const nightFixed = new Date("2026-12-07T22:40:00+08:00").getTime();
const nightContext = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true });
await nightContext.addInitScript((fixed) => { Date.now = () => fixed; }, nightFixed);
await nightContext.addCookies([{ name: "wm_sid", value: a.jar.get("wm_sid"), url: base, httpOnly: true, sameSite: "Lax" }]);
const nightPage = await nightContext.newPage();
nightPage.on("pageerror", (error) => console.log("PAGEERROR(night)", String(error && error.message || error)));
await nightPage.goto(base + "/world", { waitUntil: "domcontentloaded" });
await nightPage.waitForFunction(() => window.__orbitMap && window.__orbitMap.lookState, null, { timeout: 20000 });
await nightPage.waitForTimeout(3000);
const nightLook = await nightPage.evaluate(() => window.__orbitMap.lookState());
check("injected time yields night phase", nightLook.phase === "night" && nightLook.night === true, JSON.stringify({ phase: nightLook.phase, night: nightLook.night }));
await nightPage.screenshot({ path: shotsDir + "/stage17.6-night.png" });
console.log("night shot saved");
await nightContext.close();

await browser.close();
if (failed) { console.error("PROBE PROBLEMS", failed); process.exitCode = 1; }
else console.log("ALL STAGE17.6 PROBE PASSED");
