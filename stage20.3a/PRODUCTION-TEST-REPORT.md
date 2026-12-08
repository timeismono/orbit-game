# ORBIT 20.3A 自由建造 · Playwright 端到端验收报告

> 本次为 **rev3** 部署后的生产验收：Worker 版本 `8c05f110-4622-433a-852b-0f8002f4c21f`
> （2026-12-08 21:53 CST），用户自制男孩/女孩模型（资产版本 2.1.0，48,166 / 48,366 面，
> 17 骨 5 片段）已在生产生效；上传包由 42,263 KiB 降到 **17,384.21 KiB（gzip 12,537.18 KiB）**。
> 用例中的实体快照显示 `assetVersion: "2.1.0"`、`animMode: "clips"`、
> `placeholder: false`、`fallback: false`，即生产跑的就是用户这组模型且骨骼动画正常。
> 回滚目标：`ad90ece8-b391-48b2-a574-a1fccf5befb3`（20.3A hotfix3）。

- 开始：2026-12-08T13:56:10.607Z
- 结束：2026-12-08T13:57:16.582Z
- 目标：https://tiantianhuzhu.top
- 浏览器：Microsoft Edge（channel=msedge，headless=true），WebGL 走 SwiftShader 软件渲染
- 结果：**48 通过 / 0 失败**

## 性能采样（软件渲染口径，真机待用户验收）

- 建造前：`{"fps":8,"frameMs":88.2,"drawCalls":11,"triangles":125948,"geometries":11,"textures":19,"chunks":4,"heapMB":15.9}`
- 建造后：`{"fps":127,"frameMs":1.2,"drawCalls":17,"triangles":46589,"geometries":25,"textures":58,"chunks":4,"heapMB":44.5}`
- 手机横屏：`{"fps":115,"frameMs":1.1,"drawCalls":11,"triangles":76831,"geometries":17,"textures":46,"chunks":4,"heapMB":28.4}`

## 失败项

（无）
