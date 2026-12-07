> 【已被 3.0 取代】本文档是第 17 阶段的 2.5D 渲染选型记录，对应 Git 标签 `orbit-2.5d-final`。ORBIT 3.0（第 20.0 阶段起）方向已变更，仅保留作历史参照。

# 第十七阶段：渲染层分析与 2.5D 技术选型

写于 2026-12-07。范围：只做分析、选型和最小可运行场景；不改生产代码，不部署。

## 一、现有渲染层分析（src/map-engine.mjs，3738 行）

### 现状结构

- 坐标系：正交俯视。`tile = map.tile || 48`，屏幕坐标 = `(世界坐标 − view) × tile × zoom`（draw 主循环 1589–1592 行）。地图 yard-1 为 16×10 格。
- 绘制：`paintObject` 按 `art.shape` 查 `painters` 注册表逐个程序绘制（矩形/圆/三角拼出房子、树、人物），这就是"技术原型感"的来源。
- 已有图片通道：`paintObject` 已支持 `art.source === "image"`，但有三个限制：① href 必须 `https://` 开头（同源相对路径被拒）；② `drawImage(image, x, y, w, h)` 把图片拉满格子矩形，没有底部锚点、没有高度；③ 没有按物体高度的纵深偏移。
- 已有可复用基础：`LAYER_ORDER` 分层、`sortObjects/depth`（208–219 行）已有按层与位置的排序雏形、`viewOf/cullObjects` 视口裁剪、`hitTest(objects, x, y)` 在世界坐标做命中、寻路 `findPath/buildGrid/smoothPath`、移动器 `createMover` 全部在世界（格子）坐标运算，与屏幕投影无关。
- 约束（来自 HANDOFF）：map-engine.mjs 以 Text 规则下发，浏览器端不能 import 额外模块；wrangler.toml 的 Data 规则目前只有 pet-atlas.png；测试直接比对页面原文与 id，重构不能改这些锚点。

### 结论：逻辑与渲染已经天然解耦了大半

寻路、碰撞、双人同步、建造持久化全部只认格子坐标。投影只出现在三处：draw 的坐标变换、点击/触摸的逆变换、相机。所以 2.5D 升级不需要重写任何业务系统，只需要替换"投影 + 绘制"这一层。这也是本次选型的基础。

## 二、技术选型

- **投影**：固定斜俯视正交（2:1 等距）。`screenX = (x − y) × tileW/2`，`screenY = (x + y) × tileH/2 − z × levelH`，其中 tileW=96、tileH=48（与现有 tile=48 对齐，纵深一格高 levelH=24）。逆变换用标准等距反解，鼠标/触摸先逆投影回格子坐标，再走现有 hitTest/findPath，命中逻辑零改动。
- **渲染适配层**：新建纯函数模块 `src/render-iso.mjs`（投影、逆投影、深度键、锚点计算、相机变换），无 DOM 依赖，可被 node 测试直接验证。集成进 map-engine 时按 HANDOFF 约束内联进 map-engine.mjs 本体（不新增浏览器 import），render-iso.mjs 作为单一事实来源和测试对象。
- **深度排序**：深度键 = `(x + y) + z 修正 + layer 微调`，同格内按 layer 序。人物站在物体南侧遮挡物体、北侧被遮挡，自动成立。
- **地形高度**：高度来自物体/地块的 `z`（world_map_objects 已有 z 字段，住宅 z=4）。地面画菱形面，立面用资产自带的土层侧面（本次资产的厚土块、悬崖、斜坡就是为此做的），不在引擎里临时拼多边形冒充高度。
- **美术资源**：使用第十七阶段前刚完成的 ORBIT 资产包（~/workspace/orbit-assets/，79 件透明 PNG，底部中心锚点）。paintObject 的 image 通道需扩展三点：允许同源路径、按锚点 bottom-center 绘制、支持 z 高度偏移与按格缩放（图片宽 = 占格宽 × tileW，高度按原图比例）。
- **资源下发**：图片按 pet-atlas.png 的先例进 wrangler Data 规则；单图控制在 ~200KB 内（1024 原图降采样到 512 并转 WebP），避免重蹈 1.6MB 图集拖慢打开速度的覆辙——这正是当初庭院弃用图集的原因。
- **光影与环境**：保留现有 dayLight/seasonOf/weatherOf/LOOK 体系（已通过 ambience 测试），在新投影下改为：菱形地面叠色 + 物体统一右下柔影（资产自带阴影为主，引擎只补一层椭圆 AO 垫）。昼夜/天气仍不影响走路（测试约束）。
- **相机**：跟随与缩放保留现有 camera 结构，只换变换公式；缩放范围与 viewOf 裁剪逻辑等价迁移。
- **调试网格**：仅建造模式或 URL 带 `?grid=1` 时绘制菱形网格，符合"调试网格只允许开发/建造模式"。

## 三、最小可运行场景（本阶段交付）

`stage17/iso-preview.html` + `src/render-iso.mjs` + `test/stage17-iso.mjs`：

- 用真实 yard-1 布局（16×10、住宅 1,1 占 4×3、工坊 11,1 占 4×2，数据取自 db/20261206_world_map.sql）。
- 从现有 map-engine.mjs 直接 import `buildGrid / findPath` 做点击寻路——证明新渲染层连接的是现有逻辑，不是另写一套。
- 场景内容：草地菱形地面（3 种草地资产轮换去棋盘格）、住宅/工坊/邮局建筑图、果树/松树/垂柳、木桥、石板路、围栏、长椅、庭院灯、花坛、猫窝；男孩/女孩/小猫用角色帧，脚底锚点对齐。
- 交互：点击地面 → 逆投影 → findPath → 角色沿路径行走（走路时按深度与树/房子互相遮挡）；滚轮缩放、拖拽平移；`?grid=1` 显示调试网格。
- node 测试验证：投影↔逆投影往返误差 < 1e-6、深度排序序、锚点计算。

## 四、确认后才做的正式集成（不在本阶段）

1. render-iso 内联进 map-engine.mjs，draw 主循环换投影，paintObject image 通道扩展锚点/高度/同源路径。
2. art_json 升级：建造目录 8 件 placeholder 改 image（SQL 补丁，INSERT OR IGNORE 纪律，只改 art_json）；地图模板物体同理分批。
3. wrangler.toml Data 规则加资产图；index.js 增加 /world/assets/ 路由下发。
4. 全量回归：map-engine / interact / ambience / build-ui / visual-ui 等既有测试必须全过，visual-ui 的原文锚点不动。
5. 部署：等用户明确指令，部署前先备份 D1（HANDOFF 纪律）。
