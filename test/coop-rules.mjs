import { applyCoop } from "../src/coop-rules.mjs";

let failed = 0;
function check(name, cond) {
  if (!cond) {
    failed += 1;
    console.error("FAIL", name);
  } else console.log("PASS", name);
}
function action(extra) {
  return Object.assign({
    needsConfirm: true,
    durationMs: 0,
    inviteMs: 45000,
    mapId: "",
    x0: -1,
    y0: -1,
    x1: -1,
    y1: -1,
    face0: "s",
    face1: "s",
    memory: "",
    summary: ""
  }, extra);
}
const actions = [
  action({ id: "hold", name: "牵手", kind: "pair", pose: "hand", memory: "牵着手站了一会儿" }),
  action({ id: "hug", name: "拥抱", kind: "pair", pose: "hug", durationMs: 12000, memory: "拥抱了一下" }),
  action({ id: "wave", name: "挥手", kind: "solo", pose: "wave", needsConfirm: false }),
  action({ id: "follow", name: "跟随", kind: "follow", pose: "idle", memory: "跟着走了一段" }),
  action({ id: "sit", name: "共同坐下", kind: "pair", pose: "sit", mapId: "yard-1", x0: 8, y0: 8, x1: 9, y1: 8, face0: "s", face1: "s", memory: "一起在长椅上坐下" }),
  action({ id: "photo", name: "双人合影", kind: "photo", pose: "photo", durationMs: 60000, memory: "保存了一张庭院合影" }),
  action({ id: "gift", name: "赠送礼物", kind: "gift", pose: "idle" }),
  action({ id: "sunset", name: "共同看日落", kind: "pair", pose: "idle", durationMs: 12000, mapId: "yard-1", x0: 2, y0: 5, x1: 3, y1: 5, face0: "w", face1: "w", memory: "一起看了一会儿西边的天" }),
  action({ id: "tree", name: "共同种树", kind: "later", summary: "完整过程还没有开放" })
];
const gifts = [
  { id: "gift-wood", name: "一截木枝", resourceId: "wood", qty: 1, memory: "把一截木枝递到了对方面前" },
  { id: "gift-note", name: "一句今晚见", resourceId: "", qty: 0, memory: "留下一句今晚见" }
];
function grid(cols, rows, cells) {
  const blocked = Array.from({ length: rows }, () => Array(cols).fill(false));
  for (const cell of cells) blocked[cell[1]][cell[0]] = true;
  return blocked;
}
function ctx(extra) {
  return Object.assign({
    actorId: "person-a",
    partnerId: "person-b",
    partnerOnline: true,
    actions,
    gifts,
    resources: { wood: 2 },
    origin: { mapId: "yard-1", x: 3, y: 5 },
    blocked: grid(16, 10, []),
    map: { id: "yard-1", cols: 16, rows: 10 },
    memoryId: "co_rule"
  }, extra);
}
function blank() {
  return { revision: 0, session: null };
}
function invite(id, extra, giftId) {
  const op = { op: "invite", actionId: id, revision: extra && extra.revision || 0 };
  if (giftId) op.giftId = giftId;
  return applyCoop(blank(), op, ctx(extra), 5000);
}

const offline = invite("hug", { partnerOnline: false });
check("offline pair is refused", !offline.ok && offline.code === "OFFLINE" && !offline.doc && !offline.pose);
const later = invite("tree");
check("later activity does not start", !later.ok && later.code === "LATER" && !later.doc);

const asked = invite("hug");
const selfAccept = applyCoop(asked.doc, { op: "accept", revision: asked.doc.revision }, ctx({ actorId: "person-a" }), 6000);
check("initiator cannot accept", !selfAccept.ok && selfAccept.code === "DENY" && asked.doc.session.phase === "invite");
const agreed = applyCoop(asked.doc, { op: "accept", revision: asked.doc.revision }, ctx({ actorId: "person-b", partnerId: "person-a" }), 6000);
check("accept puts them on different cells", agreed.ok && agreed.doc.session.phase === "active" && (agreed.doc.session.a.x !== agreed.doc.session.b.x || agreed.doc.session.a.y !== agreed.doc.session.b.y));

const declined = invite("hold");
const rejected = applyCoop(declined.doc, { op: "reject", revision: declined.doc.revision }, ctx({ actorId: "person-b", partnerId: "person-a" }), 7000);
check("reject clears the invite", rejected.ok && !rejected.doc.session);
const endedByA = applyCoop(agreed.doc, { op: "end", revision: agreed.doc.revision }, ctx({ actorId: "person-a" }), 8000);
const endedByB = applyCoop(agreed.doc, { op: "end", revision: agreed.doc.revision }, ctx({ actorId: "person-b", partnerId: "person-a" }), 8000);
check("either person can end", endedByA.ok && !endedByA.doc.session && endedByA.milestone === "拥抱了一下" && endedByB.ok && !endedByB.doc.session);

const staleInvite = {
  revision: 4,
  session: { id: "old", actionId: "hug", phase: "invite", by: "person-a", giftId: "", createdAt: 1000, startedAt: 0, endsAt: 0, inviteMs: 45000, mapId: "yard-1", a: null, b: null }
};
const replaced = applyCoop(staleInvite, { op: "invite", actionId: "hold", revision: 4 }, ctx(), 1000 + 45000 + 5);
check("expired invite can be replaced", replaced.ok && replaced.doc.session.actionId === "hold" && replaced.doc.session.phase === "invite");

const poor = invite("gift", { resources: { wood: 0 } }, "gift-wood");
check("gift needs stock", !poor.ok && poor.code === "NEED");
const noted = invite("gift", {}, "gift-note");
const notedYes = applyCoop(noted.doc, { op: "accept", revision: noted.doc.revision }, ctx({ actorId: "person-b", partnerId: "person-a" }), 9000);
check("a note does not spend stock", notedYes.ok && !notedYes.spend && notedYes.milestone === "留下一句今晚见" && !notedYes.doc.session);

const forged = applyCoop(blank(), { op: "invite", actionId: "hug", revision: 0, coupleId: "x", bond: 9 }, ctx(), 5000);
check("forged fields are refused", !forged.ok && forged.code === "UNTRUSTED");
const conflict = applyCoop(blank(), { op: "invite", actionId: "hug", revision: 3 }, ctx(), 5000);
check("stale revision conflicts", !conflict.ok && conflict.code === "CONFLICT");

const wave = applyCoop(blank(), { op: "wave", revision: 0 }, ctx({ partnerOnline: false }), 5000);
check("wave stays on one side", wave.ok && wave.unchanged && wave.pose === "wave" && !wave.doc.session && wave.message.includes("只有你这一边") && !wave.message.includes("对方挥"));

const followed = invite("follow");
const following = applyCoop(followed.doc, { op: "accept", revision: followed.doc.revision }, ctx({ actorId: "person-b", partnerId: "person-a" }), 9000);
check("follow has no destination", following.ok && !following.doc.session.a && !following.doc.session.b);

const earlyPhoto = applyCoop(blank(), { op: "save", revision: 0, image: "ready" }, ctx(), 5000);
const photoAsk = invite("photo");
const photoEarly = applyCoop(photoAsk.doc, { op: "save", revision: photoAsk.doc.revision, image: "ready" }, ctx({ actorId: "person-a" }), 6000);
const photoYes = applyCoop(photoAsk.doc, { op: "accept", revision: photoAsk.doc.revision }, ctx({ actorId: "person-b", partnerId: "person-a" }), 6000);
const photoSaved = applyCoop(photoYes.doc, { op: "save", revision: photoYes.doc.revision, image: "ready" }, ctx({ actorId: "person-a" }), 7000);
check("photo saves only after it starts", !earlyPhoto.ok && !photoEarly.ok && photoSaved.ok && photoSaved.milestone.includes("合影") && !photoSaved.doc.session && photoYes.doc.session.a.facing === "s" && photoYes.doc.session.b.facing === "s");

const crowded = invite("hug", { blocked: grid(16, 10, [[4, 5], [2, 5], [3, 6], [3, 4]]) });
const noRoom = applyCoop(crowded.doc, { op: "accept", revision: crowded.doc.revision }, ctx({ actorId: "person-b", partnerId: "person-a", blocked: grid(16, 10, [[4, 5], [2, 5], [3, 6], [3, 4]]) }), 6000);
check("surrounded origin has no place", !noRoom.ok && noRoom.code === "PLACE" && crowded.doc.session.phase === "invite");

const sat = invite("sit");
const sitting = applyCoop(sat.doc, { op: "accept", revision: sat.doc.revision }, ctx({ actorId: "person-b", partnerId: "person-a" }), 6000);
check("sitting uses two bench cells", sitting.ok && sitting.doc.session.a.x === 8 && sitting.doc.session.b.x === 9 && sitting.doc.session.a.y === 8 && sitting.doc.session.b.y === 8);

if (failed) {
  console.error(failed + " failed");
  process.exit(1);
}
console.log("ALL COOP RULES PASSED");
