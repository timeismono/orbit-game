// ============================================================
// ORBIT 3.0 · engine3d/voxel
// 职责：体素数据层：方块注册表、区块存储、世界容器、高度数据、
// 编辑增量（delta）序列化。本模块是 3D 世界的唯一空间数据源，
// 纯逻辑实现（不依赖 three），可在 Node 中直接测试。
// 依赖方向：无内部依赖（数据基础层）。
// 阶段：第 20.1 —— 真实实现（替换 20.0 的 notImplemented 骨架）。
// ============================================================
import { BLOCK, blockDef, isLiquid, isSolid } from "./blocks.mjs";

export * from "./blocks.mjs";

export const MODULE = Object.freeze({
  name: "voxel",
  stage: "20.2B",
  dependsOn: Object.freeze([])
});

/** 区块边长（方块数）：水平与垂直同为 16，世界按区块索引。 */
export const CHUNK_SIZE = 16;

/** 世界格式版本（与 persistence 的文档格式对齐）。 */
export const WORLD_FORMAT = "orbit3d-world/v1";

/** 区块坐标 -> 稳定键。 @param {{x:number,y:number,z:number}} coord */
export function chunkKey(coord) {
  return `${coord.x},${coord.y},${coord.z}`;
}

export function chunkCoordOf(x, y, z) {
  return {
    x: Math.floor(x / CHUNK_SIZE),
    y: Math.floor(y / CHUNK_SIZE),
    z: Math.floor(z / CHUNK_SIZE)
  };
}

/** 创建空区块（全部空气）。数据为 Uint8Array，索引 = (y*16+z)*16+x。 */
export function createChunk(coord) {
  return {
    coord: { x: coord.x, y: coord.y, z: coord.z },
    data: new Uint8Array(CHUNK_SIZE * CHUNK_SIZE * CHUNK_SIZE),
    dirty: true
  };
}

function localIndex(x, y, z) {
  return (y * CHUNK_SIZE + z) * CHUNK_SIZE + x;
}

/** 读取区块内方块 id（局部坐标 0..15）。 */
export function getBlock(chunk, x, y, z) {
  return chunk.data[localIndex(x, y, z)];
}

/** 写入区块内方块并标脏，返回是否发生变化。 */
export function setBlock(chunk, x, y, z, blockId) {
  const idx = localIndex(x, y, z);
  if (chunk.data[idx] === blockId) return false;
  chunk.data[idx] = blockId;
  chunk.dirty = true;
  return true;
}

/**
 * 体素世界容器。尺寸以方块为单位：sizeX/sizeY/sizeZ。
 * 内部按区块稀疏存储；越界读取一律空气、写入忽略。
 */
export class VoxelWorld {
  constructor({ sizeX = 32, sizeY = 16, sizeZ = 32, seed = 1 } = {}) {
    this.sizeX = sizeX;
    this.sizeY = sizeY;
    this.sizeZ = sizeZ;
    this.seed = seed | 0;
    this.format = WORLD_FORMAT;
    this.chunks = new Map();
    /** 编辑增量："x,y,z" -> blockId（相对种子地形的覆盖，用于存档）。 */
    this.edits = new Map();
  }

  inBounds(x, y, z) {
    return x >= 0 && y >= 0 && z >= 0 && x < this.sizeX && y < this.sizeY && z < this.sizeZ;
  }

  chunkAt(x, y, z, create = false) {
    const coord = chunkCoordOf(x, y, z);
    const key = chunkKey(coord);
    let chunk = this.chunks.get(key);
    if (!chunk && create) {
      chunk = createChunk(coord);
      this.chunks.set(key, chunk);
    }
    return chunk || null;
  }

  get(x, y, z) {
    if (!this.inBounds(x, y, z)) return BLOCK.AIR;
    const chunk = this.chunkAt(x, y, z, false);
    if (!chunk) return BLOCK.AIR;
    return getBlock(
      chunk,
      x - chunk.coord.x * CHUNK_SIZE,
      y - chunk.coord.y * CHUNK_SIZE,
      z - chunk.coord.z * CHUNK_SIZE
    );
  }

  /**
   * 写入方块。trackEdit=true 时记入编辑增量（玩家编辑用）；
   * 地形生成用 trackEdit=false。返回实际发生变化的区块键集合
   * （含跨界邻居，供渲染层局部重建）。
   */
  set(x, y, z, blockId, trackEdit = false) {
    if (!this.inBounds(x, y, z)) return [];
    const chunk = this.chunkAt(x, y, z, true);
    const lx = x - chunk.coord.x * CHUNK_SIZE;
    const ly = y - chunk.coord.y * CHUNK_SIZE;
    const lz = z - chunk.coord.z * CHUNK_SIZE;
    if (!setBlock(chunk, lx, ly, lz, blockId)) return [];
    if (trackEdit) this.edits.set(`${x},${y},${z}`, blockId);
    const touched = new Set([chunkKey(chunk.coord)]);
    const probes = [
      [lx === 0, x - 1, y, z], [lx === CHUNK_SIZE - 1, x + 1, y, z],
      [ly === 0, x, y - 1, z], [ly === CHUNK_SIZE - 1, x, y + 1, z],
      [lz === 0, x, y, z - 1], [lz === CHUNK_SIZE - 1, x, y, z + 1]
    ];
    for (const [onBorder, nx, ny, nz] of probes) {
      if (!onBorder || !this.inBounds(nx, ny, nz)) continue;
      const neighbor = this.chunkAt(nx, ny, nz, false);
      if (neighbor) { neighbor.dirty = true; touched.add(chunkKey(neighbor.coord)); }
    }
    return [...touched];
  }

  /** 某列最高非空方块的 y（无方块返回 -1）。 */
  columnTop(x, z) {
    if (x < 0 || z < 0 || x >= this.sizeX || z >= this.sizeZ) return -1;
    for (let y = this.sizeY - 1; y >= 0; y -= 1) {
      if (this.get(x, y, z) !== BLOCK.AIR) return y;
    }
    return -1;
  }

  /**
   * 某列的站立面高度：最高「实体」方块顶面（y+1，角色脚底落点）。
   * 水列不作为站立面（水域不可进入）；无实体方块返回 null。
   */
  standHeight(x, z) {
    if (x < 0 || z < 0 || x >= this.sizeX || z >= this.sizeZ) return null;
    for (let y = this.sizeY - 1; y >= 0; y -= 1) {
      const id = this.get(x, y, z);
      if (isSolid(id)) return y + 1;
      if (isLiquid(id)) return null;
    }
    return null;
  }

  /** 该列是否为水域列（顶层非空方块是液体）。 */
  isWaterColumn(x, z) {
    const top = this.columnTop(x, z);
    return top >= 0 && isLiquid(this.get(x, top, z));
  }

  *allChunks() { yield* this.chunks.values(); }

  /**
   * 过滤装饰点位：**支撑方块已被挖掉的点位不再生成装饰**。
   *
   * 20.3B-01「幽灵方块」修复：装饰（草簇/小花/碎石/占位树）的点位
   * 由地形生成器在生成期确定性给出，之前渲染层只按点位生成装饰，
   * 玩家挖掉支撑方块后装饰会悬空留在空中（视觉幽灵）。
   * 这里以**世界数据**为准过滤：支撑方块不实心了就不画装饰。
   *
   * @param {Array<{x:number,y:number,topY:number,kind:string}>} [spots]
   * @returns {Array} 仍然有支撑的点位
   */
  supportedDecorSpots(spots = this.decorSpots) {
    const out = [];
    if (!Array.isArray(spots)) return out;
    for (const spot of spots) {
      if (!spot) continue;
      if (isSolid(this.get(spot.x, spot.topY, spot.z))) out.push(spot);
    }
    return out;
  }

  /** 编辑增量序列化（存档用，格式见 docs/VOXEL-FORMAT.md）。 */
  serializeEdits() {
    const out = {};
    for (const [key, id] of this.edits) out[key] = id;
    return { format: this.format, seed: this.seed, edits: out };
  }

  /** 应用编辑增量（在地形生成之后调用）。返回受影响区块键。 */
  applyEdits(doc) {
    const touched = new Set();
    if (!doc || doc.format !== this.format || !doc.edits) return [];
    for (const [key, id] of Object.entries(doc.edits)) {
      const [x, y, z] = key.split(",").map(Number);
      if (!Number.isFinite(x + y + z)) continue;
      const blockId = Number(id) | 0;
      this.edits.set(key, blockId);
      for (const k of this.set(x, y, z, blockId, false)) touched.add(k);
    }
    return [...touched];
  }

  clearEdits() { this.edits.clear(); }
}

export { blockDef };
