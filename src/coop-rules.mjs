const BANNED = ["coupleId", "bond", "dust", "qty", "amount", "balance", "resources", "session", "online", "userId"];

function cloneSession(session) {
  if (!session) return null;
  return {
    id: session.id,
    actionId: session.actionId,
    phase: session.phase,
    by: session.by,
    giftId: session.giftId || "",
    createdAt: session.createdAt || 0,
    startedAt: session.startedAt || 0,
    endsAt: session.endsAt || 0,
    inviteMs: session.inviteMs || 45000,
    mapId: session.mapId || "",
    a: session.a ? Object.assign({}, session.a) : null,
    b: session.b ? Object.assign({}, session.b) : null
  };
}
function clone(doc) {
  return { revision: doc.revision, session: cloneSession(doc.session) };
}
function fail(code, message) {
  return { ok: false, code, message, doc: null, unchanged: false, pose: "", spend: null, milestone: "" };
}
function done(doc, message, extra) {
  return {
    ok: true,
    code: "",
    message,
    doc,
    unchanged: !!(extra && extra.unchanged),
    pose: extra && extra.pose || "",
    spend: extra && extra.spend || null,
    milestone: extra && extra.milestone || ""
  };
}
function banned(op) {
  return !!(op && BANNED.some((key) => op[key] != null));
}
function openCell(blocked, cols, rows, x, y) {
  return Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < cols && y < rows && blocked && !blocked[y][x];
}
export function liveSession(doc, now) {
  const session = doc && doc.session;
  if (!session || !session.phase) return null;
  const inviteMs = Number.isFinite(session.inviteMs) ? session.inviteMs : 45000;
  if (session.phase === "invite" && now > session.createdAt + inviteMs) return null;
  if (session.phase === "active" && session.endsAt > 0 && now > session.endsAt) return null;
  return session;
}
function beside(origin, blocked, cols, rows, pose) {
  const dirs = [
    { dx: 1, dy: 0 },
    { dx: -1, dy: 0 },
    { dx: 0, dy: 1 },
    { dx: 0, dy: -1 }
  ];
  for (const dir of dirs) {
    const x = origin.x + dir.dx;
    const y = origin.y + dir.dy;
    if (!openCell(blocked, cols, rows, x, y)) continue;
    if (pose === "photo" && dir.dy !== 0) continue;
    if (pose === "photo") return { a: { x: origin.x, y: origin.y, facing: "s" }, b: { x, y, facing: "s" } };
    const faceA = dir.dx > 0 ? "e" : dir.dx < 0 ? "w" : dir.dy > 0 ? "s" : "n";
    const faceB = dir.dx > 0 ? "w" : dir.dx < 0 ? "e" : dir.dy > 0 ? "n" : "s";
    return { a: { x: origin.x, y: origin.y, facing: faceA }, b: { x, y, facing: faceB } };
  }
  return null;
}
export function slotsFor(action, origin, blocked, cols, rows) {
  if (!action || action.kind === "follow" || action.kind === "solo" || action.kind === "gift") return { a: null, b: null };
  if (action.x0 >= 0) {
    if (!openCell(blocked, cols, rows, action.x0, action.y0) || !openCell(blocked, cols, rows, action.x1, action.y1)) return null;
    if (action.x0 === action.x1 && action.y0 === action.y1) return null;
    return {
      a: { x: action.x0, y: action.y0, facing: action.face0 || "s" },
      b: { x: action.x1, y: action.y1, facing: action.face1 || "s" }
    };
  }
  if (!origin) return null;
  return beside(origin, blocked, cols, rows, action.pose);
}
function participant(session, actorId, partnerId) {
  return session.by === actorId || session.by === partnerId;
}

export function applyCoop(doc, op, ctx, now) {
  if (banned(op)) return fail("UNTRUSTED", "不能由客户端指定对方的动作或数量。");
  if (!doc || !Number.isInteger(doc.revision) || !op || op.revision !== doc.revision) return fail("CONFLICT", "互动刚刚有变化，请再看一次。");
  const next = clone(doc);
  const current = liveSession(next, now);
  next.session = current;
  const actions = ctx.actions || [];
  if (op.op === "wave" || (op.op === "invite" && op.actionId === "wave")) {
    const wave = actions.find((item) => item.id === "wave" && item.kind === "solo");
    if (!wave) return fail("UNKNOWN", "没有这个动作。");
    const message = ctx.partnerOnline ? "向对方挥了挥手。" : "挥了挥手。对方不在，只有你这一边。";
    return done(next, message, { unchanged: true, pose: wave.pose });
  }
  if (op.op === "invite") {
    if (current) return fail("BUSY", "上一个邀请还没结束。");
    const action = actions.find((item) => item.id === op.actionId);
    if (!action) return fail("UNKNOWN", "没有这个互动。");
    if (action.kind === "later") return fail("LATER", action.summary || "这个活动还没有开放。");
    if (action.kind === "solo") return done(next, "这个动作不用邀请。", { unchanged: true, pose: action.pose });
    if (!ctx.partnerOnline) return fail("OFFLINE", "对方不在线，不能替对方答应。");
    if (action.mapId && ctx.origin && ctx.origin.mapId !== action.mapId) return fail("MAP", "先回到同一个地方，再发出邀请。");
    let giftId = "";
    if (action.kind === "gift") {
      const gift = (ctx.gifts || []).find((item) => item.id === op.giftId);
      if (!gift) return fail("GIFT", "没有这份礼物。");
      const have = ctx.resources && ctx.resources[gift.resourceId] || 0;
      if (gift.qty > 0 && have < gift.qty) return fail("NEED", "共同的袋子里不够。");
      giftId = gift.id;
    }
    next.session = {
      id: ctx.memoryId,
      actionId: action.id,
      phase: "invite",
      by: ctx.actorId,
      giftId,
      createdAt: now,
      startedAt: 0,
      endsAt: 0,
      inviteMs: action.inviteMs || 45000,
      mapId: ctx.origin && ctx.origin.mapId || action.mapId || "",
      a: null,
      b: null
    };
    next.revision += 1;
    return done(next, "邀请已经送到。对方确认后才会开始。");
  }
  if (!current) return fail("EMPTY", "现在没有待确认的互动。");
  const action = actions.find((item) => item.id === current.actionId);
  if (!action) return fail("UNKNOWN", "没有这个互动。");
  if (op.op === "reject") {
    if (ctx.actorId === current.by) return fail("DENY", "可以取消邀请。拒绝留给被邀请的人。");
    if (current.by !== ctx.partnerId) return fail("DENY", "这不是给你的邀请。");
    next.session = null;
    next.revision += 1;
    return done(next, "拒绝了这次邀请。");
  }
  if (op.op === "accept") {
    if (current.phase !== "invite") return fail("STATE", "这次邀请已经不在等待。");
    if (ctx.actorId === current.by || current.by !== ctx.partnerId) return fail("DENY", "要等对方接受。");
    if (!ctx.partnerOnline && ctx.actorId !== current.by) return fail("OFFLINE", "对方已经离开，这次不能开始。");
    if (!ctx.partnerOnline) return fail("OFFLINE", "对方不在线，不能开始。");
    if (action.mapId && ctx.origin && ctx.map && ctx.origin.mapId !== action.mapId && action.x0 >= 0) return fail("MAP", "先回到活动所在的地方。");
    const map = ctx.map || { cols: 0, rows: 0 };
    const placed = slotsFor(action, ctx.origin, ctx.blocked, map.cols, map.rows);
    if (action.kind !== "follow" && action.kind !== "gift" && !placed) return fail("PLACE", "旁边没有能站开的位置。");
    let spend = null;
    if (action.kind === "gift") {
      const gift = (ctx.gifts || []).find((item) => item.id === current.giftId);
      if (!gift) return fail("GIFT", "没有这份礼物。");
      const have = ctx.resources && ctx.resources[gift.resourceId] || 0;
      if (gift.qty > 0 && have < gift.qty) return fail("NEED", "共同的袋子里不够。");
      if (gift.qty > 0) spend = { resourceId: gift.resourceId, qty: gift.qty };
      next.session = null;
      next.revision += 1;
      return done(next, "收下了。", { spend, milestone: gift.memory });
    }
    next.session = {
      id: current.id,
      actionId: current.actionId,
      phase: "active",
      by: current.by,
      giftId: current.giftId || "",
      createdAt: current.createdAt,
      startedAt: now,
      endsAt: action.durationMs > 0 ? now + action.durationMs : 0,
      inviteMs: action.inviteMs || 45000,
      mapId: action.mapId || (ctx.origin && ctx.origin.mapId) || current.mapId || "",
      a: placed ? placed.a : null,
      b: placed ? placed.b : null
    };
    next.revision += 1;
    return done(next, "开始了。");
  }
  if (op.op === "end") {
    if (!participant(current, ctx.actorId, ctx.partnerId)) return fail("DENY", "这不是你们的互动。");
    const started = current.phase === "active" && action.kind !== "photo";
    next.session = null;
    next.revision += 1;
    return done(next, current.phase === "invite" ? "邀请取消了。" : "这次互动结束了。", { milestone: started ? action.memory : "" });
  }
  if (op.op === "save") {
    if (current.phase !== "active" || action.kind !== "photo") return fail("STATE", "现在还不能保存合影。");
    if (!participant(current, ctx.actorId, ctx.partnerId)) return fail("DENY", "这不是你们的互动。");
    if (!op.image) return fail("IMAGE", "还没有可保存的画面。");
    next.session = null;
    next.revision += 1;
    return done(next, "已经放进共享相册。", { milestone: action.memory || "保存了一张合影" });
  }
  return fail("UNKNOWN", "没有这个操作。");
}
