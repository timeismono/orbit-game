# Vendored Three.js（自托管，禁止改用 CDN）

- 来源：npm 包 `three@0.187.0`（官方发布 tarball），2026-12-07  vendoring。
- 许可证：MIT（见 `three/LICENSE`）。
- 收录文件（与 npm 包内路径一致，未改动内容）：
  - `three/three.module.js` ← `build/three.module.js`
  - `three/three.core.js` ← `build/three.core.js`（r187 起 module 构建拆分，three.module.js 相对引用它，必须同目录共存）
  - `three/addons/loaders/GLTFLoader.js` ← `examples/jsm/loaders/GLTFLoader.js`
  - `three/addons/utils/BufferGeometryUtils.js`、`three/addons/utils/SkeletonUtils.js`
  - `three/addons/controls/OrbitControls.js`
  - `three/addons/exporters/GLTFExporter.js`
- 引用方式：引擎源码一律 `import ... from "three"` 与
  `three/addons/...`，由 `tools/build-engine.mjs` 在打包时解析到本目录
  （esbuild alias/plugins），源码中不写相对 vendor 路径。
- 升级方式：整体替换为新版本 tarball 的对应文件、更新本文件的版本号，
  并全量回归（stage 测试 + 业务回归）后再提交。禁止只换单个文件。
