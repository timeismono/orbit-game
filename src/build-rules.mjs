import { canStep, normalizeTerrain, parseTerrain, TERRAIN_LINKS, TERRAIN_TYPES } from "./terrain-rules.mjs";

export const STARTER_DUST = 60;

// 第 17.5 阶段：地形编辑与星尘日收入常量（数值口径见 DEVELOPMENT_STATUS 17.5）。
export const TERRAIN_EDIT_COST = 2;
export const TERRAIN_EDIT_MAX_Z = 2;
export const DUST_INCOME = {
  harvest: { amount: 2, cap: 10 },
  craft: { amount: 1, cap: 5 },
  checkin: { amount: 1, cap: 1 }
};

// 与 life-rules 的 dayKey 同口径：北京时间（UTC+8）的日期串。
export function dustDayKey(now) {
  const shifted = new Date(Number(now) + 8 * 3600 * 1000);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const d = String(shifted.getUTCDate()).padStart(2, "0");
  return y + "-" + m + "-" + d;
}

export function emptyDustDay() {
  return { day: "", harvest: 0, craft: 0, checkin: 0 };
}

// 跨日则计数清零并切换到今天；同日原样保留。纯函数，不改入参。
export function rollDustDay(state, now) {
  const day = dustDayKey(now);
  if (state && state.day === day) {
    return {
      day,
      harvest: Math.max(0, Number(state.harvest) || 0),
      craft: Math.max(0, Number(state.craft) || 0),
      checkin: Math.max(0, Number(state.checkin) || 0)
    };
  }
  return { day, harvest: 0, craft: 0, checkin: 0 };
}

// 星尘日收入裁决：kind = harvest | craft | checkin。返回 { award, state }，
// award 已按每日上限截断；state 为应落库的新计数（跨日重置也会体现在
// state.day 上，由调用方决定是否持久化）。
export function applyDustAward(state, kind, now) {
  const next = rollDustDay(state, now);
  const rule = DUST_INCOME[kind];
  if (!rule) return { award: 0, state: next };
  const award = Math.max(0, Math.min(rule.amount, rule.cap - (next[kind] || 0)));
  next[kind] = (next[kind] || 0) + award;
  return { award, state: next };
}

export function starterDoc() {
  return { revision: 0, stage: 0, dust: STARTER_DUST, floorId: "floor-wood", wallId: "wall-plain", stock: {}, placed: [], terrain: {} };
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
  if (spec.terrain && spec.item.kind !== "bridge") {
    for (const cell of cells) {
      const t = spec.terrain.cellAt(cell.x, cell.y);
      if ((t.t === "water" || t.pass === "water") && t.link !== "deck") return "不能放在水里。";
      if (t.pass === "block" && t.link !== "deck") return "这块地放不了东西。";
    }
  }
  return "";
}

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// 有效地形数据：地图基础地形 + 情侣 terrain 编辑 + 已放置桥梁/台阶的叠加层，
// 合并成一份可直接喂给 parseTerrain 的 { version, default, cells }。
// 语义（旧世界存档格式定义）：桥占格 link=deck 且可步行，台阶占格 link=stairs。
// 20.0 起本文件是该语义的唯一实现（客户端镜像已随旧引擎删除）。
export function effectiveTerrainData(baseTerrain, edits, placed, catalogById, mapId) {
  const base = normalizeTerrain(baseTerrain);
  const def = base ? base.default : { t: "grass", z: 0, top: "grass", face: "soil", pass: "walk", link: "none", deckPeak: 0.85 };
  const cells = {};
  if (base) for (const [key, cell] of Object.entries(base.cells)) cells[key] = Object.assign({}, cell);
  const applyCell = (key, patch) => {
    const cell = Object.assign({}, cells[key] || def);
    if (patch.z != null && Number.isFinite(Number(patch.z))) cell.z = Math.min(3, Math.max(0, Math.round(Number(patch.z))));
    if (patch.t && TERRAIN_TYPES.includes(patch.t)) {
      cell.t = patch.t;
      if (patch.t === "water") cell.pass = "water";
      else if (cell.pass === "water") cell.pass = "walk";
    }
    if (patch.link && TERRAIN_LINKS.includes(patch.link)) cell.link = patch.link;
    if (patch.pass === "walk" || patch.pass === "block" || patch.pass === "water") cell.pass = patch.pass;
    cells[key] = cell;
  };
  if (edits && typeof edits === "object") {
    for (const [key, patch] of Object.entries(edits)) {
      if (!/^-?\d+,-?\d+$/.test(key) || !patch || typeof patch !== "object") continue;
      applyCell(key, patch);
    }
  }
  for (const entry of placed || []) {
    if (!entry || entry.mapId !== mapId) continue;
    const item = catalogById && catalogById.get(entry.itemId);
    if (!item || (item.kind !== "bridge" && item.kind !== "stairs")) continue;
    const size = rotatedSize(item, entry.rot);
    if (!size) continue;
    for (const cell of cellsFor(entry.x, entry.y, size.w, size.h)) {
      if (item.kind === "bridge") applyCell(cell.x + "," + cell.y, { link: "deck", pass: "walk" });
      else applyCell(cell.x + "," + cell.y, { link: "stairs" });
    }
  }
  return { version: 1, default: def, cells };
}

// 物体阻挡网格（模板挡格 + 已放置的挡路物），供连通性 flood fill 使用。
function objectGrid(map, blockers, placed, catalogById, mapId, ignoreId) {
  const grid = Array.from({ length: map.rows }, () => Array(map.cols).fill(false));
  const mark = (x, y, w, h) => {
    for (let dy = 0; dy < h; dy += 1) {
      for (let dx = 0; dx < w; dx += 1) {
        const gx = x + dx;
        const gy = y + dy;
        if (gx >= 0 && gy >= 0 && gx < map.cols && gy < map.rows) grid[gy][gx] = true;
      }
    }
  };
  for (const block of blockers || []) mark(block.x, block.y, block.w, block.h);
  for (const entry of placed || []) {
    if (!entry || entry.id === ignoreId || entry.mapId !== mapId) continue;
    const item = catalogById && catalogById.get(entry.itemId);
    if (!item || !item.blocks) continue;
    const size = rotatedSize(item, entry.rot);
    if (size) mark(entry.x, entry.y, size.w, size.h);
  }
  return grid;
}

// 从住宅入口（door）出发按 canStep flood fill，返回可达格集合。
export function floodVisited(parsed, grid, door) {
  const visited = new Set();
  if (!door || !parsed) return visited;
  visited.add(door.x + "," + door.y);
  const queue = [{ x: door.x, y: door.y }];
  while (queue.length) {
    const cur = queue.shift();
    for (const [dx, dy] of DIRS) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      const key = nx + "," + ny;
      if (visited.has(key)) continue;
      if (nx < 0 || ny < 0 || nx >= parsed.cols || ny >= parsed.rows) continue;
      if (grid[ny][nx]) continue;
      if (!canStep(parsed, cur, { x: nx, y: ny })) continue;
      visited.add(key);
      queue.push({ x: nx, y: ny });
    }
  }
  return visited;
}

// 连通性验证（对比语义：不得新增断连）。beforeVisited 为操作前同一
// flood 的可达集（调用方用操作前的有效地图算好传入）；操作前可达的
// 关键点（住宅入口/农田区/出生点/互动点）、已放置物的站立格（挡路物
// 的相邻格）与占格（不挡路物），操作后必须仍可达，否则拒绝。
// 操作前就不可达的区域（如对岸未架桥的空地）不影响编辑本侧地形。
// beforeVisited 缺省时按「全部都必须可达」的严格语义处理。
export function connectivityIssue(parsed, grid, pack, placed, catalogById, mapId, full, beforeVisited) {
  const door = pack && pack.door;
  if (!door || !parsed) return "";
  const visited = floodVisited(parsed, grid, door);
  const wasReachable = (key) => !beforeVisited || beforeVisited.has(key);
  void full;
  for (const point of (pack && pack.points) || []) {
    const key = point.x + "," + point.y;
    if (wasReachable(key) && !visited.has(key)) return "这样改会把重要的地方隔开。";
  }
  for (const entry of placed || []) {
    if (!entry || entry.mapId !== mapId) continue;
    const item = catalogById && catalogById.get(entry.itemId);
    if (!item) continue;
    const size = rotatedSize(item, entry.rot);
    if (!size) continue;
    const cells = cellsFor(entry.x, entry.y, size.w, size.h);
    if (!item.blocks) {
      if (cells.some((cell) => wasReachable(cell.x + "," + cell.y) && !visited.has(cell.x + "," + cell.y))) return "这样改会把已经放下的东西隔开。";
      continue;
    }
    const around = new Set();
    for (const cell of cells) {
      for (const [dx, dy] of DIRS) {
        const nx = cell.x + dx;
        const ny = cell.y + dy;
        if (nx < 0 || ny < 0 || nx >= parsed.cols || ny >= parsed.rows) continue;
        if (cells.some((other) => other.x === nx && other.y === ny)) continue;
        around.add(nx + "," + ny);
      }
    }
    const reachableBefore = [...around].some((key) => wasReachable(key));
    if (around.size && reachableBefore && ![...around].some((key) => visited.has(key))) return "这样改会把已经放下的东西隔开。";
  }
  return "";
}

// 桥梁跨度验证：占格必须全是水面（或已是 deck），两端外侧一格必须是
// 可步行陆地且与桥面端点高差 ≤1。
export function bridgeIssue(parsed, item, x, y, rot) {
  const size = rotatedSize(item, rot);
  if (!size) return "这个方向不能转。";
  const cells = cellsFor(x, y, size.w, size.h);
  for (const cell of cells) {
    const t = parsed.cellAt(cell.x, cell.y);
    if (!((t.t === "water" || t.pass === "water") || t.link === "deck")) return "桥只能架在水面上。";
  }
  const baseZ = parsed.cellAt(cells[0].x, cells[0].y).z;
  const ends = size.w >= size.h
    ? [{ x: x - 1, y }, { x: x + size.w, y }]
    : [{ x, y: y - 1 }, { x, y: y + size.h }];
  for (const end of ends) {
    if (!parsed.inBounds(end.x, end.y)) return "桥的一头没有落到岸上。";
    const t = parsed.cellAt(end.x, end.y);
    if (t.t === "water" || t.pass === "water" || t.pass === "block") return "桥的一头没有落到岸上。";
    if (Math.abs(t.z - baseZ) > 1) return "桥的两头和岸的高差太大了。";
  }
  return "";
}

// 台阶位置验证：台阶格本身或任一相邻格与它高差恰为 1。
export function stairsIssue(parsed, x, y) {
  const cell = parsed.cellAt(x, y);
  if (cell.t === "water" || cell.pass === "water") return "台阶不能放在水里。";
  for (const [dx, dy] of DIRS) {
    const nx = x + dx;
    const ny = y + dy;
    if (!parsed.inBounds(nx, ny)) continue;
    if (Math.abs(parsed.cellAt(nx, ny).z - cell.z) === 1) return "";
  }
  return "台阶要放在有一格落差的边上。";
}

// 第 18.1 阶段：正式世界模板迁移（yard-1 -> yard-2）的纯函数裁决。
// 输入情侣当前 doc 与双模板校验包（ctx 与 applyBuild 同构：items/maps/
// blockers/terrain），输出迁移后的 placed/stock/terrain 与逐件报告。
// 规则（DECISIONS 18.1）：已放置物同坐标在新模板合法则平移保留，非法退回
// 仓库并列明原因；地形编辑与新模板不冲突则保留，冲突逐格列明放弃；
// 迁移结果必须通过新模板的连通性全覆盖校验，否则整次迁移不成立
// （调用方不得写库）。星尘、阶段、资源、农田等一概不动。
export function migrateWorldDoc(doc, fromMap, toMap, ctx) {
  const failPlan = (message) => ({ ok: false, message, placed: null, stock: null, terrain: null, report: null });
  if (!doc || fromMap === toMap) return failPlan("已经在这个世界里了。");
  const items = ctx.items || [];
  const byId = new Map(items.map((item) => [item.id, item]));
  const toPack = ctx.terrain && ctx.terrain[toMap];
  const toSpec = ctx.maps && ctx.maps[toMap];
  if (!toPack || !toSpec) return failPlan("新世界还没有准备好。");
  const toBlockers = (ctx.blockers && ctx.blockers[toMap]) || [];
  const toBase = parseTerrain({ cols: toSpec.cols, rows: toSpec.rows, terrain: toPack.data });
  const guardCells = new Set((toPack.guards || []).map((point) => point.x + "," + point.y));
  // ---- 地形编辑逐格判定 ----
  const keptEdits = {};
  const dropTerrain = [];
  const fromEdits = (doc.terrain || {})[fromMap] || {};
  for (const [key, patch] of Object.entries(fromEdits)) {
    const match = /^(-?\d+),(-?\d+)$/.exec(key);
    if (!match || !patch || typeof patch !== "object") { dropTerrain.push(key); continue; }
    const x = Number(match[1]);
    const y = Number(match[2]);
    if (x < 0 || y < 0 || x >= toSpec.cols || y >= toSpec.rows) { dropTerrain.push(key); continue; }
    const base = toBase.cellAt(x, y);
    if (base.t === "water" || base.pass === "water" || base.link === "deck") { dropTerrain.push(key); continue; }
    if (patch.z != null && (base.link === "stairs" || base.link === "ramp")) { dropTerrain.push(key); continue; }
    if (patch.link && base.link !== "none") { dropTerrain.push(key); continue; }
    if (patch.z != null && guardCells.has(key) && patch.z !== base.z) { dropTerrain.push(key); continue; }
    if (patch.z != null && toBlockers.some((block) => covers(block, x, y))) { dropTerrain.push(key); continue; }
    const clean = {};
    if (patch.z != null && Number.isFinite(Number(patch.z))) clean.z = Math.min(TERRAIN_EDIT_MAX_Z, Math.max(0, Math.round(Number(patch.z))));
    if (patch.t && ["grass", "soil", "sand", "road"].includes(patch.t)) clean.t = patch.t;
    if (patch.link && ["none", "stairs", "ramp"].includes(patch.link)) clean.link = patch.link;
    if (Object.keys(clean).length) keptEdits[key] = clean;
    else dropTerrain.push(key);
  }
  // ---- 已放置物逐件判定 ----
  const stock = Object.assign({}, doc.stock || {});
  const keptPlaced = [];
  const keepPlaced = [];
  const returnPlaced = [];
  const passthrough = [];
  const effParsed = () => parseTerrain({
    cols: toSpec.cols,
    rows: toSpec.rows,
    terrain: effectiveTerrainData(toPack.data, keptEdits, keptPlaced, byId, toMap)
  });
  for (const entry of doc.placed || []) {
    if (!entry || entry.mapId !== fromMap) { if (entry) passthrough.push(Object.assign({}, entry)); continue; }
    const item = byId.get(entry.itemId);
    if (!item) {
      stock[entry.itemId] = (stock[entry.itemId] || 0) + 1;
      returnPlaced.push({ id: entry.id, itemId: entry.itemId, name: entry.itemId, reason: "目录里已经没有这件东西。" });
      continue;
    }
    const parsed = effParsed();
    let issue = placementIssue({
      item, mapId: toMap, x: entry.x, y: entry.y, rot: entry.rot,
      maps: ctx.maps, blockers: toBlockers, placed: keptPlaced, ignoreId: "", catalogById: byId, terrain: parsed
    });
    if (!issue && item.kind === "bridge") issue = bridgeIssue(parsed, item, entry.x, entry.y, entry.rot);
    if (!issue && item.kind === "stairs") issue = stairsIssue(parsed, entry.x, entry.y);
    if (issue) {
      stock[item.id] = (stock[item.id] || 0) + 1;
      returnPlaced.push({ id: entry.id, itemId: item.id, name: item.name, reason: issue });
      continue;
    }
    const moved = Object.assign({}, entry, { mapId: toMap });
    keptPlaced.push(moved);
    keepPlaced.push({ id: entry.id, itemId: item.id, name: item.name });
  }
  // ---- 迁移后连通性全覆盖校验（新模板的关键点必须全部可达） ----
  const finalParsed = effParsed();
  const grid = objectGrid(toSpec, toBlockers, keptPlaced, byId, toMap, "");
  const visited = floodVisited(finalParsed, grid, toPack.door);
  for (const point of toPack.points || []) {
    if (!visited.has(point.x + "," + point.y)) return failPlan("升级后有重要的地方会被隔开，已取消升级，存档没有变化。");
  }
  const terrain = cloneTerrain(doc.terrain);
  delete terrain[fromMap];
  if (Object.keys(keptEdits).length) terrain[toMap] = keptEdits;
  else delete terrain[toMap];
  return {
    ok: true,
    message: "新世界准备好了。",
    placed: passthrough.concat(keptPlaced),
    stock,
    terrain,
    report: {
      keepPlaced,
      returnPlaced,
      keepTerrain: Object.keys(keptEdits).length,
      dropTerrain
    }
  };
}

function cloneDoc(doc) {
  return {
    revision: doc.revision,
    stage: doc.stage,
    dust: doc.dust,
    floorId: doc.floorId,
    wallId: doc.wallId,
    stock: Object.assign({}, doc.stock || {}),
    placed: (doc.placed || []).map((item) => Object.assign({}, item)),
    terrain: cloneTerrain(doc.terrain)
  };
}

// 情侣地形编辑层深拷贝：{ [mapId]: { "x,y": { z?, t?, link? } } }。
// 旧存档没有 terrain 字段时按空编辑处理。
export function cloneTerrain(raw) {
  const out = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [mapId, cells] of Object.entries(raw)) {
    if (!cells || typeof cells !== "object" || Array.isArray(cells)) continue;
    const copy = {};
    for (const [key, cell] of Object.entries(cells)) {
      if (cell && typeof cell === "object" && !Array.isArray(cell)) copy[key] = Object.assign({}, cell);
    }
    out[mapId] = copy;
  }
  return out;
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
    const size = rotatedSize(item, op.rot);
    // 第 17.5 阶段：地形感知校验。ctx.terrain[mapId] 为该图的校验包
    // （基础地形 + 关键点），缺省时退回 17.4 之前的纯平面规则。
    const pack = (ctx.terrain && ctx.terrain[op.mapId]) || null;
    const mapSpec = ctx.maps && ctx.maps[op.mapId];
    let effParsed = null;
    if (pack && mapSpec) {
      const others = op.op === "move" ? next.placed.filter((entry) => entry.id !== moving.id) : next.placed;
      effParsed = parseTerrain({
        cols: mapSpec.cols,
        rows: mapSpec.rows,
        terrain: effectiveTerrainData(pack.data, (next.terrain || {})[op.mapId], others, byId, op.mapId)
      });
    }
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
      catalogById: byId,
      terrain: effParsed
    });
    if (issue) return fail("BLOCKED", issue);
    if (effParsed && size && item.kind === "bridge") {
      const span = bridgeIssue(effParsed, item, op.x, op.y, op.rot);
      if (span) return fail("BRIDGE_SPAN", span);
    }
    if (effParsed && size && item.kind === "stairs") {
      const flat = stairsIssue(effParsed, op.x, op.y);
      if (flat) return fail("STAIRS_FLAT", flat);
    }
    if (effParsed && size && (item.kind === "bridge" || item.kind === "stairs")) {
      // 放下桥/台阶后关键点仍须连通（桥面与台阶计入有效地图）。
      const trial = op.op === "move"
        ? next.placed.map((entry) => entry.id === moving.id ? Object.assign({}, entry, { mapId: op.mapId, x: op.x, y: op.y, rot: size.rot }) : entry)
        : next.placed.concat([{ id: "__trial", itemId: item.id, mapId: op.mapId, x: op.x, y: op.y, rot: size.rot }]);
      const trialParsed = parseTerrain({
        cols: mapSpec.cols,
        rows: mapSpec.rows,
        terrain: effectiveTerrainData(pack.data, (next.terrain || {})[op.mapId], trial, byId, op.mapId)
      });
      const beforeParsed = parseTerrain({
        cols: mapSpec.cols,
        rows: mapSpec.rows,
        terrain: effectiveTerrainData(pack.data, (next.terrain || {})[op.mapId], next.placed, byId, op.mapId)
      });
      const beforeVisited = floodVisited(beforeParsed, objectGrid(mapSpec, (ctx.blockers && ctx.blockers[op.mapId]) || [], next.placed, byId, op.mapId, ""), pack.door);
      const trap = connectivityIssue(trialParsed, objectGrid(mapSpec, (ctx.blockers && ctx.blockers[op.mapId]) || [], trial, byId, op.mapId, ""), pack, trial, byId, op.mapId, false, beforeVisited);
      if (trap) return fail("TERRAIN_TRAP", trap);
    }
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
    const target = next.placed[index];
    const targetItem = byId.get(target.itemId);
    const pack = (ctx.terrain && ctx.terrain[target.mapId]) || null;
    if (pack && targetItem && (targetItem.kind === "bridge" || targetItem.kind === "stairs")) {
      // 收走桥/台阶可能把对岸隔开：先按收走后的有效地图验连通性。
      const rest = next.placed.filter((entry) => entry.id !== target.id);
      const mapSpec = ctx.maps && ctx.maps[target.mapId];
      if (mapSpec) {
        const restParsed = parseTerrain({
          cols: mapSpec.cols,
          rows: mapSpec.rows,
          terrain: effectiveTerrainData(pack.data, (next.terrain || {})[target.mapId], rest, byId, target.mapId)
        });
        const withParsed = parseTerrain({
          cols: mapSpec.cols,
          rows: mapSpec.rows,
          terrain: effectiveTerrainData(pack.data, (next.terrain || {})[target.mapId], next.placed, byId, target.mapId)
        });
        const beforeVisited = floodVisited(withParsed, objectGrid(mapSpec, (ctx.blockers && ctx.blockers[target.mapId]) || [], next.placed, byId, target.mapId, ""), pack.door);
        const trap = connectivityIssue(restParsed, objectGrid(mapSpec, (ctx.blockers && ctx.blockers[target.mapId]) || [], rest, byId, target.mapId, ""), pack, rest, byId, target.mapId, false, beforeVisited);
        if (trap) return fail("TERRAIN_TRAP", "先留着它，对岸还有地方要过去。");
      }
    }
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
  if (op.op === "terrain") {
    const pack = (ctx.terrain && ctx.terrain[op.mapId]) || null;
    const mapSpec = ctx.maps && ctx.maps[op.mapId];
    if (!pack || !mapSpec) return fail("MAP", "这张场景不能改地形。");
    const x = op.x;
    const y = op.y;
    if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= mapSpec.cols || y >= mapSpec.rows) return fail("BOUNDS", "已经到可放置范围外面了。");
    const key = x + "," + y;
    for (const entry of next.placed) {
      if (entry.mapId !== op.mapId) continue;
      const placedItem = byId.get(entry.itemId);
      const placedSize = placedItem && rotatedSize(placedItem, entry.rot);
      if (placedSize && cellsFor(entry.x, entry.y, placedSize.w, placedSize.h).some((cell) => cell.x === x && cell.y === y)) {
        return fail("BUILDING_SUNK", "这格上面有东西，先把它挪开。");
      }
    }
    if (((ctx.blockers && ctx.blockers[op.mapId]) || []).some((block) => covers(block, x, y))) {
      return fail("BUILDING_SUNK", "这格上面有建筑，不能改地形。");
    }
    const editsBefore = (next.terrain || {})[op.mapId] || {};
    const baseParsed = parseTerrain({ cols: mapSpec.cols, rows: mapSpec.rows, terrain: pack.data });
    const beforeParsed = parseTerrain({
      cols: mapSpec.cols,
      rows: mapSpec.rows,
      terrain: effectiveTerrainData(pack.data, editsBefore, next.placed, byId, op.mapId)
    });
    const current = beforeParsed.cellAt(x, y);
    const baseCell = baseParsed.cellAt(x, y);
    let patch = null;
    if (op.set && typeof op.set === "object" && !Array.isArray(op.set)) {
      if (op.set.clear === true) patch = { clear: true };
      else {
        patch = {};
        if (op.set.z != null && Number.isFinite(Number(op.set.z))) patch.z = Math.min(TERRAIN_EDIT_MAX_Z, Math.max(0, Math.round(Number(op.set.z))));
        if (op.set.t && ["grass", "soil", "sand", "road"].includes(op.set.t)) patch.t = op.set.t;
        if (op.set.link && ["none", "stairs", "ramp"].includes(op.set.link)) patch.link = op.set.link;
        if (!Object.keys(patch).length) patch = null;
      }
    } else if (op.dz === 1 || op.dz === -1) {
      patch = { z: Math.min(TERRAIN_EDIT_MAX_Z, Math.max(0, current.z + op.dz)) };
    }
    if (!patch) return fail("BAD", "没有说清要怎么改。");
    const guardCells = new Set(((pack && pack.guards) || []).map((point) => point.x + "," + point.y));
    if (patch.clear !== true && patch.z != null && patch.z !== current.z && guardCells.has(key)) {
      return fail("TERRAIN_TRAP", "入口和出生点不能改高低。");
    }
    const prevEdit = editsBefore[key] || null;
    let nextEdit = null;
    if (patch.clear !== true) {
      nextEdit = Object.assign({}, prevEdit || {});
      for (const field of ["z", "t", "link"]) {
        if (patch[field] == null) continue;
        if (patch[field] === baseCell[field]) delete nextEdit[field];
        else nextEdit[field] = patch[field];
      }
      if (!Object.keys(nextEdit).length) nextEdit = null;
    }
    if (JSON.stringify(prevEdit) === JSON.stringify(nextEdit)) return done(next, "这格已经是这样了。", true);
    if (next.dust < TERRAIN_EDIT_COST) return fail("NEED_DUST", "星尘不够。");
    const edits = Object.assign({}, editsBefore);
    if (nextEdit) edits[key] = nextEdit;
    else delete edits[key];
    if (!next.terrain) next.terrain = {};
    next.terrain[op.mapId] = edits;
    const afterParsed = parseTerrain({
      cols: mapSpec.cols,
      rows: mapSpec.rows,
      terrain: effectiveTerrainData(pack.data, edits, next.placed, byId, op.mapId)
    });
    const beforeVisited = floodVisited(beforeParsed, objectGrid(mapSpec, (ctx.blockers && ctx.blockers[op.mapId]) || [], next.placed, byId, op.mapId, ""), pack.door);
    const trap = connectivityIssue(afterParsed, objectGrid(mapSpec, (ctx.blockers && ctx.blockers[op.mapId]) || [], next.placed, byId, op.mapId, ""), pack, next.placed, byId, op.mapId, true, beforeVisited);
    if (trap) return fail("TERRAIN_TRAP", trap);
    next.dust -= TERRAIN_EDIT_COST;
    next.revision += 1;
    return done(next, "地形改好了。");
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
