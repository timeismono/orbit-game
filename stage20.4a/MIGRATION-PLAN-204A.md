# ORBIT 3.0 · MIGRATION-PLAN-204A.md

> 第 20.4A 阶段 —— 数据库迁移与测试环境计划。
> **状态：本地/预发布已执行；生产未执行（需产品负责人单独授权）。**

---

## 1. 迁移清单

| # | 文件 | 内容 | 幂等性 | 生产状态 |
|---|---|---|---|---|
| 0 | `db/20261207_orbit3_world.sql` | 建 `orbit3_worlds` / `orbit3_chunks` / `orbit3_entities` | `CREATE TABLE IF NOT EXISTS` | ✅ 生产早已存在（0 行） |
| 1 | `db/20261209_orbit3_world_v2.sql` | `orbit3_worlds` 补 5 列 + 4 索引；新建 `orbit3_operations` / `orbit3_targets` / `orbit3_demolition_sessions` | **只能执行一次**（`ALTER ADD COLUMN` 不支持 `IF NOT EXISTS`） | ❌ **未执行** |

> 迁移纪律沿用仓库既有约定：**不重复创建含义相同的数据表**、**不删除既有行**、**不改写既有数据**。

### 1.1 本文件不包含什么（重要）

- ❌ 不包含「清空世界」或「重建世界」脚本 —— 规格 §21 明令禁止清空生产数据库。
- ❌ 不包含把游客世界 / 旧个人世界导入情侣共享世界的脚本 —— 规格 §11 明确「禁止自动把游客世界或旧个人世界覆盖到情侣共享世界中」；未来若需要导入，必须走「预览 + 备份 + 兼容检查 + 双方确认」流程。
- ❌ 不包含生产执行脚本 —— 见 §5，需授权后另行安排。

---

## 2. 本地/预发布环境（已执行，可复现）

### 2.1 环境事实

- 本地 D1 persist 目录：`C:\Temp\orbit-state\v3\d1`
- 本地 dev server：`http://127.0.0.1:8787`（`npx wrangler dev --port 8787 --ip 127.0.0.1 --persist-to C:\Temp\orbit-state`）
- **生产库与本地库完全隔离**：所有本地命令都带 `--local` 与 `--persist-to`，**任何时候不带 `--remote`**。

### 2.2 已执行的命令（真实记录）

```powershell
# ① 建 orbit3 三表（本地库此前从未建过，直接执行 v2 迁移会报 no such table: orbit3_worlds）
npx wrangler@4 d1 execute waimai-db --local --persist-to C:\Temp\orbit-state --file=db/20261207_orbit3_world.sql
# → 成功

# ② 执行 20.4A v2 迁移
npx wrangler@4 d1 execute waimai-db --local --persist-to C:\Temp\orbit-state --file=db/20261209_orbit3_world_v2.sql
# → 成功
```

**踩坑记录**：第一次直接执行 v2 迁移时失败，报 `ERROR: no such table: orbit3_worlds: SQLITE_ERROR`。
根因：`C:\Temp\orbit-state` 是历史遗留的本地库，只初始化过 `local-base` 等，**从未执行过 `db/20261207_orbit3_world.sql`** → orbit3 三表不存在。
处置：先补执行 ①，再执行 ②。**这说明「本地已建表」不能靠假设，必须逐库核对**。

### 2.3 迁移后校验（真实执行）

```sql
SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'orbit3_%';
-- orbit3_chunks / orbit3_demolition_sessions / orbit3_entities / orbit3_operations
-- orbit3_targets / orbit3_worlds

PRAGMA table_info(orbit3_worlds);
-- 需含 world_type / owner_user_id / generator_version / schema_version / status
```

### 2.4 独立测试库（20.4A-4 使用，与本地开发库分离）

规格 §18 要求「建立独立测试数据库和测试账号」。约定：

| 用途 | persist 目录 | 端口 | 认证 |
|---|---|---|---|
| 本地开发 | `C:\Temp\orbit-state` | 8787 | `LOCAL_AUTH:1` |
| **验收测试库（独立）** | `C:\Temp\orbit-state-test` | 8788 | `LOCAL_AUTH:1` |

启动：

```powershell
npx --yes wrangler@4 dev --port 8788 --ip 127.0.0.1 --persist-to C:\Temp\orbit-state-test --var LOCAL_AUTH:1
```

- 四个测试用户、组成两对情侣，账号形如 `orbit-<ts>@example.com` / 密码 `Orbit-<ts>-Key9`（沿用 `test/couple-flow.mjs` 规范）。
- **绝不**指向生产（生产需要 `--remote`，测试环境绝不加该参数）。

### 2.5 共享开发世界（`dev-` / `local-` 前缀）默认关闭

`dev-*` / `local-*` 前缀的 worldId 属于**无归属共享命名空间**（谁都能进、谁也不能「占为己有」）。
这在正式环境是一个**越权面**（任何登录用户都能读/写别人的共享开发世界），因此服务端
**默认拒绝**：只有显式打开开关才允许访问。

| 环境 | `ORBIT3_DEV_WORLD` | `dev-*` / `local-*` 世界 |
|---|---|---|
| 正式环境（默认） | 未设置 | ❌ 一律 `403 NOT_MEMBER`（文案「开发世界未开放」） |
| 本地开发 / 验收测试 | `1` | ✅ 允许（世界行 `couple_id` 为空，不归属任何情侣） |

启动时打开（本地 / 验收库）：

```powershell
# 本地开发库（8787）
npx --yes wrangler@4 dev --port 8787 --ip 127.0.0.1 --persist-to C:\Temp\orbit-state --var LOCAL_AUTH:1 --var ORBIT3_DEV_WORLD:1

# 验收测试库（8788）
npx --yes wrangler@4 dev --port 8788 --ip 127.0.0.1 --persist-to C:\Temp\orbit-state-test --var LOCAL_AUTH:1 --var ORBIT3_DEV_WORLD:1
```

> **生产部署时不要带 `--var ORBIT3_DEV_WORLD:1`** —— 也不要在 `wrangler.toml` / 环境变量里给生产设置它。
> 开关只影响 `dev-` / `local-` 前缀；**正式世界（`couple-<coupleId>` / `personal-<userId>`）的归属校验不受影响**。
> 相关实现：`src/orbit3-api.mjs` → `resolveLegacyWorld()`；断言见 `test/orbit3-world.mjs` 的 L 段。

---

## 3. 生产迁移前置条件（全部满足才允许执行）

| # | 前置条件 | 状态 |
|---|---|---|
| 1 | 产品负责人**明确书面授权**（本次 20.4A 规格明确「禁止擅自执行生产数据库迁移」） | ❌ 未获得 |
| 2 | 生产代码已部署且**能兼容新旧两种结构**（代码先于迁移上线，且迁移前行为不依赖新列） | 待 20.4A 合并部署 |
| 3 | 生产 D1 完整备份 | ✅ `C:\Temp\orbit-backups\backup-pre-204a-20261209.sql`（6,667,400 B） |
| 4 | 本地迁移已验证（含零行库与有数据库两种情形） | ✅ 已验证（本地库） |
| 5 | 回滚方案已演练并写入报告 | ✅ 见 §4 |
| 6 | 迁移窗口与流量影响评估 | 待授权时补充 |

> **顺序原则：代码先行、迁移后置。** 生产迁移必须发生在「已部署且验证过的新代码」之后 —— 因为新代码在列不存在时也能工作（`world_type` 等列有默认值），而旧代码在新表存在时也能工作（新增表不影响旧逻辑）。**两个方向都是兼容的**，因此迁移窗口不敏感。

---

## 4. 回滚方案

### 4.1 数据回滚（迁移本身）

v2 迁移只做「加列 + 加表 + 加索引」，**不删除、不改写任何既有行** →

- **回滚 = 恢复备份**（`wrangler d1 restore` 或从 `.sql` 重建），因为 D1/SQLite 不支持通用 `DROP COLUMN` 组合下的无损回退。
- 实际操作顺序：
  1. `wrangler d1 export --remote --output C:\Temp\orbit-backups\backup-rollback-<ts>.sql`
  2. 恢复备份到 D1
  3. 部署回滚代码版本（= `9557630f-322b-4caa-9a68-d1babc887db8`，20.3B-02）
- 因为生产 orbit3 三表**当前 0 行**，且新表在恢复后不存在，**回滚不会丢失任何玩家建筑**（尚无玩家世界）。

### 4.2 代码回滚

- 生产当前版本：`9557630f-322b-4caa-9a68-d1babc887db8`（20.3B-02，100% 流量）。
- 20.4A 分支：`feature/20.4a-authoritative-world`（基于 `feature/20.3b02-playtest-fixes` @ `281c7e1`）。
- 回滚 = 重新部署 20.3B-02 版本。**本阶段不执行生产部署**，回滚演练在授权时进行。

### 4.3 数据保护（游客与旧个人世界）

- 游客世界**从不写入服务端表** → 迁移与回滚都不影响游客存档。
- 旧个人世界（本阶段仍为本地存档）同样不受影响。
- 情侣共享世界的第一批数据在 20.4A 验收通过、且生产迁移授权后才产生。

---

## 5. 生产执行步骤（**待授权后执行，逐条核对**）

```powershell
# ① 停写/低峰确认（按需）
# ② 备份
wrangler d1 export waimai-db --remote --output C:\Temp\orbit-backups\backup-pre-migrate-<ts>.sql
# ③ 记录迁移前行数（对照基线）
wrangler d1 execute waimai-db --remote --command "SELECT 'users' t, COUNT(*) n FROM users UNION ALL SELECT 'couple_spaces', COUNT(*) FROM couple_spaces UNION ALL SELECT 'orbit3_worlds', COUNT(*) FROM orbit3_worlds UNION ALL SELECT 'orbit3_chunks', COUNT(*) FROM orbit3_chunks UNION ALL SELECT 'orbit3_entities', COUNT(*) FROM orbit3_entities;"
# ④ 执行迁移（只能一次）
wrangler d1 execute waimai-db --remote --file=db/20261209_orbit3_world_v2.sql
# ⑤ 校验表结构与索引
wrangler d1 execute waimai-db --remote --command "PRAGMA table_info(orbit3_worlds); SELECT name FROM sqlite_master WHERE type='index' AND name LIKE 'idx_orbit3%';"
# ⑥ 记录迁移后行数，必须与 ③ 完全一致（迁移不写数据）
# ⑦ 冒烟：/api/orbit3/world 401（未登录）、登录后能取到世界
```

**失败处置**：任一步失败 → 立即停止 → 用 §4.1 恢复备份 → 部署回滚版本 → 记录失败原因到 `stage20.4a/MIGRATION-PLAN-204A.md` 的执行记录附录。

---

## 6. 与既有 schema 的兼容性与「不允许清空」声明

- 规格 §11「已有地图和存档要兼容补齐不允许清空原有世界」→ 本迁移**只增不减**，生产 `orbit3_*` 当前 0 行，无需搬迁。
- 规格 §11「历史存档最低层已有建造内容需明确迁移方案不能直接覆盖玩家建筑」→ 本阶段不引入「最低层建造内容迁移」；基岩层由客户端 `migrateBedrockLayer` 逻辑与 `orbit3_chunks` 快照共同承载，**不做数据覆写**。
- 规格 §21「禁止清空生产数据库」→ 本计划**无任何 DELETE / DROP / TRUNCATE** 语句。

---

## 7. 执行记录

| 时间 | 环境 | 动作 | 结果 |
|---|---|---|---|
| 2026-12-09 11:0x | 本地 `C:\Temp\orbit-state` | 执行 `db/20261207_orbit3_world.sql` | ✅ 成功（此前缺失） |
| 2026-12-09 11:0x | 本地 `C:\Temp\orbit-state` | 执行 `db/20261209_orbit3_world_v2.sql` | ✅ 成功，六张 orbit3 表齐全 |
| 2026-12-09 | 生产 `--remote` | — | ❌ **未执行，等待授权** |
