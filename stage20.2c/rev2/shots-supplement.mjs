// rev2 supplementary composed shots: boy+girl(+cat) on open ground,
// front / back / face close-up (the main E2E keeps its fixed cameras
// at spawn, where a tree occludes the girl and the back camera lands
// inside the house wall; these use the open plaza instead).
import { chromium } from "/home/hatch/workspace/tools/pw/node_modules/playwright-core/index.mjs";
const BASE = "http://127.0.0.1:8787";
const DIR = "/home/hatch/workspace/orbit-game/stage20.2c/rev2";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({
  executablePath: "/home/hatch/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell",
  args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--mute-audio", "--hide-scrollbars"],
});
const page = await browser.newPage({ viewport: { width: 932, height: 430 } });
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
await sleep(1500);
const gy = await page.evaluate(() => {
  const e = window.__orbit3d;
  const y = e.world.standHeight(15, 15);
  e.character.teleport(14.9, y, 15.5);
  e.girl.teleport(16.3, y, 15.5);
  e.cat.teleport(15.6, y, 16.4);
  e.pet.brain.state = "rest"; e.pet.brain.timer = 60;
  e.character.facePoint(14.9, 30, 2);
  e.girl.facePoint(16.3, 30, 2);
  e.cat.facePoint(15.6, 30, 2);
  return y;
});
await sleep(600);
await flyTo([15.6, gy + 1.7, 19.6], [15.6, gy + 0.9, 15.5]);
await page.screenshot({ path: `${DIR}/12-front-pair.png`, timeout: 120000 });
console.log("12-front-pair done");
await flyTo([15.6, gy + 1.55, 17.7], [15.6, gy + 1.22, 15.5]);
await page.screenshot({ path: `${DIR}/11-face-closeup.png`, timeout: 120000 });
console.log("11-face-closeup done");
await page.evaluate(() => {
  const e = window.__orbit3d;
  e.character.facePoint(14.9, 0, 2);
  e.girl.facePoint(16.3, 0, 2);
  e.cat.facePoint(15.6, 0, 2);
});
await sleep(500);
await flyTo([15.6, gy + 1.7, 11.4], [15.6, gy + 0.9, 15.5]);
await page.screenshot({ path: `${DIR}/02-back.png`, timeout: 120000 });
console.log("02-back done");
await browser.close();
console.log("SUPPLEMENT DONE");
