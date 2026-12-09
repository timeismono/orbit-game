# ORBIT 3.0 数据库规划（第 20.0 阶段）

原则先行：**本阶段未连接生产数据库，未执行任何 DDL/DML，未 DROP、未 TRUNCATE、
未批量删除任何数据。** 历史迁移文件 `db/*.sql` 全部保留不动。本文件只是梳理与
设计；新建表只在后续阶段经用户授权后，以新的日期迁移文件落地。

调用方以 `orbit-3.0` 分支源码 grep 实测为准（2026-12-07）。

## 1. 用户核心数据（保留，3D 化不触碰）

| 表 | 调用方 | 说明 |
|---|---|---|
| `users` | index/session/local-auth/couple/profile/admin/room/world/pet | 账号本体 |
| `sessions` | session/index/local-auth/admin | 登录会话 |
| `password_resets` | index | 密码重置 |
| `auth_attempts` | index/couple/profile/admin | 限流计数 |

## 2. 情侣关系数据（保留，核心业务）

| 表 | 调用方 | 说明 |
|---|---|---|
| `couple_spaces` | couple 及全部世界域模块 | 情侣空间本体；`home_map` 列自 20.0 起冻结写入（仅 upgrade 写路径用过，已移除） |
| `couple_members` | couple 及全部世界域模块 | 成员与昵称/头像 |
| `couple_invites` | couple/world/admin | 邀请码 |
| `couple_settings` | couple/life | 情侣设置 |

## 3. 情侣生活记录（保留，核心业务）

| 表 | 调用方 | 说明 |
|---|---|---|
| `couple_events` | couple/build/farm/pet/coop/life/world | 关系动态与最新活动（/api/world 概要引用） |
| `couple_album` | life/coop | 相册 |
| `couple_life` | life | 日记/情书/纪念日/愿望等生活记录本体 |
| `couple_life_state` | life | 生活系统状态 |
| `world_life_kinds` / `world_life_places` / `world_life_prompts` | life | 生活系统目录数据（命名带 world_ 前缀，实为生活域目录，与渲染无关） |

## 4. 旧 2.5D 世界存档（只读保留，不再写入新结构）

| 表 | 调用方 | 说明 |
|---|---|---|
| `world_maps` | world/build/coop（读） | 旧地图模板（yard-1/yard-2/house-1/demo-1）与 terrain_json；仅经 `GET /api/world/map` 只读下发 |
| `world_map_objects` | world/build/coop（读） | 旧地图模板物体 |
| `world_places` | world（读） | 地点目录，被保留的 `GET /api/world` 情侣概要引用 |
| `couple_world_archive` | world（读） | 18.1 升级快照；写路径已随 upgrade 冻结移除，只剩归档核查读取 |
| `couple_builds` 的 `placed_json` / `terrain_json` | build 及规则层 | 旧世界摆放与地形编辑存档——**只读归档部分**（见 §5 的双重角色说明） |

只读策略：上述数据的写入口（旧客户端、upgrade 写路径）已全部移除；保留的读取
路径只有 `GET /api/world/map`、upgrade 预览与领域规则的存档规范化
（terrain-rules/build-rules，作为适配边界存在，不产生新写入格式）。

## 5. 可复用的资源与经营数据（保留领域系统，继续可读写）

农场/建造/宠物/协作四个领域系统按第 20.0 阶段决策保留服务端实现（规则与渲染
已拆分），其数据继续由保留的 API 正常读写，3.0 经 engine3d 的
inventory/persistence 适配边界接入，不另立账本：

| 表 | 调用方 | 说明 |
|---|---|---|
| `couple_builds` 的 `dust` / `stage` / `stock_json` | build/farm/pet/coop/life | **双重角色**：同一行既是旧世界存档（§4），又是星尘钱包/阶段/仓库——星尘被 life/farm/pet/coop 共用（applyDustAward），因此整表不能冻结；归档的是其中的 placed/terrain 语义，钱包语义继续运行 |
| `couple_resource_log` | farm/life | 资源流水 |
| `couple_pets` + `world_pet_profile` / `world_pet_actions` / `world_pet_stages` / `world_pet_styles` / `world_pet_routes` | pet/couple | 宠物领域数据；宠物外观图集 pet-atlas.png 亦保留 |
| `couple_coop` + `world_coop_actions` / `world_gifts` | coop | 协作领域数据 |
| `world_farm_plots` / `world_farm_crops` / `world_farm_rules` / `world_recipes` / `world_resources` | farm/build | 农场领域数据与目录 |
| `world_build_items` / `world_build_stages` / `world_build_surfaces` | build/coop | 建造目录（3.0 建造系统的候选目录来源，经适配后使用） |

## 6. 平台运维

| 表 | 调用方 | 说明 |
|---|---|---|
| `orbit_admin_logs` | admin | 管理后台操作日志 |

## 7. 新 3D 世界数据结构（仅设计，本阶段不建表）

隔离原则：新表一律 `orbit3_` 前缀；与旧存档表零外键耦合（只引用
`couple_spaces.id` 作为归属）；文档带格式版本；写入带 revision 乐观锁
（沿用旧世界纪律）；客户端提交的归属/余额/数量一律 UNTRUSTED。

| 拟建表 | 用途 |
|---|---|
| `orbit3_worlds` | 3D 世界本体：id、couple_id、format（`orbit3d-world/v1`）、revision、created_at、updated_at |
| `orbit3_chunks` | 体素区块：world_id、cx、cy、cz、data（编码后的方块数据）、revision、updated_at；主键 (world_id, cx, cy, cz) |
| `orbit3_entities` | 实体状态：world_id、entity_id、kind（character/pet/interactable）、state_json、updated_at |

落地方式（后续阶段）：新增 `db/<日期>_orbit3_world.sql` 迁移文件，只 CREATE
新表，不 ALTER/DROP 任何旧表；执行时机与生产发布一并经用户授权。
