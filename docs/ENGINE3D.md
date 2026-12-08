# 3D 引擎模块结构与横竖屏实现（ORBIT 3.0，第 20.2B 阶段）

## 技术选型与构建

- 渲染库：**Three.js 0.187.0**（本阶段唯一新依赖），官方 npm 包
  自托管于 `src/engine3d/vendor/three/`（含 three.module.js、
  three.core.js、addons 的 GLTFLoader / BufferGeometryUtils /
  SkeletonUtils / OrbitControls / GLTFExporter 与 LICENSE），
  **禁止 CDN**。版本与升级流程记录在 `vendor/VERSION.md`。
- 打包：`node tools/build-engine.mjs`（esbuild 0.28.2，装在
  `tools/engine-build/`，首次需 `npm install` 于该目录；脚本也会
  回退使用 wrangler 自带 esbuild）。入口
  `src/engine3d/client/game.mjs` → `src/engine3d/dist/game.js`、
  `client/inspect.mjs` → `dist/inspect.js`（IIFE、压缩；import
  路径 `three` / `three/addons/*` 由构建插件映射到 vendor）。
  改动引擎源码后必须重新打包，dist 已随仓库提交。
- 下发：Worker 路由 `GET /world`（游戏页）、`/world/inspect`
  （GLB 检验工具）、`/world/engine3d.js`、`/world/engine3d-inspect.js`
  （wrangler.toml 的 Text 规则装配 dist 产物，与旧 /world/engine.js
  同一模式；旧路径保持 405 下线）。
- 地形图集（20.2A）：`GET /world/terrain/terrain_albedo.png`、
  `terrain_normal.png`、`terrain_roughness.png` 三张运行时图集
  同源下发（wrangler.toml Data 规则 + `src/index.js` 白名单，
  image/png；height 图集只入库作源文件、不下发不加载）。

## 模块结构（src/engine3d/，与 20.0 骨架一一映射）

| 任务书模块 | 落点 | 职责 |
|---|---|---|
| Engine | `engine/index.mjs` | 生命周期编排：世界装配、主循环（dt 钳制+子步）、输入意图翻译、拾取/寻路调度、存档、事件出口、释放 |
| Debug | `engine/debug.mjs` | 调试面板（FPS/帧时/DrawCall/三角面/几何/纹理/堆/区块/坐标/监听数），数据全来自真实统计 |
| Renderer | `rendering/index.mjs` | three 场景/光照/阴影、区块 Mesh 装配与局部重建、画质三档、上下文丢失恢复、GPU 释放；20.2A：ACES 色调映射、水流更新、装饰装配、材质状态出口 |
| MaterialRegistry | `rendering/materials.mjs` | 体素材质集中管理；20.2A：软陶图集加载（Standard 材质）与失败降级 flat、水面 Phong + 程序化流动纹理 |
| Decorations | `rendering/decorations.mjs` | 20.2A 新增：草簇/小花/碎石 InstancedMesh（种子确定性、画质密度分级、纯视觉） |
| World | `voxel/index.mjs`（VoxelWorld） | 体素存储（区块索引）、高度数据、编辑增量 |
| Voxel / Chunk | `voxel/blocks.mjs`、`voxel/mesher.mjs`、`voxel/tiles.mjs` | 类型/形态注册表与图集映射；区块合并网格+隐藏面剔除+圆润外轮廓/草唇/顶点 AO（数据层，与 three 解耦） |
| Terrain | `terrain/index.mjs`、`terrain/showcase.mjs` | 种子确定性地形生成（平原/台地/河流/桥/预留区）；20.2A 新增美术验收世界（隔离存档） |
| AssetManager | `assets/index.mjs` | GLB 加载/解析/克隆、占位几何工厂、运行时替换注入口 |
| AssetRegistry | `assets/registry.mjs` | 资产集中登记（字段见 MODEL-SPEC.md），路径不散落业务模块 |
| Physics | `physics/index.mjs` | AABB 碰撞、重力、台阶、水域规则 W1、DDA 射线（纯逻辑） |
| Navigation | `navigation/index.mjs` | A* 寻路 + 路径平滑（纯逻辑，与物理同口径） |
| CharacterController | `character/index.mjs` | 意图→物理步进、点击寻路跟随、模型挂载与朝向 |
| AnimationController | `character/animation.mjs` | idle/walk/run/jump 状态机：GLB 片段按名匹配+交叉混合；无片段时程序化占位动效 |
| CameraController | `camera/index.mjs` | 跟随/俯视/自由三模式、平滑、缩放、体素射线避障 |
| InputManager | `client/input.mjs` | 虚拟摇杆+镜头手势（多指/双指缩放）+ 键盘鼠标，监听集中注册与释放 |
| Interaction | `interaction/index.mjs` | 射线拾取、方块信息查询；未开放动作明确返回 notOpen |
| GameUI（HUD） | `client/hud.mjs` + `ui/index.mjs` | 情侣信息（真实 /api/world）、工具栏（未开放标注）、提示；页面与样式 |
| OrientationManager | `client/orientation.mjs` | 横屏进入流程（见下节） |
| Persistence | `persistence/index.mjs` | orbit3d-world/v1 文档本地读写（revision 乐观锁） |
| 入口装配 | `client/game.mjs` / `client/inspect.mjs` | /world 游戏页与检验工具页的装配层 |

仍为骨架（后续阶段）：building、inventory、multiplayer、simulation
（20.0 接口保留，调用抛 NOT_IMPLEMENTED）；HUD 建造按钮与工具栏
点击均提示「未开放」，无假成功。

## 材质与造型（20.2A）

- 图集：用户软陶材质包 V2 入库于 `src/engine3d/assets/terrain-v2/`
  （terrain-materials.json + atlas 四张 + tiles 源图 + 规范）。
  运行时只加载 albedo/normal/roughness 三张（合计约 655KB）：
  albedo=sRGB、normal/roughness=NoColorSpace、flipY=true 与
  JSON 的 uvConvention 一致、法线强度 0.7、金属度 0、
  MeshStandardMaterial + 顶点色（AO×世界色调）。全世界共享
  一份 GPU 纹理（MaterialRegistry 持有，dispose 时释放）。
- 降级：图集任一加载失败 → 保持 20.1 顶点色 Lambert，
  mesher 切 flat 模式，状态 `fallback-flat` 经
  `renderer.materialStatus()` 暴露到 Debug 面板与控制台，
  不静默。
- 造型：mesher 只对暴露外轮廓生成圆角（半径 0.05U，分段随
  画质 1/2/3），草/雪唇边、顶点 AO、世界空间低频色调、水深
  色差与近岸泡沫均在数据层完成（细则见 VOXEL-FORMAT.md）。
  装饰（草簇/小花/碎石）由 Decorations 以 3 个 InstancedMesh
  渲染，密度随画质（0.45/0.75/1）。
- 光影：暖色方向光（#ffe9c4，2.0）+ 半球补光、ACESFilmic
  色调映射（曝光 1.12）、天空色 #9fd0ee + 远景雾（60–125）。
- 验收场景：`/world?scene=showcase` 进入（worldId
  `dev-showcase-v1` 独立存档）；默认仍为测试世界。

依赖方向：纯逻辑层（voxel/terrain/physics/navigation）零 three
依赖、可 Node 测试；three 只出现在 rendering/assets/character
（动画）/camera/client 层。

## 横屏游戏模式（仅 /world）

实现：`client/orientation.mjs` + `client/game.mjs`；网站其他页面
零影响（无全站 CSS 旋转、无全局方向锁定，样式全在 #stage 作用域）。

进入流程（由「进入世界」点击手势直接触发）：

1. 点击 → 显示 stage 与加载页；
2. 在手势内 `stage.requestFullscreen()`（失败捕获、降级继续）；
3. `screen.orientation.lock('landscape')` 尝试（不支持/被拒都
   记录到 lastError，走引导降级，不抛错）；
4. 评估方向：横屏 → 直接进入；竖屏 → 显示旋转引导页（游戏在
   背景继续渲染，本人输入暂停），横放后自动进入。

兼容：iOS Safari 无 orientation.lock、iPhone 无元素全屏时，
走「引导 + 横放自动进入」；Android Chrome 差异同路由捕获。
引导页提供「重新尝试」（再次走 enter，需手势）与「返回网站」。

运行中：

- resize / orientationchange / fullscreenchange → OrientationManager
  统一回调：更新 renderer 尺寸与 camera aspect（engine.resize）、
  重评方向（竖屏出引导并暂停输入，横屏恢复）、HUD 靠 CSS
  安全区变量（env(safe-area-inset-*)）实时适配；不重载世界、
  不丢存档；触控坐标以 stage 实时 rect 计算，无错位。
- 竖屏暂停的只是本地客户端输入（engine.inputEnabled=false），
  服务器与对方状态不受影响。

退出：点「退出」→ 先存档 → 释放方向锁（orientation.unlock）、
退出由游戏开启的全屏（仅当 fullscreenByGame 标记时）、销毁
输入监听与方向监听、engine.dispose()（取消 rAF、释放全部
几何/材质/纹理、renderer.dispose + forceContextLoss）→ 回到
网站首页，页面布局恢复竖屏站形态。多次进出以 renderer.info
计数与 JS 堆指标留证（stage20.1 验收：DrawCall/纹理恒定、
堆不增长）。

## 性能口径

- 画质三档（设置面板切换）：低（像素比 ≤1、无阴影）/ 中
  （≤1.5、1024 阴影）/ 高（≤2、2048 阴影）；区块合并 + 隐藏面
  剔除使全世界 ≤ 8 个 Mesh，three 按 Mesh 做视锥裁剪。
  20.2A 起画质同时分级几何：圆角分段 1/2/3、装饰密度
  0.45/0.75/1；切换画质触发全量网格重建（区块小、成本可控）。
- 页面隐藏自动暂停渲染循环；WebGL 上下文丢失时显示恢复提示，
  恢复后全量重建区块网格。
- 不引入后处理管线。
- 20.2A 实测（软件渲染口径，真机未验收）：见
  `stage20.2a/PERF.md` 与 `stage20.2a/TEST-REPORT.md`。

## 正式资产与动画（20.2B）

- **资产注册表**（`assets/registry.mjs`）：九大分类与字段见
  MODEL-SPEC 登记节。正式资产：char-boy（蓝羽）/char-girl/
  pet-cat（蓝铃）三份 GLB 位于 `src/assets3d/`，经 `/assets3d/*`
  路由分发；加载走 GLTFLoader 共享缓存（同 GLB 一份），实体间
  共享几何/材质、各自独立 AnimationMixer；加载失败降级占位并
  在 Debug/控制台标注 `fallback`。接入变换（scale/朝向/原点
  补偿）由注册表驱动，模型本体不改。
- **动画状态机**（`character/clipmap.mjs` 纯逻辑映射 +
  `character/animation.mjs` 控制器）：10 状态契约
  （Idle/Walk/Run/Jump/Fall/Land/Sit/Wave/Happy/Interact）；
  模式三档严格区分：`clips`（正式模型骨骼片段）/
  `procedural`（仅占位模型）/`static`（正式模型无片段，如
  猫——静态呈现不冒充）。Walk/Run 播放速度按
  实际速度/标称步频速度同步（钳制 0.55–1.7）；转向角速度
  上限 8 rad/s；crossfade 默认 0.22s（钳制 0.15–0.3）；
  Jump/Fall 按垂直速度切换、Land 按落地事件（vy<−3.2）触发，
  缺失片段如实返回「待补」。
- **猫咪伙伴**（`character/pet.mjs`）：纯逻辑 FSM
  （rest/wander/follow/approach/stay）+ 控制器复用
  Navigation 寻路与 Physics 碰撞（独立小碰撞体、不能跳）；
  跟随/停留距离阈值见 pet.mjs；点击猫咪触发 approach +
  名牌气泡反馈。**仅本地行为，不做联网同步**；女孩同理为
  本地同伴（停留/面向玩家/回应挥手），非情侣联网化身。
- **家园测试地图**（`terrain/home.mjs`，worldId `dev-home-v1`，
  独立存档键）：八区（住宅/花园/河流木桥/农田/森林/猫咪活动区/
  建造预留区/自然高地），边界为草地边缘+河流+高地等自然过渡；
  住宅为体素 prototype 搭建并标注占位。与验收场景分工：
  showcase = 地形/材质测试，home = 生活场景构图与同伴行为测试，
  test = 基础地形。**三者均为本地世界，与情侣真实存档隔离**。
- **镜头**：默认第三人称跟随俯角 **0.62 rad ≈ 35.5°**、距离
  8.5、焦点高 1.55（`camera/index.mjs` FOLLOW_DEFAULTS）；
  20.2B 补镜头防入地（按地形 standHeight 钳制最低高度）；
  遮挡拉近沿用 20.1 射线缩距；设置中「恢复默认镜头」真实可用。
- **网格化修复（阶段 A）**：被覆盖方块侧面改用 dirt_layers
  贴图（多层崖壁仅顶层带草侧+草唇，下层连续土层）；底面扇
  与顶面单侧 rim 角的边界弧对齐（流形审计
  `test/engine3d-seams.mjs`，18 项）；形态方块压顶时抑制 rim
  防错位缝。已知限制：L 形内角处 rim 边在同高邻居顶面终止时
  存在 ≤0.05 单位的跨块细缝（需跨方块协同三角化，20.2A 既有，
  审计中以边界断言锁定范围）。
- **法线强度**：设置面板三档 0.4/0.7/1.0（默认 0.7），实时
  调整全部地形材质 normalScale；**水体颜色**向青绿微调
  （顶点色浅 ≈#54B5A3 / 深 ≈#0D5475，见 mesher.mjs 水色
  常数）——未做真机验收，待真机反馈。
- **调试面板**：新增实体数、骨骼动画数、法线强度、各实体
  动画状态/模式（降级标注）、猫行为状态行。
- 20.2B 实测（软件渲染口径，真机未验收）：见
  `stage20.2b/PERF.md` 与 `stage20.2b/TEST-REPORT.md`；
  模型检验与待补清单见 `stage20.2b/MODEL-REPORT.md`。

## 角色 LOD、资产版本与宠物行为（20.2C）

- **资产版本管理**（`assets/registry.mjs`）：角色槽位
  （char-boy/char-girl/pet-cat）指向 V2 文件；男孩/女孩自
  rev2 起为用户自制低模版（version "2.1.0"，48,166/48,366
  面、17 骨 5 动画），猫仍是 20.2C 优化副本（"2.0.0"）。
  V1 以 `char-boy-v1` 等独立条目归档
  （`archived: true`），无槽位引用、不随首屏加载。逻辑
  ID 与业务数据不变。
- **打包范围**（`src/index.js` 的 `MODEL_FILES` + 显式
  `import`）：Worker 只打包在用的九件模型（男孩/女孩/猫的
  V2 三档 LOD）。归档文件（V1 三件、20.2C 高模减面版
  v2dec 六件）保留在 `src/assets3d/` 仓库内，但不再 import
  、不再下发——未被 import 的文件不会进入上传包。20.3A rev3
  起上传包由此前 ~42 MB 降到 ~17 MB。
- **LOD 系统**（`character/lod.mjs` + 引擎 `_trackLod/
  _applyLod/_updateLod`）：纯函数 `lodLevelFor(distance,
  distances, quality)`（画质系数 low 0.55 / medium 1 /
  high 1.25）；引擎 0.25s 节流评估，候选档稳定 ≥0.4s 才
  切换防闪烁；`AssetManager.loadModelFile(assetId, path)`
  按文件缓存、失败回退 LOD0；切换经
  `AnimationController.snapshotState/restoreState` 保留
  动画状态与播放进度，`CharacterController.swapModel`
  只换模型子树，位置/物理/朝向不动。LOD 变体懒加载。
- **宠物行为扩展**（`character/pet.mjs`）：PetBrain 状态
  增至 7 个，新增 `gohome`（回猫屋）与 `wait`（指定点
  等待）；`setHome/goHome/waitAt` 接口；rest 可在有猫屋、
  距离 >3、概率 0.3 时自发 gohome。PetController 接受
  `homePoint`（仅家园场景注入猫屋垫子格），gohome/wait
  均走既有寻路与物理。猫 V2 自带骨骼后跟随/回屋播放
  真实 Walk/Run 片段，不再静态。
- **家园增补**（`terrain/home.mjs`）：猫屋（3×3 无顶体素
  原型，结构约束见 MODEL-REPORT-V2 §6）、休息长椅、果树
  林带接入八区；原型资产在注册表以 `placeholder: true`
  登记。
- 20.2C 实测（软件渲染口径，真机未验收）：见
  `stage20.2c/PERF.md` 与 `stage20.2c/TEST-REPORT.md`；
  模型检验见 `stage20.2c/MODEL-REPORT-V2.md`。
