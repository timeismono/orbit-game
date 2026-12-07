// ============================================================
// ORBIT 3.0 · engine3d/terrain
// 职责：3D 地形生成：高度场/体素地形生成、生态与河湖雕刻。注意：不复用旧 terrain-rules 的格坐标存档格式（那是旧世界存档的只读校验层）。
// 依赖方向：voxel。
// 阶段：第 20.0 骨架——只有接口签名与职责边界，不含实现；
// 调用任意接口都会抛 NOT_IMPLEMENTED，禁止以假数据冒充功能。
// ============================================================
import { notImplemented} from "../not-implemented.mjs";

export const MODULE = Object.freeze({
name: "terrain",
stage: "20.0-skeleton",
dependsOn: Object.freeze(["voxel"])
});

/**
* 创建地形生成器。
* @param {{seed: number|string}} options 世界种子（同一情侣世界必须可复现）
*/
export function createTerrainGenerator(options) {
return notImplemented("terrain", "createTerrainGenerator");
}

/**
* 生成一个区块的地形方块。
* @param {object} generator
* @param {{x:number,y:number,z:number}} coord
* @returns {object} voxel chunk
*/
export function generateChunk(generator, coord) {
return notImplemented("terrain", "generateChunk");
}
