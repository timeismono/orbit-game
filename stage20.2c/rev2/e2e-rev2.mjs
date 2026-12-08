// ORBIT 3.0 阶段 20.2C rev2 浏览器端验收（Playwright + Chromium headless shell）
// rev2：男孩/女孩换用户自制低模版（version 2.1.0），猫不变（2.0.0）；
// 归档资产（V1 + v2dec）不得在会话中被请求；新增面部特写截图。
// 场景：家园测试地图（scene=home）。证据：截图存 stage20.2c/，
// 断言与性能数据存 perf.json。软件渲染（SwiftShader）口径，
// 真机未验收。覆盖：V2 资产默认加载（V1 不加载）、三角色骨骼
// 动画、猫跟随/回猫屋、LOD 动态切换连续性、画质三档、性能采样。
import { chromium } from "/home/hatch/workspace/tools/pw/node_modules/playwright-core/index.mjs";
import { writeFileSync } from "node:fs";

const BASE = "http://127.0.0.1:8787";
const DIR = "/home/hatch/workspace/orbit-game/stage20.2c/rev2";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
function ok(name, cond, detail = "") {
  results.push({ name, ok: !!cond, detail });
  console.log(cond ? "ok -" : "NOT OK -", name, detail);
}

const browser = await chromium.launch({
  executablePath: "/home/hatch/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell",
  args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--mute-audio", "--hide-scrollbars"],
});
const page = await browser.newPage({ viewport: { width: 932, height: 430 } });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
const glbRequests = [];
page.on("request", (r) => { if (r.url().includes(".glb")) glbRequests.push(r.url().split("/").pop()); });

const snap = () => page.evaluate(() => window.__orbit3d.debugSnapshot());
async function pollUntil(fn, timeoutMs = 15000) {
  const t0 = Date.now();
  let s = await snap();
  while (!fn(s) && Date.now() - t0 < timeoutMs) { await sleep(300); s = await snap(); }
  return s;
}
async function shot(pg, path) { await pg.screenshot({ path, timeout: 120000 }); }
async function flyTo(pos, target) {
  await page.evaluate(({ pos, target }) => {
    const e = window.__orbit3d;
    e.setCameraMode("free");
    const cc = e.cameraController;
    cc.freePos.set(pos[0], pos[1], pos[2]);
    const dx = target[0] - pos[0], dy = target[1] - pos[1], dz = target[2] - pos[2];
    const len = Math.hypot(dx, dy, dz);
    cc.freeYaw = Math.atan2(dx / len, -dz / len);
    cc.freePitch = Math.asin(dy / len);
  }, { pos, target });
  await sleep(650);
}

await page.goto(`${BASE}/world?scene=home`, { waitUntil: "domcontentloaded" });
await page.click("#enterBtn");
await page.waitForFunction(() => !!window.__orbit3d, null, { timeout: 60000 });
await page.waitForFunction(() => window.__orbit3d.debugSnapshot().stats.drawCalls > 0, null, { timeout: 60000 });
await sleep(2000);

let s = await snap();
ok("home scene boots", s.scene === "home" && s.worldId === "dev-home-v1", `${s.scene}/${s.worldId}`);
ok("3 entities (boy/girl/cat)", s.entityCount === 3, `entities=${s.entityCount}`);
const boy = s.entities.find((e) => e.slot === "boy");
const girl = s.entities.find((e) => e.slot === "girl");
const cat0 = s.entities.find((e) => e.slot === "cat");
ok("boy uses V2 formal GLB with skeletal clips",
  boy && boy.assetVersion === "2.1.0" && boy.animMode === "clips" && !boy.placeholder && !boy.fallback,
  JSON.stringify(boy));
ok("girl uses V2 formal GLB with skeletal clips",
  girl && girl.assetVersion === "2.1.0" && girl.animMode === "clips" && !girl.placeholder && !girl.fallback,
  JSON.stringify(girl));
ok("cat uses V2 formal GLB with skeletal clips (no longer static)",
  cat0 && cat0.assetVersion === "2.0.0" && cat0.animMode === "clips" && !cat0.placeholder && !cat0.fallback,
  JSON.stringify(cat0));
ok("first GLB requests are the three V2 LOD0 files (no V1 on first screen)",
  glbRequests.length >= 3
  && ["char-boy-v2.glb", "char-girl-v2.glb", "pet-cat-v2.glb"]
    .every((f) => glbRequests.slice(0, 3).includes(f)),
  glbRequests.slice(0, 5).join(","));
// LOD 变体的按需加载在会话后段统一断言（启动瞬间相机距离未定，
// 立即断言会竞速）；此处只记录启动后 2 秒的请求快照。
console.log("boot+2s GLB requests:", glbRequests.join(","));

// ---- ①②③ 三角色正面 / 背面 / 男女同框 ----
// 把猫传送到男孩女孩身前并让它休息停留，组成三角色同框。
await page.evaluate(() => {
  const e = window.__orbit3d;
  const gy = e.world.standHeight(7, 12);
  e.cat.teleport(7.5, gy, 12);
  e.pet.brain.state = "rest";
  e.pet.brain.timer = 60;
  e.cat.facePoint(7.5, 20, 2);
  e.girl.facePoint(7, 20, 2);
});
await sleep(500);
await flyTo([7.5, 6.4, 16.2], [7.5, 5.6, 10.8]);
await shot(page, `${DIR}/01-front-trio.png`);
ok("screenshot 01 front trio taken", true);
await flyTo([7.5, 6.4, 5.6], [7.5, 5.6, 10.8]);
await shot(page, `${DIR}/02-back.png`);
ok("screenshot 02 back taken", true);
await flyTo([7.4, 6.2, 14.2], [7.4, 5.8, 10.4]);
await shot(page, `${DIR}/03-boy-girl.png`);
ok("screenshot 03 boy+girl taken", true);
await flyTo([7.4, 6.35, 12.9], [7.4, 6.0, 10.6]);
await shot(page, `${DIR}/11-face-closeup.png`);
ok("screenshot 11 face closeup taken", true);

// ---- ④⑤ 行走 / 奔跑 / 跳跃 ----
await page.evaluate(() => {
  const e = window.__orbit3d;
  const gy = e.world.standHeight(15, 15);
  e.character.teleport(15.5, gy, 15.5);
  e.setCameraMode("follow");
  e.input.moveZ = -1; e.input.run = false;
});
s = await pollUntil((x) => x.character.animState === "walk", 15000);
ok("walk state from skeletal clip", s.character.animState === "walk", `state=${s.character.animState} speed=${s.character.speed.toFixed(2)}`);
await shot(page, `${DIR}/04-walk.png`);
await page.evaluate(() => { window.__orbit3d.input.run = true; });
s = await pollUntil((x) => x.character.animState === "run", 15000);
ok("run state from skeletal clip", s.character.animState === "run", `state=${s.character.animState} speed=${s.character.speed.toFixed(2)}`);
await shot(page, `${DIR}/05a-run.png`);
await page.evaluate(() => {
  const e = window.__orbit3d;
  e.input.moveZ = 0; e.input.run = false;
  const gy = e.world.standHeight(15, 15);
  e.character.teleport(15.5, gy, 15.5);
});
await sleep(400);
await page.evaluate(() => { window.__orbit3d.input.jump = true; });
let sawJump = false;
for (let i = 0; i < 40 && !sawJump; i++) {
  await sleep(60);
  s = await snap();
  if (s.character.animState === "jump" || s.character.animState === "fall") sawJump = true;
}
if (sawJump) await shot(page, `${DIR}/05b-jump.png`);
ok("jump/fall air state observed", sawJump, `state=${s.character.animState}`);
await sleep(1600);
s = await snap();
ok("landing event recorded + back to idle",
  !!s.character.lastLanding && s.character.animState === "idle",
  `landing=${JSON.stringify(s.character.lastLanding)} state=${s.character.animState}`);
const wave = await page.evaluate(() => window.__orbit3d.triggerEmote("wave"));
await sleep(500);
s = await snap();
ok("wave emote plays real clip", wave.ok === true && s.character.animState === "wave", `animState=${s.character.animState}`);
const sit = await page.evaluate(() => window.__orbit3d.triggerEmote("sit"));
ok("sit honestly reports missing clip", sit.ok === false, JSON.stringify(sit));

// ---- ⑥ 猫咪跟随（带骨骼 Walk 动画）----
await page.evaluate(() => {
  const e = window.__orbit3d;
  const gy = e.world.standHeight(15, 15);
  e.character.teleport(15.5, gy, 15.5);
  // 把猫放到数格外（超出跟随触发距离 4.2、步行可达），验证它
  // 主动寻路跟随到位；软件渲染下游戏时间流速慢，起点不宜太远。
  const cy = e.world.standHeight(12, 12);
  e.cat.teleport(12.5, cy, 12.5);
});
let sawCatWalk = false;
{
  const t0 = Date.now();
  while (Date.now() - t0 < 90000) {
    s = await snap();
    const ce = s.entities.find((e) => e.slot === "cat");
    if (s.pet.state === "follow" && ce.animState === "walk") sawCatWalk = true;
    if ((s.pet.state === "stay" || s.pet.state === "follow")
      && Math.hypot(ce.x - s.character.x, ce.z - s.character.z) < 3.2 && sawCatWalk) break;
    await sleep(400);
  }
}
s = await snap();
const catE = s.entities.find((e) => e.slot === "cat");
const dist = Math.hypot(catE.x - s.character.x, catE.z - s.character.z);
ok("cat follows owner and stays near", (s.pet.state === "follow" || s.pet.state === "stay") && dist < 3.2,
  `state=${s.pet.state} dist=${dist.toFixed(2)}`);
ok("cat plays skeletal Walk while following", sawCatWalk, `catAnim=${catE.animState}`);
ok("cat stays on ground (no float/sink)", catE.onGround === true, `onGround=${catE.onGround}`);
await flyTo(
  [s.character.x + 3.4, s.character.y + 2.4, s.character.z + 3.4],
  [s.character.x, s.character.y + 0.6, s.character.z]);
await shot(page, `${DIR}/06-cat-follow.png`);
ok("screenshot 06 cat follow taken", true);

// ---- 猫回猫屋（20.2C 新行为 gohome -> wait）----
await page.evaluate(() => {
  const e = window.__orbit3d;
  const gy = e.world.standHeight(14, 12);
  e.cat.teleport(14.5, gy, 12.5);
  e.pet.goHome();
});
let sawGohome = false;
{
  const t0 = Date.now();
  while (Date.now() - t0 < 150000) {
    s = await snap();
    if (s.pet.state === "gohome") sawGohome = true;
    if (s.pet.state === "wait") break;
    await sleep(400);
  }
}
const catH = s.entities.find((e) => e.slot === "cat");
const homeDist = Math.hypot(catH.x - 11.5, catH.z - 8.5);
ok("cat gohome behaviour: travelled home and waits",
  sawGohome && s.pet.state === "wait" && homeDist < 1.4,
  `state=${s.pet.state} homeDist=${homeDist.toFixed(2)}`);
await flyTo([11.5, 9.5, 3.2], [11.5, 5.0, 8.3]);
await shot(page, `${DIR}/10-cat-home.png`);
ok("screenshot 10 cat home taken", true);

// ---- LOD 动态切换（女孩静止实体：远->2、近->0，位置/状态不变）----
s = await snap();
const g0 = s.entities.find((e) => e.slot === "girl");
await flyTo([g0.x + 24, g0.y + 13, g0.z + 24], [g0.x, g0.y + 0.8, g0.z]);
s = await pollUntil((x) => (x.entities.find((e) => e.slot === "girl") || {}).lod === 2, 30000);
const gFar = s.entities.find((e) => e.slot === "girl");
ok("LOD switches to 2 when far", gFar.lod === 2, `lod=${gFar.lod}`);
ok("LOD far swap keeps position & anim state",
  Math.abs(gFar.x - g0.x) < 0.05 && Math.abs(gFar.z - g0.z) < 0.05 && gFar.animState === g0.animState,
  `pos ${g0.x},${g0.z} -> ${gFar.x},${gFar.z}; anim ${g0.animState} -> ${gFar.animState}`);
await flyTo([gFar.x + 2.0, gFar.y + 1.1, gFar.z + 2.0], [gFar.x, gFar.y + 0.8, gFar.z]);
s = await pollUntil((x) => (x.entities.find((e) => e.slot === "girl") || {}).lod === 0, 30000);
const gNear = s.entities.find((e) => e.slot === "girl");
ok("LOD switches back to 0 when near", gNear.lod === 0, `lod=${gNear.lod}`);
ok("LOD near swap keeps position & anim state",
  Math.abs(gNear.x - g0.x) < 0.05 && Math.abs(gNear.z - g0.z) < 0.05 && gNear.animState === g0.animState,
  `anim ${gFar.animState} -> ${gNear.animState}`);
ok("no archived GLB (V1 / v2dec) requested during whole session",
  glbRequests.every((f) => !f.includes("-v1") && !f.includes("v2dec")), glbRequests.join(","));
ok("LOD variants loaded lazily on demand during session (LOD1 + LOD2)",
  glbRequests.some((f) => f.includes("-lod1")) && glbRequests.some((f) => f.includes("-lod2")),
  glbRequests.join(","));

// ---- ⑦ 家园全景 ----
await flyTo([31, 21, 31], [13, 4, 12]);
await shot(page, `${DIR}/07-home-panorama.png`);
ok("screenshot 07 panorama taken", true);

// ---- ⑧ 手机横屏（跟随镜头默认机位）----
await page.evaluate(() => {
  const e = window.__orbit3d;
  const gy = e.world.standHeight(15, 15);
  e.character.teleport(15.5, gy, 15.5);
  e.setCameraMode("follow");
});
await sleep(1200);
await shot(page, `${DIR}/08-phone-landscape.png`);
ok("screenshot 08 phone landscape taken", true);

// ---- ⑨ 画质三档对比（同一机位）----
await flyTo([10.5, 7.6, 17.5], [13.5, 5.2, 13.5]);
for (const q of ["high", "medium", "low"]) {
  const got = await page.evaluate((val) => { window.__orbit3d.setQuality(val); return window.__orbit3d.quality; }, q);
  await sleep(600);
  await shot(page, `${DIR}/09-quality-${q}.png`);
  ok(`quality ${q} applies`, got === q, `quality=${got}`);
}
await page.evaluate(() => window.__orbit3d.setQuality("medium"));

// ---- 性能采样（跟随视角，rAF 帧间隔统计，软件渲染口径）----
await page.evaluate(() => {
  const e = window.__orbit3d;
  const gy = e.world.standHeight(15, 15);
  e.character.teleport(15.5, gy, 15.5);
  e.setCameraMode("follow");
});
await sleep(1000);
const frameTimes = await page.evaluate(() => new Promise((resolve) => {
  const times = [];
  let last = performance.now();
  function tick(t) {
    times.push(t - last);
    last = t;
    if (times.length < 240) requestAnimationFrame(tick);
    else resolve(times);
  }
  requestAnimationFrame(tick);
}));
const sorted = [...frameTimes].sort((a, b) => a - b);
const avgMs = frameTimes.reduce((a, b) => a + b, 0) / frameTimes.length;
const p95Ms = sorted[Math.floor(sorted.length * 0.95)];
s = await snap();
const perf = {
  note: "SwiftShader software rendering; NOT real-device figures",
  avgFps: Math.round(1000 / avgMs * 10) / 10,
  avgFrameMs: Math.round(avgMs * 10) / 10,
  p95FrameMs: Math.round(p95Ms * 10) / 10,
  drawCalls: s.stats.drawCalls,
  triangles: s.stats.triangles,
  heapMB: s.stats.heapMB,
  entities: s.entities.map((e) => ({ slot: e.slot, version: e.assetVersion, lod: e.lod, anim: e.animState })),
  glbRequests
};
console.log("PERF", JSON.stringify(perf));
ok("perf sampled", perf.drawCalls > 0 && perf.triangles > 0, JSON.stringify(perf));

ok("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));

const failed = results.filter((r) => !r.ok);
writeFileSync(`${DIR}/perf.json`, JSON.stringify({ results, perf, errors }, null, 2));
console.log(`E2E DONE: ${results.length - failed.length}/${results.length} ok`);
await browser.close();
process.exit(failed.length ? 1 : 0);
