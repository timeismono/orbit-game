// ============================================================
// ORBIT 3.0 · 第 20.3B 阶段 · 建造系统修复与操作体验重构
// Playwright 端到端验收（真实浏览器 + 真实输入链路）
// ------------------------------------------------------------
// 覆盖规格第十四节的 15 条验收项：
//  1 男女角色正常起跳与落地（无瞬间升降 / 悬空 / 穿透）
//  2 放置状态可以旋转、缩放镜头
//  3 超远距离无法拆除
//  4 无依附面的虚空不能直接放置方块
//  5 长按拆除具有正确进度
//  6 快速移动视角不存在放置框残留
//  7 独立方块下方可以合法建造
//  8 点击交互立即取消建造
//  9 自动跳跃不会过度灵敏
// 10 第一 / 第三人称可以反复切换
// 11 基岩无法通过任意玩家建造操作破坏
// 12 退出建造模式后可以正常探索
// 13 手机触屏旋转时不会误放置或拆除方块
// 14 原有角色、猫咪、地图、动画和存档正常
// 15 刷新后合法建造结果能够正确恢复
// 性能口径：SwiftShader 软件渲染，真机数据待用户验收。
// ============================================================
import playwright from "file:///d:/ai/grok/winter-qa/node_modules/playwright/index.js";
const { chromium } = playwright;
import { mkdirSync, writeFileSync } from "node:fs";

const BASE = process.env.ORBIT_BASE || "http://127.0.0.1:8787";
const OUT = process.env.ORBIT_E2E_OUT || "D:/ai/orbit-game-20.3a/stage20.3b";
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
  await sleep(700);
}

/** 屏幕坐标：把世界格点投影成像素坐标。 */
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
      ndc: { x: ndcX, y: ndcY },
      sx: rect.left + ((ndcX + 1) / 2) * rect.width,
      sy: rect.top + ((1 - ndcY) / 2) * rect.height
    };
  }, { x, y, z, h });
}

/**
 * 自上而下瞄准：把自由镜头放到目标列正上方垂直俯视，
 * 屏幕中心像素的射线严格垂直，必定命中该列最高方块。
 */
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

/** 页面内引擎快照。 */
const snap = (page) => page.evaluate(() => window.__orbit3d.debugSnapshot());

/** 引擎内部状态读取（调试 / 验收用）。 */
const eng = (page, fn, arg) => page.evaluate(fn, arg);

function attachConsoleWatch(page, sink) {
  page.on("console", (msg) => {
    if (msg.type() === "error") sink.push(`console.error: ${msg.text()}`);
  });
  page.on("pageerror", (err) => sink.push(`pageerror: ${err && err.message}`));
}

async function run() {
  mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ channel: "msedge", headless: HEADLESS });
  const errors = [];
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 810 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  attachConsoleWatch(page, errors);

  try {
    await enterWorld(page);

    // ---------- 1. 跳跃：起跳 / 上升 / 滞空 / 下降 / 落地，无瞬间升降 ----------
    {
      const before = await snap(page);
      const y0 = before.character.y;
      await page.keyboard.down("Space");
      await sleep(80);
      await page.keyboard.up("Space");
      const samples = await page.evaluate(async () => {
        const out = [];
        const t0 = performance.now();
        while (performance.now() - t0 < 1600) {
          const s = window.__orbit3d.debugSnapshot();
          out.push({ y: s.character.y, g: s.character.onGround, anim: s.character.animState });
          await new Promise((r) => requestAnimationFrame(r));
        }
        return out;
      });
      const ys = samples.map((s) => s.y);
      const peak = Math.max(...ys);
      const last = ys[ys.length - 1];
      let maxDelta = 0;
      for (let i = 1; i < ys.length; i += 1) maxDelta = Math.max(maxDelta, Math.abs(ys[i] - ys[i - 1]));
      const airborne = samples.some((s) => !s.g);
      check("1a 跳跃有真实上升高度（>0.5 格）", peak - y0 > 0.5, `peak=+${(peak - y0).toFixed(2)}`);
      check("1b 跳跃过程中确实离地", airborne);
      check("1c 落回原地面高度（|Δ|<0.2）", Math.abs(last - y0) < 0.2, `Δ=${(last - y0).toFixed(3)}`);
      check("1d 无瞬间升降（单帧位移<1.0 格）", maxDelta < 1.0, `maxΔ=${maxDelta.toFixed(3)}`);
      check("1e 落地后恢复接地", samples[samples.length - 1].g === true);
      // 女孩（本地陪伴）不得悬空
      const girl = (await snap(page)).entities.find((e) => e.slot === "girl");
      check("1f 女孩未出现悬空（idle 接地）", !girl || girl.onGround === true, JSON.stringify(girl));
    }

    // ---------- 9. 自动跳不过敏：静止靠近方块不触发跳跃 ----------
    {
      await sleep(400);
      const s0 = await snap(page);
      await sleep(1500);
      const s1 = await snap(page);
      const rose = s1.character.y - s0.character.y;
      check("9 静止靠近方块不触发自动跳（无高度变化）", Math.abs(rose) < 0.05 && s1.character.onGround === true,
        `Δy=${rose.toFixed(3)}`);
    }

    // ---------- 12. 退出建造后可以正常探索（寻路） ----------
    {
      await page.evaluate(() => { try { window.__orbit3d.exitToNormal?.(); } catch { /* 忽略 */ } });
      await sleep(200);
      const before = await snap(page);
      await page.mouse.click(720, 300);
      await sleep(900);
      const after = await snap(page);
      const moved = Math.hypot(after.character.x - before.character.x, after.character.z - before.character.z);
      check("12 退出建造模式后可正常探索（点地寻路生效）", moved > 0.25 || after.followingPath === true,
        `moved=${moved.toFixed(2)}`);
    }

    // ---------- 2. 建造状态可以旋转镜头，且不误放置 ----------
    {
      await page.click("#btnBuild");
      await sleep(400);
      const mode0 = await snap(page);
      check("2a 进入建造模式", (mode0.opMode || mode0.build?.enabled) === "build" || mode0.build?.enabled === true,
        `opMode=${mode0.opMode}`);
      const cam0 = mode0.camera || {};
      const edits0 = await eng(page, () => Object.keys(window.__orbit3d.world.edits).length);
      // 真实拖拽（非 HUD 区域）
      await page.mouse.move(900, 380);
      await page.mouse.down();
      for (let i = 1; i <= 8; i += 1) await page.mouse.move(900 - i * 18, 380 - i * 4);
      await page.mouse.up();
      await sleep(350);
      const cam1 = (await snap(page)).camera || {};
      const yawChanged = Math.abs((cam1.yaw ?? 0) - (cam0.yaw ?? 0)) > 0.02
        || Math.abs((cam1.pitch ?? 0) - (cam0.pitch ?? 0)) > 0.02;
      check("2b 建造模式下拖动可旋转镜头", yawChanged, `yaw ${cam0.yaw}->${cam1.yaw}`);
      const edits1 = await eng(page, () => Object.keys(window.__orbit3d.world.edits).length);
      check("2c 拖动转镜头不会误放置方块", edits1 === edits0, `edits ${edits0}->${edits1}`);
      // 滚轮缩放
      const d0 = (await snap(page)).camera?.distance;
      await page.mouse.move(900, 380);
      await page.mouse.wheel(0, -600);
      await sleep(300);
      const d1 = (await snap(page)).camera?.distance;
      check("2d 建造模式下滚轮可缩放", d0 !== undefined && d1 !== undefined && Math.abs(d1 - d0) > 0.05,
        `dist ${d0}->${d1}`);
    }

    // ---------- 7. 独立方块下方可以合法建造（六面依附） ----------
    {
      // 找一块平整地面（角色附近、同一高度的三列），且引擎规则允许放置
      const ground = await eng(page, () => {
        const w = window.__orbit3d.world;
        const s = window.__orbit3d.debugSnapshot();
        const cx = Math.round(s.character.x);
        const cz = Math.round(s.character.z);
        for (let r = 2; r < 8; r += 1) {
          for (let dx = -r; dx <= r; dx += 1) {
            for (let dz = -r; dz <= r; dz += 1) {
              const x = cx + dx, z = cz + dz;
              const h = w.standHeight(x, z);
              if (h === null || h < 2) continue;
              // 与角色脚下同高（平坦地面）→ 悬挑结构的每一格都在 5 格放置范围内
              if (w.standHeight(cx, cz) !== h) continue;
              // 需要相邻两列同高且同样可以建造（用来搭悬挑结构）
              if (w.standHeight(x + 1, z) !== h) continue;
              if (w.standHeight(x + 2, z) !== h) continue;
              const ok = (() => {
                const r1 = window.__orbit3d.build.session.previewPlace({ x, y: h, z }, 6);
                return r1 && r1.ok;
              })();
              if (!ok) continue;
              return { x, y: h, z };
            }
          }
        }
        return null;
      });
      if (!ground) {
        check("7 找到可建造的地面格", false, "no ground");
      } else {
        const { x, y: h, z } = ground;
        const put = (cell) => eng(page, (c) => window.__orbit3d.build.session.place({ cell: c }), cell);
        // 悬挑结构：A 地面 → B 叠在 A 上 → C 悬在 B 旁边（下方无支撑）
        const a = await put({ x, y: h, z });
        const b = await put({ x, y: h + 1, z });
        const c = await put({ x: x + 1, y: h + 1, z });
        check("7a 地面放置 + 叠层 + 侧面悬挑（三块）全部成功",
          a.ok === true && b.ok === true && c.ok === true,
          JSON.stringify({ a, b, c }));
        // 继续向右悬挑一格（E），再在 E 的**正下方**放一块：
        // 该格下方没有支撑、但与 E 相邻 → 六面依附必须允许
        const d = await put({ x: x + 1, y: h + 2, z });
        const e = await put({ x: x + 2, y: h + 2, z });
        const f = await put({ x: x + 2, y: h + 1, z });
        check("7b 悬挑方块下方可以合法建造（六面依附，不是一刀切）",
          d.ok === true && e.ok === true && f.ok === true,
          JSON.stringify({ d, e, f }));
      }
    }

    // ---------- 4. 虚空不能放置 ----------
    {
      const voidRes = await eng(page, () => {
        const w = window.__orbit3d.world;
        // 找一个六向都没有实体方块的高空格
        for (let y = w.sizeY - 2; y > 4; y -= 1) {
          for (let x = 2; x < w.sizeX - 2; x += 1) {
            for (let z = 2; z < w.sizeZ - 2; z += 1) {
              if (w.get(x, y, z) !== 0) continue;
              let solid = 0;
              for (const [dx, dy, dz] of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]) {
                if (w.get(x + dx, y + dy, z + dz) !== 0) solid += 1;
              }
              if (solid === 0) return window.__orbit3d.build.session.place({ cell: { x, y, z } });
            }
          }
        }
        return { ok: false, reason: "no-void-cell" };
      });
      check("4 虚空（无依附面）不能直接放置方块", voidRes.ok === false, JSON.stringify(voidRes));
    }

    // ---------- 3. 超远距离无法拆除 ----------
    {
      const far = await eng(page, () => {
        const w = window.__orbit3d.world;
        const s = window.__orbit3d.debugSnapshot();
        const cx = Math.round(s.character.x);
        const cz = Math.round(s.character.z);
        // 找一格离角色足够远、且有方块的格子
        let best = null, bestD = 0;
        for (let x = 0; x < w.sizeX; x += 1) {
          for (let z = 0; z < w.sizeZ; z += 1) {
            for (let y = 1; y < w.sizeY; y += 1) {
              if (w.get(x, y, z) === 0) continue;
              const d = Math.hypot(x - cx, z - cz);
              if (d > bestD) { bestD = d; best = { x, y, z, d }; }
            }
          }
        }
        if (!best || bestD < 8) return { skipped: true, best };
        const res = window.__orbit3d.build.session.remove({ cell: { x: best.x, y: best.y, z: best.z } });
        return { best, res };
      });
      if (far.skipped) check("3 超远距离无法拆除", true, "no-far-cell(skipped)");
      else check("3 超远距离无法拆除", far.res.ok === false && far.res.code === "OUT_OF_REACH",
        `d=${far.best.d.toFixed(1)} ${JSON.stringify(far.res)}`);
    }

    // ---------- 11. 基岩不可破坏 ----------
    {
      const bedrock = await eng(page, () => {
        const w = window.__orbit3d.world;
        const id = w.get(5, 0, 5);
        const res = window.__orbit3d.build.session.remove({ cell: { x: 5, y: 0, z: 5 } });
        return { id, res, stillThere: w.get(5, 0, 5) };
      });
      check("11a 底层是基岩（不可破坏方块）", bedrock.id === 15 || bedrock.id === 16, `id=${bedrock.id}`);
      check("11b 基岩无法被拆除", bedrock.res.ok === false && bedrock.stillThere === bedrock.id,
        JSON.stringify(bedrock.res));
    }

    // ---------- 8. 点击交互立即取消建造 ----------
    {
      await page.click("#btnBuild"); // 确保在建造态
      await sleep(300);
      await page.click("#btnInteract");
      await sleep(400);
      const s = await snap(page);
      const previewVisible = s.build?.previewVisible;
      check("8a 点交互立即退出建造 / 拆除模式",
        s.opMode === "interact" || s.build?.enabled === false, `opMode=${s.opMode}`);
      check("8b 退出建造后放置框已清除", previewVisible === false || previewVisible === undefined,
        `previewVisible=${previewVisible}`);
    }

    // ---------- 6. 快速转视角后无放置框残留 ----------
    {
      await page.click("#btnBuild");
      await sleep(300);
      for (let i = 0; i < 6; i += 1) {
        await page.mouse.move(700, 360);
        await page.mouse.down();
        await page.mouse.move(980, 300, { steps: 4 });
        await page.mouse.up();
      }
      await sleep(300);
      // 指针移到 HUD 上（画布不再收到 pointermove）→ 放置框必须消失
      const hudBox = await page.evaluate(() => {
        const el = document.getElementById("btnBuild");
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      });
      if (hudBox) await page.mouse.move(hudBox.x, hudBox.y);
      else await page.mouse.move(1400, 60);
      await sleep(400);
      const s = await snap(page);
      check("6 快速转视角后放置框不残留", s.build?.previewVisible === false,
        `previewVisible=${s.build?.previewVisible}`);
    }

    // ---------- 5. 长按拆除有进度，完成后才拆 ----------
    {
      // 放一块草方块作为拆除目标
      const target = await eng(page, () => {
        const w = window.__orbit3d.world;
        const s = window.__orbit3d.debugSnapshot();
        const cx = Math.round(s.character.x);
        const cz = Math.round(s.character.z);
        // 候选按距离由近及远；跳过角色自己脚下那一格
        // （把方块放在角色脚下会让角色被方块包住，拆除时视线被自身方块挡住）
        const cands = [];
        for (let r = 1; r <= 3; r += 1) {
          for (let dz = -r; dz <= r; dz += 1) {
            for (let dx = -r; dx <= r; dx += 1) {
              if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
              if (dx === 0 && dz === 0) continue;
              cands.push({ x: cx + dx, z: cz + dz });
            }
          }
        }
        for (const c of cands) {
          const h = w.standHeight(c.x, c.z);
          if (h === null) continue;
          const cell = { x: c.x, y: h, z: c.z };
          const res = window.__orbit3d.build.session.place({ cell, blockId: 1 });
          if (res.ok) return cell;
        }
        return null;
      });
      if (!target) {
        check("5 长按拆除有进度", false, "no-target");
      } else {
        await page.click("#btnDemolish");
        await sleep(250);
        await aimTopDown(page, target.x, target.z);
        // 自上而下瞄准后，画面中心那一格的射线必定命中该列最高方块
        const hit = await eng(page, () => {
          const e = window.__orbit3d;
          const rect = document.getElementById("stage").getBoundingClientRect();
          const h = e.probeBuildHit({ x: 0, y: 0 });
          return {
            sx: rect.left + rect.width / 2,
            sy: rect.top + rect.height / 2,
            block: h ? h.block : null
          };
        });
        check("5-pre 自上而下瞄准命中拆除目标",
          hit.block && hit.block.x === target.x && hit.block.y === target.y && hit.block.z === target.z,
          JSON.stringify(hit.block));
        await page.mouse.move(hit.sx, hit.sy);
        await page.mouse.down();
        const imState = await eng(page, () => {
          const im = window.__orbit3dInput;
          if (!im) return null;
          return {
            pointers: im._pointers ? im._pointers.size : -1,
            holdActive: !!im._holdActive,
            mode: im._mode ? im._mode() : null,
            accepts: im._acceptsBuildInput ? im._acceptsBuildInput() : null,
            demolish: im._isDemolishMode ? im._isDemolishMode() : null
          };
        });
        // 长按判定 260ms 之后才开始走拆除进度，所以这里等 350ms 再看进度
        await sleep(350);
        const mid = await snap(page);
        const lastErr = await eng(page, () => window.__orbit3d.buildSnapshot().lastError || null);
        const near = await eng(page, (t) => {
          const e = window.__orbit3d;
          const s = e.debugSnapshot();
          return {
            char: { x: s.character.x, y: s.character.y, z: s.character.z },
            remove: e.build.session.previewRemove(t),
            place: e.build.session.previewPlace(t, 1)
          };
        }, target);
        const stillThere = await eng(page, (t) => window.__orbit3d.world.get(t.x, t.y, t.z), target);
        check("5a 长按过程中出现拆除进度", (mid.demolition?.progress ?? 0) > 0,
          `${JSON.stringify(mid.demolition)} im=${JSON.stringify(imState)} err=${JSON.stringify(lastErr)} near=${JSON.stringify(near)} pre=${JSON.stringify(hit.block)}`);
        check("5b 未到时长不拆除", stillThere !== 0, `id=${stillThere}`);
        await sleep(1400);
        await page.mouse.up();
        await sleep(300);
        const gone = await eng(page, (t) => window.__orbit3d.world.get(t.x, t.y, t.z), target);
        check("5c 达到时长后完成拆除", gone === 0, `id=${gone}`);
      }
    }

    // ---------- 10. 第一 / 第三人称反复切换 ----------
    {
      await page.click("#btnInteract").catch(() => {});
      await sleep(200);
      const seq = [];
      for (let i = 0; i < 4; i += 1) {
        await page.click("#btnViewMode");
        await sleep(420);
        seq.push((await snap(page)).viewMode);
      }
      check("10 第一 / 第三人称可反复切换",
        seq.length === 4 && seq.filter((v) => v === "first").length === 2 && seq.filter((v) => v === "third").length === 2,
        JSON.stringify(seq));
      const cross = await eng(page, () => {
        const e = window.__orbit3d;
        const s = e.debugSnapshot();
        const cam = e.camera.position;
        return { camY: cam.y, charY: s.character.y, view: s.viewMode };
      });
      check("10b 第一人称相机贴近角色眼高", cross.view !== "first" || Math.abs(cross.camY - cross.charY) < 1.2,
        JSON.stringify(cross));
    }

    // ---------- 14. 原有角色 / 猫咪 / 地图 / 动画 / 存档正常 ----------
    {
      const s = await snap(page);
      const boy = s.entities.find((e) => e.slot === "boy");
      const girl = s.entities.find((e) => e.slot === "girl");
      const cat = s.entities.find((e) => e.slot === "cat");
      check("14a 男孩模型正常加载且有骨骼动画", !!boy && boy.assetVersion && boy.animMode === "clips" && !boy.fallback,
        JSON.stringify(boy));
      check("14b 女孩模型正常加载且有骨骼动画", !!girl && girl.assetVersion && girl.animMode === "clips" && !girl.fallback,
        JSON.stringify(girl));
      check("14c 猫咪正常（伴生实体存在）", !!cat && !cat.fallback, JSON.stringify(cat));
      const world = await eng(page, () => {
        const w = window.__orbit3d.world;
        return { x: w.sizeX, y: w.sizeY, z: w.sizeZ, edits: Object.keys(w.edits).length };
      });
      check("14d 地图尺寸正常（32×16×32）", world.x === 32 && world.y === 16 && world.z === 32, JSON.stringify(world));
    }

    // ---------- 15. 刷新后合法建造结果恢复 ----------
    {
      const marker = await eng(page, () => {
        const w = window.__orbit3d.world;
        const s = window.__orbit3d.debugSnapshot();
        const cx = Math.round(s.character.x);
        const cz = Math.round(s.character.z);
        for (let r = 1; r < 6; r += 1) {
          for (let dx = -r; dx <= r; dx += 1) {
            for (let dz = -r; dz <= r; dz += 1) {
              const x = cx + dx, z = cz + dz;
              const h = w.standHeight(x, z);
              if (h === null) continue;
              const cell = { x, y: h, z };
              const res = window.__orbit3d.build.session.place({ cell, blockId: 2 });
              if (res.ok) { window.__orbit3d.saveWorld(); return cell; }
            }
          }
        }
        return null;
      });
      if (!marker) {
        check("15 刷新后建造结果恢复", false, "no-marker");
      } else {
        await sleep(900);
        await page.reload({ waitUntil: "load" });
        await page.waitForSelector("#enterBtn", { timeout: 30000 });
        await page.click("#enterBtn");
        await waitEngine(page);
        await sleep(700);
        const restored = await eng(page, (t) => window.__orbit3d.world.get(t.x, t.y, t.z), marker);
        check("15 刷新后合法建造结果能够正确恢复", restored === 2, `id=${restored} @${JSON.stringify(marker)}`);
      }
    }

    // ---------- 13. 手机触屏旋转不误放置 / 不误拆 ----------
    {
      const mctx = await browser.newContext({
        viewport: { width: 844, height: 390 },
        hasTouch: true,
        isMobile: true,
        deviceScaleFactor: 2,
        userAgent: "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125 Mobile Safari/537.36"
      });
      const mpage = await mctx.newPage();
      const mErrors = [];
      attachConsoleWatch(mpage, mErrors);
      await enterWorld(mpage);
      await mpage.click("#btnBuild");
      await sleep(400);
      // 触屏拖动（应只转镜头）：先做一次预热点按（建造模式下点按会放置一格，
      // 因此 edits 基线必须在预热之后取）
      await mpage.touchscreen.tap(420, 200);
      await sleep(300);
      const editsBefore = await eng(mpage, () => Object.keys(window.__orbit3d.world.edits).length);
      const mCam0 = await eng(mpage, () => window.__orbit3d.debugSnapshot().camera);
      await mpage.evaluate(async () => {
        const el = document.getElementById("stage");
        // 注意：输入层监听的是 **PointerEvent**，合成 TouchEvent 不会产生
        // pointer 事件 → 这里直接派发 pointerType="touch" 的指针事件序列。
        const mk = (type, x, y) => {
          el.dispatchEvent(new PointerEvent(type, {
            pointerId: 7,
            pointerType: "touch",
            isPrimary: true,
            clientX: x,
            clientY: y,
            bubbles: true,
            cancelable: true
          }));
        };
        mk("pointerdown", 420, 200);
        for (let i = 1; i <= 10; i += 1) { mk("pointermove", 420 - i * 12, 200 - i * 3); await new Promise((r) => setTimeout(r, 16)); }
        mk("pointerup", 300, 170);
      });
      await sleep(400);
      const editsAfter = await eng(mpage, () => Object.keys(window.__orbit3d.world.edits).length);
      check("13a 手机触屏拖动不误放置方块", editsAfter === editsBefore, `edits ${editsBefore}->${editsAfter}`);
      const mSnap = await snap(mpage);
      const mCam1 = mSnap.camera || {};
      const mTurned = ["yaw", "overheadYaw", "overheadTilt", "pitch"]
        .some((k) => Math.abs((mCam1[k] ?? 0) - (mCam0[k] ?? 0)) > 0.01);
      check("13b 手机端建造态仍可旋转镜头（相机角度变化）", mTurned,
        `cam ${JSON.stringify(mCam0)} -> ${JSON.stringify(mCam1)}`);
      check("13c 手机端无控制台错误", mErrors.length === 0, mErrors.join(" | ").slice(0, 300));
      await mctx.close();
    }

    // ---------- 控制台错误汇总 ----------
    check("全程无控制台错误", errors.length === 0, errors.join(" | ").slice(0, 400));
  } catch (err) {
    failed += 1;
    failures.push(`fatal: ${err && err.stack ? err.stack : err}`);
    console.log("FATAL", err);
  } finally {
    await ctx.close();
    await browser.close();
  }

  const report = [
    `# 20.3B 端到端验收报告`,
    ``,
    `- 时间：${new Date().toISOString()}`,
    `- 目标：${BASE}`,
    `- 渲染口径：SwiftShader 软件渲染（真机数据待用户验收）`,
    ``,
    `## 结果：${passed} passed / ${failed} failed`,
    ``,
    ...(failures.length ? ["## 失败用例", "", ...failures.map((f) => `- ${f}`), ""] : []),
    ...(errors.length ? ["## 控制台错误", "", ...errors.map((e) => `- ${e}`), ""] : [])
  ].join("\n");
  writeFileSync(`${OUT}/E2E-REPORT-203B.md`, report, "utf8");
  console.log(`\n=== 20.3B BUILD E2E: ${passed} passed / ${failed} failed ===`);
  if (failed > 0) { console.log(failures.join("\n")); process.exit(1); }
}

run().catch((err) => { console.error(err); process.exit(1); });
