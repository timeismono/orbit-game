# ORBIT 3.0 · 第 20.3B 阶段 生产部署与验收报告

- 部署时间：2026-12-09 07:53 – 07:57 CST（2026-12-08T23:53Z – 23:57Z）
- 部署前线上版本（回滚目标）：`8c05f110-4622-433a-852b-0f8002f4c21f`（20.3A rev3，2026-12-08 21:53 CST，100% 流量）
- **当前线上版本（100% 流量）：`cccf348a-1d9c-4dff-9afa-9cedfd69b83c`**（2026-12-09 07:57 CST）
- 部署分支：`feature/20.3b-build-fixes`（PR #2，base `feature/20.3a-free-build`）
- 授权：用户于本次会话明确指示「部署」；此前阶段「未经授权不发布生产」的约束在本版本生效的前提下解除

## 一、部署过程（三次发布，后两次为同版本补丁）

| # | 版本 ID | 时间 (CST) | 内容 | 上传包 |
| --- | --- | --- | --- | --- |
| 1 | `7b7e6bda-1ee7-40b1-b758-380c7176abc3` | 07:53 | 20.3B 主发布：15 条规格全项落地 | 17,525.29 KiB / gzip 12,577.18 KiB |
| 2 | `217cb1ac-afd3-4c4d-a8db-a61840390aa4` | 07:55 | 世界页阶段文案 20.3A → 20.3B（此前漏改，仍显示旧阶段号） | — |
| 3 | `cccf348a-1d9c-4dff-9afa-9cedfd69b83c` | 07:57 | **补加 zone 路由 `/api/orbit3*`**（首次核验发现新端点 404，见第二节） | — |

上传包体 17,525 KiB（gzip 12,577 KiB），与 20.3A rev3 的 17,384 KiB 基本持平（新增服务端 3D 校验模块约 +141 KiB）。

### 部署前检查

| 项 | 结果 |
| --- | --- |
| 工作区 | 干净，分支 `feature/20.3b-build-fixes` @ `e32b2f4` |
| 引擎包一致性 | `node tools/build-engine.mjs` 重跑后 `src/engine3d/dist/game.js` **无差异**（862,422 B），确认线上字节与仓库一致 |
| D1 远程备份 | `C:\Temp\orbit-backups\backup-pre-deploy-20.3b-20261209.sql`（6,664,301 B） |
| 数据库迁移 | **零迁移**。生产已存在 `orbit3_worlds` / `orbit3_chunks` / `orbit3_entities` 三张表（`db/20261207_orbit3_world.sql` 此前已执行），本阶段无需执行任何 SQL |
| 生产库基线 | users 19 / couple_spaces 0 / couple_builds 0 / world_maps 4 / orbit3_worlds 0 / orbit3_chunks 0 / orbit3_entities 0 |

## 二、生产核验（29 项全通过）

| 检查项 | 结果 |
| --- | --- |
| `GET /` | 200（36,382 B），含 `id="lifeGate"`、「星轨」、`data:` 图标 |
| `GET /world` | 200（17,904 B），含 `buildPanel` / `btnBuild` / `btnDemolish` / `btnViewMode` / `crosshair` / `hudOpMode`，阶段文案「第 20.3B 阶段」 |
| `GET /world/engine3d.js` | 200，**862,422 B = 本地构建逐字节一致** |
| `GET /world/inspect` | 200 |
| `GET /assets3d/char-boy-v2.glb` | 200，3,260,988 B |
| `GET /assets3d/char-girl-v2.glb` | 200，3,006,852 B |
| `GET /assets3d/char-boy-v1.glb` | 405（归档件不在白名单，符合预期） |
| `GET /api/world`（未登录） | 200 `state: guest` |
| `GET /api/couple/me` | 401 |
| `GET /api/orbit-admin/users` | 401 |
| `POST /api/auth/login`（错密码） | 401（非 500） |
| `GET /api/orbit3/world`（未登录） | **401**（首轮为 404，见下） |
| `POST /api/orbit3/build`（未登录） | **401**（首轮为 404，见下） |
| CSP | `default-src 'self'; script-src 'self' 'unsafe-inline' https://static.cloudflareinsights.com; … connect-src 'self' blob:; …` |
| `GET /favicon.ico` | 404（zone 不经 Worker，页面已用 `data:` 图标，属已知状态） |
| `GET /couple` / `GET /profile` | 200（既有业务未受影响） |
| 生产库行数 | 部署前后完全一致（users 19 / couple_spaces 0 / couple_builds 0 / world_maps 4 / orbit3_* 0）→ **未写入任何数据** |

### 核验期发现并当场修复的两个问题

1. **`/api/orbit3/*` 在 zone 上 404**（首轮核验暴露）。zone 走的是 `wrangler.toml` 里逐条声明的 `[[routes]]`，新端点没有对应条目 → 请求落到「页面已迁移」兜底页。**修法**：`wrangler.toml` 补 `tiantianhuzhu.top/api/orbit3*` 与 `www.tiantianhuzhu.top/api/orbit3*` 两条路由并重新发布（版本 #3），复测返回 401。
2. **世界页阶段文案仍写「第 20.3A 阶段」**（20.3B 规格页面未同步）。**修法**：`src/engine3d/ui/index.mjs` 两处文案改为 20.3B 并重新发布（版本 #2）。该文件由 Worker 端 `src/index.js` 引入，走 wrangler 打包，不进入 `src/engine3d/dist/game.js`，因此引擎包字节数不变。

## 三、生产端到端验收

| 套件 | 结果 | 报告 |
| --- | --- | --- |
| 20.3B 验收套件（`test/engine3d-203b-e2e.mjs`） | **36 passed / 0 failed** | `PRODUCTION-E2E-REPORT-203B.md` |
| 20.3A 回归套件（`test/engine3d-build-e2e.mjs`） | **51 passed / 0 failed** | `PRODUCTION-REGRESSION-REPORT-203A.md` |

生产实体快照（20.3B e2e 实测）：男孩 `assetVersion 2.1.0` / `animMode clips` / `placeholder false` / `fallback false`，女孩同，猫咪 `pet-cat 2.0.0` / `animMode clips`；地图 32×16×32；`jumpPhase: land`、`jump.peakHeight` 男孩 1.336 / 女孩 1.351 / 猫 0.987。

### 性能采样（SwiftShader 软件渲染口径，真机数据待用户验收）

| 场景 | fps | frameMs | drawCalls | triangles | heapMB |
| --- | --- | --- | --- | --- | --- |
| 建造前 | 10 | 70.3 | 11 | 125,948 | 27.2 |
| 建造后 | 103 | 1.2 | 11 | 46,535 | 56.3 |
| 手机横屏 844×390 | 130 | 1.0 | 11 | 76,831 | 29.8 |

> 建造前 fps=10 为「建造后自动重建区块的一次性尖峰采样」，与 20.3A 本地基线同口径（本地基线 fps 155 / drawCalls 17 / triangles 46,559 / heap 35.6 MB）；生产为远端网络与软渲染叠加，不可与本地直接比较。真实设备帧率需用户真机验收。

## 四、视觉证据（生产实拍）

| 文件 | 内容 |
| --- | --- |
| `PRODUCTION-20.3b-final.png` | 生产环境建造完成后的画面 |
| `PRODUCTION-20.3b-house.png` | 生产环境房屋建造结果 |
| `PRODUCTION-20.3b-mobile-landscape.png` | 生产环境手机横屏（844×390） |

## 五、回滚方式

```bash
wrangler rollback 8c05f110-4622-433a-852b-0f8002f4c21f
```

或用 Cloudflare Dashboard 的 Rollback 按钮回滚到 20.3A rev3。回滚**代码**时请勿删除 `wrangler.toml` 中的 `/assets3d*` 与 `/api/orbit3*` 路由（zone 路由独立于 Worker 版本，误删会让模型与新端点落到兜底页）。
