// ============================================================
// ORBIT 3.0 · engine3d/building/picker —— 建造专用拾取
// 职责：屏幕坐标 -> 世界命中方块 + 命中面 + 放置目标格。
// 与 interaction.pickBlock 的差别：支持「忽略集合」——连续
// 涂抹建造时，本次手势刚放下的方块不应再次挡住射线，否则
// 拖动会变成「越叠越高」的塔而不是同一层的墙。
// 算法与 physics.raycast 相同的 DDA（Amanatides & Woo）。
// 20.3B：纯 DDA（raycastIgnore）迁到 rules.mjs，使规则层可在 Node
// 中直接单测（picker 依赖 three，Node 无法 import）。
// 本模块继续原样导出 raycastIgnore，对外 API 不变。
//
// 20.3B-02：命中体一致性（「有时能拆、有时不能拆」）
//   水面若被当作命中面，拆除取样会先命中水 —— 水面之后的方块
//   根本点不到。因此本模块把「用途」显式化：
//     · pickBuildTarget(world, camera, ndc, {purpose|tool})  通用入口
//     · pickPlaceTarget(...)  放置取样：水面是合法命中面
//     · pickRemoveTarget(...) 拆除取样：水面**永远不是**命中面
//   引擎侧请按用途调用（拆除一律用 pickRemoveTarget）。
// ============================================================

import * as THREE from "three";
import { blockDef } from "../voxel/blocks.mjs";
import {
  raycastIgnore, pickCell, pickRayOptions, hitLiquidForPurpose, pickPurposeForTool,
  PICK_PURPOSE
} from "./rules.mjs";

export { raycastIgnore };
// 用途语义放在 rules.mjs（纯逻辑，可 Node 单测），此处转出方便引擎引用。
export { PICK_PURPOSE, pickRayOptions, hitLiquidForPurpose, pickPurposeForTool };

/**
 * 把「相机 + NDC」转成射线，并按用途取样命中体。
 *
 * @param {object} world VoxelWorld
 * @param {object} camera THREE.Camera
 * @param {{x:number,y:number}} ndc 归一化设备坐标
 * @param {object} [opts]
 * @param {string} [opts.purpose] PICK_PURPOSE.PLACE / PICK_PURPOSE.REMOVE
 * @param {string} [opts.tool] 建造工具名（"remove" -> REMOVE 用途，其余同 PLACE）
 * @param {boolean|null} [opts.hitLiquid] 显式覆盖水体命中语义；
 *        **REMOVE 用途下忽略该参数**（拆除永远不把水当命中面）
 * @param {Set<string>} [opts.ignore] 忽略格集合（本次手势刚放下的方块）
 * @param {number} [opts.maxDistance] 射线最大距离（默认 60）
 * @returns {null|object} 命中信息（命中方块 / 命中面 / 放置目标格）
 */
export function pickBuildTarget(world, camera, ndc, {
  purpose = null,
  tool = null,
  ignore = null,
  maxDistance = 60,
  hitLiquid = null
} = {}) {
  // 用途解析顺序：显式 purpose > 工具名 > 默认（放置）
  const resolvedPurpose = purpose
    || (tool ? pickPurposeForTool(tool) : PICK_PURPOSE.PLACE);
  // REMOVE 用途下强制「水不是命中面」（调用方无法用 hitLiquid 覆盖）
  const liquid = resolvedPurpose === PICK_PURPOSE.REMOVE
    ? false
    : (hitLiquid === null ? hitLiquidForPurpose(resolvedPurpose) : !!hitLiquid);

  const raycaster = new THREE.Raycaster();
  raycaster.setFromCamera(new THREE.Vector2(ndc.x, ndc.y), camera);
  const o = raycaster.ray.origin, d = raycaster.ray.direction;
  const hit = pickCell(
    world,
    { x: o.x, y: o.y, z: o.z },
    { x: d.x, y: d.y, z: d.z },
    { purpose: resolvedPurpose, hitLiquid: liquid, ignore, maxDistance }
  );
  if (!hit) return null;
  const face = { x: hit.face.x, y: hit.face.y, z: hit.face.z };
  return {
    block: { x: hit.x, y: hit.y, z: hit.z, id: hit.blockId, def: blockDef(hit.blockId) },
    point: { x: o.x + d.x * hit.distance, y: o.y + d.y * hit.distance, z: o.z + d.z * hit.distance },
    face,
    distance: hit.distance,
    target: { x: hit.x + face.x, y: hit.y + face.y, z: hit.z + face.z }
  };
}

/**
 * 放置取样：水面是合法命中面（可以在水面上方 / 水边放置方块）。
 * @param {object} world @param {object} camera @param {{x:number,y:number}} ndc
 * @param {object} [opts] {ignore, maxDistance, hitLiquid}
 */
export function pickPlaceTarget(world, camera, ndc, opts = {}) {
  return pickBuildTarget(world, camera, ndc, { ...opts, purpose: PICK_PURPOSE.PLACE });
}

/**
 * 拆除取样：**水面永远不是命中面** —— 射线穿过水面打到水面之后的
 * 实体方块（否则「水面后的方块点不到 / 拆不掉」）。
 * @param {object} world @param {object} camera @param {{x:number,y:number}} ndc
 * @param {object} [opts] {ignore, maxDistance}（hitLiquid 被忽略）
 */
export function pickRemoveTarget(world, camera, ndc, opts = {}) {
  return pickBuildTarget(world, camera, ndc, { ...opts, purpose: PICK_PURPOSE.REMOVE });
}
