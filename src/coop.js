import { applyCoop, liveSession } from "./coop-rules.mjs";
import { recordMoment } from "./life.js";
import { currentAuth, fail, json, newId } from "./session.js";

function rowsOf(result) {
  if (Array.isArray(result)) return result;
  return (result && result.results) || [];
}
function readObject(text, fallback) {
  try {
    const value = JSON.parse(text || "");
    return value && typeof value === "object" && !Array.isArray(value) ? value : fallback;
  } catch {
    return fallback;
  }
}
function saved(result) {
  return !!(result && result.meta && result.meta.changes === 1);
}
function actionOf(row) {
  return {
    id: row.id,
    name: row.name,
    kind: row.kind,
    pose: row.pose,
    needsConfirm: Number(row.needs_confirm) === 1,
    durationMs: Number(row.duration_ms) || 0,
    inviteMs: Number(row.invite_ms) || 45000,
    mapId: row.map_id || "",
    x0: Number(row.x0),
    y0: Number(row.y0),
    x1: Number(row.x1),
    y1: Number(row.y1),
    face0: row.face0 || "s",
    face1: row.face1 || "s",
    memory: row.memory_text || "",
    summary: row.summary || ""
  };
}
function giftOf(row) {
  return {
    id: row.id,
    name: row.name,
    resourceId: row.resource_id || "",
    qty: Number(row.qty) || 0,
    memory: row.memory_text || ""
  };
}
async function memberOf(env, userId) {
  return env.DB.prepare(
    `SELECT m.couple_id FROM couple_members m
     JOIN couple_spaces s ON s.id = m.couple_id
     WHERE m.user_id = ?1 AND m.status = 'active' AND s.status = 'active'`
  ).bind(userId).first();
}
// 第 18.1 阶段：双人活动点位按情侣所在世界模板解析。目录里点位类活动
// 除基础行（id 不带后缀）外可有 "<id>@<mapId>" 变体行；解析后统一以
// 基础 id 呈现，点位/地图取该情侣 home_map 对应变体，无变体时用基础行。
function resolveActions(actions, mapId) {
  const byCanon = new Map();
  for (const action of actions || []) {
    const at = action.id.indexOf("@");
    const canon = at > 0 ? action.id.slice(0, at) : action.id;
    const score = action.id === canon + "@" + mapId ? 3
      : action.id === canon && action.mapId === mapId ? 2
      : action.id === canon && !action.mapId ? 1
      : action.id === canon ? 0 : -1;
    if (score < 0) continue;
    const current = byCanon.get(canon);
    if (!current || score > current.score) {
      byCanon.set(canon, { score, action: Object.assign({}, action, { id: canon }) });
    }
  }
  return [...byCanon.values()].map((entry) => entry.action);
}
async function homeMapOfCouple(env, coupleId) {
  try {
    const row = await env.DB.prepare("SELECT home_map FROM couple_spaces WHERE id = ?1").bind(coupleId).first();
    return row && row.home_map === "yard-2" ? "yard-2" : "yard-1";
  } catch { return "yard-1"; }
}
async function partnerId(env, coupleId, userId) {
  const row = await env.DB.prepare(
    "SELECT user_id FROM couple_members WHERE couple_id = ?1 AND user_id != ?2 AND status = 'active'"
  ).bind(coupleId, userId).first();
  return row && row.user_id || "";
}
async function catalog(env) {
  const actions = await env.DB.prepare(
    `SELECT id, name, kind, pose, needs_confirm, duration_ms, invite_ms, map_id, x0, y0, x1, y1, face0, face1, memory_text, summary
     FROM world_coop_actions ORDER BY sort_order, id`
  ).all();
  const gifts = await env.DB.prepare(
    "SELECT id, name, resource_id, qty, memory_text FROM world_gifts ORDER BY sort_order, id"
  ).all();
  return { actions: rowsOf(actions).map(actionOf), gifts: rowsOf(gifts).map(giftOf) };
}
async function presence(env, coupleId) {
  if (!env.ROOMS) return [];
  const stub = env.ROOMS.get(env.ROOMS.idFromName(coupleId));
  const res = await stub.fetch("https://orbit-room/who");
  if (!res.ok) return [];
  const data = await res.json().catch(() => ({}));
  return Array.isArray(data.players) ? data.players : [];
}
async function ensureDoc(env, coupleId) {
  const now = Date.now();
  await env.DB.prepare(
    "INSERT OR IGNORE INTO couple_coop (couple_id, revision, session_json, updated_at) VALUES (?1, 0, '{}', ?2)"
  ).bind(coupleId, now).run();
  const row = await env.DB.prepare(
    "SELECT revision, session_json FROM couple_coop WHERE couple_id = ?1"
  ).bind(coupleId).first();
  if (!row) return null;
  const session = readObject(row.session_json, {});
  return { revision: Number(row.revision) || 0, session: session.phase ? session : null };
}
async function resourcesOf(env, coupleId) {
  const row = await env.DB.prepare(
    "SELECT revision, resources_json FROM couple_builds WHERE couple_id = ?1"
  ).bind(coupleId).first();
  if (!row) return { revision: -1, resources: {} };
  return { revision: Number(row.revision) || 0, resources: readObject(row.resources_json, {}) };
}
async function gridFor(env, mapId, coupleId) {
  const map = await env.DB.prepare("SELECT id, cols, rows FROM world_maps WHERE id = ?1").bind(mapId).first();
  if (!map) return null;
  const cols = Number(map.cols) || 0;
  const rows = Number(map.rows) || 0;
  const blocked = Array.from({ length: rows }, () => Array(cols).fill(false));
  const objects = await env.DB.prepare(
    "SELECT x, y, w, h FROM world_map_objects WHERE map_id = ?1 AND (blocks = 1 OR layer = 'collision')"
  ).bind(mapId).all();
  for (const object of rowsOf(objects)) fill(blocked, cols, rows, object.x, object.y, object.w, object.h);
  const build = await env.DB.prepare("SELECT placed_json FROM couple_builds WHERE couple_id = ?1").bind(coupleId).first();
  let placed = [];
  try { placed = build ? JSON.parse(build.placed_json || "[]") : []; } catch { placed = []; }
  const items = await env.DB.prepare("SELECT id, w, h, blocks FROM world_build_items").all();
  const byId = new Map(rowsOf(items).map((item) => [item.id, item]));
  for (const piece of Array.isArray(placed) ? placed : []) {
    if (piece.mapId !== mapId) continue;
    const item = byId.get(piece.itemId);
    if (!item || Number(item.blocks) !== 1) continue;
    const turned = piece.rot === 90 || piece.rot === 270;
    fill(blocked, cols, rows, piece.x, piece.y, turned ? item.h : item.w, turned ? item.w : item.h);
  }
  return { id: map.id, cols, rows, blocked };
}
function fill(blocked, cols, rows, x, y, w, h) {
  const x0 = Math.max(0, Math.floor(Number(x) || 0));
  const y0 = Math.max(0, Math.floor(Number(y) || 0));
  const x1 = Math.min(cols - 1, Math.ceil((Number(x) || 0) + (Number(w) || 1)) - 1);
  const y1 = Math.min(rows - 1, Math.ceil((Number(y) || 0) + (Number(h) || 1)) - 1);
  for (let cy = y0; cy <= y1; cy += 1) for (let cx = x0; cx <= x1; cx += 1) blocked[cy][cx] = true;
}
function decodeImage(value) {
  try {
    const match = /^data:image\/(jpeg|png);base64,([A-Za-z0-9+/=]+)$/.exec(String(value || ""));
    if (!match || match[2].length > 140000) return null;
    const bytes = Uint8Array.from(atob(match[2]), (char) => char.charCodeAt(0));
    if (bytes.length < 32 || bytes.length > 90000) return null;
    const jpeg = bytes[0] === 255 && bytes[1] === 216;
    const png = bytes[0] === 137 && bytes[1] === 80;
    if (match[1] === "jpeg" && !jpeg) return null;
    if (match[1] === "png" && !png) return null;
    return { mime: match[1] === "png" ? "image/png" : "image/jpeg", text: match[2] };
  } catch {
    return null;
  }
}
async function albumOf(env, coupleId, userId) {
  const rows = await env.DB.prepare(
    "SELECT id, author_id, caption, created_at FROM couple_album WHERE couple_id = ?1 ORDER BY created_at DESC LIMIT 12"
  ).bind(coupleId).all();
  return rowsOf(rows).map((row) => ({
    id: row.id,
    caption: row.caption,
    at: Number(row.created_at) || 0,
    mine: row.author_id === userId
  }));
}
function viewOf(doc, book, players, userId, partner, message, now, album) {
  const online = new Set(players.filter((item) => item.online).map((item) => item.userId));
  const session = liveSession(doc, now);
  const action = session ? book.actions.find((item) => item.id === session.actionId) : null;
  const partnerOnline = !!(partner && online.has(partner));
  const stale = !!(session && action && action.kind !== "solo" && !partnerOnline);
  let shown = null;
  if (session && action) {
    const mine = session.by === userId;
    shown = {
      id: session.id,
      phase: session.phase,
      actionId: session.actionId,
      name: action.name,
      kind: action.kind,
      role: mine ? "from" : "to",
      pose: action.pose,
      you: mine ? session.a : session.b,
      partner: mine ? session.b : session.a,
      endsAt: session.endsAt || 0,
      canEnd: true,
      stale,
      prompt: stale
        ? "对方离开了，这次互动停在这里，不会替对方继续。"
        : session.phase === "invite"
          ? (mine ? "正在等对方确认。" : action.name + "的邀请")
          : action.summary
    };
  }
  const resources = book.resources || {};
  return {
    ok: true,
    message: message || "",
    revision: doc.revision,
    partnerOnline,
    now,
    actions: book.actions.map((item) => {
      let enabled = item.kind !== "later";
      let reason = item.kind === "later" ? item.summary : "";
      if (item.kind !== "solo" && item.kind !== "later" && !partnerOnline) {
        enabled = false;
        reason = "对方不在线。";
      }
      return { id: item.id, name: item.name, kind: item.kind, summary: item.summary, enabled, reason };
    }),
    gifts: book.gifts.map((item) => {
      const have = resources[item.resourceId] || 0;
      const enabled = partnerOnline && (item.qty <= 0 || have >= item.qty);
      return {
        id: item.id,
        name: item.name,
        enabled,
        reason: !partnerOnline ? "对方不在线。" : enabled ? "" : "共同的袋子里不够。"
      };
    }),
    session: shown,
    album: album || []
  };
}
async function notify(env, coupleId, revision) {
  if (!env.ROOMS) return;
  const stub = env.ROOMS.get(env.ROOMS.idFromName(coupleId));
  await stub.fetch("https://orbit-room/coop", {
    method: "POST",
    body: JSON.stringify({ type: "coop", revision })
  });
}
async function notifyBuild(env, coupleId, revision) {
  if (!env.ROOMS) return;
  const stub = env.ROOMS.get(env.ROOMS.idFromName(coupleId));
  await stub.fetch("https://orbit-room/build", {
    method: "POST",
    body: JSON.stringify({ type: "build", revision })
  });
}
function prepareOp(op) {
  const next = { op: op.op, revision: op.revision };
  if (op.actionId) next.actionId = String(op.actionId).slice(0, 32);
  if (op.giftId) next.giftId = String(op.giftId).slice(0, 32);
  if (op.image) next.image = String(op.image);
  for (const key of ["coupleId", "bond", "dust", "qty", "amount", "balance", "resources", "session", "online", "userId"]) {
    if (op[key] != null) next[key] = op[key];
  }
  return next;
}

export async function handleCoop(request, env, path) {
  if (request.method !== "GET" && request.method !== "POST") return fail("不支持的请求", 405, "METHOD");
  try {
    const auth = await currentAuth(request, env);
    if (!auth) return fail("请先登录", 401, "AUTH");
    const member = await memberOf(env, auth.user.id);
    if (!member) return fail("匹配之后才能一起互动", 403, "NOT_MEMBER");
    const url = new URL(request.url);
    if (request.method === "GET" && path === "/api/world/coop/photo") {
      const photo = await env.DB.prepare(
        "SELECT mime, image_text FROM couple_album WHERE id = ?1 AND couple_id = ?2"
      ).bind(url.searchParams.get("id") || "", member.couple_id).first();
      if (!photo) return fail("没有这张合影", 404, "MISSING");
      const bytes = Uint8Array.from(atob(photo.image_text), (char) => char.charCodeAt(0));
      return new Response(bytes, { headers: { "Content-Type": photo.mime, "Cache-Control": "private, max-age=60", "X-Content-Type-Options": "nosniff" } });
    }
    let book;
    try { book = await catalog(env); } catch { return fail("互动目录还没有写入当前数据库。", 500, "CATALOG"); }
    if (!book.actions.length) return fail("互动目录还没有写入当前数据库。", 500, "CATALOG");
    book = Object.assign({}, book, { actions: resolveActions(book.actions, await homeMapOfCouple(env, member.couple_id)) });
    const doc = await ensureDoc(env, member.couple_id);
    if (!doc) return fail("互动暂时没有准备好", 500, "SERVER");
    const partner = await partnerId(env, member.couple_id, auth.user.id);
    let players = [];
    try { players = await presence(env, member.couple_id); } catch { players = []; }
    const bag = await resourcesOf(env, member.couple_id);
    book.resources = bag.resources;
    const now = Date.now();
    const album = await albumOf(env, member.couple_id, auth.user.id);
    if (request.method === "GET") return json(viewOf(doc, book, players, auth.user.id, partner, "", now, album));
    const text = await request.text();
    if (text.length > 150000) return fail("内容太长", 400, "LARGE");
    let raw;
    try { raw = JSON.parse(text); } catch { return fail("无法读取", 400, "BAD_JSON"); }
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return fail("无法读取", 400, "BAD_JSON");
    const op = prepareOp(raw);
    let image = null;
    if (op.op === "save") {
      image = decodeImage(op.image);
      if (!image) return fail("画面需要是一张不大的图片。", 400, "IMAGE");
      op.image = "ready";
    }
    const self = players.find((item) => item.userId === auth.user.id && item.online);
    const other = players.find((item) => item.userId === partner);
    if ((op.op === "accept" || op.op === "save") && !self) {
      return fail("先进入庭院，再一起做这件事。", 400, "OFFLINE");
    }
    const pending = liveSession(doc, now);
    const pendingAction = pending ? book.actions.find((item) => item.id === pending.actionId) : null;
    let anchor = self;
    if (pending && pendingAction && pendingAction.x0 < 0 && pending.by !== auth.user.id && other && other.online) anchor = other;
    const mapId = anchor && anchor.mapId || "yard-1";
    const grid = await gridFor(env, pendingAction && pendingAction.mapId ? pendingAction.mapId : mapId, member.couple_id);
    const result = applyCoop(doc, op, {
      actorId: auth.user.id,
      partnerId: partner,
      partnerOnline: !!(self && other && other.online),
      actions: book.actions,
      gifts: book.gifts,
      resources: bag.resources,
      origin: anchor ? { mapId: anchor.mapId, x: Math.round(anchor.x), y: Math.round(anchor.y) } : { mapId, x: 3, y: 5 },
      blocked: grid ? grid.blocked : [],
      map: grid || { id: mapId, cols: 0, rows: 0 },
      memoryId: newId("co")
    }, now);
    if (!result.ok) {
      const status = result.code === "CONFLICT" ? 409 : 400;
      return fail(result.message, status, result.code);
    }
    if (result.pose) {
      return json(Object.assign(viewOf(doc, book, players, auth.user.id, partner, result.message, now, album), { pose: result.pose }));
    }
    if (!result.unchanged) {
      let buildRevision = bag.revision;
      if (result.spend && result.spend.qty > 0) {
        const resources = Object.assign({}, bag.resources);
        resources[result.spend.resourceId] = (resources[result.spend.resourceId] || 0) - result.spend.qty;
        const wrote = await env.DB.prepare(
          "UPDATE couple_builds SET resources_json = ?1, revision = revision + 1, updated_at = ?2 WHERE couple_id = ?3 AND revision = ?4"
        ).bind(JSON.stringify(resources), now, member.couple_id, bag.revision).run();
        if (!saved(wrote)) return fail("袋子刚刚有变化，这次没有送出。", 409, "CONFLICT");
        buildRevision += 1;
      }
      const wrote = await env.DB.prepare(
        "UPDATE couple_coop SET revision = ?1, session_json = ?2, updated_at = ?3 WHERE couple_id = ?4 AND revision = ?5"
      ).bind(result.doc.revision, JSON.stringify(result.doc.session || {}), now, member.couple_id, doc.revision).run();
      if (!saved(wrote)) {
        if (result.spend && result.spend.qty > 0) {
          const resources = Object.assign({}, bag.resources);
          await env.DB.prepare(
            "UPDATE couple_builds SET resources_json = ?1, revision = revision + 1, updated_at = ?2 WHERE couple_id = ?3 AND revision = ?4"
          ).bind(JSON.stringify(resources), now, member.couple_id, buildRevision).run();
        }
        return fail("互动刚刚有变化，请再看一次。", 409, "CONFLICT");
      }
      if (image) {
        await env.DB.prepare(
          "INSERT INTO couple_album (id, couple_id, author_id, caption, mime, image_text, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)"
        ).bind(newId("ph"), member.couple_id, auth.user.id, result.milestone || "一起的画面", image.mime, image.text, now).run();
        const extra = await env.DB.prepare(
          "SELECT id FROM couple_album WHERE couple_id = ?1 ORDER BY created_at DESC"
        ).bind(member.couple_id).all();
        const ids = rowsOf(extra).slice(12);
        for (const row of ids) {
          await env.DB.prepare("DELETE FROM couple_album WHERE id = ?1 AND couple_id = ?2").bind(row.id, member.couple_id).run();
        }
      }
      if (result.milestone) {
        await env.DB.prepare(
          "INSERT INTO couple_events (id, couple_id, actor_id, kind, detail, created_at) VALUES (?1, ?2, ?3, 'coop', ?4, ?5)"
        ).bind(newId("e"), member.couple_id, auth.user.id, result.milestone, now).run();
        if (pendingAction && pendingAction.id === "tree") {
          try { await recordMoment(env, member.couple_id, auth.user.id, "moment", "共同种树", result.milestone, now); } catch { /* 互动记录已经写下。 */ }
        }
      }
      try { await notify(env, member.couple_id, result.doc.revision); } catch { /* 记录已经保存。 */ }
      if (result.spend) {
        try { await notifyBuild(env, member.couple_id, buildRevision); } catch { /* 数量已经写下。 */ }
      }
    }
    const shown = result.unchanged ? doc : result.doc;
    const nextAlbum = await albumOf(env, member.couple_id, auth.user.id);
    return json(viewOf(shown, book, players, auth.user.id, partner, result.message, now, nextAlbum));
  } catch (error) {
    console.error("coop", String(error && error.message || error).replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email]"));
    return fail("这次没有完成", 500, "SERVER");
  }
}
