# 星轨空间交接说明

## 2026-12-11 第 20.4B：双人实时联网与共同建造（**已部署生产**）

- **状态**：**已上线**（2026-12-11 08:3x CST，100% 流量）。当前版本
  **`29781bfd-b561-47c3-9edb-9abfebd09ecd`**，**回滚目标 = `795131ee-e155-4379-83e8-61183a64b4c4`（20.4A）**。
  上传包 17,867.33 KiB / gzip 12,656.11 KiB。生产核验 **10/10**（含游客模式 0 次 WebSocket）、
  静态产物与本地构建**逐字节一致**、生产数据 **11 项计数零写入**；
  **未执行任何生产 D1 迁移（本阶段没有新增 D1 迁移）**；DO `migration tag = "v2"`
  （`new_sqlite_classes=["WorldRoom"]`）由 `wrangler deploy` 自动应用，**追加式、不可回退**。
  生产备份 `C:\Temp\orbit-backups\backup-pre-deploy-20.4b-20261211.sql`（6,850,951 B）。
  详见 `stage20.4b/PRODUCTION-TEST-REPORT-204B.md`。
- **分支**：`feature/20.4b-realtime-multiplayer`（自 `origin/master` @ `d99148b` 切出，
  即 20.3A~20.4A 全链路合并后的默认分支）。
- **本阶段主题**：让**真实情侣双方**（不同设备、不同浏览器、各自独立登录）
  进入同一个三维世界后，**互相看见对方的角色**、看到对方的移动/奔跑/跳跃/建造，
  并且**双方同时建造同一世界**；断线可恢复，跨情侣严格隔离。
  **不使用本地 NPC 冒充在线玩家**——游客模式仍完全不联网。
- **交付文档**（全部在 `stage20.4b/`）：
  `REPORT-204B.md`（总报告）、`ARCHITECTURE-204B.md`、`NETWORK-PROTOCOL.md`、
  `MULTIPLAYER-SYNC.md`、`WORLD-CONSISTENCY.md`、`NETWORK-PERFORMANCE.md`、
  `SECURITY-REPORT-204B.md`、`E2E-REPORT-204B.md`、`MOBILE-TEST-REPORT.md`、
  `SERVER-COST-ESTIMATE.md`，另有 `CONTRACT-BRIEF.md`、`PRECHECK-204A.md`、`BASELINE-204B.md`。
- **新增源码**：
  - `src/engine3d/multiplayer/protocol.mjs`（**唯一协议来源**，734 行）：协议版本
    `orbit3-realtime/v1`、27 种消息类型、统一信封与逐消息负载校验、反伪造字段白名单、
    `NET_CONFIG`（**网络参数唯一来源**）、`NET_CODES` 全中文文案。服务端与客户端**共同 import**。
  - `src/world-room.js`（`WorldRoom` Durable Object + `handleWorldRoom`）：
    **鉴权在 WebSocket 升级之前**（`currentAuth` → 情侣关系 active → **worldId 由服务端推导**
    `couple-<coupleSpaceId>`）→ 才把请求交给 DO 升级；同账号新连接接管旧连接
    （旧连接先收 `session.replaced` 再 `close(4001)`）；心跳每次复查会话有效性与情侣关系
    （失效即 `close(4003)`，**解绑能踢下线**）。
  - `src/engine3d/multiplayer/net-client.mjs`（连接状态机 / 有上限指数退避 + 随机抖动 /
    心跳测 RTT / 超大消息本地拒绝 / 非法帧明确拒绝）、`remote-player.mjs`
    （**丢弃过期乱序状态**、插值 120ms、外推上限 200ms、权威纠正、动画状态同步、
    **断线后不会无限行走**）、`index.mjs`（`MultiplayerSession`：连接 / join / 远端玩家表 /
    12Hz 上行、静止降频 2Hz）。
  - `src/engine3d/character/pet.mjs`（共享宠物唯一实体与权威状态同步骨架）。
- **关键设计**：
  1. **不复用 2.5D 的 `CoupleRoom`，新建三维 `WorldRoom`**：旧房间只有
     `mapId/x/y/facing/pose` 的 2D 网格语义，承载不了 worldRevision / 区块增量 / 三维速度与动画序列；
     且 2.5D farm/coop/life 业务仍在依赖它 → **新建、互不影响**（理由与对照见 ARCHITECTURE-204B）。
  2. **权威建造链路唯一**：实时通道上的 `world.command` 直接调用 20.4A 的
     `world.executeBatch`（幂等 + 逐格 `targetRevision` CAS + 逐区块 CAS），
     **没有另写一套绕过校验的 WS 建造接口**；成功后广播 `world.delta`，失败回
     `world.operation.rejected`（20.4A 的中文原因）。
     **HTTP 建造（`POST /api/orbit3/build`）走同一个 `executeBatch`**，成功后由 Worker 侧
     通知房间 DO 内部通道 `POST /broadcast-delta` 广播增量 → 对方**无需刷新即看到**。
  3. **两类消息两种可靠性**：世界修改走**可靠广播 + 增量版本**；人物状态走**高频、不逐帧写 D1**
     （内存广播 + 5 s 节流落一次 `orbit3_entities`）。
  4. **增量口径修正**：`orbit3_chunks.revision` 是**区块局部计数器**，判全局新旧必须用操作账本
     `orbit3_operations.resulting_revision`；`GET /api/orbit3/world/deltas` 返回
     `{operations, deltas(别名), chunks, resyncRequired, resyncReason, since, until}`，
     **账本缺口 → `resyncRequired` → 整包重拉**（不猜、不跳过）。
  5. **快照锚点**：快照落地前的增量进**缓冲**、不提前落地；快照写完后 `commitSnapshot()`
     按 worldRevision 升序放行 → 杜绝「读快照期间恰好发生建造」造成的永久不一致。
  6. **会话安全**：令牌**不进 URL**（浏览器同源 cookie 随 WS 握手带上）；一个账号在一个世界内
     只控制一个逻辑玩家实体；解绑 / 会话失效即踢下线。
- **本阶段修掉的缺陷**：
  - `player.state` 广播**不带发送者身份** → 客户端只能靠「房里只有一个远端玩家」猜归属 →
    实测把**自己**当伙伴、对方距离显示 0 m、纠正误差 26.56 m。→ 服务端补**自己知道的**
    `playerId`/`userId`，客户端按 playerId 定位远端实体。
  - `session.connect(); session.join();` 在 socket 尚未 open 时 **join 被丢弃**
    → 房间永远停在 `syncing`、HUD 一直「正在连接…」。→ join 改为**排队 + onOpen 补发**，
    **每次重连都重新 join**。
  - `test/support/fake-d1.mjs` 的 SQL 条件求值**不认识 `<` / `<=` / `!=` / `IS NULL`**
    → 末行兜底 `return true` 让条件恒成立 → `maybePruneOperations` 的
    `DELETE ... created_at < ?` **把整张操作账本删光**（D1 账本那一路的幂等其实从未被验证）。
    → 已补齐全部运算符。
  - 4 个业务 flow（farm/life/pet/world）的"失败"实为 `POST /api/couple/invites` 的
    **IP 级限流（30 次/小时）**被打满导致 429 → 清限流额度后 **7 个 flow 全部 PASS**。
  - **「HTTP 建造不广播给房间」的真实架构缺口**：客户端建造走 HTTP `POST /api/orbit3/build`，
    而房间广播 `world.delta` 原本**只在 DO 的 `world.command` 分支**发生 → 对方永远看不到
    实时方块变化（违反规格 §11「实时共同建造」）。→ 已修：HTTP 成功后由 Worker 侧
    `notifyRoomOfWorldChange()` 通知房间 DO 的**内部通道** `POST /broadcast-delta`
    （DO 无对外路由 + 校验 worldId 一致；**广播失败绝不影响已成功的建造**）。
    离线回归 `test/orbit3-204b-broadcast.mjs`（15 断言）；双客户端真实浏览器录像
    `stage20.4b/videos/204b-dual-a1.webm` / `-a2.webm` **8/8 全绿**。
  - **HUD 伙伴距离停在旧值**：`_publishPartnerState()` 只在远端实体增删与网络状态变化时调用
    → 距离永远是建档那一刻的快照。→ 改为每 500 ms 节流刷新（离线/游客不空转）。
  - **重复远端实体**：远端实体曾按 `userId` 与 `playerId` 各建一份 → 客户端按 playerId
    双向匹配并跨前缀互认（`p_<userId>`），复用同一实体。
- **验收（最终轮 2026-12-11 01:06 CST，8790 隔离实例）**：
  - **双客户端 e2e `test/engine3d-204b-e2e.mjs`：pass=70 / fail=0 / blocked=0（共 70）**；
    规格 §20 三十条对照**全部通过**（明细 `stage20.4b/logs/e2e-204b-1796922200049.json`）。
  - 并发：同目标 **100 组**（单方落地 100 / 双方都落地 0）；独立目标 **100 组**（双方都成功 100 / 冲突 0）；
    **50 轮**断线重连；弱网四档实测 RTT **104 / 141 / 343 / 580 ms**（重放 4/4 duplicate，数据未损坏）。
  - **≥30 分钟持续运行：30 分钟 / 871 轮读世界，零异常**；服务端进程重启后读回同一世界同一 revision。
  - 回归：**26 个套件全部通过**（7 业务 flow + 12 引擎/协议单测 + 4 套回归 e2e **146 项**）。
  - 单元测试 **45 文件 2384 条断言**；双客户端录像 **8/8**（`stage20.4b/videos/`）。
- **性能**（本地软渲染、双浏览器同机分摊 CPU）：A1 fps 69 / **P95 帧时 1.7 ms** /
  drawCalls 6 / 三角面 40,606 / 堆 32.5 MB；A2 fps 69 / P95 1.7 ms / drawCalls 13 /
  三角面 112,862；**WS RTT 15–18 ms**；上行 **11.1 Hz（静止 2 Hz）**、下行 9–12 Hz；
  插值缓冲 1–2 帧。对照 20.4A 单客户端 P95 1.9 ms → **帧时未劣化**。
- **残留信任边界（如实声明）**：玩家位置仍是**客户端上报**（服务端按速度/连续性做反传送约束，
  但不是可信证据）；生产登录走上游代理，**仓库内无法自证生产会话兼容性**；
  极端争用仍可能 409；共享猫**行为决策（AI）尚未共享**（仅唯一实体 + 权威状态同步骨架）；
  **真机验收未做**（MOBILE-TEST-REPORT 列 M1–M20 待测清单），全部为浏览器模拟。

## 2026-12-09 第 20.4A：服务端权威世界与情侣共享世界（**已部署生产**）

- **状态**：**已上线**。当前版本
  `795131ee-e155-4379-83e8-61183a64b4c4`（2026-12-09 15:26 CST，100% 流量），
  **回滚目标 = `9557630f-322b-4caa-9a68-d1babc887db8`（20.3B-02）**。
  上传包 17,689.45 KiB / gzip 12,609.60 KiB。
- **生产 D1 已执行迁移** `db/20261209_orbit3_world_v2.sql`（**只执行一次**，纯新增列 / 索引 / 表，
  无 DELETE / DROP，不改写既有行）：`orbit3_worlds` 7 列 → **12 列**，
  新增 `orbit3_operations` / `orbit3_targets` / `orbit3_demolition_sessions`。
  备份 `C:\Temp\orbit-backups\backup-pre-deploy-20.4a-20261209.sql`（6,667,400 B）。
  **部署与迁移未向生产库写入任何一行数据**（users 19 / sessions 184 / world_maps 4 前后一致，
  6 张 orbit3 表全部 0 行）。
- **生产验收**：核验 **19/19**、浏览器（游客模式）**7/7**、回归 e2e **146/0**
  （20.3A 51 + 20.3B 36 + 20.3B-01 25 + 20.3B-02 34）。
  部署实录见 `stage20.4a/PRODUCTION-TEST-REPORT-204A.md`。
  核验期发现并当场修复 1 处生产专属缺陷：`/api/orbit3/position` 未登录曾返回 400
  （body 校验先于鉴权）→ 改为**鉴权前置返回 401**（补回归断言 I8b，断言数 115 → 116）并热修重发。
- **分支**：`feature/20.4a-authoritative-world`（自 `feature/20.3b02-playtest-fixes` @ `281c7e1` 切出）。
  **PR #1~#5 已全部合并**（2026-12-09 16:25 CST，按级联反序 #5→#4→#3→#2→#1 合并，
  使每一层基线分支都拿到完整链路），随后 `orbit-3.0` 已并入默认分支 `master`。
- **本阶段主题**：把「本地单人三维世界」升级为**服务端权威、可持久化、双方共享**的情侣世界；
  并修掉审计发现的越权洞、并发覆盖与幂等缺口。
- **交付文档**（全部在 `stage20.4a/`）：
  `REPORT-204A.md`（总报告）、`ARCHITECTURE-204A.md`、`WORLD-SCHEMA.md`、`WORLD-PROTOCOL.md`、
  `MIGRATION-PLAN-204A.md`、`SECURITY-REPORT-204A.md`、`E2E-REPORT-204A.md`、
  `PERFORMANCE-REPORT-204A.md`、`CONTRACT-BRIEF.md`、`BASELINE-204A.md`。
- **新增源码**：
  - `src/orbit3-protocol.mjs`（**传输层契约**，客户端与服务端共同 import）：WorldCommand 形状、
    反伪造字段、错误码全集、中文文案、批次上限（64 条 / 64 KB）。
  - `src/orbit3-rules-core.mjs`（**共享建造规则核心**，~820 行纯逻辑）：客户端
    `building/rules.mjs`（734 → 179 行薄封装）与服务端 `orbit3-rules.mjs` 共用同一套判定。
  - `src/orbit3-world.mjs`（世界归属、生命周期、幂等、并发 CAS、拆除会话、限流）。
  - `src/engine3d/world/{world-repository,local-provider,remote-provider}.mjs`
    （统一数据访问边界；游客走本地、情侣走服务端，**共用同一套引擎**）。
  - `db/20261209_orbit3_world_v2.sql`（迁移：orbit3_worlds 补 5 列 + 4 索引，
    新增 orbit3_operations / orbit3_targets / orbit3_demolition_sessions）。
- **关键设计**：
  1. **归属一律服务端推导**：worldId = `couple-<coupleSpaceId>`，客户端传入的 `userId`/`coupleId`
     一律 UNTRUSTED；跨情侣访问 → 403 NOT_MEMBER（实测）。
  2. **先提交、后落地**：客户端只显示"正在提交"的预览，**收到权威确认**才写入本地世界；
     服务端拒绝 → 撤销预览 + 显示真实中文原因；断网不伪装成已保存。
  3. **两级 CAS**：逐格 `targetRevision`（`orbit3_targets`）+ 逐区块 `revision`；
     `worldRevision` 退化为全局单调游标 → **远处无关方块变化不会取消当前合法的拆除/放置**。
  4. **服务端长按拆除**：`/demolition/start` 发有限期会话 + 按方块类型的 `requiredSeconds`
     （服务器时钟，不信客户端耗时）→ `/demolition/complete` 复检 → 才正式拆除。
  5. **幂等**：`operationId` 世界内唯一；重复提交返回既有结果不重复执行；同 id 不同内容 → 拒绝。
- **修掉的审计漏洞**：
  - `orbit3-api.mjs` 原 `if (world.coupleId && world.coupleId !== coupleId) return NOT_MEMBER;`
    在 `couple_id` 为 NULL 时短路跳过校验 → **任意情侣可读写任何无主世界**（worldId 由客户端指定）。
  - `ensureOrbit3World` 的 `ON CONFLICT ... DO UPDATE SET couple_id=COALESCE(...)` → **世界归属可被改写
    （实测发生"情侣B 劫持情侣A 的世界"）**；现改为 `ON CONFLICT(id) DO NOTHING` + 回读校验归属。
  - 未登录 `POST /api/orbit3/build` 曾返回 400（请求体校验先于鉴权）→ 现**鉴权前置，返回 401**；
    同口径的 `/api/orbit3/position` 在**生产核验时**才发现也是先解析请求体 → 已一并改为鉴权前置。
  - 请求体顶层从不经过反伪造校验 → 现顶层与每条命令**都过 `validateBatchEnvelope`**。
- **性能**（本地软渲染口径，见 `PERFORMANCE-REPORT-204A.md`）：情侣模式 fps 190 / drawCalls 11 /
  三角面 76,770 / 区块 4 / 堆 48.2 MB；P95 帧时 1.9 ms；放置往返平均 632 ms；
  `GET /api/orbit3/world` 载荷 22,195 B；**无每帧写 D1**（位置上报 2 s 一次）。
- **验收数字**（本地 / 独立测试库 8788）：
  - **单元测试 22 个文件 1723 条断言全绿**（新增：orbit3-world 116、orbit3-rules 125、
    orbit3-rules-parity 121、orbit3-protocol 87、engine3d-204a-provider 72）。
  - **双账号验收 24 条**（`test/engine3d-204a-e2e.mjs`，真实 HTTP + 真实浏览器）：
    未登录 401、跨情侣读/写 403、双方同世界、双方独立世界、A1 放置 → A2 重新进入可见 →
    A2 拆除 → A1 重新进入可见、同格并发只有一方落地、无关目标并发双方都成功、
    远处无关修改不取消当前拆除、重复请求不重复执行、提前提交拆除被拒、超距被拒、
    基岩不可破坏、超时重试状态一致、持久化失败不返回虚假成功、解绑后失去访问权限、
    游客存档不污染正式世界、服务重启后建筑仍在。
  - **并发压测**：同目标冲突 100 组有效迭代（恰好一方落地 100/100，双方都落地 0）；
    独立目标并发 100 组（双方都成功 100/100）；幂等 50 组（duplicate 50/50）。
  - **回归**：20.3A 51/0、20.3B 36/0、20.3B-01 25/0、20.3B-02 34/0；
    业务 flow 套件（build/couple/life/world/pet/farm）在测试库全部通过
    —— 其中 `test/farm-flow.mjs` 长期失败（ECONNRESET）本阶段已修复测试基建。
- **残留信任边界（必须如实告知）**：
  1. 角色位置仍由客户端上报，服务端只做速度 / 连续性 / 越界校验，**没有服务端移动模拟**；
  2. 生产登录由上游 `waimai-web.pages.dev` 代理，**"生产会话能否被 Worker 校验"在仓库内无法自证**；
     生产 `couple_spaces` 现为 0 行（无任何真实情侣关系），**本次部署未创建任何生产测试数据** →
     情侣世界的**生产双账号验收尚未执行**，需产品负责人用两个真实账号补做；
  3. 极端争用下逐区块 CAS 重试 5 次仍可能 409；
  4. **未做真机验收**（触控 / 帧率 / 内存无真机结论），全部为 Playwright 模拟。
- **下一步**：本阶段**已部署生产**，停在「已上线 + 待真实账号补测」状态。
  待办：① 用两个真实账号在生产跑一次双账号验收（双方同世界 → 一方放置 → 另一方重进可见 →
  拆除 → 重进可见）；② **PR #1~#5 已全部合并、`master` 已同步**（本条已完成）；
  ③ 生产迁移 `db/20261209_orbit3_world_v2.sql` **已经执行过，不要再跑**。

## 2026-12-09 第 20.3B-02：【独立试玩】六项 Bug 修复（**已部署生产**，先读这一节）

- **生产状态**：**已上线**。当前版本
  `9557630f-322b-4caa-9a68-d1babc887db8`（2026-12-09 10:19:47 CST，100% 流量），
  **回滚目标 = `cccf348a-1d9c-4dff-9afa-9cedfd69b83c`（20.3B）**。
  本次**一并上线 20.3B-01**（拆除系统专项修复，同一分支链）。上传包 17,557.44 KiB / gzip 12,585.27 KiB；
  **零 D1 迁移**，部署前后生产库行数完全一致（未写数据）；备份
  `C:\Temp\orbit-backups\backup-pre-deploy-20.3b02-20261209.sql`。
- **生产验收**：**生产核验 24/24**（engine3d.js 881,759 B 与本地逐字节一致）；
  **生产 e2e 34/0 + 51/0 + 36/0 + 25/0 = 146 项全绿**；六个 bug 在生产逐条确认通过。
  部署实录见 `stage20.3b-02/PRODUCTION-TEST-REPORT.md`。

- **本阶段主题**：在生产环境游客测试世界独立试玩发现的六个可复现问题，全部定位到源码根因并修复。
- **六个根因（详见 `stage20.3b-02/REPORT-203B02.md` 第二节）**：
  1. **模式与工具是两份状态**（`engine.modes.mode` 与 `build.tool` 各写各的）→
     「拆除→交互→建造→点方块」时模式已被改写而工具仍是 `remove` → 状态分叉，报"不在拆除模式"。
  2. **UI 自行维护高亮**：引擎先发 `op-state`(tool=remove) 再发 `op-mode`(mode=demolish)，
     `op-mode` 把工具栏高亮改回"放置" → 建造与拆除同时高亮、右侧按钮与工具栏不同步。
  3. **紧凑横屏布局冲突**：`#hotbar`/`#buildPanel` 居中 + 右侧四键横排 276px → 844×390 下互相遮挡
     （390×844 实测 `#hudActions×#joyBase` 重叠 **3168 px²**）。
  4. **落落页隐藏后仍占文档流**（`#landing` 的 `display:flex` 盖过 UA 的 `[hidden]{display:none}`）
     → 390px 高视口 document 实际 496px，触屏拖动连带滚动。
  5. **拾取口径分叉**：`pickBuildTarget` 固定 `hitLiquid:true` → 水面永远先被命中，
     水后的方块点不到 → "偶发拆不掉"；且口径写在三个调用点，规则层管不住。
  6. **three r186+ 移除 `PCFSoftShadowMap` 常量** → 首次阴影渲染打印兼容性警告。
- **主要修复**：
  1. **唯一操作状态源**：新增 `op-state` 事件 + `engine._applyOperation({mode,tool,reason})` 唯一写入口
     + `_normalizeToolForMode()`（demolish→remove；build 且 tool=remove→place）；
     `setBuildMode/toggleBuildMode/setBuildTool/setBuildBlock/rotateBuild` 全部改走该入口。
  2. **HUD 只读状态**：`hud.setOperationState()` 统一驱动高亮；`setOpMode()` 只改徽标与右侧动作按钮；
     快捷栏点击不再自行 toggle / 自行进建造模式。
  3. **紧凑横屏 HUD**：≤480px 高时右侧四键改竖排（视觉自下而上），快捷栏与建造面板锚定在
     摇杆与操作键之间的空白带；`body.in-game` 全屏不滚动；补全竖屏媒体查询（置于紧凑横屏块之后，
     修掉"前部竖屏块被后部基础规则覆盖"的隐性缺陷）。
  4. **拾取用途下沉规则层**：`PICK_PURPOSE` + `hitLiquidForPurpose()` —— **REMOVE 用途强制不把水当命中面**，
     调用方绕不过；三处调用统一传 `tool`。
  5. **输入层订阅操作模式**：模式切换即结束长按（`mode-exit` / `modal-open`）并**作废手势**，
     抬手不再发"迟到的拆除请求"；第一/三人称统一走 `_aimNdc()`。
  6. **渲染兼容**：`THREE.PCFSoftShadowMap` → `THREE.PCFShadowMap`（three 官方回退目标，视觉等价）。
- **验收**：单元测试 18 个文件 **1301 条断言全绿**；e2e 新套件 `test/engine3d-203b02-e2e.mjs` **34/0**
  （50 轮模式切换、5 种视口布局、第一·三人称放置拆除、移动端点按/长按/拖动）；
  回归 `engine3d-build-e2e` **51/0**、`engine3d-203b-e2e` **36/0**、`engine3d-203b01-e2e` **25/0**、
  `engine3d-203b-shots` **9/0**。报告见 `stage20.3b-02/REPORT-203B02.md`。
- **状态**：**已部署生产**（见上）。分支 `feature/20.3b02-playtest-fixes`，
  基于 `feature/20.3b01-demolition-fix`。
- **未改动**：距离限制（放置 5 / 拆除 4 / 交互 2）、基岩保护、碰撞与视线判定**原样保留**；
  存档格式仍 `orbit3d-world/v1`，**无新增 D1 迁移**。
- **遗留**：**未做真机测试**（全部为模拟视口 + 合成 PointerEvent）；服务端 3D 校验端点仍未接客户端。

## 2026-12-09 第 20.3B-01：方块拆除系统专项修复（**未部署生产**，先读这一节）

- **本阶段主题**：玩家反馈「方块有时能拆、有时不能拆」→ 直接查源码、复现、修复、回归。
  15 条排查项已逐条核对，核心根因是**视线判定自身的假阳性**：
  遮挡射线从**角色脚底**出发，角色站在 1 格台阶/方块上时射线钻进**自己脚下的支撑块**
  → 身边所有地面方块被判 `OCCLUDED`「目标被挡住了」→ **长按拆除永远点不动**。
- **主要修复**：
  1. `isOccluded()` 改为**眼高起点**（+1.55）+ **忽略角色同一竖直列** + 视线终点取目标格内最近可见点
     + 射线起始格不参与命中；客户端 `building/rules.mjs` 与服务端 `src/orbit3-rules.mjs` **逐行同算法**
     （另有 5 场景跨实现一致性哨兵测试）。
  2. **拆除目标锁定**：长按即锁定 `{cell, blockId, revision}`，`tick()` 内**不做任何射线检测**；
     新增取消理由 `camera-move` / `pinch` / `modal-open` / `target-modified` / `lost-sight` / `mode-blocked`。
  3. **进度 100% 后只提交一次**：`session.removeLocked({cell, expectedBlockId})`（跳过距离/视线复算，
     但校验 id 一致、不可破坏硬拒）—— 修掉「进度满了却拆不掉」。
  4. **移动端手势冲突**：长按容差 12px 与拖动阈值 10px **解耦**；鼠标右键永远转镜头
     （此前右键被误判双指）；输入层尊重引擎返回值，不误杀别人的长按。
  5. **幽灵来源不是方块而是装饰**：草/树不检查支撑块且编辑后不重建 → 挖掉支撑块后悬空；
     已按 world 数据过滤 + 编辑后按需重建（方块网格与碰撞本就同源，无隐形碰撞）。
  6. **失败必有提示**：距离太远 / 被遮挡 / 不可破坏 / 交互模式 / 世界同步中 / 目标已被改动。
  7. **开发调试面板**：`src/engine3d/engine/demolition-debug.mjs`，**仅 `?debug=1` 挂载**，
     生产默认不存在（e2e 有断言）。
- **验收**：单元测试 16 个文件 **1014 条断言全绿**；
  e2e 新套件 `test/engine3d-203b01-e2e.mjs` **25/0**（含 **100 次合法拆除重复测试**）；
  回归 `engine3d-build-e2e` **51/0**、`engine3d-203b-e2e` **36/0**。
  报告见 `stage20.3b-01/REPORT-203B01.md` 与 `stage20.3b-01/E2E-REPORT-203B01.md`。
- **状态**：**已部署生产** —— 与 20.3B-02 同一次发布上线（版本 `9557630f-322b-4caa-9a68-d1babc887db8`）。
  分支 `feature/20.3b01-demolition-fix`，基于 `feature/20.3b-build-fixes`。
- **遗留**：服务端 3D 校验端点仍未接客户端；拆除掉落尚未进背包；真机触屏容差待实机校准。

## 2026-12-09 第 20.3B：建造系统修复与操作体验重构，**已部署生产**（先读这一节）

- **本阶段主题**：15 条规格全项落地 —— 跳跃五相位、镜头与建造解耦、统一距离限制、
  六面依附放置、拆除进度系统、放置框生命周期、操作状态机、自动跳优化、
  第一/第三人称切换、不可破坏基岩层 + 虚空保护、服务端 3D 权威校验地基。
- **生产状态**：**已上线**。当前版本
  `cccf348a-1d9c-4dff-9afa-9cedfd69b83c`（2026-12-09 07:57 CST，100% 流量），
  **回滚目标 = `8c05f110-4622-433a-852b-0f8002f4c21f`（20.3A rev3）**。
- **验收结果**：本地单测 **769 条断言全绿**；本地 e2e 36/0 + 51/0；
  **生产核验 29/29**；**生产 e2e 36/0 + 51/0**；生产库部署前后行数一致（未写数据）。
  报告见 `stage20.3b/REPORT-203B.md` 与 `stage20.3b/PRODUCTION-TEST-REPORT.md`。
- **部署要点**：
  - 上传包 17,525 KiB（gzip 12,577 KiB），与 20.3A rev3 的 17,384 KiB 基本持平。
  - **零 D1 迁移**：生产已存在 `orbit3_worlds` / `orbit3_chunks` / `orbit3_entities`，
    本阶段不需要执行任何 SQL；部署前备份
    `C:\Temp\orbit-backups\backup-pre-deploy-20.3b-20261209.sql`。
  - **zone 路由补加**：`wrangler.toml` 新增 `tiantianhuzhu.top/api/orbit3*` 与
    `www.tiantianhuzhu.top/api/orbit3*`（首次核验发现新端点 404 而非 401）。
    **回滚代码时勿删这两条与 `/assets3d*`**（zone 路由独立于 Worker 版本）。
  - 世界页阶段文案已由 20.3A 改为 **20.3B**（`src/engine3d/ui/index.mjs`，
    该文件走 Worker 打包，不进入 `src/engine3d/dist/game.js`）。
- **已知限制（未做真机验收）**：所有性能数字为 SwiftShader 软渲染口径；
  触屏仅模拟 PointerEvent；服务端 3D 校验端点**尚未接客户端**，
  客户端仍是纯本地 + localStorage。

## 2026-12-08 第 20.3A rev3：用户自制角色模型复核上线 + 打包瘦身（先读这一节）

- **来源复核**：用户再次提供男孩/女孩模型原件
  （`D:\CloudMusic\桌面\游戏资产\新男孩人物\20261208134800_52831831.glb`
  7,258,300 B、`新女孩人物\20261208133851_7488692e.glb` 6,614,992 B）。
  SHA-256 与仓库 2.1.0 源**逐字节一致**（男孩 `283527557027bfa4…`、
  女孩 `3287f2e80ab95821…`）→ 结论：生产/仓库在用的
  `char-boy-v2.glb` / `char-girl-v2.glb` 就是这组模型，
  **不做替换**，只补来源复核与打包瘦身。
- **独立复核**：GLB 结构测绘（单 skin / 17 joints / 5 片段
  Idle·Jump·Run·Walk·Wave / 48,166 与 48,366 面 / 脚底原点 /
  3 张 2048 JPEG）+ Blender Workbench 渲染比对（贴图方向与比例
  正确、无破面）。另用 `tools/model-build/`（本次补录，20.2C 的
  Blender 脚本曾随工作区丢失）独立重建一版 `char-*-v3.glb`
  （Blender 归一化 → kdtree 最近邻权重搬运 → Decimate LOD →
  贴图分档），与在用资产网格/骨架/动画/贴图等价（权重搬运误差
  休息姿态 mean 11.7–12.1 mm、p95 18.0–21.5 mm），故放弃替换，
  避免引入搬运误差。
- **打包瘦身**：`src/index.js` 只 import 在用的九件模型（男孩/
  女孩/猫的 V2 三档 LOD）。归档文件（V1 三件 `char-*-v1.glb`、
  20.2C 高模减面版 `char-*-v2dec*.glb` 六件）保留在
  `src/assets3d/` 仓库内，但不再 import、不再随 Worker 下发
  （未被 import 的文件不进上传包）。Total Upload 由
  **53,591 KiB（gzip 34,158 KiB）降到 ~17,388 KiB**，为后续新增
  角色/道具留出余量。
- **验收**：单测 55/31/37/49/106/30/18 全绿；本地 e2e **48/0**
  （实体快照 `assetVersion: 2.1.0`、`animMode: clips`、
  `placeholder: false`）。
- **已部署上线**（用户 2026-12-08 21:49 授权）：生产 Worker 版本
  **`8c05f110-4622-433a-852b-0f8002f4c21f`**（21:53 CST），
  上传包 **17,384.21 KiB（gzip 12,537.18 KiB）**，较 20.3A 版的
  42,263.44 KiB（gzip 25,460.50 KiB）**降约 59%**。**无数据库变更**
  （未执行任何 SQL），部署前备份
  `C:\Temp\orbit-backups\backup-pre-deploy-rev3-20261208.sql`（6,666,002 B）。
  回滚目标 = 部署前线上版本 `ad90ece8-b391-48b2-a574-a1fccf5befb3`。
  生产核验：`/assets3d/char-boy-v2.glb` = 3,260,988 B、
  `char-girl-v2.glb` = 3,006,852 B（= 用户原件对应资产）、
  六档 LOD + 猫三档全部 200、归档 `char-boy-v1.glb` → 405、
  `/world/engine3d.js` = 799,653 B（与本地构建逐字节一致）、
  未登录 `/api/world` → `state: guest`、`/api/couple/me` 与
  `/api/orbit-admin/users` → 401、错密码登录 → 401（非 500）、
  CSP 含 `connect-src 'self' blob:` 与 `static.cloudflareinsights.com`、
  生产库 users=19 / couple_spaces=0 / world_maps=4 未变。
  **生产端到端验收 48/0**（同一套 Playwright 打 `https://tiantianhuzhu.top`，
  报告 `stage20.3a/PRODUCTION-TEST-REPORT.md`）。
- 生产环境此前跑的是 20.2C 高模减面版（31k 面），
  **用户这组低模模型直到本次才真正进生产**。

## 2026-12-08 第 20.3A 阶段补充：三维体素自由建造系统（已部署上线）

第 20.3A 阶段已在本机把 20.0 阶段遗留的建造骨架（全抛 `NOT_IMPLEMENTED`）替换为
**真实可用的三维体素自由建造系统**：三维选择与射线检测、放置/拆除/旋转、六面精准吸附、
半透明绿/红预览、垂直堆叠与多层建筑、占用与角色碰撞检测、建造后寻路动态更新、
防重叠与非法放置、连续放置与连续拆除、撤销与重做、建造数据与渲染逻辑分离；
移动端横屏触屏建造（与镜头控制不冲突，双指优先缩放）。
**状态：真实可操作，已部署上线**。生产 Worker `orbit-auth` 当前版本
`ad90ece8-b391-48b2-a574-a1fccf5befb3`（2026-12-08 20:08 CST）。
本次上线共四次部署：`3d7e9a8e`（19:48，20.3A 首发）→ `106ff4f6`（20:04，点击竞态热修）→
`232b488f`（20:07，CSP 放行 Cloudflare beacon + /favicon.ico 路由）→
`ad90ece8`（20:08，全部页面 data: 占位图标）。回滚目标 = 部署前 20.2C 版
`4af36f5c-2832-425e-9e41-418b4e682eec`。**无数据库变更**（三份增量 SQL 此前已执行过，
重跑会报 duplicate column）；部署前备份 `C:\Temp\orbit-backups\backup-pre-deploy-20.3a-20261208.sql`。

接手须知：
- 分支 `feature/20.3a-free-build`（本地 Git：基线 `f62fc3c` = orbit-3.0 @ 948d52c，
  阶段提交 `de06f5a`），工作副本 `D:\ai\orbit-game-20.3a`。
- 新增模块 `src/engine3d/building/`：`protocol.mjs`（标准化命令，供未来双人联网）、
  `rules.mjs`（领域规则）、`session.mjs`（会话/撤销/幂等账本）、`picker.mjs`（射线拾取）、
  `preview.mjs`（幽灵预览，唯一 three 依赖）。protocol/rules/session/picker **零 three**，
  可在 Node 直测，也可在 Worker 侧复用同一份校验做服务端复算。
- 改动清单、架构说明、性能报告、未解决问题与后续建议：
  `stage20.3a/ARCHITECTURE-203A.md` / `CHANGELOG-203A.md` / `PERF-203A.md` /
  `ISSUES-203A.md` / `TEST-REPORT.md`。
- 验收：单元 55 项、端到端（真实鼠标/触摸）48 项全过（含「弱网下首次点击『进入世界』不丢」
  回归项）；**同一套用例直接打生产 `https://tiantianhuzhu.top` 也是 48/0，桌面与移动端零控制台
  错误**（报告 `stage20.3a/PRODUCTION-TEST-REPORT.md`）；既有单测与 14 套业务 flow 全绿。
- 部署时**没有**执行任何 SQL、没有改 `db/*.sql`、没有改 `wrangler.toml` 与路由（线上 32 条
  workers 路由与 toml 的 32 条 pattern 一致）、没有删任何既有角色/材质/资产、没有写入任何密钥。
  已上线的是 20.3A 建造系统（首次上线 19:48，热修 20:04）。
- 生产实测缺陷已修（弱网下首次点「进入世界」被吞：旧实现等 /api/world 返回后才挂监听，
  线上 1724 ms 点击 / 1938 ms 返回 → 首点丢失；现已改为模块级发起 + 元素存在即挂监听 + 按钮置灰）。
- 待用户授权/提供：可直连 GitHub 的代理与仓库写权限令牌、真机性能验收。
  （男孩 LOD0 45k 候选 B 已作废：用户改用自己的 48k 低模，见上文 rev3 节。）


## 2026-12-08 第 20.2C 阶段部署补充（先读这一节，现行）

第 20.2C 阶段（含 rev2 用户自制低模修订）已于
**2026-12-08 经用户授权部署上线**：生产 Worker
`orbit-auth` 当前版本
`3469b443-c77b-4df9-8807-549ac8896027`（2026-12-08 16:31
CST，100% 流量）；回滚目标为 20.2B 版 `5c878ffa`。本次
部署无数据库变更；部署前备份
`~/workspace/orbit-backups/prod-pre-deploy-20261208-202c.sql`
（6,665,198B，98 张表）。CSP `connect-src 'self' blob:`
修复已随行上线并经响应头核对；V2 三角色 LOD0 GLB 与
LOD 变体经 `/assets3d*` 路由线上 MD5 与本地一致；
`/assets3d*` 两条 zone 路由保持不动。部署细节与逐项
线上验证结果见 DEVELOPMENT_STATUS 第 20.2C 节 rev2 段
末尾的部署注记。当时已知的入口文案陈旧（标题仍写
「第 20.2B 阶段」、猫咪描述仍称无骨骼动画）已于同日
17:03 经用户批准单独修订并重新部署：生产当前版本为
`4af36f5c-2832-425e-9e41-418b4e682eec`（100% 流量），
回滚目标为本节的 20.2C 版 `3469b443`；无数据库变更，
部署前备份 `prod-pre-deploy-20261208-202c2.sql`（同为
6,665,198B，98 张表）；线上验证全过。细节见
DEVELOPMENT_STATUS 第 20.2C 节末尾的文案修订部署注记。

## 2026-12-07 第 20.2B 阶段补充

第 20.2B 阶段（正式角色资产、动画系统与场景资产框架）已在
本地 `orbit-3.0` 分支完成，并于 **2026-12-08 经用户授权部署
上线**：生产 Worker `orbit-auth` 当前版本
`5c878ffa-396c-4fbd-aa55-e8ad4c7897b9`（2026-12-08 08:09 CST，
100% 流量）；回滚目标为 20.2A 版 `3c4c037d`。本次部署无
数据库变更；部署前备份
`~/workspace/orbit-backups/prod-pre-deploy-20261208-202b.sql`。
GLB 分发除 Worker 内 `/assets3d/*` 白名单外，还依赖 zone
路由 `tiantianhuzhu.top/assets3d*` 与 `www.../assets3d*`
（2026-12-08 部署时经 API 补加，wrangler.toml 已同步），
回滚代码时勿删这两条路由。部署细节与逐项线上验证结果见
DEVELOPMENT_STATUS 第 20.2B 节部署注记。

接手须知：

- 正式模型：`src/assets3d/` 三份 GLB（char-boy-v1 11.0MB /
  char-girl-v1 6.2MB / pet-cat-v1 7.7MB）经 `/assets3d/*`
  白名单路由分发（wrangler Data 规则含 `**/assets3d/*.glb`）。
  源 .blend 在仓库外 `~/workspace/orbit-model-src/`（不进
  git/部署包/交接包）；检验结论、哈希与待补清单见
  `stage20.2b/MODEL-REPORT.md`。男孩头发已烘焙 0.5
  Decimate（渲染对比无可见差异）；猫的毛发是 Hair Curves，
  GLB 不承载——当前为无毛发网格版，**不要假装毛发已接入**；
  猫无骨骼无动画，引擎以 static 模式呈现。
- 动画：10 状态契约与片段命名规范见 MODEL-SPEC「动画片段」
  节与 `character/clipmap.mjs`；男孩/女孩实有
  Idle/Walk/Run/Jump/Wave 五片段，Fall/Land/Sit/Happy/
  Interact 待用户在 Blender 补做（按命名规范导出即自动
  对接）。程序化动效只许用于占位模型，正式模型禁冒充。
- 场景：本地三世界 test/showcase/home（dev-home-v1 家园
  测试地图，八区）均与情侣真实存档隔离；女孩与猫是本地
  同伴（不联网），勿误认为情侣化身已 3D 化。
- 阶段 A 修复与已知限制：草侧叠层已修（dirt_layers 分层）；
  接缝流形审计在 `test/engine3d-seams.mjs`；L 形内角
  ≤0.05 细缝为已知限制（断言锁定范围）。法线三档在设置
  面板；水体调色**未做真机验收**。默认镜头偏航已修正为
  −0.47（家园出生点构图），俯角 0.62 rad。
- 验收：`stage20.2b/`（e2e 34/34、截图 15 张、PERF.md、
  TEST-REPORT.md、MODEL-REPORT.md、perf.json）；单元与
  业务回归 19/19 套件全绿。性能注意：正式模型共约 81 万
  三角面（猫 382k/80 对象最重），优化建议见 PERF.md，
  未经用户确认不要改动其模型文件。

## 2026-12-07 第 20.2A 阶段补充

第 20.2A 阶段（软陶风体素地形与世界美术底座）已在本地
`orbit-3.0` 分支完成，**未部署**；生产仍为 20.1 版
（dbd0e89d，2026-12-07 上线）。部署 20.2A 须用户另行授权
且需新的临时 Cloudflare API 令牌（走 Secure Vault 录入）。
（注：20.2A 其后已于 2026-12-07 经授权部署上线，生产
版本 3c4c037d；本节为写作时状态，现行状态见顶部 20.2B 节。）

接手须知：

- 材质：用户软陶材质包 V2 已入库 `src/engine3d/assets/terrain-v2/`
  （含 terrain-materials.json、atlas 四张、tiles 源图、接入
  规范）。运行时经 Worker 同源路由 `/world/terrain/*.png`
  加载三张（albedo/normal/roughness ≈655KB；height 不加载），
  映射唯一定义在 `src/engine3d/voxel/tiles.mjs` 并与 JSON
  逐值同步（测试断言）。图集加载失败自动降级 flat 占位色，
  状态经 Debug 面板 `material` 字段如实暴露。
- 造型：mesher 只对暴露外轮廓生成圆角（半径 0.05U，画质分段
  1/2/3），草/雪唇边、顶点 AO、世界空间低频色调均在数据层；
  逻辑碰撞/寻路/落脚高度零改动。方块 ID 0–6 不变，7–14 为
  新增（snow/farmland_dry/farmland_wet/stone_path/stone_brick/
  moss_rock/grass_slope/stone_steps），细则见
  docs/VOXEL-FORMAT.md（含形态注册表）。
- 坡道/石阶/薄板是**预览原型**（previewOnly、非实体、无碰撞
  适配），只在验收场景展示台陈列，**不得宣称可通行**；正式
  GLB 仍由用户自制后经 AssetRegistry 替换。
- 验收场景：`/world?scene=showcase`（worldId
  `dev-showcase-v1`，独立存档，与情侣真实存档隔离）；默认
  入口仍是测试世界。验收证据在 stage20.2a/（e2e 20/20、
  截图 11 张、TEST-REPORT.md、PERF.md；FPS 为 SwiftShader
  软件渲染口径，真机未验收）。
- 阶段内修复：草唇在同唇邻居接缝处错误封口（已改直边续接）；
  init 期 resize 竞态（图集异步加载放大窗口，已加守卫）。
- 业务回归全绿（规则+流程+引擎三套件）；本地 D1 重建注意
  非幂等迁移的应用顺序与 auth_attempts 限流计数（见 20.1 节）。

下文 20.1 及更早章节为历史记录（其中 20.1 节首段的生产版本
描述已被本节更新）。

## 2026-12-07 第 20.1 阶段补充

第 20.1 阶段（实时 3D 引擎 + 横屏游戏框架）已在本地 `orbit-3.0`
分支完成，**未部署**；生产仍运行 3.0 骨架版（d7c229e4，/world
为开发占位页）。部署 20.1 须用户另行授权，且需新的临时
Cloudflare API 令牌（旧令牌已由用户吊销，走 Secure Vault 录入）。

接手须知：

- 引擎：Three.js 0.187.0 自托管（src/engine3d/vendor/three/，
  禁 CDN），改引擎源码后必须 `node tools/build-engine.mjs`
  重新打包（esbuild 在 tools/engine-build/，缺失时先 npm install）。
- 文档入口：docs/ENGINE3D.md（模块结构/横竖屏/构建）、
  docs/VOXEL-FORMAT.md（体素格式）、docs/MODEL-SPEC.md（模型
  接入规范）、stage20.1/TEST-REPORT.md 与 PERF.md（验收证据，
  软件渲染口径，真机待用户验收）。
- /world 已是真实游戏入口（本地）：横屏框架、体素世界、角色
  控制、点击寻路、资产注册表与 GLB 检验工具（/world/inspect）
  均可用；建造/经济/多人仍未开放，UI 已如实标注。
- 正式美术资产全部由用户自制并按 MODEL-SPEC 登记替换；引擎内
  占位几何均标 placeholder，禁止用 AI 生成正式资产。
- orbit3_ 三表迁移 db/20261207_orbit3_world.sql 只在本地 D1
  验证过，生产执行须随部署另行授权。
- 业务回归口径不变：纯逻辑 10 套 + API 流程 7 套；本地 D1 若
  被清，按 CLEANUP-200-ANALYSIS 记载的顺序重建迁移链，并注意
  本地注册限流计数（auth_attempts）会让连跑流程出现 429，
  清本地计数即可。

下文 20.0 及更早章节为历史记录。

## 2026-12-07 第 20.0 阶段补充

项目已重置为 **ORBIT 3.0**：废弃 Canvas 2.5D 等距世界，转向原创实时 3D
体素沙盒 + 情侣生活模拟。第 20.0 阶段（旧架构清理与工程骨架）已在本地
`orbit-3.0` 分支完成，**未部署**；生产仍运行 2.5D 版本 04542fb0。

接手须知：

- 旧版完整代码线 = Git 标签 `orbit-2.5d-final`（fc91a26）；旧交接包
  handoff/ORBIT-handoff-20261207-v2.zip（磁盘）与 -v1（入仓）保留。
- 现行文档入口：docs/CLEANUP-200-ANALYSIS.md（清理依据）、
  docs/COMPAT-3.0.md（接口处置）、docs/DB-PLAN-3.0.md（数据规划）、
  docs/ARCHITECTURE.md 顶部 3.0 专节、DEVELOPMENT_STATUS.md 第 20.0 专节。
- 保留业务（账号/绑定/资料/生活记录/管理后台 + 建造/农场/宠物/协作领域
  系统）行为不变，回归全绿；/world 现在是 3.0 开发占位页；旧世界存档
  只读，POST /api/world/upgrade 已冻结（410）。
- 下一阶段（20.1）从 src/engine3d 骨架开始开发 3D 功能；渲染后端选型
  尚未决策（20.0 零新依赖）。不要从本文件下文的 2.5D 说明推断现行代码。

下文为 2.5D 时代交接记录，保留作历史与回滚参照。

---

写于 2026-12-07 08:32（北京时间）。下一位要继续开发或部署时，先读这一份，再读同目录的四份文档。不要拿 2026-12-02 或更早的说明包当作现状。

网站现在是「星轨空间」。两个人用邀请码结成一对，在同一张 Canvas 二维庭院里走路、建造、种田、养猫、互动和写记录。没有三维引擎。`src/map-engine.mjs` 里不能出现子串 `three`。

## 2026-12-07 第 17.7 阶段补充（先读这一节）

- **生产基线未变**：线上仍是下方表格的版本 `a8be90e8`（2026-12-07 08:05）。第 17.2–17.7 阶段的全部成果只在开发副本 `~/workspace/orbit-game`（git 提交至 17.7），**未部署、未碰生产库**。部署与生产执行 `db/20261207_world_terrain.sql`、`db/20261207_world_build2.sql` 都需要用户单独授权，执行前先按下方规程导出备份。
- **画面已换正式素材**：默认视图为 2.5D 等距（iso），素材在 `src/assets/*.webp`（115 项，含 manifest.json），经既有 `/world/assets/` 路径下发；`wrangler.toml` 的 Data 规则已含 `**/assets/*.webp`（下方正文旧述以此为准）。平面（flat）视图保留为回退。原「画面是程序绘制的绘本笔触」只剩室内少数家具的矢量回退。
- **新增模块**：`src/terrain-rules.mjs`（地形与通行规则，服务端/引擎同源）、`src/render-iso.mjs`（投影原型，引擎内联同版）。建造支持地形升降、木桥、木台阶与四阶段住宅；HUD 为 17.6 的全屏画布 + 液态玻璃侧栏/底部坞。
- **测试现状（17.7 实测）**：规则/单元 13 套、接口流程 7 套、UI 8 套（含 stage17.6-probe、stage17.7-accept、stage17.7-visual）在本机全部通过。UI 测试的 Windows 路径/msedge 通道用垫片适配（见 DEVELOPMENT_STATUS 17.7 节），断言等价更新均有记录；最终仍建议在用户 Windows 环境复跑一次 UI 套件确认。
- **17.7 验收结论**：联机七项（移动/跨高度/建筑/地形同步、刷新恢复、断线恢复、情侣隔离）全过；设备四视口交互全过；视觉逐项结论与未完成清单见 DEVELOPMENT_STATUS 17.7 节。验收中修复两个真实缺陷（横屏按钮触控高度、行走被布局刷新打断），均已提交并全量回归。
- 红线不变：不部署（除非用户明确要求）、不动资金/订单/旧社区表、`LOCAL_AUTH` 不进 toml、不新增 `tiantianhuzhu.top/*` 路由、管理接口只用 `/api/orbit-admin*`。

## 2026-12-07 第 18.1 阶段补充（读完 17.7 补充后读这一节）

- **生产基线仍未变**：线上仍是版本 `a8be90e8`，生产库只执行到 `20261207_world_life.sql`。18.1 的 yard-2 模板、升级机制与全部代码只在本地仓库与本地库，**未部署、未碰生产库**。部署需要用户单独授权，且动手前必须先解决源码对账（见下方「代码在哪里」修正）。
- **双模板并存**：新绑定情侣默认进入 yard-2（24×16 统一世界，八区、真地形河流、木桥+石桥、瀑布、台阶/斜坡）；老情侣默认仍在 yard-1，行为零变化，可在世界页家园面板自愿升级（可预览/确认/回退，机制见 ARCHITECTURE 18.1 补充）。新 SQL `db/20261207_world_yard2.sql` 仅本地执行过，依赖顺序补在下方部署一节。
- **测试现状（18.1 实测）**：新增 `test/yard2-template.mjs`（44 项）与 `test/stage18.1-accept.mjs`（48 项）全过；全量回归规则 13/13、接口 7/7、UI 8/8、stage17.6-probe、stage17.7-accept、stage17.7-visual 全过。既有套件的页面/坐标类适配逐条记录在 DEVELOPMENT_STATUS 18.1 节。

## 代码在哪里

（18.1 接管核查修正）17.2–18.1 的最新源码就在开发仓库 `~/workspace/orbit-game`（git，master 分支），交接包 zip 与该仓库逐文件一致——这里就是唯一最新源码。用户本机目录 `C:\Users\曹天赐\.marvis\workspace\conv_42461520a1ef45d885f699d6b4c27ba2\output\orbit-auth` 不可从开发环境访问，且大概率停留在第 17 阶段之前的基线；将来部署前必须先与仓库对账（以仓库为准同步过去），不要直接拿本机旧目录部署。

`d:\ai\grok` 是对话工作区，不是这个网站的源码。旁边的 `waimai-web` 是旧站。`d:\ai\grok\release-public` 已过期。不要对它们执行 `wrangler pages deploy`，也不要替换 `waimai-web/functions/api/[[path]].js`。

本目录没有 `package.json`。页面、接口和规则都在 `src/`。测试是单独的 `node test/*.mjs`。

## 线上现状

| 项 | 值 |
| --- | --- |
| 域名 | https://tiantianhuzhu.top |
| Worker 名 | `orbit-auth` |
| 当前版本 | `a8be90e8-c874-4b05-b921-6dbf6f964c62` |
| 发布时间 | 2026-12-07 08:05（北京时间） |
| 上一版（可回滚页面） | `c06033f7-02ba-4b7e-8c69-e46b41adde6e`（2026-12-06 19:41，北京时间） |
| Workers 开发地址 | https://orbit-auth.3266492408.workers.dev |
| D1 | `waimai-db`，id `d34c2b4e-f8d8-44d4-82f8-a5b7d2104fe7`，绑定名 `DB` |
| 账号数 | 发布时 19，没有删除 |
| 有效情侣空间 | 发布时 0。未匹配可以看地图；建造、种田、猫咪、记录和双人同步要先完成邀请 |
| 世界目录 | 已在生产库。地点 10，共同种树种类 `pair` |
| Durable Object | `CoupleRoom`，迁移标签 `v1`，已随这次发布创建 |

试玩入口：

- https://tiantianhuzhu.top/
- https://tiantianhuzhu.top/world
- https://tiantianhuzhu.top/login
- https://tiantianhuzhu.top/admin

`/voyage` 仍由 Pages 提供，Worker 没有接这条路由。资金、订单、旧社区表都还在同一个 D1 里，后续改动不要读写它们，除非用户明确要求。

这台电脑上的生产库备份：`C:\Temp\orbit-probe\backup-20261207.sql`。这份文件含账号数据，不要放进仓库、压缩包或聊天。换一台机器就没有这份备份，下次改生产库之前要重新导出。

## 路由怎么分工

`wrangler.toml` 只把列出的路径交给 Worker。没有尾部 `*` 的路由不匹配带查询串的地址。不要添加 `tiantianhuzhu.top/*`。不要把 `/api/admin*` 交给这个 Worker。新的管理接口只用 `/api/orbit-admin*`。

Worker 负责：`/`、`/m`、`/login*`、`/register*`、`/profile*`、`/couple*`、`/world*`、`/admin*`，以及 `/api/auth/login`、`/api/auth/register`、`/api/auth/password*`、`/api/profile`、`/api/couple*`、`/api/world*`、`/api/orbit-admin*`。`www` 有对应的一套。

其余地址仍走 Pages 项目 `waimai-web`。`/admin/legacy` 会去拉 Pages 上的旧运营页。

生产环境的 `GET /api/auth/me` 不在 Worker 路由里，由 Pages 处理。本地 `wrangler dev` 会吃掉所有路径，所以 `src/index.js` 只在 `LOCAL_AUTH` 打开时自己实现 `/api/auth/me` 和退出。

## 本地怎么跑

在源码目录执行，不要把 `LOCAL_AUTH` 写进 `wrangler.toml`：

```
npx --yes wrangler@4 dev --port 8787 --ip 127.0.0.1 --persist-to C:\Temp\orbit-state --var LOCAL_AUTH:1
```

D1 的本地持久化路径不能含有中文用户名，否则会失败。沿用 `C:\Temp\orbit-state`。

`localAuthEnabled` 要求变量是 `1`，并且请求来自回环地址。`wrangler dev` 会把 `request.url` 的主机名改成第一条路由的域名。只检查 `request.url` 会把本地注册写进生产库。现有判断还看 `cf-connecting-ip` 和 `Host`。不要改松这个条件。

本地注册上限是同一 IP 每小时 40 次。测试返回 429 时，只清本地库里的 `auth_attempts`，不要加 `--remote`。

浏览器测试使用本机 Edge：

`file:///d:/ai/grok/winter-qa/node_modules/playwright/index.js`

导入方式是默认导出再取 `chromium`，`channel` 为 `msedge`。`page.evaluate` 不能闭合 Node 里的常量。先 `browser.close()`，再结束进程。浮动层点击有时要 `force: true`。`networkidle` 不稳定，用 `domcontentloaded`。

测试账号邮箱用 `orbit-` 前缀和 `@example.com`。密码形如 `Orbit-` + 时间戳 + `-Key9`。不要把密码、会话 cookie 或 OAuth 令牌写进日志。

本地清测试数据的脚本若删除全部 `couple_spaces`，只能在确认这些行都属于 `orbit-%@example.com` 之后使用。生产库禁止执行这类清理。

PowerShell 不接受 `&&`，用分号。不要用 `Set-Content` 重写含中文的源码。Node 的 `-e` 里不要写 `</script>`。

## 部署

只在用户明确要求时部署。命令是在源码目录执行：

```
npx --yes wrangler@4 deploy
```

这会更新 `tiantianhuzhu.top` 上已绑定的路由，不是预览环境。不要执行 `wrangler pages deploy`。

改生产库之前：

```
npx --yes wrangler@4 d1 export waimai-db --remote --output 备份路径.sql
```

世界 SQL 已经在生产库执行过。再次执行时使用 `IF NOT EXISTS` 和 `INSERT OR IGNORE`，一般只补缺口。依赖顺序是：

1. `db/20261206_world.sql`
2. `db/20261206_world_map.sql`
3. `db/20261206_world_move.sql`
4. `db/20261206_world_build.sql`
5. `db/20261206_world_farm.sql`
6. `db/20261206_world_pet.sql`
7. `db/20261206_world_coop.sql`
8. `db/20261206_world_interact.sql`
9. `db/20261207_world_life.sql`
10. `db/20261207_world_terrain.sql`（17.4，**仅本地执行过，生产未执行**）
11. `db/20261207_world_build2.sql`（17.5，**仅本地执行过，生产未执行**）
12. `db/20261207_world_yard2.sql`（18.1，**仅本地执行过，生产未执行**；含 home_map 列与 couple_world_archive 表，回滚方式：代码回退上一版 Worker 即可，新增列/表可留在库里，勿 DROP）

不要按纯字母序。`world_interact.sql` 会更新地图物体；若它在 `world_life.sql` 之后单独再跑，纪念树动作会退回旧目录，必须紧接着再跑 life。`db/local-base.sql` 只给空的本地库，不要对生产执行。`couple` 和 `orbit_admin_logs` 生产库里已经存在。

所有 `db/*.sql` 都没有 `DROP`。不要新增删除 `users`、`sessions`、`couple_spaces`、`couple_members`、`couple_invites`、`couple_settings`、`couple_events` 的脚本。代码回滚是重新发布上一版 Worker。世界表是新增的，旧页面不读它们，回退代码后可以留在库里。

`wrangler.toml` 里的 Text 规则只包含 `**/*.html` 和 `**/map-engine.mjs`。Data 规则包含 `**/pet-atlas.png` 和 `**/assets/*.webp`（17.2 加入，后者是正式素材图，不要删）。不要把 `life-rules.mjs` 或其他规则模块放进 Text 规则。地图引擎按文本下发，不能在里面使用会在浏览器里解析的额外 import。

这台电脑的 Wrangler 已经登录。登录配置在用户目录里，不要复制进仓库或交接包。

发布后抽查：`/` 含「星轨」和 `id="lifeGate"`，`/world` 返回 200，`/api/world` 对游客是 `state: guest`，`/api/couple/me` 和 `/api/orbit-admin/users` 为 401，错误密码登录返回 401 而不是 500。

## 源码地图

| 文件 | 职责 |
| --- | --- |
| `src/index.js` | 路由、页面文本、登录注册限流、旧后台反代 |
| `src/session.js` | Cookie `wm_sid`、PBKDF2、本地鉴权开关 |
| `src/local-auth.js` | 仅本地的注册、登录、`/api/auth/me`、退出 |
| `src/page.html` | 登录和注册页 |
| `src/home.html`、`src/home-mobile.html` | 桌面和手机首页 |
| `src/couple.js`、`src/couple.html` | 邀请码、绑定、设置、解除 |
| `src/profile.js`、`src/profile.html` | 个人资料。保存是 POST，读取走 `/api/auth/me` |
| `src/admin.js`、`src/admin.html` | 新后台。列表不读信件、相册、记录正文 |
| `src/world.js`、`src/world.html` | 世界摘要和庭院页面 |
| `src/map-engine.mjs` | 绘制、寻路、碰撞、建造预览、画面天气 |
| `src/room.js` | `CoupleRoom`。只接受已登录成员，拒绝余额和情侣编号 |
| `src/build.js`、`src/build-rules.mjs` | 建造 |
| `src/farm.js`、`src/farm-rules.mjs` | 农田。和建造共用 `couple_builds.revision` |
| `src/pet.js`、`src/pet-rules.mjs`、`src/pet-atlas.png` | 猫咪。画面不再下载图集，地址仍要能返回 PNG |
| `src/coop.js`、`src/coop-rules.mjs` | 双人互动。钓鱼和烹饪返回未开放 |
| `src/life.js`、`src/life-rules.mjs` | 情书、日记、打卡、愿望、相册、纪念日 |

规则模块判断操作是否合法。`*.js` 负责登录、情侣隔离和写库。客户端传来的 `coupleId`、数量、余额、价格和时间一律拒绝，码是 `UNTRUSTED`。

会话 Cookie 名是 `wm_sid`，HttpOnly，SameSite=Lax，约 30 天。生产环境带 Secure。密码是 PBKDF2-HMAC-SHA256，写入 100000 次。会话令牌只存 SHA-256。`revoked_at = 0` 表示仍有效。`users.status` 必须是 `active`。

## 测试

本地服务起来之后，在源码目录执行。注册很多用户时先清本地限流，否则后半段会 429。`farm-flow` 在服务占用 SQLite 时可能出现一次 `fetch failed`，紧接着重跑即可。

| 文件 | 覆盖 |
| --- | --- |
| `test/map-engine.mjs` | 寻路、碰撞、裁剪 |
| `test/interact.mjs` | 坐下、占用、距离、室内 |
| `test/ambience.mjs` | 昼夜、季节、天气不改变走路 |
| `test/couple-flow.mjs` | 邀请、绑定、隔离、并发接受 |
| `test/world-flow.mjs` | 地图目录、首页入口、旧地址 302 |
| `test/build-rules.mjs`、`build-flow.mjs`、`build-ui.mjs` | 建造 |
| `test/farm-rules.mjs`、`farm-flow.mjs`、`farm-ui.mjs` | 农田 |
| `test/pet-rules.mjs`、`pet-flow.mjs`、`pet-ui.mjs` | 猫咪 |
| `test/coop-rules.mjs`、`coop-flow.mjs`、`coop-ui.mjs` | 双人动作 |
| `test/life-rules.mjs`、`life-flow.mjs`、`life-ui.mjs` | 记录和相册 |
| `test/live-two.mjs` | 两个真实浏览器会话的位置同步 |
| `test/visual-ui.mjs` | 390 宽手机布局、四个底部按钮 |
| `test/accept-probe.mjs` | 注册登录、越权、伪造星尘、断网后地图还在 |

页面上必须继续能找到这些原文或 id，测试直接比对它们：`同一张地图上的地点`、`尚未开放`、不能出现 `寻路`、`id="lifebox"`、`id="lifeToggle"`、`id="coopbox"`、`id="farmToggle"`、`id="petToggle"`、`id="buildToggle"`，以及 `#coopbox` 上的 `backdrop-filter:blur(18px)`。17.6 起田地/猫咪按钮改为左侧栏常驻（id 不变），visual-ui 的对应断言已按等价原则更新（清单见 DEVELOPMENT_STATUS 17.6 节）。画布为全屏定位，`env()` 要带 `0px` 回退，否则手机上画布会塌成一半高。

## 产品边界

**代码态（开发仓库，17.2–18.1）**：在下面生产态基础上，另有 2.5D 等距渲染与 116 项正式素材、多层地形与沙盘建造编辑器、yard-2 统一世界（八区/真地形河流/木桥石桥/瀑布）与新情侣默认入驻、老情侣升级/回退机制。这些都只在本地验证过，未上线。

**生产态（线上 a8be90e8，生产库执行到 life.sql）**：已经有：注册登录、邀请匹配、个人页、后台、一张庭院（yard-1 平地模板）、室内 `house-1`、点击寻路、碰撞、双人位置和姿势、断线后显示离线、刷新恢复、家具放置旋转移动回收、星尘和仓库、播种浇水收获、猫咪抚摸跟随抱起、情书草稿与寄出、相册、日记、打卡、纪念日、愿望、共同种树。把代码态说成线上已有，是交接事故，不要混淆。

还没有：脸部照片、可玩的钓鱼和烹饪、定时送信的后台任务、自动完成的 100 件小事（现在是 12 条）、花园住宅之后的扩建玩法。初始星尘 60，花园住宅要 200。生菜、月花、青梅的时长在作物表里。地图模板上的路灯和长椅刷新后回到初始；新放下的家具会保存。雨雪和节日彩带不改变走路。写一条节日记录不会改地图。画质偏好只存在浏览器的 `orbit-world-look-v1`。

生产态画面是程序绘制的绘本笔触；代码态已换正式素材等距渲染（见 17.7/18.1 补充）。蓝铃的帧序号按原来的 100 帧片段表计算，打开庭院不再请求那张约 1.6MB 的 PNG，但 `/world/pet-atlas.png` 仍要返回真正的 PNG。

## 改动时不要做的事

- 不要用本地模拟的第二个人代替真实双人连接。
- 不要让离线的一方做出主动动作。共同种树、牵手、拥抱等必须对方在线并接受。
- 不要把客户端提交的情侣编号、余额、数量或时间写进库。
- 不要在管理接口里查询情书、相册或记录正文。
- 不要把心情和首页草稿自动上传。
- 不要改资金、订单、旧社区表。
- 不要把 `LOCAL_AUTH` 写进生产配置。
- 部署后若要回退页面，发布版本 `c06033f7-02ba-4b7e-8c69-e46b41adde6e`。不要为此删除世界表。

## 20.2C 交接补充（2026-12-08）

- 分支 `orbit-3.0` 已完成 20.2C（本地）：V2 角色资产九件
  GLB、LOD 系统、PetBrain gohome/wait、家园猫屋/长椅/果树
  林、CSP blob: 修复。**未部署**；生产仍是 20.2B
  （`5c878ffa`），部署需用户单独授权，且部署包会新增
  约 13.4MB 的 V2 GLB（Worker MODEL_FILES 已含 12 条）。
- 交接包：`handoff/ORBIT-handoff-20261208-v6.zip`（原始
  高模 GLB 与 .blend 不在包内，位置与哈希见包内
  PACKAGE-NOTE-v6）。
- 原始模型归档：`~/workspace/orbit-model-v2/originals/`
  （只读）；加工脚本/.blend/渲染在
  `~/workspace/orbit-model-v2/work/{boy,girl,cat}/`；男孩
  45k 候选 B 在 `~/workspace/orbit-model-v2/out/`。
- 待用户裁决：男孩 LOD0 用 31k 还是 45k 候选 B；女孩
  LOD2 例外是否接受；缺失动画补做清单见
  `stage20.2c/MODEL-REPORT-V2.md` §5。
- **rev2 修订（2026-12-08，本地完成，未部署）**：用户已
  裁决改用其自制低面模型，上段两项待裁决**作废**。男孩/
  女孩运行资产已换为用户低模版（LOD0 48,166 / 48,366 原始
  拓扑，登记「用户自制正式资产例外」；LOD1 24,000、
  LOD2 12,000 / 11,999），注册表 version 2.1.0；20.2C
  减面版改名 `char-{boy,girl}-v2dec*.glb` 转归档。原件
  只读存档于 `~/workspace/orbit-model-lowpoly/`（哈希见
  MODEL-REPORT-V2 §7.1），加工区在
  `~/workspace/orbit-model-v2/work/rev2/`，产物源在
  `~/workspace/orbit-model-v2/out-rev2/`。验收：全量回归
  全绿（stage202c 106 项 + 流程 195 项）+ E2E 35/35，
  证据在 `stage20.2c/rev2/`。**本修订未生成新交接包，
  将包含在下一交接包中**；生产仍为 20.2B（5c878ffa），
  部署（含 CSP blob: 修复与新 GLB）仍需用户单独授权。
