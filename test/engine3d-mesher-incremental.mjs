// ORBIT 3.0 · 增量 mesher 正确性专项（移植自本地线 20.3c-perf
// 提交 39072b4，适配 20.4B 基线：线上 voxel 层无 orientation
// API，原型旋转随机项在无此 API 时跳过；另加 applyChunkBytes
// 批量替换用例，覆盖 20.4A/B 远端区块落地路径）。
// - 随机编辑序列（放置/拆除/旋转/水体/草雪唇边/原型件/跨
//   chunk 边界与角点/整区清空恢复）后，ChunkMeshCache 组装
//   结果与 buildChunkMeshData 全量构建逐字节一致（两通道五
//   数组），证明圆角/唇边/AO/色调/接缝视觉零变化。
// - 标脏语义：对角邻居 chunk、水柱上方 chunk 必须标脏（旧
//   实现漏标，角格 AO/水深色会残留）。
// - 回退语义：变更未知（null）/选项变化/记录溢出 -> 全量。
import assert from "node:assert";

import { BLOCK, VoxelWorld, chunkKey } from "../src/engine3d/voxel/index.mjs";
import { buildChunkMeshData, ChunkMeshCache } from "../src/engine3d/voxel/mesher.mjs";
import { generateTestWorld, mulberry32 } from "../src/engine3d/terrain/index.mjs";
import { generateHomeWorld } from "../src/engine3d/terrain/home.mjs";
import { generateShowcaseWorld } from "../src/engine3d/terrain/showcase.mjs";

let passed = 0;
function ok(name, cond, extra = "") {
  assert.ok(cond, `${name} ${extra}`);
  passed += 1;
  console.log("ok -", name);
}

const OPTS = { textured: true, cornerSegments: 2, lips: true };

function sameData(a, b) {
  for (const ch of ["opaque", "water"]) {
    for (const f of ["positions", "normals", "colors", "uvs", "indices"]) {
      const x = a[ch][f], y = b[ch][f];
      if (x.length !== y.length) return `${ch}.${f} len ${x.length}!=${y.length}`;
      for (let i = 0; i < x.length; i += 1) {
        if (x[i] !== y[i]) return `${ch}.${f}[${i}] ${x[i]}!=${y[i]}`;
      }
    }
  }
  return null;
}

/** 模拟 rendering.refreshDirtyChunks：消费变更格、更新脏 chunk 缓存。 */
class Harness {
  constructor(world, opts = OPTS) {
    this.world = world;
    this.opts = opts;
    this.caches = new Map();
    for (const chunk of world.allChunks()) {
      this.caches.set(chunkKey(chunk.coord), new ChunkMeshCache(world, chunk, opts));
      chunk.dirty = false;
    }
    world.consumeMeshDirtyCells();
  }
  refresh() {
    const changed = this.world.consumeMeshDirtyCells();
    for (const chunk of this.world.allChunks()) {
      if (!chunk.dirty) continue;
      const key = chunkKey(chunk.coord);
      let cache = this.caches.get(key);
      if (!cache || !cache.matches(this.world, this.opts)) {
        cache = new ChunkMeshCache(this.world, chunk, this.opts);
        this.caches.set(key, cache);
      } else cache.update(this.world, changed);
      chunk.dirty = false;
    }
  }
  verify(label) {
    for (const chunk of this.world.allChunks()) {
      const cache = this.caches.get(chunkKey(chunk.coord));
      const diff = sameData(cache.data(), buildChunkMeshData(this.world, chunk, this.opts));
      if (diff) return `${label} chunk ${chunkKey(chunk.coord)} ${diff}`;
    }
    return null;
  }
}

const PLACEABLE = [BLOCK.GRASS, BLOCK.DIRT, BLOCK.STONE, BLOCK.SAND, BLOCK.SNOW,
  BLOCK.PLANK, BLOCK.STONE_BRICK, BLOCK.MOSS_ROCK, BLOCK.FARMLAND_DRY,
  BLOCK.STONE_PATH, BLOCK.GRASS_SLOPE, BLOCK.STONE_STEPS, BLOCK.WATER];

// 1) 三世界随机编辑序列：每批 1-8 格，含边界/角点/水体/旋转
for (const [name, gen, seed] of [
  ["test", generateTestWorld, 11], ["home", generateHomeWorld, 22], ["showcase", generateShowcaseWorld, 33]
]) {
  const world = gen();
  const h = new Harness(world);
  ok(`${name}: initial cache == full build`, !h.verify(name), h.verify(name) || "");
  const rng = mulberry32(seed);
  let failure = null;
  for (let batch = 0; batch < 120 && !failure; batch += 1) {
    const n = 1 + Math.floor(rng() * 8);
    for (let i = 0; i < n; i += 1) {
      // 偏置到 chunk 边界/角点与建造区，覆盖接缝路径
      const pick = rng();
      const x = pick < 0.3 ? [15, 16, 0, 31][Math.floor(rng() * 4)]
        : Math.floor(rng() * 32);
      const z = pick < 0.3 ? [15, 16, 0, 31][Math.floor(rng() * 4)]
        : Math.floor(rng() * 32);
      const y = 3 + Math.floor(rng() * 8);
      const id = rng() < 0.35 ? BLOCK.AIR : PLACEABLE[Math.floor(rng() * PLACEABLE.length)];
      world.set(x, y, z, id, true);
      if (rng() < 0.25) world.setOrientation?.(x, y, z, Math.floor(rng() * 4));
    }
    h.refresh();
    failure = h.verify(`${name} batch ${batch}`);
  }
  ok(`${name}: 120 random edit batches byte-identical`, !failure, failure || "");
}

// 2) 整区清空 / 恢复（243 格一次批量）
{
  const world = generateTestWorld();
  const h = new Harness(world);
  const cells = [];
  for (let x = 22; x <= 30; x += 1) for (let z = 22; z <= 30; z += 1)
    for (let y = 5; y <= 7; y += 1) cells.push([x, y, z, (x + z + y) % 3 === 0 ? BLOCK.GRASS : BLOCK.PLANK]);
  for (const [x, y, z, id] of cells) world.set(x, y, z, id, true);
  h.refresh();
  ok("zone filled 243 byte-identical", !h.verify("fill"), h.verify("fill") || "");
  for (const [x, y, z] of cells) world.set(x, y, z, BLOCK.AIR, true);
  h.refresh();
  ok("zone cleared byte-identical", !h.verify("clear"), h.verify("clear") || "");
  for (const [x, y, z, id] of cells) world.set(x, y, z, id, true);
  h.refresh();
  ok("zone restored byte-identical", !h.verify("restore"), h.verify("restore") || "");
}

// 3) 单格影响范围有界（内部格 <=27，增量模式）
{
  const world = generateTestWorld();
  const h = new Harness(world);
  world.set(26, 5, 26, BLOCK.STONE_BRICK, true);
  h.refresh();
  const st = h.caches.get("1,0,1").lastUpdate;
  ok("single edit incremental, affected<=27",
    st.mode === "incremental" && st.affectedCells <= 27, JSON.stringify(st));
}

// 4) 对角 chunk 标脏（旧实现漏标）
{
  const world = generateTestWorld();
  for (const c of world.allChunks()) c.dirty = false;
  world.consumeMeshDirtyCells();
  const touched = world.set(16, 5, 16, BLOCK.PLANK, true);
  ok("corner edit touches diagonal chunk 0,0,0",
    touched.includes("0,0,0") && touched.includes("1,0,0")
    && touched.includes("0,0,1") && touched.includes("1,0,1"), touched.join("|"));
  const diag = [...world.allChunks()].find((c) => chunkKey(c.coord) === "0,0,0");
  ok("diagonal chunk marked dirty", diag.dirty === true);
}

// 5) 水柱跨 chunk 层：改床格标脏上方水柱 chunk，深度色更新
{
  const world = new VoxelWorld({ sizeX: 16, sizeY: 32, sizeZ: 16, seed: 5 });
  for (let y = 0; y <= 13; y += 1) world.set(8, y, 8, BLOCK.STONE, false);
  for (let y = 14; y <= 20; y += 1) world.set(8, y, 8, BLOCK.WATER, false);
  const h = new Harness(world);
  ok("tall water column initial identical", !h.verify("water"), h.verify("water") || "");
  for (const c of world.allChunks()) c.dirty = false;
  world.set(8, 13, 8, BLOCK.AIR, true); // 床下移：水深 +1
  const upper = [...world.allChunks()].find((c) => chunkKey(c.coord) === "0,1,0");
  ok("water column upper chunk marked dirty", upper.dirty === true);
  h.refresh();
  ok("water depth recolor byte-identical", !h.verify("water2"), h.verify("water2") || "");
}

// 6) 回退语义：null 变更 / 选项变化 / 溢出
{
  const world = generateTestWorld();
  const chunk = [...world.allChunks()].find((c) => chunkKey(c.coord) === "1,0,1");
  const cache = new ChunkMeshCache(world, chunk, OPTS);
  world.set(26, 5, 26, BLOCK.GRASS, true);
  const st = cache.update(world, null);
  ok("null changedCells falls back to full", st.mode === "full");
  ok("full fallback byte-identical",
    !sameData(cache.data(), buildChunkMeshData(world, chunk, OPTS)));
  ok("matches() rejects quality change",
    cache.matches(world, OPTS) && !cache.matches(world, { ...OPTS, cornerSegments: 3 })
    && !cache.matches(world, { ...OPTS, textured: false }));
  // 溢出：记录超上限后 consume 返回 null（全量信号）
  world.consumeMeshDirtyCells();
  for (let i = 0; i < 9000; i += 1) world._recordMeshDirty(1, 1, 1);
  ok("dirty-cell overflow signals full rebuild", world.consumeMeshDirtyCells() === null);
  ok("overflow flag cleared after consume",
    Array.isArray(world.consumeMeshDirtyCells()));
}

// 7) 画质档位下增量同样逐字节一致（low S=1 / high S=3 / flat）
for (const [name, opts] of [
  ["low", { textured: true, cornerSegments: 1, lips: true }],
  ["high", { textured: true, cornerSegments: 3, lips: true }],
  ["flat", { textured: false, cornerSegments: 2, lips: true }]
]) {
  const world = generateTestWorld();
  const h = new Harness(world, opts);
  const rng = mulberry32(77);
  let failure = null;
  for (let batch = 0; batch < 30 && !failure; batch += 1) {
    for (let i = 0; i < 4; i += 1) {
      world.set(20 + Math.floor(rng() * 11), 4 + Math.floor(rng() * 5),
        20 + Math.floor(rng() * 11),
        rng() < 0.4 ? BLOCK.AIR : PLACEABLE[Math.floor(rng() * PLACEABLE.length)], true);
    }
    h.refresh();
    failure = h.verify(name);
  }
  ok(`${name} quality incremental byte-identical`, !failure, failure || "");
}


// 移植新增：applyChunkBytes 批量替换（20.4A/B 远端区块落地）后
// 增量组装与全量逐字节一致；整 chunk 替换走记录格增量路径。
{
  const world = generateTestWorld();
  const h = new Harness(world);
  const bytes = new Uint8Array(16 * 16 * 16);
  const rng = mulberry32(4242);
  for (let i = 0; i < bytes.length; i += 1) {
    bytes[i] = rng() < 0.55 ? BLOCK.AIR : PLACEABLE[Math.floor(rng() * PLACEABLE.length)];
  }
  world.applyChunkBytes({ x: 1, y: 0, z: 1 }, bytes);
  h.refresh();
  ok("applyChunkBytes bulk replace byte-identical", !h.verify("chunkbytes"), h.verify("chunkbytes") || "");
  // 再整块清回空气（模拟远端回收后重灌空块）
  world.applyChunkBytes({ x: 1, y: 0, z: 1 }, new Uint8Array(16 * 16 * 16));
  h.refresh();
  ok("applyChunkBytes clear byte-identical", !h.verify("chunkbytes-clear"), h.verify("chunkbytes-clear") || "");
}

console.log(`\nengine3d-mesher-incremental: ${passed} passed`);
