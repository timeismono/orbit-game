// ORBIT 乐观放置+乐观拆除 · 延迟模拟 E2E + 真实引擎截图证据
// 真实本地服务端（wrangler dev + 独立测试库）+ 真实情侣世界登录，
// 用 Playwright route 给 /api/orbit3/build 与 demolition/complete
// 注入可控延迟，证明：点按→方块上屏不等响应、确认后状态一致、
// 冲突回滚可见+toast、拆除会话提前建立后 complete 无 NOT_READY。
// 用法：ORBIT_BASE=http://127.0.0.1:8788 node stage20.4b-optimistic/e2e-latency.mjs
import { chromium } from "/home/hatch/workspace/tools/pw/node_modules/playwright-core/index.mjs";
import { writeFileSync } from "node:fs";

const BASE = process.env.ORBIT_BASE || "http://127.0.0.1:8788";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const stamp = Date.now().toString(36);
const password = "Orbit-" + stamp + "-Key9";
const report = { base: BASE, stamp, checks: [], timings: {} };
function check(name, cond, extra = "") {
  report.checks.push({ name, ok: !!cond, extra: String(extra) });
  console.log(`${cond ? "PASS" : "FAIL"} ${name} ${extra}`);
}

// ---- API 建情侣（与 test/couple-flow 同口径）----
function client() {
  const jar = new Map();
  async function call(path, body) {
    const headers = { cookie: [...jar].map(([k, v]) => k + "=" + v).join("; ") };
    if (body) headers["content-type"] = "application/json";
    const res = await fetch(BASE + path, {
      method: body ? "POST" : "GET", headers,
      body: body ? JSON.stringify(body) : undefined
    });
    for (const line of res.headers.getSetCookie?.() || []) {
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
async function register(suffix, nick) {
  const person = client();
  const res = await person.call("/api/auth/register", {
    email: `orbit-opt-${stamp}-${suffix}@example.com`, password, nickName: nick
  });
  if (!res.data.ok) throw new Error(`register ${suffix} ${res.status} ${JSON.stringify(res.data)}`);
  return person;
}
const a = await register("a", "乐观甲");
const b = await register("b", "乐观乙");
const invite = await a.call("/api/couple/invites", {});
const bound = await b.call("/api/couple/accept", { code: invite.data.invite.code });
if (!bound.data.ok) throw new Error("couple bind failed");
console.log("couple bound", bound.data.space?.id);

const browser = await chromium.launch({
  executablePath: "/home/hatch/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell",
  args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"]
});
const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
await context.addCookies([...a.jar].map(([name, value]) => ({
  name, value, domain: "127.0.0.1", path: "/"
})));

// ---- 可控延迟路由 ----
let buildMode = { delayMs: 0, conflict: false };
let completeDelayMs = 0;
const netLog = [];
await context.route("**/api/orbit3/build", async (route) => {
  const t = Date.now();
  if (buildMode.conflict) {
    buildMode.conflict = false;
    netLog.push({ ep: "build", at: t, mode: "conflict-409" });
    await sleep(250);
    return route.fulfill({
      status: 409, contentType: "application/json",
      body: JSON.stringify({ ok: false, code: "TARGET_CONFLICT", message: "目标方块已被别人改动，请重新选择" })
    });
  }
  if (buildMode.delayMs) await sleep(buildMode.delayMs);
  netLog.push({ ep: "build", at: t, delayMs: buildMode.delayMs });
  return route.continue();
});
await context.route("**/api/orbit3/demolition/start", async (route) => {
  netLog.push({ ep: "demolition/start", at: Date.now() });
  return route.continue();
});
await context.route("**/api/orbit3/demolition/complete", async (route) => {
  netLog.push({ ep: "demolition/complete", at: Date.now(), delayMs: completeDelayMs });
  if (completeDelayMs) await sleep(completeDelayMs);
  return route.continue();
});

async function enterWorld(page) {
  await page.goto(BASE + "/world", { waitUntil: "load" });
  await page.waitForSelector("#enterBtn", { timeout: 30000 });
  await page.click("#enterBtn");
  await page.waitForFunction(() => !!window.__orbit3d, null, { timeout: 60000 });
  await page.waitForFunction(() => {
    const s = window.__orbit3d.debugSnapshot();
    return s.stats && s.stats.drawCalls > 0;
  }, null, { timeout: 60000 });
  await page.evaluate(() => { try { window.__orbit3d.setQuality("medium"); } catch { /* 忽略 */ } });
  await sleep(1500);
}

const page = await context.newPage();
await enterWorld(page);
const auth = await page.evaluate(() => {
  const e = window.__orbit3d;
  return {
    authoritative: !!(e.provider && e.provider.isAuthoritative()),
    mode: e.provider ? e.provider.mode : null,
    revision: e.provider ? e.provider.worldRevision : null
  };
});
check("进入服务端权威情侣世界", auth.authoritative, JSON.stringify(auth));

// 选一个可放置格（角色附近地面上方）并上报位置（服务端距离校验）
const setup = await page.evaluate(async () => {
  const e = window.__orbit3d;
  e.setBuildMode(true);
  if (e.provider && e._actorPosition()) await e.provider.reportPosition(e._actorPosition());
  const p = e.character.position;
  const bx = Math.floor(p.x); const bz = Math.floor(p.z);
  for (let dx = 2; dx <= 3; dx += 1) {
    for (let dz = -1; dz <= 1; dz += 1) {
      const x = bx + dx; const z = bz + dz;
      const stand = e.world.standHeight(x, z);
      if (stand === null || stand === undefined) continue;
      const cell = { x, y: stand, z };
      if (e.world.get(x, stand, z) !== 0) continue;
      const checkRes = e.build.session.previewPlace(cell, 6);
      if (checkRes.ok) return { cell, pos: { ...p } };
    }
  }
  return { cell: null, pos: { ...p } };
});
check("找到可放置格", !!setup.cell, JSON.stringify(setup));
const cell = setup.cell;

// ---- 1) 乐观放置：build 延迟 1200ms，点按瞬间上屏 ----
buildMode = { delayMs: 1200, conflict: false };
// 预热：真实流程 pointerdown 先给按下反馈（音频上下文在此创建），
// pointerup 才提交；先模拟按下，避免把一次性 AudioContext 创建算进落地耗时。
await page.evaluate(() => { window.__orbit3d.pressBuildPreview({ x: 0, y: 0 }); });
await sleep(300);
const placeTiming = await page.evaluate((cellArg) => {
  const e = window.__orbit3d;
  const t0 = performance.now();
  const res = e._submitPlace({ cell: cellArg, face: { x: 0, y: 1, z: 0 }, blockId: 6, ndc: { x: 0, y: 0 }, continuous: false });
  const t1 = performance.now();
  window.__optOutcome = res.outcome;
  return {
    ok: res.ok, optimistic: res.optimistic,
    landedMs: Math.round((t1 - t0) * 100) / 100,
    cellValueImmediately: e.world.get(cellArg.x, cellArg.y, cellArg.z),
    pendingImmediately: e.buildSnapshot().optimisticPending
  };
}, cell);
report.timings.place = placeTiming;
check("乐观放置同步落地（不等 1200ms 响应）",
  placeTiming.ok && placeTiming.cellValueImmediately === 6 && placeTiming.pendingImmediately === 1,
  JSON.stringify(placeTiming));
check(`点按→落地 ${placeTiming.landedMs}ms（SwiftShader 软件渲染环境，同步落地不等响应）`,
  placeTiming.landedMs < 1200);
await sleep(500); // 仍在延迟窗口内（响应未回），等一帧渲染上屏
const duringDelay = await page.evaluate((c) => ({
  value: window.__orbit3d.world.get(c.x, c.y, c.z),
  pending: window.__orbit3d.buildSnapshot().optimisticPending
}), cell);
check("延迟窗口内方块已上屏且待确认", duringDelay.value === 6 && duringDelay.pending === 1,
  JSON.stringify(duringDelay));
await page.screenshot({ path: "stage20.4b-optimistic/01-optimistic-place-pending.png" });
const placeOutcome = await page.evaluate(async (c) => {
  const out = await window.__optOutcome;
  const e = window.__orbit3d;
  return {
    ok: out.ok, value: e.world.get(c.x, c.y, c.z),
    pending: e.buildSnapshot().optimisticPending,
    revision: e.provider.worldRevision
  };
}, cell);
check("确认后状态一致（木板保留、待确认清零）",
  placeOutcome.ok && placeOutcome.value === 6 && placeOutcome.pending === 0,
  JSON.stringify(placeOutcome));
buildMode = { delayMs: 0, conflict: false };
await sleep(600);
await page.screenshot({ path: "stage20.4b-optimistic/02-optimistic-place-confirmed.png" });

// 热路径复测：第二块（音频/JIT 已预热）的同步落地耗时
buildMode = { delayMs: 800, conflict: false };
const placeTiming2 = await page.evaluate((c) => {
  const e = window.__orbit3d;
  const cell3 = { x: c.x + 1, y: c.y, z: c.z };
  if (!e.build.session.previewPlace(cell3, 6).ok) return { skipped: true };
  const t0 = performance.now();
  const res = e._submitPlace({ cell: cell3, face: { x: 0, y: 1, z: 0 }, blockId: 6, ndc: { x: 0, y: 0 }, continuous: false });
  const t1 = performance.now();
  window.__optOutcome1b = res.outcome;
  return { ok: res.ok, landedMs: Math.round((t1 - t0) * 100) / 100, value: e.world.get(cell3.x, cell3.y, cell3.z) };
}, cell);
report.timings.placeWarm = placeTiming2;
if (!placeTiming2.skipped) {
  check(`热路径点按→落地 ${placeTiming2.landedMs}ms（不等 800ms 响应）`,
    placeTiming2.ok && placeTiming2.value === 6 && placeTiming2.landedMs < 800);
  await page.evaluate(async () => { await window.__optOutcome1b; });
}
buildMode = { delayMs: 0, conflict: false };

// ---- 2) 冲突回滚可见 + toast ----
const cell2 = { x: cell.x, y: cell.y + 1, z: cell.z }; // 叠放在刚确认的木板上
buildMode = { delayMs: 0, conflict: true };
const conflictStart = await page.evaluate((c) => {
  const e = window.__orbit3d;
  const res = e._submitPlace({ cell: c, face: { x: 0, y: 1, z: 0 }, blockId: 11, ndc: { x: 0, y: 0 }, continuous: false });
  window.__optOutcome2 = res.outcome;
  return { ok: res.ok, value: e.world.get(c.x, c.y, c.z) };
}, cell2);
check("冲突场景乐观先落地（石砖）", conflictStart.ok && conflictStart.value === 11);
await page.waitForFunction(() => {
  const t = document.querySelector("#hudToast");
  return t && t.classList.contains("show") && t.textContent.includes("对方刚改了这里");
}, null, { timeout: 15000, polling: 50 }).catch(() => {});
await page.screenshot({ path: "stage20.4b-optimistic/03-conflict-rollback-toast.png" });
const conflictState = await page.evaluate(async (c) => {
  const out = await window.__optOutcome2;
  const e = window.__orbit3d;
  const toast = document.querySelector("#hudToast");
  return {
    ok: out.ok, code: out.res && out.res.code,
    value: e.world.get(c.x, c.y, c.z),
    pending: e.buildSnapshot().optimisticPending,
    toast: toast ? toast.textContent : "",
    toastShown: toast ? toast.classList.contains("show") : false
  };
}, cell2);
report.timings.conflict = conflictState;
check("冲突回滚（石砖消失）+ 人话 toast",
  conflictState.ok === false && conflictState.value === 0
  && conflictState.toast.includes("对方刚改了这里"),
  JSON.stringify(conflictState));
// ---- 3) 乐观拆除：会话提前建立 + 进度 + complete 延迟 ----
completeDelayMs = 5000;
const demolishSetup = await page.evaluate(async (c) => {
  const e = window.__orbit3d;
  e.setBuildTool("remove");
  if (e.provider && e._actorPosition()) await e.provider.reportPosition(e._actorPosition());
  const t0 = performance.now();
  e.prewarmDemolition(c);            // pointerdown 时刻
  await new Promise((r) => setTimeout(r, 120)); // holdMsTouch 阈值
  const begun = e.beginDemolishHold(c);
  return { begun, prewarmAt: t0 };
}, cell);
check("拆除长按开始（会话已提前建立）", demolishSetup.begun && demolishSetup.begun.ok,
  JSON.stringify(demolishSetup.begun));
// 进度截图（进度 >0.15 后）
await page.waitForFunction(() => window.__orbit3d.demolition.progress > 0.15, null, { timeout: 30000 })
  .catch(() => {});
await page.screenshot({ path: "stage20.4b-optimistic/04-demolition-progress.png" });
// 等乐观拆除瞬间（格子消失但 complete 仍在 1000ms 延迟窗口）
await page.waitForFunction((c) => window.__orbit3d.world.get(c.x, c.y, c.z) === 0,
  cell, { timeout: 60000, polling: 100 });
const demolishDuring = await page.evaluate((c) => ({
  value: window.__orbit3d.world.get(c.x, c.y, c.z),
  pending: window.__orbit3d.buildSnapshot().optimisticPending,
  removalStats: window.__orbit3d.buildSnapshot().removalStats
}), cell);
check("进度满瞬间乐观拆除（complete 未回）",
  demolishDuring.value === 0 && demolishDuring.pending === 1, JSON.stringify(demolishDuring));
await page.screenshot({ path: "stage20.4b-optimistic/05-optimistic-demolition-pending.png" });
await page.waitForFunction(() => window.__orbit3d.buildSnapshot().optimisticPending === 0,
  null, { timeout: 30000 });
const demolishDone = await page.evaluate((c) => ({
  value: window.__orbit3d.world.get(c.x, c.y, c.z),
  removalStats: window.__orbit3d.buildSnapshot().removalStats,
  optimisticStats: window.__orbit3d.buildSnapshot().optimisticStats
}), cell);
report.timings.demolition = demolishDone;
check("拆除确认完成且 NOT_READY 重试为 0",
  demolishDone.value === 0 && demolishDone.removalStats
  && demolishDone.removalStats.notReadyRetries === 0,
  JSON.stringify(demolishDone));
const startAt = netLog.find((n) => n.ep === "demolition/start")?.at;
const completeAt = netLog.find((n) => n.ep === "demolition/complete")?.at;
report.timings.demolitionSessionLeadMs = (startAt && completeAt) ? completeAt - startAt : null;
check("拆除会话提前建立（start→complete 间隔 ≥ 木板耗时 750ms）",
  report.timings.demolitionSessionLeadMs >= 750,
  `lead=${report.timings.demolitionSessionLeadMs}ms`);
completeDelayMs = 0;

// ---- 4) 手机横屏 ----
const phone = await context.newPage();
await phone.setViewportSize({ width: 844, height: 390 });
await enterWorld(phone);
await phone.evaluate(() => window.__orbit3d.setBuildMode(true));
await sleep(800);
await phone.screenshot({ path: "stage20.4b-optimistic/06-phone-landscape-build.png" });
check("手机横屏建造 UI 截图", true);

report.netLog = netLog;
const failedCount = report.checks.filter((c) => !c.ok).length;
writeFileSync("stage20.4b-optimistic/e2e-report.json", JSON.stringify(report, null, 2));
console.log(`\nE2E 通过 ${report.checks.length - failedCount} / 失败 ${failedCount}`);
await browser.close();
process.exit(failedCount ? 1 : 0);
