// ORBIT 3.0 engine3d 模块结构测试（20.0 骨架测试的 20.1 续版）。
// 20.1 起多数模块是真实实现且依赖 three（浏览器侧），Node 测试
// 不能整体 import barrel，因此分工：
// - 纯逻辑模块（voxel/terrain/physics/navigation/persistence/ui）
//   直接 import 并校验 MODULE 与基础行为；
// - three 相关模块（engine/rendering/camera/character/interaction/
//   assets）读源码提取 MODULE 元数据做结构校验（名称/阶段/依赖
//   合法且无环），其运行时行为由 Playwright WebGL 实测覆盖；
// - 仍为骨架的模块（building/inventory/multiplayer/simulation）
//   直接 import 并校验其接口仍显式抛 NOT_IMPLEMENTED（不冒充实现）。
import assert from "node:assert";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

import * as voxel from "../src/engine3d/voxel/index.mjs";
import * as terrain from "../src/engine3d/terrain/index.mjs";
import * as physics from "../src/engine3d/physics/index.mjs";
import * as navigation from "../src/engine3d/navigation/index.mjs";
import * as persistence from "../src/engine3d/persistence/index.mjs";
import * as ui from "../src/engine3d/ui/index.mjs";
import * as building from "../src/engine3d/building/index.mjs";
import * as inventory from "../src/engine3d/inventory/index.mjs";
import * as multiplayer from "../src/engine3d/multiplayer/index.mjs";
import * as simulation from "../src/engine3d/simulation/index.mjs";

const EXPECTED = [
  "engine", "rendering", "voxel", "terrain", "physics", "navigation",
  "camera", "character", "building", "interaction", "inventory",
  "multiplayer", "persistence", "simulation", "assets", "ui"
];
const IMPLEMENTED_201 = new Set([
  "engine", "rendering", "voxel", "terrain", "physics", "navigation",
  "camera", "character", "interaction", "persistence", "assets", "ui"
]);
// 20.3A：自由建造为真实实现（building 不再是骨架）
// 20.4B：多人联机为真实实现（multiplayer 不再是骨架）
const STILL_SKELETON = new Set(["inventory", "simulation"]);

let passed = 0;
function ok(name, cond) {
  assert.ok(cond, name);
  passed += 1;
  console.log("ok -", name);
}

const srcRoot = fileURLToPath(new URL("../src/engine3d/", import.meta.url));
function moduleMeta(name) {
  const text = readFileSync(join(srcRoot, name, "index.mjs"), "utf8");
  const mName = text.match(/name:\s*"([a-z]+)"/);
  const mStage = text.match(/stage:\s*"([^"]+)"/);
  const mDeps = text.match(/dependsOn:\s*Object\.freeze\(\[([^\]]*)\]\)/);
  const deps = mDeps ? [...mDeps[1].matchAll(/"([a-z]+)"/g)].map((m) => m[1]) : [];
  return { name: mName && mName[1], stage: mStage && mStage[1], dependsOn: deps, text };
}

const metas = new Map(EXPECTED.map((n) => [n, moduleMeta(n)]));
ok("all 16 module dirs present with MODULE meta",
  EXPECTED.every((n) => metas.get(n).name === n));
// 20.2B：engine/rendering/voxel/terrain/character/assets/camera/ui
// 推进到 20.2B，其余已实现模块仍为 20.1
// 20.2C：engine/terrain/character/assets 因 V2 角色替换、LOD
// 系统、PetBrain 新行为与家园增补推进到 20.2C
const ADVANCED_202B = new Set([
  "engine", "rendering", "voxel", "terrain", "character", "assets", "camera", "ui"
]);
const ADVANCED_202C = new Set(["engine", "terrain", "character", "assets"]);
// 20.3A：引擎接入建造系统；building 模块本体为真实实现
const ADVANCED_203A = new Map([["engine", "20.3A"], ["building", "20.3a-free-build"]]);
ok("implemented modules declare stage 20.1",
  [...IMPLEMENTED_201].every((n) => ADVANCED_202B.has(n) || metas.get(n).stage === "20.1"));
ok("20.2B advanced modules declare stage 20.2B",
  [...ADVANCED_202B].every((n) => ADVANCED_202C.has(n) || metas.get(n).stage === "20.2B"));
ok("20.2C advanced modules declare stage 20.2C",
  [...ADVANCED_202C].every((n) => ADVANCED_203A.has(n) || metas.get(n).stage === "20.2C"));
ok("20.3A modules declare their build stage",
  [...ADVANCED_203A].every(([n, stage]) => metas.get(n).stage === stage));
ok("untouched modules honestly remain 20.0-skeleton",
  [...STILL_SKELETON].every((n) => metas.get(n).stage === "20.0-skeleton"));
ok("multiplayer declares its 20.4B stage",
  metas.get("multiplayer").stage === "20.4B");

// 依赖声明合法且无环（DFS 三色标记）
{
  ok("dependsOn only references known modules",
    EXPECTED.every((n) => metas.get(n).dependsOn.every((d) => metas.has(d))));
  const color = new Map(EXPECTED.map((k) => [k, 0]));
  let cyclic = false;
  const visit = (name) => {
    color.set(name, 1);
    for (const dep of metas.get(name).dependsOn) {
      if (color.get(dep) === 1) { cyclic = true; return; }
      if (color.get(dep) === 0) visit(dep);
    }
    color.set(name, 2);
  };
  for (const name of EXPECTED) if (color.get(name) === 0) visit(name);
  ok("declared dependencies are acyclic", !cyclic);
}

// 纯模块直 import 的 MODULE 与源码元数据一致
for (const [ns, mod] of Object.entries({ voxel, terrain, physics, navigation, persistence, ui, building, inventory, multiplayer, simulation })) {
  ok(`imported ${ns}.MODULE matches source meta`,
    mod.MODULE && mod.MODULE.name === ns && mod.MODULE.stage === metas.get(ns).stage);
}

// 20.3A：building 已从骨架升级为真实实现（自由建造），不再抛
// NOT_IMPLEMENTED；其余未开放模块仍必须诚实保持骨架。
ok("building is a real implementation at 20.3A",
  typeof building.BuildSession === "function" &&
  building.BUILD_TOOL.PLACE === "place" &&
  typeof building.createBuildCommand === "function" &&
  !/NOT_IMPLEMENTED/.test(metas.get("building").text));
// 20.4B：multiplayer 已从骨架升级为真实实现（真实协议 + 会话 + 远端
// 玩家），不再抛 NOT_IMPLEMENTED。
ok("multiplayer is a real implementation at 20.4B",
  typeof multiplayer.MultiplayerSession === "function" &&
  typeof multiplayer.joinSession === "function" &&
  !/NOT_IMPLEMENTED/.test(metas.get("multiplayer").text));

// 纯逻辑基础行为
ok("voxel chunkKey is stable", voxel.chunkKey({ x: 1, y: 2, z: 3 }) === "1,2,3" && voxel.CHUNK_SIZE === 16);
ok("persistence doc format is versioned", persistence.WORLD_DOC_FORMAT === "orbit3d-world/v1");
ok("terrain test world size", terrain.TEST_WORLD_SIZE.x === 32 && terrain.TEST_WORLD_SIZE.y === 16);

// ui：游戏页与检验页是真实实现，占位页保留历史兼容
{
  const page = ui.renderWorldPage();
  ok("world page is a full html document", page.startsWith("<!DOCTYPE html>") && page.includes("</html>"));
  ok("world page has real enter button", page.includes('id="enterBtn"') && page.includes("进入世界"));
  ok("world page loads self-hosted engine bundle", page.includes("/world/engine3d.js"));
  ok("world page has rotate guide + hud slots",
    page.includes('id="guideOverlay"') && page.includes('id="hudCouple"') && page.includes('id="joyBase"'));
  ok("world page honestly labels unopened features (联网/资源经济)",
    page.includes("未开放") && page.includes("双人联网"));
  ok("world page exposes the 20.3A build controls",
    page.includes('id="btnBuild"') && page.includes('id="buildPanel"') &&
    page.includes('id="btnToolPlace"') && page.includes('id="btnUndo"'));
  const inspect = ui.renderInspectPage();
  ok("inspect page wired to its bundle", inspect.includes("/world/engine3d-inspect.js") && inspect.includes('id="fileInput"'));
  const ph = ui.renderWorldPlaceholder();
  ok("placeholder kept for history", ph.includes("正在开发中") && !/<button/i.test(ph));
}

console.log("ALL ENGINE3D MODULE TESTS PASSED (" + passed + ")");
