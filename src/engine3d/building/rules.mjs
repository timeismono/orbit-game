// ============================================================
// ORBIT 3.0 · engine3d/building/rules —— 建造合法性规则（客户端入口）
// ------------------------------------------------------------
// 20.4A-2b：**规则实现已上移到共享核心** src/orbit3-rules-core.mjs，
// 客户端与服务端（src/orbit3-rules.mjs）现在 import 同一份实现，
// 消除「两套建造规则引擎」造成的分叉（契约 §6：客户端与服务端规则不得分叉）。
//
// 本文件保留：
//   ① 对外导出名完全不变（引擎 / UI / 既有单测都按这些名字引用）；
//   ② 客户端特有的「角色占位」判定（角色控制器用 actor.body，
//      缺 body 就不算占位 —— 与 20.3B 行为逐位一致）。
//
// 共享核心负责（两端同一份实现）：
//   放置（20.3B 第八节）：目标格由「命中面法线」算出；依附判定为
//         「六面任一相邻实体面」（ATTACH_DIRS，含正上方）-> 点方块底面
//         可在其下方放置；六向都无实体 -> NO_SUPPORT（虚空放置被拒）。
//         严禁用「目标格下方是否有方块」一刀切（桥梁/悬挑/屋顶）。
//   距离与遮挡（第四节）：放置 TUNING.range.place 格、拆除
//         TUNING.range.remove 格；拆除默认要求视线通畅（禁止穿墙拆）；
//         视线判定：眼高 + 忽略角色同一竖直列 + 目标格最近可见点。
//   拆除：目标格必须是实体方块；不可破坏方块（def.indestructible）
//         一律不可拆；拆除后失去「下方+四侧」支撑的方块级联移除。
//   拾取用途（20.3B-02）：PICK_PURPOSE.REMOVE 下水面永远不是命中面。
//
// 该模块不 import three，可在 Node 中直接单测。
// 所有可调参数一律取自 config/tuning.mjs 的 TUNING。
// ============================================================

import {
  FACE_DIRS,
  NEIGHBORS,
  SUPPORT_DIRS,
  ATTACH_DIRS,
  BUILD_MESSAGES,
  NEUTRAL_CODES,
  PICK_PURPOSE,
  registerIndestructible,
  unregisterIndestructible,
  isIndestructibleBlock,
  isBedrockBlock,
  isPrototypeShape,
  buildableBlockIds,
  isBuildableBlock,
  targetCellFromHit,
  hasSupport,
  hasNeighborSupport,
  cellCenter,
  distanceToCell,
  withinReach,
  hitLiquidForPurpose,
  pickPurposeForTool,
  pickRayOptions,
  raycastCells,
  raycastIgnore,
  pickCell,
  nearestVisiblePoint,
  isOccluded,
  bedrockLayerThickness,
  cascadeRemoval,
  canRotate,
  canPlace as coreCanPlace,
  canRemove as coreCanRemove
} from "../../orbit3-rules-core.mjs";

export {
  FACE_DIRS,
  NEIGHBORS,
  SUPPORT_DIRS,
  ATTACH_DIRS,
  BUILD_MESSAGES,
  NEUTRAL_CODES,
  PICK_PURPOSE,
  registerIndestructible,
  unregisterIndestructible,
  isIndestructibleBlock,
  isBedrockBlock,
  isPrototypeShape,
  buildableBlockIds,
  isBuildableBlock,
  targetCellFromHit,
  hasSupport,
  hasNeighborSupport,
  cellCenter,
  distanceToCell,
  withinReach,
  hitLiquidForPurpose,
  pickPurposeForTool,
  pickRayOptions,
  raycastCells,
  raycastIgnore,
  pickCell,
  nearestVisiblePoint,
  isOccluded,
  bedrockLayerThickness,
  cascadeRemoval,
  canRotate
};

// ------------------------------------------------------------
// 角色占位（客户端特有：角色控制器带 actor.body）
// ------------------------------------------------------------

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

// ------------------------------------------------------------
// 放置 / 拆除（共享核心 + 客户端角色占位判定）
// ------------------------------------------------------------

/**
 * 放置合法性判定（实现见共享核心 orbit3-rules-core.mjs）。
 *
 * 判定顺序：白名单 -> 整数格 -> 界内 -> 受保护层 -> 目标占用 -> 距离
 *           -> 视线 -> 六面依附支撑 -> 角色占位。
 *
 * @param {object} world
 * @param {{x:number,y:number,z:number}} cell 目标格（整数格）
 * @param {number} blockId 待放置方块 id
 * @param {object} [opts]
 * @param {Array} [opts.actors] 占位检测用的角色控制器数组
 * @param {{x:number,y:number,z:number}} [opts.origin] 角色脚底位置（给了才做距离/视线判定）
 * @param {number} [opts.maxDistance] 最大距离，默认 TUNING.range.place
 * @param {boolean} [opts.requireLineOfSight] 是否要求视线通畅，默认 TUNING.range.requireLineOfSightForPlace
 * @param {number} [opts.verticalWeight] 垂直权重，默认 TUNING.range.verticalWeight
 * @param {Set<string>} [opts.ignore] 忽略格集合（依附判定用）
 * @returns {{ok:boolean, reason?:string, code?:string}}
 */
export function canPlace(world, cell, blockId, opts = {}) {
  return coreCanPlace(world, cell, blockId, {
    ...opts,
    // 客户端角色占位判定用控制器自己的 body（保持 20.3B 行为一致）
    actorOverlap: typeof opts.actorOverlap === "function" ? opts.actorOverlap : actorOverlapsCell
  });
}

/**
 * 拆除合法性判定（水体与空格不可拆；不可破坏方块不可拆；
 * 距离与遮挡用「角色位置」判定）。
 *
 * @param {object} world
 * @param {{x:number,y:number,z:number}} cell 目标格
 * @param {object} [opts]
 * @param {{x:number,y:number,z:number}} [opts.origin] 角色脚底位置
 * @param {number} [opts.maxDistance] 最大距离，默认 TUNING.range.remove
 * @param {boolean} [opts.requireLineOfSight] 是否要求视线通畅，默认 TUNING.range.requireLineOfSightForRemove
 * @param {number} [opts.verticalWeight] 垂直权重，默认 TUNING.range.verticalWeight
 * @returns {{ok:boolean, reason?:string, code?:string}}
 */
export function canRemove(world, cell, opts = {}) {
  return coreCanRemove(world, cell, opts);
}
