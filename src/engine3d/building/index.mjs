// ============================================================
// ORBIT 3.0 · engine3d/building
// 职责：自由建造：体素放置/拆除/旋转的会话与预览。所有落盘变更必须经服务端权威校验（沿用旧世界 UNTRUSTED 纪律：客户端不决定余额、数量与归属）。
// 依赖方向：voxel、physics、inventory、persistence。
// 阶段：第 20.0 骨架——只有接口签名与职责边界，不含实现；
// 调用任意接口都会抛 NOT_IMPLEMENTED，禁止以假数据冒充功能。
// ============================================================
import { notImplemented} from "../not-implemented.mjs";

export const MODULE = Object.freeze({
name: "building",
stage: "20.0-skeleton",
dependsOn: Object.freeze(["voxel", "physics", "inventory", "persistence"])
});

/**
* 开启建造会话。
* @param {object} world @param {string} actorId
*/
export function createBuildSession(world, actorId) {
return notImplemented("building", "createBuildSession");
}

/**
* 请求放置方块（仅产生待校验操作，服务端裁决后才生效）。
* @param {object} session @param {{x:number,y:number,z:number}} pos @param {number} blockId
*/
export function requestPlace(session, pos, blockId) {
return notImplemented("building", "requestPlace");
}

/** 请求拆除方块。 @param {object} session @param {{x:number,y:number,z:number}} pos */
export function requestRemove(session, pos) {
return notImplemented("building", "requestRemove");
}
