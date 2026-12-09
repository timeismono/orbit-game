// ORBIT 20.3B-02：three.js PCFSoftShadowMap 兼容性警告 —— 浏览器端证据脚本
// ------------------------------------------------------------
// 目的：用真实浏览器（WebGL2）验证
//   1) 渲染器用 PCFShadowMap 时，three 不再打印
//      "WebGLShadowMap: PCFSoftShadowMap has been removed. Using PCFShadowMap instead."；
//   2) 同一个页面里若改回 PCFSoftShadowMap，该警告**确实会出现**
//      （证明检测手段有效，不是「压根没渲染」造成的假阴性）。
//
// 运行：node test\tools\three-shadow-warning-check.mjs
// 依赖：Playwright（用绝对路径 import），浏览器用本机 Edge/Chrome。
// 说明：本脚本只读仓库源码（不改任何文件），自带静态服务器，
//       不依赖 wrangler dev，也不写 src/engine3d/dist/（共享构建产物）。
import assert from "node:assert";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..", "..");

// Playwright：优先用项目约定路径，其次尝试本机解析
const PLAYWRIGHT_URLS = [
  "file:///d:/ai/grok/winter-qa/node_modules/playwright/index.js",
  "playwright"
];
const BROWSER_PATHS = [
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe"
];

async function loadPlaywright() {
  for (const url of PLAYWRIGHT_URLS) {
    try {
      const mod = await import(url);
      const pw = mod.default || mod;
      if (pw && pw.chromium) return pw;
    } catch (e) { /* 试下一个 */ }
  }
  return null;
}

// ------------------------------------------------------------
// 静态服务器 + 证据页
// ------------------------------------------------------------
const PAGE = `<!doctype html>
<html><head><meta charset="utf-8"><title>three shadow warning check</title>
<script type="importmap">
{"imports":{"three":"/src/engine3d/vendor/three/three.module.js"}}
</script></head>
<body><canvas id="c" width="256" height="256"></canvas><pre id="result">PENDING</pre>
<script type="module">
import * as THREE from "three";
import { GameRenderer } from "/src/engine3d/rendering/index.mjs";

const warnings = [];
const origWarn = console.warn.bind(console);
console.warn = (...args) => { warnings.push(args.map((a) => (typeof a === "string" ? a : String(a))).join(" ")); origWarn(...args); };
const origError = console.error.bind(console);
const errors = [];
console.error = (...args) => { errors.push(args.map((a) => (typeof a === "string" ? a : String(a))).join(" ")); origError(...args); };

const out = { ok: false, step: "start" };
try {
  const canvas = document.getElementById("c");
  const r = new GameRenderer(canvas, { quality: "medium" });
  out.step = "renderer-created";
  out.shadowMapEnabled = r.renderer.shadowMap.enabled;
  out.shadowMapType = r.renderer.shadowMap.type;
  out.PCFShadowMap = THREE.PCFShadowMap;
  out.PCFSoftShadowMap = THREE.PCFSoftShadowMap;
  out.threeRevision = THREE.REVISION;
  out.outputColorSpace = r.renderer.outputColorSpace;
  out.toneMapping = r.renderer.toneMapping;

  const cam = new THREE.PerspectiveCamera(70, 1, 0.1, 300);
  cam.position.set(8, 12, 8);
  cam.lookAt(0, 0, 0);
  r.render(cam);
  out.step = "rendered-with-current-type";
  out.warningsAfterFixedRender = warnings.slice();

  // 再加载真实地形图集（1024²）并渲染一帧：把纹理尺寸/纹理单元/颜色空间
  // 这类只在有纹理时才会出现的警告路径也走一遍
  try {
    out.materialStatus = await r.prepare();
    r.render(cam);
    out.warningsAfterAtlasRender = warnings.slice();
  } catch (e) {
    out.atlasError = (e && e.message) ? e.message : String(e);
  }

  // 反证：改回 PCFSoftShadowMap 再渲染一帧 -> three 必须打印那条警告
  warnings.length = 0;
  r.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  r.render(cam);
  out.step = "rendered-with-legacy-type";
  out.warningsAfterLegacyRender = warnings.slice();

  out.errors = errors.slice();
  out.ok = true;
} catch (e) {
  out.error = (e && e.message) ? e.message : String(e);
  out.errors = errors.slice();
}
document.getElementById("result").textContent = JSON.stringify(out, null, 2);
</script></body></html>`;

const MIME = {
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg"
};

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const url = new URL(req.url, "http://127.0.0.1");
      if (url.pathname === "/__three-shadow-check.html") {
        res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
        res.end(PAGE);
        return;
      }
      // 与 Worker 路由一致：/world/terrain/* -> 仓库内的地形图集目录
      if (url.pathname.startsWith("/world/terrain/")) {
        const name = path.basename(url.pathname);
        const file = path.join(ROOT, "src/engine3d/assets/terrain-v2/atlas", name);
        fs.readFile(file, (err, data) => {
          if (err) { res.writeHead(404); res.end("not found"); return; }
          res.writeHead(200, { "content-type": MIME[path.extname(file).toLowerCase()] || "application/octet-stream" });
          res.end(data);
        });
        return;
      }
      const rel = decodeURIComponent(url.pathname).replace(/^\/+/, "");
      const file = path.resolve(ROOT, rel);
      if (!file.startsWith(ROOT)) { res.writeHead(403); res.end("forbidden"); return; }
      fs.readFile(file, (err, data) => {
        if (err) { res.writeHead(404); res.end("not found"); return; }
        res.writeHead(200, { "content-type": MIME[path.extname(file).toLowerCase()] || "application/octet-stream" });
        res.end(data);
      });
    });
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}

// ------------------------------------------------------------
// 主流程
// ------------------------------------------------------------
const pw = await loadPlaywright();
if (!pw) {
  console.error("SKIP: 未找到 Playwright（试过 " + PLAYWRIGHT_URLS.join(", ") + "）");
  process.exit(0);
}
const executablePath = BROWSER_PATHS.find((p) => fs.existsSync(p));
const server = await startServer();
const port = server.address().port;
const url = `http://127.0.0.1:${port}/__three-shadow-check.html`;
console.log("[check] 证据页:", url);

let browser = null;
let result = null;
try {
  browser = await pw.chromium.launch({
    executablePath,
    args: ["--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader"]
  });
  const page = await browser.newPage();
  const consoleLines = [];
  page.on("console", (msg) => consoleLines.push(`${msg.type()}: ${msg.text()}`));
  page.on("pageerror", (err) => consoleLines.push(`pageerror: ${err.message}`));
  await page.goto(url, { waitUntil: "load" });
  await page.waitForFunction(() => {
    const el = document.getElementById("result");
    return el && el.textContent && el.textContent !== "PENDING";
  }, null, { timeout: 30000 });
  result = JSON.parse(await page.textContent("#result"));
} catch (e) {
  console.error("[check] 运行失败:", e.message);
} finally {
  if (browser) await browser.close();
  server.close();
}

if (!result) { console.error("[check] 没有拿到页面结果"); process.exit(1); }
console.log("[check] 页面结果:\n" + JSON.stringify(result, null, 2));

const WARN = "PCFSoftShadowMap has been removed";
let failed = 0;
function check(name, cond, extra) {
  if (cond) { console.log("ok -", name); return; }
  failed += 1;
  console.log("FAIL -", name, extra === undefined ? "" : extra);
}

check("页面执行无异常", result.ok === true, result.error || "");
check("阴影已启用", result.shadowMapEnabled === true);
check("shadowMap.type === PCFShadowMap", result.shadowMapType === result.PCFShadowMap, result.shadowMapType);
check("three 仍导出已废弃的 PCFSoftShadowMap（说明常量本身还在）",
  typeof result.PCFSoftShadowMap === "number" && result.PCFSoftShadowMap !== result.PCFShadowMap);
const fixed = result.warningsAfterFixedRender || [];
check("使用 PCFShadowMap 渲染后没有 PCFSoftShadowMap 警告",
  !fixed.some((w) => w.includes(WARN)), JSON.stringify(fixed));
const atlas = result.warningsAfterAtlasRender || [];
check("加载地形图集并再渲染一帧后仍无 three 警告",
  atlas.length === 0, JSON.stringify(atlas));
console.log("[check] 图集材质状态:", result.materialStatus || "(未加载)");
const legacy = result.warningsAfterLegacyRender || [];
check("反证：改回 PCFSoftShadowMap 后警告确实出现（检测手段有效）",
  legacy.some((w) => w.includes(WARN)), JSON.stringify(legacy));
const others = fixed.filter((w) => !w.includes(WARN));
console.log("[check] 其它 three 警告:", others.length ? JSON.stringify(others) : "（无）");

if (failed) { console.error(`\n${failed} 项检查失败`); process.exit(1); }
console.log("\nALL THREE SHADOW WARNING CHECKS PASSED");
