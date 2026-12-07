import { applyDustAward } from "./build-rules.mjs";

const BANNED = ["coupleId", "qty", "amount", "dust", "balance", "cost", "items", "plantedAt", "resources", "yield", "stock", "ready", "gatherAt", "dustDay", "dustHarvest", "dustCraft", "dustCheckin", "lastDustDay"];

function clone(doc) {
  return {
    revision: doc.revision,
    dust: doc.dust,
    stock: Object.assign({}, doc.stock || {}),
    resources: Object.assign({}, doc.resources || {}),
    farm: {
      gatherAt: doc.farm && doc.farm.gatherAt || 0,
      memories: ((doc.farm && doc.farm.memories) || []).map((item) => Object.assign({}, item)),
      plots: Object.fromEntries(Object.entries((doc.farm && doc.farm.plots) || {}).map(([id, plot]) => [id, Object.assign({}, plot)]))
    },
    // 第 17.5 阶段：星尘日收入计数（与 build/life 共用 couple_builds 三列）。
    dustDay: {
      day: (doc.dustDay && doc.dustDay.day) || "",
      harvest: Math.max(0, Number(doc.dustDay && doc.dustDay.harvest) || 0),
      craft: Math.max(0, Number(doc.dustDay && doc.dustDay.craft) || 0),
      checkin: Math.max(0, Number(doc.dustDay && doc.dustDay.checkin) || 0)
    }
  };
}
function fail(code, message) {
  return { ok: false, code, message, doc: null, logs: [], unchanged: false };
}
function done(doc, message, logs, unchanged, milestone) {
  return { ok: true, code: "", message, doc, logs: logs || [], unchanged: !!unchanged, milestone: !!milestone };
}
function banned(op) {
  return !!(op && BANNED.some((key) => op[key] != null));
}
function have(resources, id) {
  return resources[id] || 0;
}
function spend(resources, id, count, logs, reason) {
  if (have(resources, id) < count) return false;
  const left = have(resources, id) - count;
  if (left === 0) delete resources[id];
  else resources[id] = left;
  logs.push({ kind: "spend", resourceId: id, amount: count, reason });
  return true;
}
function gain(resources, id, count, logs, reason) {
  resources[id] = have(resources, id) + count;
  logs.push({ kind: "gain", resourceId: id, amount: count, reason });
}
export function growthOf(crop, plot, now) {
  if (!plot || !plot.cropId || !crop) return { stage: "empty", label: plot && plot.tilled ? "空着" : "还没开垦", remainingMs: 0, ready: false };
  const elapsed = Math.max(0, now - (plot.plantedAt || now)) + (plot.watered ? crop.waterBonusMs : 0);
  let cursor = 0;
  for (const stage of crop.stages) {
    cursor += stage.ms;
    if (elapsed < cursor) return { stage: stage.id, label: stage.label, remainingMs: cursor - elapsed, ready: false };
  }
  return { stage: "ready", label: "可以收获", remainingMs: 0, ready: true };
}
function payCosts(resources, costs, logs, reason) {
  for (const [id, count] of Object.entries(costs || {})) {
    if (have(resources, id) < count) return false;
  }
  for (const [id, count] of Object.entries(costs || {})) spend(resources, id, count, logs, reason);
  return true;
}

export function applyFarm(doc, op, ctx, now) {
  if (banned(op)) return fail("UNTRUSTED", "不能由客户端指定数量、时间或余额。");
  if (!doc || !Number.isInteger(doc.revision) || !op || op.revision !== doc.revision) return fail("CONFLICT", "田里刚刚有变化，请再看一次。");
  const next = clone(doc);
  const logs = [];
  const plots = ctx.plots || [];
  const crops = ctx.crops || [];
  const resources = ctx.resources || [];
  if (op.op === "reclaim") {
    const spec = plots.find((item) => item.id === op.plotId);
    const plot = spec && next.farm.plots[spec.id];
    if (!spec || !plot) return fail("MISSING", "没有这块地。");
    if (plot.tilled) return done(next, "这块地已经开过了。", [], true);
    if (!payCosts(next.resources, spec.cost, logs, "开垦")) return fail("NEED", "材料不够，先不用急着开。");
    plot.tilled = true;
    next.revision += 1;
    return done(next, "地已经松开了。", logs);
  }
  if (op.op === "plant") {
    const spec = plots.find((item) => item.id === op.plotId);
    const crop = crops.find((item) => item.id === op.cropId);
    const plot = spec && next.farm.plots[spec.id];
    if (!spec || !plot || !crop) return fail("MISSING", "没有这块地或这种苗。");
    if (!plot.tilled) return fail("UNTILLED", "先把地松开。");
    if (plot.cropId) return fail("BUSY", "这里已经有苗了。");
    if (crop.plotKind !== spec.kind) return fail("KIND", "这种苗不适合这块地。");
    if (!spend(next.resources, crop.seedId, 1, logs, "播种")) return fail("NEED", "种子不够。");
    plot.cropId = crop.id;
    plot.plantedAt = now;
    plot.watered = false;
    next.revision += 1;
    return done(next, "种下去了。离线时也会慢慢长。", logs);
  }
  if (op.op === "water") {
    const spec = plots.find((item) => item.id === op.plotId);
    const plot = spec && next.farm.plots[spec.id];
    const crop = plot && crops.find((item) => item.id === plot.cropId);
    if (!plot || !crop) return fail("MISSING", "这里没有需要浇的苗。");
    if (growthOf(crop, plot, now).ready) return done(next, "已经可以收获了。", [], true);
    if (plot.watered) return done(next, "已经浇过了，不浇也会熟。", [], true);
    plot.watered = true;
    next.revision += 1;
    return done(next, "浇过了，会稍微快一点。不浇也不会枯。", logs);
  }
  if (op.op === "harvest") {
    const spec = plots.find((item) => item.id === op.plotId);
    const plot = spec && next.farm.plots[spec.id];
    const crop = plot && crops.find((item) => item.id === plot.cropId);
    if (!plot || !crop) return fail("MISSING", "这里没有可以收的东西。");
    if (!growthOf(crop, plot, now).ready) return fail("EARLY", "还没熟。刷新也不会变多。");
    gain(next.resources, crop.yieldId, crop.yieldQty, logs, "收获");
    // 第 17.5 阶段：收获成熟作物给星尘（每日上限见 build-rules DUST_INCOME）。
    const harvestAward = applyDustAward(next.dustDay, "harvest", now);
    next.dustDay = harvestAward.state;
    if (harvestAward.award > 0) {
      next.dust += harvestAward.award;
      logs.push({ kind: "gain", resourceId: "dust", amount: harvestAward.award, reason: "收获" });
    }
    const seen = next.farm.memories.some((item) => item.cropId === crop.id);
    if (!seen && crop.memory) {
      next.farm.memories.push({ id: ctx.memoryId, cropId: crop.id, title: crop.memory, note: crop.name, at: now });
      next.farm.memories = next.farm.memories.slice(-8);
    }
    plot.cropId = "";
    plot.plantedAt = 0;
    plot.watered = false;
    next.revision += 1;
    return done(next, seen ? "收下了。" : crop.memory, logs, false, !seen && !!crop.memory);
  }
  if (op.op === "buy") {
    const item = resources.find((entry) => entry.id === op.resourceId);
    if (!item || !item.price) return fail("MISSING", "这个不能买。");
    if (next.dust < item.price) return fail("NEED", "星尘不够。");
    next.dust -= item.price;
    gain(next.resources, item.id, 1, logs, "购买");
    logs.push({ kind: "spend", resourceId: "dust", amount: item.price, reason: "购买" });
    next.revision += 1;
    return done(next, "买了一份" + item.name + "。", logs);
  }
  if (op.op === "craft") {
    const recipe = (ctx.recipes || []).find((item) => item.id === op.recipeId);
    if (!recipe || recipe.station !== "workbench") return fail("MISSING", "工作台没有这个做法。");
    if (!payCosts(next.resources, recipe.inputs, logs, "制作")) return fail("NEED", "材料还不够，可以慢慢攒。");
    if (recipe.outputType === "stock") next.stock[recipe.outputId] = (next.stock[recipe.outputId] || 0) + recipe.outputQty;
    else gain(next.resources, recipe.outputId, recipe.outputQty, logs, "制作");
    // 第 17.5 阶段：工作台制作完成给星尘（每日上限见 build-rules DUST_INCOME）。
    const craftAward = applyDustAward(next.dustDay, "craft", now);
    next.dustDay = craftAward.state;
    if (craftAward.award > 0) {
      next.dust += craftAward.award;
      logs.push({ kind: "gain", resourceId: "dust", amount: craftAward.award, reason: "制作" });
    }
    next.revision += 1;
    return done(next, "做成了" + recipe.name + "。", logs);
  }
  if (op.op === "gather") {
    const rule = ctx.gather;
    if (!rule) return fail("MISSING", "现在没有可拾取的东西。");
    const wait = rule.cooldownMs - (now - next.farm.gatherAt);
    if (wait > 0) return done(next, "过一会儿再来就好，错过也不会惩罚。", [], true);
    next.farm.gatherAt = now;
    for (const [id, count] of Object.entries(rule.grants || {})) gain(next.resources, id, count, logs, "拾取");
    next.revision += 1;
    return done(next, "捡到了一点木料和石子。", logs);
  }
  return fail("UNKNOWN", "没有这个农事。");
}
