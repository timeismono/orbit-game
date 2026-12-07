import { applyBuild, placementIssue, rotatedSize, starterDoc } from "../src/build-rules.mjs";
import { placementIssue as shownIssue, rotatedSize as shownSize } from "../src/map-engine.mjs";

let failed = 0;
function check(name, cond) {
  if (!cond) {
    failed += 1;
    console.error("FAIL", name);
  } else console.log("PASS", name);
}

const road = { id: "road-stone", name: "石板路", maps: ["yard-1"], w: 1, h: 1, rotations: [0, 90, 180, 270], blocks: false, cost: 4, unlockStage: 0 };
const bench = { id: "bench-wood", name: "木长椅", maps: ["yard-1"], w: 2, h: 1, rotations: [0, 90, 180, 270], blocks: true, cost: 14, unlockStage: 0 };
const bed = { id: "bed-soft", name: "双人床", maps: ["house-1"], w: 2, h: 2, rotations: [0, 90], blocks: true, cost: 20, unlockStage: 0 };
const items = [road, bench, bed];
const stages = [
  { id: 0, name: "初始小屋", cost: 0, placeLimit: 16, status: "open" },
  { id: 1, name: "花园住宅", cost: 200, placeLimit: 28, status: "open" },
  { id: 2, name: "双人别苑", cost: 600, placeLimit: 40, status: "planned" }
];
const surfaces = [
  { id: "floor-wood", kind: "floor", name: "原木地板", cost: 0, unlockStage: 0 },
  { id: "floor-brick", kind: "floor", name: "青砖地板", cost: 10, unlockStage: 0 }
];
const ctx = {
  items,
  surfaces,
  stages,
  maps: { "yard-1": { cols: 16, rows: 10 }, "house-1": { cols: 8, rows: 6 } },
  blockers: { "yard-1": [{ x: 1, y: 1, w: 4, h: 3 }], "house-1": [{ x: 0, y: 0, w: 8, h: 1 }] },
  id: "p-1"
};
const yard = { item: road, mapId: "yard-1", x: 4, y: 8, rot: 0, maps: ctx.maps, blockers: ctx.blockers["yard-1"], placed: [], catalogById: new Map(items.map((item) => [item.id, item])) };

check("square rotation keeps size", rotatedSize(road, 90).w === 1 && rotatedSize(bench, 90).w === 1 && rotatedSize(bench, 90).h === 2);
check("open cell", placementIssue(yard) === "");
check("blocked by house", placementIssue(Object.assign({}, yard, { x: 2, y: 2 })) === "这里有东西挡着。");
check("outside range", placementIssue(Object.assign({}, yard, { x: 16, y: 8 })) === "已经到可放置范围外面了。");
check("bed stays indoors", placementIssue(Object.assign({}, yard, { item: bed })) === "这件东西不能放在这张场景。");

let doc = starterDoc();
const placed = applyBuild(doc, { op: "place", revision: 0, itemId: "road-stone", mapId: "yard-1", x: 4, y: 8, rot: 0 }, ctx);
check("pay from dust", placed.ok && placed.doc.dust === 56 && placed.doc.placed.length === 1 && placed.doc.revision === 1);
const overlap = applyBuild(placed.doc, { op: "place", revision: 1, itemId: "bench-wood", mapId: "yard-1", x: 4, y: 8, rot: 0 }, Object.assign({}, ctx, { id: "p-2" }));
check("overlap rejected", !overlap.ok && overlap.code === "BLOCKED" && overlap.doc == null);
const recycled = applyBuild(placed.doc, { op: "recycle", revision: 1, placedId: "p-1" }, ctx);
check("recycle returns stock without dust", recycled.ok && recycled.doc.dust === 56 && recycled.doc.stock["road-stone"] === 1 && recycled.doc.placed.length === 0);
const reused = applyBuild(recycled.doc, { op: "place", revision: 2, itemId: "road-stone", mapId: "yard-1", x: 5, y: 8, rot: 90 }, Object.assign({}, ctx, { id: "p-3" }));
check("stock is not charged again", reused.ok && reused.doc.dust === 56 && !reused.doc.stock["road-stone"] && reused.doc.placed[0].rot === 90);
const stale = applyBuild(reused.doc, { op: "place", revision: 2, itemId: "bench-wood", mapId: "yard-1", x: 8, y: 8, rot: 0 }, ctx);
check("old revision conflicts", !stale.ok && stale.code === "CONFLICT");
const forged = applyBuild(doc, { op: "place", revision: 0, itemId: "road-stone", mapId: "yard-1", x: 4, y: 8, rot: 0, cost: 0, coupleId: "other" }, ctx);
check("client cost is refused", !forged.ok && forged.code === "UNTRUSTED");
const poor = applyBuild(Object.assign(starterDoc(), { dust: 10 }), { op: "expand", revision: 0 }, ctx);
check("expansion needs real dust", !poor.ok && poor.code === "NEED_DUST");
const rich = applyBuild(Object.assign(starterDoc(), { dust: 260 }), { op: "expand", revision: 0 }, ctx);
check("reachable expansion", rich.ok && rich.doc.stage === 1 && rich.doc.dust === 60);
const later = applyBuild(rich.doc, { op: "expand", revision: rich.doc.revision }, ctx);
check("future stage stays closed", !later.ok && later.code === "PLANNED");
const floor = applyBuild(placed.doc, { op: "surface", revision: 1, surfaceId: "floor-brick" }, ctx);
check("floor change is charged once", floor.ok && floor.doc.floorId === "floor-brick" && floor.doc.dust === 46);
const same = applyBuild(floor.doc, { op: "surface", revision: floor.doc.revision, surfaceId: "floor-brick" }, ctx);
check("same floor is unchanged", same.ok && same.unchanged && same.doc.dust === 46 && same.doc.revision === floor.doc.revision);
check("preview uses the same rotation", shownSize(bench, 90).w === rotatedSize(bench, 90).w && shownSize(bench, 90).h === rotatedSize(bench, 90).h);
check("preview uses the same collision", shownIssue(yard) === placementIssue(yard) && shownIssue(Object.assign({}, yard, { x: 2, y: 2 })) === placementIssue(Object.assign({}, yard, { x: 2, y: 2 })));

if (failed) process.exitCode = 1;
else console.log("ALL BUILD RULES PASSED");
