// ============================================================
// ORBIT 3.0 · engine3d/building/rules —— 建造合法性规则（纯逻辑）
// 职责：放置/拆除/旋转的规则判定，与渲染完全解耦。
//   放置：目标格必须为空 + 六个方向至少有一个实体支撑 + 不得与
//         角色/猫咪的 AABB 重叠 + 方块类型必须在可建造白名单内。
//   拆除：目标格必须是实体方块；拆除后失去支撑的方块级联移除
//         （避免出现悬空方块）。
//   旋转：命令携带 rot(0..3)；当前可建造方块均为立方体，旋转
//         不改变几何，仅作为朝向元数据保存（未来非立方体扩展点）。
// 该模块不 import three，可在 Node 中直接单测。
// ============================================================

import { BLOCK, isSolid, isLiquid, shapeOf, blockDef } from "../voxel/blocks.mjs";

/** 六个面方向（放置吸附用）。 */
export const FACE_DIRS = Object.freeze([
  Object.freeze({ x: 1, y: 0, z: 0, name: "east" }),
  Object.freeze({ x: -1, y: 0, z: 0, name: "west" }),
  Object.freeze({ x: 0, y: 1, z: 0, name: "top" }),
  Object.freeze({ x: 0, y: -1, z: 0, name: "bottom" }),
  Object.freeze({ x: 0, y: 0, z: 1, name: "south" }),
  Object.freeze({ x: 0, y: 0, z: -1, name: "north" })
]);

/** 六邻偏移。 */
export const NEIGHBORS = Object.freeze([
  Object.freeze({ x: 1, y: 0, z: 0 }),
  Object.freeze({ x: -1, y: 0, z: 0 }),
  Object.freeze({ x: 0, y: 1, z: 0 }),
  Object.freeze({ x: 0, y: -1, z: 0 }),
  Object.freeze({ x: 0, y: 0, z: 1 }),
  Object.freeze({ x: 0, y: 0, z: -1 })
]);

/**
 * 支撑方向：正下方 + 四个水平方向。
 * 正上方不算支撑 —— 否则竖直柱子会互相「支撑」，
 * 拆掉底部时整根柱子不会塌落。
 */
export const SUPPORT_DIRS = Object.freeze([
  Object.freeze({ x: 0, y: -1, z: 0 }),
  Object.freeze({ x: 1, y: 0, z: 0 }),
  Object.freeze({ x: -1, y: 0, z: 0 }),
  Object.freeze({ x: 0, y: 0, z: 1 }),
  Object.freeze({ x: 0, y: 0, z: -1 })
]);

/**
 * 可建造方块白名单：实体、非液体、非仅预览、非原型形态。
 * 实际产出：GRASS / DIRT / STONE / SAND / PLANK / SNOW /
 *          FARMLAND_DRY / FARMLAND_WET / STONE_BRICK / MOSS_ROCK
 * 排除：AIR、WATER（液体）、STONE_PATH / GRASS_SLOPE /
 *      STONE_STEPS（原型形态，仅预览）。
 */
export function buildableBlockIds() {
  const ids = new Set();
  for (const id of Object.values(BLOCK)) {
    if (isBuildableBlock(id)) ids.add(id);
  }
  return ids;
}

/** 单个方块 id 是否可建造。 */
export function isBuildableBlock(blockId) {
  const def = blockDef(blockId);
  if (!def) return false;
  if (!def.solid || def.liquid || def.previewOnly) return false;
  const shape = shapeOf(blockId);
  if (shape && shape.prototype) return false;
  return true;
}

/** 由命中面推出放置目标格（面法线方向的一格）。 */
export function targetCellFromHit(hit) {
  if (!hit || !hit.block) return null;
  const face = hit.face || (hit.nx !== undefined ? { x: hit.nx, y: hit.ny, z: hit.nz } : null);
  if (!face) return null;
  return { x: hit.block.x + face.x, y: hit.block.y + face.y, z: hit.block.z + face.z };
}

/** 该格是否被实体方块支撑（正下方或四侧任意一个实体即可）。 */
export function hasSupport(world, x, y, z, ignore = null) {
  for (const n of SUPPORT_DIRS) {
    const id = world.get(x + n.x, y + n.y, z + n.z);
    if (ignore && ignore.has(`${x + n.x},${y + n.y},${z + n.z}`)) continue;
    if (isSolid(id)) return true;
  }
  return false;
}

/**
 * 放置合法性判定。
 * @returns {{ok:boolean, reason?:string, code?:string}}
 */
export function canPlace(world, cell, blockId, opts = {}) {
  if (!cell) return { ok: false, reason: "无效目标格", code: "INVALID" };
  if (!isBuildableBlock(blockId)) {
    return { ok: false, reason: "该方块不可建造", code: "BLOCK_NOT_BUILDABLE" };
  }
  const { x, y, z } = cell;
  if (!Number.isInteger(x) || !Number.isInteger(y) || !Number.isInteger(z)) {
    return { ok: false, reason: "坐标不是整数格", code: "INVALID" };
  }
  if (!world.inBounds(x, y, z)) {
    return { ok: false, reason: "超出世界范围", code: "OUT_OF_BOUNDS" };
  }
  const current = world.get(x, y, z);
  if (current !== 0) {
    return { ok: false, reason: "目标格已被占用", code: "OCCUPIED" };
  }
  if (!hasSupport(world, x, y, z)) {
    return { ok: false, reason: "缺少支撑（需贴靠已有方块）", code: "NO_SUPPORT" };
  }
  const actors = opts.actors || [];
  for (const actor of actors) {
    if (actorOverlapsCell(actor, x, y, z)) {
      return { ok: false, reason: "该位置被角色占据", code: "ACTOR_OCCUPIED" };
    }
  }
  return { ok: true };
}

/**
 * 拆除合法性判定（水体与非实体格不可拆）。
 */
export function canRemove(world, cell) {
  if (!cell) return { ok: false, reason: "无效目标格", code: "INVALID" };
  const { x, y, z } = cell;
  if (!world.inBounds(x, y, z)) {
    return { ok: false, reason: "超出世界范围", code: "OUT_OF_BOUNDS" };
  }
  const current = world.get(x, y, z);
  if (current === 0) return { ok: false, reason: "该格没有方块", code: "EMPTY" };
  if (isLiquid(current)) return { ok: false, reason: "水域不可拆除", code: "LIQUID" };
  if (!isSolid(current)) return { ok: false, reason: "该方块不可拆除", code: "NOT_SOLID" };
  return { ok: true };
}

/**
 * 级联拆除：拆除目标格后，扫描受影响的支撑链，把失去全部支撑的
 * 方块一并移除（避免悬空）。返回需要一并移除的格子列表
 * （含目标格自身，按高度由低到高排序）。
 */
export function cascadeRemoval(world, cell, limit = 512) {
  const removed = new Map();
  removed.set(`${cell.x},${cell.y},${cell.z}`, { x: cell.x, y: cell.y, z: cell.z });
  let changed = true;
  while (changed && removed.size < limit) {
    changed = false;
    // 收集被移除格四周的候选方块
    const candidates = new Map();
    for (const cur of removed.values()) {
      for (const n of NEIGHBORS) {
        const nx = cur.x + n.x, ny = cur.y + n.y, nz = cur.z + n.z;
        const key = `${nx},${ny},${nz}`;
        if (removed.has(key)) continue;
        if (!world.inBounds(nx, ny, nz)) continue;
        const id = world.get(nx, ny, nz);
        if (id === 0 || !isSolid(id)) continue;
        candidates.set(key, { x: nx, y: ny, z: nz });
      }
    }
    for (const [key, cand] of candidates) {
      // 还在原地的支撑（正下方 + 四侧）全部消失 -> 该方块失去支撑
      let supported = false;
      for (const d of SUPPORT_DIRS) {
        const sx = cand.x + d.x, sy = cand.y + d.y, sz = cand.z + d.z;
        if (removed.has(`${sx},${sy},${sz}`)) continue;
        if (isSolid(world.get(sx, sy, sz))) { supported = true; break; }
      }
      if (!supported) {
        removed.set(key, cand);
        changed = true;
      }
    }
  }
  const list = [...removed.values()];
  list.sort((a, b) => (a.y - b.y) || (a.x - b.x) || (a.z - b.z));
  return list;
}

/** 角色 AABB 覆盖到的格子集合（由下至上展开）。 */
export function actorCells(actor) {
  const cells = [];
  if (!actor || !actor.body) return cells;
  const { position, halfWidth, height } = actor.body;
  const x0 = Math.floor(position.x - halfWidth);
  const x1 = Math.floor(position.x + halfWidth);
  const z0 = Math.floor(position.z - halfWidth);
  const z1 = Math.floor(position.z + halfWidth);
  const y0 = Math.floor(position.y + 0.05);
  const y1 = Math.floor(position.y + height - 0.05);
  for (let x = x0; x <= x1; x += 1) {
    for (let z = z0; z <= z1; z += 1) {
      for (let y = y0; y <= y1; y += 1) cells.push({ x, y, z });
    }
  }
  return cells;
}

/**
 * 角色 AABB 与格子的重叠判定（建造占位检测）。
 */
export function actorOverlapsCell(actor, x, y, z) {
  if (!actor || !actor.body) return false;
  const { position, halfWidth, height } = actor.body;
  if (position.x + halfWidth <= x || position.x - halfWidth >= x + 1) return false;
  if (position.z + halfWidth <= z || position.z - halfWidth >= z + 1) return false;
  if (position.y + height <= y || position.y >= y + 1) return false;
  return true;
}
