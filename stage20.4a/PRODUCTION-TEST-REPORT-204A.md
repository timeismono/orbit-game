# ORBIT 3.0 · 20.4A 生产部署与验收报告

> 部署日期：2026-12-09 15:18 CST（首次发布）/ 15:26 CST（鉴权顺序热修）
> 执行人：Team Lead（`lead`）
> 分支：`feature/20.4a-authoritative-world` @ `14d0eae`
> 生产版本：**`79c42172-b7cd-4c1c-aba3-3cf78d204c86`**（首次发布）→
> **`795131ee-e155-4379-83e8-61183a64b4c4`**（热修，当前 100% 流量）
> **回滚目标：`9557630f-322b-4caa-9a68-d1babc887db8`（20.3B-02）**

---

## 0. 结论速览

| 项目 | 结果 |
| --- | --- |
| 生产 D1 迁移 | **已执行** `db/20261209_orbit3_world_v2.sql`（**只执行一次**；无 DELETE/DROP） |
| 生产核验 | **19/19 通过**（含未登录鉴权前置、跨情侣越权边界、CSP、既有页面无回归） |
| 生产浏览器核验 | **7/7 通过**（游客模式 provider=local、HUD「游客试玩」、真实点击放置成功、零 console error） |
| 生产回归 e2e | **146/0 全绿**（20.3A 51 + 20.3B 36 + 20.3B-01 25 + 20.3B-02 34） |
| 生产数据写入 | **零**：部署前后 users / sessions / world_maps 行数完全一致，6 张 orbit3 表全部 0 行 |
| 发现并当场修复的生产专属问题 | 1 处（`/api/orbit3/position` 未登录返回 400 而非 401 → 已改为鉴权前置并热修重发） |

---

## 1. 部署前基线

| 项目 | 值 |
| --- | --- |
| 线上版本（部署前） | `9557630f-322b-4caa-9a68-d1babc887db8`（20.3B-02，100% 流量）= **回滚目标** |
| 工作区 | 干净，分支 `feature/20.4a-authoritative-world` @ `14d0eae` |
| 引擎包重建 | `node tools/build-engine.mjs` → **dist 无差异**（game.js 918,427 B / inspect.js 669,873 B） |
| 生产备份 | `C:\Temp\orbit-backups\backup-pre-deploy-20.4a-20261209.sql`（**6,667,400 B**） |

### 1.1 部署前行数基线

| 表 | 行数 |
| --- | --- |
| users | 19 |
| sessions | 184 |
| couple_spaces | 0 |
| couple_members | 0 |
| couple_builds | 0 |
| world_maps | 4 |
| orbit3_worlds | 0 |
| orbit3_chunks | 0 |
| orbit3_entities | 0 |

> **生产尚无任何已绑定情侣**（couple_spaces 0 行）→ 情侣共享世界的正式使用必须由真实用户建立关系，
> 生产环境**未创建任何测试情侣/测试世界**，避免把测试数据留进正式表。

---

## 2. 生产 D1 迁移

### 2.1 执行

```powershell
npx wrangler@4 d1 execute waimai-db --remote --file db/20261209_orbit3_world_v2.sql
```

执行结果：`success: true`、`changed_db: true`、`rows_written: 22`、`size_after: 7,950,336 B`。

### 2.2 迁移内容（只补不删）

- `orbit3_worlds` 补 5 列：`world_type` / `owner_user_id` / `generator_version` / `schema_version` / `status`
- 新建索引：`idx_orbit3_worlds_couple_active` / `idx_orbit3_worlds_owner_active` / `idx_orbit3_worlds_owner` / `idx_orbit3_worlds_status`
- 新建表：`orbit3_operations`（操作日志 + 幂等键）/ `orbit3_targets`（逐格 targetRevision）/
  `orbit3_demolition_sessions`（服务端拆除会话）

> ⚠ 本文件**只能执行一次**（`ALTER TABLE … ADD COLUMN` 不支持 `IF NOT EXISTS`，重复执行会报
> `duplicate column name`）。已执行完毕，**不要再跑**。

### 2.3 迁移后核验

- 表：`orbit3_worlds` / `orbit3_chunks` / `orbit3_entities` / `orbit3_operations` /
  `orbit3_targets` / `orbit3_demolition_sessions` —— **6 张齐全**
- `orbit3_worlds` 列数 12（7 原有 + 5 新增）✓
- 索引 16 个（含 4 个新增归属索引 + 2 个新表索引）✓
- 全部新表 **0 行**（迁移未写入任何数据）

---

## 3. 生产发布

### 3.1 首次发布

```powershell
npx wrangler@4 deploy --message "ORBIT 3.0 stage 20.4A deploy: server-authoritative couple world
(ownership server-derived, operationId idempotency, per-cell+per-chunk CAS,
 server-side demolition sessions, shared build rules core,
 client WorldRepository with guest-local and couple-remote providers)"
```

- 上传包 **17,689.45 KiB / gzip 12,609.60 KiB**（20.3B-02 为 17,557.44 / 12,585.27）
- Worker 启动 2 ms；绑定 `env.ROOMS`（CoupleRoom DO）+ `env.DB`（waimai-db D1）
- 版本 **`79c42172-b7cd-4c1c-aba3-3cf78d204c86`**（2026-12-09T07:18:10Z = 15:18:10 CST，100% 流量）

### 3.2 生产专属问题与热修（第一次核验发现）

**现象**：`POST /api/orbit3/position` 未登录调用返回 **400 INVALID_TARGET**，而 `/build`、
`/demolition/*` 等同类端点返回 **401 AUTH**。

**根因**：`src/orbit3-api.mjs` 的 `handleOrbit3Position()` **先解析请求体再做鉴权**（body 校验在
`requireOwnership()` 之前），与本阶段其它端点「鉴权前置」的口径不一致 → 未登录调用者能通过
400 / 401 的差异探测到校验细节。

**修法**：把 `requireOwnership()` 移到 `readBody()` **之前**，未登录一律 401，不碰请求体。

```js
// 鉴权前置：未登录一律 401，**不先碰请求体**（与 /build、/demolition/* 等端点一致）。
const own = await requireOwnership(request, env);
if (!own.ok) return own.response;
const parsed = await readBody(request);
```

**回归断言**：`test/orbit3-world.mjs` 新增 **I8b**「未登录 + 非法请求体 → 仍然 AUTH（鉴权前置）」
（断言数 115 → **116**）。

**热修发布**：

```powershell
npx wrangler@4 deploy --message "ORBIT 3.0 stage 20.4A hotfix: /api/orbit3/position now
authenticates before body parsing (401 instead of 400 for unauthenticated callers)"
```

→ 版本 **`795131ee-e155-4379-83e8-61183a64b4c4`**（100% 流量，当前生产版本）。

---

## 4. 生产核验清单（19/19 通过）

| # | 断言 | 实测 |
| --- | --- | --- |
| 1 | `GET /` 200 + 首页正常 | 200，36,382 B，含 `lifeGate` |
| 2 | `GET /world` 200 + `#netState`/`#hudOpMode`/`#crosshair` | 200，25,948 B，**`#netState` 存在**（20.4A 新增状态位） |
| 3 | `GET /world/engine3d.js` 与本地逐字节一致 | 200，**918,427 B = 本地** |
| 4 | `GET /api/orbit3/world` 未登录 401 | 401 |
| 5 | `GET /api/orbit3/world/status` 未登录 401 | 401 |
| 6 | `GET /api/orbit3/world/deltas` 未登录 401 | 401 |
| 7 | `POST /api/orbit3/build` 未登录 401 | 401 |
| 8 | `POST /api/orbit3/position` 未登录 401 | **401（热修前为 400）** |
| 9 | `POST /api/orbit3/demolition/start` 未登录 401 | 401 |
| 10 | `POST /api/orbit3/demolition/complete` 未登录 401 | 401 |
| 11 | `POST /api/orbit3/build` 夹带 `userId` 仍 401（鉴权前置） | 401 |
| 12 | `GET /couple` 200 | 200，47,579 B |
| 13 | `GET /profile` 200 | 200，54,747 B |
| 14 | `GET /world/inspect` 200 | 200，4,275 B |
| 15 | `GET /api/world` 200 | 200，1,942 B |
| 16 | `GET /api/couple/me` 401 | 401 |
| 17 | `GET /api/orbit-admin/users` 401 | 401 |
| 18 | `POST /api/auth/login` 错误密码 401 | 401 |
| 19 | CSP 含 cloudflareinsights 与 connect-src | ✓ |

---

## 5. 生产浏览器核验（游客模式，7/7 通过）

真实浏览器打开生产 `/world` → 点「进入」→ 真实鼠标点击放置：

| 断言 | 实测 |
| --- | --- |
| provider = local、isAuthoritative = false | ✓ |
| netState = `guest`、saveState = `idle` | ✓ |
| HUD `#netState` 文案 = **「游客试玩」** | ✓ |
| HUD `#hudOpMode` 存在（文案「探索」） | ✓ |
| 渲染正常 | fps 159~210 / P95 帧时 1.3~1.9 ms / 区块 4 |
| **真实点击放置成功**（世界格 0 → 6，opMode=build / tool=place / blockId=6） | ✓ |
| 生产控制台 **零 error** | ✓ |

截图：`stage20.4a/screenshots/05-production-guest.png`。

> 说明：游客存档只留在本浏览器（`LocalWorldProvider`），**不写生产 D1**。

---

## 6. 生产回归 e2e（146/0 全绿）

| 套件 | 结果 | 生产报告 |
| --- | --- | --- |
| `engine3d-build-e2e.mjs`（20.3A） | **51 / 0** | `PRODUCTION-REGRESSION-203A.md` |
| `engine3d-203b-e2e.mjs`（20.3B） | **36 / 0** | `PRODUCTION-E2E-REPORT-203B.md` |
| `engine3d-203b01-e2e.mjs`（拆除专项） | **25 / 0** | `PRODUCTION-E2E-REPORT-203B01.md` |
| `engine3d-203b02-e2e.mjs`（试玩修复） | **34 / 0** | `PRODUCTION-E2E-REPORT-203B02.md` |
| 合计 | **146 / 0** | — |

截图：`06-production-landscape-667x375.png` / `07-production-mobile-landscape.png` /
`08-production-guest-world.png`。

---

## 7. 部署后生产数据核对（零写入）

| 表 | 部署前 | 部署后 |
| --- | --- | --- |
| users | 19 | **19** |
| sessions | 184 | **184** |
| couple_spaces | 0 | **0** |
| couple_members | 0 | **0** |
| world_maps | 4 | **4** |
| orbit3_worlds | 0 | **0** |
| orbit3_chunks | 0 | **0** |
| orbit3_entities | 0 | **0** |
| orbit3_operations | 0 | **0** |
| orbit3_targets | 0 | **0** |
| orbit3_demolition_sessions | 0 | **0** |

**本次部署与迁移没有向生产库写入任何一行数据。**

---

## 8. 未能在生产验证的项（如实声明）

| # | 项目 | 原因 | 建议 |
| --- | --- | --- | --- |
| 1 | **情侣共享世界的双账号生产验收** | 生产 `couple_spaces` 0 行，**不存在任何真实情侣关系**；生产注册/登录由上游 `waimai-web.pages.dev` 代理，本仓库拿不到可用凭证，也无法在不写入测试账号的前提下建立情侣关系 | 由产品负责人用**两个真实账号**建立情侣关系后，在生产走一遍：双方进入同一世界 → 一方放置 → 另一方重新进入可见 → 拆除 → 重进可见 |
| 2 | **真实手机真机验收** | 无真机设备 | 触控热区、12 CSS px 长按容差、双指缩放与拆除手势冲突、真机帧率/内存，全部待真机 |
| 3 | **断网 / 弱网** | 生产环境不便人为制造断网 | case 18 已在测试库用「客户端主动超时 + 重试」覆盖 |
| 4 | **实时双人同屏** | 本阶段不实现（20.4B） | 明确不宣称已实现 |

> 情侣世界链路本身已在**独立预发布测试库**（`C:\Temp\orbit-state-test`，端口 8788）完成
> **24/24 条真实 HTTP + 真实浏览器**验收与 **100 + 100 + 50** 组并发压测，
> 明细见 `stage20.4a/E2E-REPORT-204A.md`。

---

## 9. 回滚方式

```powershell
# 1) Worker 回滚到 20.3B-02
npx wrangler@4 rollback 9557630f-322b-4caa-9a68-d1babc887db8

# 2) 若需回滚数据库（迁移是纯新增，可保留；如确需还原）
#    恢复备份：
#    C:\Temp\orbit-backups\backup-pre-deploy-20.4a-20261209.sql
```

迁移只新增列 / 索引 / 表，**没有删除或改写任何既有行**，因此**不回滚数据库也不会影响 20.3B-02 的功能**；
保留新表是安全的（旧代码完全不认识它们）。

---

## 10. 复现命令

```powershell
# 生产核验（19 项，只读，不写库）
node test\orbit3-prod-verify.mjs

# 生产游客模式浏览器核验（7 项）
$env:ORBIT_BASE="https://tiantianhuzhu.top"; node test\engine3d-204a-prod-guest.mjs

# 生产回归 e2e（146 项）
$env:ORBIT_BASE="https://tiantianhuzhu.top"
node test\engine3d-build-e2e.mjs
node test\engine3d-203b-e2e.mjs
node test\engine3d-203b01-e2e.mjs
node test\engine3d-203b02-e2e.mjs
```
