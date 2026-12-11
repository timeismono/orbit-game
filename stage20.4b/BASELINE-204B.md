# ORBIT 3.0 · 第 20.4B 阶段 · 基线与回滚记录

> 建立时间：2026-12-09 17:12 CST
> 本文件是**本阶段启动时刻**的快照，后续不回改；后续变化以追加「后续更新」块记录。

---

## 1. Git 基线

| 项 | 值 |
|---|---|
| 仓库根 | `D:\ai\orbit-game-20.3a` |
| **本阶段分支** | `feature/20.4b-realtime-multiplayer` |
| **分支基线提交** | `d99148b`（= PR #1~#6 合并后的 `master`） |
| 基线含义 | 已包含 20.0 → 20.1 → 20.2A/B/C → 20.3 → 20.3B → 20.3B-01 → 20.3B-02 → 20.4A 全链路 |
| 祖先校验 | `git merge-base --is-ancestor 94b0e4d d99148b` → 是（20.4A 尖端已在 master 内） |
| 基线时 `master` 相对链尖 | 落后 8 个提交（5 个 PR merge commit + `5b68e50` 文档同步 + `d99148b`），内容无差异 |
| 已知脏路径 | `master` 曾含字面量文件名 `C:\Temp\orbit-probe\farm-ripe.sql`，已在 PR #6 中清除；**本阶段基线不含该路径** |
| CI | 仓库**无** `.github/workflows` → 合并不会触发自动部署 |

### 1.1 分支派生链（合并顺序仍为级联反序）

```
master(d99148b)
 └─ feature/20.4b-realtime-multiplayer   ← 本阶段
```

上一阶段的 PR 链已全部 MERGED：`#1→#5` + `#6`（把 20.3A~20.4A 并入 master）。

---

## 2. 生产环境状态

| 项 | 值 |
|---|---|
| 当前生产版本 | `795131ee-e155-4379-83e8-61183a64b4c4`（20.4A，2026-12-09 07:21:48Z，100% 流量） |
| **本阶段回滚目标** | `9557630f-322b-4caa-9a68-d1babc887db8`（20.3B-02） |
| 再上一级回滚目标 | `cccf348a-1d9c-4dff-9afa-9cedfd69b83c`（20.3B） |
| 生产 Worker 名 | `orbit-auth` |
| 生产域名 | `tiantianhuzhu.top` / `www.tiantianhuzhu.top`（zone 路由逐条声明在 `wrangler.toml`） |
| 生产 D1 | binding 名 `DB` → `waimai-db`；size_after 7,950,336 B |
| 生产 Durable Objects | binding `ROOMS` → class `CoupleRoom`（SQLite 型，migrations tag `v1`） |

### 2.1 生产 D1 迁移状态

- 20.4A 迁移 `db/20261209_orbit3_world_v2.sql` **已于 2026-12-09 执行完毕**
  （rows_written 22，size 7,892,992 → 7,950,336 B）。
- ⚠️ **该脚本只能执行一次**（含 `ALTER TABLE ... ADD COLUMN`，D1 不支持 `IF NOT EXISTS`）。**不得再执行。**
- 20.4B 如需新表 → **必须新建独立迁移文件**（如 `db/20261209_orbit3_realtime_v1.sql`），
  **只允许先在本地/测试库执行**；生产执行需产品负责人单独授权。

### 2.2 生产数据基线（20.4A 部署后核对，零写入）

| 表 | 行数 |
|---|---|
| `users` | 19 |
| `sessions` | 184 |
| `couple_spaces` | **0** |
| `couple_members` | 0 |
| `couple_builds` | 0 |
| `world_maps` | 4 |
| `orbit3_worlds` / `orbit3_chunks` / `orbit3_entities` / `orbit3_operations` / `orbit3_targets` / `orbit3_demolition_sessions` | 全 **0** |

> **关键结论：生产线上没有任何真实绑定情侣** → 20.4B 的双客户端验收只能在独立预发布测试库完成。
> 生产侧补测仍需产品负责人用两个真实账号执行（20.4A 遗留，沿用）。
> **本阶段不创建任何生产测试账号 / 测试情侣 / 测试世界。**

---

## 3. 本地 / 测试环境

| 环境 | 地址 | D1 persist | 启动方式 |
|---|---|---|---|
| 主 dev | `http://127.0.0.1:8787` | `C:\Temp\orbit-state` | `npx --yes wrangler@4 dev --port 8787 --ip 127.0.0.1 --persist-to C:\Temp\orbit-state` |
| **测试 dev** | `http://127.0.0.1:8788` | `C:\Temp\orbit-state-test` | `cmd.exe /c "npx --yes wrangler@4 dev --port 8788 --ip 127.0.0.1 --persist-to C:\Temp\orbit-state-test --var LOCAL_AUTH:1 > D:\ai\_wdev_test.log 2> D:\ai\_wdev_test.err"` |

> ⚠️ **`Start-Process npx` 在 Windows 会报 "%1 is not a valid Win32 application"** → 必须走 `cmd.exe /c`。
> ⚠️ `--var LOCAL_AUTH:1` 是**测试库专用**，生产**禁止**带该变量（见 `stage20.4a/MIGRATION-PLAN-204A.md` §2.5）。
> ⚠️ `wrangler d1 execute` 的 compound SELECT 超过 5 个 `UNION ALL` 分支会报 `too many terms in compound SELECT` → 分批查。

---

## 4. 20.4A 已上线能力（本阶段直接复用，不重建）

服务端权威世界（归属按会话 + 真实情侣关系推导）、数据库级去重、生命周期与解绑归档、
共享建造规则核心（客户端/服务端同一份算法）、两级 CAS + 幂等台账、服务端长按拆除会话、
客户端双模式仓储层（Local / Remote 共用渲染与状态机）、HUD 世界状态位、可关闭调试面板。

详见 `stage20.4b/PRECHECK-204A.md` §2 全表。

---

## 5. 20.4B 本阶段的三个技术债目标

1. **新建「一世界一 Durable Object」的 `WorldRoom`** → 根治同世界极端争用 409（命令在房间内串行化）。
2. **DO 统一编排权威命令** → 把「区块写 + worldRevision 游标自增」**合并进同一 D1 batch 事务** → 根治 20.4A 的落库非原子。
3. **WS 握手复用 `currentAuth`** → 与 HTTP 权威路径同一条认证链，**不新建账号体系、不把令牌放进 URL**。

---

## 6. 回滚方式（本阶段执行前置条件）

- **本阶段不部署生产** → 无需回滚。
- 若后续获授权部署：
  - 回滚 Worker：`wrangler rollback <version-id>`（回到 `795131ee`）。
  - 回滚数据库：恢复 `C:\Temp\orbit-backups\backup-pre-deploy-20.4a-20261209.sql`
    （6,667,400 B，含 20.4A 迁移后的全部数据）。
  - **DO 迁移不可回退**：`wrangler.toml` 新增的 `[[migrations]] tag="v2"` 一旦上线即写入账户，
    回滚 Worker 不会删除该 tag；新增的 `WORLD_ROOMS` 绑定同理。回滚只影响 Worker 代码与数据，不影响 DO 类注册。
  - 新增数据库表**只新增不删**，回滚不会破坏旧代码。

---

## 7. 硬约束（全程适用）

不得重新开发现有 Three.js 引擎 · 不得恢复废弃 2.5D 架构 · 不得擅自替换正式角色及猫咪模型 ·
不得将本地 NPC 冒充真实在线玩家 · 不得使用客户端数据覆盖服务端权威世界 · 不得绕过身份权限及建造规则 ·
不得每帧将玩家位置写入 D1 · 不得每次操作传输完整地图 · 不得为了通过测试而取消碰撞/距离/基岩保护 ·
**不得未经授权迁移生产数据库** · **不得未经授权部署生产环境** · 不得隐藏失败用例或伪造真机测试。

---

## 后续更新

（本节随阶段推进追加，不修改 §1~§7 的启动快照。）
