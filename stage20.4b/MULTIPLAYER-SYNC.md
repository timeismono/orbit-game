# ORBIT 3.0 · 第 20.4B 阶段多人同步说明（MULTIPLAYER-SYNC.md）

> 阶段：20.4B 双人实时联网与共同建造
> 分支：`feature/20.4b-realtime-multiplayer`
> 本阶段**未部署生产**。

---

## 1. 结论速览

20.4B 的「双人同步」由三件套构成：

| 关注点 | 实现 | 位置 |
|---|---|---|
| 连接与可靠性 | `NetClient` —— 状态机、指数退避重连、RTT、收发统计、心跳看门狗 | `src/engine3d/multiplayer/net-client.mjs` |
| 远端角色的**表现** | `RemotePlayer` —— 状态缓冲、插值、有限外推、权威纠正、动画选择 | `src/engine3d/multiplayer/remote-player.mjs` |
| 会话编排 | `MultiplayerSession` —— 连接、加入、远端玩家表、状态上传节流、统计 | `src/engine3d/multiplayer/index.mjs` |

**原则**：**本地角色即时响应，服务器只做校验；远端角色只由网络状态驱动，绝不吃本地输入。**

---

## 2. 连接状态机

```
        connect()                handshake ok + session.accepted
  ─────────────────► CONNECTING ──────────────────────────────► ONLINE
        ▲                                                        │
        │                                                        │ socket close
        │  session.resume 成功                                     │ / heartbeat timeout
        │                                                        ▼
        └──────────────────────────────────────── RECONNECTING ──►（退避后重连）
                                                                     │
   unauthorized（401 / 1008 / 4001 / 4401 / session.replaced）      │ 超过 maxReconnectAttempts
                        ▼                                            ▼
                  UNAUTHORIZED（**不再自动重连**）               OFFLINE
```

| 状态 | 含义 | 客户端行为 |
|---|---|---|
| `CONNECTING` | 首次连接或重连中 | HUD 显示"正在连接" |
| `SYNCING` | 已连上，正在 `session.join` / 拉快照 | 不接受建造提交 |
| `ONLINE` | 正常 | 接受建造提交、上报状态 |
| `RECONNECTING` | 断线，退避等待中 | 退避重连；**暂停正式世界提交** |
| `OFFLINE` | 超过最大重试次数 | 明确提示"网络已断开"，**不伪装已保存** |
| `UNAUTHORIZED` | 会话失效 / 被顶号 / 协议不兼容 | **不再自动重连**，提示重新登录 |

**顶号语义**：`session.replaced` 或 close code `4001` / `4401` / `1008` / HTTP 401 ⇒ 立即进入 `UNAUTHORIZED`，**停止重连**，因为重连也不会成功（旧连接已被接管）。旧设备此时应进入只读或退出游戏。

---

## 3. 重连退避（规格 §14 硬要求）

```
delay(attempt) = min(reconnectBaseMs × reconnectFactor^attempt, reconnectMaxMs) + random() × reconnectJitterMs
```

参数（唯一来源 `NET_CONFIG`）：

| 参数 | 值 |
|---|---|
| `reconnectBaseMs` | 1000 |
| `reconnectFactor` | 2 |
| `reconnectMaxMs` | 15000 |
| `reconnectJitterMs` | 500 |
| `maxReconnectAttempts` | 8 |

⇒ 最长退避 15s + 抖动，最多 8 次；**有上限**，不会无限快速重连轰击服务端。抖动用于避免两台设备同时重连造成惊群。

---

## 4. 心跳与 RTT

| 项 | 值 | 说明 |
|---|---|---|
| `heartbeatIntervalMs` | 15000 | 客户端主动 ping |
| `heartbeatTimeoutMs` | 45000 | 超时未收到 pong ⇒ 判定断线 |

- RTT 由 ping/pong 的往返时间测得（`get rttMs`），是 HUD 与性能面板展示的"网络往返延迟"。
- **服务端每次心跳都会复查**：会话是否撤销/过期 + 情侣关系是否仍 active。任一失效 ⇒ 服务端发 `session.replaced` 并 `close(4003)` ⇒ **解绑能真正把人踢下线**（20.4A 阶段"解绑只影响 HTTP 访问"，20.4B 起实时连接也一并失效）。

---

## 5. 玩家状态同步

### 5.1 上行（客户端 → 服务端）

| 消息 | 频率 | 内容 |
|---|---|---|
| `player.state` | 运动中 `stateUploadIntervalMs = 90ms`（≈ **11Hz**）；静止 `idleStateIntervalMs = 500ms`（≈ **2Hz**） | `position{x,y,z}` / `rotation` / `velocity` / `movementState` |
| `player.animation` | 状态变化时 | `animation`（Idle/Walk/Run/Jump/Wave…）+ `eventId`（一次性动作去重） |
| `player.action` | 事件驱动 | `action`（挥手等）+ `eventId` |

**「禁止每帧发送完整玩家数据」已落实**：上传是 11Hz（不是 60FPS），静止时降到 2Hz，且**只发增量字段**（不含世界数据、不含模型）。

**服务端落库纪律**：`player.state` / `player.animation` **只存在 DO 内存**；位置按 `playerStatePersistMs = 5000ms` 节流落一次 `orbit3_entities(entity_id='actor:<userId>', kind='actor')`，**复用同一行**，**不逐帧写 D1**。

### 5.2 下行（服务端 → 客户端）

`player.join` / `player.state` / `player.animation` / `player.action` / `player.leave` / `player.presence`，由房间广播给同世界其它连接。

---

## 6. 插值、外推与纠正（规格 §9）

### 6.1 缓冲与插值

- `RemotePlayer` 维护一个**带序号的状态缓冲**。
- 渲染时间 = 当前时间 − `interpolationBufferMs`（**140ms**，落在规格 100–180ms 区间内）。
- 在两个已收到的状态之间做**位置线性插值** + **朝向最短弧插值** + **速度平滑**。
- **丢弃过期乱序状态**：按 `sequence` 排序；`sequence` 小于已应用的最大值 ⇒ 直接丢弃（**绝不让旧位置覆盖新位置**）。

### 6.2 有限外推

- 没有新状态时，最多外推 `extrapolationLimitMs = 200ms`（规格 150–250ms 区间内）。
- **超出上限 ⇒ 停住**：位置冻结、速度归零、`movementState = idle`。
  ⇒ **断线后远端角色不会无限行走**（这是规格 §10 明写的要求）。

### 6.3 权威纠正

- 服务端下发的状态与本地插值结果偏差 > `snapDistance`（2.5）⇒ **立即对齐**并记录 `lastCorrectionError`。
- 小偏差按 `positionLerpRate`（12）平滑收敛，不硬跳。
- **「不得利用视觉插值掩盖服务端状态错误」**：纠正量是显式可观测的（面板显示"最近服务端纠正误差"），不是被插值悄悄吸收。

---

## 7. 动画同步（规格 §10）

**不传输每根骨骼的每帧变换矩阵**。同步的是：动画状态 + 播放速度 + 一次性动作事件 ID。

| 网络侧 | 客户端侧 |
|---|---|
| `movementState` = Idle / Walk / Run / Jump / Land | 映射到 `Idle / Walk / Run / Jump / Land` 动画 |
| `player.animation.animation` | 显式指定动画（如 Wave） |
| `player.action` + `eventId` | 一次性动作；**同一 eventId 只播一次**（去重表 `eventHistorySize = 32`） |

**跳跃同步的是物理状态而非动画名**：`player.state` 里带垂直速度与离地标志，客户端据此判断"上升/下落/落地"，因此**从高处跳下时对方看到的是合理的下落与落地**，而不是"播了 Jump 动画但人悬在空中"。

**未实现的部分如实标注**：拥抱 / 牵手 / 睡觉等情侣动作**留待 20.4C**。20.4B **不用虚假动画冒充已完成**。

---

## 8. 远端角色的三条禁令（实现层保证）

| 禁令 | 实现保证 |
|---|---|
| 远端角色不得监听本地键盘/摇杆/鼠标 | `RemotePlayer` 的位置**只**由 `applyState()` 写入，构造时不接触 input 模块 |
| 本地寻路不得自动操控真实在线玩家 | 远端实体**不进本地寻路系统**；本地寻路只对本地玩家生效 |
| 同一用户不得出现两个正式角色 | 服务端 `playerId = "p_" + userId`，同账号新连接接管旧连接（`close(4001,"replaced")`） |

---

## 9. HUD 与交互（规格 §15）

- 现有横屏 HUD 增加**紧凑情侣状态入口**：对方头像/昵称/在线状态/是否在同一世界/连接状态。
- **不允许持续遮挡游戏画面的连接弹窗**：连接状态走 HUD 内的状态位（与 20.4A 的 `#netState` 同一套渲染），不是模态弹窗。
- 基础互动：挥手打招呼 + 对方进出世界提示（轻量、非模态）。
- **不允许通过强制传送控制另一名玩家**：20.4B 不实现任何"拉对方过来"的能力。

---

## 10. 游客模式完全不受影响

- `LocalWorldProvider`（游客）**不创建 `NetClient`**，不发任何 WS 帧，不加任何实时状态位。
- 游客的本地猫 `this.cat` 与远端宠物实体是**两回事**：游客模式下不存在远端宠物。
- 回归验证见 `test/engine3d-204a-provider.mjs`（72 断言）与 `test/engine3d-204b-net.mjs`（167 断言）。

---

## 11. 已知同步边界（如实声明）

1. **玩家位置是客户端上报**，服务端只做速度/连续性约束的反传送。**没有完整服务端物理模拟，不得宣称已实现完整防作弊。**
2. **宠物跟随是占位**（贴玩家位置），`behaviorShared=false`，**行为未共享**。
3. **断线 120s 后不能 resume**，必须重新 `session.join`（`sessionResumeTtlMs`）。
4. **插值参数是调试初值**（100–180ms / 150–250ms 区间内取值），规格允许按实机手感再调；当前取值集中在 `NET_CONFIG`，**集中可调**。
5. **真实设备上的手感未经真机验证**：当前全部为浏览器模拟视口 + 合成事件，真机验收清单见 `MOBILE-TEST-REPORT.md`。
