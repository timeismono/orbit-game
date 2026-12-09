// 第 20.1 阶段测试夹具：手工组装一个标准 GLB（红方块机器人）。
// 用途：验证 GLB 导入管线、检验工具报告、资产注册表替换流程。
// 这是代码生成的几何体测试夹具（placeholder 级），不是美术资产：
// 0.8×1.4×0.8 方块，原点在脚底中心，正前方 +Z，带一个名为
// "walk" 的旋转动画片段（绕 Y 轴往返摆动）。
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));

// 立方体 24 顶点（每面 4 点）+ 法线 + 索引，尺寸 0.8(x) × 1.4(y) × 0.8(z)，y 从 0 到 1.4
const hx = 0.4, hy = 1.4, hz = 0.4;
const faces = [
  { n: [0, 0, 1], v: [[-hx, 0, hz], [hx, 0, hz], [-hx, hy, hz], [hx, hy, hz]] },       // +z 前
  { n: [0, 0, -1], v: [[hx, 0, -hz], [-hx, 0, -hz], [hx, hy, -hz], [-hx, hy, -hz]] }, // -z 后
  { n: [1, 0, 0], v: [[hx, 0, hz], [hx, 0, -hz], [hx, hy, hz], [hx, hy, -hz]] },      // +x
  { n: [-1, 0, 0], v: [[-hx, 0, -hz], [-hx, 0, hz], [-hx, hy, -hz], [-hx, hy, hz]] }, // -x
  { n: [0, 1, 0], v: [[-hx, hy, hz], [hx, hy, hz], [-hx, hy, -hz], [hx, hy, -hz]] },  // +y 顶
  { n: [0, -1, 0], v: [[-hx, 0, -hz], [hx, 0, -hz], [-hx, 0, hz], [hx, 0, hz]] }      // -y 底
];
const positions = [], normals = [], indices = [];
faces.forEach((f, fi) => {
  for (const v of f.v) { positions.push(...v); normals.push(...f.n); }
  const b = fi * 4;
  indices.push(b, b + 1, b + 2, b + 2, b + 1, b + 3);
});

const posBuf = new Float32Array(positions);
const norBuf = new Float32Array(normals);
const idxBuf = new Uint16Array(indices);
const timeBuf = new Float32Array([0, 0.5, 1]);
// 绕 Y 摆动：0° -> +25° -> 0°（四元数 xyzw）
const s = Math.sin(0.218), c = Math.cos(0.218);
const quatBuf = new Float32Array([0, 0, 0, 1, 0, s, 0, c, 0, 0, 0, 1]);

const chunks = [];
let offset = 0;
function push(buf, type) {
  const b = Buffer.from(buf.buffer, buf.byteOffset, buf.byteLength);
  chunks.push(b);
  const view = { buffer: 0, byteOffset: offset, byteLength: b.byteLength };
  offset += b.byteLength;
  if (offset % 4) { const pad = 4 - (offset % 4); chunks.push(Buffer.alloc(pad)); offset += pad; }
  return view;
}
const vPos = push(posBuf); const vNor = push(norBuf); const vIdx = push(idxBuf);
const vTime = push(timeBuf); const vQuat = push(quatBuf);
const bin = Buffer.concat(chunks);

const gltf = {
  asset: { version: "2.0", generator: "orbit-stage20.1-fixture" },
  scene: 0,
  scenes: [{ nodes: [0] }],
  nodes: [{ name: "TestBot", mesh: 0 }],
  meshes: [{ name: "TestBotMesh", primitives: [{ attributes: { POSITION: 0, NORMAL: 1 }, indices: 2, material: 0 }] }],
  materials: [{ name: "TestRed", pbrMetallicRoughness: { baseColorFactor: [0.9, 0.15, 0.15, 1], metallicFactor: 0, roughnessFactor: 0.9 } }],
  animations: [{
    name: "walk",
    channels: [{ sampler: 0, target: { node: 0, path: "rotation" } }],
    samplers: [{ input: 3, output: 4, interpolation: "LINEAR" }]
  }],
  accessors: [
    { bufferView: 0, componentType: 5126, count: 24, type: "VEC3", min: [-hx, 0, -hz], max: [hx, hy, hz] },
    { bufferView: 1, componentType: 5126, count: 24, type: "VEC3" },
    { bufferView: 2, componentType: 5123, count: 36, type: "SCALAR" },
    { bufferView: 3, componentType: 5126, count: 3, type: "SCALAR", min: [0], max: [1] },
    { bufferView: 4, componentType: 5126, count: 3, type: "VEC4" }
  ],
  bufferViews: [vPos, vNor, vIdx, vTime, vQuat].map((v) => ({ ...v, target: undefined })),
  buffers: [{ byteLength: bin.byteLength }]
};
// bufferViews 不应带 target:undefined 的键（JSON 序列化会自动丢弃 undefined）
const jsonBuf = Buffer.from(JSON.stringify(gltf), "utf8");
const jsonPad = (4 - (jsonBuf.byteLength % 4)) % 4;
const header = Buffer.alloc(12);
header.writeUInt32LE(0x46546c67, 0); // glTF
header.writeUInt32LE(2, 4);
header.writeUInt32LE(12 + 8 + jsonBuf.byteLength + jsonPad + 8 + bin.byteLength, 8);
const jsonHeader = Buffer.alloc(8);
jsonHeader.writeUInt32LE(jsonBuf.byteLength + jsonPad, 0);
jsonHeader.writeUInt32LE(0x4e4f534a, 4); // JSON
const binHeader = Buffer.alloc(8);
binHeader.writeUInt32LE(bin.byteLength, 0);
binHeader.writeUInt32LE(0x004e4942, 4); // BIN\0
const glb = Buffer.concat([header, jsonHeader, jsonBuf, Buffer.alloc(jsonPad, 0x20), binHeader, bin]);
const out = join(here, "fixtures", "test-bot.glb");
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, glb);
console.log("fixture written:", out, glb.byteLength, "bytes");
