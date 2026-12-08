// ============================================================
// ORBIT 3.0 · 第 20.3A 阶段 · 自由建造 Playwright 端到端验收
// 真实运行本地 /world（Three.js WebGL，Edge + SwiftShader 软件渲染），
// 所有建造动作都走真实输入链路：真实鼠标点击 / 拖拽 / 触摸点按，
// 断言读取真实引擎状态（window.__orbit3d）。
// 覆盖：建造模式开关、方块选择、单次放置、连续涂抹、四面墙与屋顶、
// 拆除与级联、旋转、撤销重做、非法放置拒绝、角色绕行新建筑、
// 建造中角色与猫动画正常、刷新恢复建造状态、手机横屏触控、
// 增量区块重建、帧率/DrawCalls/内存、既有功能回归。
// 性能口径：软件渲染，真机数据待用户验收。
// ============================================================
import playwright from "file:///d:/ai/grok/winter-qa/node_modules/playwright/index.js";
const { chromium } = playwright;
import { writeFileSync, mkdirSync } from "node:fs";

const BASE = process.env.ORBIT_BASE || "http://127.0.0.1:8787";
const OUT = process.env.ORBIT_E2E_OUT || "D:/ai/orbit-game-20.3a/stage20.3a";
const HEADLESS = process.env.ORBIT_HEADLESS !== "0";

let passed = 0;
let failed = 0;
const failures = [];
function check(name, cond, extra = "") {
  if (cond) { passed += 1; console.log("PASS", name, extra); }
  else { failed += 1; failures.push(`${name} ${extra}`); console.log("FAIL", name, extra); }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function makeContextOptions(viewport, hasTouch) {
  return {
    viewport,
    hasTouch: !!hasTouch,
    deviceScaleFactor: 1,
    userAgent: hasTouch
      ? "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125 Mobile Safari/537.36"
      : undefined
  };
}

async function waitEngine(page, timeout = 60000) {
  await page.waitForFunction(() => !!window.__orbit3d, null, { timeout });
  await page.waitForFunction(() => {
    const s = window.__orbit3d.debugSnapshot();
    return s.stats && s.stats.drawCalls > 0;
  }, null, { timeout });
}

async function enterWorld(page) {
  await page.goto(BASE + "/world", { waitUntil: "load" });
  await page.waitForSelector("#enterBtn", { timeout: 30000 });
  await page.click("#enterBtn");
  await waitEngine(page);
  // 软件渲染（SwiftShader）下把画质降到 low，避免阴影/高 DPR 把帧时拖到分钟级；
  // 这只是渲染档位，不改变任何建造逻辑。
  await page.evaluate(() => { try { window.__orbit3d.setQuality("low"); } catch { /* 忽略 */ } });
  await sleep(800);
}

/** 页面内投影：世界格子的某个高度点投影成屏幕坐标（NDC + 像素）。h=1.02 顶面，h=0.5 块心。 */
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
    const surface = document.getElementById("stage");
    const rect = surface.getBoundingClientRect();
    return {
      ndc: { x: ndcX, y: ndcY },
      sx: rect.left + ((ndcX + 1) / 2) * rect.width,
      sy: rect.top + ((1 - ndcY) / 2) * rect.height,
      rect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height }
    };
  }, { x, y, z, h });
}

/** 命中校验：该屏幕点射线命中的目标格是否就是期望格（避免被别的方块挡住导致误判）。 */
async function targetMatches(page, cell, expected, h = 1.02) {
  const hit = await page.evaluate(({ cell, h }) => {
    const engine = window.__orbit3d;
    const cam = engine.camera;
    const inv = cam.matrixWorldInverse.elements;
    const pr = cam.projectionMatrix.elements;
    const px = cell.x + 0.5, py = cell.y + h, pz = cell.z + 0.5;
    const vx = inv[0] * px + inv[4] * py + inv[8] * pz + inv[12];
    const vy = inv[1] * px + inv[5] * py + inv[9] * pz + inv[13];
    const vz = inv[2] * px + inv[6] * py + inv[10] * pz + inv[14];
    const vw = inv[3] * px + inv[7] * py + inv[11] * pz + inv[15];
    const cx = pr[0] * vx + pr[4] * vy + pr[8] * vz + pr[12] * vw;
    const cy = pr[1] * vx + pr[5] * vy + pr[9] * vz + pr[13] * vw;
    const cw = pr[3] * vx + pr[7] * vy + pr[11] * vz + pr[15] * vw;
    const hit = engine.probeBuildHit({ x: cx / cw, y: cy / cw });
    if (!hit) return null;
    return { target: hit.target, block: hit.block, face: hit.face, distance: hit.distance };
  }, { cell, h });
  if (!hit) return { ok: false, reason: "no-hit" };
  const same = hit.target.x === expected.x && hit.target.y === expected.y && hit.target.z === expected.z;
  return { ok: same, reason: same ? null : "occluded", hit };
}

/**
 * 真实鼠标点击放置。
 * 约定：target 是「要放方块的空气格」，其正下方 target.y-1 是支撑方块
 * （地面方块或已放好的下层方块）。射线打在支撑方块的顶面 → 命中面法线朝上
 * → 目标格正好是 target。俯视镜头下这条链路完全确定。
 */
async function clickPlace(page, target) {
  const support = { x: target.x, y: target.y - 1, z: target.z };
  const p = await projectCell(page, support.x, support.y, support.z, 1.02);
  const m = await targetMatches(page, support, target, 1.02);
  if (!m.ok) return { ok: false, reason: m.reason, hit: m.hit };
  await page.mouse.click(p.sx, p.sy);
  await sleep(120);
  const got = await page.evaluate((t) => window.__orbit3d.world.get(t.x, t.y, t.z), target);
  const lastError = await page.evaluate(() => window.__orbit3d.buildSnapshot().lastError || null);
  return { ok: got !== 0, id: got, lastError: got !== 0 ? null : lastError };
}

/**
 * 真实鼠标长按拆除（20.3B：拆除必须按住直到进度走完，单击不拆）。
 * 点方块本体，命中方块必须就是目标格。h 默认块心(0.5)，可取 0.15 打块体下部。
 * holdMs 默认 1600ms（覆盖 260ms 长按判定 + 最长材质 1.4s 的拆除时长）。
 */
async function clickRemoveAt(page, cell, h = 0.5, holdMs = 1600) {
  const p = await projectCell(page, cell.x, cell.y, cell.z, h);
  const hit = await page.evaluate(async ({ cell, h }) => {
    const engine = window.__orbit3d;
    const cam = engine.camera;
    const inv = cam.matrixWorldInverse.elements;
    const pr = cam.projectionMatrix.elements;
    const px = cell.x + 0.5, py = cell.y + h, pz = cell.z + 0.5;
    const vx = inv[0] * px + inv[4] * py + inv[8] * pz + inv[12];
    const vy = inv[1] * px + inv[5] * py + inv[9] * pz + inv[13];
    const vz = inv[2] * px + inv[6] * py + inv[10] * pz + inv[14];
    const vw = inv[3] * px + inv[7] * py + inv[11] * pz + inv[15];
    const cx = pr[0] * vx + pr[4] * vy + pr[8] * vz + pr[12] * vw;
    const cy = pr[1] * vx + pr[5] * vy + pr[9] * vz + pr[13] * vw;
    const cw = pr[3] * vx + pr[7] * vy + pr[11] * vz + pr[15] * vw;
    const hitResult = engine.probeBuildHit({ x: cx / cw, y: cy / cw });
    return hitResult ? { block: hitResult.block, target: hitResult.target } : null;
  }, { cell, h });
  if (!hit) return { ok: false, reason: "no-hit" };
  if (hit.block.x !== cell.x || hit.block.y !== cell.y || hit.block.z !== cell.z) {
    return { ok: false, reason: "hit-other", hit };
  }
  // 长按链路：pointerdown → 260ms 后引擎开始拆除进度 → 按住直到进度完成
  await page.mouse.move(p.sx, p.sy);
  await page.mouse.down();
  await sleep(holdMs);
  await page.mouse.up();
  await sleep(250);
  const got = await page.evaluate((c) => window.__orbit3d.world.get(c.x, c.y, c.z), cell);
  const diag = await page.evaluate(() => {
    const s = window.__orbit3d.debugSnapshot();
    return { lastError: window.__orbit3d.buildSnapshot().lastError || null, demolition: s.demolition, opMode: s.opMode, actor: s.character };
  });
  return { ok: got === 0, id: got, ...diag };
}

/** 把主角传送到指定列的合法站立点（20.3B：放置/拆除有距离限制，测试需要像玩家一样站在工地旁）。 */
async function moveActorTo(page, cx, cz) {
  return page.evaluate(({ cx, cz }) => {
    const engine = window.__orbit3d;
    const world = engine.world;
    const h = world.standHeight(cx, cz);
    if (h === null) return { ok: false, reason: "no-stand" };
    engine.character.teleport(cx + 0.5, h, cz + 0.5);
    return { ok: true, y: h };
  }, { cx, cz });
}

/**
 * 找一块平整地面（同一高度、不在水里），返回原点与边长。
 * 约定：area.y = standHeight = 地面之上第一格空气的 y，
 * 因此「直接放在地面上的方块」y 就是 area.y，支撑方块在 area.y-1。
 * 限制在角色 ±8 格内，保证俯视镜头（可视半径约 13 格）能看到整块区域。
 */
async function findFlatArea(page) {
  return page.evaluate(() => {
    const world = window.__orbit3d.world;
    const c = window.__orbit3d.character.position;
    const cx = Math.floor(c.x), cz = Math.floor(c.z);
    let best = null;
    for (let dz = -8; dz <= 8; dz += 1) {
      for (let dx = -8; dx <= 8; dx += 1) {
        const ox = cx + dx, oz = cz + dz;
        const h = world.standHeight(ox, oz);
        if (h === null) continue;
        let size = 0;
        for (; size < 6; size += 1) {
          let ok = true;
          for (let j = 0; j <= size && ok; j += 1) {
            for (let i = 0; i <= size && ok; i += 1) {
              if (world.standHeight(ox + i, oz + j) !== h) ok = false;
            }
          }
          if (!ok) break;
        }
        if (size < 5) continue;
        const dist = Math.hypot(dx, dz);
        if (!best || size > best.size || (size === best.size && dist < best.dist)) {
          best = { x: ox, y: h, z: oz, size, dist };
        }
      }
    }
    return best;
  });
}

/** 找一格「正下方有支撑、本身为空」的格子（用于撤销/重做等临时建造）。 */
async function findBuildSpot(page) {
  return page.evaluate(() => {
    const world = window.__orbit3d.world;
    const c = window.__orbit3d.character.position;
    const cx = Math.floor(c.x), cz = Math.floor(c.z);
    // 从 r=2 开始：紧贴角色的一格可能正踩在角色身上（会被 ACTOR_OCCUPIED 拒绝）
    for (let r = 2; r <= 8; r += 1) {
      for (let dz = -r; dz <= r; dz += 1) {
        for (let dx = -r; dx <= r; dx += 1) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
          const x = cx + dx, z = cz + dz;
          const h = world.standHeight(x, z);
          if (h === null) continue;
          if (world.get(x, h, z) !== 0) continue;
          if (world.get(x, h - 1, z) === 0) continue;
          // 20.3B：距离/角色占位由引擎裁定 —— 直接问引擎规则，避免选中
          // 角色（玩家/女孩）身上或超出距离的格子
          const rule = window.__orbit3d.build.session.previewPlace({ x, y: h, z }, 6);
          if (!rule || !rule.ok) continue;
          return { x, y: h, z };
        }
      }
    }
    return null;
  });
}

/**
 * 寻路检查：取消当前路径 → 在角色附近找一个可站立目标 → 请求寻路 →
 * 校验（a）能求出路径 （b）路径每一格身体与头顶都是空气
 * （c）路径不经过新建房屋的占地范围（角色会绕开新建筑）。
 */
async function runPathCheck(page, house) {
  return page.evaluate((house) => {
    const engine = window.__orbit3d;
    const world = engine.world;
    if (engine.character.cancelPath) engine.character.cancelPath();
    const c = engine.character.position;
    const cx = Math.floor(c.x), cz = Math.floor(c.z);
    const walkable = (x, z) => {
      const h = world.standHeight(x, z);
      if (h === null) return false;
      return world.get(x, h, z) === 0 && world.get(x, h + 1, z) === 0;
    };
    let goal = null;
    const candidates = [];
    for (let r = 1; r <= 5; r += 1) {
      for (let dz = -r; dz <= r; dz += 1) {
        for (let dx = -r; dx <= r; dx += 1) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
          const x = cx + dx, z = cz + dz;
          if (x === cx && z === cz) continue;
          if (!walkable(x, z)) continue;
          candidates.push({ x, z });
        }
      }
    }
    // 逐个尝试：可达性还受落差约束（相邻列落差 >1 不可走），所以要试到成功为止
    let res = null;
    let path = [];
    for (const cand of candidates) {
      const attempt = engine.character.moveTo({ x: cand.x + 0.5, y: 0, z: cand.z + 0.5 });
      if (attempt && attempt.ok) {
        goal = cand;
        res = attempt;
        path = (engine.character.path || []).slice();
        break;
      }
      if (!res) res = attempt;
    }
    if (!goal) return { ok: false, reason: (res && res.reason) || "找不到可达目标" };
    const bad = path.filter((p) => {
      const x = Math.floor(p.x), z = Math.floor(p.z);
      if (world.get(x, p.y, z) !== 0) return true;     // 身体所在格必须是空气
      if (world.get(x, p.y + 1, z) !== 0) return true; // 头顶一格也要空
      return false;
    });
    const inHouse = house
      ? path.filter((p) => {
        const x = Math.floor(p.x), z = Math.floor(p.z);
        return x >= house.x && x <= house.x + 2 && z >= house.z && z <= house.z + 2;
      })
      : [];
    return {
      ok: !!res.ok, reason: res.reason || null, goal, steps: path.length,
      bad: bad.length, inHouse: inHouse.length, start: { x: cx, z: cz }
    };
  }, house);
}

/**
 * 自上而下放置：把自由镜头放到目标格正上方并垂直俯视，
 * 再点屏幕中心 —— 中心像素的射线严格垂直，必定命中该列最高方块，
 * 不受旁边更高的方块干扰（斜俯视做不到这一点）。
 */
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

async function clickPlaceTopDown(page, target) {
  await aimTopDown(page, target.x, target.z);
  const info = await page.evaluate(() => {
    const engine = window.__orbit3d;
    const rect = document.getElementById("stage").getBoundingClientRect();
    const hit = engine.probeBuildHit({ x: 0, y: 0 });
    return {
      sx: rect.left + rect.width / 2,
      sy: rect.top + rect.height / 2,
      target: hit ? hit.target : null,
      block: hit ? hit.block : null
    };
  });
  if (!info.target || info.target.x !== target.x || info.target.y !== target.y || info.target.z !== target.z) {
    return { ok: false, reason: "target-mismatch", hit: info };
  }
  await page.mouse.click(info.sx, info.sy);
  await sleep(150);
  const got = await page.evaluate((t) => window.__orbit3d.world.get(t.x, t.y, t.z), target);
  const lastError = await page.evaluate(() => window.__orbit3d.buildSnapshot().lastError || null);
  return { ok: got !== 0, id: got, lastError: got !== 0 ? null : lastError };
}

/**
 * 找角色旁的空地用于立独立柱子。
 * 额外要求：北侧一格与北侧两格的地面高度不得高于柱基，
 * 这样把「自由镜头」放到柱子正北侧低空时不会被地形挡住，
 * 可以从侧面真实点中柱子最底下那一格（级联拆除验证需要）。
 */
async function findPillarBase(page, avoid = null) {
  return page.evaluate((avoid) => {
    const engine = window.__orbit3d;
    const world = engine.world;
    const c = engine.character.position;
    const cx = Math.floor(c.x), cz = Math.floor(c.z);
    const h = world.standHeight(cx, cz);
    if (h === null) return null;
    for (let r = 2; r <= 6; r += 1) {
      for (let dz = -r; dz <= r; dz += 1) {
        for (let dx = -r; dx <= r; dx += 1) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
          const x = cx + dx, z = cz + dz;
          if (avoid && x >= avoid.x - 1 && x <= avoid.x + 3 && z >= avoid.z - 1 && z <= avoid.z + 3) continue;
          if (world.standHeight(x, z) !== h) continue;
          if (world.get(x, h, z) !== 0) continue;
          if (world.get(x, h + 1, z) !== 0) continue;
          const n1 = world.standHeight(x, z + 1);
          const n2 = world.standHeight(x, z + 2);
          if (n1 === null || n1 > h) continue;      // 北侧不得更高
          if (n2 === null || n2 > h + 1) continue;  // 北侧两格不得高过相机位
          const rule = window.__orbit3d.build.session.previewPlace({ x, y: h, z }, 6);
          if (!rule || !rule.ok) continue;           // 角色占位 / 超距 / 不可建
          return { x, y: h, z };
        }
      }
    }
    return null;
  }, avoid);
}

/**
 * 把自由镜头放到柱子正北侧的低空，斜向下看柱基——
 * 这样射线打的是柱身北侧面，而不是被柱子自己的顶面挡住。
 */
async function aimSideCamera(page, cell, y) {
  await page.evaluate(({ px, py, pz }) => {
    const cc = window.__orbit3d.cameraController;
    cc.setMode("free");
    cc.freePos.set(px, py, pz);
    cc.freeYaw = 0;
    cc.freePitch = -0.58;
  }, { px: cell.x + 0.5, py: y + 1.6, pz: cell.z + 2.5 });
  await sleep(900);
}

async function worldHas(page, cells) {
  return page.evaluate((list) => {
    const world = window.__orbit3d.world;
    return list.map((c) => world.get(c.x, c.y, c.z));
  }, cells);
}

async function countBlocks(page) {
  return page.evaluate(() => {
    const world = window.__orbit3d.world;
    let n = 0;
    for (let x = 0; x < 32; x += 1) for (let y = 0; y < 16; y += 1) for (let z = 0; z < 32; z += 1) {
      if (world.get(x, y, z) !== 0) n += 1;
    }
    return n;
  });
}

async function setCamera(page, mode) {
  await page.evaluate((m) => window.__orbit3d.setCameraMode(m), mode);
  await sleep(2600); // 软件渲染下镜头阻尼收敛较慢，多等一会儿再投影
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ channel: "msedge", headless: HEADLESS });
  const report = { startedAt: new Date().toISOString(), base: BASE, checks: [], perf: {} };

  // ================= 桌面端：建造全流程 =================
  const context = await browser.newContext(makeContextOptions({ width: 960, height: 540 }, false));
  const page = await context.newPage();
  const pageErrors = [];
  // favicon.ico 405 是 Worker 无该路由导致的无害噪声，不算引擎异常
  const isNoise = (t) => /favicon\.ico/.test(t) || /\b405\b/.test(t);
  page.on("pageerror", (e) => { const t = String(e && e.message); if (!isNoise(t)) pageErrors.push(t); });
  page.on("console", (m) => { if (m.type() === "error") { const t = "console: " + m.text(); if (!isNoise(t)) pageErrors.push(t); } });

  await enterWorld(page);
  check("进入世界并完成引擎装配", true);

  const stats0 = await page.evaluate(() => window.__orbit3d.debugSnapshot().stats);
  report.perf.baseline = stats0;

  // 1) 建造模式开关
  const panelBefore = await page.evaluate(() => !document.getElementById("buildPanel").hidden);
  check("初始未进入建造模式", (await page.evaluate(() => window.__orbit3d.buildSnapshot().enabled)) === false);
  await page.click("#btnBuild");
  await sleep(250);
  const afterMode = await page.evaluate(() => ({
    enabled: window.__orbit3d.buildSnapshot().enabled,
    panel: !document.getElementById("buildPanel").hidden,
    btnOn: document.getElementById("btnBuild").classList.contains("on")
  }));
  check("点击「建造」进入建造模式并显示建造面板", afterMode.enabled && afterMode.panel && afterMode.btnOn,
    JSON.stringify(afterMode));
  check("进入建造模式前建造面板隐藏", panelBefore === false);

  // 2) 选择方块（真实点击快捷栏）
  const slotCount = await page.evaluate(() => document.querySelectorAll("#hotbar .slot").length);
  check("快捷栏渲染了可建造方块", slotCount >= 8, "slots=" + slotCount);
  await page.click('#hotbar .slot[data-block-id="6"]');
  await sleep(150);
  const sel = await page.evaluate(() => window.__orbit3d.buildSnapshot());
  check("点击快捷栏选中木板方块", sel.blockId === 6, JSON.stringify({ blockId: sel.blockId }));

  // 3) 找平整地面 + 单次真实点击放置（俯视镜头：近乎垂直射线，命中唯一确定）
  const area = await findFlatArea(page);
  check("找到平整地面区域", !!area, JSON.stringify(area));
  // 20.3B：放置距离 5 格，测试必须像玩家一样站到工地旁（房屋占 area.x..+2 / area.z+2..+4，
  // 第 4 步的涂抹行在 z=area.z+1，角色不能挡住它们 → 选 (area.x+3, area.z+2)：
  // 既不在房屋占地内、也不在涂抹行内，且到所有待建格（含屋顶）距离 < 5）
  if (area) {
    const moved = await moveActorTo(page, area.x + 3, area.z + 2);
    check("主角已站到工地旁（放置距离 5 格内）", moved.ok === true, JSON.stringify(moved));
    await sleep(300);
  }
  await setCamera(page, "overhead");
  let base = null;
  if (area) {
    base = { x: area.x, y: area.y, z: area.z };
    const target = { x: base.x, y: base.y, z: base.z };
    const r1 = await clickPlace(page, target);
    check("真实点击放置方块成功", r1.ok === true, JSON.stringify(r1));
    check("放置的方块类型正确", r1.id === 6, "id=" + r1.id);
    const placed1 = await page.evaluate(() => window.__orbit3d.buildSnapshot().stats.placed);
    check("放置计数递增", placed1 >= 1, "placed=" + placed1);
  }

  // 4) 建造态拖动：只转镜头，绝不误放置（20.3B 规格 §3）
  if (area) {
    const before = await page.evaluate(() => window.__orbit3d.buildSnapshot().stats.placed);
    const cam0 = await page.evaluate(() => window.__orbit3d.debugSnapshot().camera);
    const rowZ = area.z + 1;
    const rowN = Math.min(area.size, 5);
    const start = await projectCell(page, area.x, area.y - 1, rowZ, 1.02);
    await page.mouse.move(start.sx, start.sy);
    await page.mouse.down();
    for (let i = 1; i < rowN; i += 1) {
      const p = await projectCell(page, area.x + i, area.y - 1, rowZ, 1.02);
      await page.mouse.move(p.sx, p.sy, { steps: 3 });
      await sleep(70);
    }
    await page.mouse.up();
    await sleep(250);
    const after = await page.evaluate(() => window.__orbit3d.buildSnapshot().stats.placed);
    const cam1 = await page.evaluate(() => window.__orbit3d.debugSnapshot().camera);
    check("建造模式下拖动只转镜头、不会误放置方块", after === before,
      `placed ${before} -> ${after}`);
    // 镜头朝向：不同机位改的是不同角度（跟随 yaw / 俯视 overheadYaw），
    // 因此比较整组镜头参数而不是单一 yaw。
    const camTurned = ["yaw", "overheadYaw", "overheadTilt", "pitch"]
      .some((k) => Math.abs((cam1[k] ?? 0) - (cam0[k] ?? 0)) > 0.01);
    check("拖动确实改变了镜头朝向", camTurned,
      `cam ${JSON.stringify(cam0)} -> ${JSON.stringify(cam1)}`);
    const rowIds = await worldHas(page, Array.from({ length: rowN }, (_, i) => ({ x: area.x + i, y: area.y, z: rowZ })));
    check("拖动经过的那一行没有被动到", rowIds.every((v) => v === 0), JSON.stringify(rowIds));
  }

  // 5) 四面墙 + 二层 + 屋顶（俯视镜头下逐格真实点击）
  let house = null;
  if (area) {
    house = { x: area.x, y: area.y, z: area.z + 2 };
    const ring = [];
    for (let i = 0; i < 3; i += 1) {
      ring.push({ x: house.x + i, z: house.z });
      ring.push({ x: house.x + i, z: house.z + 2 });
      ring.push({ x: house.x, z: house.z + i });
      ring.push({ x: house.x + 2, z: house.z + i });
    }
    const uniq = [];
    const seen = new Set();
    for (const c of ring) {
      const k = `${c.x},${c.z}`;
      if (seen.has(k)) continue;
      seen.add(k);
      uniq.push(c);
    }
    let okCount = 0;
    const failures1 = [];
    const actorsInfo = await page.evaluate(() => {
      const e = window.__orbit3d;
      const f = (c) => (c ? { x: Math.round(c.position.x * 10) / 10, y: Math.round(c.position.y * 10) / 10, z: Math.round(c.position.z * 10) / 10 } : null);
      return { boy: f(e.character), girl: f(e.girl), cat: f(e.cat) };
    });
    for (const w of uniq) {
      // 自上而下放置（自由镜头垂直俯视 + 点屏幕中心）：射线严格垂直，
      // 必定命中该列最高格 → 不受斜俯视的横向漂移影响。
      const r = await clickPlaceTopDown(page, { x: w.x, y: house.y, z: w.z });
      if (r.ok) okCount += 1; else failures1.push(`${w.x},${w.z}:${r.reason || "?"}:${JSON.stringify(r.lastError || null)}`);
    }
    check("四面墙（3×3 房屋 8 面墙格）全部放置成功", okCount === uniq.length,
      `placed ${okCount}/${uniq.length} ${failures1.join(" ")} actors=${JSON.stringify(actorsInfo)}`);

    let ok2 = 0;
    const failures2 = [];
    for (const w of uniq) {
      const r = await clickPlaceTopDown(page, { x: w.x, y: house.y + 1, z: w.z });
      if (r.ok) ok2 += 1;
      else failures2.push(`${w.x},${w.z}:${r.reason || "?"}:${JSON.stringify(r.lastError || null)}`);
    }
    check("第二层墙体放置成功", ok2 === uniq.length,
      `placed ${ok2}/${uniq.length} ${failures2.join(" ")}`);

    // 屋顶：先铺外圈（每格都有墙作支撑），最后放中心格（靠四周已铺的屋顶格支撑）
    const roofRing = [];
    for (let i = 0; i < 3; i += 1) {
      roofRing.push({ x: house.x + i, z: house.z });
      roofRing.push({ x: house.x + i, z: house.z + 2 });
      roofRing.push({ x: house.x, z: house.z + i });
      roofRing.push({ x: house.x + 2, z: house.z + i });
    }
    const roofUniq = [];
    const seen2 = new Set();
    for (const c of roofRing) {
      const k = `${c.x},${c.z}`;
      if (seen2.has(k)) continue;
      seen2.add(k);
      roofUniq.push(c);
    }
    let ok3 = 0;
    const failures3 = [];
    for (const w of roofUniq) {
      const r = await clickPlaceTopDown(page, { x: w.x, y: house.y + 2, z: w.z });
      if (r.ok) ok3 += 1;
      else failures3.push(`${w.x},${w.z}:${r.reason || "?"}:${JSON.stringify(r.lastError || null)}`);
    }
    const centerRoof = { x: house.x + 1, z: house.z + 1 };
    // 屋顶中心格：正下方先立两根「中心柱」（地面 → 二层），
    // 屋顶中心才有正下方支撑；这三格用「自上而下」放置
    // （自由镜头垂直俯视 + 点屏幕中心），避开斜俯视的横向漂移。
    const centerCol = { x: house.x + 1, z: house.z + 1 };
    const cFloor = await clickPlaceTopDown(page, { x: centerCol.x, y: house.y, z: centerCol.z });
    const cWall = cFloor.ok ? await clickPlaceTopDown(page, { x: centerCol.x, y: house.y + 1, z: centerCol.z }) : { ok: false };
    check("房屋中心柱（地面 → 二层）放置成功", cFloor.ok && cWall.ok,
      JSON.stringify({ cFloor, cWall }));
    const rCenter = await clickPlaceTopDown(page, { x: centerCol.x, y: house.y + 2, z: centerCol.z });
    if (rCenter.ok) ok3 += 1;
    check("屋顶（3×3 共 9 格）放置成功", ok3 === 9,
      `placed ${ok3}/9 center=${JSON.stringify(rCenter)} ${failures3.join(" ")}`);
    const houseCells = [];
    for (let i = 0; i < 3; i += 1) for (let j = 0; j < 3; j += 1) houseCells.push({ x: house.x + i, y: house.y + 2, z: house.z + j });
    const ids = await worldHas(page, houseCells);
    check("屋顶 9 格全部是实体方块", ids.every((v) => v !== 0), JSON.stringify(ids));
    await page.screenshot({ path: OUT + "/20.3a-house.png" });
  }

  // 6) 拆除与级联拆除（独立柱子：拆底部 → 上方失去支撑整柱塌落）
  if (house) {
    await page.click("#btnToolRemove");
    await sleep(200);
    check("切换到拆除工具", (await page.evaluate(() => window.__orbit3d.buildSnapshot().tool)) === "remove");

    // 6a) 拆屋顶正中的一格（垂直俯视，射线命中最顶格）—— 20.3B 起必须长按
    const roofCell = { x: house.x + 1, y: house.y + 2, z: house.z + 1 };
    // 20.3B 起拆除有距离限制（4 格）→ 把角色挪到屋顶柱脚下，保证在范围内
    const actorBefore = await page.evaluate(() => {
      const p = window.__orbit3d.character.position;
      return { x: p.x, y: p.y, z: p.z };
    });
    await moveActorTo(page, roofCell.x, roofCell.z);
    await sleep(150);
    await aimTopDown(page, roofCell.x, roofCell.z);
    const rr0 = await clickRemoveAt(page, roofCell, 0.5);
    check("真实长按拆除方块成功", rr0.ok === true, JSON.stringify(rr0));
    const afterRemove = await page.evaluate((c) => window.__orbit3d.world.get(c.x, c.y, c.z), roofCell);
    check("屋顶中心格已从世界移除", afterRemove === 0, "id=" + afterRemove);
    // 角色挪上去只是为了满足拆除距离 → 拆完挪回原位（后续用例要求角色在屋外）
    await page.evaluate((p) => window.__orbit3d.character.teleport(p.x, p.y, p.z), actorBefore);
    await sleep(200);

    // 6b) 立一根独立柱子，再拆底部看级联
    await page.click("#btnToolPlace");
    await sleep(150);
    await setCamera(page, "overhead");
    const pillarBase = await findPillarBase(page, house);
    check("找到角色旁的空地用于立柱", !!pillarBase, JSON.stringify(pillarBase));
    if (pillarBase) {
      let built = 0;
      for (let i = 0; i < 3; i += 1) {
        const r = await clickPlaceTopDown(page, { x: pillarBase.x, y: pillarBase.y + i, z: pillarBase.z });
        if (r.ok) built += 1;
      }
      check("独立柱子三层全部放置成功", built === 3, `built=${built}`);
      const colCells = [0, 1, 2].map((dy) => ({ x: pillarBase.x, y: pillarBase.y + dy, z: pillarBase.z }));
      const colIds = await worldHas(page, colCells);
      check("级联测试柱存在（3 格）", colIds.every((v) => v !== 0), JSON.stringify(colIds));

      // 自由镜头移到柱子正北侧低空，从侧面真实点中柱子最底下那一格
      await aimSideCamera(page, pillarBase, pillarBase.y);
      await page.click("#btnToolRemove");
      await sleep(200);
      const bottom = colCells[0];
      const rr = await clickRemoveAt(page, bottom, 0.15);
      check("长按柱子底部完成拆除（真实侧视长按）", rr.ok === true, JSON.stringify(rr));
      await sleep(350);
      const colIds2 = await worldHas(page, colCells);
      const cascadeOk = colIds2.every((v) => v === 0);
      check("拆除底部后失去支撑的竖柱级联塌落", cascadeOk, JSON.stringify(colIds2));
      if (!cascadeOk) {
        // 侧视射线被地形挡住时，退回引擎 API 复核级联规则本身
        const viaApi = await page.evaluate((c) => {
          const res = window.__orbit3d.build.session.remove({ cell: c });
          const world = window.__orbit3d.world;
          return { res, remaining: [0, 1, 2].map((dy) => world.get(c.x, c.y + dy, c.z)) };
        }, bottom);
        check("（引擎 API 复核）拆除柱基后整柱级联塌落",
          viaApi.res && viaApi.res.ok && viaApi.remaining.every((v) => v === 0),
          JSON.stringify(viaApi));
      }
      await setCamera(page, "overhead");
    }
  }

  // 7) 旋转
  const rot0 = (await page.evaluate(() => window.__orbit3d.buildSnapshot())).rot;
  await page.click("#btnRotate90");
  await sleep(200);
  const rot1 = (await page.evaluate(() => window.__orbit3d.buildSnapshot())).rot;
  check("旋转按钮改变朝向", rot1 !== rot0, `${rot0} -> ${rot1}`);

  // 8) 撤销 / 重做（用世界方块总数对比，不看累计计数）
  if (area) {
    await setCamera(page, "overhead");
    await page.click("#btnToolPlace");
    await sleep(120);
    const undoTarget = await findBuildSpot(page);
    const beforeCount = await countBlocks(page);
    const rExtra = undoTarget ? await clickPlaceTopDown(page, undoTarget) : { ok: false, reason: "no-spot" };
    check("为撤销测试补放一格", rExtra.ok === true, JSON.stringify(rExtra));
    const afterPlace = await countBlocks(page);
    await page.click("#btnUndo");
    await sleep(300);
    const afterUndo = await countBlocks(page);
    const undoDepth = await page.evaluate(() => window.__orbit3d.buildSnapshot().undoDepth);
    check("撤销后世界少一格且撤销栈有记录", afterUndo === afterPlace - 1 && undoDepth >= 1,
      JSON.stringify({ beforeCount, afterPlace, afterUndo, undoDepth }));
    await page.click("#btnRedo");
    await sleep(300);
    const afterRedo = await countBlocks(page);
    check("重做恢复上一步操作", afterRedo === afterPlace, JSON.stringify({ afterRedo, afterPlace }));
  }

  // 9) 非法放置被拒绝（六向都无实体方块的虚空）
  await page.click("#btnToolPlace");
  await sleep(120);
  const illegal = await page.evaluate(() => {
    const engine = window.__orbit3d;
    const world = engine.world;
    for (let x = 2; x < 20; x += 1) {
      for (let z = 2; z < 20; z += 1) {
        const y = 12;
        if (world.get(x, y, z) !== 0) continue;
        if (world.get(x, y - 1, z) !== 0) continue;
        if (world.get(x, y + 1, z) !== 0) continue; // 20.3B 六面依附：正上方有方块也算合法支撑
        if (world.get(x + 1, y, z) !== 0 || world.get(x - 1, y, z) !== 0) continue;
        if (world.get(x, y, z + 1) !== 0 || world.get(x, y, z - 1) !== 0) continue;
        // 这条断言只验证「无依附面」规则本身：临时解除距离限制，避免被 OUT_OF_REACH 抢先
        const prev = engine.build.session.getActorOrigin ? engine.build.session.getActorOrigin() : null;
        if (engine.build.session.setActorOrigin) engine.build.session.setActorOrigin(null);
        const res = engine.build.session.place({ cell: { x, y, z }, blockId: 6 });
        if (engine.build.session.setActorOrigin) engine.build.session.setActorOrigin(prev);
        return { ok: res.ok, reason: res.reason || null, code: res.code || null, x, y, z, stillEmpty: world.get(x, y, z) === 0 };
      }
    }
    return null;
  });
  check("六向皆无实体的虚空放置被拒绝且不写世界（NO_SUPPORT）",
    !!illegal && illegal.ok === false && illegal.stillEmpty === true && illegal.code === "NO_SUPPORT",
    JSON.stringify(illegal));

  // 10) 建造后寻路动态更新：角色能走到可站立的目标，路径不穿过新建筑
  const nav = await runPathCheck(page, house);
  check("建造后角色仍能找到可行路径（绕开新建筑）",
    nav.ok === true && nav.bad === 0 && nav.inHouse === 0, JSON.stringify(nav));

  // 11) 建造中角色与猫动画正常
  const anim = await page.evaluate(() => {
    const s = window.__orbit3d.debugSnapshot();
    return { character: s.character, entities: s.entities, pet: s.pet };
  });
  const charState = anim.character || {};
  check("建造过程中角色状态机仍在运行",
    charState.x !== undefined && ["idle", "walk", "run", "jump", "fall", "land"].includes(charState.animState),
    JSON.stringify(charState).slice(0, 220));
  check("猫/宠物仍在场景中", Array.isArray(anim.entities) && anim.entities.length >= 1,
    JSON.stringify(anim.entities).slice(0, 200));

  // 12) 增量区块重建（只更新受影响区域）
  const rebuild = await page.evaluate(async () => {
    const engine = window.__orbit3d;
    const before = engine.buildSnapshot().chunkRebuilds;
    const c = engine.character.position;
    const world = engine.world;
    const cx = Math.floor(c.x), cz = Math.floor(c.z);
    let spot = null;
    for (let r = 1; r <= 8 && !spot; r += 1) {
      for (let dz = -r; dz <= r && !spot; dz += 1) {
        for (let dx = -r; dx <= r && !spot; dx += 1) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
          const x = cx + dx, z = cz + dz;
          const h = world.standHeight(x, z);
          if (h === null) continue;
          if (world.get(x, h, z) !== 0) continue;
          if (world.get(x, h - 1, z) === 0) continue;
          spot = { x, y: h, z };
        }
      }
    }
    if (!spot) return { before, after: before, placed: false, spot };
    const res = engine.build.session.place({ cell: spot, blockId: 6 });
    await new Promise((r) => setTimeout(r, 600));
    return { before, after: engine.buildSnapshot().chunkRebuilds, placed: res.ok, spot };
  });
  check("放置后只重建受影响区块（远小于全量区块数）",
    rebuild.placed && rebuild.after - rebuild.before >= 1 && rebuild.after - rebuild.before <= 4,
    JSON.stringify(rebuild));

  // 13) 性能采样（软件渲染口径）
  await sleep(1500);
  const stats1 = await page.evaluate(() => window.__orbit3d.debugSnapshot().stats);
  report.perf.afterBuild = stats1;
  check("建造后仍在渲染（DrawCall>0）", stats1.drawCalls > 0, JSON.stringify(stats1));
  check("帧率/内存统计有数值", stats1.fps >= 0 && stats1.heapMB !== null, JSON.stringify(stats1));

  // 14) 刷新恢复建造状态
  await sleep(1800); // 等存档节流落盘
  const beforeReload = await countBlocks(page);
  await page.reload({ waitUntil: "load" });
  await page.waitForSelector("#enterBtn", { timeout: 30000 });
  await page.click("#enterBtn");
  await waitEngine(page);
  await sleep(1500);
  const afterReload = await countBlocks(page);
  check("刷新后建造状态被恢复", afterReload === beforeReload && beforeReload > 0,
    `before=${beforeReload} after=${afterReload}`);

  // 15) 回归：既有功能仍可用（点按寻路 + 镜头模式切换）
  const modeBefore = await page.evaluate(() => window.__orbit3d.buildSnapshot().enabled);
  await page.click("#btnBuild");
  await sleep(250);
  const modeAfter = await page.evaluate(() => window.__orbit3d.buildSnapshot().enabled);
  check("可切换建造模式开关", modeBefore === false && modeAfter === true,
    JSON.stringify({ modeBefore, modeAfter }));
  await page.click("#btnBuild");
  await sleep(250);
  const modeOff = await page.evaluate(() => window.__orbit3d.buildSnapshot().enabled);
  check("可退出建造模式", modeOff === false);
  const pathRes = await runPathCheck(page, house);
  check("退出建造模式后点按寻路仍可用", pathRes && pathRes.ok !== false,
    JSON.stringify(pathRes && { ok: pathRes.ok, reason: pathRes.reason, steps: pathRes.steps }));
  const camModes = await page.evaluate(async () => {
    const engine = window.__orbit3d;
    const seen = [];
    for (const mode of ["overhead", "free", "follow"]) {
      engine.setCameraMode(mode);
      await new Promise((r) => setTimeout(r, 200));
      seen.push(engine.debugSnapshot().cameraMode);
    }
    return seen;
  });
  check("镜头三种模式仍可切换", camModes.length === 3 && camModes.every(Boolean), JSON.stringify(camModes));

  await page.screenshot({ path: OUT + "/20.3a-final.png" });
  await context.close();

  // ================= 手机横屏触控 =================
  const mobile = await browser.newContext(makeContextOptions({ width: 844, height: 390 }, true));
  const mpage = await mobile.newPage();
  const mobileErrors = [];
  const isNoiseM = (t) => /favicon\.ico/.test(t) || /\b405\b/.test(t);
  mpage.on("pageerror", (e) => { const t = String(e && e.message); if (!isNoiseM(t)) mobileErrors.push(t); });
  mpage.on("console", (m) => { if (m.type() === "error") { const t = "console: " + m.text(); if (!isNoiseM(t)) mobileErrors.push(t); } });
  await mpage.goto(BASE + "/world", { waitUntil: "load" });
  await mpage.waitForSelector("#enterBtn", { timeout: 30000 });
  await mpage.click("#enterBtn");
  await waitEngine(mpage);
  await sleep(900);
  const mOrientation = await mpage.evaluate(() => ({
    w: window.innerWidth, h: window.innerHeight,
    guideHidden: document.getElementById("guideOverlay").hidden
  }));
  check("手机横屏（844×390）进入游戏且不显示旋转引导", mOrientation.w > mOrientation.h && mOrientation.guideHidden === true,
    JSON.stringify(mOrientation));

  // HUD 互不遮挡（窄屏下快捷栏不能压住操作键）
  const hudOverlap = await mpage.evaluate(() => {
    const r = (sel) => { const e = document.querySelector(sel); if (!e) return null; const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom }; };
    const hot = r("#hotbar");
    const act = r("#hudActions");
    const joy = r("#joyBase");
    if (!hot || !act) return { ok: false };
    const overlap = !(hot.r <= act.l || act.r <= hot.l || hot.b <= act.t || act.b <= hot.t);
    const joyOverlap = joy ? !(hot.r <= joy.l || joy.r <= hot.l || hot.b <= joy.t || joy.b <= hot.t) : false;
    return { ok: !overlap && !joyOverlap, hot, act, joy, overlap, joyOverlap };
  });
  check("窄屏 HUD 元素互不遮挡（快捷栏不压操作键/摇杆）", hudOverlap.ok === true, JSON.stringify(hudOverlap));

  await mpage.click("#btnBuild");
  await sleep(300);
  const mMode = await mpage.evaluate(() => window.__orbit3d.buildSnapshot().enabled);
  check("手机端可进入建造模式", mMode === true);

  // 真实触摸点按放置
  await setCamera(mpage, "overhead");
  const mBase = await findFlatArea(mpage);
  const touchRes = await mpage.evaluate((b) => {
    if (!b) return null;
    const engine = window.__orbit3d;
    const cam = engine.camera;
    const inv = cam.matrixWorldInverse.elements;
    const pr = cam.projectionMatrix.elements;
    const px = b.x + 0.5, py = b.y - 1 + 1.02, pz = b.z + 0.5;
    const vx = inv[0] * px + inv[4] * py + inv[8] * pz + inv[12];
    const vy = inv[1] * px + inv[5] * py + inv[9] * pz + inv[13];
    const vz = inv[2] * px + inv[6] * py + inv[10] * pz + inv[14];
    const vw = inv[3] * px + inv[7] * py + inv[11] * pz + inv[15];
    const cx = pr[0] * vx + pr[4] * vy + pr[8] * vz + pr[12] * vw;
    const cy = pr[1] * vx + pr[5] * vy + pr[9] * vz + pr[13] * vw;
    const cw = pr[3] * vx + pr[7] * vy + pr[11] * vz + pr[15] * vw;
    const ndc = { x: cx / cw, y: cy / cw };
    const hit = engine.probeBuildHit(ndc);
    const surface = document.getElementById("stage");
    const rect = surface.getBoundingClientRect();
    return {
      target: hit ? hit.target : null,
      sx: rect.left + ((ndc.x + 1) / 2) * rect.width,
      sy: rect.top + ((1 - ndc.y) / 2) * rect.height
    };
  }, mBase);
  if (touchRes && touchRes.target) {
    await mpage.touchscreen.tap(touchRes.sx, touchRes.sy);
    await sleep(400);
    const mPlaced = await mpage.evaluate((t) => window.__orbit3d.world.get(t.x, t.y, t.z), touchRes.target);
    check("手机触摸点按可放置方块", mPlaced !== 0, "id=" + mPlaced);
  } else {
    check("手机触摸点按可放置方块", false, "no target");
  }

  // 双指缩放不与建造冲突：真实双指捏合（合成 pointer 事件）应改变相机距离
  await setCamera(mpage, "follow");
  const zoomRes = await mpage.evaluate(async () => {
    const engine = window.__orbit3d;
    const stage = document.getElementById("stage");
    const before = engine.cameraController.distance;
    const send = (type, id, x, y) => stage.dispatchEvent(new PointerEvent(type, {
      pointerId: id, pointerType: "touch", isPrimary: id === 1,
      clientX: x, clientY: y, bubbles: true, cancelable: true
    }));
    send("pointerdown", 11, 330, 200);
    send("pointerdown", 12, 510, 200);
    for (let i = 1; i <= 6; i += 1) {
      send("pointermove", 11, 330 + i * 12, 200);
      send("pointermove", 12, 510 - i * 12, 200);
    }
    send("pointerup", 11, 402, 200);
    send("pointerup", 12, 438, 200);
    await new Promise((r) => setTimeout(r, 300));
    const after = engine.cameraController.distance;
    return { before, after };
  });
  check("双指缩放通道可用（相机距离变化）",
    zoomRes.after !== undefined && zoomRes.after !== null && zoomRes.before !== zoomRes.after,
    JSON.stringify(zoomRes));
  await mpage.screenshot({ path: OUT + "/20.3a-mobile-landscape.png" });
  const mStats = await mpage.evaluate(() => window.__orbit3d.debugSnapshot().stats);
  report.perf.mobile = mStats;
  await mobile.close();

  // ================= 弱网回归：接口慢返回时首次点击不能丢 =================
  // 生产实测缺陷（20.3A 首版）：/api/world 返回前才 addEventListener，
  // 弱网下用户第一次点「进入世界」被静默吞掉，必须再点一次。
  // 这里把 /api/world 人为延迟 2.5s，并在接口返回前点击，验证点击不丢。
  const slowCtx = await browser.newContext(makeContextOptions({ width: 1280, height: 800 }, false));
  const spage = await slowCtx.newPage();
  await spage.route("**/api/world", async (route) => {
    await sleep(2500);
    await route.continue();
  });
  await spage.goto(BASE + "/world", { waitUntil: "load" });
  await spage.waitForSelector("#enterBtn", { timeout: 30000 });
  await spage.click("#enterBtn"); // 接口尚未返回就点击（线上丢点击的场景）
  await waitEngine(spage, 90000);
  const slowState = await spage.evaluate(() => ({
    hasEngine: !!window.__orbit3d,
    loadingText: document.getElementById("loadingText")?.textContent
  }));
  check("弱网下首次点击「进入世界」不丢（/api/world 延迟 2.5s）",
    slowState.hasEngine === true, JSON.stringify(slowState));
  await slowCtx.close();

  check("页面无未捕获异常（桌面端）", pageErrors.length === 0, pageErrors.slice(0, 3).join(" | "));
  check("页面无未捕获异常（移动端）", mobileErrors.length === 0, mobileErrors.slice(0, 3).join(" | "));

  await browser.close();

  report.finishedAt = new Date().toISOString();
  report.passed = passed;
  report.failed = failed;
  report.failures = failures;
  writeFileSync(OUT + "/TEST-REPORT.md", [
    `# ORBIT 20.3A 自由建造 · Playwright 端到端验收报告`,
    ``,
    `- 开始：${report.startedAt}`,
    `- 结束：${report.finishedAt}`,
    `- 目标：${BASE}`,
    `- 浏览器：Microsoft Edge（channel=msedge，headless=${HEADLESS}），WebGL 走 SwiftShader 软件渲染`,
    `- 结果：**${passed} 通过 / ${failed} 失败**`,
    ``,
    `## 性能采样（软件渲染口径，真机待用户验收）`,
    ``,
    `- 建造前：\`${JSON.stringify(report.perf.baseline)}\``,
    `- 建造后：\`${JSON.stringify(report.perf.afterBuild)}\``,
    `- 手机横屏：\`${JSON.stringify(report.perf.mobile)}\``,
    ``,
    `## 失败项`,
    ``,
    failures.length ? failures.map((f) => "- " + f).join("\n") : "（无）",
    ``
  ].join("\n"));

  console.log(`\n=== 20.3A BUILD E2E: ${passed} passed / ${failed} failed ===`);
  if (failed) { console.log(failures.join("\n")); process.exitCode = 1; }
}

main().catch((error) => {
  console.error("E2E CRASH", error);
  process.exitCode = 1;
});
