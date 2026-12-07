import { applyPet, clipBook, comfortOf, momentOf } from "../src/pet-rules.mjs";

let failed = 0;
function check(name, cond) {
  if (!cond) {
    failed += 1;
    console.error("FAIL", name);
  } else console.log("PASS", name);
}
function blank(extra) {
  return Object.assign({
    revision: 0,
    name: "蓝铃",
    bornAt: 1,
    bond: 0,
    fullness: 80,
    pose: "idle",
    poseAt: 0,
    poseUntil: 0,
    facing: "s",
    followId: "",
    heldBy: "",
    outfitId: "outfit-plain",
    toyId: "toy-none",
    nestId: "nest-plain",
    cooldowns: {},
    memories: [{ id: "born", kind: "arrive", title: "蓝铃来到了庭院", at: 1 }],
    updatedAt: 1
  }, extra || {});
}
const stages = [
  { id: "meet", name: "新朋友", minBond: 0, line: "", memory: "" },
  { id: "known", name: "认得你们", minBond: 3, line: "", memory: "蓝铃开始认得你们了" }
];
const actions = [
  { id: "pet", bond: 1, fullness: 0, pose: "pet", poseMs: 4200, cooldownMs: 480000 },
  { id: "feed", bond: 1, fullness: 92, pose: "eat", poseMs: 5200, cooldownMs: 1200000 },
  { id: "photo", bond: 1, fullness: 0, pose: "pet", poseMs: 5000, cooldownMs: 1800000 },
  { id: "hold", bond: 0, fullness: 0, pose: "hold", poseMs: 120000, cooldownMs: 2000 },
  { id: "drop", bond: 0, fullness: 0, pose: "idle", poseMs: 1200, cooldownMs: 1000 },
  { id: "call", bond: 0, fullness: 0, pose: "walk", poseMs: 1800, cooldownMs: 2000 }
];
const styles = [
  { id: "outfit-plain", kind: "outfit", minBond: 0 },
  { id: "outfit-flower", kind: "outfit", minBond: 4 }
];
const routes = [
  { from: { x: 13, y: 8 }, to: { x: 8, y: 8 }, facing: "w" },
  { from: { x: 8, y: 8 }, to: { x: 4, y: 8 }, facing: "w" }
];
function ctx(actorId) {
  return { actorId, actions, stages, styles, bondCap: 40, memoryId: "m1" };
}

const book = clipBook();
check("atlas index", book.count === 100 && book.clips["idle-s"].join() === "0,1,2,3" && book.clips["idle-e"].join() === "4,5,6,7" && book.clips["walk-s"][0] === 16);

const firstMoment = momentOf(blank(), 0, routes);
const againMoment = momentOf(blank(), 0, routes);
check("moment is deterministic", JSON.stringify(firstMoment) === JSON.stringify(againMoment) && firstMoment.mode === "wander");
check("wash stays put", momentOf(blank(), 24000, routes).mode === "wash" && momentOf(blank(), 24000, routes).from.x === momentOf(blank(), 24000, routes).to.x);
check("sleep uses home", momentOf(blank(), 48000, routes).mode === "sleep" && momentOf(blank(), 48000, routes).from.x === 13);
const held = momentOf(blank({ heldBy: "a", pose: "hold", poseAt: 1000, poseUntil: 5000 }), 2000, routes);
check("hold overrides", held.mode === "hold" && held.pose === "hold");
const released = momentOf(blank({ heldBy: "a", pose: "hold", poseAt: 1000, poseUntil: 1500 }), 2000, routes);
check("expired hold returns to the yard", released.mode !== "hold" && released.mode !== "dead");

check("comfort stays at the stored value", comfortOf(20, 0, 0, 78) === 20);
check("comfort eases toward cozy", comfortOf(20, 0, 10 * 3600000, 78) >= 70 && comfortOf(92, 0, 10 * 3600000, 78) <= 85 && comfortOf(92, 0, 10 * 3600000, 78) > 0);

const petted = applyPet(blank(), { op: "pet", revision: 0 }, ctx("a"), 10000);
check("pet grants one bond", petted.ok && petted.doc.bond === 1 && petted.doc.revision === 1 && !petted.unchanged);
const cooled = applyPet(petted.doc, { op: "pet", revision: 1 }, ctx("a"), 11000);
check("cooldown keeps the bond", cooled.ok && cooled.unchanged && cooled.doc.bond === 1 && cooled.echo && cooled.echo.pose === "pet");
const later = applyPet(petted.doc, { op: "pet", revision: 1 }, ctx("a"), 10000 + 500000);
check("cooldown can pass", later.ok && later.doc.bond === 2);
check("stale revision conflicts", applyPet(petted.doc, { op: "pet", revision: 0 }, ctx("a"), 10000 + 500000).code === "CONFLICT");
const forged = applyPet(blank(), { op: "pet", revision: 0, bond: 30, coupleId: "other" }, ctx("a"), 10000);
check("forged bond is refused", forged.code === "UNTRUSTED" && forged.doc == null);

const shot = applyPet(blank(), { op: "photo", revision: 0 }, ctx("a"), 10000);
const shotAgain = applyPet(shot.doc, { op: "photo", revision: shot.doc.revision }, ctx("a"), 11000);
check("photo is remembered once", shot.ok && shot.doc.memories.some((item) => item.title.includes("合影")) && shotAgain.unchanged && shotAgain.doc.memories.length === shot.doc.memories.length);

const busy = applyPet(blank({ heldBy: "b", poseUntil: 20000 }), { op: "hold", revision: 0 }, ctx("a"), 10000);
const took = applyPet(blank({ heldBy: "b", poseUntil: 1000 }), { op: "hold", revision: 0 }, ctx("a"), 10000);
check("someone else is holding", busy.code === "BUSY" && took.ok && took.doc.heldBy === "a");

const flower = applyPet(blank(), { op: "style", revision: 0, styleId: "outfit-flower" }, ctx("a"), 10000);
check("outfit waits for companionship", flower.code === "LATER");
check("no death state", !JSON.stringify([firstMoment, released, petted, cooled, shot]).includes("dead"));

if (failed) {
  console.error("PROBLEMS", failed);
  process.exitCode = 1;
} else console.log("ALL PET RULES PASSED");
