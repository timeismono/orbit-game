// ORBIT 3.0 · 建造网格重建基准（stage20.3c-perf，性能优化证据目录，
// 与 20.3C 服务端存档无关）。固定场景 + 固定操作序列，优化前后同
// 脚本同场景对比：若 mesher 导出 ChunkMeshCache 则走增量路径（与
// rendering 层实际路径一致），否则走整 chunk 重建（优化前基线）。
// 计时口径与引擎 lastBuildMs 一致：只计脏区块网格重建
// （refreshDirtyChunks 等价物），不含 world.set 逻辑（微秒级）、
// 不含 GPU 上传（渲染帧内发生）与 SwiftShader 渲染。
// 用法：node stage20.3c-perf/bench.mjs [--json out.json] [--rounds N]
import { writeFileSync } from "node:fs";
import { BLOCK, chunkKey } from "../src/engine3d/voxel/index.mjs";
import * as mesher from "../src/engine3d/voxel/mesher.mjs";
import { generateTestWorld } from "../src/engine3d/terrain/index.mjs";
import { generateHomeWorld } from "../src/engine3d/terrain/home.mjs";

const args = process.argv.slice(2);
const jsonIdx = args.indexOf("--json");
const jsonPath = jsonIdx >= 0 ? args[jsonIdx + 1] : null;
const roundsIdx = args.indexOf("--rounds");
const ROUNDS = roundsIdx >= 0 ? Number(args[roundsIdx + 1]) : 3;

const OPTS = { textured: true, cornerSegments: 2, lips: true }; // medium 画质
const hasCache = typeof mesher.ChunkMeshCache === "function";

/** 与 rendering.GameRenderer 等价的脏区块刷新（Node 侧无 three）。 */
class Harness {
  constructor(world) {
    this.world = world;
    this.caches = new Map();
    for (const chunk of world.allChunks()) {
      if (hasCache) this.caches.set(chunkKey(chunk.coord), new mesher.ChunkMeshCache(world, chunk, OPTS));
      else mesher.buildChunkMeshData(world, chunk, OPTS);
      chunk.dirty = false;
    }
    if (typeof world.consumeMeshDirtyCells === "function") world.consumeMeshDirtyCells();
  }
  /** 重建全部脏区块，返回耗时 ms（与 lastBuildMs 同口径）。 */
  refresh() {
    const t0 = performance.now();
    const changed = typeof this.world.consumeMeshDirtyCells === "function"
      ? this.world.consumeMeshDirtyCells() : null;
    for (const chunk of this.world.allChunks()) {
      if (!chunk.dirty) continue;
      const key = chunkKey(chunk.coord);
      if (hasCache) {
        let cache = this.caches.get(key);
        if (!cache) { cache = new mesher.ChunkMeshCache(this.world, chunk, OPTS); this.caches.set(key, cache); }
        else cache.update(this.world, changed);
        cache.data(); // 组装为可上传的 typed array（rendering 层同此）
      } else {
        mesher.buildChunkMeshData(this.world, chunk, OPTS);
      }
      chunk.dirty = false;
    }
    return performance.now() - t0;
  }
  /** 校验增量组装结果与全量重建逐字节一致（有缓存时）。 */
  verify() {
    if (!hasCache) return "n/a (no cache)";
    for (const chunk of this.world.allChunks()) {
      const a = this.caches.get(chunkKey(chunk.coord)).data();
      const b = mesher.buildChunkMeshData(this.world, chunk, OPTS);
      for (const ch of ["opaque", "water"]) {
        for (const f of ["positions", "normals", "colors", "uvs", "indices"]) {
          const x = a[ch][f], y = b[ch][f];
          if (x.length !== y.length) return `MISMATCH ${chunkKey(chunk.coord)} ${ch}.${f} len ${x.length}!=${y.length}`;
          for (let i = 0; i < x.length; i += 1) if (x[i] !== y[i]) return `MISMATCH ${chunkKey(chunk.coord)} ${ch}.${f}[${i}]`;
        }
      }
    }
    return "byte-identical";
  }
}

/** 固定结构：建造区内围墙 + 草/雪/原型件（圆角/唇边/AO 全覆盖）。 */
function buildStructure(world) {
  for (let x = 23; x <= 29; x += 1) for (let z = 23; z <= 29; z += 1) {
    if (x === 23 || x === 29 || z === 23 || z === 29) {
      for (let y = 5; y <= 7; y += 1) world.set(x, y, z, BLOCK.PLANK, true);
    }
  }
  world.set(24, 5, 24, BLOCK.GRASS, true);
  world.set(25, 5, 24, BLOCK.SNOW, true);
  world.set(24, 5, 25, BLOCK.GRASS_SLOPE, true); world.setOrientation?.(24, 5, 25, 1);
  world.set(25, 5, 25, BLOCK.STONE_STEPS, true); world.setOrientation?.(25, 5, 25, 2);
  world.set(26, 5, 25, BLOCK.STONE_PATH, true);
  world.set(27, 5, 27, BLOCK.STONE_BRICK, true);
  world.set(27, 6, 27, BLOCK.STONE_BRICK, true);
}

function stats(samples) {
  const s = [...samples].sort((a, b) => a - b);
  const med = s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
  return {
    n: s.length,
    median: +med.toFixed(3),
    min: +s[0].toFixed(3),
    max: +s[s.length - 1].toFixed(3),
    avg: +(samples.reduce((p, c) => p + c, 0) / samples.length).toFixed(3)
  };
}

const results = {};
function record(name, samples) {
  results[name] = stats(samples);
  const r = results[name];
  console.log(`${name.padEnd(28)} n=${r.n} median=${r.median}ms min=${r.min} max=${r.max} avg=${r.avg}`);
}

console.log(`path: ${hasCache ? "incremental ChunkMeshCache" : "full chunk rebuild (baseline)"}, rounds=${ROUNDS}`);

for (let round = 0; round < ROUNDS; round += 1) {
  const world = generateTestWorld();
  buildStructure(world);
  const h = new Harness(world);
  const S = (name) => (results[`_${name}`] ||= []);

  // 预热（JIT）：单格放置/拆除各 5 次不计时
  for (let i = 0; i < 5; i += 1) {
    world.set(26, 5, 26, BLOCK.STONE_BRICK, true); h.refresh();
    world.set(26, 5, 26, BLOCK.AIR, true); h.refresh();
  }
  // 1) 单格放置/拆除（建造区内部，chunk 1,0,1）
  for (let i = 0; i < 20; i += 1) {
    world.set(26, 5, 26, BLOCK.STONE_BRICK, true); S("place-single").push(h.refresh());
    world.set(26, 5, 26, BLOCK.AIR, true); S("remove-single").push(h.refresh());
  }
  // 2) 单格草方块（唇边生成/消失）
  for (let i = 0; i < 10; i += 1) {
    world.set(26, 5, 24, BLOCK.GRASS, true); S("place-grass-lip").push(h.refresh());
    world.set(26, 5, 24, BLOCK.AIR, true); S("remove-grass-lip").push(h.refresh());
  }
  // 3) 原型件放置 + 旋转已放置原型
  for (let i = 0; i < 10; i += 1) {
    world.set(28, 5, 26, BLOCK.STONE_STEPS, true); S("place-prototype").push(h.refresh());
    world.setOrientation?.(28, 5, 26, (i % 3) + 1);
    for (const c of world.allChunks()) if (c.coord.x === 1 && c.coord.z === 1) c.dirty = true;
    S("rotate-prototype").push(h.refresh());
    world.setOrientation?.(28, 5, 26, 0);
    world.set(28, 5, 26, BLOCK.AIR, true); h.refresh();
  }
  // 4) 跨 chunk 边界（x=16 贴界，邻居 chunk 联动）与对角角点（16,16）
  for (let i = 0; i < 10; i += 1) {
    world.set(16, 5, 26, BLOCK.PLANK, true); S("place-cross-chunk").push(h.refresh());
    world.set(16, 5, 26, BLOCK.AIR, true); S("remove-cross-chunk").push(h.refresh());
  }
  for (let i = 0; i < 10; i += 1) {
    world.set(16, 5, 16, BLOCK.PLANK, true); S("place-chunk-corner").push(h.refresh());
    world.set(16, 5, 16, BLOCK.AIR, true); h.refresh();
  }
  // 5) 清空整区 / 撤销整区恢复：先把 9x9x3 填满（243 格，含混合材质）
  const fillCells = [];
  for (let x = 22; x <= 30; x += 1) for (let z = 22; z <= 30; z += 1) for (let y = 5; y <= 7; y += 1) {
    fillCells.push([x, y, z, (x + z + y) % 3 === 0 ? BLOCK.GRASS : BLOCK.PLANK]);
  }
  for (let i = 0; i < 5; i += 1) {
    for (const [x, y, z, id] of fillCells) world.set(x, y, z, id, true);
    h.refresh(); // 填充本身不计时（等价于逐格建造累积）
    for (const [x, y, z] of fillCells) world.set(x, y, z, BLOCK.AIR, true);
    S("clear-zone-243").push(h.refresh());
    for (const [x, y, z, id] of fillCells) world.set(x, y, z, id, true);
    S("restore-zone-243").push(h.refresh());
    for (const [x, y, z] of fillCells) world.set(x, y, z, BLOCK.AIR, true);
    h.refresh();
  }
  // 6) 全量重建参考（初始加载/画质切换路径）：单 chunk 与全世界
  const chunk11 = [...world.allChunks()].find((c) => c.coord.x === 1 && c.coord.z === 1);
  for (let i = 0; i < 10; i += 1) {
    const t0 = performance.now();
    mesher.buildChunkMeshData(world, chunk11, OPTS);
    S("full-chunk-1,0,1").push(performance.now() - t0);
  }
  for (let i = 0; i < 5; i += 1) {
    const t0 = performance.now();
    for (const c of world.allChunks()) mesher.buildChunkMeshData(world, c, OPTS);
    S("full-world-4chunks").push(performance.now() - t0);
  }
  if (round === ROUNDS - 1) console.log("verify:", h.verify());

  // 家园世界单格（7x7 建造区，chunk 1,0,1）
  const home = generateHomeWorld();
  const hh = new Harness(home);
  for (let i = 0; i < 5; i += 1) {
    home.set(20, 5, 26, BLOCK.PLANK, true); hh.refresh();
    home.set(20, 5, 26, BLOCK.AIR, true); hh.refresh();
  }
  for (let i = 0; i < 20; i += 1) {
    home.set(20, 5, 26, BLOCK.PLANK, true); S("home-place-single").push(hh.refresh());
    home.set(20, 5, 26, BLOCK.AIR, true); S("home-remove-single").push(hh.refresh());
  }
  if (round === ROUNDS - 1) console.log("verify home:", hh.verify());
}

console.log("---");
for (const name of Object.keys(results).filter((k) => k.startsWith("_")).map((k) => k.slice(1))) {
  record(name, results[`_${name}`]);
  delete results[`_${name}`];
}
if (jsonPath) {
  writeFileSync(jsonPath, JSON.stringify({
    path: hasCache ? "incremental" : "baseline-full-rebuild",
    rounds: ROUNDS, node: process.version, results
  }, null, 2));
  console.log("wrote", jsonPath);
}
