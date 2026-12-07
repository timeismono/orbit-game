# 3D 引擎模块结构与横竖屏实现（ORBIT 3.0，第 20.1 阶段）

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

## 模块结构（src/engine3d/，与 20.0 骨架一一映射）

| 任务书模块 | 落点 | 职责 |
|---|---|---|
| Engine | `engine/index.mjs` | 生命周期编排：世界装配、主循环（dt 钳制+子步）、输入意图翻译、拾取/寻路调度、存档、事件出口、释放 |
| Debug | `engine/debug.mjs` | 调试面板（FPS/帧时/DrawCall/三角面/几何/纹理/堆/区块/坐标/监听数），数据全来自真实统计 |
| Renderer | `rendering/index.mjs` | three 场景/光照/阴影、区块 Mesh 装配与局部重建、画质三档、上下文丢失恢复、GPU 释放 |
| MaterialRegistry | `rendering/materials.mjs` | 体素材质（不透明顶点色/水半透明）集中管理，正式材质在此替换 |
| World | `voxel/index.mjs`（VoxelWorld） | 体素存储（区块索引）、高度数据、编辑增量 |
| Voxel / Chunk | `voxel/blocks.mjs`、`voxel/mesher.mjs` | 类型注册表；区块合并网格+隐藏面剔除（数据层，与 three 解耦） |
| Terrain | `terrain/index.mjs` | 种子确定性地形生成（平原/台地/河流/桥/预留区） |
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
点击均提示「未开放（20.2）」，无假成功。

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
- 页面隐藏自动暂停渲染循环；WebGL 上下文丢失时显示恢复提示，
  恢复后全量重建区块网格。
- 不引入后处理管线。
