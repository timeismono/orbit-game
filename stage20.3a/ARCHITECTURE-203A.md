# ORBIT 3.0 · 第 20.3A 阶段 · 三维体素自由建造系统（架构说明）

记录时间：2026-12-08 19:30（北京时间）
基线：`orbit-3.0` 分支提交 `948d52c`（20.2C-4）
工作副本：`D:\ai\orbit-game-20.3a`
状态：**本地完成，真实可操作，未部署**（生产仍为 20.2B `5c878ffa`）

---

## 1. 阶段目标

把 20.0 阶段留下的建造骨架（`building/index.mjs` 全部抛 `NOT_IMPLEMENTED`）
替换成**真实可用的三维体素自由建造系统**：

- 三维方块选择与射线检测
- 放置 / 拆除 / 旋转
- 六面精准吸附（命中面法线 → 目标格）
- 半透明预览（绿=可放 / 红=不可放）
- 垂直堆叠与多层建筑
- 占用与角色碰撞检测（不能把方块放进角色/猫的身体里）
- 建造后寻路动态更新
- 防重叠与非法放置
- 连续放置与连续拆除（涂抹）
- 撤销 / 重做
- 建造数据与渲染逻辑分离
- 移动端横屏触屏建造（与镜头控制不冲突）
- 为未来双人联网预留标准化命令协议

---

## 2. 分层结构（建造数据与渲染逻辑分离）

```
src/engine3d/building/
├── protocol.mjs   标准化命令协议（纯逻辑，无 three）
├── rules.mjs      领域规则（纯逻辑，无 three）
├── session.mjs    会话状态：revision / ledger / undo / redo（纯逻辑，无 three）
├── picker.mjs     射线拾取（忽略集合版 DDA，无 three）
├── preview.mjs    幽灵预览与网格（**唯一依赖 three 的文件**）
└── index.mjs      聚合入口（不导出 preview，保持 Node/Worker 侧无 three 依赖）
```

铁律：`protocol` / `rules` / `session` / `picker` **不 import three**，
因此可以在 Node 里直接跑单元测试，也可以在 Worker 侧复用同一套校验逻辑。
`preview.mjs` 只在浏览器端被 `engine/index.mjs` 引用。

### 2.1 protocol.mjs —— 标准化命令（为双人联网预留）

```js
BUILD_PROTOCOL_VERSION = "orbit3d-build/v1"
BUILD_CMD = { PLACE, REMOVE, ROTATE }
```

命令字段（`createBuildCommand` 产出冻结对象）：

| 字段 | 含义 |
| --- | --- |
| `opId` | 操作唯一 ID（`nextOpId` 生成），用于幂等去重 |
| `type` | `place` / `remove` / `rotate` |
| `actor` | 操作者标识 |
| `worldVersion` | 世界版本号 |
| `baseVersion` | 操作发起时的世界版本（乐观锁基线） |
| `x, y, z` | 目标格坐标（整数体素坐标） |
| `blockId` | 方块类型 |
| `face` | 命中面法线（六面吸附来源） |
| `rot` | 朝向 0..3 |
| `expectedBlockId` | 预期原方块（防陈旧写入） |
| `affected` | 受影响格列表 `[{x,y,z,id}]`（place/rotate = 变更后 id；remove = 拆除前 id） |

配套能力：

- `serializeCommand` / `deserializeCommand` —— 稳定的文本编解码（`"x,y,z,id;..."`）
- `commandHash` —— FNV-1a 摘要，用于日志与去重
- `CommandLedger` —— 幂等账本，上限 4096 条；`check/record/admit` 返回
  `new | duplicate | conflict`
- `validateBuildCommand(cmd, ctx)` —— 统一合法性校验，返回
  `{ok, reason, code}`，错误码：
  `PROTOCOL / INVALID / OUT_OF_BOUNDS / OCCUPIED / EMPTY / BLOCK_NOT_ALLOWED / NO_SUPPORT / VERSION_CONFLICT`
- `conflictResponse` —— 版本冲突的标准应答

> 双人联网尚未实现（`multiplayer` 模块仍抛 `NOT_IMPLEMENTED`），
> 但协议层已经具备服务端校验所需的全部要素：**操作 ID 幂等、版本号乐观锁、
> 预期方块校验、服务端可复算的合法性规则**。接入服务端时不需要改建造逻辑。

### 2.2 rules.mjs —— 领域规则

| 规则 | 说明 |
| --- | --- |
| 可建造白名单 | `buildableBlockIds()` = GRASS / DIRT / STONE / SAND / PLANK / SNOW / FARMLAND_DRY / FARMLAND_WET / STONE_BRICK / MOSS_ROCK（10 种）。AIR、WATER 不可建；STONE_PATH / GRASS_SLOPE / STONE_STEPS 是 `previewOnly` 预览原型，不进入建造 |
| 支撑 | `SUPPORT_DIRS` = 正下方 + 四个水平方向，**不含正上方**。因此竖直柱子之间互不支撑，拆底会塌落 |
| 放置 | `canPlace` = 目标格必须是空气 + 六邻有实体支撑 + 与角色/猫的 AABB 不重叠 |
| 拆除 | `canRemove` = 只拆实体方块；`cascadeRemoval`（BFS，上限 512）把失去支撑的悬空方块一并移除 |
| 六面吸附 | `targetCellFromHit(hit)` = 命中格 + 命中面法线 |

> 实现注记：`blocks.mjs` 的 `prototype` 标记挂在 `SHAPES` 上而不是 `DEFS` 上，
> 所以判定要用 `shapeOf(id).prototype`。

### 2.3 session.mjs —— 会话与撤销栈

`BuildSession({world, actorId, getActors, onCommand, onChange, allowedBlocks})`

- `revision` —— 每次成功动作 +1，是乐观锁版本号
- `ledger` —— 幂等账本（`CommandLedger`）
- `undoStack` / `redoStack` —— **动作记录式撤销**（记录 invert 动作，而不是快照），
  place / remove / rotate 三种都能正确取反；rotate 的逆仍是 rotate，撤销转向不会删掉方块
- `onCommand(cmd)` —— 统一出口：本地执行后把标准化命令抛出，
  将来接服务端时直接把这条命令发出去
- `applyRemote(cmd)` —— 远端命令入口（幂等：同一 `opId` 第二次为 `duplicate`，
  且不改变 `revision`）
- `stats` —— placed / removed / rotated / commands / cascades

### 2.4 picker.mjs —— 射线拾取

- `raycastIgnore(world, origin, direction, maxDistance, {hitLiquid, ignore})`
  —— 抄 `physics/index.mjs` 的 DDA 算法，额外支持"忽略集合"（按 "x,y,z" 字符串）
- `pickBuildTarget(world, camera, ndc, {ignore, maxDistance=60})`
  —— 返回 `{block, point, face, distance, target}`，`target = block + face 法线`

> **为什么需要 ignore**：连续涂抹时，如果不忽略"本次刚放下的方块"，
> 射线会立刻被新方块挡住，拖动就会变成"越叠越高的塔"，铺不出同一层的墙。
> 引擎在 `build.ignoreCells` 里记录刚放置的格，拾取时跳过它们。

### 2.5 preview.mjs —— 幽灵预览（唯一 three 依赖）

- 半透明幽灵方块（`BoxGeometry(1.02)` + `MeshBasicMaterial`，opacity 0.42）
- `EdgesGeometry` 描边
- 命中面高亮平面
- 朝向指示锥（旋转可视化）
- 建造网格 `GridHelper`：**只在建造模式显示**，浏览模式不显示
- 合法 0x6ee36e（绿）/ 非法 0xe05a5a（红）

### 2.6 engine/index.mjs —— 引擎接入

新增：`this.build = { enabled, tool, blockId, rot, session, preview, lastPaintCell,
ignoreCells, pendingSaveMs, lastAction, chunkRebuilds, lastChunkRebuilds }`

| 方法 | 作用 |
| --- | --- |
| `setBuildMode` / `toggleBuildMode` | 进出建造模式（emit `build-mode` 事件） |
| `setBuildTool` / `setBuildBlock` / `rotateBuild` | 工具与方块选择 |
| `undoBuild` / `redoBuild` | 撤销 / 重做 |
| `handleBuildAction(ndc, {continuous})` | 放置 / 拆除核心路径 |
| `probeBuildHit(ndc)` | 无副作用探测命中格（供输入层判断"涂还是转镜头"） |
| `beginBuildGesture` / `endBuildGesture` | 手势开始/结束（清 ignore 集合与上一格） |
| `updateBuildPreview(ndc)` | 更新幽灵预览与合法性着色 |
| `buildSnapshot()` | 调试快照（mode/tool/blockId/revision/undoDepth/stats/chunkRebuilds） |

主循环：每帧调用 `renderer.refreshDirtyChunks(this.world)` —— **只重建脏区块**，
并累计 `build.chunkRebuilds`。存档节流 600ms 落盘（`store.save`）。

`resetWorld()` 会重绑 `session.world` 并清空撤销栈；`dispose()` 释放预览资源。

### 2.7 client/input.mjs —— 手势分流

- 建造模式下 `pointerdown` 先 `probeBuildHit(ndc)`：命中方块 → 进入 **paint** 状态
  （不转镜头）；未命中 → 保持原有 orbit 行为
- `pointermove` 中 paint 分支：目标格变化才落地一次（连续涂抹）
- `pointerup`：无位移的单击 → 放置/拆除一次
- 双指优先：两指始终是缩放
- 键盘、摇杆、跑跳等原有通道不变

### 2.8 client/game.mjs + ui/index.mjs —— HUD 接线

- `btnBuild` 切换建造模式（去掉"建造功能尚未开放"文案）
- 快捷栏 slot 可点选方块（选中态 `.slot.on`），并自动进入建造模式
- 新增 `#buildPanel`：`btnToolPlace` / `btnToolRemove` / `btnToolRotate` /
  `btnRotate90` / `btnUndo` / `btnRedo` / `#buildHint`
- 响应式修复（真实缺陷）：
  - `#hotbar` 去掉行内文字节点（原来 `hb-note` 会压住右下角操作键），
    提示统一放 `#buildHint`；快捷栏加 `max-width: calc(100vw - 200px)` + 横向滚动
  - `@media (max-width:1100px), (max-height:470px)`：`#hudActions` 上移
  - `@media (max-width:700px)`：快捷栏与建造面板上移，避免窄屏互相遮挡

---

## 3. 持久化

沿用 `persistence/index.mjs` 的 `LocalWorldStore`：

- 键：`localStorage["orbit3d:<worldId>"]`
- 文档：`{format:"orbit3d-world/v1", worldId, seed, revision, edits, savedAt}`
- `revision` 乐观锁：写入时若 `expectedRevision` 不符 → 拒绝并回报当前版本
- 建造以 `edits`（"x,y,z" → blockId）记录，世界本体仍由种子程序生成
- 刷新后自动恢复（e2e 已验证 5356 = 5356）

> 服务端持久化（`orbit3_worlds` / `orbit3_chunks` / `orbit3_entities` 三张表）
> 仍然只在本地 D1 验证过，本阶段未接入。

---

## 4. 与既有系统的关系

- 角色、猫咪、宠物、材质、镜头、LOD、音频等既有功能**全部保留**，未删除任何资产
- 建造与浏览互斥：建造模式下点按不再驱动角色寻路（猫咪交互仍优先）
- 建造后的方块参与寻路：`navigation` 只认"站立面 + 净空 2 格"，
  所以新建的墙会自然改变可达性（e2e 验证路径绕开新建筑且不穿墙）
- 2.5D 遗留的 `src/world.js` / `room.js` 未改动（`room.js` 与 master 逐字节相同）

---

## 5. 不变量与红线（继续迭代时必须保持）

1. 建造规则纯逻辑层不依赖 three（可 Node 测试、可服务端复用）
2. 逻辑坐标永远是整数体素坐标；渲染只是投影
3. 客户端提交的方块类型、数量、坐标、时间一律视为不可信输入（服务端必须复算）
4. 放置失败必须**零写入**（不落世界、不扣费、不进 undo 栈）
5. 版本冲突不合并（返回 `VERSION_CONFLICT` 让客户端重取状态）
6. 不新增 `tiantianhuzhu.top/*` 路由；`/api/orbit-admin*` 才是管理面
7. `LOCAL_AUTH` 不进 `wrangler.toml`
8. 部署必须用户单独授权；发布前 `wrangler d1 export` 备份
9. 迁移只允许 `CREATE TABLE IF NOT EXISTS` / `INSERT OR IGNORE` / 少量 `UPDATE`；
   不 DROP、不删用户与情侣行
10. 禁止用程序化位移冒充骨骼动画；预览形态不得宣称可通行

---

## 6. 已知限制（详见 `ISSUES-203A.md`）

- 旋转只写入朝向元数据，**不改变几何**（当前可建造方块都是立方体，旋转视觉上不可见）
- 资源经济（星尘消耗）与方块清单管理**未开放**
- 双人联网未实现，建造只作用于本地单人世界
- 性能数据全部是 **SwiftShader 软件渲染**口径，真机未验收
