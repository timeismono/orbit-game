# 20.2A 验收报告（本地，未部署）

日期：2026-12-07。分支 `orbit-3.0`。生产与生产数据库零触碰。

## 自动化测试

| 套件 | 结果 |
|------|------|
| test/engine3d-skeleton.mjs | 27 项通过（engine/rendering 阶段标记推进 20.2A） |
| test/engine3d-world.mjs | 37 项通过（ID 0–6 不变、新 ID 追加、扇形拓扑剔除不变量、物理/寻路不变） |
| test/engine3d-materials.mjs（新增） | 30 项通过（见下） |
| 业务规则 7 套（build/coop/farm/life/pet/terrain/couple 系） | 全绿 |
| API 流程 7 套（couple/world/build/farm/pet/coop/life-flow） | 全绿 |
| stage20.2a/e2e.mjs（Playwright WebGL） | **20/20 通过** |

engine3d-materials 覆盖：tiles.mjs 与 terrain-materials.json 逐值
同步（16 tile UV + blocks 三面映射）、草块顶/侧/底 UV 落入对应
tile rect 数值断言、跨 Chunk 顶面覆盖 ≈2.0 无缝、跨界编辑标脏
联动、3×3 平台中心块顶面面积恰为 1（内部零倒角）、接缝边无
倒角顶点、水深色差、flat 降级几何有效、图集 PNG 完整性、验收
世界隔离与构图要素、预览形态非实体断言。

> 注：本地流程测试首跑时 world/build-flow 曾因本地 D1 重建时
> 非幂等迁移应用顺序问题失败（yard2/interact 数据未齐），补齐
> 迁移后全绿；与 20.2A 代码无关，已如实记录。

## E2E（stage20.2a/e2e.mjs，软件渲染）

- 验收场景进入：scene=showcase、worldId=dev-showcase-v1、图集
  状态 atlas、出生点正确。
- 截图 11 张（10 张指定 + 1 张降级对照），逐张目检：全景构图
  完整；草唇在 L 形台与台地边缘清晰可见；崖壁苔藓岩与普通岩
  区分明确；农田干湿色差明显；雪丘两级；展示台陈列可辨
  （草坡/石阶/石板/雪/农田/苔藓岩/石砖/草块）。
- 角色移动：点击寻路触发、到达目标（断言通过）。
- 隔离：寻路进展示池水域被拒（W1）；展示台不可达（A* 无路）。
- 画质：同机位高画质三角数 > 低画质（几何分级生效）。
- 降级：拦截 /world/terrain/* 后状态如实为 fallback-flat、
  textured=false，世界仍正常渲染（截图 11 对照）。
- 页面错误：0（首轮曾捕获 init 期 resize 竞态 TypeError，
  已修复并单独复现验证，见 DEVELOPMENT_STATUS）。

## 已知问题（如实）

1. 水体在软件渲染下偏乳白（沙床透光 + 高光），深浅色差在
   数据层成立、视觉上温和；真机观感待验收，可后续微调。
2. FPS 为 SwiftShader 口径（中画质 4–6），真机未验收。
3. 坡道/石阶/薄板为预览原型：无碰撞适配、不可通行，仅展示
   台陈列；正式 GLB 由用户自制后经 AssetRegistry 替换。
4. 圆角半径固定 0.05U（规范区间 0.035–0.065 内），未做按
   方块类型区分半径。
5. 法线强度 0.7 为首版取值，未做真机对比调优。
