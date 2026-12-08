// ============================================================
// ORBIT 3.0 · engine3d/terrain/showcase（20.2A 新增）
// 职责：美术验收专用世界生成器——确定性种子、与测试世界和
// 情侣真实存档完全隔离（独立 worldId `dev-showcase-v1` 与
// 独立本地存档键，绝不写入既有存档）。构图要素：中央平原、
// 西北三级台地、北部岩石崖壁（普通岩 + 苔藓岩点缀）、弯曲
// 河流 + 沙岸 + 木桥、东南积雪区（含雪丘）、农田干湿测试区、
// L 形草台（内外转角特写）、形态预览展示台（水环隔离，角色
// 不可达）、建筑预留地、植被预留地。
// 坡道/石阶/薄板/草坡等预览形态只出现在展示台上：在真实碰撞
// 适配完成前不得宣称可通行（见 docs/VOXEL-FORMAT.md）。
// 依赖方向：voxel。阶段：20.2A。
// ============================================================
import { BLOCK, VoxelWorld } from "../voxel/index.mjs";
import { TEST_WORLD_SIZE, hashNoise } from "./index.mjs";

export const MODULE = Object.freeze({
  name: "terrain-showcase",
  stage: "20.2A",
  dependsOn: Object.freeze(["voxel", "terrain"])
});

/** 验收世界专属 ID（本地存档键与之绑定，隔离真实存档）。 */
export const SHOWCASE_WORLD_ID = "dev-showcase-v1";
export const SHOWCASE_SEED = 20261208;
export const SHOWCASE_SPAWN = Object.freeze({ x: 6, z: 14 });

/** 验收场景河流中心线（与测试世界不同的弯曲相位）。 */
export function showcaseRiverCenterX(z) {
  return 21 + Math.round(Math.sin(z * 0.22) * 2);
}

function fillColumn(world, x, z, topY, topBlock, subBlock = null) {
  for (let y = 0; y <= topY; y += 1) {
    let id;
    // 20.3B：世界最底层（y=0）恒为基岩 —— 保护层，y=1 起保持原样。
    if (y === 0) id = BLOCK.BEDROCK;
    else if (y === topY) id = topBlock;
    else if (subBlock) id = subBlock;
    else if (y >= topY - 2) id = BLOCK.DIRT;
    else id = BLOCK.STONE;
    world.set(x, y, z, id, false);
  }
}

const inRect = (x, z, r) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;

export const SHOWCASE_ZONES = Object.freeze({
  terraces: Object.freeze({ x0: 0, z0: 0, x1: 8, z1: 8 }),
  cliff: Object.freeze({ x0: 10, z0: 0, x1: 17, z1: 2 }),
  snow: Object.freeze({ x0: 26, z0: 2, x1: 30, z1: 8 }),
  farmland: Object.freeze({ x0: 24, z0: 16, x1: 29, z1: 22 }),
  cornerPlatform: Object.freeze({ x0: 8, z0: 18, x1: 11, z1: 21 }),
  pond: Object.freeze({ x0: 10, z0: 23, x1: 16, z1: 29 }),
  platform: Object.freeze({ x0: 11, z0: 25, x1: 14, z1: 27 }),
  buildingReserve: Object.freeze({ x0: 25, z0: 24, x1: 29, z1: 29 }),
  vegetation: Object.freeze({ x0: 2, z0: 24, x1: 7, z1: 29 })
});

/**
 * 生成验收世界。返回值附带：
 * - world.spawnPoint 出生列
 * - world.decorSpots 装饰点位（确定性）：[{x, z, topY, kind}]
 *   kind ∈ tuft|flower|pebble，供渲染层 InstancedMesh 使用，
 *   纯视觉、无碰撞、不参与寻路。
 */
export function generateShowcaseWorld(seed = SHOWCASE_SEED) {
  const world = new VoxelWorld({
    sizeX: TEST_WORLD_SIZE.x, sizeY: TEST_WORLD_SIZE.y, sizeZ: TEST_WORLD_SIZE.z, seed
  });
  const Z = SHOWCASE_ZONES;

  for (let z = 0; z < 32; z += 1) {
    for (let x = 0; x < 32; x += 1) {
      const center = showcaseRiverCenterX(z);
      const distRiver = Math.abs(x - center);

      // 河道与沙岸（优先于其它区域判定）
      if (distRiver <= 1) {
        fillColumn(world, x, z, 2, BLOCK.SAND);
        world.set(x, 3, z, BLOCK.WATER, false);
        continue;
      }
      if (distRiver === 2) {
        fillColumn(world, x, z, 4, BLOCK.SAND);
        continue;
      }
      // 西北三级台地（切比雪夫环：核心 7 / 环 6 / 环 5）
      if (inRect(x, z, Z.terraces)) {
        const hdx = Math.max(3 - x, 0, x - 5);
        const hdz = Math.max(3 - z, 0, z - 5);
        const hd = Math.max(hdx, hdz);
        if (hd <= 2) {
          fillColumn(world, x, z, 4 + 3 - hd, BLOCK.GRASS);
          continue;
        }
      }
      // 北部岩石崖壁：整列岩石，崖顶按哈希点缀苔藓岩（独立类型）
      if (inRect(x, z, Z.cliff)) {
        const mossy = hashNoise(seed, x * 5 + 11, z * 7 + 3) > 0.55;
        fillColumn(world, x, z, 7, mossy ? BLOCK.MOSS_ROCK : BLOCK.STONE, BLOCK.STONE);
        continue;
      }
      // 积雪测试区 + 雪丘（两级）
      if (inRect(x, z, Z.snow)) {
        let topY = 4;
        if (x >= 27 && x <= 29 && z >= 4 && z <= 6) topY = 5;
        if (x === 28 && z === 5) topY = 6;
        fillColumn(world, x, z, topY, BLOCK.SNOW);
        continue;
      }
      // 预览展示池（平台在后续步骤覆盖）：池心加深一层，
      // 使水深色差在验收场景中真实可见（池心深 2、池沿深 1）
      if (inRect(x, z, Z.pond)) {
        const deep = x >= 11 && x <= 15 && z >= 24 && z <= 28;
        fillColumn(world, x, z, deep ? 2 : 3, BLOCK.DIRT);
        world.set(x, deep ? 3 : 4, z, BLOCK.WATER, false);
        if (deep) world.set(x, 4, z, BLOCK.WATER, false);
        continue;
      }
      // L 形草台（转角特写）：缺东南 2×2 形成内凹角
      if (inRect(x, z, Z.cornerPlatform) && !(x >= 10 && z >= 20)) {
        fillColumn(world, x, z, 5, BLOCK.GRASS);
        continue;
      }
      // 农田测试区基底（表层在后续步骤分区）
      if (inRect(x, z, Z.farmland)) {
        fillColumn(world, x, z, 4, BLOCK.DIRT);
        continue;
      }
      // 建筑预留地 / 植被预留地 / 中央平原
      fillColumn(world, x, z, 4, BLOCK.GRASS);
    }
  }

  // 农田干湿分区（表层替换）
  for (let z = 17; z <= 19; z += 1) {
    for (let x = 24; x <= 26; x += 1) world.set(x, 4, z, BLOCK.FARMLAND_DRY, false);
  }
  for (let z = 20; z <= 22; z += 1) {
    for (let x = 27; x <= 29; x += 1) world.set(x, 4, z, BLOCK.FARMLAND_WET, false);
  }

  // 木桥（z=14..15，桥面与平原同高，桥下流水）
  for (const z of [14, 15]) {
    const center = showcaseRiverCenterX(z);
    for (let x = center - 3; x <= center + 3; x += 1) {
      for (let y = 4; y < TEST_WORLD_SIZE.y; y += 1) world.set(x, y, z, BLOCK.AIR, false);
      world.set(x, 4, z, BLOCK.PLANK, false);
      if (Math.abs(x - center) === 2) world.set(x, 3, z, BLOCK.STONE, false);
    }
  }

  // 预览展示台：石砖台（顶面 y=7），四周环水与外界隔离。
  // 台面陈列形态/材质原型（y=7），仅供观看，不可通行。
  for (let z = Z.platform.z0; z <= Z.platform.z1; z += 1) {
    for (let x = Z.platform.x0; x <= Z.platform.x1; x += 1) {
      for (let y = 5; y < TEST_WORLD_SIZE.y; y += 1) world.set(x, y, z, BLOCK.AIR, false);
      fillColumn(world, x, z, 6, BLOCK.STONE_BRICK, BLOCK.STONE);
    }
  }
  const exhibit = [
    [11, 25, BLOCK.GRASS_SLOPE], [12, 25, BLOCK.STONE_STEPS],
    [13, 25, BLOCK.STONE_PATH], [14, 25, BLOCK.GRASS],
    [11, 27, BLOCK.SNOW], [12, 27, BLOCK.FARMLAND_DRY],
    [13, 27, BLOCK.MOSS_ROCK], [14, 27, BLOCK.STONE_BRICK]
  ];
  for (const [x, z, id] of exhibit) world.set(x, 7, z, id, false);

  // 建筑预留地木板边框（同层嵌入）
  for (let z = Z.buildingReserve.z0; z <= Z.buildingReserve.z1; z += 1) {
    for (let x = Z.buildingReserve.x0; x <= Z.buildingReserve.x1; x += 1) {
      const border = x === Z.buildingReserve.x0 || x === Z.buildingReserve.x1
        || z === Z.buildingReserve.z0 || z === Z.buildingReserve.z1;
      if (border) world.set(x, 4, z, BLOCK.PLANK, false);
    }
  }

  // 出生点 3×3 强制平整
  for (let z = SHOWCASE_SPAWN.z - 1; z <= SHOWCASE_SPAWN.z + 1; z += 1) {
    for (let x = SHOWCASE_SPAWN.x - 1; x <= SHOWCASE_SPAWN.x + 1; x += 1) {
      for (let y = 5; y < TEST_WORLD_SIZE.y; y += 1) world.set(x, y, z, BLOCK.AIR, false);
      fillColumn(world, x, z, 4, BLOCK.GRASS);
    }
  }

  // 边界石埂（河流穿界处不堵）
  for (let i = 0; i < 32; i += 1) {
    for (const [x, z] of [[i, 0], [i, 31], [0, i], [31, i]]) {
      if (Math.abs(x - showcaseRiverCenterX(z)) <= 1) continue;
      const top = world.columnTop(x, z);
      for (let y = top + 1; y <= 5; y += 1) world.set(x, y, z, BLOCK.STONE, false);
    }
  }

  // 装饰点位（确定性）：只落在平原高度的草地上；植被预留地加密。
  const decorSpots = [];
  for (let z = 1; z < 31; z += 1) {
    for (let x = 1; x < 31; x += 1) {
      const top = world.columnTop(x, z);
      if (top !== 4 || world.get(x, top, z) !== BLOCK.GRASS) continue;
      if (Math.abs(x - SHOWCASE_SPAWN.x) <= 1 && Math.abs(z - SHOWCASE_SPAWN.z) <= 1) continue;
      if (inRect(x, z, Z.buildingReserve)) continue;
      const dense = inRect(x, z, Z.vegetation);
      const n = hashNoise(seed, x * 3 + 1, z * 3 + 7);
      if (n > (dense ? 0.5 : 0.16)) continue;
      const k = hashNoise(seed, x * 7 + 13, z * 5 + 29);
      decorSpots.push({
        x, z, topY: top,
        kind: k < 0.55 ? "tuft" : (k < 0.8 ? "flower" : "pebble")
      });
    }
  }

  world.spawnPoint = { ...SHOWCASE_SPAWN };
  world.decorSpots = decorSpots;
  return world;
}
