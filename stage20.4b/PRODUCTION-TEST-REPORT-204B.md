# ORBIT 3.0 · 20.4B 生产部署与核验报告（PRODUCTION-TEST-REPORT-204B）

> 部署时间：**2026-12-11 08:3x CST**（本地时区 Asia/Shanghai）
> 新版本：**`29781bfd-b561-47c3-9edb-9abfebd09ecd`**（100% 流量）
> 上一版本 / **回滚目标**：`795131ee-e155-4379-83e8-61183a64b4c4`（20.4A）
> 上传包：**17,867.33 KiB / gzip 12,656.11 KiB**（20.4A：17,689.45 / 12,609.60 KiB，+177.88 KiB）
> 绑定：`ROOMS (CoupleRoom)` + **`WORLD_ROOMS (WorldRoom)`** + `DB (waimai-db)`
> 授权：用户明确指令「部署」后执行；**未执行任何生产 D1 迁移**。

---

## 1. 部署前基线（已固化）

| 项 | 值 |
|---|---|
| 分支 | `feature/20.4b-realtime-multiplayer` @ `352091f`（与 origin 同步，工作区干净） |
| PR | #7（base `master`，OPEN / MERGEABLE，98 文件 +30,775/−235） |
| 引擎产物 | `node tools\build-engine.mjs` 重建后 **无差异**；`src/engine3d/dist/game.js` = **1,008,526 B** |
| 生产版本 | `795131ee-e155-4379-83e8-61183a64b4c4`（20.4A） |
| 生产 D1 备份 | `C:\Temp\orbit-backups\backup-pre-deploy-20.4b-20261211.sql`（**6,850,951 B**） |
| 生产数据（部署前） | users **63** / sessions **242** / couple_spaces **2** / couple_members **4** / world_maps **4** / orbit3_worlds **4** / chunks **7** / entities **5** / operations **65** / targets **62** / demolition_sessions **45** |

> ⚠️ 与 20.4A 部署时（couple_spaces 0）不同：**生产已有真实用户与真实情侣世界数据**。
> 因此本次**没有对生产跑任何写库的 e2e / flow 套件**（不注册测试账号、不建测试情侣、不写方块），
> 只做**只读接口核验 + 游客模式浏览器核验**（游客不联网、不写服务端）。

## 2. 迁移与发布

- **20.4B 没有新增 D1 迁移**（`db/20261209_orbit3_world_v2.sql` 在 20.4A 已执行，**本次未重复执行**）。
- Durable Object 迁移 `[[migrations]] tag = "v2"` / `new_sqlite_classes = ["WorldRoom"]` 由 `wrangler deploy`
  自动应用；`tag="v1"`（CoupleRoom）原样未动，**追加式、不可回退**。
- `wrangler.toml` 生产安全检查：**不含 `LOCAL_AUTH`**（仅注释说明本机用 `--var LOCAL_AUTH:1`）。
- 发布结果：`Uploaded orbit-auth (46.31 sec)` → `Deployed orbit-auth triggers (1.96 sec)` →
  **Current Version ID: `29781bfd-b561-47c3-9edb-9abfebd09ecd`**；`deployments list` 最新 100% = 同 ID。

## 3. 静态与接口核验（只读，全部通过）

| 路径 | 结果 |
|---|---|
| `GET /` | **200**（36,382 B，含 `lifeGate`） |
| `GET /world` | **200**（27,119 B，含 **`partnerStatus`** = 20.4B 情侣状态入口） |
| `GET /world/engine3d.js` | **200**（**1,008,526 B**，`sha256=6c15ddb66047ed91f2f884f8eeed5f646bbb268595043f5d3f1ad67f5a24de4d`，**与本地 dist 逐字节一致**） |
| `GET /world/inspect` | 200（4,275 B） |
| `GET /couple` / `GET /profile` | 200（47,579 B / 54,747 B） |
| `GET /api/world`（未登录） | 200 `state: guest` |
| `GET /api/couple/me`（未登录） | **401** |
| `GET /api/orbit-admin/users`（未登录） | **401** |
| `GET /api/orbit3/world` / `/world/status` / `/world/deltas?since=0` / `/operations/*`（未登录） | **全部 401**（`{"code":"AUTH"}`） |
| CSP | `default-src 'self'; script-src 'self' 'unsafe-inline' https://static.cloudflareinsights.com; … connect-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'`（与 20.4A 一致，未被联机改造放宽） |

## 4. WebSocket 鉴权闸门（20.4B 核心新增面）

| 用例 | 结果 |
|---|---|
| `GET /api/world/ws` + `Upgrade: websocket`（无 cookie） | **401**，无 `upgrade` 响应头 → **未发生 101 切换**，DO 从未被未认证连接触及 |
| 同上 + 伪造 `wm_sid=deadbeef` | **401**（会话校验在升级之前） |
| 同上 + 携带 `?worldId=couple-cpl_x`（未登录、指定他人世界） | **401**（worldId 由服务端推导，客户端指定无效） |
| `GET /api/world/ws`（不带 Upgrade 头） | 401（不泄露房间信息） |
| `POST /api/orbit3/build`、`/position`、`/demolition/{start,complete,cancel}`（未登录） | **全部 401 `AUTH`** |

## 5. 游客模式浏览器核验（真实 Edge，生产域名，**10/10 通过**）

脚本：`test/engine3d-204b-prod-guest.mjs`（只读；游客放置只落本地内存）
截图：`stage20.4b/screenshots/09-production-guest-204b.png`

| # | 检查 | 实测 |
|---|---|---|
| 1 | provider=local（不假装服务端权威） | `provider=local` / `authoritative=false` |
| 2 | netState=guest / saveState=idle | `net=guest` / `save=idle` |
| 3 | HUD #netState | 「游客试玩」 |
| 4 | HUD #hudOpMode | 「探索」 |
| 5 | **游客模式完全不建立 WebSocket**（注入 `WebSocket` 构造器计数） | **`wsAttempts=[]`**（0 次） |
| 6 | 无联机会话对象 | `multiplayer=false` |
| 7 | 情侣状态条在游客下不显示 | `present=true / visible=false`（存在但隐藏，不占屏） |
| 8 | 渲染正常 | **fps 193 / P95 帧时 1.6 ms / chunks 4** |
| 9 | 真实鼠标点击放置（游客本地） | 格 `(6,5,25)` **0 → 6 成功**，无错误 |
| 10 | 控制台 | **零 pageerror / 零 console error** |

## 6. 生产数据完整性（部署 + 核验全程零写入）

| 表 | 部署前 | 部署后 |
|---|---|---|
| users | 63 | **63** |
| sessions | 242 | **242** |
| couple_spaces | 2 | **2** |
| couple_members | 4 | **4** |
| world_maps | 4 | **4** |
| orbit3_worlds | 4 | **4** |
| orbit3_chunks | 7 | **7** |
| orbit3_entities | 5 | **5** |
| orbit3_operations | 65 | **65** |
| orbit3_targets | 62 | **62** |
| orbit3_demolition_sessions | 45 | **45** |

**11 项计数逐项相同 → 部署与核验没有产生任何生产写入。**

## 7. 未能在仓库内完成的生产核验（如实声明）

1. **生产双账号实时联机**：需要**已绑定情侣的两个真实账号**的登录态；仓库内不持有用户凭据，
   且不允许在生产创建测试账号/情侣（会污染真实数据）→ **未做**。
   替代证据：酒店内 8790 隔离实例双客户端 70/70（`E2E-REPORT-204B.md`），以及生产侧
   「WS 未认证一律 401、游客 0 次 WebSocket」的边界核验。
2. **真机**（iOS/Android 真机帧率、后台恢复、网络切换）：未做，清单见 `MOBILE-TEST-REPORT.md` M1–M20。
3. 已知既有残留：zone 不经过 Worker，`/favicon.ico` 仍 404（页面已用 `data:` 图标，浏览器不请求）。

## 8. 回滚预案（如需）

```powershell
# 1) 回滚 Worker 到 20.4A（DO 的 v2 迁移是追加式，旧代码不引用 WorldRoom，可安全共存）
cd D:\ai\orbit-game-20.3a
npx --yes wrangler@4 rollback 795131ee-e155-4379-83e8-61183a64b4c4
# 2) 现代码/数据回滚：生产 D1 本次未迁移、未写入，无需数据回滚
#    如需极端兜底：使用 C:\Temp\orbit-backups\backup-pre-deploy-20.4b-20261211.sql（6,850,951 B）
```

## 9. 结论

**20.4B 已部署生产（`29781bfd`），静态产物一致、鉴权闸门全部成立、游客模式零联网且功能不回归、生产数据零写入。**
唯一未完成项是「生产双账号实时联机」——受限于需要真实情侣账号，已如实标注并给出隔离环境证据。
