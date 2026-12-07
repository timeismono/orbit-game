import { asInteractable, createVisit, distanceTo, memorialLines, performAction, soilLines } from "../src/map-engine.mjs";

let failed = 0;
function check(name, cond, extra) {
  if (!cond) {
    failed += 1;
    console.error("FAIL", name, extra || "");
  } else console.log("PASS", name);
}
function item(partial) {
  return asInteractable(Object.assign({
    id: partial.id,
    layer: "interaction",
    name: partial.name,
    x: 0, y: 0, w: 1, h: 1,
    interact: partial.interact
  }, partial));
}
const bench = item({
  id: "int-bench",
  name: "长椅",
  interact: { type: "bench", spot: { x: 8, y: 8 }, distance: 0.8, actions: ["sit", "stand"], capacity: 1, visual: "vis-bench", state: { occupiedBy: null } }
});
const mail = item({
  id: "int-mail",
  name: "邮箱",
  interact: { type: "mailbox", spot: { x: 5, y: 4 }, actions: ["receive", "send"], state: {} }
});
const lamp = item({
  id: "int-lamp",
  name: "路灯",
  interact: { type: "lamp", spot: { x: 10, y: 4 }, actions: ["lamp"], state: { on: false } }
});
const tree = item({
  id: "int-tree",
  name: "纪念树",
  interact: { type: "tree", spot: { x: 5, y: 7 }, actions: ["memorial", "checkin"], state: {} }
});
const farm = item({
  id: "int-farm",
  name: "庭院农田",
  interact: { type: "farm", spot: { x: 2, y: 5 }, actions: ["soil", "plant"], state: { plots: [{ name: "第一块", soil: "松过的土", crop: null }] } }
});
const actor = { id: "slot-a", x: 8, y: 8, w: 1, h: 1 };
const near = { actorId: "slot-a", relation: { state: "guest" }, distance: 0, holdingId: "" };

check("normalized spot", bench.spot.x === 8 && bench.capacity === 1 && bench.visual === "vis-bench");
check("standing on the spot", distanceTo(actor, bench) < 0.01);
const sat = performAction(bench, "sit", near);
check("sit", sat.ok && sat.pose === "sit" && sat.holdingId === "int-bench" && sat.nextState.occupiedBy === "slot-a");
bench.state = sat.nextState;
const taken = performAction(bench, "sit", { actorId: "slot-b", relation: "bound", distance: 0, holdingId: "" });
check("occupied", taken.ok === false && taken.code === "OCCUPIED" && bench.state.occupiedBy === "slot-a");
const stood = performAction(bench, "stand", { actorId: "slot-a", relation: "guest", distance: 0, holdingId: "int-bench" });
check("stand", stood.ok && stood.nextState.occupiedBy == null && stood.holdingId === "");
const far = performAction(mail, "send", { actorId: "slot-a", relation: "bound", distance: 3, holdingId: "" });
check("too far", far.ok === false && far.code === "FAR");
const pending = performAction(mail, "send", { actorId: "slot-a", relation: "bound", distance: 0, holdingId: "" });
check("mail opens the record", pending.ok === true && pending.mode === "life" && pending.place === "letters" && !pending.message.includes("已寄出"));
const guestMail = performAction(mail, "send", near);
check("guest mail waits for a match", guestMail.ok === false && guestMail.code === "DENY" && !guestMail.message.includes("已寄出"));
const before = JSON.stringify(lamp.state);
const toggled = performAction(lamp, "lamp", near);
check("lamp toggles", toggled.ok && toggled.nextState.on === true && toggled.message.includes("没有写入共享空间"));
check("lamp state object unchanged until applied", JSON.stringify(lamp.state) === before);
const checkin = performAction(tree, "checkin", { actorId: "slot-a", relation: "bound", distance: 0, holdingId: "" });
check("checkin opens the park", checkin.ok === true && checkin.mode === "life" && checkin.place === "field" && !String(checkin.message).includes("已打卡"));
const memory = memorialLines({ state: "bound", home: { name: "屋前", days: 12, daysLabel: "相爱天数" }, activity: { text: "更新了空间设置" } });
check("real memorial", memory[0].includes("屋前") && memory[0].includes("12") && memory[1] === "更新了空间设置");
check("guest memorial", memorialLines({ state: "guest" }).some((line) => line.includes("还没有登录")));
check("empty soil", soilLines(farm.state).some((line) => line.includes("空着")) && soilLines(farm.state).some((line) => line.includes("苗长在两个人自己的田里")));
const plant = performAction(farm, "plant", near);
check("plant opens the shared field", plant.ok === true && plant.mode === "farm" && !plant.message.includes("已种下") && JSON.stringify(farm.state).includes("null"));

const visit = createVisit([
  { id: "int-bench", layer: "interaction", name: "长椅", x: 8, y: 8, w: 1, h: 1, interact: { type: "bench", spot: { x: 8, y: 8 }, distance: 0.8, actions: ["sit", "stand"], state: { occupiedBy: null } } },
  { id: "int-mail", layer: "interaction", name: "邮箱", x: 5, y: 3, w: 1, h: 1, interact: { type: "mailbox", spot: { x: 5, y: 4 }, actions: ["send"], state: {} } }
]);
const mover = { id: "slot-a", x: 3, y: 5, w: 1, h: 1 };
check("approach", visit.approach("int-bench").ok === true && visit.snapshot().phase === "approach");
visit.arrive(mover);
check("not yet arrived", visit.snapshot().phase === "idle");
mover.x = 8;
mover.y = 8;
visit.approach("int-bench");
const arrived = visit.arrive(mover);
check("arrived", arrived.ok && visit.snapshot().phase === "ready");
const acted = visit.act("sit", mover, { state: "guest" });
check("visit sit", acted.ok && visit.snapshot().holdingId === "int-bench");
const clash = visit.approach("int-mail");
check("cannot leave the seat", clash.code === "CONFLICT" && visit.snapshot().holdingId === "int-bench");
visit.cancel();
check("cancel releases", visit.snapshot().holdingId === "" && visit.snapshot().phase === "idle");

if (failed) process.exitCode = 1;
else console.log("ALL INTERACT PASSED");
