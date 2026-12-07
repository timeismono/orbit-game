// ============================================================
// ORBIT 3.0 · assets/registry —— 资产注册表（唯一登记处）
// 规则：任何模型路径只允许出现在本文件（及用户在检验工具中的
// 临时导入）中，业务模块一律按 assetId 引用。字段规范见
// docs/MODEL-SPEC.md。每项资产声明：
//   assetId / name / category / glb（路径，placeholder 时为 null）
//   version / size（模型原始尺寸 {x,y,z}，单位=世界单位）
//   scale（接入缩放）/ origin（原点约定： "feet" 脚底中心 |
//   "center" 几何中心 | "base" 底面中心）/ facing（模型正前方，
//   "+z" | "-z" | "+x" | "-x"，引擎统一到 +z 角色前方）
//   footprint（网格占用 {x,z}，以方块为单位）
//   rotations（允许旋转角，度）/ collider（碰撞体 {type:"aabb",
//   half:{x,z}, height} 或 null）/ connectors（连接点）
//   interactPoints（交互点）/ animations（动画片段名清单）
//   priority（加载优先级，越小越先）/ placeholderOf（对应占位
//   资产 id）/ lod（LOD 配置 {enabled, distances}）
//   placeholder: true 表示该资产是开发占位（几何体生成），不是
//   用户正式美术；正式 GLB 到位后新增登记并把角色槽位的
//   modelAssetId 指向新登记即可，引擎核心不改。
// ============================================================

/** 坐标/原点约定（与 docs/MODEL-SPEC.md 一致） */
export const ASSET_CONVENTIONS = Object.freeze({
  upAxis: "Y",
  unit: "1 voxel = 1 unit",
  characterOrigin: "feet",      // 角色原点在脚底中心
  characterFacing: "+z",        // 角色正前方为 +Z
  blockOrigin: "base-center"    // 方块/建筑组件原点在底面中心
});

const DEFS = [
  {
    assetId: "char-boy-placeholder",
    name: "男孩（开发占位）",
    category: "character",
    glb: null,
    version: "placeholder-1",
    size: { x: 0.64, y: 1.8, z: 0.64 },
    scale: 1,
    origin: "feet",
    facing: "+z",
    footprint: { x: 1, z: 1 },
    rotations: [0, 90, 180, 270],
    collider: { type: "aabb", half: { x: 0.32, z: 0.32 }, height: 1.8 },
    connectors: [],
    interactPoints: [],
    animations: [],
    priority: 0,
    placeholderOf: null,
    lod: { enabled: false, distances: [] },
    placeholder: true,
    note: "Three.js 基础几何体（胶囊+球）拼装，颜色为占位色；等待用户提供 char-boy 正式 GLB 后替换。"
  },
  {
    assetId: "char-girl-placeholder",
    name: "女孩（开发占位）",
    category: "character",
    glb: null,
    version: "placeholder-1",
    size: { x: 0.64, y: 1.8, z: 0.64 },
    scale: 1,
    origin: "feet",
    facing: "+z",
    footprint: { x: 1, z: 1 },
    rotations: [0, 90, 180, 270],
    collider: { type: "aabb", half: { x: 0.32, z: 0.32 }, height: 1.8 },
    connectors: [],
    interactPoints: [],
    animations: [],
    priority: 0,
    placeholderOf: null,
    lod: { enabled: false, distances: [] },
    placeholder: true,
    note: "同男孩占位，仅占位色不同；等待用户提供 char-girl 正式 GLB。"
  },
  {
    assetId: "char-cat-placeholder",
    name: "猫咪（开发占位）",
    category: "pet",
    glb: null,
    version: "placeholder-1",
    size: { x: 0.5, y: 0.55, z: 0.7 },
    scale: 1,
    origin: "feet",
    facing: "+z",
    footprint: { x: 1, z: 1 },
    rotations: [0, 90, 180, 270],
    collider: { type: "aabb", half: { x: 0.25, z: 0.3 }, height: 0.55 },
    connectors: [],
    interactPoints: [{ id: "pet", label: "抚摸", offset: { x: 0, y: 0.5, z: 0.4 } }],
    animations: [],
    priority: 1,
    placeholderOf: null,
    lod: { enabled: false, distances: [] },
    placeholder: true,
    note: "基础几何体占位（体+头+耳+尾）；等待用户提供 char-cat 正式 GLB。"
  },
  {
    assetId: "test-cube-glb",
    name: "管线测试方块（程序生成 GLB）",
    category: "prop",
    glb: null, // 运行时由测试/检验工具以 GLTFExporter 程序生成，非美术资产
    version: "test-1",
    size: { x: 1, y: 1, z: 1 },
    scale: 1,
    origin: "base-center",
    facing: "+z",
    footprint: { x: 1, z: 1 },
    rotations: [0, 90, 180, 270],
    collider: { type: "aabb", half: { x: 0.5, z: 0.5 }, height: 1 },
    connectors: [],
    interactPoints: [],
    animations: [],
    priority: 9,
    placeholderOf: null,
    lod: { enabled: false, distances: [] },
    placeholder: true,
    note: "仅用于验证 GLB 导入管线与资产替换流程，由代码生成几何体导出，不是美术资产。"
  }
];

export const ASSET_REGISTRY = Object.freeze(DEFS.map((d) => Object.freeze(d)));

const byId = new Map(ASSET_REGISTRY.map((d) => [d.assetId, d]));

export function getAssetDef(assetId) {
  return byId.get(assetId) || null;
}

export function listAssets(category = null) {
  return category ? ASSET_REGISTRY.filter((d) => d.category === category) : [...ASSET_REGISTRY];
}

/**
 * 角色槽位 -> 当前生效的模型资产 id。
 * 正式 GLB 登记后，只改这里的指向（或经 localStorage 覆盖，
 * 见 persistence 的资产覆盖），引擎与控制代码不改。
 */
export const CHARACTER_ASSETS = Object.freeze({
  boy: "char-boy-placeholder",
  girl: "char-girl-placeholder",
  cat: "char-cat-placeholder"
});
