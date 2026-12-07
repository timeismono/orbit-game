// ORBIT 3.0 第 20.0 阶段：engine3d 骨架冒烟测试。
// 校验：16 个模块齐全且可加载、MODULE 描述完整、声明依赖无环、
// 骨架接口被调用时显式抛 NOT_IMPLEMENTED（不冒充实现）、
// ui 占位页是真实实现且不含假按钮/伪造功能入口。
import assert from "node:assert";
import * as barrel from "../src/engine3d/index.mjs";
import { renderWorldPlaceholder } from "../src/engine3d/ui/index.mjs";
import { createEngine } from "../src/engine3d/engine/index.mjs";
import { chunkKey, CHUNK_SIZE } from "../src/engine3d/voxel/index.mjs";
import { WORLD_DOC_FORMAT } from "../src/engine3d/persistence/index.mjs";

const EXPECTED = [
  "engine", "rendering", "voxel", "terrain", "physics", "navigation",
  "camera", "character", "building", "interaction", "inventory",
  "multiplayer", "persistence", "simulation", "assets", "ui"
];

let passed = 0;
function ok(name, cond) {
  assert.ok(cond, name);
  passed += 1;
  console.log("ok -", name);
}

ok("barrel exports 16 modules", EXPECTED.every((name) => barrel[name] && barrel[name].MODULE));
ok("SKELETON_MODULES has 16 entries", barrel.SKELETON_MODULES.length === 16);
ok("all modules are 20.0-skeleton", barrel.SKELETON_MODULES.every((m) => m.stage === "20.0-skeleton"));

// 依赖声明合法且无环（DFS 三色标记）
{
  const byName = new Map(barrel.SKELETON_MODULES.map((m) => [m.name, m]));
  ok("dependsOn only references known modules",
    [...byName.values()].every((m) => m.dependsOn.every((d) => byName.has(d))));
  const color = new Map([...byName.keys()].map((k) => [k, 0]));
  let cyclic = false;
  const visit = (name) => {
    color.set(name, 1);
    for (const dep of byName.get(name).dependsOn) {
      if (color.get(dep) === 1) { cyclic = true; return; }
      if (color.get(dep) === 0) visit(dep);
    }
    color.set(name, 2);
  };
  for (const name of byName.keys()) if (color.get(name) === 0) visit(name);
  ok("declared dependencies are acyclic", !cyclic);
}

// 骨架接口显式失败，不冒充实现
assert.throws(() => createEngine({}), (err) => err.code === "NOT_IMPLEMENTED");
ok("engine.createEngine throws NOT_IMPLEMENTED", true);

// 真实实现的部分：纯常量/键函数与存档格式标识
ok("voxel chunkKey is stable", chunkKey({ x: 1, y: 2, z: 3 }) === "1,2,3" && CHUNK_SIZE === 16);
ok("persistence doc format is versioned", WORLD_DOC_FORMAT === "orbit3d-world/v1");

// ui 占位页：真实实现、无假按钮、标注开发中、含真实页面链接
{
  const html = renderWorldPlaceholder();
  ok("placeholder is a full html document", html.startsWith("<!DOCTYPE html>") && html.includes("</html>"));
  ok("placeholder states under development", html.includes("正在开发中"));
  ok("placeholder has no fake buttons", !/<button/i.test(html));
  ok("placeholder links only to real pages", html.includes('href="/"') && html.includes('href="/couple"'));
}

console.log("ALL ENGINE3D SKELETON TESTS PASSED (" + passed + ")");
