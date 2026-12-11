# ORBIT 3.0 · 第 20.4B 阶段世界一致性说明（WORLD-CONSISTENCY.md）

> 阶段：20.4B 双人实时联网与共同建造
> 分支：`feature/20.4b-realtime-multiplayer`
> 本阶段**未部署生产**。

---

## 1. 结论速览

20.4B **没有引入第二套世界数据**。方块的最终状态、顺序、版本、幂等性全部沿用 20.4A 已上线的那一套：

| 一致性要素 | 20.4B 的做法 |
|---|---|
| 世界真值 | 唯一来源仍是 D1 `orbit3_chunks`；WS 房间**不存方块真值** |
| 权威命令 | WS 的 `world.command` 与 HTTP 的 `/api/orbit3/build` **调用同一个** `world.executeBatch()` |
| 规则判定 | 唯一实现 `src/orbit3-rules-core.mjs`（客户端/服务端共同 import）+ 121 断言跨实现一致性测试 |
| 版本体系 | `worldRevision`（全局顺序）/ `targetRevision`（逐格局部）/ `orbit3_chunks.revision`（**每块局部计数器，不是全局版本**）三者在 20.4B 被明确区分 |
| 增量同步 | 新增 `GET /api/orbit3/world/deltas`，以 **`orbit3_operations` 账本**为唯一增量来源 |
| 冲突 | 沿用 20.4A 逐格 `orbit3_targets` CAS + 逐区块 CAS；世界修改失败**逐条**返回中文原因 |

---

## 2. 三个"版本"的准确语义（本阶段重点澄清）

| 名称 | 存放位置 | 语义 | 谁递增 |
|---|---|---|---|
| `worldRevision` | `orbit3_worlds.revision` | **全局变更顺序游标**，单调递增，作为同步水位线 | 每次成功落盘后 `bumpWorldRevision` |
| `targetRevision` | `orbit3_targets.revision` | **单格局部版本**，乐观锁用 | 该格被写入时 |
| `orbit3_chunks.revision` | `orbit3_chunks.revision` | **该区块自己的写入计数器**（`revision = 旧值 + 1`） | 写该区块时 |

> ⚠️ **重要陷阱**：20.4A 里 `listChangedChunks` 曾被误当作增量来源，就是因为把 `orbit3_chunks.revision` 当成了全局版本。**块级 revision 只在块内单调，跨块不可比**，不能用来判断"某个世界改了多少次"。
> 20.4B 起，增量的唯一正确来源是 **`orbit3_operations.resulting_revision`（= 落盘后的全局 worldRevision）**。
> `src/orbit3-store.mjs` 中 `listChangedChunks` 已加注释「**不要再用它做增量同步**」。

---

## 3. 增量接口：`GET /api/orbit3/world/deltas`

### 3.1 参数

| 参数 | 默认 | 语义 |
|---|---|---|
| `since` | `0` | 客户端已应用到的全局版本（不含），取 `resulting_revision > since` 的操作 |
| `until` | 当前游标 | 上界；**显式给值会被 `Math.min` 夹到当前游标**，防止读到未来 |
| `worldId` | 服务端推导 | 可选，仅用于**收紧校验**：与推导值不符 → 403 NOT_MEMBER |

### 3.2 返回体

```jsonc
{
  "ok": true,
  "protocol": "orbit3-world/v1",
  "worldId": "couple-cpl_xxx",
  "worldRevision": 42,            // 当前全局游标
  "since": 10,                   // 回显
  "until": 42,                   // 实际使用的上界
  "resyncRequired": false,        // 账本缺口 → 必须整包重拉
  "resyncReason": "",
  "operations": [                // 逐条权威操作（唯一真相）
    {
      "operationId": "op_...",
      "actorUserId": "u_...",
      "operationType": "placeBlock",   // placeBlock | removeBlock | rotateBlock
      "resultingRevision": 11,         // 该操作落盘后的全局版本
      "createdAt": 1796813398919,
      "cells":    [{ "x": 3, "y": 6, "z": 1, "blockId": 6 }],
      "rotations":[]                    // rotateBlock 时为 [{x,y,z,rotation}]
    }
  ],
  "deltas": [ /* operations 的别名，兼容不同客户端命名习惯 */ ],
  "chunks": [                      // 受影响区块的最新整块数据（base64）
    { "cx": 0, "cy": 0, "cz": 0, "data": "…", "revision": 7,
      "worldRevision": 11 }        // ← 该区块内容对应的**全局**版本
  ]
}
```

- `cells` 的语义由 `operationType` 决定（`cellsFromOperationPayload`）：`placeBlock` → `{x,y,z,blockId}`；`removeBlock` → `{x,y,z,blockId:0}`；`rotateBlock` → 走 `rotations` 数组。
- `chunks` 是**受影响区块的当前整块快照**，用于"增量太大/冷启动/跨版本跨度大"的兜底；`env.DB.batch()` 一次往返取回。
- **`chunks[].revision`（区块局部计数器）与 `chunks[].worldRevision`（全局版本）是两个东西**：
  - `revision` = 该区块自己的写入次数，**跨块不可比**，不能用来判断全局新旧；
  - `worldRevision` = **账本里最后改动该区块的那次操作的 `resulting_revision`**（服务端遍历 operations 时按 chunk 坐标累计得出）⇒ 这份 chunk 数据对应的**全局**版本。
  - ⇒ 客户端**只有在本地游标 >= 该 `worldRevision` 时才可直接套用这份 chunk 数据**，否则会跳版本、破坏版本连续性。默认只在**整包重拉**路径使用它。

### 3.3 缺口检测（`resyncRequired`）

账本保留窗口为 **7 天**（`maybePruneOperations`）。若 `since` 之后最早的改动已经被裁掉（`earliestRevision > since + 1`），说明**中间有一段增量永久缺失**，此时返回：

```
resyncRequired: true
resyncReason : "增量链有缺口，请整包重拉世界"
```

客户端**必须整包重拉**，不得用残缺增量拼接出"看起来正确"的世界。（20.4B 客户端侧由 `RemoteProvider._resyncSnapshot()` 承接。）

---

## 4. 客户端增量语义（`src/engine3d/world/remote-provider.mjs`）

### 4.1 逐条判定

| 判定 | 动作 | `DELTA_STATUS` |
|---|---|---|
| `operationId` 已应用过 | 丢弃 | `duplicate` |
| `revision == 游标` | 丢弃（重放） | `duplicate` |
| `revision < 游标` | 丢弃（**过期乱序**，绝不能让旧状态覆盖新状态） | `stale` |
| `revision == 游标 + 1` | 应用，缓冲清空 | `applied` |
| `revision > 游标 + 1` | 先补齐中间段 | `gap` → 补齐后 `applied`；补不齐 → `resync`（整包重拉） |

### 4.2 快照锚点（解决"读快照期间恰好发生建造"）

规格 §13 明确要求：**初始化快照与实时增量之间必须建立明确的同步边界**，禁止"读取快照期间恰好发生建造，导致该操作既不在快照内也没收到增量"。

20.4B 的做法（`anchorRevision` + 增量缓冲）：

```
1. loadWorld()  → 记录 anchorRevision = 快照携带的 worldRevision
2. 快照落地前到达的增量  →  进 _deltaBuffer，**不提前应用**
3. 快照写入引擎完成 → 调用 commitSnapshot()
4. commitSnapshot() 按 worldRevision 升序放行缓冲中 > anchorRevision 的增量
5. 若放行超时（snapshotCommitGraceMs = 2000ms）→ 兜底强制放行或触发重拉
```

> **顺序不可颠倒**：必须先落地快照再 `commitSnapshot()`，否则缓冲里的增量会覆盖快照中的新内容。

### 4.3 远端增量不写本地存档

远端模式下 `saveLocal()` 是 **no-op**；`applyCells(trackEdit=false)` 写入的格子**不进 `world.edits`**。这条规则保证：
- 游客/本地存档**不会污染**正式情侣世界（规格 §④/§⑯）；
- 远端权威作废同格本地未确认编辑时，本地存档不会把"已作废"的编辑又写回去。

### 4.4 局部重建

`src/engine3d/voxel/index.mjs` 的 `applyCells(cells)`：写入格子 → 标脏受影响 chunk（**含跨界邻接 chunk**）→ 返回 `{changed, chunks, applied}`。只重建被标脏的 chunk，**不重载整张地图**。

字节布局：`(y * 16 + z) * 16 + x`（`applyChunkBytes`），与服务端 `orbit3_chunks` 的编码一致。

---

## 5. 双人同时建造的冲突处理

沿用 20.4A 的服务端判定，本阶段**没有新增规则**，只新增实时广播：

| 冲突 | 服务端行为 | 客户端表现 |
|---|---|---|
| 同一位置同时放置不同方块 | **只接受一条符合权威顺序的操作**；另一条返回 `OCCUPIED`（目标已被占用）或 `TARGET_CONFLICT`（目标版本已变） | 失败方撤销预览，显示**中文真实原因** |
| 同一方块同时拆除 | 拆除走**服务端拆除会话**闸门（20.4A）：只有一条命令能拿到会话并完成 | 失败方收到 `REMOVAL_NOT_READY` / `TARGET_CONFLICT` |
| 支撑面变化 | 服务端在执行时**重新校验六面吸附**（`hasNeighborSupport`）→ 支撑已被拆则 `NO_SUPPORT`「缺少支撑（需贴靠已有方块）」 | 失败方预览撤销 + 提示 |
| 独立位置同时建造 | 逐格 CAS 互不干扰，**两条都成功**（20.4B 并发压测：100 组独立目标 100/100 双方都成功） | 两边即时看到对方成果 |
| 远处无关改动 | 逐格 CAS，**不取消**当前合法拆除（20.4A 硬要求，20.4B 保留） | 长按进度不被无关事件打断 |
| 人物占位冲突 | 服务端按有效角色状态判断目标格是否被占用 → `ACTOR_OCCUPIED` | 提示该位置有人 |

**实时广播的时序**：成功 → 广播 `world.delta`（含 worldRevision + cells + operationId + actorUserId）→ 双方客户端按 §4 判定应用 → 只重建受影响 chunk。

> **20.4B 集成阶段补齐的一条真实缺口**：客户端建造走 HTTP `POST /api/orbit3/build`，而广播原本只在 DO 的 `world.command` 分支发生 → HTTP 建造成功的变更**不会实时推给对方**（对方只能重拉快照），违反规格 §11「实时共同建造」。修复：HTTP 成功后由 Worker 侧 `notifyRoomOfWorldChange()` 通知房间 DO 的内部通道 `POST /broadcast-delta`（DO 无对外路由 + 校验 worldId 一致；广播失败不影响已成功的建造）。详见 `NETWORK-PROTOCOL.md` §8.1 与 `REPORT-204B.md` §7.0；离线回归 `test/orbit3-204b-broadcast.mjs`（15 断言）。

---

## 6. 服务端权威性再确认（20.4B 未削弱）

| 约束 | 20.4A | 20.4B |
|---|---|---|
| 未登录访问正式世界 | 401 | 401（`currentAuth` 失败）→ 且**在 WS 升级之前** |
| 改 worldId 访问他人世界 | 403 NOT_MEMBER | 403 FORBIDDEN_WORLD（WS）/ 403 NOT_MEMBER（HTTP） |
| 伪造 coupleId / userId | 顶层反伪造 + 服务端推导归属 | 同上；WS payload 里的身份字段一律 `UNTRUSTED` |
| 解绑后继续访问 | 归属校验失败 | 归属校验失败 + **心跳踢线**（`close(4003)`） |
| 客户端宣布"建造成功" | 不允许 | 不允许；未收到权威确认前只是"待确认"预览 |

---

## 7. 断线恢复时的一致性

```
断线
 ├─ 世界：不受影响（D1 真值不受影响）
 ├─ 玩家瞬时状态：不补（本来就是瞬时表现）
 └─ 重连（≤120s）
      1. session.resume → session.resync（worldId/playerId/sessionId/serverTime + worldRevision + players + entities）
      2. 客户端带 since=lastRevision 调 /api/orbit3/world/deltas
      3. 逐条应用；若 resyncRequired → 整包重拉 GET /api/orbit3/world
      4. 未确认的本地 operationId：**不得**直接当成功；以服务端账本为准
      5. 玩家位置：上报最新位置（服务端反传送约束会校验）
```

**「不要直接把断线前的旧本地存档覆盖到服务端」**：远端模式下 `saveLocal()` 本身就是 no-op，物理上做不到。

---

## 8. 已知一致性边界（如实声明）

1. **落库非原子（20.4A 已知问题，20.4B 未彻底解决）**：target-CAS → chunk-CAS → revision 自增是三步，游标自增失败时**方块已落库但客户端收到失败**。彻底解法是把区块写与游标自增合并进同一 D1 batch 事务（DO 编排已具备条件，见 `ARCHITECTURE-204B.md` §12），**本阶段列为待办**。
2. **同世界写入仍可能 409**：一个 worldId 一个 DO 之后，**同房间**写入天然串行；但 HTTP `/api/orbit3/build` 走的是 Worker 直连 D1，不经过 DO ⇒ 仍有极小概率与 DO 的写入争用。20.4B 的 HTTP 建造路径**保留 20.4A 的逐格 CAS**作为最终防线（失败方收到 `TARGET_CONFLICT`/`OCCUPIED`，不会写坏数据）。
3. **玩家位置仍是客户端上报**（非一致性而是信任边界，详见 `SECURITY-REPORT-204B.md`）。
4. **`orbit3_operations` 7 天保留窗口**：超窗增量不可查 → 客户端必须整包重拉（已由 `resyncRequired` 显式告知）。
5. **假 D1 的历史缺陷已修**：`test/support/fake-d1.mjs` 的条件求值器原先不认识 `<`/`<=`/`!=`/`IS NULL`，兜底 `return true` 导致 `maybePruneOperations` 把整张操作账本删光。已补齐全部运算符并加注释。**这意味着 20.4A 的幂等测试此前实际只走通了内存缓存路径，D1 账本路径从未被验证；20.4B 起账本路径有 `test/orbit3-deltas.mjs` 覆盖。**

---

## 9. 相关测试

| 文件 | 断言 | 覆盖 |
|---|---|---|
| `test/orbit3-deltas.mjs` | 29 | 增量形状/别名、游标上下界、账本缺口 → `resyncRequired`、权限（401/403）、远处无关改动不打断增量链、worldRevision 单调 |
| `test/engine3d-204b-delta.mjs` | 101 | 增量落地、幂等、乱序过期、跳号补齐、补不齐重拉、快照锚点与缓冲、重连不重复、accepted/rejected、远端不写本地存档、脏 chunk 范围 |
| `test/orbit3-world.mjs` | 116 | 20.4A 权威/并发/归属/拆除会话/持久化失败 |
| `test/orbit3-rules-parity.mjs` | 121 | 客户端与服务端建造规则逐条一致 |
| `test/world-room.test.mjs` | 137 | 房间接入鉴权、加入广播、心跳、权威建造广播、断开接管、消息健壮性、恢复窗口、跨情侣隔离、宠物骨架 |
