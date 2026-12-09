// ============================================================
// ORBIT 3.0 · 20.3B-02 独立试玩 Bug 修复 —— 端到端验收
// ------------------------------------------------------------
// 覆盖用户提出的 6 个问题 + 验收要求：
//   1. 拆除→交互→建造→点方块：不再出现「不在拆除模式」
//   2. 唯一操作状态源：右侧按钮 / 工具栏按钮 / 预览 / 拆除计时一致
//   3. 横屏紧凑 HUD：667×375 / 844×390 / 932×430 互不遮挡
//   4. 390px 高横屏：文档高度 == 视口高度（不可滚动）
//   5. 偶发拆除失败（长按重置 / 射线命中 / 目标锁定 / 区块刷新 / 触控冲突）
//   6. PCFSoftShadowMap 兼容性警告
//   + 连续 50 轮建造/拆除/交互切换无状态残留
//   + 第一人称 / 第三人称分别测试放置与拆除
//   + 合法长按拆除成功、非法拆除明确反馈
//
// 运行：node test\engine3d-203b02-e2e.mjs
// ============================================================
import playwright from "file:///d:/ai/grok/winter-qa/node_modules/playwright/index.js";
const { chromium } = playwright;
import { mkdirSync, writeFileSync } from "node:fs";

const BASE = process.env.ORBIT_BASE || "http://127.0.0.1:8787";
const OUT = process.env.ORBIT_E2E_OUT || "D:/ai/orbit-game-20.3a/stage20.3b-02";
const HEADLESS = process.env.ORBIT_HEADLESS !== "0";
const ROUNDS = Number(process.env.ORBIT_203B02_ROUNDS || 50);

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
  await page.waitForFunction(() => !document.querySelector("#enterBtn").disabled, null, { timeout: 30000 });
  await page.click("#enterBtn");
  await waitEngine(page);
  await page.evaluate(() => { try { window.__orbit3d.setQuality("low"); } catch { /* 忽略 */ } });
  await sleep(600);
}

/** 自上而下瞄准（自由镜头），屏幕中心射线严格垂直命中该列。 */
async function aimTopDown(page, x, z) {
  await page.evaluate(({ x, z }) => {
    const cc = window.__orbit3d.cameraController;
    cc.setMode("free");
    cc.freePos.set(x + 0.5, 24, z + 0.5);
    cc.freeYaw = 0;
    cc.freePitch = -Math.PI / 2;
  }, { x, z });
  await sleep(400);
}

const snap = (page) => page.evaluate(() => window.__orbit3d.debugSnapshot());

function attachWatch(page, sink) {
  page.on("console", (msg) => {
    const t = msg.type();
    if (t === "error" || t === "warning") sink.push(`${t}: ${msg.text()}`);
  });
  page.on("pageerror", (err) => sink.push(`pageerror: ${err && err.message}`));
}

/** 页面内测试辅助。 */
async function installHelpers(page) {
  await page.evaluate(() => {
    const engine = window.__orbit3d;
    window.__t = {
      playerCell() {
        const c = engine.debugSnapshot().character;
        if (!c) return null;
        return { x: Math.floor(c.x), y: Math.floor(c.y), z: Math.floor(c.z) };
      },
      findPlaceCell(blockId = 2) {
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
      editsSize() { return engine.world.edits ? engine.world.edits.size : 0; },
      opState() { return engine.operationState(); },
      /** 屏幕中心命中（第三人称用指针 NDC，第一人称用准星 NDC(0,0)）。 */
      probeCenter() {
        const hit = engine.probeBuildHit({ x: 0, y: 0 });
        if (!hit) return null;
        // 命中方块格 = hit.block（hit.target 是「放置目标格」，两者不同）
        const b = hit.block || (hit.target && hit.target.cell) || hit.cell;
        if (!b) return null;
        return { x: b.x, y: b.y, z: b.z, id: hit.block ? hit.block.id : null };
      },
    };
  });
}

/** 读取 HUD 高亮状态（唯一状态源的可见表现）。 */
const hudState = (page) => page.evaluate(() => {
  const on = (sel) => !!document.querySelector(sel)?.classList.contains("on");
  const tool = document.querySelector('#buildPanel [data-tool].on');
  return {
    build: on("#btnBuild"),
    demolish: on("#btnDemolish"),
    interact: on("#btnInteract"),
    place: on('#buildPanel [data-tool="place"]'),
    remove: on('#buildPanel [data-tool="remove"]'),
    rotate: on('#buildPanel [data-tool="rotate"]'),
    tool: tool ? tool.dataset.tool : null,
    panelHidden: !!document.querySelector("#buildPanel")?.hidden,
    hotbarSlot: document.querySelector("#hotbar .slot.on") ? true : false,
  };
});

/** 在画布上真实长按（鼠标按下 → 等待 → 抬起）。 */
async function longPress(page, x, y, ms = 1800) {
  await page.mouse.move(x, y);
  await page.mouse.down();
  await sleep(ms);
  await page.mouse.up();
  await sleep(250);
}

async function run() {
  mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ channel: "msedge", headless: HEADLESS });
  const errors = [];
  const report = [];
  const reportPath = `${OUT}/E2E-REPORT-203B02.md`;

  try {
    // =========================================================
    // 一、桌面端（1280×800）：状态机唯一性 + 放置/拆除
    // =========================================================
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    attachWatch(page, errors);
    await enterWorld(page);
    await installHelpers(page);

    // --- 问题 1 复现路径：拆除 → 交互 → 建造 → 点方块 ---
    await page.click("#btnDemolish");
    await sleep(200);
    const afterDemolish = await snap(page);
    check("B1 点击「拆除」进入拆除模式", afterDemolish.opMode === "demolish", `opMode=${afterDemolish.opMode}`);
    const hudDemolish = await hudState(page);
    check("B2 拆除模式下只有「拆除」高亮、工具栏「拆除」同步高亮",
      hudDemolish.demolish && !hudDemolish.build && hudDemolish.remove && !hudDemolish.place,
      JSON.stringify(hudDemolish));

    await page.click("#btnInteract");
    await sleep(250);
    await page.click("#btnBuild");
    await sleep(250);
    const afterBuild = await page.evaluate(() => ({
      op: window.__orbit3d.operationState(),
      hud: null,
    }));
    check("B3 「拆除→交互→建造」后模式=build 且工具回落 place",
      afterBuild.op.mode === "build" && afterBuild.op.tool === "place",
      JSON.stringify(afterBuild.op));

    const hudBuild = await hudState(page);
    check("B4 建造模式下只有「建造」高亮、工具栏「放置」高亮",
      hudBuild.build && !hudBuild.demolish && hudBuild.place && !hudBuild.remove,
      JSON.stringify(hudBuild));

    // 点方块：应放置成功，且不出现「不在拆除模式」
    const beforeEdits = await page.evaluate(() => window.__t.editsSize());
    const placeCell = await page.evaluate(() => window.__t.findPlaceCell(2));
    check("B5 找到可放置目标格", !!placeCell, JSON.stringify(placeCell));
    let placedOk = false;
    if (placeCell) {
      await aimTopDown(page, placeCell.x, placeCell.z);
      const center = await page.evaluate(() => window.__t.probeCenter());
      const vp = page.viewportSize();
      await page.mouse.click(vp.width / 2, vp.height / 2);
      await sleep(350);
      const after = await page.evaluate((c) => ({
        id: window.__orbit3d.world.get(c.x, c.y, c.z),
        err: window.__orbit3d.buildSnapshot().lastError,
      }), placeCell);
      placedOk = after.id !== 0;
      check("B6 「拆除→交互→建造→点方块」正常放置（无「不在拆除模式」错误）",
        placedOk && !(after.err && /拆除模式/.test(after.err.reason || "")),
        `id=${after.id} err=${JSON.stringify(after.err)} 命中=${JSON.stringify(center)}`);
      report.push(`B6 放置目标格 ${JSON.stringify(placeCell)} → id=${after.id}`);
    }
    const afterEdits = await page.evaluate(() => window.__t.editsSize());
    check("B7 模式切换过程中没有误放置（编辑数只 +1）",
      afterEdits === beforeEdits + (placedOk ? 1 : 0), `edits ${beforeEdits}→${afterEdits}`);

    // --- 连续 50 轮模式切换：无状态残留 ---
    const loop = await page.evaluate(async (rounds) => {
      const engine = window.__orbit3d;
      const btn = (id) => document.querySelector(id);
      const snapEdits = () => engine.world.edits.size;
      const edits0 = snapEdits();
      const bad = [];
      for (let i = 0; i < rounds; i += 1) {
        btn("#btnDemolish").click();
        await new Promise((r) => setTimeout(r, 12));
        btn("#btnInteract").click();
        await new Promise((r) => setTimeout(r, 12));
        btn("#btnBuild").click();
        await new Promise((r) => setTimeout(r, 12));
        btn("#btnSettings").click();
        await new Promise((r) => setTimeout(r, 12));
        btn("#btnSettings").click();
        await new Promise((r) => setTimeout(r, 12));
        const st = engine.operationState();
        const hud = {
          build: btn("#btnBuild").classList.contains("on"),
          demolish: btn("#btnDemolish").classList.contains("on"),
          interact: btn("#btnInteract").classList.contains("on"),
          place: btn('#buildPanel [data-tool="place"]').classList.contains("on"),
          remove: btn('#buildPanel [data-tool="remove"]').classList.contains("on"),
        };
        const ok = st.mode === "build" && st.tool === "place"
          && hud.build && !hud.demolish && !hud.interact && hud.place && !hud.remove
          && engine.demolition.tracker.isActive === false
          && engine.buildSnapshot().previewVisible !== true;
        if (!ok && bad.length < 5) {
          bad.push({ i, st, hud, active: engine.demolition.tracker.isActive,
            preview: engine.buildSnapshot().previewVisible });
        }
      }
      return { bad, edits0, edits1: snapEdits() };
    }, ROUNDS);
    check(`B8 连续 ${ROUNDS} 轮「建造→拆除→交互→面板」后状态一致、无残留`,
      loop.bad.length === 0, JSON.stringify(loop.bad));
    check("B9 50 轮模式切换期间没有误放置/误拆除", loop.edits1 === loop.edits0,
      `edits ${loop.edits0}→${loop.edits1}`);
    report.push(`B8/B9 ${ROUNDS} 轮模式切换：状态异常 ${loop.bad.length} 次，编辑数 ${loop.edits0}→${loop.edits1}`);

    // --- 问题 5：真实长按拆除成功（第三人称 / 第一人称分别测） ---
    async function demolishCase(viewMode) {
      await page.evaluate((vm) => { window.__orbit3d.setViewMode(vm); }, viewMode);
      await sleep(400);
      // 20.3B-02：拆除必须走「拆除模式 + 工具=remove」（用途 REMOVE，
      // 规则层强制「水不是命中面」），否则长按只会走放置分支。
      await page.evaluate(() => { window.__orbit3d.setBuildTool("remove"); });
      await sleep(200);
      const cell = await page.evaluate(() => {
        const engine = window.__orbit3d;
        const t = window.__t;
        const p = t.playerCell();
        const w = engine.world;
        // 在玩家正前方 2 格处放一块石头，保证可见且在 4 格拆除距离内
        const dirs = [[0, 1], [1, 0], [0, -1], [-1, 0]];
        for (const [dx, dz] of dirs) {
          const x = p.x + dx * 2, z = p.z + dz * 2;
          const h = w.standHeight(x, z);
          if (h === null || h < 1) continue;
          const c = { x, y: h, z };
          const ok = engine.build.session.previewPlace(c, 4);
          if (!ok || !ok.ok) continue;
          const r = engine.build.session.place({ cell: c, blockId: 4 });
          if (r && r.ok) return c;
        }
        return null;
      });
      if (!cell) return { ok: false, code: "NO_CELL" };
      // 面向目标（第一人称相机按 firstYaw/firstPitch 转向目标块中心）
      await page.evaluate((c) => {
        const engine = window.__orbit3d;
        const p = engine.character.position;
        engine.character.facing = Math.atan2(c.x - p.x, c.z - p.z);
        const cc = engine.cameraController;
        const eye = { x: p.x, y: p.y + 1.55, z: p.z };
        const tc = { x: c.x + 0.5, y: c.y + 0.5, z: c.z + 0.5 };
        const dx = tc.x - eye.x, dy = tc.y - eye.y, dz = tc.z - eye.z;
        const len = Math.hypot(dx, dy, dz) || 1;
        cc.firstYaw = Math.atan2(-dx / len, -dz / len);
        cc.firstPitch = Math.max(-1.3, Math.min(1.3, Math.asin(-dy / len)));
      }, cell);
      await sleep(300);
      let hit = null;
      if (viewMode === "third") {
        await aimTopDown(page, cell.x, cell.z);
      }
      hit = await page.evaluate(() => window.__t.probeCenter());
      const vp = page.viewportSize();
      await longPress(page, vp.width / 2, vp.height / 2, 2200);
      const after = await page.evaluate((c) => ({
        id: window.__orbit3d.world.get(c.x, c.y, c.z),
        lastError: window.__orbit3d.buildSnapshot().lastError,
        dem: window.__orbit3d.debugSnapshot().demolition,
      }), cell);
      return { ok: after.id === 0, code: after.id === 0 ? "OK" : "STILL_THERE", cell, hit, after };
    }

    const third = await demolishCase("third");
    check("B10 第三人称：合法长按拆除成功", third.ok,
      `cell=${JSON.stringify(third.cell)} hit=${JSON.stringify(third.hit)} err=${JSON.stringify(third.after?.lastError)}`);
    const first = await demolishCase("first");
    check("B11 第一人称：合法长按拆除成功", first.ok,
      `cell=${JSON.stringify(first.cell)} hit=${JSON.stringify(first.hit)} err=${JSON.stringify(first.after?.lastError)}`);
    report.push(`B10/B11 长按拆除：第三人称 ${third.code}，第一人称 ${first.code}`);

    // --- 非法拆除：明确反馈原因 ---
    const illegal = await page.evaluate(() => {
      const engine = window.__orbit3d;
      const p = window.__t.playerCell();
      const out = {};
      // 基岩
      const rb = engine.beginDemolishHold({ x: p.x, y: 0, z: p.z });
      out.bedrock = { ok: !!(rb && rb.ok), code: rb && rb.code, reason: rb && rb.reason };
      if (rb && rb.ok) engine.endDemolishHold("release");
      // 空气格
      const cell = window.__t.findPlaceCell(2);
      const re = engine.beginDemolishHold(cell);
      out.empty = { ok: !!(re && re.ok), code: re && re.code, reason: re && re.reason };
      if (re && re.ok) engine.endDemolishHold("release");
      // 超距
      let far = null;
      for (let r = 12; r <= 16 && !far; r += 1) {
        for (let dx = -r; dx <= r && !far; dx += 1) {
          for (let dz = -r; dz <= r && !far; dz += 1) {
            if (Math.abs(dx) + Math.abs(dz) > r) continue;
            const x = p.x + dx, z = p.z + dz;
            const h = engine.world.standHeight(x, z);
            if (h === null || h < 1) continue;
            const solidY = h - 1;
            if (engine.world.get(x, solidY, z) === 0) continue;
            far = { x, y: solidY, z };
          }
        }
      }
      if (far) {
        const rf = engine.beginDemolishHold(far);
        out.far = { ok: !!(rf && rf.ok), code: rf && rf.code, reason: rf && rf.reason };
        if (rf && rf.ok) engine.endDemolishHold("release");
      }
      return out;
    });
    check("B12 基岩不可破坏且给出原因", illegal.bedrock.ok === false && !!illegal.bedrock.code,
      JSON.stringify(illegal.bedrock));
    check("B13 空气格拆除被拒绝且给出原因", illegal.empty.ok === false && !!illegal.empty.code,
      JSON.stringify(illegal.empty));
    check("B14 超距离拆除被拒绝且给出原因", !illegal.far || (illegal.far.ok === false && !!illegal.far.code),
      JSON.stringify(illegal.far));

    // --- 问题 6：PCFSoftShadowMap 警告 ---
    const shadowWarn = errors.filter((e) => /PCFSoftShadowMap|PCFShadowMap/.test(e));
    check("B15 无 PCFSoftShadowMap 兼容性警告", shadowWarn.length === 0,
      shadowWarn.slice(0, 2).join(" | "));

    // --- 桌面端截图 ---
    await page.evaluate(() => { window.__orbit3d.setViewMode("third"); window.__orbit3d.setBuildMode(true); });
    await sleep(500);
    await page.screenshot({ path: `${OUT}/203b02-desktop-build.png` });
    await page.close();
    await ctx.close();

    // =========================================================
    // 二、五种视口尺寸：紧凑 HUD 不遮挡 + 文档不可滚动
    //    （三种横屏是用户点名要的；另加桌面 1280×720 与竖屏 390×844，
    //     后者是本轮实测发现的层叠顺序缺陷：竖屏媒体查询写在基础规则之前
    //     被覆盖，快捷栏被压成 16px、操作键与摇杆互相遮挡。）
    // =========================================================
    const SIZES = [
      { name: "667x375", w: 667, h: 375 },
      { name: "844x390", w: 844, h: 390 },
      { name: "932x430", w: 932, h: 430 },
      { name: "1280x720", w: 1280, h: 720 },
      { name: "390x844-portrait", w: 390, h: 844 },
    ];
    const IDS = ["#hotbar", "#buildPanel", "#hudActions", "#joyBase", "#hudTopRight", "#hudCouple"];
    for (const size of SIZES) {
      const c2 = await browser.newContext({ viewport: { width: size.w, height: size.h } });
      const p2 = await c2.newPage();
      attachWatch(p2, errors);
      await enterWorld(p2);
      await installHelpers(p2);
      await p2.evaluate(() => { window.__orbit3d.setBuildMode(true); });
      await sleep(400);
      const m = await p2.evaluate((ids) => {
        const out = { scrollHeight: document.documentElement.scrollHeight,
          innerHeight: window.innerHeight, scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth, rects: {}, hits: {} };
        // 竖屏时 /world 会弹出「请横屏游玩」引导遮罩（预期行为），
        // 遮罩会盖住整个 HUD，此时不做点击穿透校验。
        const guide = document.querySelector("#guideOverlay");
        out.guideShown = !!(guide && !guide.hidden);
        for (const sel of ids) {
          const el = document.querySelector(sel);
          if (!el) { out.rects[sel] = null; continue; }
          const r = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          out.rects[sel] = { x: r.x, y: r.y, w: r.width, h: r.height,
            visible: cs.display !== "none" && cs.visibility !== "hidden" && r.width > 0 && r.height > 0 };
          // 命中测试：元素中心最上层是不是它自己（没被别的 HUD 盖住）
          if (out.rects[sel].visible && !out.guideShown) {
            const cx = r.x + r.width / 2, cy = r.y + r.height / 2;
            const top = document.elementFromPoint(cx, cy);
            out.hits[sel] = !!top && (el === top || el.contains(top) || top.contains(el));
          }
        }
        return out;
      }, IDS);
      const ov = (a, b) => {
        if (!a || !b || !a.visible || !b.visible) return 0;
        const x = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
        const y = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
        return x * y;
      };
      const vis = IDS.filter((s) => m.rects[s]);
      const overlaps = [];
      for (let i = 0; i < vis.length; i += 1) {
        for (let j = i + 1; j < vis.length; j += 1) {
          const o = ov(m.rects[vis[i]], m.rects[vis[j]]);
          if (o > 4) overlaps.push(`${vis[i]}×${vis[j]}=${o.toFixed(0)}`);
        }
      }
      check(`B16 ${size.name}：HUD 元素互不重叠`, overlaps.length === 0, overlaps.join(", "));
      check(`B17 ${size.name}：文档高度 == 视口高度（不可滚动）`,
        m.scrollHeight <= m.innerHeight + 1 && m.scrollWidth <= m.innerWidth + 1,
        `scroll ${m.scrollWidth}x${m.scrollHeight} vs ${m.innerWidth}x${m.innerHeight}`);
      const notHit = IDS.filter((s) => m.hits[s] === false);
      if (m.guideShown) {
        passes.push(`B18 ${size.name}：竖屏显示「请横屏游玩」引导遮罩（预期行为，跳过点击穿透校验）`);
        console.log(`PASS  B18 ${size.name}：竖屏显示「请横屏游玩」引导遮罩（预期行为，跳过点击穿透校验）`);
      } else {
        check(`B18 ${size.name}：HUD 元素中心未被其它元素遮挡（可点击）`,
          notHit.length === 0, notHit.join(", "));
      }
      report.push(`${size.name}: scroll ${m.scrollWidth}x${m.scrollHeight} / 视口 ${m.innerWidth}x${m.innerHeight}，重叠 ${overlaps.length} 处，遮挡 ${notHit.length} 处`);
      await p2.screenshot({ path: `${OUT}/203b02-landscape-${size.name}.png` });
      await p2.close();
      await c2.close();
    }

    // =========================================================
    // 三、移动端触屏（844×390 + touch）：点按放置 / 长按拆除 / 拖动不误拆
    // =========================================================
    const mctx = await browser.newContext({
      viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2,
    });
    const mp = await mctx.newPage();
    attachWatch(mp, errors);
    await enterWorld(mp);
    await installHelpers(mp);

    // 触屏点按放置
    // 20.3B-02：先把镜头对准目标列（自上而下），再从屏幕中心取真实命中面
    // —— 跟随镜头下屏幕中心落在角色脚下，射线根本打不到目标列。
    const mPlace = await mp.evaluate(() => {
      const engine = window.__orbit3d;
      const t = window.__t;
      const cell = t.findPlaceCell(2);
      if (!cell) return { ok: false, code: "NO_CELL" };
      const p = engine.character.position;
      engine.character.facing = Math.atan2(cell.x - p.x, cell.z - p.z);
      engine.setBuildMode(true);
      engine.setBuildTool("place");
      return { ok: true, cell };
    });
    await sleep(500);
    let mPlaceResult = { ok: false, code: "SKIP" };
    if (mPlace.ok) {
      const vp = mp.viewportSize();
      // 逐列尝试：找到「射线命中后放置目标格合法」的列
      let expect = null;
      for (const col of [[mPlace.cell.x, mPlace.cell.z]]) {
        await aimTopDown(mp, col[0], col[1]);
        const probe = await mp.evaluate(() => {
          const hit = window.__orbit3d.probeBuildHit({ x: 0, y: 0 });
          if (!hit || !hit.target) return null;
          const chk = window.__orbit3d.build.session.previewPlace(hit.target, 2);
          return { target: hit.target, ok: !!(chk && chk.ok), code: chk && chk.code };
        });
        if (probe && probe.ok) { expect = probe.target; break; }
      }
      if (expect) {
        const before = await mp.evaluate((c) => window.__orbit3d.world.get(c.x, c.y, c.z), expect);
        await mp.touchscreen.tap(vp.width / 2, vp.height / 2);
        await sleep(400);
        const after = await mp.evaluate((c) => window.__orbit3d.world.get(c.x, c.y, c.z), expect);
        mPlaceResult = { ok: before === 0 && after !== 0, before, after, cell: expect };
      } else {
        mPlaceResult = { ok: false, code: "NO_TARGET" };
      }
    }
    check("B19 移动端触屏点按可放置", mPlaceResult.ok, JSON.stringify(mPlaceResult));

    // 触屏长按拆除
    const mCell = await mp.evaluate(() => {
      const engine = window.__orbit3d;
      const p = window.__t.playerCell();
      const w = engine.world;
      for (const [dx, dz] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
        const x = p.x + dx * 2, z = p.z + dz * 2;
        const h = w.standHeight(x, z);
        if (h === null || h < 1) continue;
        const c = { x, y: h, z };
        const ok = engine.build.session.previewPlace(c, 4);
        if (!ok || !ok.ok) continue;
        const r = engine.build.session.place({ cell: c, blockId: 4 });
        if (r && r.ok) return c;
      }
      return null;
    });
    let mDemolish = { ok: false, code: "NO_CELL" };
    if (mCell) {
      await mp.evaluate((c) => {
        const engine = window.__orbit3d;
        const p = engine.character.position;
        engine.character.facing = Math.atan2(c.x - p.x, c.z - p.z);
        engine.setBuildTool("remove");
      }, mCell);
      await sleep(300);
      // 自上而下瞄准该列（屏幕中心射线严格垂直命中刚放下的方块）
      await aimTopDown(mp, mCell.x, mCell.z);
      const probe = await mp.evaluate(() => {
        const hit = window.__orbit3d.probeBuildHit({ x: 0, y: 0 });
        return hit && hit.block ? { block: hit.block } : null;
      });
      const vp = mp.viewportSize();
      // 触屏长按：pointerdown → 等待 → pointerup
      await mp.evaluate(({ x, y }) => {
        const el = document.querySelector("#gl");
        const opts = { pointerId: 11, pointerType: "touch", isPrimary: true, clientX: x, clientY: y, bubbles: true, cancelable: true };
        el.dispatchEvent(new PointerEvent("pointerdown", opts));
      }, { x: vp.width / 2, y: vp.height / 2 });
      await sleep(2400);
      await mp.evaluate(({ x, y }) => {
        const el = document.querySelector("#gl");
        el.dispatchEvent(new PointerEvent("pointerup", { pointerId: 11, pointerType: "touch", isPrimary: true, clientX: x, clientY: y, bubbles: true, cancelable: true }));
      }, { x: vp.width / 2, y: vp.height / 2 });
      await sleep(400);
      const after = await mp.evaluate((c) => window.__orbit3d.world.get(c.x, c.y, c.z), mCell);
      mDemolish = { ok: after === 0, after, cell: mCell, probe: probe && probe.block };
    }
    check("B20 移动端触屏长按可拆除", mDemolish.ok, JSON.stringify(mDemolish));

    // 触屏拖动：不应误放置/误拆
    const dragResult = await mp.evaluate(async () => {
      const engine = window.__orbit3d;
      const el = document.querySelector("#gl");
      const edits0 = engine.world.edits.size;
      const w = window.innerWidth, h = window.innerHeight;
      const mk = (type, x, y) => new PointerEvent(type, { pointerId: 12, pointerType: "touch", isPrimary: true, clientX: x, clientY: y, bubbles: true, cancelable: true });
      el.dispatchEvent(mk("pointerdown", w / 2, h / 2));
      for (let i = 1; i <= 10; i += 1) {
        el.dispatchEvent(mk("pointermove", w / 2 + i * 6, h / 2 + i * 2));
        await new Promise((r) => setTimeout(r, 16));
      }
      el.dispatchEvent(mk("pointerup", w / 2 + 60, h / 2 + 20));
      await new Promise((r) => setTimeout(r, 300));
      return { edits0, edits1: engine.world.edits.size, active: engine.demolition.tracker.isActive };
    });
    check("B21 移动端拖动转镜头不误放置/不残留拆除",
      dragResult.edits1 === dragResult.edits0 && dragResult.active === false, JSON.stringify(dragResult));
    await mp.screenshot({ path: `${OUT}/203b02-mobile-landscape.png` });
    await mp.close();
    await mctx.close();

    // =========================================================
    // 四、控制台零错误
    // =========================================================
    const hardErrors = errors.filter((e) => e.startsWith("error") || e.startsWith("pageerror"));
    check("B22 全程无 console.error / pageerror", hardErrors.length === 0,
      hardErrors.slice(0, 3).join(" | "));
    report.push(`控制台错误 ${hardErrors.length} 条；警告 ${errors.length - hardErrors.length} 条`);
  } catch (err) {
    failures.push(`运行异常：${err && err.message}`);
    console.error(err);
  } finally {
    await browser.close();
  }

  const md = [
    `# ORBIT 3.0 · 20.3B-02 端到端验收报告`,
    ``,
    `- 时间：${new Date().toISOString()}`,
    `- 目标：${BASE}`,
    `- 结果：**${passes.length} passed / ${failures.length} failed**`,
    ``,
    `## 通过项`,
    ...passes.map((p) => `- ✅ ${p}`),
    ``,
    failures.length ? `## 失败项\n${failures.map((f) => `- ❌ ${f}`).join("\n")}` : `## 失败项\n（无）`,
    ``,
    `## 备注`,
    ...report.map((r) => `- ${r}`),
    ``,
  ].join("\n");
  try {
    writeFileSync(reportPath, md, "utf8");
  } catch { /* 忽略写盘失败 */ }

  console.log(`\n===== ${passes.length} passed / ${failures.length} failed =====`);
  if (failures.length) failures.forEach((f) => console.log("FAIL " + f));
  process.exit(failures.length ? 1 : 0);
}

run();
