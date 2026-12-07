# 第 18.2.1 阶段验收表（第二轮校准深化，本地验收）

环境：本地 wrangler dev（127.0.0.1:8787，LOCAL_AUTH）+ 本地 D1（/tmp/orbit-state）；测试账号 orbit-182-shot-a/b@example.com（orbit- 前缀）；固定日期注入 2026-12-09 13:00（冬季口径，与第一轮同口径）。生产未触碰（现行版本 04542fb0）。证据根目录：`stage18/`，日志 `stage18/stage18.2.1r-evidence.log`。

## A. 视觉

| # | 条目 | 结果 | 证据 |
|---|---|---|---|
| A1 | 同一账号/同一地图/同一镜头前后对比 | PASS | before `stage18.2.1-01.png` / `stage18.2.1-06.png` ↔ after `stage18.2.1r-after-entry.png` / `stage18.2.1r-after-river.png`（同默认进入机位、同 (13,4) 河畔走位） |
| A2 | 默认视角场景覆盖率 ≥85%、无悬浮托盘 | PASS | 本轮实测 88.0%（第一轮 89.8%），日志 COVERAGE 行；after-entry 目检围合层连续 |
| A3 | 边缘/回位/缩放极限自然 | PASS | test/stage17.7-accept、test/visual-ui（panorama/reset/pinch 全过）；探针 drag+zoom 日志（第一轮脚本同口径） |
| A4 | 无棋盘/黑块/白边；网格仅建造模式 | PASS | 分层对照 `stage18.2.1r-layer-{base,notexture,nodecor,nopath,noshore}.png` + PIL 差异（6.6%/4.4%/7.6%/5.5%）；nopath 目检路径干净回退草地；网格图 `stage18.2.1r-buildgrid.png`，普通图无网格 |
| A5 | 水陆衔接自然；桥/台阶与通行位置一致 | PASS | after-river 目检（岸线泡沫+湿润带+河岸石块/芦苇）；OPS 跨桥走位 (10,7)→(12,7)→(13,4) 到达；test/yard2-template、test/stage18.1-accept |
| A6 | 建筑/树/人/宠物比例一致 + 接触阴影 | PASS | 可见像素实测：人/门洞 0.794（带 0.75–0.95，第一轮 0.650 不达标已修）；猫/人 0.319–0.334 站立姿态（带 0.25–0.4，第一轮 0.401/0.419 超限已修）；`stage18.2.1r-after-house.png`；测算见 docs/ART_SPEC.md |
| A7 | HUD 不遮挡主要场景；标签不常驻 | PASS | 四视口普通态图 `stage18.2.1r-vp-*-normal.png`；标签门控逻辑未动（visual-ui quiet line 全过） |
| A8 | 日/夜、天气、室内外实图；季节缺失如实标注 | PASS（标注项） | 第一轮图组 `stage18.2.1-01..12`（含夜/天气/室内）；季节口径：春/夏 = 基图，秋/冬 = PIL 程序化调色变体（橡/松/柳/果/灌木 5 类，manifest seasonVariants 登记）；花坛/芦苇/蕨无季节变体，已在此标注 |

## B. 触控及性能

| # | 条目 | 结果 | 证据 |
|---|---|---|---|
| B1 | 四视口 × 普通/抽屉/建造截图 | PASS | `stage18.2.1r-vp-{320,390,430,844}-{normal,drawer,build}.png` 共 12 张；日志 VP 行（sheetOpen=true、buildbar 可开） |
| B2 | 点击/拖动/双指分离；高度判定准确 | PASS | test/visual-ui（pinch does not start a walk、ground command still walks）；test/terrain-rules 27 项 |
| B3 | 回位/退出建造/取消放置/离线反馈有效 | PASS | test/build-ui、test/visual-ui、test/coop-ui 全过 |
| B4 | 触控 ≥44px；安全区；减少动态 | PASS | 本轮 CSS 审计后全部交互控件 ≥44（hud-btn 40→44、stopMove 36→44、build-cats 30→44、build-head/search 36→44、toolsrow 40→44、guideClose 40→44）；底栏内容高 66px（实测 border-box 68 = 66 + 2×1px 边框，token 66 按内容口径达标）；抽屉 45dvh、动效 240ms、边距 12px、安全区 env() 保留；prefers-reduced-motion 规则保留 |
| B5 | 首屏体积 + 帧时 P50/P95 + 内存（口径分开） | PASS（软件渲染口径；真机待用户验） | 首屏（进入至稳定，本地未压缩）：47 响应 / 3,228,332 B（第一轮同口径 45 / 3,227,742 B，+2 响应为新增芦苇/蕨素材）；帧时（拖拽平移 8s，headless 软件渲染）：P50 40.0ms / P95 52.4ms / max 81.1ms（frameTimes 60 帧）；JS 堆 11MB（performance.memory 本轮可读）；**真机帧时/内存本环境无设备，待用户真机验收，不以软件渲染冒充** |
| B6 | 低画质可用；页面隐藏停绘 | PASS | test/visual-ui（low quality is quiet、mid halves particles、drawing pauses offscreen and in the background） |

## C. 真实业务与安全

| # | 条目 | 结果 | 证据 |
|---|---|---|---|
| C1 | 注册/登录/邀请绑定；情侣隔离 | PASS | test/couple-flow、test/coop-flow（含 guest refused / NOT_MEMBER） |
| C2 | 双账号同步/跨桥/台阶/进出住宅/刷新/断线恢复 | PASS | test/live-two、test/world-flow、test/stage18.1-accept；探针 OPS 走位日志 |
| C3 | 农田/猫咪/建造/信件/相册/日记入口真实可用；未实现不假报 | PASS | test/farm-ui、pet-ui、life-ui、coop-ui、build-ui 全过；可玩钓鱼/烹饪仍为邀请制未实现（如实标注，未假报） |
| C4 | 放置/回收/旋转；失败不扣星尘；并发不重复扣发 | PASS | test/build-flow、build-server 口径（build-rules/build-terrain 含服务端校验） |
| C5 | 旧存档不覆盖；升级保留并可回退 | PASS | test/stage18.1-accept（/api/world/upgrade 预览/确认/回滚）；本轮 yard-2 模板零改动（test/yard2-template 全过） |
| C6 | farm-flow 跨平台全量执行 | PASS | 本轮完整实跑 `ALL FARM FLOW PASSED`（非仅规则前半段） |
| C7 | 完整回归（含越权/隔离） | PASS | 33 套全绿：规则 11 + 流程/UI 14 + 阶段验收 8（stage17-integration 50 项、stage17.7-accept、stage18.1-accept 等）；断言等值更新 1 处（见文末） |

## D. 交付及生产红线

| # | 条目 | 结果 | 证据 |
|---|---|---|---|
| D1 | Git commit/diff；资产与改动说明 | PASS | 提交 29cb9a8（引擎：比例/色板/分层/石砌/河岸）、aaeb27a（HUD token）、e5ba15f（新素材+manifest+ART_SPEC）及本轮文档提交；docs/DEVELOPMENT_STATUS.md 18.2.1 第二轮节 |
| D2 | 交接包无密钥/Cookie/生产库/凭证 | PASS | `handoff/ORBIT-handoff-20261207-v2.zip`，打包后 unzip -l 自检 + 敏感词扫描（结果见 DEVELOPMENT_STATUS） |
| D3 | 生产保持原版、未迁移数据库 | PASS | 本轮零生产调用；生产仍为 04542fb0；本地 D1 仅测试计数行清理（见文末环境注） |
| D4 | 用户同意后才发布 | PASS | 本轮未部署、未请求部署 |

## 参考包 prototype-check 补测（preview.html 本地实测）

生成环境标注 BLOCKED 的浏览器实测已在本地 Playwright 补做：四视口（320×700/390×844/430×900/844×390）均零页面错误；12 个按钮（顶部身份/星尘/设置 + 底部五入口 生活/建造/互动/手账/背包，与正式 HUD 层级一致）；点击场景出现 marker 反馈（`marker show`）；拖拽改变 --x/--y 相机变量（0,0 → -23.4,40）；抽屉可打开（class `sheet glass open`，高 226px，内容驱动、45dvh 为上限）并可关闭。截图：`stage18.2.1r-preview-{normal,marker,drag,sheet}.png`。正式 HUD 未抄其占位数据/emoji，图标为单线 SVG（既有实现保持）。

## 素材清单与体积账（D 项核查）

manifest 登记 142 个素材，共 6,624 KB（磁盘 WebP 合计一致）：terrain 18（2,550 KB）、char 75（1,922 KB）、building 10（874 KB）、plant 18（613 KB）、prop 17（611 KB）、decor 4（53 KB）。本轮新增 2：plant_reed_01（54,434 B，河岸水草专用）、plant_fern_01（55,780 B，地表装饰群落），均不入建造目录。

按 render-spec 分组变体核查：草地纹理 6 变体 ✓；植被 8 类型（4 树种+灌木+花坛+芦苇+蕨）+ 季节/缩放/镜像变体 ✓；建筑 10（住宅 4 阶段）✓；角色男孩/女孩全帧组 + 猫 10 帧 ✓；小物件 17 类（多为单变体，靠缩放/旋转复用）；高差件（slope/cliff/face/edge/stairs）与路径件（stone）为单变体 + 程序化层理/色调变体（石砌分缝为本轮新增）——此两组未达「每类 3–5 图变体」的理想值，如实记录，视觉上以程序化变体补足，未在本轮扩图。

## 断言变更与环境注（如实记录）

- 断言等值更新 1 处：test/coop-flow.mjs「page has the glass menu」的字面量 `backdrop-filter:blur(18px)` → `blur(12px)`，因 HUD 按 design-tokens 对齐 blur 12px（#coopbox 同步改）。检查语义不变（玻璃菜单存在性），业务断言未动。
- 本地测试环境：回归中途本地限流计数饱和（register:ip 达 40/时上限、couple-invite:ip 达 30/时上限，均为本地 D1 auth_attempts 计数行），清理该计数表 IP 行后全量重跑通过——等价于等待限流窗口过期，未动任何业务数据；life-ui 一次实时投递断言在 VM 负载抖动时失败，单独重跑全过（与 17.7/18.1 同类记录一致）。
- 分块缓存失效维度核查（G）：缓存键 = 地图 id | groundRev | 天气 | 季节 | 缩放档 S | 块坐标，覆盖 brief 要求的地图版本/地形 revision/季节/画质四维（画质经 groundScale 进入 S），另含天气维。
