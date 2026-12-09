// ============================================================
// ORBIT 3.0 · 引擎打包脚本
// 用法：node tools/build-engine.mjs [--watch]
// 作用：把 src/engine3d/client/*-main.mjs 入口与全部引擎模块、
// 自托管的 Three.js（src/engine3d/vendor/three）打包为两个站点自有
// 脚本，输出到 src/engine3d/dist/，由 Worker 以 Text 模块下发：
//   dist/game.js    <- /world 游戏（client/game-main.mjs）
//   dist/inspect.js <- /world/inspect GLB 检验工具（client/inspect-main.mjs）
// Three.js 版本锁定见 src/engine3d/vendor/VERSION.md（0.187.0）。
// esbuild 解析顺序：tools/engine-build/node_modules → 工作区 wrangler4 副本。
// ============================================================
import { createRequire } from "node:module";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);

function loadEsbuild() {
  const candidates = [
    join(root, "tools/engine-build/node_modules/esbuild"),
    join(process.env.HOME || "", "workspace/tools/wrangler4/node_modules/esbuild")
  ];
  for (const candidate of candidates) {
    if (existsSync(join(candidate, "package.json"))) return require(candidate);
  }
  throw new Error("找不到 esbuild：请先在 tools/engine-build 下执行 npm install");
}

const esbuild = loadEsbuild();
const vendorThree = join(root, "src/engine3d/vendor/three/three.module.js");
const vendorAddons = join(root, "src/engine3d/vendor/three/addons");

// 把 "three" 与 "three/addons/*" 解析到 vendored 文件。
const threePlugin = {
  name: "orbit-vendored-three",
  setup(build) {
    build.onResolve({ filter: /^three$/ }, () => ({ path: vendorThree }));
    build.onResolve({ filter: /^three\/addons\// }, (args) => ({
      path: join(vendorAddons, args.path.slice("three/addons/".length))
    }));
  }
};

const watch = process.argv.includes("--watch");
const options = {
  entryPoints: [
    join(root, "src/engine3d/client/game-main.mjs"),
    join(root, "src/engine3d/client/inspect-main.mjs")
  ],
  outdir: join(root, "src/engine3d/dist"),
  entryNames: "[name]",
  outExtension: { ".js": ".js" },
  bundle: true,
  format: "iife",
  platform: "browser",
  target: ["es2020"],
  minify: true,
  sourcemap: false,
  legalComments: "none",
  plugins: [threePlugin],
  logLevel: "info"
};

// 入口文件名 game-main/inspect-main -> 产物改名在下方处理：esbuild 以入口
// basename 命名，因此入口文件直接命名为 game.mjs / inspect.mjs（见 client/）。
options.entryPoints = [
  join(root, "src/engine3d/client/game.mjs"),
  join(root, "src/engine3d/client/inspect.mjs")
];

if (watch) {
  const ctx = await esbuild.context(options);
  await ctx.watch();
  console.log("[orbit3d] watching…");
} else {
  const result = await esbuild.build(options);
  if (result.errors.length) process.exit(1);
  console.log("[orbit3d] build ok -> src/engine3d/dist/");
}
