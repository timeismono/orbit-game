# ORBIT 3.0 · 第 20.4A 阶段交付报告

**阶段**：20.4A 服务端权威世界与双人联机基础设施
**分支**：`feature/20.4a-authoritative-world`（基线 `feature/20.3b02-playtest-fixes` @ `281c7e1`）
**生产版本**：`795131ee-e155-4379-83e8-61183a64b4c4`（20.4A，2026-12-09 15:26 CST，100% 流量）
**回滚目标**：`9557630f-322b-4caa-9a68-d1babc887db8`（20.3B-02）
**状态**：**已部署生产**（含生产 D1 迁移 `db/20261209_orbit3_world_v2.sql`，只执行一次）。
生产核验 19/19、生产浏览器核验 7/7、生产回归 e2e 146/0 全绿；部署与迁移**未向生产库写入任何一行数据**。
部署实录见 `stage20.4a/PRODUCTION-TEST-REPORT-204A.md`。

> 本阶段的四个子阶段（20.4A-1 审计 / 20.4A-2 权威世界服务 / 20.4A-3 三维客户端接入 / 20.4A-4 双账号验收）各对应一次独立提交，见第 11 节。

---

## 1. 交付材料清单

| 材料 | 路径 | 说明 |
|---|---|---|
| 阶段交付报告 | `stage20.4a/REPORT-204A.md` | 本文件 |
| 架构说明 | `stage20.4a/ARCHITECTURE-204A.md` | 分层、归属模型、生命周期、并发、拆除、客户端接缝 |
| 数据模型 | `stage20.4a/WORLD-SCHEMA.md` | 逻辑模型 ↔ 物理表映射、索引、容量与成本、扩展限制 |
| 协议契约 | `stage20.4a/WORLD-PROTOCOL.md` | 传输层 WorldCommand、错误码、HTTP 接口、20.4B 消息契约 |
| 迁移方案 | `stage20.4a/MIGRATION-PLAN-204A.md` | 迁移脚本、生产前置条件、执行步骤、回滚 |
| 安全报告 | `stage20.4a/SECURITY-REPORT-204A.md` | 威胁模型、残留信任边界、越权洞修复、未覆盖项 |
| 端到端验收报告 | `stage20.4a/E2E-REPORT-204A.md` | 24 条双账号验收 + 100×2 并发压测实测日志 |
| 性能报告 | `stage20.4a/PERFORMANCE-REPORT-204A.md` | 帧率、P95、draw call、区块重建、网络往返、成本预算 |
| 协作契约（过程文件） | `stage20.4a/CONTRACT-BRIEF.md` | 四路并行的唯一事实来源 |
| 基线与回滚记录 | `stage20.4a/BASELINE-204A.md` | 分支基线、生产版本、D1 备份、生产 schema |
| 迁移脚本 | `db/20261209_orbit3_world_v2.sql` | 20.4A 新增表 / 列 / 索引（**只可执行一次**；生产已执行） |
| **生产部署与验收报告** | `stage20.4a/PRODUCTION-TEST-REPORT-204A.md` | 部署实录、迁移核验、19 项生产核验、7 项浏览器核验、146 项回归、回滚方式 |
| 并发压测日志 | `stage20.4a/logs/orbit3-concurrency-*.json`、`orbit3-concurrency-latest.log` | 100 组同目标 + 100 组独立目标 + 50 组幂等 |
| 双账号截图 | `stage20.4a/screenshots/` | 两个浏览器上下文各一份 + 生产截图（05~08） |
| 生产回归报告 | `stage20.4a/PRODUCTION-E2E-REPORT-203B*.md`、`PRODUCTION-REGRESSION-203A.md` | 四套回归 e2e 在生产上的实测报告 |
| 生产核验脚本 | `test/orbit3-prod-verify.mjs` | 19 项只读生产核验（可复现，不写库） |
| 生产浏览器核验脚本 | `test/engine3d-204a-prod-guest.mjs` | 7 项游客模式生产浏览器核验（可复现） |

---

## 2. 本阶段做了什么（一句话）

**把「本地单人三维世界」升级为「服务端权威、可持久化、双方共享的情侣世界」**：客户端只负责渲染与输入，方块的最终状态由服务端裁决；情侣双方进入同一个世界，一方离线另一方仍可建设，重新进入拿到同一份世界状态；同时补齐了审计发现的越权洞、并发冲突与幂等缺口。

---

## 3. 20.4A-1 基础设施审计结论（三份审计）

### 3.1 认证 / 情侣 / 房间

- `currentAuth`（`src/session.js:115-133`）：cookie `wm_sid` → sha256 → `sessions` 表 → 校验 `revoked_at` / `expires_at` → 查 `users`（`status='active'`）。**服务端可完全校验会话**（30 天 TTL，滑动续期 60 分钟，HttpOnly / SameSite=Lax）。
- ⚠️ **残留信任边界（必须如实说明）**：本仓库唯一写 `sessions` 表的是 local-auth 路径；生产登录由 `src/index.js:117-136` 代理上游 `https://waimai-web.pages.dev` 并透传 `Set-Cookie`，**上游源码不在本机** → 「生产会话能否被 Worker 校验」在仓库内**无法自证**。20.4A 的全部服务端校验都建立在「`currentAuth` 能查到会话」这一前提上；生产上线前必须用真实生产会话做一次端到端验证。
- 情侣：`activeMember`（`src/couple.js:36-44`）要求成员与 `couple_spaces` 均为 active；`couple_members` 唯一部分索引保证一人一个 active 关系；解绑 = `POST /api/couple/dissolve`（`src/couple.js:362-395`，需当前密码）→ 置 `spaces.status='dissolved'`、`members.status='left'`。**解绑后旧会话仍有效但拿不到 active coupleId**（`/api/couple/me` → `state='unbound'`），历史仍可从 `/api/couple/archive` 读。
- `src/engine3d/multiplayer/index.mjs` 原本只是 30 行 `NOT_IMPLEMENTED` 骨架（joinSession / pushState），是 3D 同步协议的预留入口。

### 3.2 数据库与 orbit3 服务端

- 生产已存在 `orbit3_worlds` / `orbit3_chunks` / `orbit3_entities` 三表（**0 行**，无历史数据搬迁负担）。
- 审计发现的缺口（均已在本阶段补齐）：无操作日志表、无幂等表、无增量(edits)表、couple_id 可空不唯一、chunks/entities 无作者列、无 `(world_id,kind)` 索引。
- **主要越权洞（已修复）**：`src/orbit3-api.mjs` 原写法 `if (loaded.world.coupleId && loaded.world.coupleId !== coupleId) return NOT_MEMBER;` 在 `couple_id` 为 NULL 时**短路跳过校验** → 任意情侣成员可读写任何无主世界；且 `worldId` 完全由客户端指定。
- 其它缺口：请求体顶层从不经过反伪造校验；`ensureOrbit3World` 的 `ON CONFLICT ... DO UPDATE SET couple_id=COALESCE(...)` 允许改归属；无速率限制；首次位置上报无基线；actor 位置在命令校验前就落库（被拒命令也推进真值）。
- **规则分叉**：项目里并存 **3 套建造规则引擎**（客户端 `src/engine3d/building/rules.mjs`、客户端 `src/engine3d/building/protocol.mjs`、服务端 `src/orbit3-rules.mjs`）。本阶段已抽成**一份共享纯逻辑核心**（见 §5）。

### 3.3 客户端数据边界

- 引擎**全文不直接引用 localStorage**，只有 `src/engine3d/engine/index.mjs` 一处 `createLocalStore(worldId)` → provider 注入点天然干净。
- `src/engine3d` 内原本只有一处 `fetch`（`client/game.mjs` 读 `/api/world`，与三维数据无关）。
- `BuildSession` 已预留 `onCommand` 出站钩子与 `session.applyRemote(raw)` 入站入口 → 正是远端 provider 的天然接缝。
- HUD **没有**网络 / 存档状态位；`ENGINE_EVENTS` 无 net-state / save-state。均已补齐。

---

## 4. 世界类型与归属模型

| 类型 | worldId | 归属 | 存档位置 | 本阶段状态 |
|---|---|---|---|---|
| A 游客试玩 | 不进正式表 | 无 | 浏览器本地 | **已实现**（`LocalWorldProvider`，行为与 20.3B 一致） |
| B 个人世界 | `personal-<userId>` | `owner_user_id` | 服务端 D1 | **已实现**（未绑定情侣时自动落到个人世界） |
| C 情侣共享世界 | `couple-<coupleSpaceId>` | `couple_id` | 服务端 D1 | **已实现（本阶段重点）** |
| D 开发测试世界 | `dev-<slug>` | 无（需开关） | 服务端 D1 | **已实现，默认关闭**（`env.ORBIT3_DEV_WORLD=1` 才开放） |

**归属一律由服务端按登录会话 + 真实情侣关系推导，客户端传入的 `userId` / `coupleId` 一律视为伪造（UNTRUSTED）。**

生命周期：

- 世界不存在 → 按需初始化（世界 id **确定性推导** + 唯一部分索引 → 双方同时首次进入不会重复创建）。
- 刷新 / 重复登录 → 复用同一行，seed 不变，不重置存档。
- 一方离线 → 另一方照常建设（无在线状态耦合）。
- 情侣关系解除 → `archiveWorldsOfCouples` 把世界置 `archived`（**冻结/归档，不删除任何 chunk / 操作记录，不自动转移归属**）；旧会话因拿不到 active coupleId 而无法访问。
- 重新绑定其他情侣 → 新关系推导出新的 worldId，**读不到上一段关系的任何数据**。
- 归属转移 / 恢复关系后的处理 / 永久删除 → **按规格要求单独设计并等待产品负责人确认**，本阶段未实现。

---

## 5. 统一建造与拆除规则（避免客户端 / 服务端分叉）

新增 **`src/orbit3-rules-core.mjs`**（~820 行纯逻辑核心，无 three / 无浏览器 API / 无 D1，只依赖最小世界视图 `{get(x,y,z), inBounds?(x,y,z)}`）：

- 客户端 `src/engine3d/building/rules.mjs`（原 734 行）→ 重写为 **179 行薄封装**，import 共享核心并原样 re-export；
- 服务端 `src/orbit3-rules.mjs` → 改为薄封装，`validateOrbit3Command` 走同一核心；
- 新增 `test/orbit3-rules-parity.mjs`（**121 断言**）：32 条场景（place16 / remove11 / rotate5）逐条比对「结论一致」+「中性码一致」，另加距离×3、最近可见点、遮挡×2、DDA 命中面法线、可建白名单逐 id×16、不可破坏逐 id×16、拆除耗时逐 id×16。

**服务端本阶段新增的规则（客户端 0 变化）**：六面支撑校验（禁空中造块 → `NO_SUPPORT`）、水不可拆 → `LIQUID`、角色占位 → `ACTOR_OCCUPIED`、`rotate` 支持、逐格乐观锁 → `TARGET_CONFLICT`。
**客户端行为逐位不变**（20.3B / 20.3B-01 / 20.3B-02 的 177 / 94 / 51 / 140 条断言全绿即证据）。

---

## 6. 服务端世界权威控制

### 6.1 客户端职责（不变）

Three.js 渲染 / 镜头 / 输入手势 / 角色动画 / 建造预览 / 本地预测表现。

### 6.2 服务端职责（本阶段新增）

认证与访问权限 / 方块最终状态 / 世界修改规则 / 操作接受或拒绝 / 命令幂等 / 并发冲突处理 / 存档持久化 / 世界版本管理。

### 6.3 「先提交、后落地」

- 引擎的建造/拆除命令走 `BuildSession.preparePlace / prepareRemove / prepareRotate`（**只校验、造命令，不落地**）→ `provider.submit()` → **服务端确认后**才 `session.applyRemote()` 写入本地世界。
- 服务端拒绝 → 撤销临时预览 + 显示服务端中文原因（`build.lastError` + toast）。
- 断网 / 未确认 → 本地世界保持原样，**不伪装成已保存**。
- 游客模式（`LocalWorldProvider`）不受影响：本地即时落地 + 节流存档（`pendingSaveMs = 600`）。

### 6.4 距离与信任边界

放置 5 / 拆除 4 / 交互 2 格，全部集中在 `TUNING.range`，**客户端与服务端共用同一份配置**。
服务端距离校验的基准是**服务端记录的角色位置**（`orbit3_entities` 的 `actor:<userId>`），并做速度约束、位置连续性、上报间隔上限（5s）。
⚠️ **角色位置仍是客户端上报**：服务端只保证「不瞬移、不越界、与已接受位置连续」，**不能证明玩家真的站在那里**（服务端没有自己的移动/碰撞模拟）。这条信任边界在 `SECURITY-REPORT-204A.md` 中如实声明。

---

## 7. 服务端长按拆除机制

- `POST /api/orbit3/demolition/start` → 服务端校验目标 / 权限 / 位置 / 距离 / 视线，创建**有 TTL（60s）的拆除会话**，返回 `sessionId / requiredSeconds / earliestCompleteAt / expiresAt`。`requiredSeconds` 取自服务端 `TUNING`（草 0.45 / 泥土 0.55 / 木材 0.75 / 普通石材 1.05 / 坚硬石材 1.4），**不信任客户端耗时**。
- `POST /api/orbit3/demolition/complete` → 服务端再次检查会话状态、目标版本与全部规则 → 符合才正式拆除。
- 未到时长 → `REMOVAL_NOT_READY`（带 `requiredSeconds` / `elapsedSeconds`）；重复完成 / 过期 / 已取消 → 各自明确错误码；**基岩永远不可拆**（`BEDROCK_LOCKED`）。
- 客户端继续使用 20.3B-01 的目标锁定、模式状态机、12px 触屏容差与射线检测。

---

## 8. 并发控制与操作幂等

- **三层保证**：
  1. `operationId` 在世界内唯一（`orbit3_operations` 主键 `(world_id, operation_id)`）→ 重复提交返回既有结果，**不重复执行**；同 id 不同内容 → `OPERATION_MISMATCH` 拒绝。
  2. `targetRevision`（`orbit3_targets` 主键 `(world_id, cell_key)`）→ **同一格**的冲突由逐格 CAS 判定，败方 `TARGET_CONFLICT` + 当前版本号。
  3. `worldRevision` → 退化为**全局单调游标**（同步游标 / 快照恢复用），**不再**用世界级乐观锁取消合法的局部操作。
- 区块级 CAS：`read 最新 → 本地合并本批改动 → ON CONFLICT ... WHERE revision=期望`，失败则重读该块重试（≤5 次），只写**受影响区块**（不再整世界重写）。
- **远处无关方块发生变化，不会取消当前合法的拆除 / 放置**（这是本阶段修掉的关键回归）。
- 已接受的修改有明确权威顺序；并发请求不会导致世界状态覆盖。
- 预留但**未开放**的操作类型（`placeEntity` / `removeEntity` / `moveEntity` / `collectResource` / `placeBlueprint` / `interactEntity`）**一律明确拒绝**（`OPERATION_NOT_IMPLEMENTED`），不返回虚假成功。

---

## 9. 存档、快照与恢复

- 存储模型：**确定性基础地图 + 玩家修改增量 + 定期快照**（不每次上传整张地图；不在读取时逐条重放全量历史命令）。
- 写入路径唯一：逐格 CAS + 逐区块 CAS；`restoreWorldSnapshot` 为受控回滚（整块覆盖，不删行，仅授权操作）。
- 操作账本保留策略：`maybePruneOperations` 保留 7 天。
- 故障场景覆盖（见 §10 验收表第 20 条）：服务端写入成功但客户端未收到响应 → 客户端用**同一 operationId** 重试 → 幂等命中，不重复修改世界。
- 快照失败不会导致已确认成功的方块丢失（区块 CAS 失败 → 重读重试 → 仍失败则返回失败体，不返回虚假成功）。

---

## 10. 客户端接入（20.4A-3）

新增 `src/engine3d/world/`：

| 文件 | 职责 |
|---|---|
| `world-repository.mjs` | 抽象基类：`WORLD_REPO_KIND{LOCAL,REMOTE}`、`NET_STATE{guest,connecting,online,recovering,offline,conflict}`、`SAVE_STATE{idle,pending,saving,saved,error}`、统一状态事件 |
| `local-provider.mjs` | 游客试玩：本地存档，行为与 20.3B 完全一致；`isAuthoritative()=false` |
| `remote-provider.mjs` | 情侣共享：服务端权威；先提交后落地；本地 operationId 幂等回放；拆除走服务端会话；错误码 → 中文文案 |

**两种模式共用**同一套体素渲染 / 区块网格 / 碰撞寻路 / 建造预览 / 操作状态机 / 角色与猫 / 镜头与输入 —— **没有复制引擎，没有两套代码**（`src/engine3d/building/rules.mjs` 由 734 行降为 179 行薄封装即证据）。

正式世界进入流程：登录认证 → 确认情侣关系 → 服务端推导/初始化专属世界 → 拉取 seed / 快照 / 增量 → 建立客户端体素数据 → 加载角色场景 → 进入世界 → 建造/拆除等待服务端确认 → 只更新受影响区块与本地权威缓存。

**本阶段不要求实时 WebSocket 同步**（共享存档通过「进入时加载 + 操作响应中的增量 + 主动刷新」验证）；真正的实时推送留给 20.4B（协议已预留，见 §12）。

---

## 11. 20.4B 实时联网预留

- 消息契约：`world.snapshot` / `world.delta` / `world.operation.accepted` / `world.operation.rejected` / `player.join` / `player.leave` / `player.state` / `player.animation` / `entity.update` / `session.resync`（详见 `WORLD-PROTOCOL.md`）。
- 信封预留：消息序号、世界版本、操作 ID、会话 ID、协议版本、断线恢复游标。
- 明确区分**可靠世界修改事件**（持久化到 D1）与**高频临时角色状态**（不写 D1）。
- ⚠️ **本阶段不宣称「真实双人同屏」已实现**。

角色身份：保留现有男女角色与猫的正式 GLB，角色选择**不写死为浏览器顺序或登录先后**；同一用户在不同设备登录时以 `userId` 识别为同一逻辑玩家。猫咪目前仍是**本地行为**，已在文档中明确标注，未制造「两个看似同一只、实际不同步」的假共享宠物。

---

## 12. 安全、权限与成本控制

已测试并防护：未登录访问正式世界（401）、改 worldId 访问别人的世界（403）、伪造 coupleId / userId（UNTRUSTED）、解绑后旧会话继续访问（归属推导失效 + 世界归档）、无效或过期会话（401）、伪造角色位置超远建造（距离 + 反传送）、非法方块 ID、非法坐标 / NaN / Infinity、超大请求体（64KB / 64 条）、重复请求（幂等）、快速连续拆除（服务端拆除会话 + 闸门）、并发写入冲突（逐格 / 逐区块 CAS）、跨情侣数据泄露（403）。

- 限流：40 条 / 10 秒 / 用户（服务端）。
- 日志不记录密码、会话令牌或身份凭证。
- 成本预算见 `PERFORMANCE-REPORT-204A.md` 第 4 节。

**未覆盖 / 残留信任边界**（如实声明，不宣称完整防作弊）：

1. 角色位置由客户端上报，服务端只做速度 / 连续性 / 越界校验，**没有服务端移动模拟**；
2. 极端争用下逐区块 CAS 重试 5 次仍可能返回 409 CONFLICT（客户端需重试）；
3. 生产会话与上游 `waimai-web.pages.dev` 的兼容性**在仓库内无法自证**，上线前须用真实生产会话验证；
4. 服务端未做完整的支持面 / 级联拆除 / 家具多形状朝向（见 §14 已知问题）。

---

## 13. 界面与交互体验

- 保留软陶风格与横屏布局；新增轻量世界状态位（**不遮挡游戏画面**，`pointer-events:none`）：
  「游客试玩」「情侣共享世界」「正在连接」「正在保存」「已保存」「网络已断开」「正在恢复世界状态」「操作冲突，请重新选择目标」。
- 操作失败有明确反馈（服务端中文原因 + toast）。
- 20.3B-02 的 HUD 响应式布局保持不变（三种横屏尺寸重叠 0、文档不滚动），本阶段未做破坏性重排。

---

## 14. 20.3B 真机遗留验收（保留项，未做真机）

以下**仍需真实设备**验证，本阶段只提供浏览器模拟结果与待测清单，**不标记为真机通过**：

- 手机横屏实际触控热区；长按拆除 12 CSS px 容差；双指缩放与拆除手势冲突；跳跃与自动跨越手感；第一 / 第三人称镜头切换；真机帧率、内存与持续游玩稳定性。

新增**可关闭的开发性能面板**（`#btnDebug` 切换，默认隐藏）：FPS、P95 帧时间、Draw Call、三角面数量、区块数量与重建耗时、网络往返延迟、待确认命令数量、最近一次失败原因。数据全部来自真实采样，缺失时显示「—」，不造数。

---

## 15. 自动化验收结果

### 15.1 单元测试（本地，全绿）

| 文件 | 断言数 |
|---|---|
| `test/orbit3-rules-parity.mjs`（新增） | 121 |
| `test/orbit3-rules.mjs` | 125 |
| `test/orbit3-protocol.mjs`（新增） | 87 |
| `test/orbit3-world.mjs`（新增） | 116 |
| `test/engine3d-204a-provider.mjs`（新增） | 72 |
| `test/engine3d-build-rules.mjs` | 177 |
| `test/engine3d-demolition.mjs` | 94 |
| `test/engine3d-demolition-203b01.mjs` | 51 |
| `test/engine3d-demolition-203b02.mjs` | 140 |
| `test/engine3d-input.mjs` / `-203b01` / `-203b02` | 76 / 77 / 59 |
| `test/engine3d-camera.mjs` | 76 |
| `test/engine3d-jump.mjs` | 82 |
| `test/engine3d-chunksync.mjs` | 52 |
| `test/engine3d-bedrock.mjs` | 44 |
| `test/engine3d-world.mjs` | 40 |
| `test/engine3d-skeleton.mjs` / `materials` / `seams` | 31 / 30 / 18 |
| `test/engine3d-stage202b.mjs` / `stage202c.mjs` | 49 / 106 |
| `test/terrain-rules.mjs` | 24 |
| **合计（22 个文件）** | **1723 条断言，全绿** |

### 15.1.1 生产验收（已部署，2026-12-09 15:26 CST）

生产版本 `795131ee-e155-4379-83e8-61183a64b4c4`（回滚目标 `9557630f` = 20.3B-02）。

| 项目 | 结果 |
|---|---|
| 生产 D1 迁移 | 已执行 `db/20261209_orbit3_world_v2.sql`（**只执行一次**，6 张 orbit3 表齐备，orbit3_worlds 12 列） |
| 生产核验 | **19 / 19**（含 6 个 orbit3 端点未登录 401、跨会话鉴权前置、CSP、既有页面无回归） |
| 生产浏览器核验（游客模式） | **7 / 7**（provider=local、HUD「游客试玩」、**真实点击放置成功**、零 console error） |
| 生产回归 e2e | **146 / 0**（20.3A 51 + 20.3B 36 + 20.3B-01 25 + 20.3B-02 34） |
| 生产数据写入 | **零**（users 19 / sessions 184 / world_maps 4 前后一致；6 张 orbit3 表全 0 行） |
| 生产专属缺陷 | 1 处已当场修复并热修：`/api/orbit3/position` 未登录曾返回 400（body 校验先于鉴权）→ 改为**鉴权前置返回 401**，补回归断言 I8b |

> **情侣共享世界的双账号验收未在生产执行**：生产 `couple_spaces` 为 0 行（无任何真实情侣关系），
> 生产注册登录走上游代理、仓库内无可用凭证 —— 为避免把测试账号与测试情侣写进生产表，
> **未创建任何生产测试数据**。该链路已在独立预发布测试库完成 24/24 条真实 HTTP + 真实浏览器验收
> （见 §15.2 / `E2E-REPORT-204A.md`），生产侧的补测由产品负责人用两个真实账号执行。


### 15.2 并发压测（真实 HTTP，独立测试库）

| 场景 | 目标 | 实测 |
|---|---|---|
| 同目标冲突（双方同时放同一格） | ≥100 组 | **100 组有效迭代：恰好一方落地 100 组，双方都落地 0 组**（败方 OCCUPIED / TARGET_CONFLICT） |
| 独立目标并发（双方各改各的） | ≥100 组 | **100 组有效迭代：双方都成功 100 组，冲突 0**（P4 修复前为 46/100） |
| 幂等（同一 operationId 重复提交） | ≥50 组 | **50 组：duplicate 命中 50/50，worldRevision 未二次推进** |

日志：`stage20.4a/logs/orbit3-concurrency-*.json` + `orbit3-concurrency-latest.log`。

### 15.3 双账号验收（24 条）

见 `stage20.4a/E2E-REPORT-204A.md` 与本节速览表（Lead 侧浏览器实跑 `test/_lead204a.mjs` 13/13 全绿：未登录 401、跨情侣读 403、跨情侣写 403、双方各自世界、双方同世界、服务端确认后落地、另一方重新进入可见、刷新后可见、零控制台错误）。

### 15.4 回归

20.3B-01 / 20.3B-02 / 20.3B 的既有 e2e 全部保持全绿（详见 `E2E-REPORT-204A.md`）：

| 套件 | 结果 |
|---|---|
| `test/engine3d-build-e2e.mjs`（20.3A 回归） | **51 passed / 0 failed** |
| `test/engine3d-203b-e2e.mjs` | **36 passed / 0 failed** |
| `test/engine3d-203b01-e2e.mjs` | **25 passed / 0 failed** |
| `test/engine3d-203b02-e2e.mjs` | **34 passed / 0 failed** |

业务侧回归套件（`test/build-flow.mjs`、`couple-flow.mjs`、`life-flow.mjs`、`world-flow.mjs`、`pet-flow.mjs`、`farm-flow.mjs`）在本阶段独立测试库（8788）上**全部 ALL … FLOW PASSED**。

> `test/farm-flow.mjs` 曾长期失败（`FAIL setup fetch failed` / ECONNRESET），本阶段**已修复**：根因是它的 `d1()` 辅助函数用 `spawnSync` 同步执行 `wrangler d1 execute`，阻塞事件循环数秒，服务端的 keep-alive 连接在这段时间被回收，下一次 `fetch` 复用失效连接即报 ECONNRESET。修复方式是在测试客户端加**网络层重试**（GET 可重试；带 body 的 POST 仅在 `ECONNREFUSED`（连接根本没建起来）时重试，避免重复写入），并要求 `ORBIT_STATE_DIR` 指向被测服务正在使用的状态目录。断言一字未改。

---

## 16. 性能

见 `stage20.4a/PERFORMANCE-REPORT-204A.md`（帧率、P95、draw call、区块重建、网络往返、请求体规模、D1 读写成本预算）。

---

## 17. 已知问题与未完成项

| # | 问题 | 影响 | 计划 |
|---|---|---|---|
| 1 | 角色位置仍由客户端上报，服务端无移动模拟 | 位置类作弊无法根除 | 20.4B / 后续阶段引入服务端角色控制器时根治 |
| 2 | 生产会话与上游登录的兼容性仓库内无法自证 | 情侣世界链路的**生产**双账号验收尚未执行 | **已上线**：需产品负责人用两个真实账号建立情侣关系后，在生产跑一次双账号验收（生产 `couple_spaces` 现为 0 行，无任何真实情侣关系；为避免污染正式表，本次部署**未创建任何生产测试数据**） |
| 3 | 极端争用下仍可能 409 CONFLICT | 极低概率的操作失败 | 客户端加重试；后续可引入 Durable Object 协调 |
| 4 | 服务端未做级联拆除 / 支持面完整性 / 家具多形状朝向 | 部分建造组合服务端与客户端结论不同 | 20.4B 补齐，共享规则核心已预留 |
| 5 | 未实现实时双屏同步 | 双方需刷新才能看到对方改动 | 20.4B（协议已预留） |
| 6 | 未做真机验收 | 触控 / 帧率 / 内存无真机结论 | 需要真实设备 |
| 7 | `dev-` / `local-` 前缀开发世界默认关闭 | 本地测试需显式开 `ORBIT3_DEV_WORLD=1` | 已在迁移方案中说明 |
| 8 | 单次命令的落库顺序是「逐格 target-CAS → 逐区块 chunk-CAS → worldRevision 游标自增」，**非原子** | 若最后一步游标自增失败（真实 D1 写入故障），方块已经写进区块表但游标没推进；客户端收到的是**失败**（不返回虚假成功），且操作未写入幂等台账 | 已如实记录并由 e2e 故障注入用例覆盖（`case 19`：注入 BEFORE UPDATE 触发器 → 服务端返回失败 → 撤销后新格可正常写入）。彻底解法是「区块写 + 游标自增合并进同一个 D1 batch 事务」，留给 20.4B |

---

## 18. 20.4B 接入方案（下一阶段建议）

1. **实时通道**：复用既有 `CoupleRoom` Durable Object（`src/room.js`，一个情侣一个 DO 实例，`env.ROOMS.idFromName(couple_id)`）承载 `world.delta` / `player.state` / `entity.update`，**世界修改事件仍走 D1 权威路径**，DO 只做广播与游标。
2. **断线恢复**：`session.resync` 携带客户端最后游标（worldRevision + 消息序号），服务端补发增量。
3. **玩家身份**：以 `userId` 为稳定逻辑身份，角色资产由用户设置映射到既有 GLB（不新增模型）。
4. **共享宠物**：把猫升级为 `WorldEntity`（稳定实体 ID + 权威状态），避免造出两个不同步的假共享宠物。
5. **协调器**：若 409 冲突率上升，评估「一世界一 Durable Object」做命令串行化（D1 仍是持久化真值）。
6. **成本**：角色状态类高频消息只走 DO 内存 + 批量落盘，禁止每帧写 D1。

---

## 19. 交接包与提交

- 分支：`feature/20.4a-authoritative-world`（自 `feature/20.3b02-playtest-fixes` 切出）。
- **合并状态**：PR #1~#5 **已于 2026-12-09 16:25 CST 全部合并**
  （因每条 PR 的 base 都指向链的上一环，按**级联反序 #5 → #4 → #3 → #2 → #1** 执行，
  使每一层基线分支最终都包含完整链路）；随后 `orbit-3.0` 并入默认分支 `master`（PR #6）。
  **线上代码不受合并动作影响** —— 生产是用 `wrangler deploy` 从工作副本直接发布的。
- 提交：见第 11 节的提交记录表（20.4A-1 / -2 / -3 / -4 各一次独立提交），外加一次部署收尾提交。
- 交接文档：`docs/HANDOFF.md`（顶部新增 20.4A 节）、`docs/DEVELOPMENT_STATUS.md`（末尾新增阶段补充节）。
- **已部署生产**：版本 **`795131ee-e155-4379-83e8-61183a64b4c4`**（2026-12-09 15:26 CST，100% 流量），
  **回滚目标 `9557630f-322b-4caa-9a68-d1babc887db8`（20.3B-02）**；
  上传包 17,689.45 KiB / gzip 12,609.60 KiB。
- **生产 D1 已执行迁移**：`db/20261209_orbit3_world_v2.sql`（**只执行一次**，纯新增列 / 索引 / 表，
  无 DELETE / DROP，不改写任何既有行）→ `orbit3_worlds` 由 7 列扩到 12 列，
  新增 `orbit3_operations` / `orbit3_targets` / `orbit3_demolition_sessions`。
  **部署与迁移未向生产库写入任何一行数据**（users 19 / sessions 184 / world_maps 4 前后一致，
  6 张 orbit3 表全部 0 行）。
- 生产核验 **19/19**、浏览器核验 **7/7**、生产回归 e2e **146/0**，实录见
  `stage20.4a/PRODUCTION-TEST-REPORT-204A.md`。
