// ============================================================
// ORBIT 3.0 · voxel/blocks —— 体素类型注册表（纯数据，无渲染依赖）
// 坐标规范：Y 轴向上；1 个体素 = 1×1×1 项目单位；方块 (x,y,z) 指
// 其占据的单位立方体 [x,x+1)×[y,y+1)×[z,z+1)，原点在方块最小角。
// 颜色为开发期占位色值（placeholder palette）：正式材质由用户资产
// 接入后经 MaterialRegistry 替换，本表只定义语义属性。
// ============================================================

export const BLOCK = Object.freeze({
  AIR: 0,
  GRASS: 1,
  DIRT: 2,
  STONE: 3,
  SAND: 4,
  WATER: 5,
  PLANK: 6
});

/**
 * 方块类型定义。
 * solid:    参与 AABB 碰撞（角色可站立/被阻挡）
 * opaque:   完全不透明（隐藏面剔除时可剔除相邻面）
 * liquid:   液体（角色不可进入，见 physics 的水域规则）
 * editable: 后续建造阶段允许编辑（20.1 只读标记，不实现编辑）
 * colorTop/colorSide/colorBottom: 占位顶点色（线性近似的 sRGB 十六进制）
 */
const DEFS = {
  [BLOCK.AIR]: {
    id: "air", name: "空气", solid: false, opaque: false, liquid: false,
    editable: false, colors: null
  },
  [BLOCK.GRASS]: {
    id: "grass", name: "草地", solid: true, opaque: true, liquid: false,
    editable: true, colors: { top: 0x77b255, side: 0x8a6844, bottom: 0x79553a, sideTop: 0x6aa84e }
  },
  [BLOCK.DIRT]: {
    id: "dirt", name: "泥土", solid: true, opaque: true, liquid: false,
    editable: true, colors: { top: 0x8a6844, side: 0x7d5c3c, bottom: 0x6f5136 }
  },
  [BLOCK.STONE]: {
    id: "stone", name: "岩石", solid: true, opaque: true, liquid: false,
    editable: true, colors: { top: 0x8d8d94, side: 0x7c7c84, bottom: 0x6b6b72 }
  },
  [BLOCK.SAND]: {
    id: "sand", name: "沙地", solid: true, opaque: true, liquid: false,
    editable: true, colors: { top: 0xe3d29b, side: 0xd9c68e, bottom: 0xcbb87f }
  },
  [BLOCK.WATER]: {
    id: "water", name: "水域", solid: false, opaque: false, liquid: true,
    editable: false, colors: { top: 0x3f8fbf, side: 0x357fae, bottom: 0x2c6d99 }
  },
  [BLOCK.PLANK]: {
    id: "plank", name: "木板", solid: true, opaque: true, liquid: false,
    editable: true, colors: { top: 0xb08954, side: 0x9c7745, bottom: 0x8a683c }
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
