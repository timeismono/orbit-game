# ORBIT 3.0 · 第 20.4B 阶段 · 双客户端端到端验收报告（E2E-REPORT-204B）

> 分支：`feature/20.4b-realtime-multiplayer` · 生产未动（仍是 20.4A `795131ee`）
> 环境声明：**本报告全部为浏览器模拟结果（Playwright + 系统 Edge headless），没有真机**。
> 测试基建：`test/engine3d-204b-e2e.mjs`（三态 pass / fail / blocked）、
> `test/support/orbit3-test-env.mjs`（现场注册真实账号 + 真实情侣绑定，独立测试库 `C:\Temp\orbit-state-test` / 8790 隔离库）。
> 明细 JSON：`stage20.4b/logs/e2e-204b-<时间戳>.json`（每轮全量 70 行）。

---

## 0. 结论速览

| 轮次 | 时间（CST） | 结果 | 说明 |
|---|---|---|---|
| 第 1 轮（12-09 20:00） | 12-09 | 通过 20 / 阻塞 10 / 失败 0 | 发现 WS 通道未启用（dist 旧包）+ 双通道位置打架 |
| 第 2 轮（12-09 20:35） | 12-09 | 通过 ≈22 / 阻塞 8 / 失败 0 | 3.8 双方互见转 PASS；3.9/3.10 仍阻塞 |
| 第 3 轮（12-09 22:41） | 12-09 | 通过 64 / 阻塞 3 / 失败 3 | 身份归属修复生效；5.1/5.4 TELEPORT、3.10 跳跃待查 |
| 第 4 轮（12-09 23:01） | 12-09 | 通过 64 / 失败 2 / 阻塞 4 | 明细 `e2e-204b-1796828482733.json` |
| 第 5 轮（12-10 23:44） | 12-10 | 通过 66 / 失败 3 / 阻塞 2 | soak 30 分钟首次跑满；5.4/6.1 仍是 harness 口径问题 |
| **最终轮（12-11 00:25–01:06）** | 12-11 | **通过 70 / 失败 0 / 阻塞 0（共 70）** | 明细 **`e2e-204b-1796922200049.json`**；§4 三十条对照 **29 pass + [29] 实为 PASS**（见 §2 注） |

**最终轮关键实测值**（8790 隔离实例 + `C:\Temp\orbit-state-204biso` + 脚本自重建 dist `game.js` 1,008,526 B）：

| 项 | 实测 |
|---|---|
| 3.8 双方互见 | 双方 WS online；远端实体数 A=1 / B=1（= 在线人数−1，无双份实体） |
| 3.9 移动同步 | A 本地位移 5.77 格 → B 侧远端位移 5.34 格（5.50,25.50 → 3.16,20.70） |
| 5.1 同目标并发 | **有效迭代 100 组**（用 1 座干净世界）：单方落地 100、双方都落地 0；落败码 OCCUPIED 72 / TARGET_CONFLICT 30 |
| 5.2 独立目标并发 | **有效迭代 100 组**（用 2 座干净世界，落点互不重叠）：**双方都成功 100、冲突 0**，耗时 151.1 s |
| 5.3 断线重连 | **50 轮**断线→401→恢复→200，revision 始终一致，耗时 4.0 s |
| 5.4 弱网四档 | 实测 RTT 20-50→104 ms / 80-150→141 ms / 200-300→343 ms / 500→580 ms；同 operationId 重放 **4/4 duplicate**；revision 18→22、方块 5335→5339（**数据未损坏**） |
| 5.5 长时稳定性 | **持续运行 30 分钟 / 871 轮读世界，零异常**，末 revision=22 |
| 5.6 服务端重启 | 复制持久化目录 → 新进程（8799）读回**同一世界、同一 revision=22** |
| 6.1 回归 | **26 个套件全部通过**：7 个业务 flow（couple/build/coop/life/world/pet/**farm**）+ 12 个引擎/协议单测 + 4 套回归 e2e（20.3B-01 / 20.3B-02 / 20.3B / 建造 = **146 项**） |

> **[29] 的说明（如实）**：最终轮 JSON 里 6.1 行是 `pass`（26/26 套件通过），但脚本在 §6 之前就先打印了 §4 对照表，所以当轮日志里 [29] 仍显示「对应场景未执行（6.1）」。这是 **harness 打印顺序缺陷**，已修（§6 后重算并打印「终版对照表」，JSON 的 `spec` 字段改为终版），**不是产品或回归失败**。

阶段过程中被定位并**修复的真实缺陷**（每一条都被 e2e 卡出来过）见 §3。

---

## 1. 第 4 轮明细（`e2e-204b-1796828482733.json`，pass=64 fail=2 blocked=4 / total=70）

### 1.1 权限与隔离（全部 PASS）

未登录 401（GET/POST）、双方同世界（worldId 一致）、情侣 B 独立世界、跨情侣读写 403、
伪造 wm_sid 401、解绑后旧会话 403、两对情侣隔离、无效会话拒绝。

### 1.2 建造 / 拆除 / 持久化（全部 PASS）

A1 放置 → A2 立即可见；退出重进可见；拆除可见；同位置并发恰好一方成功；
同拆恰好一方生效；无关方块都成功；远处无关修改不取消当前拆除；
重复 operationId 幂等；提前提交拆除被拒；超距被拒；基岩不可破坏；
禁止在角色身体内放置；服务端成功客户端未收到确认 → 重试一致；
**持久化失败不返回虚假成功**；一方退出另一方仍能建；退出方重进恢复；断网重连一致；
游客模式不受影响；同账号重复登录；**服务端重启后数据仍在**。

### 1.3 当轮剩余问题（已全部定位并修复，见 §3）

| # | 问题 | 根因 | 修复 |
|---|---|---|---|
| 1 | 3.9 对方移动实时更新 BLOCKED | **后台标签页 rAF 节流** → 引擎 update 停摆 → 不上报 player.state（实测 A2 `sent=1` 只有 join；`bringToFront` 后 4 s 内 3→11） | e2e 每次操作前 `bringToFront` + `keyboard.down/up`（不是产品缺陷） |
| 2 | 3.10 双方同时跳跃 BLOCKED | 协议 `PLAYER_ANIMATIONS` 枚举**没有 fall/land**，客户端直接发 `"fall"` 被协议校验拒掉 → 对方看不到跳跃；且跳跃是短态，采样要读 `movementState` 而非动画名 | 客户端发送前映射 `protocolAnimationOf()`；远端按竖直速度推导 jump/fall；`test/_lead204b_jump.mjs` 实测 B 侧采样到 `movement:"fall", vy:-7.3` |
| 3 | 5.1 / 5.4 `TELEPORT` | **双通道位置基准打架**：WS 每 5 s 把浏览器真实位置写进 `orbit3_entities` actor 行，HTTP 并发夹具用**合成位置** → 速度约束判瞬移 | 压测夹具与 WS 用同一位置（20.4A 已有做法：固定位置 + 预热对齐），或纯 HTTP 并发不建 WS 会话 |
| 4 | 5.4 「revision 变了 18→19」 | 断言口径：前一个 RTT 档的放置已把版本推进 → 弱网档应改断言「内容一致」而非「版本不变」 | 修 harness 断言 |
| 5 | 5.5 soak / 6.1 回归 | 未开开关（`ORBIT_204B_SOAK_MINUTES=30` / `ORBIT_204B_SKIP_REGRESS=1`） | 最终轮真跑 |
| 6 | 3.7 `page.goto` 超时 | dev server 正在被热重载/并发占用 | 隔离实例 + 重试 |

---

## 2. 最终轮（8790 隔离实例，当前 dist，30 分钟 soak + 回归全开）

- **结果：通过 70 / 失败 0 / 阻塞 0（共 70）**，明细 `stage20.4b/logs/e2e-204b-1796922200049.json` + `e2e-204b-latest.log`。
- 客户端产物：e2e 脚本自带 `node tools/build-engine.mjs` 重建（`game.js` 1,008,526 B）后加载。
- 环境变量：`ORBIT_TEST_BASE=http://127.0.0.1:8790`、`ORBIT_STATE_DIR=C:\Temp\orbit-state-204biso`、`ORBIT_204B_SOAK_MINUTES=30`（**不设** `ORBIT_204B_SKIP_REGRESS`）。
- **运行期独立性**：8790 与 8788 隔离（不同 persist 目录），避免 wrangler dev 单 worker 互相挤兑；`ORBIT_STATE_DIR` 必须与被测实例一致（故障注入 / 世界清理 / 限流清理 / 重启复制都走它）。

### 2.1 harness 侧在本阶段修掉的问题（都是「测试说谎」，不是产品缺陷）

| # | 问题 | 修法 |
|---|---|---|
| 1 | 账号池耗尽 → §1 凑不出 3 对情侣 → §3 全线假失败 | `setupCouples` 不够时**现场注册全新情侣补足**（`createFreshCouple`） |
| 2 | 5.4 用全局旧基线断言「revision 不变」→ 上一档自己的放置把版本推进后必然误报 | 基线**每档重取** |
| 3 | 2.15 / 5.6 / 6.1 / 世界清理硬编码默认 persist 目录 → 8790 实例上故障注不到、重启复制错库、farm-flow 读错库 | 统一 `STATE_DIR = ORBIT_STATE_DIR \|\| 默认` |
| 4 | §4 对照表在 §6 之前打印 → [29] 永远「未执行」 | §6 后重算并打印终版表，JSON `spec` 用终版 |
| 5 | 3.9/3.10 后台标签页 rAF 节流 + 跳跃只看动画名 | 操作前 `bringToFront`、`keyboard.down/up`、读 `movementState` 并连跳采样 |
| 6 | 5.1/5.4 HTTP 夹具位置与 WS 上报位置打架 → TELEPORT | 弱网前 `alignActorPosition` 对齐服务端真值 |

### 2.2 附带回归证据（独立执行，2026-12-10，8787）

| 套件 | 结果 |
|---|---|
| 7 个业务 flow（build/coop/couple/farm/life/pet/world） | **7/7 全 PASS**（需先清 `couple-invite%` 限流额度） |
| `engine3d-build-e2e.mjs`（20.3A） | **51 通过 / 0 失败** |
| `engine3d-203b-e2e.mjs`（20.3B） | **36 / 0** |
| `engine3d-203b01-e2e.mjs`（20.3B-01） | **25 / 0** |
| `engine3d-203b02-e2e.mjs`（20.3B-02） | **34 / 0** |
| 单元测试 45 文件 | **2384 断言**（含 20.4B：protocol 166 / world-room 177 / net 404 / delta 142 / memory 63 / deltas 29 / **broadcast 15**） |

> ⚠️ 回归环境坑：8787 主库（`C:\Temp\orbit-state`）的 schema 曾被清空 → 注册 500。
> 已用 `db/*.sql` 全量重建（其中 3 个文件因 `duplicate column name` 中断，需剔除重复 ALTER 后重放 seed）。
> **这是本地测试库损坏，不是产品回归**。

---

## 3. 阶段过程中被 e2e 卡出来并修复的真实缺陷

| # | 缺陷 | 根因 | 修复 | 落点 |
|---|---|---|---|---|
| 1 | **WS 通道未启用**（第一轮 multiplayer.enabled=false） | dist 是旧包 / 客户端 bundle 未接入 multiplayer | e2e 脚本自带 `node tools/build-engine.mjs` 重建；引擎侧接入 MultiplayerSession | `src/engine3d/engine/index.mjs` |
| 2 | **房间永远停在 syncing** | `session.connect(); session.join();` 在 socket 未 open 时发出 → 被 `send()` 以 `not-open` 丢弃 | join 排队 + `onOpen` 补发；**每次重连都重新 join** | `multiplayer/net-client.mjs`、`multiplayer/index.mjs` |
| 3 | **把「自己」当成伙伴**（纠正误差 26.56 m、对方距离 0 m） | 服务端广播 `player.state` 缺发送者身份；客户端按 userId 与 playerId 各建一份实体 | 服务端广播补 `playerId`/`userId`；客户端 `_findRemoteKey` 双向匹配 + 跨前缀互认 `p_<userId>`，`_ensureRemote` 复用同一实体 | `world-room.js`、`multiplayer/index.mjs` |
| 4 | **HUD 伙伴距离永远停在旧值** | `_publishPartnerState()` 只在实体增删/网络状态变化时调用 | 每 500 ms 节流刷新（离线/游客不空转） | `engine/index.mjs`、`multiplayer/index.mjs` |
| 5 | **远端模型 + 控制器泄漏** | 建实体用 userId、离场用 playerId 找不到 | 引擎侧 `_remoteEntityKey()`（双向 + 跨前缀）+ `_rekeyRemoteEntity()` 统一键 | `engine/index.mjs` |
| 6 | **对方看不到跳跃** | 协议动画枚举无 `fall/land`，直接发被拒；且应按物理状态（竖直速度）而非动画名同步 | 发送前 `protocolAnimationOf()` 映射；远端按 `velocity.y` 推导 jump/fall | `multiplayer/index.mjs`、`remote-player.mjs` |
| 7 | **对方看不到实时建造** | 建造走 HTTP 权威入口，但 `world.delta` 只在 DO 的 `world.command` 分支广播 | HTTP 成功后 Worker 侧 `notifyRoomOfWorldChange()` → 房间 DO 内部通道 `POST /broadcast-delta` 广播（无对外路由 + 校验 worldId；广播失败不影响已成功的建造） | `orbit3-api.mjs`、`world-room.js` |
| 8 | 服务端拒收位置类违规时客户端**无感知** | 只回 `world.operation.rejected`，客户端静默丢弃 | `_onPositionRejected()`：如实 toast + 暂停该位置上报（位置移动 ≥1 格且过 3 s 冷却才恢复，避免连续 3 次违规被 close(1008)） | `multiplayer/index.mjs` |
| 9 | 假 D1 条件求值缺运算符 → **操作账本被清空** | `evalCondition` 不认识 `<`/`<=`/`!=`/`IS NULL`，兜底 `return true` → DELETE 全表命中 | 补齐全部运算符 | `test/support/fake-d1.mjs` |

---

## 4. 并发压力测试（最终轮实测）

| 项 | 结果 | 日志 |
|---|---|---|
| **100 组同目标冲突** | 有效迭代 **100 组**（尝试 101 次，用 1 座干净世界）：**单方落地 100 / 双方都落地 0 / 双方都被拒 1**；落败码 OCCUPIED 72 / TARGET_CONFLICT 30 | `e2e-204b-1796922200049.json` §5.1 |
| **100 组独立目标并发** | 有效迭代 **100 组**（用 2 座干净世界，落点互不重叠）：**双方都成功 100 / 冲突 0**，耗时 151.1 s | 同上 §5.2 |
| **50 轮断线重连** | 50 轮断线→401→恢复→200，revision 始终一致，耗时 4.0 s | 同上 §5.3 |
| **≥30 分钟持续运行** | **30 分钟 / 871 轮读世界，零异常**，末 revision=22 | 同上 §5.5 |
| **弱网四档** | RTT 104 / 141 / 343 / 580 ms（注入 20-50 / 80-150 / 200-300 / 500）；重放幂等 4/4 duplicate；revision 18→22、方块 5335→5339（**数据未损坏**） | 同上 §5.4 |
| **服务端进程重启** | 复制持久化目录 → 新进程（8799）读回同一世界、同一 revision=22 | 同上 §5.6 |
| **20.4A 并发回归** | `test/orbit3-concurrency.mjs`（同目标 100 / 独立目标 100 / 幂等 50） | `stage20.4b/logs/regression-204a-reruns/orbit3-concurrency-*.json` |

> 同目标并发曾出现「只完成 38/51 组」：原因是**测试世界被前几轮的塔占满**、可用可达列不足 →
> 修法：目标格用尽时**自动新建情侣 + 新世界**并重置有效迭代计数（`createFreshCouple`）。

---

## 5. 移动端与真机边界

- 本阶段所有浏览器用例均标注「**浏览器模拟，非真机**」（横屏 667×375 / 844×390 / 932×430 布局体检、触控点按/长按/拖动、页面零 console error）。
- 真机待测清单（M1–M20：后台恢复、Wi-Fi 切换、帧率、触控热区、电量等）见 `MOBILE-TEST-REPORT.md` §5，**未执行**。
- 手机「后台恢复」用浏览器模拟了「切后台 → 前台 → WS 重连 → 世界一致」（3.12 PASS，visibilitychange 模拟）。

---

## 6. 复现命令

```powershell
# 1) 隔离测试实例（避免与其它套件互相干扰；必须带工作目录）
Start-Process cmd.exe -ArgumentList '/c','npx --yes wrangler@4 dev --port 8790 --ip 127.0.0.1 --persist-to C:\Temp\orbit-state-204biso --var LOCAL_AUTH:1 > D:\ai\_wdev_iso.log 2> D:\ai\_wdev_iso.err' -WorkingDirectory 'D:\ai\orbit-game-20.3a' -WindowStyle Hidden

# 2) 双客户端 30 条验收（自带重建 dist；30 分钟 soak + 回归全开；persist 目录必须与实例一致）
$env:ORBIT_TEST_BASE = "http://127.0.0.1:8790"
$env:ORBIT_STATE_DIR = "C:\Temp\orbit-state-204biso"
$env:ORBIT_204B_SOAK_MINUTES = "30"
node test\engine3d-204b-e2e.mjs

# 3) 双客户端录像（互见 / 双向位移 / 放置实时可见）
$env:ORBIT_TEST_BASE = "http://127.0.0.1:8790"; node test\engine3d-204b-video.mjs

# 4) 双客户端纠正误差 / HUD 距离刷新专项
node test\engine3d-204b-correction.mjs
```

## 7. 遗留（如实）

1. 远端玩家仍是**视觉表现体**（不参与本地碰撞/寻路，双方会互相穿模）→ 需服务端权威碰撞（20.4C）。
2. **跨玩家占位未实现**：服务端只校验发起者自身占位（[12] 的通过口径是「发起者自身」）。
3. 拆除的 **WS 推送未单独覆盖**（[8] 通过口径是 HTTP 拉取可见 + 广播机制与放置共用同一条通道，`test/orbit3-204b-broadcast.mjs` 的 E 组覆盖了拆除广播）。
4. 共享猫**行为决策未共享**（`behaviorShared:false`）→ 20.4C。
5. 真机（M1–M20）**未执行**。
6. 30 分钟 soak 验证的是「世界一致性零异常」，**未采样浏览器堆内存曲线**。
