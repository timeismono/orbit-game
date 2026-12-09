# ORBIT 3.0 · 阶段 20.3B-02 交付报告

> **标题**：ORBIT 20.3B-02 —— 【独立试玩】六项 Bug 修复（唯一操作状态源 / 紧凑横屏 HUD / 拆除稳定性 / 渲染兼容性）
>
> **分支**：`feature/20.3b02-playtest-fixes`　**基线**：`feature/20.3b01-demolition-fix`（PR #3）→ `feature/20.3b-build-fixes`（PR #2，已部署生产的 20.3B）
> **状态**：**已部署生产** —— 生产版本 `9557630f-322b-4caa-9a68-d1babc887db8`（2026-12-09 10:19:47 CST，100% 流量），
> **回滚目标 `cccf348a-1d9c-4dff-9afa-9cedfd69b83c`（20.3B）**；生产核验 **24/24**，
> 生产 e2e **34/0 + 51/0 + 36/0 + 25/0 = 146 项全绿**；**零 D1 迁移**，部署前后生产库行数完全一致。
> 本次一并上线的还有 20.3B-01（拆除系统专项修复，见 `stage20.3b-01/REPORT-203B01.md`）。
> 本地验收：单测 18 文件 1301 断言 / 20.3B-02 e2e 34 项 + 四套回归 e2e 121 项全绿。
> 部署实录见 `stage20.3b-02/PRODUCTION-TEST-REPORT.md`。
>
> **本次交付 11 项**：① 修改文件清单 ② 六个问题的根因分析 ③ 逐项修复结果 ④ 新增配置参数及说明 ⑤ 操作状态机说明 ⑥ 镜头与输入说明 ⑦ 放置/拆除判定说明 ⑧ 存档兼容与数据库迁移说明 ⑨ 自动化测试结果 ⑩ 手机端实际验收情况 ⑪ 未解决问题与下一阶段建议

---

## 一、修改文件清单

### 1.1 源码（12 个修改 + 1 个新增）

| 文件 | 变更 | 归属 |
|---|---|---|
| `src/engine3d/engine/index.mjs` | **唯一操作状态源**：新增 `op-state` 事件、`operationState()`、`_applyOperation()`、`_normalizeToolForMode()`、`_emitOperationState()`；`setBuildMode` / `toggleBuildMode` / `setBuildTool` / `setBuildBlock` / `rotateBuild` 全部改走唯一写入口；`pickBuildTarget` 三处调用改传 `tool`（拾取用途由规则层判定） | Lead |
| `src/engine3d/client/hud.mjs` | 新增 `setOperationState(state)`、`_applyModeHighlight(mode)`、`registerSlots(slots)`；`setOpMode()` 改为只刷徽标与右侧动作按钮高亮，**不再**回写工具栏 | Lead |
| `src/engine3d/client/game.mjs` | 订阅 `op-state` 统一驱动 HUD；快捷栏点击改为只调 `engine.setBuildBlock(id)` + `setBuildTool("place")` + toast（删除自行 toggle 高亮 / 自行 `setBuildMode(true)` 的旧逻辑）；进入世界时 `document.body.classList.add("in-game")` | Lead |
| `src/engine3d/client/input.mjs` | 订阅 `engine.modes.subscribe()` + 每帧轮询兜底，模式切换即结束长按并作废手势；`_aimNdc()` 统一第一人称准星 / 第三人称指针 NDC；`pointerup/pointercancel` window 级兜底 | camera-input-lead |
| `src/engine3d/building/rules.mjs` | 新增 `PICK_PURPOSE`、`hitLiquidForPurpose()`、`pickPurposeForTool()`、`pickRayOptions()`、`pickCell()`；REMOVE 用途**强制** `hitLiquid=false` | build-rules-lead |
| `src/engine3d/building/picker.mjs` | 重写为 `pickBuildTarget(world, camera, ndc, {purpose, tool, ignore, maxDistance, hitLiquid})`，新增 `pickPlaceTarget` / `pickRemoveTarget` | build-rules-lead |
| `src/engine3d/building/session.mjs` | `setTool()` 校验非法值；新增 `operationState()` 只读快照、`previewFor(cell)`；`createDemolitionTracker` 默认 validate 补「目标换块 / 清空 / 变基岩 → target-modified、视线被挡 → lost-sight」；`_canRemoveUnchecked` 空目标返回 `code:"TARGET_MODIFIED"` + `alreadyRemoved:true` | build-rules-lead |
| `src/engine3d/building/demolition.mjs` | 复核 `tick()` 内无任何射线检测；新增 `snapshot()` | build-rules-lead |
| `src/engine3d/building/index.mjs` | 聚合导出补齐新 API | build-rules-lead |
| `src/engine3d/rendering/index.mjs` | `THREE.PCFSoftShadowMap` → `THREE.PCFShadowMap`（three r186+ 已移除该常量） | world-server-lead |
| `src/orbit3-rules.mjs` | 新增 `EYE_HEIGHT_FALLBACK` / `eyeOrigin()`；`isOccluded` 与客户端 `building/rules.mjs` **逐行同算法** | world-server-lead |
| `src/engine3d/ui/index.mjs` | **紧凑横屏 HUD**（≤480px 高）：右侧操作键改竖排、快捷栏与建造面板锚定在摇杆与操作键之间的空白带；新增 `body.in-game` 全屏不滚动；`#landing[hidden]{display:none}`；补全竖屏媒体查询（置于紧凑横屏块之后） | Lead |
| `src/engine3d/dist/game.js` | 重建产物（`node tools/build-engine.mjs`） | — |

### 1.2 测试（4 个修改 + 4 个新增）

| 文件 | 变更 |
|---|---|
| `test/engine3d-build-rules.mjs` | 55 → **177** 断言（新增拾取用途 / 规则层不可绕过水命中 / 操作状态快照等） |
| `test/engine3d-demolition.mjs` | 83 → **94** 断言（tracker 快照、tick 无射线、validate 回调） |
| `test/engine3d-input.mjs` | 76 → **76** 断言（新增模式订阅清理用例） |
| `test/engine3d-chunksync.mjs` | 32 → **52** 断言（+区块边界拆除完整链路、+three 兼容静态检查） |
| `test/orbit3-rules.mjs` | 87 → **99** 断言（+跨实现一致性 8 组、+eyeOrigin/nearestVisiblePoint） |
| `test/engine3d-203b02-e2e.mjs` | **新增**：20.3B-02 端到端（B1–B22，覆盖六个 bug 的复现用例） |
| `test/engine3d-demolition-203b02.mjs` | **新增**：拆除专项 140 断言 |
| `test/engine3d-input-203b02.mjs` | **新增**：输入层专项 59 断言 |
| `test/tools/three-shadow-warning-check.mjs` | **新增**：three 阴影常量兼容性证据脚本（自带 http 服务器 + import map + Edge） |

### 1.3 文档与证据

- `stage20.3b-02/REPORT-203B02.md`（本文件）
- `stage20.3b-02/E2E-REPORT-203B02.md`（e2e 自动生成）
- `stage20.3b-02/*.png` 7 张真实浏览器截图（桌面建造态、5 种横屏尺寸、移动横屏）

---

## 二、六个问题的根因分析

### Bug 1 —— 「拆除→交互→建造→点击方块」提示"不在拆除模式"

- **现象**：界面徽标显示"建造模式"，点方块却走拆除分支，报"不在拆除模式"；重新点一次工具栏"放置"才恢复。
- **根因**：**模式与工具是两份独立状态**，且都写在 `Engine.build` 上：
  - `engine.modes`（NORMAL/BUILD/DEMOLISH/INTERACT/UI_MODAL）只管"当前处于哪种模式"；
  - `build.tool`（place/remove/rotate）只管"当前用哪个工具"；
  - `setBuildTool("remove")` 只改 `build.tool` 与 `session.tool`，**不**改 `modes.mode`；反过来 `setBuildMode(true)` 只改 `modes.mode`，**不**归一化工具。
  - 于是「拆除模式 → 交互模式 → 建造模式」这条路径上，`modes.mode` 已被后来的交互/建造改写，而 `build.tool` 仍停留在 `remove` → 状态分叉。
- **证据位置**：`src/engine3d/engine/index.mjs` 改造前的 `setBuildMode()` / `setBuildTool()`；`src/engine3d/client/game.mjs` 的 `#btnDemolish` 处理器先 `setBuildMode(true)` 再 `setBuildTool("remove")`（两个独立写入口）。

### Bug 2 —— 右侧拆除按钮与工具栏内部拆除按钮状态不同步（建造与拆除同时高亮）

- **根因**：**UI 侧自行维护高亮**，与引擎状态没有单一事实来源：
  - `client/game.mjs` 的工具栏按钮监听器自己 `classList.toggle("on", ...)`；
  - 快捷栏点击处理里又自己把 `[data-tool]` 高亮改成 `place`；
  - `hud.setOpMode(mode)` 只改徽标与右侧两个按钮；
  - 引擎先广播 `op-state`（tool=remove）再广播 `op-mode`（mode=demolish），而 `op-mode` 的处理器把工具栏高亮改回"放置"。
- **证据**（浏览器实测，修复前）：
  ```
  AFTER BTN DEMOLISH {"mode":"demolish","buildTool":"remove","sessionTool":"remove"}
  hudRemoveOn:false, hudPlaceOn:true
  ```
  引擎三处状态全对，UI 却反着 → 定位为**事件覆盖**，不是选择器问题（`#buildPanel [data-tool]` 3 个元素、dataset 正确）。

### Bug 3 —— 844×390 手机横屏下建造工具栏与右侧操作按钮重叠，文字及角色被遮挡

- **根因**：`#hotbar` / `#buildPanel` 用 `left:50%; transform:translateX(-50%)` **居中**，而右侧四个动作键（建造/拆除/交互/跳跃）横排约 276px + 16px 边距 → 在 844px 宽的屏上居中条带（快捷栏约 600px 宽）的右端必然压进操作键区；390px 高时上下两行（快捷栏 + 建造面板）又顶到摇杆。
- **量化**（修复前实测 390×844）：`#hudActions` × `#joyBase` 重叠 **3168 px²**，`#hudTopRight` × `#hudCouple` 重叠 **543 px²**。

### Bug 4 —— 390px 高横屏视口，document 实际滚动高度 496px

- **根因**：**落落页隐藏后仍占据文档流**。
  - `#landing` 用了 `display:flex`，作者样式优先级高于 UA 的 `[hidden]{display:none}` → 落落页 `hidden=true` 后依然参与布局，文档高度多出约 106px；
  - `html/body` 没有 `height:100%` 与 `overflow:hidden` → 画布按 100% 计算但文档可滚动 → 触屏拖动连带滚动，射线坐标随之偏移。
- **量化**：修复前 `document.documentElement.scrollHeight = 496`，视口 390 → 多出 106px 可滚动区域。

### Bug 5 —— 偶发拆不掉（长按状态重置、射线命中、目标锁定、区块刷新、触控事件冲突）

- **根因 1（拾取口径分叉）**：`pickBuildTarget` 固定 `hitLiquid:true` → **水面总是先被命中**，水后面的方块点不到；而拆除时"瞄准的是水、想拆的是水后的方块" → 表现为"有时能拆有时不能"。
- **根因 2（口径写在三处）**：`engine/index.mjs` 的 `updateBuildPreview` / `probeBuildHit` / `handleBuildAction` 各自手写"要不要把水当命中面"，规则层无法约束 → 入口之间口径可能不一致。
- **根因 3（模式/工具分叉的延续）**：见 Bug 1 —— 拆除用途与拆除模式不同步时，射线按一种用途取、判定按另一种用途判。
- **根因 4（触控事件）**：长按拆除进行中发生模式切换时，输入层不知道，手势仍在跑 → 抬手时发出一笔"迟到的拆除请求"。
- **区块刷新与目标锁定**：20.3B-01 已把拆除目标锁定（世界坐标 + 方块类型 + 版本）并把"tick 内做射线"改为"tick 只校验 revision / 超距 / validate"，本阶段复核确认逻辑正确、**无回归**。

### Bug 6 —— Three.js `PCFSoftShadowMap` 兼容性警告

- **根因**：仓库内置 three `REVISION=187`（r186 起移除 `PCFSoftShadowMap` 常量），`src/engine3d/rendering/index.mjs:95` 仍写 `shadowMap.type = THREE.PCFSoftShadowMap` → 首次阴影渲染时 three 打印
  `THREE.WebGLShadowMap: PCFSoftShadowMap has been removed. Using PCFShadowMap instead.`
- **排查范围**：逐条核对 vendor three 全部 29 处 `warn(` 调用点，其余（precision / reversedDepth / 色彩空间 / Program Info Log / VSM / DataTexture / 纹理单元 / DepthTexture / WebXR）在本项目设置下均不可达。

---

## 三、逐项修复结果

| # | 用户反馈 | 修复结果 | 落点 | 自动化证据 |
|---|---|---|---|---|
| 1 | 拆除→交互→建造→点方块报"不在拆除模式" | **已修**：模式与工具强耦合，唯一写入口 `_applyOperation()`；进入拆除模式强制 tool=remove，进入建造模式若 tool=remove 自动回落 place；离开/进入建造类模式时 `_normalizeToolForMode()` 归一化 | `engine/index.mjs` `_applyOperation` / `_normalizeToolForMode` | e2e B1（拆除→交互→建造→点方块，状态自洽）；单测 `demolition-203b02` 140 |
| 2 | 右侧按钮与工具栏不同步、建造与拆除同时高亮 | **已修**：`op-state` 成为 UI 高亮唯一依据；`setOpMode()` 只刷徽标与右侧动作按钮，工具栏/快捷栏高亮只由 `op-state` 驱动；快捷栏点击不再自行 toggle | `engine/index.mjs`、`client/hud.mjs`、`client/game.mjs` | e2e B2/B3/B4；单测 `input-203b02` 59 |
| 3 | 844×390 建造工具栏与右侧按钮重叠、遮挡角色 | **已修**：≤480px 高时右侧四键改竖排（视觉自下而上：跳跃/交互/拆除/建造），快捷栏与建造面板锚定在摇杆与操作键之间的空白带（left=152px / right=300px 起算），紧凑档位 slot 32×32、面板按钮 38×36 | `ui/index.mjs` 紧凑横屏块 | e2e B16/B18（5 尺寸重叠 0、遮挡 0） |
| 4 | 390px 高视口 document 滚动高度 496px | **已修**：`html{height:100%}` + `body.in-game{height:100dvh;overflow:hidden;overscroll-behavior:none}` + `#landing[hidden]{display:none}`；落落页不再占文档流 | `ui/index.mjs`、`client/game.mjs` | e2e B17（scrollHeight == innerHeight，5 尺寸全过） |
| 5 | 偶发拆不掉 | **已修**：拾取用途下沉到规则层（`PICK_PURPOSE`，REMOVE 用途强制不把水当命中面，客户端绕不过）；三处调用统一传 `tool`；输入层订阅操作模式，模式切换即结束长按并作废手势（抬手不再发"迟到请求"）；第一/第三人称统一走 `_aimNdc()` | `building/rules.mjs`、`building/picker.mjs`、`client/input.mjs`、`engine/index.mjs` | e2e B10/B11（第一·三人称长按拆除均成功）、B12/B13/B14（基岩/空气/超距被拒并给出原因）、B19/B20（移动端点按/长按）；单测 build-rules 177、orbit3-rules 99 |
| 6 | PCFSoftShadowMap 兼容性警告 | **已修**：改用 `THREE.PCFShadowMap`（three r186+ 官方回退目标，视觉等价）；反证脚本证明检测手段有效（改回旧常量即复现警告） | `rendering/index.mjs:95` | e2e B15（控制台无该警告）；`test/tools/three-shadow-warning-check.mjs` exit 0 |

### 3.1 验收阶段新发现并当场修掉的两个真缺陷

1. **HUD 工具栏不同步（在我自己新写的 `hud.mjs` 里）** —— `setOpMode()` 转调 `setOperationState({mode})`，后者把缺失的 `state.tool` 兜底成 `"place"` → 引擎先发 `op-state`(tool=remove) 再发 `op-mode`(mode=demolish) → 后者把工具栏高亮改回"放置"。改为 `setOpMode()` 只调 `_applyModeHighlight(mode)`。
2. **竖屏（390×844）HUD 全面重叠** —— 竖屏媒体查询写在样式表**前部**，`#hotbar`/`#buildPanel` 基础规则在**后部**，同优先级下后者覆盖前者 → 竖屏 left/right 失效、快捷栏被压成 16px 宽。修法：删除前部旧块，在紧凑横屏块之后新增完整竖屏块。

### 3.2 明确的产品取舍

1. **竖屏显示「请横屏游玩」引导遮罩时，跳过"点击穿透"校验** —— 竖屏下 `/world` 会弹出 orientation 引导（覆盖全屏），这是**预期产品行为**，e2e 记 PASS 并在报告注明，不计为缺陷。
2. **未放宽任何既有规则** —— 距离限制（放置 5 / 拆除 4 / 交互 2）、基岩保护（`INDESTRUCTIBLE`）、碰撞与视线判定全部原样保留；本阶段**没有**为了让拆除更容易而取消距离、关碰撞或允许穿墙。
3. **服务端 3D 校验仍未接客户端** —— `/api/orbit3/*` 已实现并单测通过，但客户端目前是纯本地玩法，本阶段不接入（与 20.3B 阶段一致）。

---

## 四、新增配置参数及说明

本阶段**没有新增数值型配置**（沿用 20.3B 的 `src/engine3d/config/tuning.mjs`）。新增的是**结构性契约**：

| 位置 | 新增项 | 说明 |
|---|---|---|
| `engine/index.mjs` | `operationState()` | 只读快照 `{mode, buildEnabled, viewMode, tool, blockId, rot}`，UI 的唯一依据 |
| `engine/index.mjs` | `_applyOperation({mode, tool, reason})` | **唯一操作状态写入口**：模式与工具一次写完，UI / 事件监听 / 建造预览 / 拆除计时全部由同一次调用派生 |
| `engine/index.mjs` | `_normalizeToolForMode(mode)` | 模式↔工具归一化：demolish→remove；build 且 tool=remove→place；normal/interact/modal 保持原值 |
| `engine/index.mjs` | `op-state` 事件 | `{mode, tool, blockId, rot, buildEnabled, viewMode}`；同时保留 `op-mode` / `build-mode` 旧事件兼容既有调用方 |
| `building/rules.mjs` | `PICK_PURPOSE` / `pickPurposeForTool()` / `hitLiquidForPurpose()` / `pickRayOptions()` / `pickCell()` | 拾取用途枚举与规则层判定；**REMOVE 用途强制 `hitLiquid=false`**，调用方显式传参也绕不过 |
| `building/session.mjs` | `operationState()` / `previewFor(cell)` | 会话级只读状态快照与预览校验 |
| `client/hud.mjs` | `setOperationState(state)` / `_applyModeHighlight(mode)` / `registerSlots(slots)` | HUD 状态同步入口 |
| `client/input.mjs` | `_aimNdc(clientX, clientY)` | 第一人称恒用准星 NDC(0,0)，第三人称用指针 NDC；所有命中/放置点统一走它 |

---

## 五、操作状态机说明（唯一状态源）

```
                 ┌──────────────────── engine.modes（模式）─────────────────────┐
   探索 NORMAL ──点建造/选方块──► BUILD(place|rotate) ──点拆除──► DEMOLISH(remove)
        ▲                              │                              │
        │  关面板/退出建造              │  点交互                      │  点交互/退出建造
        │                              ▼                              ▼
        └──────────────────────── INTERACT ◄───────────────────────────┘
        │                              │
        └────── 开设置面板 ──► UI_MODAL（关面板回原模式）
```

**唯一写入口**：所有模式/工具变更必须经 `engine._applyOperation({mode, tool, reason})`：

1. 先 `modes.set(mode, reason)`（若模式变化）→ 触发 `onExitBuild` 清理预览/拆除进度；
2. 再 `session.setTool(tool)`（非法值拒绝且不改现状）→ `build.tool` 与 `session.tool` 始终一致；
3. 同步期间用 `_opSyncing` 抑制中间态事件，最后**只广播一次** `op-state`；
4. `op-state` 之后才跟发兼容用的 `op-mode` / `build-mode`。

**事件时序**（修复 bug2 的关键）：
```
_applyOperation({mode:"demolish", tool:"remove"})
   → modes.set(DEMOLISH) → session.setTool("remove")
   → emit("op-state",  {mode:"demolish", tool:"remove"})   ← UI 唯一依据
   → emit("op-mode",  {mode:"demolish"})                    ← 只改徽标/动作按钮
   → emit("build-mode",{enabled:true, tool:"remove"})
```

**输入层与状态机同步**：`client/input.mjs` 订阅 `engine.modes.subscribe(fn)`，并每帧轮询兜底；一旦 mode/tool/build.enabled 变化 → 结束长按（理由 `mode-exit`，遮罩态为 `modal-open`）并**作废该手势**（抬手不再发拆除/放置请求），杜绝"迟到的请求"。

---

## 六、镜头与输入说明

| 场景 | 行为 |
|---|---|
| 第一人称 | 所有命中/放置点统一走 `_aimNdc()` → 恒为屏幕中心 NDC(0,0)（准星选块）；相机只用 `firstYaw/firstPitch` 定位，`orbit()` 与切视角才会改动它们 |
| 第三人称 | 命中点 = 指针 NDC；`aimTopDown` 自由镜头（freePos=(x+0.5,24,z+0.5)、freeYaw=0、freePitch=-π/2）射线严格垂直，必定命中该列最高格 |
| 长按拆除 | 指针位移 ≤ `TUNING.demolition.holdMoveTolerancePx`(12px) 不升级、不取消；>12px 判为主动转镜头 → 以 `camera-move` 取消长按并升级为 CAMERA 手势 |
| 拖动转镜头 | 超过 `TUNING.camera.dragThresholdPx`(10px) 升级 CAMERA，**绝不放置/拆除** |
| 模式切换 | 立即结束长按并作废手势（见第五节） |
| 触屏 | 单指点击=放置/选择；单指非按钮区拖动=转镜头；双指=缩放（第二指开始 pinch → 以 `pinch` 取消长按）；`pointercancel` / 窗口失焦 → 复位全部手势 |
| 鼠标 | 右键永远转镜头（不进入 pinch）；滚轮缩放忽略 `[data-hud]` 元素上的滚动 |

---

## 七、放置与拆除判定说明

### 7.1 拾取用途下沉到规则层（bug5 主修）

```
pickBuildTarget(world, camera, ndc, {purpose, tool, ignore, maxDistance, hitLiquid})
   purpose = pickPurposeForTool(tool)      // remove → REMOVE，其余 → PLACE
   hitLiquid = hitLiquidForPurpose(purpose) // REMOVE 用途强制 false，调用方绕不过
```

- **放置**：水面可以作为命中面（水上建造沿用既有规则）。
- **拆除**：水**永远不是**命中面 → 射线直接穿透水面命中水后的方块。
- 三处调用点（`updateBuildPreview` / `probeBuildHit` / `handleBuildAction`）统一传 `tool`，不再各写一份口径。

### 7.2 拆除判定链（保持 20.3B-01 的目标锁定）

```
长按开始 → 目标锁定 {cell, blockId, revision}
   → tick(dt) 只校验：revision 是否变化 / 是否超距 / validate(target) 回调（**不做任何射线检测**）
   → 进度 100% → session.removeLocked({cell, expectedBlockId})
        · 当前 id ≠ expectedBlockId → TARGET_MODIFIED（不重复提交、不重复掉落）
        · 目标已被拆 → TARGET_MODIFIED + alreadyRemoved
        · 基岩 / 不可破坏 → INDESTRUCTIBLE（拒绝开始拆除）
   → 取消理由：松手 release / 目标切换 target-change / 超距 out-of-range /
              改块 target-modified / 视线失效 lost-sight / 退出模式 mode-exit /
              主动转镜头 camera-move / 双指缩放 pinch / 打开面板 modal-open / 版本变化 version-change
```

### 7.3 非法拆除的反馈（e2e B12/B13/B14 已覆盖）

| 场景 | 结果码 | 提示 |
|---|---|---|
| 基岩 | `INDESTRUCTIBLE` | 基岩无法破坏 |
| 空气格 | `EMPTY_CELL` | 该格没有方块 |
| 水体 | `LIQUID` | 水域不可拆除 |
| 超出 4 格 | `OUT_OF_REACH` | 目标太远了 |
| 被遮挡 | `OCCLUDED` | 目标被挡住了 |

---

## 八、存档兼容与数据库迁移说明

- **存档格式未变**：仍为 `orbit3d-world/v1`（`src/engine3d/persistence/index.mjs`）。
- **无任何新增 `db/*.sql` 迁移文件**，本阶段不触碰 D1。
- **既有存档兼容**：拆除/放置产生的 edits 结构未变；`migrateBedrockLayer`（20.3B-01 引入）在加载时补齐基岩层，本阶段未改动其语义。
- **区块脏标记**：20.3B-02 复核 `voxel/index.mjs` 的 `set()` —— 自身区块 + 边界格（lx/lz ∈ {0,15}）的直接邻接区块，邻块未创建则跳过，逻辑正确，**本阶段未改**。
- **体素网格与碰撞同源**：mesher 与 physics 都直接读 `world.get()` → 不存在"幽灵方块 / 隐形碰撞"的不同步（`test/engine3d-chunksync.mjs` 第 9 节以"拆→get=0→两区块标脏→无幽灵几何→邻块接触面重建→角色能走过去"完整链路钉住）。

---

## 九、自动化测试结果

### 9.1 单元测试（18 个文件，1301 条断言，全绿）

| 文件 | 断言 | 文件 | 断言 |
|---|---|---|---|
| engine3d-build-rules | 177 | engine3d-input-203b01 | 77 |
| engine3d-demolition-203b02 | 140 | engine3d-input-203b02 | 59 |
| engine3d-demolition | 94 | engine3d-camera | 76 |
| engine3d-jump | 82 | engine3d-world | 40 |
| engine3d-input | 76 | engine3d-bedrock | 44 |
| engine3d-chunksync | 52 | engine3d-skeleton | 31 |
| engine3d-demolition-203b01 | 51 | engine3d-materials | 30 |
| engine3d-stage202c | 106 | engine3d-seams | 18 |
| engine3d-stage202b | 49 | orbit3-rules | 99 |

### 9.2 端到端

| 套件 | 结果 | 说明 |
|---|---|---|
| `test/engine3d-203b02-e2e.mjs`（本阶段新增） | **34 passed / 0 failed** | B1–B22：六个 bug 的复现用例 + 50 轮模式切换 + 5 种视口布局 + 第一/三人称放置拆除 + 移动端点按/长按/拖动 + 控制台零错误 |
| `test/engine3d-build-e2e.mjs`（20.3A 回归） | **51 passed / 0 failed** | 建造/拆除/路径/存档全链路 |
| `test/engine3d-203b-e2e.mjs`（20.3B 回归） | **36 passed / 0 failed** | 跳跃/镜头/状态机/基岩/虚空/刷新恢复 |
| `test/engine3d-203b01-e2e.mjs`（20.3B-01 回归） | **25 passed / 0 failed** | 含 100 次合法拆除循环 + 非法拆除 |
| `test/engine3d-203b-shots.mjs`（视觉证据） | **9 passed / 0 failed** | 6 张截图 |

### 9.3 布局量化结果（e2e B16/B17/B18，5 种视口）

| 视口 | scrollHeight | 元素重叠 | 遮挡 |
|---|---|---|---|
| 1280×720 | 720 = innerHeight | 0 | 0 |
| 932×430 | 430 | 0 | 0 |
| 844×390 | 390 | 0 | 0 |
| 667×375 | 375 | 0 | 0 |
| 390×844（竖屏） | 844 | 0 | 跳过（横屏引导遮罩，预期行为） |

### 9.4 未通过 / 未跑的用例

- `test/farm-flow.mjs` **失败**：setup fetch failed，需要 D1 / 上游 2.5D 环境，属**既有环境问题**，与本阶段改动无关（改动前后一致）。
- 真机（真实手机）测试：**未做**（见第十节）。

### 9.5 生产验收（已部署）

| 项 | 结果 |
|---|---|
| 生产版本 | `9557630f-322b-4caa-9a68-d1babc887db8`（2026-12-09 10:19:47 CST，100% 流量） |
| 回滚目标 | `cccf348a-1d9c-4dff-9afa-9cedfd69b83c`（20.3B） |
| 上传包 | 17,557.44 KiB / gzip 12,585.27 KiB（20.3B 为 17,525.29 / 12,577.18） |
| D1 | **零迁移**；备份 `C:\Temp\orbit-backups\backup-pre-deploy-20.3b02-20261209.sql`（6,666,497 B）；部署前后行数完全一致 |
| 生产核验 | **24/24 通过**（含 engine3d.js 881,759 B 与本地逐字节一致） |
| 生产 e2e | **34/0**（本阶段）+ **51/0**（20.3A）+ **36/0**（20.3B）+ **25/0**（20.3B-01）= **146 项全绿** |
| 六个 bug 的生产确认 | B2/B3/B6（模式与工具分叉）、B16/B17/B18（布局与滚动）、B10/B11（长按拆除）、B15（three 警告）全部通过 |
| 生产截图 | `stage20.3b-02/PRODUCTION-*.png`（7 张） |
| 生产报告 | `stage20.3b-02/PRODUCTION-TEST-REPORT.md` |

---

## 十、手机端实际验收情况

> **⚠️ 声明：本次未进行真实手机（真机）测试。以下全部为 Playwright 模拟视口与合成 PointerEvent 的结果，不能等同于真机验收通过。**

已做的**模拟**验证（Playwright 视口 + `pointerType:"touch"` 的 PointerEvent 序列）：

| 用例 | 结果 |
|---|---|
| 667×375 / 844×390 / 932×430 / 390×844 四种视口的 HUD 布局 | 元素互不重叠、文档不可滚动、元素中心可点击（竖屏除外，见 3.2） |
| 移动端点按放置 | 成功（`world.get(hit.target)` 由 0 变为 6） |
| 移动端长按拆除 | 成功（目标格由 4 归 0） |
| 移动端拖动转镜头 | 不误放置、不残留拆除进度（edits 前后均为 2，active=false） |
| 移动端 50 轮模式切换 | 无状态残留、无误放置 |
| 控制台 | 全程 0 error / 0 pageerror |

**真机仍需你验证的项**（本阶段无法代替）：

1. 紧凑横屏 HUD 在真机上的**实际触控热区**（按钮 52×52/62×62 在手指遮挡下是否够大）；
2. 长按拆除容差 12 CSS px 在真机手指抖动下的手感（可能需要按真机调整）；
3. 双指缩放与长按拆除的**手势冲突**（真机上同时可能误触）；
4. 真机帧率与内存（本阶段所有性能数字均为 SwiftShader 软件渲染口径）。

---

## 十一、未解决问题与下一阶段建议

### 11.1 未解决问题

1. **真机验收未做**（见第十节）—— 触屏容差、手势冲突、热区大小需真机校准。
2. **服务端 3D 校验端点仍未接客户端** —— `/api/orbit3/world`、`/api/orbit3/build` 已实现且单测通过（99 断言，含 8 组跨实现一致性哨兵），但客户端仍是纯本地玩法；联网阶段需要把拆除耗时闸门与基岩硬拒真正接上。
3. **生产 D1 的 `orbit3_*` 表是否存在待人工确认** —— 未执行时端点以 `WORLD_STORE_UNAVAILABLE` 优雅降级（503），不影响本地玩法。
4. **水/其它液体的放置语义未统一** —— 拆除侧已强制"水不作命中面"，放置侧仍保留"水面可命中"的旧规则，两者语义不同源，后续需明确产品口径。
5. **HUD 仍有 3 套媒体查询并存**（紧凑横屏 / 竖屏 / 桌面），断点相邻时存在潜在覆盖风险 —— 本阶段已修一次（竖屏块前移问题），建议下一阶段合并为按"可用宽度/高度"计算的单一布局函数。
6. **`client/game.mjs` 仍保留少量 UI 侧状态写入**（例如 toast 文案、选中提示）—— 已不再影响高亮与工具，但"UI 不写状态"的原则尚未 100% 落地。
7. **`test/farm-flow.mjs` 需要 D1/上游环境才能跑** —— 建议把它挪到 CI 集成环境，或提供本地 mock。

### 11.2 下一阶段建议

1. **合并顺序**：先合 PR #1、#2、#3，再合本阶段 PR #4（依赖 20.3B-01 分支）。
   —— **📌 已完成（2026-12-09 16:25 CST）**：PR #1~#5 已全部合并（级联反序 #5→#1），
   `orbit-3.0` 已并入默认分支 `master`。
2. **部署已完成**：本阶段已于 2026-12-09 10:19 CST 部署生产（版本 `9557630f-322b-4caa-9a68-d1babc887db8`，
   回滚目标 `cccf348a`），生产核验 24/24、生产 e2e 146 项全绿；详见 `stage20.3b-02/PRODUCTION-TEST-REPORT.md`。
3. **接服务端校验**：把拆除/放置命令改为走 `/api/orbit3/build`，让"基岩硬拒 + 距离闸门 + 拆除耗时"由服务端权威裁决（`src/orbit3-rules.mjs` 已与客户端同算法）。
4. **真机回归清单**：照第十节 4 项逐条在真机确认，并把结论回写本报告，形成真机验收记录。
5. **统一布局函数**：用容器查询或单一断点函数替代 3 套媒体查询，消除相邻断点覆盖风险。
