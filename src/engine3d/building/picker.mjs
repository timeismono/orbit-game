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
// ============================================================

import * as THREE from "three";
import { blockDef } from "../voxel/blocks.mjs";
import { raycastIgnore } from "./rules.mjs";

export { raycastIgnore };

/**
 * 建造拾取：返回命中方块、命中面与「放置目标格」。
 * @param {Set<string>} [opts.ignore] 忽略格集合（本次手势刚放下的方块）
 * @param {boolean} [opts.hitLiquid] 射线是否把水体当作命中面（默认 true）。
 *        拆除模式必须传 false —— 否则水面会先被命中，
 *        水面下 / 水面后的方块根本点不到（「有时不能拆」的一类成因）。
 * @param {number} [opts.maxDistance]
 */
export function pickBuildTarget(world, camera, ndc, {
  ignore = null, maxDistance = 60, hitLiquid = true
} = {}) {
  const raycaster = new THREE.Raycaster();
  raycaster.setFromCamera(new THREE.Vector2(ndc.x, ndc.y), camera);
  const o = raycaster.ray.origin, d = raycaster.ray.direction;
  const hit = raycastIgnore(
    world,
    { x: o.x, y: o.y, z: o.z },
    { x: d.x, y: d.y, z: d.z },
    maxDistance,
    { hitLiquid, ignore }
  );
  if (!hit) return null;
  const face = { x: hit.nx, y: hit.ny, z: hit.nz };
  return {
    block: { x: hit.x, y: hit.y, z: hit.z, id: hit.blockId, def: blockDef(hit.blockId) },
    point: { x: o.x + d.x * hit.distance, y: o.y + d.y * hit.distance, z: o.z + d.z * hit.distance },
    face,
    distance: hit.distance,
    target: { x: hit.x + face.x, y: hit.y + face.y, z: hit.z + face.z }
  };
}
