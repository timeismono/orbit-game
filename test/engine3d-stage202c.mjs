// ORBIT 3.0 第 20.2C 阶段：V2 角色资产替换（注册表版本管理、
// 九件 GLB 结构与面数预算、片段与状态机映射）、LOD 等级纯
// 逻辑、PetBrain 回猫屋/等待行为、家园猫屋/长椅/果树林结构
// （Node 直跑；浏览器侧行为见 stage20.2c/e2e.mjs）。
import assert from "node:assert";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, dirname } from "node:path";

import {
  CHARACTER_ASSETS, getAssetDef, validateRegistry
} from "../src/engine3d/assets/registry.mjs";
import { mapClipsToStates } from "../src/engine3d/character/clipmap.mjs";
import { lodLevelFor, lodFilesOf, LOD_QUALITY_FACTOR } from "../src/engine3d/character/lod.mjs";
import { PetBrain, PET_STATES, seededRng } from "../src/engine3d/character/pet.mjs";
import { BLOCK } from "../src/engine3d/voxel/index.mjs";
import { findPath, isWalkable } from "../src/engine3d/navigation/index.mjs";
import {
  generateHomeWorld, HOME_CAT_HOUSE, HOME_BENCH, HOME_ORCHARD
} from "../src/engine3d/terrain/home.mjs";

let passed = 0;
function ok(name, cond) {
  assert.ok(cond, name);
  passed += 1;
  console.log("ok -", name);
}

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");

function readGlb(relPath) {
  const buf = readFileSync(join(repoRoot, relPath));
  assert.strictEqual(buf.toString("ascii", 0, 4), "glTF", `${relPath} magic`);
  const len = buf.readUInt32LE(12);
  const json = JSON.parse(buf.toString("utf8", 20, 20 + len));
  let tris = 0;
  let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  for (const mesh of json.meshes || []) for (const prim of mesh.primitives) {
    const idx = prim.indices !== undefined ? json.accessors[prim.indices].count
      : json.accessors[prim.attributes.POSITION].count;
    tris += idx / 3;
    const acc = json.accessors[prim.attributes.POSITION];
    if (acc.min) for (let i = 0; i < 3; i++) {
      mn[i] = Math.min(mn[i], acc.min[i]); mx[i] = Math.max(mx[i], acc.max[i]);
    }
  }
  return {
    json, bytes: buf.length, tris: Math.round(tris),
    clips: (json.animations || []).map((a) => a.name).sort(),
    skins: (json.skins || []).length,
    joints: json.skins && json.skins[0] ? json.skins[0].joints.length : 0,
    height: mx[1] - mn[1], yMin: mn[1]
  };
}

// ---- 1) 注册表版本管理：槽位默认 V2，V1 归档不首屏 ----
ok("registry validation clean (20.2C)", validateRegistry().length === 0);
for (const slot of ["boy", "girl", "cat"]) {
  const def = getAssetDef(CHARACTER_ASSETS[slot]);
  // rev2：男孩/女孩 V2 内容换为用户自制低模版，version 2.1.0；
  // 猫未动，仍为 20.2C 的 2.0.0。
  const wantVersion = slot === "cat" ? "2.0.0" : "2.1.0";
  ok(`slot ${slot} defaults to V2 glb`, def.glb.includes("-v2.glb") && def.version === wantVersion);
  ok(`slot ${slot} scale normalized to 1`, def.scale === 1);
  ok(`slot ${slot} lod enabled with 3 files`, !!lodFilesOf(def));
}
for (const id of ["char-boy-v1", "char-girl-v1", "pet-cat-v1", "char-boy-v2dec", "char-girl-v2dec"]) {
  const def = getAssetDef(id);
  ok(`${id} archived as dev fallback`, !!def && def.archived === true && typeof def.glb === "string");
}
ok("no character slot points at a V1 archive",
  Object.values(CHARACTER_ASSETS).every((id) => !id.endsWith("-v1")));

// ---- 2) 九件 V2 GLB：结构、预算、片段与登记一致 ----
const BUDGETS = {
  // rev2：男孩/女孩 LOD0 为用户自制低模 48k 原始拓扑（「用户自制
  // 正式资产例外」，超 20.2C 的 35k 建议上限，用户已确认）；
  // LOD1/LOD2 由 LOD0 减面派生（24k/12k）。
  "char-boy": { lod: [[40000, 55000], [18000, 30000], [8000, 16000]], height: 1.75, joints: 17 },
  "char-girl": { lod: [[40000, 55000], [18000, 30000], [8000, 16000]], height: 1.75, joints: 17 },
  "pet-cat": { lod: [[5000, 12000], [4000, 8000], [2000, 4500]], height: 0.45, joints: 21 }
};
for (const [id, b] of Object.entries(BUDGETS)) {
  const def = getAssetDef(id);
  const files = lodFilesOf(def);
  let prev = Infinity;
  files.forEach((file, level) => {
    const g = readGlb("src" + file);
    const [lo, hi] = b.lod[level];
    ok(`${id} LOD${level} tris ${g.tris} within [${lo}, ${hi}]`, g.tris >= lo && g.tris <= hi);
    ok(`${id} LOD${level} tris below previous level`, g.tris < prev);
    prev = g.tris;
    ok(`${id} LOD${level} single skin with ${b.joints} joints`, g.skins === 1 && g.joints === b.joints);
    ok(`${id} LOD${level} clips match registry`, JSON.stringify(g.clips) === JSON.stringify([...def.animations].sort()));
    // 高度容差：LOD0/1 ±0.02；LOD2 ±0.05（减面可能微调发梢
    // 极值点，加工报告如实记录，非登记误差）。
    const hTol = level === 2 ? 0.05 : 0.02;
    ok(`${id} LOD${level} height ~${b.height} & feet at 0`,
      Math.abs(g.height - b.height) < hTol && Math.abs(g.yMin) < 0.01);
    ok(`${id} LOD${level} registry tris annotation matches`, def.lod.tris[level] === g.tris);
  });
}
// rev2 归档锚点：20.2C 高模减面版（v2dec）六件文件完整保留，
// 面数与 20.2C 登记一致（男孩 31,000/16,000/7,500；女孩
// 29,999/16,000/10,961——原「女孩 LOD2 例外」只存在于归档版，
// 随 rev2 来源变更作废，新版 LOD2 11,999 落在新预算内）。
for (const [file, tris] of [
  ["char-boy-v2dec.glb", 31000], ["char-boy-v2dec-lod1.glb", 16000], ["char-boy-v2dec-lod2.glb", 7500],
  ["char-girl-v2dec.glb", 29999], ["char-girl-v2dec-lod1.glb", 16000], ["char-girl-v2dec-lod2.glb", 10961]
]) {
  ok(`archived v2dec ${file} intact at ${tris} tris`,
    readGlb("src/assets3d/" + file).tris === tris);
}

// ---- 3) 状态机映射：V2 片段覆盖与缺失清单 ----
{
  const human = mapClipsToStates(["Idle", "Walk", "Run", "Jump", "Wave"].map((name) => ({ name })));
  ok("human V2 covers idle/walk/run/jump/wave",
    ["idle", "walk", "run", "jump", "wave"].every((s) => human.byState.has(s)));
  ok("human V2 missing = fall/land/sit/happy/interact",
    JSON.stringify(human.missing) === JSON.stringify(["fall", "land", "sit", "happy", "interact"]));
  const cat = mapClipsToStates(["Idle", "Walk", "Run"].map((name) => ({ name })));
  ok("cat V2 covers idle/walk/run (no longer static)",
    ["idle", "walk", "run"].every((s) => cat.byState.has(s)));
  ok("cat V2 missing includes sit/happy/interact",
    ["sit", "happy", "interact"].every((s) => cat.missing.includes(s)));
}

// ---- 4) LOD 等级纯逻辑 ----
ok("lod quality factors sane", LOD_QUALITY_FACTOR.low < 1 && LOD_QUALITY_FACTOR.high > 1);
ok("lod near = 0 / mid = 1 / far = 2 (medium)",
  lodLevelFor(3, [9, 20], "medium") === 0
  && lodLevelFor(12, [9, 20], "medium") === 1
  && lodLevelFor(30, [9, 20], "medium") === 2);
ok("low quality degrades earlier", lodLevelFor(6, [9, 20], "low") === 1
  && lodLevelFor(12, [9, 20], "low") === 2);
ok("high quality keeps detail longer", lodLevelFor(10, [9, 20], "high") === 0
  && lodLevelFor(22, [9, 20], "high") === 1);
ok("lod disabled/incomplete def -> null files",
  lodFilesOf(getAssetDef("char-boy-v1")) === null && lodFilesOf(null) === null);

// ---- 5) PetBrain：回猫屋 / 指定点等待（20.2C 新行为） ----
ok("pet contract has 7 states incl gohome/wait",
  PET_STATES.length === 7 && PET_STATES.includes("gohome") && PET_STATES.includes("wait"));
{
  const noHome = new PetBrain({ rng: seededRng(3) });
  ok("goHome without home point refused (no fake behaviour)",
    noHome.goHome() === false && noHome.state === "rest");

  const brain = new PetBrain({ rng: () => 0.99 });
  brain.setHome({ x: 14.5, z: 7.5 });
  ok("goHome with home point enters gohome", brain.goHome() === true && brain.state === "gohome");
  brain.update(0.1, { dist: 2, ownerMoving: false, arrived: false, homeDist: 5 });
  ok("gohome keeps travelling while far from home", brain.state === "gohome");
  brain.update(0.1, { dist: 2, ownerMoving: false, arrived: false, homeDist: 0.5 });
  ok("gohome arrival -> wait at home", brain.state === "wait"
    && brain.waitPoint && brain.waitPoint.x === 14.5 && brain.waitPoint.z === 7.5);
  for (let i = 0; i < 40 && brain.state === "wait"; i += 1) {
    brain.update(0.5, { dist: 2, ownerMoving: false, arrived: false, homeDist: 0.4 });
  }
  ok("wait expires -> back to rest cycle", brain.state === "rest");

  const b2 = new PetBrain({ rng: seededRng(11) });
  ok("waitAt enters wait with point", b2.waitAt({ x: 3, z: 4 }, 30) === true && b2.state === "wait");
  b2.update(0.1, { dist: 9, ownerMoving: true, arrived: false, homeDist: null });
  ok("wait abandoned when owner walks far -> follow", b2.state === "follow");

  // rest 自发回屋：rng 恒 0.1（<0.3 触发概率门）且离屋远、计时到
  const b3 = new PetBrain({ rng: () => 0.1 });
  b3.setHome({ x: 0, z: 0 });
  b3.timer = 0;
  b3.update(0.1, { dist: 2, ownerMoving: false, arrived: false, homeDist: 6 });
  ok("rest may choose gohome when home exists and far", b3.state === "gohome");
  // 无猫屋时同一 env 不得进入 gohome（旧行为兼容）
  const b4 = new PetBrain({ rng: () => 0.1 });
  b4.timer = 0;
  b4.update(0.1, { dist: 2, ownerMoving: false, arrived: false, homeDist: 6 });
  ok("no home registered -> gohome never triggers", b4.state !== "gohome");
}

// ---- 6) 家园增补：猫屋 / 长椅 / 果树林 ----
{
  const w = generateHomeWorld(20261209);
  ok("cat house floor is plank", w.get(10, 4, 7) === BLOCK.PLANK && w.get(12, 4, 8) === BLOCK.PLANK);
  ok("cat house cushion is sand at wait point",
    w.get(HOME_CAT_HOUSE.x, 4, HOME_CAT_HOUSE.z) === BLOCK.SAND);
  ok("cat house back wall + side walls stand (2 high, depth 3)",
    w.get(11, 5, 9) === BLOCK.PLANK && w.get(10, 5, 7) === BLOCK.PLANK && w.get(12, 5, 7) === BLOCK.PLANK
    && w.get(11, 6, 9) === BLOCK.PLANK && w.get(10, 6, 9) === BLOCK.PLANK);
  ok("cat house entrance + interior open (air)",
    w.get(11, 5, 7) === BLOCK.AIR && w.get(11, 5, 8) === BLOCK.AIR);
  ok("cat house has no roof (roofed cells are pathfinding-unreachable)",
    w.get(11, 6, 7) === BLOCK.AIR && w.get(11, 7, 8) === BLOCK.AIR);
  ok("cat house wait cell stand height is the cushion (reachable)",
    w.standHeight(HOME_CAT_HOUSE.x, HOME_CAT_HOUSE.z) === 5);
  ok("bench legs stone + seat plank",
    w.get(HOME_BENCH.x, 5, HOME_BENCH.z) === BLOCK.STONE
    && w.get(HOME_BENCH.x, 6, HOME_BENCH.z) === BLOCK.PLANK
    && w.get(HOME_BENCH.x + 1, 6, HOME_BENCH.z) === BLOCK.PLANK);
  const orchardTrees = w.decorSpots.filter((s) => s.kind === "tree"
    && s.x >= HOME_ORCHARD.x0 && s.x <= HOME_ORCHARD.x1
    && s.z >= HOME_ORCHARD.z0 && s.z <= HOME_ORCHARD.z1);
  ok("orchard has a regular tree row (>=6)", orchardTrees.length >= 6);
  ok("cat house entrance walkable", isWalkable(w, 11, 7));
  ok("path spawn -> cat house entrance", findPath(w, { x: 6, z: 10 }, { x: 11, z: 7 }).ok);
  ok("path spawn -> bench area", findPath(w, { x: 6, z: 10 }, { x: 16, z: 18 }).ok);
}

console.log("ALL STAGE 20.2C TESTS PASSED (" + passed + ")");
