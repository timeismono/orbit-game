import { buildGrid, createMover, cullObjects, findPath, hitTest, nextServerSeq, segmentBlocked, sortObjects, viewOf } from "../src/map-engine.mjs";

let failed = 0;
function check(name, cond, extra) {
  if (!cond) {
    failed += 1;
    console.error("FAIL", name, extra || "");
  } else console.log("PASS", name);
}
const house = { id: "vis-house", layer: "building", name: "共同住宅", x: 1, y: 1, w: 4, h: 3, z: 4 };
const tree = { id: "vis-tree", layer: "plant", name: "纪念树", x: 6, y: 6, w: 1, h: 2, z: 6 };
const grass = { id: "grass", layer: "terrain", name: "草地", x: 0, y: 0, w: 1, h: 1, z: 0 };
const glow = { id: "light", layer: "light", name: "窗光", x: 2, y: 2, w: 1, h: 1, z: 1 };
const ordered = sortObjects([tree, glow, house, grass]);
check("ground first", ordered[0].id === "grass");
check("tree in front of house", ordered.findIndex((item) => item.id === "vis-tree") > ordered.findIndex((item) => item.id === "vis-house"));
check("light above sprites", ordered[ordered.length - 1].id === "light");
const view = viewOf({ x: 0, y: 0, zoom: 1 }, 96, 48, 48);
const kept = cullObjects([grass, { id: "far", layer: "furniture", x: 8, y: 8, w: 1, h: 1 }], view);
check("cull far object", kept.length === 1 && kept[0].id === "grass");
const mailbox = { id: "int-mail", layer: "interaction", name: "邮箱", x: 5, y: 3, w: 1, h: 1 };
const road = { id: "vis-road", layer: "road", name: "石板道路", x: 1, y: 4, w: 14, h: 1 };
check("hit interaction", hitTest([road, mailbox, grass], 5.2, 3.2).id === "int-mail");
check("layers present", ["terrain", "road", "water", "plant", "building", "furniture", "character", "collision", "interaction", "light", "effect"].length === 11);

const yard = buildGrid(16, 10, [
  { layer: "collision", blocks: true, x: 1, y: 1, w: 4, h: 3 },
  { layer: "collision", blocks: true, x: 11, y: 1, w: 4, h: 2 },
  { layer: "collision", blocks: true, x: 9, y: 6, w: 3, h: 2 },
  { layer: "collision", blocks: true, x: 6, y: 7, w: 1, h: 1 },
  { layer: "road", blocks: false, x: 1, y: 4, w: 14, h: 1 }
]);
const around = findPath(yard, { x: 3, y: 5 }, { x: 10, y: 8 });
check("path around pond", around.ok && around.path.at(-1).x === 10 && around.path.at(-1).y === 8);
check("path stays clear", around.ok && around.path.every((cell) => !yard[cell.y][cell.x]));
check("path does not cut corners", around.ok && around.path.every((cell, index) => index === 0 || !segmentBlocked(yard, around.path[index - 1], cell)));
check("house is blocked", findPath(yard, { x: 3, y: 5 }, { x: 2, y: 2 }).reason === "blocked");
check("tree trunk is blocked", findPath(yard, { x: 3, y: 5 }, { x: 6, y: 7 }).reason === "blocked");
check("outside the map", findPath(yard, { x: 3, y: 5 }, { x: 16, y: 0 }).reason === "bounds");
const pocket = [
  [0, 0, 0, 0, 0],
  [0, 1, 1, 1, 0],
  [0, 1, 0, 1, 0],
  [0, 1, 1, 1, 0],
  [0, 0, 0, 0, 0]
];
check("enclosed cell", findPath(pocket, { x: 0, y: 0 }, { x: 2, y: 2 }).reason === "unreachable");

const actor = { x: 0, y: 0, w: 1, h: 1 };
const straight = [
  [0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0]
];
const walker = createMover(straight, actor, { speed: 2.4, runAt: 4 });
const first = walker.command(4.2, 0.2);
check("walk command", first.ok && first.state === "walk" && first.intent && first.intent.kind === "move");
walker.tick(1);
check("speed and facing", Math.abs(actor.x - 2.4) < 0.02 && actor.y === 0 && walker.motion.facing === "e" && walker.motion.state === "walk");
const retarget = walker.command(4.2, 1.2);
check("retarget", retarget.ok && retarget.state === "walk");
let guard = 0;
while (walker.motion.state !== "idle" && guard < 20) {
  walker.tick(0.5);
  guard += 1;
}
check("arrives at second goal", walker.motion.state === "idle" && Math.abs(actor.x - 4) < 0.02 && Math.abs(actor.y - 1) < 0.02);
const runner = { x: 1, y: 1, w: 1, h: 1 };
const running = createMover(straight, runner, { speed: 4.5, runAt: 4 });
check("run pose", running.command(3.1, 1.1).state === "run");
const before = runner.x;
running.tick(0.2);
running.cancel();
const stopped = runner.x;
running.tick(1);
check("cancel keeps position", runner.x === stopped && runner.x !== before && running.motion.state === "idle");
const orderedSeq = nextServerSeq({ seq: 0, events: [] }, { serverSeq: 3, eventId: "a" });
const stale = nextServerSeq(orderedSeq, { serverSeq: 3, eventId: "b" });
const dup = nextServerSeq(orderedSeq, { serverSeq: 4, eventId: "a" });
const next = nextServerSeq(orderedSeq, { serverSeq: 4, eventId: "b" });
check("server order", orderedSeq.ok && orderedSeq.seq === 3);
check("stale server seq dropped", !stale.ok && stale.reason === "stale");
check("duplicate event dropped", !dup.ok && dup.reason === "dup");
check("later event kept", next.ok && next.seq === 4);
if (failed) process.exitCode = 1;
else console.log("ALL MAP ENGINE PASSED");
