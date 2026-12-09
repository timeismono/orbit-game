// ORBIT 3.0 第 20.2B 阶段：注册表九大分类/字段完整性、GLB
// 实际片段与登记一致性、状态机映射与缺失清单一致性、猫咪
// 行为状态机转移、家园世界八区结构（Node 直跑）。
import assert from "node:assert";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, dirname } from "node:path";

import {
  ASSET_CATEGORIES, ASSET_REGISTRY, CHARACTER_ASSETS,
  getAssetDef, validateRegistry
} from "../src/engine3d/assets/registry.mjs";
import { ANIM_STATES, mapClipsToStates } from "../src/engine3d/character/clipmap.mjs";
import { PetBrain, seededRng } from "../src/engine3d/character/pet.mjs";
import { BLOCK, VoxelWorld } from "../src/engine3d/voxel/index.mjs";
import { findPath, isWalkable } from "../src/engine3d/navigation/index.mjs";
import {
  generateHomeWorld, HOME_WORLD_ID, HOME_SPAWN, HOME_GIRL_SPOT, HOME_CAT_SPOT, HOME_ZONES,
  homeRiverCenterX
} from "../src/engine3d/terrain/home.mjs";

let passed = 0;
function ok(name, cond) {
  assert.ok(cond, name);
  passed += 1;
  console.log("ok -", name);
}

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");

// ---- 1) 注册表：九大分类与字段完整性 ----
ok("nine asset categories declared", ASSET_CATEGORIES.length === 9
  && ASSET_CATEGORIES.includes("CHARACTER") && ASSET_CATEGORIES.includes("PET")
  && ASSET_CATEGORIES.includes("INTERACTIVE"));
ok("registry validation clean", validateRegistry().length === 0);
ok("every asset uses a declared category",
  ASSET_REGISTRY.every((d) => ASSET_CATEGORIES.includes(d.category)));
ok("character slots point at formal assets",
  CHARACTER_ASSETS.boy === "char-boy" && CHARACTER_ASSETS.girl === "char-girl"
  && CHARACTER_ASSETS.cat === "pet-cat");
for (const slot of ["boy", "girl", "cat"]) {
  const def = getAssetDef(CHARACTER_ASSETS[slot]);
  ok(`slot ${slot} formal def has glb + placeholder fallback`,
    !!def && !def.placeholder && typeof def.glb === "string"
    && !!getAssetDef(def.placeholderAsset)
    && getAssetDef(def.placeholderAsset).placeholderOf === def.assetId);
}
// 20.2C 取代：现行 pet-cat 为 V2（有骨骼与 Idle/Walk/Run 程序化
// 片段）；「无动画 + Hair Curves 毛发」事实移到 V1 归档条目验证。
ok("cat v1 archive honestly declares no animations + fur note",
  getAssetDef("pet-cat-v1").animations.length === 0
  && getAssetDef("pet-cat-v1").note.includes("Hair Curves")
  && getAssetDef("pet-cat-v1").archived === true);
ok("cat v2 declares skeletal clips",
  JSON.stringify(getAssetDef("pet-cat").animations) === JSON.stringify(["Idle", "Walk", "Run"]));

// ---- 2) GLB 文件实际内容与登记一致 ----
function readGlbJson(relPath) {
  const buf = readFileSync(join(repoRoot, relPath));
  assert.strictEqual(buf.toString("ascii", 0, 4), "glTF", `${relPath} magic`);
  const len = buf.readUInt32LE(12);
  return { json: JSON.parse(buf.toString("utf8", 20, 20 + len)), bytes: buf.length };
}
const EXPECTED_MISSING = ["fall", "land", "sit", "happy", "interact"];
for (const id of ["char-boy", "char-girl"]) {
  const def = getAssetDef(id);
  const { json, bytes } = readGlbJson("src" + def.glb);
  const clipNames = (json.animations || []).map((a) => a.name).sort();
  ok(`${id} glb exists (${bytes} bytes) with skin`, bytes > 100000 && (json.skins || []).length === 1);
  ok(`${id} registry animations match glb clips`,
    JSON.stringify(clipNames) === JSON.stringify([...def.animations].sort()));
  const { byState, missing } = mapClipsToStates(clipNames.map((name) => ({ name })));
  ok(`${id} state mapping covers idle/walk/run/jump/wave`,
    ["idle", "walk", "run", "jump", "wave"].every((s) => byState.has(s)));
  ok(`${id} missing list matches documented list`,
    JSON.stringify(missing) === JSON.stringify(EXPECTED_MISSING));
}
{
  // 20.2C 取代：V1 归档 GLB 仍是无骨骼无动画（事实保留在归档
  // 条目上验证）；现行 V2 GLB 的片段/骨骼断言见 stage202c 套件。
  const def = getAssetDef("pet-cat-v1");
  const { json, bytes } = readGlbJson("src" + def.glb);
  ok(`pet-cat-v1 archive glb exists (${bytes} bytes), no skin, no animations (as documented)`,
    bytes > 100000 && !(json.skins || []).length && !(json.animations || []).length);
  const { missing } = mapClipsToStates([]);
  ok("empty clip set missing list is the full contract", missing.length === ANIM_STATES.length);
}

// ---- 3) 猫咪行为状态机转移（确定性 rng） ----
{
  const brain = new PetBrain({ rng: seededRng(42) });
  ok("pet starts at rest", brain.state === "rest");
  brain.update(0.1, { dist: 10, ownerMoving: true, arrived: false });
  ok("rest + owner far -> follow", brain.state === "follow");
  brain.update(0.1, { dist: 1.5, ownerMoving: false, arrived: false });
  ok("follow + close -> stay", brain.state === "stay");
  ok("stay wants face owner", brain.wantsFaceOwner === true);
  brain.update(0.1, { dist: 6, ownerMoving: true, arrived: false });
  ok("stay + owner left -> follow", brain.state === "follow");
  brain.interact();
  ok("interact -> approach", brain.state === "approach");
  brain.update(0.1, { dist: 1.2, ownerMoving: false, arrived: false });
  ok("approach + arrived near owner -> stay", brain.state === "stay");

  const b2 = new PetBrain({ rng: seededRng(7) });
  let sawWander = false;
  for (let i = 0; i < 600; i += 1) {
    b2.update(0.5, { dist: 2, ownerMoving: false, arrived: b2.state === "wander" && i % 3 === 0 });
    if (b2.state === "wander") sawWander = true;
    // 20.2C：契约扩为七态（新增 gohome/wait）；无猫屋注入时
    // gohome 不会自发触发，此随机游走仍只应落在原五态+契约内。
    assert.ok(["rest", "wander", "follow", "approach", "stay", "gohome", "wait"].includes(b2.state));
  }
  ok("rest/wander cycle reaches wander and stays in contract", sawWander);
}

// ---- 4) 家园世界：八区结构与连通 ----
{
  const w = generateHomeWorld(20261209);
  const w2 = generateHomeWorld(20261209);
  let same = true;
  for (let y = 0; y < 16 && same; y += 1)
    for (let x = 0; x < 32 && same; x += 1)
      for (let z = 0; z < 32 && same; z += 1)
        if (w.get(x, y, z) !== w2.get(x, y, z)) same = false;
  ok("home world deterministic for same seed", same);
  ok("home world id", HOME_WORLD_ID === "dev-home-v1");
  ok("spawn walkable", isWalkable(w, HOME_SPAWN.x, HOME_SPAWN.z));
  ok("girl spot walkable", isWalkable(w, HOME_GIRL_SPOT.x, HOME_GIRL_SPOT.z));
  ok("cat spot walkable", isWalkable(w, HOME_CAT_SPOT.x, HOME_CAT_SPOT.z));
  // 住宅原型：地板/门洞/屋顶
  const riverCx = homeRiverCenterX(10);
  ok("house floor is plank", w.get(5, 4, 5) === BLOCK.PLANK);
  ok("house door gap is air", w.get(5, 5, 7) === BLOCK.AIR && w.get(6, 6, 7) === BLOCK.AIR);
  ok("house roof is stone brick", w.get(5, 8, 5) === BLOCK.STONE_BRICK);
  ok("house wall stands", w.get(3, 6, 4) === BLOCK.PLANK || w.get(3, 6, 4) === BLOCK.STONE_BRICK);
  // 河流与桥
  ok("river column is water", w.isWaterColumn(riverCx, 10));
  ok("bridge deck walkable", isWalkable(w, 27, 15) && w.get(27, 4, 15) === BLOCK.PLANK);
  // 农田
  ok("farmland dry present", w.get(3, 4, 22) === BLOCK.FARMLAND_DRY);
  ok("farmland wet present", w.get(8, 4, 22) === BLOCK.FARMLAND_WET);
  ok("irrigation ditch is water", w.get(5, 3, 26) === BLOCK.WATER);
  // 预留区边框
  ok("reserve border is plank", w.get(HOME_ZONES.reserve.x0, 4, 25) === BLOCK.PLANK);
  // 高地：三级台地（5/6/7）
  ok("highland tiers 5/6/7", w.columnTop(14, 2) === 5 && w.columnTop(16, 4) === 6
    && w.columnTop(18, 4) === 7);
  // 自然边界：边界顶层是草坡而非石墙（抽查四边中点）
  ok("border is grass rim, not stone wall",
    w.get(16, 5, 0) === BLOCK.GRASS && w.get(16, 5, 31) === BLOCK.GRASS
    && w.get(0, 5, 16) === BLOCK.GRASS);
  // 连通：出生点 -> 花园 / 桥面 / 农田 可寻路
  const from = { x: HOME_SPAWN.x, z: HOME_SPAWN.z };
  ok("path spawn -> garden", findPath(w, from, { x: 15, z: 15 }).ok);
  ok("path spawn -> bridge", findPath(w, from, { x: 27, z: 15 }).ok);
  ok("path spawn -> farm", findPath(w, from, { x: 6, z: 22 }).ok);
  ok("path spawn -> highland top", findPath(w, from, { x: 18, z: 4 }).ok);
  // 装饰：有树（森林/树线）与花
  const kinds = new Set(w.decorSpots.map((s) => s.kind));
  ok("home decor includes trees and flowers", kinds.has("tree") && kinds.has("flower"));
}

console.log("ALL STAGE 20.2B TESTS PASSED (" + passed + ")");
