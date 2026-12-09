// ============================================================
// ORBIT 3.0 · engine3d/terrain
// 职责：3D 地形生成：由世界种子确定性生成 32×32×16 测试世界——
// 平原、高地与台阶、河流与木桥、沙滩、自由建造预留区。
// 同一种子必然生成同一世界（多人/存档一致性前提）；随机源为
// 本地实现的 mulberry32 + 坐标哈希噪声，不依赖 Math.random。
// 依赖方向：voxel。
// 阶段：第 20.1 —— 真实实现（替换 20.0 骨架）。注意：不复用旧
// terrain-rules 的格坐标存档格式（那是旧世界存档只读校验层）。
// ============================================================
import { BLOCK, VoxelWorld } from "../voxel/index.mjs";

export const MODULE = Object.freeze({
  name: "terrain",
  stage: "20.2C",
  dependsOn: Object.freeze(["voxel"])
});

/** 测试世界尺寸（方块）：水平 32×32，高度 16 层。 */
export const TEST_WORLD_SIZE = Object.freeze({ x: 32, y: 16, z: 32 });

/** 默认世界种子（情侣世界后续由服务端按 couple 分配，本地默认固定）。 */
export const DEFAULT_SEED = 20261207;

/** mulberry32 确定性随机源。 */
export function mulberry32(seed) {
  let a = seed | 0;
  return function next() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 坐标哈希噪声（0..1），用于平原微起伏与材质点缀，跨列连续性不要求。 */
export function hashNoise(seed, x, z) {
  let h = seed | 0;
  h = Math.imul(h ^ (x | 0), 374761393);
  h = Math.imul(h ^ (z | 0), 668265263);
  h = (h ^ (h >>> 13)) | 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** 河流中心线：x 随 z 缓弯（正弦），保证桥位计算与地形一致。 */
export function riverCenterX(z) {
  return 16 + Math.round(Math.sin(z * 0.32) * 1.6);
}

export const RIVER_HALF_WIDTH = 1; // 中心 ±1 共 3 格宽
export const WATER_TOP_Y = 3;       // 水面方块所在 y（顶面 = 4）
export const PLAINS_Y = 4;          // 平原草面方块 y（顶面 = 5）
export const BRIDGE_Z = Object.freeze([20, 21]); // 桥面覆盖的行
export const SPAWN = Object.freeze({ x: 5, z: 25 }); // 出生列（平原西南）
export const RESERVE = Object.freeze({ x0: 22, z0: 22, x1: 30, z1: 30 }); // 建造预留区

function fillColumn(world, x, z, topY, topBlock) {
  for (let y = 0; y <= topY; y += 1) {
    let id;
    // 20.3B：世界最底层（y=0）恒为基岩 —— 保护层，y=1 起保持原样。
    if (y === 0) id = BLOCK.BEDROCK;
    else if (y === topY) id = topBlock;
    else if (y >= topY - 2) id = BLOCK.DIRT;
    else id = BLOCK.STONE;
    world.set(x, y, z, id, false);
  }
}

/**
 * 生成测试世界（完整 VoxelWorld）。地形要素：
 * - 平原（顶面 5）带 ±0 微起伏（哈希噪声决定局部 4/5 高度）
 * - 西北高地：三级台地（顶面 6/7/8），南侧留有 1 格台阶坡道可步行登顶
 * - 南北向河流（宽 3，水面顶面 4，河床沙地），两岸沙滩
 * - 木桥：z=20..21 行，木板桥面与平原同高（顶面 5），可通行过河
 * - 东南自由建造预留区：平整草地 + 木板边框标记，内部无障碍物
 * - 零星岩石点缀（平原上的独立石块，不挡主要通道）
 */
export function generateTestWorld(seed = DEFAULT_SEED) {
  const world = new VoxelWorld({
    sizeX: TEST_WORLD_SIZE.x, sizeY: TEST_WORLD_SIZE.y, sizeZ: TEST_WORLD_SIZE.z, seed
  });
  const rng = mulberry32(seed);

  for (let z = 0; z < 32; z += 1) {
    for (let x = 0; x < 32; x += 1) {
      const center = riverCenterX(z);
      const distRiver = Math.abs(x - center);
      if (distRiver <= RIVER_HALF_WIDTH) {
        // 河道：河床沙（顶 y=2），其上水体 y=3
        fillColumn(world, x, z, 2, BLOCK.SAND);
        world.set(x, WATER_TOP_Y, z, BLOCK.WATER, false);
        continue;
      }
      if (distRiver === RIVER_HALF_WIDTH + 1) {
        // 两岸沙滩（顶面 5 与平原同高，便于上桥/近水）
        fillColumn(world, x, z, PLAINS_Y, BLOCK.SAND);
        continue;
      }
      // 高地：西北台地——核心矩形 [8..10]² 顶面 8（topY 7），向外
      // 按切比雪夫距离逐环降 1 格（topY 6、5），四面都是可步行台阶。
      const hdx = Math.max(8 - x, 0, x - 10);
      const hdz = Math.max(8 - z, 0, z - 10);
      const hd = Math.max(hdx, hdz);
      if (hd <= 2) {
        fillColumn(world, x, z, PLAINS_Y + 3 - hd, BLOCK.GRASS); // topY: 核心 7 / 环1 6 / 环2 5
        continue;
      }
      // 平原：噪声决定 4 或 5 的微起伏（保持台阶可通行：相邻差 ≤1 由噪声平滑保证不了，
      // 因此只在远离通道的散布点抬高，且抬高点四周以 1 格落差自然成台阶）
      const n = hashNoise(seed, x, z);
      const topY = n > 0.86 ? PLAINS_Y + 1 : PLAINS_Y;
      fillColumn(world, x, z, topY, BLOCK.GRASS);
    }
  }

  // 木桥：覆盖 BRIDGE_Z 两行、河流及两岸（中心 ±3），桥面木板 y=4（顶面 5），
  // 桥下保留水体；两端与沙滩/草地同高衔接。
  for (const z of BRIDGE_Z) {
    const center = riverCenterX(z);
    for (let x = center - 3; x <= center + 3; x += 1) {
      // 清除桥面以上与桥面位置的原有方块，再铺木板
      for (let y = PLAINS_Y; y < TEST_WORLD_SIZE.y; y += 1) world.set(x, y, z, BLOCK.AIR, false);
      world.set(x, PLAINS_Y, z, BLOCK.PLANK, false);
      // 桥墩：两岸内侧各一根石柱到河床
      if (Math.abs(x - center) === 2) {
        world.set(x, WATER_TOP_Y, z, BLOCK.STONE, false);
      }
    }
  }

  // 出生点周边 3×3 强制平整（顶面 5 草地），保证落点稳定
  for (let z = SPAWN.z - 1; z <= SPAWN.z + 1; z += 1) {
    for (let x = SPAWN.x - 1; x <= SPAWN.x + 1; x += 1) {
      for (let y = PLAINS_Y + 1; y < TEST_WORLD_SIZE.y; y += 1) world.set(x, y, z, BLOCK.AIR, false);
      fillColumn(world, x, z, PLAINS_Y, BLOCK.GRASS);
    }
  }

  // 建造预留区：强制平整（顶面 5 草地），木板边框（与地面同层嵌入，不凸起）
  for (let z = RESERVE.z0; z <= RESERVE.z1; z += 1) {
    for (let x = RESERVE.x0; x <= RESERVE.x1; x += 1) {
      for (let y = PLAINS_Y + 1; y < TEST_WORLD_SIZE.y; y += 1) world.set(x, y, z, BLOCK.AIR, false);
      fillColumn(world, x, z, PLAINS_Y, BLOCK.GRASS);
      const border = x === RESERVE.x0 || x === RESERVE.x1 || z === RESERVE.z0 || z === RESERVE.z1;
      if (border) world.set(x, PLAINS_Y, z, BLOCK.PLANK, false);
    }
  }

  // 零星岩石点缀：平原随机 5 处独立石块（避开河道/桥/预留区/出生点周边）
  let placed = 0;
  let guard = 0;
  while (placed < 5 && guard < 200) {
    guard += 1;
    const x = 2 + Math.floor(rng() * 28);
    const z = 2 + Math.floor(rng() * 28);
    if (Math.abs(x - riverCenterX(z)) <= 3) continue;
    if (x >= RESERVE.x0 - 1 && z >= RESERVE.z0 - 1) continue;
    if (Math.abs(x - SPAWN.x) <= 2 && Math.abs(z - SPAWN.z) <= 2) continue;
    if (x <= 12 && z <= 12) continue; // 高地区
    const top = world.columnTop(x, z);
    if (top < 0 || world.get(x, top, z) !== BLOCK.GRASS) continue;
    world.set(x, top + 1, z, BLOCK.STONE, false);
    placed += 1;
  }

  // 世界边界：四周升起一圈石墙基座（顶面 6）防止走出世界（与 physics 越界
  // 阻挡双保险），视觉上是低矮石埂。
  for (let i = 0; i < 32; i += 1) {
    for (const [x, z] of [[i, 0], [i, 31], [0, i], [31, i]]) {
      if (Math.abs(x - riverCenterX(z)) <= RIVER_HALF_WIDTH) continue; // 河流穿界而过，不堵水口
      const top = world.columnTop(x, z);
      for (let y = top + 1; y <= PLAINS_Y + 1; y += 1) world.set(x, y, z, BLOCK.STONE, false);
    }
  }

  return world;
}

/**
 * 20.0 骨架接口的兼容实现：创建地形生成器。
 * @param {{seed?: number}} options
 */
export function createTerrainGenerator(options = {}) {
  const seed = Number.isFinite(options.seed) ? options.seed | 0 : DEFAULT_SEED;
  return { seed, generate: () => generateTestWorld(seed) };
}

/** 20.0 骨架接口的兼容说明：20.1 的世界按整图生成（32×32 一次成型），
 * 区块只是存储/网格化单位；本函数返回包含目标区块的世界（已生成）。 */
export function generateChunk(generator, coord) {
  const world = generator.generate();
  return world.chunkAt(coord.x * 16, coord.y * 16, coord.z * 16, false);
}
