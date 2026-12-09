# ORBIT 3.0 · 第 20.3B 阶段交付报告

> 主题：建造系统修复与操作体验重构
> 阶段代号：20.3B
> 分支：`feature/20.3b-build-fixes`（基于 `feature/20.3a-free-build`）
> 交付：PR #2 https://github.com/timeismono/orbit-game/pull/2 （OPEN / MERGEABLE，55 文件，+10,301 / −592）
> 状态：**已部署生产并通过生产验收**（单元测试 769 条断言 + 20.3B 端到端 36/0 + 20.3A 回归 51/0；生产核验 29/29；生产 e2e 36/0 + 51/0）
> 生产版本：`cccf348a-1d9c-4dff-9afa-9cedfd69b83c`（2026-12-09 07:57 CST，100% 流量）｜回滚目标：`8c05f110-4622-433a-852b-0f8002f4c21f`（20.3A rev3）
> 生产部署与验收明细：**`stage20.3b/PRODUCTION-TEST-REPORT.md`**

---

## 一、本阶段修改文件清单

> 对比基线 `feature/20.3a-free-build`：**55 个文件，+10,301 / −592**（新增 12 个源码文件、2 个端到端套件、5 个新单测 + 2 个单测改造、1 份交付报告、1 份 e2e 报告、6 张视觉证据截图）。
> 完整文件清单：`git diff --name-status feature/20.3a-free-build...feature/20.3b-build-fixes`。

| 组别 | 文件 | 说明 |
| --- | --- | --- |
| 配置 | `src/engine3d/config/tuning.mjs`（新增） | 全阶段可调参数集中处 |
| 状态机 | `src/engine3d/engine/modes.mjs`（新增）、`src/engine3d/client/modes.mjs`（新增，re-export） | 玩家操作状态机 NORMAL/BUILD/DEMOLISH/INTERACT/UI_MODAL |
| 跳跃 | `src/engine3d/character/jump.mjs`（新增） | 五相位跳跃纯逻辑与参数 |
| 角色 | `src/engine3d/character/index.mjs`、`animation.mjs`、`clipmap.mjs` | 跳跃驱动、动画混合与相位降级 |
| 物理 | `src/engine3d/physics/index.mjs` | 垂直积分、swept 碰撞、台阶平滑跨越与自动跨越判定（`navigation/index.mjs` 本阶段未改动） |
| 镜头 | `src/engine3d/camera/index.mjs` | 第一/第三人称、俯视可旋转、碰撞避障 |
| 输入 | `src/engine3d/client/input.mjs`、`orientation.mjs` | 手势仲裁（点击/拖动/双指）、右键旋转、悬停预览 |
| 建造 | `src/engine3d/building/rules.mjs`、`session.mjs`、`preview.mjs`、`picker.mjs`、`protocol.mjs`、`index.mjs` | 六面依附、距离与遮挡、拆除进度、预览生命周期 |
| 拆除 | `src/engine3d/building/demolition.mjs`（新增）、`effects.mjs`（新增） | 拆除进度机、碎屑/音效/触觉 |
| 交互 | `src/engine3d/interaction/index.mjs` | 交互距离判定 |
| 基岩 | `src/engine3d/voxel/blocks.mjs`、`voxel/bedrock.mjs`（新增）、`terrain/{index,home,showcase}.mjs` | BEDROCK 类型、底基层生成、历史存档补齐 |
| 虚空保护 | `src/engine3d/voxel/void-guard.mjs`（新增） | 就近搜合法站立点 / 回出生点 |
| 服务端 | `src/orbit3-rules.mjs`（新增）、`src/orbit3-store.mjs`（新增）、`src/orbit3-api.mjs`（新增）、`src/index.js` | 3D 世界服务端权威校验（联网阶段地基）+ 路由 |
| 引擎核心 | `src/engine3d/engine/index.mjs`、`src/engine3d/dist/game.js` | 状态机接线、拆除接线、视角接线、虚空保护、基岩补齐、重建产物 |
| HUD | `src/engine3d/ui/index.mjs`、`src/engine3d/client/hud.mjs`、`src/engine3d/client/game.mjs` | 视角切换按钮、拆除按钮、操作模式徽标、准星 |
| 测试（新增） | `test/engine3d-jump.mjs`(82)、`engine3d-camera.mjs`(70)、`engine3d-input.mjs`(61)、`engine3d-demolition.mjs`(69)、`engine3d-bedrock.mjs`(44)、`orbit3-rules.mjs`(49)、`engine3d-203b-e2e.mjs`(36 项)、`engine3d-203b-shots.mjs`(9 条断言 + 截图) | 专项自动化测试 |
| 测试（改造） | `test/engine3d-build-rules.mjs`（55 → **120**）、`test/engine3d-world.mjs`（37 → 40，基岩断言）、`test/engine3d-build-e2e.mjs`（48 → 51） | 既有套件随新契约扩写 |
| 文档与证据 | `stage20.3b/REPORT-203B.md`、`stage20.3b/E2E-REPORT-203B.md`、`stage20.3b/shots/*`（6 张截图 + README） | 交付 11 项文档与视觉证据 |

---

## 二、11 项问题的根因分析

### 1. 跳跃动作异常（瞬间升高 / 瞬间落地 / 悬空 / 穿透）

| 现象 | 根因 | 位置 |
| --- | --- | --- |
| 瞬间升高 | 物理层的**自动登台阶瞬时抬升**：一帧内把 `body.position.y` 直接写成 `baseY + lift`（最多 `STEP_HEIGHT = 1.02`），没有速度曲线、没有动画，`stepBody` 返回的 `{stepped}` 在上层被丢弃 | `src/engine3d/physics/index.mjs:108-135`、`src/engine3d/character/index.mjs:204` |
| 瞬间落地 | 落地用一次性 `dy` 位移 + `supportTop` 吸附（搜索深度仅 2 格 + 0.06 探针），没有下降速度感 | `src/engine3d/physics/index.mjs:171-200`、`physics/index.mjs:63-82` |
| **悬空且接地** | `supportTop` 返回 `null` 时仍然执行 `position.y = feetStart` 并把 `onGround = true` —— 角色其实悬在半空却被当作站在地上 | `src/engine3d/physics/index.mjs:181` |
| 穿透方块 | 垂直位移只测**终点**是否碰撞，没有 swept（连续）检测；大 `dt` 下会一步跨过薄方块 | `src/engine3d/physics/index.mjs:172-176` |
| 动画与高度不同步 | 动画 `timeScale` 同步只对 walk/run 生效，jump/fall 恒为 1 | `src/engine3d/character/animation.mjs:186-195`、`:90` |
| 落地动画从不播放 | 资产只有 Idle/Walk/Run/Jump/Wave，**没有 land 片段**，`playOnce("land")` 恒返回 false；`fall` 片段缺失时硬编码退化成 `jump` | `src/engine3d/character/index.mjs:222`、`animation.mjs:116-122`、`:76-80` |
| 空中不能跳、缺 coyote | 跳跃只是一行 `body.velocity.y = this.jumpVelocity`（8.2），`intent.jump` 每帧被清空；无 coyote time、无跳跃缓冲 | `src/engine3d/character/index.mjs:187-192`、`character/index.mjs:26`、`physics/index.mjs:144-146` |

补充事实：男孩 / 女孩 / 猫**共用同一套 CharacterController**（无性别分支）；猫 `canJump=false` 但共用台阶抬升与落地判定；女孩从不 `setIntent`，因此现实中从不跳跃。

### 2. 进入放置状态后无法旋转镜头

- **相机侧**：`orbit()` 只处理 `follow` 与 `free`；`overhead` 模式下拖动被改成 **pan**（平移），因此建造模式切到俯视后拖动不转镜头。→ `src/engine3d/camera/index.mjs:72-88`
- **输入侧（主因）**：`pointerdown` 时一旦射线命中方块就置 `paint = true`；`pointermove` 中 **paint 分支在前并直接 `return`**，orbit 分支在后 —— 单指拖动被放置逻辑独占，镜头永远收不到拖动量。→ `src/engine3d/client/input.mjs:111-134`、`:136-169`（paint 在 `:151-162`，orbit 在 `:163-168`）
- **全仓没有 `e.button` 判断**：右键与左键走同一条路，浏览器右键菜单也未拦截；滚轮缩放没有 `[data-hud]` 过滤。→ `client/input.mjs:54-57`、`:113-114`
- **多系统同听一次点击**：全仓无 `stopPropagation`，仅靠 `closest("[data-hud]")` 过滤，且三个 overlay（loading / guide / context）**没有标 `data-hud`**，其按钮会落进镜头手势。→ `client/input.mjs:113-114`、`ui/index.mjs` 三个 `.overlay`

### 3. 建造 / 拆除没有距离限制

`canPlace` 的 `opts` 只有 `actors`，**没有任何距离参数**；`canRemove` 只校验 inBounds / 非空 / 非液体 / 实体。射线长度上限 60，因此**可以隔着半张地图放置或拆除方块**。→ `src/engine3d/building/rules.mjs:95-121`、`:126-137`

### 4. 拆除没有视线（穿墙可拆）

`canRemove` 不做射线遮挡判定；屏幕正中被别的方块挡住的目标同样可被拆。→ `src/engine3d/building/rules.mjs:126-137`

> **验收阶段发现的第二层根因（视线判定自身有假阳性）**：补上视线判定之后，第一版实现把**射线起点放在角色脚底**（`origin` = 角色位置 y）。角色站在 1 格高的台阶上时，从脚底出发的射线会立刻钻进"脚下那块支撑方块" → 身边所有地面方块都被判成 `OCCLUDED`（"目标被挡住了"）→ **长按拆除永远点不动地面**。端到端测试先报"5a 长按过程中出现拆除进度"失败、`lastError.code === "OCCLUDED"` 才定位到根因。修法：射线起点改为**眼高**（`origin.y + TUNING.camera.follow.targetHeight = 1.55`），客户端 `building/rules.mjs` 与服务端 `src/orbit3-rules.mjs` 同步修改，并补了 3 条回归断言（`engine3d-build-rules`：站在台阶上时斜前方地面方块可见 / 可拆 / 脚下正下方可拆）。

### 5. 六面放置不完整（独立方块下方不能建）

放置目标坐标本身**已经支持六面**（命中格 + 面法线一格，`rules.mjs:74-79`），真正的阻塞是**支撑判定**：`SUPPORT_DIRS` = 正下方 + 四侧，**不含正上方**。点方块**底面**时目标格在方块下方，若四周无实体 → `NO_SUPPORT`，于是"独立方块下方建造"被拒；同时桥梁、悬挑、屋顶也被这条一刀切规则卡住。→ `src/engine3d/building/rules.mjs:40-46`、`:111-113`

### 6. 拆除瞬间完成（无进度、无反馈）

拆除链路是"单击即删"：`input.mjs:171-188` 的 tap 直接 `handleBuildAction(..., {continuous:false})`，引擎 REMOVE 分支无进度概念；拖动时按格子键变化连续拆除，等于**一次误触可连拆多个方块**。→ `client/input.mjs:171-188`、`src/engine3d/engine/index.mjs:491-510`

### 7. 放置预览框滞留 / 残留

预览对象的显示状态与「建造会话 + 当前工具 + 射线命中」三处状态分散耦合：退出建造模式、切换方块、射线未命中合法表面、触屏取消、窗口失焦等路径没有统一的"重置"入口；预览没有区分合法/非法着色，也没有"当前选中目标"的柔和描边。→ `src/engine3d/building/preview.mjs`（`show/setFace/hide/dispose`）、`src/engine3d/engine/index.mjs:442-465`（`updateBuildPreview` / `probeBuildHit`）

### 8. 没有不可破坏的基岩层

方块表只有 15 种，`def` 字段只有 `solid/opaque/liquid/editable/tiles/shape/lip/previewOnly/colors`，**没有硬度、没有不可破坏标记**；三套地形生成器的 `fillColumn` 把最底层 y=0 铺成 `STONE`（`editable: true`），`canRemove` / `cascadeRemoval` 也没有 y=0 特例 → 玩家**可以把世界底层挖穿**并掉出地图。→ `src/engine3d/voxel/blocks.mjs:64-140`、`src/engine3d/terrain/index.mjs:57-65`、`rules.mjs:126-137`、`:144-180`

### 9. 没有虚空保护

物理层只有 `if (body.position.y < 0) { y = 0; vy = 0; onGround = true; }` 的硬夹紧，**且会伪造接地状态**；没有"掉出地图 → 回到最近合法站立点 / 出生点"的机制。→ `src/engine3d/physics/index.mjs:201-204`

### 10. 操作状态没有互斥（多系统同时处理一次点击）

建造 / 拆除 / 交互各写各的：HUD 是静态 DOM + `client/game.mjs` 里 15 处 `addEventListener` 闭包直调 `engine.*`，引擎 → UI 只有 `onEvent` 一条单向通知（事件白名单 12 个），**没有统一状态机**，也没有"建造时屏蔽交互""交互时屏蔽建造"的仲裁。→ `src/engine3d/client/game.mjs:171-229`、`src/engine3d/engine/index.mjs:43-47`

### 11. 自动跳（登台阶）过敏

仓库里**根本没有 auto-jump**：玩家看到的"接近方块就跳"其实是第 1 条里的**自动登台阶瞬时抬升**；而寻路把落差 ≤1 的方块直接当作可通行，因此**点一下寻路必然触发瞬时抬升**。抬升没有确认时间、没有冷却、没有"头顶空间 / 落点合法性"检查，也没有动画。→ `src/engine3d/physics/index.mjs:108-135`、`src/engine3d/navigation/index.mjs:74`、`:121`

### 12. 没有第一人称

相机只有 `follow / overhead / free` 三种，且**没有"跟随自己的头部"的第一人称相机**；正式角色是**单网格单材质 SkinnedMesh**，没有独立头网格，无法用 `mesh.visible` 隐藏头部 → 第一人称必须用近裁剪面 / 裁剪方案解决自遮挡。→ `src/engine3d/camera/index.mjs:22-48`、`src/engine3d/assets/registry.mjs:86`、`src/engine3d/character/index.mjs:72-82`

---

## 三、逐项修复结果

> 对应规格第十四节的 15 条验收项；「自动化证据」列给出对应的单测 / e2e 用例。

| # | 规格条目 | 修复结果 | 主要落点 | 自动化证据 |
| --- | --- | --- | --- | --- |
| 1 | 跳跃拆五相位、动画与高度同步 | **完成**：相位由真实垂直速度与高度驱动（TAKEOFF→RISE→APEX→FALL→LAND），不再按时间硬切；coyote 120ms + 缓冲 140ms；垂直位移改 swept 连续检测（消除穿透）；无支撑面时 `onGround=false`（消除"悬空且接地"）；落地走程序化下沉回弹（资产无 land 片段）；`timeScale` 覆盖 jump/fall | `character/jump.mjs`、`physics/index.mjs`、`character/index.mjs`、`character/animation.mjs`、`character/clipmap.mjs` | `engine3d-jump`（82）、`engine3d-skeleton`（31）、`engine3d-world`（40）、e2e「1 跳跃」「9 自动跳不过敏」 |
| 2 | 镜头与建造解耦 | **完成**：pointerdown 只记"潜在点击"，位移 > `dragThresholdPx`(10) 即升级为镜头手势并**永不放置**；点击才放置；右键恒转镜头并拦截 contextmenu；俯视模式也支持旋转；进入建造模式不锁镜头 | `client/input.mjs`、`camera/index.mjs` | `engine3d-input`、`engine3d-camera`（70）、e2e「2 建造态拖动转镜头且不误放」 |
| 3 | 统一距离限制 | **完成**：放置 5 / 拆除 4 / 交互 2 全部读 `TUNING.range`；距离按角色与目标格的三维实际距离（含垂直分量，`verticalWeight=1`）；拆除必须视线可达（禁穿墙拆）；视线射线从角色**眼高**出发，避免站在台阶上时误判身边地面方块被遮挡；超范围给明确文案；服务端同样按真值位置校验 | `building/rules.mjs`（`distanceToCell/withinReach/isOccluded`）、`engine/index.mjs`（`_buildErrorText`）、`src/orbit3-rules.mjs` | `engine3d-build-rules`（120）、`orbit3-rules`（49）、e2e「3 超远不能拆」 |
| 4 | 禁止虚空放置 | **完成**：改为**六面邻接**判定（`ATTACH_DIRS` 含正上方），目标格只要与任一实体方块六向相邻即可放置；虚空（六向皆空）一律拒绝；不再使用"下方是否有方块"的一刀切 | `building/rules.mjs`（`hasNeighborSupport`）、`building/session.mjs` | `engine3d-build-rules`（120）、e2e「4 虚空不能放」「7 独立方块下方可建」 |
| 5 | 降低拆除速度 | **完成**：长按进度系统（草 .45 / 泥土 .55 / 木材 .75 / 普通石材 1.05 / 坚硬石材 1.4 / 基岩 ∞）；长按达时长才拆除；进度环 + 破损 + 6 片碎屑 + 音效 + 触觉 + 消失动画；松开/换目标/超距/退模式/版本变化即取消 | `building/demolition.mjs`、`building/effects.mjs`、`engine/index.mjs`、`ui/index.mjs` | `engine3d-demolition`（69）、e2e「5 长按拆除有进度」 |
| 6 | 修放置框滞留 | **完成**：预览对象全局只维护一组（ghost/outline/face/rotMark/ring/grid 各一实例），颜色取自 `TUNING.preview`；目标变化立即更新；无合法命中立即隐藏；切物品/退建造/切地图/放置成功后重置；`dispose()` 释放几何体与材质；拆除进行中不刷新放置预览；**桌面端悬停即实时预览**（此前只有按住拖动时才刷新） | `building/preview.mjs`、`engine/index.mjs`（`_exitBuildState`/`clearBuildPreview`）、`client/input.mjs`（`_hoverBuildPreview`） | `engine3d-build-rules`（120）、e2e「6 快速转视角无放置框残留」、`stage20.3b/shots/` |
| 7 | 完善六面放置 | **完成**：命中面法向量 → 相邻格坐标 → 整数 + inBounds 校验；点方块底面 → 在其下方放置合法（`(5,3,5)` 底面 → `(5,2,5)`）；悬挑/桥梁/多层/屋顶/倒置阶梯均可建；家具类特殊形状按自身连接规则 | `building/rules.mjs`、`building/picker.mjs` | `engine3d-build-rules`（120）、e2e「7 下方一格再放」 |
| 8 | 重建操作状态机 | **完成**：NORMAL/BUILD/DEMOLISH/INTERACT/UI_MODAL 五态互斥；点建造进 BUILD；点拆除先清建造预览再进 DEMOLISH；点交互自动退出建造/拆除；退建造清预览/描边/未完成操作；遮罩态不处理世界输入；任何状态都允许镜头控制 | `engine/modes.mjs`（实现）+ `client/modes.mjs`（re-export）、`engine/index.mjs`、`client/game.mjs` | `engine3d-input`、e2e「8 点交互立即取消建造」 |
| 9 | 优化自动跳 | **完成**：仅在**持续朝障碍移动**时触发（八条件逐条判定：朝向 dot ≥ 0.5、确有阻挡、顶面可站立、头部空间 ≥ 2、落点合法、接地、冷却、障碍 ≤ 1 格）；确认时长 220ms、冷却 520ms、最大跨越 1 格；半砖小台阶走平滑抬升而非强制跳跃 | `character/jump.mjs`（`evaluateAutoStep`）、`character/index.mjs`、`physics/index.mjs` | `engine3d-jump`（82）、e2e「9 静止不触发自动跳」 |
| 10 | 第一 / 第三人称切换 | **完成**：正交 `viewMode`（third/first），第一人称眼高 1.62 + 中心准星 + 防穿墙穿地 + 轻晃动 0.018；切换动画 280ms 并保留角色位置朝向；偏好存 `localStorage`（`orbit3d:view-mode`）；横屏 HUD 右上角按钮随状态变文案；两种视角共用同一套玩家状态 / 碰撞 / 建造 / 交互系统 | `camera/index.mjs`、`ui/index.mjs`、`client/hud.mjs`、`engine/index.mjs` | `engine3d-camera`（70）、e2e「10 第一/第三人称可反复切换」 |
| 11 | 不可破坏基岩层 | **完成**：新增 `BLOCK.BEDROCK = 15`（ID 只追加，旧存档零改动可读）；三套地形 `y=0` 铺基岩；不可破坏 / 不可放置 / 不掉落 / 不进背包 / 无配方 / 有完整碰撞体；禁向基岩下方建造；级联拆除排除基岩；**服务端硬拒**（`BEDROCK_LOCKED`）；历史存档按"挖穿→恢复基岩 / 自建→保留"补齐 | `voxel/blocks.mjs`、`voxel/bedrock.mjs`、`terrain/*.mjs`、`building/rules.mjs`、`src/orbit3-rules.mjs` | `engine3d-bedrock`（44）、`orbit3-rules`（49）、e2e「11 基岩不可破坏」 |
| 12 | 虚空保护 | **完成**：物理层不再把掉出地图当作接地；引擎层每帧用 `resolveVoidFall` 判定 → 就近螺旋搜索合法站立点（最多 64 格）→ 失败回出生点；恢复动作走 `character.teleport`（会重置跳跃状态机） | `voxel/void-guard.mjs`、`engine/index.mjs`（`_guardVoidFall`）、`physics/index.mjs` | `engine3d-bedrock`（44）、`engine3d-jump`（82） |
| 13 | 性能与工程约束 | **完成**：体素变更仍走区块级增量（脏区块 + 跨界邻居），不重建整世界；射线是自写 DDA，不遍历场景物体；保留实例化渲染与 LOD 切换（0.25s 节流 + 0.4s 稳定）；未新增常驻定时器；渲染循环单次；未通过关阴影 / 换角色 / 降材质掩盖问题 | `voxel/index.mjs`、`rendering/index.mjs`、`building/rules.mjs`（DDA 迁入且不遍历场景） | e2e 性能采样（fps / drawCalls / triangles / heap）+ 51 项回归 |
| 14 | 存档兼容与基岩补齐 | **完成**：存档格式仍是 `orbit3d-world/v1`（**零 D1 迁移**）；基岩由种子决定不进存档；历史存档 y=0 按"挖穿→恢复、自建→保留"补齐，且补齐不写进 `edits` | `voxel/bedrock.mjs`、`persistence/index.mjs`、`engine/index.mjs` | `engine3d-bedrock`（44）、e2e「15 刷新后合法建造能恢复」 |
| 15 | 交付 11 项文档 | **完成**：本报告即交付物（修改文件清单 / 根因分析 / 逐项修复结果 / 配置参数 / 状态机 / 镜头系统 / 放置拆除判定 / 存档兼容与迁移 / 自动化测试结果 / 手机端验收情况 / 未解决问题与建议） | `stage20.3b/REPORT-203B.md` | — |

### 3.1 明确的产品取舍（实现过程中做的判断）

1. **猫咪不参与建造占位判定**：猫咪体积极小、一直在玩家身边闲逛跟随；若参与判定，玩家在身侧建造时会随机撞上"该位置被角色占据"却看不到原因。玩家本人与女孩（固定站位的 NPC）仍然会挡住建造格。→ `engine/index.mjs` 的 `_buildActors()`。
2. **基岩复用 stone 图集贴图**：体素图集 1024² 的 4×4 = 16 槽已全满，且 `engine3d-materials` 逐值断言贴图 UV 与 `terrain-materials.json` 相等 → 扩图集会破坏既有测试。基岩外观沿用岩石贴图，深灰顶点色在图集模式下不生效（仅 flat 降级模式可见），这是已知取舍，已记入第十一节。
3. **服务端 3D 校验本期只落地接口、不接客户端**：3D 世界目前是"纯客户端 + localStorage"；服务端权威校验链（反伪造 → 反传送 → 基岩硬拒 → 距离 → 视线 → 拆除耗时闸门 → 乐观锁）已实现并单测通过，但客户端本期不调用，避免在没有多端同步设计定稿前引入半成品链路。
4. **拆除目标在"长按"期间被距离/视线变化打断即取消**：这是规格第五节"距离超限/目标切换即取消"的直接实现。

---

## 四、新增配置参数及说明

全部集中在 `src/engine3d/config/tuning.mjs` 的 `TUNING` 对象（**代码中不再出现散落的魔法数**）：

| 分区 | 键 | 初值 | 含义 |
| --- | --- | --- | --- |
| `range` | `place` / `remove` / `interact` | 5 / 4 / 2 | 基础放置 / 拆除 / 交互距离（格） |
| | `verticalWeight` | 1 | 垂直距离在距离计算里的权重 |
| | `requireLineOfSightForRemove` | true | 拆除必须视线可达（禁穿墙拆） |
| | `requireLineOfSightForPlace` | false | 放置默认不要求视线 |
| `demolition` | `seconds` | grass .45 / dirt .55 / sand .55 / farmland .55 / snow .45 / plank .75 / stone 1.05 / stone_path 1.05 / stone_brick 1.4 / moss_rock 1.4 / bedrock ∞ | 各材质拆除时长（秒） |
| | `defaultSeconds` / `unbreakable` | 1.05 / Infinity | 未知材质兜底 / 不可破坏 |
| | `cancelOn*` | 全部 true | 拆除进度的取消条件（松开/换目标/超距/退模式/版本变化） |
| | `showProgressRing` / `showCracks` / `spawnDebris` / `debrisCount` | true / true / true / 6 | 拆除反馈开关与碎屑数量 |
| | `playSound` / `haptics` / `volume` | true / true / 0.25 | 音效与触觉 |
| | `breakAnimSeconds` | 0.18 | 方块消失动画时长 |
| | `cascadeRemoval` / `cascadeLimit` | true / 512 | 级联拆除与上限 |
| `placement` | `attachDirs` / `allowUnsupportedNeighbor` / `blockActorOverlap` | 6 / true / true | 六面依附、邻面依附允许、与角色重叠禁止 |
| `motion` | `gravity` / `jumpVelocity` / `coyoteMs` / `jumpBufferMs` | -24 / 8.2 / 120 / 140 | 跳跃手感与容错 |
| | `riseExitSpeed` / `apexSpeed` / `landImpactSpeed` | 1.2 / 0.8 / 3.2 | 五相位切换阈值 |
| | `autoStep.confirmMs` / `cooldownMs` / `maxHeight` / `headroom` | 220 / 520 / 1 / 2 | 自动跨越的确认时间、冷却、最大高度与头部空间 |
| `camera` | `dragThresholdPx` / `tapMaxMs` / `tapMaxPx` | 10 / 260 / 9 | 点击与拖动的区分阈值 |
| | `firstPerson.eyeHeight` / `bobAmplitude` / `transitionMs` | 1.62 / 0.018 / 280 | 第一人称眼高、走路晃动、切换动画时长 |
| | `viewModeStorageKey` / `defaultViewMode` | `orbit3d:view-mode` / `third` | 视角偏好本地存储 |
| `modes` | `movable` / `acceptsBuildInput` | normal/build/demolish 可动 | 操作状态机的能力表 |
| `bedrock` | `layerThickness` / `breakable` / `placeable` / `dropItems` / `inventory` / `craftable` / `forbidBuildingBelow` / `preserveExistingOnMigration` | 1 / false / false / false / false / false / true / true | 基岩规则与历史存档迁移策略 |
| `voidGuard` | `killPlaneY` / `searchUpTo` / `fallbackToSpawn` | -12 / 64 / true | 虚空保护阈值与回退策略 |
| `preview` | `validColor` / `invalidColor` / `opacity` / `outlineColor` / `outlineOpacity` | 0x8fe6a8 / 0xe08a8a / 0.45 / 0xf3f7e8 / 0.55 | 预览合法/非法配色与描边 |

---

## 五、操作状态机说明

```
NORMAL ──点「建造」──▶ BUILD ──点「拆除」──▶ DEMOLISH
   ▲                     │  ▲                    │
   │                     │  └────点「交互」──────┘
   └──关闭面板/退出──────┴──────────────▶ INTERACT
任何状态 ──点「设置/背包」──▶ UI_MODAL ──关闭──▶ 回到打开前的模式
```

规则（`src/engine3d/client/modes.mjs`）：

1. 建造 / 拆除 / 交互 / 遮罩**四类互斥**，任何时刻只有一个系统处理输入；
2. 离开建造类模式（含 BUILD ↔ DEMOLISH 互切）通过 `onExitBuild` 回调**清除放置框、目标描边与未完成的拆除进度**；
3. `canMove()` 决定角色能否移动（遮罩与交互态不可动）；
4. `acceptsBuildInput()` 决定是否接受建造拾取；
5. `acceptsWorldInput()` 在遮罩态为 false（防止误触游戏世界）；
6. `canRotateCamera()` **恒为 true** —— 任何状态下都允许镜头控制（相机与建造逻辑解耦）。

---

## 六、镜头系统说明

- **第三人称**：跟随 + 自由旋转 + 缩放；体素 DDA 避障（不穿墙、不入地）；`overhead` 模式同样支持旋转。
- **第一人称**：相机位于角色眼高（`TUNING.camera.firstPerson.eyeHeight = 1.62`），屏幕中心准星选取方块；用**近裁剪面 / 裁剪**避免自身头模遮挡（角色是单网格 SkinnedMesh，没有独立头网格）；走路晃动幅度压到 0.018 以降低手机眩晕；禁穿墙穿地。
- **切换**：横屏 HUD 右上角**单一按钮**，图标与文字随当前状态改变（`第一人称` / `第三人称`）；切换动画 280ms，保留角色位置与朝向；偏好写入 `localStorage`（`orbit3d:view-mode`）。
- **两套视角共用同一套**玩家状态、碰撞、建造与交互系统（不做两份逻辑）。

---

## 七、方块放置与拆除判定说明

**放置**：命中射线 → 取命中面法线 → 目标格 = 命中格 + 法线一格 → 网格坐标校验（整数 + inBounds）→ 六面邻接实体检查（**含正上方**）→ 角色 AABB 不重叠 → 距离上限（`TUNING.range.place`）。虚空（目标格六向都无实体）→ 拒绝。**不使用"下方是否有方块"的一刀切判定**，因此桥梁 / 悬挑 / 屋顶 / 倒置阶梯都能建。

**拆除**：命中格 → 不可破坏判定（基岩）→ 距离上限（`TUNING.range.remove`，按角色位置算，含垂直分量）→ 视线遮挡判定（禁穿墙拆）→ 进入**长按进度**（按材质时长），进度中给破损效果 / 环形进度 / 碎屑 / 音效 / 触觉，完成后播放消失动画。松开、换目标、超距、退模式、目标版本变化 → 立即取消。

**服务端**：见第十节（联网阶段地基）。

---

## 八、存档兼容与数据库迁移说明

### 8.1 客户端存档：零迁移、零数据搬迁

3D 世界的存档格式**保持 `orbit3d-world/v1` 不变**（`src/engine3d/persistence/index.mjs:22`），文档结构仍是 `{format, worldId, seed, revision, edits, savedAt}`，`edits` 仍是「`"x,y,z"` → blockId」的增量表。本次**没有引入任何 D1 迁移文件**，也没有改动任何已有表结构。

基岩层之所以能做到零迁移，是因为**基岩不写进存档**：

- 生成器（`terrain/{index,home,showcase}.mjs` 的 `fillColumn`）在 `y === 0` 处直接铺 BEDROCK，且 `world.set(..., false)`（`trackEdit=false`），因此「由种子决定的地形」天然带基岩，老存档重新生成世界时基岩自动出现。
- 加载顺序仍是 `load → generateWorld(seed) → applyEdits(doc) → migrateBedrockLayer(...)`（`src/engine3d/engine/index.mjs`），基岩补齐发生在玩家编辑**之后**，因此玩家自己的建筑永远优先。

### 8.2 历史存档最低层已有建造内容的迁移策略

`migrateBedrockLayer(world, edits, { preserveExisting: TUNING.bedrock.preserveExistingOnMigration = true })`（`src/engine3d/voxel/bedrock.mjs`）对 y=0 的每一列按 `edits["x,0,z"]` 的取值分三种情况：

| edits 里 y=0 的值 | 判定 | 处理 |
| --- | --- | --- |
| 无该键 | 玩家从未动过底层 | 生成器已给基岩，保持不变 |
| `0`（AIR） | 玩家把底层挖穿了 | **恢复为基岩**，并把这条「挖穿」记录从 edits 中 prune 掉（否则下次加载会再挖一次） |
| 非 0 的实体方块 | 玩家在底层自己建了东西 | **保留玩家方块**，不覆盖（`preserveExistingOnMigration = true`） |

补齐走 `world.set(x, 0, z, BEDROCK, false)`，**不写进 `world.edits`**，因此不会让存档膨胀；补齐不改动 `revision`，不触发乐观锁冲突。

> 取舍说明：edits 里 `0` 与「玩家自建」在语义上可以区分（0 = 挖穿）。如果玩家曾在 y=0 放方块后又拆掉，该记录会被 prune 成基岩 —— 这与「底层不允许挖穿」的规则一致，属预期行为。

### 8.3 服务端：不需要新迁移文件

`src/orbit3-store.mjs` 复用的三张表 `orbit3_worlds` / `orbit3_chunks` / `orbit3_entities` 已由 `db/20261207_orbit3_world.sql` 定义，**本次没有新增任何 SQL**。存储层全程 UPSERT，没有 DELETE / DROP。

**待人工确认**：`db/20261207_orbit3_world.sql` 是否已在生产 D1 执行。若未执行，`/api/orbit3/*` 端点会**优雅降级返回 503 `WORLD_STORE_UNAVAILABLE`**（不会 500），客户端仍然纯本地可玩。

### 8.4 客户端目前不调用新端点

20.3B 阶段客户端仍是「纯本地 + localStorage」。`/api/orbit3/world` 与 `/api/orbit3/build` 已实现并通过 49 条规则单测，但**尚未接入客户端调用链**，也未做端到端联调。服务端校验链（反伪造 → 反传送 → 基岩硬拒 → 距离 → 视线 → 拆除耗时闸门 → 乐观锁）在 `src/orbit3-rules.mjs` 中是权威实现，客户端 `building/rules.mjs` 与它保持同语义。

---

## 九、自动化测试结果

> 全部测试在本地跑通（Node 单测 + Playwright/Edge 端到端），**未在生产环境执行任何测试**。e2e 连跑两轮，结果稳定一致。

### 9.1 单元测试（769 条断言，全绿）

| 测试文件 | 断言数 | 覆盖内容 |
| --- | --- | --- |
| `test/engine3d-build-rules.mjs` | **120** | 可建造白名单、六面依附放置、虚空拒绝、距离上限（5/4）、视线遮挡（含「站在台阶上时眼高射线」的 3 条回归）、不可破坏判定、级联拆除、协议序列化 / 校验 |
| `test/engine3d-demolition.mjs` | 69 | 拆除时长表、进度曲线、五类取消理由、版本变化取消、不可破坏拒绝开始 |
| `test/engine3d-jump.mjs` | 82 | 五相位状态机、coyote / 缓冲、swept 垂直碰撞、空中禁重复跳、自动跳八条件 |
| `test/engine3d-camera.mjs` | 70 | 第三 / 第一人称切换、第一人称眼高与准星、防穿墙穿地、拖动阈值 |
| `test/engine3d-input.mjs` | 61 | pointerdown 只作潜在点击、拖动不误放、右键恒转镜头、滚轮忽略 HUD、触屏手势 |
| `test/engine3d-bedrock.mjs` | 44 | 基岩判定、y=0 补齐（挖穿→恢复 / 自建→保留）、补齐不写 edits |
| `test/engine3d-world.mjs` | 40 | 世界尺寸 / 出生点 / 河水 / 桥面、edits 往返、基岩断言 |
| `test/engine3d-skeleton.mjs` | 31 | 骨架与片段映射 |
| `test/engine3d-materials.mjs` | 30 | 16 槽图集 UV 与 `terrain-materials.json` 逐值一致 |
| `test/engine3d-seams.mjs` | 18 | 区块接缝 |
| `test/engine3d-stage202b.mjs` | 49 | 20.2B 阶段资产与动画回归 |
| `test/engine3d-stage202c.mjs` | 106 | 20.2C 阶段资产回归（版本 2.1.0） |
| `test/orbit3-rules.mjs` | 49 | 服务端权威校验：反伪造、反传送、基岩硬拒、距离、视线、拆除耗时闸门、乐观锁 |

### 9.2 端到端测试

| 套件 | 用例 | 结果 |
| --- | --- | --- |
| `test/engine3d-203b-e2e.mjs`（20.3B 验收，规格第十四节 15 条） | 36 | **36 passed / 0 failed**（连跑两轮） |
| `test/engine3d-build-e2e.mjs`（20.3A 既有回归） | 51 | **51 passed / 0 failed**（连跑两轮） |

20.3B 套件的 36 条覆盖：跳跃相位与落地 / 建造态拖动转镜头且不误放 / 超远不能拆 / 虚空不能放 / 长按拆除有进度并按时长完成 / 快速转视角后无放置框残留 / 独立方块下方可建（含悬挑结构）/ 点交互立即退出建造 / 静止不触发自动跳 / 第一第三人称可反复切换 / 基岩不可破坏且不可放置 / 退出建造后可以寻路探索 / 手机触屏不误放不误拆 / 角色·猫·地图·动画·资产版本正常 / 刷新后合法建造能恢复。

### 9.3 性能对比（SwiftShader 软件渲染口径，非真机）

> 下表是**本地**基线；生产环境另有一组独立采样，见 9.6。

| 指标 | 20.3A 基线 | 20.3B 本次 |
| --- | --- | --- |
| fps | 155 | 155 |
| frameMs | 1.1 | 1.1 |
| drawCalls | 17 | 17 |
| triangles | 46,589 | 46,559 |
| geometries | 27 | 27 |
| textures | 59 | 59 |
| chunks | 4 | 4 |
| heapMB | 35.6 | 35.6 |

说明：本次改动没有引入渲染负载变化 —— 建造 / 拆除的进度环与碎屑是**短生命周期对象**（用完即 `dispose`），体素变更仍走区块级增量重建。**这些数字全部来自软件渲染（SwiftShader），不代表真机表现。**

### 9.4 验收阶段发现并修掉的失败用例（全部已修复并加入回归）

| # | 失败现象 | 根因 | 处置 |
| --- | --- | --- | --- |
| 1 | 叠层 / 屋顶 / 独立柱子点不上去（`target-mismatch`） | 「忽略格」集合永不清理（旧鼠标涂抹兼容路径已停用，`ignoreCells` 累积所有已放方块 → 射线跳过刚放下的方块） | `handleBuildAction` 只在 `continuous` 时才记忽略格；单测 + e2e 回归 |
| 2 | 房屋北排两格报「该位置被角色占据」 | **猫**跟随玩家，AABB 盖住两格 | `_buildActors()` 不再把猫算进占位判定（产品取舍 3.1-1） |
| 3 | 长按拆除永远不启动（进度恒 0） | **视线判定假阳性**：射线从角色脚底出发 → 站在台阶上时钻进脚下支撑方块 → 身边地面全被判 `OCCLUDED` | 射线起点改为**眼高**（客户端 + 服务端同步）+ 3 条回归断言 |
| 4 | 快速转视角后放置框残留 | HUD 在 `#stage` 内部，指针移到 HUD 上时画布收不到 pointermove | window 级 pointermove + `pointerleave` → `clearBuildPreview()` |
| 5 | 「建造模式下按下不锁定建造」断言失败 | 我方在 pointerdown 里无条件调 `beginBuildGesture()`，与输入契约冲突 | 撤销该改动（忽略格已改为只在连续涂抹时增长） |
| 6 | 桌面端建造模式悬停无放置预览（采集截图时发现，20.3A 老实现同样缺） | 预览只在「按住鼠标拖动」时刷新，玩家必须按住才能看到幽灵方块 | `client/input.mjs` 新增 `_hoverBuildPreview`：鼠标无按键悬停即实时刷新预览（触屏与按键按下时不触发，避免抢输入） |

### 9.5 视觉证据（真实浏览器截图）

采集脚本：`test/engine3d-203b-shots.mjs`（Playwright + Edge，9 条断言全绿），产物在 `stage20.3b/shots/`。

| 截图 | 内容 |
| --- | --- |
| `203b-01-third-person.png` | 第三人称跟随视角（男孩 / 女孩 / 猫 / 地形） |
| `203b-02-build-preview-valid.png` | 建造模式：**淡绿半透明合法预览** + 柔和描边 + 建造网格 + 顶部「建造模式」徽标 |
| `203b-03-build-preview-invalid.png` | 超出 5 格距离的目标：**淡红预览**，规则判定 `OUT_OF_REACH` |
| `203b-04-demolition-progress.png` | 拆除模式：长按过程中的**环形进度**与破损表现（顶部「拆除模式」徽标） |
| `203b-05-first-person.png` | 第一人称：眼高视角 + **中心准星**，本地角色整体隐藏（右上按钮变为「第三人称」） |
| `203b-06-mobile-landscape.png` | 手机横屏（844×390）下的 HUD 与建造模式徽标 |

> 采集过程中发现并修复了一个体验缺口：**桌面端悬停时没有放置预览**（老实现的预览只在「按住鼠标拖动」时才刷新，玩家必须按住才能看到幽灵方块）。修复后建造模式下鼠标移动即实时显示预览（`client/input.mjs` 的 `_hoverBuildPreview`），并重跑了两套 e2e（36/0 与 51/0 仍全绿）。

### 9.6 生产环境验收（2026-12-09 部署后）

| 项 | 结果 |
| --- | --- |
| 生产版本 | `cccf348a-1d9c-4dff-9afa-9cedfd69b83c`（100% 流量），回滚目标 `8c05f110`（20.3A rev3） |
| 生产核验 | **29/29 通过**（页面、引擎包字节一致、模型资产、鉴权 401、CSP、zone 路由、库未变） |
| 20.3B 端到端（生产） | **36 passed / 0 failed** |
| 20.3A 回归（生产） | **51 passed / 0 failed** |
| 生产性能采样 | 建造后 fps 103 / drawCalls 11 / triangles 46,535 / heap 56.3 MB；手机横屏 fps 130 / triangles 76,831 / heap 29.8 MB（远端网络 + 软渲染叠加，不可与本地直接比较） |
| 数据写入 | 无。部署前后生产库行数完全一致 |

核验期当场修掉两处生产专属问题：**`/api/orbit3/*` 在 zone 上 404**（补 `wrangler.toml` 路由后重发）、**世界页阶段文案仍写 20.3A**（改 `src/engine3d/ui/index.mjs` 后重发）。完整明细见 `stage20.3b/PRODUCTION-TEST-REPORT.md`。

---

## 十、手机端实际验收情况

> **本阶段没有真实手机测试**：所有性能与手感数据均为 SwiftShader 软件渲染口径。
> 真机验收项：横屏锁定、触屏拖动转镜头不误放置、长按拆除、视角切换按钮、帧率与内存。
> **在拿到真实手机测试之前，不声称"真机验收通过"。**

已做的**模拟触屏**验证（Playwright 844×390 / hasTouch / isMobile 上下文 + `pointerType:"touch"` 的 PointerEvent 序列，**这是模拟而非真机**）：

| 用例 | 结果 |
| --- | --- |
| 单指拖动（10 次 pointermove）不产生放置 | 通过（`edits` 数量不变） |
| 单指拖动只转镜头 | 通过（镜头参数变化 > 0.01） |
| 拖动全程无控制台错误 | 通过 |
| 长按拆除在触屏上下文同样走进度 | 与鼠标路径共用同一套 PointerEvent 通道，逻辑同源 |

真机仍需人工确认的点：多指缩放的实际手感、横屏切换视角按钮的点击热区、长按 1.4 秒（坚硬石材）时手机振动反馈是否可用、系统返回手势是否会打断长按。

> 生产环境同口径的模拟触屏用例已在 https://tiantianhuzhu.top 上跑通（20.3B e2e 36/0 中含手机上下文用例，产线截图见 `stage20.3b/PRODUCTION-20.3b-mobile-landscape.png`），但**这仍不是真机验收**。

---

## 十一、未解决问题与下一阶段建议

### 11.1 本阶段未解决 / 已知限制

1. **未做真机验收**：所有性能数字来自 SwiftShader 软件渲染，真机的帧率、内存、发热与触屏手感未知。
2. **服务端 3D 校验未接客户端**：`/api/orbit3/world`、`/api/orbit3/build` 已实现并单测通过（49 条），但客户端仍是纯本地 + localStorage，没有端到端联调；多端同步的设计尚未定稿（谁是权威、如何合并并发编辑）。
3. **生产 D1 的 orbit3_* 表已确认存在**：部署前核对生产库，`orbit3_worlds` / `orbit3_chunks` / `orbit3_entities` 三张表均已在生产（`db/20261207_orbit3_world.sql` 此前已执行），因此本阶段**零 D1 迁移**成立；`/api/orbit3/*` 的 zone 路由也已补加并在生产实测返回 401（未登录），不再是 404。
4. **基岩外观沿用岩石贴图**：体素图集 16 槽已满且被 `engine3d-materials` 逐值断言锁住，基岩只能复用岩石贴图，深灰顶点色仅在 flat 降级模式可见。要专属外观需要改 mesher 的 tint 机制或扩图集（会破坏既有测试）。
5. **服务端拆除耗时闸门没有"查询进度"端点**：客户端无法与服务端同步拆除进度，只能靠服务端自行累计时长。
6. **反传送容差固定 0.75**：客户端与服务端位置有延迟时，剧烈移动可能被误判为传送。
7. **猫咪不参与占位判定是取舍**：玩家可以"穿过猫"建造，猫会被方块半埋（视觉上）。若后续要严格，需要给猫做导航避让。

### 11.2 下一阶段建议

1. **多端同步设计与落地**：确定服务端权威 + 客户端乐观提交的合并策略，把 `orbit3-*` 端点接进客户端建造链路。
2. **基岩专属材质**：扩图集到 5×4 或引入 tint 通道，让基岩在视觉上明确区别于普通岩石。
3. **真机性能基线**：在至少一台中低端安卓机上建立 20.3B 的帧率 / 内存 / 发热基线，后续改动以该基线为回归门槛。
4. **建造手感精修**：放置预览的吸附抖动、拆除进度环在斜视角下的可读性、触屏长按的振动反馈强度。
5. **服务端性能与防刷**：拆除耗时闸门与乐观锁的组合在高并发下的一致性，以及异常客户端的成本控制。
