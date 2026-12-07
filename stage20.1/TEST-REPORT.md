# 第 20.1 阶段测试报告（本地验收，未部署）

日期：2026-12-07。环境：本地 wrangler dev + 本地 D1；浏览器验收
为 Chromium headless shell + SwiftShader 软件渲染（Playwright），
**真机（iOS Safari / Android Chrome 实机）一律待用户验收**。

## 1. 业务回归（证明清理与引擎接入无损）

- 纯规则集 10/10 通过：build-rules、build-terrain、coop-rules、
  farm-rules、life-rules、pet-rules、terrain-rules（24)、
  engine3d 模块结构（26)、engine3d 体素世界（34)。
- API 流程 7/7 通过：couple-flow、world-flow、life-flow、
  pet-flow、build-flow、coop-flow、farm-flow。
- 适配说明（只动页面断言、不动业务断言）：world/life/pet/coop
  四个流程中 20.0 遗留的「/world 是 3.0 占位页」断言改写为
  20.1「游戏入口页」断言（ORBIT 3.0 + 进入按钮 + 引擎包 +
  未开放标注），world-flow 另加引擎包与检验页下发检查。
- 期间发现并修复的真实问题：①本地 D1 状态因 /tmp 清理丢失
  （按既定顺序重建本地迁移链后恢复，与代码无关，生产未受
  影响）；②`.overlay`/`.dbg-panel` 的 display 样式覆盖 hidden
  属性导致引导层无法隐藏（已加 `[hidden]` 规则修复）；
  ③物理：世界水平边界外按固体处理，角色不能走出有界世界；
  ④引擎统计改用真实帧间隔计 FPS（原钳制口径会粉饰低帧率），
  dt 钳制放宽至 0.1 并按需多子步（低帧率下物理仍稳定）。

## 2. 体素/物理/寻路单元层（test/engine3d-world.mjs，34 项）

种子确定性、平原/台地/河流/桥/预留区地貌断言、编辑增量往返、
网格化面数与隐藏面剔除、重力落地、台阶攀登、水域阻挡（规则
W1)、过桥寻路、水面目标拒绝并给出原因、DDA 射线拾取。

## 3. 浏览器 WebGL 验收（stage20.1/e2e.mjs，44/44 通过）

日志：stage20.1/e2e-log.txt；截图：stage20.1/*.png。

- A 竖屏 390×844：落地页可见；点击进入后显示旋转引导；引导
  期间输入暂停、角色不动（截图 00/01）。
- B 横屏 844×390：真实注册+绑定一对情侣后进入，HUD 显示真实
  双人昵称与「对方状态未接入（多人阶段）」如实标注；键盘
  WASD 移动、跳跃起落、虚拟摇杆拖动移动；点击寻路自西岸绕
  桥至东岸（全程未下水）、寻路上三级台地登顶；真实鼠标点按
  地面触发寻路并到达桥面；跟随/俯视/自由三镜头切换（截图
  02/03/04/05）；游戏中途转竖屏出引导、转回恢复且角色状态
  保持（截图 06/07）。
- C 932×430 与 640×360 小横屏：均正常渲染（截图 08/09）。
- D 资产替换：手工组装的标准测试 GLB（方块机器人+walk 片段）
  经加载器导入并通过注册表运行时替换占位角色——胶囊占位
  消失、GLB 网格与动画片段接入状态机、替换后移动控制不受
  影响（截图 10）。
- E 检验工具 /world/inspect：导入同一 GLB，报告三角面 12、
  尺寸高 1.4、原点脚底 y=0、动画片段 walk；拼接测试可并置
  第二个模型（截图 11）。
- F 降级路径：注入桩使 requestFullscreen 与 orientation.lock
  全部拒绝，横屏下游戏仍正常进入且无页面错误。
- G 多次进出：连续 3 次进入/退出，退出回网站首页且引擎对象
  清除；DrawCall/纹理恒定、JS 堆不增长（详见 PERF.md）。
- 全部套件无 pageerror。

## 4. 数据库（仅本地）

db/20261207_orbit3_world.sql（orbit3_worlds / orbit3_chunks /
orbit3_entities）已在本地 D1 建表并完成写入/读取/删除往返
验证；生产数据库零触碰，本阶段未部署。

## 5. 待用户验收（真机）

- iOS Safari / Android Chrome 实机：全屏与方向锁定真实行为、
  横放引导体验、触控摇杆手感、真机帧率与发热、安全区适配。
- 占位角色/方块颜色均为开发占位，正式美术由用户按
  docs/MODEL-SPEC.md 提供 GLB 后替换。
