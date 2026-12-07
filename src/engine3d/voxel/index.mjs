// ============================================================
// ORBIT 3.0 · engine3d/voxel
// 职责：体素与区块：方块注册表、区块（chunk）数据结构与脏标记。3D 世界的唯一空间数据源。
// 依赖方向：无内部依赖（数据基础层）。
// 阶段：第 20.0 骨架——只有接口签名与职责边界，不含实现；
// 调用任意接口都会抛 NOT_IMPLEMENTED，禁止以假数据冒充功能。
// ============================================================
import { notImplemented} from "../not-implemented.mjs";

export const MODULE = Object.freeze({
name: "voxel",
stage: "20.0-skeleton",
dependsOn: Object.freeze([])
});

/** 区块边长（方块数）；高度方向分段策略在后续阶段定稿。 */
export const CHUNK_SIZE = 16;

/** 区块坐标 -> 稳定键。 @param {{x:number,y:number,z:number}} coord */
export function chunkKey(coord) {
return `${coord.x},${coord.y},${coord.z}`;
}

/**
* 创建空区块。
* @param {{x:number,y:number,z:number}} coord
*/
export function createChunk(coord) {
return notImplemented("voxel", "createChunk");
}

/** 读取方块 id。 @param {object} chunk @param {number} x @param {number} y @param {number} z */
export function getBlock(chunk, x, y, z) {
return notImplemented("voxel", "getBlock");
}

/** 写入方块并标脏。 @param {object} chunk @param {number} x @param {number} y @param {number} z @param {number} blockId */
export function setBlock(chunk, x, y, z, blockId) {
return notImplemented("voxel", "setBlock");
}
