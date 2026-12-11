// ============================================================
// ORBIT 3.0 · 20.4B-3 · 增量同步端点（GET /api/orbit3/world/deltas）
// ------------------------------------------------------------
// 覆盖：
//   1. 增量按**全局 worldRevision** 游标取（不是区块局部计数器）；
//   2. 返回两种形状：operations/deltas（逐格）+ chunks（受影响区块整块数据）；
//   3. since 之后没有改动 -> 空增量；
//   4. until 上界生效；
//   5. 账本缺口（早期行被裁掉）-> resyncRequired=true（必须整包重拉）；
//   6. 跨情侣访问 -> 403 NOT_MEMBER；未登录 -> 401 AUTH；
//   7. 远端无关改动不得让当前合法操作失败（远处修改不取消本地增量）。
//
// 运行：node test/orbit3-deltas.mjs
// ============================================================

import * as world from "../src/orbit3-world.mjs";
import * as store from "../src/orbit3-store.mjs";
import * as proto from "../src/orbit3-protocol.mjs";
import { BLOCK } from "../src/engine3d/voxel/blocks.mjs";
import { handleOrbit3Build, handleOrbit3WorldDeltas } from "../src/orbit3-api.mjs";
import { makeFakeEnv, fakeRequest, readJson } from "./support/fake-d1.mjs";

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

const makeEnv = makeFakeEnv;
const req = fakeRequest;
const json = readJson;

/** 在真实生成的世界里找「地面 + 相邻可放格」。 */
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
      if (w.standHeight(nx, z) !== y) continue;
      if (!solid(nx, groundY, z)) continue;
      if (w.get(nx, groundY + 1, z) !== BLOCK.AIR) continue;
      return {
        actor: { x: x + 0.5, y, z: z + 0.5 },
        placeTarget: { x: nx, y: groundY + 1, z },
        removeTarget: { x: nx, y: groundY, z },
        // 第二处目标 = 紧贴第一块方块的上方（六面吸附，服务端一定认支撑）
        placeTarget2: { x: nx, y: groundY + 2, z },
        groundY
      };
    }
  }
  return null;
}

async function setup(coupleId = "c1") {
  const { env, tables } = makeEnv({ coupleId });
  const own = await world.resolveOwnership(env, { user: { id: "u1" } });
  const meta = (await world.ensureWorld(env, own.ownership)).meta;
  const state = (await store.getOrbit3World(env, meta.id)).world;
  const spots = findSpots(state);
  return { env, tables, meta, spots };
}

async function place(env, meta, spots, operationId, target, blockId) {
  const cmd = proto.buildWorldCommand({
    operationId,
    worldId: meta.id,
    operationType: proto.OPERATION_TYPE.PLACE_BLOCK,
    target,
    blockId,
    rotation: null,
    expectedTargetVersion: null
  });
  const res = await json(await handleOrbit3Build(
    req("/api/orbit3/build", {
      method: "POST",
      body: { protocol: proto.ORBIT3_PROTOCOL_VERSION, worldId: meta.id, actorPosition: spots.actor, commands: [cmd] }
    }),
    env,
    { path: "/api/orbit3/build", method: "POST" }
  ));
  return res;
}

async function deltas(env, worldId, query) {
  const parts = [];
  if (query) parts.push(query);
  if (worldId) parts.push(`worldId=${encodeURIComponent(worldId)}`);
  const path = "/api/orbit3/world/deltas" + (parts.length ? `?${parts.join("&")}` : "");
  return await json(await handleOrbit3WorldDeltas(
    req(path),
    env,
    { path: "/api/orbit3/world/deltas", method: "GET" }
  ));
}

// ------------------------------------------------------------
// A) 基本形状
// ------------------------------------------------------------
{
  const { env, meta, spots } = await setup("c1");
  const placed = await place(env, meta, spots, "op_delta_000001", spots.placeTarget, BLOCK.PLANK);
  ok("A0 放置成功（前置）", placed && placed.ok === true, JSON.stringify(placed));

  const d = await deltas(env, meta.id, "since=0");
  ok("A1 增量端点返回 ok", d && d.ok === true, JSON.stringify(d));
  ok("A2 带协议版本", d && d.protocol === proto.ORBIT3_PROTOCOL_VERSION);
  ok("A3 worldId 与服务端推导一致", d && d.worldId === meta.id);
  ok("A4 worldRevision 是当前全局游标", d && Number(d.worldRevision) >= 1, JSON.stringify(d && d.worldRevision));
  ok("A5 operations 非空", Array.isArray(d && d.operations) && d.operations.length >= 1, JSON.stringify(d && d.operations));
  ok("A6 deltas 是 operations 的别名（兼容两种命名）",
    Array.isArray(d && d.deltas) && JSON.stringify(d.deltas) === JSON.stringify(d.operations));
  ok("A7 首条操作带上全局游标 resultingRevision",
    d && d.operations[0] && Number(d.operations[0].resultingRevision) >= 1);
  ok("A8 首条操作带格子清单", d && d.operations[0] && Array.isArray(d.operations[0].cells) && d.operations[0].cells.length === 1,
    JSON.stringify(d && d.operations[0]));
  ok("A9 格子内容与放置一致",
    d && d.operations[0] && d.operations[0].cells[0]
    && d.operations[0].cells[0].x === spots.placeTarget.x
    && d.operations[0].cells[0].y === spots.placeTarget.y
    && d.operations[0].cells[0].z === spots.placeTarget.z
    && d.operations[0].cells[0].blockId === BLOCK.PLANK,
    JSON.stringify(d && d.operations[0] && d.operations[0].cells[0]));
  ok("A10 chunks 给出受影响区块", Array.isArray(d && d.chunks) && d.chunks.length >= 1,
    JSON.stringify(d && d.chunks && d.chunks.length));
  ok("A11 chunk 带 base64 数据与局部 revision",
    d && d.chunks[0] && typeof d.chunks[0].data === "string" && d.chunks[0].data.length > 0
    && Number(d.chunks[0].revision) >= 1);
  ok("A12 缺口标记为 false（账本完整）", d && d.resyncRequired === false);
  // 区块内容对应的**全局**版本：= 最后改动该区块的操作的 resulting_revision。
  // 客户端据此判断能否直接套用该区块整块数据（局部 revision 不能用于此判断）。
  ok("A13 chunk 带全局 worldRevision（该区块内容对应的版本）",
    d && d.chunks[0] && Number.isFinite(Number(d.chunks[0].worldRevision))
    && Number(d.chunks[0].worldRevision) === Number(d.operations[0].resultingRevision),
    JSON.stringify(d && d.chunks[0] && { wr: d.chunks[0].worldRevision, op: d.operations[0] && d.operations[0].resultingRevision }));
}

// ------------------------------------------------------------
// B) 游标行为
// ------------------------------------------------------------
{
  const { env, meta, spots } = await setup("c1");
  await place(env, meta, spots, "op_cursor_000001", spots.placeTarget, BLOCK.PLANK);
  const d = await deltas(env, meta.id, "since=0");
  const cur = Number(d.worldRevision);

  const same = await deltas(env, meta.id, `since=${cur}`);
  ok("B1 since=当前游标 -> 空增量", same && same.ok === true && same.operations.length === 0,
    JSON.stringify(same && same.operations));
  ok("B2 空增量时 resyncRequired 仍为 false", same && same.resyncRequired === false);

  const ahead = await deltas(env, meta.id, `since=${cur + 5}`);
  ok("B3 since 超前（客户端游标比服务端新）-> 空增量且不报错",
    ahead && ahead.ok === true && ahead.operations.length === 0, JSON.stringify(ahead));

  const upper = await deltas(env, meta.id, `since=0&until=${cur - 1}`);
  ok("B4 until 上界生效（更早的区间为空）",
    upper && upper.ok === true && upper.operations.length === 0, JSON.stringify(upper && upper.operations));
  ok("B5 until 被服务端夹到当前游标", upper && Number(upper.until) <= cur, JSON.stringify(upper && upper.until));
}

// ------------------------------------------------------------
// C) 账本缺口 -> 必须整包重拉
// ------------------------------------------------------------
{
  const { env, tables, meta, spots } = await setup("c1");
  await place(env, meta, spots, "op_gap_000001", spots.placeTarget, BLOCK.PLANK);
  ok("C0a 第一次放置被接受", (await deltas(env, meta.id, "since=0")).operations.length === 1);
  await place(env, meta, spots, "op_gap_000002", spots.placeTarget2, BLOCK.STONE);
  const before = await deltas(env, meta.id, "since=0");
  ok("C0 两次操作后增量非空", before && before.operations.length >= 2,
    JSON.stringify(before && before.operations.length));

  // 模拟「账本保留窗口把最早的记录裁掉」：只留下最后一条
  const rows = tables.orbit3_operations.slice();
  tables.orbit3_operations.length = 0;
  tables.orbit3_operations.push(rows[rows.length - 1]);

  const after = await deltas(env, meta.id, "since=0");
  ok("C1 账本有缺口 -> resyncRequired=true", after && after.resyncRequired === true,
    JSON.stringify(after && { resyncRequired: after.resyncRequired, ops: after.operations.length }));
  ok("C2 缺口时给出中文原因", after && typeof after.resyncReason === "string" && after.resyncReason.length > 0);
  ok("C3 缺口时仍返回能拿到的操作", after && Array.isArray(after.operations));
}

// ------------------------------------------------------------
// D) 权限
// ------------------------------------------------------------
{
  const { env } = await setup("c1");
  const anon = await json(await handleOrbit3WorldDeltas(
    req("/api/orbit3/world/deltas?since=0", { cookie: "" }),
    env,
    { path: "/api/orbit3/world/deltas", method: "GET" }
  ));
  ok("D1 未登录 -> 401 AUTH", anon && anon.ok === false && anon.code === "AUTH", JSON.stringify(anon));

  const { env: env2 } = await setup("c2");
  const other = await deltas(env2, "couple-c1", "since=0");
  ok("D2 跨情侣读取他人世界 -> 403 NOT_MEMBER",
    other && other.ok === false && other.code === "NOT_MEMBER", JSON.stringify(other));
}

// ------------------------------------------------------------
// E) 远处无关改动不得影响增量链
// ------------------------------------------------------------
{
  const { env, meta, spots } = await setup("c1");
  await place(env, meta, spots, "op_far_000001", spots.placeTarget, BLOCK.PLANK);
  const first = await deltas(env, meta.id, "since=0");
  const revAfterFirst = Number(first.worldRevision);

  // 另一处的独立改动（不与第一处冲突）
  await place(env, meta, spots, "op_far_000002", spots.placeTarget2, BLOCK.STONE);
  const second = await deltas(env, meta.id, `since=${revAfterFirst}`);
  ok("E1 后续改动能被游标取到", second && second.operations.length >= 1, JSON.stringify(second && second.operations));
  ok("E2 后续改动不会让 resyncRequired 误报", second && second.resyncRequired === false);
  ok("E3 两次改动的 worldRevision 单调递增",
    second && Number(second.worldRevision) > revAfterFirst,
    JSON.stringify({ before: revAfterFirst, after: second && second.worldRevision }));
}

// ------------------------------------------------------------
// 汇总
// ------------------------------------------------------------
console.log("");
if (failed) {
  console.log("失败用例：");
  for (const f of failures) console.log("  - " + f);
}
console.log(`\n通过 ${passed} / 失败 ${failed}`);
process.exit(failed ? 1 : 0);
