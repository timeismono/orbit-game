// ============================================================
// ORBIT 3.0 · engine3d/engine
// 职责：3D 引擎核心：主循环、时钟、事件总线与模块装配。所有其他模块的生命周期由引擎托管。
// 依赖方向：无内部依赖（最底层）。
// 阶段：第 20.0 骨架——只有接口签名与职责边界，不含实现；
// 调用任意接口都会抛 NOT_IMPLEMENTED，禁止以假数据冒充功能。
// ============================================================
import { notImplemented} from "../not-implemented.mjs";

export const MODULE = Object.freeze({
name: "engine",
stage: "20.0-skeleton",
dependsOn: Object.freeze([])
});

/** 引擎事件名（骨架期预留，后续阶段只增不改语义）。 */
export const ENGINE_EVENTS = Object.freeze(["boot", "tick", "resize", "shutdown"]);

/**
* 创建引擎实例。
* @param {{canvas?: object, worldId?: string, quality?: string}} config
* @returns {object} engine 实例（接口占位）
*/
export function createEngine(config) {
return notImplemented("engine", "createEngine");
}

/** 启动主循环。 @param {object} engine */
export function startEngine(engine) {
return notImplemented("engine", "startEngine");
}

/** 停止主循环并释放资源。 @param {object} engine */
export function stopEngine(engine) {
return notImplemented("engine", "stopEngine");
}
