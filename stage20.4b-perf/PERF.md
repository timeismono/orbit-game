# 增量 mesher 移植 · 基准对比（20.4B 基线）

- 基线：`feature/20.4b-realtime-multiplayer` @ `7d7eb05`（生产 29781bfd 对应源码）
- 移植：cherry-pick 本地线 `39072b4`（逐格几何缓存增量重建）到
  `perf/mesher-incremental-on-20.4b`
- 脚本：`stage20.4b-perf/bench.mjs`（移植自本地线 stage20.3c-perf/bench.mjs，
  适配：线上 voxel 层无 orientation API，`setOrientation` 调用加可选链；
  前后同脚本同场景）。计时口径：只计脏区块网格重建，不含 world.set
  逻辑与 GPU 上传。Node 中位数，rounds=3，本机（共享 CPU）口径，
  真机帧率以用户验收为准。
- 原始数据：`bench-before-20.4b.json` / `bench-after-20.4b.json`
- 正确性：bench 内置 verify（增量组装 vs 全量构建）两世界均 byte-identical。

| 场景 | 移植前中位数 | 移植后中位数 | 倍率 |
|---|---|---|---|
| 单格放置 place-single | 16.04ms | 0.65ms | ~25× |
| 单格拆除 remove-single | 16.08ms | 0.60ms | ~27× |
| 草块唇边 place/remove-grass-lip | 16.05 / 15.29ms | 0.64 / 0.68ms | ~24× |
| 原型件放置 place-prototype | 15.85ms | 0.67ms | ~24× |
| 原型旋转 rotate-prototype | 15.96ms | 15.28ms | 见注 |
| 跨 chunk 放置/拆除 | 32.09 / 32.50ms | 0.73 / 0.61ms | ~44× |
| chunk 角点 place-chunk-corner | 48.64ms | 1.65ms | ~29× |
| 清空整区 243 格 clear-zone-243 | 12.36ms | 2.34ms | ~5.3× |
| 整区恢复 243 格 restore-zone-243 | 15.51ms | 3.86ms | ~4.0× |
| 家园单格 home-place/remove-single | 11.09 / 10.92ms | 0.38 / 0.30ms | ~32× |
| 全量单 chunk（初始加载口径） | 12.81ms | 13.38ms | 不变（预期） |
| 全量 4 chunk | 62.21ms | 58.94ms | 不变（预期） |

注：rotate-prototype 在 20.4B 基线上无 orientation 语义，脚本靠手动
标脏触发重建、无变更格记录，走「变更未知 → 全量重建」回退路径，
故与移植前同量级；这是回退路径的预期行为，不是回归。线上原型旋转
若经 world.set 落地（换方块 id），则走增量路径（place-prototype 行）。

剩余成本（与本地线一致，未在本阶段处理）：组装整表拷贝 +
BufferGeometry 整表 GPU 上传（约 0.4MB/次，未计入上表）；
常驻逐格切片约 0.4MB/chunk；全量构建约 13ms/chunk（初始加载/
画质切换一次性）。
