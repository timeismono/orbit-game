// ============================================================
// ORBIT 3.0 · engine3d/voxel/void-guard —— 虚空保护（20.3B）
// ------------------------------------------------------------
// 纯逻辑模块：判定「角色是否跌出世界」并给出「恢复到哪里」。
// 本模块不创建任何定时器、不修改世界状态，只做计算与建议，
// 由 src/engine3d/engine/index.mjs（Lead）在主循环/位置变化时
// 调用，并用 character.teleport(x, y, z) 执行。
//
// 契约：
//   findSafeStand(world, x, z, opts)   -> {x,y,z} | null
//   resolveVoidFall(world, body, opts) -> {action, position} | null
//
// 参数默认值全部来自 src/engine3d/config/tuning.mjs 的
// TUNING.voidGuard（killPlaneY / searchUpTo / fallbackToSpawn），
// 业务代码不得写魔法数。
// 该模块不 import three，可在 Node 中直接单测。
// ============================================================

import { TUNING } from "../config/tuning.mjs";
import { BLOCK, isLiquid, isSolid } from "./blocks.mjs";

/** 该格是否可以站立：脚下是实体方块、身体所在格是空气且非液体。 */
export function isStandableCell(world, x, y, z) {
  if (!world || typeof world.get !== "function") return false;
  const ground = world.get(x, y, z);
  if (ground === BLOCK.AIR || !isSolid(ground)) return false;
  const feet = world.get(x, y + 1, z);
  if (isSolid(feet) || isLiquid(feet)) return false;
  return true;
}

/**
 * 从给定列向上找最近的可站立点。
 *
 * 语义：从 y=0 起向上扫描，返回第一个「可站立」的高度
 * （返回的是**脚底高度**，即站立面 y+1）。
 *
 * @param {object} world VoxelWorld
 * @param {number} x 列 X
 * @param {number} z 列 Z
 * @param {{searchUpTo?:number, killPlaneY?:number}} [options]
 * @returns {{x:number,y:number,z:number}|null}
 */
export function findSafeStand(world, x, z, options = {}) {
  const searchUpTo = Number.isFinite(options.searchUpTo)
    ? options.searchUpTo
    : TUNING.voidGuard.searchUpTo;
  const killPlaneY = Number.isFinite(options.killPlaneY)
    ? options.killPlaneY
    : TUNING.voidGuard.killPlaneY;
  if (!world || typeof world.get !== "function") return null;
  const cx = Math.floor(Number(x));
  const cz = Math.floor(Number(z));
  if (!Number.isFinite(cx) || !Number.isFinite(cz)) return null;
  if (typeof world.inBounds === "function" && !world.inBounds(cx, 0, cz)) return null;
  const top = Math.min(searchUpTo, (world.sizeY || searchUpTo) - 1);
  const from = Math.max(0, Math.floor(killPlaneY) + 1);
  for (let y = from; y <= top; y += 1) {
    if (isStandableCell(world, cx, y, cz)) return { x: cx, y: y + 1, z: cz };
  }
  return null;
}

/**
 * 虚空保护判定：角色低于致命平面时给出恢复方案。
 *
 * @param {object} world VoxelWorld
 * @param {{position?:{x:number,y:number,z:number}, x?:number,y?:number,z?:number}} body
 *        角色当前状态（取 position.x/y/z，缺失时退回 body.x/y/z）
 * @param {{killPlaneY?:number, searchUpTo?:number, fallbackToSpawn?:boolean,
 *          spawnPoint?:{x:number,y:number,z:number}}} [options]
 * @returns {{action:"recover"|"respawn", position:{x:number,y:number,z:number}|null}|null}
 *          null = 未触发（角色高度正常）
 */
export function resolveVoidFall(world, body, options = {}) {
  const killPlaneY = Number.isFinite(options.killPlaneY)
    ? options.killPlaneY
    : TUNING.voidGuard.killPlaneY;
  const searchUpTo = Number.isFinite(options.searchUpTo)
    ? options.searchUpTo
    : TUNING.voidGuard.searchUpTo;
  const fallbackToSpawn = options.fallbackToSpawn !== undefined
    ? !!options.fallbackToSpawn
    : TUNING.voidGuard.fallbackToSpawn;
  const spawnPoint = options.spawnPoint || null;

  const position = (body && body.position) || body || null;
  if (!position) return null;
  const px = Number(position.x);
  const py = Number(position.y);
  const pz = Number(position.z);
  if (!Number.isFinite(px) || !Number.isFinite(py) || !Number.isFinite(pz)) return null;
  if (py >= killPlaneY) return null; // 未跌出世界

  // 1) 优先：在当前列向上找最近的可站立点（就地恢复）
  const stand = findSafeStand(world, px, pz, { searchUpTo, killPlaneY });
  if (stand) return { action: "recover", position: stand };

  // 2) 兜底：回出生点
  if (fallbackToSpawn && spawnPoint) {
    const sx = Number(spawnPoint.x);
    const sy = Number(spawnPoint.y);
    const sz = Number(spawnPoint.z);
    if (Number.isFinite(sx) && Number.isFinite(sy) && Number.isFinite(sz)) {
      return { action: "respawn", position: { x: sx, y: sy, z: sz } };
    }
  }
  // 3) 连出生点都不可用：仍要求重置（position=null 由调用方走默认重生）
  return { action: "respawn", position: null };
}
