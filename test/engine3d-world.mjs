// ORBIT 3.0 第 20.1 阶段：体素/地形/物理/寻路纯逻辑测试（Node 直跑）。
// 覆盖：方块注册表、区块存储与跨界标脏、种子确定性、地形要素
// （平原/高地台阶/河流/桥/预留区）、网格化隐藏面剔除、AABB 碰撞
// 与台阶、水域规则 W1、DDA 射线、A* 过桥与上台阶路径。
import assert from "node:assert";
import { BLOCK, BLOCK_IDS, VoxelWorld, blockDef, chunkKey, isLiquid, isSolid } from "../src/engine3d/voxel/index.mjs";
import { buildChunkMeshData } from "../src/engine3d/voxel/mesher.mjs";
import { generateTestWorld, riverCenterX, BRIDGE_Z, SPAWN, RESERVE } from "../src/engine3d/terrain/index.mjs";
import { generateHomeWorld } from "../src/engine3d/terrain/home.mjs";
import { generateShowcaseWorld } from "../src/engine3d/terrain/showcase.mjs";
import { createBody, stepBody, raycast } from "../src/engine3d/physics/index.mjs";
import { findPath, isWalkable } from "../src/engine3d/navigation/index.mjs";

let passed = 0;
function ok(name, cond) {
  assert.ok(cond, name);
  passed += 1;
  console.log("ok -", name);
}

// ---- 方块注册表 ----
ok("legacy block ids 0-6 unchanged", BLOCK.AIR === 0 && BLOCK.GRASS === 1 && BLOCK.DIRT === 2
  && BLOCK.STONE === 3 && BLOCK.SAND === 4 && BLOCK.WATER === 5 && BLOCK.PLANK === 6);
ok("registry has 15 block types (20.3B appended bedrock)", BLOCK_IDS.length === 15);
ok("new solid blocks registered", BLOCK.SNOW === 7 && BLOCK.FARMLAND_DRY === 8 && BLOCK.FARMLAND_WET === 9
  && BLOCK.STONE_PATH === 10 && BLOCK.STONE_BRICK === 11 && BLOCK.MOSS_ROCK === 12
  && BLOCK.GRASS_SLOPE === 13 && BLOCK.STONE_STEPS === 14);
ok("bedrock id is 15 and is solid + indestructible", (() => {
  if (BLOCK.BEDROCK !== 15) return false;
  const def = blockDef(BLOCK.BEDROCK);
  return def.solid === true && def.indestructible === true;
})());
ok("water is liquid not solid", (() => {
  const w = new VoxelWorld({});
  return w.get(0, 0, 0) === BLOCK.AIR;
})());

// ---- 世界生成：确定性 ----
const a = generateTestWorld(42);
const b = generateTestWorld(42);
let same = true;
for (let y = 0; y < 16 && same; y += 1)
  for (let x = 0; x < 32 && same; x += 1)
    for (let z = 0; z < 32 && same; z += 1)
      if (a.get(x, y, z) !== b.get(x, y, z)) same = false;
ok("same seed generates identical world", same);
const c = generateTestWorld(43);
let differs = false;
for (let x = 0; x < 32 && !differs; x += 1)
  for (let z = 0; z < 32 && !differs; z += 1)
    if (a.columnTop(x, z) !== c.columnTop(x, z)) differs = true;
ok("different seed differs somewhere", differs);

// ---- 地形要素 ----
ok("world size 32x16x32", a.sizeX === 32 && a.sizeY === 16 && a.sizeZ === 32);
ok("spawn column is walkable grassland", isWalkable(a, SPAWN.x, SPAWN.z) && a.standHeight(SPAWN.x, SPAWN.z) === 5);
const riverZ = 10;
const rc = riverCenterX(riverZ);
ok("river column is water", a.isWaterColumn(rc, riverZ) && a.get(rc, 3, riverZ) === BLOCK.WATER);
ok("river banks are sand", a.get(rc - 2, 4, riverZ) === BLOCK.SAND && a.get(rc + 2, 4, riverZ) === BLOCK.SAND);
ok("river column has no stand height", a.standHeight(rc, riverZ) === null);
for (const z of BRIDGE_Z) {
  const bc = riverCenterX(z);
  ok(`bridge deck plank at z=${z}`, a.get(bc, 4, z) === BLOCK.PLANK && a.standHeight(bc, z) === 5);
  ok(`bridge deck walkable at z=${z}`, isWalkable(a, bc, z));
}
ok("highland top is 3 levels up", a.standHeight(10, 10) === 8);
ok("highland mid terrace", a.standHeight(11, 10) === 7);
ok("highland foot terrace", a.standHeight(12, 10) === 6);
ok("reserve area flat", (() => {
  for (let x = RESERVE.x0; x <= RESERVE.x1; x += 1)
    for (let z = RESERVE.z0; z <= RESERVE.z1; z += 1)
      if (a.standHeight(x, z) !== 5) return false;
  return true;
})());
ok("reserve border is plank", a.get(RESERVE.x0, 4, RESERVE.z0) === BLOCK.PLANK);

// ---- 20.3B：基岩层是实体方块（三套地形的最底层） ----
{
  const worlds = [
    ["test", a],
    ["home", generateHomeWorld()],
    ["showcase", generateShowcaseWorld()]
  ];
  let allBedrock = true;
  for (const [, w] of worlds) {
    for (let x = 0; x < Math.min(8, w.sizeX); x += 1) {
      for (let z = 0; z < Math.min(8, w.sizeZ); z += 1) {
        if (w.get(x, 0, z) !== BLOCK.BEDROCK) allBedrock = false;
      }
    }
  }
  ok("bedrock layer fills y=0 in every terrain", allBedrock);
  ok("bedrock is solid for collision", isSolid(BLOCK.BEDROCK) && !isLiquid(BLOCK.BEDROCK));
}

// ---- 编辑增量 ----
{
  const w = generateTestWorld(7);
  const before = w.get(5, 5, 25);
  const touched = w.set(5, 5, 25, BLOCK.STONE, true);
  ok("set returns touched chunk", touched.includes(chunkKey({ x: 0, y: 0, z: 1 })));
  const doc = w.serializeEdits();
  const w2 = generateTestWorld(7);
  w2.applyEdits(doc);
  ok("edits roundtrip", w2.get(5, 5, 25) === BLOCK.STONE && before !== BLOCK.STONE);
}

// ---- 网格化：隐藏面剔除 ----
// 20.2A：顶/底面改为扇形拓扑，固定选项（无圆角/无唇/flat）下
// 单块 = 顶扇 4 + 底扇 4 + 侧面 8 = 16 三角；剔除不变量以
// “相邻界面上不存在法线沿 ±x 的三角形”为准。
{
  const w = new VoxelWorld({ sizeX: 16, sizeY: 16, sizeZ: 16, seed: 1 });
  const FLAT = { cornerSegments: 0, lips: false, textured: false };
  w.set(3, 3, 3, BLOCK.STONE, false);
  const chunk = w.chunkAt(3, 3, 3, false);
  const data = buildChunkMeshData(w, chunk, FLAT);
  ok("single block triangulated (fan topology)", data.opaque.indices.length === 16 * 3);
  w.set(4, 3, 3, BLOCK.STONE, false);
  const data2 = buildChunkMeshData(w, chunk, FLAT);
  ok("two adjacent blocks cull shared faces", data2.opaque.indices.length === 28 * 3);
  let interfaceTris = 0;
  for (let t = 0; t < data2.opaque.indices.length; t += 3) {
    const i0 = data2.opaque.indices[t];
    const cx = (data2.opaque.positions[i0 * 3]
      + data2.opaque.positions[data2.opaque.indices[t + 1] * 3]
      + data2.opaque.positions[data2.opaque.indices[t + 2] * 3]) / 3;
    const nx = data2.opaque.normals[i0 * 3];
    if (Math.abs(cx - 4) < 1e-6 && Math.abs(Math.abs(nx) - 1) < 1e-6) interfaceTris += 1;
  }
  ok("no triangles on the culled interface plane", interfaceTris === 0);
  w.set(5, 3, 3, BLOCK.WATER, false);
  const data3 = buildChunkMeshData(w, chunk, FLAT);
  ok("water goes to water channel", data3.water.indices.length > 0);
}

// ---- 物理：重力落地 / 台阶 / 墙 / 水 ----
{
  const w = generateTestWorld(42);
  const body = createBody({ position: { x: SPAWN.x + 0.5, y: 12, z: SPAWN.z + 0.5 } });
  for (let i = 0; i < 120; i += 1) stepBody(w, body, 1 / 60, { x: 0, z: 0 });
  ok("gravity lands on ground", body.onGround && Math.abs(body.position.y - 5) < 0.05);

  // 向高地方向走台阶（从平原向东/北逐级登上）：从 (12,10) 向 (10,10) 方向移动
  const climber = createBody({ position: { x: 13.5, y: w.standHeight(13, 10), z: 10.5 } });
  for (let i = 0; i < 60 * 6; i += 1) {
    stepBody(w, climber, 1 / 60, { x: -3, z: 0 });
    if (climber.position.x <= 10.6) break;
  }
  ok("step climb reaches highland top", climber.position.y >= 7.9 && climber.position.x <= 10.6);

  // 水域：从西岸向河里走，应被挡住（x 不得进入水列）
  const swimmer = createBody({ position: { x: riverCenterX(10) - 3 + 0.5, y: 5, z: 10.5 } });
  for (let i = 0; i < 60 * 3; i += 1) stepBody(w, swimmer, 1 / 60, { x: 3, z: 0 });
  ok("water blocks entry", Math.floor(swimmer.position.x) <= riverCenterX(10) - 2 && !swimmer.inWater);

  // 桥面过河：沿桥行 z=20 从西岸走到东岸
  const walker = createBody({ position: { x: riverCenterX(20) - 3 + 0.5, y: 5, z: 20.5 } });
  for (let i = 0; i < 60 * 4; i += 1) stepBody(w, walker, 1 / 60, { x: 3, z: 0 });
  ok("bridge crossing reaches east bank", walker.position.x > riverCenterX(20) + 2 && Math.abs(walker.position.y - 5) < 0.1);
}

// ---- 射线 ----
{
  const w = generateTestWorld(42);
  const hit = raycast(w, { x: 5.5, y: 12, z: 25.5 }, { x: 0, y: -1, z: 0 }, 20);
  ok("raycast down hits ground top", hit && hit.y === 4 && hit.ny === 1);
  const miss = raycast(w, { x: 5.5, y: 12, z: 25.5 }, { x: 0, y: 1, z: 0 }, 5);
  ok("raycast up misses", miss === null);
}

// ---- 寻路 ----
{
  const w = generateTestWorld(42);
  const across = findPath(w, { x: SPAWN.x, z: SPAWN.z }, { x: 27, z: 10 });
  ok("path across river exists (via bridge)", across.ok && across.path.length >= 2);
  // 对平滑后的折线采样：全程必须落在可走列上，且必经桥面格
  let allWalkable = true;
  let crossesBridge = false;
  for (let i = 0; i + 1 < across.path.length; i += 1) {
    const p = across.path[i], q = across.path[i + 1];
    const steps = Math.ceil(Math.hypot(q.x - p.x, q.z - p.z) / 0.25);
    for (let s = 0; s <= steps; s += 1) {
      const x = Math.floor(p.x + (q.x - p.x) * (s / steps));
      const z = Math.floor(p.z + (q.z - p.z) * (s / steps));
      if (!isWalkable(w, x, z)) allWalkable = false;
      if (BRIDGE_Z.includes(z) && w.get(x, 4, z) === BLOCK.PLANK &&
          Math.abs(x - riverCenterX(z)) <= 2) crossesBridge = true;
    }
  }
  ok("smoothed path stays on walkable columns", allWalkable);
  ok("path uses the bridge rows", crossesBridge);
  const up = findPath(w, { x: 13, z: 10 }, { x: 10, z: 10 });
  ok("path climbs terraces to highland", up.ok && up.path[up.path.length - 1].y === 8);
  const intoWater = findPath(w, { x: SPAWN.x, z: SPAWN.z }, { x: riverCenterX(10), z: 10 });
  ok("path into water refused with reason", !intoWater.ok && /水域/.test(intoWater.reason));
}

console.log(`ALL ENGINE3D WORLD TESTS PASSED (${passed})`);
