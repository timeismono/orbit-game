// 第 18.2 阶段截图脚本：同一对测试情侣、同一 yard-2 场景，注入 Date.now
// 切换时段/天气，拍 before/after 对照与六场景图。用法：
//   node stage17/stage182-shots.mjs before|after
// 需要本地 wrangler dev（127.0.0.1:8787, LOCAL_AUTH）+ 本地 D1。
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
const require = createRequire("/home/hatch/workspace/tools/pw/package.json");
const { chromium } = require("playwright-core");

const base = "http://127.0.0.1:8787";
const outDir = "/home/hatch/workspace/orbit-game/stage18";
const label = process.argv[2] || "after";
const WRANGLER = "/home/hatch/workspace/tools/wrangler4/node_modules/.bin/wrangler";
const stamp = "s182";
const password = "Orbit-s182-Key9";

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
  const file = "/tmp/orbit-182-sql.sql";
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
// 截图布置：给足星尘（仅本地测试库），室内摆满家具（已摆的会因重叠被拒，忽略）。
sql("UPDATE couple_builds SET dust = 999 WHERE dust < 999");
async function place(itemId, x, y) {
  const doc = (await a.call("/api/world/build")).data;
  const res = await a.call("/api/world/build", { op: "place", revision: doc.revision, itemId, mapId: "house-1", x, y, rot: 0 });
  console.log("place", itemId, res.status, res.data.ok ? "ok" : JSON.stringify(res.data).slice(0, 120));
}
let doc = (await a.call("/api/world/build")).data;
const placedIds = new Set((doc.placed || []).filter((p) => p.mapId === "house-1").map((p) => p.itemId));
if (!placedIds.has("bed-soft")) await place("bed-soft", 1, 1);
if (!placedIds.has("sofa-soft")) await place("sofa-soft", 4, 1);
if (!placedIds.has("shelf-book")) await place("shelf-book", 6, 1);
if (!placedIds.has("table-small")) await place("table-small", 5, 3);
if (!placedIds.has("chair-wood")) await place("chair-wood", 4, 3);
if (!placedIds.has("kitchen-set")) await place("kitchen-set", 1, 4);

const browser = await chromium.launch({ args: ["--no-sandbox"] });
async function openWorld(fixedMs) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true });
  if (fixedMs) await context.addInitScript((fixed) => { Date.now = () => fixed; }, fixedMs);
  await context.addCookies([{ name: "wm_sid", value: a.jar.get("wm_sid"), url: base, httpOnly: true, sameSite: "Lax" }]);
  const page = await context.newPage();
  page.on("pageerror", (error) => console.log("PAGEERROR", String(error && error.message || error)));
  await page.goto(base + "/world", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.__orbitMap && window.__orbitMap.interactState && window.__orbitMap.interactState().mapId, null, { timeout: 20000 });
  await page.waitForTimeout(3200);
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
async function walkTo(page, tx, ty, timeout) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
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
const T = (s) => new Date(s).getTime();
const scenes = [
  ["day", T("2026-12-09T13:00:00+08:00")],
  ["dawn", T("2026-12-09T07:30:00+08:00")],
  ["dusk", T("2026-12-09T17:45:00+08:00")],
  ["night", T("2026-12-09T22:40:00+08:00")],
  ["rain", T("2026-12-07T13:00:00+08:00")],
  ["snow", T("2026-12-12T13:00:00+08:00")]
];
for (const [name, fixed] of scenes) {
  const { context, page } = await openWorld(fixed);
  // 位置跨场景持久化：上一轮若停在室内，先出门回 yard-2 再拍。
  const startMap = await page.evaluate(() => window.__orbitMap.interactState().mapId);
  if (startMap === "house-1") {
    await page.evaluate(() => window.__orbitMap.approach("int-door"));
    const leaveBox = await until(page, () => {
      const box = document.getElementById("interact");
      return box && !box.hidden && box.textContent.includes("离开") ? true : null;
    }, 15000);
    if (leaveBox) {
      await page.locator("#interact button").first().click();
      await until(page, () => window.__orbitMap.interactState().mapId === "yard-2" ? true : null, 10000);
      await page.waitForTimeout(1200);
    }
    console.log("exited house for scene", name);
  }
  const look = await page.evaluate(() => window.__orbitMap.lookState());
  await page.screenshot({ path: outDir + "/stage18.2-" + label + "-" + name + ".png" });
  console.log("shot", name, JSON.stringify(look));
  if (name === "day") {
    const east = await walkTo(page, 13, 8, 60000);
    console.log("river walk", east ? east.x + "," + east.y : "timeout");
    await page.waitForTimeout(800);
    await page.screenshot({ path: outDir + "/stage18.2-" + label + "-river.png" });
    // 室内：回住宅进入
    await page.evaluate(() => window.__orbitMap.approach("y2-int-house"));
    const doorBox = await until(page, () => {
      const box = document.getElementById("interact");
      return box && !box.hidden && box.textContent.includes("进入") ? true : null;
    }, 25000);
    if (doorBox) {
      await page.getByRole("button", { name: "进入", exact: true }).click();
      const inside = await until(page, () => window.__orbitMap.interactState().mapId === "house-1" ? true : null, 10000);
      console.log("interior entered", !!inside);
      await page.waitForTimeout(1500);
      await page.screenshot({ path: outDir + "/stage18.2-" + label + "-interior.png" });
    } else console.log("interior door not reached");
  }
  await context.close();
}
await browser.close();
console.log("DONE", label);
