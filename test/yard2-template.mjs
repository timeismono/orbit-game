// 第 18.1 阶段：yard-2 正式世界模板自检（需要本地 wrangler dev 在
// 127.0.0.1:8787）。从真实接口取地图数据，用与服务端相同的规则验证：
// 关键点全可达（带模板阻挡）、桥跨水合法、台阶落差合法、河流为真地形水、
// 八个区域物体齐备、边缘围合、无孤岛；并用真实双模板数据对
// migrateWorldDoc 做平移/退仓/地形保留与放弃的冒烟裁决。
import { parseTerrain, findTerrainPath } from "../src/terrain-rules.mjs";
import { floodVisited, migrateWorldDoc } from "../src/build-rules.mjs";

const base = "http://127.0.0.1:8787";
let failed = 0;
function check(name, cond, extra) {
  if (!cond) { failed += 1; console.log("FAIL", name, extra || ""); }
  else console.log("PASS", name, extra || "");
}

async function getMap(id) {
  const res = await fetch(base + "/api/world/map?id=" + id);
  const body = await res.json();
  if (!body.map) throw new Error("map missing: " + id);
  return body;
}

function packOf(body, farmCells) {
  const pack = { data: body.map.terrain, door: null, guards: [], points: [] };
  const seen = new Set();
  const add = (point, guard) => {
    const key = point.x + "," + point.y;
    if (!seen.has(key)) { seen.add(key); pack.points.push(point); }
    if (guard) pack.guards.push(point);
  };
  for (const object of body.objects) {
    if (object.layer === "character") { add({ x: object.x, y: object.y }, true); continue; }
    const spot = object.interact && object.interact.spot;
    if (!spot) continue;
    add({ x: spot.x, y: spot.y }, false);
    if (object.interact.type === "house") { pack.door = { x: spot.x, y: spot.y }; pack.guards.push({ x: spot.x, y: spot.y }); }
  }
  for (const cell of farmCells || []) add(cell, false);
  return pack;
}
function blockersOf(body) {
  return body.objects.filter((o) => o.blocks || o.layer === "collision").map((o) => ({ x: o.x, y: o.y, w: o.w, h: o.h }));
}
function gridOf(map, blockers) {
  const grid = Array.from({ length: map.rows }, () => Array(map.cols).fill(false));
  for (const b of blockers) {
    for (let y = b.y; y < b.y + b.h; y += 1) for (let x = b.x; x < b.x + b.w; x += 1) {
      if (x >= 0 && y >= 0 && x < map.cols && y < map.rows) grid[y][x] = true;
    }
  }
  return grid;
}

const body = await getMap("yard-2");
const map = body.map;
const objects = body.objects;
const terrain = parseTerrain(map);
const farmCells = [{ x: 1, y: 12 }, { x: 2, y: 12 }, { x: 3, y: 12 }, { x: 1, y: 13 }, { x: 5, y: 13 }];
const pack = packOf(body, farmCells);
const blockers = blockersOf(body);

check("yard-2 is 24x16 with terrain features", map.cols === 24 && map.rows === 16 && terrain.hasFeatures);
check("door derived from house interact", pack.door && pack.door.x === 1 && pack.door.y === 9, JSON.stringify(pack.door));

// 八个区域的标志物体齐备
const byId = new Map(objects.map((o) => [o.id, o]));
for (const id of ["y2-vis-house", "y2-vis-workshop", "y2-vis-farm", "y2-vis-tree", "y2-bridge-wood", "y2-bridge-stone", "y2-vis-waterfall", "y2-vis-catyard", "y2-vis-bench", "y2-vis-wall", "y2-vis-mail", "y2-slot-a", "y2-slot-b"]) {
  check("object present " + id, byId.has(id));
}
// 河流是真地形水（不是视觉物体）：水格数量与 deck 桥面
let water = 0;
let decks = 0;
for (let y = 0; y < map.rows; y += 1) for (let x = 0; x < map.cols; x += 1) {
  const cell = terrain.cellAt(x, y);
  if (cell.t === "water") water += 1;
  if (cell.link === "deck") decks += 1;
}
check("river is terrain water (>=20 cells)", water >= 20, "water=" + water);
check("deck cells exist (bridges + jetty)", decks === 4, "decks=" + decks);
for (const [x, y] of [[11, 7], [11, 12], [12, 12], [11, 14]]) {
  const cell = terrain.cellAt(x, y);
  check("deck on water " + x + "," + y, cell.link === "deck" && cell.t === "water");
}
// 瀑布：高地水格与低地水格相邻
check("waterfall drop z1->z0", terrain.cellAt(11, 3).z === 1 && terrain.cellAt(11, 3).t === "water" && terrain.cellAt(11, 4).z === 0 && terrain.cellAt(11, 4).t === "water");
// 台阶/斜坡落差恰为 1
for (const [x, y] of [[4, 3], [8, 3]]) {
  check("stairs/ramp drop at " + x + "," + y, Math.abs(terrain.cellAt(x, y).z - terrain.cellAt(x, y + 1).z) === 1
    && (terrain.cellAt(x, y).link === "stairs" || terrain.cellAt(x, y).link === "ramp"));
}
// 桥物体覆盖 deck 格
for (const [id, cells] of [["y2-bridge-wood", [[11, 7]]], ["y2-bridge-stone", [[11, 12], [12, 12]]]]) {
  const bridge = byId.get(id);
  const covers = cells.every(([x, y]) => x >= bridge.x && x < bridge.x + bridge.w && y >= bridge.y && y < bridge.y + bridge.h);
  check(id + " covers its deck cells", covers);
}
// 石桥使用石桥素材形状（引擎映射 prop_bridge_stone_01）
check("stone bridge art shape", byId.get("y2-bridge-stone").art.shape === "bridge-stone");
// 关键点全可达（带模板阻挡物的 flood）
const visited = floodVisited(terrain, gridOf(map, blockers), pack.door);
const missing = pack.points.filter((point) => !visited.has(point.x + "," + point.y));
check("all key points reachable from door", missing.length === 0, JSON.stringify(missing));
// 无孤岛：每个区域代表格都可达（寻路含地形规则）
for (const [name, point] of [["plateau pavilion lawn", { x: 2, y: 2 }], ["free build center", { x: 18, y: 7 }], ["cat park", { x: 19, y: 13 }], ["memory corner", { x: 19, y: 2 }], ["east bank south", { x: 16, y: 14 }]]) {
  const found = findTerrainPath(terrain, gridOf(map, blockers), pack.door, point);
  check("region reachable: " + name, found.ok, found.reason || "");
}
// 边缘围合：界树/岩石物体成排（>=14 个视觉物）
const edgeTrees = objects.filter((o) => o.name === "界树" || o.name === "岩石");
check("edge landscaping present", edgeTrees.length >= 14, "count=" + edgeTrees.length);
// 出生位在住宅入口旁的主街上
check("spawns by the door street", byId.get("y2-slot-a").x === 2 && byId.get("y2-slot-a").y === 9 && byId.get("y2-slot-b").x === 3 && byId.get("y2-slot-b").y === 9);

// ---- migrateWorldDoc 冒烟裁决（真实双模板数据 + 最小目录） ----
const yard1 = await getMap("yard-1");
const pack1 = packOf(yard1, [{ x: 1, y: 6 }, { x: 2, y: 6 }, { x: 3, y: 6 }, { x: 1, y: 7 }, { x: 4, y: 8 }]);
const items = [
  { id: "chair-wood", name: "木椅", kind: "chair", maps: ["yard-1", "yard-2", "house-1"], w: 1, h: 1, rotations: [0, 90, 180, 270], blocks: true, cost: 8, unlockStage: 0, art: { shape: "chair" } },
  { id: "bridge-wood", name: "木桥", kind: "bridge", maps: ["yard-1", "yard-2"], w: 3, h: 1, rotations: [0, 90, 180, 270], blocks: false, cost: 30, unlockStage: 0, art: { shape: "bridge" } }
];
const maps = { "yard-1": { cols: yard1.map.cols, rows: yard1.map.rows }, "yard-2": { cols: map.cols, rows: map.rows } };
const ctxBlockers = { "yard-1": blockersOf(yard1), "yard-2": blockers };
const packs = { "yard-1": pack1, "yard-2": pack };
const doc = {
  revision: 3, stage: 1, dust: 77, floorId: "floor-wood", wallId: "wall-plain",
  stock: { "chair-wood": 1 },
  placed: [
    { id: "p-keep", itemId: "chair-wood", mapId: "yard-1", x: 5, y: 5, rot: 0 },
    { id: "p-river", itemId: "chair-wood", mapId: "yard-1", x: 11, y: 6, rot: 0 },
    { id: "p-indoor", itemId: "chair-wood", mapId: "house-1", x: 2, y: 2, rot: 0 }
  ],
  terrain: { "yard-1": { "5,5": { z: 1 }, "11,6": { z: 1 } } }
};
const plan = migrateWorldDoc(doc, "yard-1", "yard-2", { items, maps, blockers: ctxBlockers, terrain: packs });
check("migration plan ok", plan.ok, plan.message || "");
if (plan.ok) {
  const kept = plan.placed.find((entry) => entry.id === "p-keep");
  check("open-ground chair migrates in place", !!kept && kept.mapId === "yard-2" && kept.x === 5 && kept.y === 5);
  check("river chair returned to stock", plan.report.returnPlaced.some((entry) => entry.id === "p-river") && plan.stock["chair-wood"] === 2);
  check("indoor furniture untouched", plan.placed.some((entry) => entry.id === "p-indoor" && entry.mapId === "house-1"));
  check("land terrain edit kept", (plan.terrain["yard-2"] || {})["5,5"] && plan.terrain["yard-2"]["5,5"].z === 1);
  check("river terrain edit dropped", plan.report.dropTerrain.includes("11,6") && !(plan.terrain["yard-2"] || {})["11,6"]);
  check("old map edits cleared", !plan.terrain["yard-1"]);
}
// 健壮性回归（18.1 验收中发现）：住宅与工坊之间 y5 走廊放椅子 + 相邻格
// 抬地时，高地仍须有第二条通道（住宅西移后 (4,6..8) 列），迁移不得被拒。
{
  const doc2 = {
    revision: 1, stage: 0, dust: 40, floorId: "floor-wood", wallId: "wall-plain",
    stock: {},
    placed: [{ id: "p-choke", itemId: "chair-wood", mapId: "yard-1", x: 5, y: 5, rot: 0 }],
    terrain: { "yard-1": { "6,5": { z: 1 }, "11,4": { z: 1 } } }
  };
  const plan2 = migrateWorldDoc(doc2, "yard-1", "yard-2", { items, maps, blockers: ctxBlockers, terrain: packs });
  check("chokepoint combo still migrates (second route to highland)", plan2.ok, plan2.message || "");
}

console.log(failed ? "YARD2 TEMPLATE FAILED " + failed : "ALL YARD2 TEMPLATE PASSED");
process.exit(failed ? 1 : 0);
