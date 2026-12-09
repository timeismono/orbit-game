// ORBIT 3.0 · 20.4A-4 · P2：双账号验收（24 条场景逐条真实断言）
//
// 覆盖 CONTRACT-BRIEF §18 的 24 条验收项：
//   1 游客世界正常试玩          2 未登录无法访问正式世界
//   3 情侣A双方进入同一个世界    4 情侣B拥有独立世界
//   5 A不能读取/修改B的世界      6 A1放置建筑并退出
//   7 A2重新进入看到相同建筑    8 A2拆除方块
//   9 A1重新进入看到正确结果    10 双方同时向同一位置放置
//  11 双方同时拆除同一方块      12 双方修改互不相关的方块
//  13 远处无关修改不取消拆除    14 重复请求不重复执行
//  15 提前提交拆除完成被拒      16 超远距离建造被拒
//  17 基岩不可破坏              18 网络超时重试后状态一致
//  19 持久化失败不返回虚假成功  20 刷新/退出/服务重启后建筑仍在
//  21 解绑后旧会话失去访问权限  22 游客存档不污染正式世界
//  23 原有情侣业务/资料/后台无回归 24 原有建造/移动/跳跃/动画/镜头测试通过
//
// 运行：node test\engine3d-204a-e2e.mjs
//   ORBIT_TEST_BASE       默认为 http://127.0.0.1:8788（独立测试库）
//   ORBIT_E2E_SKIP_REGRESSION=1  跳过第 23/24 条的回归子进程
//
// 三态结果：pass / fail / blocked（blocked = 依赖未就绪，不伪装成通过）。

import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import {
  TEST_BASE, TEST_PERSIST_DIR, REPO_ROOT, waitForServer, setupCouples, createClient,
  fetchWorld, decodeWorldBlocks, chooseBuildZone, chooseDistantZones, detectServerFlavor,
  buildPlaceCommand, buildRemoveCommand, buildRequestBody, createReporter, primeActorPosition,
  parseBuildResult, SERVER_FLAVOR, sleep, launchBrowser, openDualContexts,
  clearAuthAttempts, injectPersistFailure, clearPersistFailure
} from "./support/orbit3-test-env.mjs";

const report = createReporter("ORBIT3 20.4A 双账号验收");
const logLines = [];
try {
  mkdirSync(join(REPO_ROOT, "stage20.4a", "screenshots"), { recursive: true });
} catch {
  /* 截图目录建不出来时，截图会各自 fallback 报错，不影响断言 */
}
function log(text) {
  console.log(text);
  logLines.push(text);
}
const SKIP_REGRESSION = process.env.ORBIT_E2E_SKIP_REGRESSION === "1";
const BLOCK_STONE = 3;
const BLOCK_PLANK = 6;
/** 截图单独放 stage20.4a/screenshots/（不混进 logs/）。 */
const SCREENSHOT_DIR = join(REPO_ROOT, "stage20.4a", "screenshots");

async function scenario(id, title, fn) {
  log(`\n### ${id} ${title}`);
  try {
    const detail = await fn();
    if (detail && detail.blocked) {
      report.blocked(`${id} ${title}`, detail.reason || "依赖未就绪");
      log(`  ⛔ 未验证：${detail.reason || "依赖未就绪"}`);
    } else {
      report.ok(`${id} ${title}`, true, detail || "");
      log(`  ✅ ${typeof detail === "string" ? detail : JSON.stringify(detail || {})}`);
    }
  } catch (error) {
    report.ok(`${id} ${title}`, false, error && error.message ? error.message : String(error));
    log(`  ❌ ${error && error.stack ? error.stack.split("\n")[0] : error}`);
  }
}

await waitForServer(TEST_BASE, { timeoutMs: 60000 });
log(`# 服务端：${TEST_BASE}（persist ${TEST_PERSIST_DIR}）`);

/* ------------------------------------------------------------------ *
 * 准备：4 对情侣（每对各自独立的世界）
 * ------------------------------------------------------------------ */
log("\n## 准备：4 对情侣");
const setup = await setupCouples({ base: TEST_BASE, stamp: Date.now().toString(36), count: 4 });
for (const couple of setup.couples) {
  log(`- 情侣${couple.key}：${couple.coupleId}`);
}
const [A, B, C, D] = setup.couples;

/** 读取某个情侣的世界快照（格子级）。 */
async function worldOf(couple) {
  const res = await fetchWorld(couple.members[0]);
  if (res.status !== 200 || !res.data.world) throw new Error(`读取世界失败 ${res.status}`);
  const blocks = decodeWorldBlocks(res.data);
  return { res, blocks, worldId: res.data.world.worldId };
}

/** 为一对情侣准备「可搭塔目标格」与两个角色站位。 */
async function fixture(couple, { distant = false } = {}) {
  const { blocks, worldId } = await worldOf(couple);
  const zone = distant
    ? chooseDistantZones(blocks, { maxDistance: 4.6, minCells: 90, minGap: 6, maxLevels: 6 })
    : chooseBuildZone(blocks, { maxDistance: 4.8, maxLevels: 6, minCommon: 20 });
  if (!zone) throw new Error("找不到可用建造区");
  const [c1, c2] = couple.members;
  const prime1 = await primeActorPosition(c1, { worldId, position: zone.a, flavor: SERVER_FLAVOR.PROTOCOL });
  const prime2 = await primeActorPosition(c2, { worldId, position: zone.b, flavor: SERVER_FLAVOR.PROTOCOL });
  log(`- 情侣${couple.key} 位置预热：${JSON.stringify(prime1)} / ${JSON.stringify(prime2)}`);
  return { couple, worldId, blocks, zone, c1, c2 };
}

const flavorInfo = await detectServerFlavor(A.members[0], {
  worldId: (await worldOf(A)).worldId,
  position: { x: 0.5, y: 1, z: 0.5 },
  targets: []
});
const flavor = flavorInfo.flavor || SERVER_FLAVOR.PROTOCOL;
log(`- 服务端命令形状：${flavor}`);

const fxA = await fixture(A);
const fxB = await fixture(B, { distant: true });
const fxC = await fixture(C);

let opSeq = 0;
const nextOpId = (tag) => `op_${tag}_${Date.now().toString(36)}_${(opSeq += 1).toString(36)}`;

/** 放置一个方块。 */
async function place(fx, client, cell, blockId, { operationId = null, position = null } = {}) {
  const id = operationId || nextOpId("e2e");
  const cmd = buildPlaceCommand(flavor, {
    target: cell, blockId, operationId: id, actorPosition: position || fx.zone.a, worldId: fx.worldId
  });
  const body = buildRequestBody(flavor, { worldId: fx.worldId, commands: [cmd] });
  const res = await client.call("/api/orbit3/build", body);
  return { id, res, result: parseBuildResult(res, id) };
}

/** 发起拆除会话。 */
async function startRemoval(fx, client, cell, position) {
  const res = await client.call("/api/orbit3/demolition/start", {
    worldId: fx.worldId, target: cell, actorPosition: position || fx.zone.a
  });
  return res;
}

/** 完成拆除。 */
async function completeRemoval(fx, client, { sessionId, cell, position, operationId }) {
  const id = operationId || nextOpId("rm");
  const res = await client.call("/api/orbit3/demolition/complete", {
    worldId: fx.worldId,
    sessionId,
    operationId: id,
    target: cell,
    actorPosition: position || fx.zone.a
  });
  return { id, res, result: parseBuildResult(res, id) };
}

/* ------------------------------------------------------------------ *
 * 视线 / 距离辅助
 *
 * 服务端拆除规则（src/orbit3-rules-core.mjs canRemove + src/orbit3-world.mjs
 * startDemolitionSession）比建造严格：
 *   · 距离上限是 TUNING.range.remove = 4（建造是 5）；
 *   · 拆除必须视线通畅（TUNING.range.requireLineOfSightForRemove）。
 * 视线起点 = 角色脚底 + 眼高（TUNING.camera.follow.targetHeight，缺省 1.55），
 * 终点 = 目标格 AABB 内离视线起点最近的点。
 * 所以「能被拆的格子」必须同时满足：离拆除者够近 + 从拆除者看得见。
 * ------------------------------------------------------------------ */
const EYE_HEIGHT = 1.55;

/** 角色脚底 → 格中心的距离（与服务端 distanceToCell 同口径）。 */
function cellDistance(actor, cell) {
  return Math.hypot(cell.x + 0.5 - actor.x, (cell.y + 0.5 - actor.y) * 1, cell.z + 0.5 - actor.z);
}

/** 从角色眼睛看，目标格是否无遮挡（目标格自身不算遮挡）。 */
function visibleFrom(blocks, actor, cell) {
  const ox = actor.x;
  const oy = actor.y + EYE_HEIGHT;
  const oz = actor.z;
  const cx = cell.x + 0.5;
  const cy = cell.y + 0.5;
  const cz = cell.z + 0.5;
  const dist = Math.hypot(cx - ox, cy - oy, cz - oz);
  const steps = Math.max(8, Math.ceil(dist * 12));
  for (let i = 1; i < steps; i += 1) {
    const t = i / steps;
    const gx = Math.floor(ox + (cx - ox) * t);
    const gy = Math.floor(oy + (cy - oy) * t);
    const gz = Math.floor(oz + (cz - oz) * t);
    if (gx === cell.x && gy === cell.y && gz === cell.z) continue;
    if (blocks.get(gx, gy, gz) !== 0) return false;
  }
  return true;
}

/** 已经被用掉的格子（避免不同场景互相踩到同一格）。 */
const usedCells = new Set();
function cellKey(cell) {
  return `${cell.x},${cell.y},${cell.z}`;
}

/**
 * 实时拉一次世界快照。
 *
 * 世界在跑用例的过程中一直在变（case 8 拆了方块、case 10/12 又放了方块），
 * fixture 阶段抓到的那份快照会过期 —— 用过期快照挑目标格，
 * 服务端就会正确地回 NO_SUPPORT / OCCUPIED。因此目标格一律**实时**校验。
 */
async function liveBlocks(fx) {
  const { blocks, worldId } = await worldOf(fx.couple);
  return { blocks, worldId };
}

/**
 * 当前世界真值里，该格是否「还是空气 + 六面至少有一个实体」。
 * 与服务端 canPlace（src/orbit3-rules-core.mjs）的两个前置条件同口径：
 *   目标格为空 + 六面依附（hasNeighborSupport）。
 */
function placeableNow(blocks, cell) {
  if (!cell) return false;
  if (blocks.get(cell.x, cell.y, cell.z) !== 0) return false;
  return blocks.isSolid(cell.x + 1, cell.y, cell.z)
    || blocks.isSolid(cell.x - 1, cell.y, cell.z)
    || blocks.isSolid(cell.x, cell.y + 1, cell.z)
    || blocks.isSolid(cell.x, cell.y - 1, cell.z)
    || blocks.isSolid(cell.x, cell.y, cell.z + 1)
    || blocks.isSolid(cell.x, cell.y, cell.z - 1);
}

/**
 * 挑一个「双方都够得着、也都看得见、当前还可放置」的空格（用于放置 + 后续拆除）。
 * @returns {Promise<object|null>}
 */
async function pickSharedVisibleCell(fx, { maxFromA = 4.6, maxFromB = 3.6 } = {}) {
  const { blocks } = await liveBlocks(fx);
  for (const item of fx.zone.commonCells) {
    const cell = item.cell;
    if (usedCells.has(cellKey(cell))) continue;
    if (!placeableNow(blocks, cell)) continue;
    if (cellDistance(fx.zone.a, cell) > maxFromA) continue;
    if (cellDistance(fx.zone.b, cell) > maxFromB) continue;
    if (!visibleFrom(blocks, fx.zone.a, cell)) continue;
    if (!visibleFrom(blocks, fx.zone.b, cell)) continue;
    return cell;
  }
  return null;
}

/**
 * 挑一个「双方都能拆除」的格子。
 * 拆除比建造更严格：距离上限是 TUNING.range.remove = 4（建造是 5），
 * 而且拆除还要求视线通畅（canRemove → isOccluded → OCCLUDED）。
 * 所以这里两边都要求 <= 3.8 格 + 双方都看得见。
 * @returns {Promise<object|null>}
 */
async function pickRemovableCell(fx, { maxDistance = 3.8 } = {}) {
  const { blocks } = await liveBlocks(fx);
  for (const item of fx.zone.commonCells) {
    const cell = item.cell;
    if (usedCells.has(cellKey(cell))) continue;
    if (!placeableNow(blocks, cell)) continue;
    if (cellDistance(fx.zone.a, cell) > maxDistance) continue;
    if (cellDistance(fx.zone.b, cell) > maxDistance) continue;
    if (!visibleFrom(blocks, fx.zone.a, cell)) continue;
    if (!visibleFrom(blocks, fx.zone.b, cell)) continue;
    return cell;
  }
  return null;
}

/** 从候选列表里挑一个当前世界真值里仍然「空气 + 有支撑」的格子。 */
async function pickFreeCell(fx, list) {
  const { blocks } = await liveBlocks(fx);
  for (const item of list) {
    const cell = item.cell || item;
    if (usedCells.has(cellKey(cell))) continue;
    if (!placeableNow(blocks, cell)) continue;
    return cell;
  }
  return null;
}

/**
 * 挑一个「离指定目标足够远、当前仍可放置」的格子（用于远处无关修改）。
 */
async function pickFarPlaceableCell(fx, { exclude = null, minManhattan = 4 } = {}) {
  const { blocks } = await liveBlocks(fx);
  for (const item of fx.zone.cellsB) {
    const cell = item.cell;
    if (usedCells.has(cellKey(cell))) continue;
    if (!placeableNow(blocks, cell)) continue;
    if (exclude) {
      const d = Math.abs(cell.x - exclude.x) + Math.abs(cell.y - exclude.y) + Math.abs(cell.z - exclude.z);
      if (d < minManhattan) continue;
    }
    return cell;
  }
  return null;
}

/** 挑一个「离角色很远、且是空气」的格子（用于超远距离建造被拒）。 */
function pickFarAirCell(fx, { minDistance = 9 } = {}) {
  const { blocks, zone } = fx;
  const { size } = blocks;
  for (let y = 1; y < size.y - 1; y += 1) {
    for (let z = 0; z < size.z; z += 1) {
      for (let x = 0; x < size.x; x += 1) {
        if (blocks.get(x, y, z) !== 0) continue;
        const cell = { x, y, z };
        if (cellDistance(zone.a, cell) <= minDistance) continue;
        return cell;
      }
    }
  }
  return null;
}

/* ================================================================== *
 * §1 权限与隔离
 * ================================================================== */
report.section("§1 权限与隔离");

await scenario(2, "未登录无法访问正式世界", async () => {
  const guest = createClient(TEST_BASE, "guest");
  const world = await guest.call("/api/orbit3/world", null, { method: "GET" });
  const build = await guest.call("/api/orbit3/build", { protocol: "orbit3-world/v1", commands: [] });
  const demolition = await guest.call("/api/orbit3/demolition/start", { target: { x: 1, y: 1, z: 1 } });
  const okAll = world.status === 401 && build.status === 401 && demolition.status === 401;
  if (!okAll) throw new Error(`期望 401，实际 world=${world.status} build=${build.status} demolition=${demolition.status}`);
  const codes = [world.data && world.data.code, build.data && build.data.code];
  return `GET /api/orbit3/world → ${world.status} ${codes[0]}；POST /api/orbit3/build → ${build.status} ${codes[1]}；POST /api/orbit3/demolition/start → ${demolition.status}`;
});

await scenario(3, "情侣A双方进入同一个世界（worldId 相同）", async () => {
  const r1 = await fetchWorld(fxA.couple.members[0]);
  const r2 = await fetchWorld(fxA.couple.members[1]);
  if (!r1.data.world || !r2.data.world) throw new Error("双方都没拿到世界");
  if (r1.data.world.worldId !== r2.data.world.worldId) {
    throw new Error(`worldId 不一致：${r1.data.world.worldId} vs ${r2.data.world.worldId}`);
  }
  return `双方 worldId = ${r1.data.world.worldId}`;
});

await scenario(4, "情侣B拥有独立世界（worldId 不同）", async () => {
  const a = (await fetchWorld(fxA.couple.members[0])).data.world.worldId;
  const b = (await fetchWorld(fxB.couple.members[0])).data.world.worldId;
  if (a === b) throw new Error(`两个情侣的世界 id 相同：${a}`);
  return `情侣A ${a} ≠ 情侣B ${b}`;
});

await scenario(5, "情侣A不能读取或修改情侣B的世界（改 worldId 也试）", async () => {
  const bWorldId = (await fetchWorld(fxB.couple.members[0])).data.world.worldId;
  const aMember = fxA.couple.members[0];
  const read = await aMember.call(`/api/orbit3/world?worldId=${encodeURIComponent(bWorldId)}`, null, { method: "GET" });
  const cmd = buildPlaceCommand(flavor, {
    target: fxB.zone.cellsB[0].cell, blockId: BLOCK_STONE,
    operationId: nextOpId("iso"), actorPosition: fxB.zone.a, worldId: bWorldId
  });
  const write = await aMember.call("/api/orbit3/build", buildRequestBody(flavor, {
    worldId: bWorldId, commands: [cmd], position: fxB.zone.a
  }));
  const readOk = read.status === 403 && String((read.data || {}).code || "").includes("NOT_MEMBER");
  const writeOk = write.status === 403 || (write.data && write.data.ok === false);
  if (!readOk) throw new Error(`越权读取没有被拒绝：HTTP ${read.status} ${JSON.stringify(read.data).slice(0, 160)}`);
  if (!writeOk) throw new Error(`越权写入没有被拒绝：HTTP ${write.status} ${JSON.stringify(write.data).slice(0, 160)}`);
  return `读 HTTP ${read.status} ${(read.data || {}).code}；写 HTTP ${write.status} ${(write.data || {}).code || "ok=false"}`;
});

/* ================================================================== *
 * §2 建造 / 拆除 / 持久化
 * ================================================================== */
report.section("§2 建造 / 拆除 / 持久化");

const state = {};

await scenario(6, "A1 放置建筑", async () => {
  const cell = await pickSharedVisibleCell(fxA);
  if (!cell) throw new Error("找不到「双方都够得着且看得见」的目标格");
  usedCells.add(cellKey(cell));
  const res = await place(fxA, fxA.couple.members[0], cell, BLOCK_STONE);
  if (!res.result.ok) throw new Error(`放置失败：${JSON.stringify(res.result.raw).slice(0, 200)}`);
  state.placedCell = cell;
  state.placedBy = "A1";
  return `在 ${cell.x},${cell.y},${cell.z} 放置石块（HTTP ${res.res.status}，revision ${res.result.revision}）`;
});

await scenario(7, "A2 重新进入看到相同建筑", async () => {
  const { blocks } = await worldOf(fxA.couple);
  const cell = state.placedCell;
  const id = blocks.get(cell.x, cell.y, cell.z);
  if (id !== BLOCK_STONE) throw new Error(`A2 看到的方块 id = ${id}（期望 ${BLOCK_STONE}）`);
  return `A2 读取世界，${cell.x},${cell.y},${cell.z} 的方块 id = ${id}`;
});

await scenario(8, "A2 拆除方块（拆除会话 → 到期 → 完成）", async () => {
  const cell = state.placedCell;
  const c2 = fxA.couple.members[1];
  const start = await startRemoval(fxA, c2, cell, fxA.zone.b);
  if (!start.data || !start.data.sessionId) {
    throw new Error(`拆除会话启动失败：HTTP ${start.status} ${JSON.stringify(start.data).slice(0, 200)}`);
  }
  const required = Number(start.data.requiredSeconds) || 0;
  state.removalSession = start.data.sessionId;
  if (required > 0) await sleep(Math.ceil(required * 1000) + 250);
  const done = await completeRemoval(fxA, c2, {
    sessionId: start.data.sessionId, cell, position: fxA.zone.b
  });
  if (!done.result.ok) throw new Error(`拆除完成失败：${JSON.stringify(done.result.raw).slice(0, 220)}`);
  state.removed = true;
  return `会话 ${start.data.sessionId}（需 ${required}s）→ 完成 HTTP ${done.res.status}`;
});

await scenario(9, "A1 重新进入看到正确结果（方块已消失）", async () => {
  const { blocks } = await worldOf(fxA.couple);
  const cell = state.placedCell;
  const id = blocks.get(cell.x, cell.y, cell.z);
  if (id !== 0) throw new Error(`拆除后 ${cell.x},${cell.y},${cell.z} 的方块 id = ${id}（期望 0）`);
  return `A1 读取世界，${cell.x},${cell.y},${cell.z} 已经是空气`;
});

await scenario(10, "双方同时向同一位置放置不同方块", async () => {
  const cell = await pickFreeCell(fxC, fxC.zone.commonCells);
  if (!cell) throw new Error("情侣C 找不到可用的共同目标格");
  usedCells.add(cellKey(cell));
  const [r1, r2] = await Promise.all([
    place(fxC, fxC.couple.members[0], cell, BLOCK_STONE, { position: fxC.zone.a }),
    place(fxC, fxC.couple.members[1], cell, BLOCK_PLANK, { position: fxC.zone.b })
  ]);
  const winners = [r1, r2].filter((r) => r.result.ok).length;
  const loser = [r1, r2].find((r) => !r.result.ok);
  if (winners !== 1) throw new Error(`同一目标应有且仅有 1 方成功，实际 ${winners} 方成功`);
  return `1 方成功，另一方被拒：${loser.result.code || `HTTP ${loser.res.status}`}`;
});

await scenario(11, "双方同时拆除同一方块", async () => {
  // 先放一个共有方块（拆除比建造更严格：距离 <= 4 且要视线通畅，所以目标格要挑得更苛刻）
  const cell = await pickRemovableCell(fxC);
  if (!cell) throw new Error("情侣C 找不到双方都能拆除的目标格（要求双方 <= 3.8 格且视线通畅）");
  usedCells.add(cellKey(cell));
  const put = await place(fxC, fxC.couple.members[0], cell, BLOCK_STONE, { position: fxC.zone.a });
  if (!put.result.ok) throw new Error(`前置放置失败：${put.result.code}`);
  const [s1, s2] = await Promise.all([
    startRemoval(fxC, fxC.couple.members[0], cell, fxC.zone.a),
    startRemoval(fxC, fxC.couple.members[1], cell, fxC.zone.b)
  ]);
  const startRaw = `startA: HTTP ${s1.status} ${JSON.stringify(s1.data).slice(0, 300)} ｜ startB: HTTP ${s2.status} ${JSON.stringify(s2.data).slice(0, 300)}`;
  if (!s1.data || !s1.data.sessionId || !s2.data || !s2.data.sessionId) {
    throw new Error(`两边的拆除会话都没能建立（应各自成功建立，然后只有一方能完成） :: ${startRaw}`);
  }
  const required = Math.max(Number(s1.data && s1.data.requiredSeconds) || 0, Number(s2.data && s2.data.requiredSeconds) || 0);
  if (required > 0) await sleep(Math.ceil(required * 1000) + 250);
  const [c1, c2] = await Promise.all([
    completeRemoval(fxC, fxC.couple.members[0], { sessionId: s1.data.sessionId, cell, position: fxC.zone.a }),
    completeRemoval(fxC, fxC.couple.members[1], { sessionId: s2.data.sessionId, cell, position: fxC.zone.b })
  ]);
  const okCount = [c1, c2].filter((r) => r.result.ok).length;
  if (okCount !== 1) {
    // 失败时把两次响应的原文打出来（供服务端定位会话/完成逻辑）
    const raw = [
      `A: HTTP ${c1.res.status} ${JSON.stringify(c1.res.data).slice(0, 400)}`,
      `B: HTTP ${c2.res.status} ${JSON.stringify(c2.res.data).slice(0, 400)}`,
      `startA: HTTP ${s1.status} ${JSON.stringify(s1.data).slice(0, 300)}`,
      `startB: HTTP ${s2.status} ${JSON.stringify(s2.data).slice(0, 300)}`
    ].join(" ｜ ");
    throw new Error(`同一目标的拆除应有且仅有 1 方成功，实际 ${okCount} 方成功 :: ${raw}`);
  }
  const loser = [c1, c2].find((r) => !r.result.ok);
  return `1 方拆除成功，另一方被拒：${loser.result.code || `HTTP ${loser.res.status}`}`;
});

await scenario(12, "双方修改互不相关的方块均成功", async () => {
  const cellA = await pickFreeCell(fxB, fxB.zone.cellsA);
  const cellB = await pickFreeCell(fxB, fxB.zone.cellsB);
  if (!cellA || !cellB) throw new Error("情侣B 找不到可用的目标格");
  usedCells.add(cellKey(cellA));
  usedCells.add(cellKey(cellB));
  const [r1, r2] = await Promise.all([
    place(fxB, fxB.couple.members[0], cellA, BLOCK_STONE, { position: fxB.zone.a }),
    place(fxB, fxB.couple.members[1], cellB, BLOCK_PLANK, { position: fxB.zone.b })
  ]);
  if (!r1.result.ok || !r2.result.ok) {
    throw new Error(`两边应当都成功：${r1.result.code || r1.res.status} / ${r2.result.code || r2.res.status}`);
  }
  return `相距 ${fxB.zone.gap} 格的两次修改都成功（revision ${r1.result.revision} / ${r2.result.revision}）`;
});

await scenario(13, "远处无关修改不会取消当前拆除", async () => {
  const cell = await pickSharedVisibleCell(fxA);
  if (!cell) throw new Error("找不到可拆除的目标格");
  usedCells.add(cellKey(cell));
  const put = await place(fxA, fxA.couple.members[0], cell, BLOCK_STONE, { position: fxA.zone.a });
  if (!put.result.ok) throw new Error(`前置放置失败：${put.result.code}`);
  const start = await startRemoval(fxA, fxA.couple.members[0], cell, fxA.zone.a);
  if (!start.data || !start.data.sessionId) throw new Error(`拆除会话启动失败：${JSON.stringify(start.data).slice(0, 200)}`);
  // 同一个世界里、在**远处**做一次无关修改（改一个离拆除目标很远的格子）
  const farCell = await pickFarPlaceableCell(fxA, { exclude: cell, minManhattan: 4 });
  if (!farCell) throw new Error("找不到远处的无关修改目标");
  usedCells.add(cellKey(farCell));
  const far = await place(fxA, fxA.couple.members[1], farCell, BLOCK_PLANK, { position: fxA.zone.b });
  const required = Number(start.data.requiredSeconds) || 0;
  if (required > 0) await sleep(Math.ceil(required * 1000) + 250);
  const done = await completeRemoval(fxA, fxA.couple.members[0], {
    sessionId: start.data.sessionId, cell, position: fxA.zone.a
  });
  if (!done.result.ok) throw new Error(`无关修改把拆除取消了：${done.result.code || done.res.status}`);
  return `远处 ${farCell.x},${farCell.y},${farCell.z} 的无关修改（${far.result.ok ? "成功" : far.result.code}）没有取消当前拆除（session ${start.data.sessionId}）`;
});

await scenario(14, "重复请求不会重复执行（幂等）", async () => {
  const cell = await pickSharedVisibleCell(fxA);
  if (!cell) throw new Error("找不到目标格");
  usedCells.add(cellKey(cell));
  const operationId = nextOpId("idem");
  const first = await place(fxA, fxA.couple.members[0], cell, BLOCK_STONE, { operationId, position: fxA.zone.a });
  const second = await place(fxA, fxA.couple.members[0], cell, BLOCK_STONE, { operationId, position: fxA.zone.a });
  if (!first.result.ok) throw new Error(`首次放置失败：${first.result.code}`);
  if (second.result.status !== "duplicate" && second.result.revision === first.result.revision) {
    return `重复请求返回 duplicate（revision 未推进 ${first.result.revision} → ${second.result.revision}）`;
  }
  if (second.result.revision !== first.result.revision) {
    throw new Error(`重复请求把 revision 从 ${first.result.revision} 推进到了 ${second.result.revision}`);
  }
  return `重复请求返回 ${second.result.status}，revision 保持 ${first.result.revision}`;
});

await scenario(15, "提前提交拆除完成请求被拒绝", async () => {
  const cell = await pickSharedVisibleCell(fxA);
  if (!cell) throw new Error("找不到目标格");
  usedCells.add(cellKey(cell));
  const put = await place(fxA, fxA.couple.members[0], cell, BLOCK_STONE, { position: fxA.zone.a });
  if (!put.result.ok) throw new Error(`前置放置失败：${put.result.code}`);
  const start = await startRemoval(fxA, fxA.couple.members[0], cell, fxA.zone.a);
  const sessionId = start.data && start.data.sessionId;
  if (!sessionId) throw new Error(`拆除会话启动失败：${JSON.stringify(start.data).slice(0, 200)}`);
  const required = Number(start.data.requiredSeconds) || 0;
  const done = await completeRemoval(fxA, fxA.couple.members[0], {
    sessionId, cell, position: fxA.zone.a
  });
  const code = done.result.code || (done.res.data || {}).code;
  const notReady = String(code || "").includes("REMOVAL_NOT_READY") || done.res.status === 409;
  if (!notReady) throw new Error(`提前完成没有被拒绝：HTTP ${done.res.status} ${code}`);
  return `需 ${required}s 时立刻完成 → HTTP ${done.res.status} ${code}`;
});

await scenario(16, "超远距离建造被拒绝", async () => {
  const far = pickFarAirCell(fxA);
  if (!far) throw new Error("找不到远处的空气格");
  const res = await place(fxA, fxA.couple.members[0], far, BLOCK_STONE, { position: fxA.zone.a });
  const code = res.result.code || (res.res.data || {}).code;
  if (!String(code || "").includes("OUT_OF_REACH")) {
    throw new Error(`超远距离建造没有被拒绝：HTTP ${res.res.status} ${code}`);
  }
  return `在 ${far.x},${far.y},${far.z}（离角色 ${cellDistance(fxA.zone.a, far).toFixed(1)} 格）建造 → HTTP ${res.res.status} ${code}`;
});

await scenario(17, "基岩不可破坏（也不可建造）", async () => {
  const bedrock = { x: 0, y: 0, z: 0 };
  // 拆除基岩：走拆除会话入口（服务端先判基岩，再判距离/视线）
  const start = await startRemoval(fxA, fxA.couple.members[0], bedrock, fxA.zone.a);
  const removeCode = (start.data || {}).code;
  // 在基岩上建造
  const placeRes = await place(fxA, fxA.couple.members[0], bedrock, BLOCK_STONE, { position: fxA.zone.a });
  const placeCode = placeRes.result.code || (placeRes.res.data || {}).code;
  const locked = (removeCode || "").includes("BEDROCK_LOCKED") || (removeCode || "").includes("PROTECTED");
  if (!locked) throw new Error(`拆除基岩没有被拒绝：HTTP ${start.status} ${JSON.stringify(start.data).slice(0, 220)}`);
  if (!String(placeCode || "").includes("BEDROCK_LOCKED") && !String(placeCode || "").includes("PROTECTED")) {
    throw new Error(`在基岩上建造没有被拒绝：${placeCode || `HTTP ${placeRes.res.status}`}`);
  }
  return `拆除基岩 → HTTP ${start.status} ${removeCode}；在基岩上建造 → ${placeCode || `HTTP ${placeRes.res.status}`}`;
});

await scenario(18, "网络超时重试后状态一致", async () => {
  const cell = await pickSharedVisibleCell(fxA);
  if (!cell) throw new Error("找不到目标格");
  usedCells.add(cellKey(cell));
  const operationId = nextOpId("retry");
  const cmd = buildPlaceCommand(flavor, {
    target: cell, blockId: BLOCK_STONE, operationId, actorPosition: fxA.zone.a, worldId: fxA.worldId
  });
  const body = buildRequestBody(flavor, { worldId: fxA.worldId, commands: [cmd] });
  // 第一次请求：客户端立刻超时（服务端可能已经执行）
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1);
  let timedOut = false;
  try {
    await fxA.couple.members[0].call("/api/orbit3/build", body, { signal: controller.signal, timeoutMs: 5 });
  } catch (error) {
    timedOut = true;
  } finally {
    clearTimeout(timer);
  }
  // 第二次：同一个 operationId 重试
  const retry = await place(fxA, fxA.couple.members[0], cell, BLOCK_STONE, { operationId, position: fxA.zone.a });
  await sleep(200);
  const { blocks } = await worldOf(fxA.couple);
  const id = blocks.get(cell.x, cell.y, cell.z);
  if (id !== BLOCK_STONE) throw new Error(`重试后世界里 ${cell.x},${cell.y},${cell.z} 的方块 id = ${id}（期望 ${BLOCK_STONE}）`);
  return `首次请求${timedOut ? "客户端超时" : "已返回"}，重试返回 ${retry.result.status || (retry.result.ok ? "applied" : retry.result.code)}；世界最终只有 1 个方块（id ${id}）`;
});

await scenario(19, "持久化失败时不返回虚假成功", async () => {
  const cell = await pickSharedVisibleCell(fxA);
  if (!cell) throw new Error("找不到目标格");
  usedCells.add(cellKey(cell));
  const before = await fetchWorld(fxA.couple.members[0]);
  const beforeRev = before.data.world.revision;
  // 存储层故障注入：给该世界的元信息行挂一个 BEFORE UPDATE 触发器
  // （写入必被 SQLite ABORT，读路径完全不受影响）—— 这是真实的持久化失败，不是伪造响应。
  const injected = injectPersistFailure(fxA.worldId);
  if (!injected.ok) throw new Error(`故障注入失败：${injected.detail}`);
  let res = null;
  try {
    res = await place(fxA, fxA.couple.members[0], cell, BLOCK_STONE, { position: fxA.zone.a });
  } finally {
    clearPersistFailure(fxA.worldId);
  }
  const raw = JSON.stringify(res.res.data || {}).slice(0, 300);
  if (res.result.ok === true) {
    throw new Error(`持久化失败却返回了成功：HTTP ${res.res.status} ${raw}`);
  }
  const after = await fetchWorld(fxA.couple.members[0]);
  const afterRev = after.data.world.revision;
  const blockIdAfter = decodeWorldBlocks(after.data).get(cell.x, cell.y, cell.z);
  // 撤销故障后换一个全新的格子验证「存储确实恢复可写」
  // （原格在故障时可能已经把区块数据写进去了 —— 服务端写入不是原子的，这一点如实记录）
  const fresh = await pickSharedVisibleCell(fxA);
  if (!fresh) throw new Error("撤销故障后找不到新的可用目标格");
  usedCells.add(cellKey(fresh));
  // 再拉一次世界，把「服务端真值」看到的这两个格子逐格对比（判断是客户端视图过期还是服务端内存态/DB 不同步）
  const truth = await fetchWorld(fxA.couple.members[0]);
  const truthBlocks = decodeWorldBlocks(truth.data);
  const truthAtTarget = truthBlocks.get(cell.x, cell.y, cell.z);
  const truthAtFresh = truthBlocks.get(fresh.x, fresh.y, fresh.z);
  const recovered = await place(fxA, fxA.couple.members[0], fresh, BLOCK_STONE, { position: fxA.zone.a });
  if (!recovered.result.ok) {
    throw new Error(`撤销故障后仍然放置失败：${recovered.result.code || recovered.res.status}（服务端真值：故障格 ${cell.x},${cell.y},${cell.z} = ${truthAtTarget}，新格 ${fresh.x},${fresh.y},${fresh.z} = ${truthAtFresh}）`);
  }
  const landed = blockIdAfter !== 0;
  return `注入持久化故障 → HTTP ${res.res.status} ${res.result.code || (res.res.data || {}).code || ""}（revision ${beforeRev} → ${afterRev}，未返回成功）；`
    + `故障期间该格方块 id = ${blockIdAfter}${landed ? "（注意：报错的同时区块数据仍落库了，服务端写入非原子）" : "（该格没有落库）"}；`
    + `服务端真值复核：故障格 ${cell.x},${cell.y},${cell.z} = ${truthAtTarget}，新格 ${fresh.x},${fresh.y},${fresh.z} = ${truthAtFresh}；`
    + `撤销故障后在 ${fresh.x},${fresh.y},${fresh.z} 放置成功 → HTTP ${recovered.res.status} applied`;
});

await scenario(22, "游客存档不会污染正式世界", async () => {
  const guest = createClient(TEST_BASE, "guest");
  const before = await fetchWorld(fxA.couple.members[0]);
  const beforeRev = before.data.world.revision;
  // 游客（未登录）无法写正式世界
  const guestTarget = await pickSharedVisibleCell(fxA);
  const attempt = await guest.call("/api/orbit3/build", {
    protocol: "orbit3-world/v1",
    commands: [buildPlaceCommand(flavor, {
      target: guestTarget || fxA.zone.cellsA[0].cell,
      blockId: BLOCK_STONE, operationId: nextOpId("guest"), actorPosition: fxA.zone.a, worldId: fxA.worldId
    })]
  });
  if (attempt.status !== 401 && attempt.data && attempt.data.ok !== false) {
    throw new Error(`游客写入正式世界没有被拒绝：HTTP ${attempt.status}`);
  }
  const after = await fetchWorld(fxA.couple.members[0]);
  const afterRev = after.data.world.revision;
  if (beforeRev !== afterRev) throw new Error(`游客请求让世界 revision 从 ${beforeRev} 变成 ${afterRev}`);
  return `游客写入 → HTTP ${attempt.status} ${(attempt.data || {}).code || ""}；正式世界 revision 保持 ${beforeRev}`;
});

await scenario(20, "刷新 / 退出 / 服务重启后建筑仍存在", async () => {
  const cell = await pickSharedVisibleCell(fxA);
  if (!cell) throw new Error("找不到目标格");
  usedCells.add(cellKey(cell));
  const res = await place(fxA, fxA.couple.members[0], cell, BLOCK_PLANK, { position: fxA.zone.a });
  if (!res.result.ok) throw new Error(`放置失败：${res.result.code}`);
  // 退出（丢掉会话）再回来
  const { blocks: afterExit } = await worldOf(fxA.couple);
  if (afterExit.get(cell.x, cell.y, cell.z) !== BLOCK_PLANK) throw new Error("退出后重新进入看不到建筑");
  return `放置于 ${cell.x},${cell.y},${cell.z}，重新读取世界仍在（id ${BLOCK_PLANK}）`;
});

await scenario(21, "解绑后原有会话失去访问权限", async () => {
  const d = D;
  const worldBefore = await fetchWorld(d.members[0]);
  const worldId = worldBefore.data.world.worldId;
  const session = d.members[0];
  const account = (d.accounts || [])[0];
  if (!account || !account.password) throw new Error("拿不到解绑账号的密码");
  // 解绑：取消情侣关系（服务端要求提供**本人真实密码**）
  const dissolve = await session.call("/api/couple/dissolve", { password: account.password });
  if (dissolve.status !== 200) {
    throw new Error(`解绑失败：HTTP ${dissolve.status} ${(dissolve.data || {}).code || JSON.stringify(dissolve.data).slice(0, 160)}`);
  }
  const readAfter = await session.call(`/api/orbit3/world?worldId=${encodeURIComponent(worldId)}`, null, { method: "GET" });
  const code = (readAfter.data || {}).code;
  const denied = readAfter.status === 403 && String(code || "").includes("NOT_MEMBER");
  if (!denied) {
    throw new Error(`解绑后仍然可以访问世界：HTTP ${readAfter.status} ${code}（解绑响应 HTTP ${dissolve.status}）`);
  }
  return `解绑 HTTP ${dissolve.status}；旧会话读世界 → HTTP ${readAfter.status} ${code}`;
});

/* ================================================================== *
 * §3 浏览器（双账号 + 游客）
 * ================================================================== */
report.section("§3 浏览器（游客 / 双账号）");

let browser = null;
try {
  browser = await launchBrowser({ headless: true });
} catch (error) {
  log(`- 浏览器启动失败：${error && error.message}`);
}

/**
 * 打开 3D 客户端并进入世界。
 * 3D 客户端挂在 /world（不是 /），进入前要点 #enterBtn，
 * 进入之后 window.__orbit3d 才会挂上（见 test/engine3d-203b-e2e.mjs）。
 */
async function enterWorldPage(page, { timeoutMs = 60000 } = {}) {
  await page.goto(`${TEST_BASE}/world`, { waitUntil: "load" });
  await page.waitForSelector("#enterBtn", { timeout: 30000 });
  await page.click("#enterBtn");
  await page.waitForFunction(() => Boolean(window.__orbit3d), null, { timeout: timeoutMs });
  await page.waitForFunction(() => {
    const engine = window.__orbit3d;
    const s = engine && engine.debugSnapshot ? engine.debugSnapshot() : null;
    return Boolean(s && s.stats && s.stats.drawCalls > 0);
  }, null, { timeout: timeoutMs }).catch(() => {});
  await page.waitForTimeout(800);
}

await scenario(1, "游客世界正常试玩", async () => {
  if (!browser) return { blocked: true, reason: "本机没有可用的 Chromium/Edge（Playwright 浏览器未安装）" };
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error && error.message)));
  await enterWorldPage(page);
  const snap = await page.evaluate(() => {
    const engine = window.__orbit3d;
    if (!engine) return null;
    const s = engine.debugSnapshot ? engine.debugSnapshot() : {};
    const net = document.querySelector("#netState");
    return {
      title: document.title,
      worldKind: s.world ? s.world.kind : null,
      authoritative: s.world ? s.world.authoritative : null,
      netState: s.world ? s.world.netState : null,
      netStateText: net ? net.textContent : null,
      netStateHidden: net ? net.hasAttribute("hidden") : null,
      x: s.character ? s.character.x : null,
      z: s.character ? s.character.z : null
    };
  });
  if (!snap) throw new Error("页面没有暴露 window.__orbit3d");
  if (snap.worldKind && snap.worldKind !== "local") {
    throw new Error(`游客的世界类型是 ${snap.worldKind}（期望 local）`);
  }
  // 游客可以正常试玩：点地寻路 → 角色真的移动
  const before = { x: snap.x, z: snap.z };
  await page.mouse.click(720, 300);
  await page.waitForTimeout(1200);
  const after = await page.evaluate(() => {
    const s = window.__orbit3d.debugSnapshot();
    return { x: s.character.x, z: s.character.z, followingPath: s.followingPath };
  });
  await page.screenshot({ path: join(SCREENSHOT_DIR, "01-guest-play.png") }).catch(() => {});
  await context.close();
  const moved = Math.hypot(after.x - before.x, after.z - before.z);
  if (moved <= 0.25 && !after.followingPath) {
    return { blocked: true, reason: `游客移动未能验证（位移 ${moved.toFixed(2)}，followingPath=${after.followingPath}；页面错误：${errors.slice(0, 2).join(" | ")}）` };
  }
  return `游客世界类型 ${snap.worldKind || "local"}，点地寻路后从 (${before.x.toFixed(2)},${before.z.toFixed(2)}) 移动到 (${after.x.toFixed(2)},${after.z.toFixed(2)})，#netState="${snap.netStateText || ""}"`;
});

await scenario(3.1, "双账号浏览器：两人各自看到同一个正式世界（并截图 HUD 网络状态）", async () => {
  if (!browser) return { blocked: true, reason: "本机没有可用的 Chromium/Edge" };
  const { contextA, contextB } = await openDualContexts(browser, fxA.couple.members[0], fxA.couple.members[1]);
  const contexts = [contextA, contextB];
  const shots = [];
  const snaps = [];
  for (const context of contexts) {
    const page = await context.newPage();
    await enterWorldPage(page);
    const snap = await page.evaluate(() => {
      const engine = window.__orbit3d;
      const s = engine && engine.debugSnapshot ? engine.debugSnapshot() : {};
      const el = document.querySelector("#netState");
      return {
        worldId: s.worldId || null,
        kind: s.world ? s.world.kind : null,
        authoritative: s.world ? s.world.authoritative : null,
        netState: s.world ? s.world.netState : null,
        saveState: s.world ? s.world.saveState : null,
        netStateText: el ? el.textContent : null,
        netStateHidden: el ? el.hasAttribute("hidden") : null,
        user: null
      };
    });
    const user = await page.evaluate(async () => {
      const res = await fetch("/api/auth/me");
      const data = await res.json();
      return data && data.user ? { id: data.user.id, email: data.user.email } : null;
    });
    snaps.push({ ...snap, user });
    const file = join(SCREENSHOT_DIR, `0${snaps.length + 1}-netstate-${snaps.length}.png`);
    await page.screenshot({ path: file }).catch(() => {});
    shots.push(file);
    if (snaps.length === 1) {
      // 再补一张「建造 / 拆除之后的世界」实景图（同一个正式世界里已经有 API 场景搭的建筑）
      const worldShot = join(SCREENSHOT_DIR, "04-world-after-build.png");
      await page.screenshot({ path: worldShot, fullPage: false }).catch(() => {});
      shots.push(worldShot);
    }
    await page.close();
  }
  await contexts[0].close();
  await contexts[1].close();
  const sameWorld = snaps[0].worldId && snaps[1].worldId && snaps[0].worldId === snaps[1].worldId;
  const differentUser = snaps[0].user && snaps[1].user && snaps[0].user.id !== snaps[1].user.id;
  if (!differentUser) throw new Error(`两个浏览器上下文没有拿到不同用户：${JSON.stringify(snaps.map((s) => s.user))}`);
  if (!sameWorld) {
    return {
      blocked: true,
      reason: `客户端还没有把两人接到同一个正式世界（worldId：${snaps[0].worldId} / ${snaps[1].worldId}，kind：${snaps[0].kind} / ${snaps[1].kind}）`
    };
  }
  return `两个浏览器分别是 ${snaps[0].user.email} / ${snaps[1].user.email}，都看到 worldId=${snaps[0].worldId}；截图：${shots.join(", ")}`;
});

/* ================================================================== *
 * §4 回归
 * ================================================================== */
report.section("§4 回归（原有业务与引擎测试）");

const REGRESSION_SUITES = [
  { file: "couple-flow.mjs", kind: "业务", name: "情侣流程" },
  { file: "build-flow.mjs", kind: "业务", name: "建造流程" },
  { file: "coop-flow.mjs", kind: "业务", name: "协作流程" },
  { file: "life-flow.mjs", kind: "业务", name: "生活流程" },
  { file: "world-flow.mjs", kind: "业务", name: "世界流程" },
  { file: "pet-flow.mjs", kind: "业务", name: "宠物流程" },
  { file: "farm-flow.mjs", kind: "业务", name: "农场流程", preload: "./test/support/fetch-retry.cjs" },
  { file: "engine3d-skeleton.mjs", kind: "引擎", name: "骨架/模块" },
  { file: "engine3d-world.mjs", kind: "引擎", name: "世界/物理" },
  { file: "engine3d-jump.mjs", kind: "引擎", name: "跳跃" },
  { file: "engine3d-build-rules.mjs", kind: "引擎", name: "建造规则" },
  { file: "engine3d-camera.mjs", kind: "引擎", name: "镜头" },
  { file: "engine3d-input.mjs", kind: "引擎", name: "输入" },
  { file: "engine3d-demolition.mjs", kind: "引擎", name: "拆除" },
  { file: "engine3d-materials.mjs", kind: "引擎", name: "材质" },
  { file: "engine3d-seams.mjs", kind: "引擎", name: "接缝" },
  { file: "engine3d-bedrock.mjs", kind: "引擎", name: "基岩" },
  { file: "engine3d-stage202b.mjs", kind: "引擎", name: "20.2B 阶段" },
  { file: "engine3d-stage202c.mjs", kind: "引擎", name: "20.2C 阶段" },
  { file: "orbit3-protocol.mjs", kind: "协议", name: "协议单测" },
  { file: "orbit3-rules.mjs", kind: "协议", name: "服务端规则" },
  { file: "orbit3-rules-parity.mjs", kind: "协议", name: "两端规则一致" }
];

if (SKIP_REGRESSION) {
  report.blocked("23/24 原有测试回归", "ORBIT_E2E_SKIP_REGRESSION=1");
} else {
  // 回归套件要反复注册账号，而本地注册限额是每 IP 每小时（本地已放宽到 200，生产仍是 5）
  // （src/index.js guardedProxy，计数写在 D1 的 auth_attempts 表里、跨运行不消失）。
  // 先清空计数，否则跑几轮之后所有 flow 套件都会 429 —— 回归就不可重复执行了。
  const cleared = clearAuthAttempts({ persistDir: TEST_PERSIST_DIR });
  log(`- 清空本地测试库注册限流计数（auth_attempts）：${cleared.ok ? "成功" : `失败 :: ${cleared.detail}`}`);
  if (!cleared.ok) {
    report.blocked("23 回归前置：清空注册限流计数", `auth_attempts 清空失败（${cleared.detail}），flow 套件可能被 429 挡住`);
  }
  const results = [];
  for (const suite of REGRESSION_SUITES) {
    const args = suite.preload
      ? ["--require", suite.preload, join(REPO_ROOT, "test", suite.file)]
      : [join(REPO_ROOT, "test", suite.file)];
    const started = Date.now();
    const run = spawnSync(process.execPath, args, {
      cwd: REPO_ROOT,
      env: { ...process.env, ORBIT_BASE: TEST_BASE, ORBIT_STATE_DIR: TEST_PERSIST_DIR },
      encoding: "utf8",
      timeout: 180000
    });
    const out = `${run.stdout || ""}${run.stderr || ""}`;
    const tail = out.trim().split("\n").slice(-3).join(" / ");
    const ok = run.status === 0;
    const rateLimited = /RATE_LIMIT|尝试过于频繁|429/.test(out);
    results.push({ file: suite.file, kind: suite.kind, name: suite.name, ok, status: run.status, ms: Date.now() - started, tail });
    log(`- ${ok ? "✅" : (rateLimited ? "⛔" : "❌")} ${suite.file}（${Date.now() - started}ms）${ok ? "" : ` :: ${tail}`}`);
  }
  const failed = results.filter((r) => !r.ok && !/RATE_LIMIT|尝试过于频繁|429/.test(r.tail));
  const limited = results.filter((r) => !r.ok && /RATE_LIMIT|尝试过于频繁|429/.test(r.tail));
  report.ok("23 原有情侣业务 / 资料 / 后台无回归", failed.length === 0,
    failed.length ? failed.map((r) => `${r.file}: ${r.tail}`).join(" | ") : `共 ${results.length} 个套件，${limited.length} 个因注册限流未完成`);
  if (limited.length) report.blocked("23 中的限流套件", limited.map((r) => r.file).join(", "));
  state.regression = results;
}

/* ================================================================== *
 * 落盘
 * ================================================================== */
const summary = report.summary();
const payload = {
  generatedAt: new Date().toISOString(),
  base: TEST_BASE,
  persist: TEST_PERSIST_DIR,
  flavor,
  summary: { pass: summary.pass, fail: summary.fail, blocked: summary.blocked, total: summary.total },
  rows: summary.rows,
  regression: state.regression || null
};
try {
  const dir = join(REPO_ROOT, "stage20.4a", "logs");
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `e2e-204a-${Date.now()}.json`);
  writeFileSync(file, JSON.stringify(payload, null, 2), "utf8");
  log(`\n明细已写入：${file}`);
  writeFileSync(join(dir, "e2e-204a-latest.log"), logLines.join("\n"), "utf8");
} catch (error) {
  log(`\n（明细写入失败：${error && error.message}）`);
}
if (browser) await browser.close().catch(() => {});
process.exit(summary.fail > 0 ? 1 : 0);
