const BANNED = ["coupleId", "bond", "fullness", "mood", "dust", "amount", "qty", "balance", "bornAt", "memories", "followId", "heldBy"];
const POSE_FRAMES = [
  ["idle", 4],
  ["walk", 4],
  ["sleep", 2],
  ["eat", 3],
  ["wash", 3],
  ["play", 4],
  ["pet", 3],
  ["hold", 2]
];
const DIRS = ["s", "e", "n", "w"];

function clone(doc) {
  return {
    revision: doc.revision,
    name: doc.name,
    bornAt: doc.bornAt,
    bond: doc.bond,
    fullness: doc.fullness,
    pose: doc.pose,
    poseAt: doc.poseAt,
    poseUntil: doc.poseUntil,
    facing: doc.facing || "s",
    followId: doc.followId || "",
    heldBy: doc.heldBy || "",
    outfitId: doc.outfitId,
    toyId: doc.toyId,
    nestId: doc.nestId,
    cooldowns: Object.assign({}, doc.cooldowns || {}),
    memories: (doc.memories || []).map((item) => Object.assign({}, item)),
    updatedAt: doc.updatedAt
  };
}
function fail(code, message) {
  return { ok: false, code, message, doc: null, unchanged: false, echo: null, milestone: "" };
}
function done(doc, message, unchanged, echo, milestone) {
  return { ok: true, code: "", message, doc, unchanged: !!unchanged, echo: echo || null, milestone: milestone || "" };
}
function banned(op) {
  return !!(op && BANNED.some((key) => op[key] != null));
}
export function stageOf(stages, bond) {
  let current = stages[0] || null;
  for (const stage of stages) if (bond >= stage.minBond) current = stage;
  return current;
}
function remember(doc, memory, now) {
  if (!memory || !memory.title) return;
  if (doc.memories.some((item) => item.title === memory.title)) return;
  doc.memories.push({ id: memory.id, kind: memory.kind || "note", title: memory.title, at: now });
  doc.memories = doc.memories.slice(-12);
}

export function clipBook() {
  const clips = {};
  let cursor = 0;
  for (const [pose, count] of POSE_FRAMES) {
    for (const facing of DIRS) {
      const frames = [];
      for (let i = 0; i < count; i += 1) frames.push(cursor++);
      clips[pose + "-" + facing] = frames;
    }
  }
  return { cell: 128, cols: 10, rows: Math.ceil(cursor / 10), count: cursor, clips };
}
export function comfortOf(fullness, updatedAt, now, cozy) {
  const rest = Number.isFinite(cozy) ? cozy : 78;
  const start = Math.max(0, Math.min(100, Number(fullness) || 0));
  const anchor = Number.isFinite(Number(updatedAt)) ? Number(updatedAt) : now;
  const elapsed = Math.max(0, now - anchor);
  const blend = 1 - Math.exp(-elapsed / 3600000);
  const shown = start + (rest - start) * Math.min(1, blend);
  return Math.round(Math.max(0, Math.min(100, shown)));
}
export function momentOf(doc, now, routes) {
  const home = routes[0] ? routes[0].from : { x: 13, y: 8 };
  if (doc.heldBy && doc.poseUntil > now) {
    return { mode: "hold", pose: "hold", facing: doc.facing || "s", from: home, to: home, slotStart: doc.poseAt || now, slotMs: Math.max(1000, doc.poseUntil - (doc.poseAt || now)), home };
  }
  if (doc.followId) {
    return { mode: "follow", pose: "walk", facing: doc.facing || "s", from: home, to: home, slotStart: now, slotMs: 4000, home };
  }
  if (doc.pose && doc.poseUntil > now) {
    return { mode: "act", pose: doc.pose, facing: doc.facing || "s", from: home, to: home, slotStart: doc.poseAt || now, slotMs: Math.max(800, doc.poseUntil - (doc.poseAt || now)), home };
  }
  const slotMs = 12000;
  const list = routes.length ? routes : [{ from: home, to: home, facing: "s" }];
  const slot = Math.floor(now / slotMs);
  const route = list[slot % list.length];
  const cycle = ["wander", "wander", "wash", "play", "sleep"][slot % 5];
  if (cycle === "sleep") {
    return { mode: "sleep", pose: "sleep", facing: "s", from: home, to: home, slotStart: slot * slotMs, slotMs, home };
  }
  if (cycle === "wash" || cycle === "play") {
    return { mode: cycle, pose: cycle, facing: route.facing || "s", from: route.from, to: route.from, slotStart: slot * slotMs, slotMs, home };
  }
  return { mode: "wander", pose: "walk", facing: route.facing || "s", from: route.from, to: route.to, slotStart: slot * slotMs, slotMs, home };
}

export function applyPet(doc, op, ctx, now) {
  if (banned(op)) return fail("UNTRUSTED", "不能由客户端指定亲密度或状态。");
  if (!doc || !Number.isInteger(doc.revision) || !op || op.revision !== doc.revision) return fail("CONFLICT", "猫咪刚刚有变化，请再看一次。");
  const next = clone(doc);
  const actions = ctx.actions || [];
  const action = actions.find((item) => item.id === op.op);
  if (op.op === "rename") {
    const name = String(op.name || "").trim();
    if (!name || name.length > 16) return fail("NAME", "名字要在 1 到 16 个字之间。");
    if (name === next.name) return done(next, "还是这个名字。", true);
    next.name = name;
    next.updatedAt = now;
    next.revision += 1;
    const title = "名字改成了" + name;
    remember(next, { id: ctx.memoryId, kind: "name", title }, now);
    return done(next, "两个人都会看到这个名字。", false, null, title);
  }
  if (op.op === "style") {
    const style = (ctx.styles || []).find((item) => item.id === op.styleId);
    if (!style) return fail("MISSING", "没有这件装扮。");
    if (next.bond < style.minBond) return fail("LATER", "再陪伴一阵就能换上。");
    const key = style.kind === "toy" ? "toyId" : style.kind === "nest" ? "nestId" : "outfitId";
    if (next[key] === style.id) return done(next, "已经是这件了。", true);
    next[key] = style.id;
    next.updatedAt = now;
    next.revision += 1;
    return done(next, "换好了。原来的样子还在。");
  }
  if (!action) return fail("UNKNOWN", "没有这个互动。");
  const last = next.cooldowns[action.id] || 0;
  if (last > 0 && action.cooldownMs > 0 && now - last < action.cooldownMs && op.op !== "call" && op.op !== "hold" && op.op !== "drop") {
    return done(doc, "刚刚已经陪过了，它还记得。", true, { pose: action.pose, until: now + Math.min(action.poseMs || 2500, 4000) });
  }
  if (op.op === "hold") {
    if (next.heldBy && next.heldBy !== ctx.actorId && next.poseUntil > now) return fail("BUSY", "它正被抱着。");
    next.heldBy = ctx.actorId;
    next.followId = "";
    next.pose = "hold";
    next.poseAt = now;
    next.poseUntil = now + action.poseMs;
    next.cooldowns.hold = now;
    next.updatedAt = now;
    next.revision += 1;
    return done(next, "抱起来了。过一会儿会自己下来。");
  }
  if (op.op === "drop") {
    if (next.heldBy !== ctx.actorId) return done(doc, "它没有被你抱着。", true);
    next.heldBy = "";
    next.pose = "idle";
    next.poseAt = now;
    next.poseUntil = now + 1200;
    next.cooldowns.drop = now;
    next.updatedAt = now;
    next.revision += 1;
    return done(next, "放到地上了。");
  }
  if (op.op === "call") {
    if (last > 0 && now - last < action.cooldownMs) return done(doc, "它已经听见了。", true, { pose: "walk", until: now + 2000 });
    next.followId = next.followId === ctx.actorId ? "" : ctx.actorId;
    next.heldBy = "";
    next.pose = "walk";
    next.poseAt = now;
    next.poseUntil = now;
    next.cooldowns.call = now;
    next.updatedAt = now;
    next.revision += 1;
    return done(next, next.followId ? "它朝你走过来。" : "它自己去玩了。");
  }
  const before = stageOf(ctx.stages || [], next.bond);
  next.followId = "";
  next.heldBy = "";
  next.pose = action.pose;
  next.poseAt = now;
  next.poseUntil = now + (action.poseMs || 3000);
  next.cooldowns[action.id] = now;
  if (action.bond > 0) next.bond = Math.min(ctx.bondCap || 40, next.bond + action.bond);
  if (action.fullness > 0) next.fullness = action.fullness;
  next.updatedAt = now;
  next.revision += 1;
  let milestone = "";
  if (op.op === "photo") {
    const title = "和" + next.name + "留下了一张合影";
    remember(next, { id: ctx.memoryId, kind: "photo", title }, now);
    milestone = title;
  }
  const after = stageOf(ctx.stages || [], next.bond);
  if (before && after && before.id !== after.id && after.memory) {
    const grown = String(after.memory).replaceAll("蓝铃", next.name);
    remember(next, { id: ctx.memoryId + "s", kind: "grow", title: grown }, now);
    milestone = milestone || grown;
  }
  const message = op.op === "feed" ? "吃过点心了。不吃也会好好的。" : op.op === "play" ? "玩了一会儿。" : op.op === "photo" ? "合影留在两个人的记录里。" : "它很安心。";
  return done(next, message, false, null, milestone);
}
