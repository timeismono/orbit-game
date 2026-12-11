# ORBIT 3.0 · 第 20.4B 阶段 · 20.4A 前置核验报告

> 核验方式：**只读审计**。以**源码为准**，文档与实现不一致时以源码为准并在 §5 记录。
> 核验时间：2026-12-09 17:10–17:20 CST
> 核验人：Team Lead（辅以两个只读审计子任务）

---

## 1. 基线、数据库与生产状态（规格 §02）

| 项 | 值 | 来源 |
|---|---|---|
| 仓库根 | `D:\ai\orbit-game-20.3a` | — |
| 20.4B 分支 | `feature/20.4b-realtime-multiplayer`（自 `origin/master` @ `d99148b` 切出） | `git checkout -b` |
| 基线提交 | `d99148b`（= PR #1~#6 全部合并后的 master，含 20.3A~20.4A 全链路，已确认 `94b0e4d` 是其祖先） | `git merge-base --is-ancestor` |
| 生产版本 | `795131ee-e155-4379-83e8-61183a64b4c4`（20.4A，2026-12-09 07:21:48Z，100% 流量） | `wrangler deployments list` |
| 回滚目标 | `9557630f-322b-4caa-9a68-d1babc887db8`（20.3B-02） | 同上 |
| 生产 D1 迁移 | **已执行** `db/20261209_orbit3_world_v2.sql`（2026-12-09 15:0x CST，rows_written 22，size 7,892,992 → 7,950,336 B） | `stage20.4a/PRODUCTION-TEST-REPORT-204A.md:61-79` |
| 生产 orbit3 表 | `orbit3_worlds`（12 列）/`orbit3_chunks`/`orbit3_entities`/`orbit3_operations`/`orbit3_targets`/`orbit3_demolition_sessions` **6 张齐备，全部 0 行** | 同上 |
| 生产行数基线 | users 19 / sessions 184 / couple_spaces **0** / couple_members 0 / couple_builds 0 / world_maps 4 / orbit3_* 全 0 | 同上 |
| 本地主 dev | `http://127.0.0.1:8787`（persist `C:\Temp\orbit-state`） | — |
| 本地测试 dev | `http://127.0.0.1:8788`（persist `C:\Temp\orbit-state-test`，`--var LOCAL_AUTH:1`） | — |

> **⚠️ 重要事实：生产 `couple_spaces` 为 0 行** —— 线上**没有任何真实绑定情侣**。
> 因此 20.4B 的双账号 / 双客户端验收**只能在独立预发布测试库完成**，
> 生产侧补测仍需产品负责人用两个真实账号执行（20.4A 遗留，本阶段沿用同样结论）。
> 本阶段**不创建任何生产测试账号 / 测试情侣 / 测试世界**。

### 1.1 `db/20261209_orbit3_world_v2.sql` 只能执行一次

脚本内含 `ALTER TABLE ... ADD COLUMN`（D1 不支持 `IF NOT EXISTS`），**已执行完毕，不得再次执行**。
20.4B 若需要新表（例如房间元数据），必须**新建独立迁移文件**（如 `db/20261209_orbit3_realtime_v1.sql`），
并且**只允许在本地/测试库执行**；生产执行需产品负责人单独授权。

---

## 2. 20.4A 已实现并已部署生产的能力（可直接复用）

| 能力 | 落点 | 状态 |
|---|---|---|
| 四种世界类型（游客/个人/情侣/开发） | `REPORT-204A.md:73-78` | ✅ 已部署 |
| 世界归属由服务端按会话 + 真实情侣关系推导 | `src/orbit3-world.mjs:81 resolveOwnership` / `:123 checkWorldOwnership` | ✅ |
| 数据库级去重（双方同时首次进入不重复建图） | 唯一部分索引 `idx_orbit3_worlds_couple_active` / `idx_orbit3_worlds_owner_active` | ✅ |
| 生命周期：按需初始化 / 刷新复用 / 一方离线另一方可继续 / 解绑→archived（不删 chunk、不转移归属）/ 重绑不读旧数据 | `src/orbit3-world.mjs:180 ensureWorld` / `:229 archiveWorldsOfCouples` | ✅ |
| 越权洞闭合（`couple_id` 为 NULL 时短路跳过校验） | `SECURITY-REPORT-204A.md:60-76` | ✅ |
| 先提交后落地（`prepare*` → `provider.submit()` → 确认后 `applyRemote`） | `src/engine3d/building/session.mjs` + `remote-provider.mjs:369 submit` | ✅ |
| 两级 CAS + 幂等台账 | `orbit3_operations`（PK(world_id,operation_id)）+ `orbit3_targets`（逐格）+ `orbit3_chunks`（区块级，重试 ≤5） | ✅ |
| `worldRevision` = 全局单调游标；`targetRevision` = 逐格局部锁 | `src/orbit3-store.mjs:429 bumpWorldRevision` / `:384 writeTargetWithCas` | ✅ |
| 共享建造规则核心（客户端/服务端同一份算法） | `src/orbit3-rules-core.mjs`（~820 行）+ 客户端薄封装 `src/engine3d/building/rules.mjs`（179 行）+ 一致性测试 `test/orbit3-rules-parity.mjs`（121 断言） | ✅ |
| 服务端长按拆除会话（服务端时钟，TTL 60s，可取消/过期/幂等） | `src/orbit3-world.mjs:571 startDemolitionSession` / `:620 checkDemolitionSession` / `:660 cancelDemolitionSession` | ✅ |
| 客户端双模式仓储层（Local / Remote 共用渲染与状态机，无复制引擎） | `src/engine3d/world/{world-repository,local-provider,remote-provider}.mjs` | ✅ |
| HUD 世界状态位 + 可关闭调试面板 | `src/engine3d/client/hud.mjs` / `src/engine3d/engine/debug.mjs` | ✅ |
| 预留操作一律明确拒绝（不返回虚假成功） | `OPERATION_NOT_IMPLEMENTED` | ✅ |

---

## 3. 20.4A 明确未实现 → 正是 20.4B 的任务

| 缺口 | 依据 |
|---|---|
| **实时 WebSocket 推送 / 房间广播 / 真实双人同屏** | `REPORT-204A.md:177,186,318`；`WORLD-PROTOCOL.md:311` 明令禁止提前宣称已实现 |
| **共享宠物**（猫仍是本地行为） | `REPORT-204A.md:188`；`WORLD-PROTOCOL.md:315-321` |
| **玩家状态同步**（只固定了契约，未实现） | `WORLD-PROTOCOL.md:271-309` |
| **服务端角色控制器 / 移动模拟**（只能做到"不瞬移、不越界、与已接受位置连续"） | `REPORT-204A.md:127,314`；`ARCHITECTURE-204A.md:261` |
| **单次命令落库非原子**（区块写与 worldRevision 游标未同事务） | `REPORT-204A.md:321` |
| **服务端级联拆除 / 家具多形状朝向**（共享核心已有 `cascadeRemoval`，服务端未启用） | `REPORT-204A.md:317`；`src/orbit3-rules-core.mjs:782` |
| **客户端区块缓存上限 + LRU**、位置心跳降频、建造命令批量化 | `PERFORMANCE-REPORT-204A.md:176-183` |
| **请求签名 / 重放防护（时间戳 + nonce）**、完整反作弊 | `SECURITY-REPORT-204A.md:195-206` |
| **归属转移 / 关系恢复后处理 / 永久删除** | `REPORT-204A.md:87-89`（等产品负责人确认，本阶段仍不动） |
| `src/engine3d/multiplayer/index.mjs` 是 30 行 `NOT_IMPLEMENTED` 空壳 | `ARCHITECTURE-204A.md:254` —— **已核对源码确认** |

---

## 4. 残留信任边界（20.4B 必须如实继承，不得宣称已解决）

1. **角色位置仍是客户端上报**。服务端只保证不瞬移、不越界、与已接受位置连续；**没有自己的移动/碰撞模拟**，无法证明玩家真站在那里。距离基准 = 服务端记录的 `orbit3_entities`(`actor:<userId>`)，上报间隔上限 5s。
   → **20.4B 引入高频 `player.state` 后，这个信任边界会放大**，必须在 `SECURITY-REPORT-204B.md` 明确写出，并实现服务端裁决（速度上限、连续性、世界边界）而不是宣称防作弊完成。
2. **生产会话兼容性在仓库内无法自证**。仓库唯一写 `sessions` 表的是 local-auth 路径；生产登录由 `src/index.js:117-136` 代理上游 `https://waimai-web.pages.dev` 并透传 Set-Cookie，上游源码不在本机。失败模式是"一律 401"（安全但不可用）。**20.4B 的 WebSocket 握手也依赖同一条认证路径** → 部署前必须人工确认一次真实登录 + WS 升级成功。
3. **极端争用下同目标并发仍可能 409**（逐区块 CAS 重试 5 次仍失败）；落败方错误码在 `OCCUPIED` 与 `TARGET_CONFLICT` 之间摇摆。
   → **20.4B 用「一世界一 DO」串行化同世界命令**可根治，这是本阶段新建 `WorldRoom` 的第二个理由。
4. **单次命令落库非原子**：顺序 = 逐格 target-CAS → 逐区块 chunk-CAS → worldRevision 游标自增；游标自增失败则方块已写进区块表但游标未推进，客户端收到失败且操作未写幂等台账。
   → **20.4B 由 DO 统一编排，可把区块写与游标自增合并进同一 D1 batch 事务**。
5. **服务端缺级联拆除** → 部分建造组合服务端与客户端结论不同。
6. `orbit3_demolition_sessions` 过期行需回收（惰性清理 + 索引扫描，不新增常驻定时器）。

---

## 5. 文档与实现不一致（20.4B 必须以源码为准）

| 文档写法 | 实际实现 | 依据 |
|---|---|---|
| `GET /api/orbit3/world/chunks` | **不存在** | `src/orbit3-api.mjs:1063-1098` |
| `GET /api/orbit3/world/delta`（单数） | **不存在**，真实是 **`/world/deltas`（复数）** | 同上 |
| `GET /api/orbit3/operations`（列表） | **不存在**，真实是 **`GET /api/orbit3/operations/<operationId>`（单条）** | 同上 |
| `WORLD-SCHEMA.md:4,267` / `MIGRATION-PLAN-204A.md:4,13,181` 写"生产迁移未执行/待授权" | **已执行** | `PRODUCTION-TEST-REPORT-204A.md:16,61-79` |
| `WORLD-SCHEMA.md:29` 提到 `orbit3_worlds.edits` JSON 列 | **生产结构中不存在该列**；增量实际落在 `orbit3_operations` / `orbit3_targets` / `orbit3_chunks` | `BASELINE-204A.md:124-132` |

### 5.1 服务端真实路由表（源码核对，`src/orbit3-api.mjs:1063` 起）

```
GET  /api/orbit3/world              （兼容 /api/orbit3/world/map）
GET  /api/orbit3/world/init
GET  /api/orbit3/world/deltas
GET  /api/orbit3/world/status
POST /api/orbit3/build
POST /api/orbit3/position
POST /api/orbit3/demolition/start
POST /api/orbit3/demolition/complete
POST /api/orbit3/demolition/cancel
GET  /api/orbit3/operations/<operationId>
```

### 5.2 `src/orbit3-world.mjs` 全部导出（20.4B 服务端接缝，Lead 独占）

`coupleWorldId` `personalWorldId` `GENERATOR_VERSION` `SCHEMA_VERSION` `generatorForWorld`
`resolveOwnership` `checkWorldOwnership` `isDevWorldAllowed` `ensureWorld` `archiveWorldsOfCouples`
`loadOwnedWorld` `failResult` `acceptActorPosition` `ruleOpFor` `toRuleCommand`
`validateCommandAgainstWorld` `resetOperationMemory` `findRecordedOperation` `recordOperation`
`OPERATION_RETENTION_MS`(7d) `maybePruneOperations` `RATE_LIMIT_WINDOW_MS`(10s) `RATE_LIMIT_MAX_COMMANDS`(40)
`checkRateLimit` `demolitionCellKey` `startDemolitionSession` `checkDemolitionSession`
`cancelDemolitionSession` `executeBatch`

### 5.3 `src/orbit3-protocol.mjs` 全部导出（客户端服务端共用，Lead 独占）

`ORBIT3_PROTOCOL_VERSION`(`"orbit3-world/v1"`) `WORLD_TYPE` `WORLD_STATUS` `OPERATION_TYPE`
`RESERVED_OPERATION_TYPES` `MAX_COMMANDS_PER_BATCH`(64) `MAX_BODY_BYTES`(65536)
`DEMOLITION_SESSION_TTL_MS`(60000) `MAX_ACTOR_POSITION_REPORT_GAP_MS`(5000)
`ORBIT3_CODES` `orbit3Message` `ORBIT3_FORBIDDEN_FIELDS` `isUntrustedPayload` `normalizeTarget`
`cellKey` `parseCellKey` `makeOperationId` `isValidOperationId` `buildWorldCommand`
`validateWorldCommandShape` `commandFingerprint` `hashString` `validateBatch` `validateBatchEnvelope`
`buildWorldResponse`

---

## 6. 数据表结构要点（20.4B 复用，不得新建同义表）

| 表 | 用途 | 20.4B 用法 |
|---|---|---|
| `orbit3_worlds` | 世界元数据 + 归属 + 全局版本游标（12 列） | 读 worldRevision / status |
| `orbit3_chunks` | 区块快照（派生缓存，16³ 粒度） | 权威增量只写受影响区块 |
| `orbit3_entities` | `kind='actor'` 角色位置基线；`kind='member'` **为 20.4B 预留**（放世界内成员/宠物归属属性，**不新建 membership 表**） | 宠物 entityId / 成员属性 |
| `orbit3_operations` | 操作日志 + 幂等台账（PK(world_id,operation_id)），`created_at` 兼作增量游标，保留 7 天 | 可靠世界修改事件落这里 |
| `orbit3_targets` | 逐格 targetRevision（PK(world_id,cell_key)） | 局部冲突检测 |
| `orbit3_demolition_sessions` | 长按拆除会话（TTL 60s，惰性清理） | 复用 |

> **在线状态不放 D1**：`player.state` / `player.animation` 属高频临时状态，
> 走 Durable Object 内存 + 节流，**禁止逐帧写 D1**。
> `WorldMembership` **不建表** —— 复用 `couple_spaces` / `couple_members` 的 active 成员关系作唯一成员真值。

---

## 7. 核验结论

20.4A 的**基础设施是完备且已上线的**（服务端权威世界、归属、幂等、目标版本、拆除会话、客户端双模式仓储层），
**不需要补建地基**；20.4B 的工作是**在其上叠加实时通道**。

三个真正的技术债由 20.4B 顺带处理：
1. 新建「一世界一 DO」的 `WorldRoom` → 根治极端争用 409（命令串行化）。
2. DO 统一编排权威命令 → 把区块写与 worldRevision 游标自增**合并进同一 D1 batch 事务** → 根治落库非原子。
3. WS 握手复用 `currentAuth` → 与 HTTP 权威路径**同一条认证链**，不新建账号体系。

**硬约束复述**：不得重新开发现有 Three.js 引擎；不得替换正式角色与猫咪模型；不得用本地 NPC 冒充在线玩家；
不得用客户端数据覆盖服务端权威世界；不得绕过身份权限与建造规则；不得每帧写 D1；不得每次操作传完整地图；
不得为了过测试取消碰撞/距离/基岩保护；**不得未经授权迁移生产数据库或部署生产**；
不得隐藏失败用例或伪造真机测试。
