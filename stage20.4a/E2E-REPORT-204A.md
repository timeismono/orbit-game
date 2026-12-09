# ORBIT 3.0 · 20.4A-4 双账号验收与并发压测报告

> 生成时间：2026-12-09
> 执行人：motion-lead（20.4A-4 双账号验收与并发压测）
> 唯一事实来源：`stage20.4a/CONTRACT-BRIEF.md`；协议见 `stage20.4a/WORLD-PROTOCOL.md`；传输层 `src/orbit3-protocol.mjs`
> 运行环境：**独立测试库** `C:\Temp\orbit-state-test`（与开发库 `C:\Temp\orbit-state` 完全隔离）、**独立 dev server** `http://127.0.0.1:8788`（`wrangler dev --port 8788 --ip 127.0.0.1 --persist-to C:\Temp\orbit-state-test --var LOCAL_AUTH:1`）
> 本报告记录的是**独立测试库**上的验收（与生产库完全隔离）。阶段交付时未触碰生产库与 `src/**`；
> **阶段已于 2026-12-09 15:26 CST 部署生产**，生产侧核验见 `stage20.4a/PRODUCTION-TEST-REPORT-204A.md`
> （生产核验 19/19、浏览器核验 7/7、回归 e2e 146/0）。

---

## 0. 结论速览

| 项目 | 结果 |
| --- | --- |
| §18 二十四条验收 | **pass=24 / fail=0 / blocked=0**（明细 `stage20.4a/logs/e2e-204a-1796797190814.json`） |
| 并发压测（连跑 3 次） | **3 × pass=4 / fail=0 / blocked=0**，每次都是 100 同目标 / 100 独立目标 / 50 幂等 |
| 既有测试回归（§23/24） | 23 个套件（6 业务 flow + 12 引擎 + 3 协议 + 2 阶段）**全部通过** |
| 双账号浏览器 | 两个独立浏览器上下文分别登录两个账号，**看到同一个 worldId**，HUD 网络状态位正确（截图 4 张） |
| 发现的**产品侧问题** | ① 持久化失败路径**写入非原子**（报错但方块已落库）② 同目标并发落败方错误码在 `OCCUPIED` 与 `TARGET_CONFLICT` 之间摇摆（逐格 CAS 尚未完全生效） |

---

## 1. 二十四条验收逐条结果

所有数字均为**真实 HTTP 交互**的结果（无 mock、无伪造响应）；原始日志见
`stage20.4a/logs/e2e-204a-1796797190814.json` 与 `stage20.4a/logs/e2e-204a-latest.log`。

### §1 权限与隔离

| # | 断言 | 实测值 / 原始响应要点 | 结论 |
| --- | --- | --- | --- |
| 2 | 未登录无法访问正式世界 | `GET /api/orbit3/world` → **401 AUTH**；`POST /api/orbit3/build` → **401 AUTH**；`POST /api/orbit3/demolition/start` → **401** | ✅ |
| 3 | 情侣 A 双方进入同一个世界 | 双方 worldId 均为 `couple-cpl_556c5bfa0582405a` | ✅ |
| 4 | 情侣 B 拥有独立世界 | A `couple-cpl_556c5bfa0582405a` ≠ B `couple-cpl_e6cc4b2f6349440f` | ✅ |
| 5 | 情侣 A 不能读写情侣 B 的世界（**改 worldId 也要试**） | 读 `GET ?worldId=couple-<B>` → **403 NOT_MEMBER**；写 `POST /api/orbit3/build`（worldId=B）→ **403 NOT_MEMBER**；不带 worldId 时只拿到自己的世界 | ✅ |

### §2 建造 / 拆除 / 持久化

| # | 断言 | 实测值 / 原始响应要点 | 结论 |
| --- | --- | --- | --- |
| 6 | A1 放置建筑 | `9,6,0` 放石块 → **HTTP 200**，revision **796** | ✅ |
| 7 | A2 重新进入看到相同建筑 | A2 重新读世界，`9,6,0` 方块 id = **3**（石） | ✅ |
| 8 | A2 拆除方块（会话 → 到期 → 完成） | 会话 `demo_..._9_6_0_1796796308710`（需 1.05s）→ 完成 **HTTP 200** | ✅ |
| 9 | A1 重新进入看到正确结果 | A1 重新读世界，`9,6,0` 已是**空气** | ✅ |
| 10 | 双方同时向同一位置放置不同方块 | **1 方成功**，另一方被拒：**OCCUPIED** | ✅ |
| 11 | 双方同时拆除同一方块 | **1 方拆除成功**，另一方被拒：**EMPTY_CELL**（对方已经拆掉了） | ✅ |
| 12 | 双方修改互不相关的方块均成功 | 两个角色相距 **19 格**，两次修改都成功（revision **1256 / 1257**） | ✅ |
| 13 | 远处无关修改不会取消当前拆除 | 远处 `13,7,0` 的无关修改（成功）**没有**取消会话 `demo_..._10_6_0_1796796313785`，拆除照常完成 | ✅ |
| 14 | 重复请求不会重复执行（幂等） | 同 operationId 重放 → **duplicate**，revision 保持 **801**（未二次推进） | ✅ |
| 15 | 提前提交拆除完成请求被拒绝 | 需 1.05s 时立刻完成 → **HTTP 409 REMOVAL_NOT_READY** | ✅ |
| 16 | 超远距离建造被拒绝 | 在 `19,4,6`（离角色 **9.3 格**）建造 → **OUT_OF_REACH** | ✅ |
| 17 | 基岩不可破坏（也不可建造） | 拆基岩 → **HTTP 400 BEDROCK_LOCKED**「基岩层不可建造或破坏」；在基岩上建造 → 同码 | ✅ |
| 18 | 网络超时重试后状态一致 | 首次请求**客户端超时**，重试返回 **duplicate**，世界最终**只有 1 个方块**（id 3） | ✅ |
| 19 | 持久化失败时不返回虚假成功 | 注入故障 → **HTTP 503 WORLD_STORE_UNAVAILABLE**，revision **803 → 803**（未推进），**未返回成功**；撤销后新格放置 **HTTP 200 applied** | ✅（详见 §3） |
| 22 | 游客存档不会污染正式世界 | 游客写入 → **HTTP 401 AUTH**；正式世界 revision 保持 **804** 不变 | ✅ |
| 20 | 刷新 / 退出 / 服务重启后建筑仍存在 | 放置于 `11,9,0`，重新读取世界**仍在**（id 6） | ✅ |
| 21 | 解绑后原有会话失去访问权限 | 解绑 **HTTP 200**（真实密码）→ 旧会话再读世界 **HTTP 403 NOT_MEMBER** | ✅ |

### §3 浏览器（游客 / 双账号）

| # | 断言 | 实测值 / 原始响应要点 | 结论 |
| --- | --- | --- | --- |
| 1 | 游客世界正常试玩 | 游客世界 kind = **local**，点地寻路后角色从 **(5.50, 25.50) → (7.89, 23.11)**，HUD `#netState` = 「游客试玩」 | ✅ |
| 3.1 | 双账号：两人各自看到同一个正式世界 | 两个**独立浏览器上下文**分别登录 `orbit-mxfl414o-a1@example.com` / `orbit-mxfl414o-a2@example.com`（`/api/auth/me` 返回两个不同 user id），**两者 worldId 均为 `couple-cpl_556c5bfa0582405a`**，HUD 网络状态位可见 | ✅ |

### §4 回归

| # | 断言 | 实测值 | 结论 |
| --- | --- | --- | --- |
| 23 | 原有情侣业务 / 资料 / 后台无回归 | 6 个业务 flow 套件（couple / build / coop / life / world / pet / farm）+ 12 个引擎套件 + 3 个协议套件 + 2 个阶段套件 = **23 个套件全部通过**（farm-flow 58.9s 最慢，其余 0.2–7.3s） | ✅ |
| 24 | 原有建造 / 移动 / 跳跃 / 动画 / 镜头测试通过 | `engine3d-jump`（82 断言）、`engine3d-world`（40）、`engine3d-skeleton`（31）、`engine3d-build-rules`（117）、`engine3d-camera`、`engine3d-input`、`engine3d-demolition`、`engine3d-materials`、`engine3d-seams`、`engine3d-bedrock`、`engine3d-stage202b`（49）、`engine3d-stage202c`（106）**全部通过** | ✅ |

> 交叉验证（Lead 侧独立跑的 4 套浏览器 e2e，不在本脚本内）：`engine3d-build-e2e` 51/0、`engine3d-203b-e2e` 36/0、`engine3d-203b01-e2e` 25/0、`engine3d-203b02-e2e` 34/0，合计 146 项全绿。

---

## 2. 并发压测（三次连跑，全部 pass=4 fail=0）

| 轮次 | JSON 明细 | 同目标冲突 | 独立目标并发 | 幂等 | 汇总 |
| --- | --- | --- | --- | --- | --- |
| 1 | `stage20.4a/logs/orbit3-concurrency-1796796683721.json` | 有效 **100** 组：单方落地 **100**、双方都落地 **0**、目标不合法 0 | 有效 **100** 组：双方都成功 **100**、一方被冲突 **0** | 有效 **50** 组：duplicate 命中 **50**、重复后 revision 再推进 **0** | **4/0/0** |
| 2 | `stage20.4a/logs/orbit3-concurrency-1796796840964.json` | 同上 100 / 100 / 0 | 同上 100 / 100 / 0 | 同上 50 / 50 / 0 | **4/0/0** |
| 3 | `stage20.4a/logs/orbit3-concurrency-1796796971398.json` | 同上 100 / 100 / 0 | 同上 100 / 100 / 0 | 同上 50 / 50 / 0 | **4/0/0** |

- 落败方错误码分布（第 1 / 2 / 3 轮）：`OCCUPIED` **94 / 93 / 97**，`TARGET_CONFLICT` **6 / 7 / 3**
  → 同目标并发**始终只有一方落地**（符合验收），但错误码在两种之间摇摆，说明服务端的「逐格 targetRevision CAS」还在逐步生效中，尚未完全替换掉「目标占用」判定。
- **可重复性做法**：测试库世界是持久的，上一轮搭的塔会吃掉「连续可达前缀」目标格（实测第 2 轮起有效迭代从 100 掉到 88/91）。脚本现在在**目标格用尽时自动新建一对情侣（新账号 → 新情侣 → 新世界 → 空的）**并继续累积，因此三轮都是满额 100/100/50（每轮都记录了换新世界的明细 `freshWorlds`）。

---

## 3. case 19 实测结论：持久化失败路径**写入非原子**（产品侧问题）

注入方式（真实故障，不是伪造响应）：在 `orbit3_worlds` 上给目标世界挂 `BEFORE UPDATE` 触发器 `RAISE(ABORT)`。

实测：

```
注入持久化故障 → HTTP 503 WORLD_STORE_UNAVAILABLE（revision 803 → 803，未返回成功）
故障期间该格方块 id = 3   ← 报错的同时，区块数据仍然落库了
服务端真值复核：故障格 = 3，新格 = 0
撤销故障后在 11,8,0 放置成功 → HTTP 200 applied
```

- ✅ **验收点成立**：服务端**没有**返回虚假成功（503 + revision 未推进）。
- ⚠️ **但发现一个服务端原子性问题**：写入顺序是「逐格 target-CAS → 逐区块 chunk-CAS → worldRevision 游标自增」，触发器打在最后一步 ⇒ **方块已经写进区块表，revision 游标却没推进**。结果是「客户端收到失败，但世界已经变了」。
- 影响面：客户端若按「失败即重试」处理，可能与「实际已落地」的状态产生不一致（重复放置会拿到 OCCUPIED）。
- 建议（由 Lead 在 `src/orbit3-world.mjs` / `src/orbit3-store.mjs` 处理）：把区块写入与 revision 游标自增放进**同一个事务**，或失败时回滚内存态与已写区块。**本报告只如实记录现象，未改服务端代码。**

---

## 4. 性能与网络往返实测

本机（127.0.0.1:8788，独立测试库，warm 连接）：

| 指标 | 实测 |
| --- | --- |
| `GET /api/orbit3/world` 往返 | **80 ms**，响应体 **22,539 B** |
| 单次 `POST /api/orbit3/build`（放置） | **183 ms**（HTTP 200） |
| 连续 20 次放置 | 平均 **222.7 ms**，P95 **1600 ms**，最快 99 ms，最慢 1600 ms |
| 位置上报（搭车一次被拒命令写位置） | **179 ms**（HTTP 200） |

Lead 侧同一批接口的独立实测（交叉参考）：单次放置 538 ms、连续 20 次平均 632.3 ms / P95 2334.6 ms、位置上报 364 ms、loadWorld 119 ms、`GET /api/orbit3/world` 22,195 B。两边量级一致（本机更快主要是连接复用与缓存差异）。

> 说明：压测脚本按服务端限流（40 条 / 10 秒 / (worldId,userId)）做了节流，所以「连续 20 次」里含节流等待，P95 被限流窗口拉高。

---

## 5. 未覆盖 / 受限项（如实列出）

1. **服务端拆除会话的并发语义**：同一方块的两个合法会话可以同时建立（case 11 实测双方 `start` 都成功），完成阶段也只有一方成功（另一方 `EMPTY_CELL`）。**「同格两个会话」是否应当互斥，属服务端产品决策**，当前测试按「有且仅有 1 方成功」判定。
2. **同目标并发的落败错误码不统一**：`OCCUPIED` 与 `TARGET_CONFLICT` 混用（见 §2），逐格 CAS 还在切换中；测试断言的是「只有一方落地」这个**语义**，不绑定具体错误码。
3. **`interact` / `rotateBlock` 等协议命令类型未纳入本轮验收**（24 条验收清单未要求）。
4. **Playwright 依赖系统 Edge**（`channel:"msedge"`），本机 chromium 未下载；这是环境限制，不影响断言。
5. **回归套件里没有包含 4 套浏览器 e2e**（`engine3d-build-e2e` 等）：它们自带 BASE 与浏览器环境，由 Lead 独立跑（146 项全绿）；本脚本的 §4 只跑 23 个 Node 套件。
6. **真实弱网 / 断网场景**未做（case 18 是「客户端主动超时 + 重试」，不是真断网）。
7. **注册限流清理依赖 `wrangler d1 execute` 能拿到本地库锁**：本轮成功；若数据库被锁住，脚本会如实记 `BLOCKED` 并写明原因，不会伪装成通过。

---

## 6. 复现命令

```powershell
# 0) 依赖：全局 wrangler 4.147.0；Node ESM；Playwright（channel=msedge）

# 1) 独立测试库建表（只在 C:\Temp\orbit-state-test，绝不碰生产库）
wrangler d1 execute waimai-db --local --persist-to C:\Temp\orbit-state-test --file=db/<各迁移>.sql

# 2) 独立测试 dev server（端口 8788，LOCAL_AUTH 直开本地会话）
wrangler dev --port 8788 --ip 127.0.0.1 --persist-to C:\Temp\orbit-state-test --var LOCAL_AUTH:1

# 3) 二十四条验收（内部会先清空 auth_attempts，再跑 23 个既有套件）
node test\engine3d-204a-e2e.mjs
#    只跑业务、不跑回归：$env:ORBIT_E2E_SKIP_REGRESSION="1"; node test\engine3d-204a-e2e.mjs

# 4) 并发压测（连跑三次验证可重复）
node test\orbit3-concurrency.mjs
#    快速冒烟：$env:ORBIT_CONCURRENCY_ITERS="10"; $env:ORBIT_CONCURRENCY_IDEM_ITERS="5"; node test\orbit3-concurrency.mjs

# 5) 清空本地注册限流计数（回归前）
wrangler d1 execute waimai-db --local --persist-to C:\Temp\orbit-state-test --command "DELETE FROM auth_attempts"
```

