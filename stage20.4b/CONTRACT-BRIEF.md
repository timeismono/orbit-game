# ORBIT 3.0 · 第 20.4B 阶段 · 全队契约简报（唯一事实来源）

> 本文件由 Team Lead 维护。**所有 teammate 必须先读本文件再动手。**
> 与用户原始需求冲突时，以用户原始需求（20.4B 规格）为准，并立即回报 Lead。

---

## 0. 基线与硬约束

| 项 | 值 |
|---|---|
| 仓库根 | `D:\ai\orbit-game-20.3a` |
| 分支 | `feature/20.4b-realtime-multiplayer`（自 `origin/master` @ `d99148b` 切出） |
| 基线提交 | `d99148b`（= 20.3A~20.4A 全链路已并入 master） |
| 生产版本 | `795131ee-e155-4379-83e8-61183a64b4c4`（20.4A）= **回滚目标** |
| 生产 D1 | 已执行 `db/20261209_orbit3_world_v2.sql`（6 张 orbit3 表齐备、全部 0 行） |
| 本地主 dev | `http://127.0.0.1:8787`（persist `C:\Temp\orbit-state`，LOCAL_AUTH 未开） |
| 本地测试 dev | `http://127.0.0.1:8788`（persist `C:\Temp\orbit-state-test`，`--var LOCAL_AUTH:1`） |
| Playwright | `import playwright from "file:///d:/ai/grok/winter-qa/node_modules/playwright/index.js"`；本机只有系统 Edge（`channel:"msedge"`） |

### 硬约束（违反即返工）

1. **禁止重新开发现有 Three.js 引擎**；禁止恢复 2.5D 架构；禁止替换正式角色/猫咪模型（男孩 ~48k 面、女孩 ~48k 面、猫 ~10k 面、三档 LOD）。
2. **禁止把本地 NPC 冒充真实在线玩家**；禁止用客户端数据覆盖服务端权威世界；禁止绕过身份权限与建造规则。
3. **禁止每帧把玩家位置写入 D1**；禁止每次操作传输完整地图；禁止为了过测试取消碰撞/距离/基岩保护。
4. **禁止未经授权迁移生产数据库、禁止未经授权部署生产环境**。
5. **禁止隐藏失败用例或伪造真机测试**。真机验收与浏览器模拟验收必须明确区分。
6. **不得提交、不得推送、不得部署** —— 提交与推送由 Lead 统一执行。
7. 保留全部既有功能与正式美术资产；游客本地试玩模式必须原样保留。
8. 现有 2.5D 业务（`/api/room/*` 的 build/coop/life/pet、farm/coop/life 页面）**不得回归**。

---

## 1. 20.4A 前置核验结论（Lead 已确认）

- 20.4A **已实现并已部署生产**：服务端权威世界（`src/orbit3-world.mjs` / `src/orbit3-store.mjs` / `src/orbit3-api.mjs`）、传输层契约（`src/orbit3-protocol.mjs`）、共享规则核心（`src/orbit3-rules-core.mjs`，客户端 `src/engine3d/building/rules.mjs` 是它的薄封装）、客户端仓储层（`src/engine3d/world/{world-repository,local-provider,remote-provider}.mjs`）。
- 20.4A **明确未做**：实时推送 / 房间广播 / 玩家状态同步 / 共享宠物 / 离线合并 / 服务端物理。
- 20.4A **残留信任边界**（必须写进 20.4B 安全报告，不得宣称已解决）：
  - 角色位置仍是客户端上报（服务端只做速度约束 + 连续性 + 上报间隔校验）；
  - 生产会话兼容性在仓库内无法自证（生产登录由上游 `waimai-web.pages.dev` 代理）；
  - 极端争用下同目标并发仍可能返回 409；
  - 单次命令落库非原子（target-CAS → chunk-CAS → revision 自增，非同一 D1 batch 事务）。
- **服务端核心缺口（20.4B 必须正面处理）**：`src/engine3d/multiplayer/index.mjs` 至今是 30 行 `NOT_IMPLEMENTED` 空壳；仓库内**没有任何**三维实时同步实现。

### 既有可复用资产（Lead 已核对源码）

- **`src/room.js` 的 `CoupleRoom` 已经支持 WebSocket**：`ctx.acceptWebSocket(server)` + `serializeAttachment({userId})` + `webSocketMessage` / `webSocketClose`；DO 是 SQLite 型（`ctx.storage.get/put` KV 风格 API 可用）。**但它是 2.5D 地图房**（`MAPS` 是 16×10 之类的 2D 网格、pose 含 hug/hand/photo、字段是 `mapId/x/y/facing/pose`），承载不了三维世界语义（worldRevision、chunk 增量、3D 坐标/速度/动画序列）。**故 20.4B 新建独立 `WorldRoom`，不动 `CoupleRoom`**（拆分理由见 `ARCHITECTURE-204B.md`）。
- **DO 迁移必须新增 tag**：`wrangler.toml` 现有 `[[migrations]] tag="v1" new_sqlite_classes=["CoupleRoom"]`；新增类必须追加 `tag="v2"` 的新 `[[migrations]]` 块（Cloudflare 的 migrations 是追加式的，不能改 v1）。
- **浏览器端同源 cookie 可用于 WebSocket 升级**：`currentAuth(request, env)` 读 cookie `wm_sid` → 查 `sessions` 表；浏览器 WS 握手会带同源 cookie，**不需要把令牌放进 URL**。
- **`src/engine3d/**` 与 `src/*.mjs` 可以互相 import**：`src/engine3d/building/rules.mjs` 已经 `import ... from "../../orbit3-rules-core.mjs"`，且 `node tools/build-engine.mjs` 打包成功。→ **共享协议模块放在 `src/engine3d/multiplayer/protocol.mjs`，Worker 端 `src/world-room.js` 直接 import 它**，做到「一份协议定义，两端共用」。

---

## 2. 目标架构（Lead 已定，允许在实现中微调，但必须回报理由）

```
浏览器 A（情侣甲）                Worker (src/index.js)                WorldRoom DO (src/world-room.js)
  │                                    │                                        │
  │  GET /api/world/ws  (Upgrade) ───►│ 鉴权 currentAuth → memberOf           │
  │                                    │──► stub.fetch(request) ──────────────►│
  │◄── 101 Switching Protocols ────────┼────────────────────────────────────────┤
  │                                    │                                        │ acceptWebSocket
  │  session.join / player.state       │                                        │ 房间状态（内存）
  │  world.command ────────────────────┼───────────────────────────────────────►│
  │                                    │                                  权威执行：
  │                                    │                                  src/orbit3-world.mjs
  │                                    │                                  （**20.4A 同一套校验**）
  │◄══ world.operation.accepted ════════╪═════════════════════════════════════════┤
  │◄══ world.delta (广播给全房间) ═════╪═════════════════════════════════════════┤
```

### 2.1 房间隔离（规格 §03）

- 房间实例键 = **真实 worldId**（`couple-<coupleSpaceId>` / `personal-<userId>`），由服务端按登录会话推导，**客户端不得自选 worldId**。
- 不同情侣之间**绝不共享**：玩家位置、动画、建造事件、在线状态、宠物状态、世界存档、互动信息。
- 同一情侣双方无需手动输入房间号：登录后进入自己的世界即自动建立合法连接。

### 2.2 权威建造（规格 §11）

- WS 的 `world.command` **必须走 20.4A 的同一套权威校验**（`src/orbit3-world.mjs` 的 `checkWorldOwnership` / `executeBatch` / `acceptActorPosition`），**不得新建绕过校验的建造路径**。
- DO 内 `env.DB` 可用，因此 DO 能直接执行权威命令与落库。
- HTTP `POST /api/orbit3/build` 仍然保留可用（客户端在 WS 未就绪时可回退），两条路径**共用同一份校验与幂等实现**。
- 服务端确认之前客户端只能显示「待确认」视觉反馈，**不得写入正式世界数据**。
- 广播与响应可能重复/乱序 → 客户端按 `operationId` 去重。

### 2.3 消息契约（规格 §05）

统一信封：

```
{ protocolVersion, messageType, messageId, worldId, sessionId, sequence, worldRevision, payload }
```

消息类型（第一批）：
- 连接会话：`session.join` `session.accepted` `session.rejected` `session.resume` `session.resync` `session.replaced` `heartbeat.ping` `heartbeat.pong`
- 玩家状态：`player.join` `player.leave` `player.state` `player.animation` `player.action` `player.presence`
- 世界状态：`world.snapshot` `world.delta` `world.command` `world.operation.accepted` `world.operation.rejected` `world.resync`
- 实体：`entity.spawn` `entity.update` `entity.remove`
- 互动：`interaction.request` `interaction.accepted` `interaction.rejected` `interaction.completed`

规则：未知消息类型 / 非法字段 / 超大消息 / 不兼容协议 → **明确拒绝并给原因**，不得静默丢弃（可静默丢弃的只有心跳噪声类）。

### 2.4 频率与插值（规格 §08 §09）

集中配置在 `src/engine3d/config/tuning.mjs` 新增 `network` 区：
移动状态上传 **10–15Hz**；服务端广播 **10–20Hz**；插值缓冲 **100–180ms**；外推上限 **150–250ms**；静止降频。
**禁止按 60FPS 持续发送完整玩家数据。**
本地角色即时响应（不等待服务端确认）；远程角色用带序号+时间戳的状态缓冲做位置/朝向插值、速度平滑、有限外推、权威纠正（小误差平滑、严重非法明确恢复）。

### 2.5 客户端玩家模型（规格 §07）

- 现有 `this.character` = 本地玩家；`this.girl` = 本地 NPC 伙伴；`this.cat` = 本地宠物。
- 20.4B 新增**远程玩家实体**（由网络状态驱动），**不得监听本地键鼠/摇杆**；本地寻路不得操控远程角色。
- 角色身份按账号设置决定，**不按进入房间先后顺序分配**。
- 第一人称下只隐藏**本地**角色可能遮挡镜头的部分，不影响对方看到完整角色。

### 2.6 会话安全（规格 §06）

- 连接前校验：会话有效 / 用户属于该世界 / 情侣关系有效 / 世界可访问 / 协议版本兼容。
- **同一账号在同一世界只控制一个逻辑玩家**：新连接接管时旧连接收到 `session.replaced` 并进入只读或退出（不得出现一个用户控制两个正式角色）。
- 解绑 / 注销 / 会话失效 / 权限撤销 → 必须能终止相关连接（心跳时复查，或解绑后广播下线）。
- 调试面板与日志**不得泄露令牌**；连接票据若需要，必须短期、受限、可撤销，且**不得放进 URL**。

### 2.7 宠物（规格 §16）

- 保留正式模型与既有行为系统。
- 共享宠物需要唯一 `entityId` + 所属 `worldId` + 位置/朝向/行为状态/跟随目标/动画状态/猫屋位置。
- **同一只猫不能由两个客户端各自独立决定正式行为**。
- 若完整迁移猫 AI 到房间层会显著扩大范围 → 本阶段只做**唯一实体 + 权威状态同步**骨架，并**明确标注当前宠物行为仍未共享**（不得把两只本地猫标注为正式共享宠物）。

---

## 3. 分工与写作用域（互不重叠）

| teammate | 任务 | 独占写作用域 |
|---|---|---|
| **world-server-lead** | 20.4B-1 服务端房间与协议 | `src/world-room.js`(新)、`src/engine3d/multiplayer/protocol.mjs`(新)、`src/index.js`、`wrangler.toml`、`test/orbit3-204b-protocol.mjs`(新)、`test/world-room.test.mjs`(新) |
| **camera-input-lead** | 20.4B-2 客户端网络层与远程角色 | `src/engine3d/multiplayer/net-client.mjs`(新)、`src/engine3d/multiplayer/remote-player.mjs`(新)、`src/engine3d/multiplayer/index.mjs`、`src/engine3d/engine/index.mjs`、`src/engine3d/client/hud.mjs`、`src/engine3d/ui/index.mjs`、`src/engine3d/config/tuning.mjs`、`test/engine3d-204b-net.mjs`(新) |
| **build-rules-lead** | 20.4B-3 世界增量与一致性 | `src/engine3d/world/remote-provider.mjs`、`src/engine3d/world/world-repository.mjs`、`src/engine3d/voxel/index.mjs`、`test/engine3d-204b-delta.mjs`(新) |
| **motion-lead** | 20.4B-4/5 宠物实体 + 双客户端验收 | `src/engine3d/character/pet.mjs`、`test/engine3d-204b-e2e.mjs`(新)、`test/support/orbit3-test-env.mjs`、`stage20.4b/logs`、`stage20.4b/screenshots` |

**Lead 独占**：`src/orbit3-protocol.mjs`、`src/orbit3-world.mjs`、`src/orbit3-store.mjs`、`src/orbit3-api.mjs`、`src/orbit3-rules*.mjs`、`src/engine3d/building/**`、`stage20.4b/*.md`（报告类）、`docs/**`、`db/**`、git 提交与推送。

> 写作用域重叠是**建议不是锁**，但改动冲突必须先互相 `send_message` 打招呼。

---

## 4. 汇报格式

每完成一个 P 级，立刻 `send_message` 给 `lead`，内容包含：
1. 改了哪些文件（路径 + 一句话说明）；
2. 新增/修改了哪些**可执行断言**（数量 + 断言所在的测试文件）；
3. 实测命令与输出摘要（贴关键行，不要贴全部日志）；
4. **未完成/已知问题**（如实写，不许用「基本完成」糊弄）；
5. 是否需要改动别人负责的文件（需要就写清楚要改什么）。

## 5. 优先级

- **P0**：能跑通的最短垂直链路（连接 → 加入 → 看到对方 → 移动同步）。
- **P1**：权威建造广播 + 增量应用 + 去重。
- **P2**：断线重连 + 会话恢复 + 宠物骨架。
- **P3**：调试面板 + 弱网降级 + 性能优化 + 完整验收。

**边做边落盘**：每完成一块立刻 `write` 到磁盘，不要攒大段代码再写。
