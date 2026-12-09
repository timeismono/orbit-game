# ORBIT 3.0 · WORLD-PROTOCOL.md

> 第 20.4A 阶段 —— 客户端 ↔ 服务端世界命令契约，以及为 20.4B 实时联网预留的消息契约。
> **实现位置：`src/orbit3-protocol.mjs`（客户端与服务端共同 import 的纯函数模块）。**
> 本文件是规范；代码是唯一事实来源，如有冲突以 `src/orbit3-protocol.mjs` 为准并同步修订本文件。

---

## 1. 传输层与引擎层命令的区别（重要）

| | 引擎层 | 传输层 |
|---|---|---|
| 文件 | `src/engine3d/building/protocol.mjs` | `src/orbit3-protocol.mjs` |
| 用途 | undo/redo、本地幂等 ledger、调试序列化 | 客户端 → 服务端的世界修改提交 |
| 协议标识 | `orbit3d-build/v2` | `orbit3-world/v1` |
| 差异 | op 集合、字段、锁位置、错误码、距离来源都不同 | 见 §3 |

**两者不可混用。** 转换发生在 provider 层（`src/engine3d/world/remote-provider.mjs`）：引擎内部命令 → 传输层 `WorldCommand`。

---

## 2. 传输层常量

| 常量 | 值 | 说明 |
|---|---|---|
| `ORBIT3_PROTOCOL_VERSION` | `"orbit3-world/v1"` | 不匹配一律拒绝 |
| `MAX_COMMANDS_PER_BATCH` | `64` | 单批命令条数上限 |
| `MAX_BODY_BYTES` | `65536`（64 KiB） | 请求体字节上限 |
| `DEMOLITION_SESSION_TTL_MS` | `60000` | 拆除会话有效期 |
| `MAX_ACTOR_POSITION_REPORT_GAP_MS` | `5000` | 角色位置上报最大间隔 |

### 2.1 世界类型

```
guest    游客试玩：无需登录，存档只在该浏览器，不连接正式情侣世界，不产生正式存档污染
personal 个人世界：登录用户独占，与他人世界隔离
couple   情侣共享世界：按情侣关系 ID 唯一，双方平等建造权限
dev      开发测试世界：仅开发/测试环境，禁止与生产情侣世界混用
```

### 2.2 操作类型（本阶段只开放三个）

| 类型 | 状态 |
|---|---|
| `placeBlock` | ✅ 实现并测试 |
| `removeBlock` | ✅ 实现并测试（必须走服务端拆除会话） |
| `rotateBlock` | ✅ 实现并测试 |
| `placeEntity` / `removeEntity` / `moveEntity` / `collectResource` / `placeBlueprint` / `interactEntity` | ⛔ **预留，必须明确拒绝**（`OPERATION_NOT_IMPLEMENTED`），**不得返回虚假成功** |

---

## 3. `WorldCommand` 结构

```jsonc
{
  "protocol": "orbit3-world/v1",      // 必填，必须与服务端一致
  "operationId": "op_<uuid>",         // 必填，世界内唯一；8..128 字符集 [A-Za-z0-9_.:-]
  "worldId": "couple-<coupleId>",     // 客户端可指定，但服务端必须校验归属；未授权即拒绝
  "operationType": "placeBlock",      // 必填
  "target": { "x": 6, "y": 5, "z": 20 }, // 必填，严格整数
  "blockId": 3,                       // placeBlock 必填（合法方块 ID）
  "rotation": 0,                      // placeBlock 可选，0..3
  "expectedTargetVersion": 12,        // 可选；缺省时服务端仍做冲突检测
  "actorPosition": { "x": 7.5, "y": 6.0, "z": 21.2 }, // 可选，仅作辅助，不作为可信证据
  "issuedAt": 1735000000000
}
```

### 3.1 反伪造规则（§07 / §15）

命令**不得**携带以下服务端事实，出现即 `UNTRUSTED`：

```
coupleId, couple_id, userId, user_id, actorUserId, actor_user_id,
ownerUserId, owner_user_id, worldType, world_type,
seed, revision, worldRevision, dust, qty, balance, cost,
items, inventory, currency, price, reward, startedAt, durationMs
```

- **用户身份、情侣身份、权限、可信时间一律由服务端取得或校验。**
- `actorPosition` **不是**可信证据：客户端可伪造。服务端按「上次记录位置 + 速度上限 + 时间间隔上限 + 会话绑定」校验，失败返回 `TELEPORT` / `ACTOR_POSITION_UNKNOWN`。
- 请求体**顶层**也做同样检查（`validateBatchEnvelope`）—— 20.3B 审计发现的缺口（顶层可夹带服务端字段）。

### 3.2 目标格归一化

`normalizeTarget(cmd)` 接受 `cmd.target = {x,y,z}` 或扁平 `cmd = {x,y,z}`。
**严格整数**：`NaN` / `Infinity` / 小数 / 字符串数字一律 `INVALID_TARGET`。

---

## 4. 错误码

`ORBIT3_CODES` 是唯一错误码表（客户端与服务端共用），`orbit3Message(code)` 给中文文案。

| 分类 | 码 |
|---|---|
| 命令格式 | `INVALID_COMMAND` `UNTRUSTED` `UNKNOWN_OP` `OPERATION_NOT_IMPLEMENTED` `INVALID_TARGET` `BAD_JSON` `LARGE` `METHOD` |
| 身份权限 | `AUTH` `NOT_MEMBER` `WORLD_NOT_FOUND` `WORLD_STORE_UNAVAILABLE` |
| 世界规则 | `OUT_OF_BOUNDS` `BEDROCK_LOCKED` `BLOCK_NOT_ALLOWED` `OCCUPIED` `EMPTY_CELL` `OUT_OF_REACH` `OCCLUDED` `NO_SUPPORT` |
| 位置信任 | `TELEPORT` `ACTOR_POSITION_UNKNOWN` |
| 并发幂等 | `CONFLICT` `TARGET_CONFLICT` `DUPLICATE_OPERATION` `OPERATION_MISMATCH` `REMOVAL_NOT_READY` |
| 限流内部 | `RATE_LIMITED` `SERVER` |

**失败响应体统一形状**：

```jsonc
{
  "ok": false,
  "error": "TARGET_CONFLICT",
  "message": "目标方块已被别人改动，请重新选择",
  "code": "TARGET_CONFLICT"
}
```

（`REMOVAL_NOT_READY` 额外带 `requiredSeconds` / `elapsedSeconds`。）

---

## 5. HTTP 接口

### 5.1 `GET /api/orbit3/world`

读取**已授权**世界的元数据、必要区块或快照及世界版本。

请求（query，可选）：`worldId`、`since`（增量游标 = 已知的 `worldRevision`）、`cx,cy,cz`（指定区块）。

响应（成功）：

```jsonc
{
  "ok": true,
  "protocol": "orbit3-world/v1",
  "world": {
    "worldId": "couple-<coupleId>",
    "worldType": "couple",
    "seed": "...",
    "generatorVersion": "...",
    "schemaVersion": 1,
    "worldRevision": 42,
    "status": "active"
  },
  "chunks": [ { "cx":0, "cy":0, "cz":0, "revision": 42, "data": "<base64>" } ],
  "edits": [ { "x":6, "y":5, "z":20, "blockId":3 } ],
  "serverTime": 1735000000000
}
```

- **未登录** → `401 AUTH`
- **已登录但无情侣关系且请求正式世界** → `403 NOT_MEMBER`
- **worldId 不属于当前会话** → `403 NOT_MEMBER`（**不泄露该世界是否存在**）
- 请求的 `worldId` 不存在 → `404 WORLD_NOT_FOUND`

### 5.2 `POST /api/orbit3/build`

提交一批 `WorldCommand`。

```jsonc
{ "protocol": "orbit3-world/v1", "commands": [ /* WorldCommand[] */ ] }
```

响应（成功）：

```jsonc
{
  "ok": true,
  "protocol": "orbit3-world/v1",
  "worldId": "couple-<coupleId>",
  "worldRevision": 43,
  "accepted": [ { "operationId": "...", "operationType": "placeBlock", "target": {...}, "blockId": 3 } ],
  "rejected": [ { "operationId": "...", "code": "TARGET_CONFLICT", "message": "..." } ],
  "results":  [ { "operationId": "...", "status": "applied" } ],
  "serverTime": 1735000000000
}
```

- 整批非法（协议版本 / 顶层反伪造 / 超条数 / 超字节）→ 整批 `400`，**不部分执行**。
- 单条命令非法 → 该条进 `rejected`，**其余正常执行**（每条独立幂等键）。
- 重复 `operationId` + 相同内容 → 进 `rejected`，`code = DUPLICATE_OPERATION`，**并附带首次执行的结果**（客户端据此对齐本地状态）。
- 重复 `operationId` + 不同内容 → `OPERATION_MISMATCH`。

### 5.3 拆除会话接口（20.4A 新增）

| 方法 | 路径 | 说明 |
|---|---|---|
| POST | `/api/orbit3/demolition/start` | 开始拆除：服务端校验目标/权限/位置/距离/视线 → 建会话，返回 `{sessionId, requiredSeconds, expiresAt, target}` |
| POST | `/api/orbit3/demolition/complete` | 完成拆除：服务端用**自己的时钟**校验时长与目标版本 → 正式拆除 |
| POST | `/api/orbit3/demolition/cancel` | 主动取消（松手/换目标/退出拆除模式） |

`complete` 失败：
- 未到时长 → `409 REMOVAL_NOT_READY`（附 `requiredSeconds` / `elapsedSeconds`）
- 会话过期 → `409 REMOVAL_NOT_READY`（`elapsedSeconds` 超 `requiredSeconds` 但会话已过期 → 需重新开始）
- 目标被改 → `409 TARGET_CONFLICT`
- 基岩 → `422 BEDROCK_LOCKED`
- 重复完成同一会话 → 返回首次结果（幂等），**不重复掉落**

### 5.4 其它接口（20.4A 新增，可兼容性扩展）

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/orbit3/world/chunks?worldId=&cx=&cy=&cz=` | 按需拉取单个区块（避免一次读全量） |
| GET | `/api/orbit3/world/delta?worldId=&since=` | 按 `worldRevision` 游标拉增量 |
| GET | `/api/orbit3/operations?worldId=&since=` | 操作状态查询（供客户端对齐与审计） |
| POST | `/api/orbit3/position` | 上报角色位置（**不可信**，仅用于距离/视线校验） |

**路径可在检查现有代码后调整**，但必须保持 `GET /api/orbit3/world` 与 `POST /api/orbit3/build` 的**向后兼容**。

---

## 6. 并发与幂等语义（§10）

### 6.1 三层保证

1. **数据库唯一索引**（`orbit3_worlds` 部分唯一索引 / `orbit3_operations` 主键）—— 跨实例生效。
2. **幂等表** `orbit3_operations` —— 同 `operationId` 命中既有行时**不重复执行**。
3. **乐观锁** `expectedTargetVersion` + `orbit3_targets.revision` —— 目标格级冲突。

> **不得把进程内存锁视为跨实例分布式锁。** 同一世界的修改必须集中协调（评估复用既有 `CoupleRoom` DO，或新建 `WorldRoom`）。

### 6.2 版本语义

- `worldRevision`：全局单调 → 权威顺序、同步游标、快照基准。
- `targetRevision`：单格单调 → **局部**冲突检测。

**远处无关方块发生变化，不得取消当前合法的拆除。** 冲突判定只查目标格。

### 6.3 指纹与幂等

`commandFingerprint(cmd)`（FNV-1a）覆盖 `protocol|operationType|target|blockId|rotation|expectedTargetVersion`（**忽略时间戳**）。

- 指纹一致 → 返回已记录结果（`DUPLICATE_OPERATION` + 原结果）。
- 指纹不一致 → `OPERATION_MISMATCH`。

---

## 7. 服务端拆除会话语义（§09）

```
客户端                          服务端
  │ 开始拆除  ──────────────────▶ 校验目标/权限/位置/距离/视线
  │                             建会话，记录 required_seconds（按方块类型查表）
  │ ◀── {sessionId, requiredSeconds, expiresAt}
  │ 本地渲染进度（仅视觉）
  │ 完成拆除  ──────────────────▶ 用自己的时钟判断 now-started >= required
  │                             再次校验目标版本（targetRevision）
  │                             匹配 → 正式拆除 + 掉落一次
  │ ◀── {ok, worldRevision, results}
  │ 失败 → 撤销临时预览 + 显示中文原因
```

不变量：

- 客户端**不能**用一个 removeBlock 请求直接破坏普通方块。
- **不信任**客户端传入的拆除耗时（`durationMs` 属禁止字段）。
- **不能**靠反复提交完成请求绕过时间闸门（会话幂等 + 服务端时钟）。
- 基岩**绝不可**作为可拆目标。
- 会话支持**取消 / 过期 / 重复请求拒绝**。

---

## 8. 客户端行为约定（§06 / §12）

- 客户端负责：渲染、镜头、输入与手势、角色动画、建造预览、**本地响应及必要的预测表现**。
- 服务端负责：认证与权限、方块最终状态、修改规则、接受/拒绝、幂等、并发冲突、持久化、世界版本。
- 客户端**不得**自行宣布正式世界的建造操作已成功。
- 可以显示「正在提交」的预览，但**只有收到权威确认**才确认为正式修改。
- 服务端拒绝 → **撤销临时预览**并显示真实失败原因。
- **断网时不得把未经确认的修改伪装成已保存的情侣建筑。**

---

## 9. 为 20.4B 预留的消息契约（§13）

本阶段**不实现实时推送**，但消息名与字段先固定：

| 消息 | 方向 | 可靠性 | 说明 |
|---|---|---|---|
| `world.snapshot` | S→C | 可靠 | 全量快照（进世界时） |
| `world.delta` | S→C | 可靠 | 增量（按 `worldRevision` 游标） |
| `world.operation.accepted` | S→C | 可靠 | 操作被接受 |
| `world.operation.rejected` | S→C | 可靠 | 操作被拒绝（含 `code` / `message`） |
| `player.join` | S→C | 可靠 | 玩家进入世界 |
| `player.leave` | S→C | 可靠 | 玩家离开 |
| `player.state` | S↔C | **不可靠 / 高频** | 位置与朝向（不落 D1） |
| `player.animation` | S↔C | **不可靠 / 高频** | 动画状态（不落 D1） |
| `entity.update` | S→C | 可靠（世界实体） | 家具/宠物/资源节点状态 |
| `session.resync` | S↔C | 可靠 | 断线恢复：请求从某游标补齐 |

**统一信封**：

```jsonc
{
  "protocol": "orbit3-world/v1",
  "type": "world.delta",
  "seq": 128,                 // 消息序号
  "worldId": "couple-<id>",
  "worldRevision": 43,        // 世界版本
  "operationId": null,        // 若与操作相关
  "sessionId": "s-abc",       // 会话 ID
  "sentAt": 1735000000000,
  "payload": { }
}
```

**关键区分**（规格 §13 硬要求）：

- **可靠世界修改事件**（`world.*`、`entity.update`）→ **必须可靠持久化**。
- **高频临时角色状态**（`player.state` / `player.animation`）→ **不得**全部写入 D1。

**断线恢复游标** = `worldRevision` + `seq` 双游标，客户端重连后发 `session.resync` 请求补齐。

> ⚠️ **本阶段禁止提前宣称真实双人同屏已实现。** 本阶段只通过「进入世界时加载 + 操作响应中的增量 + 主动刷新」验证共享存档。

---

## 10. 角色身份与宠物（§14）

- 保留现有男女角色与猫的正式 GLB，**不修改资产**。
- 角色选择**不得**由浏览器顺序或登录先后决定 → 玩家身份由服务端会话解析（`userId`），角色资产映射由用户设置决定。
- 同一用户不同设备登录 → 识别为**同一逻辑玩家**（以 `userId` 为准，不以会话/连接为准）。
- 情侣双方各自使用自己设置的角色资产。
- 共享宠物：为未来预留稳定实体 ID `pet:<worldId>:cat` 与所属世界；**本阶段猫咪仍是本地行为**，UI 需明确标注「本地」，**不得**制造两个「看似同一只、行为完全不同步」的正式共享宠物。

---

## 11. 速率与尺寸限制（§15）

| 限制 | 值 | 越限行为 |
|---|---|---|
| 请求体字节 | 64 KiB | `413 LARGE` |
| 单批命令数 | 64 | `400 LARGE` |
| 每用户操作频率 | 实现期定（Rate-Limited） | `429 RATE_LIMITED` |

服务端日志**不得**记录密码、会话令牌或敏感身份凭证。
