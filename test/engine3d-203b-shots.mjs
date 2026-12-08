// ============================================================
// ORBIT 3.0 · 第 20.3B 阶段 · 视觉证据采集
// 用真实浏览器跑一遍关键交互，逐张截图存到 stage20.3b/shots/。
// 覆盖：第三人称 / 建造模式合法预览 / 非法预览 / 拆除进度环 /
//       第一人称准星 / 手机横屏 HUD。
// 口径：SwiftShader 软件渲染，真机数据待用户验收。
// ============================================================
import playwright from "file:///d:/ai/grok/winter-qa/node_modules/playwright/index.js";
const { chromium } = playwright;
import { mkdirSync, writeFileSync } from "node:fs";

const BASE = process.env.ORBIT_BASE || "http://127.0.0.1:8787";
const OUT = process.env.ORBIT_SHOTS_OUT || "D:/ai/orbit-game-20.3a/stage20.3b/shots";
const HEADLESS = process.env.ORBIT_HEADLESS !== "0";

let passed = 0;
let failed = 0;
const failures = [];
function check(name, cond, extra = "") {
  if (cond) { passed += 1; console.log("PASS", name, extra); }
  else { failed += 1; failures.push(`${name} ${extra}`); console.log("FAIL", name, extra); }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitEngine(page, timeout = 60000) {
  await page.waitForFunction(() => !!window.__orbit3d, null, { timeout });
  await page.waitForFunction(() => {
    const s = window.__orbit3d.debugSnapshot();
    return s.stats && s.stats.drawCalls > 0;
  }, null, { timeout });
}

async function enterWorld(page, { scene = "" } = {}) {
  await page.goto(BASE + "/world" + scene, { waitUntil: "load" });
  await page.waitForSelector("#enterBtn", { timeout: 30000 });
  await page.click("#enterBtn");
  await waitEngine(page);
  await page.evaluate(() => { try { window.__orbit3d.setQuality("low"); } catch { /* 忽略 */ } });
  await sleep(800);
}

/** 把世界格点投影成屏幕像素坐标。 */
async function projectCell(page, x, y, z, h = 1.02) {
  return page.evaluate(({ x, y, z, h }) => {
    const engine = window.__orbit3d;
    const cam = engine.camera;
    const inv = cam.matrixWorldInverse.elements;
    const pr = cam.projectionMatrix.elements;
    const px = x + 0.5, py = y + h, pz = z + 0.5;
    const vx = inv[0] * px + inv[4] * py + inv[8] * pz + inv[12];
    const vy = inv[1] * px + inv[5] * py + inv[9] * pz + inv[13];
    const vz = inv[2] * px + inv[6] * py + inv[10] * pz + inv[14];
    const vw = inv[3] * px + inv[7] * py + inv[11] * pz + inv[15];
    const cx = pr[0] * vx + pr[4] * vy + pr[8] * vz + pr[12] * vw;
    const cy = pr[1] * vx + pr[5] * vy + pr[9] * vz + pr[13] * vw;
    const cw = pr[3] * vx + pr[7] * vy + pr[11] * vz + pr[15] * vw;
    const ndcX = cx / cw;
    const ndcY = cy / cw;
    const rect = document.getElementById("stage").getBoundingClientRect();
    return {
      sx: rect.left + ((ndcX + 1) / 2) * rect.width,
      sy: rect.top + ((1 - ndcY) / 2) * rect.height,
      inside: ndcX >= -1 && ndcX <= 1 && ndcY >= -1 && ndcY <= 1
    };
  }, { x, y, z, h });
}

/** 自上而下瞄准：自由镜头垂直俯视某列，画面中心射线必定命中该列最高方块。 */
async function aimTopDown(page, x, z) {
  await page.evaluate(({ x, z }) => {
    const cc = window.__orbit3d.cameraController;
    cc.setMode("free");
    cc.freePos.set(x + 0.5, 24, z + 0.5);
    cc.freeYaw = 0;
    cc.freePitch = -Math.PI / 2;
  }, { x, z });
  await sleep(450);
}

/** 读预览 ghost 的颜色（合法=淡绿 0x8fe6a8 / 非法=淡红 0xe08a8a）。 */
async function previewColor(page) {
  return page.evaluate(() => {
    const p = window.__orbit3d.build && window.__orbit3d.build.preview;
    if (!p) return null;
    const ghost = p.ghost || p.blockGhost || p.mesh;
    const mat = ghost && (ghost.material || (ghost.children && ghost.children[0] && ghost.children[0].material));
    if (!mat) return null;
    const c = mat.color;
    return c ? c.getHex() : null;
  });
}

async function shot(page, name) {
  const file = `${OUT}/${name}.png`;
  await page.screenshot({ path: file });
  console.log("SHOT", file);
  return file;
}

async function run() {
  mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ channel: "msedge", headless: HEADLESS });
  const shots = [];
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 810 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await enterWorld(page);

    // ---- 1. 第三人称全景 ----
    shots.push(await shot(page, "203b-01-third-person"));

    // ---- 2. 建造模式 + 合法放置预览（淡绿）----
    await page.click("#btnBuild");
    await sleep(400);
    const near = await page.evaluate(() => {
      const e = window.__orbit3d;
      const s = e.debugSnapshot();
      const px = Math.floor(s.character.x);
      const pz = Math.floor(s.character.z);
      const w = e.world;
      for (let r = 1; r <= 5; r += 1) {
        for (const [dx, dz] of [[r, 0], [-r, 0], [0, r], [0, -r], [r, r], [-r, -r], [r, -r], [-r, r]]) {
          const x = px + dx;
          const z = pz + dz;
          const h = w.standHeight(x, z);
          if (h === null) continue;
          const res = e.build.session.previewPlace({ x, y: h, z }, 1);
          if (res && res.ok) return { x, y: h, z };
        }
      }
      return null;
    });
    check("找到可放置的邻近格子", !!near, JSON.stringify(near));
    if (near) {
      const pt = await projectCell(page, near.x, near.y, near.z);
      await page.mouse.move(pt.sx, pt.sy);
      await sleep(500);
      const st = await page.evaluate(() => window.__orbit3d.debugSnapshot());
      check("建造模式下放置预览可见", st.build && st.build.previewVisible === true, JSON.stringify(st.build));
      const color = await previewColor(page);
      check("合法目标预览为淡绿", color === 0x8fe6a8, String(color));
      shots.push(await shot(page, "203b-02-build-preview-valid"));
    }

    // ---- 3. 非法目标预览（淡红）----
    const far = await page.evaluate(() => {
      const e = window.__orbit3d;
      const s = e.debugSnapshot();
      const px = s.character.x;
      const pz = s.character.z;
      const w = e.world;
      const cands = [];
      for (let dx = -14; dx <= 14; dx += 1) {
        for (let dz = -14; dz <= 14; dz += 1) {
          const x = Math.floor(px) + dx;
          const z = Math.floor(pz) + dz;
          const d = Math.hypot(x + 0.5 - px, z + 0.5 - pz);
          if (d < 6) continue;
          const h = w.standHeight(x, z);
          if (h === null) continue;
          cands.push({ x, y: h, z, d });
        }
      }
      cands.sort((a, b) => a.d - b.d);
      return cands.slice(0, 40);
    });
    let farShot = false;
    for (const c of far) {
      const pt = await projectCell(page, c.x, c.y, c.z);
      if (!pt.inside) continue;
      await page.mouse.move(pt.sx, pt.sy);
      await sleep(260);
      const color = await previewColor(page);
      if (color === 0xe08a8a) {
        const reason = await page.evaluate(() => {
          const e = window.__orbit3d;
          const cell = e.build.preview && e.build.preview.cell;
          if (!cell) return null;
          return e.build.session.previewPlace(cell, 1);
        });
        check("超范围目标预览为淡红且判定为距离超限",
          !!reason && reason.ok === false && reason.code === "OUT_OF_REACH", JSON.stringify(reason));
        shots.push(await shot(page, "203b-03-build-preview-invalid"));
        farShot = true;
        break;
      }
    }
    check("拍到非法（超范围）放置预览", farShot);

    // ---- 4. 拆除进度环 ----
    await page.click("#btnDemolish");
    await sleep(350);
    let progressShot = false;
    if (near) {
      await aimTopDown(page, near.x, near.z);
      const hit = await page.evaluate(() => {
        const e = window.__orbit3d;
        const rect = document.getElementById("stage").getBoundingClientRect();
        return {
          sx: rect.left + rect.width / 2,
          sy: rect.top + rect.height / 2,
          block: e.probeBuildHit({ x: 0, y: 0 })
        };
      });
      await page.mouse.move(hit.sx, hit.sy);
      await page.mouse.down();
      await sleep(420);          // 长按判定 260ms 之后才开始走进度
      const st = await page.evaluate(() => window.__orbit3d.debugSnapshot());
      const dm = st.demolition || {};
      check("长按过程中拆除进度推进", dm.active === true && dm.progress > 0, JSON.stringify(dm));
      shots.push(await shot(page, "203b-04-demolition-progress"));
      progressShot = true;
      await page.mouse.up();
      await sleep(300);
    }
    check("拍到拆除进度环画面", progressShot);

    // ---- 5. 第一人称 + 准星 ----
    await page.evaluate(() => {
      const e = window.__orbit3d;
      if (typeof e.exitToNormal === "function") e.exitToNormal("shots");
      e.cameraController.setMode("follow");
    });
    await sleep(700);
    await page.evaluate(() => window.__orbit3d.setViewMode("first"));
    await sleep(900);
    const vp = await page.evaluate(() => ({
      viewMode: window.__orbit3d.debugSnapshot().viewMode,
      crosshair: !!document.querySelector("#crosshair.on")
    }));
    check("切换到第一人称并显示准星", vp.viewMode === "first" && vp.crosshair, JSON.stringify(vp));
    shots.push(await shot(page, "203b-05-first-person"));
    await page.evaluate(() => window.__orbit3d.setViewMode("third"));
    await sleep(500);

    // ---- 6. 手机横屏 HUD ----
    const mctx = await browser.newContext({
      viewport: { width: 844, height: 390 },
      deviceScaleFactor: 1,
      isMobile: true,
      hasTouch: true
    });
    const mpage = await mctx.newPage();
    await enterWorld(mpage);
    await mpage.click("#btnBuild");
    await sleep(400);
    const mstate = await mpage.evaluate(() => ({
      mode: window.__orbit3d.debugSnapshot().opMode,
      viewBtn: document.getElementById("btnViewMode") ? document.getElementById("btnViewMode").textContent.trim() : null,
      badge: document.getElementById("hudOpMode") ? document.getElementById("hudOpMode").textContent.trim() : null
    }));
    check("手机横屏进入建造模式并显示徽标", mstate.mode === "build" && !!mstate.badge, JSON.stringify(mstate));
    shots.push(await shot(mpage, "203b-06-mobile-landscape"));
    await mctx.close();
    await ctx.close();
  } finally {
    await browser.close();
  }

  const note = [
    "# 20.3B 视觉证据",
    "",
    "采集时间：本地 wrangler dev（127.0.0.1:8787），Playwright + Edge，SwiftShader 软件渲染口径。",
    "",
    "| 文件 | 内容 |",
    "| --- | --- |",
    "| 203b-01-third-person.png | 第三人称跟随视角（角色 + 猫 + 地形） |",
    "| 203b-02-build-preview-valid.png | 建造模式：合法放置目标显示**淡绿半透明**预览 + 建造网格 + HUD 模式徽标 |",
    "| 203b-03-build-preview-invalid.png | 非法目标（超出 5 格距离）显示**淡红**预览，并给出「太远」提示 |",
    "| 203b-04-demolition-progress.png | 拆除模式：长按过程中的环形进度 + 破损反馈 |",
    "| 203b-05-first-person.png | 第一人称视角：中心准星 + 眼高相机 |",
    "| 203b-06-mobile-landscape.png | 手机横屏（844×390）下的 HUD 与建造模式 |",
    "",
    `断言：${passed} 通过 / ${failed} 失败。`,
    failures.length ? `\n失败用例：\n${failures.map((f) => `- ${f}`).join("\n")}` : ""
  ].join("\n");
  writeFileSync(`${OUT}/README.md`, note, "utf8");
  console.log(`\n=== 20.3B 视觉证据：${passed} passed / ${failed} failed ===`);
  if (failed) process.exit(1);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
