// 20.4B：情侣状态位 HUD 布局体检（紧凑横屏 667×375 / 844×390 / 932×430）
// 强制显示 #partnerStatus，检查与既有 HUD 锚点是否重叠。
import playwright from "file:///d:/ai/grok/winter-qa/node_modules/playwright/index.js";

const BASE = "http://127.0.0.1:8787";
const SIZES = [[667, 375], [844, 390], [932, 430]];
const IDS = [
  "#hudCouple", "#partnerStatus", "#hudMode", "#hudOpMode", "#netState",
  "#hudTopRight", "#joyBase", "#hotbar", "#buildPanel", "#hudActions", "#hudToast"
];

function overlap(a, b) {
  if (!a || !b) return false;
  return a.x < b.x + b.width && b.x < a.x + a.width
    && a.y < b.y + b.height && b.y < a.y + a.height;
}

const browser = await playwright.chromium.launch({ channel: "msedge" });
let failures = 0;
for (const [w, h] of SIZES) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/world`, { waitUntil: "load" });
  await page.waitForTimeout(800);
  const enter = await page.$("#enterBtn");
  if (enter) await enter.click();
  await page.waitForFunction(() => !!window.__orbit3d, null, { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(2000);
  const boxes = await page.evaluate((ids) => {
    const out = {};
    for (const id of ids) {
      const el = document.querySelector(id);
      if (!el) { out[id] = null; continue; }
      const style = getComputedStyle(el);
      const hidden = el.hasAttribute("hidden") || style.display === "none";
      if (hidden) { out[id] = null; continue; }
      const r = el.getBoundingClientRect();
      out[id] = r.width > 0 && r.height > 0
        ? { x: r.x, y: r.y, width: r.width, height: r.height } : null;
    }
    return out;
  }, IDS);
  // 强制显示情侣状态位后再量一次
  const partnerBox = await page.evaluate(() => {
    const el = document.querySelector("#partnerStatus");
    if (!el) return null;
    el.hidden = false;
    el.textContent = "小星 · 在线 · 同世界 · 12.5m";
    el.dataset.tone = "ok";
    const r = el.getBoundingClientRect();
    return { x: r.x, y: r.y, width: r.width, height: r.height };
  });
  const hits = [];
  for (const id of IDS) {
    if (id === "#partnerStatus") continue;
    if (overlap(partnerBox, boxes[id])) hits.push(id);
  }
  const okLayout = hits.length === 0;
  if (!okLayout) failures += 1;
  console.log(`${okLayout ? "PASS" : "FAIL"} ${w}x${h}  partnerStatus=${JSON.stringify(partnerBox)} overlaps=${hits.join(",") || "无"}`);
  await ctx.close();
}
await browser.close();
console.log(failures === 0 ? "=== 情侣状态位布局体检全部通过 ===" : `=== 布局体检失败 ${failures} 项 ===`);
process.exit(failures === 0 ? 0 : 1);
