# ORBIT 3.0 · 第 20.4B 阶段架构说明（ARCHITECTURE-204B）

> 阶段：**20.4B 双人实时联网与共同建造系统**
> 分支：`feature/20.4b-realtime-multiplayer`（基线 `d99148b` = 20.3A~20.4A 全链路已并入 master）
> 生产版本（回滚目标）：`795131ee-e155-4379-83e8-61183a64b4c4`（20.4A）
> 文档状态：随实现同步更新；**本阶段尚未部署生产，等待授权**。

---

## 0. 一句话架构

> 20.4A 把「世界真值」交给服务端（权威建造、持久化、幂等、冲突）；20.4B **不新增第二套世界**，而是给同一个权威世界接上一条**实时旁路**：WS 房间负责**谁在线、彼此看见什么、刚发生了什么**，D1 仍是唯一的方块真值来源。

---

## 1. 分层总览

```
┌──────────────────────────── 浏览器 A（情侣甲） ────────────────────────────┐
│  Three.js 引擎 src/engine3d/**（20.3A~20.4A 同一套，未复制）               │
│    ├─ LocalWorldProvider（游客：本地存档，isAuthoritative=false）           │
│    ├─ RemoteWorldProvider（正式情侣世界：HTTP 拉取 + 命令提交，权威）        │
│    └─ MultiplayerSession / NetClient（20.4B 新增）                        │
│          ├─ 远端玩家 RemotePlayer[]（插值/外推/动画，不吃本地输入）          │
│          └─ 远端宠物实体（entity.*，服务端权威 id）                         │
└───────────────┬──────────────────────────────┬────────────────────────────┘
                │ HTTP /api/orbit3/*（世界真值）  │ WebSocket /api/world/ws（实时旁路）
                ▼                              ▼
┌──────────────────────────── Worker ────────────────────────────┐
│  src/index.js dispatcher                                         │
│   ├─ /api/orbit3/*  → handleOrbit3Request（20.4A，Lead 独占）   │
│   └─ /api/world/ws  → handleWorldRoom（20.4B 鉴权闸门）           │
│        currentAuth → findActiveCouple → worldId 服务端推导         │
│        └─ WORLD_ROOMS.idFromName(worldId).fetch(request) 升级     │
├───────────────────────────────────────────────────────────────────┤
│  Durable Object: WorldRoom（一个 worldId = 一个房间）             │
│   ├─ 连接表 byUser / bySession（同账号单连接接管）                 │
│   ├─ 玩家状态（内存，不逐帧写 D1）                                │
│   ├─ 实体表 entities（宠物，唯一 entityId 含 worldId）            │
│   └─ 消息路由：session.* / player.* / world.* / entity.* / inter.*│
├───────────────────────────────────────────────────────────────────┤
│  D1（唯一真值）                                                  │
│   orbit3_worlds / orbit3_chunks / orbit3_targets /                │
│   orbit3_operations（增量账本）/ orbit3_entities /                │
│   orbit3_demolition_sessions                                     │
└───────────────────────────────────────────────────────────────────┘
```

---

## 2. 为什么新建 `WorldRoom` 而不复用 `CoupleRoom`

| 维度 | `src/room.js` · CoupleRoom | `src/world-room.js` · WorldRoom（20.4B 新建） |
|---|---|---|
| 世界形态 | 2.5D 2D 网格地图（`MAPS` 16×10 / 8×6 / 24×16） | 3D 体素世界（32×16×32，16³ chunk） |
| 坐标 | `mapId / x / y / facing / pose / clientSeq` | `position{x,y,z} / rotation / velocity / movementState / animationState / sequence / worldRevision` |
| 动作集 | `POSES={idle,walk,run,sit,use,wave,hug,hand,photo}` | `PLAYER_ANIMATIONS`（Idle/Walk/Run/Jump/Wave…）+ `PLAYER_ACTIONS` |
| 权威世界 | 无（2.5D 地图状态整包放 DO storage） | 世界真值在 D1；房间只做协调与广播 |
| 版本语义 | 无 worldRevision / targetRevision | 全套（与 20.4A 同一套版本体系） |
| 房间键 | `couple_id` | `worldId`（= `couple-<coupleSpaceId>`，服务端推导） |

**结论**：两者承载的语义完全不同，强行合并会把 2.5D 农场/小屋/拍照业务拖进三维世界模型。`src/room.js` **本次一个字未改**（2.5D 业务零回归）。拆分的代价是多一个 DO 类（`[[migrations]] tag="v2"`，追加式，不影响 v1），换来的是三维房间模型可以独立演进、且 2.5D 侧零风险。

---

## 3. 房间标识与隔离

- **房间键 = worldId**，由服务端推导：`world.coupleWorldId(couple.coupleId)` → `couple-<coupleSpaceId>`。
- 客户端**可以**在 URL 里带 `worldId`，但**只用于一致性校验**：与推导值不符 → **403 FORBIDDEN_WORLD**；客户端**不能**指定归属。
- 归属链：登录会话 `wm_sid` → `currentAuth` → `store.findActiveCouple(env, userId)`（要求 `couple_spaces.status='active'` 且 `couple_members` 属于该用户）→ 情侣关系不存在/已解除 → **403 NOT_MEMBER「匹配之后才能一起进入这个世界」**。
- **不同情侣 → 不同 worldId → 不同 DO 实例**（`idFromName` 是名字派生 ID）。玩家位置、动画、建造事件、在线状态、宠物实体**天然不跨房间**（DO 实例彼此不可见）。
- **解绑即踢线**：每次心跳复查 session 有效性与情侣关系；失效 → `session.replaced` + `close(4003)`。

---

## 4. 权威链路的唯一性（20.4B 的第一原则）

> **WebSocket 不新建建造接口。**

```
客户端世界命令
   └─ RemoteWorldProvider.submit()  →  HTTP POST /api/orbit3/build
                                        └─ world.executeBatch()（20.4A）
                                             ├─ operationId 幂等查表
                                             ├─ 逐格 targetRevision CAS（orbit3_targets）
                                             ├─ 拆除会话闸门
                                             ├─ 世界真值规则校验（共享规则核心）
                                             └─ 逐区块 CAS 落盘 + worldRevision 自增
   ← 20.4A 中文错误码 / accepted
```

房间内的 `world.command`（WS 通道）也**调用同一个 `world.executeBatch`**，不写第二套判定：

```
WS world.command
   └─ WorldRoom → world.executeBatch(this.env, {...})
        ├─ 成功 → 广播 world.delta（worldRevision + cells + operationId + actorUserId）
        └─ 失败 → world.operation.rejected（带 20.4A 中文文案）
```

**含义**：距离、视线、六面吸附、基岩保护、目标占用、拆除耗时、目标版本、幂等——这些规则**只有一份实现**（`src/orbit3-rules-core.mjs`，客户端与服务端共同 import），并有 `test/orbit3-rules-parity.mjs`（121 断言）保驾。20.4B **没有新增任何一条建造规则**。

---

## 5. 两类消息、两种可靠性策略

规格 §5 明确要求「可靠世界修改事件」与「高频临时角色状态」分开处理。本阶段落地为：

| | 世界修改 | 玩家状态 |
|---|---|---|
| 消息 | `world.command` / `world.delta` / `world.operation.accepted|rejected` / `world.snapshot` / `world.resync` | `player.state` / `player.animation` / `player.action` / `player.presence` |
| 可靠性要求 | **必须可靠且可恢复** | **允许丢弃旧值、允许降频** |
| 载体 | D1 `orbit3_operations` 账本（`resulting_revision` = 全局 worldRevision） | DO 内存；位置按 `playerStatePersistMs=5000ms` 节流落 `orbit3_entities` |
| 客户端策略 | 幂等去重 + 版本连续性 + 缺口补齐 + 必要时整包重拉 | 按 `sequence` 排序，**丢弃过期乱序旧状态**；超出外推上限即停住 |
| 断线后 | 用 `since=lastRevision` 补齐增量 | 不补（本来就只是瞬时表现），重连后由快照/增量重建 |

**「不逐帧写 D1」**：玩家位置只存在 DO 内存；每 5s（`playerStatePersistMs`）节流落一次 `orbit3_entities(entity_id='actor:<userId>', kind='actor')`，**复用同一行**，不新建表。

---

## 6. 客户端模型

```
MultiplayerSession（src/engine3d/multiplayer/index.mjs）
 ├─ NetClient（net-client.mjs）   连接管理：URL 推导 / 状态机 / 退避重连 / RTT / 收发计数
 ├─ RemotePlayer[]（remote-player.mjs） 远端玩家表现：缓冲 / 插值 / 外推 / 动画 / 纠正
 └─ 上传节流：运动中 stateUploadIntervalMs(90ms≈11Hz) / 静止 idleStateIntervalMs(500ms≈2Hz)
```

- **远端玩家不吃本地输入**：`RemotePlayer` 的状态**只**由网络消息更新，绝不订阅键盘/摇杆/鼠标。
- **本地角色不等服务器**：本地移动立即响应，服务器只做反传送与连续性约束。
- **远端玩家不入本地寻路**：远端角色不会自己走，也不会抢占本地点击寻路目标。
- **动画由状态驱动**：`movementState`（Idle/Walk/Run/Jump/Land）→ 动画；一次性动作按 `eventId` 去重，避免重播。
- **断线不无限行走**：外推超过 `extrapolationLimitMs(200ms)` → 位置停住、速度归零、`movementState=idle`。

---

## 7. 配置唯一来源

| 类别 | 唯一来源 | 说明 |
|---|---|---|
| 协议（消息类型、信封、错误码、payload 规格） | `src/engine3d/multiplayer/protocol.mjs` | 服务端 `src/world-room.js` 与客户端 `net-client.mjs` **共同 import** |
| 协议版本 | `NET_PROTOCOL_VERSION = "orbit3-realtime/v1"` | 客户端本地副本已删除，统一 import |
| 网络参数（心跳、退避、插值、节流、上限） | 同上的 `NET_CONFIG` | `src/engine3d/config/tuning.mjs` 的 `network` 区**已删除**（避免两处漂移） |
| 建造规则 | `src/orbit3-rules-core.mjs` | 客户端与服务端共同 import（20.4A 建立） |
| WS 路径 | `/api/world/ws` | 唯一 canonical 路径 |

---

## 8. 会话与多设备策略

- **一个账号在一个世界内只控制一个逻辑玩家实体**：`playerId = "p_" + userId`。
- **新连接接管旧连接**：旧连接先收 `session.replaced`，再 `close(4001,"replaced")` → 旧设备进入只读/退出，不会出现同一用户两个正式角色。
- **恢复窗口**：断线后 120s（`sessionResumeTtlMs`）内可 `session.resume` → `session.resync`；超过窗口 → `session.replaced`（SESSION_EXPIRED「断线时间太久，请重新进入房间」）+ `close(4004)`，客户端重新 `session.join`。
- **令牌不进 URL**：WS 握手复用同源 cookie `wm_sid`，服务端 `currentAuth` 直接校验，**没有把长期令牌写进 URL / 日志 / 前端调试信息**。

---

## 9. 共享宠物骨架

- 实体 id 强制形如 `<worldId>:pet:<playerId>` → **必须含 worldId**，跨世界的实体既改不动也删不掉。
- `entity.spawn/update/remove` 是**服务端消息**，客户端主动发 → `NOT_ALLOWED`。
- 状态字段齐备：`{ ai, behaviorShared, ownerUserId, followTarget, animation, home }`。
- 玩家进房生成自己的宠物；玩家离线收走宠物。
- **诚实边界**：`ai="pending-shared"`、`behaviorShared=false` → 当前跟随为**占位实现**（贴玩家位置），**不是完整共享宠物 AI**；共享行为决策留待 20.4C。**绝不允许把两只各走各的本地猫标注为正式共享宠物。**

---

## 10. 既有模块处置表

| 模块 | 处置 | 理由 |
|---|---|---|
| `src/room.js`（CoupleRoom） | **零改动** | 2.5D 业务房，与三维世界语义不同 |
| `src/engine3d/multiplayer/index.mjs` | 由 30 行 `NOT_IMPLEMENTED` 空壳改为真实入口 | 20.4B 起不再是骨架（`test/engine3d-skeleton.mjs` 同步如实更新） |
| `src/engine3d/building/rules.mjs` | 零改动（20.4A 已薄封装共享核心） | 规则不分叉 |
| `src/engine3d/engine/index.mjs` | 接入 provider + MultiplayerSession | 同一套引擎，不复制 |
| `src/engine3d/config/tuning.mjs` | 删除 `network` 区 | 避免与 `NET_CONFIG` 漂移 |

---

## 11. 已知限制（诚实声明）

1. **玩家位置仍是客户端上报** —— 服务端只做速度/连续性约束的反传送，**不是可信证据**。没有完整服务端物理模拟，**不得宣称已实现完整防作弊**。
2. **宠物行为未共享** —— 只有实体骨架与跟随占位。
3. **DO 房间状态与 D1 世界真值不同步** —— 房间内存态是「谁在线/看见什么」的短期态；方块真值永远以 D1 为准。
4. **`world.delta` 按批次整发**，未按 chunk 分片；靠 `maxMessageBytes=32768` 兜底，超限需截断并让客户端补齐（**不允许静默丢格子**）。
5. **生产会话兼容性仓库内无法自证** —— 生产登录代理上游为 `waimai-web.pages.dev`；失败模式是「一律 401」（安全但不可用）。
6. **极端争用仍可能 409** —— 20.4A 的逐格 CAS 语义正确，但两个 DO 实例写同一世界不会互斥（见 §12）。

---

## 12. 20.4B 顺带处理的技术债

20.4A 已知问题里，20.4B 的房间架构正好能治两个：

| 20.4A 债务 | 20.4B 的治法 | 状态 |
|---|---|---|
| 单次命令落库非原子（target-CAS → chunk-CAS → revision 自增，游标自增失败时方块已落库但客户端收到失败） | DO 编排把区块写与游标自增合并进**同一 D1 batch 事务** | 待办（见 `WORLD-CONSISTENCY.md`） |
| 极端争用 409（进程内存锁不是分布式锁） | 一个 worldId 一个 DO ⇒ **同世界写入天然单点串行** | 待办 |
| 客户端区块缓存 LRU | 增量只重建受影响 chunk | 部分（`applyCells` 标脏已实现） |

---

## 13. 交付物映射

| 文档 | 内容 |
|---|---|
| `REPORT-204B.md` | 阶段总报告、交付清单、已知问题 |
| `ARCHITECTURE-204B.md` | 本文 |
| `NETWORK-PROTOCOL.md` | 信封、27 种消息、错误码、NET_CONFIG、会话安全 |
| `MULTIPLAYER-SYNC.md` | 玩家状态同步、插值/外推/纠正、动画同步 |
| `WORLD-CONSISTENCY.md` | 版本体系、增量/账本、快照锚点、冲突处理 |
| `NETWORK-PERFORMANCE.md` | 帧时、网络往返、消息频率实测 |
| `SECURITY-REPORT-204B.md` | 威胁模型、信任边界、越权/重放/限流 |
| `E2E-REPORT-204B.md` | 30 条双客户端验收 + 并发/弱网/长跑 |
| `MOBILE-TEST-REPORT.md` | 移动端适配与真机待测清单 |
| `SERVER-COST-ESTIMATE.md` | 消息量、流量、D1 读写与成本预算 |
