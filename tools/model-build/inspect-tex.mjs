// 读取 GLB 内嵌贴图（bufferView 图片）的尺寸与字节数
import { readFileSync } from "node:fs";

function parseGlb(path) {
  const buf = readFileSync(path);
  let off = 12, json = null, bin = null;
  while (off < buf.length) {
    const len = buf.readUInt32LE(off), type = buf.readUInt32LE(off + 4);
    const data = buf.subarray(off + 8, off + 8 + len);
    if (type === 0x4E4F534A) json = JSON.parse(data.toString("utf8"));
    else if (type === 0x004E4942) bin = data;
    off += 8 + len;
  }
  return { json, bin };
}

function jpegSize(b) {
  let i = 2;
  while (i < b.length) {
    if (b[i] !== 0xFF) { i++; continue; }
    const m = b[i + 1];
    if (m >= 0xC0 && m <= 0xCF && m !== 0xC4 && m !== 0xC8 && m !== 0xCC) {
      return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) };
    }
    i += 2 + b.readUInt16BE(i + 2);
  }
  return null;
}

for (const p of process.argv.slice(2)) {
  const { json, bin } = parseGlb(p);
  console.log("=".repeat(60));
  console.log(p, "文件", readFileSync(p).length, "B");
  for (const [i, img] of (json.images || []).entries()) {
    const bv = json.bufferViews[img.bufferView];
    const bytes = bin.subarray(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength);
    const sz = jpegSize(bytes);
    console.log(`  img[${i}] ${img.mimeType} ${bytes.length} B  ${sz ? `${sz.w}x${sz.h}` : "?"}`);
  }
  for (const [i, m] of (json.materials || []).entries()) {
    const pbr = m.pbrMetallicRoughness || {};
    const pick = (o) => o && o.index !== undefined ? `tex${o.index}` : "-";
    console.log(`  mat[${i}] base=${pick(pbr.baseColorTexture)} normal=${pick(m.normalTexture)} rough=${pick(pbr.metallicRoughnessTexture)}`);
  }
}
