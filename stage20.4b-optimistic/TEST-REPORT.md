# 乐观放置+乐观拆除 · 测试报告

基线 `6bba393`（已部署生产 cb97f6c6），分支
`perf/mesher-incremental-on-20.4b`，提交 optimistic-1..4。
本地验收：未部署、未推送、未改服务端代码、未动生产库。
浏览器口径：headless Chromium + SwiftShader 软件渲染
（本机 fps≈2–3），真机未验收。

## 专项单测

`test/engine3d-optimistic.mjs` **84/84**：乐观落地即时性
（300ms 注入延迟下同步落地 5.9ms 首测含 JIT、确认 ≈306ms）、
确认对账不重复/版本只 bump 一次、拒绝条件回滚（对方真值不被
覆盖）、拆除级联整串恢复、预测链（同格放→拆→放预测 0/1/2）、
中间被拒后 rebase 预测修正与失效处理、自有回声先到不重复+
游标推进+跳号补齐、撤销栈语义（待确认不入栈）、拆除会话提前
建立后 complete 一次成功且 NOT_READY 重试=0（模拟服务端时钟）、
晚建立兜底重试留痕、误触 cancel（含在途建立）、限流 429 回滚、
异格并行（服务端最大并发 3）、连点叠放、holdMsTouch=120 且
拆除耗时不变、游客模式不回退。

## 延迟模拟 E2E（真实服务端 + 真实情侣世界）

`stage20.4b-optimistic/e2e-latency.mjs` **13/13**
（`e2e-report.json`）：本地 wrangler dev + 独立测试库，注册
情侣进入服务端权威世界，Playwright route 给
`/api/orbit3/build` 注入 1200ms 延迟、demolition/complete
注入 5000ms 延迟。

- 点按→乐观落地 **5.2ms**（同步，含按下反馈预热后；首测未
  预热 317ms 系 AudioContext 首次创建阻塞，已改为异步创建
  防首点丢失），延迟窗口内方块已上屏且 pending=1，确认后
  状态一致、pending 清零。
- 冲突（route 注入 409 TARGET_CONFLICT）：石砖乐观落地后
  回滚消失，toast「对方刚改了这里，这次放置已撤销」。
- 拆除：pointerdown 提前建立会话（deduped=1，服务端只建
  一次），进度满瞬间乐观拆除（complete 未回时 pending=1），
  确认完成，`notReadyRetries=0`。start→complete 间隔
  14.3s 系 SwiftShader 帧率下进度 dt 钳制所致，非会话问题。
- 截图 6 张：01 乐观放置待确认上屏 / 02 确认后 /
  03 冲突回滚+toast / 04 拆除进度/碎屑 / 05 乐观拆除待确认 /
  06 手机横屏 844×390 建造 UI。注：03 的 hudToast 在截图
  时刻已过期（DOM 断言确认文案与 show 类），回滚 toast 已
  延长至 4s、闪红 1.6s。

## 全量回归

- 逻辑套件 36 套全绿（改造前基线 35 套全绿 + 新增 optimistic
  84；各套计数与基线一致，input-203b01 阈值期望按批准的
  120ms 更新后 77/77）。
- 服务端套件（本地 dev + 独立测试库）：couple/world/build/
  coop/farm/life/pet 7 flow 全过（farm 需 ORBIT_STATE_DIR
  指向测试库）、engine3d-204a-payload exit 0、
  orbit3-concurrency pass=4。
- 浏览器 E2E：engine3d-203b01-e2e **25/25**（与基线一致）、
  engine3d-204b-layout 3/3、engine3d-204b-correction exit 0
  （双客户端 online、远端实体 1/1、房间 2/2）。
- engine3d-build-e2e **47 PASS / 5 FAIL**，与移植阶段基线
  （47/5）失败项逐条相同（长按拆除×2、级联塌落、屋顶移除、
  手机触摸放置，均为帧率敏感时序项）。首轮曾多出「真实点击
  放置」失败，定位为按下反馈首次创建 AudioContext 阻塞主线程
  撑过点按时长，已修复（异步创建）并复测回到 47/5。

未跑：204a/204b perf、204b-e2e 全量（双浏览器软件渲染过慢，
基线亦未跑完）、prod-guest/prod-verify（打生产，未授权）。

## dist

`node tools/build-engine.mjs` 重建并提交（game.js 1006.1kb）。
