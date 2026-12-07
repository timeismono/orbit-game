// ============================================================
// ORBIT 3.0 · engine3d/persistence
// 职责：存档：3D 世界文档的版本化读写。文档格式 orbit3d-world/v1 与旧世界存档（couple_builds 等）完全隔离；旧存档只读，读取路径走保留的旧服务端模块，不在此模块内解析。
// 依赖方向：voxel。
// 阶段：第 20.0 骨架——只有接口签名与职责边界，不含实现；
// 调用任意接口都会抛 NOT_IMPLEMENTED，禁止以假数据冒充功能。
// ============================================================
import { notImplemented} from "../not-implemented.mjs";

export const MODULE = Object.freeze({
name: "persistence",
stage: "20.0-skeleton",
dependsOn: Object.freeze(["voxel"])
});

/** 3D 世界存档文档格式版本。后续阶段只可递增，并配套迁移器。 */
export const WORLD_DOC_FORMAT = "orbit3d-world/v1";

/**
* 读取 3D 世界文档。
* @param {string} worldId
* @returns {object} 世界文档（格式见 WORLD_DOC_FORMAT）
*/
export function loadWorld(worldId) {
return notImplemented("persistence", "loadWorld");
}

/**
* 保存 3D 世界文档（带 revision 乐观锁，沿用旧世界纪律）。
* @param {string} worldId @param {object} doc @param {number} expectedRevision
*/
export function saveWorld(worldId, doc, expectedRevision) {
return notImplemented("persistence", "saveWorld");
}
