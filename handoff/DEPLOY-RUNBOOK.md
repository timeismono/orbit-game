# ORBIT 首次上线部署运行手册（17.2–18.1 成果）

写于 2026-12-07。本手册只描述**怎么做**，执行需要用户单独授权。配套源码包：同目录 `ORBIT-deploy-20261207.zip`（仓库 HEAD `e5626f0` 的快照，240 个文件）。

## 0. 本次上线的事实基线

| 项 | 值 |
| --- | --- |
| Worker 名 | `orbit-auth` |
| 入口 | `src/index.js` |
| compatibility_date | `2026-10-01` |
| account_id（toml 写死） | `0806197bd105462fe7f530eac54b93d8` |
| 当前线上版本（部署前） | `a8be90e8-c874-4b05-b921-6dbf6f964c62`（2026-12-07 08:05 发布，19 个账号） |
| D1 绑定 | `DB` → `waimai-db`，id `d34c2b4e-f8d8-44d4-82f8-a5b7d2104fe7` |
| Durable Object | 绑定 `ROOMS` → 类 `CoupleRoom`；迁移标签 `v1`（`new_sqlite_classes = ["CoupleRoom"]`，生产已随旧版创建，本次不新增迁移） |
| 路由 | toml 含 zone 路由（`tiantianhuzhu.top` 与 `www` 两套）：`/`、`/m`、`/login*`、`/register*`、`/profile*`、`/couple*`、`/world*`、`/admin*`、`/api/auth/login`、`/api/auth/register`、`/api/auth/password*`、`/api/profile`、`/api/couple*`、`/api/world*`、`/api/orbit-admin*`。**没有** `tiantianhuzhu.top/*`，**没有** `/api/admin*`——部署时不得新增 |
| 模块规则 | Text：`**/*.html`、`**/map-engine.mjs`；Data：`**/pet-atlas.png`、`**/assets/*.webp`（fallthrough 均为 false） |
| LOCAL_AUTH | toml 里只有一行警告注释，**没有**配置项；部署前再确认一次不要带上 |

生产库现状：只执行到 `db/20261207_world_life.sql`。本次待执行的增量 SQL 只有三份，**顺序固定**：

1. `db/20261207_world_terrain.sql`（给 `world_maps` 加 `terrain_json` 列；写 yard-1 等价地形；新增 demo-1）
2. `db/20261207_world_build2.sql`（给 `couple_builds` 加 `terrain_json` 与星尘日计数四列；住宅阶段 2/3 改 open；新增桥/台阶/温室/亭子/猫屋目录项）
3. `db/20261207_world_yard2.sql`（给 `couple_spaces` 加 `home_map` 列、默认 `'yard-1'`；给 `world_pet_routes` 加 `map_id` 列；新建 `couple_world_archive` 表；新增 yard-2 地图与模板物体）

三份文件都没有 `DROP`，不改 `users`、`sessions` 等既有表的数据；对既有表的改动只有「加带默认值的列」。

---

## 路线 A：助手远程部署（用户提供 API Token）

### A1. 用户创建 API Token（一次性，短期）

1. 打开 https://dash.cloudflare.com/ → 右上角头像 → **My Profile** → **API Tokens** → **Create Token** → **Create Custom Token**。
2. 权限只给以下三项（最小权限）：
   - Account 级：**Workers Scripts → Edit**
   - Account 级：**D1 → Edit**
   - Zone 级：**Workers Routes → Edit**（因为 toml 带 zone 路由，缺这项 deploy 会在绑路由时失败）
3. 资源范围：Account Resources 选账号 `0806197bd105462fe7f530eac54b93d8` 对应的账号；Zone Resources 选 `tiantianhuzhu.top`。
4. 有效期（TTL）：选最短的自定义区间，够部署当天用即可（建议当天过期，最长不超过 7 天）。
5. 创建后把 Token 值通过安全方式交给助手。**不要**把 Token 写进仓库、聊天记录文件或任何要提交的文件；助手只在命令环境变量里临时使用，部署完成后用户应回同一页面 **Roll back / Delete** 该 Token。

### A2. 助手侧执行序列（在 `~/workspace/orbit-game` 目录，Token 只进环境变量）

每一步失败就停在那里报告，不跳步、不重试未确认的写操作。

```bash
# 0) 验证 Token 指向正确账号（预期输出含账号 0806197bd105462fe7f530eac54b93d8）
CLOUDFLARE_API_TOKEN=<token> npx --yes wrangler@4 whoami

# 1) 部署前全库备份（预期：导出成功、文件非空；文件保存在仓库外，不进任何包）
CLOUDFLARE_API_TOKEN=<token> npx --yes wrangler@4 d1 export waimai-db --remote --output ~/orbit-backups/backup-pre-deploy-20261207.sql

# 2) 按序执行三份增量 SQL（每份预期：Executed ... success）
CLOUDFLARE_API_TOKEN=<token> npx --yes wrangler@4 d1 execute waimai-db --remote --file db/20261207_world_terrain.sql
CLOUDFLARE_API_TOKEN=<token> npx --yes wrangler@4 d1 execute waimai-db --remote --file db/20261207_world_build2.sql
CLOUDFLARE_API_TOKEN=<token> npx --yes wrangler@4 d1 execute waimai-db --remote --file db/20261207_world_yard2.sql

# 3) 发布 Worker（预期输出含新版本号 Version ID，立即记录）
CLOUDFLARE_API_TOKEN=<token> npx --yes wrangler@4 deploy
```

注意：第 2 步三份文件的首条都是 `ALTER TABLE ... ADD COLUMN`，**只能成功跑一次**；若某份报 `duplicate column name`，说明它此前已被执行过——立即停下核对，不要改文件、不要强行续跑。

### A3. 部署后核验

执行第 4 节「共同核验清单」。核验通过后，用户删除 A1 的 Token。

---

## 路线 B：用户本机部署（Windows / PowerShell）

本机 Wrangler 已登录（登录配置在本机用户目录，不要复制进任何包）。PowerShell 里命令之间用分号，不要用 `&&`。

### B1. 源码对账（先备份旧目录，再整体替换，禁止混拷）

```powershell
# 1) 把旧源码目录整目录改名备份（不要往旧目录里混拷新文件）
Rename-Item "C:\Users\曹天赐\.marvis\workspace\conv_42461520a1ef45d885f699d6b4c27ba2\output\orbit-auth" "orbit-auth-backup-20261207"

# 2) 把 ORBIT-deploy-20261207.zip 解压到原位置，解压出的目录改名回 orbit-auth
#    （解压后应能看到 wrangler.toml、src、db、docs、test 等）
```

解压后先核对：目录里有 `wrangler.toml`，且 `type wrangler.toml` 第一行是 LOCAL_AUTH 的警告注释、没有 `LOCAL_AUTH` 配置项。

### B2. 执行序列（在源码目录 `orbit-auth` 里）

```powershell
cd "C:\Users\曹天赐\.marvis\workspace\conv_42461520a1ef45d885f699d6b4c27ba2\output\orbit-auth"

# 0) 确认登录与账号（预期：账号 id 为 0806197bd105462fe7f530eac54b93d8；若提示未登录，先跑下一行）
npx --yes wrangler@4 whoami
# npx --yes wrangler@4 login

# 1) 部署前全库备份（导出到源码目录之外；本机已有的 backup-20261207.sql 是早上的旧备份，不能替代这一步）
npx --yes wrangler@4 d1 export waimai-db --remote --output C:\Temp\orbit-probe\backup-pre-deploy-20261207.sql

# 2) 按序执行三份增量 SQL（顺序不能变；每份预期 success）
npx --yes wrangler@4 d1 execute waimai-db --remote --file .\db\20261207_world_terrain.sql
npx --yes wrangler@4 d1 execute waimai-db --remote --file .\db\20261207_world_build2.sql
npx --yes wrangler@4 d1 execute waimai-db --remote --file .\db\20261207_world_yard2.sql

# 3) 发布（预期输出含新 Version ID，记下来）
npx --yes wrangler@4 deploy
```

同样：第 2 步若报 `duplicate column name`，说明该文件已执行过，立即停下，不要重复执行、不要改 SQL 文件。

### B3. 部署后核验

执行第 4 节「共同核验清单」。

---

## 4. 共同核验清单（部署后立即做）

- [ ] 记录 deploy 输出的新版本号（Version ID）与时间。
- [ ] 打开 https://tiantianhuzhu.top/ ：页面含「星轨」且源码含 `id="lifeGate"`。
- [ ] https://tiantianhuzhu.top/world 返回 200，地图能打开（游客可见）。
- [ ] `GET /api/world`（未登录）返回 `state: guest`。
- [ ] `GET /api/couple/me` 与 `GET /api/orbit-admin/users`（未登录）返回 401。
- [ ] 用错误密码登录一次：返回 401，不是 500。
- [ ] 用已有真实账号登录：老情侣的世界仍是 yard-1，住宅、家具、地形编辑、星尘与部署前一致（`home_map` 默认 `'yard-1'`，老存档零迁移）。
- [ ] 世界页能切换 2.5D 视图、素材图正常加载（不是矢量占位）。
- [ ] 抽查新情侣流程（可选，用自己可控的测试情侣）：绑定后进入的是 yard-2（24×16，有河流与双桥）。
- [ ] 任一项不符：不要继续做其他改动，直接按第 5 节回滚代码并报告现象。

## 5. 回滚方法

### 代码回滚（首选，分钟级）

把 Worker 重新发布为**本次部署前的线上版本 `a8be90e8-c874-4b05-b921-6dbf6f964c62`**：

- 控制台方式：Cloudflare Dashboard → **Workers & Pages** → `orbit-auth` → **Deployments** → 找到版本 `a8be90e8…` → **Rollback**（或 Deploy 该版本）。
- 命令方式（本机或带 Token 的环境）：`npx --yes wrangler@4 rollback`，在列表里选版本 `a8be90e8-c874-4b05-b921-6dbf6f964c62`。

注意：HANDOFF 里写的回滚版本 `c06033f7…` 是 a8be90e8 的上一版，那是旧记录；**本次部署的回滚目标是 a8be90e8**，不要选错。

### SQL 不回滚（既定原则）

三份 SQL 只新增列、表与目录/地图行，旧版 Worker 不读这些新列新表，回退代码后把它们留在库里即可，**不要 DROP、不要删行**。真需要恢复数据时，用第 1 步导出的 `backup-pre-deploy-20261207.sql` 由人工评估后处理，不要直接整库导入覆盖。

### 本机源码回退（路线 B）

把新目录改名放一边，将 `orbit-auth-backup-20261207` 改名回 `orbit-auth` 即恢复旧源码目录。

## 6. 本项目特有风险提示

1. **源码对账是最大风险**。本机旧目录大概率停留在第 17 阶段之前；若把新包文件「混拷」进旧目录，旧文件残留会造成版本错乱。必须整目录改名备份 + 整体替换（路线 B1）。部署包与仓库 HEAD 逐文件一致，已扫描确认不含凭证。
2. **19 个既有真实账号在同一库里**。三份 SQL 不动账号与会话数据，但执行前备份（A2/B2 第 1 步）不可省；本机早上那份 `C:\Temp\orbit-probe\backup-20261207.sql` 已过期于本次代码状态，不能替代新备份。
3. **老情侣 yard-1 数据靠默认值保平安**：`home_map` 默认 `'yard-1'`、新增列都有默认值，升级是情侣自愿操作（世界页家园面板，可预览/确认/回退），部署本身不会迁移任何老存档。核验清单里专门有一项抽查老世界不变。
4. **ALTER 只跑一次语义**：三份 SQL 的加列语句重复执行会报错。这不是故障信号而是防重复机制；报错即停、先核对已执行到哪一份（可查 `PRAGMA table_info(world_maps);` 等确认列是否已在）。
5. **deploy 立即生效于正式域名路由**，不是预览环境；执行 `deploy` 前确认三份 SQL 已全部成功，顺序不要反（yard2 依赖 build2/terrain 引入的结构与目录）。
6. 部署包里的 `wrangler.toml` 与当前生产路由配置一致（17.x 未改路由）；部署时不要临时增删路由，尤其不要加 `tiantianhuzhu.top/*` 或把 `/api/admin*` 交给这个 Worker。
