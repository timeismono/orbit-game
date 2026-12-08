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
  // ---------- 正式角色 V2（用户新模型优化副本，20.2C 接入） ----------
  // 原始高模（约 200 万面/件）只作烘焙源与外观基准存档于仓库外
  // ~/workspace/orbit-model-v2/originals/，禁止作运行资产；以下
  // 登记的是减面+绑骨+程序化骨骼动画的优化副本，造型/配色与
  // 原模一致。归一化（脚底原点、+Z 朝向、人高 1.75 / 猫高
  // 0.45）已烘入副本网格，scale 恒为 1。详见
  // stage20.2c/MODEL-REPORT-V2.md。
  {
    assetId: "char-boy",
    name: "男孩（V2 正式模型）",
    category: "CHARACTER",
    glb: "/assets3d/char-boy-v2.glb",
    version: "2.0.0",
    size: { x: 0.98, y: 1.75, z: 0.85 },
    scale: 1,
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
    lod: {
      enabled: true, distances: [9, 20],
      files: ["/assets3d/char-boy-v2.glb", "/assets3d/char-boy-v2-lod1.glb", "/assets3d/char-boy-v2-lod2.glb"],
      tris: [31000, 16000, 7500]
    },
    placeholder: false,
    note: "20.2C：源高模 1,982,076 面（蓝发/奶油卫衣/蓝短裤/棕背包）→ Decimate 三档（31,000/16,000/7,500 面），贴图 4096→2048/1024/512（JPEG），法线烘焙尝试后因噪点回退沿用原法线贴图（UV 保留）。17 骨自建骨架（与 MODEL-SPEC 命名一致）+ 距离平滑权重（骨热在非流形扫描网格上失效）；Idle/Walk/Run/Jump/Wave 均为程序化骨骼动画（Blender 关键帧作用于真实骨骼）。LOD0 另有 45k 候选（仓库外 orbit-model-v2/out/char-boy-v2-lod0b45k.glb，表面更干净）未启用，待用户决定是否放宽预算。缺失状态 Fall/Land/Sit/Happy/Interact 见 stage20.2c 待补清单。"
  },
  {
    assetId: "char-girl",
    name: "女孩（V2 正式模型）",
    category: "CHARACTER",
    glb: "/assets3d/char-girl-v2.glb",
    version: "2.0.0",
    size: { x: 1.42, y: 1.75, z: 0.79 },
    scale: 1,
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
    lod: {
      enabled: true, distances: [9, 20],
      files: ["/assets3d/char-girl-v2.glb", "/assets3d/char-girl-v2-lod1.glb", "/assets3d/char-girl-v2-lod2.glb"],
      tris: [29999, 16000, 10961]
    },
    placeholder: false,
    note: "20.2C：源高模 1,990,398 面（粉双马尾/粉背带裙/奶油上衣/棕挎包）→ Decimate 三档（29,999/16,000/10,961 面；LOD2 因源网格多壳拓扑存在约 11k 的减面下限，超 9k 目标上限，如实记录），贴图 4096→2048/1024/512 并转码 JPEG（11.1MB→3.16MB）。法线烘焙产物不可用（发黑），回退沿用原法线贴图。17 骨 + 距离平滑权重；双马尾随 head 骨；裙摆被腿部权重牵动为已知问题。Idle/Walk/Run/Jump/Wave 均为程序化骨骼动画。缺失状态见 stage20.2c 待补清单。"
  },
  {
    assetId: "pet-cat",
    name: "猫咪（V2 正式模型）",
    category: "PET",
    glb: "/assets3d/pet-cat-v2.glb",
    version: "2.0.0",
    size: { x: 0.48, y: 0.45, z: 0.3 },
    scale: 1,
    origin: "feet",
    facing: "+z",
    footprint: { x: 1, z: 1 },
    rotations: [0, 90, 180, 270],
    collider: { type: "aabb", half: { x: 0.24, z: 0.16 }, height: 0.5 },
    connectors: [],
    interactPoints: [{ id: "pet", label: "抚摸", offset: { x: 0, y: 0.45, z: 0.3 } }],
    animations: ["Idle", "Walk", "Run"],
    animationConfig: { walkNominalSpeed: 1.7, runNominalSpeed: 3.0, blendSeconds: 0.22 },
    priority: 1,
    placeholderOf: null,
    placeholderAsset: "char-cat-placeholder",
    lod: {
      enabled: true, distances: [7, 15],
      files: ["/assets3d/pet-cat-v2.glb", "/assets3d/pet-cat-v2-lod1.glb", "/assets3d/pet-cat-v2-lod2.glb"],
      tris: [10364, 5922, 3354]
    },
    placeholder: false,
    note: "20.2C：源高模 1,999,798 面（白猫/粉耳/红项圈金铃铛，四足站立）→ Weld+Decimate 三档（10,364/5,922/3,354 面），贴图 4096→1024/1024/512 并转码 JPEG（LOD0 3.39MB→0.87MB）。法线烘焙两试均出现斑块伪影，回退原法线贴图。21 骨四足骨架（root/hips/spine/chest/neck/head/tail.1-3/四腿各 3 骨）+ 距离平滑权重（骨热失败回退）；Idle/Walk/Run 为程序化骨骼动画，猫咪自 20.2C 起不再是静态模型。铃铛随 chest/neck 混合权重，Run 时胸腹衔接有轻微拉伸斑（已知问题）。缺失状态见 stage20.2c 待补清单。"
  },
  // ---------- V1 归档（20.2B 正式资产，20.2C 起仅作开发回退） ----------
  // 以下三项保留登记与文件，但没有任何角色槽位默认指向它们，
  // 不随游戏首屏加载；仅供开发期对照/回退（setCharacterAsset
  // 或检验工具手动选用）。逻辑 ID char-boy/char-girl/pet-cat
  // 已由上方 V2 条目承接，账号/存档不受影响。
  {
    assetId: "char-boy-v1",
    name: "男孩「蓝羽」（V1 归档）",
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
    priority: 9,
    placeholderOf: null,
    placeholderAsset: "char-boy-placeholder",
    lod: { enabled: false, distances: [] },
    placeholder: false,
    archived: true,
    note: "20.2B 正式资产（Rigify 骨骼，256k 面，11.0MB），20.2C 起归档为开发回退，不随首屏加载。"
  },
  {
    assetId: "char-girl-v1",
    name: "女孩（V1 归档）",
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
    priority: 9,
    placeholderOf: null,
    placeholderAsset: "char-girl-placeholder",
    lod: { enabled: false, distances: [] },
    placeholder: false,
    archived: true,
    note: "20.2B 正式资产（17 骨 + 5 程序化片段，171k 面，6.15MB），20.2C 起归档为开发回退，不随首屏加载。"
  },
  {
    assetId: "pet-cat-v1",
    name: "猫咪「蓝铃」（V1 归档）",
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
    priority: 9,
    placeholderOf: null,
    placeholderAsset: "char-cat-placeholder",
    lod: { enabled: false, distances: [] },
    placeholder: false,
    archived: true,
    note: "20.2B 正式资产（无骨骼静态模型，382k 面，7.73MB；Hair Curves 毛发未进 GLB），20.2C 起归档为开发回退，不随首屏加载。"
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
    assetId: "building-cathouse-prototype",
    name: "猫咪小屋（体素搭建原型）",
    category: "BUILDING",
    glb: null,
    version: "prototype-1",
    size: { x: 3, y: 3, z: 3 },
    scale: 1,
    origin: "base",
    facing: "+z",
    footprint: { x: 3, z: 3 },
    rotations: [0, 90, 180, 270],
    collider: null,
    connectors: [],
    interactPoints: [{ id: "cat-wait", label: "猫咪等待点", offset: { x: 1, y: 0, z: 1 } }],
    animations: [],
    priority: 5,
    placeholderOf: null,
    lod: { enabled: false, distances: [] },
    placeholder: true,
    note: "家园测试地图中以体素方块（木板地板/双层墙、沙垫）搭建的无顶猫屋原型（x10..12/z7..9，北侧 (11,7) 留入口，进深 3 格；有顶格在现行寻路站立面口径下不可达，故本阶段不设屋顶），不是正式建筑 GLB 资产；屋内垫子格 (11,8) 为 PetBrain 回猫屋/等待行为的 homePoint。正式猫屋由用户后续提供。"
  },
  {
    assetId: "furniture-bench-prototype",
    name: "休息长椅（体素搭建原型）",
    category: "FURNITURE",
    glb: null,
    version: "prototype-1",
    size: { x: 2, y: 2, z: 1 },
    scale: 1,
    origin: "base",
    facing: "+z",
    footprint: { x: 2, z: 1 },
    rotations: [0, 90, 180, 270],
    collider: null,
    connectors: [],
    interactPoints: [],
    animations: [],
    priority: 5,
    placeholderOf: null,
    lod: { enabled: false, distances: [] },
    placeholder: true,
    note: "家园测试地图中央花园南缘以体素方块（石腿+木板座面）搭建的长椅原型，不是正式家具 GLB 资产；正式长椅由用户后续提供。"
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
