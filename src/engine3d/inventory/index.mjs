// ============================================================
// ORBIT 3.0 · engine3d/inventory
// 职责：资源与背包：3D 世界的物品与数量视图。星尘等货币的权威账本仍在保留的服务端领域规则（build-rules 的 applyDustAward 等）中，本模块只做适配，不另立账本。
// 依赖方向：persistence。
// 阶段：第 20.0 骨架——只有接口签名与职责边界，不含实现；
// 调用任意接口都会抛 NOT_IMPLEMENTED，禁止以假数据冒充功能。
// ============================================================
import { notImplemented} from "../not-implemented.mjs";

export const MODULE = Object.freeze({
name: "inventory",
stage: "20.0-skeleton",
dependsOn: Object.freeze(["persistence"])
});

/**
* 读取某归属者的背包视图（服务端为准）。
* @param {string} ownerId
*/
export function loadInventory(ownerId) {
return notImplemented("inventory", "loadInventory");
}

/**
* 请求增减物品（仅产生待校验操作）。
* @param {string} ownerId @param {string} itemId @param {number} delta
*/
export function requestItemChange(ownerId, itemId, delta) {
return notImplemented("inventory", "requestItemChange");
}
