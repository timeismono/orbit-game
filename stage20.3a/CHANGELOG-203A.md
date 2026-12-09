# ORBIT 3.0 · 第 20.3A 阶段 · 改动清单

基线：`orbit-3.0` @ `948d52c`（20.2C-4）
工作副本：`D:\ai\orbit-game-20.3a`
比对方式：与 `D:\ai\orbit-game-3.0` 逐文件 MD5 全量比对（排除 `.wrangler/`、`node_modules/`）
结论：**新增 13 个文件、修改 7 个文件、删除 0 个文件**（既有角色、材质、地形、资产全部保留）

---

## 一、新增文件

| 文件 | 作用 |
| --- | --- |
| `src/engine3d/building/protocol.mjs` | 标准化命令协议：opId 幂等、版本乐观锁、合法性校验、编解码、FNV-1a 摘要 |
| `src/engine3d/building/rules.mjs` | 领域规则：白名单、支撑判定、放置/拆除、级联塌落、角色占用检测 |
| `src/engine3d/building/session.mjs` | 建造会话：revision / ledger / undo / redo / 统计 / 远端命令入口 |
| `src/engine3d/building/picker.mjs` | 忽略集合版 DDA 射线拾取（支持连续涂抹） |
| `src/engine3d/building/preview.mjs` | 幽灵预览 + 建造网格（唯一 three 依赖文件） |
| `test/engine3d-build-rules.mjs` | Node 单元测试 **55 项**（`ALL ENGINE3D BUILD RULES TESTS PASSED (55)`） |
| `test/engine3d-build-e2e.mjs` | Playwright 真实输入端到端验收 **47 项** |
| `test/support/fetch-retry.cjs` | `--require` 预加载：对 ECONNRESET/ECONNREFUSED/EPIPE/UND_ERR_SOCKET 退避重试（本地 workerd 关 keep-alive 导致） |
| `stage20.3a/ARCHITECTURE-203A.md` | 架构说明（本文档集） |
| `stage20.3a/CHANGELOG-203A.md` | 改动清单（本文档） |
| `stage20.3a/PERF-203A.md` | 性能报告 |
| `stage20.3a/ISSUES-203A.md` | 未解决问题与后续建议 |
| `stage20.3a/TEST-REPORT.md` + 截图 | e2e 自动生成：`20.3a-house.png` / `20.3a-final.png` / `20.3a-mobile-landscape.png` |

## 二、修改文件

| 文件 | 改动要点 |
| --- | --- |
| `src/engine3d/building/index.mjs` | 由"全抛 `NOT_IMPLEMENTED` 的骨架"改为聚合入口，导出 protocol/rules/session；`MODULE.stage = "20.3a-free-build"`；**不导出 preview**（避免 Node/Worker 侧引入 three） |
| `src/engine3d/engine/index.mjs` | 接入建造：建造模式/工具/方块/旋转/撤销重做/连续涂抹/预览更新/手势开始结束；`handleTap` 在建造模式下改走 `handleBuildAction`；主循环每帧 `refreshDirtyChunks` 并累计 `chunkRebuilds`；存档节流 600ms；`resetWorld` 重绑 session 并清空撤销栈；`buildSnapshot()` 增建造字段；`ENGINE_EVENTS` 增 `build` / `build-mode` |
| `src/engine3d/client/input.mjs` | 建造手势分流：命中方块 → paint（连续涂抹、不转镜头）；未命中 → orbit；双指优先缩放；单击落地一次 |
| `src/engine3d/client/game.mjs` | 快捷栏可点选方块 + 选中态；`btnBuild` 切换建造模式；`#buildPanel` 六个按钮接线；移除压住操作键的 `hb-note` 文字节点 |
| `src/engine3d/ui/index.mjs` | 新增 `#buildPanel` / `#buildHint` / `.slot.on` 样式；`btnBuild` 去掉"未开放"标记；响应式断点 1100px / 470px / 700px；落落页说明更新为"自由建造（第 20.3A 阶段…）已在本机开放，资源经济与双人联网尚未开放" |
| `test/engine3d-skeleton.mjs` | **结构断言等值更新**（逐条记录见第五节）：`STILL_SKELETON` 去掉 building；新增 `ADVANCED_203A`（engine=20.3A / building=20.3a-free-build）；building 断言改为"真实实现且源码不含 NOT_IMPLEMENTED"；新增 multiplayer 仍抛 `NOT_IMPLEMENTED`；ui 断言改为"诚实标注未开放功能（联网/资源经济）+ 暴露 20.3A 建造控件" |
| `src/engine3d/dist/game.js` | 重新打包：763,833 B → **793,390 B**（+29,557 B，含建造系统） |

## 三、未触碰（保持原样）

- `src/assets3d/` 全部 GLB（char-boy / char-girl / pet-cat 的 V1/V2 + LOD）
- `src/engine3d/assets/terrain-v2/` 地形图集与材质定义
- `src/engine3d/character/`、`pet.mjs`、`camera/`、`rendering/`、`voxel/`、`physics/`、`navigation/`、`persistence/`
- `src/world.js` / `src/room.js` / `src/index.js`（Worker 路由、2.5D 遗留 API）
- `db/*.sql`、`wrangler.toml`、部署相关配置

## 四、测试资产变更说明

`test/engine3d-skeleton.mjs` 的修改属于**结构断言等值更新**，业务断言一条未削弱：

| 原断言 | 新断言 | 理由 |
| --- | --- | --- |
| 「高级模块声明 stage 20.2C」 | 「20.3A 模块声明各自建造阶段」（engine=20.3A、building=20.3a-free-build） | 阶段号推进，等值更新 |
| 「building 仍抛 NOT_IMPLEMENTED」 | 「building 是真实实现：导出 BuildSession / BUILD_TOOL.PLACE / createBuildCommand，源码不含 NOT_IMPLEMENTED」 | 能力从骨架变成实现，断言方向反转 |
| 「UI 诚实标注建造未开放」 | 「UI 诚实标注未开放功能（联网/资源经济）+ 暴露 20.3A 建造控件（btnBuild/buildPanel/btnToolPlace/btnUndo）」 | 文案随能力变化，仍要求"诚实标注" |
| —— | 新增：「multiplayer.joinSession 仍抛 NOT_IMPLEMENTED」 | 明确联网仍未开放 |

## 五、可运行命令

```powershell
# 单元测试（Node，无浏览器）
cd D:\ai\orbit-game-20.3a
node test\engine3d-build-rules.mjs      # ALL ENGINE3D BUILD RULES TESTS PASSED (55)
node test\engine3d-skeleton.mjs          # ALL ENGINE3D MODULE TESTS PASSED (31)
node test\engine3d-world.mjs             # ALL ENGINE3D WORLD TESTS PASSED (37)
node test\engine3d-materials.mjs         # 30
node test\engine3d-seams.mjs             # 18
node test\engine3d-stage202b.mjs         # 49
node test\engine3d-stage202c.mjs         # 99

# 本地服务 + 端到端验收
wrangler dev --port 8787 --ip 127.0.0.1 --persist-to C:\Temp\orbit-state --var LOCAL_AUTH:1
node test\engine3d-build-e2e.mjs         # === 20.3A BUILD E2E: 47 passed / 0 failed ===

# 业务回归（14 套，需本地服务）
node --require .\test\support\fetch-retry.cjs test\build-flow.mjs   # 等 14 套全部 0 fail
```

## 六、离线构建说明

仓库 `tools/engine-build/` 只带 `package.json` + `package-lock.json`，不带 `node_modules`。
本机无 npm registry 通路，因此直接复用全局 wrangler 自带的 esbuild：

```powershell
Copy-Item -Recurse "C:\Users\曹天赐\AppData\Roaming\npm\node_modules\wrangler\node_modules\esbuild" `
          "D:\ai\orbit-game-20.3a\tools\engine-build\node_modules\esbuild"
Copy-Item -Recurse "C:\Users\曹天赐\AppData\Roaming\npm\node_modules\wrangler\node_modules\@esbuild" `
          "D:\ai\orbit-game-20.3a\tools\engine-build\node_modules\@esbuild"
cd D:\ai\orbit-game-20.3a
node tools\build-engine.mjs              # → src/engine3d/dist/game.js（IIFE/minify/es2020）
```

> esbuild 会把体积报告写到 stderr，属于正常输出，不是错误。
