// ============================================================
// ORBIT 3.0 · engine3d/interaction
// 职责：物体交互：可交互物注册、交互菜单与动作派发。交互目标必须有稳定 id 与世界坐标（沿用旧世界纪律）。
// 依赖方向：physics、character。
// 阶段：第 20.0 骨架——只有接口签名与职责边界，不含实现；
// 调用任意接口都会抛 NOT_IMPLEMENTED，禁止以假数据冒充功能。
// ============================================================
import { notImplemented} from "../not-implemented.mjs";

export const MODULE = Object.freeze({
name: "interaction",
stage: "20.0-skeleton",
dependsOn: Object.freeze(["physics", "character"])
});

/**
* 注册可交互物定义。
* @param {{id: string, actions: string[]}} def
*/
export function registerInteractable(def) {
return notImplemented("interaction", "registerInteractable");
}

/**
* 执行一次交互。
* @param {object} actor 角色实例 @param {string} targetId @param {string} action
*/
export function interact(actor, targetId, action) {
return notImplemented("interaction", "interact");
}
