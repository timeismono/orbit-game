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
    const email = (suffix) => "orbit-buildui-" + stamp + "-" + suffix + "@example.com";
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
    const ready = await until(page, () => window.__orbitMap && window.__orbitMap.buildState && window.__orbitMap.buildState().ready && window.__orbitMap.buildState().catalog.length >= 12, 12000);
    check("build data loaded", !!ready);
    await page.locator("#buildToggle").click();
    await page.waitForSelector("#buildbar:not([hidden])");
    check("build mode open", await page.locator("#buildbar").innerText().then((text) => text.includes("星尘")));
    await page.getByRole("button", { name: "石板路 4" }).click();
    const draft = await page.evaluate(() => window.__orbitMap.buildState().draft);
    check("preview shown", !!draft && draft.itemId === "road-stone");
    const from = await page.evaluate(() => {
      const current = window.__orbitMap.buildState().draft;
      return window.__orbitMap.worldToClient(current.x + 0.5, current.y + 0.5);
    });
    const to = await page.evaluate(() => window.__orbitMap.worldToClient(4.5, 8.5));
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 10 });
    await page.mouse.up();
    const moved = await page.evaluate(() => window.__orbitMap.buildState().draft);
    check("drag snaps to the cell", !!moved && moved.x === 4 && moved.y === 8 && moved.valid);
    await page.getByRole("button", { name: "取消" }).click();
    const cancelled = await page.evaluate(() => window.__orbitMap.buildState());
    check("cancel removes the preview", !cancelled.draft && cancelled.dust === 60 && cancelled.placed.length === 0);
    await page.getByRole("button", { name: "石板路 4" }).click();
    await page.evaluate(() => window.__orbitMap.moveDraft(4, 8));
    await page.getByRole("button", { name: "确认" }).click();
    const placed = await until(page, () => {
      const state = window.__orbitMap.buildState();
      return state.placed.some((item) => item.itemId === "road-stone" && item.x === 4 && item.y === 8) ? state : null;
    }, 8000);
    check("confirm spends dust", !!placed && placed.dust === 56);
    await page.reload({ waitUntil: "domcontentloaded" });
    const restored = await until(page, () => {
      const state = window.__orbitMap && window.__orbitMap.buildState && window.__orbitMap.buildState();
      return state && state.ready && state.placed.some((item) => item.itemId === "road-stone" && item.x === 4) ? state : null;
    }, 12000);
    check("refresh restores the road", !!restored && restored.dust === 56);
    await page.locator("#buildToggle").click();
    await page.getByRole("button", { name: "木围栏 6" }).click();
    await page.evaluate(() => window.__orbitMap.moveDraft(8, 8));
    await page.getByRole("button", { name: "确认" }).click();
    const fenced = await until(page, () => window.__orbitMap.buildState().placed.some((item) => item.itemId === "fence-wood"), 8000);
    check("fence placed", !!fenced);
    await page.locator("#buildToggle").click();
    const blocked = await page.evaluate(() => window.__orbitMap.moveTo(8, 8));
    check("fence stops walking", blocked && blocked.ok === false && blocked.reason === "blocked");
    await page.locator("#buildToggle").click();
    const roadId = await page.evaluate(() => window.__orbitMap.buildState().placed.find((item) => item.itemId === "road-stone").id);
    await page.evaluate((id) => {
      const point = window.__orbitMap.worldToClient(4.5, 8.5);
      return point && id;
    }, roadId);
    await page.evaluate((id) => {
      const view = window.__orbitMap;
      const placed = view.buildState().placed.find((item) => item.id === id);
      view.moveDraft(placed.x, placed.y);
    }, roadId);
    const lifted = await page.evaluate((id) => {
      const canvas = document.getElementById("map");
      const point = window.__orbitMap.worldToClient(4.2, 8.2);
      canvas.dispatchEvent(new PointerEvent("pointerdown", { clientX: point.x, clientY: point.y, pointerId: 1, bubbles: true }));
      canvas.dispatchEvent(new PointerEvent("pointerup", { clientX: point.x, clientY: point.y, pointerId: 1, bubbles: true }));
      const draft = window.__orbitMap.buildState().draft;
      return !!(draft && draft.movingId === id);
    }, roadId);
    check("existing piece can be picked up", lifted);
    await page.getByRole("button", { name: "收回" }).click();
    const stored = await until(page, () => {
      const state = window.__orbitMap.buildState();
      return state.stock["road-stone"] === 1 && !state.placed.some((item) => item.itemId === "road-stone") ? state : null;
    }, 8000);
    check("recycle returns it to the warehouse", !!stored && stored.dust === 50);
    await page.reload({ waitUntil: "domcontentloaded" });
    const kept = await until(page, () => {
      const state = window.__orbitMap && window.__orbitMap.buildState && window.__orbitMap.buildState();
      return state && state.ready && state.stock["road-stone"] === 1 ? state : null;
    }, 12000);
    check("warehouse survives refresh", !!kept);
    await page.evaluate(() => window.__orbitMap.approach("int-house"));
    const atDoor = await until(page, () => {
      const box = document.getElementById("interact");
      return box && !box.hidden && box.textContent.includes("进入");
    }, 12000);
    check("reached the house", !!atDoor);
    if (atDoor) await page.getByRole("button", { name: "进入", exact: true }).click();
    const inside = await until(page, () => window.__orbitMap.buildState().mapId === "house-1", 8000);
    check("inside the house", !!inside);
    if (inside) {
      await page.locator("#buildToggle").click();
      await page.getByRole("button", { name: "青砖地板 10" }).click();
      const floored = await until(page, () => window.__orbitMap.buildState().floorId === "floor-brick", 8000);
      check("floor changed", !!floored);
      await page.getByRole("button", { name: "双人床 20" }).click();
      await page.evaluate(() => window.__orbitMap.moveDraft(2, 2));
      await page.getByRole("button", { name: "确认" }).click();
      const bed = await until(page, () => window.__orbitMap.buildState().placed.some((item) => item.itemId === "bed-soft" && item.mapId === "house-1"), 8000);
      check("bed placed inside", !!bed);
      await page.reload({ waitUntil: "domcontentloaded" });
      const back = await until(page, () => {
        const state = window.__orbitMap && window.__orbitMap.buildState && window.__orbitMap.buildState();
        return state && state.ready && state.floorId === "floor-brick" && state.placed.some((item) => item.itemId === "bed-soft") ? state : null;
      }, 12000);
      check("interior survives refresh", !!back && back.wallId === "wall-plain");
    }
    check("page stays quiet", errors.length === 0);
  } finally {
    await browser.close();
  }
  if (failed) {
    console.error("PROBLEMS", failed);
    process.exitCode = 1;
  } else console.log("ALL BUILD UI PASSED");
}
main().catch((error) => {
  console.error("FAIL setup", error && error.message);
  process.exitCode = 1;
});
