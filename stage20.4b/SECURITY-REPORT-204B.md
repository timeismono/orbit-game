# ORBIT 3.0 · 第 20.4B 阶段安全报告（SECURITY-REPORT-204B.md）

> 阶段：20.4B 双人实时联网与共同建造
> 分支：`feature/20.4b-realtime-multiplayer`
> 本阶段**未部署生产**；下列结论全部来自本仓库代码与本地/测试环境实测，**未在生产验证**。

---

## 1. 威胁模型

20.4B 相比 20.4A 新增的攻击面：

| 新增面 | 说明 |
|---|---|
| WebSocket 握手 | 长连接、绕过传统请求/响应模型 |
| 长连接上的消息流 | 可被伪造、注入、洪泛、重放、乱序 |
| 房间存在性 | 一个 worldId 一个房间，房间被攻破 = 泄露该世界所有在线玩家的实时状态 |
| 高频状态上报 | 制造写放大 / D1 成本攻击 |
| 顶号 / 会话接管 | 同一账号多设备，恶意方接管他人在线身份 |

**受保护资产**：①方块世界真值；②玩家身份与情侣关系；③实时位置/动画（隐私）；④服务端资源（DO 算力、D1 读写、流量）。

---

## 2. 认证与身份（规格 §6 硬要求）

### 2.1 令牌不进 URL

- WS 握手复用**同源 cookie** `wm_sid`（`src/session.js`），服务端 `currentAuth(request, env)` 直接校验（token 存 SHA-256）。
- **没有把长期有效令牌放进 URL、日志或前端调试信息**。
- 客户端 `deriveSocketUrl(location, path)` 只做 `http→ws` / `https→wss` 协议替换，**不附加任何凭据参数**。

### 2.2 鉴权发生在 WS 升级之前

```
request → /api/world/ws
  → currentAuth(request, env)        失败 ⇒ 401「请先登录」   （此时尚未升级为 WS）
  → store.findActiveCouple(env, uid) 无 ⇒ 403 NOT_MEMBER「匹配之后才能一起进入这个世界」
  → worldId = world.coupleWorldId(couple.coupleId)   ← 服务端推导
  → 请求带的 worldId 与推导值不符 ⇒ 403 FORBIDDEN_WORLD
  → env.WORLD_ROOMS.get(idFromName(worldId)).fetch(request)  ← 此处才升级 WS
```

⇒ **未认证的请求连 WebSocket 都建立不起来**；房间内不存在"未鉴权连接"这一状态。

### 2.3 归属不由客户端决定

客户端指定 `worldId` 只是**收紧校验**用，服务端永远用自己推导的 `couple-<coupleSpaceId>`。跨情侣访问 → 房间级拒绝（房间根本不是你的）+ HTTP 级 403 NOT_MEMBER。

### 2.4 权限撤销可实时生效

- **每次心跳**复查：会话是否撤销/过期、情侣关系是否仍 `active`。
- 任一失效 ⇒ 服务端发 `session.replaced` 并 `close(4003)`。
- ⇒ **解绑 / 注销 / 会话过期会真正切断实时连接**，不是"下次请求才生效"。

### 2.5 单账号单实体

`playerId = "p_" + userId`；同账号新连接 ⇒ 旧连接先收 `session.replaced` 再 `close(4001,"replaced")`。
⇒ **不会出现同一用户控制两个正式角色**，也不会出现两个位置同时上报。

---

## 3. 消息层防护（`src/engine3d/multiplayer/protocol.mjs`）

### 3.1 统一信封校验

所有入站消息必须通过 `parseIncoming` → `validateEnvelope` → `validatePayload` 三道关：

| 关卡 | 拒绝什么 | 错误码 |
|---|---|---|
| 解析 | 非 JSON / 非字符串帧 | `BAD_JSON` |
| 信封 | 缺 `messageType`、缺 `protocolVersion`、缺 `messageId`、字段类型错 | `INVALID_ENVELOPE` |
| 版本 | `protocolVersion` 不在 `NET_SUPPORTED_PROTOCOL_VERSIONS` | `PROTOCOL_VERSION_MISMATCH` |
| 类型 | 未知 `messageType` | `UNKNOWN_MESSAGE_TYPE` |
| 方向 | 客户端发送服务端专用消息（如 `entity.spawn`、`world.delta`） | `NOT_ALLOWED` |
| 负载 | 字段缺失/类型不符/枚举越界/格坐标非整数 | `INVALID_PAYLOAD` |
| 反伪造 | 负载里夹带 `userId`/`playerId`/`worldId`/`coupleId` 等身份字段 | `UNTRUSTED` |
| 大小 | 帧超过 `maxMessageBytes`（32768） | `MESSAGE_TOO_LARGE` |
| 频率 | 超过 `maxMessagesPerSecond`(120) / `maxStateMessagesPerSecond`(30) | `RATE_LIMITED` |

**「全部明确拒绝，不静默丢弃」**：每种拒绝都有对应错误码与中文文案，并回给发送方；这既是安全要求，也是排障必需（否则线上问题无法定位）。

### 3.2 反伪造字段清单

`FORBIDDEN_CLIENT_PAYLOAD_FIELDS` 覆盖 `userId / playerId / ownerUserId / actorUserId / worldId / coupleId / coupleSpaceId` 等。
⇒ **客户端无法指定"我是谁"或"改哪个世界"**，这些一律由服务端从会话推导。

---

## 4. 权威建造未被旁路（规格 §⑪）

> 20.4B **没有新建绕过校验的 WS 建造接口**。

WS `world.command` → `world.executeBatch(this.env, {...})` —— **与 HTTP `/api/orbit3/build` 完全同一条代码路径**，因此 20.4A 的全部服务端校验自动继承：

| 校验 | 位置 |
|---|---|
| 访问权限 / 情侣归属 | `checkWorldOwnership` / `loadOwnedWorld` |
| 距离（放置 5 / 拆除 4 / 交互 2） | `src/orbit3-rules-core.mjs`（`withinReach`） |
| 视线遮挡 | `isOccluded`（眼高 1.55 + 最近可见点） |
| 六面吸附 / 禁空中放置 | `hasNeighborSupport` / `ATTACH_DIRS` |
| 基岩不可破坏 | `isBedrockBlock` / `isIndestructibleBlock` |
| 目标占用 | `OCCUPIED` / `ACTOR_OCCUPIED` |
| 目标版本（乐观锁） | 逐格 `orbit3_targets` CAS → `TARGET_CONFLICT` |
| 拆除耗时闸门 | 服务端拆除会话（60s TTL，`requiredSeconds` 来自服务端 TUNING） |
| 幂等 | `operationId` 唯一；相同 id 不同内容 ⇒ `DUPLICATE_OPERATION` |

⇒ **距离、碰撞、基岩保护、身份权限一项都没有被"为了联网方便"删掉**。

---

## 5. 速率限制与成本防护（规格 §⑰）

| 项 | 值 | 作用 |
|---|---|---|
| `maxMessagesPerSecond` | 120 | 单连接总消息速率上限 |
| `maxStateMessagesPerSecond` | 30 | 状态类消息单独上限（防状态洪泛） |
| `maxMessageBytes` | 32768 | 单帧上限 |
| `maxDeltaCellsPerMessage` | 4096 | 单次增量格子上限 |
| `maxCommandsPerBatch` | 64 | 单批命令数上限 |
| `stateUploadIntervalMs` | 90（≈11Hz） | 客户端上传节流 |
| `idleStateIntervalMs` | 500（≈2Hz） | 静止降频 |
| `playerStatePersistMs` | 5000 | **位置落 D1 的节流周期（不逐帧写库）** |

服务端另有独立速率窗口（`RATE_WINDOW_MS = 1000`）与 `MAX_MESSAGES_PER_SECOND` 计数。

---

## 6. 日志与隐私

| 要求 | 落实 |
|---|---|
| 服务端日志不得记录密码、会话令牌 | WS 路由**不打日志内容**，只打类型与结果码；`wm_sid` 不出现在任何日志/广播/调试面板 |
| 不得记录敏感身份凭证 | 身份字段一律从会话推导，不接受客户端上报 |
| 客户端调试面板不得泄露凭据 | 面板只显示 worldId / 连接状态 / RTT / 收发计数 / 字节数 / 纠正误差 / worldRevision / 待确认命令数 / 最近失败原因，**无 token** |
| 生产默认关闭调试面板 | 调试面板为开发模式或明确授权才显示 |

**实时位置属于隐私数据**：位置只在同房间（同一对情侣）内广播，房间按 `worldId` 物理隔离，**不跨情侣**。

---

## 7. 跨情侣数据泄露的验证

| 场景 | 期望 | 覆盖 |
|---|---|---|
| 情侣 B 用自己的 cookie 请求情侣 A 的 worldId（HTTP） | 403 NOT_MEMBER | `test/orbit3-world.mjs`（K 组归属安全）、`test/orbit3-deltas.mjs`（D 组权限） |
| 情侣 B 连 WS，URL 里带情侣 A 的 worldId | 403 FORBIDDEN_WORLD（升级前拒绝） | `test/world-room.test.mjs`（会话恢复与跨情侣隔离段） |
| 两对情侣同时在线 | 互不可见对方玩家 | `test/world-room.test.mjs` |
| 解绑后继续访问旧世界 | HTTP 403 + WS 被心跳踢下线（4003） | 20.4A 归属测试 + 20.4B 房间测试 |

---

## 8. 残留信任边界（**如实声明，不得宣称已实现完整防作弊**）

### 8.1 玩家位置仍由客户端上报

- 服务端只做**速度约束 + 位置连续性 + 上报间隔**的检查（`acceptActorPosition`：上次被接受位置 + maxSpeed × elapsed(封顶 5s) + 容差）。
- **没有服务端物理模拟 / 碰撞求解**，因此客户端上报的位置**不是可信证据**。
- 危害边界：恶意客户端可上报"略微越界"的位置，从而在**视线/距离判定**上获得少量优势。
- **明确不宣称**：本阶段**未实现完整防作弊**。彻底解决需要服务端角色控制器（20.4C）。

### 8.2 生产会话兼容性仓库内无法自证

- 生产登录代理上游为 `waimai-web.pages.dev`（`src/index.js:51` `ORIGIN`）。
- 本地/测试环境用 `LOCAL_AUTH=1` 造会话，**无法验证生产真实会话在 WS 握手时的行为**。
- 失败模式是"**一律 401**"（安全但不可用），不是"绕过鉴权"。
- ⇒ 生产双账号验收需要两个**真实账号**，本次交付**无法在生产完成**。

### 8.3 HTTP 建造路径不经 DO

- WS 建造走 DO（单房间串行），HTTP `/api/orbit3/build` 仍走 Worker 直连 D1。
- ⇒ 极小概率出现 HTTP 与 DO 的写入争用 ⇒ 落败方收到 `TARGET_CONFLICT`/`OCCUPIED`，**不会写坏数据**，但会出现 409。
- 彻底解法：HTTP 建造也走 DO 编排（20.4C）。

### 8.4 落库非原子

- target-CAS → chunk-CAS → revision 自增是三步；游标自增失败时**方块已落库但客户端收到失败**。
- 数据**不会写坏**，但客户端会看到"失败却已存在"的方块。
- 彻底解法：合并进同一 D1 batch 事务（DO 编排已具备条件）。

### 8.5 无服务端级联拆除

- 服务端目前不做"拆支撑 → 连带掉落"的级联计算。
- 客户端的级联预览与服务端判定**可能不一致**（客户端会预览连带掉落，服务端只拆一格）。
- 影响面：视觉预期差异，**不影响权威真值**。

### 8.6 重放防护只到 operationId 层

- 相同 `operationId` 重复提交 ⇒ 返回已记录结果，**不重复执行**（幂等）。
- 但**不同 operationId 的重复语义请求**（例如连续两次 place 同一格）会被正常规则判 `OCCUPIED`，不会写坏数据。
- 未实现请求签名 / nonce / 时间窗级别的防重放（20.4C 可加）。

### 8.7 房间内成员规模

- 本阶段按**一对情侣**设计（2 人 + 各自宠物）。房间成员数没有做硬上限，理论上多人可进同一 worldId。
- 但 worldId 按情侣空间划分，**不同情侣不会进同一房间**，故实际规模受限于"同一对情侣的多个账号"。

---

## 9. 已修复的审计问题（20.4B 内）

| # | 问题 | 修复 | 回归 |
|---|---|---|---|
| 1 | `test/support/fake-d1.mjs` 条件求值器不认识 `<`/`<=`/`!=`/`IS NULL`，兜底 `return true` ⇒ `maybePruneOperations` 把**整张操作账本删光** | 补齐全部运算符 + 注释警示 | `test/orbit3-deltas.mjs`（28）验证账本读写 |
| 2 | 增量接口只支持 `since`、只返回区块级 `chunks`，与客户端期望形状对不上 | 重写 `handleOrbit3WorldDeltas`：支持 `until`、`operations`/`deltas` 双字段、`resyncRequired` 缺口检测 | `test/orbit3-deltas.mjs` |
| 3 | `orbit3_chunks.revision` 被误当作全局版本（`listChangedChunks`） | 增量来源改为 `orbit3_operations.resulting_revision`；`listChangedChunks` 加禁用注释 | `test/orbit3-deltas.mjs` |
| 4 | 协议版本与网络参数在客户端/服务端各有一份常量 | 统一 import `protocol.mjs` 的 `NET_PROTOCOL_VERSION` / `NET_CONFIG`；删除 `tuning.mjs` 的 `network` 区 | `test/engine3d-204b-net.mjs`（167） |

---

## 10. 验收对应表

| 规格安全要求（§6/§⑮/§20.4A-15） | 实现 | 测试 |
|---|---|---|
| WS 必须复用真实认证状态 | 同源 cookie + `currentAuth` | `world-room.test.mjs` 接入鉴权段 |
| 令牌不进 URL | `deriveSocketUrl` 不加凭据 | `engine3d-204b-net.mjs` |
| 鉴权在升级前 | `handleWorldRoom` 顺序 | `world-room.test.mjs` |
| 房间按 worldId 隔离 | `idFromName(worldId)` | 跨情侣隔离段 |
| 归属转移/解绑撤销权限 | 每次心跳复查 + `close(4003)` | 20.4A 归属测试 + 房间测试 |
| 同账号单逻辑玩家 | `playerId = p_<userId>` + 顶号 | 断开与接管段 |
| 消息必须校验并明确拒绝 | 8 类拒绝路径 | 消息健壮性段 |
| 建造不得绕过服务端 | WS → `executeBatch` | 权威建造段 |
| 不逐帧写 D1 | 5s 节流 | 心跳与落库节流段 |
| 拒绝超大消息/超频 | `maxMessageBytes` / 速率上限 | 消息健壮性段 |
| 日志不含凭证 | 不打日志内容 | 人工核对 |
| 客户端不得宣布成功 | 预览 → 权威确认 | `engine3d-204a-provider.mjs`（72） |

---

## 11. 未覆盖项（如实列出）

1. **生产真实账号的双人 WS 验收**（生产 `couple_spaces` 为 0 行 ⇒ 只能造号，造号即写生产库，本阶段**未做**）。
2. **真机上的 WS 行为**（iOS Safari 后台、Android 息屏、弱网切换）—— 全部为浏览器模拟。
3. **服务端角色控制器 / 完整防作弊** —— 20.4C。
4. **请求签名级防重放** —— 20.4C。
5. **DO 与 HTTP 建造路径的并发争用压力** —— 仅在 20.4A 的逐格 CAS 层有覆盖。
