# ORBIT 3.0 · 20.3B-02 端到端验收报告

- 时间：2026-12-09T07:26:53.884Z
- 目标：https://tiantianhuzhu.top
- 结果：**34 passed / 0 failed**

## 通过项
- ✅ B1 点击「拆除」进入拆除模式 — opMode=demolish
- ✅ B2 拆除模式下只有「拆除」高亮、工具栏「拆除」同步高亮 — {"build":false,"demolish":true,"interact":false,"place":false,"remove":true,"rotate":false,"tool":"remove","panelHidden":false,"hotbarSlot":true}
- ✅ B3 「拆除→交互→建造」后模式=build 且工具回落 place — {"mode":"build","tool":"place","buildEnabled":true,"blockId":6,"rot":0,"viewMode":"third"}
- ✅ B4 建造模式下只有「建造」高亮、工具栏「放置」高亮 — {"build":true,"demolish":false,"interact":false,"place":true,"remove":false,"rotate":false,"tool":"place","panelHidden":false,"hotbarSlot":true}
- ✅ B5 找到可放置目标格 — {"x":4,"y":5,"z":25}
- ✅ B6 「拆除→交互→建造→点方块」正常放置（无「不在拆除模式」错误） — id=6 err=null 命中={"x":4,"y":4,"z":25,"id":1}
- ✅ B7 模式切换过程中没有误放置（编辑数只 +1） — edits 0→1
- ✅ B8 连续 50 轮「建造→拆除→交互→面板」后状态一致、无残留 — []
- ✅ B9 50 轮模式切换期间没有误放置/误拆除 — edits 1→1
- ✅ B10 第三人称：合法长按拆除成功 — cell={"x":5,"y":6,"z":27} hit={"x":5,"y":6,"z":27,"id":4} err=null
- ✅ B11 第一人称：合法长按拆除成功 — cell={"x":5,"y":6,"z":27} hit={"x":5,"y":6,"z":27,"id":4} err=null
- ✅ B12 基岩不可破坏且给出原因 — {"ok":false,"code":"INDESTRUCTIBLE","reason":"基岩无法破坏"}
- ✅ B13 空气格拆除被拒绝且给出原因 — {"ok":false,"code":"EMPTY","reason":"该格没有方块"}
- ✅ B14 超距离拆除被拒绝且给出原因 — {"ok":false,"code":"OUT_OF_REACH","reason":"距离太远，走近一点再拆除"}
- ✅ B15 无 PCFSoftShadowMap 兼容性警告
- ✅ B16 667x375：HUD 元素互不重叠
- ✅ B17 667x375：文档高度 == 视口高度（不可滚动） — scroll 667x375 vs 667x375
- ✅ B18 667x375：HUD 元素中心未被其它元素遮挡（可点击）
- ✅ B16 844x390：HUD 元素互不重叠
- ✅ B17 844x390：文档高度 == 视口高度（不可滚动） — scroll 844x390 vs 844x390
- ✅ B18 844x390：HUD 元素中心未被其它元素遮挡（可点击）
- ✅ B16 932x430：HUD 元素互不重叠
- ✅ B17 932x430：文档高度 == 视口高度（不可滚动） — scroll 932x430 vs 932x430
- ✅ B18 932x430：HUD 元素中心未被其它元素遮挡（可点击）
- ✅ B16 1280x720：HUD 元素互不重叠
- ✅ B17 1280x720：文档高度 == 视口高度（不可滚动） — scroll 1280x720 vs 1280x720
- ✅ B18 1280x720：HUD 元素中心未被其它元素遮挡（可点击）
- ✅ B16 390x844-portrait：HUD 元素互不重叠
- ✅ B17 390x844-portrait：文档高度 == 视口高度（不可滚动） — scroll 390x844 vs 390x844
- ✅ B18 390x844-portrait：竖屏显示「请横屏游玩」引导遮罩（预期行为，跳过点击穿透校验）
- ✅ B19 移动端触屏点按可放置 — {"ok":true,"before":0,"after":6,"cell":{"x":4,"y":5,"z":25}}
- ✅ B20 移动端触屏长按可拆除 — {"ok":true,"after":0,"cell":{"x":5,"y":6,"z":27},"probe":{"x":5,"y":6,"z":27,"id":4,"def":{"id":"sand","name":"沙地","solid":true,"opaque":true,"liquid":false,"editable":true,"colors":{"top":14930587,"side":14272142,"bottom":13351039},"tiles":{"top":"sand","side":"sand_layers","bottom":"sand"},"shape":"cube","lip":null}}}
- ✅ B21 移动端拖动转镜头不误放置/不残留拆除 — {"edits0":2,"edits1":2,"active":false}
- ✅ B22 全程无 console.error / pageerror

## 失败项
（无）

## 备注
- B6 放置目标格 {"x":4,"y":5,"z":25} → id=6
- B8/B9 50 轮模式切换：状态异常 0 次，编辑数 1→1
- B10/B11 长按拆除：第三人称 OK，第一人称 OK
- 667x375: scroll 667x375 / 视口 667x375，重叠 0 处，遮挡 0 处
- 844x390: scroll 844x390 / 视口 844x390，重叠 0 处，遮挡 0 处
- 932x430: scroll 932x430 / 视口 932x430，重叠 0 处，遮挡 0 处
- 1280x720: scroll 1280x720 / 视口 1280x720，重叠 0 处，遮挡 0 处
- 390x844-portrait: scroll 390x844 / 视口 390x844，重叠 0 处，遮挡 0 处
- 控制台错误 0 条；警告 0 条
