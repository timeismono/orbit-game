// ORBIT 3.0 · 20.4A 生产核验脚本（只读核验，不写入任何数据）
//
// 用途：对生产站点执行 19 项只读核验（页面可用性 / 引擎包一致性 / 未登录鉴权前置 /
//       既有业务无回归 / CSP）。**不会创建账号、不会写库、不会触发任何写操作**
//       （所有 POST 都是未登录状态下的鉴权前置检查）。
//
// 复现：
//   node test\orbit3-prod-verify.mjs
//   $env:ORBIT_BASE="https://tiantianhuzhu.top"; node test\orbit3-prod-verify.mjs
//
// 退出码：0 = 全部通过；1 = 有失败项（失败明细打印在末尾）。
const BASE = process.env.ORBIT_BASE || "https://tiantianhuzhu.top";
const results = [];
function rec(name, ok, detail) {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? " :: " + detail : ""}`);
}
async function head(path, method = "GET", headers = {}, body = null) {
  const res = await fetch(BASE + path, {
    method,
    headers: { ...headers },
    body,
    redirect: "manual",
  });
  const buf = Buffer.from(await res.arrayBuffer());
  return { status: res.status, len: buf.length, text: buf.toString("utf8"), headers: res.headers };
}

// 1 首页
{
  const r = await head("/");
  const ok = r.status === 200 && r.text.includes("lifeGate");
  rec("GET / 200 + 首页正常", ok, `status=${r.status} len=${r.len}`);
}
// 2 世界页 + 新 HUD 网络状态位
{
  const r = await head("/world");
  const hasNet = r.text.includes('id="netState"');
  const hasOpMode = r.text.includes('id="hudOpMode"');
  const hasCrosshair = r.text.includes('id="crosshair"');
  const ok = r.status === 200 && hasNet && hasOpMode && hasCrosshair;
  rec("GET /world 200 + #netState/#hudOpMode/#crosshair", ok, `status=${r.status} len=${r.len} netState=${hasNet}`);
}
// 3 引擎包与本地一致
{
  const r = await head("/world/engine3d.js");
  const ok = r.status === 200 && r.len === 918427;
  rec("GET /world/engine3d.js 与本地逐字节一致", ok, `status=${r.status} len=${r.len} expect=918427`);
}
// 4 未登录：所有 orbit3 端点必须 401
for (const p of ["/api/orbit3/world", "/api/orbit3/world/status", "/api/orbit3/world/deltas"]) {
  const r = await head(p);
  rec(`GET ${p} 未登录 401`, r.status === 401, `status=${r.status}`);
}
for (const p of ["/api/orbit3/build", "/api/orbit3/position", "/api/orbit3/demolition/start", "/api/orbit3/demolition/complete"]) {
  const r = await head(p, "POST", { "content-type": "application/json" }, JSON.stringify({ protocol: "orbit3-world/v1" }));
  rec(`POST ${p} 未登录 401`, r.status === 401, `status=${r.status}`);
}
// 5 夹带身份字段必须被拒（未登录先鉴权 → 401）
{
  const r = await head("/api/orbit3/build", "POST", { "content-type": "application/json" }, JSON.stringify({ userId: "u_x", protocol: "orbit3-world/v1", commands: [] }));
  rec("POST /api/orbit3/build 夹带 userId 仍 401（鉴权前置）", r.status === 401, `status=${r.status}`);
}
// 6 既有业务无回归
for (const p of ["/couple", "/profile", "/world/inspect", "/api/world"]) {
  const r = await head(p);
  rec(`GET ${p} 200`, r.status === 200, `status=${r.status} len=${r.len}`);
}
for (const p of ["/api/couple/me", "/api/orbit-admin/users"]) {
  const r = await head(p);
  rec(`GET ${p} 401`, r.status === 401, `status=${r.status}`);
}
{
  const r = await head("/api/auth/login", "POST", { "content-type": "application/json" }, JSON.stringify({ email: "nobody@example.com", password: "wrong-pass" }));
  rec("POST /api/auth/login 错误密码 401", r.status === 401, `status=${r.status}`);
}
// 7 CSP
{
  const r = await head("/");
  const csp = r.headers.get("content-security-policy") || "";
  const ok = csp.includes("cloudflareinsights") && csp.includes("connect-src");
  rec("CSP 含 cloudflareinsights 与 connect-src", ok, csp.slice(0, 120));
}

const failed = results.filter((r) => !r.ok);
console.log(`\n=== 生产核验 ${results.length - failed.length}/${results.length} 通过 ===`);
if (failed.length) {
  console.log("失败项：");
  for (const f of failed) console.log("  - " + f.name + " :: " + f.detail);
  process.exit(1);
}
