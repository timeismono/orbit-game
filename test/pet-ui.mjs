import playwright from "file:///d:/ai/grok/winter-qa/node_modules/playwright/index.js";

const { chromium } = playwright;
const base = process.env.ORBIT_BASE || "http://127.0.0.1:8787";
const stamp = Date.now().toString(36);
const password = "Orbit-" + stamp + "-Key9";
let failed = 0;

function check(name, cond) {
  if (!cond) {
    failed += 1;
    console.error("FAIL", name);
  } else console.log("PASS", name);
}
function client() {
  const jar = new Map();
  async function call(path, body) {
    const headers = { cookie: [...jar].map(([key, value]) => key + "=" + value).join("; ") };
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
async function until(page, predicate, timeout) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    const value = await page.evaluate(predicate);
    if (value) return value;
    await page.waitForTimeout(200);
  }
  return null;
}

async function main() {
  const browser = await chromium.launch({ headless: true, channel: "msedge" });
  try {
    const a = client();
    const b = client();
    const email = (suffix) => "orbit-petui-" + stamp + "-" + suffix + "@example.com";
    if (!(await a.call("/api/auth/register", { email: email("a"), password, nickName: "甲" })).data.ok) throw new Error("register");
    if (!(await b.call("/api/auth/register", { email: email("b"), password, nickName: "乙" })).data.ok) throw new Error("register");
    const code = (await a.call("/api/couple/invites", {})).data.invite.code;
    if (!(await b.call("/api/couple/accept", { code })).data.ok) throw new Error("bind");
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await context.addCookies([{ name: "wm_sid", value: a.jar.get("wm_sid"), url: base, httpOnly: true, sameSite: "Lax" }]);
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(String(error && error.message || error)));
    await page.goto(base + "/world", { waitUntil: "domcontentloaded" });
    const ready = await until(page, () => {
      const state = window.__orbitMap && window.__orbitMap.petState && window.__orbitMap.petState();
      return !!(state && state.ready && state.atlas && state.name === "蓝铃" && state.w > 0);
    }, 12000);
    check("cat is on the map", !!ready);
    const frames = [];
    for (let i = 0; i < 8; i += 1) {
      frames.push(await page.evaluate(() => {
        const state = window.__orbitMap.petState();
        return state ? state.frame : -1;
      }));
      await page.waitForTimeout(180);
    }
    check("animation changes frame", new Set(frames).size >= 2 && frames.every((frame) => frame >= 0));
    await page.evaluate(() => {
      if (window.__orbitMap.interactState().mapId === "yard-2") window.__orbitMap.approach("y2-int-cat");
    });
    await until(page, () => {
      const state = window.__orbitMap.petState();
      if (!state) return false;
      const point = window.__orbitMap.worldToClient(state.x + state.w / 2, state.y + state.h * 0.42);
      return point.x > 8 && point.x < 382 && point.y > 8 && point.y < 700;
    }, 20000);
    const spot = await page.evaluate(() => {
      const state = window.__orbitMap.petState();
      const rect = document.getElementById("map").getBoundingClientRect();
      const point = window.__orbitMap.worldToClient(state.x + state.w / 2, state.y + state.h * 0.42);
      return { x: point.x - rect.left, y: point.y - rect.top, width: rect.width, height: rect.height };
    });
    const x = Math.max(2, Math.min(spot.width - 2, spot.x));
    const y = Math.max(2, Math.min(spot.height - 2, spot.y));
    await page.locator("#map").click({ position: { x, y }, force: true });
    await page.waitForSelector("#petbox:not([hidden])", { timeout: 4000 }).catch(() => null);
    const opened = await page.locator("#petbox").isVisible();
    if (!opened) {
      await page.locator("#livingToggle").click();
      await page.locator("#petToggle").click({ force: true });
    }
    await page.waitForSelector("#petbox:not([hidden])");
    check("cat click opens care", opened);
    check("care copy", await page.locator("#petbox").innerText().then((text) => text.includes("蓝铃") && text.includes("不需要按时喂") && text.includes("抚摸")));
    await page.locator("#petbox").getByRole("button", { name: "抚摸", exact: true }).click({ force: true });
    const raised = await until(page, () => {
      const state = window.__orbitMap.petState();
      return state && state.bond >= 1 ? state.bond : 0;
    }, 8000);
    check("one stroke from the panel", raised === 1);
    await page.locator("#petbox").getByRole("button", { name: "抚摸", exact: true }).click({ force: true });
    await page.waitForTimeout(700);
    const stayed = await page.evaluate(() => window.__orbitMap.petState().bond);
    check("another stroke does not raise bond", stayed === 1);
    const partner = await b.call("/api/world/pet");
    check("partner shares the cat", partner.status === 200 && partner.data.bond === 1 && partner.data.name === "蓝铃");
    check("no page errors", errors.length === 0);
    if (failed) {
      console.error("PROBLEMS", failed);
      console.error("FRAMES", frames.join(","));
      console.error("ERRORS", errors.join(" | "));
      process.exitCode = 1;
    } else console.log("ALL PET UI PASSED");
  } finally {
    await browser.close();
  }
}
main().catch((error) => {
  console.error("FAIL setup", error && error.message);
  process.exitCode = 1;
});
