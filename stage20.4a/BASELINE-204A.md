# ORBIT 3.0 · 20.4A 基线记录

> 建立时间：2026-12-09 10:54 CST（Asia/Shanghai）

## 1. Git 基线

| 项 | 值 |
|---|---|
| 仓库 | `https://github.com/timeismono/orbit-game`（私有） |
| 本地副本 | `D:\ai\orbit-game-20.3a` |
| **新分支** | **`feature/20.4a-authoritative-world`**（从 `feature/20.3b02-playtest-fixes` @ `281c7e1` 切出） |
| 起点提交 | `281c7e1` —「20.3B-02 生产部署收尾」 |
| 工作区 | 切分支时干净 |

### PR 实际合并状态（`gh pr list --state all`）

| PR | base | head | 状态 | mergedAt |
|---|---|---|---|---|
| #1 20.3A | `orbit-3.0` | `feature/20.3a-free-build` | **OPEN** | — |
| #2 20.3B | `feature/20.3a-free-build` | `feature/20.3b-build-fixes` | **OPEN** | — |
| #3 20.3B-01 | `feature/20.3b-build-fixes` | `feature/20.3b01-demolition-fix` | **OPEN** | — |
| #4 20.3B-02 | `feature/20.3b01-demolition-fix` | `feature/20.3b02-playtest-fixes` | **OPEN** | — |

**结论**：四个 PR **均未合并**，且构成一条**线性依赖链**（#1 → #2 → #3 → #4）。
生产环境实际运行的就是这条链的尖端 `feature/20.3b02-playtest-fixes` @ `281c7e1`（部署时整份工作区上传）。

→ **20.4A 从这条链的尖端切分支**，而不是从 `orbit-3.0` 或 `master` 切。
**不执行任何合并操作**（避免盲目重复合并与冲突覆盖）；合并留给产品负责人决定，
且推荐合并顺序 **#1 → #2 → #3 → #4 → 20.4A**。

> **📌 后续更新（2026-12-09 16:25 CST，阶段收尾时执行）**：上述四个 PR 连同 20.4A 的 PR #5
> **已全部合并**。因每条 PR 的 base 都指向链的上一环，实际执行的是**级联反序**
> **#5 → #4 → #3 → #2 → #1**，使每一层基线分支最终都包含完整链路；
> 随后 `orbit-3.0` 已并入默认分支 `master`（PR #6）。
> 线上代码不受合并动作影响 —— 生产是用 `wrangler deploy` 从工作副本直接发布的。
> 本节其余内容保持为 **20.4A 启动时刻的历史基线快照**，不再回改。

## 2. 生产版本与回滚信息

| 项 | 值 |
|---|---|
| **当前生产版本** | `9557630f-322b-4caa-9a68-d1babc887db8`（20.3B-02，2026-12-09 10:19:47 CST，100% 流量） |
| **回滚目标（20.3B）** | `cccf348a-1d9c-4dff-9afa-9cedfd69b83c` |
| 更早回滚目标（20.3A rev3） | `8c05f110-4622-433a-852b-0f8002f4c21f` |
| 上传包 | 17,557.44 KiB / gzip 12,585.27 KiB |
| 生产域名 | `https://tiantianhuzhu.top` |

```powershell
cd D:\ai\orbit-game-20.3a
npx wrangler@4 rollback "cccf348a-1d9c-4dff-9afa-9cedfd69b83c"
```

## 3. 数据库备份

| 项 | 值 |
|---|---|
| 备份文件 | `C:\Temp\orbit-backups\backup-pre-204a-20261209.sql` |
| 大小 | **6,667,400 B** |
| 命令 | `npx wrangler@4 d1 export waimai-db --remote --output C:\Temp\orbit-backups\backup-pre-204a-20261209.sql` |
| 生产库大小 | 7,892,992 B（`size_after`） |

> 本阶段**不执行任何生产 D1 迁移**（规格第 21 条明令禁止擅自执行）。
> 迁移 SQL 只写入仓库 `db/`，由产品负责人授权后再在生产执行。

## 4. 生产库现状（只读核查，2026-12-09）

### 4.1 已存在的相关表

```sql
CREATE TABLE users (
  id TEXT PRIMARY KEY,            -- u_xxx
  email TEXT NOT NULL UNIQUE,
  nick_name TEXT NOT NULL,
  emoji TEXT NOT NULL DEFAULT '🧑‍🎓',
  avatar_url TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  campus_card TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'user',
  status TEXT NOT NULL DEFAULT 'active',   -- active / disabled
  default_address_id TEXT NOT NULL DEFAULT '',
  password_hash TEXT NOT NULL,             -- PBKDF2-HMAC-SHA256 (Base64)
  password_salt TEXT NOT NULL DEFAULT '',  -- 16 字节随机盐 (Base64)
  pbkdf2_iterations INTEGER NOT NULL DEFAULT 120000,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  last_login_at INTEGER NOT NULL DEFAULT 0,
  is_demo INTEGER NOT NULL DEFAULT 0,
  student_no TEXT NOT NULL DEFAULT '',
  class_name TEXT NOT NULL DEFAULT '',
  is_super INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE sessions (
  id           TEXT PRIMARY KEY,
  user_id      TEXT NOT NULL,
  token_hash   TEXT NOT NULL UNIQUE,  -- SHA-256，不落明文
  user_agent   TEXT NOT NULL DEFAULT '',
  created_at   INTEGER NOT NULL,
  last_seen_at INTEGER NOT NULL,
  expires_at   INTEGER NOT NULL,
  revoked_at   INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE couple_spaces (
  id           TEXT PRIMARY KEY,        -- 同时是 coupleId
  status       TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  ...
  dissolved_at INTEGER NOT NULL DEFAULT 0,
  home_map     TEXT NOT NULL DEFAULT 'yard-1'
);

CREATE TABLE couple_members (
  id        TEXT PRIMARY KEY,
  couple_id TEXT NOT NULL,
  user_id   TEXT NOT NULL,
  nick_name TEXT NOT NULL DEFAULT '',
  avatar_url TEXT NOT NULL DEFAULT '',
  status    TEXT NOT NULL,
  joined_at INTEGER NOT NULL,
  left_at   INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE orbit3_worlds (
  id         TEXT PRIMARY KEY,
  couple_id  TEXT,
  format     TEXT NOT NULL DEFAULT 'orbit3d-world/v1',
  seed       INTEGER NOT NULL DEFAULT 0,
  revision   INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE orbit3_chunks (
  world_id TEXT NOT NULL,
  cx INTEGER NOT NULL, cy INTEGER NOT NULL, cz INTEGER NOT NULL,
  data TEXT NOT NULL DEFAULT '',
  revision INTEGER NOT NULL DEFAULT 1,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (world_id, cx, cy, cz)
);

CREATE TABLE orbit3_entities (
  world_id TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  state_json TEXT NOT NULL DEFAULT '{}',
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (world_id, entity_id)
);
```

### 4.2 对照规格第 05 节的模型缺口

| 规格要求 | 现状 | 结论 |
|---|---|---|
| `World.worldType`（游客/个人/情侣/开发） | `orbit3_worlds` **无** type 列 | **需新增列** |
| `World.ownerUserId` 或 `coupleId` | 有 `couple_id`（可空），**无** owner_user_id | **需新增列**（个人世界） |
| `World.seed` | ✅ 有 | 复用 |
| `World.generatorVersion` | **无** | **需新增列** |
| `World.schemaVersion` | 以 `format`（`orbit3d-world/v1`）近似 | **需新增列**或明确复用 `format` |
| `World.worldRevision` | ✅ `revision` | 复用（语义需明确为全局顺序） |
| `World.status` | **无** | **需新增列**（active/frozen/archived） |
| `World.createdAt/updatedAt` | ✅ | 复用 |
| `WorldChunk`（chunk 坐标/版本/压缩状态/更新时间） | ✅ 表结构齐全 | **直接复用**（`data` 存编码后的增量/快照） |
| `WorldSnapshot` | **无独立表** | 可用 `orbit3_chunks` 行充当快照单元 |
| `WorldOperation`（operationId/actor/opType/payload/expectedTargetVersion/resultingRevision/result/createdAt） | **无** | **需新增表**（幂等 + 冲突检测 + 操作日志） |
| `WorldMembership` | 可复用 `couple_members` + `couple_spaces` | **不新建**（规格允许） |
| `WorldEntity` | ✅ `orbit3_entities` 存在 | **直接复用** |
| 索引 | `orbit3_chunks`/`orbit3_entities` 有主键；`orbit3_worlds.couple_id` **无索引** | **需补索引** |

### 4.3 行数基线（部署前）

`users` 19 / `couple_spaces` 0 / `couple_builds` 0 / `world_maps` 4 / `orbit3_worlds` 0 / `orbit3_chunks` 0 / `orbit3_entities` 0

> `couple_spaces` 为 0 行 —— 生产目前**没有已绑定的情侣**，这对 20.4A-4 的双账号验收意味着
> **必须在独立的本地/预发布测试数据库上完成**，不能依赖生产数据。

## 5. 20.4A 起始状态小结

- 认证：`sessions` 表存在 → **服务端可校验会话 token**（`token_hash` = SHA-256）。
- 情侣：`couple_members`（couple_id ↔ user_id）+ `couple_spaces`（coupleId 主键，`dissolved_at` 表解绑）。
- 3D 世界表：`orbit3_worlds/chunks/entities` **已存在且为空** → 无历史数据搬迁负担。
- 客户端：3D 世界仍是**纯 localStorage + 游客试玩**；`/api/orbit3/*` 已上线但**未接客户端**。
- **未改动**：任何生产数据、生产部署。
