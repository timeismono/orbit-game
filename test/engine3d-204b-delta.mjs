// ============================================================
// ORBIT 3.0 · 20.4B-3 测试：世界增量广播与客户端一致性
// 运行：node test\engine3d-204b-delta.mjs
//
// 覆盖（Lead 派工 §P0-a / §P0-b / §P1 / §P2）：
//   · 增量应用正确改变世界（服务端权威真值落到客户端体素世界）
//   · 同一 operationId 重复到达 → 幂等（只生效一次）
//   · 旧 revision（乱序 / 过期）→ 不覆盖新状态
//   · 跳号 → 申请补齐增量（/api/orbit3/world/deltas）
//   · 补齐失败 → 重拉快照（resync），且不丢修改
//   · 快照锚点 + 增量缓冲：读快照期间发生的建造既不丢也不被旧快照覆盖
//   · 只重建受影响 chunk（不整图重建）
//   · 远端增量不写进本地编辑增量 / 不触发本地存档
//   · 破坏性操作（拆除）与放置都覆盖
//   · 服务端拒绝操作时本地**不**发生任何改变
//   · 断线重连后补齐的增量与已本地应用的**不重复执行**
// ============================================================

import { VoxelWorld, BLOCK, CHUNK_SIZE } from "../src/engine3d/voxel/index.mjs";
import { RemoteWorldProvider } from "../src/engine3d/world/remote-provider.mjs";
import { DELTA_STATUS, NET_STATE, SAVE_STATE } from "../src/engine3d/world/world-repository.mjs";
import { ORBIT3_CODES, orbit3Message } from "../src/orbit3-protocol.mjs";

// ------------------------------------------------------------
// 迷你断言框架（风格与 test/engine3d-demolition.mjs 保持一致）
// ------------------------------------------------------------
let passed = 0;
let failed = 0;
const failures = [];

function ok(name, cond) {
  if (cond) {
    passed += 1;
    console.log(`ok - ${name}`);
  } else {
    failed += 1;
    failures.push(name);
    console.log(`not ok - ${name}`);
  }
}

function eq(name, actual, expected) {
  const same = actual === expected;
  ok(`${name}（实际 ${JSON.stringify(actual)} / 期望 ${JSON.stringify(expected)}）`, same);
}

function section(title) {
  console.log(`\n# ${title}`);
}

// ------------------------------------------------------------
// 假服务端（内存）：权威格子表 + 增量列表 + 快照
// ------------------------------------------------------------
function makeServer({ revision = 5, worldId = "world-204b" } = {}) {
  const state = {
    revision,
    worldId,
    /** "x,y,z" -> blockId */
    cells: new Map(),
    /** 增量队列（服务端广播过的每一条） */
    deltas: [],
    /** /world/deltas 接口是否可用（false → 404 → 触发重拉快照） */
    deltasEnabled: true,
    /** 服务端明确要求整包重拉（游标有缺口） */
    resyncRequired: false
  };

  state.setCell = (x, y, z, blockId) => {
    state.cells.set(`${x},${y},${z}`, blockId);
  };

  state.pushDelta = (delta) => {
    state.deltas.push(delta);
    for (const cell of delta.cells || []) {
      state.setCell(cell.x, cell.y, cell.z, cell.blockId);
    }
    if (delta.worldRevision > state.revision) state.revision = delta.worldRevision;
  };

  /** 按 chunk 分组生成服务端区块快照（字节布局 (y*16+z)*16+x）。 */
  state.snapshot = () => {
    const groups = new Map();
    for (const [key, id] of state.cells) {
      const [x, y, z] = key.split(",").map(Number);
      const coord = {
        x: Math.floor(x / CHUNK_SIZE),
        y: Math.floor(y / CHUNK_SIZE),
        z: Math.floor(z / CHUNK_SIZE)
      };
      const gk = `${coord.x},${coord.y},${coord.z}`;
      if (!groups.has(gk)) {
        groups.set(gk, { coord, bytes: new Uint8Array(CHUNK_SIZE * CHUNK_SIZE * CHUNK_SIZE) });
      }
      const g = groups.get(gk);
      const lx = x - coord.x * CHUNK_SIZE;
      const ly = y - coord.y * CHUNK_SIZE;
      const lz = z - coord.z * CHUNK_SIZE;
      g.bytes[(ly * CHUNK_SIZE + lz) * CHUNK_SIZE + lx] = id;
    }
    return {
      worldId: state.worldId,
      revision: state.revision,
      seed: 1,
      worldType: "couple",
      size: { x: 32, y: 16, z: 32 },
      format: "orbit3d-world/v1",
      chunks: [...groups.values()].map((g) => ({
        cx: g.coord.x,
        cy: g.coord.y,
        cz: g.coord.z,
        data: Buffer.from(g.bytes).toString("base64")
      })),
      entities: []
    };
  };

  return state;
}

function jsonRes(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => JSON.stringify(body)
  };
}

/** 假 fetch：记录所有请求，按路径返回服务端数据。 */
function makeFetch(server, { failNetwork = false } = {}) {
  const calls = [];
  const impl = async (url, init = {}) => {
    const path = String(url);
    const method = init.method || "GET";
    calls.push({
      path,
      method,
      body: init.body ? JSON.parse(init.body) : null
    });
    if (failNetwork) throw new Error("网络断了");
    if (path.startsWith("/api/orbit3/world/deltas")) {
      if (!server.deltasEnabled) {
        return jsonRes({ ok: false, code: "NOT_FOUND", message: "没有这个接口" }, 404);
      }
      const query = path.includes("?") ? path.slice(path.indexOf("?") + 1) : "";
      const params = new URLSearchParams(query);
      const since = Number(params.get("since") || 0);
      const until = Number(params.get("until") || Number.MAX_SAFE_INTEGER);
      const list = server.deltas.filter(
        (d) => d.worldRevision > since && d.worldRevision <= until
      );
      // 服务端口径（Lead 拍板）：operations / deltas 同内容别名，
      // 每条操作项的版本号是 resultingRevision（= 落盘后的全局 worldRevision）。
      const operations = list.map((d) => ({
        operationId: d.operationId || null,
        actorUserId: d.actorUserId || d.sourceUserId || "user-server",
        operationType: d.operationType || "placeBlock",
        resultingRevision: d.worldRevision,
        createdAt: 1700000000000,
        cells: (d.cells || []).map((c) => ({ x: c.x, y: c.y, z: c.z, blockId: c.blockId })),
        rotations: d.rotations || []
      }));
      return jsonRes({
        ok: true,
        protocol: "orbit3-world/v1",
        worldId: server.worldId,
        worldRevision: server.revision,
        since,
        until,
        resyncRequired: server.resyncRequired === true,
        resyncReason: server.resyncRequired ? "服务端游标有缺口，需要整包重拉" : "",
        operations,
        deltas: operations,
        chunks: []
      });
    }
    if (path.startsWith("/api/orbit3/world")) {
      return jsonRes({ ok: true, world: server.snapshot() });
    }
    if (path === "/api/orbit3/build") {
      const body = init.body ? JSON.parse(init.body) : {};
      const commands = (body && body.commands) || [];
      return jsonRes({
        ok: true,
        worldRevision: server.revision,
        applied: commands.map((c) => c.operationId)
      });
    }
    return jsonRes({ ok: false, code: "NOT_FOUND", message: "没有这个接口" }, 404);
  };
  impl.calls = calls;
  return impl;
}

/** 新建 provider + 世界 + 假服务端。 */
function makeRig({ revision = 5, attach = true, deltasEnabled = true, failNetwork = false } = {}) {
  const server = makeServer({ revision });
  server.deltasEnabled = deltasEnabled;
  const fetchImpl = makeFetch(server, { failNetwork });
  const provider = new RemoteWorldProvider({ fetchImpl });
  const world = new VoxelWorld({ sizeX: 32, sizeY: 16, sizeZ: 32, seed: 1 });
  if (attach) provider.attachWorld(world);
  return { server, provider, world, fetchImpl };
}

/** 模拟引擎：把快照区块写进世界（= 快照落地），随后放行缓冲增量。 */
function landSnapshot(world, loaded) {
  for (const chunk of loaded.chunks || []) {
    world.applyChunkBytes({ x: chunk.cx, y: chunk.cy, z: chunk.cz }, chunk.bytes);
  }
}

/** 统计世界里的脏 chunk 键。 */
function dirtyChunks(world) {
  const out = [];
  for (const chunk of world.allChunks()) {
    if (chunk.dirty) out.push(`${chunk.coord.x},${chunk.coord.y},${chunk.coord.z}`);
  }
  return out;
}

// ============================================================
// 1. 基本应用：增量落到世界真值
// ============================================================
section("1. 增量应用");
{
  const { server, provider, world } = makeRig({ revision: 5 });
  const loaded = await provider.loadWorld();
  ok("loadWorld 成功", loaded.ok === true);
  eq("loadWorld 返回锚点版本", loaded.anchorRevision, 5);
  eq("拉取后增量缓冲开关为关（未落地）", provider._snapshotCommitted, false);
  const committed = await provider.commitSnapshot();
  ok("commitSnapshot 成功", committed.ok === true);

  const events = [];
  provider.onDelta((evt) => events.push(evt));

  const res = await provider.applyWorldDelta({
    worldRevision: 6,
    operationId: "op-204b-1",
    cells: [{ x: 1, y: 2, z: 3, blockId: BLOCK.STONE }],
    sourceUserId: "user-b"
  });
  eq("增量状态 = applied", res.status, DELTA_STATUS.APPLIED);
  eq("世界确实变成了石头", world.get(1, 2, 3), BLOCK.STONE);
  eq("本地编辑增量为空（远端不写本地存档）", world.edits.size, 0);
  eq("版本游标推进到 6", provider._revision, 6);
  eq("applied 计数为 1", provider.deltaStats.applied, 1);
  eq("onDelta 广播了一次", events.length, 1);
  eq("广播状态为 applied", events[0].status, DELTA_STATUS.APPLIED);
  eq("广播带上了格子", events[0].cells.length, 1);
  eq("广播带上了受影响 chunk", events[0].chunks.length, 1);
}

// ============================================================
// 2. 幂等与乱序
// ============================================================
section("2. 幂等 / 乱序");
{
  const { provider, world } = makeRig({ revision: 5 });
  await provider.loadWorld();
  await provider.commitSnapshot();

  const delta = {
    worldRevision: 6,
    operationId: "op-dup",
    cells: [{ x: 2, y: 2, z: 2, blockId: BLOCK.DIRT }]
  };
  const first = await provider.applyWorldDelta(delta);
  eq("首次应用成功", first.status, DELTA_STATUS.APPLIED);
  const again = await provider.applyWorldDelta(delta);
  eq("同一 operationId 再次到达 → duplicate", again.status, DELTA_STATUS.DUPLICATE);
  eq("duplicate 计数为 1", provider.deltaStats.duplicate, 1);
  eq("世界没有被重复写入", world.get(2, 2, 2), BLOCK.DIRT);
  eq("版本游标没有回退", provider._revision, 6);

  const sameRev = await provider.applyWorldDelta({
    worldRevision: 6,
    operationId: "op-other",
    cells: [{ x: 3, y: 2, z: 2, blockId: BLOCK.SAND }]
  });
  eq("相同 revision → duplicate", sameRev.status, DELTA_STATUS.DUPLICATE);
  eq("相同 revision 的格子没有被写入", world.get(3, 2, 2), BLOCK.AIR);

  const stale = await provider.applyWorldDelta({
    worldRevision: 4,
    operationId: "op-stale",
    cells: [{ x: 4, y: 2, z: 2, blockId: BLOCK.SAND }]
  });
  eq("过期 revision → stale", stale.status, DELTA_STATUS.STALE);
  eq("stale 计数为 1", provider.deltaStats.stale, 1);
  eq("过期增量没有覆盖新状态", world.get(4, 2, 2), BLOCK.AIR);
  eq("版本游标仍然是 6", provider._revision, 6);
}

// ============================================================
// 3. 跳号 → 申请补齐增量
// ============================================================
section("3. 跳号补齐");
{
  const { server, provider, world, fetchImpl } = makeRig({ revision: 6 });
  await provider.loadWorld();
  await provider.commitSnapshot();
  server.pushDelta({
    worldRevision: 7,
    operationId: "op-7",
    cells: [{ x: 5, y: 3, z: 5, blockId: BLOCK.STONE }]
  });
  server.pushDelta({
    worldRevision: 8,
    operationId: "op-8",
    cells: [{ x: 6, y: 3, z: 6, blockId: BLOCK.DIRT }]
  });

  const res = await provider.applyWorldDelta({
    worldRevision: 9,
    operationId: "op-9",
    cells: [{ x: 7, y: 3, z: 7, blockId: BLOCK.PLANK }]
  });
  eq("补齐后增量状态 = applied", res.status, DELTA_STATUS.APPLIED);
  eq("补齐的 rev7 已落地", world.get(5, 3, 5), BLOCK.STONE);
  eq("补齐的 rev8 已落地", world.get(6, 3, 6), BLOCK.DIRT);
  eq("目标增量 rev9 已落地", world.get(7, 3, 7), BLOCK.PLANK);
  eq("版本游标推进到 9", provider._revision, 9);
  ok(
    "确实请求了 /world/deltas 补齐接口",
    fetchImpl.calls.some((c) => c.path.startsWith("/api/orbit3/world/deltas"))
  );
  ok("补齐接口带了 since / until 参数", fetchImpl.calls.some((c) => /since=\d+/.test(c.path) && /until=\d+/.test(c.path)));
  eq("gap 计数为 1", provider.deltaStats.gap, 1);
}

// ============================================================
// 4. 补不齐 → 重拉快照（resync），且不丢修改
// ============================================================
section("4. 补不齐 → 重拉快照");
{
  const { server, provider, world, fetchImpl } = makeRig({ revision: 6, deltasEnabled: false });
  await provider.loadWorld();
  await provider.commitSnapshot();
  // 服务端权威世界已经发生了 rev7 / rev8 两次修改，但 /world/deltas 不可用
  server.setCell(5, 3, 5, BLOCK.STONE);
  server.setCell(6, 3, 6, BLOCK.DIRT);
  server.setCell(7, 3, 7, BLOCK.PLANK);
  server.revision = 9;

  const res = await provider.applyWorldDelta({
    worldRevision: 9,
    operationId: "op-9-resync",
    cells: [{ x: 7, y: 3, z: 7, blockId: BLOCK.PLANK }]
  });
  eq("补不齐 → 重拉快照后不再重复执行这条增量", res.status, DELTA_STATUS.DUPLICATE);
  eq("resync 计数为 1", provider.deltaStats.resync, 1);
  eq("重拉快照后 rev7 的修改没有丢", world.get(5, 3, 5), BLOCK.STONE);
  eq("重拉快照后 rev8 的修改没有丢", world.get(6, 3, 6), BLOCK.DIRT);
  eq("重拉快照后目标修改也在（来自权威快照）", world.get(7, 3, 7), BLOCK.PLANK);
  eq("版本游标与服务端一致", provider._revision, 9);
  ok("确实重拉了一次世界快照", fetchImpl.calls.filter((c) => c.path === "/api/orbit3/world").length >= 2);
}

// ============================================================
// 5. 快照锚点 + 增量缓冲（规格 §13）
// ============================================================
section("5. 快照锚点与增量缓冲");
{
  const { provider, world, server } = makeRig({ revision: 5 });
  const loaded = await provider.loadWorld();
  eq("锚点版本 = 快照版本", provider.anchorRevision, 5);

  // 快照落地之前到达的增量 → 必须缓冲，不能先落地（否则会被旧快照覆盖）
  const delta6 = {
    worldRevision: 6,
    operationId: "op-buffered",
    cells: [{ x: 8, y: 4, z: 8, blockId: BLOCK.STONE }]
  };
  const buffered = await provider.applyWorldDelta(delta6);
  eq("快照未落地时增量进入缓冲", buffered.status, DELTA_STATUS.BUFFERED);
  eq("缓冲条数为 1", provider.bufferedDeltaCount, 1);
  eq("缓冲期间世界没有被改动", world.get(8, 4, 8), BLOCK.AIR);
  eq("buffered 计数为 1", provider.deltaStats.buffered, 1);

  // 引擎把快照写进世界 → 放行缓冲
  landSnapshot(world, loaded);
  const committed = await provider.commitSnapshot();
  eq("放行了 1 条缓冲增量", committed.flushed, 1);
  eq("缓冲清空", provider.bufferedDeltaCount, 0);
  eq("缓冲增量在快照落地后生效", world.get(8, 4, 8), BLOCK.STONE);
  eq("版本游标推进到 6", provider._revision, 6);
  // 服务端权威世界也已经有这条修改（服务端先发增量，客户端后落地）
  server.pushDelta(delta6);

  // 快照里已经有的旧增量（≤ 锚点）放行时被跳过，不会重复执行
  const reloaded = await provider.loadWorld();
  eq("重新拉快照后锚点推进", provider.anchorRevision, 6);
  const old = await provider.applyWorldDelta({
    worldRevision: 5,
    operationId: "op-old",
    cells: [{ x: 9, y: 4, z: 9, blockId: BLOCK.SAND }]
  });
  eq("新快照落地前的旧增量进入缓冲", old.status, DELTA_STATUS.BUFFERED);
  landSnapshot(world, reloaded);
  await provider.commitSnapshot();
  eq("≤锚点的增量被跳过（快照已含）", world.get(9, 4, 9), BLOCK.AIR);
  eq("版本游标没有被旧增量拉回", provider._revision, 6);
}

// ============================================================
// 6. 断线重连：补齐的增量不重复执行
// ============================================================
section("6. 重连不重复执行");
{
  const { provider, world, server } = makeRig({ revision: 5 });
  await provider.loadWorld();
  await provider.commitSnapshot();
  const delta6 = {
    worldRevision: 6,
    operationId: "op-reconnect",
    cells: [{ x: 10, y: 5, z: 10, blockId: BLOCK.STONE }]
  };
  await provider.applyWorldDelta(delta6);
  server.pushDelta(delta6);
  const appliedBefore = provider.deltaStats.applied;

  // 断线重连：重新拉快照（版本没变）
  await provider.loadWorld();
  await provider.commitSnapshot();
  eq("重连后版本游标仍然是 6", provider._revision, 6);

  // 服务端重播同一条增量
  const replay = await provider.applyWorldDelta({
    worldRevision: 6,
    operationId: "op-reconnect",
    cells: [{ x: 10, y: 5, z: 10, blockId: BLOCK.STONE }]
  });
  eq("重播的增量被忽略", replay.status, DELTA_STATUS.DUPLICATE);
  eq("没有重复执行", provider.deltaStats.applied, appliedBefore);
  eq("世界状态没有变化", world.get(10, 5, 10), BLOCK.STONE);
}

// ============================================================
// 7. 操作结果：accepted / rejected
// ============================================================
section("7. 操作结果回调");
{
  const { provider, world } = makeRig({ revision: 5 });
  await provider.loadWorld();
  await provider.commitSnapshot();
  const events = [];
  provider.onOperationResult((evt) => events.push(evt));

  provider._pending.add("op-pending-1");
  eq("待确认数为 1", provider.pendingOperationCount, 1);

  const accepted = provider.applyOperationResult({
    operationId: "op-pending-1",
    accepted: true,
    worldRevision: 6
  });
  ok("accepted 处理成功", accepted.ok === true);
  eq("确认后待确认数归零", provider.pendingOperationCount, 0);
  eq("操作结果事件被广播", events.length, 1);
  eq("事件标记 accepted", events[1 - 1].accepted, true);

  const before = world.get(11, 5, 11);
  const rejected = provider.applyOperationResult({
    operationId: "op-rejected",
    accepted: false,
    code: ORBIT3_CODES.TARGET_CONFLICT,
    message: orbit3Message(ORBIT3_CODES.TARGET_CONFLICT)
  });
  ok("rejected 处理返回 ok", rejected.ok === true);
  eq("被拒绝时世界不发生任何改变", world.get(11, 5, 11), before);
  eq("失败码被记录", provider._lastFailure.code, ORBIT3_CODES.TARGET_CONFLICT);
  ok("失败有中文文案", typeof provider._lastFailure.message === "string" && provider._lastFailure.message.length > 0);
  eq("冲突时网络状态 = conflict", provider.netState, NET_STATE.CONFLICT);
  eq("冲突时存档状态 = error", provider.saveState, SAVE_STATE.ERROR);
  eq("操作结果事件广播了 2 次", events.length, 2);
}

// ============================================================
// 8. 本地存档不被远端增量污染
// ============================================================
section("8. 本地存档隔离");
{
  const { provider, world } = makeRig({ revision: 5 });
  await provider.loadWorld();
  await provider.commitSnapshot();
  await provider.applyWorldDelta({
    worldRevision: 6,
    operationId: "op-save",
    cells: [{ x: 12, y: 5, z: 12, blockId: BLOCK.STONE }]
  });
  eq("远端增量没有写进本地编辑增量", world.edits.size, 0);
  const saved = await provider.saveLocal(world.serializeEdits());
  ok("远端模式下 saveLocal 是 no-op（不报错）", saved.ok === true);
  eq("saveLocal 之后本地编辑增量依然为空", world.edits.size, 0);
}

// ============================================================
// 9. 未绑定世界 → 延迟应用（由调用方落格）
// ============================================================
section("9. 未绑定世界（延迟应用）");
{
  const { provider, world } = makeRig({ revision: 5, attach: false });
  await provider.loadWorld();
  await provider.commitSnapshot();
  const events = [];
  provider.onDelta((evt) => events.push(evt));
  const res = await provider.applyWorldDelta({
    worldRevision: 6,
    operationId: "op-deferred",
    cells: [{ x: 13, y: 5, z: 13, blockId: BLOCK.STONE }]
  });
  ok("未绑定世界时仍然返回成功", res.ok === true);
  eq("标记为延迟应用", res.deferred, true);
  eq("没有直接改世界（provider 不持有世界）", world.get(13, 5, 13), BLOCK.AIR);
  eq("事件里带上了格子供调用方落格", events[0].cells.length, 1);
  // 调用方自己落格
  world.applyCells(events[0].cells);
  eq("调用方落格后世界正确", world.get(13, 5, 13), BLOCK.STONE);
}

// ============================================================
// 10. 破坏性操作（拆除）
// ============================================================
section("10. 拆除增量");
{
  const { provider, world } = makeRig({ revision: 5 });
  await provider.loadWorld();
  await provider.commitSnapshot();
  world.set(14, 5, 14, BLOCK.STONE, false);
  const res = await provider.applyWorldDelta({
    worldRevision: 6,
    operationId: "op-remove",
    cells: [{ x: 14, y: 5, z: 14, blockId: BLOCK.AIR }]
  });
  eq("拆除增量状态 = applied", res.status, DELTA_STATUS.APPLIED);
  eq("方块被拆掉了", world.get(14, 5, 14), BLOCK.AIR);
  eq("拆除不写本地编辑增量", world.edits.size, 0);
  ok("拆除同样标脏了受影响 chunk", dirtyChunks(world).length >= 1);
}

// ============================================================
// 11. 非法增量
// ============================================================
section("11. 非法增量");
{
  const { provider } = makeRig({ revision: 5 });
  await provider.loadWorld();
  await provider.commitSnapshot();
  const res = await provider.applyWorldDelta(null);
  eq("非法增量状态 = invalid", res.status, DELTA_STATUS.INVALID);
  eq("非法增量的错误码", res.code, ORBIT3_CODES.INVALID_COMMAND);
  ok("非法增量有中文文案", typeof res.message === "string" && res.message.length > 0);
  eq("invalid 计数为 1", provider.deltaStats.invalid, 1);

  const noRev = await provider.applyWorldDelta({ cells: [{ x: 1, y: 1, z: 1, blockId: 1 }] });
  eq("缺少 worldRevision → invalid", noRev.status, DELTA_STATUS.INVALID);
  eq("invalid 计数为 2", provider.deltaStats.invalid, 2);
}

// ============================================================
// 12. 远端权威覆盖本地未确认编辑
// ============================================================
section("12. 远端覆盖本地未确认编辑");
{
  const { provider, world } = makeRig({ revision: 5 });
  await provider.loadWorld();
  await provider.commitSnapshot();
  // 本地玩家先放了一块（未确认）
  world.set(15, 5, 15, BLOCK.DIRT, true);
  eq("本地编辑增量里有这一格", world.edits.has("15,5,15"), true);

  // 服务端权威增量覆盖同一格
  await provider.applyWorldDelta({
    worldRevision: 6,
    operationId: "op-authority",
    cells: [{ x: 15, y: 5, z: 15, blockId: BLOCK.STONE }]
  });
  eq("世界以远端权威为准", world.get(15, 5, 15), BLOCK.STONE);
  eq("过期的本地编辑被作废", world.edits.has("15,5,15"), false);
}

// ============================================================
// 13. 只重建受影响 chunk
// ============================================================
section("13. 脏 chunk 范围");
{
  const { provider, world } = makeRig({ revision: 5 });
  await provider.loadWorld();
  await provider.commitSnapshot();
  // 先把世界弄脏：写入三个不同 chunk 的方块（chunk 1,0,0 必须存在，
  // 否则跨界邻接 chunk 不会被标记 —— 与既有 set() 语义一致）
  world.set(1, 1, 1, BLOCK.STONE, false);
  world.set(16, 1, 3, BLOCK.STONE, false);
  world.set(20, 1, 20, BLOCK.STONE, false);
  const dirtyBefore = dirtyChunks(world).length;
  ok("写完之后有脏 chunk", dirtyBefore >= 3);

  // 模拟渲染层消费脏标记
  for (const chunk of world.allChunks()) chunk.dirty = false;
  eq("清空脏标记", dirtyChunks(world).length, 0);

  await provider.applyWorldDelta({
    worldRevision: 6,
    operationId: "op-chunk",
    cells: [{ x: 3, y: 2, z: 3, blockId: BLOCK.STONE }]
  });
  const dirty = dirtyChunks(world);
  eq("只标脏了 1 个 chunk", dirty.length, 1);
  eq("标脏的是 chunk 0,0,0", dirty[0], "0,0,0");

  // 边界格：跨界时要连邻接 chunk 一起标脏
  for (const chunk of world.allChunks()) chunk.dirty = false;
  await provider.applyWorldDelta({
    worldRevision: 7,
    operationId: "op-chunk-edge",
    cells: [{ x: 15, y: 2, z: 15, blockId: BLOCK.STONE }]
  });
  const edgeDirty = dirtyChunks(world);
  // 增量 mesher 移植后标脏范围按切比雪夫半径 1：角格 (15,2,15)
  // 的对角邻居 chunk 1,0,1 的角格 AO 会读到本格，必须一并标脏
  // （旧实现只标轴向邻居，对角角格 AO 残留旧值）。本 rig 中
  // 存在的 chunk 只有 0,0,0 / 1,0,0 / 1,0,1，三者全在半径内。
  eq("边界角格标脏了 3 个 chunk（含对角）", edgeDirty.length, 3);
  ok("其中包含 chunk 0,0,0", edgeDirty.includes("0,0,0"));
  ok("其中包含 chunk 1,0,0", edgeDirty.includes("1,0,0"));
  ok("其中包含对角 chunk 1,0,1（AO 半径 1）", edgeDirty.includes("1,0,1"));
}

// ============================================================
// 14. 网络故障 → 明确的失败码
// ============================================================
section("14. 网络故障");
{
  const { provider } = makeRig({ revision: 5, failNetwork: true });
  const res = await provider.loadWorld();
  ok("网络故障时 loadWorld 失败", res.ok === false);
  eq("失败码 = WORLD_STORE_UNAVAILABLE", res.code, ORBIT3_CODES.WORLD_STORE_UNAVAILABLE);
  ok("失败有中文文案", typeof res.message === "string" && res.message.length > 0);
  eq("网络状态 = offline", provider.netState, NET_STATE.OFFLINE);
}

// ============================================================
// 15. 服务端口径对齐（Lead 拍板 · /api/orbit3/world/deltas）
//    · 操作账本项用 resultingRevision 作为版本号
//    · actorUserId / operationType 被识别
//    · rotations 推进版本但不改变体素
//    · resyncRequired === true → 必须整包重拉
// ============================================================
section("15. 服务端操作账本口径");
{
  const { provider, world } = makeRig({ revision: 5 });
  await provider.loadWorld();
  await provider.commitSnapshot();
  const events = [];
  provider.onDelta((evt) => events.push(evt));

  // 15a: 操作账本项（没有 worldRevision，只有 resultingRevision）
  const res = await provider.applyWorldDelta({
    operationId: "op-ledger-1",
    actorUserId: "user-b",
    operationType: "placeBlock",
    resultingRevision: 6,
    cells: [{ x: 11, y: 3, z: 11, blockId: BLOCK.STONE }]
  });
  eq("resultingRevision 被识别为版本号", res.status, DELTA_STATUS.APPLIED);
  eq("操作账本项的格子已落地", world.get(11, 3, 11), BLOCK.STONE);
  eq("版本游标推进到 6", provider._revision, 6);
  eq("actorUserId 被识别为来源", events[0].sourceUserId, "user-b");
  eq("operationType 被保留", events[0].operationType, "placeBlock");

  // 15b: rotateBlock 只有 rotations，没有 cells → 推进版本但不改变体素
  const rot = await provider.applyWorldDelta({
    operationId: "op-ledger-rot",
    actorUserId: "user-c",
    operationType: "rotateBlock",
    resultingRevision: 7,
    rotations: [{ x: 11, y: 3, z: 11, rotation: 2 }]
  });
  eq("旋转增量状态 = applied", rot.status, DELTA_STATUS.APPLIED);
  eq("旋转推进了版本游标", provider._revision, 7);
  eq("旋转没有改变体素", world.get(11, 3, 11), BLOCK.STONE);
  eq("广播里带上了旋转信息", rot.rotations.length, 1);
  eq("旋转信息指向正确的格子", rot.rotations[0].x, 11);
}

section("16. resyncRequired → 整包重拉");
{
  const { provider, world, server, fetchImpl } = makeRig({ revision: 6 });
  await provider.loadWorld();
  await provider.commitSnapshot();
  // 服务端权威世界已经变到 rev9，并且明确要求整包重拉
  server.setCell(20, 4, 20, BLOCK.STONE);
  server.revision = 9;
  server.resyncRequired = true;

  const res = await provider.applyWorldDelta({
    worldRevision: 9,
    operationId: "op-resync-required",
    cells: [{ x: 21, y: 4, z: 21, blockId: BLOCK.SAND }]
  });
  eq("resyncRequired → 走重拉快照路径（目标增量不再重复执行）", res.status, DELTA_STATUS.DUPLICATE);
  eq("resync 计数为 1", provider.deltaStats.resync, 1);
  eq("重拉后版本游标 = 9", provider._revision, 9);
  eq("重拉后权威修改已落地", world.get(20, 4, 20), BLOCK.STONE);
  ok(
    "确实重拉了一次世界快照",
    fetchImpl.calls.filter((c) => c.path === "/api/orbit3/world").length >= 2
  );
  ok(
    "确实请求了 /world/deltas（并被告知需要整包重拉）",
    fetchImpl.calls.some((c) => c.path.startsWith("/api/orbit3/world/deltas"))
  );
}

// ============================================================
// 17. 截断增量（truncated）→ 先补齐，补不齐才整包重拉
//     · 截断增量的 cells 是残缺的 → 绝不能直接落地（会得到"半截世界"）
//     · 先走 /world/deltas 补齐；补不齐才整包重拉
//     · 公开入口：catchUpDeltas(since) / applyTruncatedDelta(delta)
// ============================================================
section("17. 截断增量处理");
{
  // 17a: 截断增量 → 补齐后全量落地，残缺内容不被写入
  const rig = makeRig({ revision: 5 });
  await rig.provider.loadWorld();
  await rig.provider.commitSnapshot();
  // 服务端账本里已经有 6/7/8 三条操作，客户端只收到一条"截断"的广播
  rig.server.pushDelta({
    operationId: "op-t6",
    worldRevision: 6,
    cells: [{ x: 1, y: 1, z: 1, blockId: BLOCK.STONE }]
  });
  rig.server.pushDelta({
    operationId: "op-t7",
    worldRevision: 7,
    cells: [{ x: 2, y: 1, z: 2, blockId: BLOCK.SAND }]
  });
  rig.server.pushDelta({
    operationId: "op-t8",
    worldRevision: 8,
    cells: [{ x: 3, y: 1, z: 3, blockId: BLOCK.PLANK }]
  });

  const res = await rig.provider.applyWorldDelta({
    truncated: true,
    worldRevision: 8,
    operationId: "op-t8-partial",
    cells: [{ x: 30, y: 2, z: 30, blockId: BLOCK.DIRT }] // 残缺内容（不在账本里）
  });
  ok("截断增量被识别并计数", rig.provider.deltaStats.truncated >= 1);
  eq("截断增量走补齐路径（status=applied）", res.status, DELTA_STATUS.APPLIED);
  eq("补齐结果标记为 recovered", res.recovered, true);
  eq("补齐方式是 deltas（不是整包重拉）", res.via, "deltas");
  eq("补齐后版本游标 = 服务端游标", rig.provider._revision, 8);
  eq("账本里的 op-6 已落地", rig.world.get(1, 1, 1), BLOCK.STONE);
  eq("账本里的 op-7 已落地", rig.world.get(2, 1, 2), BLOCK.SAND);
  eq("账本里的 op-8 已落地", rig.world.get(3, 1, 3), BLOCK.PLANK);
  eq("截断增量里的残缺格子没有被落地", rig.world.get(30, 2, 30), BLOCK.AIR);
  ok(
    "确实请求了 /world/deltas 补齐",
    rig.fetchImpl.calls.some((c) => c.path.startsWith("/api/orbit3/world/deltas"))
  );
  ok(
    "补齐走的是差量而不是整包重拉",
    rig.fetchImpl.calls.filter((c) => c.path === "/api/orbit3/world").length === 1
  );

  // 17b: 补不齐（差量接口不可用）→ 整包重拉
  const rig2 = makeRig({ revision: 6, deltasEnabled: false });
  await rig2.provider.loadWorld();
  await rig2.provider.commitSnapshot();
  rig2.server.setCell(25, 3, 25, BLOCK.STONE);
  rig2.server.revision = 9;
  const res2 = await rig2.provider.applyWorldDelta({
    truncated: true,
    worldRevision: 9,
    cells: [{ x: 26, y: 3, z: 26, blockId: BLOCK.SAND }]
  });
  eq("补不齐 → 整包重拉（status=resync）", res2.status, DELTA_STATUS.RESYNC);
  eq("整包重拉后版本游标 = 9", rig2.provider._revision, 9);
  eq("整包重拉后权威修改已落地", rig2.world.get(25, 3, 25), BLOCK.STONE);
  ok(
    "确实重拉了一次世界快照",
    rig2.fetchImpl.calls.filter((c) => c.path === "/api/orbit3/world").length >= 2
  );

  // 17c: 公开入口 catchUpDeltas(since) → 先补齐，补不齐再整包
  const rig3 = makeRig({ revision: 5 });
  await rig3.provider.loadWorld();
  await rig3.provider.commitSnapshot();
  rig3.server.pushDelta({
    operationId: "op-c6",
    worldRevision: 6,
    cells: [{ x: 5, y: 1, z: 5, blockId: BLOCK.STONE }]
  });
  rig3.server.pushDelta({
    operationId: "op-c7",
    worldRevision: 7,
    cells: [{ x: 6, y: 1, z: 6, blockId: BLOCK.SAND }]
  });
  const caught = await rig3.provider.catchUpDeltas(7);
  eq("catchUpDeltas 走差量补齐", caught.via, "deltas");
  eq("catchUpDeltas 之后游标 = 7", rig3.provider._revision, 7);
  eq("catchUpDeltas 补齐的格子已落地", rig3.world.get(6, 1, 6), BLOCK.SAND);
  eq("catchUpDeltas 返回 recovered", caught.recovered, true);

  // 17d: applyTruncatedDelta —— 完整增量走正常应用路径
  const rig4 = makeRig({ revision: 5 });
  await rig4.provider.loadWorld();
  await rig4.provider.commitSnapshot();
  const res4 = await rig4.provider.applyTruncatedDelta({
    operationId: "op-full",
    worldRevision: 6,
    cells: [{ x: 7, y: 1, z: 7, blockId: BLOCK.PLANK }]
  });
  eq("完整增量经 applyTruncatedDelta 正常落地", res4.status, DELTA_STATUS.APPLIED);
  eq("完整增量的格子已落地", rig4.world.get(7, 1, 7), BLOCK.PLANK);

  // 17e: 快照尚未落地 → 截断增量不落地，要求调用方重载快照
  const rig5 = makeRig({ revision: 5 });
  await rig5.provider.loadWorld(); // 故意不 commitSnapshot
  const res5 = await rig5.provider.applyWorldDelta({
    truncated: true,
    worldRevision: 6,
    cells: [{ x: 8, y: 1, z: 8, blockId: BLOCK.DIRT }]
  });
  eq("快照未落地 → 截断增量不落地", rig5.world.get(8, 1, 8), BLOCK.AIR);
  eq("快照未落地 → 返回 needsSnapshot", res5.needsSnapshot, true);
  eq("快照未落地 → 返回失败", res5.ok, false);
  ok("失败带中文说明", typeof res5.message === "string" && res5.message.length > 0);
}

// ------------------------------------------------------------
// 汇总
// ------------------------------------------------------------
console.log("");
if (failed) {
  console.log("FAILED:");
  for (const name of failures) console.log(`  - ${name}`);
}
console.log(
  failed
    ? `ENGINE3D 204B DELTA TESTS FAILED (${passed} passed / ${failed} failed)`
    : `ALL ENGINE3D 204B DELTA TESTS PASSED (${passed})`
);
process.exit(failed ? 1 : 0);
