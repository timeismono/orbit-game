// ============================================================
// ORBIT 3.0 · engine3d/building/picker —— 建造专用拾取
// 职责：屏幕坐标 -> 世界命中方块 + 命中面 + 放置目标格。
// 与 interaction.pickBlock 的差别：支持「忽略集合」——连续
// 涂抹建造时，本次手势刚放下的方块不应再次挡住射线，否则
// 拖动会变成「越叠越高」的塔而不是同一层的墙。
// 算法与 physics.raycast 相同的 DDA（Amanatides & Woo）。
// ============================================================

import * as THREE from "three";
import { BLOCK, isSolid, isLiquid, blockDef } from "../voxel/blocks.mjs";

/**
 * 带忽略集合的体素射线检测。
 * @param {Set<string>} [ignore] "x,y,z" 形式的待忽略格集合
 */
export function raycastIgnore(world, origin, direction, maxDistance, {
  hitLiquid = false, ignore = null
} = {}) {
  const len = Math.hypot(direction.x, direction.y, direction.z) || 1;
  const dx = direction.x / len, dy = direction.y / len, dz = direction.z / len;
  let x = Math.floor(origin.x), y = Math.floor(origin.y), z = Math.floor(origin.z);
  const stepX = dx > 0 ? 1 : -1, stepY = dy > 0 ? 1 : -1, stepZ = dz > 0 ? 1 : -1;
  const tDeltaX = dx !== 0 ? Math.abs(1 / dx) : Infinity;
  const tDeltaY = dy !== 0 ? Math.abs(1 / dy) : Infinity;
  const tDeltaZ = dz !== 0 ? Math.abs(1 / dz) : Infinity;
  const fracX = origin.x - x, fracY = origin.y - y, fracZ = origin.z - z;
  let tMaxX = dx !== 0 ? (dx > 0 ? 1 - fracX : fracX) * tDeltaX : Infinity;
  let tMaxY = dy !== 0 ? (dy > 0 ? 1 - fracY : fracY) * tDeltaY : Infinity;
  let tMaxZ = dz !== 0 ? (dz > 0 ? 1 - fracZ : fracZ) * tDeltaZ : Infinity;
  let nx = 0, ny = 0, nz = 0, t = 0;
  for (let i = 0; i < 256; i += 1) {
    const id = world.get(x, y, z);
    const ignored = ignore ? ignore.has(`${x},${y},${z}`) : false;
    if (!ignored && id !== BLOCK.AIR && (isSolid(id) || (hitLiquid && isLiquid(id)))) {
      return { x, y, z, nx, ny, nz, distance: t, blockId: id };
    }
    if (tMaxX < tMaxY && tMaxX < tMaxZ) {
      x += stepX; t = tMaxX; tMaxX += tDeltaX; nx = -stepX; ny = 0; nz = 0;
    } else if (tMaxY < tMaxZ) {
      y += stepY; t = tMaxY; tMaxY += tDeltaY; nx = 0; ny = -stepY; nz = 0;
    } else {
      z += stepZ; t = tMaxZ; tMaxZ += tDeltaZ; nx = 0; ny = 0; nz = -stepZ;
    }
    if (t > maxDistance) return null;
  }
  return null;
}

/**
 * 建造拾取：返回命中方块、命中面与「放置目标格」。
 * @param {Set<string>} [opts.ignore] 忽略格集合（本次手势刚放下的方块）
 */
export function pickBuildTarget(world, camera, ndc, { ignore = null, maxDistance = 60 } = {}) {
  const raycaster = new THREE.Raycaster();
  raycaster.setFromCamera(new THREE.Vector2(ndc.x, ndc.y), camera);
  const o = raycaster.ray.origin, d = raycaster.ray.direction;
  const hit = raycastIgnore(
    world,
    { x: o.x, y: o.y, z: o.z },
    { x: d.x, y: d.y, z: d.z },
    maxDistance,
    { hitLiquid: true, ignore }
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
