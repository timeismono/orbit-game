// ============================================================
// ORBIT 3.0 · engine3d/camera
// 职责：镜头控制：跟随/全景/自由视角、双指锚点缩放、拖拽与点击的阈值分离。只产出镜头状态，命中判定走 physics.raycast。
// 依赖方向：engine。
// 阶段：第 20.0 骨架——只有接口签名与职责边界，不含实现；
// 调用任意接口都会抛 NOT_IMPLEMENTED，禁止以假数据冒充功能。
// ============================================================
import { notImplemented} from "../not-implemented.mjs";

export const MODULE = Object.freeze({
name: "camera",
stage: "20.0-skeleton",
dependsOn: Object.freeze(["engine"])
});

/** 镜头模式：local=局部跟随（默认），overview=全景（显式触发），free=自由。 */
export const CAMERA_MODES = Object.freeze(["local", "overview", "free"]);

/**
* 创建镜头控制器。
* @param {{mode?: string, target?: object}} options
*/
export function createCameraController(options) {
return notImplemented("camera", "createCameraController");
}

/**
* 更新镜头状态。
* @param {object} controller @param {number} dt 秒
* @returns {object} cameraState（供 rendering 使用）
*/
export function updateCamera(controller, dt) {
return notImplemented("camera", "updateCamera");
}
