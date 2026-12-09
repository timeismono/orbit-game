# ORBIT 3.0 · 20.3B-02 生产部署验收报告

> **生产版本**：`9557630f-322b-4caa-9a68-d1babc887db8`（2026-12-09 10:19:47 CST，100% 流量）
> **回滚目标**：`cccf348a-1d9c-4dff-9afa-9cedfd69b83c`（20.3B）
> **本次上线内容**：20.3B-02（六项 Bug 修复）**+ 20.3B-01（拆除系统专项修复）** —— 两者在同一分支链上，本次一并上线。
> **生产核验**：**24/24 通过**　**生产 e2e**：**34/0 + 51/0 + 36/0 + 25/0 = 146 项全绿**
> **数据库**：**零 SQL 迁移**；部署前后行数完全一致（未写入任何数据）

---

## 一、部署流程实录

| 步骤 | 命令 / 结果 |
|---|---|
| 部署前确认线上版本 | `cccf348a-1d9c-4dff-9afa-9cedfd69b83c`（20.3B）= **回滚目标** |
| 工作区检查 | `git status --porcelain` 无输出（干净） |
| 重建引擎包 | `node tools/build-engine.mjs` → `dist/game.js` **881,759 B** / `dist/inspect.js` 669,873 B；重建后 `git status` **无差异**（提交产物与源码一致） |
| D1 备份 | `wrangler d1 export waimai-db --remote --output C:\Temp\orbit-backups\backup-pre-deploy-20.3b02-20261209.sql` → **6,666,497 B** |
| 部署前行数基线 | users 19 / couple_spaces 0 / couple_builds 0 / world_maps 4 / orbit3_worlds 0 / orbit3_chunks 0 / orbit3_entities 0 |
| 发布 | `wrangler deploy --message "ORBIT 3.0 stage 20.3B-02 deploy: playtest bug fixes (unique op-state source, compact landscape HUD, pick-purpose rules, three PCFShadowMap compat) + 20.3B-01 demolition fixes"` |
| 上传包 | **17,557.44 KiB / gzip 12,585.27 KiB**（20.3B 为 17,525.29 / 12,577.18，基本持平） |
| 生产版本 | **`9557630f-322b-4caa-9a68-d1babc887db8`**，2026-12-09T02:19:47Z（= 10:19:47 CST），**100% 流量** |
| 部署后行数 | 与部署前**完全一致** → **未写入任何数据**（本次为零 D1 迁移） |

---

## 二、生产核验清单（24/24 通过）

| # | 检查项 | 结果 |
|---|---|---|
| 1 | `GET /` 200 | ✅ 36,382 B，含「星轨」与 `id="lifeGate"` |
| 2 | `GET /world` 200 | ✅ 24,570 B |
| 3 | 世界页含 HUD 关键节点 | ✅ `btnDemolish` / `btnViewMode` / `crosshair` / `hudOpMode` |
| 4 | 世界页含「第 20.3B 阶段」文案 | ✅ |
| 5 | 世界页含**紧凑横屏 CSS**（`max-height:480px` 块） | ✅ 证明 20.3B-02 的 HUD 改造已上线 |
| 6 | 世界页含 `body.in-game` 全屏不滚动规则 | ✅ |
| 7 | `GET /world/engine3d.js` 200 | ✅ |
| 8 | engine3d.js 大小 == 本地 dist | ✅ **881,759 B == 881,759 B**（逐字节一致） |
| 9 | `GET /assets3d/char-boy-v2.glb` | ✅ 200，3,260,988 B（用户自制男孩模型 2.1.0） |
| 10 | `GET /assets3d/char-girl-v2.glb` | ✅ 200，3,006,852 B（用户自制女孩模型 2.1.0） |
| 11 | 归档件 `char-boy-v1.glb` | ✅ 405（不在白名单，符合预期） |
| 12 | `GET /api/world` 未登录 | ✅ 200 `state:"guest"` |
| 13 | `GET /api/couple/me` | ✅ 401 |
| 14 | `GET /api/orbit-admin/users` | ✅ 401 |
| 15 | `POST /api/auth/login` 错密码 | ✅ **401**（非 500） |
| 16 | `GET /api/orbit3/world` | ✅ **401**（zone 路由生效，未登录被拒） |
| 17 | `POST /api/orbit3/build` | ✅ **401**（同上） |
| 18 | `GET /world/inspect` | ✅ 200 |
| 19 | `GET /couple` | ✅ 200 |
| 20 | `GET /profile` | ✅ 200 |
| 21 | `GET /favicon.ico` | ✅ 404（zone 已知；页面已用 `data:` 图标） |
| 22 | CSP 含 `https://static.cloudflareinsights.com` | ✅ |
| 23 | CSP 含 `connect-src 'self' blob:` | ✅ |
| 24 | 生产库行数与部署前一致 | ✅ 未写数据 |

> 备注：核验脚本首轮把登录接口的字段名写成了 `username`（实际为 `email`），返回 400 属请求格式错误而非服务异常；改正后 401 ✅。

---

## 三、生产端到端验收（146 项全绿）

| 套件 | 结果 | 说明 |
|---|---|---|
| `test/engine3d-203b02-e2e.mjs` | **34 / 0** | 六个 bug 的复现用例全部在**生产环境**通过（详见下表） |
| `test/engine3d-build-e2e.mjs`（20.3A 回归） | **51 / 0** | 建造/拆除/路径/存档全链路 |
| `test/engine3d-203b-e2e.mjs`（20.3B 回归） | **36 / 0** | 跳跃/镜头/状态机/基岩/虚空/刷新恢复 |
| `test/engine3d-203b01-e2e.mjs`（20.3B-01 回归） | **25 / 0** | 含 100 次合法拆除循环 + 非法拆除 |

### 3.1 六个 bug 在生产环境的逐条确认

| 用户反馈 | 生产实测 | 结论 |
|---|---|---|
| 1 拆除→交互→建造→点方块报"不在拆除模式" | **B3** `mode=build, tool=place`；**B6** 放置成功 `id=6`，`err=null`，**无「不在拆除模式」** | ✅ 已修 |
| 2 右侧按钮与工具栏不同步 / 同时高亮 | **B2** `{build:false, demolish:true, interact:false, place:false, remove:true, rotate:false, tool:"remove"}`；**B4** 建造态 `{place:true, remove:false, tool:"place"}` | ✅ 已修 |
| 3 横屏工具栏与右侧按钮重叠 | **B16** 5 种视口重叠 **0 处**；**B18** 遮挡 **0 处** | ✅ 已修 |
| 4 文档可滚动（496px） | **B17** 5 种视口 `scroll == innerHeight`（375/390/430/720/844 全部相等） | ✅ 已修 |
| 5 偶发拆不掉 | **B10** 第三人称长按拆除成功、**B11** 第一人称长按拆除成功；**B12/B13/B14** 基岩/空气/超距均被拒且给出中文原因 | ✅ 已修 |
| 6 PCFSoftShadowMap 警告 | **B15** 无该警告（控制台警告 0 条） | ✅ 已修 |

### 3.2 其它生产实测数据

- **50 轮模式切换**（B8/B9）：状态异常 **0 次**，编辑数 1→1（**无误放置/误拆除**）。
- **移动端**（B19/B20/B21）：触屏点按可放置（0→6）、触屏长按可拆除（4→0）、拖动转镜头不误放不残留（edits 2→2、active=false）。
- **控制台**：全程 **0 error / 0 warning**。

### 3.3 性能（SwiftShader 软件渲染口径，非真机）

| 场景 | fps | drawCalls | 三角面 | 堆 |
|---|---|---|---|---|
| 桌面建造后 | 103 | 11 | 46,535 | 56.3 MB |
| 手机横屏 | 130 | — | 76,831 | 29.8 MB |

---

## 四、回滚方式

```powershell
cd D:\ai\orbit-game-20.3a
npx wrangler@4 rollback "cccf348a-1d9c-4dff-9afa-9cedfd69b83c"   # 回到 20.3B
# 或直接重新发布上一版代码
```
数据无需回滚：本次**零 D1 迁移**，生产库未被写入。

---

## 五、仍然遗留的事项

1. **真机验收仍未做** —— 本报告所有数字均来自 Playwright 模拟视口与软件渲染，**不能替代真实手机测试**（触屏容差 12px、手势冲突、按钮热区、真实帧率）。
2. **服务端 3D 校验仍未接客户端** —— `/api/orbit3/*` 已上线且鉴权正常（401），但客户端仍是纯本地玩法。
3. **生产 D1 的 `orbit3_*` 表为空**（三张表 0 行）—— 未建世界时端点返回 `WORLD_STORE_UNAVAILABLE`（503），不影响本地玩法。
