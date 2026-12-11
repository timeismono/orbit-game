// ============================================================
// ORBIT 3.0 · test/engine3d-204b-memory
// 20.4B-3b：客户端长时运行内存治理 + 远端建造碰撞一致性
//
// 覆盖两组场景：
//   §1 远端权威增量落地后，本地玩家的**碰撞/寻路立即**与新方块一致
//      （对方把方块放在我脚下/身上：不得卡死、不得穿模、不得掉进去）。
//   §2 客户端区块缓存 LRU：长时间运行不得无限增长内存；
//      超限区块可回收，并可按需重拉（整包 GET /api/orbit3/world，
//      或 /api/orbit3/world/deltas 的 chunks + worldRevision 判定）。
//
// 运行：node test\engine3d-204b-memory.mjs
// 纯逻辑测试（不依赖 three / 浏览器 / D1）。
// ============================================================
import { VoxelWorld, BLOCK, CHUNK_SIZE } from "../src/engine3d/voxel/index.mjs";
import { isSolid } from "../src/engine3d/voxel/blocks.mjs";
import { createBody, stepBody, moveHorizontal } from "../src/engine3d/physics/index.mjs";
import { isWalkable, findPath } from "../src/engine3d/navigation/index.mjs";
import { RemoteWorldProvider } from "../src/engine3d/world/remote-provider.mjs";

// ------------------------------------------------------------
// 迷你断言框架（与 test/engine3d-204b-delta.mjs 同一风格）
// ------------------------------------------------------------
let passed = 0;
let failed = 0;
const failures = [];

function ok(name, cond, extra = "") {
  if (cond) {
    passed += 1;
    return true;
  }
  failed += 1;
  failures.push(`${name}${extra ? " :: " + extra : ""}`);
  return false;
}

function eq(name, actual, expected) {
  return ok(
    name,
    Object.is(actual, expected),
    `expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`
  );
}

function section(title) {
  console.log(`\n== ${title}`);
}

function finish() {
  console.log("");
  if (failed) {
    console.log("FAILED:");
    for (const f of failures) console.log(`  - ${f}`);
  }
  console.log(`ALL ENGINE3D 204B MEMORY TESTS ${failed ? "FAILED" : "PASSED"} (${passed})`);
  console.log(`  passed=${passed} failed=${failed}`);
  if (failed) process.exitCode = 1;
}

// ------------------------------------------------------------
// 辅助：身体与实体方块是否相交（physics 的 collides 未导出，这里等价实现）
// ------------------------------------------------------------
function bodyOverlapsSolid(world, body) {
  const p = body.position;
  const hw = Number.isFinite(body.halfWidth) ? body.halfWidth : 0.32;
  const h = Number.isFinite(body.height) ? body.height : 1.8;
  const minX = Math.floor(p.x - hw);
  const maxX = Math.floor(p.x + hw);
  const minY = Math.floor(p.y);
  const maxY = Math.floor(p.y + h);
  const minZ = Math.floor(p.z - hw);
  const maxZ = Math.floor(p.z + hw);
  for (let cy = minY; cy <= maxY; cy += 1) {
    for (let cx = minX; cx <= maxX; cx += 1) {
      for (let cz = minZ; cz <= maxZ; cz += 1) {
        if (!world.inBounds(cx, cy, cz)) continue;
        if (!isSolid(world.get(cx, cy, cz))) continue;
        const hitX = (p.x + hw) > cx && (p.x - hw) < cx + 1;
        const hitY = (p.y + h) > cy && p.y < cy + 1;
        const hitZ = (p.z + hw) > cz && (p.z - hw) < cz + 1;
        if (hitX && hitY && hitZ) return true;
      }
    }
  }
  return false;
}

// ------------------------------------------------------------
// 辅助：世界 / 假服务端 / 假 fetch
// ------------------------------------------------------------
function base64(bytes) {
  return Buffer.from(bytes).toString("base64");
}

function makeWorld({ sizeX = 32, sizeY = 16, sizeZ = 32, ground = true } = {}) {
  const world = new VoxelWorld({ sizeX, sizeY, sizeZ, seed: 7 });
  if (ground) {
    // 按**区块顺序**铺地面 → LRU 顺序确定（(0,0,0) → (0,0,1) → (1,0,0) → (1,0,1)）
    const chunksX = Math.ceil(sizeX / CHUNK_SIZE);
    const chunksZ = Math.ceil(sizeZ / CHUNK_SIZE);
    for (let cx = 0; cx < chunksX; cx += 1) {
      for (let cz = 0; cz < chunksZ; cz += 1) {
        const x0 = cx * CHUNK_SIZE;
        const z0 = cz * CHUNK_SIZE;
        const x1 = Math.min(sizeX, x0 + CHUNK_SIZE);
        const z1 = Math.min(sizeZ, z0 + CHUNK_SIZE);
        for (let x = x0; x < x1; x += 1) {
          for (let z = z0; z < z1; z += 1) world.set(x, 0, z, BLOCK.STONE, false);
        }
      }
    }
  }
  return world;
}

function makeServer({ revision = 0, worldId = "couple-test" } = {}) {
  const cells = new Map();
  const ops = [];
  const server = {
    worldId,
    revision,
    cells,
    ops,
    set(x, y, z, id) { cells.set(`${x},${y},${z}`, id); },
    pushDelta(delta) {
      ops.push(delta);
      const rev = Number(delta.resultingRevision ?? delta.worldRevision);
      if (Number.isFinite(rev)) server.revision = Math.max(server.revision, rev);
      for (const c of delta.cells || []) server.set(c.x, c.y, c.z, c.blockId | 0);
      return delta;
    },
    snapshot() {
      const chunks = new Map();
      const ensure = (cx, cy, cz) => {
        const key = `${cx},${cy},${cz}`;
        if (!chunks.has(key)) {
          chunks.set(key, { cx, cy, cz, bytes: new Uint8Array(CHUNK_SIZE ** 3) });
        }
        return chunks.get(key);
      };
      for (const [key, id] of cells) {
        const [x, y, z] = key.split(",").map(Number);
        const cx = Math.floor(x / CHUNK_SIZE);
        const cy = Math.floor(y / CHUNK_SIZE);
        const cz = Math.floor(z / CHUNK_SIZE);
        const chunk = ensure(cx, cy, cz);
        const lx = x - cx * CHUNK_SIZE;
        const ly = y - cy * CHUNK_SIZE;
        const lz = z - cz * CHUNK_SIZE;
        chunk.bytes[(ly * CHUNK_SIZE + lz) * CHUNK_SIZE + lx] = id;
      }
      return {
        ok: true,
        protocol: "orbit3-world/v1",
        worldId,
        worldRevision: server.revision,
        world: {
          worldId,
          revision: server.revision,
          format: "orbit3d-world/v1",
          size: { x: 32, y: 16, z: 32 },
          chunks: [...chunks.values()].map((c) => ({
            cx: c.cx, cy: c.cy, cz: c.cz, data: base64(c.bytes), revision: 1
          }))
        }
      };
    },
    deltasSince(since, until) {
      const list = ops.filter((o) => {
        const rev = Number(o.resultingRevision ?? o.worldRevision);
        return rev > since && rev <= until;
      });
      return {
        ok: true,
        protocol: "orbit3-world/v1",
        worldId,
        worldRevision: server.revision,
        since,
        until,
        resyncRequired: false,
        resyncReason: "",
        operations: list,
        deltas: list
      };
    }
  };
  return server;
}

function jsonRes(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => JSON.stringify(body),
    json: async () => body
  };
}

function makeFetch(server, { failNetwork = false } = {}) {
  const calls = [];
  const fetchImpl = async (url, init = {}) => {
    calls.push({ url: String(url), method: init.method || "GET" });
    if (failNetwork) throw new Error("network down");
    const u = String(url);
    if (u.includes("/api/orbit3/world/deltas")) {
      const q = u.split("?")[1] || "";
      const params = new URLSearchParams(q);
      const since = Number(params.get("since") || 0);
      const until = Number(params.get("until") || server.revision);
      return jsonRes(server.deltasSince(since, until));
    }
    if (u.includes("/api/orbit3/world")) return jsonRes(server.snapshot());
    return jsonRes({ ok: false, code: "NOT_FOUND" }, 404);
  };
  return { fetchImpl, calls };
}

function makeRig({
  world = null,
  server = null,
  chunkLimit = 0,
  chunkCacheLimit = 64,
  operationHistoryLimit = 4096,
  attach = true
} = {}) {
  const w = world || makeWorld();
  const srv = server || makeServer();
  const { fetchImpl, calls } = makeFetch(srv);
  const provider = new RemoteWorldProvider({
    baseUrl: "http://127.0.0.1:8787",
    fetchImpl,
    world: attach ? w : null,
    chunkLimit,
    chunkCacheLimit,
    operationHistoryLimit
  });
  if (attach) provider.attachWorld(w);
  return { provider, world: w, server: srv, calls };
}

// ============================================================
// §1 远端权威增量落地 → 本地碰撞/寻路立即一致
// ============================================================
async function testCollisionConsistency() {
  section("§1 远端增量落地 → 碰撞/寻路立即一致");

  const { provider, world, server } = makeRig();
  // 角色站在 (5.5, 1, 5.5)（脚下 y=0 是石头地面）
  const body = createBody({ position: { x: 5.5, y: 1, z: 5.5 } });
  provider.setCollisionBody(body);

  const events = [];
  provider.onDelta((evt) => events.push(evt));
  let fixCount = 0;
  provider.onCollisionFix(() => { fixCount += 1; });

  eq("初始：角色不与实体方块相交", bodyOverlapsSolid(world, body), false);
  eq("初始：角色站在地面上 y=1", body.position.y, 1);

  // ① 对方把石头放在我**脚下**（y=1，正好是我脚所在的格）
  server.pushDelta({
    operationId: "op-feet",
    resultingRevision: 1,
    operationType: "placeBlock",
    actorUserId: "u2",
    cells: [{ x: 5, y: 1, z: 5, blockId: BLOCK.STONE }]
  });
  const res1 = await provider.applyWorldDelta(server.ops[0]);
  eq("脚下增量：落地成功", res1.status, "applied");
  eq("脚下增量：本地立即是新方块", world.get(5, 1, 5), BLOCK.STONE);
  ok("脚下增量：collisionFix 存在", res1.collisionFix && res1.collisionFix.resolved === true);
  eq("脚下增量：策略=抬到顶面", res1.collisionFix.strategy, "up");
  eq("脚下增量：角色被抬到方块顶面", body.position.y, 2);
  eq("脚下增量：解算后不再与方块相交", bodyOverlapsSolid(world, body), false);
  ok("脚下增量：provider 记录了 lastCollisionFix", !!provider._lastCollisionFix);
  ok("脚下增量：onDelta 事件带 collisionFix", events[0] && events[0].collisionFix
    && events[0].collisionFix.resolved === true);
  eq("脚下增量：onCollisionFix 订阅被调用", fixCount, 1);

  // ② 对方把石头放在我**头顶**（y=3，我站在 y=2，身体 2..3.8）
  server.pushDelta({
    operationId: "op-head",
    resultingRevision: 2,
    operationType: "placeBlock",
    actorUserId: "u2",
    cells: [{ x: 5, y: 3, z: 5, blockId: BLOCK.STONE }]
  });
  const res2 = await provider.applyWorldDelta(server.ops[1]);
  eq("头顶增量：落地成功", res2.status, "applied");
  eq("头顶增量：策略=侧向让位", res2.collisionFix.strategy, "side");
  ok("头顶增量：横向位置改变", body.position.x !== 5.5 || body.position.z !== 5.5);
  eq("头顶增量：解算后不再与方块相交", bodyOverlapsSolid(world, body), false);

  // ③ 远处增量 → 不应触发解算
  const beforeX = body.position.x;
  const beforeY = body.position.y;
  const beforeZ = body.position.z;
  server.pushDelta({
    operationId: "op-far",
    resultingRevision: 3,
    operationType: "placeBlock",
    actorUserId: "u2",
    cells: [{ x: 20, y: 1, z: 20, blockId: BLOCK.STONE }]
  });
  const res3 = await provider.applyWorldDelta(server.ops[2]);
  eq("远处增量：落地成功", res3.status, "applied");
  eq("远处增量：无穿插解算", res3.collisionFix, null);
  eq("远处增量：x 不变", body.position.x, beforeX);
  eq("远处增量：y 不变", body.position.y, beforeY);
  eq("远处增量：z 不变", body.position.z, beforeZ);

  // ④ 一次把多格塞进我身体周围 → 仍要解算成功（不卡死）
  const rig2 = makeRig();
  const body2 = createBody({ position: { x: 9.5, y: 1, z: 9.5 } });
  rig2.provider.setCollisionBody(body2);
  rig2.server.pushDelta({
    operationId: "op-burst",
    resultingRevision: 1,
    operationType: "placeBlock",
    cells: [
      { x: 9, y: 1, z: 9, blockId: BLOCK.STONE },
      { x: 10, y: 1, z: 9, blockId: BLOCK.STONE },
      { x: 9, y: 2, z: 9, blockId: BLOCK.STONE }
    ]
  });
  const res4 = await rig2.provider.applyWorldDelta(rig2.server.ops[0]);
  ok("多格塞入：解算成功", res4.collisionFix && res4.collisionFix.resolved === true);
  eq("多格塞入：解算后不再相交", bodyOverlapsSolid(rig2.world, body2), false);

  // ⑤ 解算后物理不再「卡死 / 掉进去」
  const rig3 = makeRig();
  const body3 = createBody({ position: { x: 5.5, y: 1, z: 5.5 } });
  rig3.provider.setCollisionBody(body3);
  rig3.server.pushDelta({
    operationId: "op-under",
    resultingRevision: 1,
    operationType: "placeBlock",
    cells: [{ x: 5, y: 1, z: 5, blockId: BLOCK.STONE }]
  });
  await rig3.provider.applyWorldDelta(rig3.server.ops[0]);
  eq("解算后：站在新方块顶面", body3.position.y, 2);
  // 继续模拟物理若干帧：不应掉进方块（y 保持 2），也不应被卡死（能横向移动）
  for (let i = 0; i < 10; i += 1) {
    stepBody(rig3.world, body3, 1 / 60, { x: 0, y: 0, z: 0 }, { gravity: true });
  }
  ok("解算后：物理稳定在方块顶面（不掉进去）", Math.abs(body3.position.y - 2) < 0.001,
    `y=${body3.position.y}`);
  eq("解算后：不与方块相交", bodyOverlapsSolid(rig3.world, body3), false);
  const x0 = body3.position.x;
  moveHorizontal(rig3.world, body3, 0.5, 0);
  ok("解算后：横向移动未被回退（不卡死）", body3.position.x > x0,
    `x=${body3.position.x} (start ${x0})`);

  // ------------------------------------------------------------
  // 寻路 / 导航立即跟上
  // ------------------------------------------------------------
  const rig4 = makeRig();
  const w4 = rig4.world;
  eq("导航：初始该列可站立", isWalkable(w4, 10, 10), true);
  eq("导航：初始站立面 y=1", w4.standHeight(10, 10), 1);
  rig4.server.pushDelta({
    operationId: "op-water",
    resultingRevision: 1,
    operationType: "placeBlock",
    cells: [{ x: 10, y: 1, z: 10, blockId: BLOCK.WATER }]
  });
  await rig4.provider.applyWorldDelta(rig4.server.ops[0]);
  eq("导航：远端放水后该列立即不可站立", isWalkable(w4, 10, 10), false);
  eq("导航：该列变成水柱", w4.isWaterColumn(10, 10), true);
  const path = findPath(w4, { x: 8, z: 10 }, { x: 10, z: 10 });
  eq("导航：寻路到水柱失败", path.ok, false);
  rig4.server.pushDelta({
    operationId: "op-step",
    resultingRevision: 2,
    operationType: "placeBlock",
    cells: [{ x: 11, y: 1, z: 10, blockId: BLOCK.STONE }]
  });
  await rig4.provider.applyWorldDelta(rig4.server.ops[1]);
  eq("导航：远端垫高后站立面立即更新", w4.standHeight(11, 10), 2);
  eq("导航：垫高后仍可站立", isWalkable(w4, 11, 10), true);
}

// ============================================================
// §2 区块 LRU 内存治理
// ============================================================
async function testChunkMemory() {
  section("§2 区块 LRU 内存治理");

  // 32×16×32 的地面 → 4 个区块（x∈{0,1}, z∈{0,1}）
  const { provider, world, calls } = makeRig({ chunkLimit: 2, chunkCacheLimit: 2 });
  const body = createBody({ position: { x: 20.5, y: 1, z: 5.5 } }); // 区块 (1,0,0)
  provider.setCollisionBody(body);

  eq("初始：驻留 4 个区块", world.chunkResidency().resident, 4);
  eq("初始：区块上限已生效", world.chunkResidency().limit, 2);

  // 订阅回收事件（渲染层据此释放网格）
  const evicted = [];
  world.onChunkEvicted((coord, bytes) => evicted.push({ coord, bytes }));

  const pruned = await provider.pruneChunks({ limit: 2, keepRadius: 0 });
  ok("回收：至少回收 1 个区块", pruned.evicted.length >= 1, JSON.stringify(pruned.evicted));
  eq("回收：驻留数降到上限", world.chunkResidency().resident, 2);
  eq("回收：事件被触发", evicted.length, pruned.evicted.length);
  ok("回收：事件带坐标与字节", evicted[0] && evicted[0].coord && evicted[0].bytes
    && evicted[0].bytes.length === CHUNK_SIZE ** 3);
  ok("回收：角色所在区块未被回收",
    pruned.evicted.every((e) => !(e.coord.x === 1 && e.coord.y === 0 && e.coord.z === 0)));
  eq("回收：被回收的区块本地读作空气", world.get(0, 0, 0), BLOCK.AIR);

  // 回收的字节进缓存 → 可按需恢复（不重拉整包）
  const cached = provider.getCachedChunkBytes({ x: 0, y: 0, z: 0 });
  ok("缓存：回收的区块字节已进 LRU 缓存", !!cached);
  eq("缓存：缓存条目不超过上限", provider.chunkMemoryStats().cached <= 2, true);
  const callsBefore = calls.length;
  const rehydrated = await provider.rehydrateChunk({ x: 0, y: 0, z: 0 });
  eq("恢复：走本地缓存", rehydrated.via, "cache");
  eq("恢复：没有产生网络请求", calls.length, callsBefore);
  eq("恢复：区块重新驻留", world.chunkResidency().resident, 3);
  eq("恢复：区块内容完整（地面还在）", world.get(0, 0, 0), BLOCK.STONE);

  // 应用增量到**已回收**的区块 → 必须先恢复，否则区块内其它格子会丢
  await provider.pruneChunks({ limit: 2, keepRadius: 0 });
  const residentBefore = world.chunkResidency().resident;
  // 第二次回收后，被回收的是 (1,0,1)（LRU 最旧且未被保护）→ 增量打进这个区块
  const resPruned = await provider.applyWorldDelta({
    operationId: "op-into-pruned",
    resultingRevision: 1,
    operationType: "placeBlock",
    cells: [{ x: 16, y: 1, z: 16, blockId: BLOCK.PLANK }]
  });
  ok("增量进入被回收区块：先恢复了区块",
    Array.isArray(resPruned.restoredChunks) && resPruned.restoredChunks.length >= 1,
    JSON.stringify(resPruned.restoredChunks));
  eq("增量进入被回收区块：落地正确", world.get(16, 1, 16), BLOCK.PLANK);
  eq("增量进入被回收区块：区块内其它格子没丢", world.get(16, 0, 16), BLOCK.STONE);
  ok("增量进入被回收区块：驻留数未减少", world.chunkResidency().resident >= residentBefore - 1);

  // 缓存不可用（本地之后又改过该区块）→ 回退整包重拉
  const rig2 = makeRig({ chunkLimit: 2, chunkCacheLimit: 4 });
  const w2 = rig2.world;
  const p2 = rig2.provider;
  // 依次改动 A(0,0,0) / B(0,0,1) / C(1,0,0) → LRU 顺序变成 D, A, B, C
  // （回收时先回收最旧的 D，再回收 A）
  await p2.applyWorldDelta({
    operationId: "op-touch-a",
    resultingRevision: 1,
    operationType: "placeBlock",
    cells: [{ x: 0, y: 1, z: 0, blockId: BLOCK.PLANK }]
  });
  await p2.applyWorldDelta({
    operationId: "op-touch-b",
    resultingRevision: 2,
    operationType: "placeBlock",
    cells: [{ x: 0, y: 1, z: 16, blockId: BLOCK.PLANK }]
  });
  await p2.applyWorldDelta({
    operationId: "op-touch-c",
    resultingRevision: 3,
    operationType: "placeBlock",
    cells: [{ x: 16, y: 1, z: 0, blockId: BLOCK.PLANK }]
  });
  const pruned2 = await p2.pruneChunks({ limit: 2, keepRadius: 0 });
  ok("缓存过期：A 区块已被回收",
    pruned2.evicted.some((e) => e.coord.x === 0 && e.coord.y === 0 && e.coord.z === 0),
    JSON.stringify(pruned2.evicted));
  // 人为把 A 的缓存版本写成很旧 → 缓存不可信（本地之后又改过该区块）
  p2._cacheChunkBytes({ x: 0, y: 0, z: 0 }, new Uint8Array(CHUNK_SIZE ** 3), 0);
  const calls2 = rig2.calls.length;
  const re2 = await p2.rehydrateChunk({ x: 0, y: 0, z: 0 });
  eq("缓存过期：回退整包重拉", re2.via, "snapshot");
  ok("缓存过期：确实请求了整包世界", rig2.calls.length > calls2
    && rig2.calls.some((c) => c.url.includes("/api/orbit3/world")
      && !c.url.includes("/deltas")));
  eq("缓存过期：重拉后区块驻留", w2.chunkResidency().resident >= 1, true);

  // 操作历史有上限（长时运行不能让 Map / Set 无限增长）
  const rig3 = makeRig({ operationHistoryLimit: 4 });
  const p3 = rig3.provider;
  for (let i = 1; i <= 10; i += 1) {
    rig3.server.pushDelta({
      operationId: `op-${i}`,
      resultingRevision: i,
      operationType: "placeBlock",
      cells: [{ x: i, y: 1, z: 1, blockId: BLOCK.STONE }]
    });
    await p3.applyWorldDelta(rig3.server.ops[i - 1]);
  }
  const stats = p3.chunkMemoryStats();
  ok("操作历史：_applied 不超过上限", stats.appliedHistory <= 4, `size=${stats.appliedHistory}`);
  ok("操作历史：_seenOperations 不超过上限", stats.seenOperations <= 4,
    `size=${stats.seenOperations}`);
  eq("操作历史：上限值已上报", stats.operationHistoryLimit, 4);
  // 旧 operationId 重放：即使被挤出幂等表，版本检查仍会拦住（不重复执行）
  const replay = await p3.applyWorldDelta({
    operationId: "op-1",
    resultingRevision: 1,
    operationType: "placeBlock",
    cells: [{ x: 1, y: 1, z: 1, blockId: BLOCK.STONE }]
  });
  ok("操作历史：旧增量重放不重复执行",
    replay.status === "duplicate" || replay.status === "stale", `status=${replay.status}`);

  // 内存统计可读
  const rig4 = makeRig({ chunkLimit: 2, chunkCacheLimit: 2 });
  await rig4.provider.pruneChunks({ limit: 2, keepRadius: 0 });
  const st4 = rig4.provider.chunkMemoryStats();
  ok("内存统计：含驻留数", Number.isFinite(st4.resident));
  ok("内存统计：含缓存字节数", Number.isFinite(st4.cacheBytes) && st4.cacheBytes >= 0);
  ok("内存统计：含待确认数", Number.isFinite(st4.pending));
  eq("内存统计：缓存不超过上限", st4.cached <= 2, true);
}

// ============================================================
// 主流程
// ============================================================
(async () => {
  await testCollisionConsistency();
  await testChunkMemory();
  finish();
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
