// ============================================================
// ORBIT 3.0 · engine3d/physics
// 职责：碰撞与空间规则：AABB 碰撞、角色控制器物理、射线检测。只回答空间问题，不持有业务状态。
// 依赖方向：voxel。
// 阶段：第 20.0 骨架——只有接口签名与职责边界，不含实现；
// 调用任意接口都会抛 NOT_IMPLEMENTED，禁止以假数据冒充功能。
// ============================================================
import { notImplemented} from "../not-implemented.mjs";

export const MODULE = Object.freeze({
name: "physics",
stage: "20.0-skeleton",
dependsOn: Object.freeze(["voxel"])
});

/**
* 创建物理体。
* @param {{size:{x:number,y:number,z:number}, position:{x:number,y:number,z:number}}} desc
*/
export function createBody(desc) {
return notImplemented("physics", "createBody");
}

/**
* 推进一步物理并解算碰撞。
* @param {object} world voxel 世界视图
* @param {object[]} bodies
* @param {number} dt 秒
*/
export function stepPhysics(world, bodies, dt) {
return notImplemented("physics", "stepPhysics");
}

/**
* 射线检测（交互拾取与镜头避障共用）。
* @param {object} world @param {{x:number,y:number,z:number}} origin
* @param {{x:number,y:number,z:number}} direction @param {number} maxDistance
*/
export function raycast(world, origin, direction, maxDistance) {
return notImplemented("physics", "raycast");
}
