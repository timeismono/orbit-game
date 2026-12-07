// ============================================================
// ORBIT 3.0 · engine3d/assets
// 职责：素材管理：3D 模型/贴图/动画/音频的登记、按需加载与缓存失效。原创美术源文件在仓库外 ~/workspace/orbit-assets 保管，入仓资产须经登记。
// 依赖方向：无内部依赖（资源基础层）。
// 阶段：第 20.0 骨架——只有接口签名与职责边界，不含实现；
// 调用任意接口都会抛 NOT_IMPLEMENTED，禁止以假数据冒充功能。
// ============================================================
import { notImplemented} from "../not-implemented.mjs";

export const MODULE = Object.freeze({
name: "assets",
stage: "20.0-skeleton",
dependsOn: Object.freeze([])
});

/** 资产类别。 */
export const ASSET_KINDS = Object.freeze(["model", "texture", "animation", "audio"]);

/**
* 登记资产。
* @param {{id: string, kind: string, uri: string}} def
*/
export function registerAsset(def) {
return notImplemented("assets", "registerAsset");
}

/**
* 按需加载资产。
* @param {string} assetId
*/
export function loadAsset(assetId) {
return notImplemented("assets", "loadAsset");
}
