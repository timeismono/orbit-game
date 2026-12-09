// ORBIT 3.0 第 20.3B 阶段：基岩保护层 / 虚空保护 纯逻辑测试（Node 直跑）
// 覆盖：
//   1) 基岩方块定义（ID 15、不可破坏、不可放置、不可掉落/入包/无配方）
//   2) 基岩不进可建造白名单、不可被级联拆除
//   3) 三套地形生成器：每列 y=0 恒为基岩，y>=1 不含基岩
//   4) 存档补齐语义：原生层补基岩 / 玩家挖穿 -> 强制恢复 / 玩家自建 -> 保留
//   5) 补齐不写 world.edits（不产生存档膨胀）
//   6) 旧存档（orbit3d-world/v1）读入后基岩完好
//   7) 越界写入被忽略
//   8) 虚空保护：findSafeStand / resolveVoidFall
import assert from "node:assert";

import { BLOCK, BLOCK_DEFS, VoxelWorld, blockDef } from "../src/engine3d/voxel/index.mjs";
import {
  applyBedrockLayer,
  bedrockLayerCells,
  isBedrockBlock,
  migrateBedrockLayer,
  playerTouchedBedrock
} from "../src/engine3d/voxel/bedrock.mjs";
import { findSafeStand, resolveVoidFall } from "../src/engine3d/voxel/void-guard.mjs";
import { generateTestWorld } from "../src/engine3d/terrain/index.mjs";
import { generateHomeWorld } from "../src/engine3d/terrain/home.mjs";
import { generateShowcaseWorld } from "../src/engine3d/terrain/showcase.mjs";
import {
  buildableBlockIds,
  cascadeRemoval,
  canRemove,
  isBuildableBlock,
  isIndestructibleBlock
} from "../src/engine3d/building/rules.mjs";
import { TUNING, demolitionSecondsFor } from "../src/engine3d/config/tuning.mjs";
import { WORLD_DOC_FORMAT } from "../src/engine3d/persistence/index.mjs";

let passed = 0;
function ok(name, cond) {
  assert.ok(cond, name);
  passed += 1;
  console.log("ok -", name);
}

// ------------------------------------------------------------
// 1) 基岩方块定义
// ------------------------------------------------------------
ok("bedrock id is 15 (appended, legacy ids untouched)", BLOCK.BEDROCK === 15
  && BLOCK.AIR === 0 && BLOCK.GRASS === 1 && BLOCK.DIRT === 2 && BLOCK.STONE === 3
  && BLOCK.SAND === 4 && BLOCK.WATER === 5 && BLOCK.PLANK === 6 && BLOCK.STONE_STEPS === 14);
ok("bedrock def exists with expected semantics", (() => {
  const def = blockDef(BLOCK.BEDROCK);
  return def && def.id === "bedrock" && def.solid === true && def.opaque === true
    && def.liquid === false && def.editable === false && def.indestructible === true
    && def.bedrock === true && def.breakable === false && def.placeable === false
    && def.dropItems === false && def.inInventory === false && def.craftable === false
    && def.shape === "cube";
})());
ok("bedrock reuses an existing atlas tile (no new slot added)", (() => {
  const def = blockDef(BLOCK.BEDROCK);
  return !!(def.tiles && (def.tiles.all === "rock" || def.tiles.top === "rock"));
})());
ok("bedrock has dark flat fallback colors", (() => {
  const c = blockDef(BLOCK.BEDROCK).colors;
  return !!(c && c.top !== undefined && c.side !== undefined && c.bottom !== undefined);
})());
ok("isBedrockBlock recognizes only bedrock", isBedrockBlock(BLOCK.BEDROCK) === true
  && isBedrockBlock(BLOCK.STONE) === false && isBedrockBlock(BLOCK.AIR) === false);

// ------------------------------------------------------------
// 2) 建造白名单 / 级联拆除
// ------------------------------------------------------------
ok("bedrock is not buildable", isBuildableBlock(BLOCK.BEDROCK) === false);
ok("bedrock is indestructible per building rules", isIndestructibleBlock(BLOCK.BEDROCK) === true);
ok("bedrock is absent from buildableBlockIds()", !buildableBlockIds().has(BLOCK.BEDROCK));
ok("bedrock cannot be removed by rules", (() => {
  const world = generateTestWorld();
  const res = canRemove(world, { x: 5, y: 0, z: 5 }, { origin: { x: 5.5, y: 1, z: 5.5 } });
  return res.ok === false && (res.code === "INDESTRUCTIBLE" || res.code === "PROTECTED");
})());
ok("bedrock demolition time is Infinity", demolitionSecondsFor("bedrock") === Infinity);
ok("cascade removal never removes bedrock", (() => {
  const world = new VoxelWorld({ sizeX: 8, sizeY: 8, sizeZ: 8 });
  world.set(2, 0, 2, BLOCK.BEDROCK, false);
  world.set(2, 1, 2, BLOCK.DIRT, false);
  const cells = cascadeRemoval(world, { x: 2, y: 1, z: 2 });
  const keys = (cells || []).map((c) => `${c.x},${c.y},${c.z}`);
  return !keys.includes("2,0,2");
})());

// ------------------------------------------------------------
// 3) 三套地形生成器：y=0 恒为基岩
// ------------------------------------------------------------
const generators = [
  ["test", generateTestWorld],
  ["home", generateHomeWorld],
  ["showcase", generateShowcaseWorld]
];
for (const [name, gen] of generators) {
  const world = gen();
  let allBedrock = true;
  let anyAbove = false;
  let count = 0;
  for (let z = 0; z < 32; z += 1) {
    for (let x = 0; x < 32; x += 1) {
      if (world.get(x, 0, z) !== BLOCK.BEDROCK) allBedrock = false;
      else count += 1;
      for (let y = 1; y < 16; y += 1) {
        if (world.get(x, y, z) === BLOCK.BEDROCK) anyAbove = true;
      }
    }
  }
  ok(`${name} world: every column y=0 is bedrock`, allBedrock);
  ok(`${name} world: bedrock layer covers all ${count} columns`, count === 32 * 32);
  ok(`${name} world: no bedrock above y=0 (y>=1 unchanged)`, anyAbove === false);
}

// ------------------------------------------------------------
// 4) 补齐语义
// ------------------------------------------------------------
{
  const world = generateTestWorld();
  const before = world.edits.size;
  const res = applyBedrockLayer(world);
  ok("applyBedrockLayer restores every column", res.ok === true && res.restored === 1024);
  ok("applyBedrockLayer writes no edits (no save bloat)", world.edits.size === before && world.edits.size === 0);
}
{
  // 玩家挖穿 y=0 -> 强制恢复基岩
  const world = generateTestWorld();
  world.set(5, 0, 7, BLOCK.AIR, true);
  ok("player hole recorded in edits", playerTouchedBedrock(world.edits, 5, 7) === true);
  const res = migrateBedrockLayer(world, world.edits);
  ok("dug hole is restored to bedrock", world.get(5, 0, 7) === BLOCK.BEDROCK);
  ok("dug hole edit is pruned", playerTouchedBedrock(world.edits, 5, 7) === false);
  ok("pruned hole is counted", res.pruned === 1);
}
{
  // 玩家在 y=0 自建 -> 保留
  const world = generateTestWorld();
  world.set(6, 0, 8, BLOCK.PLANK, true);
  const res = applyBedrockLayer(world);
  ok("player built block on bedrock layer is preserved", world.get(6, 0, 8) === BLOCK.PLANK);
  ok("preserved cell is counted", res.preserved === 1);
}
{
  // preserveExisting=false -> 玩家自建也被基岩覆盖
  const world = generateTestWorld();
  world.set(6, 0, 8, BLOCK.PLANK, true);
  const res = applyBedrockLayer(world, { preserveExisting: false });
  ok("preserveExisting=false replaces player block", world.get(6, 0, 8) === BLOCK.BEDROCK);
  ok("replaced cell counted as restored", res.restored === 1024);
}
ok("bedrockLayerCells enumerates the whole bottom layer", (() => {
  const world = new VoxelWorld({ sizeX: 4, sizeY: 4, sizeZ: 4 });
  const cells = bedrockLayerCells(world);
  return cells.length === 16 && cells.every((c) => c.y === 0);
})());
ok("playerTouchedBedrock handles plain-object edits", (() => {
  const edits = { "1,0,2": 6 };
  return playerTouchedBedrock(edits, 1, 2) === true && playerTouchedBedrock(edits, 2, 1) === false;
})());

// ------------------------------------------------------------
// 5) 旧存档（v1）读入兼容
// ------------------------------------------------------------
ok("world doc format stays v1 (no format bump needed)", WORLD_DOC_FORMAT === "orbit3d-world/v1");
{
  // 旧存档：玩家把 y=0 挖穿并把 y=1 换成了木板
  const doc = {
    format: "orbit3d-world/v1",
    worldId: "dev-home-v1",
    seed: 20261209,
    revision: 3,
    edits: { "9,0,9": 0, "9,1,9": 6 }
  };
  const world = generateHomeWorld(doc.seed);
  world.applyEdits(doc);
  const res = migrateBedrockLayer(world, world.edits);
  ok("v1 doc is accepted by applyEdits", world.get(9, 1, 9) === BLOCK.PLANK);
  ok("v1 doc: dug bedrock hole restored", world.get(9, 0, 9) === BLOCK.BEDROCK);
  ok("v1 doc: untouched columns get bedrock", world.get(10, 0, 10) === BLOCK.BEDROCK);
  ok("v1 doc: migration reports success", res.ok === true);
}

// ------------------------------------------------------------
// 6) 越界写入被忽略
// ------------------------------------------------------------
{
  const world = new VoxelWorld({ sizeX: 8, sizeY: 8, sizeZ: 8 });
  world.set(-1, 0, 0, BLOCK.BEDROCK, false);
  world.set(0, -1, 0, BLOCK.BEDROCK, false);
  world.set(0, 0, 99, BLOCK.BEDROCK, false);
  ok("out-of-bounds writes are ignored", world.get(-1, 0, 0) === BLOCK.AIR
    && world.get(0, -1, 0) === BLOCK.AIR && world.get(0, 0, 99) === BLOCK.AIR);
  ok("out-of-bounds writes create no edits", world.edits.size === 0);
}

// ------------------------------------------------------------
// 7) 虚空保护
// ------------------------------------------------------------
{
  const world = generateTestWorld();
  const stand = findSafeStand(world, 5, 25, { searchUpTo: 64, killPlaneY: -12 });
  ok("findSafeStand finds a surface above bedrock", !!stand && stand.y >= 1
    && stand.x === 5 && stand.z === 25);
  const missing = findSafeStand(world, 999, 999, { searchUpTo: 64, killPlaneY: -12 });
  ok("findSafeStand returns null for out-of-world column", missing === null);
}
{
  const world = generateTestWorld();
  const res = resolveVoidFall(world, { position: { x: 5.5, y: -20, z: 25.5 } }, {
    killPlaneY: TUNING.voidGuard.killPlaneY,
    searchUpTo: TUNING.voidGuard.searchUpTo,
    fallbackToSpawn: true,
    spawnPoint: { x: 5, y: 6, z: 25 }
  });
  ok("falling below kill plane triggers recovery", !!res && res.action === "recover"
    && !!res.position && res.position.y >= 1);
  const safe = resolveVoidFall(world, { position: { x: 5.5, y: 6, z: 25.5 } }, {
    killPlaneY: TUNING.voidGuard.killPlaneY
  });
  ok("normal height does not trigger the guard", safe === null);
}
{
  // 找不到站立点 -> 回出生点
  const empty = new VoxelWorld({ sizeX: 4, sizeY: 4, sizeZ: 4 });
  const res = resolveVoidFall(empty, { position: { x: 0.5, y: -30, z: 0.5 } }, {
    killPlaneY: TUNING.voidGuard.killPlaneY,
    fallbackToSpawn: true,
    spawnPoint: { x: 1, y: 2, z: 1 }
  });
  ok("no safe stand falls back to spawn point", !!res && res.action === "respawn"
    && res.position && res.position.x === 1 && res.position.y === 2 && res.position.z === 1);
}

console.log(`\n${passed} assertions passed.`);
