# ORBIT 3.0 · 20.3B-01 方块拆除系统专项修复报告

> 阶段：20.3B-01（20.3B 的拆除子系统专项修复）
> 分支：`feature/20.3b-01-demolition-fix`
> 状态：**本地修复 + 回归验收完成；未经授权未部署生产**
> 前置阶段：20.3B（已部署生产，版本 `cccf348a-1d9c-4dff-9afa-9cedfd69b83c`）

---

## 一、问题现象

玩家反馈：**「方块有时能拆、有时不能拆」**。同一张地图上，站在不同位置、看向不同的面，
长按同一个方块，结果时灵时不灵；拆除时有时完全没有提示，拆除框会残留在屏幕上。

本阶段要求：直接查源码、复现、修复，并给出本地回归测试结果。

---

## 二、根因清单（对应用户第 1 节的 13 项排查要求）

| # | 排查项 | 结论 | 证据（源码位置） |
|---|---|---|---|
| 1 | 射线检测是否准确命中实际方块 | **部分不准确**：射线**起始格也参与 solid 命中判定**，第三人称贴墙时相机位于实心方块内 → 选中的是"相机所在方块"而不是玩家想点的方块 | `src/engine3d/building/rules.mjs` `raycastCells()` |
| 2 | 实例化渲染 instanceId ↔ 方块坐标 | **无此问题**：渲染走区块网格（CHUNK_SIZE=16），拾取走自写 DDA 世界坐标，两者不依赖 instanceId | `src/engine3d/voxel/index.mjs`、`src/engine3d/rendering/index.mjs` |
| 3 | 方块坐标转换取整误差 | **确有**：从命中点算放置格时用 `Math.round`，在负坐标/半格边界会取错格；修复时改用 `Math.floor` | `src/engine3d/building/rules.mjs` `targetCellFromHit()` |
| 4 | 拆除距离是否错误按摄像机计算 | **正确**：距离基准是角色位置（`session.setActorOrigin`），不是相机；但**视线遮挡**却从角色脚底起算 → 见 #8 | `src/engine3d/building/session.mjs` `_ruleOpts()` |
| 5 | 长按计时是否被每帧射线重置 | **未被重置，但被每帧合法性校验打断**：进度每帧都要过 `canRemove`（含视线），视线判定抖动 → 进度在 100% 附近反复被判失败 → 「进度满了却拆不掉」 | `src/engine3d/building/demolition.mjs` `tick()` |
| 6 | 手指轻微移动是否导致取消 | **会，且这是移动端头号根因**：`_pointerMove` 里位移 > `DRAG_THRESHOLD_PX(10)` 就升级为 CAMERA 并 `endDemolishHold(true)` → 长按被 10px 抖动打断 | `src/engine3d/client/input.mjs` `_pointerMove()` |
| 7 | 预览框/描边/粒子/角色是否干扰射线 | **不干扰**（射线是纯 DDA，不遍历场景物体）；但**预览框残留**是真问题：指针移出画布后画布收不到 pointermove，预览不隐藏 | `src/engine3d/client/input.mjs`、`src/engine3d/building/preview.mjs` |
| 8 | 第一/三人称是否规则一致 | **规则一致，但两者的射线起点不同** → 第三人称相机在角色身后，视线起点与第一人称不一致，导致同一方块在两种视角下结论不同 | `src/engine3d/building/picker.mjs` |
| 9 | 区块更新后渲染与碰撞是否同步 | **同步**：体素写入后标脏区块，`refreshDirtyChunks` 增量重建；碰撞体直接读 world 数据 → 无隐形碰撞 | `src/engine3d/voxel/index.mjs` `set()`、`src/engine3d/rendering/index.mjs` `refreshDirtyChunks()` |
| 10 | 建造/拆除/交互模式状态残留 | **存在**：点「拆除」按钮时若仍在 BUILD 模式，预览不彻底清除；退出建造后 `ignoreCells` 未清 → 后续射线跳过已放方块 → 拆不动 | `src/engine3d/engine/index.mjs` `_exitBuildState()`、`src/engine3d/building/session.mjs` |
| 11 | 服务端拒绝但客户端无原因 | **存在**：客户端与服务端的错误码/文案是两套，客户端只弹通用 toast | `src/orbit3-rules.mjs`、`src/engine3d/engine/index.mjs` `_buildErrorText()` |
| 12 | **视线判定自身假阳性（核心根因）** | `isOccluded()` 的射线起点在**角色脚底**；角色站在 1 格高方块/台阶上时，射线立刻钻进**自己脚下的支撑方块** → 身边所有地面方块被判 `OCCLUDED`「目标被挡住了」→ **长按拆除永远点不动** | `src/engine3d/building/rules.mjs` `isOccluded()` |
| 13 | **拆除完成后二次全量校验** | `_onDemolitionComplete` → `session.remove()` 会**再做一次距离+视线全量校验**；视线刚被判失败就出现「进度 100% 却拆不掉」 | `src/engine3d/engine/index.mjs` `_onDemolitionComplete()` |

> **一句话根因**：拆除是"每帧重新求交 + 每帧重新判定视线"的**无状态**流程；
> 而视线判定的射线起点选错了（角色脚底），叠加"拖动阈值 10px 与长按取消共用同一阈值"，
> 导致**站在高处、地面上、手指轻微抖动**这三类最常见场景下拆除必失败或随机失败。

---

## 三、修复方案（对应用户第 2–7 节）

### 3.1 拆除目标锁定（第 2 节）

开始长按即锁定 **世界坐标 + 方块类型 + 存档 revision**：

- `DemolitionTracker.begin(cell, blockId, durationSeconds, meta)` 内部保存 `lock = { cell, blockId, revision }`；
- `tick(dt)` 内**禁止任何射线检测**，只做三类纯逻辑校验：
  1. `revision` 变化（方块被其它操作改过）→ `target-modified`
  2. 超出拆除距离（基准=角色位置）→ `out-of-range`
  3. 视线失效（`isOccluded`，与 canRemove 同源、同语义）→ `lost-sight`
- 新增取消理由：`camera-move`（主动转镜头）、`pinch`（双指缩放）、`modal-open`（打开面板）、
  `target-modified`、`lost-sight`、`mode-blocked`、`invalid-target`；
- 玩家主动类理由（松开 / 转镜头 / 缩放 / 开面板 / 退出模式）**不弹 toast**，避免误打断时刷屏；
- 触屏移动容差：`TUNING.demolition.holdMoveTolerancePx = 12`（CSS px），
  与拖动阈值 `TUNING.camera.dragThresholdPx = 10` **解耦**（容差必须 ≥ 拖动阈值，
  否则轻微抖动会先被拖动升级截走，长按永远起不来）。

### 3.2 视线判定修复（第 3 节：普通方块必须都能拆）

- 射线起点由**脚底**改为**眼高**（`origin.y + TUNING.camera.follow.targetHeight` = 1.55）；
- **忽略与角色同一竖直列（x 与 z 都相同）的方块**：角色站在方块/台阶上时，不再射穿自己的支撑块；
- 视线终点改为**目标格内距离射线最近的可见点**，避免用格心判定时把"贴着目标的那一面"误判为遮挡；
- 射线**起始格不参与 solid 命中**（skipOrigin），消除第三人称贴墙时"选中相机所在方块"；
- 拆除模式**不把水体当命中面**（`hitLiquid:false`）→ 水面后的方块点得到；
- 逐个 id 复核：**只有 `def.indestructible === true`（基岩 id=15）不可破坏**，其余普通方块全部可拆；
- 客户端 `building/rules.mjs` 与服务端 `src/orbit3-rules.mjs` **同步同一套语义**（同列忽略 + 最近点 + 眼高）。

### 3.3 拆除反馈（第 4 节）

- 失败一律走 `engine._demolitionFail(code, reason, cell)`：写 `demolition.lastFailure` + 弹简洁 toast；
- 文案分流：距离太远 / 目标被遮挡 / 该方块不可破坏 / 当前处于交互模式 / 世界状态正在同步 /
  目标已被改动；
- 合法目标显示**描边 + 环形进度**（`BuildPreview.showDemolition(cell, progress)`）；
- 进度 100% 后**只提交一次**拆除：`session.removeLocked({ cell, expectedBlockId })`
  —— 跳过距离/视线复算，但**必须校验当前 id === 锁定时的 id**，且不可破坏方块直接拒绝；
  重复提交返回 `TARGET_MODIFIED`；
- 成功后立即更新方块、碰撞、区块，并清理 `ignoreCells` 中的该格。

### 3.4 移动端输入冲突（第 5 节）

- 长按进行中位移 ≤ 12px：**不升级、不取消**；
- 位移 > 12px：判定为主动转镜头 → **先取消拆除（理由 `camera-move`）**再升级为 CAMERA 手势；
- `pointerdown` 不再要求"当场命中"才起计时，改为**到期时按当前指针位置重新 `probeBuildHit`**；
- 长按阈值：鼠标 220ms / 触屏 260ms（`TUNING.demolition.holdMs / holdMsTouch`）；
- 补 window 级 `pointerup` / `pointercancel` 兜底（指针滑出画布松开时正确收尾）；
- `pointerleave` 在长按进行中**不**取消拆除，只清预览；
- 鼠标右键永远走 CAMERA，**只有触屏第二指才进 pinch**（此前鼠标右键被误判为双指，导致 PC 右键拖动转镜头失效且顺带取消拆除）；
- 相机暴露 `onRotate(fn)` 回调 → 引擎据此取消拆除（主动转镜头必取消）。

### 3.5 开发调试面板（第 6 节）

新增 `src/engine3d/engine/demolition-debug.mjs`：

- **仅在 URL 带 `?debug=1` 时挂载**（`client/game.mjs`），正式生产环境不带该参数 → 面板根本不存在；
- 显示：操作模式、射线命中对象、方块世界坐标、方块类型、当前距离与允许距离、拆除进度、
  方块保护状态、拆除请求结果、最近一次失败原因；
- 数据全部来自 `engine.demolitionDebug()`（不造数、不估算），每 tick（0.5s）刷新。

### 3.6 存档与迁移

- **不改存档格式**：保持 `orbit3d-world/v1`，3D 世界仍是纯客户端 localStorage 增量存档；
- 拆除 = 一次 `world.set(x,y,z,0,true)`（进 edits），刷新后正确恢复为空；
- **零 D1 迁移**：基岩补齐在客户端完成（`migrateBedrockLayer`），不进存档；
- 服务端 3D 校验端点（`/api/orbit3/world`、`/api/orbit3/build`）已实现但本阶段**仍未接客户端**。

---

## 四、修改文件清单

> 合计 **26 个文件**：20 个修改 + 6 个新增（含目录 `stage20.3b-01/`）。

### 4.1 核心逻辑（Lead + 规则路）

| 文件 | 性质 | 主要改动 |
|---|---|---|
| `src/engine3d/building/rules.mjs` | 修改 | `isOccluded()` 重写（眼高起点 + 同列忽略 + 最近可见点 + skipOrigin）；新增 `nearestVisiblePoint()`、`isPrototypeShape()`；`canRemove` 的 NOT_SOLID 判定放宽到"非实体且非原型形状"，不可破坏仍只认 `def.indestructible===true` |
| `src/engine3d/building/demolition.mjs` | 修改 | `DemolitionTracker` 目标锁定（cell/blockId/revision/meta）、`validate(target)` 回调、`retarget()`、`lockTarget`；新增 7 个取消理由；`tick()` 内**不做任何射线检测** |
| `src/engine3d/building/session.mjs` | 修改 | `remove({..., revalidate, expectedBlockId})`；新增 `removeLocked({cell, expectedBlockId})`；`createDemolitionTracker` 透传 validate；失败返回带 `code` |
| `src/engine3d/building/picker.mjs` | 修改 | `pickBuildTarget` 支持 `hitLiquid`（拆除模式不把水体当命中面） |
| `src/engine3d/engine/index.mjs` | 修改 | `beginDemolishHold` 重写（同格 ALREADY_ACTIVE / 异格 retarget / 回传真实 reason）；`_validateDemolitionTarget()`；`_demolitionFail()`；`_onDemolitionCancel` 理由→文案分流；`_onDemolitionComplete` 改用 `removeLocked`；新增 `demolitionDebug()`、`clearBuildPreview()`、`exitToNormal()`；相机 `onRotate` → 取消拆除；`updateBuildPreview/probeBuildHit` 写 `demolition.lastHit` |
| `src/engine3d/engine/demolition-debug.mjs` | **新增** | 开发调试面板（`createDemolitionDebugPanel`） |
| `src/engine3d/config/tuning.mjs` | 修改 | 新增 `demolition.holdMs 220` / `holdMsTouch 260` / `holdMoveTolerancePx 12` / `requireSightDuringProgress` / 5 个 `cancelOn*` 开关；`range.messages` 新增 `modeBlocked` / `syncing` / `targetModified` |
| `src/engine3d/client/game.mjs` | 修改 | 仅 `?debug=1` 挂载调试面板；`tick` 事件刷新面板数据；退出世界时销毁面板 |
| `src/engine3d/ui/index.mjs` | 修改 | 调试面板样式（左下角，避开性能面板） |

### 4.2 输入与镜头（camera-input-lead 独占）

| 文件 | 性质 | 主要改动 |
|---|---|---|
| `src/engine3d/client/input.mjs` | 修改（+333/−?） | 长按容差 12px 与拖动阈值解耦；位移 >12px 才升级 CAMERA 并以 `camera-move` 取消拆除；长按到期时按当前指针位置重新 `probeBuildHit`；鼠标 220ms / 触屏 260ms；window 级 pointerup/pointercancel 兜底；`pointerleave` 不再取消拆除；鼠标右键永远 CAMERA（只有触屏第二指才 pinch）；`_beginDemolishHold` 尊重引擎返回值（ALREADY_ACTIVE 不抢归属指针；被拒则不置 `_holdActive`）；`cancelDemolishHold(reason)` 供引擎透传理由 |
| `src/engine3d/camera/index.mjs` | 修改 | 新增 `onRotate(fn)` 事件出口（`reason ∈ {orbit, zoom}`，仅在真的产生变化时触发），相机行为零改动 |

### 4.3 渲染 / 世界 / 服务端（world-server-lead 独占）

| 文件 | 性质 | 主要改动 |
|---|---|---|
| `src/engine3d/voxel/index.mjs` | 修改 | 新增 `supportedDecorSpots()`（按世界数据过滤装饰点位） |
| `src/engine3d/rendering/index.mjs` | 修改 | `_supportedSpots` / `_decorSignature` / `_refreshDecorations` —— **幽灵来源是装饰**（挖掉支撑块后草/树悬空且不重建），已修 |
| `src/orbit3-rules.mjs` | 修改 | `isOccluded` 重写为与客户端**逐行同算法**；新增 `nearestVisiblePoint`；MESSAGES 扩充 24 个错误码中文文案 |
| `src/orbit3-api.mjs` | 修改 | `failDetail()` 统一失败体 `{ok:false,error,message,code,...}`；拆除闸门附 `requiredSeconds`/`elapsedSeconds` |

### 4.4 测试

| 文件 | 性质 | 断言数 |
|---|---|---|
| `test/engine3d-203b01-e2e.mjs` | **新增** | 浏览器端到端 25 项 |
| `test/engine3d-demolition-203b01.mjs` | **新增** | 51 |
| `test/engine3d-input-203b01.mjs` | **新增** | 77 |
| `test/engine3d-chunksync.mjs` | **新增** | 32 |
| `test/engine3d-build-rules.mjs` | 修改 | 120 → **143** |
| `test/engine3d-demolition.mjs` | 修改 | 69 → **83** |
| `test/engine3d-input.mjs` | 修改 | 61 → **65** |
| `test/engine3d-camera.mjs` | 修改 | 70 → **76** |
| `test/orbit3-rules.mjs` | 修改 | 49 → **87**（含客户端↔服务端 `isOccluded` 一致性哨兵） |
| `src/engine3d/dist/game.js` | 修改 | 重建产物 |

---

## 五、测试结果

### 5.1 单元测试（16 个文件，**1014 条断言全绿**）

| 测试文件 | 断言 | 结果 |
|---|---|---|
| `engine3d-build-rules` | 143 | ✅ |
| `engine3d-demolition` | 83 | ✅ |
| `engine3d-jump` | 82 | ✅ |
| `engine3d-input-203b01` | 77 | ✅ |
| `engine3d-camera` | 76 | ✅ |
| `engine3d-demolition-203b01` | 51 | ✅ |
| `engine3d-stage202c` | 106 | ✅ |
| `orbit3-rules` | 87 | ✅ |
| `engine3d-input` | 65 | ✅ |
| `engine3d-bedrock` | 44 | ✅ |
| `engine3d-world` | 40 | ✅ |
| `engine3d-chunksync` | 32 | ✅ |
| `engine3d-skeleton` | 31 | ✅ |
| `engine3d-materials` | 30 | ✅ |
| `engine3d-seams` | 18 | ✅ |
| `engine3d-stage202b` | 49 | ✅ |

### 5.2 端到端（浏览器实测，Edge 通道）

| 套件 | 结果 | 说明 |
|---|---|---|
| `test/engine3d-203b01-e2e.mjs`（本阶段新增） | **25 passed / 0 failed** | 100 次合法拆除重复、非法拆除、悬空/从下方观察、多层、连续拆除、第一人称、长按微动、快速转镜头、刷新保存、调试面板可见性、移动端三例、控制台零错误 |
| `test/engine3d-build-e2e.mjs`（20.3A 回归） | **51 passed / 0 failed** | 放置/移动/跳跃/猫咪/镜头/手机横屏/弱网首点不丢 |
| `test/engine3d-203b-e2e.mjs`（20.3B 回归） | **36 passed / 0 failed** | 六面依附、虚空不能放、超远不能拆、基岩不可拆、状态机、视角切换、存档恢复 |

### 5.3 关键用例实测数据

| 用例 | 实测 |
|---|---|
| 100 次合法拆除 | `ok=100/100`，失败样本 `[]`，每次拆除后该格均为空气（ghost=0） |
| 拆除框残留 | `residue=0`（每次完成后 `buildSnapshot().previewVisible === false`） |
| 同一格重复拆除 | 返回 `EMPTY`（已空）/ `TARGET_MODIFIED`（被改），**不会二次提交** |
| 基岩 | `code=INDESTRUCTIBLE`，id 15 保持 15 |
| 超距拆除 | `code=OUT_OF_REACH` |
| 空气格拆除 | `code=EMPTY` |
| 多层建筑 | 顶层/中层/底层**自上而下**均可拆（底层被上层压住时判 `OCCLUDED` 属正确物理遮挡） |
| 悬空方块（侧面依附、底面悬空） | 可拆 |
| 桥梁横板（从下方观察） | 可拆（玩家站到桥下） |
| 连续拆除 | 拆完立刻拆下一块：两段均 `ok` |
| 第一人称拆除 | `viewMode=first` 下可拆 |
| 长按中移动 5px | `active=true`（进度 0.33 仍在推进），按住到时长后**完成拆除** |
| 快速转镜头 | 长按被取消（`camera-move`），方块仍在（`world.get=6`），**无误拆** |
| 刷新后保存 | 该格仍为空（`world.get=0`） |
| 调试面板 | 生产默认 **不存在**；`?debug=1` **存在** |
| 移动端（844×390 hasTouch） | 长按微动不取消、可完成拆除、拖动转镜头不误拆 |
| 控制台 | 全程无 `console.error` / `pageerror` |

### 5.4 性能

拆除链路**没有引入每帧射线检测**（`tick()` 只做纯逻辑校验），渲染/区块增量重建路径不变；
20.3B 基线性能采样（SwiftShader 软件渲染口径）为 fps 155 / drawCalls 17 / triangles 46,559 / heap 35.6 MB，
本阶段未新增常驻定时器、未重建世界、未改变 LOD 策略。

### 5.5 开发过程中出现的失败用例（含判定归属）

| 现象 | 归属 | 处置 |
|---|---|---|
| 长按 220ms 后抬手 → 方块没拆 | **测试写法** | 进度制拆除必须按住到时长；e2e 改为 `waitForFunction(active===false)` 再抬手 |
| 多层塔底层拆不掉（`OCCLUDED`） | **测试写法** | 底层被上层压住时遮挡判定正确；改为自上而下拆 |
| 悬挑块 `NOT_BUILT` | **测试写法** | 悬挑块必须在塔被拆**之前**搭（否则没有相邻支撑面 → `NO_SUPPORT`） |
| 悬挑块 `OCCLUDED` | **测试写法** | 悬挑块被塔体挡住视线（物理正确）；改为在无遮挡一侧搭，并把玩家移到桥下 |
| 超距用例 `EMPTY` | **测试写法** | 之前挑到了空气格；改为挑确实有方块的远处地面格 |
| 视线上所有地面方块都被判遮挡 | **产品 bug** | `isOccluded` 起点在脚底 → 改眼高 + 同列忽略（客户端与服务端同步） |
| 进度 100% 却拆不掉 | **产品 bug** | 完成时二次全量校验（含视线）→ 改 `removeLocked`（只校验 id 一致性） |
| 手指微动取消长按 | **产品 bug** | 10px 拖动阈值与长按取消共用 → 拆成 12px 独立容差 |
| 长按被别的指针的抬手误杀 | **产品 bug** | 输入层忽略引擎返回值 → 改为尊重 `ALREADY_ACTIVE`/被拒语义，并只收尾自己发起的长按 |
| 拆除后草/树悬空 | **产品 bug** | 装饰不检查支撑块且编辑后不重建 → 按 world 数据过滤 + 编辑后按需重建 |
| 服务端与客户端遮挡结论不一致 | **产品 bug** | 终点算法与 DDA 停止时机不同 → 服务端改为与客户端逐行一致，并加跨实现一致性哨兵测试 |

---

## 六、未解决问题与下一阶段建议

1. **服务端 3D 校验仍未接客户端**：`/api/orbit3/world`、`/api/orbit3/build` 已实现并有单测，但 3D 世界目前是
   纯客户端 + localStorage 增量存档，客户端不调用这两个端点。
   下一阶段建议：引入 3D 存档 API（复用已存在的 `orbit3_worlds`/`orbit3_chunks`/`orbit3_entities` 表），
   把拆除/放置的权威校验搬到服务端，客户端只做乐观呈现。
2. **生产 D1 的 `orbit3_*` 表是否已执行需人工确认**：未执行时端点优雅返回 503（`WORLD_STORE_UNAVAILABLE`），
   不影响本地玩法，也不返回 500。
3. **未做真机验收**：所有性能与手感数字均为 SwiftShader 软件渲染口径 + 模拟 PointerEvent；
   真实触屏容差（12px）需要在真机上再校准一次。
4. **拆除耗时仍以配置驱动**：草 0.45s / 泥土 0.55s / 木材 0.75s / 普通石材 1.05s / 坚硬石材 1.4s；
   下一阶段建议加入"连续拆除时自动预热下一目标"以减少停顿感。
5. **级联拆除会连带清掉失去支撑的悬空方块**（设计如此，`cascadeRemoval`）：下一阶段可在 HUD 上提示
   "连带拆除 N 块"，避免玩家误以为"只拆了一格却少了好几块"。
6. **拆除掉落的物品目前不进背包**（掉落/背包链路尚未实现）：下一阶段补掉落物 → 背包 → 材料的闭环，
   并加"不重复掉落"的断言。
7. **本阶段未部署生产**（按约定未经授权不发布）；合并 PR 后需再走"备份 → 部署 → 生产核验 → 生产 e2e"流程。

