# ORBIT 3.0 · 20.4A 团队协作契约（CONTRACT-BRIEF）

> 所有 teammate 必读。本文件是 20.4A 三个并行分支的唯一事实来源。
> Lead 维护；改动前先与 Lead 同步。

## 0. 分支与基线

- 仓库根：`D:\ai\orbit-game-20.3a`
- 分支：`feature/20.4a-authoritative-world`（从 `feature/20.3b02-playtest-fixes` @ `281c7e1` 切出）
- **不要合并任何 PR，不要提交，不要推送，不要部署。** 所有提交由 Lead 统一做。
- 生产版本 `9557630f-322b-4caa-9a68-d1babc887db8`（20.3B-02）。**未经授权禁止部署生产、禁止对生产 D1 执行迁移。**
- 本地 dev server：`http://127.0.0.1:8787`（wrangler dev，D1 persist 在 `C:\Temp\orbit-state`）
- 本地 D1 已建好 orbit3 三表 + 20.4A 新表（`db/20261207_orbit3_world.sql` + `db/20261209_orbit3_world_v2.sql`）。

## 1. 传输层契约（已由 Lead 实现，**不要重写**）

`src/orbit3-protocol.mjs` —— 客户端与服务端**共同 import** 的纯函数模块（无 D1 / three 依赖）。

| 导出 | 说明 |
|---|---|
| `ORBIT3_PROTOCOL_VERSION` | `"orbit3-world/v1"` |
| `WORLD_TYPE` / `WORLD_STATUS` | `guest/personal/couple/dev`；`active/frozen/archived` |
| `OPERATION_TYPE` | `placeBlock` / `removeBlock` / `rotateBlock`（本阶段只这三个） |
| `RESERVED_OPERATION_TYPES` | 预留类型，**必须明确拒绝**（`OPERATION_NOT_IMPLEMENTED`），不得假成功 |
| `ORBIT3_CODES` / `orbit3Message(code)` | 错误码全集 + 全中文文案 |
| `ORBIT3_FORBIDDEN_FIELDS` / `isUntrustedPayload(o)` | 反伪造字段表 |
| `normalizeTarget(cmd)` / `cellKey(c)` / `parseCellKey(k)` | 目标格归一化（严格整数，拒绝 NaN/Infinity） |
| `makeOperationId(prefix)` / `isValidOperationId(id)` | operationId 生成与校验（8..128 受限字符集） |
| `buildWorldCommand({...})` | 构造一条传输层命令 |
| `validateWorldCommandShape(cmd)` | 命令形状校验 → `{ok}` 或 `{ok:false,code,message}` |
| `commandFingerprint(cmd)` / `hashString(s)` | 「同 operationId 不同内容」判定用指纹 |
| `validateBatch(batch)` / `validateBatchEnvelope(batch)` | 批量上限 64；**顶层也做反伪造** |
| `buildWorldResponse({...})` | 响应体构造 |
| `MAX_COMMANDS_PER_BATCH` `64` / `MAX_BODY_BYTES` `65536` | 限制常量 |
| `DEMOLITION_SESSION_TTL_MS` `60000` | 拆除会话有效期 |
| `MAX_ACTOR_POSITION_REPORT_GAP_MS` `5000` | 角色位置上报最大间隔 |

> ⚠️ `src/engine3d/building/protocol.mjs` 是**引擎内部**命令模型（undo/redo、本地 ledger），与传输层格式不同。
> 转换在 provider 层做，**不要混用**。

## 2. 世界归属模型（§03 / §04）

- 归属**只由服务端**根据登录会话 + 真实情侣关系决定；**客户端传入的 worldId / coupleId / userId 一律不可信**。
- `guest`：游客试玩，仅本地，**绝不写正式世界表**，不产生正式存档污染。
- `personal`：登录用户独占（couple_id 空、owner_user_id = 用户 id），与其他用户世界隔离。
- `couple`：**唯一世界按情侣关系 ID 建立**，双方平等建造权限；一方离线另一方可继续建设；再次进入取同一份状态。
- `dev`：仅开发/测试环境，禁止与生产情侣世界混用。
- 世界不存在时**按需初始化**；**双方同时首次进入不得重复创建**（唯一部分索引 + 幂等 upsert）。
- 解绑后：立即撤销访问权限（旧会话不得再修改）、冻结或归档世界、**不删除共同建筑、不自动转移归属**。
- 重新绑定其他情侣后**不得读取上一段关系的世界数据**（世界 ID 必须与情侣关系绑定，新关系生成新 ID）。

## 3. 并发与幂等（§10）

- `worldRevision`：全局变更序号 / 同步游标。
- `targetRevision`：**局部**冲突检测（方块粒度）。远处无关方块变化 **不得** 取消当前合法拆除。
- `operationId` 在世界内唯一：
  - 重复提交**相同内容** → 返回已记录结果（不重复执行、不重复掉落）。
  - 重复提交**不同内容** → `OPERATION_MISMATCH`。
  - 相同目标冲突 → 只接受满足当前版本规则的那个（`TARGET_CONFLICT`）。
- 命令体带 `expectedTargetVersion` 时按乐观锁判；客户端不传时**不得**形同虚设（至少用当前值 + 冲突检测兜底）。
- 跨方块依附/支撑面等多目标命令要校验**全部**相关目标。

## 4. 服务端拆除会话（§09）

- 客户端**不能**用一个 removeBlock 请求直接破坏普通方块。
- 流程：开始拆除 → 服务端校验目标/权限/位置/距离/视线 → 生成**有限有效期**的拆除会话（记录方块类型、最早允许完成时间）→ 客户端展示进度 → 完成确认 → 服务端**再次**校验目标版本与规则 → 正式拆除。
- 支持**取消 / 过期 / 重复请求拒绝**；不信任客户端传入的耗时；不能靠反复提交完成请求绕过时间闸门；基岩绝不可作为可拆目标。
- 20.3B-01 的**目标锁定能力必须保留**（客户端侧）。

## 5. 客户端接入接缝（§12）

- 引擎**不直接引用 localStorage**；唯一注入点 `src/engine3d/engine/index.mjs:82` `this.store = createLocalStore(this.worldId)`。
- `BuildSession` 预留出站钩子 `onCommand`（`building/session.mjs:50-78`，引擎当前**未传**）与入站入口 `session.applyRemote(raw)`（`session.mjs:466-497`）。
- 落盘唯一位置 `session._writeAction`（`session.mjs:575-583`）→ `world.set(...,true)` 写 edits。
- `ENGINE_EVENTS`（`engine/index.mjs:52-59`）当前**无** net-state / save-state 事件 → 需新增。
- HUD 无网络/存档状态位 → 需新增（游客试玩/情侣共享世界/正在连接/正在保存/已保存/网络已断开/正在恢复世界状态/操作冲突）。
- 测试抓手：`client/game.mjs:172` `window.__orbit3d = engine`；`:194` `window.__orbit3dInput`；快照 `debugSnapshot()/buildSnapshot()/demolitionDebug()/operationState()`。
- 双账号先例：`stage20.1/e2e.mjs:109-118`（两个 `browser.newContext()` + `ctx.addCookies([...jar])` 各自持 `wm_sid`）。

## 6. 硬约束（对所有 teammate 生效）

1. 禁止重新开发 Three.js 引擎、禁止恢复 2.5D、禁止改角色 GLB、禁止清空生产库。
2. 禁止**为了通过测试**而关闭距离/碰撞/基岩保护/身份权限校验。
3. 禁止伪造测试结果、截图、真机结论；没有真实设备只能写「浏览器模拟 + 待真机清单」。
4. 禁止隐藏测试失败。
5. 不提交 / 不推送 / 不部署。
6. 保持现有建造 / 移动 / 跳跃 / 动画 / 镜头测试通过（回归不得破）。
7. 客户端与服务端规则**不得分叉**；若无法共享模块，**必须保留跨实现一致性测试**。

## 7. 汇报格式

完成后 `send_message` 给 `lead`，给出：
- 改动文件清单（路径 + 逐项说明）
- 新增/修改的测试文件与**断言条数**
- 实际运行命令与结果摘要
- 已知限制 / 信任边界残留
- 未完成项（不要谎报完成）
