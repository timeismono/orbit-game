# ORBIT 3.0 · 第 20.4B 阶段 · 实时通信协议（NETWORK-PROTOCOL）

> **唯一事实来源是代码**：`src/engine3d/multiplayer/protocol.mjs`（客户端与服务端**共享同一份**，由服务端打包进 Worker、客户端打包进 `dist/game.js`）。
> 本文件描述该模块导出的契约，**不重复定义常量**；如两者不一致，以代码为准并修正本文件。

---

## 1. 协议标识与版本

| 项 | 值 | 说明 |
|---|---|---|
| 协议版本 | `NET_PROTOCOL_VERSION = "orbit3-realtime/v1"` | 信封必带，版本不兼容直接拒绝 |
| 兼容版本集合 | `NET_SUPPORTED_PROTOCOL_VERSIONS` | 演进时在这里并列旧版本 |
| 世界命令协议 | `ORBIT3_PROTOCOL_VERSION = "orbit3-world/v1"`（20.4A 传输层） | `world.command` 载荷里的 `commands[]` 走这一层校验 |

**两层协议的关系**：
- **实时层**（本文件）= 客户端 ↔ 房间 的线上传输格式。
- **传输层**（`src/orbit3-protocol.mjs`，20.4A）= 客户端 ↔ HTTP 权威接口 的建造命令格式。
- `world.command` 消息的 `payload.commands[]` **直接复用 20.4A 的 WorldCommand 形状**，
  由 `validateWorldCommandShape` 逐条校验 → **权威建造只有一套命令模型、两套传输通道**。

---

## 2. 统一信封

```jsonc
{
  "protocolVersion": "orbit3-realtime/v1",
  "messageType":     "player.state",
  "messageId":       "msg_lx3k2j_1_a7f9",   // 全局唯一，单次消息标识
  "worldId":         "couple-cpl_xxxxxxxx",  // 服务端推导后回填；客户端不得自报
  "sessionId":       "sess_xxxxxxxx",        // 房间会话标识，用于断线恢复
  "sequence":        128,                    // 单调递增序号（按方向各自计数）
  "worldRevision":   4096,                   // 世界全局变更游标
  "payload":         { /* 按消息类型的字段规格 */ }
}
```

### 2.1 信封校验（`validateEnvelope`）

| 校验项 | 失败码 |
|---|---|
| 非对象 / 缺 `protocolVersion` / `messageId` 非法（空或 >128） | `INVALID_ENVELOPE` |
| `protocolVersion` 不在兼容集合 | `PROTOCOL_VERSION_MISMATCH` |
| `messageType` 不在全集 | `UNKNOWN_MESSAGE_TYPE` |
| `worldId` / `sessionId` 非字符串或 >128 | `INVALID_ENVELOPE` |
| `sequence` / `worldRevision` 非整数或 <0 | `INVALID_ENVELOPE` |
| `payload` 非对象 | `INVALID_PAYLOAD` |
| 载荷字段不合规 | `INVALID_PAYLOAD` |

### 2.2 载荷校验（`validatePayload`）三层

1. **反伪造**：客户端可发的消息类型里出现 `FORBIDDEN_CLIENT_PAYLOAD_FIELDS`
   （`userId` / `user_id` / `coupleId` / `couple_id` / `ownerUserId` / `actorUserId` / `worldType` /
   `worldRevision` / `revision` / `seed` / `serverTime` / `status` / `token` / `sessionToken` / `wm_sid` /
   `password` / `passwordHash`）→ **`UNTRUSTED`**（在字段白名单检查之前判定，给出更明确的错误码）。
2. **字段白名单**：出现 schema 未定义的字段 → `INVALID_PAYLOAD`（`不允许的字段：xxx`）。
3. **逐字段类型/范围**：见 §4。

> **要点**：客户端**不能**在 `player.state` 里带 `userId` —— 身份一律由服务端按**连接绑定的会话**归属。
> 同理 `worldRevision` 由服务端填，客户端报的是自己的 `sequence`。

### 2.3 消息大小与解析（`parseIncoming`）

- 字节上限 `NET_CONFIG.maxMessageBytes = 32 KiB`（`messageBytes()` 按 UTF-8 精确计算）→ 超限 `MESSAGE_TOO_LARGE`，**不做分片**。
- 非法 JSON → `BAD_JSON`。
- 支持 `string` / `Uint8Array` / `ArrayBuffer` / `{byteLength}`（Worker 的 WS 消息就是二进制或字符串）。

---

## 3. 消息类型全集

### 3.1 连接与会话

| 类型 | 方向 | 载荷字段（required 标注 *） |
|---|---|---|
| `session.join` | C→S | `playerName`(≤24)、`lastKnownRevision`(int≥0) |
| `session.accepted` | S→C | `playerId`*、`worldId`*、`serverTime`*、`worldRevision`*、`protocolVersion`*、`players[]`、`entities[]` |
| `session.rejected` | S→C | `code`*、`message`* |
| `session.resume` | C→S | `sessionId`*、`lastWorldRevision`(int≥0) |
| `session.resync` | S→C | `worldRevision`*、`players[]`、`entities[]` |
| `session.replaced` | S→C | `code`、`message` |
| `heartbeat.ping` | C→S | `clientTime`(int≥0) |
| `heartbeat.pong` | S→C | `serverTime`*、`clientTime`* |

### 3.2 玩家状态

| 类型 | 方向 | 载荷字段 |
|---|---|---|
| `player.join` | S→C | `userId`*、`name`(≤24)、`position`(vector) |
| `player.leave` | S→C | `userId`* |
| `player.state` | C→S / S→C | `position`(vector)*、`rotation`(vector)、`velocity`(vector)、`sequence`(int≥0)、`moving`(bool) |
| `player.animation` | C→S / S→C | `animation`(enum)*、`sequence`(int≥0)、`duration`(int≥0) |
| `player.action` | C→S / S→C | `action`(enum)*、`targetUserId`(≤64)、`sequence`(int≥0) |
| `player.presence` | S→C | `userId`*、`online`(bool)、`players[]` |

### 3.3 世界状态

| 类型 | 方向 | 载荷字段 |
|---|---|---|
| `world.snapshot` | S→C | `worldRevision`(int≥0)*、`players[]`、`entities[]` |
| `world.delta` | S→C | `worldRevision`*、`cells[]`*（≤4096）、`operationId`(≤128)、`actorUserId`(≤64) |
| `world.command` | C→S | `protocol`(≤32)、`commands[]`*（≤64 条，逐条走 20.4A `validateWorldCommandShape`） |
| `world.operation.accepted` | S→C | `operationId`(≤128)、`worldRevision`(int≥0)、`cells[]` |
| `world.operation.rejected` | S→C | `operationId`(≤128)、`code`*、`message`* |
| `world.resync` | S→C | `worldRevision`*、`players[]`、`entities[]` |

### 3.4 实体（共享宠物骨架）

| 类型 | 方向 | 载荷字段 |
|---|---|---|
| `entity.spawn` | S→C | `entityId`*、`kind`*、`position`(vector)、`state`(object) |
| `entity.update` | S→C | `entityId`*、`position`(vector)、`state`(object) |
| `entity.remove` | S→C | `entityId`* |

### 3.5 互动事件

| 类型 | 方向 | 载荷字段 |
|---|---|---|
| `interaction.request` | C→S | `interactionId`*、`kind`(enum)*、`targetUserId`(≤64)、`targetEntityId`(≤128) |
| `interaction.accepted` | S→C | `interactionId`* |
| `interaction.rejected` | S→C | `interactionId`*、`code`*、`message`* |
| `interaction.completed` | S→C | `interactionId`* |

### 3.6 方向规则

- `CLIENT_MESSAGE_TYPES` = `session.join` / `session.resume` / `heartbeat.ping` / `player.state` /
  `player.animation` / `player.action` / `world.command` / `interaction.request`。
- **服务端类型被客户端冒用 → `NOT_ALLOWED`**（明确拒绝，不静默丢弃）。
- `SERVER_MESSAGE_TYPES` = 全集减去客户端类型。

### 3.7 枚举

- `PLAYER_ANIMATIONS` = idle / walk / run / jump / sit / wave / hug / pet / sleep / eat / play / dance
- `PLAYER_ACTIONS` = wave / hug / hand / pet / photo / sit / stand / give / follow / stop
- `INTERACTION_KINDS` = wave / hug / hand / pet / photo / give

---

## 4. 错误码

| 码 | 中文文案 |
|---|---|
| `BAD_JSON` | 无法读取消息内容 |
| `MESSAGE_TOO_LARGE` | 消息太长，已被拒绝 |
| `UNKNOWN_MESSAGE_TYPE` | 不认识的消息类型 |
| `INVALID_ENVELOPE` | 消息信封格式非法 |
| `PROTOCOL_VERSION_MISMATCH` | 协议版本不兼容，请刷新页面 |
| `INVALID_PAYLOAD` | 消息内容格式非法 |
| `NOT_ALLOWED` | 这条消息不能由客户端发送 |
| `UNTRUSTED` | 消息携带了不允许自报的数据 |
| `NOT_AUTHENTICATED` | 请先登录 |
| `NOT_MEMBER` | 匹配之后才能一起进入这个世界 |
| `FORBIDDEN_WORLD` | 不能进入别人的世界 |
| `NOT_JOINED` | 还没有加入房间 |
| `SESSION_REPLACED` | 这个账号已在别处登录 |
| `SESSION_EXPIRED` | 登录已过期，请重新登录 |
| `RATE_LIMITED` | 发送太频繁，请稍后再试 |
| `UNKNOWN_OPERATION` | 找不到对应的操作 |
| `INTERNAL_ERROR` | 服务端处理失败 |

> 建造类失败码（`OCCUPIED` / `TARGET_CONFLICT` / `OUT_OF_REACH` / `OCCLUDED` / `BEDROCK_LOCKED` / `NO_SUPPORT` 等）
> **沿用 20.4A 的 `ORBIT3_CODES`**，不在这张表里重复定义。

---

## 5. 网络参数（`NET_CONFIG` —— 唯一来源）

| 参数 | 值 | 说明 |
|---|---|---|
| `maxMessageBytes` | 32 KiB | 单条消息上限，超限直接拒绝 |
| `heartbeatIntervalMs` | 15 s | 客户端心跳间隔 |
| `heartbeatTimeoutMs` | 45 s | 服务端判定连接失活 |
| `stateUploadIntervalMs` | 90 ms（≈11 Hz） | 移动状态上传（规格 10–15 Hz） |
| `broadcastIntervalMs` | 70 ms（≈14 Hz） | 服务端广播（规格 10–20 Hz） |
| `idleStateIntervalMs` | 500 ms（2 Hz） | 静止降频 |
| `interpolationBufferMs` | 140 ms | 客户端插值缓冲（规格 100–180 ms） |
| `extrapolationLimitMs` | 200 ms | 外推上限（规格 150–250 ms） |
| `maxCommandsPerBatch` | 64 | 单批世界命令上限（与 20.4A 一致） |
| `maxMessagesPerSecond` | 120 | 单连接消息速率上限 |
| `maxStateMessagesPerSecond` | 30 | 玩家状态消息单独计数 |
| `playerStatePersistMs` | 5 s | 玩家位置落库节流（**绝不逐帧写 D1**） |
| `sessionResumeTtlMs` | 120 s | 断线恢复窗口 |

> **所有数值都是初始调试参数**，规格 §08 明确「不是最终固定值」，须集中配置并按真实网络环境调整。
> 后续新增项（重连退避、纠正阈值、LOD 距离等）同样只加在这一个对象里。

---

## 6. 会话与连接安全

### 6.1 建立连接

```
浏览器  ──(同源 cookie wm_sid)──►  GET /api/world/ws
                                          │
                        Worker: currentAuth(request, env)   ← 复用 20.4A 的会话校验
                                          │ 失败 → 401（**不升级为 WS**）
                        Worker: memberOf(env, userId)        ← 情侣关系必须 active
                                          │ 失败 → 403
                        Worker: worldId = "couple-" + coupleSpaceId   ← 服务端推导
                                          │
                        Worker: env.WORLD_ROOMS.get(idFromName(worldId)).fetch(request)
                                          └─► DO 内 WebSocket 升级
```

**要点**：
- **令牌绝不出现在 URL / 日志 / 前端调试信息里**（同源 cookie 随握手自动带上）。
- **鉴权在升级之前**：未登录不会留下半开连接。
- **worldId 一律服务端推导**，客户端不得在 URL 指定世界（20.4A 曾修掉「couple_id 为 NULL 时短路跳过校验」的越权洞，这里不能重蹈）。

### 6.2 连接期

- `session.join` → 服务端校验会话 + 情侣关系 + 协议版本 → `session.accepted`（含 `playerId` / `worldId` / `worldRevision` / 在线玩家表 / 实体表）。
- 同账号新连接 → 旧连接收到 `session.replaced` 并 `close(4001, "replaced")`；**一个账号在同一世界内只控制一个逻辑玩家实体**。
- 心跳 `heartbeat.ping(clientTime)` → `heartbeat.pong(serverTime, clientTime)` → 客户端据此算 RTT。
- **心跳与广播都要复查会话与情侣关系是否仍有效**（解绑 / 会话失效 → 主动断开），不能只在首次建连时验证一次。

### 6.3 断线恢复

```
连接断开 → 客户端进入 RECONNECTING
        → 有上限的指数退避 + 随机抖动（避免雪崩）
        → 重连成功 → session.resume(sessionId, lastWorldRevision)
        → 服务端 session.resync(worldRevision, players[], entities[])
        → 客户端按 lastWorldRevision 补齐增量
```

- `session.resume` 超过 `sessionResumeTtlMs` → 视为新连接，重新 `session.join`。
- **不得把断线前的旧本地存档覆盖到服务端**（远端模式下 `saveLocal()` 是 no-op）。

---

## 7. 消息处理策略（规格 §05 的硬要求）

| 类别 | 策略 |
|---|---|
| **可靠世界修改**（`world.command` / `world.delta` / `world.operation.*`） | 有序、可重放、按 `operationId` 去重、**必须可靠持久化**；丢失时靠 `worldRevision` 连续性检查补齐 |
| **高频人物状态**（`player.state` / `player.animation`） | **允许丢**，靠序号与插值吸收；**不写 D1**（只按 `playerStatePersistMs` 节流落一次位置基线） |

- **不允许一个过期的人物位置消息覆盖更新的位置** → 客户端按 `sequence` 排序并丢弃过期乱序状态。
- **不允许一个丢失的方块修改事件造成两个客户端永久不一致** → 增量带 `worldRevision`，跳号时向服务端申请补齐，补不齐则重拉快照。

---

## 8. 与 20.4A 权威链路的衔接

```
客户端 world.command
   → DO: validateEnvelope / validatePayload（反伪造 + 白名单 + 逐字段）
   → DO: 身份 / 情侣关系 / 归属 / 速率限制
   → DO: src/orbit3-world.mjs executeBatch(...)   ← **与 HTTP 权威路径同一套校验与落库**
   → 成功：写 D1（区块 + target 版本 + worldRevision 游标）
        → 广播 world.delta（operationId + worldRevision + cells）
        → 回 world.operation.accepted 给发起者
   → 失败：回 world.operation.rejected（code + 中文文案）
```

**不新建绕过校验的 WebSocket 建造接口**（规格 §11 硬要求）——
`world.command` 只是 20.4A `POST /api/orbit3/build` 的**同一逻辑的实时通道外壳**。

### 8.1 HTTP 建造如何进入房间广播（20.4B 集成阶段补齐）

20.4A 的客户端建造走 **HTTP `POST /api/orbit3/build`**（不是 `world.command`）。
为让对方**无需刷新即看到**方块变化，HTTP 成功后由 Worker 侧通知对应世界的房间 DO：

```
客户端 POST /api/orbit3/build
   → Worker: src/orbit3-api.mjs executeBatchWithRebase(...)
       → src/orbit3-world.mjs executeBatch(...)   ← **仍是 20.4A 同一套权威校验与落库**
       → 成功：write D1（区块 + target 版本 + worldRevision 游标）
   → Worker: notifyRoomOfWorldChange(env, worldId, {commands, accepted, worldRevision, operationId, actorUserId})
       → env.WORLD_ROOMS.get(idFromName(worldId)).fetch("https://world-room.internal/broadcast-delta", {method:"POST"})
           → DO: handleInternalBroadcast()
               · worldId 必须与房间一致（不符 → 403 world-mismatch）
               · cells = 从**已接受**的命令里提取的落地格子（removeBlock → blockId 0）
               · fitCells() 裁剪 → 广播 world.delta（worldRevision / cells / operationId / actorUserId / truncated）
               · 超限 → 额外广播 world.resync{resyncRequired:true, resyncReason:"delta-too-large"}
```

安全与健壮性：

- DO 的 `fetch` **没有对外路由**（`wrangler.toml` 未给 DO 配 route）→ 外部无法直接调用该内部通道；DO 侧再校验 `worldId` 一致 → **没有新增越权面**；
- **广播失败绝不把已成功的建造变成失败**：Worker 侧吞掉所有异常，无 `WORLD_ROOMS` 绑定时安静跳过；
- 拆除路径（`/api/orbit3/demolition/complete`）走同一个 `executeBatchWithRebase`，自动获得广播；
- 离线回归：`test/orbit3-204b-broadcast.mjs`（15 断言）。

---

## 7.1 客户端**必须**实现的两条分支（增量超限 → 截断 + 整包重拉）

服务端对单条下行消息有上限（`maxMessageBytes` / `maxDeltaCellsPerMessage`）。
一次建造改动过多时，`world.delta` 会被**截断**（带 `truncated: true`），
并额外下发 `world.resync`（带 `resyncRequired: true`）。
**截断只影响这一次 WS 广播，权威数据仍在 D1，没有方块被静默丢弃。**

客户端必须按下面两条分支处理（缺一不可，否则会出现「远端方块永远补不齐」）：

1. **收到 `world.delta` 且 `payload.truncated === true`**
   → **不得当完整增量用**（缺格会让本地世界与服务端永久不一致）。
   → 先按 HTTP 补齐：`GET /api/orbit3/world/deltas?since=<lastWorldRevision>`
     （`since` / `until` 都是**全局 worldRevision**）。
   → 若响应里 `resyncRequired === true`（账本有缺口，补不齐）→ 整包重拉：`GET /api/orbit3/world`。

2. **收到 `world.resync` 且 `payload.resyncRequired === true`**
   → 同上：**先 deltas，后整包**（顺序不能反，否则会用旧快照盖掉新增量）。

> 关联字段：`world.delta.truncated` / `world.operation.accepted.truncated` /
> `world.resync.resyncRequired` + `resyncReason` / `session.resync.resyncRequired` /
> `world.snapshot.resyncRequired`。
> 服务端会把「需要整包重拉」的状态持续带上（默认 60 秒内有效），
> 之后由客户端的 `worldRevision` 连续性检查兜底补齐。

---

## 9. 已知边界（如实记录）

1. **客户端位置仍是客户端上报**。服务端能做的是：连接绑定的身份、速率上限、时间连续性、世界边界、必要碰撞。
   **没有服务端物理模拟 → 无法证明玩家真的站在那里**。详见 `SECURITY-REPORT-204B.md`。
2. **同账号多设备**采用「新连接接管、旧连接只读/退出」的策略；旧连接的未确认操作会被作废。
3. `interaction.*` 与 `entity.*` 本阶段只保证**消息骨架与协议正确**，
   完整玩法（牵手/拥抱/共同坐下）与共享猫 AI 迁移属 20.4C（见 `MULTIPLAYER-SYNC.md` 的状态标注）。
