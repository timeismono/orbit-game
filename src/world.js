import { cleanText, currentAuth, fail, json, person } from "./session.js";
import { normalizeTerrain } from "./terrain-rules.mjs";

function rowsOf(result) {
  if (Array.isArray(result)) return result;
  return (result && result.results) || [];
}
function daysSince(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr || "")) return null;
  const start = Date.parse(dateStr + "T00:00:00+08:00");
  if (!Number.isFinite(start)) return null;
  return Math.max(0, Math.floor((Date.now() - start) / 86400000));
}
function daysSinceMs(ms) {
  const start = Number(ms);
  if (!Number.isFinite(start) || start <= 0) return null;
  return Math.max(0, Math.floor((Date.now() - start) / 86400000));
}
async function membership(env, userId) {
  return env.DB.prepare(
    `SELECT m.couple_id, m.nick_name, m.avatar_url, s.name, s.anniversary, s.created_at
     FROM couple_members m
     JOIN couple_spaces s ON s.id = m.couple_id
     WHERE m.user_id = ?1 AND m.status = 'active' AND s.status = 'active'`
  ).bind(userId).first();
}
async function partnerOf(env, coupleId, userId) {
  const row = await env.DB.prepare(
    `SELECT u.nick_name, u.emoji, u.avatar_url, m.nick_name AS space_nick, m.avatar_url AS space_avatar
     FROM couple_members m
     JOIN users u ON u.id = m.user_id
     WHERE m.couple_id = ?1 AND m.user_id != ?2 AND m.status = 'active'`
  ).bind(coupleId, userId).first();
  if (!row) return null;
  return person(row, row.space_nick, row.space_avatar);
}
async function latestActivity(env, coupleId) {
  const row = await env.DB.prepare(
    `SELECT detail, created_at FROM couple_events
     WHERE couple_id = ?1 AND detail != ''
     ORDER BY created_at DESC LIMIT 1`
  ).bind(coupleId).first();
  if (!row) return null;
  return { text: cleanText(row.detail, 80), createdAt: row.created_at };
}
async function placeCatalog(env) {
  try {
    const result = await env.DB.prepare(
      `SELECT id, legacy_key, legacy_name, name, summary, status, sort_order
       FROM world_places ORDER BY sort_order, id`
    ).all();
    return {
      ready: true,
      places: rowsOf(result).map((row) => ({
        id: row.id,
        legacyKey: row.legacy_key,
        legacyName: row.legacy_name || "",
        name: row.name,
        summary: row.summary,
        status: row.status || "planned",
        sort: row.sort_order
      }))
    };
  } catch {
    return { ready: false, places: [] };
  }
}
function relationState(membership, invite) {
  if (membership) return "bound";
  if (invite) return "inviting";
  return "solo";
}
async function activeInvite(env, userId) {
  const invite = await env.DB.prepare(
    "SELECT id, expires_at FROM couple_invites WHERE issuer_id = ?1 AND status = 'active' ORDER BY created_at DESC LIMIT 1"
  ).bind(userId).first();
  if (!invite || invite.expires_at <= Date.now()) return null;
  return invite;
}

function artOf(text) {
  if (!text) return { source: "placeholder", label: "临时", shape: "marker" };
  try {
    const art = JSON.parse(text);
    return art && typeof art === "object" ? art : { source: "placeholder", label: "临时", shape: "marker" };
  } catch {
    return { source: "placeholder", label: "临时", shape: "marker" };
  }
}
function interactOf(text) {
  if (!text) return null;
  try {
    const value = JSON.parse(text);
    return value && typeof value === "object" ? value : null;
  } catch {
    return null;
  }
}
async function mapResponse(env, request) {
  const wanted = new URL(request.url).searchParams.get("id") || "yard-1";
  if (!/^[a-z0-9-]{1,40}$/.test(wanted)) return fail("没有这张地图", 404, "MAP_MISSING");
  let map = null;
  try {
    map = await env.DB.prepare(
      "SELECT id, name, revision, cols, rows, tile, cells, terrain_json FROM world_maps WHERE id = ?1 AND published = 1"
    ).bind(wanted).first();
  } catch {
    // terrain_json 列尚未写入的旧库：退回不带地形的查询，地形按全平地处理。
    try {
      map = await env.DB.prepare(
        "SELECT id, name, revision, cols, rows, tile, cells FROM world_maps WHERE id = ?1 AND published = 1"
      ).bind(wanted).first();
    } catch {
      return json({ ok: true, map: null, objects: [] });
    }
  }
  if (!map) return fail("没有这张地图", 404, "MAP_MISSING");
  const lines = String(map.cells || "").replace(/\r/g, "").split("\n").filter((line) => line.length);
  if (lines.length !== Number(map.rows) || lines.some((line) => line.length !== Number(map.cols))) {
    return fail("地图数据无法阅读", 500, "MAP_INVALID");
  }
  const objects = [];
  for (let y = 0; y < lines.length; y += 1) {
    for (let x = 0; x < lines[y].length; x += 1) {
      objects.push({
        id: map.id + ":terrain:" + x + ":" + y,
        layer: "terrain",
        kind: lines[y][x] === "," ? "wood" : "grass",
        name: lines[y][x] === "," ? "地板" : "草地",
        x, y, w: 1, h: 1, z: 0, blocks: false, interact: null,
        art: lines[y][x] === ","
          ? { source: "placeholder", label: "临时", shape: "wood", fill: "#e7d3b8", ink: "#c4a484" }
          : { source: "placeholder", label: "临时", shape: "grass", fill: "#d7e4c4", ink: "#8eaa72" }
      });
    }
  }
  const rows = await env.DB.prepare(
    "SELECT id, layer, kind, name, x, y, w, h, z, blocks, interact_json, art_json FROM world_map_objects WHERE map_id = ?1"
  ).bind(map.id).all();
  for (const row of rowsOf(rows)) {
    objects.push({
      id: row.id,
      layer: row.layer,
      kind: row.kind,
      name: row.name,
      x: Number(row.x) || 0,
      y: Number(row.y) || 0,
      w: Number(row.w) || 1,
      h: Number(row.h) || 1,
      z: Number(row.z) || 0,
      blocks: !!row.blocks,
      interact: interactOf(row.interact_json),
      art: artOf(row.art_json)
    });
  }
  return json({
    ok: true,
    map: { id: map.id, name: map.name, cols: Number(map.cols), rows: Number(map.rows), tile: Number(map.tile) || 48, revision: Number(map.revision) || 1, terrain: normalizeTerrain(map.terrain_json) },
    objects
  });
}

export async function handleWorld(request, env, path) {
  if (request.method === "GET" && path === "/api/world/map") {
    try {
      return await mapResponse(env, request);
    } catch (error) {
      console.error("world-map", String(error && error.message || error).replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email]"));
      return fail("地图暂时没有连上", 500, "SERVER");
    }
  }
  if (request.method !== "GET" || path !== "/api/world") return fail("接口不存在", 404, "NOT_FOUND");
  try {
    const catalog = await placeCatalog(env);
    const auth = await currentAuth(request, env);
    if (!auth) {
      return json({ ok: true, state: "guest", user: null, home: null, activity: null, placesReady: catalog.ready, places: catalog.places });
    }
    const member = await membership(env, auth.user.id);
    const invite = member ? null : await activeInvite(env, auth.user.id);
    const state = relationState(member, invite);
    if (!member) {
      return json({
        ok: true,
        state,
        user: person(auth.user),
        home: null,
        activity: null,
        placesReady: catalog.ready,
        places: catalog.places
      });
    }
    const partner = await partnerOf(env, member.couple_id, auth.user.id);
    const anniversary = member.anniversary || "";
    const anniversaryDays = daysSince(anniversary);
    const days = anniversaryDays == null ? daysSinceMs(member.created_at) : anniversaryDays;
    return json({
      ok: true,
      state,
      user: person(auth.user),
      home: {
        name: member.name || "",
        me: person(auth.user, member.nick_name, member.avatar_url),
        partner,
        days,
        daysLabel: anniversaryDays == null ? "相伴天数" : "相爱天数",
        daysSource: anniversaryDays == null ? "created" : "anniversary"
      },
      activity: await latestActivity(env, member.couple_id),
      placesReady: catalog.ready,
      places: catalog.places
    });
  } catch (error) {
    console.error("world", String(error && error.message || error).replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email]"));
    return fail("小世界暂时没有连上", 500, "SERVER");
  }
}
