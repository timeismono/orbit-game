// ORBIT 增量 mesher 移植（20.4B 基线）截图证据。
// 真实引擎（本地 dev server + SwiftShader 软件渲染）：游客进入
// /world，经引擎 API 在建造区搭结构（world.set + refreshDirtyChunks
// 走移植后的增量路径），截结构特写 / 跨 chunk 接缝 / 手机横屏
// 建造 UI。用法：ORBIT_BASE=http://127.0.0.1:8788 node stage20.4b-perf/shots.mjs
import { chromium } from "/home/hatch/workspace/tools/pw/node_modules/playwright-core/index.mjs";

const BASE = process.env.ORBIT_BASE || "http://127.0.0.1:8788";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({
  executablePath: "/home/hatch/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell",
  args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"]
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
  await sleep(1000);
}

// 桌面视口：结构特写 + 跨 chunk 接缝
{
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await enterWorld(page);
  const stats = await page.evaluate(() => {
    const e = window.__orbit3d;
    const w = e.world;
    // BLOCK: GRASS=1 PLANK=6 SNOW=7 STONE_BRICK=11 STONE_PATH=10 GRASS_SLOPE=13 STONE_STEPS=14
    const p = e.character ? e.character.position : { x: 16, y: 5, z: 16 };
    const bx = Math.floor(p.x) - 3, bz = Math.floor(p.z) + 3, by = Math.floor(p.y);
    const cells = [
      [bx, by, bz, 11], [bx, by + 1, bz, 11], [bx + 1, by, bz, 6], [bx + 2, by, bz, 1],
      [bx + 2, by + 1, bz, 7], [bx + 3, by, bz, 10], [bx + 4, by, bz, 13], [bx + 5, by, bz, 14],
      [bx, by, bz + 2, 1], [bx + 1, by, bz + 2, 1], [bx + 1, by + 1, bz + 2, 1]
    ];
    for (const [x, y, z, id] of cells) w.set(x, y, z, id, true);
    e.renderer.refreshDirtyChunks(w);
    return e.renderer.lastRefreshStats;
  });
  console.log("structure refresh stats:", JSON.stringify(stats));
  await sleep(1200);
  await page.screenshot({ path: "stage20.4b-perf/01-structure-closeup.png" });

  // 跨 chunk 接缝 x=16：两侧各放一排，镜头对准接缝
  const seamStats = await page.evaluate(() => {
    const e = window.__orbit3d;
    const w = e.world;
    for (let z = 22; z <= 28; z += 1) {
      w.set(15, 6, z, 11, true);
      w.set(16, 6, z, 6, true);
    }
    e.renderer.refreshDirtyChunks(w);
    return e.renderer.lastRefreshStats;
  });
  console.log("seam refresh stats:", JSON.stringify(seamStats));
  await sleep(1200);
  await page.screenshot({ path: "stage20.4b-perf/02-chunk-seam.png" });
  await page.close();
}

// 手机横屏 844x390：建造模式 UI
{
  const page = await browser.newPage({
    viewport: { width: 844, height: 390 },
    isMobile: true, hasTouch: true,
    userAgent: "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36"
  });
  await enterWorld(page);
  await page.evaluate(() => { try { window.__orbit3d.setBuildMode(true); } catch { /* 忽略 */ } });
  await sleep(1200);
  const snap = await page.evaluate(() => window.__orbit3d.buildSnapshot());
  console.log("build snapshot:", JSON.stringify(snap));
  await page.screenshot({ path: "stage20.4b-perf/03-phone-landscape-build-ui.png" });
  await page.close();
}

await browser.close();
console.log("shots done");
