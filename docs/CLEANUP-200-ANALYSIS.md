# ORBIT 3.0 第 20.0 阶段 · 旧架构清理依赖分析

分析基线：`orbit-2.5d-final` 标签（commit `fc91a26`）。分析方法：以 `src/index.js`
的 import 图为根，逐文件追踪 import / fetch / 路由引用，并核对每个素材与测试的
实际消费方。分类：**A** 纯表现（可删）/ **B** 业务领域（保留）/ **C** 混合
（拆分：保留领域逻辑，剥离渲染耦合）/ **D** 基础设施（保留）。

本文件是删除动作的依据；删除清单逐项回指此处结论。执行结果与体积账见
DEVELOPMENT_STATUS.md 第 20.0 专节与 docs/COMPAT-3.0.md。

---

## 1. 服务端入口与基础设施

| 文件 | 类 | 结论 |
|---|---|---|
| `src/index.js` | C/D | 入口与路由总线（基础设施），但内嵌旧世界表现装配：`map-engine.mjs` 文本 import 与 `/world/engine.js` 路由、140 个 webp 素材 import + `WORLD_ASSETS` 表 + `/world/assets/*` 路由。**处置：保留文件，手术式摘除上述三块；其余（鉴权代理、密码重置、全部页面与 API 路由、pet-atlas 路由）逐字不动。** |
| `src/session.js` | D | 鉴权、哈希、限流辅助、JSON 工具，全业务共用。保留不动。 |
| `src/local-auth.js` | D/B | 本地验收鉴权（LOCAL_AUTH 门控）。保留不动。 |
| `src/room.js` | C/D | `CoupleRoom` Durable Object 类被 `wrangler.toml` bindings 与 migrations v1 按类名引用，删除即破坏部署配置——属基础设施，必须保留。`handleLive` 是旧世界位置presence 的传输层（临时态、不写存档），协议本身归类为旧世界遗产，保留运行、文档标记 legacy，20.1+ 由 `engine3d/multiplayer` 取代。保留不动。 |
| `wrangler.toml` | D | 路由与配置按要求不删。仅调整失效的资源规则：Text 规则去掉 `**/map-engine.mjs`（文件已删），Data 规则去掉 `**/assets/*.webp`（素材已删），保留 `**/*.html` 与 `**/pet-atlas.png`。逐条理由见 COMPAT-3.0.md。 |

## 2. 业务领域模块（B，保留）

| 文件 | 依据 |
|---|---|
| `src/couple.js` | 邀请码、绑定、成员、事件、设置——核心业务，无渲染耦合。 |
| `src/profile.js` | 用户资料。无渲染耦合。 |
| `src/admin.js` | 管理后台（/api/orbit-admin）。无渲染耦合。 |
| `src/life.js` + `src/life-rules.mjs` | 相册、日记、情书、纪念日、共同愿望等情侣生活记录核心；`recordMoment` 被 build.js/coop.js 反向引用。无渲染耦合。 |
| `src/build.js` + `src/build-rules.mjs` | 建造领域规则：目录、库存、放置裁决、星尘经济（`applyDustAward` 被 life.js/farm-rules 共用）、revision 乐观锁。服务端权威校验，与渲染无关。`migrateWorldDoc` 是旧世界存档迁移的纯函数裁决器，随冻结路径保留（见 world.js 处置）。 |
| `src/farm.js` + `src/farm-rules.mjs` | 农场领域规则（作物生长、收获、星尘）。farm-rules 反向引用 build-rules 的星尘规则，属共用经济领域。 |
| `src/pet.js` + `src/pet-rules.mjs` | 宠物领域规则（状态、互动、阶段）。pet.js 响应含 `sprite` 描述符指向 `/world/pet-atlas.png`——这是保留域的宠物外观元数据（见 §5 pet-atlas 处置），非渲染实现本身。 |
| `src/coop.js` + `src/coop-rules.mjs` | 双人协作领域规则（照片、礼物等）。无渲染耦合。 |
| 页面：`page.html`（登录/注册）、`home.html`、`home-mobile.html`、`couple.html`、`profile.html`、`admin.html` | 均为非世界页面；其中 home/home-mobile 消费 `GET /api/world` 的情侣概要（见 §3）。保留不动。 |

## 3. 混合模块（C，拆分）

### 3.1 `src/world.js`——按接口逐个处置

| 接口 | 性质 | 处置 |
|---|---|---|
| `GET /api/world` | 情侣概要（关系状态、伴侣、相伴天数、地点目录），被 **home.html / home-mobile.html**（站点首页，非世界页）消费——核心业务 | **保留，行为零改动** |
| `GET /api/world/map` | 旧 2.5D 地图数据只读下发（world_maps / world_map_objects） | **保留只读**：GET-only，本就是旧存档数据的读取面，符合「旧存档只读保留」 |
| `GET /api/world/upgrade` | yard-1→yard-2 迁移预览（只读计算） | **保留只读** |
| `POST /api/world/upgrade` | 在两个已废弃的 2.5D 模板之间迁移存档并改写 `couple_spaces.home_map` 与 `couple_builds`——一次性旧世界迁移写操作，3.0 下目标已不存在，继续开放只会无意义地改写归档存档 | **冻结**：返回 410 `WORLD_FROZEN`，不写任何数据。`migrateWorldDoc` 纯函数保留在 build-rules 中供预览与归档核查 |

> 这是本阶段最典型的「以为是业务、实际是旧世界一次性迁移」案例：upgrade 的
> 预览/裁决逻辑是领域代码，但它的写路径只服务于 2.5D 模板间的搬家，3.0 不再
> 存在 yard-1/yard-2 之分，故只冻结写、保留读与裁决函数。

### 3.2 `src/terrain-rules.mjs`——服务端共用的地形领域规则（重点核查项）

该文件被 `build.js`、`world.js`、`build-rules.mjs` 在**服务端**引用，承担旧世界
存档数据的规范化与校验，绝非纯渲染文件。但它顶部 import 了 `render-iso.mjs`
的 `project/unproject/LEVEL_H`——经逐函数核查，这三个符号**只**被文件末尾的
`screenToWorldH` 与 `pointInDiamond` 使用，而这两个函数是屏幕像素→世界坐标的
**命中测试（表现/相机层）**，服务端无任何调用方（服务端调用方只用
`normalizeTerrain`；build-rules 只用 `canStep/normalizeTerrain/parseTerrain/
TERRAIN_*`）。

**处置：拆分保留。** 删除 `screenToWorldH`、`pointInDiamond` 与 render-iso
import；其余部分（地形数据模型 `normalizeTerrain/parseTerrain`、通行规则
`canStep`、阻挡网格 `buildTerrainGrid`、桥面高度 `deckHeightAt`、格坐标 A*
`findTerrainPath`）全部是格坐标域的领域规则，逐字保留。文件定位改写为
「旧世界地形领域规则（存档格式与通行裁决）」，3.0 的体素地形不复用此格式，
新地形系统在 `engine3d/terrain` 另行建立；此文件作为旧存档只读校验的适配边界。

### 3.3 `src/index.js`

见 §1：摘除引擎与素材装配三块，其余不动。

## 4. 纯表现模块（A，删除）

| 文件 | 依据 |
|---|---|
| `src/map-engine.mjs`（7209 行） | Canvas 2.5D 全部渲染：内联等距投影、纹理采样、地形立面/草地/水体绘制、精灵帧选帧、镜头、建造预览、场景交互表现、素材加载。仅被 index.js 以文本形式装配到 `/world/engine.js`，无服务端业务引用。 |
| `src/render-iso.mjs` | 等距投影/坐标转换原型层。其符号消费方只有 terrain-rules 的命中测试（已拆分移除）、旧测试与 stage17 预览页；正式引擎用的是内联副本（随 map-engine 一并删除）。 |
| `src/world.html` | 旧世界专用 UI 页（HUD、抽屉、建造栏），唯一脚本是 `/world/engine.js`。**处置：内容整体替换为 ORBIT 3.0 骨架占位页（由 `engine3d/ui` 提供），路由 `/world` 保持可达；旧内容经标签可恢复。** |
| `stage17/iso-preview.html`、`stage17/iso-standalone.html` | 无用预览 HTML（等距原型演示页）。随 stage17 目录一并移除（见 §6）。 |
| demo-1 表现与入口 | demo-1 是历史演示地图：其数据行写在历史迁移 `db/20261207_world_terrain.sql` 中（迁移文件按要求保留，不改）；其表现与入口只存在于 map-engine（已删）与旧测试（已删）。服务端无 demo 专用代码。 |

## 5. 素材（src/assets 与 pet-atlas）

- `src/assets/` 共 143 个文件（140 webp + manifest.json 等）：逐一核对引用方——
  全部只经 `index.js` 的 `WORLD_ASSETS` 表以 `/world/assets/*` 下发，唯一消费方
  是 map-engine（代码内嵌 shape→素材映射，manifest.json 仅为该映射的登记册，
  无运行时读取方）。含角色精灵帧、建筑/植物/道具精灵、地形贴图、季节变体，
  均为 2.5D 专用美术。**处置：整目录删除。** 原创美术源文件不在仓库内
  （`~/workspace/orbit-assets` 原创美术包与吉祥物 GLB 在仓库外，不动），
  男孩/女孩/猫咪的原创资产本体不受影响；3.0 将以 3D 模型/体素资产重新组织。
- `src/pet-atlas.png`（1.6MB）：**保留（突出说明）**。它是宠物领域的猫咪外观
  图集，被保留模块 `pet.js` 的 API 以 sprite 描述符引用，属于 §3 明确保留的
  「原创猫咪资产 + 宠物业务」的一部分，不是世界渲染素材。其路由
  `/world/pet-atlas.png` 与 wrangler Data 规则一并保留。

## 6. 阶段证据与工具目录（stage17/、stage18/）

两目录是 17–18.2.1 各阶段的验收截图、探针脚本与素材处理脚本（约 92MB），
含 iso 预览 HTML、yard-2 生成脚本与各轮证据图。它们不是运行体系的一部分，
且已完整保存在 `orbit-2.5d-final` 标签与交接包
（handoff/ORBIT-handoff-20261207.zip、-v2.zip）中。**处置：orbit-3.0 分支
整目录移除**，恢复路径为标签或交接包。此项为本阶段最大的仓库体积清理，
属判断性处置，在交付报告中突出说明。

另：仓库根目录下误提交的 `C:\Temp\orbit-probe\farm-ripe.sql`（Windows 验收
时误入仓的临时 SQL，当前 farm-flow 已改用 os.tmpdir，无任何引用方）一并删除。

## 7. 测试分类

**保留不动（纯领域规则）**：`build-terrain`、`coop-rules`、`farm-rules`、
`life-rules`、`pet-rules`。
**保留不动（API 业务流）**：`couple-flow`、`farm-flow`、`build-flow`
（清理前后均零改动全过）。
**最小适配（仅摘除/改写已删表现层的断言，业务断言逐字保留）**：

- `test/build-rules.mjs`：删除对 map-engine 镜像函数
  （`placementIssue/rotatedSize` 的 shown 版本）的 2 条一致性断言与 import
  ——镜像本体随引擎删除，一致性断言失去对象；build-rules 本体断言全保留。
- `test/terrain-rules.mjs`：删除第 7 节「高度感知命中」断言组（测
  `screenToWorldH`，已随拆分移除）与 render-iso import；地形数据/通行/寻路
  断言全保留。
- `test/world-flow.mjs`、`life-flow.mjs`、`pet-flow.mjs`、`coop-flow.mjs`
  （回归阶段实测发现的混合文件，分析阶段按头部 import 误判为纯业务流，
  在此更正）：每套含 2 条抓取旧 /world 页面与 /world/engine.js 文本的
  表现断言。处置：页面断言改写为「3.0 占位页」断言、引擎断言改写为
  「旧引擎已下线」断言（断言数不变），其余 API 业务断言逐字未动；
  pet-flow 的 pet-atlas 图集断言因图集保留而原样保留。

**删除（仅测旧渲染/旧世界表现）**，逐条理由：

| 测试 | 理由 |
|---|---|
| `ambience.mjs`、`interact.mjs`、`map-engine.mjs` | 直接 import map-engine 的氛围/互动/引擎纯函数，测的全是已删表现层 |
| `stage17-iso.mjs` | 测 render-iso 投影层（已删） |
| `stage17-anim.mjs`、`stage17-integration.mjs` | 精灵选帧与引擎内联 iso 集成（已删） |
| `stage17.6-probe.mjs`、`stage17.7-accept.mjs`、`stage17.7-visual.mjs`、`stage18.1-accept.mjs` | Playwright 驱动旧 /world 客户端的验收（移动同步、yard-2 世界、upgrade 写流程），客户端已删、upgrade 写已冻结 |
| `build-ui.mjs`、`coop-ui.mjs`、`farm-ui.mjs`、`life-ui.mjs`、`pet-ui.mjs`、`visual-ui.mjs`、`live-two.mjs` | Playwright 驱动已删 world.html 的 UI 测试；其业务面由对应 *-flow API 测试覆盖 |
| `accept-probe.mjs` | 旧世界验收探针：核心断言是 `/world/engine.js` 文本标记与图集，业务端点部分与 *-flow 重复 |
| `yard2-template.mjs` | 已废弃模板（yard-2）的数据自检，经实时接口验证旧地图内容；地图内容自 3.0 起不再是运行面。`migrateWorldDoc` 函数本体保留在 build-rules，其裁决路径随 upgrade 冻结转为归档核查用途 |

## 8. 数据库（只梳理，不动数据）

38 张表逐表分类、旧存档只读策略与新 3D 版本化结构设计见 docs/DB-PLAN-3.0.md。
本阶段未连接生产库、未执行任何 DDL/DML（含本地生产副本）；本地验收仅使用
独立的本地 D1 状态目录。
