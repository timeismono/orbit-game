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
function count(data, id) {
  const row = (data.resources || []).find((item) => item.id === id);
  return row ? row.count : 0;
}

async function main() {
  const browser = await chromium.launch({ headless: true, channel: "msedge" });
  try {
    const a = client();
    const b = client();
    const email = (suffix) => "orbit-farmui-" + stamp + "-" + suffix + "@example.com";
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
      const data = window.__orbitMap && window.__orbitMap.farmState && window.__orbitMap.farmState();
      const wood = data && (data.resources || []).find((item) => item.id === "wood");
      return !!(wood && wood.count === 6);
    }, 12000);
    check("farm data loaded", !!ready);
    await page.locator("#livingToggle").click();
    await page.locator("#farmToggle").click();
    await page.waitForSelector("#farmbox:not([hidden])");
    check("field copy", await page.locator("#farmbox").innerText().then((text) => text.includes("不会枯萎") && text.includes("生菜种子")));
    await page.getByRole("button", { name: "种下生菜" }).first().click({ force: true });
    const planted = await until(page, () => {
      const data = window.__orbitMap.farmState();
      const seed = data && (data.resources || []).find((item) => item.id === "seed-lettuce");
      return seed && seed.count === 1 ? seed.count : 0;
    }, 8000);
    check("plant from the panel", planted === 1);
    await page.getByRole("button", { name: "拾取树枝和石子" }).click({ force: true });
    const gathered = await until(page, () => {
      const data = window.__orbitMap.farmState();
      const wood = data && (data.resources || []).find((item) => item.id === "wood");
      return wood && wood.count === 7 ? wood.count : 0;
    }, 8000);
    check("gather once", gathered === 7);
    const waiting = page.getByRole("button", { name: "过一会儿可以再拾取" });
    check("gather cannot repeat immediately", await waiting.isDisabled());
    await page.reload({ waitUntil: "domcontentloaded" });
    const restored = await until(page, () => {
      const data = window.__orbitMap && window.__orbitMap.farmState && window.__orbitMap.farmState();
      const seed = data && (data.resources || []).find((item) => item.id === "seed-lettuce");
      const wood = data && (data.resources || []).find((item) => item.id === "wood");
      return !!(seed && seed.count === 1 && wood && wood.count === 7);
    }, 12000);
    check("refresh keeps the spent seed and gathered wood", !!restored);
    await page.locator("#livingToggle").click();
    await page.locator("#farmToggle").click();
    await page.waitForSelector("#farmbox:not([hidden])");
    const text = await page.locator("#farmbox").innerText();
    check("crop is still growing", (text.includes("分钟") || text.includes("小时")) && await page.getByRole("button", { name: "收获生菜" }).count() === 0);
    const api = await a.call("/api/world/farm");
    check("api agrees after reload", count(api.data, "seed-lettuce") === 1 && count(api.data, "crop-lettuce") === 0 && count(api.data, "wood") === 7);
    const partner = await b.call("/api/world/farm");
    check("partner shares the field", count(partner.data, "seed-lettuce") === 1 && count(partner.data, "wood") === 7 && partner.data.plots.some((item) => item.cropId === "lettuce"));
    check("no page errors", errors.length === 0);
    if (failed) {
      console.error("PROBLEMS", failed);
      process.exitCode = 1;
    } else console.log("ALL FARM UI PASSED");
  } finally {
    await browser.close();
  }
}
main().catch((error) => {
  console.error("FAIL setup", error && error.message);
  process.exitCode = 1;
});
