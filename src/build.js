import { STARTER_DUST, applyBuild } from "./build-rules.mjs";
import { normalizeTerrain } from "./terrain-rules.mjs";
import { recordMoment } from "./life.js";
import { currentAuth, fail, json, newId } from "./session.js";

function rowsOf(result) {
  if (Array.isArray(result)) return result;
  return (result && result.results) || [];
}
function parseArt(text) {
  try {
    const art = JSON.parse(text || "");
    return art && typeof art === "object" ? art : { source: "placeholder", label: "临时", shape: "marker" };
  } catch {
    return { source: "placeholder", label: "临时", shape: "marker" };
  }
}
function numbers(text) {
  return String(text || "").split(",").map((item) => Number(item)).filter((item) => Number.isInteger(item));
}
function itemOf(row) {
  return {
    id: row.id,
    name: row.name,
    kind: row.kind,
    maps: String(row.map_ids || "").split(",").filter(Boolean),
    w: Number(row.w) || 1,
    h: Number(row.h) || 1,
    rotations: numbers(row.rotations),
    blocks: !!row.blocks,
    cost: Number(row.cost) || 0,
    unlockStage: Number(row.unlock_stage) || 0,
    art: parseArt(row.art_json),
    sort: Number(row.sort_order) || 0
  };
}
function surfaceOf(row) {
  return {
    id: row.id,
    kind: row.kind === "wall" ? "wall" : "floor",
    name: row.name,
    cost: Number(row.cost) || 0,
    unlockStage: Number(row.unlock_stage) || 0,
    art: parseArt(row.art_json),
    sort: Number(row.sort_order) || 0
  };
}
function stageOf(row) {
  return {
    id: Number(row.id) || 0,
    name: row.name,
    summary: row.summary,
    cost: Number(row.cost) || 0,
    placeLimit: Number(row.place_limit) || 0,
    status: row.status === "open" ? "open" : "planned"
  };
}
function docOf(row) {
  let stock = {};
  let placed = [];
  let terrain = {};
  try { stock = JSON.parse(row.stock_json || "{}") || {}; } catch { stock = {}; }
  try { placed = JSON.parse(row.placed_json || "[]") || []; } catch { placed = []; }
  try { terrain = JSON.parse(row.terrain_json || "{}") || {}; } catch { terrain = {}; }
  if (!stock || typeof stock !== "object" || Array.isArray(stock)) stock = {};
  if (!Array.isArray(placed)) placed = [];
  if (!terrain || typeof terrain !== "object" || Array.isArray(terrain)) terrain = {};
  return {
    revision: Number(row.revision) || 0,
    stage: Number(row.stage) || 0,
    dust: Number(row.dust) || 0,
    floorId: row.floor_id || "floor-wood",
    wallId: row.wall_id || "wall-plain",
    stock,
    placed,
    terrain
  };
}
async function memberOf(env, userId) {
  return env.DB.prepare(
    `SELECT m.couple_id FROM couple_members m
     JOIN couple_spaces s ON s.id = m.couple_id
     WHERE m.user_id = ?1 AND m.status = 'active' AND s.status = 'active'`
  ).bind(userId).first();
}
async function catalog(env) {
  const items = await env.DB.prepare(
    "SELECT id, name, kind, map_ids, w, h, rotations, blocks, cost, unlock_stage, art_json, sort_order FROM world_build_items ORDER BY sort_order, id"
  ).all();
  const surfaces = await env.DB.prepare(
    "SELECT id, kind, name, cost, unlock_stage, art_json, sort_order FROM world_build_surfaces ORDER BY sort_order, id"
  ).all();
  const stages = await env.DB.prepare(
    "SELECT id, name, summary, cost, place_limit, status FROM world_build_stages ORDER BY id"
  ).all();
  const blocks = await env.DB.prepare(
    "SELECT map_id, x, y, w, h FROM world_map_objects WHERE blocks = 1 OR layer = 'collision'"
  ).all();
  const mapBook = {};
  const terrainPacks = {};
  // 第 17.5 阶段：地形校验包（基础地形 + 关键点）。world_maps.terrain_json
  // 与 world_farm_plots 在未执行对应 SQL 的库上可能不存在，全部走降级：
  // 没有基础地形时按全平地校验，没有校验包的地图不开放地形编辑。
  let mapRows = [];
  try {
    const maps = await env.DB.prepare(
      "SELECT id, cols, rows, terrain_json FROM world_maps WHERE published = 1"
    ).all();
    mapRows = rowsOf(maps);
  } catch {
    const maps = await env.DB.prepare(
      "SELECT id, cols, rows FROM world_maps WHERE published = 1"
    ).all();
    mapRows = rowsOf(maps);
  }
  for (const row of mapRows) mapBook[row.id] = { cols: Number(row.cols) || 0, rows: Number(row.rows) || 0 };
  const blockers = {};
  for (const row of rowsOf(blocks)) {
    if (!blockers[row.map_id]) blockers[row.map_id] = [];
    blockers[row.map_id].push({ x: Number(row.x) || 0, y: Number(row.y) || 0, w: Number(row.w) || 1, h: Number(row.h) || 1 });
  }
  // 第 18.1 阶段：正式世界模板集合（yard-1/yard-2 双模板并存 + 室内）。
  // 校验包按每张模板自身的物体/农田推导，不写死任何一张图的坐标。
  const homeMaps = ["yard-1", "yard-2", "house-1"];
  const keyRows = await env.DB.prepare(
    "SELECT map_id, x, y, layer, interact_json FROM world_map_objects WHERE map_id IN ('yard-1', 'yard-2', 'house-1') AND (layer = 'interaction' OR layer = 'character')"
  ).all();
  const packOf = (mapId) => {
    if (!terrainPacks[mapId]) terrainPacks[mapId] = { data: null, door: null, guards: [], points: [] };
    return terrainPacks[mapId];
  };
  const seenPoint = new Set();
  const addPoint = (mapId, point, guard) => {
    const pack = packOf(mapId);
    const key = mapId + ":" + point.x + "," + point.y;
    if (!seenPoint.has(key)) {
      seenPoint.add(key);
      pack.points.push(point);
    }
    if (guard) pack.guards.push(point);
  };
  for (const row of mapRows) {
    if (!homeMaps.includes(row.id)) continue;
    packOf(row.id).data = normalizeTerrain(row.terrain_json || "");
  }
  for (const row of rowsOf(keyRows)) {
    const mapId = row.map_id;
    if (!homeMaps.includes(mapId)) continue;
    if (row.layer === "character") {
      addPoint(mapId, { x: Number(row.x) || 0, y: Number(row.y) || 0 }, true);
      continue;
    }
    let interact = null;
    try { interact = JSON.parse(row.interact_json || ""); } catch { interact = null; }
    const spot = interact && interact.spot;
    if (!spot || !Number.isInteger(spot.x) || !Number.isInteger(spot.y)) continue;
    const point = { x: spot.x, y: spot.y };
    addPoint(mapId, point, false);
    if (interact.type === "house") {
      packOf(mapId).door = point;
      packOf(mapId).guards.push(point);
    }
  }
  try {
    const plots = await env.DB.prepare(
      "SELECT map_id, x, y FROM world_farm_plots"
    ).all();
    for (const row of rowsOf(plots)) {
      if (!homeMaps.includes(row.map_id)) continue;
      addPoint(row.map_id, { x: Number(row.x) || 0, y: Number(row.y) || 0 }, false);
    }
  } catch { /* 农田目录未写入时跳过农田关键点。 */ }
  return {
    items: rowsOf(items).map(itemOf),
    surfaces: rowsOf(surfaces).map(surfaceOf),
    stages: rowsOf(stages).map(stageOf),
    maps: mapBook,
    blockers,
    terrain: terrainPacks
  };
}
async function ensureDoc(env, coupleId) {
  const now = Date.now();
  await env.DB.prepare(
    `INSERT OR IGNORE INTO couple_builds
      (couple_id, revision, stage, dust, floor_id, wall_id, stock_json, placed_json, updated_at)
     VALUES (?1, 0, 0, ?2, 'floor-wood', 'wall-plain', '{}', '[]', ?3)`
  ).bind(coupleId, STARTER_DUST, now).run();
  let row = null;
  try {
    row = await env.DB.prepare(
      "SELECT revision, stage, dust, floor_id, wall_id, stock_json, placed_json, terrain_json FROM couple_builds WHERE couple_id = ?1"
    ).bind(coupleId).first();
  } catch {
    // couple_builds.terrain_json 未写入的库（17.5 SQL 未执行）走旧列集。
    row = await env.DB.prepare(
      "SELECT revision, stage, dust, floor_id, wall_id, stock_json, placed_json FROM couple_builds WHERE couple_id = ?1"
    ).bind(coupleId).first();
  }
  return row ? docOf(row) : null;
}
// 第 18.1 阶段：供 world.js 的世界升级接口复用同一份建造目录/校验包。
export async function loadBuildCatalog(env) {
  return catalog(env);
}
export async function loadBuildDoc(env, coupleId) {
  return ensureDoc(env, coupleId);
}

function viewOf(doc, book, message) {
  const stage = book.stages.find((item) => item.id === doc.stage);
  return {
    ok: true,
    message: message || "",
    revision: doc.revision,
    stage: doc.stage,
    stageName: stage ? stage.name : "",
    placeLimit: stage ? stage.placeLimit : 0,
    dust: doc.dust,
    floorId: doc.floorId,
    wallId: doc.wallId,
    stock: doc.stock,
    placed: doc.placed,
    terrain: doc.terrain || {},
    catalog: book.items,
    surfaces: book.surfaces,
    stages: book.stages
  };
}
async function notify(env, coupleId, revision) {
  if (!env.ROOMS) return;
  const stub = env.ROOMS.get(env.ROOMS.idFromName(coupleId));
  await stub.fetch("https://orbit-room/build", {
    method: "POST",
    body: JSON.stringify({ type: "build", revision })
  });
}
function saved(result) {
  return !!(result && result.meta && result.meta.changes === 1);
}

export async function handleBuild(request, env) {
  if (request.method !== "GET" && request.method !== "POST") return fail("不支持的请求", 405, "METHOD");
  try {
    const auth = await currentAuth(request, env);
    if (!auth) return fail("请先登录", 401, "AUTH");
    const member = await memberOf(env, auth.user.id);
    if (!member) return fail("匹配之后才能一起布置", 403, "NOT_MEMBER");
    let book;
    try {
      book = await catalog(env);
    } catch {
      return fail("建造目录还没有写入当前数据库。", 500, "CATALOG");
    }
    if (!book.items.length || !book.stages.length) return fail("建造目录还没有写入当前数据库。", 500, "CATALOG");
    const doc = await ensureDoc(env, member.couple_id);
    if (!doc) return fail("家园布局暂时没有准备好", 500, "SERVER");
    if (request.method === "GET") return json(viewOf(doc, book));
    const text = await request.text();
    if (text.length > 2000) return fail("内容太长", 400, "LARGE");
    let op;
    try { op = JSON.parse(text); } catch { return fail("无法读取", 400, "BAD_JSON"); }
    const result = applyBuild(doc, op, {
      items: book.items,
      surfaces: book.surfaces,
      stages: book.stages,
      maps: book.maps,
      blockers: book.blockers,
      terrain: book.terrain,
      id: newId("p")
    });
    if (!result.ok) {
      const status = result.code === "CONFLICT" ? 409 : 400;
      return fail(result.message, status, result.code);
    }
    if (!result.unchanged) {
      let wrote = null;
      try {
        wrote = await env.DB.prepare(
          `UPDATE couple_builds
           SET revision = ?1, stage = ?2, dust = ?3, floor_id = ?4, wall_id = ?5,
               stock_json = ?6, placed_json = ?7, terrain_json = ?8, updated_at = ?9
           WHERE couple_id = ?10 AND revision = ?11`
        ).bind(
          result.doc.revision,
          result.doc.stage,
          result.doc.dust,
          result.doc.floorId,
          result.doc.wallId,
          JSON.stringify(result.doc.stock),
          JSON.stringify(result.doc.placed),
          JSON.stringify(result.doc.terrain || {}),
          Date.now(),
          member.couple_id,
          doc.revision
        ).run();
      } catch {
        wrote = await env.DB.prepare(
          `UPDATE couple_builds
           SET revision = ?1, stage = ?2, dust = ?3, floor_id = ?4, wall_id = ?5,
               stock_json = ?6, placed_json = ?7, updated_at = ?8
           WHERE couple_id = ?9 AND revision = ?10`
        ).bind(
          result.doc.revision,
          result.doc.stage,
          result.doc.dust,
          result.doc.floorId,
          result.doc.wallId,
          JSON.stringify(result.doc.stock),
          JSON.stringify(result.doc.placed),
          Date.now(),
          member.couple_id,
          doc.revision
        ).run();
      }
      if (!saved(wrote)) return fail("布局刚刚被改过，请再看一次。", 409, "CONFLICT");
      await env.DB.prepare(
        "INSERT INTO couple_events (id, couple_id, actor_id, kind, detail, created_at) VALUES (?1,?2,?3,'build','更新了家园布置',?4)"
      ).bind(newId("e"), member.couple_id, auth.user.id, Date.now()).run();
      if (op.op === "expand") {
        try { await recordMoment(env, member.couple_id, auth.user.id, "growth", "家园扩建", result.message || "家园扩建了。", Date.now()); } catch { /* 扩建已经保存。 */ }
      }
      try { await notify(env, member.couple_id, result.doc.revision); } catch { /* 布局已经保存，通知失败时刷新仍能看到。 */ }
    }
    return json(viewOf(result.doc, book, result.message));
  } catch (error) {
    console.error("build", String(error && error.message || error).replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email]"));
    return fail("建造暂时没有完成", 500, "SERVER");
  }
}
