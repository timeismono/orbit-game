import { applyFarm, growthOf } from "../src/farm-rules.mjs";

let failed = 0;
function check(name, cond) {
  if (!cond) {
    failed += 1;
    console.error("FAIL", name);
  } else console.log("PASS", name);
}
const plots = [
  { id: "plot1", kind: "soil", cost: {} },
  { id: "plot3", kind: "soil", cost: { wood: 1 } },
  { id: "plottree", kind: "tree", cost: { wood: 1, stone: 1 } }
];
const crops = [
  { id: "lettuce", name: "生菜", seedId: "seed-lettuce", plotKind: "soil", stages: [{ id: "sprout", label: "发芽", ms: 1000 }, { id: "grow", label: "长叶", ms: 1000 }], yieldId: "crop-lettuce", yieldQty: 2, waterBonusMs: 500, memory: "第一次一起收起了生菜", art: {} },
  { id: "plum", name: "青梅", seedId: "seed-tree", plotKind: "tree", stages: [{ id: "sprout", label: "树苗", ms: 1000 }], yieldId: "fruit-plum", yieldQty: 2, waterBonusMs: 0, memory: "果树结了第一批青梅", art: {} }
];
const resources = [
  { id: "seed-lettuce", name: "生菜种子", price: 4 },
  { id: "seed-tree", name: "青梅树苗", price: 16 }
];
const recipes = [
  { id: "plank", name: "木板", station: "workbench", inputs: { wood: 2 }, outputType: "resource", outputId: "material", outputQty: 1 },
  { id: "craft-chair", name: "木椅", station: "workbench", inputs: { material: 2 }, outputType: "stock", outputId: "chair-wood", outputQty: 1 }
];
const gather = { cooldownMs: 5000, grants: { wood: 1, stone: 1 } };
function fresh() {
  return {
    revision: 3,
    dust: 60,
    stock: {},
    resources: { ready: 1, wood: 6, stone: 4, "seed-lettuce": 2 },
    farm: {
      gatherAt: 0,
      memories: [],
      plots: {
        plot1: { tilled: true, cropId: "", plantedAt: 0, watered: false },
        plot3: { tilled: false, cropId: "", plantedAt: 0, watered: false },
        plottree: { tilled: false, cropId: "", plantedAt: 0, watered: false }
      }
    }
  };
}
const ctx = { plots, crops, resources, recipes, gather, memoryId: "m1" };

const start = fresh();
const before = JSON.stringify(start);
const planted = applyFarm(start, { op: "plant", revision: 3, plotId: "plot1", cropId: "lettuce" }, ctx, 10000);
check("plant spends one seed", planted.ok && planted.doc.resources["seed-lettuce"] === 1 && planted.doc.farm.plots.plot1.cropId === "lettuce" && planted.doc.farm.plots.plot1.plantedAt === 10000);
check("plant leaves the original document", JSON.stringify(start) === before);
const early = applyFarm(planted.doc, { op: "harvest", revision: planted.doc.revision, plotId: "plot1" }, ctx, 10000 + 1500);
check("early harvest gives nothing", early.ok === false && early.code === "EARLY" && planted.doc.resources["crop-lettuce"] == null);
const watered = applyFarm(planted.doc, { op: "water", revision: planted.doc.revision, plotId: "plot1" }, ctx, 10000);
check("water once", watered.ok && watered.doc.farm.plots.plot1.watered === true && watered.doc.revision === planted.doc.revision + 1);
const again = applyFarm(watered.doc, { op: "water", revision: watered.doc.revision, plotId: "plot1" }, ctx, 11000);
check("water does not repeat", again.ok && again.unchanged && again.doc.revision === watered.doc.revision);
const growing = growthOf(crops[0], { cropId: "lettuce", plantedAt: 1000, watered: false }, 2500);
const sped = growthOf(crops[0], { cropId: "lettuce", plantedAt: 1000, watered: true }, 2500);
check("water shortens growth", growing.ready === false && sped.ready === true);
const ripe = applyFarm(watered.doc, { op: "harvest", revision: watered.doc.revision, plotId: "plot1" }, ctx, 10000 + 2000);
check("ripe harvest grants once", ripe.ok && ripe.doc.resources["crop-lettuce"] === 2 && ripe.doc.farm.plots.plot1.cropId === "" && ripe.milestone === true);
const second = applyFarm(ripe.doc, { op: "harvest", revision: ripe.doc.revision, plotId: "plot1" }, ctx, 10000 + 2000);
check("empty plot cannot be harvested again", second.ok === false && second.code === "MISSING" && ripe.doc.resources["crop-lettuce"] === 2);
const old = applyFarm(watered.doc, { op: "harvest", revision: watered.doc.revision, plotId: "plot1" }, ctx, 10000 + 2000);
check("same revision is not a second grant in the saved document", old.ok && old.doc.resources["crop-lettuce"] === 2);
const stale = applyFarm(ripe.doc, { op: "harvest", revision: watered.doc.revision, plotId: "plot1" }, ctx, 10000 + 9000);
check("stale revision conflicts", stale.ok === false && stale.code === "CONFLICT");
const late = growthOf(crops[0], { cropId: "lettuce", plantedAt: 1, watered: false }, 100000000);
check("old plants stay ready", late.ready === true && late.stage === "ready");
const forged = applyFarm(fresh(), { op: "plant", revision: 3, plotId: "plot1", cropId: "lettuce", qty: 9, coupleId: "other" }, ctx, 10000);
check("forged quantity refused", forged.ok === false && forged.code === "UNTRUSTED" && fresh().resources["seed-lettuce"] === 2);
const bought = applyFarm(fresh(), { op: "buy", revision: 3, resourceId: "seed-tree", cost: 0 }, ctx, 10000);
check("forged price refused", bought.code === "UNTRUSTED");
const paid = applyFarm(fresh(), { op: "buy", revision: 3, resourceId: "seed-tree" }, ctx, 10000);
check("buy spends the catalog price once", paid.ok && paid.doc.dust === 44 && paid.doc.resources["seed-tree"] === 1);
const tree = applyFarm(fresh(), { op: "plant", revision: 3, plotId: "plot1", cropId: "plum" }, ctx, 10000);
check("tree stays off the vegetable plot", tree.code === "KIND");
const opened = applyFarm(fresh(), { op: "reclaim", revision: 3, plotId: "plot3" }, ctx, 10000);
const openedAgain = applyFarm(opened.doc, { op: "reclaim", revision: opened.doc.revision, plotId: "plot3" }, ctx, 10000);
check("reclaim spends wood once", opened.ok && opened.doc.resources.wood === 5 && openedAgain.unchanged && openedAgain.doc.resources.wood === 5);
const made = applyFarm(fresh(), { op: "craft", revision: 3, recipeId: "plank" }, ctx, 10000);
check("craft consumes inputs", made.ok && made.doc.resources.wood === 4 && made.doc.resources.material === 1);
const chairDoc = {
  revision: made.doc.revision,
  dust: made.doc.dust,
  stock: {},
  resources: Object.assign({}, made.doc.resources, { material: 2 }),
  farm: made.doc.farm
};
const chair = applyFarm(chairDoc, { op: "craft", revision: chairDoc.revision, recipeId: "craft-chair" }, ctx, 10000);
check("craft can fill the warehouse", chair.ok && chair.doc.stock["chair-wood"] === 1 && chair.doc.resources.material == null);
const picked = applyFarm(fresh(), { op: "gather", revision: 3 }, ctx, 10000);
const soon = applyFarm(picked.doc, { op: "gather", revision: picked.doc.revision }, ctx, 12000);
const later = applyFarm(picked.doc, { op: "gather", revision: picked.doc.revision }, ctx, 16000);
check("gather waits", picked.ok && picked.doc.resources.wood === 7 && soon.unchanged && soon.doc.resources.wood === 7 && later.ok && later.doc.resources.wood === 8);

if (failed) {
  console.error("PROBLEMS", failed);
  process.exitCode = 1;
} else console.log("ALL FARM RULES PASSED");
