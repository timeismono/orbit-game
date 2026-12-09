# ORBIT 3.0 · WORLD-SCHEMA.md

> 第 20.4A 阶段 —— 服务端权威世界数据模型。
> 适用范围：Cloudflare D1（SQLite）+ Worker。**本文档描述生产库结构，生产迁移尚未执行**（需产品负责人单独授权）。

---

## 1. 设计原则

| 原则 | 说明 |
|---|---|
| **不重复造表** | 复用既有 `orbit3_worlds` / `orbit3_chunks` / `orbit3_entities` 三张表，只做「补列 + 加表 + 加索引」。既有行（生产当前为空表）由代码侧默认值自然兼容。 |
| **确定性基线 + 增量 + 快照** | 地形由 `(seed, generator_version)` 确定性生成；玩家改动只以**增量**（edits）形式存在；定期把增量压成**区块快照**。 |
| **禁止全量重写** | 一次编辑只写**受影响区块**（及必要邻接），不重写整个世界。 |
| **禁止全量重放** | 读取世界时不逐条重放历史命令；只读「基线 + 最近快照 + 其后增量」。 |
| **稀疏目标表** | `targetRevision` 只记录**被玩家改动过的格子**，不预填全图。 |
| **归属唯一** | 一个情侣最多一个 `active` 世界；一个用户最多一个 `active` 个人世界。用**部分唯一索引**在数据库层保证，而不是靠应用层检查。 |

---

## 2. 逻辑模型 ↔ 物理表映射

规格 §05 建议的逻辑模型与本仓库物理表的对应：

| 逻辑模型 | 物理表 | 状态 |
|---|---|---|
| World | `orbit3_worlds` | **复用**（本阶段补 5 列 + 4 索引） |
| WorldChunk / WorldSnapshot | `orbit3_chunks` | **复用**（本阶段不改结构） |
| WorldSnapshot（增量/编辑） | `orbit3_worlds.edits`（JSON 列，Phase 1）→ 长期演进为独立增量表 | 新增，见 §6 |
| WorldOperation | `orbit3_operations` | **新增** |
| WorldMembership | — | **不建表**：复用既有 `couple_spaces` / `couple_members` 的 active 成员关系作为唯一成员模型 |
| WorldEntity | `orbit3_entities` | **复用**（本阶段不改结构） |
| （targetRevision 局部版本） | `orbit3_targets` | **新增** |
| （拆除会话） | `orbit3_demolition_sessions` | **新增** |

> **关于 WorldMembership**：规格写的是「在确有必要时建立；否则优先复用现有情侣关系及成员权限」。本仓库已有 `couple_members`（`couple_id` + `user_id` + `status`）与唯一部分索引保证「一人一个 active 关系」，`src/couple.js:36-44` 的 `activeMember()` 已实现成员+空间双重 active 校验。再建一张 membership 表会产生**两份成员真值**，是故障源，因此**本阶段不建**。若 20.4B 需要「世界内角色身份 / 权限级别 / 入职时间」等世界特有成员属性，再以 `orbit3_entities(kind='member')` 承载，**不新建同义表**。

---

## 3. `orbit3_worlds`（复用 + 补列）

既有列（生产实际结构，已只读核对）：

```sql
CREATE TABLE orbit3_worlds (
  id         TEXT PRIMARY KEY,      -- worldId
  couple_id  TEXT,                  -- 情侣世界为情侣关系 id；个人/游客为空
  format     TEXT,                  -- 文档格式版本，当前 'orbit3d-world/v1'
  seed       TEXT,                  -- 地形种子
  revision   INTEGER,               -- worldRevision（全局单调递增）
  created_at INTEGER,
  updated_at INTEGER
);
```

本阶段补列（见 `db/20261209_orbit3_world_v2.sql`）：

| 列 | 类型 | 默认 | 语义 |
|---|---|---|---|
| `world_type` | TEXT | `'couple'` | `guest` / `personal` / `couple` / `dev` |
| `owner_user_id` | TEXT | `''` | 个人世界归属者；情侣世界为空串 |
| `generator_version` | TEXT | `''` | 地形生成器版本（**同种子不同生成器 = 不同地图**） |
| `schema_version` | INTEGER | `1` | 存档内容结构版本（与 `format` 文档格式配合） |
| `status` | TEXT | `'active'` | `active` / `frozen` / `archived` |

新增索引：

```sql
CREATE UNIQUE INDEX idx_orbit3_worlds_couple_active
  ON orbit3_worlds(couple_id)
  WHERE couple_id IS NOT NULL AND couple_id <> '' AND status = 'active';

CREATE UNIQUE INDEX idx_orbit3_worlds_owner_active
  ON orbit3_worlds(owner_user_id)
  WHERE owner_user_id <> '' AND status = 'active';

CREATE INDEX idx_orbit3_worlds_owner  ON orbit3_worlds(owner_user_id);
CREATE INDEX idx_orbit3_worlds_status ON orbit3_worlds(status);
```

**唯一索引是并发去重的数据库级保证**：双方同时首次进入时，两条 `INSERT ... WHERE NOT EXISTS` 都可能通过应用层检查，但第二条必然撞上唯一索引 → 由服务端转为「读取既有世界」路径。**不使用进程内存锁充当分布式锁**（Worker 实例之间不共享内存）。

### 3.1 worldId 生成规则（服务端决定，客户端不可选）

| world_type | worldId 形式 | 说明 |
|---|---|---|
| `couple` | `couple-<coupleSpaceId>` | 由**情侣关系 id** 派生，稳定、可预测、与关系一一对应 |
| `personal` | `personal-<userId>` | 由用户 id 派生 |
| `guest` | 不落库 | 游客世界**只存在该浏览器**，不写任何服务端表 |
| `dev` | `dev-<slug>` | 仅开发/测试环境 |

关系解绑后，原 `couple-<oldCoupleId>` 世界 `status` 置 `frozen`/`archived` 并保留数据；**重新绑定新情侣 → 新的 `couple-<newCoupleId>` worldId**，天然读不到上一段关系的数据。

---

## 4. `orbit3_chunks`（复用）

```sql
CREATE TABLE orbit3_chunks (
  world_id   TEXT NOT NULL,
  cx INTEGER, cy INTEGER, cz INTEGER,
  data       TEXT,      -- base64 压缩后的区块状态
  revision   INTEGER,   -- 该区块最后一次写入时的 worldRevision
  updated_at INTEGER,
  PRIMARY KEY (world_id, cx, cy, cz)
);
```

- 区块粒度沿用现有实现（`chunkLocalIndex(x,y,z) = (y*16+z)*16+x`，16³ 区块）。
- **写入粒度**：一次编辑只写受影响区块。既有 `writeOrbit3Chunks()` 会遍历整个 `world.chunks` 全量重写 —— 20.4A-2 必须改为**增量写入**。
- 快照失败不得导致已确认成功的方块丢失 → 采用「先写区块快照，再更新 `orbit3_worlds.revision`」的顺序，或写操作日志（`orbit3_operations`）作为兜底恢复源。

---

## 5. `orbit3_entities`（复用）

```sql
CREATE TABLE orbit3_entities (
  world_id   TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  kind       TEXT,          -- actor / pending_removal / member / 未来：家具、宠物、资源节点
  state_json TEXT,
  updated_at INTEGER,
  PRIMARY KEY (world_id, entity_id)
);
```

- 本阶段新增两类：`kind='actor'`（角色位置基线，服务端速度/连续性校验用）与 `kind='pending_removal'`（拆除会话兼容位；新实现以 `orbit3_demolition_sessions` 为准）。
- `kind='member'` 为 20.4B 预留（世界内角色身份/宠物归属）。
- **共享宠物**：规格 §14 要求「为未来共享猫咪预留稳定的实体 ID 及所属世界」→ 实体 ID 约定 `pet:<worldId>:cat`（世界内唯一、与本地宠物行为明确区分）。本阶段**不实现**权威宠物状态，客户端本地宠物行为保持不变并在 UI 标注「本地」。

---

## 6. `orbit3_operations`（新增）—— 操作日志 + 幂等键

```sql
CREATE TABLE orbit3_operations (
  world_id                TEXT NOT NULL,
  operation_id            TEXT NOT NULL,
  actor_user_id           TEXT NOT NULL,
  operation_type          TEXT NOT NULL,   -- placeBlock / removeBlock / rotateBlock
  payload                 TEXT NOT NULL DEFAULT '{}',
  expected_target_version INTEGER,
  resulting_revision      INTEGER,
  result                  TEXT NOT NULL DEFAULT '',  -- JSON: {status:'applied'|'rejected', code, message, ...}
  created_at              INTEGER NOT NULL,
  PRIMARY KEY (world_id, operation_id)
);
CREATE INDEX idx_orbit3_operations_world_created ON orbit3_operations(world_id, created_at);
CREATE INDEX idx_orbit3_operations_actor        ON orbit3_operations(world_id, actor_user_id);
```

用途：

1. **幂等**（规格 §10 规则 3/4）：`PRIMARY KEY (world_id, operation_id)` 让重复提交必然命中既有行。
   - `commandFingerprint(cmd)` 与已存 `payload` 一致 → 返回已记录结果（`DUPLICATE_OPERATION` + 原结果），**不重复执行、不重复掉落**。
   - 不一致 → `OPERATION_MISMATCH`。
2. **增量拉取游标**：`(world_id, created_at)` 支持「按版本查询增量」。
3. **审计**：记录操作者与结果。

**历史保留策略**：`orbit3_operations` 只保留最近 N 条（例如每世界 2000 条）或最近 T 天（例如 30 天），超出部分在压缩快照时清理；**幂等窗口**（例如 24 小时）内的记录**必须保留**，否则重试会重复执行。

---

## 7. `orbit3_targets`（新增）—— 局部版本

```sql
CREATE TABLE orbit3_targets (
  world_id   TEXT NOT NULL,
  cell_key   TEXT NOT NULL,   -- "x,y,z"
  block_id   INTEGER NOT NULL DEFAULT 0,
  revision   INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (world_id, cell_key)
);
```

- **稀疏表**：只记录被玩家改动过的格子。
- `revision` 即 `targetRevision`（格级单调版本）。客户端可携带 `expectedTargetVersion` 做乐观锁；服务端在客户端**未携带**时也必须比对当前值并做冲突检测（不能形同虚设）。
- **远处无关方块变化不会取消当前合法拆除** → 因为冲突判定只查目标格，不查全局 `worldRevision`。
- 跨方块依附（支撑面、蓝图）时，**校验全部相关目标格**。

---

## 8. `orbit3_demolition_sessions`（新增）—— 服务端拆除会话

```sql
CREATE TABLE orbit3_demolition_sessions (
  id               TEXT PRIMARY KEY,
  world_id         TEXT NOT NULL,
  actor_user_id    TEXT NOT NULL,
  cell_key         TEXT NOT NULL,
  block_id         INTEGER NOT NULL,
  required_seconds REAL NOT NULL,   -- 该方块类型的最短拆除耗时（服务端按类型查表）
  started_at       INTEGER NOT NULL,
  expires_at       INTEGER NOT NULL, -- 会话有效期（默认 60s）
  status           TEXT NOT NULL DEFAULT 'active', -- active/completed/cancelled/expired
  created_at       INTEGER NOT NULL
);
CREATE INDEX idx_orbit3_demo_world_actor ON orbit3_demolition_sessions(world_id, actor_user_id, status);
CREATE INDEX idx_orbit3_demo_expires      ON orbit3_demolition_sessions(expires_at);
```

流程与不变量：

1. 客户端请求「开始拆除」→ 服务端校验（目标格存在 / 非基岩 / 权限 / 距离 / 视线）→ 建会话，记录 `required_seconds`（服务端按方块类型查，**不信任客户端**）。
2. 客户端展示进度 → 请求「完成拆除」→ 服务端用**自己的时钟**判断 `now - started_at >= required_seconds`，不满足 → `REMOVAL_NOT_READY`（附 `requiredSeconds` / `elapsedSeconds`）。
3. 完成时**再次**校验目标格版本（`targetRevision`）→ 不匹配 → `TARGET_CONFLICT`。
4. 会话可取消（`status='cancelled'`）、可过期（`status='expired'`）；**重复请求完成**返回既有结果（幂等）。
5. **基岩绝不可作为可拆目标**（`def.indestructible===true` → `BEDROCK_LOCKED`）。
6. 客户端**不能**用一个 removeBlock 请求直接破坏普通方块。

> 旧的 `kind='pending_removal'` 实体行是 20.3B 的实现，本阶段以新表为准；旧行保留不影响读取，可由清理任务回收。

---

## 9. 版本语义（两个版本，别混用）

| 版本 | 作用域 | 用途 | 冲突影响 |
|---|---|---|---|
| `worldRevision` | 全世界 | 全局变更顺序、同步游标、快照恢复基准 | 远处变化**不应**取消当前合法拆除（仅用于游标） |
| `targetRevision` | 单个方块/实体 | 局部并发冲突检测 | 只影响**该目标格**上的操作 |

规则：

- 所有已接受的世界修改具有**明确的权威顺序**（服务端按 `worldRevision` 单调分配）。
- 相同目标冲突时，**只接受满足当前版本规则**的那个（先到者成功，后到者 `TARGET_CONFLICT`）。
- 不允许因并发请求导致世界状态覆盖（乐观锁 + 唯一索引 + 幂等表三层保证）。

---

## 10. 容量、读写成本与扩展限制（规格 §05 要求明确）

| 项 | 估算 | 限制与对策 |
|---|---|---|
| 单世界基线地形 | 由种子确定性生成，**不落库**（除非有改动） | 零写入成本 |
| 单区块快照 | 16³=4096 格，压缩后 base64 文本约 1–8 KB | 一世界 16×16×16=4096 区块时全量快照约 4–32 MB → **单世界活跃区块远小于此** |
| 单世界增量 | 每条编辑一行 `orbit3_operations` payload（~120 B）+ 一行 `orbit3_targets`（~60 B） | 1 万次编辑 ≈ 1.8 MB |
| 每客户端一次放置 | 1×INSERT operations + 1×UPSERT targets + 1×UPSERT chunks（受影响区块） | **3 条写**，远低于「重写整个世界」 |
| 每客户端拆除完成 | 1×UPDATE demolition_sessions + 1×INSERT operations + 1×UPSERT targets + 1×UPSERT chunks + 1×DELETE/保留 session | 约 5 条写 |
| 读取世界 | 1×SELECT worlds + N×SELECT chunks（N=活跃区块数） | **不读 operations 全量**，只读快照后的增量窗口 |
| 请求体上限 | 64 KiB（`MAX_BODY_BYTES`）、64 条命令/批（`MAX_COMMANDS_PER_BATCH`） | 超限直接拒绝 |
| 拆除会话 TTL | 60 s | 过期行可由定时清理回收（不新增常驻定时器：用惰性清理 + 索引扫描） |

**扩展限制（如实声明）**：

1. D1 是 SQLite，**单写者串行**。同世界高频并发写入会排队；因此必须把「同一世界的修改集中协调」（优先评估复用既有 `CoupleRoom` Durable Object，或新建 WorldRoom DO）。**不得把进程内存锁当分布式锁。**
2. 当前**未做**跨世界聚合查询优化；`orbit3_operations` 会随时间增长，**必须**有保留策略，否则成本无界。
3. 快照压缩目前是 base64 文本；体量更大时需引入二进制压缩或分片表。

---

## 11. 与既有表的关系与迁移纪律

- `users` / `sessions` / `couple_spaces` / `couple_members` / `world_maps`：**本阶段不改**。
- 迁移文件：`db/20261209_orbit3_world_v2.sql`（**只能执行一次**，`ALTER TABLE ADD COLUMN` 不支持 `IF NOT EXISTS`）。
- 生产执行前必须：`wrangler d1 export --remote` 备份 → 产品负责人授权 → 执行 → 校验表结构与索引 → 记录版本。
- 详见 `MIGRATION-PLAN-204A.md`。

---

## 12. 已实施状态（截至本文件编写）

| 迁移项 | 本地/预发布 | 生产 |
|---|---|---|
| `db/20261207_orbit3_world.sql`（既有 orbit3 三表） | ✅ 已执行 | ✅ 早已存在 |
| `db/20261209_orbit3_world_v2.sql`（本文件描述） | ✅ 已执行（本地库 `C:\Temp\orbit-state`） | ❌ **未执行，待授权** |

生产当前 `orbit3_worlds` / `orbit3_chunks` / `orbit3_entities` 均 **0 行** → 本次迁移**无历史数据搬迁负担**，无兼容性风险。
