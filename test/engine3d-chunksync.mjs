// ORBIT 3.0 第 20.3B-01 阶段：区块同步 / 幽灵方块 / 隐形碰撞 纯逻辑测试（Node 直跑）
// 覆盖：
//   1) 脏区块计算：移除方块后，目标区块与跨区块邻接区块都被标脏
//   2) 面剔除与面重建：跨界接触面在移除前被剔除、移除后必须重新生成
//   3) 幽灵方块：移除后该格不再出现在重建网格里
//   4) 隐形碰撞：碰撞查询直接读世界数据，移除后不再命中该格
//   5) 存档链路：world.set(...,true) -> localStorage 存档 -> 重载后该格为空
import assert from "node:assert";

import { BLOCK, CHUNK_SIZE, VoxelWorld, chunkKey } from "../src/engine3d/voxel/index.mjs";
import { buildChunkMeshData } from "../src/engine3d/voxel/mesher.mjs";
import { createBody, moveHorizontal } from "../src/engine3d/physics/index.mjs";
import { LocalWorldStore } from "../src/engine3d/persistence/index.mjs";

let passed = 0;
function ok(name, cond) {
  assert.ok(cond, name);
  passed += 1;
  console.log("ok -", name);
}
function eq(name, a, b) {
  assert.deepStrictEqual(a, b, `${name}: ${JSON.stringify(a)} !== ${JSON.stringify(b)}`);
  passed += 1;
  console.log("ok -", name);
}

// ------------------------------------------------------------
// 测试工具
// ------------------------------------------------------------

/** 构建某个区块的网格数据（opaque 通道）。 */
function meshOf(world, coord) {
  const chunk = world.chunkAt(coord.x * CHUNK_SIZE, coord.y * CHUNK_SIZE, coord.z * CHUNK_SIZE, true);
  return buildChunkMeshData(world, chunk, { textured: true, cornerSegments: 2, lips: true });
}

/** 网格里所有三角形的重心。 */
function centroids(data) {
  const p = data.positions;
  const idx = data.indices;
  const out = [];
  for (let i = 0; i + 2 < idx.length; i += 3) {
    const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
    out.push({
      x: (p[a] + p[b] + p[c]) / 3,
      y: (p[a + 1] + p[b + 1] + p[c + 1]) / 3,
      z: (p[a + 2] + p[b + 2] + p[c + 2]) / 3,
      v: [
        [p[a], p[a + 1], p[a + 2]],
        [p[b], p[b + 1], p[b + 2]],
        [p[c], p[c + 1], p[c + 2]]
      ]
    });
  }
  return out;
}

/** 该格是否还有可见面（幽灵方块检测；边界上的面不算）。 */
function cellHasGeometry(data, cell, eps = 1e-4) {
  const planes = [
    ["x", cell.x], ["x", cell.x + 1],
    ["y", cell.y], ["y", cell.y + 1],
    ["z", cell.z], ["z", cell.z + 1]
  ];
  return planes.some(([axis, plane]) => hasFaceOnPlane(data, axis, plane, cell, eps));
}

/** 指定平面（x=const / y=const / z=const）上、落在给定格范围内是否有面。 */
function hasFaceOnPlane(data, axis, plane, cell, eps = 1e-4) {
  const ai = axis === "x" ? 0 : axis === "y" ? 1 : 2;
  const others = axis === "x" ? ["y", "z"] : axis === "y" ? ["x", "z"] : ["x", "y"];
  const oi = others.map((a) => (a === "x" ? 0 : a === "y" ? 1 : 2));
  return centroids(data).some((c) => c.v.every((v) => Math.abs(v[ai] - plane) < eps)
    && Math.abs(c[others[0]] - (cell[others[0]] + 0.5)) <= 0.6
    && Math.abs(c[others[1]] - (cell[others[1]] + 0.5)) <= 0.6);
}

function freshWorld() {
  return new VoxelWorld({ sizeX: 32, sizeY: 16, sizeZ: 32, seed: 1 });
}

// ------------------------------------------------------------
// 1) 区块内部移除：脏标记 + 幽灵方块
// ------------------------------------------------------------
{
  const world = freshWorld();
  world.set(5, 5, 5, BLOCK.STONE, false);
  const chunk = world.chunkAt(5, 5, 5, false);
  const key = chunkKey(chunk.coord);
  chunk.dirty = false;
  const before = meshOf(world, chunk.coord);
  ok("interior: block renders before removal", cellHasGeometry(before.opaque, { x: 5, y: 5, z: 5 }));

  const touched = world.set(5, 5, 5, BLOCK.AIR, true);
  ok("interior: removal marks own chunk dirty", chunk.dirty === true);
  ok("interior: touched chunk list contains own chunk", touched.includes(key));

  chunk.dirty = false;
  const after = meshOf(world, chunk.coord);
  ok("interior: no ghost geometry after removal", !cellHasGeometry(after.opaque, { x: 5, y: 5, z: 5 }));
  eq("interior: world data is empty after removal", world.get(5, 5, 5), BLOCK.AIR);
}

// ------------------------------------------------------------
// 2) 跨区块移除（x=15 / x=16）：邻接区块必须标脏 + 接触面必须重建
// ------------------------------------------------------------
{
  const world = freshWorld();
  world.set(15, 5, 5, BLOCK.STONE, false);
  world.set(16, 5, 5, BLOCK.STONE, false);
  const left = world.chunkAt(15, 5, 5, false);
  const right = world.chunkAt(16, 5, 5, false);
  ok("cross-x: blocks live in two different chunks", chunkKey(left.coord) !== chunkKey(right.coord));

  const leftBefore = meshOf(world, left.coord);
  const rightBefore = meshOf(world, right.coord);
  ok("cross-x: contact face is culled while both blocks exist",
    !hasFaceOnPlane(rightBefore.opaque, "x", 16, { y: 5, z: 5 }));

  left.dirty = false;
  right.dirty = false;
  const touched = world.set(15, 5, 5, BLOCK.AIR, true);
  ok("cross-x: removal dirties both chunks", left.dirty === true && right.dirty === true);
  ok("cross-x: touched chunk list contains both chunks",
    touched.includes(chunkKey(left.coord)) && touched.includes(chunkKey(right.coord)));

  const leftAfter = meshOf(world, left.coord);
  const rightAfter = meshOf(world, right.coord);
  ok("cross-x: removed cell has no ghost geometry", !cellHasGeometry(leftAfter.opaque, { x: 15, y: 5, z: 5 }));
  ok("cross-x: neighbour contact face is regenerated",
    hasFaceOnPlane(rightAfter.opaque, "x", 16, { y: 5, z: 5 }));
}

// ------------------------------------------------------------
// 3) 跨区块移除（z=15 / z=16）
// ------------------------------------------------------------
{
  const world = freshWorld();
  world.set(5, 5, 15, BLOCK.STONE, false);
  world.set(5, 5, 16, BLOCK.STONE, false);
  const near = world.chunkAt(5, 5, 15, false);
  const far = world.chunkAt(5, 5, 16, false);
  const farBefore = meshOf(world, far.coord);
  ok("cross-z: contact face is culled while both blocks exist",
    !hasFaceOnPlane(farBefore.opaque, "z", 16, { x: 5, y: 5 }));

  near.dirty = false;
  far.dirty = false;
  const touched = world.set(5, 5, 15, BLOCK.AIR, true);
  ok("cross-z: removal dirties both chunks", near.dirty === true && far.dirty === true);
  ok("cross-z: touched chunk list contains both chunks",
    touched.includes(chunkKey(near.coord)) && touched.includes(chunkKey(far.coord)));

  const farAfter = meshOf(world, far.coord);
  ok("cross-z: neighbour contact face is regenerated",
    hasFaceOnPlane(farAfter.opaque, "z", 16, { x: 5, y: 5 }));
}

// ------------------------------------------------------------
// 4) 区块角落移除（x=15 且 z=15）：三个区块都要标脏
// ------------------------------------------------------------
{
  const world = freshWorld();
  world.set(15, 5, 15, BLOCK.STONE, false);
  world.set(16, 5, 15, BLOCK.STONE, false);
  world.set(15, 5, 16, BLOCK.STONE, false);
  const c0 = world.chunkAt(15, 5, 15, false);
  const c1 = world.chunkAt(16, 5, 15, false);
  const c2 = world.chunkAt(15, 5, 16, false);
  for (const c of [c0, c1, c2]) c.dirty = false;

  const touched = world.set(15, 5, 15, BLOCK.AIR, true);
  ok("corner: three chunks are dirtied", c0.dirty === true && c1.dirty === true && c2.dirty === true);
  eq("corner: touched chunk list has three entries", touched.length, 3);

  const m1 = meshOf(world, c1.coord);
  const m2 = meshOf(world, c2.coord);
  ok("corner: x-neighbour contact face regenerated",
    hasFaceOnPlane(m1.opaque, "x", 16, { y: 5, z: 15 }));
  ok("corner: z-neighbour contact face regenerated",
    hasFaceOnPlane(m2.opaque, "z", 16, { x: 15, y: 5 }));
}

// ------------------------------------------------------------
// 5) 邻接区块尚不存在时（稀疏世界）：不崩、目标区块仍然重建
// ------------------------------------------------------------
{
  const world = freshWorld();
  world.set(20, 5, 20, BLOCK.STONE, false);        // 单独一个区块
  const chunk = world.chunkAt(20, 5, 20, false);
  chunk.dirty = false;
  const touched = world.set(20, 5, 20, BLOCK.AIR, true);
  ok("sparse: own chunk is dirtied", chunk.dirty === true);
  ok("sparse: touched chunk list still contains the chunk", touched.includes(chunkKey(chunk.coord)));
  eq("sparse: world data is empty after removal", world.get(20, 5, 20), BLOCK.AIR);
}

// ------------------------------------------------------------
// 6) 隐形碰撞：碰撞源直接读世界数据，移除后立即可通行
// ------------------------------------------------------------
{
  const world = freshWorld();
  // 两格高的墙（STEP_HEIGHT 只有 1 格高，踩不上去）
  world.set(5, 5, 5, BLOCK.STONE, false);
  world.set(5, 6, 5, BLOCK.STONE, false);
  // 角色站在墙西侧的地面上（不与方块重叠），向右走应被挡住
  const body = createBody({ position: { x: 4.5, y: 5, z: 5.5 } });
  moveHorizontal(world, body, 0.2, 0);
  eq("collision: body is blocked by the solid wall", body.position.x, 4.5);

  // 拆掉墙 -> 碰撞立刻消失（碰撞源就是 world 数据，不存在隐形碰撞）
  world.set(5, 5, 5, BLOCK.AIR, true);
  world.set(5, 6, 5, BLOCK.AIR, true);
  eq("collision: world data cleared", world.get(5, 5, 5), BLOCK.AIR);
  const body2 = createBody({ position: { x: 4.5, y: 5, z: 5.5 } });
  moveHorizontal(world, body2, 0.2, 0);
  ok("collision: body can move through the removed cell", body2.position.x > 4.5);
}

// ------------------------------------------------------------
// 7) 存档链路：拆除结果刷新后仍然保存
// ------------------------------------------------------------
{
  const world = freshWorld();
  world.set(5, 5, 5, BLOCK.STONE, false);
  world.set(5, 5, 5, BLOCK.AIR, true);

  const store = new LocalWorldStore("chunksync-test-world");
  store.clear();
  const ser = world.serializeEdits();
  const doc = { seed: ser.seed, revision: 0, edits: ser.edits };
  const saved = store.save(doc);
  ok("persistence: save ok", saved && saved.ok === true);

  const loaded = store.load();
  ok("persistence: doc loads back", !!loaded && loaded.format === "orbit3d-world/v1");
  eq("persistence: removal is recorded in edits", loaded.edits["5,5,5"], BLOCK.AIR);

  const reloaded = new VoxelWorld({ sizeX: 32, sizeY: 16, sizeZ: 32, seed: loaded.seed });
  reloaded.applyEdits(loaded);
  eq("persistence: reloaded world keeps the cell empty", reloaded.get(5, 5, 5), BLOCK.AIR);
  store.clear();
}

// ------------------------------------------------------------
// 8) 装饰幽灵：支撑方块被挖掉后，装饰点位必须失效
// ------------------------------------------------------------
{
  const world = freshWorld();
  world.set(3, 5, 3, BLOCK.GRASS, false);
  world.set(4, 5, 3, BLOCK.GRASS, false);
  world.decorSpots = [
    { x: 3, z: 3, topY: 5, kind: "tuft" },
    { x: 4, z: 3, topY: 5, kind: "flower" }
  ];
  eq("decor: both spots are supported", world.supportedDecorSpots().length, 2);

  world.set(3, 5, 3, BLOCK.AIR, true);
  const spots = world.supportedDecorSpots();
  eq("decor: removing the support drops that decoration", spots.length, 1);
  ok("decor: the untouched spot survives", spots[0].x === 4 && spots[0].kind === "flower");
}

console.log(`\n${passed} assertions passed.`);
