// ORBIT 3.0 阶段 20.2B 浏览器端验收（Playwright + Chromium headless shell）
// 场景：家园测试地图（scene=home）。证据：截图存 stage20.2b/，
// 断言与性能数据存 perf.json。镜头操作沿用 20.2A e2e 的 freePos 方式。
import { chromium } from "/home/hatch/workspace/tools/pw/node_modules/playwright-core/index.mjs";
import { writeFileSync } from "node:fs";

const BASE = "http://127.0.0.1:8787";
const DIR = "/home/hatch/workspace/orbit-game/stage20.2b";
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

const snap = () => page.evaluate(() => window.__orbit3d.debugSnapshot());
/** 软件渲染帧率低：轮询等待某条件成立（状态机证据以数值断言为准）。 */
async function pollUntil(fn, timeoutMs = 12000) {
  const t0 = Date.now();
  let s = await snap();
  while (!fn(s) && Date.now() - t0 < timeoutMs) { await sleep(300); s = await snap(); }
  return s;
}
async function shot(pg, path) {
  // 软件渲染下单帧很慢，截图等待稳定帧需放宽超时
  await pg.screenshot({ path, timeout: 120000 });
}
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
await sleep(2500);

let s = await snap();
ok("home scene boots", s.scene === "home" && s.worldId === "dev-home-v1", `${s.scene}/${s.worldId}`);
ok("3 entities (boy/girl/cat)", s.entityCount === 3, `entities=${s.entityCount}`);
const boy = s.entities.find((e) => e.slot === "boy");
const girl = s.entities.find((e) => e.slot === "girl");
const cat0 = s.entities.find((e) => e.slot === "cat");
ok("boy uses formal GLB with skeletal clips",
  boy && boy.assetId === "char-boy" && boy.animMode === "clips" && !boy.placeholder && !boy.fallback,
  JSON.stringify(boy));
ok("girl uses formal GLB with skeletal clips",
  girl && girl.assetId === "char-girl" && girl.animMode === "clips", JSON.stringify(girl));
ok("cat uses formal GLB, static (no skeleton, honestly reported)",
  cat0 && cat0.assetId === "pet-cat" && cat0.animMode === "static", JSON.stringify(cat0));
ok("pet brain present, local-only state", !!s.pet && typeof s.pet.state === "string", JSON.stringify(s.pet));
ok("normal strength default 0.7", Math.abs(s.material.normalStrength - 0.7) < 1e-6, `ns=${s.material.normalStrength}`);
ok("terrain atlas loaded (not fallback)", s.material.terrain === "atlas" && s.material.textured === true,
  JSON.stringify({ terrain: s.material.terrain, textured: s.material.textured }));

// ---- ① 男孩女孩近景（正式模型）----
await flyTo([4.8, 6.2, 14.6], [7.8, 5.6, 10.3]);
await shot(page, `${DIR}/01-closeup-boy-girl.png`);
ok("screenshot 01 closeup taken", true);

// ---- ② 行走与奔跑（骨骼动画状态；先移到花园空地避免遮挡拉近）----
await page.evaluate(() => {
  const e = window.__orbit3d;
  const gy = e.world.standHeight(15, 15);
  e.character.teleport(15.5, gy, 15.5);
  e.setCameraMode("follow");
  e.input.moveZ = -1; e.input.run = false;
});
s = await pollUntil((x) => x.character.animState === "walk", 12000);
ok("walk state from skeletal clip", s.character.animState === "walk", `state=${s.character.animState} speed=${s.character.speed.toFixed(2)}`);
await shot(page, `${DIR}/02a-walk.png`);
await page.evaluate(() => { window.__orbit3d.input.run = true; });
s = await pollUntil((x) => x.character.animState === "run", 12000);
ok("run state from skeletal clip", s.character.animState === "run", `state=${s.character.animState} speed=${s.character.speed.toFixed(2)}`);
await shot(page, `${DIR}/02b-run.png`);
await page.evaluate(() => {
  const e = window.__orbit3d;
  e.input.moveZ = 0; e.input.run = false;
  const gy = e.world.standHeight(15, 15);
  e.character.teleport(15.5, gy, 15.5);
});

// ---- ③ 跳跃（jump 状态 + 落地事件）----
await sleep(400);
await page.evaluate(() => { window.__orbit3d.input.jump = true; });
let sawJump = false;
for (let i = 0; i < 40 && !sawJump; i++) {
  await sleep(60);
  s = await snap();
  if (s.character.animState === "jump" || s.character.animState === "fall") sawJump = true;
}
if (sawJump) await shot(page, `${DIR}/03-jump.png`);
ok("jump/fall air state observed", sawJump, `state=${s.character.animState}`);
await sleep(1600);
s = await snap();
ok("landing event recorded", !!s.character.lastLanding, JSON.stringify(s.character.lastLanding));
ok("back to idle after landing", s.character.animState === "idle", `state=${s.character.animState}`);

// ---- 挥手（真实片段）/ 坐下（缺失如实拒绝）----
const wave = await page.evaluate(() => window.__orbit3d.triggerEmote("wave"));
await sleep(500);
s = await snap();
ok("wave emote plays real clip", wave.ok === true && s.character.animState === "wave", `animState=${s.character.animState}`);
await shot(page, `${DIR}/10-wave.png`);
const sit = await page.evaluate(() => window.__orbit3d.triggerEmote("sit"));
ok("sit honestly reports missing clip", sit.ok === false, JSON.stringify(sit));

// ---- ④ 猫咪跟随 ----
await page.evaluate(() => {
  const e = window.__orbit3d;
  const gy = e.world.standHeight(15, 15);
  e.character.teleport(15.5, gy, 15.5);
});
await sleep(6000);
s = await snap();
const catE = s.entities.find((e) => e.slot === "cat");
const dist = Math.hypot(catE.x - s.character.x, catE.z - s.character.z);
ok("cat follows owner and stays near", (s.pet.state === "follow" || s.pet.state === "stay") && dist < 3.2,
  `state=${s.pet.state} dist=${dist.toFixed(2)}`);
ok("cat stays on ground (no float/sink)", catE.onGround === true, `onGround=${catE.onGround}`);
await flyTo(
  [s.character.x + 3.4, s.character.y + 2.4, s.character.z + 3.4],
  [s.character.x, s.character.y + 0.6, s.character.z]);
await shot(page, `${DIR}/04-cat-follow.png`);
ok("screenshot 04 cat follow taken", true);

// 点击猫咪 → 接近反馈（把猫的世界坐标投影为 NDC 后走真实 handleTap 路径；
// 软件渲染下用鼠标点选小目标不稳定，投影点选与真实点击同路径）
const tapResult = await page.evaluate(() => {
  const e = window.__orbit3d;
  const c = e.debugSnapshot().entities.find((x) => x.slot === "cat");
  const V = e.camera.position.constructor;
  const v = new V(c.x, c.y + 0.25, c.z).project(e.camera);
  return e.handleTap({ x: v.x, y: v.y });
});
await sleep(700);
s = await snap();
ok("tapping cat triggers approach feedback",
  tapResult && tapResult.entity === "cat" && (s.pet.state === "approach" || s.pet.state === "stay"),
  `tap=${JSON.stringify(tapResult)} state=${s.pet.state}`);

// ---- ⑤ 家园全景 ----
await flyTo([31, 21, 31], [13, 4, 12]);
await shot(page, `${DIR}/05-home-panorama.png`);
ok("screenshot 05 panorama taken", true);

// ---- A2 崖壁连续土层（家园高地台面侧面）----
await flyTo([25.5, 9.5, 11], [18, 6, 3.5]);
await shot(page, `${DIR}/09-cliff-layers.png`);
ok("screenshot 09 cliff layers taken", true);

// ---- 法线三档对比（同一机位）----
await flyTo([10.5, 7.6, 17.5], [13.5, 5.2, 13.5]);
for (const [tag, v] of [["04", 0.4], ["07", 0.7], ["10", 1.0]]) {
  const got = await page.evaluate((val) => window.__orbit3d.setNormalStrength(val), v);
  await sleep(500);
  ok(`normal strength set ${v}`, Math.abs(got - v) < 1e-6, `got=${got}`);
  await shot(page, `${DIR}/08-normal-${tag}.png`);
}
await page.evaluate(() => window.__orbit3d.setNormalStrength(0.7));

// ---- ⑦ 高/中/低画质对比（同一机位）+ 性能 ----
await flyTo([24, 14, 26], [12, 4.5, 11]);
const perf = {};
for (const q of ["high", "medium", "low"]) {
  await page.evaluate((quality) => window.__orbit3d.setQuality(quality), q);
  await sleep(1600);
  s = await snap();
  perf[q] = {
    drawCalls: s.stats.drawCalls, triangles: s.stats.triangles,
    textures: s.stats.textures, geometries: s.stats.geometries,
  };
  await shot(page, `${DIR}/07-quality-${q}.png`);
  ok(`quality ${q} applied`, s.quality === q, `quality=${s.quality}`);
}
await page.evaluate(() => window.__orbit3d.setQuality("medium"));

// ---- ⑥ 手机横屏跟随视角 ----
await page.evaluate(() => {
  const e = window.__orbit3d;
  e.resetWorld();
  e.setCameraMode("follow");
});
await sleep(1500);
s = await snap();
ok("resetWorld returns home, companions respawned", s.entityCount === 3, `entities=${s.entityCount}`);
ok("default follow pitch is 0.62 rad (~35.5°)", Math.abs(s.camera.pitch - 0.62) < 0.03, `pitch=${s.camera.pitch}`);
await shot(page, `${DIR}/06-phone-landscape.png`);

// 性能采样（跟随视角、medium；软件渲染口径，与 20.2A 同法标注）
await sleep(4000);
s = await snap();
perf.follow = {
  drawCalls: s.stats.drawCalls, triangles: s.stats.triangles,
  textures: s.stats.textures, geometries: s.stats.geometries,
  fps: s.stats.fps, frameMs: s.stats.frameMs, heapMB: s.stats.heapMB,
  entities: s.entityCount, activeAnimations: s.activeAnimations,
};
ok("fps sampled at follow view (software rendering)", s.stats.fps > 0,
  `fps=${s.stats.fps} frameMs=${s.stats.frameMs} heapMB=${s.stats.heapMB}`);

// ---- 镜头恢复默认（设置面板按钮真实可用）----
await page.evaluate(() => window.__orbit3d.cameraController.orbit(1.2, 0.3));
await page.click("#btnSettings");
await sleep(300);
await page.click("#btnResetView");
await sleep(400);
s = await snap();
ok("settings reset-view restores defaults", Math.abs(s.camera.pitch - 0.62) < 0.03 && Math.abs(s.camera.distance - 8.5) < 0.3,
  `pitch=${s.camera.pitch} dist=${s.camera.distance}`);
await page.click("#btnSettings");

// ---- 降级路径：拦截女孩 GLB → 占位降级 + Debug 标注 ----
await page.close();
const page2 = await browser.newPage({ viewport: { width: 932, height: 430 } });
page2.on("pageerror", (e) => errors.push("page2: " + String(e)));
await page2.route("**/assets3d/char-girl-v1.glb", (route) => route.abort());
await page2.goto(`${BASE}/world?scene=home`, { waitUntil: "domcontentloaded" });
await page2.click("#enterBtn");
await page2.waitForFunction(() => !!window.__orbit3d, null, { timeout: 120000 });
await page2.waitForFunction(() => {
  const s = window.__orbit3d.debugSnapshot();
  return s.stats.drawCalls > 0 && s.entities.length >= 3;
}, null, { timeout: 120000 });
await sleep(2000);
const s2 = await page2.evaluate(() => window.__orbit3d.debugSnapshot());
const girl2 = s2.entities.find((e) => e.slot === "girl");
ok("GLB load failure degrades to placeholder with honest flags",
  girl2 && girl2.fallback === true && girl2.placeholder === true,
  JSON.stringify(girl2));
await page2.close();

ok("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));

writeFileSync(`${DIR}/perf.json`, JSON.stringify({ perf, results }, null, 2));
const failed = results.filter((r) => !r.ok);
console.log(`\n== 20.2B E2E: ${results.length - failed.length}/${results.length} passed ==`);
await browser.close();
process.exit(failed.length ? 1 : 0);
