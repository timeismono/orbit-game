# ORBIT 3.0 · 第 20.4B 阶段交付报告

> 状态：**本地/独立预发布测试环境完成，等待生产部署授权**（本阶段**未部署生产、未迁移生产数据库**）。
> 分支：`feature/20.4b-realtime-multiplayer` · 基线 `d99148b`（= 20.3A~20.4A 全链路已并入 master）
> 生产版本（回滚目标）：`795131ee-e155-4379-83e8-61183a64b4c4`（20.4A）
> 编写：2026-12-09 CST

---

## 0. 交付材料清单

| # | 材料 | 路径 | 状态 |
| --- | --- | --- | --- |
| 1 | 阶段交付报告 | `stage20.4b/REPORT-204B.md`（本文件） | ✅ |
| 2 | 架构说明 | `stage20.4b/ARCHITECTURE-204B.md` | ✅ |
| 3 | 实时网络协议 | `stage20.4b/NETWORK-PROTOCOL.md` | ✅ |
| 4 | 双人同步机制 | `stage20.4b/MULTIPLAYER-SYNC.md` | ✅ |
| 5 | 世界一致性 | `stage20.4b/WORLD-CONSISTENCY.md` | ✅ |
| 6 | 网络与性能 | `stage20.4b/NETWORK-PERFORMANCE.md` | ✅ |
| 7 | 安全报告 | `stage20.4b/SECURITY-REPORT-204B.md` | ✅ |
| 8 | 双客户端端到端验收 | `stage20.4b/E2E-REPORT-204B.md` | ⏳ 由 motion-lead 出（收尾中） |
| 9 | 移动端测试报告 | `stage20.4b/MOBILE-TEST-REPORT.md` | ✅（**明确：全为浏览器模拟，无真机**） |
| 10 | 服务器成本估算 | `stage20.4b/SERVER-COST-ESTIMATE.md` | ✅（**不承诺承载量**） |
| + | 前置核验 | `stage20.4b/PRECHECK-204A.md` | ✅ |
| + | 基线快照 | `stage20.4b/BASELINE-204B.md` | ✅ |
| + | 协作契约 | `stage20.4b/CONTRACT-BRIEF.md` | ✅ |
| + | 运行日志与截图 | `stage20.4b/logs/`、`stage20.4b/screenshots/` | ✅ |
| + | 源码交接 | 见 §11 改动文件清单 | ✅ |

---

## 1. 阶段概述

20.4A 已经把「情侣共享世界」做成了**服务端权威**：世界归属、命令校验、幂等、并发冲突、持久化都在服务端，客户端只是渲染与提交。20.4B 的目标是让**两个真实玩家**（各自账号、各自设备）进入同一个世界，**互相看见、一起建造**，并且在断线/刷新/重登后恢复正确状态。

本阶段拆成五个子阶段：

| 子阶段 | 目标 | 状态 |
| --- | --- | --- |
| 20.4B-1 | 实时房间与通信基础 | ✅ |
| 20.4B-2 | 双人角色同步 | ✅ |
| 20.4B-3 | 实时共同建造（增量 + 一致性） | ✅ |
| 20.4B-4 | 异常恢复与实体同步（共享宠物骨架） | ✅（宠物**行为**决策留 20.4C） |
| 20.4B-5 | 综合验收与性能优化 | ⏳ 收尾中 |

**核心原则没有变**：不重新开发 Three.js 引擎、不恢复 2.5D 架构、不替换正式模型、不让客户端绕过服务端权威、不把本地 NPC 冒充真实在线玩家。

---

## 2. 前置核验结论（20.4A 是否可以直接进入联网开发）

审计（`PRECHECK-204A.md`）结论：

- 20.4A 的**归属、权限、幂等、逐格/逐区块 CAS、持久化、拆除会话**全部可用且已部署生产 → **不需要补建**。
- 20.4A **明确未实现**的正是 20.4B 的任务：实时 WS/房间广播/真实双人同屏、共享宠物、玩家状态同步、服务端角色控制器、单次命令落库非原子、服务端级联拆除、客户端区块缓存 LRU、请求签名重放防护。
- 残留信任边界 6 条（角色位置仍客户端上报、生产会话兼容性仓库内无法自证、极端争用 409、落库非原子、服务端缺级联拆除、拆除会话过期行需回收）。
- 文档与实现不一致 5 项已在本阶段同步修正（`/world/deltas` 复数、`/world/status`、`/operations/<id>` 单条、迁移状态过期、`orbit3_worlds.edits` 列不存在）。

---

## 3. 房间架构：为什么新建 WorldRoom 而不是复用 CoupleRoom

`src/room.js` 的 `CoupleRoom` 其实**已经支持 WebSocket**（`WebSocketPair` + `acceptWebSocket` + `serializeAttachment` + `webSocketMessage`），但它是 **2.5D 地图房**：`MAPS` 是 16×10 的 2D 网格、状态字段是 `mapId/x/y/facing/pose/clientSeq`、`POSES` 是 `{idle,walk,run,sit,use,wave,hug,hand,photo}`、限流 25 msg/s。它**承载不了三维世界语义**（worldRevision / chunk 增量 / 三维坐标与速度 / 动画序列 / 目标版本）。

因此本阶段**新建 `src/world-room.js`（WorldRoom Durable Object）**，`src/room.js` **一个字没改**（2.5D 的 farm/coop/life 业务仍在用它）。代价是多一类 DO 实例（每世界一个），收益是三维语义干净、互不干扰。详见 `ARCHITECTURE-204B.md` §2。

房间标识与隔离：
- 房间实例 = `env.WORLD_ROOMS.idFromName(worldId)`，`worldId = couple-<coupleSpaceId>`，**由服务端按登录会话推导**；
- 客户端 URL 里带 worldId 且与推导值不符 → **403**；
- 不同情侣 → 不同 DO 实例 → 玩家位置/动画/建造事件/在线状态/宠物状态/世界存档**天然隔离**。

---

## 4. 实时协议与唯一事实来源

| 项 | 唯一来源 |
| --- | --- |
| 消息协议 | `src/engine3d/multiplayer/protocol.mjs`（版本 `orbit3-realtime/v1`，27 种消息类型） |
| 网络参数 | 同文件的 `NET_CONFIG`（**客户端与服务端共用**，`tuning.mjs` 里的副本已删） |
| WS 路径 | `/api/world/ws`（canonical） |

信封统一为 `{ protocolVersion, messageType, messageId, worldId, sessionId, sequence, worldRevision, payload }`，服务端与客户端都做**信封校验 + 负载校验**：

- 未知消息类型、非法字段、超大消息、协议不兼容、**客户端夹带身份字段**、服务端专用类型被客户端发送、超频 —— **全部明确拒绝，不静默丢弃**。

---

## 5. 连接认证与会话安全

- **鉴权在 WebSocket 升级之前**：`handleWorldRoom` 先 `currentAuth`（失败 401）→ 再查情侣关系是否 `active`（无则 403）→ 再推导 worldId → 才把请求交给 DO 升级。
- **令牌不进 URL**：浏览器同源 cookie（`wm_sid`）随握手带上，复用既有会话体系，**没有另建账号体系**。
- **同账号单连接**：新连接接管时，旧连接先收 `session.replaced` 再 `close(4001,"replaced")` → 不会出现同一账号控制两个正式角色。
- **心跳复查**：每次心跳都复查会话是否撤销/过期 + 情侣关系是否仍 `active` → 失效即发 `session.replaced` 并 `close(4003)` → **解绑能踢下线**。
- **断线恢复窗口** `sessionResumeTtlMs = 120s`：窗口内 `session.resume` → `session.resync`；超窗 → `session.replaced`(SESSION_EXPIRED) + `close(4004)`。

---

## 6. 双人角色同步

- 远端角色**复用现有 `CharacterController` + 正式 GLB + 现有 LOD**，**没有新建渲染栈**（§3 明确禁止）。
- 同步内容：世界坐标、朝向、速度、移动状态、动画状态、一次性动作事件。
- **三条禁令（客户端侧硬约束）**：远程角色不监听本地键鼠；远程角色不参与本地寻路；本地角色不等待服务器确认才响应。
- 插值：缓冲 120 ms（允许 100–180 ms），外推上限 200 ms（允许 150–250 ms），**超限即停住并归零速度** → 断线后不会无限行走。
- 频率：上行 **10–15 Hz**（实测 11.1 Hz），静止降频 **2 Hz**；**没有任何路径按 60 FPS 发全量数据**。
- 跳跃同步垂直速度与离地状态，动作按 `eventId` 去重。

---

## 7. 双人共同建造（唯一权威链路）

**没有另写一套 WebSocket 建造接口。** 客户端的 `world.command` → 服务端 `world.executeBatch`（20.4A 的同一套：幂等表 + 逐格 targetRevision CAS + 逐区块 CAS）→ 成功广播 `world.delta`，失败回 `world.operation.rejected`（带 20.4A 的中文文案）。

客户端拿到权威确认后才落地体素；未确认的修改只是预览。冲突处理（同一位置同时放、同一方块同时拆、支撑面被拆、人物占位、远处无关改动不取消当前拆除）沿用 20.4A 的规则核心，**并保留六面吸附 / 虚空禁放 / 基岩不可破坏 / 建造距离 5、拆除 4 / 拆除耗时 / 角色碰撞**。

### 7.0 集成阶段定位并修复的真实缺口：「HTTP 建造不广播给房间」

20.4A 的客户端建造走 **HTTP `POST /api/orbit3/build`**（`remote-provider.submit()`），而房间广播 `world.delta` 原本**只发生在 Durable Object 的 `world.command` 分支** —— 于是 HTTP 建造成功的变更**永远不会实时推给对方**，对方只能重新拉快照才能看到，直接违反规格 §11「双方同时修改同一个三维世界，另一方无需刷新即看到」。

修复方案（Lead 亲写，两处）：

| 位置 | 改动 |
|---|---|
| `src/world-room.js` | `fetch()` 增加内部通道分支 `POST /broadcast-delta` → `handleInternalBroadcast()`：校验 `worldId` 与房间一致（不符 403 `world-mismatch`）→ 从已接受的命令里提取**真正落地的格子**（removeBlock 的 `blockId` 记 0 = 清空语义）→ 失效位置边界缓存 → `fitCells()` 裁剪 → 广播 `world.delta`（worldRevision / cells / operationId / actorUserId / truncated），超限时额外广播 `world.resync` |
| `src/orbit3-api.mjs` | `executeBatchWithRebase()` 改为「循环内 break、循环后统一广播」，成功时调用新增的 `notifyRoomOfWorldChange()`：用 `env.WORLD_ROOMS.get(idFromName(worldId))` 向房间 DO 的内部通道 POST；**任何异常都被吞掉**（广播失败绝不把已成功的建造变成失败）；无 `WORLD_ROOMS` 绑定时安静跳过 |

安全性质：DO 的 `fetch` **没有对外路由**（`wrangler.toml` 未给 DO 配 route，外部无法直接打到 DO），该内部通道只能由 Worker 侧发起；DO 侧再校验 `worldId` 一致 → **不存在新的越权面**。拆除路径（`/api/orbit3/demolition/complete`）走同一个 `executeBatchWithRebase`，自动获得广播。

验证：新增离线回归 `test/orbit3-204b-broadcast.mjs`（**15 断言**：建造成功确实通知房间 / 无绑定仍成功 / 房间抛异常仍成功 / 跨世界广播 403 / 广播格子与全局版本正确 / 拆除广播 `blockId=0`）；双客户端真实浏览器录像 `stage20.4b/videos/204b-dual-a1.webm`、`-a2.webm`（日志 `stage20.4b/logs/204b-video-1796824971095.json`）**8/8 全绿**，其中「A2 实时看到 A1 放的方块」由 FAIL 转 PASS。

### 7.1 本阶段新增的增量契约

`GET /api/orbit3/world/deltas?since=&until=` 返回：

```jsonc
{
  "ok": true, "protocol": "orbit3-world/v1", "worldId": "...", "worldRevision": 812,
  "since": 800, "until": 812,
  "resyncRequired": false, "resyncReason": null,
  "operations": [ { "operationId": "...", "actorUserId": "...", "operationType": "placeBlock",
                    "resultingRevision": 801, "expectedTargetVersion": null, "createdAt": 0,
                    "payload": {...}, "result": {...} } ],
  "deltas": [ /* 与 operations 同内容 */ ],
  "chunks": [ { "cx": 0, "cy": 0, "cz": 0, "data": "<base64>", "revision": 3, "worldRevision": 801 } ]
}
```

**关键修正**：`orbit3_chunks.revision` 是**区块局部计数器**，不能用来判断全局新旧 → 增量的正确来源是**操作账本** `orbit3_operations.resulting_revision`。`chunks` 每项另附**全局** `worldRevision`（= 最后改动该区块的操作版本），客户端据此判断能否直接套用。

### 7.2 快照与增量的同步边界

规格 §13 要求解决「读取快照期间恰好发生建造，导致该操作既不在快照内也没收到增量」。实现：

1. `loadWorld()` 记录**锚点** `anchorRevision`；
2. 锚点之前到达的增量进**缓冲**，不提前落地；
3. 调用方写完快照后调 `commitSnapshot()`，按 `worldRevision` 升序放行 `> anchorRevision` 的增量；
4. 若账本出现缺口（`resyncRequired:true`）→ **整包重拉**。

---

## 8. 断线恢复

客户端状态机：`CONNECTING → SYNCING → ONLINE → RECONNECTING → OFFLINE / UNAUTHORIZED`。

- 重连采用**有上限的指数退避 + 随机抖动**：`min(base·2^n, 15000) + random·500`，最多 8 次；
- `session.replaced` / 401 / 1008 / 4001 / 4401 → 进入 `UNAUTHORIZED` 且**不再自动重连**（要求重新登录）；
- 重连后**重新入会**（服务端 `session.join` 幂等），并按最后确认的 `worldRevision` 补齐增量；
- 断线期间**正式世界修改被暂停**（返回 `{ok:false, code:"OFFLINE"}` 并提示「未提交」），**不会把断线前的本地存档覆盖到服务端**。

> 首次联调时暴露并已修复一个真实缺陷：`session.join` 在 socket 尚未 open 时就发出，被传输层以 `not-open` 丢弃 → 客户端永远停在 `syncing`。修复为「open 钩子 + 延迟 join + 重连后重新入会」，并新增断言覆盖。

---

## 9. 共享宠物（本阶段只做骨架，行为留 20.4C）

- entityId 强制形如 `<worldId>:pet:<playerId>`，**必须以 worldId 开头** → 跨世界的实体改不动、删不掉；
- `entity.spawn / entity.update / entity.remove` 是**服务端消息**，客户端发送即 `NOT_ALLOWED`；
- 状态字段：`ai`（当前固定 `pending-shared`）、`behaviorShared:false`、`ownerUserId`、`followTarget`、`animation`、`home`；
- 玩家进房生成宠物、玩家离线收走宠物；
- **行为决策（寻路/自主行为）未共享**，客户端 `src/engine3d/character/pet.mjs` 的本地猫 AI **明确标注未共享**；**禁止把两只本地猫标注为正式共享宠物**。

---

## 10. 界面与交互

- HUD 新增**紧凑情侣状态入口** `#partnerStatus`（单行胶囊、`pointer-events:none`），显示伙伴昵称 / 在线状态 / 是否同世界 / 距离；
- 视口 667×375、844×390、932×430 布局体检**全部 PASS，与 10 个既有 HUD 元素零重叠**；
- **没有持续遮挡画面的连接弹窗**；断线时建造/拆除给出「已暂停（未提交）」的明确反馈；
- 调试面板新增 20.4B 四行（房间/连接/会话/在线人数、WS RTT 与上下行频率、收发条数与 KB、插值缓冲/纠正误差/世界版本）。

---

## 11. 自动化验收与回归

| 套件 | 结果 |
| --- | --- |
| 单元测试（45 文件） | ✅ **2384 条断言全绿**（含 20.4B：protocol 166 / world-room 177 / net 404 / delta 142 / memory 63 / deltas 29 / broadcast 15） |
| 20.4B 协议 | ✅ `test/orbit3-204b-protocol.mjs` |
| 20.4B 房间 | ✅ `test/world-room.test.mjs` |
| 20.4B 客户端网络层 | ✅ `test/engine3d-204b-net.mjs` |
| 20.4B 增量 | ✅ `test/engine3d-204b-delta.mjs` |
| 20.4B 内存与碰撞一致性 | ✅ `test/engine3d-204b-memory.mjs` |
| 增量接口 | ✅ `test/orbit3-deltas.mjs`（29 断言） |
| 20.4B 房间广播回归 | ✅ `test/orbit3-204b-broadcast.mjs`（15 断言） |
| 双客户端录像证据 | ✅ `test/engine3d-204b-video.mjs`（8/8，产出 `stage20.4b/videos/*.webm`） |
| **双客户端 30 条验收** | ✅ **最终轮 pass=70 / fail=0 / blocked=0（共 70）**；三十条对照 **全部 pass**（[29] 的「未执行」是 harness 打印顺序缺陷，6.1 实为 26/26 套件通过，已修）—— `stage20.4b/logs/e2e-204b-1796922200049.json` |
| 并发压测 | ✅ 同目标 100 组（单方落地 100 / 双方 0）；独立目标 100 组（双方都成功 100 / 冲突 0）；50 轮断线重连；弱网四档（104/141/343/580 ms，重放 4/4 duplicate，数据未损坏） |
| ≥30 分钟持续运行 | ✅ **30 分钟 / 871 轮读世界，零异常** |
| 服务端进程重启 | ✅ 新进程读回同一世界、同一 revision |
| 既有回归 e2e（build / 203b / 203b01 / 203b02） | ✅ 146 项全绿 |
| 7 套业务 flow（build/coop/couple/farm/life/pet/world） | ✅ 全通过（**需先清 `couple-invite%` 限流额度，见 §12**） |

---

## 12. 回归环境的坑：邀请码 IP 级限流（**不是产品回归**）

`POST /api/couple/invites` 有 **IP 级限流**（`couple-invite:ip:*` 30 次/小时，`src/couple.js:208-211`）。测试库与前面的 e2e 跑批会把额度用光 → 返回 429 → 业务 flow 脚本报 `Cannot read properties of undefined (reading 'code')`（读不到 `invite.code`）。

清掉 `auth_attempts` 里的 `couple-invite%` 后 **7 套 flow 全部 PASS**。这是**测试环境隔离问题**，已要求 e2e 在建情侣前清限流并带重试（wrangler CLI 偶发 `SQLITE_BUSY`，需重试最多 5 次）。

---

## 13. 安全与成本（摘要）

详见 `SECURITY-REPORT-204B.md` 与 `SERVER-COST-ESTIMATE.md`。要点：

- 认证在 WS 升级之前；worldId 服务端推导；跨情侣访问被拒（403）；
- 消息层 8 类拒绝（未知类型/非法字段/超大/版本不兼容/服务端专用类型/夹带身份/超频/坏帧）；
- 权威建造**未被旁路**（WS 走的是 20.4A 的 `executeBatch`）；
- 玩家位置**仍是客户端上报**，服务端只做速度/连续性/边界约束 → **这是本阶段最大的残留信任边界**，如实声明；
- 不给「能撑多少情侣」的承诺，不核对官方额度。

---

## 14. 已知问题与剩余风险

1. **玩家位置仍由客户端上报**（服务端做速度/连续性/边界约束，但无法证明真实位置）。
2. **权威纠正误差实测 26.56 m —— 已修复并复测确认（归零）**：起因是服务端广播 `player.state` 缺发送者身份，客户端只能按「房里只有一个远端玩家」猜归属，把**自己**当成了伙伴。修复：服务端广播补 `playerId`/`userId`（服务端自己知道的身份，非客户端自报），客户端按 `playerId` 双向匹配远端实体（并跨前缀互认 `p_<userId>`），HUD 伙伴距离改为**每 500 ms 刷新一次**。双客户端专项实测（`test/engine3d-204b-correction.mjs`，隔离实例）：两端 `lastCorrectionError` **0**，HUD 距离随对方移动实时刷新（0 m → 5.5 m），远端实体数 = 远端玩家数 = 1（无双份实体）。
3. **共享宠物行为未共享**（`behaviorShared:false`），按规格留 20.4C。
4. **远端玩家是视觉表现体**：不跑物理、不与本地角色碰撞、**会互相穿模**；真实互推需要服务端权威碰撞。
5. **未做实时双屏推送之外的房间级广播优化**：`world.delta` 按批次整发，超限走「截断 + `resyncRequired`」而非分片。
6. **单次命令落库非原子**（target-CAS → chunk-CAS → 游标自增分三步），彻底解法是并入同一 D1 batch 事务，留 20.4B。
7. **真机未验证**（帧率/内存/触控/后台恢复），清单 M1–M20。
8. **30 分钟长时运行已实测「世界一致性零异常」（871 轮），但未采样浏览器堆内存曲线**；内存治理目前只有逻辑上限（有界集合 + LRU，`test/engine3d-204b-memory.mjs` 63 断言）。
9. **生产没有已绑定情侣**（`couple_spaces` 0 行）→ 生产环境无法做双账号验收，需要两个真实账号。
10. **生产会话兼容性无法在仓库内自证**（登录由上游 `waimai-web.pages.dev` 代理）。

---

## 15. 交接与提交

- 本阶段分阶段独立提交（20.4B-1 ~ 20.4B-5），分支 `feature/20.4b-realtime-multiplayer`；
- **未部署生产、未迁移生产数据库**；
- 等待产品负责人授权后再做生产部署（生产前置：D1 迁移脚本 `db/20261209_orbit3_world_v2.sql` 已在 20.4A 执行过且**不可重复执行**；20.4B **没有新增 D1 迁移**，DO migration `tag="v2"` 是追加式、不可回退）。

---

## 16. 20.4C 建议

1. 共享宠物行为决策上移到房间层（寻路/自主行为），`ai` 从 `pending-shared` 换成真实决策标记；
2. 服务端权威角色碰撞（解决远端玩家互相穿模）；
3. 情侣动作编排（牵手/拥抱/共同坐下）与 20.4B 预留的动作事件扩展；
4. 单次命令落库并入同一 D1 batch 事务；
5. 房间空闲休眠与成本治理；
6. 真机全量验收（移动端帧率/内存/后台恢复）。
