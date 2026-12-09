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
  // ---------- 正式角色 V2（20.2C 接入，rev2 修订） ----------
  // 猫仍为 20.2C 优化副本（源高模减面+绑骨）；男孩/女孩自
  // rev2（2026-12-08）起改用用户自制低面模型（48k 原始拓扑，
  // 不再减面，登记为「用户自制正式资产例外」），20.2C 的高模
  // 减面版转入下方 v2dec 归档。归一化（脚底原点、+Z 朝向、
  // 人高 1.75 / 猫高 0.45）已烘入网格，scale 恒为 1。详见
  // stage20.2c/MODEL-REPORT-V2.md（含 rev2 修订节）。
  // 20.3A rev3（2026-12-08）：用户再次提供同名原件
  // （20261208134800_52831831.glb / 20261208133851_7488692e.glb，
  // SHA-256 与 2.1.0 源逐字节一致：男孩 283527557027bfa4…
  // / 女孩 3287f2e80ab95821…），复核确认本仓库在用的
  // char-boy-v2 / char-girl-v2 即该组模型（48,166/48,366 面、
  // 17 骨 5 动画、2048 贴图），故不做替换，只做来源复核与
  // 打包瘦身（V1 与 v2dec 归档文件不再随 Worker 下发）。
  {
    assetId: "char-boy",
    name: "男孩（V2 正式模型）",
    category: "CHARACTER",
    glb: "/assets3d/char-boy-v2.glb",
    version: "2.1.0",
    size: { x: 0.99, y: 1.75, z: 0.83 },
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
      tris: [48166, 24000, 12000]
    },
    placeholder: false,
    note: "rev2（2026-12-08）：资产来源变更为用户自制低面模型（蓝发/奶油卫衣/蓝短裤/棕背包；原件 48,166 面、单网格单材质、3 张内嵌 4096 JPEG，SHA-256 283527557027bfa4bda52d377be2a38a9bdf10242d36bcdd102df982b1d0b483，用户经 GitHub 仓库 master 提交 7f2b89a 上传，只读存档于仓库外 orbit-model-lowpoly/）。LOD0 直接采用原件 48k 原始拓扑不减面——超 20.2C 建议上限 35k，登记为「用户自制正式资产例外」（用户确认「就用我这版」）；LOD1/LOD2（24,000/12,000）由 LOD0 以 Decimate 派生。归一化：均匀缩放 ×1.5715 至身高 1.75、脚底原点、+Z 朝向（与 20.2C 口径一致，scale=1）。17 骨骨架沿用 20.2C 契约与命名，骨位按新网格切片质心实测重定；权重为门控距离平滑权重（Bone Heat 在该网格上同样静默失效——返回成功但 100% 顶点无权重；门控含下巴/侧向/手臂走廊/背部/腿顶/手臂管径/碎片/臂腿族排斥/远场混合截断/正面接触区等规则，方法与变形验证见 MODEL-REPORT-V2 rev2 节）。贴图随 LOD 缩放 2048/1024/512（原件 JPEG，未转码）。Idle/Walk/Run/Jump/Wave 为程序化骨骼动画（沿用 20.2C 已验收的程序化关键帧函数，在新骨骼上重建并逐帧抽查）。已知问题：Wave 峰值帧抬臂侧身前接触区有轻微布料状拉伸（手臂贴身垂落的固有权重难题，与 20.2C 同级）。此前待裁决的『男孩 31k vs 45k 候选』问题随本次来源变更作废。缺失状态 Fall/Land/Sit/Happy/Interact 见 stage20.2c 待补清单（不变）。"
  },
  {
    assetId: "char-girl",
    name: "女孩（V2 正式模型）",
    category: "CHARACTER",
    glb: "/assets3d/char-girl-v2.glb",
    version: "2.1.0",
    size: { x: 1.45, y: 1.75, z: 0.78 },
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
      tris: [48366, 24000, 11999]
    },
    placeholder: false,
    note: "rev2（2026-12-08）：资产来源变更为用户自制低面模型（粉双马尾/粉背带裙/奶油上衣/棕斜挎包；原件 48,366 面、单网格单材质、3 张内嵌 4096 JPEG，SHA-256 3287f2e80ab958210bc12629cc770ed6163e7b9b3c80f54476bc86eb13fea374，用户经 GitHub 仓库 master 提交 7f2b89a 上传，只读存档于仓库外 orbit-model-lowpoly/）。LOD0 直接采用原件 48k 原始拓扑不减面——超 20.2C 建议上限 35k，登记为「用户自制正式资产例外」（用户确认「就用我这版」）；LOD1/LOD2（24,000/11,999）由 LOD0 以 Decimate 派生。归一化：均匀缩放 ×1.6411 至身高 1.75、脚底原点、+Z 朝向（scale=1）。17 骨契约沿用 20.2C，骨位按新网格切片质心实测重定；权重为门控距离平滑权重（Bone Heat 同样静默失效；门控规则同男孩并追加斜挎包背部质量门，详见 MODEL-REPORT-V2 rev2 节）。贴图随 LOD 缩放 2048/1024/512（原件 JPEG）。Idle/Walk/Run/Jump/Wave 为程序化骨骼动画（同男孩，重建+抽查）。已知问题：Wave 峰值帧斜挎包一侧有扇形拉伸（刚性配饰与单网格合并蒙皮的固有限制）；双马尾随 head 骨；裙摆随腿部权重。此前待裁决的『女孩 LOD2 10,961 例外』随本次来源变更作废（新 LOD2 为 11,999，落在新预算内）。缺失状态见 stage20.2c 待补清单（不变）。"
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
    note: "20.2B 正式资产（Rigify 骨骼，256k 面，11.0MB），20.2C 起归档为开发回退，不随首屏加载。20.3A rev3 起文件保留在 src/assets3d/ 仓库内，但不再随 Worker 下发（未 import、不在白名单），仅供本地对照。"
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
    note: "20.2B 正式资产（17 骨 + 5 程序化片段，171k 面，6.15MB），20.2C 起归档为开发回退，不随首屏加载。20.3A rev3 起文件保留在仓库内，不再随 Worker 下发，仅供本地对照。"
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
    note: "20.2B 正式资产（无骨骼静态模型，382k 面，7.73MB；Hair Curves 毛发未进 GLB），20.2C 起归档为开发回退，不随首屏加载。20.3A rev3 起文件保留在仓库内，不再随 Worker 下发，仅供本地对照。"
  },
  // ---------- V2 减面版归档（20.2C 高模减面资产，rev2 起回退） ----------
  // 20.2C 由约 200 万面高模减面得到的男孩/女孩运行资产；
  // rev2 起被用户自制低模版（上方 char-boy / char-girl
  // version 2.1.0）取代，转入归档：保留登记与文件，不被任何
  // 角色槽位指向、不随首屏加载，仅供开发期对照/回退。
  {
    assetId: "char-boy-v2dec",
    name: "男孩（V2 高模减面版归档）",
    category: "CHARACTER",
    glb: "/assets3d/char-boy-v2dec.glb",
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
    priority: 9,
    placeholderOf: null,
    placeholderAsset: "char-boy-placeholder",
    lod: { enabled: false, distances: [] },
    placeholder: false,
    archived: true,
    note: "20.2C 正式资产（源高模 1,982,076 面 → Decimate 31,000/16,000/7,500 三档，文件 char-boy-v2dec*.glb 含三档原件），rev2 起归档为开发回退，不随首屏加载。20.3A rev3 起文件保留在仓库内，不再随 Worker 下发（这六件是 20.3A 之前生产环境在用的资产，回滚 20.2C 版本即可恢复）。"
  },
  {
    assetId: "char-girl-v2dec",
    name: "女孩（V2 高模减面版归档）",
    category: "CHARACTER",
    glb: "/assets3d/char-girl-v2dec.glb",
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
    priority: 9,
    placeholderOf: null,
    placeholderAsset: "char-girl-placeholder",
    lod: { enabled: false, distances: [] },
    placeholder: false,
    archived: true,
    note: "20.2C 正式资产（源高模 1,990,398 面 → Decimate 29,999/16,000/10,961 三档，文件 char-girl-v2dec*.glb 含三档原件），rev2 起归档为开发回退，不随首屏加载。20.3A rev3 起文件保留在仓库内，不再随 Worker 下发。"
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
