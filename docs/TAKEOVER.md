# 项目接管记录

写于 2026-12-07（北京时间），由 Muse 在用户正式移交后完成。这是第十七阶段之后的第一份状态文档；基线仍是 HANDOFF.md 记录的 2026-12-07 08:05 生产版本。

## 源码路径

- 交接文档记录的正式源码目录在用户本机：`C:\Users\曹天赐\.marvis\workspace\conv_42461520a1ef45d885f699d6b4c27ba2\output\orbit-auth`。该目录在用户的 Windows 电脑上，**当前开发环境（云端 Linux）无法访问**，用户的电脑也没有与 Muse 配对。
- 因此按移交指令从交接包 `20261207.zip` 恢复出独立开发目录，作为当前开发路径：

  `~/workspace/orbit-game/`（即 /home/hatch/workspace/orbit-game）

- 该目录已建 git 检查点：初始提交 `d226b0f`「接管检查点：交接包基线 + 第十七阶段 2.5D 原型 + 接管文档」。后续所有改动在此目录进行、按阶段提交；**不同步回用户本机目录、不部署生产**，交付时打包给用户在其本机源码目录合并或整体替换（合并前必须先比对用户本机是否有更新的工作成果）。

## 环境验证（2026-12-07 本机执行）

- Node v24.22.1；Wrangler 4（~/workspace/tools/wrangler4）。
- 本地 D1 按 HANDOFF 依赖顺序初始化成功：local-base → couple → world → world_map → world_move → world_build → world_farm → world_pet → world_coop → world_interact → world_life → admin_logs，状态目录 /tmp/orbit-state（本机等价物，替代 C:\Temp\orbit-state）。
- `wrangler dev --port 8787 --var LOCAL_AUTH:1` 启动成功：`GET /world` 200，`GET /api/world` 返回 `state: guest`（与生产抽查标准一致）。LOCAL_AUTH 只出现在本地启动参数里，wrangler.toml 未动。
- 纯规则测试 9/9 通过：map-engine、build-rules、farm-rules、pet-rules、coop-rules、life-rules、interact、ambience、stage17-iso，全部 ALL PASSED。
- 接口流程测试 6/7 通过：couple-flow、world-flow、build-flow、pet-flow、coop-flow、life-flow 全部 ALL PASSED。
- 未跑通的两项都是**测试脚本写死了用户本机 Windows 环境**，不是游戏代码问题：
  1. `test/farm-flow.mjs`：setup 里用 `npx wrangler@4 d1 execute ... --persist-to C:\\Temp\\orbit-state` 重置数据，本机路径不存在/状态目录不一致。farm 的规则测试与 UI 逻辑已由 farm-rules 通过覆盖；接口层待在本机路径适配后再补跑。
  2. `test/accept-probe.mjs` 与全部 `*-ui.mjs`、`live-two.mjs`、`visual-ui.mjs`：写死 `file:///d:/ai/grok/winter-qa/node_modules/playwright` + 本机 Edge，本机无此环境，未执行。后续在本机装 Playwright + Chromium 后可跑（测试代码需把浏览器路径改为环境变量，列入待办）。

## 已有问题与待开发事项（接管时点）

沿用 DEVELOPMENT_STATUS 的遗留清单，重点如下：

1. 画面仍是程序绘制的临时矢量形象（placeholder），人物无正式帧——第十七阶段处理中：2.5D 渲染适配层 `src/render-iso.mjs` 与最小场景已完成并通过测试（见 docs/STAGE17_RENDER_PLAN.md），待正式集成进 map-engine。
2. 木桥等"高架通行"需要数据层支持：桥面格覆盖通行 + 高度曲线 + 深度加权，原型已在 stage17 预览验证，集成时落到地图数据（world_map_objects 的 art/interact 扩展）与引擎绘制。
3. 共同钓鱼、共同烹饪只有邀请接口，无可玩过程。
4. 小事清单 12 条（目标 100 条自动完成）；定时信件无后台任务。
5. 地图模板上的路灯、长椅状态刷新不保存（新放下的家具会保存）。
6. 花园住宅 200 星尘，现阶段玩家星尘不足以扩建；双人别苑、专属庄园未开放。
7. 测试脚本的本机路径写死问题（见上），建议改为环境变量 ORBIT_TEST_BROWSER / ORBIT_STATE_DIR。

## 下一阶段实施方案（第十八阶段建议案，待用户指令）

1. **渲染集成**：render-iso 内联进 map-engine.mjs（遵守"引擎按文本下发、不能新增浏览器 import"约束）；draw 主循环切换等距投影；paintObject 的 image 通道扩展：同源路径、底部中心锚点、z 高度、按格缩放。
2. **资源下发**：精选资产图（先建造目录 8 件 + 地图模板主要物体 + 角色/猫帧）降采样 WebP 后按 pet-atlas 先例加进 wrangler Data 规则，index.js 增加 /world/assets/ 下发路由（不扩大现有路由范围之外的新顶级路由）。
3. **数据补丁**：建造目录与地图模板的 art_json 从 placeholder 改为 image（新 SQL 文件，只 UPDATE art_json 字段，本地先行，生产执行等用户单独授权并先备份）。
4. **桥与高度**：地图物体增加 deck/高度语义，寻路网格叠加桥面格（逻辑层只加一层覆盖，不改 findPath 本体）。
5. **回归**：全部规则+流程测试重跑，UI 测试在本机补齐浏览器环境后跑；visual-ui 的原文锚点与 id 不动。
6. **交付**：打包 + 变更说明给用户，用户在其本机合并并决定是否部署；部署命令仍为其本机 `npx wrangler@4 deploy`，部署前先 d1 export 备份。
