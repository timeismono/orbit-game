// ============================================================
// ORBIT 3.0 · engine3d/rendering
// 职责：渲染系统：场景图提交、材质与光照、画质分级。渲染后端（WebGL 库选型）为待决策项，本接口与具体库解耦。
// 依赖方向：engine、voxel、assets。
// 阶段：第 20.0 骨架——只有接口签名与职责边界，不含实现；
// 调用任意接口都会抛 NOT_IMPLEMENTED，禁止以假数据冒充功能。
// ============================================================
import { notImplemented} from "../not-implemented.mjs";

export const MODULE = Object.freeze({
name: "rendering",
stage: "20.0-skeleton",
dependsOn: Object.freeze(["engine", "voxel", "assets"])
});

/** 画质档位（与旧世界三档画质的经验对齐，数值后续阶段标定）。 */
export const QUALITY_TIERS = Object.freeze(["low", "medium", "high"]);

/**
* 创建渲染器。
* @param {object} canvas 目标画布
* @param {{quality?: string, dprCap?: number}} options
*/
export function createRenderer(canvas, options) {
return notImplemented("rendering", "createRenderer");
}

/**
* 提交一帧。
* @param {object} renderer
* @param {object} scene 场景描述（由 voxel/terrain/character 产出）
* @param {object} cameraState camera 模块的镜头状态
*/
export function renderFrame(renderer, scene, cameraState) {
return notImplemented("rendering", "renderFrame");
}
