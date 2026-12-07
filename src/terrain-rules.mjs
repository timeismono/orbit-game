// ORBIT 第 17.4 阶段：多层立体地形规则（纯函数，无 DOM）。
// 服务端（world.js 规范化/校验地图地形）与客户端（map-engine.mjs 内联同版函数）
// 共用同一份规则。地形是新增数据层：缺省即"全平地 z=0"，与 17.4 之前等价，
// 已有地图不写 terrain_json 时行为不变。
//
// 地形单元字段语义（定死，可扩展）：
//   t:    grass | water | road | soil | sand   地形类型
//   z:    高度层整数 0..3
//   top:  顶部材质 id（grass | stone | soil | sand | water）
//   face: 立面材质 id（soil | cliff）
//   pass: walk | block | water                 通行属性
//   link: none | stairs | ramp | deck          连接结构
//   deckPeak: deck 格桥面拱高（层），缺省 0.85
// 地图级存储：world_maps.terrain_json = { version:1, default:{...}, cells:{"x,y":{...}} }
// cells 为稀疏存储，只写非默认格；单元格字段可只写与 default 不同的部分。
import { project, unproject, LEVEL_H } from "./render-iso.mjs";

export const TERRAIN_TYPES = ["grass", "water", "road", "soil", "sand"];
export const TERRAIN_LINKS = ["none", "stairs", "ramp", "deck"];
export const TERRAIN_DEFAULT_CELL = Object.freeze({
  t: "grass", z: 0, top: "grass", face: "soil", pass: "walk", link: "none", deckPeak: 0.85
});

function clampZ(value) {
  const z = Math.round(Number(value));
  if (!Number.isFinite(z)) return 0;
  return Math.min(3, Math.max(0, z));
}

function normalizeCell(raw, base) {
  const cell = Object.assign({}, base || TERRAIN_DEFAULT_CELL);
  if (!raw || typeof raw !== "object") return cell;
  if (TERRAIN_TYPES.includes(raw.t)) cell.t = raw.t;
  if (raw.z != null) cell.z = clampZ(raw.z);
  if (typeof raw.top === "string" && raw.top) cell.top = raw.top;
  if (typeof raw.face === "string" && raw.face) cell.face = raw.face;
  if (raw.pass === "walk" || raw.pass === "block" || raw.pass === "water") cell.pass = raw.pass;
  if (TERRAIN_LINKS.includes(raw.link)) cell.link = raw.link;
  if (Number.isFinite(Number(raw.deckPeak))) cell.deckPeak = Math.min(2, Math.max(0, Number(raw.deckPeak)));
  if (cell.t === "water" && raw.pass == null) cell.pass = "water";
  return cell;
}

// 把任意来源的地形数据（对象 / JSON 字符串 / 空）规范化成
// { version, default, cells }；无效或为空时返回 null（表示全默认平地）。
export function normalizeTerrain(raw) {
  let data = raw;
  if (typeof data === "string") {
    if (!data.trim()) return null;
    try { data = JSON.parse(data); } catch { return null; }
  }
  if (!data || typeof data !== "object") return null;
  const def = normalizeCell(data.default, null);
  const cells = {};
  if (data.cells && typeof data.cells === "object") {
    for (const [key, value] of Object.entries(data.cells)) {
      const match = /^(-?\d+),(-?\d+)$/.exec(key);
      if (!match) continue;
      cells[Number(match[1]) + "," + Number(match[2])] = normalizeCell(value, def);
    }
  }
  return { version: 1, default: def, cells };
}

// 解析一张地图的地形：map = { cols, rows, terrain }（terrain 为 normalizeTerrain
// 的结果、原始对象或 JSON 字符串均可）。返回查询接口对象。
export function parseTerrain(map) {
  const cols = Math.max(0, Math.floor(Number(map && map.cols) || 0));
  const rows = Math.max(0, Math.floor(Number(map && map.rows) || 0));
  const data = normalizeTerrain(map && map.terrain);
  const def = data ? data.default : Object.assign({}, TERRAIN_DEFAULT_CELL);
  const cells = new Map();
  let maxZ = def.z;
  let hasFeatures = false;
  if (data) {
    for (const [key, cell] of Object.entries(data.cells)) {
      cells.set(key, cell);
      if (cell.z > maxZ) maxZ = cell.z;
      if (cell.z !== def.z || cell.t !== def.t || cell.link !== def.link || cell.pass !== def.pass) hasFeatures = true;
    }
  }
  const inBounds = (x, y) => x >= 0 && y >= 0 && x < cols && y < rows;
  function cellAt(x, y) {
    const gx = Math.floor(Number(x));
    const gy = Math.floor(Number(y));
    if (!inBounds(gx, gy)) return def;
    return cells.get(gx + "," + gy) || def;
  }
  function heightAt(x, y) {
    return cellAt(x, y).z;
  }
  function isWater(x, y) {
    const cell = cellAt(x, y);
    return cell.t === "water" || cell.pass === "water";
  }
  function isDeck(x, y) {
    return cellAt(x, y).link === "deck";
  }
  // deck 格的桥面高度（层，可为小数）：沿桥身较长方向按正弦拱形插值，
  // 两端与岸齐平、桥心最高。x/y 为连续世界坐标。
  function deckHeightAt(x, y) {
    const gx = Math.floor(Number(x));
    const gy = Math.floor(Number(y));
    const cell = cellAt(gx, gy);
    if (cell.link !== "deck") return cell.z;
    let x0 = gx;
    let x1 = gx;
    while (cellAt(x0 - 1, gy).link === "deck") x0 -= 1;
    while (cellAt(x1 + 1, gy).link === "deck") x1 += 1;
    let y0 = gy;
    let y1 = gy;
    while (cellAt(gx, y0 - 1).link === "deck") y0 -= 1;
    while (cellAt(gx, y1 + 1).link === "deck") y1 += 1;
    const runX = x1 - x0 + 1;
    const runY = y1 - y0 + 1;
    let t;
    if (runX >= runY) t = (Number(x) - x0) / runX;
    else t = (Number(y) - y0) / runY;
    t = Math.min(1, Math.max(0, t));
    return cell.z + cell.deckPeak * Math.sin(Math.PI * t);
  }
  // 连续坐标处的有效高度：deck 格用桥面高度，其余用格子高度。
  function effectiveHeightAt(x, y) {
    const cell = cellAt(x, y);
    if (cell.link === "deck") return deckHeightAt(x, y);
    return cell.z;
  }
  return {
    cols, rows, default: def, maxZ, hasFeatures,
    inBounds, cellAt, heightAt, isWater, isDeck, deckHeightAt, effectiveHeightAt
  };
}

// 与 buildGrid 兼容的阻挡网格：water/block 格为 true，deck 格强制 false
// （桥面覆盖水面）。物体阻挡由调用方另行叠加。
export function buildTerrainGrid(terrain, cols, rows) {
  const blocked = Array.from({ length: rows }, () => Array(cols).fill(false));
  if (!terrain) return blocked;
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const cell = terrain.cellAt(x, y);
      if (cell.link === "deck") { blocked[y][x] = false; continue; }
      if (cell.pass === "block" || cell.pass === "water" || cell.t === "water") blocked[y][x] = true;
    }
  }
  return blocked;
}

// 相邻两格之间能否步行跨越（from/to 为整数格坐标）：
// - 任一格出界、水面（非 deck）或 block 不可；
// - 有效高度差 <= 0.51 视为同层可走（deck 拱面连续过渡包含在内）；
// - 高度差在 1 层附近（<= 1.51）时，必须任一格 link 为 stairs/ramp/deck；
// - 高度差 >= 2 层（悬崖）永远不可。
export function canStep(terrain, from, to) {
  if (!terrain) return false;
  if (!terrain.inBounds(from.x, from.y) || !terrain.inBounds(to.x, to.y)) return false;
  const a = terrain.cellAt(from.x, from.y);
  const b = terrain.cellAt(to.x, to.y);
  const aDeck = a.link === "deck";
  const bDeck = b.link === "deck";
  if ((b.t === "water" || b.pass === "water") && !bDeck) return false;
  if ((a.t === "water" || a.pass === "water") && !aDeck) return false;
  if (b.pass === "block" && !bDeck) return false;
  if (a.pass === "block" && !aDeck) return false;
  const ha = terrain.effectiveHeightAt(from.x + 0.5, from.y + 0.5);
  const hb = terrain.effectiveHeightAt(to.x + 0.5, to.y + 0.5);
  const diff = Math.abs(ha - hb);
  if (diff <= 0.51) return true;
  if (diff <= 1.51 && (a.link === "stairs" || a.link === "ramp" || b.link === "stairs" || b.link === "ramp" || aDeck || bDeck)) return true;
  return false;
}

// 地形 + 物体联合寻路（A*，四方向）。blockedObjects 为 buildGrid 风格的
// 物体阻挡网格（可为 null）。返回 { ok, path } 或 { ok:false, reason }，
// 与 findPath 的返回风格一致；路径为整数格序列（含起点与终点），不做平滑
// （地形台阶/桥面不能被直线平滑抄近路）。
export function findTerrainPath(terrain, blockedObjects, start, goal) {
  const cols = terrain ? terrain.cols : 0;
  const rows = terrain ? terrain.rows : 0;
  const inside = (p) => p.x >= 0 && p.y >= 0 && p.x < cols && p.y < rows;
  if (!inside(start) || !inside(goal)) return { ok: false, reason: "bounds" };
  const objectBlocked = (x, y) => !!(blockedObjects && blockedObjects[y] && blockedObjects[y][x]);
  const goalCell = terrain.cellAt(goal.x, goal.y);
  if (objectBlocked(goal.x, goal.y)) return { ok: false, reason: "blocked" };
  if ((goalCell.t === "water" || goalCell.pass === "water") && goalCell.link !== "deck") return { ok: false, reason: "blocked" };
  if (goalCell.pass === "block" && goalCell.link !== "deck") return { ok: false, reason: "blocked" };
  if (start.x === goal.x && start.y === goal.y) return { ok: true, path: [{ x: start.x, y: start.y }] };
  const key = (x, y) => y * cols + x;
  const open = [{ x: start.x, y: start.y, g: 0, f: Math.abs(goal.x - start.x) + Math.abs(goal.y - start.y) }];
  const came = new Map();
  const best = new Map([[key(start.x, start.y), 0]]);
  const seen = new Set();
  while (open.length) {
    open.sort((a, b) => a.f - b.f);
    const current = open.shift();
    const id = key(current.x, current.y);
    if (seen.has(id)) continue;
    seen.add(id);
    if (current.x === goal.x && current.y === goal.y) {
      const path = [{ x: goal.x, y: goal.y }];
      let cursor = id;
      while (came.has(cursor)) {
        cursor = came.get(cursor);
        path.push({ x: cursor % cols, y: Math.floor(cursor / cols) });
      }
      path.reverse();
      return { ok: true, path };
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nextCell = { x: current.x + dx, y: current.y + dy };
      if (!inside(nextCell)) continue;
      if (objectBlocked(nextCell.x, nextCell.y)) continue;
      if (!canStep(terrain, current, nextCell)) continue;
      const g = current.g + 1;
      const nid = key(nextCell.x, nextCell.y);
      if (best.has(nid) && best.get(nid) <= g) continue;
      best.set(nid, g);
      came.set(nid, id);
      open.push({ x: nextCell.x, y: nextCell.y, g, f: g + Math.abs(goal.x - nextCell.x) + Math.abs(goal.y - nextCell.y) });
    }
  }
  return { ok: false, reason: "unreachable" };
}

function pointInDiamond(wx, wy, x, y, z) {
  const t = project(x, y, z);
  const r = project(x + 1, y, z);
  const b = project(x + 1, y + 1, z);
  const l = project(x, y + 1, z);
  const pts = [t, r, b, l];
  let sign = 0;
  for (let i = 0; i < 4; i += 1) {
    const p = pts[i];
    const q = pts[(i + 1) % 4];
    const cross = (q.sx - p.sx) * (wy - p.sy) - (q.sy - p.sy) * (wx - p.sx);
    if (Math.abs(cross) < 1e-9) continue;
    const s = cross > 0 ? 1 : -1;
    if (sign === 0) sign = s;
    else if (s !== sign) return false;
  }
  return true;
}

// 高度感知命中：屏幕坐标 -> 世界坐标。逐格按其高度层投影菱形做包含判定，
// 命中多格时取 z 最高者（高地优先），同高取更靠南（x+y 大）者。
// sx/sy 为画布内像素坐标，cam 与 applyCam/screenToWorld 同规格。
// 返回 { x, y, z }（x/y 为该高度层平面上的连续世界坐标，已夹进命中格）。
export function screenToWorldH(sx, sy, cam, terrain) {
  const zoom = Number(cam && cam.zoom) > 0 ? Number(cam.zoom) : 1;
  const wx = (sx - (Number(cam && cam.cx) || 0)) / zoom + (Number(cam && cam.x) || 0);
  const wy = (sy - (Number(cam && cam.cy) || 0)) / zoom + (Number(cam && cam.y) || 0);
  if (!terrain || !terrain.hasFeatures) {
    const flat = unproject(wx, wy);
    return { x: flat.x, y: flat.y, z: 0 };
  }
  let best = null;
  for (let y = 0; y < terrain.rows; y += 1) {
    for (let x = 0; x < terrain.cols; x += 1) {
      const cell = terrain.cellAt(x, y);
      const z = cell.link === "deck" ? terrain.deckHeightAt(x + 0.5, y + 0.5) : cell.z;
      if (!pointInDiamond(wx, wy, x, y, z)) continue;
      const score = z * 1000 + (x + y);
      if (!best || score > best.score) best = { x, y, z, score };
    }
  }
  if (!best) {
    const flat = unproject(wx, wy);
    return { x: flat.x, y: flat.y, z: 0 };
  }
  const local = unproject(wx, wy + best.z * LEVEL_H);
  return {
    x: Math.min(best.x + 0.999, Math.max(best.x, local.x)),
    y: Math.min(best.y + 0.999, Math.max(best.y, local.y)),
    z: best.z
  };
}
