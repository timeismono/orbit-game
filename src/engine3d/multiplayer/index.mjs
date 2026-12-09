// ============================================================
// ORBIT 3.0 · engine3d/multiplayer
// 职责：双人联网：情侣房间会话、状态同步与断线恢复。传输层沿用保留的 CoupleRoom Durable Object（room.js）；3D 同步协议在后续阶段定义，本模块是其唯一入口。
// 依赖方向：persistence、simulation。
// 阶段：第 20.0 骨架——只有接口签名与职责边界，不含实现；
// 调用任意接口都会抛 NOT_IMPLEMENTED，禁止以假数据冒充功能。
// ============================================================
import { notImplemented} from "../not-implemented.mjs";

export const MODULE = Object.freeze({
name: "multiplayer",
stage: "20.0-skeleton",
dependsOn: Object.freeze(["persistence", "simulation"])
});

/**
* 加入情侣房间会话。
* @param {{coupleId: string}} options
*/
export function joinSession(options) {
return notImplemented("multiplayer", "joinSession");
}

/**
* 提交本地状态增量（位置/动作），等待服务端广播。
* @param {object} session @param {object} delta
*/
export function pushState(session, delta) {
return notImplemented("multiplayer", "pushState");
}
