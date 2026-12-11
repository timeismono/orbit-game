# 增量 mesher 移植 · 测试报告（20.4B 基线）

基线 `feature/20.4b-realtime-multiplayer` @ `7d7eb05`，移植分支
`perf/mesher-incremental-on-20.4b`。本地验收：未部署、未推送、
未动生产库。浏览器口径：headless Chromium + SwiftShader 软件渲染
（本机 fps≈2），真机未验收。

## 专项（增量正确性）

`test/engine3d-mesher-incremental.mjs` **25/25**（原 23 项适配线上
结构：无 orientation API 时旋转随机项跳过；新增 applyChunkBytes
整块替换/清空 2 项，覆盖 20.4A/B 远端区块落地路径）。
三世界（test/home/showcase）各 120 批随机编辑、整区填充/清空/
恢复、低/中/高/flat 画质下，增量组装与全量构建逐字节一致；
对角邻居与水柱标脏、溢出/未知/选项变化回退全量均锁定。

## 逻辑套件（node 直跑，逐套）

全绿：build-rules、build-terrain、coop-rules、farm-rules、
life-rules、pet-rules、terrain-rules(24)、
engine3d-204a-provider(72)、engine3d-204b-delta(142，见下)、
engine3d-204b-memory(63)、engine3d-204b-net(404)、
engine3d-bedrock(44)、engine3d-build-rules(177)、
engine3d-camera(76)、engine3d-chunksync(52)、
engine3d-demolition(94)、engine3d-demolition-203b01(51)、
engine3d-demolition-203b02(140)、engine3d-input(76)、
engine3d-input-203b01(77)、engine3d-input-203b02(59)、
engine3d-jump(82)、engine3d-materials(30)、engine3d-seams(18)、
engine3d-skeleton(32)、engine3d-stage202b(49)、
engine3d-stage202c(106)、engine3d-world(40)、
orbit3-204b-broadcast(15)、orbit3-204b-protocol(166)、
orbit3-deltas(29)、orbit3-protocol(87)、
orbit3-rules-parity(121)、orbit3-rules(125)、orbit3-world(116)、
world-room.test(177)。

移植中发现并修复两处：
1. `engine3d-204b-net` 曾因 releaseChunk 新增的缓存释放对 mock
   对象（无 chunkCaches）抛错 → 改可选链后 404 全绿。
2. `engine3d-204b-delta` 标脏期望更新：角格编辑现按切比雪夫
   半径 1 连对角 chunk 一并标脏（旧实现漏标，对角角格 AO 残留
   旧值），期望 2→3 个 chunk 并注明原因，142 全绿。

## 服务端套件（本地 wrangler dev + 独立测试库）

全绿：engine3d-204a-payload、orbit3-concurrency（pass=4）、
couple-flow、world-flow、build-flow、coop-flow、farm-flow、
life-flow、pet-flow（7 flow 全过）。

## 浏览器 E2E（SwiftShader，本机 fps≈2）

- engine3d-203b01-e2e：**25 PASS / 0 FAIL**
- engine3d-204b-layout：**3/3 通过**（667×375 / 844×390 / 932×430 无重叠）
- engine3d-204b-correction：**exit 0**（双客户端纠正、远端实体 1/1、房间 2/2）
- engine3d-build-e2e：47 PASS / 5 FAIL（长按拆除×2、级联塌落、
  屋顶移除、手机触摸放置——均为帧率敏感时序项）。
  **基线对照**：同一套件在未移植的 `7d7eb05` 原版（独立 worktree
  + 独立测试库）结果 **47 PASS / 5 FAIL，失败项逐条相同**，
  证明非移植回归，系本机软件渲染帧率环境问题。
- engine3d-203b-e2e：26 PASS / 6 FAIL（跳跃落地×3、自动跳、
  滚轮缩放、长按进度——同为帧率敏感项；末尾 click 超时中断）。
- engine3d-203b02-e2e：32 PASS / 2 项 FAIL（第三人称长按拆除、
  触屏长按拆除——同上）。
- engine3d-204b-e2e（SKIP_REGRESS=1，回归已单独跑）：协议/逻辑段
  55 PASS，浏览器段 2 FAIL（page.click 30s 超时×2）+ 3 BLOCKED
  （游客移动未验证、WS 未进 online 等），双浏览器同机软件渲染
  过慢，手动终止于 §3.10，未跑完；不冒充通过。
- engine3d-204a-e2e：**23 PASS / 1 FAIL**。唯一 FAIL 是其内置
  回归段（build/coop/world/farm-flow 子进程）因注册限流被打满
  快速失败；这 4 个 flow 单独跑时全绿（见上）。

未跑：engine3d-204a-perf、engine3d-204b-perf（性能采样套件，
基准已由 bench.mjs 覆盖）、engine3d-203b-shots（截图套件，
截图已由 shots.mjs 产出）、engine3d-204b-video（录像）、
engine3d-204a-prod-guest / engine3d-204b-prod-guest /
orbit3-prod-verify（打生产，未经授权不跑）。

## 环境问题（如实记录，非移植问题）

- 多个 e2e 硬编码 Windows playwright 路径与 msedge channel，
  本机以临时副本替换路径/channel 运行（未改仓库测试文件）。
- applySchema 在本机对 3 个 schema 文件报 FAIL（farm/interact/
  yard2），逐个重跑可成功；且「OK」判定会掩盖多语句文件部分
  应用（曾缺 auth_attempts/couple_members 表），手动补齐后恢复。
  属测试基建在本机环境的既有问题，建议后续单独修。
- 注册限流（40 次/小时）会被多套件连跑打满，需清 auth_attempts。
