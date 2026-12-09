# 模型制作及接入规范（ORBIT 3.0，第 20.2B 阶段）

本规范供制作者（用户本人）制作正式 3D 美术资产时对照。所有正式
资产由用户自制；引擎只提供导入、注册、动画状态机与检验工具，
不修改模型外观。开发占位资产全部由 Three.js 基础几何体生成并在
注册表中标记 `placeholder: true`，可一键替换。

## 坐标与比例（硬约定）

- **Y 轴向上**；1 体素 = 1 世界单位 = 1 米。
- 角色原点在**双脚地面中心**（脚底 y=0），模型正前方朝 **+Z**。
- 建筑/家具原点在**占地格左下角地面**（底面 y=0），占地以整格计。
- 导出前应用缩放（scale=1），不要把缩放留在节点变换里。
- 角色参考身高：男孩/女孩约 1.7–1.8 单位，猫约 0.45 单位；
  占位角色即按此比例（人形高 1.8、猫高 0.45）。

## 文件与命名

- 格式：glTF 二进制 **.glb**（贴图内嵌），禁止外链贴图/分开的
  .gltf+.bin（检验工具与加载器按单文件处理）。
- 命名：`<分类>-<名称>-v<版本>.glb`，如 `char-boy-v1.glb`、
  `building-house-v2.glb`、`prop-table-v1.glb`。
- 文件放 `src/assets3d/`（随站点下发）后在注册表登记路径；
  业务代码禁止直接写资产路径，一律经 AssetRegistry。

## 动画片段（角色）

状态机（`character/animation.mjs` + 纯逻辑映射 `character/clipmap.mjs`）
按片段名匹配状态。20.2B 起状态契约共 **10 个**，命名约定
（大小写不敏感，允许前缀/后缀，含其一即可）：

| 状态 | 片段名匹配 | 播放方式 |
|------|-----------|---------|
| idle | `idle`、`stand`、`breath` | 循环 |
| walk | `walk` | 循环，播放速度按移动速度/步频同步 |
| run | `run`、`sprint`、`dash` | 循环，同上 |
| jump | `jump`、`hop`、`leap` | 起跳触发；空中 vy 转负切 fall |
| fall | `fall`、`drop` | 循环（无此片段时回退 jump 片段保持） |
| land | `land` | 一次性，落地事件（vy < −3.2）触发 |
| sit | `sit`、`squat` | 循环（坐下保持） |
| wave | `wave`、`hello`、`greet` | 一次性，播完回当前移动状态 |
| happy | `happy`、`joy`、`excited`、`celebrat` | 一次性 |
| interact | `interact`、`touch`、`use`、`pet` | 一次性 |

- 状态间 crossfade 0.15–0.3s（默认 0.22s）由引擎负责，模型侧无需处理。
- 片段应为**原地动画**（无水平根位移），脚底保持在原点。
- **缺失片段如实标注**：引擎维护《缺失动作待补清单》（见
  stage20.2b/MODEL-REPORT.md §5），UI 触发缺失动作时明确提示
  「待补」，**禁止用程序化位移冒充骨骼动画**。
- 程序化占位动效（起伏/前倾）**仅允许用于 placeholder 占位模型**
  （注册表 `placeholder: true`）；正式模型无骨骼/无片段时引擎以
  `static` 模式静态呈现并在 Debug 面板如实标注（例：猫咪蓝铃）。

## 注册表登记（接入方式）

注册表文件：`src/engine3d/assets/registry.mjs`（ASSET_REGISTRY）。
20.2B 起分类升级为**九大类**（`ASSET_CATEGORIES`，大写）：
`CHARACTER / PET / TERRAIN / VEGETATION / BUILDING / FURNITURE /
DECORATION / RESOURCE / INTERACTIVE`。每项资产登记以下字段
（`validateRegistry()` 在测试中校验必填与交叉引用）：

```js
{
  assetId: "char-boy",            // 唯一 ID，替换时保持不变
  name: "男孩（蓝羽）",
  category: "CHARACTER",          // 九大分类之一
  glb: "/assets3d/char-boy-v1.glb", // null 表示尚无正式模型（用占位）
  version: 1,
  size: { x: 0.62, y: 1.75, z: 0.62 },  // 包围盒（单位=体素）
  scale: 0.416,                      // 整体均匀缩放（模型本体不改比例）
  origin: "feet-center",             // 角色 feet-center / 物件 ground-corner
  originOffset: { x: 0, y: 0, z: 0 }, // 可选：源原点不在脚底时补偿
  facing: "+z",
  footprint: { x: 1, z: 1 },         // 网格占用（整格）
  rotatable: true,                   // 是否允许 90° 旋转摆放
  collider: { type: "aabb", halfWidth: 0.31, height: 1.75 },
  connectors: [],                    // 连接点（名称+本地坐标，后续阶段用）
  interactPoints: [],                // 交互点（如猫咪的「抚摸」）
  animations: ["Idle", "Walk", "Run", "Jump", "Wave"], // GLB 实际片段
  animationConfig: {                 // 可选：状态机参数
    walkNominalSpeed: 3.2,           // 片段步频对应的标称速度（速度同步用）
    runNominalSpeed: 5.6,
    blendSeconds: 0.22               // crossfade（引擎钳制 0.15–0.3）
  },
  loadPriority: 10,                  // 越小越先加载
  placeholderAsset: "char-boy-placeholder", // 加载失败/未就绪时的降级占位
  lod: null                          // 预留：{ distances:[...], assets:[...] }
  placeholder: false                 // 正式资产必须为 false
  note: "…"                          // 来源、处理与已知问题（如实记录）
}
```

- 同一 GLB 全局只加载一份（GLTFLoader 共享缓存），多实体共享
  几何/材质，各实体独立 AnimationMixer 与状态。
- GLB 加载失败时引擎自动降级为对应占位资产，并在 Debug 面板与
  控制台如实标注 `fallback`，不静默假装正式模型。
- 高频装饰（花草、树木等）走 InstancedMesh 实例化渲染并登记在
  DECORATION/VEGETATION 分类下，不逐个加载 GLB；普通体素方块
  永远零 GLB 实例（Chunk 合并网格）。

替换流程：把新 GLB 按同 assetId 登记（或用检验工具/运行时
`registerRuntimeOverride` 先行验证），引擎按注册表加载，角色控制、
寻路、碰撞读取的仍是注册表声明的碰撞体与尺寸，与模型外观解耦。

## GLB 检验工具

路由：**`/world/inspect`**（独立工具页，不进横屏游戏模式）。

- 导入单个 GLB（点选或拖放），报告：文件大小、包围盒尺寸、
  原点偏移（是否脚底 y=0）、三角面数、网格/材质清单、骨骼数、
  动画片段名、估算碰撞体，并给出是否符合本规范的登记建议。
- 场景带网格线、坐标轴、1×1×1 参考方块与 1.8 高占位人形参照，
  可 360° 旋转/缩放查看。
- 「拼接测试」：再导入一个模型并置于 x=2.6 处，检查比例与原点
  是否能与已有模型同场摆放。
- 建议流程：模型导出 → 检验工具过一遍 → 按报告修正原点/比例 →
  登记注册表 → 进游戏验收。

## 制作自查清单

- [ ] .glb 单文件、贴图内嵌、无外链资源
- [ ] Y 向上、角色原点在脚底、正前方 +Z、缩放已应用
- [ ] 身高/占地与注册表声明一致
- [ ] 动画片段命名命中状态机约定（角色）
- [ ] 三角面数量级合理（角色 < 50k、单件家具 < 10k 为参考）
- [ ] 检验工具报告无原点/朝向异常

## 20.2C 补充：V2 角色资产与 LOD 规范

- **现行正式角色资产为 V2**：`char-boy-v2.glb`、`char-girl-v2.glb`、
  `pet-cat-v2.glb`（+ 各自 `-lod1`/`-lod2` 变体），由用户提供的
  约 200 万面源模型经优化副本管线产出（减面/贴图缩放/新建
  骨骼/程序化骨骼动画）；源高模只作外观基准与烘焙源，**禁止
  直接作运行资产**。V1 三件保留为归档回退（注册表
  `archived: true`，不进首屏）。细节见
  `stage20.2c/MODEL-REPORT-V2.md`。
- **20.3A rev3：男孩/女孩改为用户自制低模版**（version
  "2.1.0"）：48,166/48,366 面原始拓扑、17 骨 + 5 片段
  （Idle/Walk/Run/Jump/Wave）、LOD1/LOD2 由 Decimate 派生
  （24,000/12,000 与 24,000/11,999 面）、贴图 2048/1024/512。
  归一化（人高 1.75、脚底原点、+Z 朝向）已烘入网格，scale=1。
  复核记录：用户 2026-12-08 再次提供的原件与本仓库 2.1.0 源
  SHA-256 逐字节一致（男孩 `283527557027bfa4…`、女孩
  `3287f2e80ab95821…`），故判定在用资产即该组模型，无需替换；
  另以 `tools/model-build/` 下的 Blender 管线独立重建一版
  （`char-*-v3.glb`）比对，网格/骨架/动画/贴图等价后放弃替换。
- **打包范围**：`src/index.js` 只 import 在用的九件模型；归档
  文件（V1 三件、`char-*-v2dec*` 六件）留在 `src/assets3d/`
  仓库内，不随 Worker 下发。
- **LOD 规范**：每角色三档，同一外观/骨骼契约/原点/比例；
  人类 LOD0 20,000–35,000 面、LOD1 ≈16,000、LOD2 ≤9,000
  （女孩 LOD2 实测 10,961 为已登记例外）；猫 LOD0
  5,000–12,000、LOD1 ≈6,000、LOD2 ≈3,400。贴图：人类
  2048/1024/512，猫 1024/1024/512。切换按距离×画质系数，
  须保持动画状态与播放进度（引擎 `character/lod.mjs`）。
- **骨骼集**：人类 17 骨（沿用既有 clipmap 命名契约）；猫
  21 骨四足骨骼（root/hips/spine/chest/neck/head/tail.1-3/
  四腿各 upper/lower/paw）。归一化（脚底原点、身高 1.75 /
  猫高 0.45）烘进优化副本，注册表 scale=1；源模型本体
  永不修改。
- **带内嵌贴图的 GLB 依赖站点 CSP** `connect-src 'self' blob:`
  （GLTFLoader 以 blob: fetch 解码贴图）；改 CSP 时勿回退
  此项，否则带贴图模型在引擎内无贴图（20.2C E2E 实测）。
- **rev2 修订（2026-12-08）**：男孩/女孩的资产来源变更为
  用户自制低面模型（原件 48,166 / 48,366 面，单网格单材质，
  只读存档于仓库外 `orbit-model-lowpoly/`，哈希见
  MODEL-REPORT-V2 §7.1）。人类 LOD 规范随之修订为：
  **LOD0 = 用户原件原始拓扑（48,166 / 48,366）**——超上方
  20–35k 建议区间，登记为**「用户自制正式资产例外」**
  （用户确认「就用我这版」；猫的 LOD 规范不变）；LOD1 =
  24,000、LOD2 = 12,000 / 11,999，由 LOD0 减面派生。
  20.2C 的高模减面版改名 `char-{boy,girl}-v2dec*.glb` 转
  归档（`archived: true`，同 V1 例）。骨骼契约（17 骨命名）、
  归一化口径（脚底原点/身高 1.75/scale=1）与程序化骨骼
  动画清单不变；注册表 version 升至 2.1.0。原「女孩 LOD2
  10,961 例外」随来源变更作废（该数值仅存于归档版）。
