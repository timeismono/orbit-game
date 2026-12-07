// ORBIT 3.0 第 20.1 阶段 Playwright 真实 WebGL 验收（软件渲染：
// Chromium headless shell + SwiftShader；真机数据一律待用户验收）。
// 覆盖：横屏进入全链、竖屏引导、移动/跳跃、点击寻路过桥、
// 上台阶、镜头三模式、虚拟摇杆、横竖屏切换、退出与多次进出
// 泄漏、占位->GLB 资产替换、GLB 检验工具、锁定降级路径、
// 情侣 HUD 真实数据（本地注册绑定两账号）。
import { chromium } from "/home/hatch/workspace/tools/pw/node_modules/playwright-core/index.mjs";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const BASE = process.env.ORBIT_BASE || "http://127.0.0.1:8787";
const EXE = "/home/hatch/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell";
const stamp = Date.now().toString(36);
const password = "Orbit-" + stamp + "-Key9";

let passed = 0, failed = 0;
const failures = [];
function check(name, cond, extra = "") {
  if (cond) { passed += 1; console.log("PASS", name); }
  else { failed += 1; failures.push(name + " " + extra); console.log("FAIL", name, extra); }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function snap(page) {
  return page.evaluate(() => window.__orbit3d ? window.__orbit3d.debugSnapshot() : null);
}
async function waitEngine(page, timeout = 45000) {
  await page.waitForFunction(() => !!window.__orbit3d, null, { timeout });
  await page.waitForFunction(() => {
    const s = window.__orbit3d.debugSnapshot();
    return s.stats.drawCalls > 0;
  }, null, { timeout });
}
async function enterWorld(page) {
  await page.goto(BASE + "/world", { waitUntil: "load" });
  await page.waitForSelector("#enterBtn");
  await page.click("#enterBtn");
  await waitEngine(page);
  await sleep(700);
}
async function waitArrive(page, timeout = 45000) {
  const start = Date.now();
  let sawWater = false;
  while (Date.now() - start < timeout) {
    const s = await snap(page);
    if (s.character.inWater) sawWater = true;
    if (!s.followingPath) return { arrived: true, sawWater, snap: s };
    await sleep(250);
  }
  return { arrived: false, sawWater, snap: await snap(page) };
}

// Node 侧 API 客户端（注册/绑定用，cookie 注入浏览器上下文）
function apiClient() {
  const jar = new Map();
  async function call(path, body) {
    const headers = { cookie: [...jar].map(([k, v]) => k + "=" + v).join("; ") };
    if (body) headers["content-type"] = "application/json";
    const res = await fetch(BASE + path, { method: body ? "POST" : "GET", headers, body: body ? JSON.stringify(body) : undefined });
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

const browser = await chromium.launch({
  executablePath: EXE,
  args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--mute-audio", "--hide-scrollbars"]
});
const pageErrors = [];

// ---------- A. 竖屏引导（390×844） ----------
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => pageErrors.push("A: " + e.message));
  await page.goto(BASE + "/world", { waitUntil: "load" });
  check("A landing visible (portrait)", await page.isVisible("#enterBtn"));
  await page.screenshot({ path: join(here, "00-landing-portrait.png") });
  await page.click("#enterBtn");
  await waitEngine(page);
  const guideVisible = await page.evaluate(() => document.getElementById("guideOverlay").hidden === false);
  check("A portrait shows rotate guide", guideVisible);
  const s0 = await snap(page);
  check("A input paused in portrait", await page.evaluate(() => window.__orbit3d.inputEnabled === false));
  await page.keyboard.down("KeyW");
  await sleep(900);
  await page.keyboard.up("KeyW");
  const s1 = await snap(page);
  const moved = Math.hypot(s1.character.x - s0.character.x, s1.character.z - s0.character.z);
  check("A character does not move while guide shown", moved < 0.05, `moved=${moved}`);
  await page.screenshot({ path: join(here, "01-portrait-guide.png") });
  await ctx.close();
}

// ---------- B. 横屏主流程（844×390）+ 情侣 HUD 真实数据 ----------
{
  // 先经 API 注册并绑定一对情侣（真实数据，非假数据）
  const a = apiClient(), b = apiClient();
  const ra = await a.call("/api/auth/register", { email: `orbit-e2e-${stamp}-a@example.com`, password, nickName: "小宇" });
  const rb = await b.call("/api/auth/register", { email: `orbit-e2e-${stamp}-b@example.com`, password, nickName: "小宙" });
  check("B api register pair", ra.data.ok === true && rb.data.ok === true);
  const invite = await a.call("/api/couple/invites", {});
  const bound = await b.call("/api/couple/accept", { code: invite.data.invite.code });
  check("B api bind couple", bound.data.ok === true);

  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } });
  await ctx.addCookies([...a.jar].map(([name, value]) => ({ name, value, url: BASE })));
  const page = await ctx.newPage();
  page.on("pageerror", (e) => pageErrors.push("B: " + e.message));
  await enterWorld(page);
  const s = await snap(page);
  check("B engine running in landscape", s && s.running && !s.disposed);
  check("B guide hidden in landscape", !(await page.evaluate(() => document.getElementById("guideOverlay").hidden === false)));
  check("B rendering stats live", s.stats.drawCalls > 0 && s.stats.triangles > 1000, JSON.stringify(s.stats));
  const hudText = await page.textContent("#hudCouple");
  check("B HUD shows real couple names", hudText.includes("小宇") && hudText.includes("小宙"), hudText);
  check("B HUD honestly marks presence not connected", hudText.includes("未接入"), hudText);
  await page.screenshot({ path: join(here, "02-landscape-follow.png") });

  // 键盘移动
  const p0 = (await snap(page)).character;
  await page.keyboard.down("KeyW");
  await sleep(4000);
  await page.keyboard.up("KeyW");
  const p1 = (await snap(page)).character;
  check("B keyboard W moves character", Math.hypot(p1.x - p0.x, p1.z - p0.z) > 0.8,
    `from ${p0.x},${p0.z} to ${p1.x},${p1.z}`);

  // 跳跃（先回平坦出生点站稳，避免在岩石边缘错过接地帧）
  await page.evaluate(() => {
    const e = window.__orbit3d;
    e.character.teleport(5.5, e.world.standHeight(5, 25), 25.5);
  });
  for (let i = 0; i < 30; i += 1) {
    if ((await snap(page)).character.onGround) break;
    await sleep(120);
  }
  let maxY = -1, landed = false;
  await page.keyboard.down("Space");
  await sleep(200);
  await page.keyboard.up("Space");
  for (let i = 0; i < 110; i += 1) {
    const sc = (await snap(page)).character;
    maxY = Math.max(maxY, sc.y);
    if (i > 6 && sc.onGround) { landed = true; break; }
    await sleep(80);
  }
  check("B jump rises and lands", maxY > 5.5 && landed, `maxY=${maxY}`);

  // 虚拟摇杆（鼠标模拟触控指针）
  const joy = await page.locator("#joyBase").boundingBox();
  const cx = joy.x + joy.width / 2, cy = joy.y + joy.height / 2;
  const j0 = (await snap(page)).character;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx, cy - 44, { steps: 6 });
  await sleep(300);
  const joyActive = await page.evaluate(() => { const i = window.__orbit3d.input; return i.moveZ < -0.3 || i.moveX !== 0; });
  check("B joystick engages on drag", joyActive === true);
  await sleep(2600);
  await page.mouse.up();
  const j1 = (await snap(page)).character;
  check("B joystick moves character", Math.hypot(j1.x - j0.x, j1.z - j0.z) > 0.6,
    `from ${j0.x},${j0.z} to ${j1.x},${j1.z}`);
  await page.screenshot({ path: join(here, "03-landscape-joystick.png") });

  // 点击寻路过桥：传送到西岸（z=10 无桥处），目标东岸，路径必须绕桥且全程不下水
  await page.evaluate(() => {
    const e = window.__orbit3d;
    e.character.teleport(13.5, e.world.standHeight(13, 10), 10.5);
    return e.character.moveTo({ x: 20.5, z: 10.5 });
  });
  const cross = await waitArrive(page, 150000);
  check("B click-path crosses river via bridge", cross.arrived &&
    Math.abs(cross.snap.character.x - 20.5) < 1.2 && Math.abs(cross.snap.character.z - 10.5) < 1.2,
    JSON.stringify(cross.snap.character));
  check("B crossing never entered water", !cross.sawWater);

  // 上台阶到高地顶
  await page.evaluate(() => {
    const e = window.__orbit3d;
    e.character.teleport(13.5, e.world.standHeight(13, 10), 10.5);
    return e.character.moveTo({ x: 10.5, z: 10.5 });
  });
  const up = await waitArrive(page, 90000);
  check("B path climbs terraces to highland top", up.arrived && Math.abs(up.snap.character.y - 8) < 0.15,
    `y=${up.snap.character.y}`);

  // 点按地面寻路（真实鼠标点按 -> 拾取 -> 寻路）
  const projected = await page.evaluate(() => {
    const e = window.__orbit3d;
    // 把桥心地面点投影到屏幕坐标
    const cam = e.camera;
    const rect = document.getElementById("gl").getBoundingClientRect();
    const v = { x: 16.5, y: 5, z: 20.5 };
    // 用 three 的投影：借相机矩阵手动投影
    const m = cam.projectionMatrix.elements, w = cam.matrixWorldInverse.elements;
    const vx = v.x, vy = v.y, vz = v.z;
    const cx = w[0] * vx + w[4] * vy + w[8] * vz + w[12];
    const cy = w[1] * vx + w[5] * vy + w[9] * vz + w[13];
    const cz = w[2] * vx + w[6] * vy + w[10] * vz + w[14];
    const cw = w[3] * vx + w[7] * vy + w[11] * vz + w[15];
    const px = m[0] * cx + m[4] * cy + m[8] * cz + m[12] * cw;
    const py = m[1] * cx + m[5] * cy + m[9] * cz + m[13] * cw;
    const pw = m[3] * cx + m[7] * cy + m[11] * cz + m[15] * cw;
    const ndcX = px / pw, ndcY = py / pw;
    return {
      x: rect.left + (ndcX + 1) / 2 * rect.width,
      y: rect.top + (1 - ndcY) / 2 * rect.height,
      behind: pw <= 0 || Math.abs(ndcX) > 1 || Math.abs(ndcY) > 1
    };
  });
  if (!projected.behind) {
    await page.mouse.click(projected.x, projected.y);
    await sleep(600);
    const sTap = await snap(page);
    check("B tap on ground starts pathfinding", sTap.followingPath === true);
    const tapArrive = await waitArrive(page, 120000);
    check("B tap path arrives near bridge", tapArrive.arrived &&
      Math.hypot(tapArrive.snap.character.x - 16.5, tapArrive.snap.character.z - 20.5) < 2.2,
      JSON.stringify(tapArrive.snap.character));
  } else {
    check("B tap target projectable (bridge in view)", false, "bridge point off-screen from highland");
  }

  // 镜头三模式
  await page.evaluate(() => window.__orbit3d.setCameraMode("overhead"));
  await sleep(900);
  check("B overhead mode active", (await snap(page)).cameraMode === "overhead");
  await page.screenshot({ path: join(here, "04-overhead.png") });
  await page.evaluate(() => window.__orbit3d.setCameraMode("free"));
  await sleep(500);
  check("B free mode active", (await snap(page)).cameraMode === "free");
  await page.screenshot({ path: join(here, "05-free-camera.png") });
  await page.evaluate(() => window.__orbit3d.setCameraMode("follow"));
  await sleep(500);
  check("B follow mode restored", (await snap(page)).cameraMode === "follow");

  // 横竖屏切换：切竖屏出引导且输入暂停，切回恢复
  const beforeSwitch = (await snap(page)).character;
  await page.evaluate(() => { if (document.fullscreenElement) return document.exitFullscreen(); }).catch(() => {});
  await sleep(500);
  await page.setViewportSize({ width: 390, height: 844 });
  await sleep(700);
  check("B rotate to portrait shows guide", await page.evaluate(() => document.getElementById("guideOverlay").hidden === false));
  await page.screenshot({ path: join(here, "06-guide-midgame.png") });
  await page.setViewportSize({ width: 844, height: 390 });
  await sleep(700);
  check("B rotate back hides guide", !(await page.evaluate(() => document.getElementById("guideOverlay").hidden === false)));
  const afterSwitch = (await snap(page)).character;
  check("B character state kept across rotation",
    Math.hypot(afterSwitch.x - beforeSwitch.x, afterSwitch.z - beforeSwitch.z) < 1.5,
    `before ${beforeSwitch.x},${beforeSwitch.z} after ${afterSwitch.x},${afterSwitch.z}`);
  await page.screenshot({ path: join(here, "07-landscape-after-rotate.png") });
  await ctx.close();
}

// ---------- C. 932×430 与小横屏 640×360 ----------
for (const [label, w, h] of [["932x430", 932, 430], ["640x360", 640, 360]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => pageErrors.push(`C-${label}: ` + e.message));
  await enterWorld(page);
  const s = await snap(page);
  check(`C ${label} renders`, s.stats.drawCalls > 0 && s.stats.fps > 0, JSON.stringify(s.stats));
  if (label === "932x430") await page.screenshot({ path: join(here, "08-932x430.png") });
  if (label === "640x360") await page.screenshot({ path: join(here, "09-640x360.png") });
  await ctx.close();
}

// ---------- D. 资产替换：占位 -> 测试 GLB ----------
{
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => pageErrors.push("D: " + e.message));
  await enterWorld(page);
  const before = await page.evaluate(() => {
    const types = new Set();
    window.__orbit3d.character.modelRoot.traverse((o) => { if (o.geometry) types.add(o.geometry.type); });
    return [...types];
  });
  check("D placeholder uses capsule geometry", before.includes("CapsuleGeometry"), before.join(","));
  const b64 = readFileSync(join(here, "fixtures", "test-bot.glb")).toString("base64");
  const replaced = await page.evaluate(async (data) => {
    const bytes = Uint8Array.from(atob(data), (ch) => ch.charCodeAt(0));
    const e = window.__orbit3d;
    const loaded = await e.assets.loadModelFromBuffer(bytes.buffer);
    e.assets.registerRuntimeOverride("char-boy-placeholder", loaded);
    await e.setCharacterAsset("char-boy-placeholder");
    const types = new Set();
    e.character.modelRoot.traverse((o) => { if (o.geometry) types.add(o.geometry.type); });
    return { types: [...types], hasClips: e.character.anim.hasClips, asset: e.debugSnapshot().characterAssetId };
  }, b64);
  // GLTFLoader 产出的网格是 BufferGeometry；判据=占位胶囊消失且出现 GLB 网格
  check("D GLB replaced placeholder (capsule gone, GLB mesh in)", !replaced.types.includes("CapsuleGeometry") && replaced.types.includes("BufferGeometry"), replaced.types.join(","));
  check("D GLB animation clip bound to state machine", replaced.hasClips === true);
  const m0 = (await snap(page)).character;
  await page.keyboard.down("KeyW");
  await sleep(1100);
  await page.keyboard.up("KeyW");
  const m1 = (await snap(page)).character;
  check("D control unaffected after replacement", Math.hypot(m1.x - m0.x, m1.z - m0.z) > 0.6,
    `from ${m0.x},${m0.z} to ${m1.x},${m1.z}`);
  await page.screenshot({ path: join(here, "10-replaced-character.png") });
  await ctx.close();
}

// ---------- E. GLB 检验工具 ----------
{
  const ctx = await browser.newContext({ viewport: { width: 932, height: 430 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => pageErrors.push("E: " + e.message));
  await page.goto(BASE + "/world/inspect", { waitUntil: "load" });
  await page.setInputFiles("#fileInput", join(here, "fixtures", "test-bot.glb"));
  await page.waitForFunction(() => document.getElementById("rTriangles").textContent !== "—", null, { timeout: 20000 });
  const tri = await page.textContent("#rTriangles");
  const anim = await page.textContent("#rAnimations");
  const size = await page.textContent("#rSize");
  const origin = await page.textContent("#rOrigin");
  check("E inspector reports triangles", /12/.test(tri), tri);
  check("E inspector reports animation", anim.includes("walk"), anim);
  check("E inspector reports size 1.4 high", size.includes("1.4"), size);
  check("E inspector confirms feet origin", origin.includes("y=0"), origin);
  await page.screenshot({ path: join(here, "11-inspect-tool.png") });
  const chooserPromise = page.waitForEvent("filechooser");
  await page.click("#btnSplice");
  const chooser = await chooserPromise;
  await chooser.setFiles(join(here, "fixtures", "test-bot.glb"));
  await sleep(800);
  const spliceText = await page.textContent("#btnSplice");
  check("E splice test places second model", spliceText.includes("已并置"), spliceText);
  await ctx.close();
}

// ---------- F. 锁定/全屏降级（API 全部拒绝时不崩溃） ----------
{
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } });
  await ctx.addInitScript(() => {
    try {
      Object.defineProperty(document.documentElement, "requestFullscreen", {
        value: () => Promise.reject(new Error("stubbed-no-fullscreen")), configurable: true
      });
    } catch { /* ignore */ }
    try {
      if (screen.orientation) {
        Object.defineProperty(screen.orientation, "lock", {
          value: () => Promise.reject(new Error("stubbed-no-lock")), configurable: true
        });
      }
    } catch { /* ignore */ }
  });
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", (e) => errs.push(e.message));
  await enterWorld(page);
  const s = await snap(page);
  check("F degraded APIs: game still enters in landscape", s.running && !(await page.evaluate(() => document.getElementById("guideOverlay").hidden === false)));
  check("F degraded APIs: no page errors", errs.length === 0, errs.join(" | "));
  await ctx.close();
}

// ---------- G. 多次进出泄漏检查 ----------
{
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => pageErrors.push("G: " + e.message));
  const runs = [];
  for (let i = 0; i < 3; i += 1) {
    await enterWorld(page);
    await sleep(1500); // 等区块几何全部上载后再采样，减少计数噪声
    const s = await snap(page);
    runs.push({ geo: s.stats.geometries, tex: s.stats.textures, heap: s.stats.heapMB, calls: s.stats.drawCalls });
    await page.click("#btnExit");
    await page.waitForURL(BASE + "/", { timeout: 15000 });
    const gone = await page.evaluate(() => !window.__orbit3d);
    check(`G exit ${i + 1} returns to site and clears engine`, gone);
  }
  // 泄漏判据：DrawCall/纹理恒定、堆内存不增长、几何计数无单调增长趋势
  // （info.memory.geometries 随采样时机有 ±4 噪声，实测出现过 7->11 与
  // 11->7 两种方向，故以「末次不大于首次+4 且堆不增长」为判据）
  check("G no resource growth across re-entries",
    runs.every((r) => r.calls === runs[0].calls && r.tex === runs[0].tex) &&
    runs[2].geo <= runs[0].geo + 4 &&
    (runs[2].heap === null || runs[0].heap === null || runs[2].heap <= runs[0].heap + 2),
    JSON.stringify(runs));
  console.log("INFO re-entry runs:", JSON.stringify(runs));
  await ctx.close();
}

check("no page errors across suites", pageErrors.length === 0, pageErrors.join(" | "));
await browser.close();
console.log(`E2E DONE: ${passed} passed, ${failed} failed`);
if (failures.length) { console.log("FAILURES:\n- " + failures.join("\n- ")); process.exitCode = 1; }
