# ORBIT 3.0 · 阶段 20.2B 测试报告

日期：2026-12-07。范围：本地开发验收（未部署、未触生产库）。
环境：本地 wrangler dev（LOCAL_AUTH）+ Chromium headless
（SwiftShader 软件渲染，视口 932×430）。

## 单元/逻辑测试（node 直跑，全绿）

| 套件 | 项数 | 内容 |
|---|---|---|
| test/engine3d-skeleton.mjs | 27 | 模块结构与阶段号（20.2B 模块集更新） |
| test/engine3d-world.mjs | 37 | 体素/物理/寻路/持久化（20.1 基线） |
| test/engine3d-materials.mjs | 30 | 材质包/图集/新方块（20.2A 基线） |
| test/engine3d-stage202b.mjs | 48 | **新增**：注册表九大分类/必填字段/交叉引用校验；三份 GLB 磁盘结构解析（片段清单与注册表逐一一致、skin 数）；状态机映射对真实片段名的覆盖与缺失清单（人 = Fall/Land/Sit/Happy/Interact，猫 = 全部 10 状态）；PetBrain 状态转移场景 + 600 步随机游走不越界；家园世界确定性、住宅门洞/屋顶、河流函数、木桥、干湿农田、灌溉沟、预留区、 高地 5/6/7 三级、草地自然边界（非石墙）、四条寻路可达、装饰含树木 |
| test/engine3d-seams.mjs | 18 | **新增**：网格流形审计（边计数 + 共线覆盖判定）：单块 S=0/2/3、2 连排、2×2 平台、双层叠、三层崖柱、悬空块底面、一 rim 角、台阶角、薄板/石阶/草坡压地共 12 种构型闭合；L 形内角已知细缝以边界断言锁定（≤4 条弧边且全在角点 0.08 内，见已知问题）；A2 断言：三层崖壁顶层侧面 = grass_side、中/下层 = dirt_layers；草唇几何存在性 |
| 业务回归（test/*.mjs 其余 14 套） | 全绿 | 规则 7 套 + 流程 7 套 + 构建等，合计 19/19 套件通过 |

## 浏览器端验收（stage20.2b/e2e.mjs，家园地图）

34 项断言（结果存 perf.json），覆盖：

- 启动与实体：home 场景/worldId、3 实体、男孩女孩
  animMode=clips 且非占位非降级、猫 animMode=static 如实、
  法线默认 0.7、地形图集加载（非降级）。
- 动画状态机数值证据：walk（speed 2.50 时进入）、run
  （speed 5.60）、jump 空中状态、落地事件
  （lastLanding.fallSpeed = 7）、落地回 idle、wave 真实片段
  播放、sit 返回 clip-missing（如实拒绝）。
- 猫咪行为：传送后猫跟随并停留（state=follow/stay，
  dist≈1.6–2.1）、onGround=true（不悬空/不穿地）、点选猫
  （handleTap 投影命中）触发 approach/stay 反馈。
- 镜头：默认跟随俯角 0.62 rad（≈35.5°）断言、默认偏航
  修正实测（原 π·0.85 在家园出生点正对住宅屋顶、出生即被
  避障缩距至 ~3.4；改为 −0.47 后相机落西南开阔侧、水平距
  6.9 = 8.5·cos(0.62) 满距）、设置面板「恢复默认镜头」
  实测恢复（pitch 0.62 / distance 8.5）、resetWorld 后
  同伴重生（实体数 3）。
- 法线三档：0.4/0.7/1.0 均可设置且数值回读一致。
- 画质三档：high/medium/low 均生效（quality 字段回读）。
- 降级路径：拦截 char-girl GLB 后女孩实体
  fallback=true + placeholder=true + animMode=procedural
  （占位动效仅用于占位模型），控制台有降级警告。
- 全程无 pageerror。

## 截图证据（stage20.2b/，均为真实引擎画面）

01 男孩女孩近景（正式模型）｜02a 行走｜02b 奔跑｜03 跳跃
04 猫咪跟随｜05 家园全景｜06 手机横屏跟随视角｜
07-quality-high/medium/low 画质对比｜08-normal-04/07/10
法线三档对比｜09 崖壁连续土层（A2）｜10 挥手

## 已知问题

1. **L 形内角细缝**：rim 边在同高邻居顶面终止处存在
   ≤0.05 单位跨块细缝（需跨方块协同三角化，超出单块网格化
   架构；20.2A 既有，本阶段未恶化，审计以边界断言锁定）。
2. **软件渲染 FPS 低**：SwiftShader 下家园地图 FPS 1
   （正式模型 81 万三角面），真机未验收，见 PERF.md。
3. **猫模型成本**：382k 三角面 / 80 对象，未做合并精简
   （不擅动用户模型），优化建议见 PERF.md。
4. **缺失动作**：男孩/女孩缺 Fall/Land/Sit/Happy/Interact，
   猫无骨骼无全部动作；毛发（Hair Curves）GLB 丢失——
   均见 MODEL-REPORT.md 待补清单。
5. **蓝羽 .blend 打不开**：源文件为 Blender 5.0.3 格式，
   本机 4.2.9 无法打开；以 mascot.glb 成品接入，不阻塞。
6. **水体调色未做真机验收**：颜色在数据层已向青绿调整，
   待真机反馈。
7. 女孩/猫均为**本地同伴**（非联网化身），UI 与文档已标注。
