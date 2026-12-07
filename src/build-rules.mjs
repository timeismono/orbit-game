export const STARTER_DUST = 60;

export function starterDoc() {
  return { revision: 0, stage: 0, dust: STARTER_DUST, floorId: "floor-wood", wallId: "wall-plain", stock: {}, placed: [] };
}

export function rotatedSize(item, rot) {
  const turn = Number(rot);
  if (!item || ![0, 90, 180, 270].includes(turn)) return null;
  if (!Array.isArray(item.rotations) || !item.rotations.includes(turn)) return null;
  const swap = turn === 90 || turn === 270;
  return { w: swap ? item.h : item.w, h: swap ? item.w : item.h, rot: turn };
}

export function cellsFor(x, y, w, h) {
  const cells = [];
  for (let dy = 0; dy < h; dy += 1) {
    for (let dx = 0; dx < w; dx += 1) cells.push({ x: x + dx, y: y + dy });
  }
  return cells;
}

function covers(block, x, y) {
  return x >= block.x && y >= block.y && x < block.x + block.w && y < block.y + block.h;
}

export function placementIssue(spec) {
  const size = rotatedSize(spec.item, spec.rot);
  if (!size) return "这个方向不能转。";
  if (!spec.item.maps.includes(spec.mapId)) return "这件东西不能放在这张场景。";
  if (!Number.isInteger(spec.x) || !Number.isInteger(spec.y)) return "只能放在格子上。";
  const map = spec.maps && spec.maps[spec.mapId];
  if (!map) return "没有这张地图。";
  const cells = cellsFor(spec.x, spec.y, size.w, size.h);
  if (cells.some((cell) => cell.x < 0 || cell.y < 0 || cell.x >= map.cols || cell.y >= map.rows)) return "已经到可放置范围外面了。";
  if (cells.some((cell) => (spec.blockers || []).some((block) => covers(block, cell.x, cell.y)))) return "这里有东西挡着。";
  for (const other of spec.placed || []) {
    if (other.id === spec.ignoreId || other.mapId !== spec.mapId) continue;
    const otherItem = spec.catalogById && spec.catalogById.get(other.itemId);
    const otherSize = otherItem && rotatedSize(otherItem, other.rot);
    if (!otherSize) continue;
    const used = new Set(cellsFor(other.x, other.y, otherSize.w, otherSize.h).map((cell) => cell.x + ":" + cell.y));
    if (cells.some((cell) => used.has(cell.x + ":" + cell.y))) return "和已经放下的东西重叠了。";
  }
  return "";
}

function cloneDoc(doc) {
  return {
    revision: doc.revision,
    stage: doc.stage,
    dust: doc.dust,
    floorId: doc.floorId,
    wallId: doc.wallId,
    stock: Object.assign({}, doc.stock || {}),
    placed: (doc.placed || []).map((item) => Object.assign({}, item))
  };
}

function fail(code, message) {
  return { ok: false, code, message, doc: null, unchanged: false };
}

function done(doc, message, unchanged) {
  return { ok: true, code: "", message, doc, unchanged: !!unchanged };
}

function untrusted(op) {
  return !!(op && (op.coupleId || op.dust != null || op.qty != null || op.balance != null || op.cost != null || op.items));
}

export function applyBuild(doc, op, ctx) {
  if (untrusted(op)) return fail("UNTRUSTED", "不能由客户端指定关系、数量或余额。");
  if (!doc || !Number.isInteger(doc.revision) || !op || op.revision !== doc.revision) return fail("CONFLICT", "布局刚刚被改过，请再看一次。");
  const next = cloneDoc(doc);
  const stage = (ctx.stages || []).find((item) => item.id === next.stage);
  if (!stage) return fail("STAGE", "当前阶段无法识别。");
  const items = ctx.items || [];
  const byId = new Map(items.map((item) => [item.id, item]));
  if (op.op === "place" || op.op === "move") {
    const moving = op.op === "move" ? next.placed.find((item) => item.id === op.placedId) : null;
    if (op.op === "move" && !moving) return fail("MISSING", "这件东西已经不在了。");
    const item = byId.get(op.op === "move" ? moving.itemId : op.itemId);
    if (!item) return fail("UNKNOWN", "目录里没有这件东西。");
    if (item.unlockStage > next.stage) return fail("LOCKED", "还没有解锁。");
    if (op.op === "place" && next.placed.length >= stage.placeLimit) return fail("LIMIT", "这一阶段已经放满了。");
    const issue = placementIssue({
      item,
      mapId: op.mapId,
      x: op.x,
      y: op.y,
      rot: op.rot,
      maps: ctx.maps,
      blockers: (ctx.blockers && ctx.blockers[op.mapId]) || [],
      placed: next.placed,
      ignoreId: moving ? moving.id : "",
      catalogById: byId
    });
    if (issue) return fail("BLOCKED", issue);
    const size = rotatedSize(item, op.rot);
    if (op.op === "place") {
      const owned = next.stock[item.id] || 0;
      if (owned > 0) {
        if (owned === 1) delete next.stock[item.id];
        else next.stock[item.id] = owned - 1;
      } else if (next.dust >= item.cost) next.dust -= item.cost;
      else return fail("NEED_DUST", "星尘不够，仓库里也没有这件。");
      next.placed.push({ id: ctx.id, itemId: item.id, mapId: op.mapId, x: op.x, y: op.y, rot: size.rot });
    } else {
      moving.mapId = op.mapId;
      moving.x = op.x;
      moving.y = op.y;
      moving.rot = size.rot;
    }
    next.revision += 1;
    return done(next, op.op === "place" ? "已经放下。" : "已经挪好。");
  }
  if (op.op === "recycle") {
    const index = next.placed.findIndex((item) => item.id === op.placedId);
    if (index < 0) return fail("MISSING", "这件东西已经不在了。");
    const [removed] = next.placed.splice(index, 1);
    next.stock[removed.itemId] = (next.stock[removed.itemId] || 0) + 1;
    next.revision += 1;
    return done(next, "已经收回仓库。");
  }
  if (op.op === "surface") {
    const surface = (ctx.surfaces || []).find((item) => item.id === op.surfaceId);
    if (!surface) return fail("UNKNOWN", "没有这款地板或墙纸。");
    if (surface.unlockStage > next.stage) return fail("LOCKED", "还没有解锁。");
    const current = surface.kind === "wall" ? next.wallId : next.floorId;
    if (current === surface.id) return done(next, "现在用的就是这款。", true);
    if (next.dust < surface.cost) return fail("NEED_DUST", "星尘不够。");
    next.dust -= surface.cost;
    if (surface.kind === "wall") next.wallId = surface.id;
    else next.floorId = surface.id;
    next.revision += 1;
    return done(next, surface.kind === "wall" ? "墙纸已换好。" : "地板已换好。");
  }
  if (op.op === "expand") {
    const upcoming = (ctx.stages || []).find((item) => item.id === next.stage + 1);
    if (!upcoming) return fail("MAX", "已经是目前的最高阶段。");
    if (upcoming.status !== "open") return fail("PLANNED", upcoming.name + "还没有开放。");
    if (next.dust < upcoming.cost) return fail("NEED_DUST", "还差 " + (upcoming.cost - next.dust) + " 星尘。");
    next.dust -= upcoming.cost;
    next.stage = upcoming.id;
    next.revision += 1;
    return done(next, "已经扩建为" + upcoming.name + "。");
  }
  return fail("UNKNOWN", "没有这个建造操作。");
}
