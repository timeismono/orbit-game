// ============================================================
// ORBIT 3.0 · engine3d/terrain/home（20.2B 新增）
// 职责：家园美术测试世界生成器——独立原创构图，独立
// worldId `dev-home-v1` 与独立本地存档键，与测试世界、
// 验收世界和情侣真实存档完全隔离，绝不写入既有存档。
// 八个区域：情侣住宅区 / 中央花园 / 河流及木桥 / 农田区 /
// 森林区 / 猫咪活动区 / 自由建造预留区 / 自然高地。区域以
// 沙土小径、台地与河岸自然连接；边界不用石墙圈：四周是
// 一圈高 1 格的草坡缓丘 + 树线，河流在东侧穿界而出。
// 住宅为体素方块搭建的原型（prototype），不是正式建筑
// 资产，已在资产注册表 building-house-prototype 登记标注。
// 与验收世界的分工：showcase 是地形/材质测试场（形态展示
// 台、材质特写），home 是生活场景构图测试场（居住动线、
// 伙伴活动、镜头构图）；两图并存，互不替代。
// 依赖方向：voxel。阶段：20.2B。
// ============================================================
import { BLOCK, VoxelWorld } from "../voxel/index.mjs";
import { TEST_WORLD_SIZE, hashNoise } from "./index.mjs";

export const MODULE = Object.freeze({
  name: "terrain-home",
  stage: "20.2B",
  dependsOn: Object.freeze(["voxel", "terrain"])
});

/** 家园世界专属 ID（本地存档键与之绑定，隔离真实存档）。 */
export const HOME_WORLD_ID = "dev-home-v1";
export const HOME_SEED = 20261209;
export const HOME_SPAWN = Object.freeze({ x: 6, z: 10 });
/** 女孩陪伴实体站位（住宅门前庭院，本地展示，非联网同步）。 */
export const HOME_GIRL_SPOT = Object.freeze({ x: 8, z: 10 });
/** 猫咪出生列（猫咪活动区）。 */
export const HOME_CAT_SPOT = Object.freeze({ x: 12, z: 5 });

/** 家园河流中心线（东侧）。 */
export function homeRiverCenterX(z) {
  return 27 + Math.round(Math.sin(z * 0.2) * 2);
}

function fillColumn(world, x, z, topY, topBlock, subBlock = null) {
  for (let y = 0; y <= topY; y += 1) {
    let id;
    if (y === topY) id = topBlock;
    else if (subBlock) id = subBlock;
    else if (y >= topY - 2) id = BLOCK.DIRT;
    else id = BLOCK.STONE;
    world.set(x, y, z, id, false);
  }
}

const inRect = (x, z, r) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;

export const HOME_ZONES = Object.freeze({
  home: Object.freeze({ x0: 2, z0: 2, x1: 10, z1: 11, label: "情侣住宅区" }),
  garden: Object.freeze({ x0: 12, z0: 12, x1: 19, z1: 19, label: "中央花园" }),
  river: Object.freeze({ x0: 24, z0: 0, x1: 31, z1: 31, label: "河流及木桥" }),
  farm: Object.freeze({ x0: 2, z0: 20, x1: 10, z1: 28, label: "农田区" }),
  forest: Object.freeze({ x0: 0, z0: 12, x1: 4, z1: 19, label: "森林区" }),
  cat: Object.freeze({ x0: 11, z0: 3, x1: 15, z1: 8, label: "猫咪活动区" }),
  reserve: Object.freeze({ x0: 17, z0: 23, x1: 23, z1: 29, label: "自由建造预留区" }),
  highland: Object.freeze({ x0: 13, z0: 1, x1: 23, z1: 8, label: "自然高地" })
});

export function generateHomeWorld(seed = HOME_SEED) {
  const world = new VoxelWorld({
    sizeX: TEST_WORLD_SIZE.x, sizeY: TEST_WORLD_SIZE.y, sizeZ: TEST_WORLD_SIZE.z, seed
  });
  const Z = HOME_ZONES;

  for (let z = 0; z < 32; z += 1) {
    for (let x = 0; x < 32; x += 1) {
      const center = homeRiverCenterX(z);
      const distRiver = Math.abs(x - center);

      // 河道与沙岸（优先判定，东侧穿界）
      if (distRiver <= 1) {
        fillColumn(world, x, z, 2, BLOCK.SAND);
        world.set(x, 3, z, BLOCK.WATER, false);
        continue;
      }
      if (distRiver === 2) {
        fillColumn(world, x, z, 4, BLOCK.SAND);
        continue;
      }
      // 自然高地：三级台地（每级 1 格，可步行攀登），峰顶石簇
      if (inRect(x, z, Z.highland)) {
        let topY = 5;
        if (x >= 15 && x <= 21 && z >= 3 && z <= 6) topY = 6;
        if (x >= 17 && x <= 19 && z >= 4 && z <= 5) topY = 7;
        if (topY === 7) {
          const rocky = hashNoise(seed, x * 3 + 5, z * 3 + 9) > 0.5;
          fillColumn(world, x, z, topY, rocky ? BLOCK.MOSS_ROCK : BLOCK.GRASS);
        } else {
          fillColumn(world, x, z, topY, BLOCK.GRASS);
        }
        continue;
      }
      // 农田区基底（表层在后续步骤分区）
      if (inRect(x, z, Z.farm)) {
        fillColumn(world, x, z, 4, BLOCK.DIRT);
        continue;
      }
      // 其余皆为平原草地（住宅/花园/猫区/森林/预留区基底）
      fillColumn(world, x, z, 4, BLOCK.GRASS);
    }
  }

  // ---- 农田分区：干田 / 湿田 / 灌溉水渠 ----
  for (let z = 21; z <= 24; z += 1) {
    for (let x = 2; x <= 5; x += 1) world.set(x, 4, z, BLOCK.FARMLAND_DRY, false);
    for (let x = 7; x <= 10; x += 1) world.set(x, 4, z, BLOCK.FARMLAND_WET, false);
  }
  for (let x = 2; x <= 10; x += 1) { // z=26 灌溉渠（浅水）
    fillColumn(world, x, 26, 2, BLOCK.SAND);
    world.set(x, 3, 26, BLOCK.WATER, false);
  }

  // ---- 木桥（z=15..16，与花园东径相接） ----
  for (const z of [15, 16]) {
    const center = homeRiverCenterX(z);
    for (let x = center - 3; x <= center + 3; x += 1) {
      for (let y = 4; y < TEST_WORLD_SIZE.y; y += 1) world.set(x, y, z, BLOCK.AIR, false);
      world.set(x, 4, z, BLOCK.PLANK, false);
      if (Math.abs(x - center) === 2) world.set(x, 3, z, BLOCK.STONE, false);
    }
  }

  // ---- 沙土小径（区域自然连接） ----
  const pathCells = [];
  const addPath = (x0, z0, x1, z1) => {
    for (let z = z0; z <= z1; z += 1) {
      for (let x = x0; x <= x1; x += 1) pathCells.push([x, z]);
    }
  };
  addPath(5, 8, 6, 14);        // 住宅门前 -> 花园西口
  addPath(5, 14, 12, 15);      // 转向花园
  addPath(15, 12, 16, 19);     // 花园十字径（纵）
  addPath(12, 15, 24, 16);     // 花园 -> 木桥（含横径）
  addPath(11, 20, 12, 25);     // 花园 -> 农田
  addPath(13, 5, 14, 12);      // 猫区 -> 花园北口
  for (const [x, z] of pathCells) {
    if (world.get(x, 4, z) === BLOCK.GRASS) world.set(x, 4, z, BLOCK.SAND, false);
  }

  // ---- 猫咪活动区：沙坑 ----
  for (let z = 4; z <= 6; z += 1) {
    for (let x = 11; x <= 13; x += 1) world.set(x, 4, z, BLOCK.SAND, false);
  }

  // ---- 自由建造预留区：木板边框（同层嵌入） ----
  for (let z = Z.reserve.z0; z <= Z.reserve.z1; z += 1) {
    for (let x = Z.reserve.x0; x <= Z.reserve.x1; x += 1) {
      const border = x === Z.reserve.x0 || x === Z.reserve.x1
        || z === Z.reserve.z0 || z === Z.reserve.z1;
      if (border) world.set(x, 4, z, BLOCK.PLANK, false);
    }
  }

  // ---- 情侣小屋（体素原型，building-house-prototype） ----
  // 地板 x3..8 / z3..7（木板）；墙体 y5..7 木板 + 石砖四角；
  // 南墙留门洞（x5..6, y5..6）；屋顶 y8 石砖出檐 + y9 草顶。
  for (let z = 3; z <= 7; z += 1) {
    for (let x = 3; x <= 8; x += 1) world.set(x, 4, z, BLOCK.PLANK, false);
  }
  for (let y = 5; y <= 7; y += 1) {
    for (let x = 3; x <= 8; x += 1) {
      for (const z of [3, 7]) {
        const corner = x === 3 || x === 8;
        world.set(x, y, z, corner ? BLOCK.STONE_BRICK : BLOCK.PLANK, false);
      }
    }
    for (let z = 4; z <= 6; z += 1) {
      for (const x of [3, 8]) world.set(x, y, z, BLOCK.PLANK, false);
    }
  }
  for (const x of [3, 8]) for (const z of [3, 7]) {
    for (let y = 5; y <= 7; y += 1) world.set(x, y, z, BLOCK.STONE_BRICK, false);
  }
  // 门洞与窗洞
  for (const x of [5, 6]) for (const y of [5, 6]) world.set(x, y, 7, BLOCK.AIR, false);
  world.set(3, 6, 5, BLOCK.AIR, false);
  world.set(8, 6, 5, BLOCK.AIR, false);
  // 屋顶
  for (let z = 2; z <= 8; z += 1) {
    for (let x = 2; x <= 9; x += 1) world.set(x, 8, z, BLOCK.STONE_BRICK, false);
  }
  for (let z = 4; z <= 6; z += 1) {
    for (let x = 4; x <= 7; x += 1) world.set(x, 9, z, BLOCK.GRASS, false);
  }

  // ---- 自然边界：草坡缓丘（高 1 格）+ 河流穿界缺口 ----
  for (let i = 0; i < 32; i += 1) {
    for (const [x, z] of [[i, 0], [i, 31], [0, i], [31, i]]) {
      if (Math.abs(x - homeRiverCenterX(z)) <= 2) continue; // 河流/沙岸穿界
      const top = world.columnTop(x, z);
      if (top !== null && top < 5) fillColumn(world, x, z, 5, BLOCK.GRASS);
      else if (top === 5 && world.get(x, 5, z) !== BLOCK.GRASS) {
        world.set(x, 5, z, BLOCK.GRASS, false);
      }
    }
  }

  // 出生点 3×3 强制平整（庭院）
  for (let z = HOME_SPAWN.z - 1; z <= HOME_SPAWN.z + 1; z += 1) {
    for (let x = HOME_SPAWN.x - 1; x <= HOME_SPAWN.x + 1; x += 1) {
      for (let y = 5; y < TEST_WORLD_SIZE.y; y += 1) {
        if (world.get(x, y, z) !== BLOCK.AIR) world.set(x, y, z, BLOCK.AIR, false);
      }
      fillColumn(world, x, z, 4, BLOCK.GRASS);
    }
  }

  // ---- 装饰点位（确定性） ----
  const decorSpots = [];
  for (let z = 1; z < 31; z += 1) {
    for (let x = 1; x < 31; x += 1) {
      const top = world.columnTop(x, z);
      if (top === null || world.get(x, top, z) !== BLOCK.GRASS) continue;
      if (Math.abs(x - HOME_SPAWN.x) <= 1 && Math.abs(z - HOME_SPAWN.z) <= 1) continue;
      const n = hashNoise(seed, x * 3 + 1, z * 3 + 7);
      const k = hashNoise(seed, x * 7 + 13, z * 5 + 29);
      const onRim = x === 1 || z === 1 || x === 30 || z === 30;
      // 树木：森林区与边界树线为主，草原零星
      if (inRect(x, z, Z.forest) ? n < 0.5 : (onRim ? n < 0.42 : n < 0.045)) {
        decorSpots.push({ x, z, topY: top, kind: "tree" });
        continue;
      }
      if (inRect(x, z, Z.home) || inRect(x, z, Z.reserve)) continue;
      const inGarden = inRect(x, z, Z.garden);
      if (n > (inGarden ? 0.55 : 0.85)) {
        decorSpots.push({
          x, z, topY: top,
          kind: k < 0.4 ? "tuft" : (k < 0.85 ? "flower" : "pebble")
        });
      } else if (inRect(x, z, Z.cat) && k > 0.6) {
        decorSpots.push({ x, z, topY: top, kind: "pebble" });
      }
    }
  }

  world.spawnPoint = { ...HOME_SPAWN };
  world.decorSpots = decorSpots;
  return world;
}
