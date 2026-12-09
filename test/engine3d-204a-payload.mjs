// 20.4A 载荷与往返测量：/api/orbit3/world 的响应体大小与耗时、
// /api/orbit3/world/status、/api/orbit3/world/deltas，以及连续 5 次
// POST /api/orbit3/build 后的世界体积变化（D1 成本预算的依据）。
// 复现：ORBIT_TEST_BASE=http://127.0.0.1:8788 node test\engine3d-204a-payload.mjs
// 结果见 stage20.4a/PERFORMANCE-REPORT-204A.md。
import { ensureUser, bindCouple, sessionCookieValue } from "./support/orbit3-test-env.mjs";

const BASE = process.env.ORBIT_TEST_BASE || "http://127.0.0.1:8788";
const stamp = Date.now().toString(36);
const a1 = await ensureUser(BASE, "size1", stamp, "SizeA1");
const a2 = await ensureUser(BASE, "size2", stamp, "SizeA2");
await bindCouple(a1.client, a2.client);
const sid = sessionCookieValue(a1.client);
const headers = { cookie: `wm_sid=${sid}` };

async function timed(url) {
  const t0 = performance.now();
  const res = await fetch(`${BASE}${url}`, { headers });
  const buf = await res.arrayBuffer();
  return { status: res.status, bytes: buf.byteLength, ms: Math.round(performance.now() - t0), body: buf.byteLength < 300 ? await new TextDecoder().decode(buf) : undefined };
}

const out = {};
out.world = await timed("/api/orbit3/world");
out.worldStatus = await timed("/api/orbit3/world/status");
out.worldDeltas = await timed("/api/orbit3/world/deltas");

let ok = 0;
for (let i = 0; i < 5; i += 1) {
  const res = await fetch(`${BASE}/api/orbit3/build`, {
    method: "POST",
    headers: { ...headers, "content-type": "application/json" },
    body: JSON.stringify({
      protocol: "orbit3-world/v1",
      operationId: `probe-size-${stamp}-${i}`,
      commands: [
        {
          protocol: "orbit3-world/v1",
          operationId: `probe-size-c-${stamp}-${i}`,
          operationType: "placeBlock",
          target: { x: 20 + i, y: 12, z: 30 },
          blockId: 6,
          rotation: 0,
          expectedTargetVersion: null
        }
      ]
    })
  });
  const txt = await res.text();
  if (res.status === 200) ok += 1;
  else out[`err${i}`] = txt.slice(0, 200);
}
out.buildOk = `${ok}/5`;
out.worldAfter5 = await timed("/api/orbit3/world");

console.log(JSON.stringify(out, null, 1));
