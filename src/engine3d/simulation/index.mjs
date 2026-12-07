// ============================================================
// ORBIT 3.0 · engine3d/simulation
// 职责：生活模拟：昼夜节律、猫咪日常、作物与生活事件的模拟时钟。业务时间以服务端为准（沿用旧世界纪律），客户端模拟只做表现预测。
// 依赖方向：terrain、character。
// 阶段：第 20.0 骨架——只有接口签名与职责边界，不含实现；
// 调用任意接口都会抛 NOT_IMPLEMENTED，禁止以假数据冒充功能。
// ============================================================
import { notImplemented} from "../not-implemented.mjs";

export const MODULE = Object.freeze({
name: "simulation",
stage: "20.0-skeleton",
dependsOn: Object.freeze(["terrain", "character"])
});

/**
* 创建模拟实例。
* @param {object} world
*/
export function createSimulation(world) {
return notImplemented("simulation", "createSimulation");
}

/**
* 推进模拟。
* @param {object} simulation @param {number} dt 秒
*/
export function tickSimulation(simulation, dt) {
return notImplemented("simulation", "tickSimulation");
}
