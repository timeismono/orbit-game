// ============================================================
// ORBIT 3.0 · voxel/mesher —— 区块网格化（纯数据，不依赖 three）
// 对一个区块生成合并后的顶点数组：逐方块逐面做隐藏面剔除
// （相邻方块不透明时剔除该面），输出 positions/normals/colors/
// indices，由 rendering 层包装为 BufferGeometry。
// 不透明与透明（水）分两个通道输出：water 通道单独成网格、
// 半透明渲染。每个区块最多 2 个 Mesh，禁止逐方块建 Mesh。
// ============================================================
import { BLOCK, blockDef, isOpaque } from "./blocks.mjs";
import { CHUNK_SIZE, getBlock } from "./index.mjs";

// 面定义：法线、四个角（逆时针，从外侧看）、取色面。
// 角坐标为方块内相对偏移（0/1），按 three 的右手系、Y 上。
// 角点绕序与索引 (0,1,2 / 2,1,3) 配套，从外侧看为逆时针（three.js
// 官方体素几何教程同款布局，已验证法线方向与绕序一致）。
const FACES = [
  { // +x 右
    dir: [1, 0, 0], shade: 0.82, pick: "side",
    corners: [[1, 1, 1], [1, 0, 1], [1, 1, 0], [1, 0, 0]]
  },
  { // -x 左
    dir: [-1, 0, 0], shade: 0.82, pick: "side",
    corners: [[0, 1, 0], [0, 0, 0], [0, 1, 1], [0, 0, 1]]
  },
  { // +y 顶
    dir: [0, 1, 0], shade: 1.0, pick: "top",
    corners: [[0, 1, 1], [1, 1, 1], [0, 1, 0], [1, 1, 0]]
  },
  { // -y 底
    dir: [0, -1, 0], shade: 0.55, pick: "bottom",
    corners: [[1, 0, 1], [0, 0, 1], [1, 0, 0], [0, 0, 0]]
  },
  { // +z 前
    dir: [0, 0, 1], shade: 0.7, pick: "side",
    corners: [[0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]]
  },
  { // -z 后
    dir: [0, 0, -1], shade: 0.7, pick: "side",
    corners: [[1, 0, 0], [0, 0, 0], [1, 1, 0], [0, 1, 0]]
  }
];

function hexToRgb(hex) {
  return [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
}

function faceColor(def, face, wy) {
  const colors = def.colors;
  let hex;
  if (face.pick === "top") hex = colors.top;
  else if (face.pick === "bottom") hex = colors.bottom;
  else {
    // 草方块侧面带一条草皮沿（sideTop 色），其余用 side 色；
    // 用角点 y 近似：角点在方块顶部时用 sideTop。
    hex = colors.side;
  }
  const [r, g, b] = hexToRgb(hex);
  const s = face.shade;
  return [r * s, g * s, b * s];
}

/**
 * 生成区块网格数据。
 * @param {object} world VoxelWorld（跨区块查邻居）
 * @param {object} chunk 目标区块
 * @returns {{opaque: MeshData, water: MeshData}} MeshData =
 *   { positions: Float32Array, normals: Float32Array,
 *     colors: Float32Array, indices: Uint32Array }
 */
export function buildChunkMeshData(world, chunk) {
  const out = {
    opaque: { positions: [], normals: [], colors: [], indices: [] },
    water: { positions: [], normals: [], colors: [], indices: [] }
  };
  const ox = chunk.coord.x * CHUNK_SIZE;
  const oy = chunk.coord.y * CHUNK_SIZE;
  const oz = chunk.coord.z * CHUNK_SIZE;

  for (let y = 0; y < CHUNK_SIZE; y += 1) {
    for (let z = 0; z < CHUNK_SIZE; z += 1) {
      for (let x = 0; x < CHUNK_SIZE; x += 1) {
        const id = getBlock(chunk, x, y, z);
        if (id === BLOCK.AIR) continue;
        const def = blockDef(id);
        const wx = ox + x, wy = oy + y, wz = oz + z;
        const channel = def.liquid ? out.water : out.opaque;
        for (const face of FACES) {
          const nx = wx + face.dir[0], ny = wy + face.dir[1], nz = wz + face.dir[2];
          const neighbor = world.get(nx, ny, nz);
          // 剔除规则：邻居不透明 -> 剔除；同类液体相邻 -> 剔除；
          // 液体与实体相邻时，液体面保留（水面/水侧可见），实体面
          // 在邻居为液体时也保留（河床可见）。
          if (isOpaque(neighbor)) continue;
          if (def.liquid && neighbor === id) continue;
          if (!def.liquid && isOpaque(id) && neighbor === id) continue;
          const base = channel.positions.length / 3;
          const [r, g, b] = faceColor(def, face, wy);
          // 草侧面草沿：侧面上沿两角染 sideTop 色，形成草皮线。
          for (let ci = 0; ci < 4; ci += 1) {
            const c = face.corners[ci];
            channel.positions.push(wx + c[0], wy + c[1], wz + c[2]);
            channel.normals.push(face.dir[0], face.dir[1], face.dir[2]);
            let cr = r, cg = g, cb = b;
            if (def.id === "grass" && face.pick === "side" && c[1] === 1 && def.colors.sideTop) {
              const [tr, tg, tb] = hexToRgb(def.colors.sideTop);
              const s = face.shade;
              cr = tr * s; cg = tg * s; cb = tb * s;
            }
            channel.colors.push(cr, cg, cb);
          }
          channel.indices.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
        }
      }
    }
  }
  for (const channel of [out.opaque, out.water]) {
    channel.positions = new Float32Array(channel.positions);
    channel.normals = new Float32Array(channel.normals);
    channel.colors = new Float32Array(channel.colors);
    channel.indices = new Uint32Array(channel.indices);
  }
  return out;
}
