# ORBIT 20.3B-01 拆除系统专项修复 —— 端到端验收报告

- 目标地址：https://tiantianhuzhu.top
- 重复拆除次数：100
- 通过：25　失败：0

## 通过项
- ✅ A1 进入拆除模式 — opMode=demolish
- ✅ A2 100 次合法拆除全部成功 — ok=100/100 失败样本=[]
- ✅ A3 每一次拆除后该格恢复为空气（无幽灵方块） — ghost=0
- ✅ A4 拆除完成后无拆除框残留 — residue=0
- ✅ A5 同一格重复拆除被拒绝（防重复提交） — code=EMPTY
- ✅ A6 基岩始终不可破坏 — code=INDESTRUCTIBLE id 15→15
- ✅ A7 超距离拆除被拒绝且给出原因 — code=OUT_OF_REACH
- ✅ A8 空气格拆除被拒绝 — code=EMPTY
- ✅ A9 多层结构：顶层（屋顶）可拆 — {"ok":true,"code":"OK","removed":true,"before":2,"after":0}
- ✅ A10 多层结构：中层（墙面）可拆 — {"ok":true,"code":"OK","removed":true,"before":2,"after":0}
- ✅ A11 多层结构：底层（贴地）可拆（自上而下拆） — {"ok":true,"code":"OK","removed":true,"before":2,"after":0}
- ✅ A11b 悬空方块（侧面依附、底面悬空）可拆 — {"ok":true,"code":"OK","removed":true,"before":2,"after":0}
- ✅ A11c 从下方观察的方块（桥梁横板）可拆 — {"ok":true,"code":"OK","removed":true,"before":2,"after":0}
- ✅ A12 连续拆除（拆完立刻拆下一块） — {"ok":true,"a":{"ok":true,"code":"OK","removed":true,"before":6,"after":0},"b":{"ok":true,"code":"OK","removed":true,"before":6,"after":0}}
- ✅ A13 第一人称下拆除正常 — {"viewMode":"first","ok":true,"code":"OK"}
- ✅ A14 长按中轻微移动不取消拆除 — {"active":true,"progress":0.32213333333333377}
- ✅ A15 长按中轻微移动仍能完成拆除 — 完成=true world.get=0
- ✅ A16 快速转镜头取消长按且不误拆 — world.get=6 active=false reason=completed
- ✅ A17 刷新后拆除结果正确保存（该格仍为空） — world.get=0
- ✅ A18 生产默认无拆除调试面板（未带 ?debug=1） — 存在=false
- ✅ A19 开发模式（?debug=1）提供拆除调试面板 — 存在=true
- ✅ B1 移动端长按中轻微移动不取消拆除 — {"active":true,"progress":0.32773333333333354}
- ✅ B2 移动端长按完成后方块被拆除 — 完成=true world.get=0
- ✅ B3 移动端拖动转镜头不误拆方块 — world.get=6
- ✅ C1 全程无 console.error / pageerror

## 失败项
- （无）

## 分组摘要
- A 组（桌面端第三人称）：100/100 次成功拆除，ghost=0，residue=0，重复提交=EMPTY

## 控制台错误
- （无）