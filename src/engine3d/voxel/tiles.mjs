// ============================================================
// ORBIT 3.0 · voxel/tiles —— V2 软陶材质图集 UV 表（纯数据）
// 数据来源：用户材质包 terrain-materials.json（V2），入库副本在
// src/engine3d/assets/terrain-v2/terrain-materials.json。本文件是
// 引擎侧的同步镜像（mesher 在 Node/浏览器两处都要用，不能直接
// import JSON），test/engine3d-materials.mjs 会逐项断言两者一致，
// 改材质包时必须同步更新本文件。
// UV 约定：[uMin, vMin, uMax, vMax]，左下原点；PNG 经
// TextureLoader flipY=true 加载后与 three 的 UV 坐标一致。
// 图集 1024×1024，每 tile 槽位 256、内容 240、gutter 8——JSON 给
// 的 uvBottomLeft 已落在内容区内，mesher 另做 1 texel 内缩防
// mipmap 串色（见 mesher 的 UV_INSET）。
// ============================================================

/** tile 名 -> [uMin, vMin, uMax, vMax]（与 terrain-materials.json 的 uvBottomLeft 逐值一致）。 */
export const TILE_UV = Object.freeze({
  grass_top: [0.0078125, 0.7578125, 0.2421875, 0.9921875],
  grass_side: [0.2578125, 0.7578125, 0.4921875, 0.9921875],
  dirt: [0.5078125, 0.7578125, 0.7421875, 0.9921875],
  rock: [0.7578125, 0.7578125, 0.9921875, 0.9921875],
  sand: [0.0078125, 0.5078125, 0.2421875, 0.7421875],
  snow_top: [0.2578125, 0.5078125, 0.4921875, 0.7421875],
  snow_side: [0.5078125, 0.5078125, 0.7421875, 0.7421875],
  farmland_dry: [0.7578125, 0.5078125, 0.9921875, 0.7421875],
  farmland_wet: [0.0078125, 0.2578125, 0.2421875, 0.4921875],
  stone_path: [0.2578125, 0.2578125, 0.4921875, 0.4921875],
  wood_planks: [0.5078125, 0.2578125, 0.7421875, 0.4921875],
  stone_brick: [0.7578125, 0.2578125, 0.9921875, 0.4921875],
  dirt_layers: [0.0078125, 0.0078125, 0.2421875, 0.2421875],
  sand_layers: [0.2578125, 0.0078125, 0.4921875, 0.2421875],
  moss_rock: [0.5078125, 0.0078125, 0.7421875, 0.2421875],
  moss_rock_top: [0.7578125, 0.0078125, 0.9921875, 0.2421875]
});

/**
 * 方块语义 id -> 面贴图映射（与 terrain-materials.json 的 blocks
 * 一致）。{ all } 表示六面同图；否则按 top/side/bottom 取图。
 */
export const BLOCK_TILES = Object.freeze({
  grass: Object.freeze({ top: "grass_top", side: "grass_side", bottom: "dirt" }),
  dirt: Object.freeze({ top: "dirt", side: "dirt_layers", bottom: "dirt" }),
  stone: Object.freeze({ all: "rock" }),
  sand: Object.freeze({ top: "sand", side: "sand_layers", bottom: "sand" }),
  snow: Object.freeze({ top: "snow_top", side: "snow_side", bottom: "dirt" }),
  farmland_dry: Object.freeze({ top: "farmland_dry", side: "dirt", bottom: "dirt" }),
  farmland_wet: Object.freeze({ top: "farmland_wet", side: "dirt", bottom: "dirt" }),
  stone_path: Object.freeze({ all: "stone_path" }),
  plank: Object.freeze({ all: "wood_planks" }),
  stone_brick: Object.freeze({ all: "stone_brick" }),
  moss_rock: Object.freeze({ top: "moss_rock_top", side: "moss_rock", bottom: "rock" })
});

/** 按方块定义与面朝向取 tile 名（pick: top|side|bottom）。 */
export function tileForFace(def, pick) {
  const tiles = def && def.tiles;
  if (!tiles) return null;
  if (tiles.all) return tiles.all;
  return tiles[pick] || tiles.side || null;
}

/** 取 tile 的 UV 矩形 [uMin, vMin, uMax, vMax]（未知 tile 返回 null）。 */
export function tileUV(name) {
  return TILE_UV[name] || null;
}
