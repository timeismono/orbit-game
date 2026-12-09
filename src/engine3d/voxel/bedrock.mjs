// ============================================================
// ORBIT 3.0 · engine3d/voxel/bedrock —— 基岩保护层（20.3B）
// ------------------------------------------------------------
// 职责：为「不可破坏基岩层」提供纯逻辑工具，供引擎/存档层调用。
//   - 判断某方块 id 是否为基岩；
//   - 枚举世界基岩层的格子（每列 y=0）；
//   - 在存档读入后补齐基岩层（applyBedrockLayer / migrateBedrockLayer）。
//
// 语义（重要，存档兼容依赖它）：
//   1. 基岩层 = 世界最底层 y=0（TUNING.bedrock.layerThickness=1，
//      即「y < 1」为受保护层）。地形生成器已把 y=0 写成 BEDROCK，
//      本模块负责「旧存档 / 旧地形」读入后的补齐。
//   2. 补齐只写地形层，**不写 world.edits**（trackEdit=false），
//      否则存档会被 1024 条基岩增量撑爆。
//   3. 玩家在 y=0 的历史编辑按下列规则解释：
//        - edits 里没有 "x,0,z"        -> 补基岩（原生层，保留地形语义）
//        - edits["x,0,z"] === AIR(0)   -> 视为「被挖穿」-> 强制恢复基岩
//                                        （不留洞，避免虚空穿透）
//        - edits["x,0,z"] === 实体方块 -> 视为「玩家自建」-> 保留玩家方块
//                                        （TUNING.bedrock.preserveExistingOnMigration）
//      其中 AIR 分支不受 preserveExisting 影响（基岩不允许被挖穿）。
//   4. 补齐后会把「y=0 的空气洞」从 edits 里清掉（pruneHoles），
//      让存档文档与真实世界一致：文档不再声称「这里有个洞」。
//
// 该模块不 import three，可在 Node 中直接单测。
// ============================================================

import { BLOCK } from "./blocks.mjs";

/** 基岩层所在高度（y=0，即世界最底层）。 */
export const BEDROCK_LAYER_Y = 0;

/** 该方块 id 是否为基岩。 */
export function isBedrockBlock(id) {
  return Number(id) === BLOCK.BEDROCK;
}

/** 编辑增量键格式："x,y,z"（y 在中间）。 */
export function editKey(x, y, z) {
  return `${x},${y},${z}`;
}

/**
 * 世界基岩层的全部格子（每列 y=0）。
 * @param {{sizeX:number,sizeZ:number}} world
 * @returns {Array<{x:number,y:number,z:number}>}
 */
export function bedrockLayerCells(world) {
  const cells = [];
  if (!world) return cells;
  const sizeX = Number(world.sizeX) || 0;
  const sizeZ = Number(world.sizeZ) || 0;
  for (let z = 0; z < sizeZ; z += 1) {
    for (let x = 0; x < sizeX; x += 1) {
      cells.push({ x, y: BEDROCK_LAYER_Y, z });
    }
  }
  return cells;
}

/**
 * 玩家的编辑增量里是否动过 (x, 0, z) 这一格。
 * 兼容 Map（VoxelWorld.edits）与普通对象（存档文档 edits）。
 */
export function playerTouchedBedrock(edits, x, z) {
  if (!edits) return false;
  const key = editKey(x, BEDROCK_LAYER_Y, z);
  if (typeof edits.has === "function") return edits.has(key);
  if (typeof edits.get === "function") return edits.get(key) !== undefined;
  return Object.prototype.hasOwnProperty.call(edits, key);
}

/** 读取编辑增量里的方块 id（不存在返回 undefined）。 */
export function readEdit(edits, key) {
  if (!edits) return undefined;
  if (typeof edits.get === "function") return edits.get(key);
  if (Object.prototype.hasOwnProperty.call(edits, key)) return Number(edits[key]);
  return undefined;
}

/** 从编辑增量里删除某条记录（Map / 普通对象都支持）。 */
function dropEdit(edits, key) {
  if (!edits) return false;
  if (typeof edits.delete === "function") return edits.delete(key);
  if (Object.prototype.hasOwnProperty.call(edits, key)) {
    delete edits[key];
    return true;
  }
  return false;
}

/**
 * 补齐基岩层（推荐入口）：按 world.edits 判断玩家是否动过 y=0。
 * @param {object} world VoxelWorld
 * @param {{preserveExisting?:boolean}} [options]
 */
export function applyBedrockLayer(world, options = {}) {
  return migrateBedrockLayer(world, world && world.edits, options);
}

/**
 * 补齐基岩层（存档读入后调用）：按显式传入的 edits 判断玩家是否动过 y=0。
 *
 * @param {object} world VoxelWorld（地形已生成、edits 已 applyEdits）
 * @param {Map<string,number>|Object<string,number>} [edits] 编辑增量；
 *        缺省用 world.edits
 * @param {{preserveExisting?:boolean, pruneHoles?:boolean}} [options]
 *        preserveExisting：玩家在 y=0 自建的实体方块是否保留（默认 true）
 *        pruneHoles：是否把「y=0 的空气洞」从 edits 中清掉（默认 true）
 * @returns {{ok:boolean, restored:number, preserved:number, pruned:number}}
 */
export function migrateBedrockLayer(world, edits, options = {}) {
  const preserveExisting = options.preserveExisting !== false;
  const pruneHoles = options.pruneHoles !== false;
  const empty = { ok: false, restored: 0, preserved: 0, pruned: 0 };
  if (!world) return empty;
  const source = edits || world.edits || null;
  let restored = 0;
  let preserved = 0;
  let pruned = 0;

  for (const cell of bedrockLayerCells(world)) {
    const key = editKey(cell.x, BEDROCK_LAYER_Y, cell.z);
    const value = readEdit(source, key);
    const touched = value !== undefined;
    // 玩家从未动过这一格 -> 补基岩
    if (!touched) {
      writeBedrock(world, cell);
      restored += 1;
      continue;
    }
    // 玩家把 y=0 挖成了空气 -> 视为「被挖穿」，强制恢复基岩（不留洞）
    if (Number(value) === BLOCK.AIR) {
      writeBedrock(world, cell);
      restored += 1;
      if (pruneHoles) {
        if (dropEdit(source, key)) pruned += 1;
        if (source !== world.edits && dropEdit(world.edits, key)) pruned += 1;
      }
      continue;
    }
    // 玩家在 y=0 自建了实体方块 -> 保留（基岩允许「压在玩家建筑下」）
    if (preserveExisting) {
      preserved += 1;
      continue;
    }
    writeBedrock(world, cell);
    restored += 1;
  }
  return { ok: true, restored, preserved, pruned };
}

/** 写入基岩（不记入编辑增量）。 */
function writeBedrock(world, cell) {
  if (typeof world.set !== "function") return false;
  if (typeof world.inBounds === "function" && !world.inBounds(cell.x, cell.y, cell.z)) return false;
  world.set(cell.x, cell.y, cell.z, BLOCK.BEDROCK, false);
  return true;
}
