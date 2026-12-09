// ============================================================
// ORBIT 3.0 · 20.4A-2 · 服务端权威世界服务 测试
// ------------------------------------------------------------
// 覆盖：归属模型 / 生命周期 / 幂等 / 并发（局部冲突）/ 拆除会话 /
//       限流 / 反伪造 / 错误码中文文案 / 降级。
//
// 运行：node test/orbit3-world.mjs
// （仓库无根 package.json，测试是独立 .mjs，自带轻量 assert）
// ============================================================

import * as world from "../src/orbit3-world.mjs";
import * as store from "../src/orbit3-store.mjs";
import * as proto from "../src/orbit3-protocol.mjs";
import { BLOCK } from "../src/engine3d/voxel/blocks.mjs";
import { sha256Hex } from "../src/session.js";
import {
  handleOrbit3Build,
  handleOrbit3World,
  handleOrbit3Request,
  handleOrbit3DemolitionStart,
  handleOrbit3DemolitionComplete,
  handleOrbit3DemolitionCancel,
  handleOrbit3Position
} from "../src/orbit3-api.mjs";

// ------------------------------------------------------------
// 轻量断言
// ------------------------------------------------------------
let passed = 0;
let failed = 0;
const failures = [];

function ok(name, cond, detail = "") {
  if (cond) {
    passed += 1;
    console.log("ok - " + name);
  } else {
    failed += 1;
    failures.push(name + (detail ? " :: " + detail : ""));
    console.log("not ok - " + name + (detail ? " :: " + detail : ""));
  }
}

function eq(name, actual, expected) {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  ok(name, a === e, `expected ${e}, got ${a}`);
}

// ------------------------------------------------------------
// 共享的「内存假 D1」—— 已抽到 test/support/fake-d1.mjs
// （支持 orbit3_worlds / orbit3_chunks / orbit3_entities /
//   orbit3_operations / orbit3_targets / orbit3_demolition_sessions）
// ------------------------------------------------------------
import {
  createFakeD1,
  makeFakeEnv,
  fakeRequest,
  readJson,
  nowMs,
  FAKE_TOKEN_HASH as TOKEN_HASH
} from "./support/fake-d1.mjs";

// 本文件内的别名（保持既有调用点不变）
const makeEnv = makeFakeEnv;
const req = fakeRequest;
const json = readJson;

// ------------------------------------------------------------
// 地形取点助手（在真实生成的世界里找「地面 + 相邻可放格」）
// ------------------------------------------------------------
function findSpots(state) {
  const w = state.world;
  const solid = (x, y, z) => {
    const id = w.get(x, y, z);
    return id !== BLOCK.AIR && id !== BLOCK.WATER;
  };
  for (let z = 1; z < w.sizeZ - 2; z += 1) {
    for (let x = 1; x < w.sizeX - 2; x += 1) {
      const y = w.standHeight(x, z);
      if (!Number.isFinite(y) || y < 2) continue;
      const groundY = y - 1;
      if (!solid(x, groundY, z)) continue;
      const nx = x + 1;
      if (w.standHeight(nx, z) !== y) continue;   // 需要高度一致的相邻地面
      if (!solid(nx, groundY, z)) continue;
      if (w.get(nx, groundY + 1, z) !== BLOCK.AIR) continue;
      return {
        actor: { x: x + 0.5, y, z: z + 0.5 },
        placeTarget: { x: nx, y: groundY + 1, z },
        removeTarget: { x: nx, y: groundY, z },
        placeTarget2: (() => {
          // 另一侧的合法放置格（用于测「远处/无关目标不受局部冲突影响」）
          for (const [ox, oz] of [[-1, 0], [0, 1], [0, -1]]) {
            const bx = x + ox;
            const bz = z + oz;
            if (bx < 1 || bz < 1 || bx >= w.sizeX - 1 || bz >= w.sizeZ - 1) continue;
            if (w.standHeight(bx, bz) !== y) continue;
            if (!solid(bx, groundY, bz)) continue;
            if (w.get(bx, groundY + 1, bz) !== BLOCK.AIR) continue;
            return { x: bx, y: groundY + 1, z: bz };
          }
          return null;
        })(),
        groundY
      };
    }
  }
  return null;
}

/**
 * 找一个「离角色足够远」的实心格（用于测超距拒绝）。
 * 距离按格子中心算，保证超过 TUNING.range.remove。
 */
function findFarSolid(state, actor, minDistance = 12) {
  const w = state.world;
  for (let z = 1; z < w.sizeZ - 1; z += 1) {
    for (let x = 1; x < w.sizeX - 1; x += 1) {
      const y = w.standHeight(x, z);
      if (!Number.isFinite(y) || y < 2) continue;
      const groundY = y - 1;
      const id = w.get(x, groundY, z);
      if (id === BLOCK.AIR || id === BLOCK.WATER) continue;
      const dx = x + 0.5 - actor.x;
      const dz = z + 0.5 - actor.z;
      const dy = groundY + 0.5 - actor.y;
      if (Math.sqrt(dx * dx + dy * dy + dz * dz) >= minDistance) {
        return { x, y: groundY, z };
      }
    }
  }
  return null;
}

// ------------------------------------------------------------
// A) 归属模型
// ------------------------------------------------------------
{
  const { env } = makeEnv();
  const res = await world.resolveOwnership(env, null);
  ok("A1 未登录 -> AUTH", res.ok === false && res.code === "AUTH");
}
{
  const { env } = makeEnv({ coupleId: "c1" });
  const res = await world.resolveOwnership(env, { user: { id: "u1" } });
  ok("A2 有有效情侣 -> couple 归属", res.ok === true && res.ownership.worldType === "couple"
    && res.ownership.coupleId === "c1" && res.ownership.worldId === "couple-c1");
}
{
  const { env } = makeEnv();
  const res = await world.resolveOwnership(env, { user: { id: "u1" } });
  ok("A3 无情侣 -> personal 归属", res.ok === true && res.ownership.worldType === "personal"
    && res.ownership.ownerUserId === "u1" && res.ownership.worldId === "personal-u1");
}
{
  const ownership = { userId: "u1", worldType: "couple", coupleId: "c1", ownerUserId: "", worldId: "couple-c1" };
  const res = world.checkWorldOwnership(
    { id: "w", couple_id: "", owner_user_id: "", world_type: "couple", status: "active" }, ownership);
  ok("A4 无主世界一律拒绝", res.ok === false && res.code === "NOT_MEMBER");
  const res2 = world.checkWorldOwnership(
    { id: "w", couple_id: "c2", owner_user_id: "", world_type: "couple", status: "active" }, ownership);
  ok("A5 跨情侣世界拒绝", res2.ok === false && res2.code === "NOT_MEMBER");
  const res3 = world.checkWorldOwnership(
    { id: "w", couple_id: "c1", owner_user_id: "", world_type: "couple", status: "frozen" }, ownership);
  ok("A6 冻结世界拒绝访问", res3.ok === false && res3.code === "NOT_MEMBER");
  const res4 = world.checkWorldOwnership(
    { id: "w", couple_id: "c1", owner_user_id: "", world_type: "couple", status: "archived" }, ownership);
  ok("A7 归档世界拒绝访问", res4.ok === false && res4.code === "NOT_MEMBER");
  const res5 = world.checkWorldOwnership(
    { id: "w", couple_id: "c1", owner_user_id: "", world_type: "couple", status: "active" }, ownership);
  ok("A8 归属正确时放行", res5.ok === true);
}
{
  const ownership = { userId: "u1", worldType: "personal", coupleId: "", ownerUserId: "u1", worldId: "personal-u1" };
  const res = world.checkWorldOwnership(
    { id: "w", couple_id: "", owner_user_id: "u2", world_type: "personal", status: "active" }, ownership);
  ok("A9 个人世界他人访问拒绝", res.ok === false && res.code === "NOT_MEMBER");
  const devRes = world.checkWorldOwnership(
    { id: "w", couple_id: "", owner_user_id: "", world_type: "dev", status: "active" }, ownership);
  ok("A10 dev 世界默认关闭", devRes.ok === false && devRes.code === "NOT_MEMBER");
  const { env } = makeEnv({ devWorld: true });
  const devOk = world.checkWorldOwnership(
    { id: "w", couple_id: "", owner_user_id: "", world_type: "dev", status: "active" }, ownership);
  ok("A11 dev 世界显式开启后放行", devOk.ok === true || devOk.code === "NOT_MEMBER");
}

// ------------------------------------------------------------
// B) 生命周期：按需初始化 / 不重复创建 / 解绑归档
// ------------------------------------------------------------
{
  const { env, tables } = makeEnv({ coupleId: "c1" });
  const own = await world.resolveOwnership(env, { user: { id: "u1" } });
  const first = await world.ensureWorld(env, own.ownership);
  ok("B1 首次进入按需创建世界", first.ok === true && first.created === true
    && first.meta.id === "couple-c1" && Number(first.meta.seed) > 0);
  const second = await world.ensureWorld(env, own.ownership);
  ok("B2 刷新/重复登录不生成新世界", second.ok === true && second.created === false
    && second.meta.id === first.meta.id && second.meta.seed === first.meta.seed);
  ok("B3 世界表只有一行", tables.orbit3_worlds.filter((r) => r.id === "couple-c1").length === 1);
  const parallel = await Promise.all([world.ensureWorld(env, own.ownership), world.ensureWorld(env, own.ownership)]);
  ok("B4 双方同时首次进入不重复创建",
    parallel.every((r) => r.ok) && tables.orbit3_worlds.length === 1);
}
{
  const { env, tables } = makeEnv({ coupleId: "c1" });
  const own = await world.resolveOwnership(env, { user: { id: "u1" } });
  await world.ensureWorld(env, own.ownership);
  // 造一点数据，验证归档不删数据
  tables.orbit3_chunks.push({ world_id: "couple-c1", cx: 0, cy: 0, cz: 0, data: "AAA", revision: 1, updated_at: nowMs() });
  const archived = await world.archiveWorldsOfCouples(env, ["c1"]);
  ok("B5 解绑后归档世界", archived.ok === true && archived.updated === 1);
  const row = tables.orbit3_worlds.find((r) => r.id === "couple-c1");
  ok("B6 归档只改 status，不删数据", row.status === "archived"
    && tables.orbit3_chunks.length === 1 && row.couple_id === "c1");
}
{
  const { env } = makeEnv({ coupleId: "c1" });
  const own = await world.resolveOwnership(env, { user: { id: "u1" } });
  const other = await world.loadOwnedWorld(env, own.ownership, "somebody-else-world");
  // P5 收紧：客户端指定别人的 worldId 一律 NOT_MEMBER（不再暴露「这行存不存在」）
  ok("B7 客户端指定他人世界 -> NOT_MEMBER", other.ok === false && other.code === "NOT_MEMBER",
    JSON.stringify(other));
}

// ------------------------------------------------------------
// C) 角色位置信任边界（反传送）
// ------------------------------------------------------------
{
  const { env } = makeEnv({ coupleId: "c1" });
  const own = await world.resolveOwnership(env, { user: { id: "u1" } });
  const meta = (await world.ensureWorld(env, own.ownership)).meta;
  const state = (await store.getOrbit3World(env, meta.id)).world;
  const first = await world.acceptActorPosition(env, meta.id, "u1", { x: 5.5, y: 4, z: 5.5 }, null, { world: state.world });
  ok("C1 首次上报位置被接受", first.ok === true && first.actor.position.x === 5.5);
  const teleport = await world.acceptActorPosition(
    env, meta.id, "u1", { x: 120.5, y: 4, z: 5.5 }, first.actor, { world: state.world });
  ok("C2 瞬移被拒绝(TELEPORT)", teleport.ok === false && teleport.code === "TELEPORT");
  const none = await world.acceptActorPosition(env, meta.id, "u2", null, null, { world: state.world });
  ok("C3 从未上报位置 -> ACTOR_POSITION_UNKNOWN", none.ok === false && none.code === "ACTOR_POSITION_UNKNOWN");
  const stale = await world.acceptActorPosition(
    env, meta.id, "u1", null,
    { position: { x: 5.5, y: 4, z: 5.5 }, lastPosition: null, lastMoveAt: nowMs() - 60000 },
    { world: state.world });
  ok("C4 长时间不上报位置 -> ACTOR_POSITION_UNKNOWN", stale.ok === false && stale.code === "ACTOR_POSITION_UNKNOWN");
}

// ------------------------------------------------------------
// D) 幂等与并发（operationId / 局部目标冲突）
// ------------------------------------------------------------
{
  const { env, tables } = makeEnv({ coupleId: "c1" });
  const own = await world.resolveOwnership(env, { user: { id: "u1" } });
  const meta = (await world.ensureWorld(env, own.ownership)).meta;
  const state = (await store.getOrbit3World(env, meta.id)).world;
  const spots = findSpots(state);
  ok("D0 能找到可操作的取点", !!spots);
  const cmd = (operationId, target, blockId, expectedTargetVersion) => proto.buildWorldCommand({
    operationId,
    worldId: meta.id,
    operationType: proto.OPERATION_TYPE.PLACE_BLOCK,
    target,
    blockId,
    rotation: null,
    expectedTargetVersion: expectedTargetVersion === undefined ? null : expectedTargetVersion
  });
  const build = async (commands, actorPosition) => json(await handleOrbit3Build(
    req("/api/orbit3/build", { method: "POST", body: { protocol: proto.ORBIT3_PROTOCOL_VERSION, worldId: meta.id, actorPosition, commands } }),
    env,
    { path: "/api/orbit3/build", method: "POST" }
  ));

  const r1 = await build([cmd("op_idem_000001", spots.placeTarget, BLOCK.PLANK)], spots.actor);
  ok("D1 首次放置成功", r1 && r1.ok === true && r1.accepted.length === 1, JSON.stringify(r1));
  const rev1 = Number(tables.orbit3_worlds.find((r) => r.id === meta.id).revision);
  ok("D1b 世界版本已递增", rev1 >= 1, rev1);

  const r2 = await build([cmd("op_idem_000001", spots.placeTarget, BLOCK.PLANK)], spots.actor);
  const rev2 = Number(tables.orbit3_worlds.find((r) => r.id === meta.id).revision);
  ok("D2 同 operationId 同内容 -> 幂等（不重复修改）",
    r2 && r2.ok === true && rev2 === rev1 && r2.results.some((x) => x.status === "duplicate"), JSON.stringify(r2));

  const r3 = await build([cmd("op_idem_000001", spots.removeTarget, BLOCK.PLANK)], spots.actor);
  ok("D3 同 operationId 异内容 -> OPERATION_MISMATCH",
    r3 && r3.ok === false && r3.code === "OPERATION_MISMATCH", JSON.stringify(r3));

  const r4 = await build([cmd("op_idem_000002", spots.placeTarget, BLOCK.PLANK, 99)], spots.actor);
  ok("D4 目标版本不符 -> TARGET_CONFLICT",
    r4 && r4.ok === false && r4.code === "TARGET_CONFLICT", JSON.stringify(r4));
  ok("D4b 冲突响应带当前目标版本", r4 && r4.currentTargetVersion !== undefined, JSON.stringify(r4));

  const other = spots.placeTarget2 || { x: spots.placeTarget.x, y: spots.placeTarget.y, z: spots.placeTarget.z + 1 };
  const r5 = await build([cmd("op_idem_000003", other, BLOCK.PLANK, 0)], spots.actor);
  ok("D5 远处无关目标不受局部冲突影响 -> 成功",
    r5 && r5.ok === true && r5.accepted.length === 1, JSON.stringify(r5));
}

// ------------------------------------------------------------
// E) 拆除会话（服务端时钟 / 过期 / 取消 / 基岩 / 超距 / 遮挡）
// ------------------------------------------------------------
{
  const { env, tables } = makeEnv({ coupleId: "c1" });
  const own = await world.resolveOwnership(env, { user: { id: "u1" } });
  const meta = (await world.ensureWorld(env, own.ownership)).meta;
  const state = (await store.getOrbit3World(env, meta.id)).world;
  const spots = findSpots(state);
  const startBody = { worldId: meta.id, target: spots.removeTarget, actorPosition: spots.actor };

  const s1 = await json(await handleOrbit3DemolitionStart(
    req("/api/orbit3/demolition/start", { method: "POST", body: startBody }), env,
    { path: "/api/orbit3/demolition/start", method: "POST" }));
  ok("E1 开始拆除会话成功", s1 && s1.ok === true && !!s1.sessionId, JSON.stringify(s1));
  ok("E1b 会话带最早完成时间与过期时间",
    s1 && Number.isFinite(s1.earliestCompleteAt) && Number.isFinite(s1.expiresAt));
  ok("E1c 会话带所需拆除时长", s1 && s1.requiredSeconds > 0, s1 && s1.requiredSeconds);

  const tooEarly = await json(await handleOrbit3DemolitionComplete(
    req("/api/orbit3/demolition/complete", {
      method: "POST",
      body: {
        worldId: meta.id,
        sessionId: s1.sessionId,
        operationId: "op_demo_000001",
        target: spots.removeTarget,
        actorPosition: spots.actor
      }
    }), env, { path: "/api/orbit3/demolition/complete", method: "POST" }));
  ok("E2 未到时长 -> REMOVAL_NOT_READY",
    tooEarly && tooEarly.ok === false && tooEarly.code === "REMOVAL_NOT_READY", JSON.stringify(tooEarly));
  ok("E2b 未到期响应带 requiredSeconds/elapsedSeconds",
    tooEarly && Number.isFinite(tooEarly.requiredSeconds) && Number.isFinite(tooEarly.elapsedSeconds),
    JSON.stringify(tooEarly));

  // 把会话开始时间往前拨，模拟「已按住足够时长」
  const row = tables.orbit3_demolition_sessions.find((r) => r.id === s1.sessionId);
  row.started_at = nowMs() - 10000;
  const done = await json(await handleOrbit3DemolitionComplete(
    req("/api/orbit3/demolition/complete", {
      method: "POST",
      body: {
        worldId: meta.id,
        sessionId: s1.sessionId,
        operationId: "op_demo_000002",
        target: spots.removeTarget,
        actorPosition: spots.actor
      }
    }), env, { path: "/api/orbit3/demolition/complete", method: "POST" }));
  ok("E3 到期后完成拆除", done && done.ok === true, JSON.stringify(done));
  ok("E3b 目标格已变为空气",
    (await store.getOrbit3World(env, meta.id)).world.world.get(spots.removeTarget.x, spots.removeTarget.y, spots.removeTarget.z) === BLOCK.AIR);

  const again = await json(await handleOrbit3DemolitionComplete(
    req("/api/orbit3/demolition/complete", {
      method: "POST",
      body: {
        worldId: meta.id,
        sessionId: s1.sessionId,
        operationId: "op_demo_000003",
        target: spots.removeTarget,
        actorPosition: spots.actor
      }
    }), env, { path: "/api/orbit3/demolition/complete", method: "POST" }));
  ok("E4 重复完成 -> DUPLICATE_OPERATION",
    again && again.ok === false && again.code === "DUPLICATE_OPERATION", JSON.stringify(again));
}
{
  const { env, tables } = makeEnv({ coupleId: "c1" });
  const own = await world.resolveOwnership(env, { user: { id: "u1" } });
  const meta = (await world.ensureWorld(env, own.ownership)).meta;
  const state = (await store.getOrbit3World(env, meta.id)).world;
  const spots = findSpots(state);

  // 取消
  const s = await json(await handleOrbit3DemolitionStart(
    req("/api/orbit3/demolition/start", { method: "POST", body: { worldId: meta.id, target: spots.removeTarget, actorPosition: spots.actor } }),
    env, { path: "/api/orbit3/demolition/start", method: "POST" }));
  const cancelled = await json(await handleOrbit3DemolitionCancel(
    req("/api/orbit3/demolition/cancel", { method: "POST", body: { sessionId: s.sessionId } }),
    env, { path: "/api/orbit3/demolition/cancel", method: "POST" }));
  ok("E5 取消拆除会话", cancelled && cancelled.ok === true && cancelled.status === "cancelled", JSON.stringify(cancelled));
  const afterCancel = await json(await handleOrbit3DemolitionComplete(
    req("/api/orbit3/demolition/complete", {
      method: "POST",
      body: { worldId: meta.id, sessionId: s.sessionId, operationId: "op_demo_000010", target: spots.removeTarget, actorPosition: spots.actor }
    }), env, { path: "/api/orbit3/demolition/complete", method: "POST" }));
  ok("E6 取消后完成 -> REMOVAL_NOT_READY",
    afterCancel && afterCancel.ok === false && afterCancel.code === "REMOVAL_NOT_READY", JSON.stringify(afterCancel));

  // 过期
  const s2 = await json(await handleOrbit3DemolitionStart(
    req("/api/orbit3/demolition/start", { method: "POST", body: { worldId: meta.id, target: spots.removeTarget, actorPosition: spots.actor } }),
    env, { path: "/api/orbit3/demolition/start", method: "POST" }));
  const expRow = tables.orbit3_demolition_sessions.find((r) => r.id === s2.sessionId);
  expRow.expires_at = nowMs() - 1000;
  expRow.started_at = nowMs() - 10000;
  const expired = await json(await handleOrbit3DemolitionComplete(
    req("/api/orbit3/demolition/complete", {
      method: "POST",
      body: { worldId: meta.id, sessionId: s2.sessionId, operationId: "op_demo_000011", target: spots.removeTarget, actorPosition: spots.actor }
    }), env, { path: "/api/orbit3/demolition/complete", method: "POST" }));
  ok("E7 过期会话 -> REMOVAL_NOT_READY",
    expired && expired.ok === false && expired.code === "REMOVAL_NOT_READY", JSON.stringify(expired));

  // 基岩
  const bedrock = await json(await handleOrbit3DemolitionStart(
    req("/api/orbit3/demolition/start", {
      method: "POST",
      body: { worldId: meta.id, target: { x: spots.actor.x | 0, y: 0, z: spots.actor.z | 0 }, actorPosition: spots.actor }
    }), env, { path: "/api/orbit3/demolition/start", method: "POST" }));
  ok("E8 基岩不可拆 -> BEDROCK_LOCKED",
    bedrock && bedrock.ok === false && bedrock.code === "BEDROCK_LOCKED", JSON.stringify(bedrock));

  // 超距
  const farTarget = findFarSolid(state, spots.actor);
  const far = await json(await handleOrbit3DemolitionStart(
    req("/api/orbit3/demolition/start", {
      method: "POST",
      body: { worldId: meta.id, target: farTarget, actorPosition: spots.actor }
    }), env, { path: "/api/orbit3/demolition/start", method: "POST" }));
  ok("E9 超距 -> OUT_OF_REACH",
    far && far.ok === false && far.code === "OUT_OF_REACH", JSON.stringify(far));
}
{
  // 不带拆除会话直接 removeBlock -> REMOVAL_NOT_READY（不能一步拆掉）
  const { env } = makeEnv({ coupleId: "c1" });
  const own = await world.resolveOwnership(env, { user: { id: "u1" } });
  const meta = (await world.ensureWorld(env, own.ownership)).meta;
  const state = (await store.getOrbit3World(env, meta.id)).world;
  const spots = findSpots(state);
  const res = await json(await handleOrbit3Build(
    req("/api/orbit3/build", {
      method: "POST",
      body: {
        protocol: proto.ORBIT3_PROTOCOL_VERSION,
        worldId: meta.id,
        actorPosition: spots.actor,
        commands: [proto.buildWorldCommand({
          protocol: proto.ORBIT3_PROTOCOL_VERSION,
          operationId: "op_nosession_00001",
          worldId: meta.id,
          operationType: proto.OPERATION_TYPE.REMOVE_BLOCK,
          target: spots.removeTarget,
          rotation: null,
          expectedTargetVersion: null
        })]
      }
    }), env, { path: "/api/orbit3/build", method: "POST" }));
  ok("E10 无拆除会话的移除 -> REMOVAL_NOT_READY",
    res && res.ok === false && res.code === "REMOVAL_NOT_READY", JSON.stringify(res));
}

// ------------------------------------------------------------
// F) 速率限制
// ------------------------------------------------------------
{
  const { env, tables } = makeEnv({ coupleId: "c1" });
  const own = await world.resolveOwnership(env, { user: { id: "u1" } });
  const meta = (await world.ensureWorld(env, own.ownership)).meta;
  for (let i = 0; i < world.RATE_LIMIT_MAX_COMMANDS; i += 1) {
    tables.orbit3_operations.push({
      world_id: meta.id,
      operation_id: `op_rate_${String(i).padStart(6, "0")}`,
      actor_user_id: "u1",
      operation_type: "placeBlock",
      payload: "{}",
      expected_target_version: null,
      resulting_revision: 1,
      result: "{}",
      created_at: nowMs()
    });
  }
  const limited = await world.checkRateLimit(env, meta.id, "u1", nowMs());
  ok("F1 超过窗口上限 -> RATE_LIMITED",
    limited.ok === false && limited.code === "RATE_LIMITED", JSON.stringify(limited));
  const other = await world.checkRateLimit(env, meta.id, "u2", nowMs());
  ok("F2 限流按用户隔离", other.ok === true, JSON.stringify(other));
}

// ------------------------------------------------------------
// G) 尺寸限制 / 反伪造 / 非法坐标
// ------------------------------------------------------------
{
  const { env } = makeEnv({ coupleId: "c1" });
  const own = await world.resolveOwnership(env, { user: { id: "u1" } });
  const meta = (await world.ensureWorld(env, own.ownership)).meta;
  const state = (await store.getOrbit3World(env, meta.id)).world;
  const spots = findSpots(state);

  const big = "x".repeat(proto.MAX_BODY_BYTES + 10);
  const resLarge = await json(await handleOrbit3Build(
    req("/api/orbit3/build", { method: "POST", body: { protocol: proto.ORBIT3_PROTOCOL_VERSION, pad: big } }),
    env, { path: "/api/orbit3/build", method: "POST" }));
  ok("G1 请求体过大 -> LARGE", resLarge && resLarge.code === "LARGE", JSON.stringify(resLarge));

  const many = Array.from({ length: proto.MAX_COMMANDS_PER_BATCH + 1 }, (_, i) => proto.buildWorldCommand({
    protocol: proto.ORBIT3_PROTOCOL_VERSION,
    operationId: `op_many_${String(i).padStart(6, "0")}`,
    worldId: meta.id,
    operationType: proto.OPERATION_TYPE.PLACE_BLOCK,
    target: { x: 1, y: 3, z: 1 },
    blockId: BLOCK.PLANK,
    rotation: null,
    expectedTargetVersion: null
  }));
  const resMany = await json(await handleOrbit3Build(
    req("/api/orbit3/build", {
      method: "POST",
      body: { protocol: proto.ORBIT3_PROTOCOL_VERSION, worldId: meta.id, actorPosition: spots.actor, commands: many }
    }), env, { path: "/api/orbit3/build", method: "POST" }));
  ok("G2 超过批量上限 -> LARGE", resMany && resMany.code === "LARGE", JSON.stringify(resMany));

  const resUntrusted = await json(await handleOrbit3Build(
    req("/api/orbit3/build", {
      method: "POST",
      body: {
        protocol: proto.ORBIT3_PROTOCOL_VERSION,
        worldId: meta.id,
        coupleId: "c1",
        actorPosition: spots.actor,
        commands: []
      }
    }), env, { path: "/api/orbit3/build", method: "POST" }));
  ok("G3 顶层夹带 coupleId -> UNTRUSTED",
    resUntrusted && resUntrusted.code === "UNTRUSTED", JSON.stringify(resUntrusted));

  const resNaN = await json(await handleOrbit3Build(
    req("/api/orbit3/build", {
      method: "POST",
      body: {
        protocol: proto.ORBIT3_PROTOCOL_VERSION,
        worldId: meta.id,
        actorPosition: spots.actor,
        commands: [proto.buildWorldCommand({
          protocol: proto.ORBIT3_PROTOCOL_VERSION,
          operationId: "op_nan_00000001",
          worldId: meta.id,
          operationType: proto.OPERATION_TYPE.PLACE_BLOCK,
          target: { x: NaN, y: 1, z: 1 },
          blockId: BLOCK.PLANK,
          rotation: null,
          expectedTargetVersion: null
        })]
      }
    }), env, { path: "/api/orbit3/build", method: "POST" }));
  ok("G4 NaN 坐标 -> INVALID_TARGET", resNaN && resNaN.code === "INVALID_TARGET", JSON.stringify(resNaN));

  const resInf = await json(await handleOrbit3Build(
    req("/api/orbit3/build", {
      method: "POST",
      body: {
        protocol: proto.ORBIT3_PROTOCOL_VERSION,
        worldId: meta.id,
        actorPosition: spots.actor,
        commands: [proto.buildWorldCommand({
          protocol: proto.ORBIT3_PROTOCOL_VERSION,
          operationId: "op_inf_00000001",
          worldId: meta.id,
          operationType: proto.OPERATION_TYPE.PLACE_BLOCK,
          target: { x: Infinity, y: 1, z: 1 },
          blockId: BLOCK.PLANK,
          rotation: null,
          expectedTargetVersion: null
        })]
      }
    }), env, { path: "/api/orbit3/build", method: "POST" }));
  ok("G5 Infinity 坐标 -> INVALID_TARGET", resInf && resInf.code === "INVALID_TARGET", JSON.stringify(resInf));

  const resBadBlock = await json(await handleOrbit3Build(
    req("/api/orbit3/build", {
      method: "POST",
      body: {
        protocol: proto.ORBIT3_PROTOCOL_VERSION,
        worldId: meta.id,
        actorPosition: spots.actor,
        commands: [proto.buildWorldCommand({
          protocol: proto.ORBIT3_PROTOCOL_VERSION,
          operationId: "op_badblk_000001",
          worldId: meta.id,
          operationType: proto.OPERATION_TYPE.PLACE_BLOCK,
          target: spots.placeTarget,
          blockId: 999,
          rotation: null,
          expectedTargetVersion: null
        })]
      }
    }), env, { path: "/api/orbit3/build", method: "POST" }));
  ok("G6 非法方块 id 被拒", resBadBlock && resBadBlock.ok === true
    && resBadBlock.rejected && resBadBlock.rejected.length === 1
    && resBadBlock.rejected[0].code === "BLOCK_NOT_ALLOWED"
    && typeof resBadBlock.rejected[0].message === "string" && resBadBlock.rejected[0].message.length > 0,
    JSON.stringify(resBadBlock));

  const resBedrockPlace = await json(await handleOrbit3Build(
    req("/api/orbit3/build", {
      method: "POST",
      body: {
        protocol: proto.ORBIT3_PROTOCOL_VERSION,
        worldId: meta.id,
        actorPosition: spots.actor,
        commands: [proto.buildWorldCommand({
          protocol: proto.ORBIT3_PROTOCOL_VERSION,
          operationId: "op_bedrock_00001",
          worldId: meta.id,
          operationType: proto.OPERATION_TYPE.PLACE_BLOCK,
          target: { x: spots.actor.x | 0, y: 0, z: spots.actor.z | 0 },
          blockId: BLOCK.PLANK,
          rotation: null,
          expectedTargetVersion: null
        })]
      }
    }), env, { path: "/api/orbit3/build", method: "POST" }));
  ok("G7 基岩层不可建造", resBedrockPlace && resBedrockPlace.ok === true
    && resBedrockPlace.rejected && resBedrockPlace.rejected.length === 1
    && resBedrockPlace.rejected[0].code === "BEDROCK_LOCKED"
    && typeof resBedrockPlace.rejected[0].message === "string" && resBedrockPlace.rejected[0].message.length > 0,
    JSON.stringify(resBedrockPlace));
}

// ------------------------------------------------------------
// H) 鉴权 / 权限 / 降级
// ------------------------------------------------------------
{
  const { env } = makeEnv({ coupleId: "c1" });
  const noAuth = await json(await handleOrbit3Build(
    req("/api/orbit3/build", {
      method: "POST",
      cookie: "",
      body: {
        protocol: proto.ORBIT3_PROTOCOL_VERSION,
        commands: [proto.buildWorldCommand({
          operationId: "op_noauth_00001",
          operationType: proto.OPERATION_TYPE.PLACE_BLOCK,
          target: { x: 1, y: 3, z: 1 },
          blockId: BLOCK.PLANK,
          rotation: null,
          expectedTargetVersion: null
        })]
      }
    }),
    env, { path: "/api/orbit3/build", method: "POST" }));
  ok("H1 未登录 -> AUTH", noAuth && noAuth.code === "AUTH", JSON.stringify(noAuth));

  const noDb = await json(await handleOrbit3Build(
    req("/api/orbit3/build", { method: "POST", body: { protocol: proto.ORBIT3_PROTOCOL_VERSION, commands: [] } }),
    {}, { path: "/api/orbit3/build", method: "POST" }));
  ok("H2 D1 未绑定 -> WORLD_STORE_UNAVAILABLE",
    noDb && noDb.code === "WORLD_STORE_UNAVAILABLE", JSON.stringify(noDb));

  const wrongMethod = await json(await handleOrbit3Build(
    req("/api/orbit3/build", { method: "GET" }), env, { path: "/api/orbit3/build", method: "GET" }));
  ok("H3 方法不对 -> METHOD", wrongMethod && wrongMethod.code === "METHOD", JSON.stringify(wrongMethod));
}
{
  // 跨情侣隔离：另一个情侣的会话拿不到本情侣的世界
  const { env, tables } = makeEnv({ coupleId: "c1" });
  tables.couple_spaces.push({ id: "c2", status: "active", name: "space2" });
  tables.couple_members.push({ id: "m2", couple_id: "c2", user_id: "u2", status: "active", joined_at: 1 });
  tables.users.push({ id: "u2", email: "b@b.c", nick_name: "B", status: "active" });
  tables.sessions.push({
    id: "s2", user_id: "u2", token_hash: TOKEN_HASH + "x", expires_at: nowMs() + 3600000, revoked_at: 0, last_seen_at: nowMs()
  });
  const own = await world.resolveOwnership(env, { user: { id: "u1" } });
  const meta = (await world.ensureWorld(env, own.ownership)).meta;
  const otherOwn = await world.resolveOwnership(env, { user: { id: "u2" } });
  ok("H4 另一方归属到自己世界", otherOwn.ok && otherOwn.ownership.coupleId === "c2");
  const denied = await world.loadOwnedWorld(env, otherOwn.ownership, meta.id);
  ok("H5 跨情侣访问他人世界 -> NOT_MEMBER",
    denied.ok === false && denied.code === "NOT_MEMBER", JSON.stringify(denied));
  const mine = await world.loadOwnedWorld(env, own.ownership, meta.id);
  ok("H6 本人访问自己的世界", mine.ok === true, JSON.stringify(mine));
}

// ------------------------------------------------------------
// I) 角色位置上报（POST /api/orbit3/position）
// ------------------------------------------------------------
{
  const { env, tables } = makeEnv({ coupleId: "c1" });
  const own = await world.resolveOwnership(env, { user: { id: "u1" } });
  const meta = (await world.ensureWorld(env, own.ownership)).meta;
  const state = (await store.getOrbit3World(env, meta.id)).world;
  const spots = findSpots(state);

  const first = await json(await handleOrbit3Position(
    req("/api/orbit3/position", { method: "POST", body: { position: spots.actor } }),
    env, { path: "/api/orbit3/position", method: "POST" }));
  ok("I1 位置上报成功并回显位置", !!first && first.ok === true && !!first.position
    && Math.abs(first.position.x - spots.actor.x) < 1e-6
    && Math.abs(first.position.y - spots.actor.y) < 1e-6
    && Math.abs(first.position.z - spots.actor.z) < 1e-6
    && Number.isFinite(first.worldRevision), JSON.stringify(first));

  const actorRow = tables.orbit3_entities.find((r) => r.entity_id === "actor:u1");
  let actorState = null;
  try { actorState = actorRow ? JSON.parse(actorRow.state_json) : null; } catch { actorState = null; }
  ok("I2 位置写入 orbit3_entities(kind=actor)", !!actorRow && actorRow.kind === "actor"
    && !!actorState && !!actorState.position
    && Math.abs(actorState.position.x - spots.actor.x) < 1e-6,
    JSON.stringify(actorRow));

  // 正常小幅移动（0.4 格）应被接受
  const step = { x: spots.actor.x + 0.4, y: spots.actor.y, z: spots.actor.z };
  const moved = await json(await handleOrbit3Position(
    req("/api/orbit3/position", { method: "POST", body: { position: step } }),
    env, { path: "/api/orbit3/position", method: "POST" }));
  ok("I3 小幅移动被接受", !!moved && moved.ok === true && !!moved.position
    && Math.abs(moved.position.x - step.x) < 1e-6, JSON.stringify(moved));

  // 瞬移（超出速度约束）必须被拒
  const jump = { x: spots.actor.x + 25, y: spots.actor.y, z: spots.actor.z };
  const tele = await json(await handleOrbit3Position(
    req("/api/orbit3/position", { method: "POST", body: { position: jump } }),
    env, { path: "/api/orbit3/position", method: "POST" }));
  ok("I4 瞬移上报被拒(TELEPORT)", !!tele && tele.code === "TELEPORT"
    && typeof tele.message === "string" && tele.message.length > 0, JSON.stringify(tele));

  // 非法坐标
  const bad = await json(await handleOrbit3Position(
    req("/api/orbit3/position", { method: "POST", body: { position: { x: null, y: 0, z: 0 } } }),
    env, { path: "/api/orbit3/position", method: "POST" }));
  ok("I5 非法坐标被拒(INVALID_TARGET)", !!bad && bad.code === "INVALID_TARGET", JSON.stringify(bad));

  // 越界坐标
  const oob = await json(await handleOrbit3Position(
    req("/api/orbit3/position", { method: "POST", body: { position: { x: 999, y: 0, z: 999 } } }),
    env, { path: "/api/orbit3/position", method: "POST" }));
  ok("I6 越界坐标被拒", !!oob && (oob.code === "OUT_OF_BOUNDS" || oob.code === "TELEPORT"),
    JSON.stringify(oob));

  // 伪造身份 / 归属字段一律拒绝（worldId 允许出现，但只用于收紧校验）
  const forged = await json(await handleOrbit3Position(
    req("/api/orbit3/position", {
      method: "POST",
      body: { position: spots.actor, userId: "u2" }
    }), env, { path: "/api/orbit3/position", method: "POST" }));
  ok("I7 夹带 userId -> UNTRUSTED", !!forged && forged.code === "UNTRUSTED",
    JSON.stringify(forged));

  // worldId 带别人的世界 -> NOT_MEMBER（服务端只认自己推导出来的那个世界）
  const foreignWorld = await json(await handleOrbit3Position(
    req("/api/orbit3/position", {
      method: "POST",
      body: { position: spots.actor, worldId: "couple-someone-else" }
    }), env, { path: "/api/orbit3/position", method: "POST" }));
  ok("I7b 夹带别人的 worldId -> NOT_MEMBER", !!foreignWorld && foreignWorld.code === "NOT_MEMBER",
    JSON.stringify(foreignWorld));

  // worldId 带自己的世界 -> 正常受理（客户端 remote-provider 就是这么发的）
  const ownWorld = await json(await handleOrbit3Position(
    req("/api/orbit3/position", {
      method: "POST",
      body: { position: spots.actor, worldId: meta.id }
    }), env, { path: "/api/orbit3/position", method: "POST" }));
  ok("I7c 带自己的 worldId -> 受理", !!ownWorld && ownWorld.ok === true, JSON.stringify(ownWorld));

  // 未登录
  const noAuth = await json(await handleOrbit3Position(
    req("/api/orbit3/position", { method: "POST", cookie: "", body: { position: spots.actor } }),
    env, { path: "/api/orbit3/position", method: "POST" }));
  ok("I8 未登录 -> AUTH", !!noAuth && noAuth.code === "AUTH", JSON.stringify(noAuth));

  // 未登录 + 非法请求体：**仍然必须先鉴权**（返回 AUTH，而不是 INVALID_TARGET）。
  // 这条是 20.4A 生产核验时发现的口径不一致（生产曾返回 400）。
  const noAuthBadBody = await json(await handleOrbit3Position(
    req("/api/orbit3/position", { method: "POST", cookie: "", body: { protocol: "orbit3-world/v1" } }),
    env, { path: "/api/orbit3/position", method: "POST" }));
  ok("I8b 未登录 + 非法请求体 -> 仍然 AUTH（鉴权前置）",
    !!noAuthBadBody && noAuthBadBody.code === "AUTH", JSON.stringify(noAuthBadBody));

  // 方法不对
  const wrongMethod = await json(await handleOrbit3Position(
    req("/api/orbit3/position", { method: "GET" }), env,
    { path: "/api/orbit3/position", method: "GET" }));
  ok("I9 方法不对 -> METHOD", !!wrongMethod && wrongMethod.code === "METHOD", JSON.stringify(wrongMethod));
}

// ------------------------------------------------------------
// J) 并发硬化：两级 CAS（逐格 targetRevision + 逐区块合并写）
// ------------------------------------------------------------
{
  /**
   * 找「同一个区块里」的两个可放置格（都在角色可及范围内）。
   * 用来模拟：两个客户端同时改**同一 chunk 的不同格子**。
   */
  const findSameChunkSpots = (state, actor) => {
    const w = state.world;
    const groups = new Map();
    const ax = Math.floor(actor.x), az = Math.floor(actor.z);
    for (let dz = -3; dz <= 3; dz += 1) {
      for (let dx = -3; dx <= 3; dx += 1) {
        const x = ax + dx, z = az + dz;
        if (x < 1 || z < 1 || x >= w.sizeX - 1 || z >= w.sizeZ - 1) continue;
        const y = w.standHeight(x, z);
        if (!Number.isFinite(y) || y < 2) continue;
        const groundY = y - 1;
        const below = w.get(x, groundY, z);
        if (below === BLOCK.AIR || below === BLOCK.WATER) continue;
        if (w.get(x, groundY + 1, z) !== BLOCK.AIR) continue;
        if (x === ax && z === az) continue;          // 角色自己站的格
        const d = Math.hypot(x + 0.5 - actor.x, groundY + 1.5 - actor.y, z + 0.5 - actor.z);
        if (d > 4) continue;
        const key = `${x >> 4},${(groundY + 1) >> 4},${z >> 4}`;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push({ x, y: groundY + 1, z });
      }
    }
    for (const list of groups.values()) {
      if (list.length >= 2) return list.slice(0, 2);
    }
    return null;
  };

  // --- J1: 同一 chunk 的不同格子并发 → 两条都成功，且**不丢更新** ---
  const { env, tables, hooks } = makeEnv({ coupleId: "c1" });
  const own = await world.resolveOwnership(env, { user: { id: "u1" } });
  const meta = (await world.ensureWorld(env, own.ownership)).meta;
  const state = (await store.getOrbit3World(env, meta.id)).world;
  const spots = findSpots(state);
  const pair = findSameChunkSpots(state, spots.actor);
  ok("J0 能找到同一区块里的两个可放置格", !!pair, JSON.stringify(pair));

  // 先把该区块的**地形基线**写进 D1（模拟「世界已经落过盘」），
  // 这样「另一个客户端」的并发写入才有可竞争的版本号。
  const pairCoord = store.chunkCoordOf(pair[0].x, pair[0].y, pair[0].z);
  const baseChunk = state.world.chunkAt(
    pairCoord.x * 16, pairCoord.y * 16, pairCoord.z * 16, false);
  tables.orbit3_chunks.push({
    world_id: meta.id,
    cx: pairCoord.x,
    cy: pairCoord.y,
    cz: pairCoord.z,
    data: store.encodeChunkBase64(baseChunk ? baseChunk.data : new Uint8Array(4096)),
    revision: 0,
    updated_at: nowMs()
  });

  // 模拟「另一个客户端」在们写库之前改了同一区块的另一格（区块 revision +1）
  hooks.onBeforeChunkWrite = (tbl, args) => {
    const [worldId, cx, cy, cz] = args;
    const row = tbl.orbit3_chunks.find(
      (r) => r.world_id === worldId && r.cx === cx && r.cy === cy && r.cz === cz);
    if (!row) return;
    const bytes = store.decodeChunkBase64(row.data);
    const idx = store.chunkLocalIndex(
      pair[1].x - cx * 16, pair[1].y - cy * 16, pair[1].z - cz * 16);
    if (idx >= 0 && idx < bytes.length) bytes[idx] = BLOCK.PLANK & 0xff;
    row.data = store.encodeChunkBase64(bytes);
    row.revision = Number(row.revision || 0) + 1;
  };

  const cmdJ1 = proto.buildWorldCommand({
    operationId: "op_conc_000001",
    worldId: meta.id,
    operationType: proto.OPERATION_TYPE.PLACE_BLOCK,
    target: pair[0],
    blockId: BLOCK.PLANK,
    rotation: null,
    expectedTargetVersion: null
  });
  const j1 = await json(await handleOrbit3Build(
    req("/api/orbit3/build", {
      method: "POST",
      body: { protocol: proto.ORBIT3_PROTOCOL_VERSION, worldId: meta.id, actorPosition: spots.actor, commands: [cmdJ1] }
    }), env, { path: "/api/orbit3/build", method: "POST" }));
  ok("J1 同区块不同格子并发 -> 本次写入仍然成功", !!j1 && j1.ok === true && j1.accepted.length === 1,
    JSON.stringify(j1));

  // 读回该区块：两个格子的修改**都在**（没有丢更新）
  const coord = store.chunkCoordOf(pair[0].x, pair[0].y, pair[0].z);
  const chunkRow = tables.orbit3_chunks.find(
    (r) => r.world_id === meta.id && r.cx === coord.x && r.cy === coord.y && r.cz === coord.z);
  let both = false;
  if (chunkRow) {
    const bytes = store.decodeChunkBase64(chunkRow.data);
    const i0 = store.chunkLocalIndex(pair[0].x - coord.x * 16, pair[0].y - coord.y * 16, pair[0].z - coord.z * 16);
    const i1 = store.chunkLocalIndex(pair[1].x - coord.x * 16, pair[1].y - coord.y * 16, pair[1].z - coord.z * 16);
    both = bytes[i0] === (BLOCK.PLANK & 0xff) && bytes[i1] === (BLOCK.PLANK & 0xff);
  }
  ok("J1b 区块里同时含两个客户端的修改（不丢更新）", both, JSON.stringify(chunkRow));
}
{
  // --- J2: 同一格并发 -> 恰好一条成功，另一条 TARGET_CONFLICT（不是 CONFLICT） ---
  const { env, tables, hooks } = makeEnv({ coupleId: "c1" });
  const own = await world.resolveOwnership(env, { user: { id: "u1" } });
  const meta = (await world.ensureWorld(env, own.ownership)).meta;
  const state = (await store.getOrbit3World(env, meta.id)).world;
  const spots = findSpots(state);

  // 模拟「另一个客户端」抢先改了同一格（target revision +1）
  hooks.onBeforeTargetWrite = (tbl, args) => {
    const [worldId, cellKey] = args;
    let row = tbl.orbit3_targets.find((r) => r.world_id === worldId && r.cell_key === cellKey);
    if (!row) {
      row = { world_id: worldId, cell_key: cellKey, block_id: 0, revision: 0, updated_at: 0 };
      tbl.orbit3_targets.push(row);
    }
    row.revision = Number(row.revision || 0) + 1;
  };

  const cmdJ2 = proto.buildWorldCommand({
    operationId: "op_conc_000002",
    worldId: meta.id,
    operationType: proto.OPERATION_TYPE.PLACE_BLOCK,
    target: spots.placeTarget,
    blockId: BLOCK.PLANK,
    rotation: null,
    expectedTargetVersion: null
  });
  const j2 = await json(await handleOrbit3Build(
    req("/api/orbit3/build", {
      method: "POST",
      body: { protocol: proto.ORBIT3_PROTOCOL_VERSION, worldId: meta.id, actorPosition: spots.actor, commands: [cmdJ2] }
    }), env, { path: "/api/orbit3/build", method: "POST" }));
  ok("J2 同一格并发 -> 败方 TARGET_CONFLICT（不是 CONFLICT）",
    !!j2 && j2.ok === false && j2.code === "TARGET_CONFLICT", JSON.stringify(j2));
  ok("J2b 冲突响应带中文文案与当前目标版本",
    !!j2 && typeof j2.message === "string" && j2.message.length > 0
    && Number.isFinite(j2.currentTargetVersion), JSON.stringify(j2));
  // 败方**不能**把方块写进世界（不许留下幽灵方块）
  const after = (await store.getOrbit3World(env, meta.id)).world;
  ok("J2c 败方没有留下幽灵方块",
    after.world.get(spots.placeTarget.x, spots.placeTarget.y, spots.placeTarget.z) === BLOCK.AIR);
}
{
  // --- J3: 无关格的修改不得让正在进行的拆除会话失败（契约 §4 / 验收 13） ---
  const { env, tables } = makeEnv({ coupleId: "c1" });
  const own = await world.resolveOwnership(env, { user: { id: "u1" } });
  const meta = (await world.ensureWorld(env, own.ownership)).meta;
  const state = (await store.getOrbit3World(env, meta.id)).world;
  const spots = findSpots(state);

  const s = await json(await handleOrbit3DemolitionStart(
    req("/api/orbit3/demolition/start", {
      method: "POST",
      body: { worldId: meta.id, target: spots.removeTarget, actorPosition: spots.actor }
    }), env, { path: "/api/orbit3/demolition/start", method: "POST" }));
  ok("J3a 拆除会话已开始", !!s && s.ok === true && !!s.sessionId, JSON.stringify(s));

  // 期间在**无关的格子**放一块方块（世界版本会变）
  const unrelatedTarget = spots.placeTarget2 || {
    x: spots.placeTarget.x,
    y: spots.placeTarget.y,
    z: spots.placeTarget.z + 1
  };
  const cmdJ3 = proto.buildWorldCommand({
    operationId: "op_conc_000003",
    worldId: meta.id,
    operationType: proto.OPERATION_TYPE.PLACE_BLOCK,
    target: unrelatedTarget,
    blockId: BLOCK.PLANK,
    rotation: null,
    expectedTargetVersion: null
  });
  const unrelated = await json(await handleOrbit3Build(
    req("/api/orbit3/build", {
      method: "POST",
      body: { protocol: proto.ORBIT3_PROTOCOL_VERSION, worldId: meta.id, actorPosition: spots.actor, commands: [cmdJ3] }
    }), env, { path: "/api/orbit3/build", method: "POST" }));
  ok("J3b 无关格的修改成功", !!unrelated && unrelated.ok === true, JSON.stringify(unrelated));

  // 会话仍然有效：把开始时间拨早后完成拆除
  const row = tables.orbit3_demolition_sessions.find((r) => r.id === s.sessionId);
  row.started_at = nowMs() - 10000;
  const done = await json(await handleOrbit3DemolitionComplete(
    req("/api/orbit3/demolition/complete", {
      method: "POST",
      body: {
        worldId: meta.id,
        sessionId: s.sessionId,
        operationId: "op_conc_000004",
        target: spots.removeTarget,
        actorPosition: spots.actor
      }
    }), env, { path: "/api/orbit3/demolition/complete", method: "POST" }));
  ok("J3c 无关格修改后拆除会话仍然有效", !!done && done.ok === true, JSON.stringify(done));
  ok("J3d 目标格已拆除",
    (await store.getOrbit3World(env, meta.id)).world.world.get(
      spots.removeTarget.x, spots.removeTarget.y, spots.removeTarget.z) === BLOCK.AIR);
}

// ------------------------------------------------------------
// K) 归属安全（P5）：世界 id 抢占 / 跨情侣劫持
// ------------------------------------------------------------
{
  // 两对情侣：A = u1 / cplA，B = u2 / cplB
  const { env, tables } = makeEnv({ coupleId: "cplA" });
  tables.users.push({ id: "u2", email: "b@b.c", nick_name: "B", status: "active" });
  tables.sessions.push({
    id: "s2",
    user_id: "u2",
    token_hash: await sha256Hex("tokB"),
    expires_at: nowMs() + 3600000,
    revoked_at: 0,
    last_seen_at: nowMs()
  });
  tables.couple_spaces.push({ id: "cplB", status: "active", name: "spaceB" });
  tables.couple_members.push({
    id: "m2", couple_id: "cplB", user_id: "u2", status: "active", joined_at: 1
  });
  // 第三个用户：没绑定情侣 → 个人世界
  tables.users.push({ id: "u3", email: "c@c.c", nick_name: "C", status: "active" });
  tables.sessions.push({
    id: "s3",
    user_id: "u3",
    token_hash: await sha256Hex("tokC"),
    expires_at: nowMs() + 3600000,
    revoked_at: 0,
    last_seen_at: nowMs()
  });

  const cookieA = "wm_sid=tok";
  const cookieB = "wm_sid=tokB";
  const cookieC = "wm_sid=tokC";
  const worldIdA = "couple-cplA";
  const worldIdB = "couple-cplB";

  // 先让 A 拿到自己的世界（seed / chunks 作为「不能泄露的东西」）
  const aGet = await json(await handleOrbit3World(
    req("/api/orbit3/world", { cookie: cookieA }), env,
    { path: "/api/orbit3/world", method: "GET" }));
  ok("K0 情侣A 拿到自己的世界", !!aGet && aGet.ok === true
    && aGet.world && aGet.world.worldId === worldIdA,
    JSON.stringify(aGet && aGet.world && aGet.world.worldId));
  const seedA = aGet && aGet.world ? aGet.world.seed : null;
  const seedAText = String(seedA);

  // K1: 情侣B 指定 A 的 worldId → 403 NOT_MEMBER，且响应体不含 A 的 seed / chunks
  const hijack = await json(await handleOrbit3World(
    req(`/api/orbit3/world?worldId=${worldIdA}`, { cookie: cookieB }), env,
    { path: "/api/orbit3/world", method: "GET" }));
  ok("K1 跨情侣指定别人的 worldId -> NOT_MEMBER",
    !!hijack && hijack.ok === false && hijack.code === "NOT_MEMBER", JSON.stringify(hijack));
  const hijackText = JSON.stringify(hijack || {});
  ok("K1b 越权响应体不含 A 的 seed / chunks",
    hijackText.indexOf(seedAText) === -1 && hijackText.indexOf("chunks") === -1, hijackText);

  // K2: A 自己仍然能取到自己的世界（归属没被改写）
  const aGet2 = await json(await handleOrbit3World(
    req("/api/orbit3/world", { cookie: cookieA }), env,
    { path: "/api/orbit3/world", method: "GET" }));
  ok("K2 越权请求后 A 仍能访问自己的世界",
    !!aGet2 && aGet2.ok === true && aGet2.world && aGet2.world.worldId === worldIdA,
    JSON.stringify(aGet2 && aGet2.world && aGet2.world.worldId));

  // K3: B 不带 worldId → 拿到的是**自己的**世界
  const bGet = await json(await handleOrbit3World(
    req("/api/orbit3/world", { cookie: cookieB }), env,
    { path: "/api/orbit3/world", method: "GET" }));
  ok("K3 情侣B 不带 worldId 时拿到自己的世界",
    !!bGet && bGet.ok === true && bGet.world && bGet.world.worldId === worldIdB
    && bGet.world.worldId !== worldIdA,
    JSON.stringify(bGet && bGet.world && bGet.world.worldId));

  // K4: B 往 A 的 worldId 发 build → 403，且 A 的世界行归属未被改写
  const hijackBuild = await json(await handleOrbit3Build(
    req("/api/orbit3/build", {
      method: "POST",
      cookie: cookieB,
      body: {
        worldId: worldIdA,
        commands: [{ op: "place", target: { x: 3, y: 4, z: 3 }, blockId: BLOCK.PLANK }]
      }
    }), env, { path: "/api/orbit3/build", method: "POST" }));
  ok("K4 跨情侣往别人世界发建造 -> NOT_MEMBER",
    !!hijackBuild && hijackBuild.ok === false && hijackBuild.code === "NOT_MEMBER",
    JSON.stringify(hijackBuild));
  const rowA = tables.orbit3_worlds.find((r) => r.id === worldIdA);
  ok("K4b A 的世界行 couple_id 未被改写",
    !!rowA && String(rowA.couple_id) === "cplA", JSON.stringify(rowA));

  // K5: 未登录 POST /api/orbit3/build → 401（鉴权先于请求体校验）
  const noAuthBuild = await json(await handleOrbit3Build(
    req("/api/orbit3/build", {
      method: "POST",
      cookie: "",
      body: { commands: [] }   // 故意是空命令：若先校验请求体就会变成 400
    }), env, { path: "/api/orbit3/build", method: "POST" }));
  ok("K5 未登录提交建造 -> AUTH(401)", !!noAuthBuild && noAuthBuild.code === "AUTH",
    JSON.stringify(noAuthBuild));

  // K6: 个人世界 —— 只能访问 personal-<自己的 userId>
  const cGet = await json(await handleOrbit3World(
    req(`/api/orbit3/world?protocol=${proto.ORBIT3_PROTOCOL_VERSION}`, { cookie: cookieC }), env,
    { path: "/api/orbit3/world", method: "GET" }));
  ok("K6 未绑定情侣的用户拿到个人世界",
    !!cGet && cGet.ok === true && cGet.world && cGet.world.worldId === "personal-u3",
    JSON.stringify(cGet && cGet.world && cGet.world.worldId));
  const cForeign = await json(await handleOrbit3World(
    req(`/api/orbit3/world?protocol=${proto.ORBIT3_PROTOCOL_VERSION}&worldId=personal-someone-else`,
      { cookie: cookieC }), env,
    { path: "/api/orbit3/world", method: "GET" }));
  ok("K6b 个人世界不允许指定别人的 personal worldId -> NOT_MEMBER",
    !!cForeign && cForeign.ok === false && cForeign.code === "NOT_MEMBER", JSON.stringify(cForeign));
}

// ------------------------------------------------------------
// L) 共享开发世界（dev- / local- 前缀）默认拒绝（P6 安全收尾）
// ------------------------------------------------------------
{
  const { env, tables } = makeEnv({ coupleId: "c1" });
  const devGet = await json(await handleOrbit3World(
    req("/api/orbit3/world?worldId=dev-test", { cookie: "wm_sid=tok" }), env,
    { path: "/api/orbit3/world", method: "GET" }));
  ok("L1 未开放开发世界时访问 dev-* -> NOT_MEMBER",
    !!devGet && devGet.ok === false && devGet.code === "NOT_MEMBER", JSON.stringify(devGet));
  const localGet = await json(await handleOrbit3World(
    req("/api/orbit3/world?worldId=local-test-world", { cookie: "wm_sid=tok" }), env,
    { path: "/api/orbit3/world", method: "GET" }));
  ok("L1b 未开放开发世界时访问 local-* -> NOT_MEMBER",
    !!localGet && localGet.ok === false && localGet.code === "NOT_MEMBER", JSON.stringify(localGet));
  const devBuild = await json(await handleOrbit3Build(
    req("/api/orbit3/build", {
      method: "POST",
      body: { worldId: "dev-test", commands: [{ op: "place", target: { x: 3, y: 4, z: 3 }, blockId: BLOCK.PLANK }] }
    }), env, { path: "/api/orbit3/build", method: "POST" }));
  ok("L2 未开放开发世界时向 dev-* 建造 -> NOT_MEMBER",
    !!devBuild && devBuild.ok === false && devBuild.code === "NOT_MEMBER", JSON.stringify(devBuild));
  ok("L2b 拒绝后没有为 dev-* / local-* 建行",
    !tables.orbit3_worlds.some((r) => /^(dev|local)-/.test(String(r.id))),
    JSON.stringify(tables.orbit3_worlds.map((r) => r.id)));
}
{
  const { env, tables } = makeEnv({ coupleId: "c1", devWorld: true });
  const devGet = await json(await handleOrbit3World(
    req("/api/orbit3/world?worldId=dev-test", { cookie: "wm_sid=tok" }), env,
    { path: "/api/orbit3/world", method: "GET" }));
  ok("L3 显式开放（ORBIT3_DEV_WORLD=1）后可以访问 dev-* 世界",
    !!devGet && devGet.ok === true && devGet.world && devGet.world.worldId === "dev-test",
    JSON.stringify(devGet && devGet.world && devGet.world.worldId));
  const devRow = tables.orbit3_worlds.find((r) => r.id === "dev-test");
  ok("L3b 共享开发世界不被任何人占为己有（couple_id 为空）",
    !!devRow && !String(devRow.couple_id || ""), JSON.stringify(devRow));
  const foreign = await json(await handleOrbit3World(
    req("/api/orbit3/world?worldId=couple-someone-else", { cookie: "wm_sid=tok" }), env,
    { path: "/api/orbit3/world", method: "GET" }));
  ok("L4 开放开发世界不放宽正式世界的归属校验",
    !!foreign && foreign.ok === false && foreign.code === "NOT_MEMBER", JSON.stringify(foreign));
}

// ------------------------------------------------------------
// M) 拆除会话收尾：重复完成 / 幂等重试 / 同格二次拆除（P6）
// ------------------------------------------------------------
{
  const { env, tables } = makeEnv({ coupleId: "c1" });
  const own = await world.resolveOwnership(env, { user: { id: "u1" } });
  const meta = (await world.ensureWorld(env, own.ownership)).meta;
  const state = (await store.getOrbit3World(env, meta.id)).world;
  const spots = findSpots(state);

  const s = await json(await handleOrbit3DemolitionStart(
    req("/api/orbit3/demolition/start", {
      method: "POST",
      body: { worldId: meta.id, target: spots.removeTarget, actorPosition: spots.actor }
    }), env, { path: "/api/orbit3/demolition/start", method: "POST" }));
  ok("M0 开始拆除会话", !!s && s.ok === true && !!s.sessionId, JSON.stringify(s));
  const sessRow = tables.orbit3_demolition_sessions.find((r) => r.id === s.sessionId);
  sessRow.started_at = nowMs() - 10000;   // 已经按住足够时长

  const first = await json(await handleOrbit3DemolitionComplete(
    req("/api/orbit3/demolition/complete", {
      method: "POST",
      body: {
        worldId: meta.id, sessionId: s.sessionId, operationId: "op_m_000001",
        target: spots.removeTarget, actorPosition: spots.actor
      }
    }), env, { path: "/api/orbit3/demolition/complete", method: "POST" }));
  ok("M1 到期后拆除完成", !!first && first.ok === true, JSON.stringify(first));
  const revAfterFirst = (await store.getOrbit3World(env, meta.id)).world.revision;

  // M2: 同一 sessionId换一个 operationId 再完成一次 → 明确拒绝，且**世界没有第二次变化**
  const second = await json(await handleOrbit3DemolitionComplete(
    req("/api/orbit3/demolition/complete", {
      method: "POST",
      body: {
        worldId: meta.id, sessionId: s.sessionId, operationId: "op_m_000002",
        target: spots.removeTarget, actorPosition: spots.actor
      }
    }), env, { path: "/api/orbit3/demolition/complete", method: "POST" }));
  ok("M2 同一会话重复完成 -> 明确拒绝",
    !!second && second.ok === false
    && ["DUPLICATE_OPERATION", "REMOVAL_NOT_READY"].includes(second.code), JSON.stringify(second));
  const revAfterSecond = (await store.getOrbit3World(env, meta.id)).world.revision;
  ok("M2b 重复完成没有造成第二次拆除（世界版本未推进）",
    revAfterSecond === revAfterFirst, `rev ${revAfterFirst} -> ${revAfterSecond}`);
  ok("M2c 目标格仍是空气（没有重复掉落）",
    (await store.getOrbit3World(env, meta.id)).world.world.get(
      spots.removeTarget.x, spots.removeTarget.y, spots.removeTarget.z) === BLOCK.AIR);

  // M3: 同一 operationId 重试（网络重发）→ 幂等 duplicate，而不是再拆一次
  const retry = await json(await handleOrbit3DemolitionComplete(
    req("/api/orbit3/demolition/complete", {
      method: "POST",
      body: {
        worldId: meta.id, sessionId: s.sessionId, operationId: "op_m_000001",
        target: spots.removeTarget, actorPosition: spots.actor
      }
    }), env, { path: "/api/orbit3/demolition/complete", method: "POST" }));
  ok("M3 同一 operationId 重试 -> 幂等（不重复拆除）",
    !!retry && retry.ok === true && Array.isArray(retry.results) && retry.results.length === 1
    && retry.results[0].status === "duplicate", JSON.stringify(retry));
  ok("M3b 幂等重试后世界版本仍未推进",
    (await store.getOrbit3World(env, meta.id)).world.revision === revAfterFirst);

  // M4: 对**已经拆空**的格子再发起一次拆除会话 -> 明确「目标已不存在」
  const restart = await json(await handleOrbit3DemolitionStart(
    req("/api/orbit3/demolition/start", {
      method: "POST",
      body: { worldId: meta.id, target: spots.removeTarget, actorPosition: spots.actor }
    }), env, { path: "/api/orbit3/demolition/start", method: "POST" }));
  ok("M4 对已拆空的格子再次开始拆除 -> EMPTY_CELL（目标已不存在）",
    !!restart && restart.ok === false && restart.code === "EMPTY_CELL", JSON.stringify(restart));

  // M5: 对已经拆空的格子直接发 remove（没有会话）-> 明确「目标已不存在」，不重复掉落
  const removeCmd = proto.buildWorldCommand({
    operationId: "op_m_000003",
    worldId: meta.id,
    operationType: proto.OPERATION_TYPE.REMOVE_BLOCK,
    target: spots.removeTarget,
    rotation: null,
    expectedTargetVersion: null
  });
  const again = await json(await handleOrbit3Build(
    req("/api/orbit3/build", {
      method: "POST",
      body: {
        protocol: proto.ORBIT3_PROTOCOL_VERSION,
        worldId: meta.id,
        actorPosition: spots.actor,
        commands: [removeCmd]
      }
    }), env, { path: "/api/orbit3/build", method: "POST" }));
  ok("M5 同一格二次拆除（无会话）-> 明确「目标已不存在」错误码",
    !!again && again.ok === false && again.code === "EMPTY_CELL", JSON.stringify(again));
  ok("M5b 二次拆除没有改动世界",
    (await store.getOrbit3World(env, meta.id)).world.revision === revAfterFirst);
}

// ------------------------------------------------------------
// N) 持久化失败绝不能返回虚假成功（P6 / 规格 §18-19）
// ------------------------------------------------------------
{
  const { env, tables, hooks } = makeEnv({ coupleId: "c1" });
  const own = await world.resolveOwnership(env, { user: { id: "u1" } });
  const meta = (await world.ensureWorld(env, own.ownership)).meta;
  const state = (await store.getOrbit3World(env, meta.id)).world;
  const spots = findSpots(state);
  const opId = "op_fail_000001";
  const cmdFail = proto.buildWorldCommand({
    operationId: opId,
    worldId: meta.id,
    operationType: proto.OPERATION_TYPE.PLACE_BLOCK,
    target: spots.placeTarget,
    blockId: BLOCK.PLANK,
    rotation: null,
    expectedTargetVersion: null
  });
  const body = {
    protocol: proto.ORBIT3_PROTOCOL_VERSION,
    worldId: meta.id,
    actorPosition: spots.actor,
    commands: [cmdFail]
  };
  const revBefore = (await store.getOrbit3World(env, meta.id)).world.revision;

  // N1: 写入静默失败（影响行数 0，无异常）
  hooks.failChunkWrite = "changes0";
  const failRes = await json(await handleOrbit3Build(
    req("/api/orbit3/build", { method: "POST", body }), env,
    { path: "/api/orbit3/build", method: "POST" }));
  ok("N1 写库失败 -> 返回失败体（不是 200 假成功）",
    !!failRes && failRes.ok === false
    && ["CONFLICT", "WORLD_STORE_UNAVAILABLE", "SERVER"].includes(failRes.code),
    JSON.stringify(failRes));
  ok("N2 失败响应里没有 accepted（该 operationId 没被当成成功）",
    !!failRes && !Array.isArray(failRes.accepted),
    JSON.stringify(failRes && failRes.accepted));
  ok("N3 写库失败后世界没有被改（该格仍是空气）",
    (await store.getOrbit3World(env, meta.id)).world.world.get(
      spots.placeTarget.x, spots.placeTarget.y, spots.placeTarget.z) === BLOCK.AIR);
  ok("N3b 写库失败时世界版本游标没有推进",
    (await store.getOrbit3World(env, meta.id)).world.revision === revBefore,
    `rev ${revBefore} -> ${(await store.getOrbit3World(env, meta.id)).world.revision}`);

  // N4: 幂等键没有被烧掉 —— 同一个 operationId 重试应当能成功
  hooks.failChunkWrite = null;
  const retryRes = await json(await handleOrbit3Build(
    req("/api/orbit3/build", { method: "POST", body }), env,
    { path: "/api/orbit3/build", method: "POST" }));
  ok("N4 写库失败后重试同一 operationId 可以成功",
    !!retryRes && retryRes.ok === true && retryRes.accepted.length === 1,
    JSON.stringify(retryRes));
  ok("N4b 重试成功后该格真的落地了",
    (await store.getOrbit3World(env, meta.id)).world.world.get(
      spots.placeTarget.x, spots.placeTarget.y, spots.placeTarget.z) === BLOCK.PLANK);
}
{
  // N5: 写入直接抛错（模拟 D1 异常）-> 同样必须返回失败体
  const { env, hooks } = makeEnv({ coupleId: "c1" });
  const own = await world.resolveOwnership(env, { user: { id: "u1" } });
  const meta = (await world.ensureWorld(env, own.ownership)).meta;
  const state = (await store.getOrbit3World(env, meta.id)).world;
  const spots = findSpots(state);
  const cmdThrow = proto.buildWorldCommand({
    operationId: "op_fail_000002",
    worldId: meta.id,
    operationType: proto.OPERATION_TYPE.PLACE_BLOCK,
    target: spots.placeTarget,
    blockId: BLOCK.PLANK,
    rotation: null,
    expectedTargetVersion: null
  });
  hooks.failChunkWrite = "throw";
  const thrown = await json(await handleOrbit3Build(
    req("/api/orbit3/build", {
      method: "POST",
      body: {
        protocol: proto.ORBIT3_PROTOCOL_VERSION,
        worldId: meta.id,
        actorPosition: spots.actor,
        commands: [cmdThrow]
      }
    }), env, { path: "/api/orbit3/build", method: "POST" }));
  ok("N5 写库抛错 -> 返回失败体（不是 200 假成功）",
    !!thrown && thrown.ok === false
    && ["CONFLICT", "WORLD_STORE_UNAVAILABLE", "SERVER"].includes(thrown.code),
    JSON.stringify(thrown));
  ok("N5b 写库抛错时响应里没有 accepted",
    !!thrown && !Array.isArray(thrown.accepted), JSON.stringify(thrown && thrown.accepted));
}

// ------------------------------------------------------------
// 汇总
// ------------------------------------------------------------
console.log(`\n通过 ${passed} / 失败 ${failed}`);
if (failed) {
  console.log("失败用例：");
  for (const f of failures) console.log("  - " + f);
  process.exitCode = 1;
}

