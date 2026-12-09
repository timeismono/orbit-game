// GLB 结构检查：顶点/三角面/骨骼/动画/材质/贴图/包围盒
import { readFileSync } from "node:fs";

function parseGlb(path) {
  const buf = readFileSync(path);
  const magic = buf.readUInt32LE(0);
  const version = buf.readUInt32LE(4);
  let off = 12;
  let json = null, bin = null;
  while (off < buf.length) {
    const len = buf.readUInt32LE(off);
    const type = buf.readUInt32LE(off + 4);
    const data = buf.subarray(off + 8, off + 8 + len);
    if (type === 0x4E4F534A) json = JSON.parse(data.toString("utf8"));
    else if (type === 0x004E4942) bin = data;
    off += 8 + len;
  }
  return { buf, json, bin, magic: magic.toString(16), version };
}

function countTris(json) {
  let tris = 0, verts = 0;
  const seen = new Set();
  for (const m of json.meshes || []) {
    for (const p of m.primitives) {
      const idx = p.indices !== undefined ? json.accessors[p.indices] : null;
      const n = idx ? idx.count : (json.accessors[p.attributes.POSITION]?.count || 0);
      tris += Math.floor(n / 3);
      const pos = json.accessors[p.attributes.POSITION];
      if (pos && !seen.has(p.attributes.POSITION)) { seen.add(p.attributes.POSITION); verts += pos.count; }
    }
  }
  return { tris, verts };
}

function bounds(json, bin) {
  let min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const m of json.meshes || []) {
    for (const p of m.primitives) {
      const acc = json.accessors[p.attributes.POSITION];
      if (!acc.min || !acc.max) continue;
      for (let i = 0; i < 3; i++) { min[i] = Math.min(min[i], acc.min[i]); max[i] = Math.max(max[i], acc.max[i]); }
    }
  }
  return { min, max, size: [max[0]-min[0], max[1]-min[1], max[2]-min[2]] };
}

for (const p of process.argv.slice(2)) {
  console.log("=".repeat(70));
  console.log(p);
  const { json, magic } = parseGlb(p);
  const { tris, verts } = countTris(json);
  const b = bounds(json);
  console.log(`  assets        : ${(json.assets || {}).generator || "?"} | ${(json.assets || {}).copyright || ""}`);
  console.log(`  meshes/prims  : ${(json.meshes||[]).length} / ${(json.meshes||[]).reduce((a,m)=>a+m.primitives.length,0)}`);
  console.log(`  vertices      : ${verts.toLocaleString()}   triangles: ${tris.toLocaleString()}`);
  console.log(`  bounds min/max: ${b.min.map(n=>n.toFixed(3)).join(", ")}  |  ${b.max.map(n=>n.toFixed(3)).join(", ")}`);
  console.log(`  bounds size   : ${b.size.map(n=>n.toFixed(3)).join(" x ")}`);
  console.log(`  skins         : ${(json.skins||[]).length}  joints: ${(json.skins||[]).map(s=>s.joints.length).join(",")}`);
  console.log(`  animations    : ${(json.animations||[]).length} -> ${(json.animations||[]).map(a=>a.name).join(", ")}`);
  console.log(`  materials     : ${(json.materials||[]).length} -> ${(json.materials||[]).map(m=>m.name||"?").join(", ")}`);
  console.log(`  textures      : ${(json.textures||[]).length}  images: ${(json.images||[]).map(i=>`${i.mimeType||"?"}:${i.uri||("bufferView"+i.bufferView)}`).join(", ")}`);
  const attrs = new Set();
  for (const m of json.meshes||[]) for (const pr of m.primitives) Object.keys(pr.attributes).forEach(a=>attrs.add(a));
  console.log(`  attributes    : ${[...attrs].join(", ")}`);
  const mats = new Set();
  for (const m of json.meshes||[]) for (const pr of m.primitives) if (pr.material !== undefined) mats.add(pr.material);
  console.log(`  matIndex used : ${[...mats].join(", ")}`);
  for (const [i, m] of (json.materials||[]).entries()) {
    const t = m.pbrMetallicRoughness?.baseColorTexture?.index;
    console.log(`    mat[${i}] ${m.name||""} baseColorTex=${t===undefined?"none":"tex"+t} doubleSided=${!!m.doubleSided} alphaMode=${m.alphaMode||"OPAQUE"}`);
  }
}
