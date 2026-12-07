// 第 17.4 阶段：地形规则测试。覆盖平地、悬崖拦截、台阶/斜坡跨 1 层、
// 水面拦截、桥面跨水、deck 高度、稀疏缺省回退、高度感知命中。
import assert from "node:assert";
import {
  parseTerrain, buildTerrainGrid, canStep, findTerrainPath, normalizeTerrain, screenToWorldH
} from "../src/terrain-rules.mjs";
import { project, applyCam } from "../src/render-iso.mjs";

let passed = 0;
function ok(name, cond) {
  assert.ok(cond, name);
  passed += 1;
  console.log("ok -", name);
}

// 1) 稀疏缺省回退：空地形 = 全平地
{
  const t = parseTerrain({ cols: 6, rows: 4, terrain: null });
  ok("empty terrain is flat", t.heightAt(3, 2) === 0 && !t.hasFeatures && !t.isWater(0, 0) && !t.isDeck(0, 0));
  const t2 = parseTerrain({ cols: 6, rows: 4, terrain: '{"version":1,"cells":{"2,1":{"z":2}}}' });
  ok("sparse cell override", t2.heightAt(2, 1) === 2 && t2.heightAt(0, 0) === 0 && t2.hasFeatures);
  ok("normalize bad json -> null", normalizeTerrain("{oops") === null && normalizeTerrain("") === null);
  const n = normalizeTerrain({ default: { t: "grass", z: 0 }, cells: { "1,1": { z: 9 } } });
  ok("z clamped to 3", n.cells["1,1"].z === 3);
}

// 2) 平地通行与寻路
{
  const t = parseTerrain({ cols: 6, rows: 4, terrain: null });
  ok("flat canStep", canStep(t, { x: 0, y: 0 }, { x: 1, y: 0 }));
  const found = findTerrainPath(t, null, { x: 0, y: 0 }, { x: 5, y: 3 });
  ok("flat path found", found.ok && found.path.length === 9 && found.path[8].x === 5 && found.path[8].y === 3);
  const grid = buildTerrainGrid(t, 6, 4);
  ok("flat grid open", grid.every((row) => row.every((v) => v === false)));
}

// 3) 悬崖拦截：z 差 1 无 link 不可、差 2 即使有台阶也不可
{
  const t = parseTerrain({ cols: 5, rows: 3, terrain: { cells: { "2,0": { z: 1 }, "2,1": { z: 1 }, "2,2": { z: 1 }, "4,1": { z: 2 } } } });
  ok("cliff dz1 no link blocked", !canStep(t, { x: 1, y: 1 }, { x: 2, y: 1 }));
  ok("cliff dz2 blocked", !canStep(t, { x: 3, y: 1 }, { x: 4, y: 1 }));
  const found = findTerrainPath(t, null, { x: 0, y: 1 }, { x: 4, y: 1 });
  ok("no path across cliff wall", !found.ok);
}

// 4) 台阶 / 斜坡跨 1 层
for (const link of ["stairs", "ramp"]) {
  const t = parseTerrain({ cols: 5, rows: 3, terrain: { cells: { "2,0": { z: 1, link }, "2,1": { z: 1, link }, "2,2": { z: 1, link } } } });
  ok(link + " allows dz1", canStep(t, { x: 1, y: 1 }, { x: 2, y: 1 }) && canStep(t, { x: 2, y: 1 }, { x: 1, y: 1 }));
  const found = findTerrainPath(t, null, { x: 0, y: 1 }, { x: 4, y: 1 });
  ok(link + " path crosses", found.ok && found.path.some((p) => p.x === 2 && p.y === 1));
}

// 5) 水面拦截 + 桥面跨水
{
  const cells = {};
  for (let y = 0; y < 5; y += 1) cells["2," + y] = { t: "water" };
  cells["1,2"] = { link: "deck" };
  cells["2,2"] = { t: "water", link: "deck" };
  cells["3,2"] = { link: "deck" };
  const t = parseTerrain({ cols: 5, rows: 5, terrain: { cells } });
  ok("water not steppable", !canStep(t, { x: 1, y: 1 }, { x: 2, y: 1 }));
  ok("water goal blocked", !findTerrainPath(t, null, { x: 0, y: 0 }, { x: 2, y: 0 }).ok);
  ok("deck step onto bridge", canStep(t, { x: 0, y: 2 }, { x: 1, y: 2 }) && canStep(t, { x: 1, y: 2 }, { x: 2, y: 2 }));
  const found = findTerrainPath(t, null, { x: 0, y: 2 }, { x: 4, y: 2 });
  ok("path crosses river via deck", found.ok && found.path.some((p) => p.x === 2 && p.y === 2));
  const grid = buildTerrainGrid(t, 5, 5);
  ok("terrain grid: water blocked, deck open", grid[0][2] === true && grid[2][2] === false);
  // 物体阻挡叠加：桥头被物体挡住时无路
  const objects = buildTerrainGrid(t, 5, 5).map((row) => row.slice());
  objects[2][1] = true;
  ok("object on deck blocks path", !findTerrainPath(t, objects, { x: 0, y: 2 }, { x: 4, y: 2 }).ok);
}

// 6) deck 高度：两端齐平、桥心最高、非 deck 返回格高
{
  const cells = { "1,0": { link: "deck" }, "2,0": { t: "water", link: "deck" }, "3,0": { link: "deck" } };
  const t = parseTerrain({ cols: 5, rows: 1, terrain: { cells } });
  const end = t.deckHeightAt(1.02, 0.5);
  const mid = t.deckHeightAt(2.5, 0.5);
  ok("deck ends near bank level", end < 0.1);
  ok("deck middle is peak", Math.abs(mid - 0.85) < 1e-6);
  ok("deck height symmetric", Math.abs(t.deckHeightAt(1.5, 0.5) - t.deckHeightAt(3.5, 0.5)) < 1e-6);
  ok("non-deck height is cell z", t.deckHeightAt(0.5, 0.5) === 0 && t.effectiveHeightAt(0.5, 0.5) === 0);
}

// 7) 高度感知命中：高地格与其投影重叠的低地格，命中高地
{
  const t = parseTerrain({ cols: 10, rows: 10, terrain: { cells: { "5,5": { z: 1 } } } });
  const cam = { x: 0, y: 0, zoom: 1, cx: 0, cy: 0 };
  const p = project(5.4, 5.4, 1); // 该屏幕点同时落在 (4,4,z0) 与 (5,5,z1) 的菱形里
  const hit = screenToWorldH(p.sx, p.sy, cam, t);
  ok("height-aware hit picks plateau cell", Math.floor(hit.x) === 5 && Math.floor(hit.y) === 5 && hit.z === 1);
  const low = screenToWorldH(project(2.5, 2.5, 0).sx, project(2.5, 2.5, 0).sy, cam, t);
  ok("height-aware hit on flat area", Math.floor(low.x) === 2 && Math.floor(low.y) === 2 && low.z === 0);
  const viaCam = applyCam(project(5.5, 5.5, 1), { x: 40, y: 20, zoom: 2, cx: 300, cy: 200 });
  const hit2 = screenToWorldH(viaCam.sx, viaCam.sy, { x: 40, y: 20, zoom: 2, cx: 300, cy: 200 }, t);
  ok("height-aware hit through camera", Math.floor(hit2.x) === 5 && Math.floor(hit2.y) === 5 && hit2.z === 1);
}

console.log("ALL TERRAIN RULES TESTS PASSED (" + passed + ")");
