# ORBIT 3.0 · 阶段 20.2C 测试报告

日期：2026-12-08。范围：本地开发与验收（未部署、未动生产库）。
基线：20.2B 的 19 套件 + 本阶段新增 1 套件 = 20 套件全绿；
浏览器 E2E 34/34。

## 纯逻辑套件（Node 直跑）

| 套件 | 结果 |
|---|---|
| engine3d-skeleton | 28 项通过 |
| engine3d-world | 37 项通过 |
| engine3d-materials | 30 项通过 |
| engine3d-seams | 18 项通过 |
| engine3d-stage202b | 49 项通过（3 处 V1 期断言已按归档事实更新） |
| **engine3d-stage202c（新增）** | **99 项通过** |
| build-rules / build-terrain / coop-rules / farm-rules / life-rules / pet-rules / terrain-rules | 全部通过 |

stage202c 覆盖：注册表版本管理（V2 默认、V1 归档不进首屏
清单）、九件 GLB 的面数/预算/片段/包围盒回读、女孩 LOD2
10,961 例外值锁定、clipmap 缺失清单、lodLevelFor 距离×画质
矩阵、PetBrain gohome/wait 状态机、猫屋（3 格进深/无顶/垫子
格站立面=5）/长椅/果树林结构与寻路可达。

## 业务流程套件（本地 wrangler dev + 本地 D1）

| 套件 | 结果 |
|---|---|
| build-flow | 19 PASS / 0 FAIL |
| coop-flow | 24 PASS / 0 FAIL |
| couple-flow | 29 PASS / 0 FAIL |
| farm-flow | 25 PASS / 0 FAIL |
| life-flow | 25 PASS / 0 FAIL |
| pet-flow | 16 PASS / 0 FAIL |
| world-flow | 57 PASS / 0 FAIL |

注：中途曾因协调者重复连跑套件耗尽本地注册限流（40 次/
小时/IP）出现 429，清本地 auth_attempts 后单次重跑全绿；
属测试环境问题，非代码回归（生产限流口径未改）。

## 浏览器 E2E（stage20.2c/e2e.mjs，perf.json 存全量断言）

最终轮 **34/34 通过**，无页面错误。覆盖：三角色 V2/2.0.0/
clips 模式（猫不再静态）、首屏只请求 V2 LOD0、行走/奔跑/
跳跃/落地、挥手真片段、坐下如实报缺失、猫跟随（含 Walk
片段）与点选、猫 gohome→wait 到达猫屋（homeDist 0.91）、
LOD 远近切换与位置/动画连续性、画质三档、性能采样。

E2E 前三轮共发现并修复 3 个真实问题（均已在最终轮复验）：
1. **CSP 拦截带贴图 GLB**：`connect-src 'self'` 阻断
   GLTFLoader 的 blob: 贴图 fetch，V2 角色渲染为黑材质；
   改两处 CSP 为 `connect-src 'self' blob:` 后贴图正常。
2. **猫屋等待点不可达**：初版 2 格进深 + 有顶，垫子格站立
   面落在墙/屋顶上，寻路目标不可达；改为 3 格进深 + 2 格
   高墙 + 无顶，并加站立面断言锁定。
3. 两处 E2E 自身时序问题（LOD 懒加载断言位置、跟随到达
   判定提前退出），修正后与行为无关。

## 截图证据（本目录）

01-front-trio / 02-back / 03-boy-girl / 04-walk / 05a-run /
05b-jump / 06-cat-follow / 07-home-panorama /
08-phone-landscape / 09-quality-{high,medium,low} /
10-cat-home；外观对比渲染 cmp-{boy,girl,cat}-{high,lod0}
（另 cmp-boy-lod0b45k 为 45k 候选 B）。

## 未验收项（如实）

- 真机性能与真机画面（全部数字为 SwiftShader 软件渲染）。
- 生产环境未部署本阶段任何内容；生产仍为 20.2B
  （版本 5c878ffa）。
