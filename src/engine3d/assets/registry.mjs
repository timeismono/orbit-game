// ============================================================
// ORBIT 3.0 · assets/registry —— 资产注册表（唯一登记处）
// 规则：任何模型路径只允许出现在本文件（及用户在检验工具中的
// 临时导入）中，业务模块一律按 assetId 引用。字段规范见
// docs/MODEL-SPEC.md。每项资产声明：
//   assetId / name / category / glb（路径，placeholder 时为 null）
//   version / size（模型原始尺寸 {x,y,z}，单位=模型源单位）
//   scale（接入缩放，整体均匀缩放只走本字段，不改模型本体）
//   origin（原点约定："feet" 脚底中心 | "center" 几何中心 |
//   "base" 底面中心）/ originOffset（导出原点补偿 {x,y,z}，
//   模型源单位，加载时平移补偿，不回改源文件）
//   facing（模型正前方，"+z" | "-z" | "+x" | "-x"，引擎统一
//   到 +z 角色前方）
//   footprint（网格占用 {x,z}，以方块为单位）
//   rotations（允许旋转角，度）/ collider（碰撞体 {type:"aabb",
//   half:{x,z}, height} 或 null）/ connectors（连接点）
//   interactPoints（交互点/交互配置）/ animations（动画片段名
//   清单，与 GLB 实际片段一致）/ animationConfig（状态机参数）
//   priority（加载优先级，越小越先）/ placeholderOf（占位资产
//   对应的正式资产 id）/ placeholderAsset（正式资产对应的占位
//   资产 id，加载失败时降级目标）
//   lod（LOD 配置 {enabled, distances}）
//   placeholder: true 表示该资产是开发占位（几何体生成），不是
//   用户正式美术。
// 20.2B：分类升级为九大分类（见 ASSET_CATEGORIES）；男孩/女孩/
// 猫咪正式 GLB 登记入册，角色槽位指向正式资产，加载失败时由
// AssetManager 降级到 placeholderAsset 指向的占位资产。
// ============================================================

/** 坐标/原点约定（与 docs/MODEL-SPEC.md 一致） */
export const ASSET_CONVENTIONS = Object.freeze({
  upAxis: "Y",
  unit: "1 voxel = 1 unit",
  characterOrigin: "feet",      // 角色原点在脚底中心
  characterFacing: "+z",        // 角色正前方为 +Z
  blockOrigin: "base-center"    // 方块/建筑组件原点在底面中心
});

/** 九大资产分类（20.2B 起，docs/MODEL-SPEC.md 登记章节同步）。 */
export const ASSET_CATEGORIES = Object.freeze([
  "CHARACTER", "PET", "TERRAIN", "VEGETATION", "BUILDING",
  "FURNITURE", "DECORATION", "RESOURCE", "INTERACTIVE"
]);

const DEFS = [
  // ---------- 正式角色（用户自制 GLB，20.2B 接入） ----------
  {
    assetId: "char-boy",
    name: "男孩「蓝羽」（正式模型）",
    category: "CHARACTER",
    glb: "/assets3d/char-boy-v1.glb",
    version: "1.0.0",
    size: { x: 2.51, y: 4.206, z: 2.03 },
    scale: 0.416,
    origin: "feet",
    facing: "+z",
    footprint: { x: 1, z: 1 },
    rotations: [0, 90, 180, 270],
    collider: { type: "aabb", half: { x: 0.32, z: 0.32 }, height: 1.8 },
    connectors: [],
    interactPoints: [],
    animations: ["Idle", "Walk", "Run", "Jump", "Wave"],
    animationConfig: { walkNominalSpeed: 3.2, runNominalSpeed: 5.6, blendSeconds: 0.22 },
    priority: 0,
    placeholderOf: null,
    placeholderAsset: "char-boy-placeholder",
    lod: { enabled: false, distances: [] },
    placeholder: false,
    note: "用户模型「蓝羽」成品 GLB（源：蓝羽/角色交互/assets/mascot.glb，Rigify 骨骼 35 根 DEF 骨骼）。源高 4.206 单位、脚底在原点、片段均为原地动画；scale 0.416 使身高对齐 MODEL-SPEC 的 1.75 单位。体积优化：仅对「面部发束」网格烘焙 0.5 比例 Decimate（372k→186k 三角面，总 443k→256k），Blender 渲染前后对比无可见差异（平均像素差 0.116/255、无像素差 >60），文件 18.5MB→11.0MB；造型/比例/骨骼/动画未动。缺失状态（Fall/Land/Sit/Happy/Interact）见 stage20.2b 待补清单。"
  },
  {
    assetId: "char-girl",
    name: "女孩（正式模型）",
    category: "CHARACTER",
    glb: "/assets3d/char-girl-v1.glb",
    version: "1.0.0",
    size: { x: 3.98, y: 5.125, z: 2.0 },
    scale: 0.3415,
    origin: "feet",
    facing: "+z",
    footprint: { x: 1, z: 1 },
    rotations: [0, 90, 180, 270],
    collider: { type: "aabb", half: { x: 0.32, z: 0.32 }, height: 1.8 },
    connectors: [],
    interactPoints: [],
    animations: ["Idle", "Walk", "Run", "Jump", "Wave"],
    animationConfig: { walkNominalSpeed: 3.2, runNominalSpeed: 5.6, blendSeconds: 0.22 },
    priority: 0,
    placeholderOf: null,
    placeholderAsset: "char-girl-placeholder",
    lod: { enabled: false, distances: [] },
    placeholder: false,
    note: "用户模型 chibi_girl（与 2026-12-05 吉祥物工作同一源文件，SHA-256 一致）；骨骼与 Idle/Walk/Run/Jump/Wave 五个程序化动作复用当时的绑骨成果 rigged3.blend/mascot.glb。源高 5.125 单位、脚底在原点；scale 0.3415 对齐身高 1.75 单位。缺失状态见待补清单。"
  },
  {
    assetId: "pet-cat",
    name: "猫咪「蓝铃」（正式模型）",
    category: "PET",
    glb: "/assets3d/pet-cat-v1.glb",
    version: "1.0.0",
    size: { x: 3.0, y: 3.885, z: 2.56 },
    scale: 0.1158,
    origin: "feet",
    facing: "+z",
    footprint: { x: 1, z: 1 },
    rotations: [0, 90, 180, 270],
    collider: { type: "aabb", half: { x: 0.22, z: 0.26 }, height: 0.5 },
    connectors: [],
    interactPoints: [{ id: "pet", label: "抚摸", offset: { x: 0, y: 0.45, z: 0.3 } }],
    animations: [],
    animationConfig: { walkNominalSpeed: 1.7, runNominalSpeed: 3.0, blendSeconds: 0.22 },
    priority: 1,
    placeholderOf: null,
    placeholderAsset: "char-cat-placeholder",
    lod: { enabled: false, distances: [] },
    placeholder: false,
    note: "用户模型 bell_kitten_fur（坐姿，蓝领巾金铃）。无骨骼、无动画片段；毛发为 Hair Curves 曲线系统，glTF 不承载，已在导出时排除（细节曲线已转网格保留），待用户提供网格化毛发或接受无毛发版。移动为整体平移+平滑转向，不伪造骨骼动画。源高 3.885 单位（含耳簇），scale 0.1158 对齐坐高 0.45 单位。"
  },
  // ---------- 开发占位（正式资产的降级目标） ----------
  {
    assetId: "char-boy-placeholder",
    name: "男孩（开发占位）",
    category: "CHARACTER",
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
    placeholderOf: "char-boy",
    lod: { enabled: false, distances: [] },
    placeholder: true,
    note: "Three.js 基础几何体（胶囊+球）拼装，占位色；正式 GLB 加载失败时的降级目标。"
  },
  {
    assetId: "char-girl-placeholder",
    name: "女孩（开发占位）",
    category: "CHARACTER",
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
    placeholderOf: "char-girl",
    lod: { enabled: false, distances: [] },
    placeholder: true,
    note: "同男孩占位，仅占位色不同；正式 GLB 加载失败时的降级目标。"
  },
  {
    assetId: "char-cat-placeholder",
    name: "猫咪（开发占位）",
    category: "PET",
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
    placeholderOf: "pet-cat",
    lod: { enabled: false, distances: [] },
    placeholder: true,
    note: "基础几何体占位（体+头+耳+尾）；正式 GLB 加载失败时的降级目标。"
  },
  // ---------- 场景原型资产（家园测试地图用，均为占位） ----------
  {
    assetId: "building-house-prototype",
    name: "情侣小屋（体素搭建原型）",
    category: "BUILDING",
    glb: null,
    version: "prototype-1",
    size: { x: 6, y: 4, z: 5 },
    scale: 1,
    origin: "base",
    facing: "+z",
    footprint: { x: 6, z: 5 },
    rotations: [0, 90, 180, 270],
    collider: null,
    connectors: [{ id: "door", offset: { x: 0, y: 0, z: 2.5 } }],
    interactPoints: [],
    animations: [],
    priority: 5,
    placeholderOf: null,
    lod: { enabled: false, distances: [] },
    placeholder: true,
    note: "家园测试地图中以体素方块（木板/石砖/草顶）搭建的住宅原型，不是正式建筑 GLB 资产；正式建筑由用户后续提供。"
  },
  {
    assetId: "vegetation-tree-prototype",
    name: "树木（实例化占位）",
    category: "VEGETATION",
    glb: null,
    version: "prototype-1",
    size: { x: 0.9, y: 2.6, z: 0.9 },
    scale: 1,
    origin: "base",
    facing: "+z",
    footprint: { x: 1, z: 1 },
    rotations: [0, 45, 90, 135, 180, 225, 270, 315],
    collider: null,
    connectors: [],
    interactPoints: [],
    animations: [],
    priority: 5,
    placeholderOf: null,
    lod: { enabled: true, distances: [24] },
    placeholder: true,
    note: "圆柱树干+球体树冠的基础几何占位，经 decorations 以 InstancedMesh 实例化（树干/树冠各一份实例网格）；正式植被 GLB 到位后替换登记即可。"
  },
  {
    assetId: "decoration-meadow-set",
    name: "草地装饰组（草簇/小花/碎石）",
    category: "DECORATION",
    glb: null,
    version: "prototype-1",
    size: { x: 0.3, y: 0.3, z: 0.3 },
    scale: 1,
    origin: "base",
    facing: "+z",
    footprint: { x: 1, z: 1 },
    rotations: [0, 45, 90, 135, 180, 225, 270, 315],
    collider: null,
    connectors: [],
    interactPoints: [],
    animations: [],
    priority: 6,
    placeholderOf: null,
    lod: { enabled: true, distances: [24] },
    placeholder: true,
    note: "程序几何装饰（锥体草簇/二十面体花/十二面体碎石），InstancedMesh 实例化，纯视觉无碰撞。"
  },
  {
    assetId: "test-cube-glb",
    name: "管线测试方块（程序生成 GLB）",
    category: "RESOURCE",
    glb: null, // 运行时由测试/检验工具以 GLTFExporter 程序生成，非美术资产
    version: "test-1",
    size: { x: 1, y: 1, z: 1 },
    scale: 1,
    origin: "base",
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

/** 注册表完整性自检（测试与调试共用）：返回问题清单（空=通过）。 */
export function validateRegistry() {
  const problems = [];
  const required = ["assetId", "name", "category", "version", "size", "scale",
    "origin", "facing", "footprint", "rotations", "collider",
    "interactPoints", "animations", "lod"];
  for (const def of ASSET_REGISTRY) {
    for (const field of required) {
      if (!(field in def)) problems.push(`${def.assetId}: missing field ${field}`);
    }
    if (!ASSET_CATEGORIES.includes(def.category)) {
      problems.push(`${def.assetId}: unknown category ${def.category}`);
    }
    if (!def.placeholder && !def.glb) {
      problems.push(`${def.assetId}: formal asset without glb path`);
    }
    if (def.placeholderAsset && !byId.has(def.placeholderAsset)) {
      problems.push(`${def.assetId}: placeholderAsset ${def.placeholderAsset} not registered`);
    }
    if (def.placeholderOf && !byId.has(def.placeholderOf)) {
      problems.push(`${def.assetId}: placeholderOf ${def.placeholderOf} not registered`);
    }
  }
  return problems;
}

/**
 * 角色槽位 -> 当前生效的模型资产 id（20.2B 起指向正式 GLB；
 * 加载失败时 AssetManager 按 placeholderAsset 降级到占位）。
 */
export const CHARACTER_ASSETS = Object.freeze({
  boy: "char-boy",
  girl: "char-girl",
  cat: "pet-cat"
});
