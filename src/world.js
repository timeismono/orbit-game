import { cleanText, currentAuth, fail, json, person } from "./session.js";
import { normalizeTerrain } from "./terrain-rules.mjs";
import { loadBuildCatalog, loadBuildDoc } from "./build.js";
import { migrateWorldDoc } from "./build-rules.mjs";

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
  try {
    return await env.DB.prepare(
      `SELECT m.couple_id, m.nick_name, m.avatar_url, s.name, s.anniversary, s.created_at, s.home_map
       FROM couple_members m
       JOIN couple_spaces s ON s.id = m.couple_id
       WHERE m.user_id = ?1 AND m.status = 'active' AND s.status = 'active'`
    ).bind(userId).first();
  } catch {
    // home_map 列尚未写入的旧库（18.1 SQL 未执行）：一律按 yard-1。
    const row = await env.DB.prepare(
      `SELECT m.couple_id, m.nick_name, m.avatar_url, s.name, s.anniversary, s.created_at
       FROM couple_members m
       JOIN couple_spaces s ON s.id = m.couple_id
       WHERE m.user_id = ?1 AND m.status = 'active' AND s.status = 'active'`
    ).bind(userId).first();
    if (row) row.home_map = "yard-1";

    return row;
  }
}
// 情侣当前正式世界模板：只认 yard-1/yard-2，其余一律回退 yard-1。
export function homeMapOf(member) {
  return member && member.home_map === "yard-2" ? "yard-2" : "yard-1";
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
  // 第 18.1 阶段：室内门口的回程目的地写死在 house-1 模板里（yard-1）。
  // yard-2 情侣从室内出来必须回到 yard-2，按请求者的 home_map 改写。
  if (map.id === "house-1") {
    try {
      const auth = await currentAuth(request, env);
      const member = auth ? await membership(env, auth.user.id) : null;
      if (homeMapOf(member) === "yard-2") {
        const door = objects.find((item) => item.id === "int-door");
        if (door && door.interact && door.interact.state) {
          door.interact.state = Object.assign({}, door.interact.state, { scene: "yard-2", spawn: { x: 2, y: 9 } });
        }
      }
    } catch { /* 改写失败时保持模板原样（回 yard-1）。 */ }
  }
  return json({
    ok: true,
    map: { id: map.id, name: map.name, cols: Number(map.cols), rows: Number(map.rows), tile: Number(map.tile) || 48, revision: Number(map.revision) || 1, terrain: normalizeTerrain(map.terrain_json) },
    objects
  });
}

// 第 18.1 阶段：正式世界升级（yard-1 -> yard-2）与回退。
// 预览只读；确认先由 migrateWorldDoc 纯函数裁决，裁决不通过不写任何数据；
// 写入顺序：存档快照 -> revision 守卫的 doc 更新 -> home_map 切换，
// 每一步都校验结果。回退按快照原样恢复 placed/stock/terrain 并切回旧模板。
// 客户端提交的 coupleId/余额/数量一律 UNTRUSTED（与建造同纪律）。
const WORLD_TARGET = "yard-2";
async function archiveOf(env, coupleId) {
  try {
    return await env.DB.prepare(
      "SELECT couple_id, from_map, placed_json, stock_json, terrain_json, created_at FROM couple_world_archive WHERE couple_id = ?1"
    ).bind(coupleId).first();
  } catch { return null; }
}
async function notifyBuild(env, coupleId, revision) {
  if (!env.ROOMS) return;
  try {
    const stub = env.ROOMS.get(env.ROOMS.idFromName(coupleId));
    await stub.fetch("https://orbit-room/build", { method: "POST", body: JSON.stringify({ type: "build", revision }) });
  } catch { /* 布局已经保存，通知失败时刷新仍能看到。 */ }
}
async function upgradeContext(env, member) {
  const book = await loadBuildCatalog(env);
  const doc = await loadBuildDoc(env, member.couple_id);
  return { book, doc };
}
async function upgradePreview(env, request) {
  const auth = await currentAuth(request, env);
  if (!auth) return fail("请先登录", 401, "AUTH");
  const member = await membership(env, auth.user.id);
  if (!member) return fail("匹配之后才能升级世界", 403, "NOT_MEMBER");
  const home = homeMapOf(member);
  const archive = await archiveOf(env, member.couple_id);
  if (home === WORLD_TARGET) return json({ ok: true, home, target: null, canRollback: !!archive });
  const { book, doc } = await upgradeContext(env, member);
  if (!doc) return fail("家园布局暂时没有准备好", 500, "SERVER");
  const plan = migrateWorldDoc(doc, home, WORLD_TARGET, book);
  if (!plan.ok) return json({ ok: true, home, target: WORLD_TARGET, available: false, message: plan.message });
  return json({
    ok: true, home, target: WORLD_TARGET, available: true,
    revision: doc.revision, dust: doc.dust, stage: doc.stage,
    report: plan.report,
    message: "星尘、阶段和仓库都会原样保留；放不下的家具会退回仓库，地形改动与新世界冲突的格会被放弃（见清单）。"
  });
}
async function upgradeApply(env, request) {
  const auth = await currentAuth(request, env);
  if (!auth) return fail("请先登录", 401, "AUTH");
  const member = await membership(env, auth.user.id);
  if (!member) return fail("匹配之后才能升级世界", 403, "NOT_MEMBER");
  const text = await request.text();
  if (text.length > 2000) return fail("内容太长", 400, "LARGE");
  let op;
  try { op = JSON.parse(text); } catch { return fail("无法读取", 400, "BAD_JSON"); }
  if (!op || op.coupleId || op.dust != null || op.balance != null || op.qty != null) {
    return fail("不能由客户端指定关系、数量或余额。", 400, "UNTRUSTED");
  }
  const home = homeMapOf(member);
const { book, doc } = await upgradeContext(env, member);
  if (!doc) return fail("家园布局暂时没有准备好", 500, "SERVER");
  if (!Number.isInteger(op.revision) || op.revision !== doc.revision) {
    return fail("布局刚刚被改过，请再看一次。", 409, "CONFLICT");
  }
  if (op.op === "rollback") {
    const archive = await archiveOf(env, member.couple_id);
    if (!archive || home !== WORLD_TARGET) return fail("没有可以回退的存档。", 400, "NO_ARCHIVE");
    const wrote = await env.DB.prepare(
      `UPDATE couple_builds SET placed_json = ?1, stock_json = ?2, terrain_json = ?3, revision = ?4, updated_at = ?5
       WHERE couple_id = ?6 AND revision = ?7`
    ).bind(archive.placed_json, archive.stock_json, archive.terrain_json, doc.revision + 1, Date.now(), member.couple_id, doc.revision).run();
    if (!(wrote && wrote.meta && wrote.meta.changes === 1)) return fail("布局刚刚被改过，请再看一次。", 409, "CONFLICT");
    await env.DB.prepare("UPDATE couple_spaces SET home_map = ?1 WHERE id = ?2").bind(archive.from_map, member.couple_id).run();
    await env.DB.prepare("DELETE FROM couple_world_archive WHERE couple_id = ?1").bind(member.couple_id).run();
    await notifyBuild(env, member.couple_id, doc.revision + 1);
    return json({ ok: true, home: archive.from_map, revision: doc.revision + 1, message: "已经回到原来的庭院，家具、地形和仓库都按升级前恢复。" });
  }
  if (op.op !== "apply") return fail("没有这个操作。", 400, "UNKNOWN");
  if (home === WORLD_TARGET) return fail("已经在新世界里了。", 400, "ALREADY");
  // plan 由纯函数裁决：不通过则不写任何数据。
  const plan = migrateWorldDoc(doc, home, WORLD_TARGET, book);
  if (!plan.ok) return fail(plan.message, 400, "MIGRATION_BLOCKED");
  const current = await env.DB.prepare(
    "SELECT placed_json, stock_json, terrain_json FROM couple_builds WHERE couple_id = ?1"
  ).bind(member.couple_id).first();
  if (!current) return fail("家园布局暂时没有准备好", 500, "SERVER");
  await env.DB.prepare(
    `INSERT OR REPLACE INTO couple_world_archive (couple_id, from_map, placed_json, stock_json, terrain_json, created_at)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6)`
  ).bind(member.couple_id, home, current.placed_json, current.stock_json, current.terrain_json, Date.now()).run();
  const wrote = await env.DB.prepare(
    `UPDATE couple_builds SET placed_json = ?1, stock_json = ?2, terrain_json = ?3, revision = ?4, updated_at = ?5
     WHERE couple_id = ?6 AND revision = ?7`
  ).bind(JSON.stringify(plan.placed), JSON.stringify(plan.stock), JSON.stringify(plan.terrain), doc.revision + 1, Date.now(), member.couple_id, doc.revision).run();
  if (!(wrote && wrote.meta && wrote.meta.changes === 1)) {
    await env.DB.prepare("DELETE FROM couple_world_archive WHERE couple_id = ?1").bind(member.couple_id).run();
    return fail("布局刚刚被改过，请再看一次。", 409, "CONFLICT");
  }
  await env.DB.prepare("UPDATE couple_spaces SET home_map = ?1 WHERE id = ?2").bind(WORLD_TARGET, member.couple_id).run();
  await notifyBuild(env, member.couple_id, doc.revision + 1);
  return json({ ok: true, home: WORLD_TARGET, revision: doc.revision + 1, report: plan.report, message: "新世界已经准备好，刷新页面就能进去。" });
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
  if (path === "/api/world/upgrade") {
    try {
      if (request.method === "GET") return await upgradePreview(env, request);
      if (request.method === "POST") return await upgradeApply(env, request);
      return fail("不支持的请求", 405, "METHOD");
    } catch (error) {
      console.error("world-upgrade", String(error && error.message || error).replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email]"));
      return fail("世界升级暂时没有完成", 500, "SERVER");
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
        mapId: homeMapOf(member),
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
