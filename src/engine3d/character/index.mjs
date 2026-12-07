// ============================================================
// ORBIT 3.0 · engine3d/character
// 职责：角色与动画：男孩、女孩、猫咪三位原创角色的 3D 化装配与动画状态机。角色身份与原创资产来源见 assets 模块登记。
// 依赖方向：assets、physics、navigation。
// 阶段：第 20.0 骨架——只有接口签名与职责边界，不含实现；
// 调用任意接口都会抛 NOT_IMPLEMENTED，禁止以假数据冒充功能。
// ============================================================
import { notImplemented} from "../not-implemented.mjs";

export const MODULE = Object.freeze({
name: "character",
stage: "20.0-skeleton",
dependsOn: Object.freeze(["assets", "physics", "navigation"])
});

/** 角色槽位：与旧世界三位原创角色一一对应，身份不可替换。 */
export const CHARACTER_SLOTS = Object.freeze(["boy", "girl", "cat"]);

/**
* 创建角色实例。
* @param {{slot: string, modelAssetId: string}} def
*/
export function createCharacter(def) {
return notImplemented("character", "createCharacter");
}

/**
* 播放动画片段。
* @param {object} character @param {string} clip
* @param {{loop?: boolean, blendMs?: number}} options
*/
export function playAnimation(character, clip, options) {
return notImplemented("character", "playAnimation");
}
