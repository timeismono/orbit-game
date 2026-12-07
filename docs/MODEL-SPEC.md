# 模型制作及接入规范（ORBIT 3.0，第 20.1 阶段）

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

状态机（`character/animation.mjs`）按片段名匹配状态，命名约定：

| 状态 | 片段名（含其一即可，大小写不敏感） |
|------|-----------------------------------|
| idle | `idle`、`stand`、`待机` |
| walk | `walk`、`walking`、`走` |
| run | `run`、`running`、`跑` |
| jump | `jump`、`跳` |

- 片段应设为循环（idle/walk/run）或一次性（jump，引擎播完回落）。
- 状态间 0.18s 交叉淡入淡出由引擎负责，模型侧无需处理。
- 没有骨骼/动画的模型也能接入：引擎自动回退程序化占位动效
  （起伏/前倾），控制逻辑不受影响。

## 注册表登记（接入方式）

注册表文件：`src/engine3d/assets/registry.mjs`（ASSET_REGISTRY）。
每项资产登记以下字段（规格来自项目约定，缺项检验会提示）：

```js
{
  assetId: "char-boy",            // 唯一 ID，替换时保持不变
  name: "男孩",
  category: "character",          // character|building|vegetation|furniture|prop|block|fixture
  glb: "/assets3d/char-boy-v1.glb", // null 表示尚无正式模型（用占位）
  version: 1,
  size: { x: 0.7, y: 1.8, z: 0.7 },  // 包围盒（单位=体素）
  scale: 1,                          // 额外缩放（默认 1）
  origin: "feet-center",             // 角色 feet-center / 物件 ground-corner
  facing: "+z",
  footprint: { x: 1, z: 1 },         // 网格占用（整格）
  rotatable: true,                   // 是否允许 90° 旋转摆放
  collider: { type: "aabb", halfWidth: 0.32, height: 1.8 },
  connectors: [],                    // 连接点（名称+本地坐标，后续阶段用）
  interactPoints: [],                // 交互点（同上）
  animations: ["idle", "walk", "run", "jump"],
  loadPriority: 10,                  // 越小越先加载
  placeholderAsset: "char-boy-placeholder",
  lod: null                          // 预留：{ distances:[...], assets:[...] }
  placeholder: false                 // 正式资产必须为 false
}
```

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
