// ============================================================
// ORBIT 3.0 · engine3d/interaction
// 职责：世界交互：屏幕点 -> 相机射线 -> 体素命中（physics
// DDA）的拾取、点击寻路派发、近距离交互动作（20.1 实现
// 「查看方块」这一真实动作：返回命中方块的注册表信息）。
// 可交互物注册表保留稳定 id + 世界坐标的登记方式，供后续
// 阶段挂接正式交互物（邮箱、长椅等随用户资产接入）。
// 依赖方向：physics、character。
// 阶段：第 20.1 —— 真实实现（替换 20.0 骨架）。
// ============================================================
import * as THREE from "three";
import { raycast } from "../physics/index.mjs";
import { blockDef } from "../voxel/index.mjs";

export const MODULE = Object.freeze({
  name: "interaction",
  stage: "20.1",
  dependsOn: Object.freeze(["physics", "character"])
});

const interactables = new Map();

/** 注册可交互物（稳定 id + 世界坐标 + 动作清单）。 */
export function registerInteractable(def) {
  if (!def || !def.id) throw new Error("registerInteractable 需要 id");
  interactables.set(def.id, Object.freeze({ actions: [], ...def }));
  return def.id;
}

export function listInteractables() { return [...interactables.values()]; }

/**
 * 屏幕拾取：把 NDC 坐标经相机成射线，在体素世界中求交。
 * @returns {null | {block:{x,y,z,id,def}, point:{x,y,z}, face:{x,y,z}, distance}}
 */
export function pickBlock(world, camera, ndc) {
  const raycaster = new THREE.Raycaster();
  raycaster.setFromCamera(new THREE.Vector2(ndc.x, ndc.y), camera);
  const o = raycaster.ray.origin, d = raycaster.ray.direction;
  const hit = raycast(world, { x: o.x, y: o.y, z: o.z }, { x: d.x, y: d.y, z: d.z }, 60, { hitLiquid: true });
  if (!hit) return null;
  return {
    block: { x: hit.x, y: hit.y, z: hit.z, id: hit.blockId, def: blockDef(hit.blockId) },
    point: { x: o.x + d.x * hit.distance, y: o.y + d.y * hit.distance, z: o.z + d.z * hit.distance },
    face: { x: hit.nx, y: hit.ny, z: hit.nz },
    distance: hit.distance
  };
}

/**
 * 执行一次交互（20.1 动作集）：
 * - "inspect"：查看角色面前/指定方块，返回方块信息（真实数据，
 *   来自注册表与世界状态，不是假提示）。
 * 其余动作在后续阶段随系统开放，未开放时明确返回未开放状态。
 */
export function interact(actor, target, action) {
  if (action === "inspect") {
    if (!target || !target.def) return { ok: false, reason: "没有可查看的目标" };
    return {
      ok: true,
      action,
      message: `${target.def.name}（${target.x}, ${target.y}, ${target.z}）` +
        (target.def.liquid ? " · 水域不可进入" : target.def.solid ? " · 实体方块" : "")
    };
  }
  return { ok: false, reason: `动作「${action}」尚未开放`, notOpen: true };
}
