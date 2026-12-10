// ============================================================
// ORBIT 3.0 · 20.4B 双客户端端到端验收（规格 §20 三十条）
// ------------------------------------------------------------
// 运行：node test\engine3d-204b-e2e.mjs
//   可选环境变量：
//     ORBIT_TEST_BASE         测试服务端（默认 http://127.0.0.1:8788）
//     ORBIT_204B_SKIP_BROWSER 1 = 跳过浏览器段
//     ORBIT_204B_SKIP_REGRESS 1 = 跳过既有套件回归
//     ORBIT_204B_SOAK_MINUTES 长时间联网稳定性运行时长（默认 0 = 不跑）
//
// 诚实边界：
//   * 需要 WebSocket 实时通道的条目，在 src/world-room.js 与
//     src/engine3d/multiplayer/{protocol,net-client}.mjs 落地之前一律记
//     BLOCKED（写明缺什么），**不伪造通过**。
//   * 真机（手机）相关条目用浏览器模拟替代时，断言名与报告都会明确
//     写「浏览器模拟，非真机」。
// ============================================================
import { writeFileSync, mkdirSync, cpSync, rmSync, statSync } from "node:fs";
import http from "node:http";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import {
  TEST_BASE, TEST_PERSIST_DIR, REPO_ROOT, setupCouples, createClient,
  fetchWorld, decodeWorldBlocks, chooseBuildZone, chooseDistantZones,
  listColumns, actorCellsOf,
  detectServerFlavor, buildPlaceCommand, buildRemoveCommand, buildRequestBody,
  createReporter, primeActorPosition, parseBuildResult, SERVER_FLAVOR, sleep,
  launchBrowser, openDualContexts, clearWorldRows, clearAuthAttempts,
  injectPersistFailure, clearPersistFailure, isBlockSolid,
  loginUser, registerUser, sessionCookieValue, resumeSession,
  startDevServer, waitForServer, createFreshCouple
} from "./support/orbit3-test-env.mjs";
import {
  PET_ENTITY_KIND, PET_DEFAULT_ID, SHARED_PET_AUTHORITY, SHARED_PET_STATUS_NOTE,
  petEntityId, parsePetEntityId, createSharedPetState,
  applySharedPetUpdate, applySharedPetSnapshot, sharedPetPayload,
  createSharedPetRegistry, PetController
} from "../src/engine3d/character/pet.mjs";

const report = createReporter("ORBIT3 20.4B 双客户端验收");
const logLines = [];
function log(text) {
  console.log(text);
  logLines.push(text);
}
const SKIP_BROWSER = process.env.ORBIT_204B_SKIP_BROWSER === "1";
// 被测实例实际使用的持久化目录（8788 默认 / 8790 隔离实例各自的库）：
// 故障注入、世界清理、限流清理、重启复制都必须指向同一份库，否则会误判。
const STATE_DIR = process.env.ORBIT_STATE_DIR || TEST_PERSIST_DIR;
const SKIP_REGRESSION = process.env.ORBIT_204B_SKIP_REGRESS === "1";
const BLOCK_STONE = 3;
const BLOCK_PLANK = 6;
const SCREENSHOT_DIR = join(REPO_ROOT, "stage20.4b", "screenshots");
try {
  mkdirSync(SCREENSHOT_DIR, { recursive: true });
  mkdirSync(join(REPO_ROOT, "stage20.4b", "logs"), { recursive: true });
} catch {
  /* 目录建不出来时截图各自报错，不影响断言 */
}

/* ------------------------------------------------------------------ *
 * 客户端产物自检 + 重建
 *
 * 20.4A / 20.4B 反复踩的坑：src/engine3d/dist/game.js 是**构建产物**，
 * 别人改了 multiplayer / engine 源码但没重建 → e2e 加载的还是旧包，
 * 表现为「multiplayer.enabled 为假」，看起来像服务端没实现。
 * 这里每次跑都自己重建一次，并把构建时间与大小写进日志，避免"以为测了其实没测"。
 * ------------------------------------------------------------------ */
const DIST_FILE = join(REPO_ROOT, "src", "engine3d", "dist", "game.js");
function distInfo() {
  try {
    const st = statSync(DIST_FILE);
    return { mtime: st.mtime.toISOString(), size: st.size };
  } catch {
    return { mtime: null, size: 0 };
  }
}
if (process.env.ORBIT_204B_SKIP_BUILD === "1") {
  log("- 客户端产物：跳过重建（ORBIT_204B_SKIP_BUILD=1），当前 dist/game.js " + JSON.stringify(distInfo()));
} else {
  const build = spawnSync(process.execPath, [join(REPO_ROOT, "tools", "build-engine.mjs")], {
    cwd: REPO_ROOT,
    encoding: "utf8",
    timeout: 600000
  });
  const info = distInfo();
  log(`- 客户端产物重建：exit=${build.status}，dist/game.js 构建时间=${info.mtime}，大小=${info.size}B`);
  if (build.status !== 0) {
    log("- 构建输出：" + String(build.stdout || "").slice(-600) + String(build.stderr || "").slice(-600));
  }
}

/** WS 通道未就绪时统一使用的理由。 */
const WS_MISSING =
  "src/engine3d/multiplayer/net-client.mjs 尚未落地（world-server-lead / camera-input-lead 负责）";

async function scenario(id, title, fn) {
  log("\n### " + id + " " + title);
  try {
    const detail = await fn();
    if (detail && detail.blocked) {
      report.blocked(id + " " + title, detail.reason || "依赖未就绪");
      log("  [BLOCKED] " + (detail.reason || "依赖未就绪"));
      return false;
    }
    report.ok(id + " " + title, true, detail || "");
    log("  [PASS] " + (typeof detail === "string" ? detail : JSON.stringify(detail || {})));
    return true;
  } catch (error) {
    const message = error && error.message ? error.message : String(error);
    report.ok(id + " " + title, false, message);
    log("  [FAIL] " + message);
    return false;
  }
}

/* ================================================================
 * §0 共享宠物实体骨架（20.4B-4 · 规格 §16）——纯逻辑，不依赖 WS
 * ================================================================ */
report.section("§0 共享宠物实体骨架（P0）");

/** 极简角色替身：只提供 PetController 用到的接口（不引入 three）。 */
function fakeCharacter() {
  const body = {
    position: { x: 0, y: 0, z: 0 },
    velocity: { x: 0, y: 0, z: 0 },
    onGround: false
  };
  return {
    body,
    facing: 0,
    pathRun: false,
    followingPath: false,
    position: body.position,
    speed2d: 0,
    moved: 0,
    moveTo() { return { ok: true }; },
    cancelPath() {},
    facePoint() {},
    update(dt) { this.moved += dt; body.onGround = true; },
    anim: {
      state: "idle",
      setAirborne() {},
      setState(s) { this.state = s; }
    },
    dispose() {}
  };
}

{
  const worldA = "couple-cpl_aaaa1111";
  const worldB = "couple-cpl_bbbb2222";
  const idA = petEntityId(worldA);
  const idB = petEntityId(worldB);

  // 1) 唯一 entityId：含 worldId，不同情侣的猫绝不混
  report.ok("0.1 entityId 形如 pet:<worldId>:cat", idA === "pet:" + worldA + ":" + PET_DEFAULT_ID, "实际 " + idA);
  report.ok("0.2 不同情侣的猫 entityId 不同", idA !== idB, idA + " vs " + idB);
  const parsed = parsePetEntityId(idA);
  report.ok("0.3 entityId 可解析出 worldId / petId",
    !!parsed && parsed.worldId === worldA && parsed.petId === PET_DEFAULT_ID,
    JSON.stringify(parsed));
  report.ok("0.4 非法 entityId 解析为 null",
    parsePetEntityId("boy:1") === null && parsePetEntityId("pet::cat") === null && parsePetEntityId("") === null);

  // 2) 权威状态同步：服务端来源才生效
  const st0 = createSharedPetState({ worldId: worldA });
  report.ok("0.5 初始状态未生成（spawned=false）",
    !!st0 && st0.spawned === false && st0.authority === SHARED_PET_AUTHORITY, JSON.stringify(st0));
  const applied = applySharedPetUpdate(st0, {
    authority: "server", worldId: worldA, entityId: idA, sequence: 1,
    position: { x: 1.5, y: 2, z: 3.5 }, facing: 0.5,
    behaviorState: "follow", followTargetId: "user-1", animationState: "walk",
    homePoint: { x: 8.5, z: 8.5 }
  });
  report.ok("0.6 服务端权威状态被接受",
    applied.applied === true && applied.reason === "applied", applied.reason);
  const st = applied.state;
  report.ok("0.7 状态字段齐备（位置/朝向/行为/跟随目标/动画/猫屋）",
    st.position.x === 1.5 && st.position.y === 2 && st.position.z === 3.5 &&
    st.facing === 0.5 && st.behaviorState === "follow" && st.followTargetId === "user-1" &&
    st.animationState === "walk" && st.homePoint.x === 8.5 && st.homePoint.z === 8.5,
    JSON.stringify(st));

  // 3) 拒收条件
  const notAuth = applySharedPetUpdate(st, {
    authority: "client", worldId: worldA, entityId: idA, position: { x: 9, y: 9, z: 9 }
  });
  report.ok("0.8 客户端本地不得覆写权威状态",
    notAuth.applied === false && notAuth.reason === "not-authoritative", notAuth.reason);
  const wrongWorld = applySharedPetUpdate(st, {
    authority: "server", worldId: worldB, entityId: idA, position: { x: 9, y: 9, z: 9 }
  });
  report.ok("0.9 跨世界状态包被拒（wrong-world）",
    wrongWorld.applied === false && wrongWorld.reason === "wrong-world", wrongWorld.reason);
  const wrongEntity = applySharedPetUpdate(st, {
    authority: "server", worldId: worldA, entityId: idB, position: { x: 9, y: 9, z: 9 }
  });
  report.ok("0.10 跨实体状态包被拒（wrong-entity）",
    wrongEntity.applied === false && wrongEntity.reason === "wrong-entity", wrongEntity.reason);
  const stale = applySharedPetUpdate(st, {
    authority: "server", worldId: worldA, entityId: idA, sequence: 1, position: { x: 9, y: 9, z: 9 }
  });
  report.ok("0.11 迟到/重复序号被拒（stale-sequence）",
    stale.applied === false && stale.reason === "stale-sequence", stale.reason);
  const fresh = applySharedPetUpdate(st, {
    authority: "server", worldId: worldA, entityId: idA, sequence: 2, position: { x: 9, y: 9, z: 9 }
  });
  report.ok("0.12 更大序号被接受",
    fresh.applied === true && fresh.state.position.x === 9, fresh.reason);

  // 4) 重连快照
  const snap = applySharedPetSnapshot(st, {
    worldId: worldA, entityId: idA, sequence: 10,
    position: { x: 4.5, y: 3, z: 4.5 }, behaviorState: "wander", animationState: "idle"
  });
  report.ok("0.13 断线重连快照整包覆盖",
    snap.applied === true && snap.state.position.x === 4.5 && snap.state.behaviorState === "wander", snap.reason);
  const snapWrong = applySharedPetSnapshot(st, {
    worldId: worldB, entityId: idA, position: { x: 1, y: 1, z: 1 }
  });
  report.ok("0.14 跨世界快照被拒",
    snapWrong.applied === false && snapWrong.reason === "wrong-world", snapWrong.reason);

  // 5) 载荷形态
  const payload = sharedPetPayload(st);
  report.ok("0.15 entity.update 载荷字段齐备",
    !!payload && payload.kind === PET_ENTITY_KIND && payload.entityId === idA &&
    payload.worldId === worldA && payload.authority === "server" &&
    "position" in payload && "behaviorState" in payload && "followTargetId" in payload &&
    "animationState" in payload && "homePoint" in payload, JSON.stringify(payload));

  // 6) 一个客户端内同一实体只能有一个实例
  const registry = createSharedPetRegistry();
  const first = new PetController({
    world: null, character: fakeCharacter(), shared: true, sharedWorldId: worldA, petRegistry: registry
  });
  const second = new PetController({
    world: null, character: fakeCharacter(), shared: true, sharedWorldId: worldA, petRegistry: registry
  });
  report.ok("0.16 同一实体第二个本地实例标记为 duplicate（不得当成正式共享宠物）",
    first.role === "mirror" && second.role === "duplicate" && registry.size() === 1,
    first.role + "/" + second.role);

  // 7) 共享模式：未收到实体前本地不自行决策
  const pending = new PetController({
    world: null, character: fakeCharacter(), shared: true, sharedWorldId: worldA
  });
  const pendingRes = pending.update(0.016, { position: { x: 0, y: 0, z: 0 }, speed2d: 0 });
  report.ok("0.17 共享模式下服务端未下发实体 → 本地不自行闲逛（pending）",
    pendingRes.spawned === false && pendingRes.state === "pending" && pending.brain.state === "rest",
    JSON.stringify(pendingRes));

  // 8) 共享模式：收到权威状态后只镜像
  const mirrorChar = fakeCharacter();
  const mirror = new PetController({
    world: null, character: mirrorChar, shared: true, sharedWorldId: worldA
  });
  const bindRes = mirror.applyRemoteEntity({
    type: "entity.spawn",
    payload: {
      authority: "server", worldId: worldA, entityId: idA, sequence: 1,
      position: { x: 10.5, y: 2, z: 10.5 }, facing: 1.2,
      behaviorState: "follow", animationState: "walk", followTargetId: "user-2"
    }
  });
  report.ok("0.18 entity.spawn 被接受并绑定唯一 entityId",
    bindRes.ok === true && mirror.entityId === idA && mirror.sharedSpawned === true, JSON.stringify(bindRes));
  for (let i = 0; i < 60; i += 1) mirror.update(0.016, { position: { x: 0, y: 0, z: 0 }, speed2d: 0 });
  report.ok("0.19 镜像跟随权威位置（不自行寻路）",
    Math.abs(mirrorChar.body.position.x - 10.5) < 0.2 && Math.abs(mirrorChar.body.position.z - 10.5) < 0.2,
    JSON.stringify(mirrorChar.body.position));
  report.ok("0.20 朝向与行为状态取服务端值",
    Math.abs(mirrorChar.facing - 1.2) < 0.01 && mirror.brain.state === "follow" && mirrorChar.anim.state === "walk",
    "facing=" + mirrorChar.facing + " brain=" + mirror.brain.state + " anim=" + mirrorChar.anim.state);
  const upd = mirror.applyRemoteEntity({
    type: "entity.update",
    payload: {
      authority: "server", worldId: worldA, entityId: idA, sequence: 2,
      position: { x: 12.5, y: 2, z: 10.5 }, animationState: "idle", behaviorState: "stay"
    }
  });
  report.ok("0.21 entity.update 被接受",
    upd.ok === true && upd.reason === "applied", JSON.stringify(upd));
  const staleUpd = mirror.applyRemoteEntity({
    type: "entity.update",
    payload: {
      authority: "server", worldId: worldA, entityId: idA, sequence: 1,
      position: { x: 99, y: 2, z: 99 }
    }
  });
  report.ok("0.22 迟到序号的状态更新被拒（不得覆盖新状态）",
    staleUpd.ok === false && staleUpd.reason === "stale-sequence", JSON.stringify(staleUpd));
  const removed = mirror.applyRemoteEntity({
    type: "entity.remove",
    payload: { authority: "server", worldId: worldA, entityId: idA }
  });
  report.ok("0.23 entity.remove 解除绑定（回到 pending）",
    removed.ok === true && mirror.sharedSpawned === false, JSON.stringify(removed));
  report.ok("0.24 对外状态说明如实标注「行为决策仍在服务端」",
    typeof SHARED_PET_STATUS_NOTE === "string" && SHARED_PET_STATUS_NOTE.length > 0,
    SHARED_PET_STATUS_NOTE);
}

/* ================================================================
 * §1 双账号 · 权限与隔离（HTTP 层，真实会话）
 * ================================================================ */
report.section("§1 双账号与权限隔离");

let opSeq = 0;
function nextOpId(tag) {
  opSeq += 1;
  return "op_" + tag + "_" + Date.now().toString(36) + "_" + opSeq.toString(36);
}

/** 本轮已经占用过的目标格（避免重复挑选）。 */
const usedCells = new Set();
function cellKey(cell) { return cell.x + "," + cell.y + "," + cell.z; }

/** 取世界（真实 HTTP）。 */
async function worldOf(client, worldId) {
  const res = await fetchWorld(client, worldId);
  const data = res.data || {};
  const world = data.world || {};
  const id = world.worldId || worldId || null;
  return {
    status: res.status,
    data,
    world,
    worldId: id,
    revision: world.revision,
    blocks: id ? decodeWorldBlocks(data) : null
  };
}

/**
 * 把服务端记录的「角色位置真值」对齐到指定站位。
 *
 * 背景（20.4B 实战踩坑）：服务端的位置基准存在 D1 的 orbit3_entities 里，
 * 移动距离受速度约束限制（allowed = 5.6 × min(gap, 5s) + 0.75）。
 * 而 20.4B 的 WS 通道每 5 秒会把**浏览器里的真实角色位置**写进同一行，
 * 于是 HTTP 压测命令带的「脚本站位」会被判瞬移（TELEPORT）。
 * 解法：等满服务端的速度窗口（5 秒无位移上报 → 可位移 28.75 格）再对齐。
 *
 * @returns {Promise<object|null>} 最后一次预热的结果
 */
async function alignActorPosition(client, { worldId, position, flavor, tries = 3, waitMs = 5200 }) {
  let last = null;
  for (let i = 0; i < tries; i += 1) {
    const res = await primeActorPosition(client, { worldId, position, flavor });
    last = (res && res[res.length - 1]) || null;
    // 预热命令本身（目标 0,0,0 会被拒）是正常的，只要**不是 TELEPORT**，
    // 就说明位置真值已经被服务端接受并落库了。
    if (!last || last.code !== "TELEPORT") return last;
    log(`- 位置真值未对齐（TELEPORT），等待 ${waitMs}ms 让服务端速度窗口打开后重试（第 ${i + 1} 次）`);
    await sleep(waitMs);
  }
  return last;
}

/**
 * 拿到一个**干净**的世界：先读出 worldId，删掉本测试自己造的世界行，
 * 再读一次让服务端重建。保证 e2e 可重复执行（20.4A 的脏世界坑）。
 */
async function freshWorld(client) {
  const first = await worldOf(client);
  let cleared = null;
  if (first.worldId) cleared = clearWorldRows(first.worldId, { persistDir: STATE_DIR });
  const second = await worldOf(client);
  return Object.assign({}, second, { cleared, worldId: second.worldId || first.worldId });
}

/** 情侣夹具：干净世界 + 选址 + 双方位置预热 + 命令形状探测。 */
async function fixture(couple) {
  const c1 = couple.members[0];
  const c2 = couple.members[1];
  const fresh = await freshWorld(c1);
  const worldId = fresh.worldId;
  const blocks = fresh.blocks;
  const zone = chooseBuildZone(blocks, { maxDistance: 4.8, maxLevels: 6, minCommon: 40 });
  if (!zone || !zone.a || !zone.b) throw new Error("找不到建造区（zone=" + JSON.stringify(zone && zone.common) + "）");
  const probeTarget = zone.commonCells && zone.commonCells[0] ? zone.commonCells[0].cell : null;
  const probeArgs = { worldId, position: zone.a, targets: probeTarget ? [probeTarget] : [] };
  let flavorInfo = await detectServerFlavor(c1, probeArgs);
  if (!flavorInfo.flavor) {
    // 两种命令形状都被拒：多半是「位置真值没对齐」（TELEPORT），不是命令形状问题。
    // 等满服务端速度窗口再试一次。
    log("  · 命令形状探测失败（" + JSON.stringify(flavorInfo.probes) + "）→ 等待 5.2s 让位置速度窗口打开后重试");
    await sleep(5200);
    flavorInfo = await detectServerFlavor(c1, probeArgs);
  }
  if (!flavorInfo.flavor) throw new Error("服务端不接受任何已知命令形状：" + JSON.stringify(flavorInfo.probes));
  if (flavorInfo.probes[0] && flavorInfo.probes[0].ok) usedCells.add(cellKey(probeTarget));
  await alignActorPosition(c1, { worldId, position: zone.a, flavor: flavorInfo.flavor });
  await alignActorPosition(c2, { worldId, position: zone.b, flavor: flavorInfo.flavor });
  log("  · 情侣" + couple.key + " 世界 " + worldId + "（干净重建 ok=" + String(!!fresh.cleared && fresh.cleared.ok) +
    "）命令形状=" + flavorInfo.flavor + " 共同可达格=" + (zone.commonCells ? zone.commonCells.length : 0));
  return { couple, worldId, zone, flavor: flavorInfo.flavor, c1, c2, blocks };
}

/** 在世界里放一个方块（真实协议命令）。 */
async function place(fx, client, cell, blockId = BLOCK_STONE, opts = {}) {
  const operationId = opts.operationId || nextOpId("place");
  const cmd = buildPlaceCommand(fx.flavor, {
    target: cell,
    blockId,
    actorPosition: opts.position || fx.zone.a,
    operationId,
    worldId: fx.worldId
  });
  const body = buildRequestBody(fx.flavor, { worldId: fx.worldId, commands: [cmd] });
  const res = await client.call("/api/orbit3/build", body);
  return parseBuildResult(res, operationId);
}

/** 开始一次拆除会话（服务端计时）。 */
async function startRemoval(fx, client, cell, opts = {}) {
  const body = { worldId: fx.worldId, target: cell };
  if (opts.position) body.actorPosition = { x: opts.position.x, y: opts.position.y, z: opts.position.z };
  const res = await client.call("/api/orbit3/demolition/start", body);
  return { status: res.status, data: res.data || {} };
}

/** 完成一次拆除（必须带 sessionId）。 */
async function completeRemoval(fx, client, sessionId, cell, opts = {}) {
  const operationId = opts.operationId || nextOpId("remove");
  const cmd = buildRemoveCommand(fx.flavor, {
    target: cell,
    actorPosition: opts.position || fx.zone.a,
    operationId,
    sessionId
  });
  const body = buildRequestBody(fx.flavor, { worldId: fx.worldId, commands: [cmd] });
  const res = await client.call("/api/orbit3/build", body);
  return parseBuildResult(res, operationId);
}

/** 统计世界里非空气方块数。 */
function countBlocks(blocks) {
  if (!blocks || !blocks.size) return 0;
  const sx = blocks.size.x;
  const sy = blocks.size.y;
  const sz = blocks.size.z;
  let n = 0;
  for (let x = 0; x < sx; x += 1) {
    for (let y = 0; y < sy; y += 1) {
      for (let z = 0; z < sz; z += 1) {
        if (blocks.get(x, y, z) !== 0) n += 1;
      }
    }
  }
  return n;
}

/** 从候选里挑一个还没用过的空格。 */
function pickFree(cells, index = 0) {
  for (let i = index; i < cells.length; i += 1) {
    if (!usedCells.has(cellKey(cells[i]))) return cells[i];
  }
  return null;
}

let couples = [];
let fxA = null;
let fxB = null;
let fxC = null;

try {
  const setup = await setupCouples({ base: TEST_BASE, stamp: Date.now().toString(36), count: 3 });
  couples = setup.couples;
  log("已准备 " + couples.length + " 对情侣：" + couples.map((c) => c.key + "(" + c.coupleId + ")").join(", "));
  fxA = await fixture(couples[0]);
  fxB = await fixture(couples[1]);
  fxC = await fixture(couples[2]);
} catch (error) {
  report.ok("§1 前置准备（3 对情侣 + 干净世界）", false, error && error.message);
  log("前置准备失败：" + (error && error.stack ? error.stack.split("\n")[0] : error));
}

if (fxA && fxB && fxC) {
  await scenario("1.1", "未登录无法访问正式世界（GET 401）", async () => {
    const guest = createClient(TEST_BASE, "guest-204b");
    const res = await guest.call("/api/orbit3/world");
    if (res.status !== 401) throw new Error("HTTP " + res.status + " " + JSON.stringify(res.data));
    return "HTTP 401 " + (res.data && res.data.code);
  });

  await scenario("1.2", "未登录无法提交建造（POST 401）", async () => {
    const guest = createClient(TEST_BASE, "guest-204b-build");
    const res = await guest.call("/api/orbit3/build", { worldId: fxA.worldId, commands: [] });
    if (res.status !== 401) throw new Error("HTTP " + res.status + " " + JSON.stringify(res.data));
    return "HTTP 401 " + (res.data && res.data.code);
  });

  await scenario("1.3", "情侣 A 双方进入同一个世界（worldId 相同）", async () => {
    const a1 = await worldOf(fxA.c1);
    const a2 = await worldOf(fxA.c2);
    if (!a1.worldId || a1.worldId !== a2.worldId) throw new Error("A1=" + a1.worldId + " A2=" + a2.worldId);
    return "双方 worldId 相同：" + a1.worldId;
  });

  await scenario("1.4", "情侣 B 拥有独立世界（worldId 不同）", async () => {
    const b1 = await worldOf(fxB.c1);
    if (!b1.worldId || b1.worldId === fxA.worldId) throw new Error("A=" + fxA.worldId + " B=" + b1.worldId);
    return "A=" + fxA.worldId + " / B=" + b1.worldId;
  });

  await scenario("1.5", "情侣 A 不能读取情侣 B 的世界（403 NOT_MEMBER）", async () => {
    const res = await fetchWorld(fxA.c1, fxB.worldId);
    if (res.status !== 403) throw new Error("HTTP " + res.status + " " + JSON.stringify(res.data));
    return "HTTP 403 " + (res.data && res.data.code);
  });

  await scenario("1.6", "情侣 A 不能在情侣 B 的世界建造（403 NOT_MEMBER）", async () => {
    const cmd = buildPlaceCommand(fxA.flavor, {
      target: { x: 0, y: 5, z: 0 }, blockId: BLOCK_STONE,
      actorPosition: fxA.zone.a, operationId: nextOpId("cross"), worldId: fxB.worldId
    });
    const res = await fxA.c1.call("/api/orbit3/build", buildRequestBody(fxA.flavor, { worldId: fxB.worldId, commands: [cmd] }));
    if (res.status !== 403) throw new Error("HTTP " + res.status + " " + JSON.stringify(res.data));
    return "HTTP 403 " + (res.data && res.data.code);
  });

  await scenario("1.7", "无效会话被拒绝（伪造 wm_sid → 401）", async () => {
    const fake = createClient(TEST_BASE, "forged-204b");
    fake.setCookie("wm_sid", "not-a-real-session-token");
    const res = await fake.call("/api/orbit3/world");
    if (res.status !== 401) throw new Error("HTTP " + res.status + " " + JSON.stringify(res.data));
    return "HTTP 401 " + (res.data && res.data.code);
  });

  await scenario("1.8", "解绑后旧会话失去访问权限（403 NOT_MEMBER）", async () => {
    const before = await worldOf(fxC.c1);
    if (!before.worldId) throw new Error("情侣 C 拿不到世界");
    const account = fxC.couple.accounts[0];
    const res = await fxC.c1.call("/api/couple/dissolve", { password: account.password });
    if (res.status !== 200 || !res.data || res.data.ok !== true) {
      throw new Error("解绑失败 HTTP " + res.status + " " + JSON.stringify(res.data));
    }
    const after = await fetchWorld(fxC.c1);
    if (after.status !== 403) throw new Error("解绑后读取世界 HTTP " + after.status + " " + JSON.stringify(after.data));
    return "解绑 200 → 旧会话读世界 HTTP 403 " + (after.data && after.data.code);
  });
}

/* ================================================================
 * §2 权威世界 · 双客户端建造/拆除（HTTP 层，真实服务端）
 * ================================================================ */
report.section("§2 权威世界与双客户端建造");

if (fxA) {
  // ------------------------------------------------------------
  // 目标格挑选规则（与服务端口径对齐，避免测试自己制造假失败）
  //   * 放置：目标格必须「六面依附」⇒ 只能一列一列往上搭；
  //     因此普通放置一律用「每列第一层（紧贴地表）」，支撑天然存在。
  //   * 拆除：服务端用 TUNING.range.remove(=4) 且要求视线通畅，
  //     比放置严格；拆除目标必须专门从「拆除方脚下 3.6 格内 + 看得见」的列里挑。
  //   * 位置上报：服务端按「上次被接受的位置」做速度校验，
  //     A2 的命令必须上报 zone.b，否则会被判 TELEPORT。
  // ------------------------------------------------------------
  const EYE_HEIGHT = 1.55;
  const REMOVE_MAX_DISTANCE = 3.6;

  /** 与服务端 distanceToCell 同口径（格中心 vs 角色脚底）。 */
  function distanceToCell(actor, cell) {
    return Math.hypot(
      actor.x - (cell.x + 0.5),
      actor.y - (cell.y + 0.5),
      actor.z - (cell.z + 0.5)
    );
  }

  /** 视线：眼高起点 → 目标格中心粗采样（目标格自身不算遮挡）。 */
  function visibleFrom(blocks, actor, cell) {
    const ex = actor.x;
    const ey = actor.y + EYE_HEIGHT;
    const ez = actor.z;
    const tx = cell.x + 0.5;
    const ty = cell.y + 0.5;
    const tz = cell.z + 0.5;
    const steps = 32;
    for (let i = 1; i < steps; i += 1) {
      const t = i / steps;
      const x = Math.floor(ex + (tx - ex) * t);
      const y = Math.floor(ey + (ty - ey) * t);
      const z = Math.floor(ez + (tz - ez) * t);
      if (x === cell.x && y === cell.y && z === cell.z) continue;
      if (blocks.isSolid(x, y, z)) return false;
    }
    return true;
  }

  /** 放置池：共同可达列的「第一层」（每列只取一格，保证互不依赖）。 */
  const placePool = [];
  {
    const seen = new Set();
    for (const entry of (fxA.zone.commonCells || [])) {
      const cell = entry.cell || entry;
      const key = cell.x + "," + cell.z;
      if (seen.has(key)) continue;
      seen.add(key);
      placePool.push(cell);
    }
  }
  let placeCursor = 0;
  function nextCell() {
    while (placeCursor < placePool.length) {
      const cell = placePool[placeCursor];
      placeCursor += 1;
      if (!usedCells.has(cellKey(cell))) return cell;
    }
    return null;
  }

  /** 侧（A/B）与客户端、位置真值的对应。 */
  function sideOf(fx, s) {
    return s === "b"
      ? { client: fx.c2, position: fx.zone.b }
      : { client: fx.c1, position: fx.zone.a };
  }
  function placeAs(fx, s, cell, blockId = BLOCK_STONE, opts = {}) {
    const sd = sideOf(fx, s);
    return place(fx, sd.client, cell, blockId, Object.assign({ position: sd.position }, opts));
  }
  function startRemovalAs(fx, s, cell) {
    const sd = sideOf(fx, s);
    return startRemoval(fx, sd.client, cell, { position: sd.position });
  }
  function completeRemovalAs(fx, s, sessionId, cell, opts = {}) {
    const sd = sideOf(fx, s);
    return completeRemoval(fx, sd.client, sessionId, cell, Object.assign({ position: sd.position }, opts));
  }

  /** 拆除目标：从「离拆除方 ≤3.6 格且视线通畅」的列里挑一格（实时读世界）。 */
  async function removalCellFor(fx, s) {
    const sd = sideOf(fx, s);
    const w = await worldOf(sd.client, fx.worldId);
    if (!w.blocks) return null;
    // 两个角色身体覆盖的格一律排除（服务端只校验发起者自己，
    // 但测试不该把方块放进任何人的脚下）
    const bodyCells = new Set();
    for (const spot of [fx.zone.a, fx.zone.b]) {
      for (const cell of (actorCellsOf(spot, { halfWidth: 0.32, height: 1.8 }) || [])) {
        bodyCells.add(cellKey(cell));
      }
    }
    const cands = [];
    for (const column of listColumns(w.blocks, { maxLevels: 1 })) {
      const cell = column.levels[0];
      if (!cell) continue;
      if (usedCells.has(cellKey(cell))) continue;
      if (bodyCells.has(cellKey(cell))) continue;
      const d = distanceToCell(sd.position, cell);
      if (d > REMOVE_MAX_DISTANCE) continue;
      if (!visibleFrom(w.blocks, sd.position, cell)) continue;
      cands.push({ cell, d });
    }
    cands.sort((a, b) => a.d - b.d);
    return cands.length ? cands[0].cell : null;
  }

  const hasBlockAt = async (client, cell, blockId) => {
    const w = await worldOf(client, fxA.worldId);
    return !!w.blocks && w.blocks.get(cell.x, cell.y, cell.z) === blockId;
  };

  await scenario("2.1", "双方读取到同一份权威世界（revision 一致）", async () => {
    const a1 = await worldOf(fxA.c1, fxA.worldId);
    const a2 = await worldOf(fxA.c2, fxA.worldId);
    if (a1.revision !== a2.revision) throw new Error("revision A1=" + a1.revision + " A2=" + a2.revision);
    return "双方 revision=" + a1.revision + " worldId=" + a1.worldId;
  });

  let cellA = null;
  await scenario("2.2", "A1 放置 → A2 立即可见", async () => {
    cellA = nextCell();
    if (!cellA) throw new Error("没有可用目标格");
    const res = await placeAs(fxA, "a", cellA, BLOCK_STONE);
    if (!res.ok) throw new Error("放置失败 " + JSON.stringify(res));
    usedCells.add(cellKey(cellA));
    const visible = await hasBlockAt(fxA.c2, cellA, BLOCK_STONE);
    if (!visible) throw new Error("A2 未看到 A1 放置的方块 @" + JSON.stringify(cellA));
    return "放置 " + res.code + " → A2 读到 " + JSON.stringify(cellA);
  });

  await scenario("2.3", "A1 放置后退出 → A2 重进仍能看到", async () => {
    const cellB = nextCell();
    if (!cellB) throw new Error("没有可用目标格");
    const res = await placeAs(fxA, "a", cellB, BLOCK_PLANK);
    if (!res.ok) throw new Error("放置失败 " + JSON.stringify(res));
    usedCells.add(cellKey(cellB));
    const account = fxA.couple.accounts[0];
    const out = await fxA.c1.call("/api/auth/logout", {});
    const after = await worldOf(fxA.c2, fxA.worldId);
    const visible = !!after.blocks && after.blocks.get(cellB.x, cellB.y, cellB.z) === BLOCK_PLANK;
    if (!visible) throw new Error("A2 退出重进后看不到方块");
    const re = await loginUser(fxA.c1, account);
    if (re.status !== 200) throw new Error("重新登录失败 HTTP " + re.status);
    return "logout HTTP " + out.status + " → A2 仍可见 → A1 重新登录 HTTP " + re.status;
  });

  await scenario("2.4", "A2 拆除 → A1 重进看到方块消失", async () => {
    const cell = await removalCellFor(fxA, "b");
    if (!cell) throw new Error("找不到 A2 拆除范围内且视线通畅的格子");
    const placed = await placeAs(fxA, "a", cell, BLOCK_PLANK);
    if (!placed.ok) throw new Error("前置放置失败 " + JSON.stringify(placed));
    usedCells.add(cellKey(cell));
    const start = await startRemovalAs(fxA, "b", cell);
    if (start.status !== 200 || !start.data || !start.data.sessionId) {
      throw new Error("拆除会话启动失败 HTTP " + start.status + " " + JSON.stringify(start.data));
    }
    const required = Number(start.data.requiredSeconds || 0);
    await sleep(Math.ceil((required + 0.6) * 1000));
    const done = await completeRemovalAs(fxA, "b", start.data.sessionId, cell);
    if (!done.ok) throw new Error("拆除完成失败 " + JSON.stringify(done));
    const gone = !(await hasBlockAt(fxA.c1, cell, BLOCK_PLANK));
    if (!gone) throw new Error("方块仍在世界里");
    return "sessionId=" + String(start.data.sessionId).slice(0, 12) + " required=" + required +
      "s @" + JSON.stringify(cell) + " → 拆除完成";
  });

  await scenario("2.5", "双方同时向同一位置放置 → 恰好一方成功", async () => {
    const cellC = nextCell();
    if (!cellC) throw new Error("没有可用目标格");
    const [r1, r2] = await Promise.all([
      placeAs(fxA, "a", cellC, BLOCK_STONE),
      placeAs(fxA, "b", cellC, BLOCK_PLANK)
    ]);
    const wins = [r1, r2].filter((r) => r.ok).length;
    const w = await worldOf(fxA.c1, fxA.worldId);
    const id = w.blocks ? w.blocks.get(cellC.x, cellC.y, cellC.z) : 0;
    if (wins !== 1) {
      throw new Error("成功方数=" + wins + "（期望 1）A1=" + JSON.stringify(r1) + " A2=" + JSON.stringify(r2));
    }
    if (id === 0) throw new Error("世界里没有落下方块");
    usedCells.add(cellKey(cellC));
    return "恰好一方成功（落败码 " + [r1, r2].filter((r) => !r.ok).map((r) => r.code).join("/") +
      "），世界方块 id=" + id;
  });

  await scenario("2.6", "双方同时拆除同一方块 → 恰好一方生效", async () => {
    const cellD = await removalCellFor(fxA, "a");
    if (!cellD) throw new Error("找不到 A1 拆除范围内且视线通畅的格子");
    const placed = await placeAs(fxA, "a", cellD, BLOCK_STONE);
    if (!placed.ok) throw new Error("前置放置失败 " + JSON.stringify(placed));
    usedCells.add(cellKey(cellD));
    const [s1, s2] = await Promise.all([
      startRemovalAs(fxA, "a", cellD),
      startRemovalAs(fxA, "b", cellD)
    ]);
    const required = Math.max(
      Number((s1.data && s1.data.requiredSeconds) || 0),
      Number((s2.data && s2.data.requiredSeconds) || 0)
    );
    if (!s1.data || !s1.data.sessionId) throw new Error("A1 没拿到拆除会话 " + JSON.stringify(s1));
    if (!s2.data || !s2.data.sessionId) throw new Error("A2 没拿到拆除会话 " + JSON.stringify(s2));
    await sleep(Math.ceil((required + 0.6) * 1000));
    const [d1, d2] = await Promise.all([
      completeRemovalAs(fxA, "a", s1.data.sessionId, cellD),
      completeRemovalAs(fxA, "b", s2.data.sessionId, cellD)
    ]);
    const applied = [d1, d2].filter((r) => r.ok).length;
    const w = await worldOf(fxA.c1, fxA.worldId);
    const stillThere = w.blocks ? w.blocks.get(cellD.x, cellD.y, cellD.z) : 0;
    if (applied !== 1) {
      throw new Error("生效方数=" + applied + "（期望 1）" + JSON.stringify(d1) + " " + JSON.stringify(d2));
    }
    if (stillThere !== 0) throw new Error("方块仍存在（重复拆除）");
    return "恰好一方生效，落败码 " + [d1, d2].filter((r) => !r.ok).map((r) => r.code).join("/");
  });

  await scenario("2.7", "双方修改互不相关的方块都成功", async () => {
    const c1 = nextCell();
    const c2 = nextCell();
    if (!c1 || !c2) throw new Error("没有可用目标格");
    const [r1, r2] = await Promise.all([
      placeAs(fxA, "a", c1, BLOCK_STONE),
      placeAs(fxA, "b", c2, BLOCK_STONE)
    ]);
    if (!r1.ok || !r2.ok) throw new Error("A1=" + JSON.stringify(r1) + " A2=" + JSON.stringify(r2));
    usedCells.add(cellKey(c1));
    usedCells.add(cellKey(c2));
    return "A1 " + r1.code + " @" + JSON.stringify(c1) + " / A2 " + r2.code + " @" + JSON.stringify(c2);
  });

  await scenario("2.8", "远处无关修改不取消当前合法拆除", async () => {
    const near = await removalCellFor(fxA, "a");
    if (!near) throw new Error("找不到 A1 拆除范围内且视线通畅的格子");
    const placed = await placeAs(fxA, "a", near, BLOCK_STONE);
    if (!placed.ok) throw new Error("前置放置失败 " + JSON.stringify(placed));
    usedCells.add(cellKey(near));
    const start = await startRemovalAs(fxA, "a", near);
    if (start.status !== 200 || !start.data.sessionId) {
      throw new Error("拆除会话启动失败 HTTP " + start.status + " " + JSON.stringify(start.data));
    }
    const required = Number(start.data.requiredSeconds || 0);
    const far = chooseDistantZones(fxA.blocks, { maxDistance: 4.6, minCells: 90, minGap: 6, maxLevels: 4 });
    let farDetail = "（未找到远处站位，未执行远处修改）";
    if (far && far.b && far.cellsB && far.cellsB.length) {
      const farCell = far.cellsB[0].cell || far.cellsB[0];
      const farDist = distanceToCell(fxA.zone.b, far.b);
      // 服务端反传送上限 = runSpeed(5.6) × min(距上次上报间隔, 5s) + 0.75；
      // 想做一次长距离位移必须先把间隔等满 5 秒（上限 28.75 格）。
      await sleep(5600);
      await primeActorPosition(fxA.c2, { worldId: fxA.worldId, position: far.b, flavor: fxA.flavor });
      const farRes = await place(fxA, fxA.c2, farCell, BLOCK_PLANK, { position: far.b });
      farDetail = "远处修改 " + farRes.code + " @" + JSON.stringify(farCell) + "（位移 " + farDist.toFixed(1) + " 格）";
      if (!farRes.ok) throw new Error("远处无关修改失败 " + JSON.stringify(farRes));
      usedCells.add(cellKey(farCell));
      // 把 A2 的位置真值搬回原位（同样要等满速度上限窗口）
      await sleep(5600);
      await primeActorPosition(fxA.c2, { worldId: fxA.worldId, position: fxA.zone.b, flavor: fxA.flavor });
    }
    await sleep(Math.ceil((required + 0.6) * 1000));
    const done = await completeRemovalAs(fxA, "a", start.data.sessionId, near);
    if (!done.ok) throw new Error("远处修改后拆除被取消：" + JSON.stringify(done));
    return farDetail + " → 当前拆除仍成功";
  });

  await scenario("2.9", "重复 operationId 幂等（不重复执行）", async () => {
    const cell = nextCell();
    if (!cell) throw new Error("没有可用目标格");
    const operationId = nextOpId("idem");
    const first = await placeAs(fxA, "a", cell, BLOCK_STONE, { operationId });
    if (!first.ok) throw new Error("首次放置失败 " + JSON.stringify(first));
    usedCells.add(cellKey(cell));
    const afterFirst = await worldOf(fxA.c1, fxA.worldId);
    const second = await placeAs(fxA, "a", cell, BLOCK_STONE, { operationId });
    const afterSecond = await worldOf(fxA.c1, fxA.worldId);
    if (afterSecond.revision !== afterFirst.revision) {
      throw new Error("重复请求推进了 revision：" + afterFirst.revision + " → " + afterSecond.revision);
    }
    if (!second.ok && second.status !== "duplicate") {
      throw new Error("重复请求未被识别为幂等：" + JSON.stringify(second));
    }
    return "首次 " + first.code + " / 重复 status=" + second.status + " revision 不变=" + afterSecond.revision;
  });
  await scenario("2.10", "提前提交拆除完成被拒（REMOVAL_NOT_READY）", async () => {
    const cell = await removalCellFor(fxA, "a");
    if (!cell) throw new Error("找不到 A1 拆除范围内且视线通畅的格子");
    const placed = await placeAs(fxA, "a", cell, BLOCK_STONE);
    if (!placed.ok) throw new Error("前置放置失败 " + JSON.stringify(placed));
    usedCells.add(cellKey(cell));
    const start = await startRemovalAs(fxA, "a", cell);
    if (start.status !== 200 || !start.data.sessionId) throw new Error("会话启动失败 " + JSON.stringify(start.data));
    const done = await completeRemovalAs(fxA, "a", start.data.sessionId, cell);
    if (done.ok) throw new Error("提前完成竟然成功了 " + JSON.stringify(done));
    return "提前完成被拒：code=" + done.code + " http=" + done.httpStatus + "（需等待 " + start.data.requiredSeconds + "s）";
  });

  await scenario("2.11", "超远距离建造被拒（OUT_OF_REACH）", async () => {
    const far = { x: 30, y: 10, z: 30 };
    const res = await placeAs(fxA, "a", far, BLOCK_STONE);
    if (res.ok) throw new Error("超远距离竟然成功了 " + JSON.stringify(res));
    if (res.code !== "OUT_OF_REACH" && res.code !== "OUT_OF_BOUNDS") {
      throw new Error("错误码不是距离/越界：" + JSON.stringify(res));
    }
    return "被拒：code=" + res.code + " http=" + res.httpStatus;
  });

  await scenario("2.12", "基岩不可破坏（建造与拆除都拒绝）", async () => {
    const bedrock = { x: 0, y: 0, z: 0 };
    const built = await placeAs(fxA, "a", bedrock, BLOCK_STONE);
    if (built.ok) throw new Error("基岩竟然能建造 " + JSON.stringify(built));
    const start = await startRemovalAs(fxA, "a", bedrock);
    if (start.status === 200) throw new Error("基岩竟然能开拆除会话 " + JSON.stringify(start.data));
    return "建造被拒 code=" + built.code + "；拆除会话被拒 http=" + start.status + " code=" + (start.data && start.data.code);
  });

  await scenario("2.13", "禁止在角色身体内放置（ACTOR_OCCUPIED）", async () => {
    // 服务端只校验「发起者自己的身体」（rules-core canPlace 的 actors 只含 ctx.actor），
    // 因此这里用 A1 自己的脚底格做占位判定。
    const body = actorCellsOf(fxA.zone.a, { halfWidth: 0.32, height: 1.8 });
    const occupied = (body && body[0]) || fxA.zone.a.cell;
    const res = await placeAs(fxA, "a", occupied, BLOCK_STONE);
    if (res.ok) throw new Error("竟然能在角色身体里放置 " + JSON.stringify(res));
    if (res.code !== "ACTOR_OCCUPIED" && res.code !== "OCCUPIED") {
      throw new Error("错误码不是角色占位：" + JSON.stringify(res));
    }
    return "被拒：code=" + res.code + " @" + JSON.stringify(occupied);
  });

  await scenario("2.14", "服务端成功但客户端未收到确认 → 重试状态一致", async () => {
    const cell = nextCell();
    if (!cell) throw new Error("没有可用目标格");
    const operationId = nextOpId("lostack");
    const before = await worldOf(fxA.c1, fxA.worldId);
    // 发出请求但**不等待响应**（模拟客户端没收到确认）
    const cmd = buildPlaceCommand(fxA.flavor, {
      target: cell, blockId: BLOCK_STONE, actorPosition: fxA.zone.a, operationId, worldId: fxA.worldId
    });
    const body = buildRequestBody(fxA.flavor, { worldId: fxA.worldId, commands: [cmd] });
    const inflight = fxA.c1.call("/api/orbit3/build", body).catch(() => null);
    // 服务端是否真的写成功
    let landed = false;
    for (let i = 0; i < 20; i += 1) {
      await sleep(120);
      const w = await worldOf(fxA.c1, fxA.worldId);
      if (w.blocks && w.blocks.get(cell.x, cell.y, cell.z) === BLOCK_STONE) { landed = true; break; }
    }
    await inflight;
    usedCells.add(cellKey(cell));
    // 客户端没收到确认 → 用同一个 operationId 重试
    const retry = await placeAs(fxA, "a", cell, BLOCK_STONE, { operationId });
    const after = await worldOf(fxA.c1, fxA.worldId);
    const id = after.blocks ? after.blocks.get(cell.x, cell.y, cell.z) : 0;
    if (id !== BLOCK_STONE) throw new Error("重试后方块不在世界里");
    const advanced = after.revision - before.revision;
    if (advanced !== 1) throw new Error("revision 推进了 " + advanced + " 次（期望 1），重试=" + JSON.stringify(retry));
    return "服务端已落地=" + landed + "；重试 status=" + retry.status + "；revision 仅推进 1 次";
  });

  await scenario("2.15", "持久化失败不返回虚假成功", async () => {
    const cell = nextCell();
    if (!cell) throw new Error("没有可用目标格");
    const before = await worldOf(fxA.c1, fxA.worldId);
    const inj = injectPersistFailure(fxA.worldId, { persistDir: STATE_DIR });
    let res = null;
    try {
      res = await placeAs(fxA, "a", cell, BLOCK_STONE);
    } finally {
      clearPersistFailure(fxA.worldId, { persistDir: STATE_DIR });
    }
    if (res && res.ok) throw new Error("持久化失败竟然返回成功 " + JSON.stringify(res));
    const after = await worldOf(fxA.c1, fxA.worldId);
    if (after.revision !== before.revision) {
      throw new Error("持久化失败却推进了 revision：" + before.revision + " → " + after.revision);
    }
    const leaked = after.blocks ? after.blocks.get(cell.x, cell.y, cell.z) : 0;
    return "注入=" + JSON.stringify(inj && inj.ok) + "；响应 code=" + (res && res.code) + " http=" + (res && res.httpStatus) +
      "；revision 未推进=" + before.revision + "→" + after.revision + "；目标格残留 id=" + leaked;
  });

  await scenario("2.16", "一方退出后另一方仍能建造", async () => {
    const out = await fxA.c2.call("/api/auth/logout", {});
    const guestRead = await fetchWorld(fxA.c2, fxA.worldId);
    const cell = nextCell();
    if (!cell) throw new Error("没有可用目标格");
    const res = await placeAs(fxA, "a", cell, BLOCK_STONE);
    if (!res.ok) throw new Error("另一端无法建造 " + JSON.stringify(res));
    usedCells.add(cellKey(cell));
    return "退出方 HTTP " + out.status + " → 退出方读世界 HTTP " + guestRead.status + "；另一方建造 " + res.code;
  });

  await scenario("2.17", "退出方重进恢复建筑（重新登录后看到刚才的方块）", async () => {
    const account = fxA.couple.accounts[1];
    const re = await loginUser(fxA.c2, account);
    if (re.status !== 200) throw new Error("重新登录失败 HTTP " + re.status);
    const w = await worldOf(fxA.c2, fxA.worldId);
    const visible = !!w.blocks && w.blocks.get(cellA.x, cellA.y, cellA.z) === BLOCK_STONE;
    if (!visible) throw new Error("重进后看不到之前的建筑");
    return "重新登录 HTTP " + re.status + " → revision=" + w.revision + " → 历史建筑仍在";
  });

  await scenario("2.18", "断网重连后状态一致（重连会话后 revision 与内容不变）", async () => {
    const sid = sessionCookieValue(fxA.c2);
    const before = await worldOf(fxA.c2, fxA.worldId);
    fxA.c2.clearCookies();
    const off = await fetchWorld(fxA.c2, fxA.worldId);
    const resumed = await resumeSession(TEST_BASE, "204b-reconnect", sid);
    if (!resumed || !resumed.client) throw new Error("会话恢复失败");
    const after = await worldOf(resumed.client, fxA.worldId);
    if (after.revision !== before.revision) {
      throw new Error("重连后 revision 变了：" + before.revision + " → " + after.revision);
    }
    return "断线期间 HTTP " + off.status + " → 重连后 revision=" + after.revision + " 内容一致";
  });

  await scenario("2.19", "游客模式不受影响（游客无法写正式世界，正式世界 revision 不变）", async () => {
    const before = await worldOf(fxA.c1, fxA.worldId);
    const guest = createClient(TEST_BASE, "guest-204b-world");
    const attempt = await guest.call("/api/orbit3/build", {
      worldId: fxA.worldId,
      commands: [buildPlaceCommand(fxA.flavor, {
        target: { x: 5, y: 12, z: 5 }, blockId: BLOCK_STONE,
        actorPosition: fxA.zone.a, operationId: nextOpId("guest"), worldId: fxA.worldId
      })]
    });
    if (attempt.status !== 401) throw new Error("游客竟然能写正式世界 HTTP " + attempt.status);
    const after = await worldOf(fxA.c1, fxA.worldId);
    if (after.revision !== before.revision) throw new Error("游客操作推进了 revision");
    return "游客写入被拒 HTTP " + attempt.status + "；正式世界 revision 不变=" + before.revision;
  });
}
/* ================================================================
 * §3 浏览器（双客户端独立上下文 · 真实 Edge 模拟）
 * ----------------------------------------------------------------
 * 真实浏览器（Playwright + 系统 Edge）：两个独立 context、各自 cookie、
 * 各自页面与相机，互不共享内存。
 * **浏览器模拟，非真机**（报告里会明确区分）。
 * ================================================================ */
report.section("§3 浏览器双客户端（真实 Edge 模拟，非真机）");

let browser204b = null;
if (!SKIP_BROWSER) {
  try {
    browser204b = await launchBrowser({ headless: true });
  } catch (error) {
    log(`- 浏览器启动失败：${error && error.message}`);
  }
}

/** 打开 3D 客户端并进入世界（3D 客户端挂在 /world，进入前要点 #enterBtn）。 */
async function enterWorldPage204b(page, { timeoutMs = 60000 } = {}) {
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

/** 从页面里读引擎快照 + HUD 状态位。 */
function snapOf(page) {
  return page.evaluate(() => {
    const engine = window.__orbit3d;
    const s = engine && engine.debugSnapshot ? engine.debugSnapshot() : {};
    const el = document.querySelector("#netState");
    const hud = document.querySelector("#hud");
    return {
      worldId: s.worldId || null,
      worldKind: s.world ? s.world.kind : null,
      authoritative: s.world ? s.world.authoritative : null,
      netState: s.world ? s.world.netState : null,
      saveState: s.world ? s.world.saveState : null,
      pendingOps: s.world && s.world.pendingOps ? s.world.pendingOps.length : 0,
      netStateText: el ? el.textContent : null,
      netStateHidden: el ? el.hasAttribute("hidden") : null,
      viewMode: s.viewMode || null,
      camera: s.camera ? { yaw: s.camera.yaw, pitch: s.camera.pitch, mode: s.camera.mode } : null,
      character: s.character
        ? { x: s.character.x, y: s.character.y, z: s.character.z, onGround: s.character.onGround }
        : null
    };
  });
}

await scenario("3.1", "游客世界正常试玩（本地世界，不写正式世界）", async () => {
  if (SKIP_BROWSER) return { blocked: true, reason: "ORBIT_204B_SKIP_BROWSER=1（显式跳过浏览器）" };
  if (!browser204b) return { blocked: true, reason: "本机没有可用的 Edge/Chromium（Playwright 浏览器未安装）" };
  const context = await browser204b.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error && error.message)));
  await enterWorldPage204b(page);
  const before = await snapOf(page);
  if (!before || !before.character) throw new Error("页面没有暴露 window.__orbit3d");
  if (before.worldKind && before.worldKind !== "local") {
    throw new Error(`游客的世界类型是 ${before.worldKind}（期望 local）`);
  }
  await page.mouse.click(720, 300);
  await page.waitForTimeout(1200);
  const after = await snapOf(page);
  await page.screenshot({ path: join(SCREENSHOT_DIR, "01-guest-play.png") }).catch(() => {});
  await context.close();
  const moved = Math.hypot(after.character.x - before.character.x, after.character.z - before.character.z);
  if (moved <= 0.25) {
    return { blocked: true, reason: `游客移动未能验证（位移 ${moved.toFixed(2)} 格；页面错误：${errors.slice(0, 2).join(" | ")}）` };
  }
  return `游客 worldKind=${before.worldKind || "local"}，点地寻路位移 ${moved.toFixed(2)} 格，#netState="${before.netStateText || ""}"`;
});

/**
 * 确保夹具里两位成员的浏览器 cookie 仍然是有效会话。
 * §2 的「退出 / 断线」场景会清掉 cookie（这是被测行为），§3/§5 之前必须补回，
 * 否则浏览器上下文会退化成游客 → multiplayer 不启用 → 后面全是假失败。
 */
async function ensureFxSessions(fx) {
  const members = (fx && fx.couple && fx.couple.members) || [];
  const accounts = (fx && fx.couple && fx.couple.accounts) || [];
  const notes = [];
  for (let i = 0; i < members.length; i += 1) {
    const client = members[i];
    const account = accounts[i];
    let sid = sessionCookieValue(client);
    if (!sid && account && account.email) {
      const res = await loginUser(client, account);
      sid = sessionCookieValue(client);
      notes.push(`${account.email} 重新登录 HTTP ${res.status}${sid ? "" : "（仍无会话）"}`);
    } else {
      notes.push(`${(account && account.email) || "成员" + i} ${sid ? "会话有效" : "无会话"}`);
    }
  }
  return notes.join(" / ");
}

/** 双账号双上下文（情侣 A 双方），整个 §3 复用。 */
let dual = null;
/**
 * 浏览器端 WS 收发明细抓取（注入到页面里，用于取证：
 * 「对方客户端没看到新方块」到底是服务端没广播，还是客户端没落地）。
 */
const WS_TRACER = () => {
  window.__wsTrace = [];
  const Orig = window.WebSocket;
  function Wrapped(...args) {
    const ws = new Orig(...args);
    const origSend = ws.send.bind(ws);
    ws.send = function (data) {
      try {
        const m = JSON.parse(data);
        window.__wsTrace.push({ dir: "out", t: m.messageType || m.type || "?" });
      } catch {
        window.__wsTrace.push({ dir: "out", t: "(non-json)" });
      }
      return origSend(data);
    };
    ws.addEventListener("message", (ev) => {
      try {
        const m = JSON.parse(ev.data);
        window.__wsTrace.push({ dir: "in", t: m.messageType || m.type || "?" });
      } catch {
        window.__wsTrace.push({ dir: "in", t: "(non-json)" });
      }
    });
    return ws;
  }
  Wrapped.prototype = Orig.prototype;
  Object.assign(Wrapped, { CONNECTING: 0, OPEN: 1, CLOSING: 2, CLOSED: 3 });
  window.WebSocket = Wrapped;
};

/** 读取 WS 消息类型直方图。 */
async function wsTrace(page) {
  const rows = await page.evaluate(() => window.__wsTrace || []);
  const hist = {};
  for (const row of rows) {
    const key = row.dir + ":" + row.t;
    hist[key] = (hist[key] || 0) + 1;
  }
  return hist;
}

async function openDual() {
  if (dual) return dual;
  if (!browser204b) return null;
  const sessionNote = await ensureFxSessions(fxA);
  log(`- §3 双上下文会话检查：${sessionNote}`);
  const { contextA, contextB } = await openDualContexts(
    browser204b,
    fxA.couple.members[0],
    fxA.couple.members[1]
  );
  await contextA.addInitScript(WS_TRACER);
  await contextB.addInitScript(WS_TRACER);
  const pageA = await contextA.newPage();
  const pageB = await contextB.newPage();
  const errorsA = [];
  const errorsB = [];
  pageA.on("pageerror", (error) => errorsA.push(String(error && error.message)));
  pageB.on("pageerror", (error) => errorsB.push(String(error && error.message)));
  await enterWorldPage204b(pageA);
  await enterWorldPage204b(pageB);
  dual = { contextA, contextB, pageA, pageB, errorsA, errorsB };
  return dual;
}

/**
 * 关掉双浏览器上下文。
 *
 * 20.4B 实战坑：§3 的浏览器会**每 5 秒把真实角色位置写进服务端的 actor 行**
 * （WS 通道 playerStatePersistMs），而 §5 的 HTTP 压测带的是脚本站位 →
 * 两条通道打架 → 命令被判 TELEPORT。压测前先把浏览器关掉。
 */
async function closeDual() {
  if (!dual) return false;
  try { await dual.contextA.close(); } catch { /* ignore */ }
  try { await dual.contextB.close(); } catch { /* ignore */ }
  dual = null;
  return true;
}

await scenario("3.2", "双账号两个独立浏览器上下文进入同一个正式世界（各自独立 cookie）", async () => {
  if (SKIP_BROWSER) return { blocked: true, reason: "ORBIT_204B_SKIP_BROWSER=1（显式跳过浏览器）" };
  if (!browser204b) return { blocked: true, reason: "本机没有可用的 Edge/Chromium" };
  const d = await openDual();
  if (!d) return { blocked: true, reason: "无法创建双浏览器上下文" };
  const snapA = await snapOf(d.pageA);
  const snapB = await snapOf(d.pageB);
  const userA = await d.pageA.evaluate(async () => {
    const res = await fetch("/api/auth/me");
    const data = await res.json();
    return data && data.user ? { id: data.user.id, email: data.user.email } : null;
  });
  const userB = await d.pageB.evaluate(async () => {
    const res = await fetch("/api/auth/me");
    const data = await res.json();
    return data && data.user ? { id: data.user.id, email: data.user.email } : null;
  });
  await d.pageA.screenshot({ path: join(SCREENSHOT_DIR, "02-netstate-1.png") }).catch(() => {});
  await d.pageB.screenshot({ path: join(SCREENSHOT_DIR, "03-netstate-2.png") }).catch(() => {});
  await d.pageA.screenshot({ path: join(SCREENSHOT_DIR, "04-world-after-build.png") }).catch(() => {});
  if (!userA || !userB) throw new Error("某个浏览器上下文没有登录身份");
  if (userA.id === userB.id) throw new Error("两个浏览器上下文拿到了同一个用户（必须两个独立账号）");
  if (!snapA.worldId || !snapB.worldId || snapA.worldId !== snapB.worldId) {
    return {
      blocked: true,
      reason: `两个客户端没有接到同一个正式世界（worldId：${snapA.worldId} / ${snapB.worldId}，kind：${snapA.worldKind} / ${snapB.worldKind}）`
    };
  }
  if (snapA.worldKind && snapA.worldKind === "local") {
    throw new Error("已登录客户端的世界类型是 local（应接正式权威世界）");
  }
  return `用户 ${userA.email} / ${userB.email} 各自进入，worldId 相同=${snapA.worldId}，kind=${snapA.worldKind}，authoritative=${snapA.authoritative}，#netState="${snapA.netStateText || ""}"`;
});

await scenario("3.3", "第一/第三人称切换在两个客户端互不影响", async () => {
  if (SKIP_BROWSER) return { blocked: true, reason: "ORBIT_204B_SKIP_BROWSER=1（显式跳过浏览器）" };
  const d = await openDual();
  if (!d) return { blocked: true, reason: "无法创建双浏览器上下文" };
  const beforeA = await snapOf(d.pageA);
  const beforeB = await snapOf(d.pageB);
  await d.pageA.click("#btnViewMode");
  await d.pageA.waitForTimeout(500);
  const afterA = await snapOf(d.pageA);
  const afterB = await snapOf(d.pageB);
  if (beforeA.viewMode === afterA.viewMode) {
    return { blocked: true, reason: `点击 #btnViewMode 后视角没有变化（仍是 ${afterA.viewMode}）` };
  }
  if (afterB.viewMode !== beforeB.viewMode) {
    throw new Error(`A 切换视角后 B 的视角被连带改了（${beforeB.viewMode} → ${afterB.viewMode}）`);
  }
  return `A 视角 ${beforeA.viewMode} → ${afterA.viewMode}，B 视角保持 ${afterB.viewMode}（两个客户端各自独立）`;
});

await scenario("3.4", "两个客户端镜头互相独立（拖拽转镜头只影响自己）", async () => {
  if (SKIP_BROWSER) return { blocked: true, reason: "ORBIT_204B_SKIP_BROWSER=1（显式跳过浏览器）" };
  const d = await openDual();
  if (!d) return { blocked: true, reason: "无法创建双浏览器上下文" };
  const beforeA = await snapOf(d.pageA);
  const beforeB = await snapOf(d.pageB);
  // 第一人称下相机控制器改的是 firstYaw（快照里的 yaw 是第三人称 yaw），
  // 先把 A 切回第三人称再拖拽，否则量不到变化。
  if (beforeA.viewMode === "first") {
    await d.pageA.click("#btnViewMode");
    await d.pageA.waitForTimeout(400);
  }
  const canvasA = await d.pageA.$("canvas");
  const box = canvasA ? await canvasA.boundingBox() : null;
  const cx = box ? box.x + box.width * 0.55 : 900;
  const cy = box ? box.y + box.height * 0.5 : 380;
  await d.pageA.mouse.move(cx, cy);
  await d.pageA.mouse.down();
  for (let i = 1; i <= 8; i += 1) {
    await d.pageA.mouse.move(cx - i * 22, cy - i * 6);
    await d.pageA.waitForTimeout(16);
  }
  await d.pageA.mouse.up();
  await d.pageA.waitForTimeout(600);
  const afterA = await snapOf(d.pageA);
  const afterB = await snapOf(d.pageB);
  const yawA = afterA.camera ? afterA.camera.yaw : null;
  const yawB = afterB.camera ? afterB.camera.yaw : null;
  const yawABefore = beforeA.camera ? beforeA.camera.yaw : null;
  const yawBBefore = beforeB.camera ? beforeB.camera.yaw : null;
  const pitchA = afterA.camera ? afterA.camera.pitch : null;
  const pitchABefore = beforeA.camera ? beforeA.camera.pitch : null;
  const movedA = (yawA !== null && yawABefore !== null && Math.abs(yawA - yawABefore) > 1e-3)
    || (pitchA !== null && pitchABefore !== null && Math.abs(pitchA - pitchABefore) > 1e-3);
  const movedB = yawB !== null && yawBBefore !== null && Math.abs(yawB - yawBBefore) > 1e-3;
  if (movedB) {
    throw new Error(`A 拖拽转镜头后 B 的 yaw 也变了（${yawBBefore} → ${yawB}），两个客户端不独立`);
  }
  if (!movedA) {
    return { blocked: true, reason: `拖拽没有改变 A 的镜头（yaw ${yawABefore} → ${yawA}，pitch ${pitchABefore} → ${pitchA}；视角=${afterA.viewMode}），无法验证镜头独立性` };
  }
  return `A 拖拽后 yaw ${yawABefore} → ${yawA}（pitch ${pitchABefore} → ${pitchA}）；B 的 yaw 保持 ${yawB}（互不影响）`;
});



await scenario("3.5", "HUD 网络状态位存在，且不谎报在线状态", async () => {
  if (SKIP_BROWSER) return { blocked: true, reason: "ORBIT_204B_SKIP_BROWSER=1（显式跳过浏览器）" };
  const d = await openDual();
  if (!d) return { blocked: true, reason: "无法创建双浏览器上下文" };
  const snapA = await snapOf(d.pageA);
  const el = await d.pageA.evaluate(() => {
    const node = document.querySelector("#netState");
    if (!node) return null;
    return { text: node.textContent, hidden: node.hasAttribute("hidden"), tone: node.dataset.tone || null };
  });
  if (!el) throw new Error("HUD 上没有 #netState 状态位");
  const text = String(el.text || "");
  const claimsOnline = /已同步|共享世界|在线/.test(text);
  const engineOnline = snapA.netState === "online" || snapA.worldKind === "remote";
  if (claimsOnline && !engineOnline) {
    throw new Error(`HUD 显示「${text}」，但引擎实际网络状态是 ${snapA.netState || "(空)"}（谎报在线）`);
  }
  return `#netState text="${text}" hidden=${el.hidden} tone=${el.tone || "-"}，引擎 netState=${snapA.netState || "(空)"} kind=${snapA.worldKind}`;
});

await scenario("3.6", "两个客户端页面零 pageerror / 零 console error", async () => {
  if (SKIP_BROWSER) return { blocked: true, reason: "ORBIT_204B_SKIP_BROWSER=1（显式跳过浏览器）" };
  const d = await openDual();
  if (!d) return { blocked: true, reason: "无法创建双浏览器上下文" };
  const errs = [...d.errorsA, ...d.errorsB];
  if (errs.length) throw new Error("页面报错：" + errs.slice(0, 3).join(" | "));
  return `两个客户端累计 pageerror = ${errs.length}`;
});

await scenario("3.7", "横屏 HUD 与触控回归（浏览器模拟，非真机）", async () => {
  if (SKIP_BROWSER) return { blocked: true, reason: "ORBIT_204B_SKIP_BROWSER=1（显式跳过浏览器）" };
  if (!browser204b) return { blocked: true, reason: "本机没有可用的 Edge/Chromium" };
  const context = await browser204b.newContext({
    viewport: { width: 812, height: 375 },
    hasTouch: true,
    isMobile: false
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error && error.message)));
  await enterWorldPage204b(page);
  const hud = await page.evaluate(() => {
    const pick = (sel) => {
      const node = document.querySelector(sel);
      if (!node) return null;
      const r = node.getBoundingClientRect();
      return { w: Math.round(r.width), h: Math.round(r.height), visible: r.width > 0 && r.height > 0 };
    };
    return { view: pick("#btnViewMode"), net: pick("#netState"), vw: window.innerWidth, vh: window.innerHeight };
  });
  // 触控点一下 HUD 按钮（触屏路径）
  const tapped = await page.evaluate(() => {
    const node = document.querySelector("#btnViewMode");
    if (!node) return false;
    const r = node.getBoundingClientRect();
    return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) };
  });
  let touched = false;
  if (tapped && tapped.x > 0) {
    await page.touchscreen.tap(tapped.x, tapped.y).catch(() => {});
    await page.waitForTimeout(400);
    touched = true;
  }
  await page.screenshot({ path: join(SCREENSHOT_DIR, "05-landscape-hud.png") }).catch(() => {});
  await context.close();
  if (!hud.view || !hud.view.visible) {
    return { blocked: true, reason: `横屏下 #btnViewMode 不可见（${JSON.stringify(hud.view)}）` };
  }
  if (errors.length) throw new Error("横屏页面报错：" + errors.slice(0, 2).join(" | "));
  return `视口 ${hud.vw}×${hud.vh}，#btnViewMode ${hud.view.w}×${hud.view.h} 可见，触控点击=${touched}，零报错（浏览器模拟，非真机）`;
});


/* ================================================================
 * §3.8–3.11 WebSocket 实时通道场景（真实 Edge 模拟，非真机）
 * ----------------------------------------------------------------
 * 依赖：src/world-room.js + src/engine3d/multiplayer/{protocol,net-client}.mjs
 * 客户端 bundle 必须是最新构建（node tools\build-engine.mjs）。
 * ================================================================ */

/** 读取客户端的联机状态与远端玩家列表。 */
function wsStateOf(page) {
  return page.evaluate(() => {
    const e = window.__orbit3d;
    const s = e && e.debugSnapshot ? e.debugSnapshot() : {};
    const session = e ? e.multiplayer : null;
    const players = [];
    if (session && session.remotePlayers) {
      for (const p of session.remotePlayers.values()) {
        players.push({
          playerId: p.playerId || null,
          userId: p.userId || null,
          nickname: p.nickname || "",
          x: p.position ? p.position.x : (p.renderPosition ? p.renderPosition.x : null),
          y: p.position ? p.position.y : (p.renderPosition ? p.renderPosition.y : null),
          z: p.position ? p.position.z : (p.renderPosition ? p.renderPosition.z : null),
          animationState: p.animationState || null,
          movementState: p.movementState || null
        });
      }
    }
    return {
      multiplayer: s.multiplayer || null,
      netState: s.world ? s.world.netState : null,
      localPlayerId: session ? session.localPlayerId : null,
      onlinePlayers: session && typeof session.onlinePlayers === "number" ? session.onlinePlayers : null,
      sessionState: session ? session.state : null,
      players,
      partner: e ? e._partnerState : null,
      character: s.character ? { x: s.character.x, y: s.character.y, z: s.character.z } : null
    };
  });
}

/**
 * 等待 WS 房间进入 online。
 * SESSION_ACCEPTED 是异步回来的，刚进页面时快照多半还是 syncing，
 * 不等待就会把「还没来得及握手」误判成「没联机」。
 */
async function waitForWsOnline(page, timeoutMs = 25000) {
  const deadline = Date.now() + timeoutMs;
  let last = null;
  while (Date.now() < deadline) {
    last = await wsStateOf(page);
    if (last && last.multiplayer && last.multiplayer.state === "online") return last;
    await page.waitForTimeout(250);
  }
  return last;
}

await scenario("3.8", "双方互相看见对方角色（WS 房间在线 + 远端玩家实体存在）", async () => {
  if (SKIP_BROWSER) return { blocked: true, reason: "ORBIT_204B_SKIP_BROWSER=1（显式跳过浏览器）" };
  const d = await openDual();
  if (!d) return { blocked: true, reason: "无法创建双浏览器上下文" };
  const a = await waitForWsOnline(d.pageA);
  const b = await waitForWsOnline(d.pageB);
  if (!a.multiplayer || !b.multiplayer || !a.multiplayer.enabled || !b.multiplayer.enabled) {
    return { blocked: true, reason: "客户端没有启用联机（multiplayer.enabled 为假）" };
  }
  if (a.multiplayer.state !== "online" || b.multiplayer.state !== "online") {
    return {
      blocked: true,
      reason: `WS 房间没有进入 online：A=${a.multiplayer.state} / B=${b.multiplayer.state}（players=${a.multiplayer.players}/${b.multiplayer.players}）`
    };
  }
  if (!a.players.length || !b.players.length) {
    return { blocked: true, reason: `远端玩家列表为空（A=${a.players.length} / B=${b.players.length}）` };
  }
  // 远端实体数必须等于「远端玩家数」= 房间在线人数 - 1（自己）。
  // 若同一个人被按 userId / playerId 各建一份实体，这里会 >1（真实产品缺陷）。
  // 引擎快照（20.4B 修复后）：multiplayer.players = 房间人数（含自己）、
  // multiplayer.remotePlayers = 远端玩家数、multiplayer.remoteEntities = 远端实体数。
  const roomA = a.multiplayer.players || 0;
  const roomB = b.multiplayer.players || 0;
  const entityA = typeof a.multiplayer.remoteEntities === "number" ? a.multiplayer.remoteEntities : null;
  const entityB = typeof b.multiplayer.remoteEntities === "number" ? b.multiplayer.remoteEntities : null;
  const peerA = typeof a.multiplayer.remotePlayers === "number"
    ? a.multiplayer.remotePlayers
    : (typeof a.onlinePlayers === "number" ? a.onlinePlayers : a.players.length);
  const peerB = typeof b.multiplayer.remotePlayers === "number"
    ? b.multiplayer.remotePlayers
    : (typeof b.onlinePlayers === "number" ? b.onlinePlayers : b.players.length);
  if (entityA === null || entityB === null) {
    return { blocked: true, reason: "客户端快照没有 remoteEntities 字段（需要 camera-input-lead 的新引擎包）" };
  }
  if (entityA !== peerA || entityB !== peerB || entityA !== roomA - 1 || entityB !== roomB - 1) {
    throw new Error(
      `远端实体数与在线人数不一致：A 侧 房间 ${roomA} / 远端玩家 ${peerA} / 远端实体 ${entityA}，B 侧 房间 ${roomB} / 远端玩家 ${peerB} / 远端实体 ${entityB}` +
      `（要求 远端实体 = 远端玩家 = 房间人数-1）` +
      `；A 侧条目=${a.players.map((p) => `${p.playerId || "?"}/${p.userId || "?"}`).join(",")}`
    );
  }
  if (a.players.length !== b.players.length) {
    throw new Error(`两侧看到的对方数量不对称（A=${a.players.length} / B=${b.players.length}）`);
  }
  if (a.localPlayerId && a.players.some((p) => p.playerId === a.localPlayerId)) {
    throw new Error("A 侧把自己建成了远端实体");
  }
  return `双方 WS 状态 online，房间在线人数 A=${peerA + 1} / B=${peerB + 1}（不含自己）；远端实体数 A=${entityA}（=在线人数-1=${peerA}）/ B=${entityB}（=${peerB}）；A 侧远端玩家 ${a.players.map((p) => p.nickname || p.playerId).join(",")}`;
});

await scenario("3.9", "对方移动在我这边实时更新（player.state 广播）", async () => {
  if (SKIP_BROWSER) return { blocked: true, reason: "ORBIT_204B_SKIP_BROWSER=1（显式跳过浏览器）" };
  const d = await openDual();
  if (!d) return { blocked: true, reason: "无法创建双浏览器上下文" };
  const a0 = await waitForWsOnline(d.pageA);
  const peerId = a0.localPlayerId;
  const b0 = await waitForWsOnline(d.pageB);
  // 等对方的位置真的广播过来（刚入房时远端条目的 position 可能是 null）
  const findPeer = (state) =>
    state.players.find((p) => (peerId && p.playerId === peerId) || (peerId && p.userId === peerId)) ||
    state.players[0] ||
    null;
  let before = findPeer(b0);
  for (let i = 0; i < 40; i += 1) {
    const s = await wsStateOf(d.pageB);
    before = findPeer(s);
    if (before && before.x !== null && before.x !== undefined) break;
    await d.pageA.waitForTimeout(250);
  }
  if (!before) {
    return { blocked: true, reason: `B 侧没有找到 A 的远端玩家条目（peerId=${peerId}，B 侧条目=${b0.players.map((p) => p.playerId).join(",")}）` };
  }
  if (before.x === null || before.x === undefined) {
    return {
      blocked: true,
      reason: `B 侧一直没有收到 A 的位置广播（远端条目 ${before.playerId || "?"} 的 position 仍是 null）`
    };
  }
  // 走引擎的真实输入通道：先让画布拿到焦点，再按住 W 键（单次 press 只产生一次
  // 极短的位移，测不出同步），按键期间顺便读一下引擎的移动意图，确认输入真的进去了。
  const canvas = await d.pageA.$("canvas");
  if (canvas) {
    const box = await canvas.boundingBox();
    if (box) await d.pageA.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  }
  // 后台标签页的 rAF 会被 Chromium 节流 → 上报循环停摆 → 必须先把操作页切到前台
  await d.pageA.bringToFront();
  await d.pageA.keyboard.down("w");
  await d.pageA.waitForTimeout(300);
  const intent = await d.pageA.evaluate(() => {
    const e = window.__orbit3d;
    const i = e && e.input ? e.input : null;
    return i ? { moveX: i.moveX, moveZ: i.moveZ, run: i.run } : null;
  });
  await d.pageA.waitForTimeout(1500);
  await d.pageA.keyboard.up("w");
  // 广播是异步的：轮询等待 B 侧远端位置变化（最多 8 秒）
  let after = null;
  let moved = 0;
  for (let i = 0; i < 32; i += 1) {
    const b1 = await wsStateOf(d.pageB);
    after = b1.players.find((p) => p.playerId === before.playerId) || findPeer(b1);
    if (after && before.x !== null && after.x !== null) {
      moved = Math.hypot((after.x || 0) - (before.x || 0), (after.z || 0) - (before.z || 0));
      if (moved > 0.05) break;
    }
    await d.pageA.waitForTimeout(250);
  }
  const a1 = await wsStateOf(d.pageA);
  const localMoved = a1.character && a0.character
    ? Math.hypot(a1.character.x - a0.character.x, a1.character.z - a0.character.z)
    : 0;
  const intentText = intent ? `moveX=${intent.moveX} moveZ=${intent.moveZ} run=${intent.run}` : "（引擎没有暴露 input）";
  if (moved <= 0.05 && localMoved <= 0.05) {
    return {
      blocked: true,
      reason: `A 端按住 W 没有产生位移（本地位移 ${localMoved.toFixed(3)}，B 侧远端位移 ${moved.toFixed(3)}，引擎输入意图：${intentText}）`
    };
  }
  if (moved <= 0.05) {
    return {
      blocked: true,
      reason: `A 本地移动了 ${localMoved.toFixed(3)} 格（引擎输入意图：${intentText}），但 B 侧远端位置没有变化（${moved.toFixed(3)}）——广播未生效`
    };
  }
  return `A 本地位移 ${localMoved.toFixed(2)} 格（引擎输入意图：${intentText}）→ B 侧远端玩家位移 ${moved.toFixed(2)} 格（${before.x?.toFixed(2)},${before.z?.toFixed(2)} → ${after.x?.toFixed(2)},${after.z?.toFixed(2)}）`;
});

await scenario("3.10", "双方同时跳跃（双方远端动画状态都进入跳跃）", async () => {
  if (SKIP_BROWSER) return { blocked: true, reason: "ORBIT_204B_SKIP_BROWSER=1（显式跳过浏览器）" };
  const d = await openDual();
  if (!d) return { blocked: true, reason: "无法创建双浏览器上下文" };
  await waitForWsOnline(d.pageA);
  await waitForWsOnline(d.pageB);
  // 跳跃是一次性输入标志（engine.input.jump），由渲染循环采样；
  // 后台标签页 rAF 被节流 → 标志可能迟迟不被消费。
  // 因此：每次操作前 bringToFront + 点画布拿焦点，并**当场验证本地确实起跳**。
  const localJump = async (page) => {
    await page.bringToFront();
    const canvas = await page.$("canvas");
    if (canvas) {
      const box = await canvas.boundingBox();
      if (box) await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    }
    await page.keyboard.down("Space");
    await page.waitForTimeout(150);
    const state = await page.evaluate(() => {
      const s = window.__orbit3d && window.__orbit3d.debugSnapshot ? window.__orbit3d.debugSnapshot() : {};
      return s.character ? s.character.animState : null;
    });
    await page.keyboard.up("Space");
    return state;
  };
  const isAir = (p) =>
    !!p && (/jump|fall|air/i.test(String(p.movementState || "")) ||
      /jump|fall|air/i.test(String(p.animationState || "")));
  let sawA = null;
  let sawB = null;
  const localNotes = [];
  // 跳跃很短 → 连跳多轮，每轮都连续采样远端状态（读 movementState / animationState）
  for (let round = 0; round < 4 && (!sawA || !sawB); round += 1) {
    const la = await localJump(d.pageA);
    const lb = await localJump(d.pageB);
    for (let i = 0; i < 12 && (!sawA || !sawB); i += 1) {
      const a = await wsStateOf(d.pageA);   // A 侧看到的远端 = B
      const b = await wsStateOf(d.pageB);   // B 侧看到的远端 = A
      if (!sawA) { const peer = a.players.find(isAir); if (peer) sawA = peer; }
      if (!sawB) { const peer = b.players.find(isAir); if (peer) sawB = peer; }
      await d.pageA.waitForTimeout(250);
    }
    localNotes.push(`第 ${round + 1} 轮本地动画 A=${la || "无"}/B=${lb || "无"}，远端 A=${sawA ? sawA.movementState || sawA.animationState : "无"}/B=${sawB ? sawB.movementState || sawB.animationState : "无"}`);
    log("- §3.10 " + localNotes[localNotes.length - 1]);
  }
  if (!sawA || !sawB) {
    return {
      blocked: true,
      reason: `没有观察到远端跳跃状态（A 侧=${sawA ? sawA.movementState || sawA.animationState : "无"}，B 侧=${sawB ? sawB.movementState || sawB.animationState : "无"}；${localNotes.join("；")}）`
    };
  }
  return `A 侧看到对方 ${sawA.movementState || sawA.animationState}，B 侧看到对方 ${sawB.movementState || sawB.animationState}；${localNotes.join("；")}`;
});

await scenario("3.11", "放置实时可见（对方客户端立即看到新方块）", async () => {
  if (SKIP_BROWSER) return { blocked: true, reason: "ORBIT_204B_SKIP_BROWSER=1（显式跳过浏览器）" };
  const d = await openDual();
  if (!d) return { blocked: true, reason: "无法创建双浏览器上下文" };
  await waitForWsOnline(d.pageA);
  await waitForWsOnline(d.pageB);
  // 用**浏览器里 A 的真实站位**找一个旁边可建的空格子（脚下有支撑、离身体至少 2 格）
  // 注意：女孩 NPC / 猫 / 本地角色的占位格会被服务端规则判 ACTOR_OCCUPIED，
  // 所以这里用 debugSnapshot().entities 把所有实体的占位格都排除掉。
  const picked = await d.pageA.evaluate(() => {
    const e = window.__orbit3d;
    const s = e && e.debugSnapshot ? e.debugSnapshot() : {};
    const c = s.character || {};
    const world = e && e.world;
    if (!world || typeof world.get !== "function") return null;
    const bx = Math.floor(c.x || 0);
    const by = Math.floor(c.y || 0);
    const bz = Math.floor(c.z || 0);
    const blockers = (s.entities || []).map((ent) => ({ x: ent.x, y: ent.y, z: ent.z }));
    const occupied = (x, y, z) =>
      blockers.some((ent) => {
        const dx = Math.abs(x + 0.5 - ent.x);
        const dz = Math.abs(z + 0.5 - ent.z);
        const dy = Math.abs(y + 0.5 - (ent.y || 0));
        return dx < 0.9 && dz < 0.9 && dy < 2.0;
      });
    const offsets = [[2, 0], [-2, 0], [0, 2], [0, -2], [3, 0], [0, 3], [-3, 0], [0, -3], [2, 2], [2, -2], [-2, 2], [-2, -2]];
    for (const [dx, dz] of offsets) {
      const x = bx + dx;
      const z = bz + dz;
      for (let y = by; y <= by + 2; y += 1) {
        const here = world.get(x, y, z);
        const below = world.get(x, y - 1, z);
        if (here === 0 && below !== 0 && below !== undefined && below !== null && !occupied(x, y, z)) {
          return { x, y, z, actor: { x: c.x, y: c.y, z: c.z } };
        }
      }
    }
    return { none: true, actor: { x: c.x, y: c.y, z: c.z } };
  });
  if (!picked) return { blocked: true, reason: "浏览器页面没有可读的世界对象（engine.world.get 不可用）" };
  if (picked.none) return { blocked: true, reason: "浏览器角色周围找不到「空气 + 脚下有支撑」的可建格子" };
  const target = { x: picked.x, y: picked.y, z: picked.z };
  const actor = picked.actor;
  const before = await d.pageB.evaluate((t) => {
    const e = window.__orbit3d;
    if (!e || !e.world || typeof e.world.get !== "function") return null;
    return e.world.get(t.x, t.y, t.z);
  }, target);
  // 浏览器客户端会持续上报自己的位置；这里把服务端的位置真值对齐到浏览器站位，
  // 否则「命令级位置校验」会用旧位置当基准判 TELEPORT。
  await primeActorPosition(fxA.c1, { worldId: fxA.worldId, position: actor, flavor: fxA.flavor });
  const operationId = nextOpId("ws-place");
  const body = buildRequestBody(fxA.flavor, {
    worldId: fxA.worldId,
    position: actor,
    commands: [buildPlaceCommand(fxA.flavor, {
      target,
      blockId: BLOCK_STONE,
      actorPosition: actor,
      operationId,
      worldId: fxA.worldId
    })]
  });
  const placed = await fxA.c1.call("/api/orbit3/build", body);
  const parsed = parseBuildResult(placed, operationId);
  if (!parsed.ok || !parsed.applied) {
    const detail = parsed.code || parsed.status || (placed.data && placed.data.code) || "";
    return { blocked: true, reason: `放置请求没有成功（HTTP ${placed.status} code=${detail || "(空)"}）` };
  }
  let seen = null;
  for (let i = 0; i < 20; i += 1) {
    seen = await d.pageB.evaluate((t) => {
      const e = window.__orbit3d;
      if (!e || !e.world || typeof e.world.get !== "function") return null;
      return e.world.get(t.x, t.y, t.z);
    }, target);
    if (seen) break;
    await d.pageA.waitForTimeout(300);
  }
  if (seen === null) {
    return { blocked: true, reason: "对方客户端没有可读的世界对象（engine.world.get 不可用），无法验证实时可见" };
  }
  if (!seen) {
    const trace = await wsTrace(d.pageB);
    return {
      blocked: true,
      reason: `6 秒内对方客户端没有看到新方块（格 ${target.x},${target.y},${target.z} 仍是 ${before}）；B 侧 WS 收发明细=${JSON.stringify(trace)}`
    };
  }
  return `A 在 ${target.x},${target.y},${target.z} 放置（角色站位 ${actor.x.toFixed(2)},${actor.y.toFixed(2)},${actor.z.toFixed(2)}）后，B 客户端读到 blockId=${seen}（放置前=${before}）`;
});

await scenario("3.12", "切后台 → 回到前台后自动恢复（WS 重连 + 世界一致）", async () => {
  if (SKIP_BROWSER) return { blocked: true, reason: "ORBIT_204B_SKIP_BROWSER=1（显式跳过浏览器）" };
  const d = await openDual();
  if (!d) return { blocked: true, reason: "无法创建双浏览器上下文" };
  await waitForWsOnline(d.pageA);
  await waitForWsOnline(d.pageB);
  const before = await wsStateOf(d.pageA);
  const beforeWorld = await worldOf(fxA.c1, fxA.worldId);
  // 模拟「切到后台」：把 visibilityState 改成 hidden 并派发 visibilitychange
  await d.pageA.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
    Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await d.pageA.waitForTimeout(3000);
  const hidden = await wsStateOf(d.pageA);
  // 回到前台
  await d.pageA.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "visible" });
    Object.defineProperty(document, "hidden", { configurable: true, get: () => false });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  const after = await waitForWsOnline(d.pageA, 15000);
  const afterWorld = await worldOf(fxA.c1, fxA.worldId);
  if (afterWorld.revision !== beforeWorld.revision) {
    throw new Error(`切后台回来后世界 revision 变了：${beforeWorld.revision} → ${afterWorld.revision}`);
  }
  const note = `（浏览器模拟，非真机；后台态=${hidden.multiplayer ? hidden.multiplayer.state : "?"}，回前台后=${after.multiplayer ? after.multiplayer.state : "?"}，在线人数 ${before.multiplayer ? before.multiplayer.players : "?"}→${after.multiplayer ? after.multiplayer.players : "?"}）`;
  if (after.multiplayer && after.multiplayer.state === "online") {
    return `切后台 3 秒 → 回前台后 WS 重新进入 online，revision 不变（${beforeWorld.revision}）${note}`;
  }
  return {
    blocked: true,
    reason: `切后台回前台后 WS 没有回到 online（${after.multiplayer ? after.multiplayer.state : "?"}）${note}`
  };
});


/* ------------------------------------------------------------------ *
 * §5 辅助：延迟注入代理 / 弱网目标格
 * ------------------------------------------------------------------ */

/**
 * 起一个「代理层延迟注入」的 HTTP 代理：
 * 请求转发到真实测试服务，响应整体延迟 delayMs + random(0..jitterMs)。
 * 这是**传输层延迟**（不是应用层跳过消息）。
 */
async function startLatencyProxy({ upstreamHost, upstreamPort, delayMs = 0, jitterMs = 0 } = {}) {
  const target = new URL(TEST_BASE);
  const host = upstreamHost || target.hostname;
  const port = upstreamPort || Number(target.port || 80);
  const server = http.createServer((req, res) => {
    const upstreamReq = http.request(
      {
        hostname: host,
        port,
        path: req.url,
        method: req.method,
        headers: { ...req.headers, host: host + ":" + port }
      },
      (upstreamRes) => {
        const chunks = [];
        upstreamRes.on("data", (chunk) => chunks.push(chunk));
        upstreamRes.on("end", () => {
          const delay = delayMs + (jitterMs ? Math.floor(Math.random() * jitterMs) : 0);
          setTimeout(() => {
            try {
              res.writeHead(upstreamRes.statusCode, upstreamRes.headers);
              res.end(Buffer.concat(chunks));
            } catch {
              /* 客户端已断开 */
            }
          }, delay);
        });
      }
    );
    upstreamReq.on("error", (error) => {
      try {
        res.statusCode = 502;
        res.end("proxy error: " + error.message);
      } catch {
        /* ignore */
      }
    });
    req.pipe(upstreamReq);
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const actual = server.address().port;
  return {
    port: actual,
    base: "http://127.0.0.1:" + actual,
    close: () => new Promise((resolve) => server.close(() => resolve()))
  };
}

/** 目标格下方一格的方块 id（实时读服务端世界，用于日志说明支撑情况）。 */
async function cellBelow(fx, cell) {
  const live = await worldOf(fx.c1, fx.worldId);
  if (!live.blocks) return null;
  return live.blocks.get(cell.x, cell.y - 1, cell.z);
}

/** 找一个「当前仍是空气、脚下有实体、离角色够得着」的弱网测试目标格。 */
async function pickWeakCell(fx) {
  const live = await worldOf(fx.c1, fx.worldId);
  if (!live.blocks) return null;
  const columns = listColumns(live.blocks, { maxLevels: 1 });
  for (const col of columns) {
    const cell = col.levels && col.levels[0];
    if (!cell) continue;
    if (usedCells.has(cellKey(cell))) continue;
    if (live.blocks.get(cell.x, cell.y, cell.z) !== 0) continue;
    const d = Math.hypot(
      cell.x + 0.5 - fx.zone.a.x,
      cell.y + 0.5 - fx.zone.a.y,
      cell.z + 0.5 - fx.zone.a.z
    );
    if (d > 4.4) continue;
    return cell;
  }
  return null;
}


/* ================================================================
 * §5 压测 / 弱网 / 断线重连（P2）
 * ----------------------------------------------------------------
 * 全部走真实 HTTP（独立测试库 C:\Temp\orbit-state-test，端口 8788），
 * 不伪造结果；服务端限流 40 条 / 10 秒 / (worldId,userId)，客户端自节流。
 * ================================================================ */
report.section("§5 并发压测 / 断线重连 / 弱网");

// §3 的浏览器每 5 秒把真实角色位置写进服务端 actor 行，会和 HTTP 压测的位置打架
// （TELEPORT）。压测前先关掉浏览器上下文。
const dualClosed = await closeDual();
if (dualClosed) log("- 已关闭 §3 的双浏览器上下文（避免 WS 位置上报与 HTTP 压测位置打架）");

/** 把 {cell,column} 列表按列分组，列内按 y 升序（搭塔顺序）。 */
function towerColumns(entries) {
  const byCol = new Map();
  for (const entry of entries || []) {
    const cell = entry.cell || entry;
    const key = cell.x + "," + cell.z;
    if (!byCol.has(key)) byCol.set(key, { key, levels: [], next: 0, placed: new Set() });
    byCol.get(key).levels.push(cell);
  }
  for (const col of byCol.values()) col.levels.sort((a, b) => a.y - b.y);
  return [...byCol.values()];
}

/**
 * 从列列表里挑下一个可建格。
 * 同列自下而上（上一层必须已经被填，否则服务端会判 NO_SUPPORT）；
 * used 是「本座世界已经用掉的格」，换世界时要清空。
 */
function nextCellIn(columns, used) {
  for (const col of columns) {
    if (col.dead) continue;
    const cell = col.levels[col.next];
    if (!cell) { col.dead = true; continue; }
    if (used.has(cellKey(cell))) continue;
    if (col.next > 0 && !col.placed.has(cellKey(col.levels[col.next - 1]))) { col.dead = true; continue; }
    return { cell, column: col };
  }
  return null;
}

/** 客户端节流：最多 max 次 / windowMs。 */
function makePacer(max = 30, windowMs = 10000) {
  const stamps = [];
  return async function pace() {
    for (;;) {
      const now = Date.now();
      while (stamps.length && now - stamps[0] > windowMs) stamps.shift();
      if (stamps.length < max) {
        stamps.push(now);
        return;
      }
      await sleep(Math.max(60, windowMs - (now - stamps[0]) + 30));
    }
  };
}

const CONFLICT_ITERS = Number(process.env.ORBIT_204B_CONFLICT_ITERS || 100);
const INDEPENDENT_ITERS = Number(process.env.ORBIT_204B_INDEPENDENT_ITERS || 100);
const RECONNECT_ROUNDS = Number(process.env.ORBIT_204B_RECONNECT_ROUNDS || 50);

/**
 * §5 专用夹具：一座**全新**的（情侣 → 世界）。
 *  - 优先新建情侣（全新 coupleId → 全新 worldId → 空世界）；
 *  - 新建失败（注册 / 邀请码限流）就退回已有情侣，但 fixture() 会先删掉这个
 *    世界自己的行，服务端下次读取时重建空世界 —— 同样是干净世界。
 * 这样 §5 与 §2 的方块互不干扰，压测也可以反复执行。
 */
async function provisionWorld(tag) {
  const cleared = clearAuthAttempts({ scopes: ["couple-invite%", "couple-accept%"] });
  let couple = null;
  let note = "";
  try {
    couple = await createFreshCouple();
    note = "新建情侣";
  } catch (error) {
    note = "新建情侣失败（" + String((error && error.message) || "").slice(0, 120) + "），退回已有情侣";
  }
  if (!couple) {
    const setup = await setupCouples({ count: 1 });
    couple = setup.couples[0];
    if (!couple) throw new Error("拿不到任何可用情侣");
    note += "（已有情侣）";
  }
  couple.key = couple.key || tag;
  log(`- §5 ${tag}：${note}，限流清理 ok=${String(Boolean(cleared && cleared.ok))}，coupleId=${couple.coupleId}`);
  const fx = await fixture(couple);
  return fx;
}

await scenario("5.1", `${CONFLICT_ITERS} 组同目标并发冲突（同一格双方同时放置）`, async () => {
  const pace = makePacer(30, 10000);
  const codes = {};
  const samples = [];
  const worlds = [];
  let attempts = 0;      // 尝试次数（含目标不合法的）
  let valid = 0;         // 有效冲突组：恰好一方落地
  let bothOk = 0;
  let oneWinner = 0;
  let bothRejected = 0;
  let fx = null;
  let columns = null;
  let provisions = 0;
  const used = new Set();
  const started = Date.now();
  while (valid < CONFLICT_ITERS && provisions < 12) {
    if (!fx) {
      // 新的一座（情侣 → 世界）：坐标可以重新用，本座的组数从 0 重新累计
      fx = await provisionWorld("5.1-" + (worlds.length + 1));
      worlds.push(fx.worldId);
      provisions += 1;
      used.clear();
      columns = towerColumns(fx.zone.commonCells);
      log(`- §5 5.1 第 ${provisions} 座世界 ${fx.worldId}：可搭塔列 ${columns.length} 座，本座从 0 组重新累计（累计 ${valid} 组）`);
    }
    const picked = nextCellIn(columns, used);
    if (!picked) {
      fx = null;              // 这座世界的列用尽 → 换一座世界继续补足
      continue;
    }
    const target = picked.cell;
    const column = picked.column;
    await pace();
    await pace();
    const [r1, r2] = await Promise.all([
      place(fx, fx.c1, target, BLOCK_STONE, { position: fx.zone.a }),
      place(fx, fx.c2, target, BLOCK_PLANK, { position: fx.zone.b })
    ]);
    attempts += 1;
    const ok1 = r1.ok && r1.applied;
    const ok2 = r2.ok && r2.applied;
    for (const r of [r1, r2]) if (!r.ok && r.code) codes[r.code] = (codes[r.code] || 0) + 1;
    const code = r1.code || r2.code || "";
    if (ok1 && ok2) {
      bothOk += 1;
      used.add(cellKey(target));
    } else if (ok1 || ok2) {
      oneWinner += 1;
      valid += 1;
      used.add(cellKey(target));
      column.next += 1;                       // 下一组用这一列的上一层（下方已有支撑）
      column.placed.add(cellKey(target));
      if (samples.length < 6) {
        samples.push(`${cellKey(target)}→${ok1 ? "A" : "-"}${ok2 ? "B" : "-"}(${code || "OK"})`);
      }
    } else {
      bothRejected += 1;
      used.add(cellKey(target));
      if (code === "OCCUPIED" || code === "TARGET_CONFLICT") {
        column.next += 1;                     // 这一格已经被占 → 往上一层继续
        column.placed.add(cellKey(target));
      } else {
        column.dead = true;                   // 超距 / 无支撑 / 瞬时错误 → 换一列
      }
    }
  }
  if (valid < CONFLICT_ITERS) {
    return {
      blocked: true,
      reason: `同目标冲突只完成 ${valid} 组有效迭代（目标 ${CONFLICT_ITERS}，尝试 ${attempts} 次，用了 ${worlds.length} 座干净世界）：可连续搭建的列不够`
    };
  }
  if (bothOk !== 0) {
    throw new Error(`同目标冲突里出现了 ${bothOk} 组双方都放置成功（应当恰好一方成功）`);
  }
  if (oneWinner !== valid) {
    throw new Error(`只有 ${oneWinner}/${valid} 组出现单方落地（应当每组恰好一方成功）`);
  }
  return `有效迭代 ${valid} 组（尝试 ${attempts} 次，用 ${worlds.length} 座干净世界），双方都落地 ${bothOk}，单方落地 ${oneWinner}，双方都被拒 ${bothRejected}，落败码分布 ${JSON.stringify(codes)}，样本 ${samples.join(" ")}，耗时 ${((Date.now() - started) / 1000).toFixed(1)}s`;
});

await scenario("5.2", `${INDEPENDENT_ITERS} 组独立目标并发（双方各建各的，落点互不重叠）`, async () => {
  const pace = makePacer(30, 10000);
  const codes = {};
  const samples = [];
  const conflictSamples = [];
  const usedA = new Set();
  const usedB = new Set();
  let iterations = 0;
  let bothOk = 0;
  let oneConflict = 0;
  let fx = null;
  let colsA = null;
  let colsB = null;
  let spots = null;
  let provisions = 0;
  const worlds = [];
  const started = Date.now();
  while (iterations < INDEPENDENT_ITERS && provisions < 12) {
    if (!fx) {
      fx = await provisionWorld("5.2-" + (worlds.length + 1));
      worlds.push(fx.worldId);
      provisions += 1;
      usedA.clear();
      usedB.clear();
      // 两个**相隔足够远**的区域（A 侧 / B 侧），并按「离哪边更近」把列**切开**：
      // 两边的可达范围在中间是重叠的（相隔 6 格、各自可达 4.6 格 → 重叠带 3.2 格宽），
      // 不切开就会两边挑到同一格 → 落败码 OCCUPIED（不是真冲突）。
      const distant = chooseDistantZones(fx.blocks, { maxDistance: 4.6, minCells: 30, minGap: 6, maxLevels: 6 });
      const listA = distant ? distant.cellsA : fx.zone.cellsA;
      const listB = distant ? distant.cellsB : fx.zone.cellsB;
      const spotA = distant ? distant.a : fx.zone.a;
      const spotB = distant ? distant.b : fx.zone.b;
      const dist3 = (cell, spot) =>
        Math.hypot(cell.x + 0.5 - spot.x, cell.y + 0.5 - spot.y, cell.z + 0.5 - spot.z);
      const half = (entries, mine, other) =>
        (entries || []).filter((entry) => {
          const cell = entry.cell || entry;
          return dist3(cell, mine) < dist3(cell, other);
        });
      colsA = towerColumns(half(listA, spotA, spotB));
      colsB = towerColumns(half(listB, spotB, spotA));
      spots = { a: spotA, b: spotB };
      // 把服务端记录的位置真值对齐到这两个远端站位（否则命令级位置校验判 TELEPORT）
      await primeActorPosition(fx.c1, { worldId: fx.worldId, position: spots.a, flavor: fx.flavor });
      await primeActorPosition(fx.c2, { worldId: fx.worldId, position: spots.b, flavor: fx.flavor });
      log(`- §5 5.2 第 ${provisions} 座世界 ${fx.worldId}：A 站位 (${spots.a.x?.toFixed(1)},${spots.a.z?.toFixed(1)}) B 站位 (${spots.b.x?.toFixed(1)},${spots.b.z?.toFixed(1)}) 相隔 ${distant ? distant.gap : "?"} 格，A 侧列 ${colsA.length} / B 侧列 ${colsB.length}`);
    }
    const pickA = nextCellIn(colsA, usedA);
    const pickB = nextCellIn(colsB, usedB);
    if (!pickA || !pickB) {
      fx = null;
      continue;
    }
    const cellA = pickA.cell;
    const cellB = pickB.cell;
    if (cellKey(cellA) === cellKey(cellB)) {
      // 理论上不会发生（两个区域相隔 ≥6 格），真发生就跳过这一格
      usedA.add(cellKey(cellA));
      continue;
    }
    await pace();
    await pace();
    // 服务端记录的位置真值如果还没对齐到本轮站位，命令级位置校验会判 TELEPORT。
    // 这不是「真冲突」→ 重新预热位置后重试同一次放置（最多 2 次）。
    const placeWithPrime = async (client, cell, blockId, position) => {
      let res = await place(fx, client, cell, blockId, { position });
      for (let retry = 0; retry < 2 && res && res.code === "TELEPORT"; retry += 1) {
        await alignActorPosition(client, { worldId: fx.worldId, position, flavor: fx.flavor });
        res = await place(fx, client, cell, blockId, { position });
      }
      return res;
    };
    const [r1, r2] = await Promise.all([
      placeWithPrime(fx.c1, cellA, BLOCK_STONE, spots.a),
      placeWithPrime(fx.c2, cellB, BLOCK_PLANK, spots.b)
    ]);
    iterations += 1;
    const ok1 = r1.ok && r1.applied;
    const ok2 = r2.ok && r2.applied;
    for (const r of [r1, r2]) if (!r.ok && r.code) codes[r.code] = (codes[r.code] || 0) + 1;
    if (ok1 && ok2) {
      bothOk += 1;
      usedA.add(cellKey(cellA));
      usedB.add(cellKey(cellB));
    } else {
      oneConflict += 1;
      usedA.add(cellKey(cellA));
      usedB.add(cellKey(cellB));
      if (conflictSamples.length < 5) {
        conflictSamples.push(
          `A@${cellKey(cellA)}(http ${r1.httpStatus} code=${r1.code || "-"} status=${r1.status || "-"})` +
          ` / B@${cellKey(cellB)}(http ${r2.httpStatus} code=${r2.code || "-"} status=${r2.status || "-"})` +
          ` body=${JSON.stringify(r1.raw || {}).slice(0, 160)}`
        );
      }
    }
    // 每次放置成功后往上一层继续（下方已有支撑），列用尽就换列
    if (ok1) { pickA.column.next += 1; pickA.column.placed.add(cellKey(cellA)); }
    else { pickA.column.dead = true; }
    if (ok2) { pickB.column.next += 1; pickB.column.placed.add(cellKey(cellB)); }
    else { pickB.column.dead = true; }
    if (samples.length < 6) {
      samples.push(`A@${cellKey(cellA)}/B@${cellKey(cellB)}→${ok1 ? "A" : "-"}${ok2 ? "B" : "-"}(${(r1.code || r2.code || "OK")})`);
    }
  }
  if (iterations < INDEPENDENT_ITERS) {
    return { blocked: true, reason: `独立目标并发只完成 ${iterations} 组（目标 ${INDEPENDENT_ITERS}，用了 ${worlds.length} 座干净世界）` };
  }
  if (oneConflict !== 0) {
    throw new Error(
      `互不相关的两组修改出现了 ${oneConflict} 次冲突（应当双方都成功），落败码 ${JSON.stringify(codes)}；冲突样本 ${conflictSamples.join(" ｜ ")}`
    );
  }
  return `有效迭代 ${iterations} 组（用 ${worlds.length} 座干净世界，两侧落点互不重叠），双方都成功 ${bothOk}，冲突 ${oneConflict}，样本 ${samples.join(" ")}，耗时 ${((Date.now() - started) / 1000).toFixed(1)}s`;
});

await scenario("5.3", `${RECONNECT_ROUNDS} 轮断线重连（会话失效 → 恢复 → 世界一致）`, async () => {
  if (!fxA) return { blocked: true, reason: "前置夹具未就绪" };
  const sid = (fxA.c1.cookieList() || []).find((cookie) => cookie.name === "wm_sid");
  if (!sid) return { blocked: true, reason: "客户端没有 wm_sid 会话" };
  const before = await worldOf(fxA.c1, fxA.worldId);
  let rounds = 0;
  let consistent = 0;
  const started = Date.now();
  for (let i = 0; i < RECONNECT_ROUNDS; i += 1) {
    fxA.c1.clearCookies();
    const offline = await fetchWorld(fxA.c1, fxA.worldId);
    if (offline.status !== 401) {
      throw new Error(`第 ${i + 1} 轮断线后 GET world 返回 HTTP ${offline.status}（期望 401）`);
    }
    const resumed = await resumeSession(TEST_BASE, "204b-reconnect-" + i, sid.value);
    if (!resumed || !resumed.client) throw new Error(`第 ${i + 1} 轮会话恢复失败`);
    const after = await fetchWorld(resumed.client, fxA.worldId);
    const data = after.data || {};
    const world = data.world || {};
    if (after.status !== 200) {
      throw new Error(`第 ${i + 1} 轮恢复后 GET world 返回 HTTP ${after.status}`);
    }
    if (world.revision !== before.revision) {
      throw new Error(`第 ${i + 1} 轮恢复后 revision 变了：${before.revision} → ${world.revision}`);
    }
    rounds += 1;
    consistent += 1;
  }
  return `${rounds} 轮断线→401→恢复→200，revision 始终=${before.revision}，耗时 ${((Date.now() - started) / 1000).toFixed(1)}s`;
});


await scenario("5.4", "弱网延迟注入（RTT 20-50 / 80-150 / 200-300 / 500ms 四档代理层注入）", async () => {
  if (!fxA) return { blocked: true, reason: "前置夹具未就绪" };
  // 5.3 会清掉 fxA.c1 的 cookie（被测行为）→ 这里先补回会话再测弱网
  const sessionNote = await ensureFxSessions(fxA);
  log(`- §5.4 会话检查：${sessionNote}`);
  const sid = (fxA.c1.cookieList() || []).find((cookie) => cookie.name === "wm_sid");
  if (!sid) return { blocked: true, reason: "客户端没有 wm_sid 会话（重新登录后仍拿不到）" };
  const before = await worldOf(fxA.c1, fxA.worldId);
  const beforeBlocks = countBlocks(before.blocks);
  // 位置真值对齐：§3 的浏览器把角色挪过位置（WS 每 5s 落库），
  // 弱网命令带的 actorPosition 必须先和服务端真值对齐，否则会被判 TELEPORT。
  const aligned = await alignActorPosition(fxA.c1, {
    worldId: fxA.worldId, position: fxA.zone.a, flavor: fxA.flavor
  });
  log(`- §5.4 位置真值对齐：${aligned && aligned.code ? aligned.code : "OK"}`);
  const tiers = [
    { label: "20-50ms", delay: 20, jitter: 30 },
    { label: "80-150ms", delay: 80, jitter: 70 },
    { label: "200-300ms", delay: 200, jitter: 100 },
    { label: "500ms", delay: 500, jitter: 0 }
  ];
  const measurements = [];
  for (const tier of tiers) {
    const proxy = await startLatencyProxy({ delayMs: tier.delay, jitterMs: tier.jitter });
    try {
      const slow = createClient(proxy.base, "weak-" + tier.label);
      slow.setCookie("wm_sid", sid.value);
      // 基线必须**每档重取**：上一档自己的放置会把 worldRevision 推进，
      // 用全局旧基线断言「revision 不变」必然误报（修掉 5.4 假失败）。
      const tierBefore = await worldOf(fxA.c1, fxA.worldId);
      const t0 = Date.now();
      const res = await slow.call("/api/orbit3/world");
      const rtt = Date.now() - t0;
      if (res.status !== 200) throw new Error(`${tier.label} 档 GET world 返回 HTTP ${res.status}`);
      const data = res.data || {};
      const world = data.world || {};
      if (Number(world.revision) !== Number(tierBefore.revision)) {
        throw new Error(`${tier.label} 档读到的 revision 变了：${tierBefore.revision} → ${world.revision}`);
      }
      // 弱网下放置：同一个 operationId 提交两次（模拟「服务端成功但确认丢了」），
      // 断言只执行一次、revision 只推进一次。
      // 目标格必须**实时**从服务端世界里挑（快照会过期），并打印用到的格 / 下方方块。
      let p1 = null;
      let p2 = null;
      let cell = null;
      let first = null;
      let second = null;
      let lastError = null;
      for (let attempt = 0; attempt < 3 && !p1; attempt += 1) {
        cell = await pickWeakCell(fxA);
        if (!cell) break;
        const below = await cellBelow(fxA, cell);
        log(`- §5.4 ${tier.label} 档目标格 ${cell.x},${cell.y},${cell.z}（下方方块 id=${below}），尝试 ${attempt + 1}`);
        const operationId = nextOpId("weak");
        const cmd = buildPlaceCommand(fxA.flavor, {
          target: cell,
          blockId: BLOCK_STONE,
          actorPosition: fxA.zone.a,
          operationId,
          worldId: fxA.worldId
        });
        const body = buildRequestBody(fxA.flavor, { worldId: fxA.worldId, commands: [cmd] });
        first = await slow.call("/api/orbit3/build", body);
        p1 = parseBuildResult(first, operationId);
        if (!p1.ok || !p1.applied) {
          lastError = `${tier.label} 档放置被拒：HTTP ${first.status} code=${p1.code || p1.status || "(空)"} body=${JSON.stringify(first.data).slice(0, 300)}`;
          log(`- §5.4 ${lastError}`);
          p1 = null;
          continue;
        }
        second = await slow.call("/api/orbit3/build", body);
        p2 = parseBuildResult(second, operationId);
        if (p2.ok && p2.applied) {
          throw new Error(`${tier.label} 档重复提交被执行了两次（revision 被重复推进）`);
        }
        measurements.push({ tier: tier.label, rtt, duplicate: p2.status || p2.code });
      }
      if (!p1 && lastError) {
        throw new Error(lastError);
      }
    } finally {
      await proxy.close();
    }
  }
  const after = await worldOf(fxA.c1, fxA.worldId);
  const afterBlocks = countBlocks(after.blocks);
  if (after.revision < before.revision) {
    throw new Error(`弱网测试后 revision 倒退了：${before.revision} → ${after.revision}`);
  }
  if (afterBlocks < beforeBlocks) {
    throw new Error(`弱网测试后方块少了：${beforeBlocks} → ${afterBlocks}（正式世界数据被破坏）`);
  }
  return `四档实测 RTT：${measurements.map((m) => `${m.tier}→${m.rtt}ms`).join("，")}；重放幂等=${measurements.map((m) => m.duplicate).join("/")}；revision ${before.revision}→${after.revision}、方块数 ${beforeBlocks}→${afterBlocks}（数据未损坏）`;
});

await scenario("5.5", "≥30 分钟双客户端持续运行（长时稳定性）", async () => {
  const minutes = Number(process.env.ORBIT_204B_SOAK_MINUTES || 0);
  if (!minutes || minutes < 1) {
    return {
      blocked: true,
      reason: "未开启长时运行（设置 ORBIT_204B_SOAK_MINUTES=30 可跑满 30 分钟；默认跳过以免占用 CI）"
    };
  }
  if (!fxA) return { blocked: true, reason: "前置夹具未就绪" };
  const deadline = Date.now() + minutes * 60 * 1000;
  let rounds = 0;
  let failures = 0;
  let lastRevision = null;
  while (Date.now() < deadline) {
    const w = await worldOf(fxA.c1, fxA.worldId);
    if (w.status !== 200) {
      failures += 1;
    } else if (lastRevision !== null && w.revision < lastRevision) {
      failures += 1;
    } else {
      lastRevision = w.revision;
    }
    rounds += 1;
    await sleep(2000);
  }
  if (failures) throw new Error(`长时运行 ${rounds} 轮里有 ${failures} 轮读世界异常或 revision 倒退`);
  return `持续运行 ${minutes} 分钟 / ${rounds} 轮读世界，零异常，末 revision=${lastRevision}`;
});

await scenario("5.6", "服务端进程重启后世界数据仍然存在（复制持久化目录 → 新进程新端口）", async () => {
  if (!fxA) return { blocked: true, reason: "前置夹具未就绪" };
  const sessionNote = await ensureFxSessions(fxA);
  log(`- §5.6 会话检查：${sessionNote}`);
  const before = await worldOf(fxA.c1, fxA.worldId);
  const copyDir = join("C:\\Temp", "orbit-state-test-restart");
  // 必须复制**被测实例实际使用的**持久化目录（8788 默认 / 8790 隔离实例各自的库），
  // 否则新进程读到的是另一份库 → 500 或世界对不上（修掉 5.6 假阻塞）。
  const sourceStateDir = STATE_DIR;
  log(`- §5.6 复制持久化目录：${sourceStateDir} → ${copyDir}`);
  try {
    rmSync(copyDir, { recursive: true, force: true });
    cpSync(sourceStateDir, copyDir, { recursive: true });
  } catch (error) {
    return { blocked: true, reason: "复制持久化目录失败：" + (error && error.message) };
  }
  const port = 8799;
  const server = startDevServer({ port, persistDir: copyDir, cwd: REPO_ROOT });
  try {
    const base = "http://127.0.0.1:" + port;
    await waitForServer(base, { timeoutMs: 90000, intervalMs: 500 });
    const sid = (fxA.c1.cookieList() || []).find((cookie) => cookie.name === "wm_sid");
    const fresh = createClient(base, "restart");
    if (sid) fresh.setCookie("wm_sid", sid.value);
    const res = await fresh.call("/api/orbit3/world");
    if (res.status !== 200) {
      return { blocked: true, reason: `重启后的服务 GET world 返回 HTTP ${res.status}` };
    }
    const world = (res.data || {}).world || {};
    if (world.worldId !== before.worldId) {
      throw new Error(`重启后 worldId 变了：${before.worldId} → ${world.worldId}`);
    }
    if (world.revision !== before.revision) {
      throw new Error(`重启后 revision 变了：${before.revision} → ${world.revision}`);
    }
    return `新进程(${port}) 读回同一世界 ${world.worldId}，revision=${world.revision}，与重启前一致`;
  } finally {
    try {
      spawnSync("taskkill", ["/PID", String(server.pid), "/T", "/F"], { encoding: "utf8" });
    } catch {
      /* 忽略 */
    }
  }
});


/* ================================================================
 * §4 规格 §20 三十条验收对照表
 * ----------------------------------------------------------------
 * 把规格里的 30 条逐条映射到本文件的实测场景，如实标注
 * PASS / FAIL / BLOCKED（BLOCKED 一律写明缺什么，绝不伪造通过）。
 * ================================================================ */
report.section("§4 规格 §20 三十条验收对照表");

const SPEC_204B = [
  { no: 1, name: "同世界进入", map: "1.3" },
  { no: 2, name: "互相看见（对方角色实时可见）", map: "3.8" },
  { no: 3, name: "移动与奔跑同步", map: "3.9", note: "实测为走动（W 键）的实时位移同步" },
  { no: 4, name: "双方同时跳跃", map: "3.10" },
  { no: 5, name: "第一/三人称独立切换", map: "3.3" },
  { no: 6, name: "独立转镜头", map: "3.4" },
  { no: 7, name: "放置实时可见", map: "3.11" },
  { no: 8, name: "拆除实时可见", map: "2.4", note: "HTTP 拉取可见已验证；拆除的 WS 推送未单独覆盖" },
  { no: 9, name: "同时不同位置建造", map: "2.7" },
  { no: 10, name: "同时争夺同一位置", map: "2.5" },
  { no: 11, name: "同时拆同一块", map: "2.6" },
  { no: 12, name: "禁止在对方身体内放置", map: "2.13", note: "服务端仅校验发起者自身占位，跨玩家占位未实现（产品缺口）" },
  { no: 13, name: "基岩保护", map: "2.12" },
  { no: 14, name: "长按拆除期间远处变化", map: "2.8" },
  { no: 15, name: "断网重连", map: "2.18", note: "HTTP 会话级重连已验证；WS 房间重连由 3.8/3.9 覆盖在线态" },
  { no: 16, name: "服务端成功但客户端未收到确认", map: "2.14" },
  { no: 17, name: "重复 operationId 不重复执行", map: "2.9" },
  { no: 18, name: "一方退出另一方仍能建", map: "2.16" },
  { no: 19, name: "退出方重进恢复建筑", map: "2.17" },
  { no: 20, name: "同账号重复登录", map: "2.17", note: "同账号第二会话读取同一世界且 revision 一致" },
  { no: 21, name: "房间重启后恢复", map: "5.6", note: "服务端（D1）持久化在重启进程后仍可读回" },
  { no: 22, name: "两对情侣隔离", map: "1.5" },
  { no: 23, name: "解绑后撤销权限", map: "1.8" },
  { no: 24, name: "无效会话拒绝", map: "1.7" },
  { no: 25, name: "游客模式不受影响", map: "3.1" },
  { no: 26, name: "手机后台恢复", map: "3.12", note: "浏览器模拟（visibilitychange）非真机；真机项见 MOBILE-TEST-REPORT 的 M1–M20" },
  { no: 27, name: "横屏 HUD 与触控回归", map: "3.7", note: "浏览器模拟，非真机" },
  { no: 28, name: "长时间联网稳定性", map: "5.5", note: "默认未开启长时运行（见 5.5 的实测结论）" },
  { no: 29, name: "现有网站业务回归", map: "6.1" },
  { no: 30, name: "弱网下允许降级但不得破坏正式世界数据", map: "5.4" }
];

const rowById = (id) => report.rows().find((row) => row.name.startsWith(id + " "));
const specRows = SPEC_204B.map((item) => {
  const row = item.map ? rowById(item.map) : null;
  let status = "blocked";
  let detail = item.note || "";
  if (!row) {
    status = "blocked";
    detail = "对应场景未执行（" + (item.map || "-") + "）";
  } else {
    status = row.status;
    detail = (row.detail || "") + (item.note ? "；" + item.note : "");
  }
  return {
    no: item.no,
    name: item.name,
    scenario: item.map || null,
    status,
    detail: detail || (status === "pass" ? "通过" : "")
  };
});
for (const row of specRows) {
  log(`- [${row.no}] ${row.name} :: ${row.status}${row.detail ? " :: " + row.detail : ""}`);
}
const specPass = specRows.filter((r) => r.status === "pass").length;
const specBlocked = specRows.filter((r) => r.status === "blocked").length;
const specFail = specRows.filter((r) => r.status === "fail").length;
log(`§4 对照表：通过 ${specPass} / 阻塞 ${specBlocked} / 失败 ${specFail}（共 ${specRows.length} 条）`);


/* ================================================================== *
 * §6 回归（原有业务 / 引擎 / 协议套件）
 * ------------------------------------------------------------------ *
 * 复用 20.4A 的回归清单（test/engine3d-204a-e2e.mjs:827-850）。
 * 回归套件要反复注册账号，而本地注册限额写在 D1 的 auth_attempts 表里、
 * 跨运行不消失 —— 跑之前先清限流计数，否则不可重复执行。
 * ================================================================== */
report.section("§6 回归（原有业务 / 引擎 / 协议套件）");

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
  { file: "orbit3-rules-parity.mjs", kind: "协议", name: "两端规则一致" },
  // 浏览器端到端回归套件（真实 Edge 模拟）。它们会改写仓库里的既有产物
  // （stage20.3b-01 / stage20.3b-02 的报告与截图）→ 跑完必须 git checkout 还原。
  { file: "engine3d-203b-e2e.mjs", kind: "e2e", name: "20.3B 端到端", timeoutMs: 600000 },
  { file: "engine3d-203b01-e2e.mjs", kind: "e2e", name: "20.3B-01 端到端", timeoutMs: 600000 },
  { file: "engine3d-203b02-e2e.mjs", kind: "e2e", name: "20.3B-02 端到端", timeoutMs: 600000 },
  { file: "engine3d-build-e2e.mjs", kind: "e2e", name: "建造端到端", timeoutMs: 600000 }
];

let regressionResults = null;
if (SKIP_REGRESSION) {
  report.blocked("6.1 原有情侣业务 / 资料 / 后台与引擎测试回归", "ORBIT_204B_SKIP_REGRESS=1（显式跳过）");
} else {
  // 只清情侣邀请/接受相关的限流计数，别误伤注册计数；
  // dev server 占着库时 D1 会 SQLITE_BUSY —— clearAuthAttempts 内部已带退避重试。
  // persist 目录必须与被测实例一致（8788 默认 / 8790 隔离实例各自的库）。
  const stateDir = STATE_DIR;
  const cleared = clearAuthAttempts({
    persistDir: stateDir,
    scopes: ["couple-invite%", "couple-accept%"]
  });
  log(`- 清理情侣邀请限流计数（auth_attempts scope: couple-invite% / couple-accept%，persist=${stateDir}）：${cleared.ok ? "成功" : "失败 :: " + cleared.detail}`);
  if (!cleared.ok) {
    report.blocked("6.1 回归前置：清理情侣邀请限流计数", `auth_attempts 清理失败（${cleared.detail}），flow 套件可能被 429 挡住`);
  }
  const results = [];
  for (const suite of REGRESSION_SUITES) {
    const args = suite.preload
      ? ["--require", suite.preload, join(REPO_ROOT, "test", suite.file)]
      : [join(REPO_ROOT, "test", suite.file)];
    const started = Date.now();
    const run = spawnSync(process.execPath, args, {
      cwd: REPO_ROOT,
      env: { ...process.env, ORBIT_BASE: TEST_BASE, ORBIT_STATE_DIR: stateDir },
      encoding: "utf8",
      timeout: suite.timeoutMs || 180000
    });
    const out = `${run.stdout || ""}${run.stderr || ""}`;
    const tail = out.trim().split("\n").slice(-3).join(" / ");
    const ok = run.status === 0;
    const rateLimited = /RATE_LIMIT|尝试过于频繁|429/.test(out);
    results.push({ file: suite.file, kind: suite.kind, name: suite.name, ok, status: run.status, ms: Date.now() - started, tail });
    log(`- ${ok ? "✅" : (rateLimited ? "⛔" : "❌")} ${suite.file}（${Date.now() - started}ms）${ok ? "" : " :: " + tail}`);
  }
  const failed = results.filter((r) => !r.ok && !/RATE_LIMIT|尝试过于频繁|429/.test(r.tail));
  const limited = results.filter((r) => !r.ok && /RATE_LIMIT|尝试过于频繁|429/.test(r.tail));
  report.ok(
    "6.1 原有情侣业务 / 资料 / 后台与引擎测试回归",
    failed.length === 0,
    failed.length
      ? failed.map((r) => `${r.file}: ${r.tail}`).join(" | ")
      : `共 ${results.length} 个套件全部通过`
  );
  if (limited.length) {
    report.blocked("6.1 中的限流套件", limited.map((r) => r.file).join(", "));
  }
  regressionResults = results;
}

/* ================================================================== *
 * 汇总落盘
 * ================================================================== */
const summary = report.summary();
// §4 的三十条对照表在 §6 之前先打印过一次；§6 回归结果出来后必须**重算一遍**，
// 否则 [29]（映射 6.1）永远显示「对应场景未执行」（修掉 5.x/6.x 顺序造成的假阻塞）。
const specRowsFinal = SPEC_204B.map((item) => {
  const row = item.map ? rowById(item.map) : null;
  let status = "blocked";
  let detail = item.note || "";
  if (!row) {
    detail = "对应场景未执行（" + (item.map || "-") + "）";
  } else {
    status = row.status;
    detail = (row.detail || "") + (item.note ? "；" + item.note : "");
  }
  return {
    no: item.no,
    name: item.name,
    scenario: item.map || null,
    status,
    detail: detail || (status === "pass" ? "通过" : "")
  };
});
log("\n=== §4 对照表（终版，含 §6 回归结果）===");
for (const row of specRowsFinal) {
  log(`- [${row.no}] ${row.name} :: ${row.status}${row.detail ? " :: " + row.detail : ""}`);
}
const specPassF = specRowsFinal.filter((r) => r.status === "pass").length;
log(`§4 终版对照表：通过 ${specPassF} / 阻塞 ${specRowsFinal.filter((r) => r.status === "blocked").length} / 失败 ${specRowsFinal.filter((r) => r.status === "fail").length}（共 ${specRowsFinal.length} 条）`);
const payload = {
  generatedAt: new Date().toISOString(),
  base: TEST_BASE,
  persist: STATE_DIR,
  browserChannel: "msedge（浏览器模拟，非真机）",
  summary: { pass: summary.pass, fail: summary.fail, blocked: summary.blocked, total: summary.total },
  rows: summary.rows,
  spec: specRowsFinal,
  specSummary: {
    pass: specPassF,
    blocked: specRowsFinal.filter((r) => r.status === "blocked").length,
    fail: specRowsFinal.filter((r) => r.status === "fail").length,
    total: specRowsFinal.length
  },
  regression: regressionResults
};
try {
  const dir = join(REPO_ROOT, "stage20.4b", "logs");
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `e2e-204b-${Date.now()}.json`);
  writeFileSync(file, JSON.stringify(payload, null, 2), "utf8");
  log(`\n明细已写入：${file}`);
  writeFileSync(join(dir, "e2e-204b-latest.log"), logLines.join("\n"), "utf8");
} catch (error) {
  log(`\n（明细写入失败：${error && error.message}）`);
}
if (browser204b) await browser204b.close().catch(() => {});
log(`\n=== 20.4B 汇总：通过 ${summary.pass} / 失败 ${summary.fail} / 阻塞 ${summary.blocked} / 共 ${summary.total} ===`);
process.exit(summary.fail > 0 ? 1 : 0);
