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
import { distanceToCell } from "../building/rules.mjs";
import { TUNING } from "../config/tuning.mjs";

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
 * 交互距离判定（20.3B）：近距离动作必须够得着。
 * 规则与建造一致：距离以「角色脚底位置」为基准，垂直分量按
 * TUNING.range.verticalWeight 加权。
 *
 * @param {object} actor 角色控制器（需带 position / group.position）
 * @param {object} target 目标（block + point）
 * @param {object} [opts]
 * @param {number|null} [opts.maxDistance] 距离上限；默认 null = 不判定
 * @param {number} [opts.verticalWeight] 垂直权重，默认 TUNING.range.verticalWeight
 * @returns {{ok:boolean, reason?:string, code?:string, distance?:number}}
 */
export function checkInteractReach(actor, target, opts = {}) {
  const maxDistance = Number.isFinite(opts.maxDistance) ? opts.maxDistance : null;
  if (maxDistance === null) return { ok: true };
  const origin = actorPosition(actor);
  if (!origin || !target) return { ok: true };   // 拿不到位置 → 不判定（降级）
  const cell = target.block
    ? { x: target.block.x, y: target.block.y, z: target.block.z }
    : target;
  const verticalWeight = Number.isFinite(opts.verticalWeight)
    ? opts.verticalWeight : TUNING.range.verticalWeight;
  const distance = distanceToCell(origin, cell, verticalWeight);
  if (distance > maxDistance) {
    return {
      ok: false,
      reason: TUNING.range.messages.interactTooFar,
      code: "OUT_OF_REACH",
      distance
    };
  }
  return { ok: true, distance };
}

/** 取角色脚底位置（兼容 position / group.position / {x,y,z}）。 */
export function actorPosition(actor) {
  if (!actor) return null;
  const p = actor.position || (actor.group && actor.group.position) || actor.root || null;
  if (!p) return null;
  const x = Number(p.x), y = Number(p.y), z = Number(p.z);
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return null;
  return { x, y, z };
}

/**
 * 执行一次交互（20.1 动作集）：
 * - "inspect"：查看角色面前/指定方块，返回方块信息（真实数据，
 *   来自注册表与世界状态，不是假提示）。
 * 其余动作在后续阶段随系统开放，未开放时明确返回未开放状态。
 *
 * @param {object} actor 角色控制器
 * @param {object} target 目标
 * @param {string} action 动作名
 * @param {object} [opts] {maxDistance, verticalWeight}；不传 maxDistance
 *   = 不做距离判定（保持旧行为，由调用方显式开启）。
 */
export function interact(actor, target, action, opts = {}) {
  if (action === "inspect") {
    if (!target || !target.def) return { ok: false, reason: "没有可查看的目标", code: "NO_TARGET" };
    const reach = checkInteractReach(actor, target, opts);
    if (!reach.ok) return reach;
    return {
      ok: true,
      action,
      distance: reach.distance,
      message: `${target.def.name}（${target.x}, ${target.y}, ${target.z}）` +
        (target.def.liquid ? " · 水域不可进入" : target.def.solid ? " · 实体方块" : "")
    };
  }
  return { ok: false, reason: `动作「${action}」尚未开放`, notOpen: true, code: "NOT_OPEN" };
}
