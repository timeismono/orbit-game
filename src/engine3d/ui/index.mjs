// ============================================================
// ORBIT 3.0 · engine3d/ui
// 职责：响应式游戏界面：HUD、抽屉与占位页。20.0 阶段仅提供 /world 开发占位页（本模块唯一真实实现）。
// 依赖方向：engine、rendering、camera。
// 阶段：第 20.0 骨架——只有接口签名与职责边界，不含实现；
// 调用任意接口都会抛 NOT_IMPLEMENTED，禁止以假数据冒充功能。
// ============================================================
import { notImplemented} from "../not-implemented.mjs";

export const MODULE = Object.freeze({
name: "ui",
stage: "20.0-skeleton",
dependsOn: Object.freeze(["engine", "rendering", "camera"])
});

/** HUD 槽位（正式 HUD 在后续阶段实现；20.0 只有占位页）。 */
export const HUD_SLOTS = Object.freeze(["status", "actions", "drawer"]);

/**
* /world 的开发占位页。
* 要求：明确标注开发中、无任何伪造功能或假按钮、提供返回真实页面的链接。
* @returns {string} 完整 HTML 文档
*/
export function renderWorldPlaceholder() {
return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>ORBIT 3.0 · 开发中</title>
<style>
body { margin:0; font-family: system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif;
background:#101812; color:#e9f2e4; display:flex; min-height:100dvh; align-items:center; justify-content:center;}
main { max-width:32rem; padding:2rem 1.5rem; text-align:center;}
h1 { font-size:1.5rem; margin:0 0 0.75rem;}
p { line-height:1.7; color:#b9c9ae; margin:0.5rem 0;}
nav { margin-top:1.5rem; display:flex; gap:1rem; justify-content:center;}
a { color:#a7d08a;}
</style>
</head>
<body>
<main>
<h1>ORBIT 3.0 正在开发中</h1>
<p>小世界正在从 2.5D 升级为实时 3D 体素世界，新的世界还没有开放进入。</p>
<p>你们的账号、情侣关系与生活记录（相册、日记、情书、纪念日、共同愿望）都完好保留，不受影响。旧世界存档已只读归档。</p>
<nav><a href="/">回到首页</a><a href="/couple">我们的空间</a></nav>
</main>
</body>
</html>`;
}

/**
* 挂载正式游戏 HUD（后续阶段）。
* @param {object} root DOM 根节点
*/
export function mountGameUI(root) {
return notImplemented("ui", "mountGameUI");
}
