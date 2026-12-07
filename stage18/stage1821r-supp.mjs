// 第 18.2.1 第二轮补充探针：选中/互动反馈图 + preview.html 抽屉打开实测。
import { createRequire } from "node:module";
const require = createRequire("/home/hatch/workspace/tools/pw/package.json");
const { chromium } = require("playwright-core");
const base = "http://127.0.0.1:8787";
const outDir = "/home/hatch/workspace/orbit-game/stage18";
const password = "Orbit-s182-Key9";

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
  return res.json().catch(() => ({}));
}
await call("/api/auth/login", { email: "orbit-182-shot-a@example.com", password });

const browser = await chromium.launch({ args: ["--no-sandbox"] });
const DAY = new Date("2026-12-09T13:00:00+08:00").getTime();
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true });
  await context.addInitScript((fixed) => { Date.now = () => fixed; }, DAY);
  await context.addCookies([{ name: "wm_sid", value: jar.get("wm_sid"), url: base, httpOnly: true, sameSite: "Lax" }]);
  const page = await context.newPage();
  page.on("pageerror", (e) => console.log("PAGEERROR", String(e && e.message || e)));
  await page.goto(base + "/world", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.__orbitMap && window.__orbitMap.interactState && window.__orbitMap.interactState().mapId, null, { timeout: 20000 });
  await page.waitForTimeout(3000);
  const guide = page.locator("#guideClose");
  if (await guide.isVisible().catch(() => false)) await guide.click().catch(() => {});
  // 走到纪念树互动点，等待互动气泡出现（选中/可互动反馈）
  await page.evaluate(() => window.__orbitMap.approach("y2-int-tree"));
  const shown = await (async () => {
    const end = Date.now() + 30000;
    while (Date.now() < end) {
      const v = await page.evaluate(() => {
        const el = document.getElementById("interact");
        return el && !el.hidden ? el.textContent.slice(0, 60) : null;
      }).catch(() => null);
      if (v) return v;
      await page.waitForTimeout(300);
    }
    return null;
  })();
  console.log("interact bubble:", shown);
  await page.waitForTimeout(600);
  await page.screenshot({ path: outDir + "/stage18.2.1r-interact.png" });
  console.log("interactState:", JSON.stringify(await page.evaluate(() => window.__orbitMap.interactState().targetId)));
  await context.close();
}
{
  const url = "file:///home/hatch/workspace/orbit-ref1821/ORBIT-18.2.1-%E8%A7%86%E8%A7%89%E5%8F%82%E8%80%83%E5%8C%85/preview.html";
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const page = await context.newPage();
  await page.goto(url, { waitUntil: "load" });
  await page.waitForTimeout(1000);
  const navInfo = await page.evaluate(() => {
    const btns = [...document.querySelectorAll("button")].map((b) => ({ t: b.textContent.trim().slice(0, 8), cls: b.className }));
    return btns;
  });
  console.log("preview buttons:", JSON.stringify(navInfo));
  // 逐个尝试底部按钮，找到能打开 sheet 的那个
  const count = await page.locator("button").count();
  let opened = null;
  for (let i = 0; i < count; i += 1) {
    await page.locator("button").nth(i).click().catch(() => {});
    await page.waitForTimeout(500);
    const state = await page.evaluate(() => {
      const s = document.getElementById("sheet");
      if (!s) return null;
      const r = s.getBoundingClientRect();
      return { cls: s.className, visible: r.height > 30 && getComputedStyle(s).visibility !== "hidden" && getComputedStyle(s).opacity !== "0", h: Math.round(r.height) };
    });
    if (state && state.visible) { opened = { i, state }; break; }
  }
  console.log("preview sheet open attempt:", JSON.stringify(opened));
  if (opened) {
    await page.screenshot({ path: outDir + "/stage18.2.1r-preview-sheet.png" });
    const closeBtn = page.locator("#close");
    if (await closeBtn.count()) {
      await closeBtn.first().click().catch(() => {});
      await page.waitForTimeout(500);
      const after = await page.evaluate(() => {
        const s = document.getElementById("sheet");
        const r = s.getBoundingClientRect();
        return { cls: s.className, h: Math.round(r.height) };
      });
      console.log("preview sheet after close:", JSON.stringify(after));
    }
  }
  await context.close();
}
await browser.close();
console.log("SUPP DONE");
