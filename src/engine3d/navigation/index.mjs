// ============================================================
// ORBIT 3.0 · engine3d/navigation
// 职责：三维寻路：基于体素可行走面的导航图构建与 A* 查询，供角色与宠物 AI 使用。
// 依赖方向：voxel、physics。
// 阶段：第 20.0 骨架——只有接口签名与职责边界，不含实现；
// 调用任意接口都会抛 NOT_IMPLEMENTED，禁止以假数据冒充功能。
// ============================================================
import { notImplemented} from "../not-implemented.mjs";

export const MODULE = Object.freeze({
name: "navigation",
stage: "20.0-skeleton",
dependsOn: Object.freeze(["voxel", "physics"])
});

/**
* 为区块构建/更新导航图。
* @param {object} chunk voxel chunk
*/
export function buildNavGraph(chunk) {
return notImplemented("navigation", "buildNavGraph");
}

/**
* 查询路径。
* @param {object} navGraph
* @param {{x:number,y:number,z:number}} start
* @param {{x:number,y:number,z:number}} goal
* @returns {{ok: boolean, path?: object[], reason?: string}}
*/
export function findPath(navGraph, start, goal) {
return notImplemented("navigation", "findPath");
}
