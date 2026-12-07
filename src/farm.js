import { STARTER_DUST } from "./build-rules.mjs";
import { applyFarm, growthOf } from "./farm-rules.mjs";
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
function readList(text) {
  try {
    const value = JSON.parse(text || "");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}
function resourceOf(row) {
  return {
    id: row.id,
    name: row.name,
    kind: row.kind,
    price: Number(row.price) || 0,
    starter: Number(row.starter) || 0,
    sort: Number(row.sort_order) || 0
  };
}
function plotOf(row) {
  return {
    id: row.id,
    name: row.name,
    mapId: row.map_id,
    x: Number(row.x) || 0,
    y: Number(row.y) || 0,
    kind: row.kind === "tree" ? "tree" : "soil",
    cost: readObject(row.cost_json, {}),
    defaultTilled: Number(row.default_tilled) === 1,
    sort: Number(row.sort_order) || 0
  };
}
function cropOf(row) {
  const stages = readList(row.stages_json).filter((stage) => stage && stage.id && Number(stage.ms) > 0);
  if (!stages.length || !row.seed_id || !row.yield_id || !(Number(row.yield_qty) > 0)) return null;
  return {
    id: row.id,
    name: row.name,
    kind: row.kind,
    seedId: row.seed_id,
    plotKind: row.plot_kind === "tree" ? "tree" : "soil",
    stages: stages.map((stage) => ({ id: String(stage.id), label: String(stage.label || stage.id), ms: Number(stage.ms) })),
    yieldId: row.yield_id,
    yieldQty: Number(row.yield_qty),
    waterBonusMs: Math.max(0, Number(row.water_bonus_ms) || 0),
    memory: row.memory_text || "",
    art: readObject(row.art_json, {}),
    sort: Number(row.sort_order) || 0
  };
}
function recipeOf(row) {
  const inputs = readObject(row.inputs_json, {});
  const outputQty = Number(row.output_qty) || 0;
  if (!outputQty || !row.output_id) return null;
  return {
    id: row.id,
    name: row.name,
    station: row.station || "workbench",
    inputs,
    outputType: row.output_type === "stock" ? "stock" : "resource",
    outputId: row.output_id,
    outputQty,
    sort: Number(row.sort_order) || 0
  };
}
function docOf(row) {
  const resources = readObject(row.resources_json, {});
  const farm = readObject(row.farm_json, {});
  const plots = farm.plots && typeof farm.plots === "object" && !Array.isArray(farm.plots) ? farm.plots : {};
  return {
    revision: Number(row.revision) || 0,
    dust: Number(row.dust) || 0,
    stock: readObject(row.stock_json, {}),
    resources,
    farm: {
      gatherAt: Number(farm.gatherAt) || 0,
      memories: Array.isArray(farm.memories) ? farm.memories : [],
      plots
    },
    // 第 17.5 阶段：星尘日收入计数（列不存在的旧库读为零值）。
    dustDay: {
      day: row.dust_day || "",
      harvest: Number(row.dust_harvest) || 0,
      craft: Number(row.dust_craft) || 0,
      checkin: Number(row.dust_checkin) || 0
    }
  };
}
function starterResources(list) {
  const bag = { ready: 1 };
  for (const item of list) if (item.starter > 0) bag[item.id] = item.starter;
  return bag;
}
function starterFarm(plots) {
  const book = {};
  for (const plot of plots) book[plot.id] = { tilled: !!plot.defaultTilled, cropId: "", plantedAt: 0, watered: false };
  return { gatherAt: 0, memories: [], plots: book };
}
function saved(result) {
  return !!(result && result.meta && result.meta.changes === 1);
}
function remainText(ms) {
  if (!ms) return "";
  const minutes = Math.ceil(ms / 60000);
  if (minutes < 60) return "大约还要 " + minutes + " 分钟";
  return "大约还要 " + Math.ceil(minutes / 60) + " 小时";
}
function costText(costs, names) {
  return Object.entries(costs || {}).filter(([, count]) => count > 0).map(([id, count]) => (names[id] || id) + " " + count).join("、");
}
async function memberOf(env, userId) {
  return env.DB.prepare(
    `SELECT m.couple_id FROM couple_members m
     JOIN couple_spaces s ON s.id = m.couple_id
     WHERE m.user_id = ?1 AND m.status = 'active' AND s.status = 'active'`
  ).bind(userId).first();
}
async function catalog(env) {
  const resources = await env.DB.prepare(
    "SELECT id, name, kind, price, starter, sort_order FROM world_resources ORDER BY sort_order, id"
  ).all();
  const plots = await env.DB.prepare(
    "SELECT id, name, map_id, x, y, kind, cost_json, default_tilled, sort_order FROM world_farm_plots ORDER BY sort_order, id"
  ).all();
  const crops = await env.DB.prepare(
    "SELECT id, name, kind, seed_id, plot_kind, stages_json, yield_id, yield_qty, water_bonus_ms, memory_text, art_json, sort_order FROM world_farm_crops ORDER BY sort_order, id"
  ).all();
  const recipes = await env.DB.prepare(
    "SELECT id, name, station, inputs_json, output_type, output_id, output_qty, sort_order FROM world_recipes ORDER BY sort_order, id"
  ).all();
  const rule = await env.DB.prepare(
    "SELECT cooldown_ms, grants_json FROM world_farm_rules WHERE id = 'gather'"
  ).first();
  return {
    resources: rowsOf(resources).map(resourceOf),
    plots: rowsOf(plots).map(plotOf),
    crops: rowsOf(crops).map(cropOf).filter(Boolean),
    recipes: rowsOf(recipes).map(recipeOf).filter(Boolean),
    gather: rule ? { cooldownMs: Number(rule.cooldown_ms) || 0, grants: readObject(rule.grants_json, {}) } : null
  };
}
async function ensureDoc(env, coupleId, book) {
  const now = Date.now();
  await env.DB.prepare(
    `INSERT OR IGNORE INTO couple_builds
      (couple_id, revision, stage, dust, floor_id, wall_id, stock_json, placed_json, updated_at)
     VALUES (?1, 0, 0, ?2, 'floor-wood', 'wall-plain', '{}', '[]', ?3)`
  ).bind(coupleId, STARTER_DUST, now).run();
  const read = async () => {
    try {
      return await env.DB.prepare(
        "SELECT revision, dust, stock_json, resources_json, farm_json, dust_day, dust_harvest, dust_craft, dust_checkin FROM couple_builds WHERE couple_id = ?1"
      ).bind(coupleId).first();
    } catch {
      // 星尘日计数列未写入的库（17.5 SQL 未执行）走旧列集。
      return env.DB.prepare(
        "SELECT revision, dust, stock_json, resources_json, farm_json FROM couple_builds WHERE couple_id = ?1"
      ).bind(coupleId).first();
    }
  };
  let row = await read();
  if (!row) return null;
  let doc = docOf(row);
  if (doc.resources.ready !== 1) {
    await env.DB.prepare(
      `UPDATE couple_builds SET resources_json = ?1, farm_json = ?2
       WHERE couple_id = ?3 AND resources_json NOT LIKE '%"ready":1%'`
    ).bind(JSON.stringify(starterResources(book.resources)), JSON.stringify(starterFarm(book.plots)), coupleId).run();
    row = await read();
    doc = row ? docOf(row) : null;
  }
  return doc;
}
function viewOf(doc, book, message, now, log) {
  const names = {};
  for (const item of book.resources) names[item.id] = item.name;
  const plots = book.plots.map((spec) => {
    const plot = doc.farm.plots[spec.id] || { tilled: false, cropId: "", plantedAt: 0, watered: false };
    const crop = book.crops.find((item) => item.id === plot.cropId) || null;
    const growth = growthOf(crop, plot, now);
    const shape = (crop && crop.art && crop.art[growth.ready ? "ready" : growth.stage]) || "soil";
    const actions = [];
    if (!plot.tilled) {
      const cost = costText(spec.cost, names);
      const affordable = Object.entries(spec.cost || {}).every(([id, count]) => (doc.resources[id] || 0) >= count);
      actions.push({ op: "reclaim", plotId: spec.id, label: "开垦" + spec.name + (cost ? " · " + cost : ""), enabled: affordable });
    } else if (!plot.cropId) {
      for (const item of book.crops.filter((entry) => entry.plotKind === spec.kind)) {
        actions.push({ op: "plant", plotId: spec.id, cropId: item.id, label: "种下" + item.name, enabled: (doc.resources[item.seedId] || 0) > 0 });
      }
    } else if (!growth.ready && !plot.watered) {
      actions.push({ op: "water", plotId: spec.id, label: "给" + (crop ? crop.name : "苗") + "浇水", enabled: true });
    } else if (growth.ready) {
      actions.push({ op: "harvest", plotId: spec.id, label: "收获" + (crop ? crop.name : ""), enabled: true });
    }
    const wait = remainText(growth.remainingMs);
    return {
      id: spec.id,
      name: spec.name,
      mapId: spec.mapId,
      x: spec.x,
      y: spec.y,
      kind: spec.kind,
      tilled: !!plot.tilled,
      cropId: plot.cropId || "",
      cropName: crop ? crop.name : "",
      stage: growth.stage,
      stageLabel: growth.label,
      remainingMs: growth.remainingMs,
      ready: growth.ready,
      watered: !!plot.watered,
      shape,
      line: spec.name + " · " + growth.label + (wait ? " · " + wait : ""),
      actions
    };
  });
  const resources = book.resources.filter((item) => item.id !== "dust").map((item) => ({
    id: item.id,
    name: item.name,
    kind: item.kind,
    price: item.price,
    count: doc.resources[item.id] || 0,
    buyLabel: item.price > 0 ? "买" + item.name + " " + item.price : "",
    buyEnabled: item.price > 0 && doc.dust >= item.price
  }));
  const recipes = book.recipes.map((recipe) => ({
    id: recipe.id,
    name: recipe.name,
    station: recipe.station,
    summary: costText(recipe.inputs, names) + " → " + recipe.name,
    enabled: Object.entries(recipe.inputs).every(([id, count]) => (doc.resources[id] || 0) >= count)
  }));
  const gatherWait = book.gather ? Math.max(0, book.gather.cooldownMs - (now - doc.farm.gatherAt)) : 0;
  return {
    ok: true,
    message: message || "",
    note: "离线也会生长。不需要打卡，错过也不会枯萎。",
    revision: doc.revision,
    dust: doc.dust,
    currency: { id: "dust", name: names.dust || "星尘", count: doc.dust },
    stock: doc.stock,
    resources,
    plots,
    recipes,
    gather: { label: gatherWait > 0 ? "过一会儿可以再拾取" : "拾取树枝和石子", enabled: gatherWait === 0, remainingMs: gatherWait },
    memories: doc.farm.memories.map((item) => ({ id: item.id, title: item.title, note: item.note, at: item.at })),
    log: log || [],
    serverNow: now
  };
}
async function readLog(env, coupleId, names) {
  const rows = await env.DB.prepare(
    `SELECT kind, resource_id, amount, reason, created_at FROM couple_resource_log
     WHERE couple_id = ?1 ORDER BY created_at DESC LIMIT 20`
  ).bind(coupleId).all();
  return rowsOf(rows).map((row) => {
    const name = names[row.resource_id] || row.resource_id;
    const amount = Number(row.amount) || 0;
    return {
      kind: row.kind === "gain" ? "gain" : "spend",
      resourceId: row.resource_id,
      name,
      amount,
      reason: row.reason,
      at: Number(row.created_at) || 0,
      text: (row.kind === "gain" ? "收入 " : "用掉 ") + name + " " + amount + " · " + row.reason
    };
  });
}
async function notify(env, coupleId, revision) {
  if (!env.ROOMS) return;
  const stub = env.ROOMS.get(env.ROOMS.idFromName(coupleId));
  await stub.fetch("https://orbit-room/build", {
    method: "POST",
    body: JSON.stringify({ type: "build", revision })
  });
}

export async function handleFarm(request, env) {
  if (request.method !== "GET" && request.method !== "POST") return fail("不支持的请求", 405, "METHOD");
  try {
    const auth = await currentAuth(request, env);
    if (!auth) return fail("请先登录", 401, "AUTH");
    const member = await memberOf(env, auth.user.id);
    if (!member) return fail("匹配之后才能一起种田", 403, "NOT_MEMBER");
    let book;
    try {
      book = await catalog(env);
    } catch {
      return fail("农场目录还没有写入当前数据库。", 500, "CATALOG");
    }
    if (!book.resources.length || !book.plots.length || !book.crops.length) return fail("农场目录还没有写入当前数据库。", 500, "CATALOG");
    const doc = await ensureDoc(env, member.couple_id, book);
    if (!doc) return fail("农田暂时没有准备好", 500, "SERVER");
    const names = {};
    for (const item of book.resources) names[item.id] = item.name;
    const now = Date.now();
    if (request.method === "GET") return json(viewOf(doc, book, "", now, await readLog(env, member.couple_id, names)));
    const text = await request.text();
    if (text.length > 2000) return fail("内容太长", 400, "LARGE");
    let op;
    try { op = JSON.parse(text); } catch { return fail("无法读取", 400, "BAD_JSON"); }
    const result = applyFarm(doc, op, {
      plots: book.plots,
      crops: book.crops,
      resources: book.resources,
      recipes: book.recipes,
      gather: book.gather,
      memoryId: newId("m")
    }, now);
    if (!result.ok) {
      const status = result.code === "CONFLICT" ? 409 : 400;
      return fail(result.message, status, result.code);
    }
    if (!result.unchanged) {
      let wrote = null;
      try {
        wrote = await env.DB.prepare(
          `UPDATE couple_builds
           SET revision = ?1, dust = ?2, stock_json = ?3, resources_json = ?4, farm_json = ?5,
               dust_day = ?6, dust_harvest = ?7, dust_craft = ?8, dust_checkin = ?9, updated_at = ?10
           WHERE couple_id = ?11 AND revision = ?12`
        ).bind(
          result.doc.revision,
          result.doc.dust,
          JSON.stringify(result.doc.stock),
          JSON.stringify(result.doc.resources),
          JSON.stringify(result.doc.farm),
          result.doc.dustDay.day,
          result.doc.dustDay.harvest,
          result.doc.dustDay.craft,
          result.doc.dustDay.checkin,
          now,
          member.couple_id,
          doc.revision
        ).run();
      } catch {
        wrote = await env.DB.prepare(
          `UPDATE couple_builds
           SET revision = ?1, dust = ?2, stock_json = ?3, resources_json = ?4, farm_json = ?5, updated_at = ?6
           WHERE couple_id = ?7 AND revision = ?8`
        ).bind(
          result.doc.revision,
          result.doc.dust,
          JSON.stringify(result.doc.stock),
          JSON.stringify(result.doc.resources),
          JSON.stringify(result.doc.farm),
          now,
          member.couple_id,
          doc.revision
        ).run();
      }
      if (!saved(wrote)) return fail("田里刚刚有变化，请再看一次。", 409, "CONFLICT");
      for (const line of result.logs) {
        if (!line || !(line.amount > 0)) continue;
        await env.DB.prepare(
          `INSERT INTO couple_resource_log
            (id, couple_id, actor_id, kind, resource_id, amount, reason, created_at)
           VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)`
        ).bind(newId("g"), member.couple_id, auth.user.id, line.kind, line.resourceId, line.amount, line.reason, now).run();
      }
      if (result.milestone) {
        await env.DB.prepare(
          "INSERT INTO couple_events (id, couple_id, actor_id, kind, detail, created_at) VALUES (?1, ?2, ?3, 'farm', ?4, ?5)"
        ).bind(newId("e"), member.couple_id, auth.user.id, result.message, now).run();
      }
      try { await notify(env, member.couple_id, result.doc.revision); } catch { /* 田已经保存，通知失败时刷新仍能看到。 */ }
    }
    const shown = result.unchanged ? doc : result.doc;
    return json(viewOf(shown, book, result.message, now, await readLog(env, member.couple_id, names)));
  } catch (error) {
    console.error("farm", String(error && error.message || error).replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email]"));
    return fail("农事暂时没有完成", 500, "SERVER");
  }
}
