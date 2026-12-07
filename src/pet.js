import { applyPet, clipBook, comfortOf, momentOf, stageOf } from "./pet-rules.mjs";
import { cleanText, currentAuth, fail, json, newId } from "./session.js";

const POSES = new Set(["idle", "walk", "sleep", "eat", "wash", "play", "pet", "hold"]);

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
function readList(text) {
  try {
    const value = JSON.parse(text || "");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}
function saved(result) {
  return !!(result && result.meta && result.meta.changes === 1);
}
async function memberOf(env, userId) {
  return env.DB.prepare(
    `SELECT m.couple_id FROM couple_members m
     JOIN couple_spaces s ON s.id = m.couple_id
     WHERE m.user_id = ?1 AND m.status = 'active' AND s.status = 'active'`
  ).bind(userId).first();
}
function actionOf(row) {
  return {
    id: row.id,
    label: row.label,
    bond: Number(row.bond) || 0,
    fullness: Number(row.fullness) || 0,
    pose: POSES.has(row.pose) ? row.pose : "idle",
    poseMs: Number(row.pose_ms) || 0,
    cooldownMs: Number(row.cooldown_ms) || 0
  };
}
function styleOf(row) {
  const art = readObject(row.art_json, {});
  return {
    id: row.id,
    kind: row.kind === "toy" || row.kind === "nest" ? row.kind : "outfit",
    name: row.name,
    minBond: Number(row.min_bond) || 0,
    mark: art.mark || "",
    tint: art.tint || ""
  };
}
function routeOf(row) {
  // 第 18.1 阶段：路线按世界模板区分（旧库无 map_id 列时一律 yard-1）。
  return {
    from: { x: Number(row.x0) || 0, y: Number(row.y0) || 0 },
    to: { x: Number(row.x1) || 0, y: Number(row.y1) || 0 },
facing: row.facing || "s",
    mapId: row.map_id || "yard-1"
  };
}
function stageRow(row) {
  return {
    id: row.id,
    name: row.name,
    minBond: Number(row.min_bond) || 0,
    line: row.line || "",
    memory: row.memory_text || ""
  };
}
async function catalog(env) {
  const profile = await env.DB.prepare(
    "SELECT default_name, cozy, slot_ms, bond_cap FROM world_pet_profile WHERE id = 'bell'"
  ).first();
  const actions = await env.DB.prepare(
    "SELECT id, label, bond, fullness, pose, pose_ms, cooldown_ms FROM world_pet_actions ORDER BY sort_order, id"
  ).all();
  const styles = await env.DB.prepare(
    "SELECT id, kind, name, min_bond, art_json FROM world_pet_styles ORDER BY sort_order, id"
  ).all();
  let routes;
  try {
    routes = await env.DB.prepare(
      "SELECT id, x0, y0, x1, y1, facing, map_id FROM world_pet_routes ORDER BY sort_order, id"
    ).all();
  } catch {
    routes = await env.DB.prepare(
      "SELECT id, x0, y0, x1, y1, facing FROM world_pet_routes ORDER BY sort_order, id"
    ).all();
  }
  const stages = await env.DB.prepare(
    "SELECT id, name, min_bond, line, memory_text FROM world_pet_stages ORDER BY sort_order, id"
  ).all();
  return {
    profile: {
      defaultName: cleanText(profile && profile.default_name, 16) || "蓝铃",
      cozy: Number(profile && profile.cozy) || 78,
      slotMs: Number(profile && profile.slot_ms) || 12000,
      bondCap: Number(profile && profile.bond_cap) || 40
    },
    actions: rowsOf(actions).map(actionOf),
    styles: rowsOf(styles).map(styleOf),
    routes: rowsOf(routes).map(routeOf),
    stages: rowsOf(stages).map(stageRow)
  };
}
function docOf(row) {
  return {
    revision: Number(row.revision) || 0,
    name: row.name || "",
    bornAt: Number(row.born_at) || 0,
    bond: Number(row.bond) || 0,
    fullness: Number(row.fullness) || 0,
    pose: row.pose || "idle",
    poseAt: Number(row.pose_at) || 0,
    poseUntil: Number(row.pose_until) || 0,
    facing: row.facing || "s",
    followId: row.follow_id || "",
    heldBy: row.held_by || "",
    outfitId: row.outfit_id || "outfit-plain",
    toyId: row.toy_id || "toy-none",
    nestId: row.nest_id || "nest-plain",
    cooldowns: readObject(row.cooldowns_json, {}),
    memories: readList(row.memories_json),
    updatedAt: Number(row.updated_at) || 0
  };
}
async function ensureDoc(env, coupleId, book) {
  const now = Date.now();
  const space = await env.DB.prepare("SELECT cat_name FROM couple_spaces WHERE id = ?1").bind(coupleId).first();
  const name = cleanText(space && space.cat_name, 16) || book.profile.defaultName;
  const memory = JSON.stringify([{ id: "born", kind: "arrive", title: name + "来到了庭院", at: now }]);
  await env.DB.prepare(
    `INSERT OR IGNORE INTO couple_pets
      (couple_id, revision, name, born_at, bond, fullness, pose, pose_at, pose_until, facing, follow_id, held_by, outfit_id, toy_id, nest_id, cooldowns_json, memories_json, updated_at)
     VALUES (?1, 0, ?2, ?3, 0, 80, 'idle', 0, 0, 's', '', '', 'outfit-plain', 'toy-none', 'nest-plain', '{}', ?4, ?3)`
  ).bind(coupleId, name, now, memory).run();
  const row = await env.DB.prepare(
    `SELECT revision, name, born_at, bond, fullness, pose, pose_at, pose_until, facing, follow_id, held_by,
            outfit_id, toy_id, nest_id, cooldowns_json, memories_json, updated_at
     FROM couple_pets WHERE couple_id = ?1`
  ).bind(coupleId).first();
  return row ? docOf(row) : null;
}
async function partnerNames(env, coupleId) {
  const rows = await env.DB.prepare(
    `SELECT COALESCE(NULLIF(m.nick_name, ''), u.nick_name) AS name
     FROM couple_members m
     JOIN users u ON u.id = m.user_id
     WHERE m.couple_id = ?1 AND m.status = 'active'
     ORDER BY m.joined_at, m.user_id`
  ).bind(coupleId).all();
  return rowsOf(rows).map((row) => cleanText(row.name, 24)).filter(Boolean);
}
function moodOf(shown) {
  if (shown >= 88) return "刚吃过点心";
  return "在家里很安心";
}
function viewOf(doc, book, message, now, userId, extra) {
  const shown = comfortOf(doc.fullness, doc.updatedAt, now, book.profile.cozy);
  const stage = stageOf(book.stages, doc.bond);
  const outfit = book.styles.find((item) => item.id === doc.outfitId);
  const toy = book.styles.find((item) => item.id === doc.toyId);
  const nest = book.styles.find((item) => item.id === doc.nestId);
  const holding = doc.heldBy && doc.poseUntil > now;
  const holder = holding ? (doc.heldBy === userId ? "self" : "partner") : "";
  const follow = doc.followId ? (doc.followId === userId ? "self" : "partner") : "";
  const moment = momentOf(doc, now, book.routes);
  const actions = book.actions
    .filter((item) => !["hold", "drop", "call"].includes(item.id))
    .map((item) => ({ op: item.id, label: item.label }));
  const hold = book.actions.find((item) => item.id === "hold");
  const drop = book.actions.find((item) => item.id === "drop");
  const call = book.actions.find((item) => item.id === "call");
  if (holder === "self" && drop) actions.push({ op: "drop", label: drop.label });
  else if (hold) actions.push({ op: "hold", label: hold.label });
  if (call) actions.push({ op: "call", label: follow === "self" ? "让它自己玩" : call.label });
  const sprite = clipBook();
  return {
    ok: true,
    unchanged: !!(extra && extra.unchanged),
    message: message || "",
    revision: doc.revision,
    name: doc.name,
    days: Math.max(0, Math.floor((now - doc.bornAt) / 86400000)),
    bond: doc.bond,
    stage: stage ? stage.name : "",
    stageLine: stage ? stage.line : "",
    fullness: shown,
    mood: moodOf(shown),
    note: "离线也会在家里休息。不需要按时喂，也不会离开。",
    holder,
    follow,
    accessory: outfit ? outfit.mark : "",
    toy: toy ? toy.mark : "",
    nest: nest ? { id: nest.id, tint: nest.tint } : null,
    partners: extra && extra.partners ? extra.partners : [],
    echo: extra && extra.echo ? extra.echo : null,
    memories: (doc.memories || []).slice(-12).map((item) => ({ kind: item.kind || "note", title: item.title || "", at: item.at || 0 })),
    actions,
    styles: book.styles.map((item) => ({
      id: item.id,
      kind: item.kind,
      name: item.name,
      minBond: item.minBond,
      mark: item.mark,
      tint: item.tint,
      equipped: (item.kind === "toy" ? doc.toyId : item.kind === "nest" ? doc.nestId : doc.outfitId) === item.id,
      enabled: doc.bond >= item.minBond
    })),
    moment: {
      mode: moment.mode,
      pose: moment.pose,
      facing: moment.facing,
      from: moment.from,
      to: moment.to,
      home: moment.home,
      slotStart: moment.slotStart,
      slotMs: moment.slotMs,
      mapId: book.routeMap || "yard-1"
    },
    sprite: { url: "/world/pet-atlas.png", cell: sprite.cell, cols: sprite.cols, rows: sprite.rows, clips: sprite.clips },
    now
  };
}
async function notify(env, coupleId, revision, echo) {
  if (!env.ROOMS) return;
  const body = { type: "pet", revision };
  if (echo && POSES.has(echo.pose) && Number.isFinite(echo.until)) body.echo = { pose: echo.pose, until: echo.until };
  const stub = env.ROOMS.get(env.ROOMS.idFromName(coupleId));
  await stub.fetch("https://orbit-room/pet", { method: "POST", body: JSON.stringify(body) });
}
function prepareOp(op) {
  const next = { op: op.op, revision: op.revision };
  if (op.op === "rename") next.name = cleanText(op.name, 16);
  if (op.op === "style") next.styleId = cleanText(op.styleId, 32);
  for (const key of ["coupleId", "bond", "fullness", "mood", "dust", "amount", "qty", "balance", "bornAt", "memories", "followId", "heldBy"]) {
    if (op[key] != null) next[key] = op[key];
  }
  return next;
}

export async function handlePet(request, env) {
  if (request.method !== "GET" && request.method !== "POST") return fail("不支持的请求", 405, "METHOD");
  try {
    const auth = await currentAuth(request, env);
    if (!auth) return fail("请先登录", 401, "AUTH");
    const member = await memberOf(env, auth.user.id);
    if (!member) return fail("匹配之后才能一起养猫", 403, "NOT_MEMBER");
    let book;
    try {
      book = await catalog(env);
    } catch {
      return fail("猫咪目录还没有写入当前数据库。", 500, "CATALOG");
    }
    // 第 18.1 阶段：猫咪只走情侣当前世界的路线（home = 该世界猫咪乐园）。
    let homeMap = "yard-1";
    try {
      const space = await env.DB.prepare("SELECT home_map FROM couple_spaces WHERE id = ?1").bind(member.couple_id).first();
      if (space && space.home_map === "yard-2") homeMap = "yard-2";
    } catch { /* 旧库没有 home_map 列，按 yard-1。 */ }
    const scoped = book.routes.filter((route) => route.mapId === homeMap);
    if (scoped.length) { book = Object.assign({}, book, { routes: scoped, routeMap: homeMap }); }
    else { book = Object.assign({}, book, { routeMap: "yard-1" }); }
    if (!book.actions.length || !book.routes.length || !book.stages.length) return fail("猫咪目录还没有写入当前数据库。", 500, "CATALOG");
    const doc = await ensureDoc(env, member.couple_id, book);
    if (!doc) return fail("猫咪暂时没有准备好", 500, "SERVER");
    const now = Date.now();
    const partners = await partnerNames(env, member.couple_id);
    if (request.method === "GET") return json(viewOf(doc, book, "", now, auth.user.id, { partners }));
    const text = await request.text();
    if (text.length > 2000) return fail("内容太长", 400, "LARGE");
    let raw;
    try { raw = JSON.parse(text); } catch { return fail("无法读取", 400, "BAD_JSON"); }
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return fail("无法读取", 400, "BAD_JSON");
    const result = applyPet(doc, prepareOp(raw), {
      actorId: auth.user.id,
      actions: book.actions,
      styles: book.styles,
      stages: book.stages,
      bondCap: book.profile.bondCap,
      memoryId: newId("m")
    }, now);
    if (!result.ok) {
      const status = result.code === "CONFLICT" ? 409 : 400;
      return fail(result.message, status, result.code);
    }
    if (!result.unchanged) {
      const wrote = await env.DB.prepare(
        `UPDATE couple_pets SET
           revision = ?1, name = ?2, bond = ?3, fullness = ?4, pose = ?5, pose_at = ?6, pose_until = ?7, facing = ?8,
           follow_id = ?9, held_by = ?10, outfit_id = ?11, toy_id = ?12, nest_id = ?13, cooldowns_json = ?14, memories_json = ?15, updated_at = ?16
         WHERE couple_id = ?17 AND revision = ?18`
      ).bind(
        result.doc.revision,
        result.doc.name,
        result.doc.bond,
        result.doc.fullness,
        result.doc.pose,
        result.doc.poseAt,
        result.doc.poseUntil,
        result.doc.facing,
        result.doc.followId,
        result.doc.heldBy,
        result.doc.outfitId,
        result.doc.toyId,
        result.doc.nestId,
        JSON.stringify(result.doc.cooldowns),
        JSON.stringify(result.doc.memories),
        now,
        member.couple_id,
        doc.revision
      ).run();
      if (!saved(wrote)) return fail("猫咪刚刚有变化，请再看一次。", 409, "CONFLICT");
      if (raw.op === "rename") {
        await env.DB.prepare("UPDATE couple_spaces SET cat_name = ?1, updated_at = ?2 WHERE id = ?3 AND status = 'active'")
          .bind(result.doc.name, now, member.couple_id).run();
      }
      if (result.milestone) {
        await env.DB.prepare(
          "INSERT INTO couple_events (id, couple_id, actor_id, kind, detail, created_at) VALUES (?1, ?2, ?3, 'pet', ?4, ?5)"
        ).bind(newId("e"), member.couple_id, auth.user.id, result.milestone, now).run();
      }
    }
    if (!result.unchanged || result.echo) {
      try { await notify(env, member.couple_id, result.unchanged ? doc.revision : result.doc.revision, result.echo); } catch { /* 记录已经保存，通知失败时刷新仍能看到。 */ }
    }
    const shown = result.unchanged ? doc : result.doc;
    return json(viewOf(shown, book, result.message, now, auth.user.id, { unchanged: result.unchanged, partners, echo: result.echo }));
  } catch (error) {
    console.error("pet", String(error && error.message || error).replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email]"));
    return fail("这次没有完成", 500, "SERVER");
  }
}
