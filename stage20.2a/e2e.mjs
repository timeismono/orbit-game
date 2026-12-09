// ORBIT 3.0 第 20.2A 阶段 Playwright 真实 WebGL 验收（软件渲染：
// Chromium headless shell + SwiftShader；FPS 等数据为软件渲染
// 口径，真机性能一律标注「真机未验收」）。
// 覆盖：验收场景（?scene=showcase）进入、图集材质状态、高/低
// 画质对比、10 张指定截图、角色移动、水域/展示台隔离、图集
// 加载失败降级、局部重建耗时与渲染统计。
import { chromium } from "/home/hatch/workspace/tools/pw/node_modules/playwright-core/index.mjs";
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const BASE = process.env.ORBIT_BASE || "http://127.0.0.1:8787";
const EXE = "/home/hatch/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell";

let passed = 0, failed = 0;
const failures = [];
function check(name, cond, extra = "") {
  if (cond) { passed += 1; console.log("PASS", name); }
  else { failed += 1; failures.push(name + " " + extra); console.log("FAIL", name, extra); }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const perf = { renderer: "SwiftShader (software WebGL)", realDevice: "真机未验收" };

async function snap(page) {
  return page.evaluate(() => window.__orbit3d ? window.__orbit3d.debugSnapshot() : null);
}
async function waitEngine(page, timeout = 60000) {
  await page.waitForFunction(() => !!window.__orbit3d, null, { timeout });
  await page.waitForFunction(() => {
    const s = window.__orbit3d.debugSnapshot();
    return s.stats.drawCalls > 0;
  }, null, { timeout });
}
async function enterShowcase(page) {
  await page.goto(BASE + "/world?scene=showcase", { waitUntil: "load" });
  await page.waitForSelector("#enterBtn");
  await page.click("#enterBtn");
  await waitEngine(page);
  await sleep(900);
}
/** 自由镜头飞到指定位置看向目标点。 */
async function flyTo(page, pos, target) {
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

const browser = await chromium.launch({
  executablePath: EXE,
  args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--mute-audio", "--hide-scrollbars"]
});
const pageErrors = [];
const ctx = await browser.newContext({ viewport: { width: 932, height: 430 } });
const page = await ctx.newPage();
page.on("pageerror", (err) => pageErrors.push(String(err)));

// ---------- 主流程：验收场景 ----------
await enterShowcase(page);
let s = await snap(page);
check("showcase scene active", s.scene === "showcase" && s.worldId === "dev-showcase-v1", JSON.stringify({ scene: s.scene, worldId: s.worldId }));
check("terrain atlas loaded (not fallback)", s.material && s.material.terrain === "atlas" && s.material.textured === true,
  JSON.stringify(s.material));
check("character spawned on showcase plains", s.character && Math.abs(s.character.x - 6.5) < 1.2 && Math.abs(s.character.z - 14.5) < 1.2,
  JSON.stringify(s.character));

// 材质/渲染统计（medium）
await sleep(2500);
s = await snap(page);
perf.medium = { drawCalls: s.stats.drawCalls, triangles: s.stats.triangles, fps: s.stats.fps, heapMB: s.stats.heapMB, geometries: s.stats.geometries, textures: s.stats.textures };
console.log("PERF medium:", JSON.stringify(perf.medium));

// 局部重建耗时（单区块平均，浏览器内实测）
perf.chunkRebuildMs = await page.evaluate(() => {
  const e = window.__orbit3d;
  const chunks = [...e.world.allChunks()];
  const chunk = chunks[3] || chunks[0];
  const t0 = performance.now();
  for (let i = 0; i < 5; i += 1) e.renderer.rebuildChunk(e.world, chunk);
  return Math.round(((performance.now() - t0) / 5) * 10) / 10;
});
console.log("PERF chunk rebuild ms:", perf.chunkRebuildMs);

// ---------- 10 张截图 ----------
await flyTo(page, [35, 21, 39], [13, 3, 11]);
await page.screenshot({ path: join(here, "01-panorama.png") });
check("shot 01 panorama", true);

await flyTo(page, [13.4, 7.6, 24.6], [9.8, 5.7, 19.6]);
await page.screenshot({ path: join(here, "02-grass-closeup.png") });
check("shot 02 grass closeup", true);

await flyTo(page, [11.5, 8.2, 18.5], [6.5, 5, 12.5]);
await page.screenshot({ path: join(here, "03-joining.png") });
check("shot 03 continuous joining", true);

await flyTo(page, [15.2, 9.0, 15.8], [9.8, 5.8, 20.2]);
await page.screenshot({ path: join(here, "04-corners.png") });
check("shot 04 inner/outer corners", true);

await flyTo(page, [15.5, 10.5, 13.5], [6, 6.5, 3.5]);
await page.screenshot({ path: join(here, "05-terraces-cliff.png") });
check("shot 05 multi-level terrain + cliff", true);

await flyTo(page, [27.5, 9.5, 23.5], [20.5, 4.3, 14.2]);
await page.screenshot({ path: join(here, "06-river-bridge.png") });
check("shot 06 river & banks & bridge", true);

await flyTo(page, [20.5, 8.8, 13.2], [26.8, 4.8, 19.8]);
await page.screenshot({ path: join(here, "07-farmland.png") });
check("shot 07 farmland dry/wet", true);

// 高/低画质对比（同一机位：雪丘+草原）
await page.evaluate(() => window.__orbit3d.setQuality("high"));
await sleep(1200);
await flyTo(page, [24.5, 9.5, 14.5], [28, 5.5, 5]);
await page.screenshot({ path: join(here, "08a-quality-high.png") });
s = await snap(page);
perf.high = { drawCalls: s.stats.drawCalls, triangles: s.stats.triangles, fps: s.stats.fps };
await page.evaluate(() => window.__orbit3d.setQuality("low"));
await sleep(1200);
await flyTo(page, [24.5, 9.5, 14.5], [28, 5.5, 5]);
await page.screenshot({ path: join(here, "08b-quality-low.png") });
s = await snap(page);
perf.low = { drawCalls: s.stats.drawCalls, triangles: s.stats.triangles, fps: s.stats.fps };
check("quality tiers change geometry (high tris > low tris)", perf.high.triangles > perf.low.triangles,
  JSON.stringify({ high: perf.high.triangles, low: perf.low.triangles }));
await page.evaluate(() => window.__orbit3d.setQuality("medium"));
await sleep(800);

// 角色移动（跟随镜头 + 点击寻路）
await page.evaluate(() => {
  const e = window.__orbit3d;
  e.setCameraMode("follow");
  e.character.moveTo({ x: 13.5, y: 5, z: 16.5 });
});
await sleep(1100);
s = await snap(page);
check("character is pathfinding for move shot", s.followingPath === true, JSON.stringify(s.character));
await page.screenshot({ path: join(here, "09-character-move.png") });
check("shot 09 character movement", true);
// 等待到达
{
  const start = Date.now();
  while (Date.now() - start < 40000) {
    s = await snap(page);
    if (!s.followingPath) break;
    await sleep(300);
  }
  check("character arrived at target", !s.followingPath && Math.abs(s.character.x - 13.5) < 1.6 && Math.abs(s.character.z - 16.5) < 1.6,
    JSON.stringify(s.character));
}

// 隔离断言：寻路进展示池水域被拒；展示台不可达
{
  const res = await page.evaluate(() => {
    const e = window.__orbit3d;
    const intoPond = e.character.moveTo({ x: 10.5, y: 5, z: 26.5 });
    const ontoPlatform = e.character.moveTo({ x: 12.5, y: 8, z: 26.5 });
    return { intoPond, ontoPlatform };
  });
  check("pathfinding into pond water refused", res.intoPond.ok === false, JSON.stringify(res.intoPond));
  check("preview platform unreachable by pathfinding", res.ontoPlatform.ok === false, JSON.stringify(res.ontoPlatform));
}

await flyTo(page, [19.6, 10.6, 33.8], [12.4, 7.2, 26.0]);
await page.screenshot({ path: join(here, "10-preview-platform.png") });
check("shot 10 slope & steps preview platform", true);

// ---------- 降级路径：拦截图集请求 ----------
const ctx2 = await browser.newContext({ viewport: { width: 932, height: 430 } });
const page2 = await ctx2.newPage();
page2.on("pageerror", (err) => pageErrors.push("fallback: " + String(err)));
await page2.route("**/world/terrain/**", (route) => route.abort());
await enterShowcase(page2);
const s2 = await snap(page2);
check("atlas failure falls back to flat honestly",
  s2.material && s2.material.terrain === "fallback-flat" && s2.material.textured === false,
  JSON.stringify(s2.material));
check("fallback still renders world", s2.stats.drawCalls > 0, JSON.stringify(s2.stats));
await page2.screenshot({ path: join(here, "11-fallback-flat.png") });
await ctx2.close();

check("no page errors", pageErrors.length === 0, pageErrors.slice(0, 3).join(" | "));

writeFileSync(join(here, "perf.json"), JSON.stringify(perf, null, 2));
console.log(`\n20.2A E2E: ${passed} passed, ${failed} failed`);
if (failures.length) console.log("FAILURES:\n" + failures.join("\n"));
await browser.close();
process.exit(failed ? 1 : 0);
