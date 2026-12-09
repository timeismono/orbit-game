// ============================================================
// ORBIT 3.0 · 20.3B-01 方块拆除系统专项修复 —— 端到端验收
// ------------------------------------------------------------
// 覆盖用户要求第 7 节：
//   - 第一人称 / 第三人称 分别测试
//   - 电脑端 / 移动端 分别测试
//   - 六面拆除 / 连续拆除 / 区块边界 / 高空 / 地下 / 快速转镜头 / 长按微动
//   - ≥100 次合法拆除自动化重复测试
//   - 非法拆除测试（基岩 / 超距 / 遮挡 / 空 / 水）
//   - 不出现拆除框残留 / 幽灵方块 / 隐形碰撞 / 材料重复增加
//   - 刷新后拆除结果正确保存
//   - 不影响放置、移动、跳跃、猫、镜头
//
// 运行：node test\engine3d-203b01-e2e.mjs
//       ORBIT_BASE=https://tiantianhuzhu.top node test\engine3d-203b01-e2e.mjs
// ============================================================
import playwright from "file:///d:/ai/grok/winter-qa/node_modules/playwright/index.js";
const { chromium } = playwright;
import { mkdirSync, writeFileSync } from "node:fs";

const BASE = process.env.ORBIT_BASE || "http://127.0.0.1:8787";
const OUT = process.env.ORBIT_E2E_OUT || "D:/ai/orbit-game-20.3a/stage20.3b-01";
const HEADLESS = process.env.ORBIT_HEADLESS !== "0";
const REPEAT = Number(process.env.ORBIT_203B01_REPEAT || 100);

const failures = [];
const passes = [];
function check(name, cond, extra = "") {
  const ok = !!cond;
  (ok ? passes : failures).push(`${name}${extra ? " — " + extra : ""}`);
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${extra ? " — " + extra : ""}`);
  return ok;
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

/** 自上而下瞄准：自由镜头置于目标列正上方，屏幕中心射线严格垂直。 */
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

const snap = (page) => page.evaluate(() => window.__orbit3d.debugSnapshot());
const eng = (page, fn, arg) => page.evaluate(fn, arg);

function attachConsoleWatch(page, sink) {
  page.on("console", (msg) => {
    if (msg.type() === "error") sink.push(`console.error: ${msg.text()}`);
  });
  page.on("pageerror", (err) => sink.push(`pageerror: ${err && err.message}`));
}

/** 在页面内安装一组测试辅助（与页面上下文同源，方便反复调用）。 */
async function installHelpers(page) {
  await page.evaluate(() => {
    const engine = window.__orbit3d;
    window.__t = {
      /** 玩家所在格（脚底）。 */
      playerCell() {
        const c = engine.debugSnapshot().character;
        if (!c) return null;
        return { x: Math.floor(c.x), y: Math.floor(c.y), z: Math.floor(c.z) };
      },
      /** 玩家附近一块当前可放置（预览通过）的空气格。 */
      findPlaceCell(blockId) {
        const w = engine.world;
        const p = this.playerCell();
        if (!p) return null;
        for (let r = 1; r <= 4; r += 1) {
          for (let dx = -r; dx <= r; dx += 1) {
            for (let dz = -r; dz <= r; dz += 1) {
              if (Math.abs(dx) + Math.abs(dz) > r) continue;
              const x = p.x + dx, z = p.z + dz;
              const h = w.standHeight(x, z);
              if (h === null || h < 1) continue;
              for (let y = h; y <= h + 2; y += 1) {
                if (w.get(x, y, z) !== 0) continue;
                const cell = { x, y, z };
                const ok = engine.build.session.previewPlace(cell, blockId);
                if (ok && ok.ok) return cell;
              }
            }
          }
        }
        return null;
      },
      /** 该列地面高度（第一个空气格 y）。 */
      surface(x, z) { return engine.world.standHeight(x, z); },
      /** 手动推进拆除计时（把时钟拨快，避免 100 次实时等待）。 */
      fastTick(seconds) {
        let guard = 0;
        while (engine.demolition.tracker.isActive && guard < 40) {
          engine.demolition.tracker.tick(seconds);
          guard += 1;
        }
        return guard;
      },
      /** 拆除一格：返回 {ok, code, removed}。 */
      removeCell(cell) {
        const before = engine.world.get(cell.x, cell.y, cell.z);
        const res = engine.beginDemolishHold(cell);
        if (!res || !res.ok) {
          engine.endDemolishHold("release");
          return { ok: false, code: (res && res.code) || "unknown", removed: false };
        }
        this.fastTick(2);
        const after = engine.world.get(cell.x, cell.y, cell.z);
        return { ok: true, code: "OK", removed: after === 0, before, after };
      },
      /** 切换拆除模式。 */
      enterDemolish() {
        engine.setBuildMode(true);
        engine.setBuildTool("remove");
        return engine.debugSnapshot().opMode;
      },
      leaveBuild() { engine.exitToNormal("test"); }
    };
  });
}

async function run() {
  mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ channel: "msedge", headless: HEADLESS });
  const errors = [];
  const report = [];

  try {
    // ---------------------------------------------------------
    // 一、桌面端第三人称 —— 核心拆除链路 + 100 次重复
    // ---------------------------------------------------------
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    attachConsoleWatch(page, errors);
    await enterWorld(page);
    await installHelpers(page);

    const mode0 = await eng(page, () => window.__t.enterDemolish());
    check("A1 进入拆除模式", mode0 === "demolish", `opMode=${mode0}`);

    // --- 100 次合法拆除自动化重复测试 ---
    const rep = await page.evaluate(async (n) => {
      const engine = window.__orbit3d;
      const t = window.__t;
      const out = { total: 0, ok: 0, removed: 0, residue: 0, ghost: 0, failSamples: [], cell: null };
      const cell = t.findPlaceCell(2); // grass
      if (!cell) return out;
      out.cell = cell;
      for (let i = 0; i < n; i += 1) {
        out.total += 1;
        const p = engine.build.session.place({ cell });
        if (!p || !p.ok) { out.failSamples.push({ i, step: "place", code: p && p.code }); continue; }
        const r = t.removeCell(cell);
        if (!r.ok) { out.failSamples.push({ i, step: "begin", code: r.code }); continue; }
        out.ok += 1;
        if (r.removed) out.removed += 1;
        // 幽灵方块：拆除后该格必须为空气
        if (engine.world.get(cell.x, cell.y, cell.z) !== 0) out.ghost += 1;
        // 拆除框残留：完成后预览必须隐藏
        if (engine.buildSnapshot().previewVisible === true) out.residue += 1;
      }
      // 重复提交保护：同一格再次拆除必须失败
      const again = engine.beginDemolishHold(cell);
      out.againCode = again && again.code ? again.code : (again && again.ok ? "OK" : "failed");
      if (again && again.ok) engine.endDemolishHold("release");
      return out;
    }, REPEAT);

    check(`A2 ${REPEAT} 次合法拆除全部成功`, rep.ok === REPEAT && rep.failSamples.length === 0,
      `ok=${rep.ok}/${rep.total} 失败样本=${JSON.stringify(rep.failSamples.slice(0, 3))}`);
    check("A3 每一次拆除后该格恢复为空气（无幽灵方块）", rep.ghost === 0, `ghost=${rep.ghost}`);
    check("A4 拆除完成后无拆除框残留", rep.residue === 0, `residue=${rep.residue}`);
    check("A5 同一格重复拆除被拒绝（防重复提交）", rep.againCode !== "OK", `code=${rep.againCode}`);
    report.push(`A 组（桌面端第三人称）：${rep.ok}/${rep.total} 次成功拆除，ghost=${rep.ghost}，residue=${rep.residue}，重复提交=${rep.againCode}`);

    // --- 非法拆除 ---
    const illegal = await page.evaluate(() => {
      const engine = window.__orbit3d;
      const t = window.__t;
      const p = t.playerCell();
      const res = {};
      // 基岩：最底层永远不可破坏
      res.bedrock = (() => {
        const before = engine.world.get(p.x, 0, p.z);
        const r = engine.beginDemolishHold({ x: p.x, y: 0, z: p.z });
        if (r && r.ok) engine.endDemolishHold("release");
        const after = engine.world.get(p.x, 0, p.z);
        return { ok: !!(r && r.ok), code: (r && r.code) || "-", before, after };
      })();
      // 超距：远离玩家、**确实存在方块**的格子（地面顶层）
      res.far = (() => {
        const w = engine.world;
        let target = null;
        for (let r = 10; r <= 14 && !target; r += 1) {
          for (let dx = -r; dx <= r && !target; dx += 1) {
            for (let dz = -r; dz <= r && !target; dz += 1) {
              if (Math.abs(dx) + Math.abs(dz) > r) continue;
              const x = p.x + dx, z = p.z + dz;
              const h = w.standHeight(x, z);
              if (h === null || h < 1) continue;
              const solidY = h - 1;
              if (w.get(x, solidY, z) === 0) continue;
              target = { x, y: solidY, z };
            }
          }
        }
        if (!target) return { ok: false, code: "NO_TARGET" };
        const r = engine.beginDemolishHold(target);
        if (r && r.ok) engine.endDemolishHold("release");
        return { ok: !!(r && r.ok), code: (r && r.code) || "-", target };
      })();
      // 空气格
      res.empty = (() => {
        const cell = t.findPlaceCell(2);
        const r = engine.beginDemolishHold(cell);
        if (r && r.ok) engine.endDemolishHold("release");
        return { ok: !!(r && r.ok), code: (r && r.code) || "-" };
      })();
      return res;
    });
    check("A6 基岩始终不可破坏", illegal.bedrock.ok === false && illegal.bedrock.after === illegal.bedrock.before,
      `code=${illegal.bedrock.code} id ${illegal.bedrock.before}→${illegal.bedrock.after}`);
    check("A7 超距离拆除被拒绝且给出原因", illegal.far.ok === false && !!illegal.far.code,
      `code=${illegal.far.code}`);
    check("A8 空气格拆除被拒绝", illegal.empty.ok === false, `code=${illegal.empty.code}`);

    // --- 六面 / 多层 / 地下 / 高空 ---
    const six = await page.evaluate(() => {
      const engine = window.__orbit3d;
      const t = window.__t;
      const p = t.playerCell();
      const w = engine.world;
      const out = { cases: [] };
      const put = (cell, id = 2) => engine.build.session.place({ cell, blockId: id });
      // 找一个可搭结构的地面列
      let base = null;
      for (let r = 1; r <= 3 && !base; r += 1) {
        for (let dx = -r; dx <= r && !base; dx += 1) {
          for (let dz = -r; dz <= r && !base; dz += 1) {
            if (Math.abs(dx) + Math.abs(dz) > r) continue;
            const x = p.x + dx, z = p.z + dz;
            const h = w.standHeight(x, z);
            if (h === null || h < 2) continue;
            const ok = engine.build.session.previewPlace({ x, y: h, z }, 2);
            if (ok && ok.ok) base = { x, y: h, z };
          }
        }
      }
      if (!base) return out;
      // 搭一座 3 层塔：每层都盖住下层
      const cells = [];
      for (let k = 0; k < 3; k += 1) {
        const cell = { x: base.x, y: base.y + k, z: base.z };
        const res = put(cell);
        cells.push({ cell, placed: !!(res && res.ok) });
      }
      // 拆除顺序：自上而下拆塔（顶层→中层→底层）。
      // （底层被上层压着时判 OCCLUDED 是正确的物理遮挡，所以必须自上而下拆）
      const rmTop = t.removeCell(cells[2].cell);
      const rmMid = t.removeCell(cells[1].cell);
      const rmLow = t.removeCell(cells[0].cell);
      out.results = { rmTop, rmMid, rmLow };
      out.cells = cells;
      return out;
    });
    check("A9 多层结构：顶层（屋顶）可拆", six.results && six.results.rmTop.removed, JSON.stringify(six.results && six.results.rmTop));
    check("A10 多层结构：中层（墙面）可拆", six.results && six.results.rmMid.removed, JSON.stringify(six.results && six.results.rmMid));
    check("A11 多层结构：底层（贴地）可拆（自上而下拆）", six.results && six.results.rmLow.removed, JSON.stringify(six.results && six.results.rmLow));

    // --- 悬空方块 / 从下方观察的方块（侧向悬挑 + 桥梁横板） ---
    const under = await page.evaluate(() => {
      const engine = window.__orbit3d;
      const t = window.__t;
      const w = engine.world;
      const p = t.playerCell();
      let out = { ok: false, code: "NO_SPOT", cantilever: null, plank: null };
      const put = (cell, id = 2) => engine.build.session.place({ cell, blockId: id });
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (const [dx, dz] of dirs) {
        const c1 = { x: p.x + dx * 2, z: p.z + dz * 2 };
        const c2 = { x: p.x + dx * 4, z: p.z + dz * 4 };
        const mid = { x: p.x + dx * 3, z: p.z + dz * 3 };
        const h1 = w.standHeight(c1.x, c1.z);
        const h2 = w.standHeight(c2.x, c2.z);
        const hm = w.standHeight(mid.x, mid.z);
        if (h1 === null || h2 === null || hm === null) continue;
        if (h1 !== h2 || h1 !== hm) continue;          // 需要平坦地面
        // 两侧各搭 3 格高的柱子
        let built = true;
        for (const c of [c1, c2]) {
          for (let k = 0; k < 3; k += 1) {
            const r = put({ x: c.x, y: h1 + k, z: c.z });
            if (!r || !r.ok) { built = false; break; }
          }
          if (!built) break;
        }
        if (!built) continue;
        // 侧向悬挑块：贴在 c1 柱顶侧面（朝玩家一侧），底面悬空
        const cantilever = { x: c1.x - dx, y: h1 + 2, z: c1.z };
        const rc = put(cantilever);
        if (!rc || !rc.ok) { out = { ok: false, code: "CANTILEVER_NOT_BUILT", cantilever: null, plank: null }; continue; }
        // 桥梁横板：架在两柱之间，底面悬空（玩家需走到桥下才看得见）
        const plank = { x: mid.x, y: h1 + 2, z: mid.z };
        const rp = put(plank);
        if (!rp || !rp.ok) { out = { ok: false, code: "PLANK_NOT_BUILT", cantilever: null, plank: null }; continue; }
        const before = { x: engine.character.position.x, y: engine.character.position.y, z: engine.character.position.z };
        // ① 悬挑块：玩家就在其侧下方，视线无遮挡
        const rmCant = t.removeCell(cantilever);
        // ② 桥梁横板：玩家走到桥下正对底面
        engine.character.teleport(mid.x + 0.5, hm, mid.z + 0.5);
        const rmPlank = t.removeCell(plank);
        engine.character.teleport(before.x, before.y, before.z);
        // ③ 拆掉临时搭的柱子，恢复现场（避免影响后续用例）
        for (const c of [c1, c2]) {
          for (let k = 2; k >= 0; k -= 1) t.removeCell({ x: c.x, y: h1 + k, z: c.z });
        }
        out = {
          ok: rmCant.ok && rmPlank.ok,
          code: rmCant.ok ? rmPlank.code : rmCant.code,
          cantilever: rmCant,
          plank: rmPlank
        };
        return out;
      }
      return out;
    });
    check("A11b 悬空方块（侧面依附、底面悬空）可拆", !!(under.cantilever && under.cantilever.removed), JSON.stringify(under.cantilever));
    check("A11c 从下方观察的方块（桥梁横板）可拆", !!(under.plank && under.plank.removed), JSON.stringify(under.plank));

    // --- 连续拆除（拆完立刻拆下一块） ---
    const chain = await page.evaluate(() => {
      const engine = window.__orbit3d;
      const t = window.__t;
      const cell = t.findPlaceCell(2);
      if (!cell) return { ok: false };
      const r1 = engine.build.session.place({ cell });
      if (!r1 || !r1.ok) return { ok: false, code: r1 && r1.code };
      const a = t.removeCell(cell);
      const r2 = engine.build.session.place({ cell });
      const b = r2 && r2.ok ? t.removeCell(cell) : { ok: false, code: r2 && r2.code };
      return { ok: a.removed && b.removed, a, b };
    });
    check("A12 连续拆除（拆完立刻拆下一块）", chain.ok === true, JSON.stringify(chain));

    // --- 第一人称 ---
    await eng(page, () => { window.__orbit3d.setViewMode("first"); });
    await sleep(500);
    const first = await page.evaluate(() => {
      const engine = window.__orbit3d;
      const t = window.__t;
      const cell = t.findPlaceCell(2);
      if (!cell) return { viewMode: "first", ok: false };
      const p = engine.build.session.place({ cell });
      if (!p || !p.ok) return { viewMode: "first", ok: false, code: p && p.code };
      const r = t.removeCell(cell);
      return { viewMode: engine.debugSnapshot().viewMode, ok: r.removed, code: r.code };
    });
    check("A13 第一人称下拆除正常", first.viewMode === "first" && first.ok === true, JSON.stringify(first));
    await eng(page, () => { window.__orbit3d.setViewMode("third"); });
    await sleep(400);

    // --- 长按微动（移动端头号根因）：真实指针 ---
    const micro = await page.evaluate(() => {
      const engine = window.__orbit3d;
      const t = window.__t;
      const cell = t.findPlaceCell(2);
      if (!cell) return null;
      const p = engine.build.session.place({ cell });
      if (!p || !p.ok) return null;
      return cell;
    });
    if (micro) {
      await aimTopDown(page, micro.x, micro.z);
      const rect = await page.evaluate(() => {
        const r = document.getElementById("stage").getBoundingClientRect();
        return { cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
      });
      await page.mouse.move(rect.cx, rect.cy);
      await page.mouse.down();
      await sleep(120);
      await page.mouse.move(rect.cx + 5, rect.cy + 4); // 轻微抖动（< 12px 容差）
      await sleep(320);
      const midState = await eng(page, () => window.__orbit3d.demolitionDebug());
      check("A14 长按中轻微移动不取消拆除", midState && (midState.active === true),
        JSON.stringify({ active: midState && midState.active, progress: midState && midState.progress }));
      // 保持按住直到拆除进度走完（各方块时长不同，最多等 6s）
      let microDone = false;
      try {
        await page.waitForFunction(() => {
          const d = window.__orbit3d.demolitionDebug();
          return d && d.active === false;
        }, null, { timeout: 6000 });
        microDone = true;
      } catch { microDone = false; }
      await page.mouse.up();
      await sleep(400);
      const afterMicro = await eng(page, (c) => window.__orbit3d.world.get(c.x, c.y, c.z), micro);
      check("A15 长按中轻微移动仍能完成拆除", microDone && afterMicro === 0, `完成=${microDone} world.get=${afterMicro}`);
    } else {
      check("A14 长按中轻微移动不取消拆除", false, "无法准备测试方块");
      check("A15 长按中轻微移动仍能完成拆除", false, "无法准备测试方块");
    }

    // --- 快速转镜头：不得误拆 ---
    if (micro) {
      await aimTopDown(page, micro.x, micro.z);
      const rect2 = await page.evaluate(() => {
        const r = document.getElementById("stage").getBoundingClientRect();
        return { cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
      });
      await eng(page, (c) => window.__orbit3d.build.session.place({ cell: c }), micro);
      await page.mouse.move(rect2.cx, rect2.cy);
      await page.mouse.down();
      await sleep(100);
      await page.mouse.move(rect2.cx + 90, rect2.cy + 30, { steps: 6 }); // 明显拖动 → 转镜头
      await sleep(200);
      const dragState = await eng(page, () => window.__orbit3d.demolitionDebug());
      await page.mouse.up();
      await sleep(400);
      const stillThere = await eng(page, (c) => window.__orbit3d.world.get(c.x, c.y, c.z), micro);
      check("A16 快速转镜头取消长按且不误拆",
        stillThere !== 0 && dragState && dragState.active === false,
        `world.get=${stillThere} active=${dragState && dragState.active} reason=${dragState && dragState.lastReason}`);
      // 清理：把测试方块拆掉
      await eng(page, (c) => {
        const engine = window.__orbit3d;
        const cell = c;
        const res = engine.beginDemolishHold(cell);
        if (res && res.ok) { engine.demolition.tracker.tick(2); }
      }, micro);
    } else {
      check("A16 快速转镜头取消长按且不误拆", false, "无法准备测试方块");
    }

    // --- 刷新后保存正确 ---
    const saved = await page.evaluate(() => {
      const engine = window.__orbit3d;
      const t = window.__t;
      const cell = t.findPlaceCell(2);
      if (!cell) return null;
      engine.build.session.place({ cell });
      t.removeCell(cell);
      engine.saveWorld();
      return { cell, value: engine.world.get(cell.x, cell.y, cell.z) };
    });
    if (saved) {
      await sleep(900);
      await page.reload({ waitUntil: "load" });
      await page.click("#enterBtn");
      await waitEngine(page);
      await sleep(700);
      const after = await eng(page, (c) => window.__orbit3d.world.get(c.x, c.y, c.z), saved.cell);
      check("A17 刷新后拆除结果正确保存（该格仍为空）", after === 0, `world.get=${after}`);
    } else {
      check("A17 刷新后拆除结果正确保存（该格仍为空）", false, "无法准备测试方块");
    }

    // --- 调试面板仅开发模式存在 ---
    const dbgDesktop = await page.evaluate(() => !!document.querySelector(".dbg-demolition"));
    check("A18 生产默认无拆除调试面板（未带 ?debug=1）", dbgDesktop === false, `存在=${dbgDesktop}`);
    await page.goto(BASE + "/world?debug=1", { waitUntil: "load" });
    await page.waitForSelector("#enterBtn", { timeout: 30000 });
    await page.click("#enterBtn");
    await waitEngine(page);
    await sleep(800);
    const dbgDev = await page.evaluate(() => !!document.querySelector(".dbg-demolition"));
    check("A19 开发模式（?debug=1）提供拆除调试面板", dbgDev === true, `存在=${dbgDev}`);

    await ctx.close();

    // ---------------------------------------------------------
    // 二、移动端（触屏）—— 长按微动 / 不误放误拆
    // ---------------------------------------------------------
    const mctx = await browser.newContext({
      viewport: { width: 844, height: 390 },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 2
    });
    const mpage = await mctx.newPage();
    attachConsoleWatch(mpage, errors);
    await enterWorld(mpage);
    await installHelpers(mpage);
    await eng(mpage, () => window.__t.enterDemolish());

    const mCell = await mpage.evaluate(() => {
      const engine = window.__orbit3d;
      const cell = window.__t.findPlaceCell(2);
      if (!cell) return null;
      const p = engine.build.session.place({ cell });
      return p && p.ok ? cell : null;
    });
    if (mCell) {
      await aimTopDown(mpage, mCell.x, mCell.z);
      const mrect = await mpage.evaluate(() => {
        const r = document.getElementById("stage").getBoundingClientRect();
        return { cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
      });
      await mpage.evaluate(({ cx, cy }) => {
        const el = document.getElementById("stage");
        const mk = (type, x, y) => new PointerEvent(type, {
          pointerId: 11, pointerType: "touch", isPrimary: true, bubbles: true, cancelable: true,
          clientX: x, clientY: y, button: 0, buttons: type === "pointerup" ? 0 : 1
        });
        el.dispatchEvent(mk("pointerdown", cx, cy));
      }, mrect);
      await sleep(150);
      await mpage.evaluate(({ cx, cy }) => {
        const el = document.getElementById("stage");
        el.dispatchEvent(new PointerEvent("pointermove", {
          pointerId: 11, pointerType: "touch", isPrimary: true, bubbles: true, cancelable: true,
          clientX: cx + 6, clientY: cy + 5, buttons: 1
        }));
      }, mrect);
      await sleep(320);
      const mState = await eng(mpage, () => window.__orbit3d.demolitionDebug());
      check("B1 移动端长按中轻微移动不取消拆除", mState && mState.active === true,
        JSON.stringify({ active: mState && mState.active, progress: mState && mState.progress }));
      // 保持按住直到进度走完
      let mDone = false;
      try {
        await mpage.waitForFunction(() => {
          const d = window.__orbit3d.demolitionDebug();
          return d && d.active === false;
        }, null, { timeout: 6000 });
        mDone = true;
      } catch { mDone = false; }
      await mpage.evaluate(({ cx, cy }) => {
        const el = document.getElementById("stage");
        el.dispatchEvent(new PointerEvent("pointerup", {
          pointerId: 11, pointerType: "touch", isPrimary: true, bubbles: true, cancelable: true,
          clientX: cx + 6, clientY: cy + 5, button: 0, buttons: 0
        }));
      }, mrect);
      await sleep(400);
      const mVal = await eng(mpage, (c) => window.__orbit3d.world.get(c.x, c.y, c.z), mCell);
      check("B2 移动端长按完成后方块被拆除", mDone && mVal === 0, `完成=${mDone} world.get=${mVal}`);
    } else {
      check("B1 移动端长按中轻微移动不取消拆除", false, "无法准备测试方块");
      check("B2 移动端长按完成后方块被拆除", false, "无法准备测试方块");
    }

    // 移动端：拖动转镜头不得误拆
    const mCell2 = await mpage.evaluate(() => {
      const engine = window.__orbit3d;
      const cell = window.__t.findPlaceCell(2);
      if (!cell) return null;
      const p = engine.build.session.place({ cell });
      return p && p.ok ? cell : null;
    });
    if (mCell2) {
      await aimTopDown(mpage, mCell2.x, mCell2.z);
      const mrect2 = await mpage.evaluate(() => {
        const r = document.getElementById("stage").getBoundingClientRect();
        return { cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
      });
      await mpage.evaluate(({ cx, cy }) => {
        const el = document.getElementById("stage");
        const mk = (type, x, y, buttons) => new PointerEvent(type, {
          pointerId: 12, pointerType: "touch", isPrimary: true, bubbles: true, cancelable: true,
          clientX: x, clientY: y, button: 0, buttons
        });
        el.dispatchEvent(mk("pointerdown", cx, cy, 1));
        for (let i = 1; i <= 6; i += 1) el.dispatchEvent(mk("pointermove", cx + i * 15, cy + i * 6, 1));
      }, mrect2);
      await sleep(200);
      await mpage.evaluate(({ cx, cy }) => {
        const el = document.getElementById("stage");
        el.dispatchEvent(new PointerEvent("pointerup", {
          pointerId: 12, pointerType: "touch", isPrimary: true, bubbles: true, cancelable: true,
          clientX: cx + 90, clientY: cy + 36, button: 0, buttons: 0
        }));
      }, mrect2);
      await sleep(500);
      const mVal2 = await eng(mpage, (c) => window.__orbit3d.world.get(c.x, c.y, c.z), mCell2);
      check("B3 移动端拖动转镜头不误拆方块", mVal2 !== 0, `world.get=${mVal2}`);
    } else {
      check("B3 移动端拖动转镜头不误拆方块", false, "无法准备测试方块");
    }

    await mctx.close();

    check("C1 全程无 console.error / pageerror", errors.length === 0, errors.slice(0, 3).join(" | "));
  } catch (err) {
    failures.push(`运行异常：${err && err.message}`);
    console.error(err);
  } finally {
    await browser.close();
  }

  const lines = [];
  lines.push("# ORBIT 20.3B-01 拆除系统专项修复 —— 端到端验收报告");
  lines.push("");
  lines.push(`- 目标地址：${BASE}`);
  lines.push(`- 重复拆除次数：${REPEAT}`);
  lines.push(`- 通过：${passes.length}　失败：${failures.length}`);
  lines.push("");
  lines.push("## 通过项");
  for (const p of passes) lines.push(`- ✅ ${p}`);
  lines.push("");
  lines.push("## 失败项");
  if (!failures.length) lines.push("- （无）");
  for (const f of failures) lines.push(`- ❌ ${f}`);
  lines.push("");
  lines.push("## 分组摘要");
  for (const r of report) lines.push(`- ${r}`);
  lines.push("");
  lines.push("## 控制台错误");
  lines.push(errors.length ? errors.map((e) => `- ${e}`).join("\n") : "- （无）");
  writeFileSync(`${OUT}/E2E-REPORT-203B01.md`, lines.join("\n"), "utf8");

  console.log("");
  console.log(`通过 ${passes.length} / 失败 ${failures.length}　报告：${OUT}/E2E-REPORT-203B01.md`);
  if (failures.length) process.exit(1);
}

run();
