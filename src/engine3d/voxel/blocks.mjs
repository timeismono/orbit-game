// ============================================================
// ORBIT 3.0 · voxel/blocks —— 体素类型注册表（纯数据，无渲染依赖）
// 坐标规范：Y 轴向上；1 个体素 = 1×1×1 项目单位；方块 (x,y,z) 指
// 其占据的单位立方体 [x,x+1)×[y,y+1)×[z,z+1)，原点在方块最小角。
// 颜色为占位色值（placeholder palette）：仅在 V2 图集纹理加载
// 失败时作为降级渲染色（mesher 的 flat 模式），正常运行时由
// MaterialRegistry 的图集材质呈现，本表只定义语义属性。
// 20.2A：ID 0–6 与 20.1 完全一致（旧存档零改动可读）；新方块
// 只允许以新 ID 追加。tiles 映射见 voxel/tiles.mjs（V2 材质包）。
// ============================================================
import { BLOCK_TILES } from "./tiles.mjs";

export const BLOCK = Object.freeze({
  AIR: 0,
  GRASS: 1,
  DIRT: 2,
  STONE: 3,
  SAND: 4,
  WATER: 5,
  PLANK: 6,
  // ---- 20.2A 追加（不得改动上方既有 ID） ----
  SNOW: 7,
  FARMLAND_DRY: 8,
  FARMLAND_WET: 9,
  STONE_PATH: 10,
  STONE_BRICK: 11,
  MOSS_ROCK: 12,
  GRASS_SLOPE: 13,
  STONE_STEPS: 14,
  // ---- 20.3B 追加（不得改动上方既有 ID） ----
  BEDROCK: 15
});

/**
 * 形态注册表（shape registry）：方块的几何形态标准。
 * - cube: 完整立方体（参与隐藏面剔除/碰撞的常规体素）。
 * - slab: 半高薄板（高 0.5），prototype —— 仅预览展示，未做
 *   通行碰撞适配，不进可行走世界。
 * - wedge: 斜坡楔形，prototype —— 同上，仅预览。
 * - steps: 两级台阶，prototype —— 同上，仅预览。
 * prototype 形态一律 solid=false / opaque=false：物理与寻路不
 * 认它们为地面，mesher 只做视觉几何；正式 GLB 模块到位后按
 * MODEL-SPEC 接入并另行做碰撞适配，才可去掉 prototype 标记。
 */
export const SHAPES = Object.freeze({
  cube: Object.freeze({ id: "cube", name: "完整方块", prototype: false, height: 1 }),
  slab: Object.freeze({ id: "slab", name: "半高方块", prototype: true, height: 0.5 }),
  wedge: Object.freeze({ id: "wedge", name: "草坡（楔形）", prototype: true, height: 1 }),
  steps: Object.freeze({ id: "steps", name: "石阶（两级）", prototype: true, height: 1 })
});

/**
 * 方块类型定义。
 * solid:    参与 AABB 碰撞（角色可站立/被阻挡）
 * opaque:   完全不透明（隐藏面剔除时可剔除相邻面）
 * liquid:   液体（角色不可进入，见 physics 的水域规则）
 * editable: 后续建造阶段允许编辑（只读标记，编辑玩法未实现）
 * tiles:    V2 图集面贴图映射（voxel/tiles.mjs），water 为 null
 *           （水走独立渲染通道，不查图集方块表）。
 * shape:    形态 id（见 SHAPES）；缺省 cube。
 * lip:      顶面外露边缘的软边策略："grass" 草唇 / "snow" 雪唇 /
 *           null 无。唇边纯视觉，与碰撞/落脚高度完全分离。
 * previewOnly: prototype 形态方块，仅允许出现在开发预览区。
 * colors:   占位/降级顶点色（图集加载失败时 flat 模式使用）。
 */
const DEFS = {
  [BLOCK.AIR]: {
    id: "air", name: "空气", solid: false, opaque: false, liquid: false,
    editable: false, colors: null, tiles: null, shape: "cube", lip: null
  },
  [BLOCK.GRASS]: {
    id: "grass", name: "草地", solid: true, opaque: true, liquid: false,
    editable: true, colors: { top: 0x77b255, side: 0x8a6844, bottom: 0x79553a, sideTop: 0x6aa84e },
    tiles: BLOCK_TILES.grass, shape: "cube", lip: "grass"
  },
  [BLOCK.DIRT]: {
    id: "dirt", name: "泥土", solid: true, opaque: true, liquid: false,
    editable: true, colors: { top: 0x8a6844, side: 0x7d5c3c, bottom: 0x6f5136 },
    tiles: BLOCK_TILES.dirt, shape: "cube", lip: null
  },
  [BLOCK.STONE]: {
    id: "stone", name: "岩石", solid: true, opaque: true, liquid: false,
    editable: true, colors: { top: 0x8d8d94, side: 0x7c7c84, bottom: 0x6b6b72 },
    tiles: BLOCK_TILES.stone, shape: "cube", lip: null
  },
  [BLOCK.SAND]: {
    id: "sand", name: "沙地", solid: true, opaque: true, liquid: false,
    editable: true, colors: { top: 0xe3d29b, side: 0xd9c68e, bottom: 0xcbb87f },
    tiles: BLOCK_TILES.sand, shape: "cube", lip: null
  },
  [BLOCK.WATER]: {
    id: "water", name: "水域", solid: false, opaque: false, liquid: true,
    editable: false, colors: { top: 0x3f8fbf, side: 0x357fae, bottom: 0x2c6d99 },
    tiles: null, shape: "cube", lip: null
  },
  [BLOCK.PLANK]: {
    id: "plank", name: "木板", solid: true, opaque: true, liquid: false,
    editable: true, colors: { top: 0xb08954, side: 0x9c7745, bottom: 0x8a683c },
    tiles: BLOCK_TILES.plank, shape: "cube", lip: null
  },
  // ---- 20.2A 追加类型 ----
  [BLOCK.SNOW]: {
    id: "snow", name: "积雪", solid: true, opaque: true, liquid: false,
    editable: true, colors: { top: 0xf2f5f2, side: 0xe3e9e6, bottom: 0x79553a, sideTop: 0xf7faf7 },
    tiles: BLOCK_TILES.snow, shape: "cube", lip: "snow"
  },
  [BLOCK.FARMLAND_DRY]: {
    id: "farmland_dry", name: "耕地（干）", solid: true, opaque: true, liquid: false,
    editable: true, colors: { top: 0x9a7350, side: 0x8a6844, bottom: 0x79553a },
    tiles: BLOCK_TILES.farmland_dry, shape: "cube", lip: null
  },
  [BLOCK.FARMLAND_WET]: {
    id: "farmland_wet", name: "耕地（湿）", solid: true, opaque: true, liquid: false,
    editable: true, colors: { top: 0x6e4f33, side: 0x7d5c3c, bottom: 0x6f5136 },
    tiles: BLOCK_TILES.farmland_wet, shape: "cube", lip: null
  },
  [BLOCK.STONE_PATH]: {
    id: "stone_path", name: "石板路（半高·预览）", solid: false, opaque: false, liquid: false,
    editable: false, previewOnly: true, colors: { top: 0xa9a49a, side: 0x98938a, bottom: 0x8a857c },
    tiles: BLOCK_TILES.stone_path, shape: "slab", lip: null
  },
  [BLOCK.STONE_BRICK]: {
    id: "stone_brick", name: "石砖", solid: true, opaque: true, liquid: false,
    editable: true, colors: { top: 0xa9a49a, side: 0x9d988f, bottom: 0x8a857c },
    tiles: BLOCK_TILES.stone_brick, shape: "cube", lip: null
  },
  [BLOCK.MOSS_ROCK]: {
    id: "moss_rock", name: "苔藓岩石", solid: true, opaque: true, liquid: false,
    editable: true, colors: { top: 0x7d9b6a, side: 0x8d8d94, bottom: 0x6b6b72 },
    tiles: BLOCK_TILES.moss_rock, shape: "cube", lip: null
  },
  [BLOCK.GRASS_SLOPE]: {
    id: "grass_slope", name: "草坡（原型·预览）", solid: false, opaque: false, liquid: false,
    editable: false, previewOnly: true, colors: { top: 0x77b255, side: 0x8a6844, bottom: 0x79553a, sideTop: 0x6aa84e },
    tiles: BLOCK_TILES.grass, shape: "wedge", lip: null
  },
  [BLOCK.STONE_STEPS]: {
    id: "stone_steps", name: "石阶（原型·预览）", solid: false, opaque: false, liquid: false,
    editable: false, previewOnly: true, colors: { top: 0xa9a49a, side: 0x9d988f, bottom: 0x8a857c },
    tiles: BLOCK_TILES.stone_brick, shape: "steps", lip: null
  },
  // ---- 20.3B 追加：基岩（世界最底层的保护层） ----
  // 语义：solid 参与碰撞（角色站在 y=1 上），opaque 参与隐藏面剔除，
  // 但 indestructible 使其永不可拆、不可放置、不可掉落、不进背包、
  // 无配方。building/rules.mjs 用 def.indestructible === true 判定
  // 「不可破坏方块」，级联拆除据此排除基岩。
  // 材质：图集已满 16 槽（禁止扩图），因此复用岩石贴图 rock，
  // 视觉上以深灰 colors 区分（colors 仅在图集缺失的 flat 降级模式
  // 生效，正常运行时由贴图决定，见 voxel/mesher.mjs 的 mkV）。
  [BLOCK.BEDROCK]: {
    id: "bedrock", name: "基岩", solid: true, opaque: true, liquid: false,
    editable: false, indestructible: true, bedrock: true,
    breakable: false, placeable: false,
    dropItems: false, inInventory: false, craftable: false,
    colors: { top: 0x4b4b52, side: 0x40404a, bottom: 0x36363f },
    tiles: BLOCK_TILES.stone, shape: "cube", lip: null
  }
};

export const BLOCK_DEFS = Object.freeze(Object.fromEntries(
  Object.entries(DEFS).map(([k, v]) => [k, Object.freeze(v)])
));

export function blockDef(id) {
  return BLOCK_DEFS[id] || BLOCK_DEFS[BLOCK.AIR];
}

export function isSolid(id) { return blockDef(id).solid; }
export function isOpaque(id) { return blockDef(id).opaque; }
export function isLiquid(id) { return blockDef(id).liquid; }

/** 全部已注册的非空方块 id（供 HUD 快捷栏/文档枚举）。 */
export const BLOCK_IDS = Object.freeze(
  Object.keys(BLOCK_DEFS).map(Number).filter((id) => id !== BLOCK.AIR)
);

/** 方块的形态定义（缺省 cube）。 */
export function shapeOf(id) {
  const def = blockDef(id);
  return SHAPES[def.shape || "cube"] || SHAPES.cube;
}
