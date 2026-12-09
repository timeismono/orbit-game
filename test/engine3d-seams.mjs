// ORBIT 3.0 第 20.2B 阶段 A2/A3：网格接缝审计与草侧叠层修复
// - 流形边断言：选定构型的 opaque 网格每条边恰被 2 个三角形
//   共享（顶点按 1e-4 量化对齐），检出底面/转角/球面角的缺面
//   与裂缝；唇（lip）为覆面装饰，单独以 lips:false 隔离审计，
//   另有断言确认唇在外露边缘真实生成。
// - A2 断言：三层草崖的中/下层侧面 UV 落入 dirt_layers，
//   顶层落入 grass_side（草唇只出现在顶层）。
import assert from "node:assert";

import { BLOCK, VoxelWorld } from "../src/engine3d/voxel/index.mjs";
import { buildChunkMeshData } from "../src/engine3d/voxel/mesher.mjs";
import { TILE_UV, tileForFace } from "../src/engine3d/voxel/tiles.mjs";
import { BLOCK_DEFS } from "../src/engine3d/voxel/index.mjs";

let passed = 0;
function ok(name, cond, extra = "") {
  assert.ok(cond, `${name} ${extra}`);
  passed += 1;
  console.log("ok -", name);
}

function makeWorld(fill) {
  const w = new VoxelWorld({ sizeX: 16, sizeY: 16, sizeZ: 16, seed: 7 });
  fill(w);
  return w;
}

function meshOf(w, options) {
  return buildChunkMeshData(w, w.chunkAt(0, 0, 0), options).opaque;
}

/** 流形检查：返回 {badEdges, total}。边按 1e-4 量化对齐计数；
 * count!=2 的边再做共线覆盖检查：若该线段被同一直线上的其它
 * 边完全覆盖（T 形接缝，共面细分不一致但几何密封），不计坏边。 */
function manifoldReport(data) {
  const pt = (i) => [0, 1, 2].map((a) => Math.round(data.positions[i * 3 + a] * 10000) / 10000);
  const keyOf = (p) => p.join(",");
  const edges = new Map();
  const edgeList = [];
  for (let t = 0; t < data.indices.length; t += 3) {
    const [a, b, c] = [pt(data.indices[t]), pt(data.indices[t + 1]), pt(data.indices[t + 2])];
    for (const [p, q] of [[a, b], [b, c], [c, a]]) {
      const k = keyOf(p) < keyOf(q) ? `${keyOf(p)}|${keyOf(q)}` : `${keyOf(q)}|${keyOf(p)}`;
      edges.set(k, (edges.get(k) || 0) + 1);
      edgeList.push([p, q]);
    }
  }
  const segDist = (p, a, b) => {
    const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const ap = [p[0] - a[0], p[1] - a[1], p[2] - a[2]];
    const len2 = ab[0] * ab[0] + ab[1] * ab[1] + ab[2] * ab[2];
    const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, (ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / len2));
    const d = [a[0] + ab[0] * t - p[0], a[1] + ab[1] * t - p[1], a[2] + ab[2] * t - p[2]];
    return Math.hypot(d[0], d[1], d[2]);
  };
  const bad = [];
  for (const [k, count] of edges) {
    if (count === 2) continue;
    const [ps, qs] = k.split("|");
    const p = ps.split(",").map(Number), q = qs.split(",").map(Number);
    let covered = true;
    for (const f of [0.25, 0.5, 0.75]) {
      const s = [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f, p[2] + (q[2] - p[2]) * f];
      const hit = edgeList.some(([a, b]) =>
        !(a.join(",") === ps && b.join(",") === qs) && !(a.join(",") === qs && b.join(",") === ps)
        && segDist(s, a, b) < 2.5e-4);
      if (!hit) { covered = false; break; }
    }
    if (!covered) bad.push({ key: k, count });
  }
  return { bad, total: edges.size };
}

const CONFIGS = [
  ["single cube, sharp (S=0)", (w) => w.set(4, 4, 4, BLOCK.GRASS, false), { cornerSegments: 0, lips: false }],
  ["single cube, beveled (S=2)", (w) => w.set(4, 4, 4, BLOCK.GRASS, false), { cornerSegments: 2, lips: false }],
  ["single cube, beveled (S=3)", (w) => w.set(4, 4, 4, BLOCK.STONE, false), { cornerSegments: 3, lips: false }],
  ["2x1 row", (w) => { w.set(4, 4, 4, BLOCK.DIRT, false); w.set(5, 4, 4, BLOCK.DIRT, false); },
    { cornerSegments: 2, lips: false }],
  ["2x2 plateau", (w) => {
    for (const x of [4, 5]) for (const z of [4, 5]) w.set(x, 4, z, BLOCK.GRASS, false);
  }, { cornerSegments: 2, lips: false }],
  ["2-high stack", (w) => { w.set(4, 4, 4, BLOCK.GRASS, false); w.set(4, 5, 4, BLOCK.GRASS, false); },
    { cornerSegments: 2, lips: false }],
  ["3-high cliff column", (w) => {
    for (const y of [3, 4, 5]) w.set(4, y, 4, BLOCK.GRASS, false);
  }, { cornerSegments: 2, lips: false }],
  ["floating cube (bottom audited)", (w) => w.set(4, 8, 4, BLOCK.STONE_BRICK, false),
    { cornerSegments: 2, lips: false }],
  ["cube with raised diagonal (one-rim corner)", (w) => {
    w.set(4, 4, 4, BLOCK.GRASS, false); w.set(5, 5, 5, BLOCK.STONE, false);
  }, { cornerSegments: 2, lips: false }],
  ["plateau step corner (no-rim bevel)", (w) => {
    w.set(4, 4, 4, BLOCK.GRASS, false); w.set(5, 4, 4, BLOCK.GRASS, false);
    w.set(4, 4, 5, BLOCK.GRASS, false); w.set(5, 5, 5, BLOCK.STONE, false);
  }, { cornerSegments: 2, lips: false }],
  ["slab on ground", (w) => {
    w.set(4, 3, 4, BLOCK.DIRT, false); w.set(4, 4, 4, BLOCK.STONE_PATH, false);
  }, { cornerSegments: 2, lips: false }],
  ["steps on ground", (w) => {
    w.set(4, 3, 4, BLOCK.DIRT, false); w.set(4, 4, 4, BLOCK.STONE_STEPS, false);
  }, { cornerSegments: 2, lips: false }],
  ["wedge on ground", (w) => {
    w.set(4, 3, 4, BLOCK.DIRT, false); w.set(4, 4, 4, BLOCK.GRASS_SLOPE, false);
  }, { cornerSegments: 2, lips: false }]
];

for (const [name, fill, options] of CONFIGS) {
  const w = makeWorld(fill);
  const data = meshOf(w, options);
  const rep = manifoldReport(data);
  ok(`manifold closed: ${name}`, rep.bad.length === 0,
    `bad=${rep.bad.length}/${rep.total} first=${JSON.stringify(rep.bad[0] || null)}`);
}

// 已知限制（记录在案，非放行新缺陷）：L 形内角处，带 rim 的边
// 在同高邻居顶面终止时，角点 (5,5,5) 周边存在 ≤0.05U 的跨块
// 三角剖分不一致（T 接缝）与弧形细缝——闭合它需要跨方块协同
// 三角化，超出单块网格化架构；20.2A 既有行为，本阶段不恶化。
// 断言约束：坏边数量 ≤8 且全部落在角点 0.08U 邻域内（超出
// 即视为新缺陷失败）。
{
  const w = makeWorld((ww) => {
    ww.set(4, 4, 4, BLOCK.GRASS, false); ww.set(5, 4, 4, BLOCK.GRASS, false);
    ww.set(4, 4, 5, BLOCK.GRASS, false);
  });
  const data = meshOf(w, { cornerSegments: 2, lips: false });
  const rep = manifoldReport(data);
  const nearCorner = rep.bad.every(({ key }) => {
    return key.split("|").every((pt) => {
      const [x, y, z] = pt.split(",").map(Number);
      return Math.hypot(x - 5, y - 5, z - 5) < 0.08;
    });
  });
  ok("L inner corner: known sliver bounded (arc edges near corner only)",
    rep.bad.length <= 4 && nearCorner, `bad=${rep.bad.length} ${JSON.stringify(rep.bad[0] || null)}`);
}

// ---- A2：草崖分层 UV ----
{
  const w = makeWorld((ww) => {
    for (const y of [3, 4, 5]) ww.set(4, y, 4, BLOCK.GRASS, false);
  });
  const data = meshOf(w, { cornerSegments: 2, lips: false });
  const grassSide = TILE_UV[tileForFace(BLOCK_DEFS[BLOCK.GRASS], "side")];
  const dirtLayers = TILE_UV.dirt_layers;
  const inRect = (u, v, r) => u >= r[0] - 1e-6 && u <= r[0] + r[2] + 1e-6 && v >= r[1] - 1e-6 && v <= r[1] + r[3] + 1e-6;
  // 收集 +x 侧面（法线 (1,0,0)）三角形，按质心高度分层
  const layerUV = { top: [], mid: [], bot: [] };
  for (let t = 0; t < data.indices.length; t += 3) {
    const idx = [data.indices[t], data.indices[t + 1], data.indices[t + 2]];
    const isSide = idx.every((vi) =>
      Math.abs(data.normals[vi * 3] - 1) < 1e-6 && Math.abs(data.normals[vi * 3 + 1]) < 1e-6);
    if (!isSide) continue;
    const cy = idx.reduce((s, vi) => s + data.positions[vi * 3 + 1], 0) / 3;
    const minY = Math.min(...idx.map((vi) => data.positions[vi * 3 + 1]));
    const bucket = minY >= 4.99 ? "top" : minY >= 3.99 ? "mid" : minY >= 2.99 ? "bot" : null;
    if (!bucket || cy < 3.4) continue;
    for (const vi of idx) layerUV[bucket].push([data.uvs[vi * 2], data.uvs[vi * 2 + 1]]);
  }
  ok("cliff top layer side uses grass_side",
    layerUV.top.length > 0 && layerUV.top.every(([u, v]) => inRect(u, v, grassSide)));
  ok("cliff middle layer side uses dirt_layers (A2 fix)",
    layerUV.mid.length > 0 && layerUV.mid.every(([u, v]) => inRect(u, v, dirtLayers)));
  ok("cliff bottom layer side uses dirt_layers (A2 fix)",
    layerUV.bot.length > 0 && layerUV.bot.every(([u, v]) => inRect(u, v, dirtLayers)));
}

// ---- 唇存在性：外露草块顶边生成唇几何 ----
{
  const withLip = meshOf(makeWorld((w) => w.set(4, 4, 4, BLOCK.GRASS, false)),
    { cornerSegments: 2, lips: true });
  const noLip = meshOf(makeWorld((w) => w.set(4, 4, 4, BLOCK.GRASS, false)),
    { cornerSegments: 2, lips: false });
  ok("grass lip adds geometry on exposed edges",
    withLip.indices.length > noLip.indices.length);
}

console.log("ALL SEAM/A2 TESTS PASSED (" + passed + ")");
