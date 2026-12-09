// ORBIT 3.0 第 20.2A 阶段：材质 UV / 跨 Chunk 拼接 / 圆润边缘
// 纯逻辑测试（Node 直跑）。
// 覆盖：tiles.mjs 与材质包 terrain-materials.json 逐值同步、
// 顶/侧/底三面 UV 落在对应 tile rect 内（数值断言）、跨 Chunk
// 接缝顶面覆盖无缺口、跨界编辑标脏联动、内部边零圆角顶点、
// 平台中心块顶面完整、水深色差、flat 降级模式可用、图集文件
// 完整性（PNG 签名/体积）。
import assert from "node:assert";
import { readFileSync, existsSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, dirname } from "node:path";

import { BLOCK, BLOCK_DEFS, VoxelWorld } from "../src/engine3d/voxel/index.mjs";
import { TILE_UV, BLOCK_TILES, tileForFace } from "../src/engine3d/voxel/tiles.mjs";
import { buildChunkMeshData } from "../src/engine3d/voxel/mesher.mjs";
import { generateShowcaseWorld, SHOWCASE_WORLD_ID } from "../src/engine3d/terrain/showcase.mjs";

let passed = 0;
function ok(name, cond) {
  assert.ok(cond, name);
  passed += 1;
  console.log("ok -", name);
}

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const packDir = join(repoRoot, "src/engine3d/assets/terrain-v2");
const spec = JSON.parse(readFileSync(join(packDir, "terrain-materials.json"), "utf8"));

// ---- 1) tiles.mjs 与 JSON 逐值同步 ----
ok("spec has 16 tiles", Object.keys(spec.tiles).length === 16);
for (const [name, tile] of Object.entries(spec.tiles)) {
  const mine = TILE_UV[name];
  assert.ok(mine, `tile ${name} missing in tiles.mjs`);
  assert.deepStrictEqual([...mine], tile.uvBottomLeft, `tile ${name} uv mismatch`);
}
ok("all 16 TILE_UV rects match terrain-materials.json uvBottomLeft", true);

const JSON_NAME = { stone: "rock", plank: "wood_planks" };
for (const [engineId, mapping] of Object.entries(BLOCK_TILES)) {
  const jsonBlock = spec.blocks[JSON_NAME[engineId] || engineId];
  assert.ok(jsonBlock, `json block missing for ${engineId}`);
  for (const pick of ["top", "side", "bottom"]) {
    const expected = jsonBlock.all || jsonBlock[pick];
    assert.strictEqual(tileForFace({ tiles: mapping }, pick), expected,
      `${engineId}.${pick} should map to ${expected}`);
  }
}
ok("BLOCK_TILES face mapping matches JSON blocks table", true);
ok("every renderable block def carries tiles + shape (air/water exempt)",
  Object.values(BLOCK_DEFS).every((d) => typeof d.shape === "string"
    && (d.id === "air" || d.id === "water" || d.tiles)));

// ---- 2) UV 数值断言：草块顶/侧/底落在对应 tile rect 内 ----
function uvRangesFor(data, pred) {
  // 按三角形分类：三个顶点都满足 pred 才计入（排除 rim 圆弧条等
  // 法线渐变三角形对单面 UV 范围的污染）
  let uMin = 1, uMax = 0, vMin = 1, vMax = 0, n = 0;
  for (let t = 0; t < data.indices.length; t += 3) {
    const idx = [data.indices[t], data.indices[t + 1], data.indices[t + 2]];
    const match = idx.every((vi) => pred(
      data.positions[vi * 3], data.positions[vi * 3 + 1], data.positions[vi * 3 + 2],
      data.normals[vi * 3], data.normals[vi * 3 + 1], data.normals[vi * 3 + 2]));
    if (!match) continue;
    for (const vi of idx) {
      const u = data.uvs[vi * 2], v = data.uvs[vi * 2 + 1];
      uMin = Math.min(uMin, u); uMax = Math.max(uMax, u);
      vMin = Math.min(vMin, v); vMax = Math.max(vMax, v);
      n += 1;
    }
  }
  return { uMin, uMax, vMin, vMax, n };
}
function within(inner, rect, eps = 1e-6) {
  return inner.uMin >= rect[0] - eps && inner.uMax <= rect[2] + eps
    && inner.vMin >= rect[1] - eps && inner.vMax <= rect[3] + eps;
}
{
  const w = new VoxelWorld({ seed: 1 });
  w.set(5, 5, 5, BLOCK.GRASS, false);
  const d = buildChunkMeshData(w, w.chunkAt(0, 0, 0)).opaque;
  const top = uvRangesFor(d, (x, y, z, nx, ny) => ny > 0.99 && y === 6);
  ok("grass top UVs inside grass_top rect", top.n > 0 && within(top, TILE_UV.grass_top));
  const side = uvRangesFor(d, (x, y, z, nx, ny, nz) => Math.abs(nx) > 0.99 && x === 6);
  ok("grass side UVs inside grass_side rect", side.n > 0 && within(side, TILE_UV.grass_side));
  const bottom = uvRangesFor(d, (x, y, z, nx, ny) => ny < -0.99 && y === 5);
  ok("grass bottom UVs inside dirt rect", bottom.n > 0 && within(bottom, TILE_UV.dirt));
  // UV 内缩防串色：不得触到 tile 内容边界（content 240/256 内缩）
  ok("top UVs inset from tile slot edges",
    top.uMin > TILE_UV.grass_top[0] + 0.004 && top.uMax < TILE_UV.grass_top[2] - 0.004);
}

// ---- 3) 跨 Chunk 接缝：顶面覆盖连续 + 草唇跨界连续 ----
function topCoverage(data, x0, z0, x1, z1, yMin) {
  let area = 0;
  for (let t = 0; t < data.indices.length; t += 3) {
    const idx = [data.indices[t], data.indices[t + 1], data.indices[t + 2]];
    const pts = idx.map((i) => [data.positions[i * 3], data.positions[i * 3 + 1], data.positions[i * 3 + 2]]);
    if (data.normals[idx[0] * 3 + 1] <= 0.2) continue;
    const cx = (pts[0][0] + pts[1][0] + pts[2][0]) / 3;
    const cy = (pts[0][1] + pts[1][1] + pts[2][1]) / 3;
    const cz = (pts[0][2] + pts[1][2] + pts[2][2]) / 3;
    if (cx < x0 || cx > x1 || cz < z0 || cz > z1 || cy < yMin) continue;
    const ux = pts[1][0] - pts[0][0], uz = pts[1][2] - pts[0][2];
    const vx = pts[2][0] - pts[0][0], vz = pts[2][2] - pts[0][2];
    area += Math.abs(ux * vz - uz * vx) / 2;
  }
  return area;
}
{
  const w = new VoxelWorld({ seed: 1 });
  w.set(15, 5, 5, BLOCK.GRASS, false);
  w.set(16, 5, 5, BLOCK.GRASS, false);
  const d0 = buildChunkMeshData(w, w.chunkAt(0, 0, 0)).opaque;
  const d1 = buildChunkMeshData(w, w.chunkAt(16, 0, 0)).opaque;
  const total = topCoverage(d0, 15, 5, 16, 6, 5.7) + topCoverage(d1, 16, 5, 17, 6, 5.7);
  ok("cross-chunk top coverage seamless (~2.0)", total > 1.98 && total < 2.02);
  // 跨界编辑标脏：改 x=15 的块必须触及 chunk(1,0,0)，反之亦然
  const t1 = w.set(15, 6, 5, BLOCK.DIRT, true);
  ok("edit at x=15 dirties neighbor chunk", t1.includes("1,0,0") && t1.includes("0,0,0"));
  const t2 = w.set(16, 6, 5, BLOCK.DIRT, true);
  ok("edit at x=16 dirties neighbor chunk", t2.includes("0,0,0") && t2.includes("1,0,0"));
}

// ---- 4) 内部边零圆角：3×3 平台中心块顶面完整、无接缝倒角顶点 ----
{
  const w = new VoxelWorld({ seed: 1 });
  for (let x = 4; x <= 6; x += 1) for (let z = 4; z <= 6; z += 1) w.set(x, 5, z, BLOCK.GRASS, false);
  const d = buildChunkMeshData(w, w.chunkAt(0, 0, 0)).opaque;
  const center = topCoverage(d, 5, 5, 6, 6, 5.99);
  ok("platform center top is a complete plane (area 1)", Math.abs(center - 1) < 1e-6);
  const w2 = new VoxelWorld({ seed: 1 });
  w2.set(5, 5, 5, BLOCK.GRASS, false);
  w2.set(6, 5, 5, BLOCK.GRASS, false);
  const d2 = buildChunkMeshData(w2, w2.chunkAt(0, 0, 0)).opaque;
  let badVerts = 0;
  for (let i = 0; i < d2.positions.length; i += 3) {
    const [x, y] = [d2.positions[i], d2.positions[i + 1]];
    if (x > 5.9 && x < 6.1 && Math.abs(x - 6) > 1e-9 && y > 5.05 && y < 5.95) badVerts += 1;
  }
  ok("no bevel vertices near the internal shared edge", badVerts === 0);
}

// ---- 5) 水深色差 ----
{
  const w = new VoxelWorld({ seed: 1 });
  w.set(3, 4, 3, BLOCK.DIRT, false);
  w.set(3, 5, 3, BLOCK.WATER, false); // 浅水（深 1）
  w.set(8, 2, 3, BLOCK.DIRT, false);
  w.set(8, 3, 3, BLOCK.WATER, false);
  w.set(8, 4, 3, BLOCK.WATER, false);
  w.set(8, 5, 3, BLOCK.WATER, false); // 深水（深 3）
  const d = buildChunkMeshData(w, w.chunkAt(0, 0, 0)).water;
  const topGreenAt = (cx) => {
    for (let i = 0; i < d.positions.length; i += 3) {
      if (Math.abs(d.positions[i] - cx) < 0.6 && d.positions[i + 1] === 6 && d.normals[i + 1] > 0.99) {
        return d.colors[i + 1];
      }
    }
    return null;
  };
  const shallow = topGreenAt(3.5), deep = topGreenAt(8.5);
  ok("deep water is darker than shallow water",
    shallow !== null && deep !== null && deep < shallow - 0.05);
}

// ---- 6) flat 降级模式：几何有效且为占位色（非灰度） ----
{
  const w = new VoxelWorld({ seed: 1 });
  w.set(5, 5, 5, BLOCK.GRASS, false);
  const d = buildChunkMeshData(w, w.chunkAt(0, 0, 0),
    { textured: false, cornerSegments: 2, lips: true }).opaque;
  let greenTop = false, finite = true;
  for (let i = 0; i < d.positions.length; i += 3) {
    if (!Number.isFinite(d.positions[i])) finite = false;
    if (d.positions[i + 1] === 6 && d.normals[i + 1] > 0.99
      && d.colors[i + 1] > d.colors[i] && d.colors[i + 1] > 0.2) greenTop = true;
  }
  ok("flat fallback geometry valid with placeholder colors", finite && greenTop && d.indices.length > 0);
}

// ---- 7) 图集文件完整性 ----
for (const f of ["terrain_albedo.png", "terrain_normal.png", "terrain_roughness.png", "terrain_height.png"]) {
  const p = join(packDir, "atlas", f);
  ok(`atlas file present: ${f}`, existsSync(p) && statSync(p).size > 1000);
  const sig = readFileSync(p).subarray(0, 4);
  ok(`atlas file is PNG: ${f}`, sig[0] === 0x89 && sig[1] === 0x50 && sig[2] === 0x4e && sig[3] === 0x47);
}

// ---- 8) 验收世界：隔离与构图要素 ----
{
  const w = generateShowcaseWorld();
  ok("showcase world id constant", SHOWCASE_WORLD_ID === "dev-showcase-v1");
  ok("showcase spawn on grass", w.get(6, 4, 14) === BLOCK.GRASS && w.spawnPoint.x === 6);
  ok("showcase has snow + farmland + moss rock",
    w.get(28, 6, 5) === BLOCK.SNOW
    && w.get(25, 4, 18) === BLOCK.FARMLAND_DRY
    && w.get(28, 4, 21) === BLOCK.FARMLAND_WET);
  let moss = 0, rock = 0;
  for (let x = 10; x <= 17; x += 1) for (let z = 0; z <= 2; z += 1) {
    if (w.get(x, 7, z) === BLOCK.MOSS_ROCK) moss += 1;
    if (w.get(x, 7, z) === BLOCK.STONE) rock += 1;
  }
  ok("cliff mixes moss rock with plain rock (moss does not replace rock)", moss > 0 && rock > 0);
  ok("preview exhibits on isolated platform",
    w.get(11, 7, 25) === BLOCK.GRASS_SLOPE && w.get(12, 7, 25) === BLOCK.STONE_STEPS
    && w.get(13, 7, 25) === BLOCK.STONE_PATH && w.get(10, 4, 26) === BLOCK.WATER);
  ok("showcase decor spots deterministic and present",
    w.decorSpots.length > 40 && generateShowcaseWorld().decorSpots.length === w.decorSpots.length);
  // 形态原型不可作为可走地面：previewOnly 方块 solid=false
  ok("preview shapes are non-solid prototypes",
    BLOCK_DEFS[BLOCK.GRASS_SLOPE].previewOnly === true
    && BLOCK_DEFS[BLOCK.STONE_STEPS].solid === false
    && BLOCK_DEFS[BLOCK.STONE_PATH].shape === "slab");
}

console.log(`ALL ENGINE3D MATERIALS TESTS PASSED (${passed})`);
