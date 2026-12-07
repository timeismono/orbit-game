// 第 17.5 阶段：地形编辑 op、桥梁/台阶校验、连通性防困死、撤销逆 op、
// 费用与 revision、星尘日收入（收获/制作/打卡共用规则）的纯规则测试。
import { applyBuild, applyDustAward, dustDayKey, effectiveTerrainData, starterDoc, TERRAIN_EDIT_COST } from "../src/build-rules.mjs";
import { parseTerrain, findTerrainPath } from "../src/terrain-rules.mjs";
import { applyFarm } from "../src/farm-rules.mjs";
import { dayKey } from "../src/life-rules.mjs";

let failed = 0;
function check(name, cond) {
  if (!cond) {
    failed += 1;
    console.error("FAIL", name);
  } else console.log("PASS", name);
}

// 10x6 院子：x=4..6 为河流（全行水面），(7,2) 多一格水让桥头悬空可测；
// 住宅入口 (2,3)、出生点 (1,3)、农田 (8,3) 在河对岸。
const riverCells = {};
for (let y = 0; y < 6; y += 1) {
  riverCells["4," + y] = { t: "water" };
  riverCells["5," + y] = { t: "water" };
  riverCells["6," + y] = { t: "water" };
}
riverCells["7,2"] = { t: "water" };
const baseData = {
  version: 1,
  default: { t: "grass", z: 0, top: "grass", face: "soil", pass: "walk", link: "none" },
  cells: riverCells
};
const pack = {
  data: baseData,
  door: { x: 2, y: 3 },
  guards: [{ x: 2, y: 3 }, { x: 1, y: 3 }],
  points: [{ x: 2, y: 3 }, { x: 1, y: 3 }, { x: 8, y: 3 }, { x: 3, y: 5 }]
};
const items = [
  { id: "road-stone", name: "石板路", kind: "road", maps: ["yard-1"], w: 1, h: 1, rotations: [0, 90, 180, 270], blocks: false, cost: 4, unlockStage: 0 },
  { id: "bench-wood", name: "木长椅", kind: "bench", maps: ["yard-1"], w: 2, h: 1, rotations: [0, 90, 180, 270], blocks: true, cost: 14, unlockStage: 0 },
  { id: "bridge-wood", name: "木桥", kind: "bridge", maps: ["yard-1"], w: 3, h: 1, rotations: [0, 90, 180, 270], blocks: false, cost: 30, unlockStage: 0 },
  { id: "stairs-wood", name: "木台阶", kind: "stairs", maps: ["yard-1"], w: 1, h: 1, rotations: [0, 90, 180, 270], blocks: false, cost: 10, unlockStage: 0 }
];
const stages = [{ id: 0, name: "初始小屋", cost: 0, placeLimit: 16, status: "open" }];
const byId = new Map(items.map((item) => [item.id, item]));
let seq = 0;
function ctx() {
  seq += 1;
  return {
    items,
    surfaces: [],
    stages,
    maps: { "yard-1": { cols: 10, rows: 6 } },
    blockers: { "yard-1": [{ x: 0, y: 0, w: 2, h: 2 }] },
    terrain: { "yard-1": pack },
    id: "p-" + seq
  };
}
function freshDoc() {
  return starterDoc();
}
function terrainOp(doc, x, y, extra) {
  return applyBuild(doc, Object.assign({ op: "terrain", revision: doc.revision, mapId: "yard-1", x, y }, extra), ctx());
}

// --- doc 兼容与地形 op 基础 ---
const bare = starterDoc();
check("starter doc has empty terrain", bare.terrain && Object.keys(bare.terrain).length === 0);
const legacy = { revision: 0, stage: 0, dust: 60, floorId: "floor-wood", wallId: "wall-plain", stock: {}, placed: [] };
const legacyRaised = terrainOp(legacy, 3, 3, { dz: 1 });
check("legacy doc without terrain field works", legacyRaised.ok && legacyRaised.doc.terrain["yard-1"]["3,3"].z === 1);

let doc = freshDoc();
const raised = terrainOp(doc, 3, 3, { dz: 1 });
check("raise costs 2 and bumps revision", raised.ok && raised.doc.dust === 60 - TERRAIN_EDIT_COST && raised.doc.revision === doc.revision + 1);
check("raise stores sparse edit", raised.doc.terrain["yard-1"]["3,3"].z === 1);
const raised2 = terrainOp(raised.doc, 3, 3, { dz: 1 });
check("raise to z2", raised2.ok && raised2.doc.terrain["yard-1"]["3,3"].z === 2);
const raised3 = terrainOp(raised2.doc, 3, 3, { dz: 1 });
check("raise clamped at z2 is unchanged and free", raised3.ok && raised3.unchanged && raised3.doc.dust === raised2.doc.dust && raised3.doc.revision === raised2.doc.revision);
const lowered0 = terrainOp(freshDoc(), 3, 3, { dz: -1 });
check("lower at z0 is unchanged", lowered0.ok && lowered0.unchanged);
const poor = terrainOp(Object.assign(freshDoc(), { dust: 1 }), 3, 3, { dz: 1 });
check("terrain edit needs dust", !poor.ok && poor.code === "NEED_DUST");
const stale = applyBuild(freshDoc(), { op: "terrain", revision: 9, mapId: "yard-1", x: 3, y: 3, dz: 1 }, ctx());
check("terrain stale revision conflicts", !stale.ok && stale.code === "CONFLICT");
const forged = applyBuild(freshDoc(), { op: "terrain", revision: 0, mapId: "yard-1", x: 3, y: 3, dz: 1, dust: 999 }, ctx());
check("terrain forged dust refused", !forged.ok && forged.code === "UNTRUSTED");
const noMap = applyBuild(freshDoc(), { op: "terrain", revision: 0, mapId: "house-1", x: 1, y: 1, dz: 1 }, ctx());
check("terrain on unpacked map refused", !noMap.ok && noMap.code === "MAP");

// --- 压建筑 / 入口保护 / 困死 ---
const benchDoc = applyBuild(freshDoc(), { op: "place", revision: 0, itemId: "bench-wood", mapId: "yard-1", x: 2, y: 4, rot: 0 }, ctx());
check("bench placed for sunk tests", benchDoc.ok);
const sunk = terrainOp(benchDoc.doc, 2, 4, { dz: 1 });
check("terrain under placed furniture refused", !sunk.ok && sunk.code === "BUILDING_SUNK");
const sunkTemplate = terrainOp(freshDoc(), 0, 0, { dz: 1 });
check("terrain under template building refused", !sunkTemplate.ok && sunkTemplate.code === "BUILDING_SUNK");
const doorRaise = terrainOp(freshDoc(), 2, 3, { dz: 1 });
check("door cell height locked", !doorRaise.ok && doorRaise.code === "TERRAIN_TRAP");
const spawnRaise = terrainOp(freshDoc(), 1, 3, { dz: 1 });
check("spawn cell height locked", !spawnRaise.ok && spawnRaise.code === "TERRAIN_TRAP");
// 困死验证：关键点 (3,5) 的陆地邻格只有 (2,5) 与 (3,4)（(4,5) 是河）。
// 先升 (3,4) 到 z1 时 (3,5) 仍可经 (2,5) 到达；再升 (2,5) 会让 (3,5)
// 四周都是落差且无台阶连接 -> 不可达，必须以 TERRAIN_TRAP 拒绝且不扣费；
// 同一格改带台阶连接则放行。
let ring = freshDoc();
const ring1 = terrainOp(ring, 3, 4, { dz: 1 });
check("ring raise 1 ok", ring1.ok);
const trap = terrainOp(ring1.doc, 2, 5, { dz: 1 });
check("closing the ring traps the key point", !trap.ok && trap.code === "TERRAIN_TRAP");
check("trapped edit leaves doc untouched", ring1.doc.dust === 60 - TERRAIN_EDIT_COST && ring1.doc.terrain["yard-1"]["2,5"] == null);
const trapLink = terrainOp(ring1.doc, 2, 5, { set: { z: 1, link: "stairs" } });
check("same raise with stairs link is allowed", trapLink.ok && trapLink.doc.terrain["yard-1"]["2,5"].link === "stairs");
// 真正的困死：把 (3,5) 唯一平地邻格 (3,4) 已是 z2，再把 (3,5) 本身降低不可行（z0），
// 改为把关键点 (3,5) 抬到 z2：其邻格全是 z2 时它仍与邻格同层可达；
// 因此改测农田点：桥未建时 (8,3) 本不可达，编辑西岸不被拦（对比语义）。
const westRaise = terrainOp(freshDoc(), 0, 5, { dz: 1 });
check("west bank edit allowed while east bank unreached", westRaise.ok);

// --- 桥梁 ---
let bridgeBase = freshDoc();
const bridgeOnLand = applyBuild(bridgeBase, { op: "place", revision: 0, itemId: "bridge-wood", mapId: "yard-1", x: 0, y: 3, rot: 0 }, ctx());
check("bridge on land refused", !bridgeOnLand.ok && bridgeOnLand.code === "BRIDGE_SPAN");
check("failed bridge leaves doc untouched", bridgeBase.dust === 60 && bridgeBase.placed.length === 0);
const bridgeDangle = applyBuild(bridgeBase, { op: "place", revision: 0, itemId: "bridge-wood", mapId: "yard-1", x: 5, y: 2, rot: 0 }, ctx());
check("bridge with water end refused", !bridgeDangle.ok && bridgeDangle.code === "BRIDGE_SPAN");
const bridgeOk = applyBuild(bridgeBase, { op: "place", revision: 0, itemId: "bridge-wood", mapId: "yard-1", x: 4, y: 3, rot: 0 }, ctx());
check("bridge over river placed and charged", bridgeOk.ok && bridgeOk.doc.dust === 30 && bridgeOk.doc.placed.length === 1);
const effWithBridge = parseTerrain({ cols: 10, rows: 6, terrain: effectiveTerrainData(baseData, {}, bridgeOk.doc.placed, byId, "yard-1") });
check("bridge cells become deck", effWithBridge.cellAt(5, 3).link === "deck");
const crossing = findTerrainPath(effWithBridge, null, { x: 2, y: 3 }, { x: 8, y: 3 });
check("path crosses the bridge to the farm point", crossing.ok);
const bridgeRecycle = applyBuild(bridgeOk.doc, { op: "recycle", revision: bridgeOk.doc.revision, placedId: bridgeOk.doc.placed[0].id }, ctx());
check("recycling the only bridge refused (would strand farm)", !bridgeRecycle.ok && bridgeRecycle.code === "TERRAIN_TRAP");

// --- 台阶 ---
let stairBase = freshDoc();
const hill = terrainOp(stairBase, 3, 2, { dz: 1 });
check("hill raised for stairs", hill.ok);
const stairsFlat = applyBuild(hill.doc, { op: "place", revision: hill.doc.revision, itemId: "stairs-wood", mapId: "yard-1", x: 0, y: 5, rot: 0 }, ctx());
check("stairs on flat ground refused", !stairsFlat.ok && stairsFlat.code === "STAIRS_FLAT");
const stairsWater = applyBuild(hill.doc, { op: "place", revision: hill.doc.revision, itemId: "stairs-wood", mapId: "yard-1", x: 5, y: 3, rot: 0 }, ctx());
check("stairs in water refused", !stairsWater.ok);
const stairsOk = applyBuild(hill.doc, { op: "place", revision: hill.doc.revision, itemId: "stairs-wood", mapId: "yard-1", x: 3, y: 3, rot: 0 }, ctx());
check("stairs at height boundary placed", stairsOk.ok && stairsOk.doc.dust === 60 - TERRAIN_EDIT_COST - 10);
const effStairs = parseTerrain({ cols: 10, rows: 6, terrain: effectiveTerrainData(baseData, stairsOk.doc.terrain["yard-1"], stairsOk.doc.placed, byId, "yard-1") });
check("stairs cell gains stairs link", effStairs.cellAt(3, 3).link === "stairs" && effStairs.cellAt(3, 2).z === 1);
const climb = findTerrainPath(effStairs, null, { x: 3, y: 4 }, { x: 3, y: 2 });
check("path climbs via stairs", climb.ok);

// --- 家具不能移进水里 ---
let moveBase = applyBuild(freshDoc(), { op: "place", revision: 0, itemId: "bench-wood", mapId: "yard-1", x: 2, y: 4, rot: 0 }, ctx()).doc;
const moveWater = applyBuild(moveBase, { op: "move", revision: moveBase.revision, placedId: moveBase.placed[0].id, mapId: "yard-1", x: 5, y: 4, rot: 0 }, ctx());
check("move into water refused", !moveWater.ok && moveWater.code === "BLOCKED");
const placeWater = applyBuild(freshDoc(), { op: "place", revision: 0, itemId: "bench-wood", mapId: "yard-1", x: 5, y: 4, rot: 0 }, ctx());
check("place into water refused", !placeWater.ok && placeWater.code === "BLOCKED");

// --- 撤销逆 op（地形）：set 绝对恢复 ---
const undoRaise = applyBuild(raised.doc, { op: "terrain", revision: raised.doc.revision, mapId: "yard-1", x: 3, y: 3, set: { z: 0, link: "none" } }, ctx());
check("inverse terrain op restores flat", undoRaise.ok && !("3,3" in (undoRaise.doc.terrain["yard-1"] || {})));
const clearEdit = terrainOp(raised.doc, 3, 3, { set: { clear: true } });
check("clear removes the edit", clearEdit.ok && !("3,3" in (clearEdit.doc.terrain["yard-1"] || {})));

// --- 星尘日收入规则（收获/制作/打卡共用） ---
const T0 = Date.UTC(2026, 11, 7, 2, 0, 0); // 北京时间 2026-12-07 10:00
check("dust day key matches life dayKey", dustDayKey(T0) === dayKey(T0) && dustDayKey(Date.UTC(2026, 11, 7, 16, 30)) === dayKey(Date.UTC(2026, 11, 7, 16, 30)));
let award = applyDustAward(null, "harvest", T0);
check("harvest award +2", award.award === 2 && award.state.harvest === 2 && award.state.day === dustDayKey(T0));
let state = award.state;
let total = award.award;
for (let i = 0; i < 5; i += 1) {
  const nextAward = applyDustAward(state, "harvest", T0);
  state = nextAward.state;
  total += nextAward.award;
}
check("harvest daily cap is 10", total === 10 && state.harvest === 10);
let craftState = null;
let craftTotal = 0;
for (let i = 0; i < 7; i += 1) {
  const nextAward = applyDustAward(craftState, "craft", T0);
  craftState = nextAward.state;
  craftTotal += nextAward.award;
}
check("craft daily cap is 5", craftTotal === 5 && craftState.craft === 5);
const checkin1 = applyDustAward(null, "checkin", T0);
const checkin2 = applyDustAward(checkin1.state, "checkin", T0);
check("checkin award once per day", checkin1.award === 1 && checkin2.award === 0);
const T1 = T0 + 24 * 3600 * 1000;
const nextDay = applyDustAward(state, "harvest", T1);
check("counters reset on a new day", nextDay.award === 2 && nextDay.state.harvest === 2 && nextDay.state.day === dustDayKey(T1));

// --- farm 集成：收获/制作真的进账且不重复 ---
const farmCtx = {
  plots: [{ id: "plot1", kind: "soil", cost: {} }],
  crops: [{ id: "lettuce", name: "生菜", seedId: "seed-lettuce", plotKind: "soil", stages: [{ id: "sprout", label: "发芽", ms: 1000 }], yieldId: "crop-lettuce", yieldQty: 2, waterBonusMs: 0, memory: "", art: {} }],
  resources: [{ id: "seed-lettuce", name: "生菜种子", price: 4 }],
  recipes: [{ id: "plank", name: "木板", station: "workbench", inputs: { wood: 2 }, outputType: "resource", outputId: "material", outputQty: 1 }],
  gather: { cooldownMs: 5000, grants: { wood: 1 } },
  memoryId: "m1"
};
function farmDoc(dustDay) {
  return {
    revision: 0,
    dust: 60,
    stock: {},
    resources: { ready: 1, wood: 6 },
    farm: { gatherAt: 0, memories: [], plots: { plot1: { tilled: true, cropId: "lettuce", plantedAt: 1000, watered: false } } },
    dustDay: dustDay || { day: "", harvest: 0, craft: 0, checkin: 0 }
  };
}
const harvested = applyFarm(farmDoc(), { op: "harvest", revision: 0, plotId: "plot1" }, farmCtx, T0);
check("harvest pays 2 dust with a dust log line", harvested.ok && harvested.doc.dust === 62 && harvested.doc.dustDay.harvest === 2 && harvested.logs.some((line) => line.resourceId === "dust" && line.amount === 2 && line.kind === "gain"));
const cappedDoc = farmDoc({ day: dustDayKey(T0), harvest: 10, craft: 0, checkin: 0 });
const harvestedCapped = applyFarm(cappedDoc, { op: "harvest", revision: 0, plotId: "plot1" }, farmCtx, T0);
check("harvest at cap pays no dust but still yields crop", harvestedCapped.ok && harvestedCapped.doc.dust === 60 && harvestedCapped.doc.resources["crop-lettuce"] === 2);
const crafted = applyFarm(farmDoc(), { op: "craft", revision: 0, recipeId: "plank" }, farmCtx, T0);
check("craft pays 1 dust", crafted.ok && crafted.doc.dust === 61 && crafted.doc.dustDay.craft === 1);
const forgedFarm = applyFarm(farmDoc(), { op: "harvest", revision: 0, plotId: "plot1", dustDay: { day: "", harvest: 0, craft: 0, checkin: 0 } }, farmCtx, T0);
check("forged dustDay refused", !forgedFarm.ok && forgedFarm.code === "UNTRUSTED");
const forgedDust = applyFarm(farmDoc(), { op: "craft", revision: 0, recipeId: "plank", dust: 9999 }, farmCtx, T0);
check("forged dust refused", !forgedDust.ok && forgedDust.code === "UNTRUSTED");

if (failed) process.exitCode = 1;
else console.log("ALL BUILD TERRAIN PASSED");
