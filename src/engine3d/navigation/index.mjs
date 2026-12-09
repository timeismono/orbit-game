// ============================================================
// ORBIT 3.0 · engine3d/navigation
// 职责：基于体素站立面的网格寻路：可行走列判定（站立面存在、
// 净空足够、相邻落差 ≤1）与 A* 查询、路径平滑（视线裁剪）。
// 供点击寻路与后续宠物 AI 共用。纯逻辑（不依赖 three）。
// 依赖方向：voxel、physics。
// 阶段：第 20.1 —— 真实实现（替换 20.0 骨架）。
// ============================================================
import { isLiquid, isSolid } from "../voxel/index.mjs";

export const MODULE = Object.freeze({
  name: "navigation",
  stage: "20.1",
  dependsOn: Object.freeze(["voxel", "physics"])
});

/** 角色通过一列所需的净空（方块数）。 */
export const CLEARANCE = 2;

/**
 * 某列是否可站立行走：有实体站立面、站立面上方 CLEARANCE 格
 * 无实体阻挡（液体也不算阻挡净空，但水列本身不可站立）。
 */
export function isWalkable(world, x, z) {
  const stand = world.standHeight(x, z);
  if (stand === null) return false;
  for (let i = 0; i < CLEARANCE; i += 1) {
    const id = world.get(x, stand + i, z);
    if (isSolid(id)) return false;
  }
  return true;
}

function key(x, z) { return x + "," + z; }

/**
 * A* 寻路（列网格，8 方向；斜向需两正交邻居均可走防穿角）。
 * start/goal 为方块列坐标 {x, z}。返回世界坐标路径点数组
 * （列中心 + 站立面高度），或 { ok:false, reason }。
 */
export function findPath(world, start, goal) {
  if (!isWalkable(world, goal.x, goal.z)) {
    // 目标不可站立：若目标列是水/障碍，明确失败原因，不假装成功
    const topId = world.get(goal.x, world.columnTop(goal.x, goal.z), goal.z);
    return { ok: false, reason: isLiquid(topId) ? "目标在水域中" : "目标不可站立" };
  }
  if (!isWalkable(world, start.x, start.z)) {
    return { ok: false, reason: "起点不可站立" };
  }
  const open = new MinHeap();
  const cameFrom = new Map();
  const gScore = new Map([[key(start.x, start.z), 0]]);
  const closed = new Set();
  const h = (x, z) => Math.hypot(x - goal.x, z - goal.z);
  open.push({ x: start.x, z: start.z, f: h(start.x, start.z) });
  const DIRS = [
    [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
    [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]
  ];
  let found = null;
  let guard = 0;
  while (open.size && guard < 20000) {
    guard += 1;
    const cur = open.pop();
    const ck = key(cur.x, cur.z);
    if (closed.has(ck)) continue;
    closed.add(ck);
    if (cur.x === goal.x && cur.z === goal.z) { found = cur; break; }
    const curStand = world.standHeight(cur.x, cur.z);
    for (const [dx, dz, cost] of DIRS) {
      const nx = cur.x + dx, nz = cur.z + dz;
      if (!isWalkable(world, nx, nz)) continue;
      const nStand = world.standHeight(nx, nz);
      if (Math.abs(nStand - curStand) > 1) continue; // 落差 >1 不可步行（与台阶规则一致）
      if (dx !== 0 && dz !== 0) {
        // 斜向防穿角：两正交邻居都必须可走且落差合格
        if (!isWalkable(world, cur.x + dx, cur.z) || !isWalkable(world, cur.x, cur.z + dz)) continue;
      }
      const nk = key(nx, nz);
      const g = (gScore.get(ck) ?? Infinity) + cost;
      if (g < (gScore.get(nk) ?? Infinity)) {
        gScore.set(nk, g);
        cameFrom.set(nk, cur);
        open.push({ x: nx, z: nz, f: g + h(nx, nz) });
      }
    }
  }
  if (!found) return { ok: false, reason: "没有可达路径" };
  const cells = [];
  let node = found;
  while (node) {
    cells.push({ x: node.x, z: node.z });
    node = cameFrom.get(key(node.x, node.z));
  }
  cells.reverse();
  const smoothed = smoothPath(world, cells);
  return {
    ok: true,
    path: smoothed.map((c) => ({
      x: c.x + 0.5,
      y: world.standHeight(c.x, c.z),
      z: c.z + 0.5
    }))
  };
}

/** 直线可步行采样：沿线每 0.25 步检查列可走且落差连续（≤1/格）。 */
function lineWalkable(world, a, b) {
  const dist = Math.hypot(b.x - a.x, b.z - a.z);
  const steps = Math.max(1, Math.ceil(dist / 0.25));
  let prevStand = world.standHeight(a.x, a.z);
  let prevCell = key(a.x, a.z);
  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps;
    const x = Math.floor(a.x + 0.5 + (b.x - a.x) * t);
    const z = Math.floor(a.z + 0.5 + (b.z - a.z) * t);
    if (key(x, z) === prevCell) continue;
    prevCell = key(x, z);
    if (!isWalkable(world, x, z)) return false;
    const stand = world.standHeight(x, z);
    if (Math.abs(stand - prevStand) > 1) return false;
    prevStand = stand;
  }
  return true;
}

/** 贪心视线裁剪：从当前点跳到最远的直线可达路径点。 */
export function smoothPath(world, cells) {
  if (cells.length <= 2) return cells;
  const out = [cells[0]];
  let i = 0;
  while (i < cells.length - 1) {
    let j = cells.length - 1;
    while (j > i + 1 && !lineWalkable(world, cells[i], cells[j])) j -= 1;
    out.push(cells[j]);
    i = j;
  }
  return out;
}

class MinHeap {
  constructor() { this.items = []; }
  get size() { return this.items.length; }
  push(item) {
    const a = this.items;
    a.push(item);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p].f <= a[i].f) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }
  pop() {
    const a = this.items;
    const top = a[0];
    const last = a.pop();
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1, r = l + 1;
        let m = i;
        if (l < a.length && a[l].f < a[m].f) m = l;
        if (r < a.length && a[r].f < a[m].f) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]];
        i = m;
      }
    }
    return top;
  }
}

/** 20.0 骨架接口兼容：导航图在 20.1 为即时计算（无预构建图），返回世界引用包装。 */
export function buildNavGraph(world) {
  return { world, walkable: (x, z) => isWalkable(world, x, z) };
}
