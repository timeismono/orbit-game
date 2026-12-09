# ORBIT 3.0 新旧兼容方案（第 20.0 阶段；20.1 增补见文末）

适用范围：`orbit-3.0` 分支（本地）。生产现状（2026-12-07 晚）：
3.0 骨架已部署（d7c229e4），2.5D 世界在线上已下线；**第 20.1
阶段内容仅在本地**，其生产发布须经用户另行授权，届时沿用既有
部署纪律（发布前备份、干跑、回滚通道保留）。

## 1. 页面与静态路由

| 路径 | 处置 | 说明 |
|---|---|---|
| `/world`、`/world.html` | **保留路由，内容替换** | 由 `engine3d/ui` 的 `renderWorldPlaceholder()` 提供极简占位页：标注开发中、无假功能/假按钮、链回首页与情侣空间。不得 404，旧世界可玩入口已不存在 |
| `/world/engine.js` | **下线** | 旧引擎脚本路由随 map-engine 删除；请求落入未匹配处理（405） |
| `/world/assets/*` | **下线** | 140 个 2.5D 素材随旧引擎删除；同上 |
| `/world/pet-atlas.png` | **保留** | 宠物领域猫咪图集，被保留模块 pet.js 的 API 引用 |
| `/world/home` 等旧子路径 | **保留** | 302 跳转 `/world` 的既有行为不变 |
| `/`、`/m`、`/login`、`/register`、`/couple`、`/profile`、`/admin` | **保留不动** | 非世界页面与代码逐字未改 |

## 2. API 处置一览

| 接口 | 处置 |
|---|---|
| `/api/auth/*`（登录/注册/重置/本地验收） | 保留，行为零改动 |
| `/api/profile` | 保留，行为零改动 |
| `/api/couple/*` | 保留，行为零改动 |
| `/api/orbit-admin*` | 保留，行为零改动 |
| `GET /api/world` | 保留：情侣概要（关系状态/伴侣/相伴天数/地点目录），首页 home/home-mobile 在消费，是核心业务而非渲染接口 |
| `GET /api/world/map` | 保留只读：旧地图存档数据的唯一读取面 |
| `GET /api/world/upgrade` | 保留只读：迁移预览（归档核查用） |
| `POST /api/world/upgrade` | **冻结**：写实现（确认升级/回退）已整段删除，POST 返回 410 `WORLD_FROZEN`；裁决纯函数 `migrateWorldDoc` 保留在 build-rules 供预览使用 |
| `/api/world/build`、`/api/world/farm`、`/api/world/pet`、`/api/world/coop`、`/api/world/life` | 保留全功能：四个经营领域 + 生活记录的服务端系统（规则已与渲染拆分），无客户端消费，3.0 经 engine3d 适配边界接入 |
| `/api/world/live`（CoupleRoom DO） | 保留：DO 类被 wrangler 绑定与迁移按名引用，属基础设施；其位置 presence 协议为旧世界遗产，3D 同步协议后续阶段在 engine3d/multiplayer 定义 |

## 3. 数据兼容

- 本阶段**零 schema 变更**：未新增/修改/删除任何表，未新增迁移文件；
  `db/*.sql` 历史迁移全部保留原样。
- 旧世界存档（world_maps、couple_builds 的 placed/terrain、couple_world_archive）
  只读保留，读取路径见 DB-PLAN-3.0.md §4/§5。
- 新 3D 数据结构与旧存档完全隔离（`orbit3_` 前缀 + 格式版本），设计见
  DB-PLAN-3.0.md §7，本阶段未建表。

## 4. 配置变更（wrangler.toml，逐条说明）

生产路由、D1 绑定、Durable Object 绑定与 migrations **全部未动**。仅资源
规则随文件删除同步摘除失效项：

- Text 规则：`globs` 由 `["**/*.html", "**/map-engine.mjs"]` 改为
  `["**/*.html"]`（map-engine.mjs 已删除）。
- Data 规则：`globs` 由 `["**/pet-atlas.png", "**/assets/*.webp"]` 改为
  `["**/pet-atlas.png"]`（assets 素材已删除；pet-atlas 保留）。

## 5. 回滚与历史

- 旧版完整代码线：Git 标签 `orbit-2.5d-final`（= master 的 fc91a26），
  `git checkout orbit-2.5d-final` 即可恢复全部 2.5D 实现。
- 旧版交接包：`handoff/ORBIT-handoff-20261207.zip`（入仓）与
  `handoff/ORBIT-handoff-20261207-v2.zip`（磁盘归档，299 文件，校验完好）。
- 本分支的每一步清理均为独立提交，可按提交粒度回退。

## 20.1 增补（2026-12-07，本地）

- `/world`：由 3.0 占位页升级为真实游戏入口页（renderWorldPage）；
  `renderWorldPlaceholder()` 保留在 ui 模块中作历史实现，不再路由。
- 新增路由：`/world/inspect`（GLB 检验工具页）、`/world/engine3d.js`、
  `/world/engine3d-inspect.js`（打包产物，Text 装配）。`/world/engine.js`
  维持下线（405），`/world/pet-atlas.png` 等既有处置不变。
- 数据：新增迁移 db/20261207_orbit3_world.sql（orbit3_ 前缀三表），
  仅本地 D1 执行验证；旧世界存档与业务表零改动，POST
  /api/world/upgrade 继续冻结（410）。
