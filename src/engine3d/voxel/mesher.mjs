// ============================================================
// ORBIT 3.0 · voxel/mesher —— 区块网格化（纯数据，不依赖 three）
// 20.2A 重构：V2 软陶材质 + 圆润地形轮廓。
//
// 输出 channels：opaque / water，各含 positions/normals/colors/
// uvs/indices，由 rendering 层包装为 BufferGeometry。每个区块
// 最多 2 个 Mesh，禁止逐方块建 Mesh。
//
// 圆润轮廓（纯视觉，与逻辑体素/碰撞/落脚高度完全分离）：
// - 顶面外露边缘（rim）：相邻同层与上方斜对角均不遮挡时，把
//   顶面直角换成半径 r（0.05U）的圆弧条（2–3 段，画质分级）。
// - 垂直外露边（vert）：两侧与斜对角均不遮挡时生成竖向圆弧条；
//   两者交汇的顶角用球面扇（sphere patch）闭合，拓扑无缝。
// - 内部相邻边一律无倒角、保持完整平面（有专项测试断言）。
// - 草/雪方块在 rim 边缘追加下垂草唇/雪唇（厚约 0.15–0.20U、
//   凸出 ≤0.035U），按邻接生成直边段 + 外凸角扫掠 + 内凹端帽，
//   平地内部不出现逐格轮廓。
// 邻接读取一律走 world.get（跨 Chunk 天然连贯）；world.set 已
// 把跨界邻居 Chunk 标脏，渲染层重建时边缘自动联动更新。
//
// 材质：textured 模式下输出图集 UV（voxel/tiles.mjs，顶/侧/底
// 独立映射，1 texel 内缩防串色），顶点色 = 顶点 AO × 世界空间
// 连续低频色调（破除贴图重复，禁止逐格随机变色）；textured=
// false 为降级 flat 模式：顶点色 = 注册表占位色 × 面明暗 ×
// AO × 色调，UV 仍输出但材质不采样（图集加载失败时使用）。
// 水走独立通道：逐顶点按水深/近岸着色，UV 为世界坐标连续
// 映射（渲染层以流动纹理偏移驱动）。
// ============================================================
import { BLOCK, blockDef, isOpaque } from "./blocks.mjs";
import { CHUNK_SIZE, getBlock } from "./index.mjs";
import { TILE_UV, tileForFace } from "./tiles.mjs";

/** UV 内缩（图集 texel 单位的 1/1024）：防 mipmap 串色。 */
export const UV_INSET = 1 / 1024;

/** 圆角半径（体素单位），规范区间 0.035–0.065，取中值。 */
export const CORNER_RADIUS = 0.05;

/** 顶点 AO 四档（0=三面遮蔽 … 3=无遮蔽）。 */
const AO_LEVELS = [0.42, 0.64, 0.82, 1.0];

/** 草唇/雪唇剖面（o=向外凸出，v=自顶面下垂深度），单位 U。 */
const LIP_PROFILE = [
  [0.0, 0.0],      // A 顶面贴合点（v 由 rim 半径起算，见 lipProfile()）
  [0.03, 0.045],   // B 外鼓
  [0.033, 0.095],  // C 最大凸出（≤0.035）
  [0.01, 0.15],    // D 唇尖内收
  [0.0, 0.085]     // E 底面回到侧面平面
];

// 面帧：dir 法线、pick 取图面、O 原点角、U/V 轴（右手系，
// cross(U,V)=dir，角点序 (0,0)(1,0)(0,1)(1,1) 与索引
// (0,1,2)(2,1,3) 配套，与 20.1 的 FACES 绕序一致已验证）。
const FACES = [
  { dir: [1, 0, 0], pick: "side", O: [1, 0, 1], U: [0, 0, -1], V: [0, 1, 0] },   // +x
  { dir: [-1, 0, 0], pick: "side", O: [0, 0, 0], U: [0, 0, 1], V: [0, 1, 0] },   // -x
  { dir: [0, 1, 0], pick: "top", O: [0, 1, 1], U: [1, 0, 0], V: [0, 0, -1] },     // +y
  { dir: [0, -1, 0], pick: "bottom", O: [0, 0, 0], U: [1, 0, 0], V: [0, 0, 1] }, // -y
  { dir: [0, 0, 1], pick: "side", O: [0, 0, 1], U: [1, 0, 0], V: [0, 1, 0] },    // +z
  { dir: [0, 0, -1], pick: "side", O: [1, 0, 0], U: [-1, 0, 0], V: [0, 1, 0] }   // -z
];
const FACE_SHADE = [0.82, 0.82, 1.0, 0.55, 0.7, 0.7];
const DIR_INDEX = { px: 0, nx: 1, py: 2, ny: 3, pz: 4, nz: 5 };
// 水平四方向（ rim / lip 用）：name -> [dx, dz]
const RIM_INDEX = { px: 0, nx: 1, pz: 2, nz: 3 };
const HDIRS = [
  { key: "px", d: [1, 0] },
  { key: "nx", d: [-1, 0] },
  { key: "pz", d: [0, 1] },
  { key: "nz", d: [0, -1] }
];

function hexToRgb(hex) {
  return [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
}

/** 确定性坐标哈希（0..1），与 terrain 的 hashNoise 同算法。 */
function hash2(seed, x, z) {
  let h = seed | 0;
  h = Math.imul(h ^ (x | 0), 374761393);
  h = Math.imul(h ^ (z | 0), 668265263);
  h = (h ^ (h >>> 13)) | 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** 双线性平滑值噪声（连续，跨方块无跳变）。 */
function vnoise(seed, x, z) {
  const xi = Math.floor(x), zi = Math.floor(z);
  const xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash2(seed, xi, zi), b = hash2(seed, xi + 1, zi);
  const c = hash2(seed, xi, zi + 1), d = hash2(seed, xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/**
 * 世界空间连续低频色调（0.93–1.06）：大尺度缓变 + 小幅中频，
 * 只随世界坐标变化，相邻方块/区块之间连续，破除贴图重复感。
 */
export function toneAt(seed, wx, wz) {
  const n1 = vnoise(seed, wx * 0.09 + 13.7, wz * 0.09 + 3.1);
  const n2 = vnoise(seed + 101, wx * 0.33 + 7.3, wz * 0.33 + 19.9);
  return 0.935 + 0.09 * n1 + 0.04 * n2;
}

/** UV 矩形（已内缩）；tile 未知返回 null。 */
export function uvRectOf(tileName) {
  const r = TILE_UV[tileName];
  if (!r) return null;
  return [r[0] + UV_INSET, r[1] + UV_INSET, r[2] - UV_INSET, r[3] - UV_INSET];
}
function mapUV(rect, tu, tv) {
  return [rect[0] + tu * (rect[2] - rect[0]), rect[1] + tv * (rect[3] - rect[1])];
}

/** 网格累加器：顶点/索引收集 + 绕序自检发射（新几何统一走 checked 发射，避免手算绕序出错）。 */
class Builder {
  constructor() {
    this.positions = []; this.normals = []; this.colors = []; this.uvs = []; this.indices = [];
  }
  v(px, py, pz, nx, ny, nz, r, g, b, u, v) {
    this.positions.push(px, py, pz);
    this.normals.push(nx, ny, nz);
    this.colors.push(r, g, b);
    this.uvs.push(u, v);
    return this.positions.length / 3 - 1;
  }
  tri(a, b, c) { this.indices.push(a, b, c); }
  /** 四边形：顶点对象 {p:[x,y,z], n:[..], c:[..], uv:[..]}，按 refNormal 校正绕序。 */
  quad(A, B, C, D, ref) {
    const a = this.v(...A.p, ...A.n, ...A.c, ...A.uv);
    const b = this.v(...B.p, ...B.n, ...B.c, ...B.uv);
    const c = this.v(...C.p, ...C.n, ...C.c, ...C.uv);
    const d = this.v(...D.p, ...D.n, ...D.c, ...D.uv);
    if (windingOk(A.p, B.p, C.p, ref)) { this.tri(a, b, c); this.tri(c, b, d); }
    else { this.tri(a, c, b); this.tri(b, c, d); }
  }
  /** 三角扇：center + 环点列，按 refNormal 校正绕序。 */
  fan(center, ring, ref) {
    const ci = this.v(...center.p, ...center.n, ...center.c, ...center.uv);
    const ids = ring.map((P) => this.v(...P.p, ...P.n, ...P.c, ...P.uv));
    let flip = false;
    if (ids.length >= 2) flip = !windingOk(center.p, ring[0].p, ring[1].p, ref);
    for (let i = 0; i < ids.length; i += 1) {
      const j = (i + 1) % ids.length;
      if (flip) this.tri(ci, ids[j], ids[i]);
      else this.tri(ci, ids[i], ids[j]);
    }
  }
  finish() {
    return {
      positions: new Float32Array(this.positions),
      normals: new Float32Array(this.normals),
      colors: new Float32Array(this.colors),
      uvs: new Float32Array(this.uvs),
      indices: new Uint32Array(this.indices)
    };
  }
}

function windingOk(A, B, C, ref) {
  const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2];
  const vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  return nx * ref[0] + ny * ref[1] + nz * ref[2] >= 0;
}

/** occ：世界某格是否不透明（越界=空气=false）。走 ctx.get 快照
 *  体积（见 makeCtx），避免逐次 world.get 的坐标对象+字符串键。 */
function occ(ctx, x, y, z) { return isOpaque(ctx.get(x, y, z)); }

/**
 * 顶点 AO：面法线 n、两条切线轴 t1/t2 及顶点在切线上的符号
 * s1/s2（±1）。标准体素 AO：side1/side2/corner 三格遮蔽计数。
 */
function aoAt(ctx, bx, by, bz, n, t1, s1, t2, s2) {
  const cx = bx + n[0], cy = by + n[1], cz = bz + n[2];
  const o1 = occ(ctx, cx + t1[0] * s1, cy + t1[1] * s1, cz + t1[2] * s1) ? 1 : 0;
  const o2 = occ(ctx, cx + t2[0] * s2, cy + t2[1] * s2, cz + t2[2] * s2) ? 1 : 0;
  const oc = occ(ctx,
    cx + t1[0] * s1 + t2[0] * s2,
    cy + t1[1] * s1 + t2[1] * s2,
    cz + t1[2] * s1 + t2[2] * s2) ? 1 : 0;
  if (o1 && o2) return AO_LEVELS[0];
  return AO_LEVELS[3 - (o1 + o2 + oc)];
}


// ---------- 顶点工厂 ----------

/** 由 (位置/法线/AO/色调/UV/降级色) 组装顶点对象。 */
function mkV(ctx, p, n, ao, tone, uv, flatRgb, shade) {
  let c;
  if (ctx.textured) {
    const t = ao * tone;
    c = [t, t, t];
  } else {
    const s = (shade == null ? 1 : shade) * ao * tone;
    c = [flatRgb[0] * s, flatRgb[1] * s, flatRgb[2] * s];
  }
  return { p, n, c, uv };
}

function axisOf(v) { return [Math.abs(v[0]), Math.abs(v[1]), Math.abs(v[2])]; }
function signOnAxis(v, localPos) {
  const k = v[0] !== 0 ? 0 : v[1] !== 0 ? 1 : 2;
  return localPos[k] > 0.5 ? 1 : -1;
}

/** 面帧下 (u,v) 角点的世界位置（块世界坐标 + 帧内偏移）。 */
function framePoint(F, wx, wy, wz, u, v) {
  return [
    wx + F.O[0] + F.U[0] * u + F.V[0] * v,
    wy + F.O[1] + F.U[1] * u + F.V[1] * v,
    wz + F.O[2] + F.U[2] * u + F.V[2] * v
  ];
}

/** 某水平方向的 rim 条件：顶面可见、同层邻居与上方斜对角均不遮挡。 */
function rimExposed(ctx, wx, wy, wz, dx, dz) {
  return !occ(ctx, wx + dx, wy, wz + dz) && !occ(ctx, wx + dx, wy + 1, wz + dz);
}

/**
 * 方块定义派生量缓存（20.3c-perf）：UV 矩形与降级色只取决于
 * def 本身，旧实现每格重算并分配数组。按 def 对象缓存，数值
 * 与逐格计算逐位一致（uvRectOf/hexToRgb 为纯函数）。
 */
const defAssetCache = new Map();
function defAssets(def) {
  let a = defAssetCache.get(def);
  if (!a) {
    const tiles = def.tiles;
    a = {
      topRect: tiles ? uvRectOf(tileForFace(def, "top")) : null,
      sideRect: tiles ? uvRectOf(tileForFace(def, "side")) : null,
      bottomRect: tiles ? uvRectOf(tileForFace(def, "bottom")) : null,
      dirtRect: uvRectOf("dirt_layers"),
      flatTop: hexToRgb(def.colors.top),
      flatSide: hexToRgb(def.colors.side),
      flatBottom: hexToRgb(def.colors.bottom),
      flatSideTop: null
    };
    a.flatSideTop = def.colors.sideTop ? hexToRgb(def.colors.sideTop) : a.flatSide;
    defAssetCache.set(def, a);
  }
  return a;
}

// ---------- 立方体（含圆角/球面角/草唇） ----------

function emitCube(ctx, wx, wy, wz, def) {
  const B = ctx.opaqueB;
  const r = ctx.r;
  const S = ctx.S;
  const bevel = S > 0 && r > 0;
  const seed = ctx.seed;

  // 可见性（隐藏面剔除，规则与 20.1 一致）
  const vis = FACES.map((F) => !occ(ctx, wx + F.dir[0], wy + F.dir[1], wz + F.dir[2]));
  const topVis = vis[DIR_INDEX.py];

  // rim[px,nx,pz,nz]
  // 20.2B A3：上方被形态方块（薄板/石阶/草坡）覆盖时不做 rim
  // 圆角——圆角会把顶边内缩，与形态方块的直边底沿错开成缝
  // （流形审计实测：薄板压草/土块时四边各 1 条单侧边）。
  const aboveDef = blockDef(ctx.get(wx, wy + 1, wz));
  const rimCovered = aboveDef.shape !== "cube" && !aboveDef.liquid;
  const rim = HDIRS.map(({ d }) => bevel && topVis && !rimCovered && rimExposed(ctx, wx, wy, wz, d[0], d[1]));
  const rimOf = (key) => rim[RIM_INDEX[key]];
  // 垂直边圆角 vBev[sx][sz]
  const vBev = [[false, false], [false, false]];
  if (bevel) {
    for (const sx of [0, 1]) {
      for (const sz of [0, 1]) {
        const dx = sx ? 1 : -1, dz = sz ? 1 : -1;
        vBev[sx][sz] = !occ(ctx, wx + dx, wy, wz) && !occ(ctx, wx, wy, wz + dz)
          && !occ(ctx, wx + dx, wy, wz + dz);
      }
    }
  }

  const assets = defAssets(def);
  const { topRect, sideRect, bottomRect, flatTop, flatSide, flatBottom, flatSideTop } = assets;
  // 20.2B A2：顶面被不透明块压住的草/雪层属于崖壁中段，其侧面改用
  // dirt_layers（可竖向无缝平铺的土层纹理），草唇/雪盖只出现在最
  // 顶层，消除多层崖壁逐层重复草唇图案的问题（20.2A 遗留）。
  const buriedSide = !topVis && (def.id === "grass" || def.id === "snow");
  const sideRectEff = buriedSide && def.tiles ? assets.dirtRect : sideRect;

  // 顶面四角 AO（多处复用）
  const topAO = [[0, 0], [0, 0], [0, 0], [0, 0]]; // [sx][sz]
  for (const sx of [0, 1]) {
    for (const sz of [0, 1]) {
      topAO[sx][sz] = aoAt(ctx, wx, wy, wz, [0, 1, 0], [1, 0, 0], sx ? 1 : -1, [0, 0, 1], sz ? 1 : -1);
    }
  }
  const toneP = (p) => toneAt(seed, p[0], p[2]);

  // 圆角转角在顶/底扇环上的弧形边界点（20.2B A3 修复）：扇环
  // 若用直线弦连接两切点，与竖条的弧形边之间会留出弧形细缝
  // （流形审计实测底面每角 3 条单侧边）。改为沿同一弧线逐段
  // 取点，与竖条边逐段严丝合缝。inDir/outDir 决定行进方向。
  const arcBoundary = (cur, prev, next) => {
    const dx = cur.sx ? 1 : -1, dz = cur.sz ? 1 : -1;
    const inDir = [Math.sign(cur.c[0] - prev.c[0]), Math.sign(cur.c[1] - prev.c[1])];
    const aIn = [cur.c[0] - inDir[0] * r, cur.c[1] - inDir[1] * r];
    const at = (psi) => [
      cur.c[0] - dx * r * (1 - Math.cos(psi)),
      cur.c[1] - dz * r * (1 - Math.sin(psi))
    ];
    const p0 = at(0);
    const forward = Math.abs(p0[0] - aIn[0]) + Math.abs(p0[1] - aIn[1]) < 1e-9;
    const pts = [];
    for (let j = 0; j <= S; j += 1) {
      const psi = ((forward ? j : S - j) / S) * Math.PI / 2;
      const [lx, lz] = at(psi);
      pts.push([lx, lz, cur.sx, cur.sz]);
    }
    return pts;
  };

  // ---- 顶面（扇形，含内缩与对角切角） ----
  if (topVis) {
    const xLo = rimOf("nx") ? r : 0, xHi = 1 - (rimOf("px") ? r : 0);
    const zLo = rimOf("nz") ? r : 0, zHi = 1 - (rimOf("pz") ? r : 0);
    const corners = [
      { c: [xLo, zHi], sx: 0, sz: 1 },
      { c: [xHi, zHi], sx: 1, sz: 1 },
      { c: [xHi, zLo], sx: 1, sz: 0 },
      { c: [xLo, zLo], sx: 0, sz: 0 }
    ];
    const boundary = [];
    for (let i = 0; i < 4; i += 1) {
      const cur = corners[i];
      const prev = corners[(i + 3) % 4];
      const next = corners[(i + 1) % 4];
      const rimX = cur.sx ? rimOf("px") : rimOf("nx");
      const rimZ = cur.sz ? rimOf("pz") : rimOf("nz");
      const cut = vBev[cur.sx][cur.sz] && !(rimX && rimZ);
      if (cut && !(rimX || rimZ)) {
        // 无球面角：沿竖条弧细分边界，与竖条顶边逐段对齐（A3）
        boundary.push(...arcBoundary(cur, prev, next));
      } else if (cut) {
        // 单侧 rim（有球面角）：边界为 [T, D]——T 是顶面内缩
        // 角点（即 corners 的 c，与球面角环起点一致），D 是
        // 几何角点沿对角内缩 r（球面角环的另一顶面端点）。
        // 20.2B A3 修复：原实现以 c 为几何角点再退 r，单侧
        // rim 时入边点错位 0.05（实测与侧面顶边错开成楔形缝）。
        // 顺序：入边带 rim 时其圆弧条顶边止于 D（D 先），
        // 否则入边点为 T（T 先）。
        const T = [cur.c[0], cur.c[1]];
        const D = [cur.sx ? 1 - r : r, cur.sz ? 1 - r : r];
        const inZEdge = prev.sz === cur.sz && prev.sx !== cur.sx;
        const inRim = inZEdge ? rimZ : rimX;
        const ordered = inRim ? [D, T] : [T, D];
        for (const [lx, lz] of ordered) boundary.push([lx, lz, cur.sx, cur.sz]);
      } else {
        boundary.push([cur.c[0], cur.c[1], cur.sx, cur.sz]);
      }
    }
    const ring = boundary.map(([lx, lz, sx, sz]) => {
      const p = [wx + lx, wy + 1, wz + lz];
      const uv = topRect ? mapUV(topRect, lx, 1 - lz) : [0, 0];
      return mkV(ctx, p, [0, 1, 0], topAO[sx][sz], toneP(p), uv, flatTop, FACE_SHADE[2]);
    });
    const cp = [wx + 0.5, wy + 1, wz + 0.5];
    const avgAO = (topAO[0][0] + topAO[0][1] + topAO[1][0] + topAO[1][1]) / 4;
    const center = mkV(ctx, cp, [0, 1, 0], avgAO, toneP(cp),
      topRect ? mapUV(topRect, 0.5, 0.5) : [0, 0], flatTop, FACE_SHADE[2]);
    B.fan(center, ring, [0, 1, 0]);
  }

  // ---- 底面（扇形，仅竖条对角切角） ----
  if (vis[DIR_INDEX.ny]) {
    const corners = [
      { c: [0, 0], sx: 0, sz: 0 },
      { c: [1, 0], sx: 1, sz: 0 },
      { c: [1, 1], sx: 1, sz: 1 },
      { c: [0, 1], sx: 0, sz: 1 }
    ];
    const boundary = [];
    for (let i = 0; i < 4; i += 1) {
      const cur = corners[i];
      const prev = corners[(i + 3) % 4];
      const next = corners[(i + 1) % 4];
      if (vBev[cur.sx][cur.sz]) {
        // 沿竖条弧细分边界，与竖条底边逐段对齐（A3：原直线弦
        // 与弧边之间留有弧形细缝，流形审计实测每角 3 条单侧边）
        boundary.push(...arcBoundary(cur, prev, next));
      } else {
        boundary.push([cur.c[0], cur.c[1], cur.sx, cur.sz]);
      }
    }
    const ring = boundary.map(([lx, lz, sx, sz]) => {
      const p = [wx + lx, wy, wz + lz];
      const ao = aoAt(ctx, wx, wy, wz, [0, -1, 0], [1, 0, 0], sx ? 1 : -1, [0, 0, 1], sz ? 1 : -1);
      return mkV(ctx, p, [0, -1, 0], ao, toneP(p),
        bottomRect ? mapUV(bottomRect, lx, lz) : [0, 0], flatBottom, FACE_SHADE[3]);
    });
    const cp = [wx + 0.5, wy, wz + 0.5];
    const center = mkV(ctx, cp, [0, -1, 0], 0.85, toneP(cp),
      bottomRect ? mapUV(bottomRect, 0.5, 0.5) : [0, 0], flatBottom, FACE_SHADE[3]);
    B.fan(center, ring, [0, -1, 0]);
  }

  // ---- 侧面（修剪后的四边形） + rim 圆弧条 ----
  const sideFaces = [
    { key: "px", fi: 0, uLoC: [1, 1], uHiC: [1, 0] },
    { key: "nx", fi: 1, uLoC: [0, 0], uHiC: [0, 1] },
    { key: "pz", fi: 4, uLoC: [0, 1], uHiC: [1, 1] },
    { key: "nz", fi: 5, uLoC: [1, 0], uHiC: [0, 0] }
  ];
  for (const sf of sideFaces) {
    const F = FACES[sf.fi];
    if (!vis[sf.fi]) continue;
    const uLo = vBev[sf.uLoC[0]][sf.uLoC[1]] ? r : 0;
    const uHi = 1 - (vBev[sf.uHiC[0]][sf.uHiC[1]] ? r : 0);
    const vHi = 1 - (rimOf(sf.key) ? r : 0);
    const cornerV = (u, v) => {
      const p = framePoint(F, wx, wy, wz, u, v);
      const local = [p[0] - wx, p[1] - wy, p[2] - wz];
      const ao = aoAt(ctx, wx, wy, wz, F.dir, axisOf(F.U), signOnAxis(F.U, local), axisOf(F.V), signOnAxis(F.V, local));
      const flat = (!ctx.textured && def.id === "grass" && v > 0.5 && !buriedSide) ? flatSideTop : flatSide;
      return mkV(ctx, p, F.dir, ao, toneP(p),
        sideRectEff ? mapUV(sideRectEff, u, v) : [0, 0], flat, FACE_SHADE[sf.fi]);
    };
    B.quad(cornerV(uLo, 0), cornerV(uHi, 0), cornerV(uLo, vHi), cornerV(uHi, vHi), F.dir);

    // rim 圆弧条（顶面外露边缘）：以面帧 (u 沿边, v=1 顶边) 为
    // 基准，沿法线/竖直方向偏移出圆弧截面，四面通用。
    if (rimOf(sf.key)) {
      const u0 = vBev[sf.uLoC[0]][sf.uLoC[1]] ? r : 0;
      const u1 = 1 - (vBev[sf.uHiC[0]][sf.uHiC[1]] ? r : 0);
      const ao0 = topAO[sf.uLoC[0]][sf.uLoC[1]];
      const ao1 = topAO[sf.uHiC[0]][sf.uHiC[1]];
      const alongAxis = F.U[0] !== 0 ? 0 : 2;
      const stripV = (u, phi) => {
        const base = framePoint(F, wx, wy, wz, u, 1);
        const p = [
          base[0] + F.dir[0] * (r * Math.sin(phi) - r),
          wy + 1 - r + r * Math.cos(phi),
          base[2] + F.dir[2] * (r * Math.sin(phi) - r)
        ];
        const n = [F.dir[0] * Math.sin(phi), Math.cos(phi), F.dir[2] * Math.sin(phi)];
        const ao = (ao0 + (ao1 - ao0) * (u - u0) / Math.max(1e-6, u1 - u0)) * (1 - 0.1 * Math.sin(phi));
        const wAlong = p[alongAxis];
        const flat = (!ctx.textured && def.id === "grass") ? flatSideTop : flatSide;
        return mkV(ctx, p, n, ao, toneP(p),
          sideRect ? mapUV(sideRect, wAlong - Math.floor(wAlong), 1 - 0.3 * Math.sin(phi)) : [0, 0],
          flat, FACE_SHADE[sf.fi]);
      };
      for (let j = 0; j < S; j += 1) {
        const p0 = (j / S) * Math.PI / 2, p1 = ((j + 1) / S) * Math.PI / 2;
        const mid = (p0 + p1) / 2;
        const ref = [F.dir[0] * Math.sin(mid), Math.cos(mid), F.dir[2] * Math.sin(mid)];
        B.quad(stripV(u0, p0), stripV(u1, p0), stripV(u0, p1), stripV(u1, p1), ref);
      }
    }
  }

  // ---- 垂直圆弧条 + 球面角 ----
  for (const sx of [0, 1]) {
    for (const sz of [0, 1]) {
      if (!vBev[sx][sz]) continue;
      const dx = sx ? 1 : -1, dz = sz ? 1 : -1;
      const cx0 = sx ? 1 : 0, cz0 = sz ? 1 : 0;
      const rimX = sx ? rimOf("px") : rimOf("nx");
      const rimZ = sz ? rimOf("pz") : rimOf("nz");
      const yTop = (rimX || rimZ) ? 1 - r : 1;
      const aoFor = (top) => aoAt(ctx, wx, wy, wz, [dx, 0, 0], [0, 1, 0], top ? 1 : -1, [0, 0, 1], dz);
      const stripV = (psi, y) => {
        const p = [
          wx + cx0 - dx * r * (1 - Math.cos(psi)),
          wy + y,
          wz + cz0 - dz * r * (1 - Math.sin(psi))
        ];
        const n = [dx * Math.cos(psi), 0, dz * Math.sin(psi)];
        return mkV(ctx, p, n, aoFor(y > 0.5), toneP(p),
          sideRectEff ? mapUV(sideRectEff, sx ? 0.97 : 0.03, y) : [0, 0], flatSide, 0.82);
      };
      for (let j = 0; j < S; j += 1) {
        const p0 = (j / S) * Math.PI / 2, p1 = ((j + 1) / S) * Math.PI / 2;
        const ref = [dx * Math.cos((p0 + p1) / 2), 0, dz * Math.sin((p0 + p1) / 2)];
        B.quad(stripV(p0, 0), stripV(p1, 0), stripV(p0, yTop), stripV(p1, yTop), ref);
      }

      // 球面角扇（rim 与竖条交汇处闭合）
      if (rimX || rimZ) {
        const C = [wx + cx0 - dx * r, wy + 1 - r, wz + cz0 - dz * r];
        const inv = 1 / Math.sqrt(3);
        const apexN = [dx * inv, inv, dz * inv];
        const apexP = [C[0] + apexN[0] * r, C[1] + apexN[1] * r, C[2] + apexN[2] * r];
        const ao = topAO[sx][sz];
        const patchV = (p, n) => mkV(ctx, p, n, ao, toneP(p),
          topRect ? mapUV(topRect, p[0] - wx, 1 - (p[2] - wz)) : [0, 0], flatTop, 1);
        const loop = [];
        const T = [
          wx + (rimX ? (sx ? 1 - r : r) : cx0),
          wy + 1,
          wz + (rimZ ? (sz ? 1 - r : r) : cz0)
        ];
        loop.push(patchV(T, [0, 1, 0]));
        if (rimZ) {
          for (let j = 0; j <= S; j += 1) {
            const phi = (j / S) * Math.PI / 2;
            loop.push(patchV(
              [C[0], wy + 1 - r + r * Math.cos(phi), wz + cz0 + dz * (r * Math.sin(phi) - r)],
              [0, Math.cos(phi), dz * Math.sin(phi)]));
          }
        }
        for (let j = S; j >= 0; j -= 1) {
          const psi = (j / S) * Math.PI / 2;
          loop.push(patchV(
            [C[0] + dx * r * Math.cos(psi), wy + 1 - r, wz + cz0 + dz * (r * Math.sin(psi) - r)],
            [dx * Math.cos(psi), 0, dz * Math.sin(psi)]));
        }
        if (rimX) {
          for (let j = S; j >= 0; j -= 1) {
            const phi = (j / S) * Math.PI / 2;
            loop.push(patchV(
              [wx + cx0 + dx * (r * Math.sin(phi) - r), wy + 1 - r + r * Math.cos(phi), C[2]],
              [dx * Math.sin(phi), Math.cos(phi), 0]));
          }
        }
        // 去除相邻重复点（含首尾回绕重复）
        const ring = loop.filter((v, i) => {
          if (i === 0) return true;
          const q = loop[i - 1].p;
          return Math.abs(v.p[0] - q[0]) + Math.abs(v.p[1] - q[1]) + Math.abs(v.p[2] - q[2]) > 1e-9;
        });
        if (ring.length > 1) {
          const first = ring[0].p, last = ring[ring.length - 1].p;
          if (Math.abs(first[0] - last[0]) + Math.abs(first[1] - last[1]) + Math.abs(first[2] - last[2]) <= 1e-9) ring.pop();
        }
        if (ring.length >= 3) B.fan(patchV(apexP, apexN), ring, apexN);
      }
    }
  }

  // ---- 草唇 / 雪唇 ----
  if (def.lip && topVis && ctx.lips) emitLip(ctx, wx, wy, wz, def, { rimOf, topAO, sideRect, flatSideTop });
}


/** 单三角发射（绕序按 ref 校正）。 */
function emitTri(B, A, Bv, C, ref) {
  const a = B.v(...A.p, ...A.n, ...A.c, ...A.uv);
  const b = B.v(...Bv.p, ...Bv.n, ...Bv.c, ...Bv.uv);
  const c = B.v(...C.p, ...C.n, ...C.c, ...C.uv);
  if (windingOk(A.p, Bv.p, C.p, ref)) B.tri(a, b, c);
  else B.tri(a, c, b);
}

// ---------- 草唇 / 雪唇 ----------

/** 唇剖面点（含法线）：返回 [{o, v, no, nu}]（no=向外分量, nu=向上分量）。 */
const lipProfileCache = new Map();
function lipProfile(baseV) {
  const cached = lipProfileCache.get(baseV);
  if (cached) return cached;
  const profile = lipProfileCompute(baseV);
  lipProfileCache.set(baseV, profile);
  return profile;
}
function lipProfileCompute(baseV) {
  const pts = LIP_PROFILE.map(([o, v]) => ({ o, v: baseV + v }));
  const segs = [];
  for (let i = 0; i < pts.length - 1; i += 1) {
    const do_ = pts[i + 1].o - pts[i].o;
    const dv = pts[i + 1].v - pts[i].v;
    const len = Math.hypot(dv, do_) || 1;
    segs.push([dv / len, do_ / len]); // (out, up)
  }
  return pts.map((p, i) => {
    const s0 = segs[Math.max(0, i - 1)], s1 = segs[Math.min(segs.length - 1, i)];
    let no = s0[0] + s1[0], nu = s0[1] + s1[1];
    const len = Math.hypot(no, nu) || 1;
    return { ...p, no: no / len, nu: nu / len };
  });
}

function emitLip(ctx, wx, wy, wz, def, { rimOf, topAO, sideRect }) {
  const B = ctx.opaqueB;
  const baseV = ctx.r > 0 ? ctx.r : 0.015;
  const profile = lipProfile(baseV);
  const flatLip = defAssets(def).flatSideTop;
  const toneP = (p) => toneAt(ctx.seed, p[0], p[2]);

  // 每条边的几何参数：outAxis/outSign/alongAxis 与两端角 [sx,sz]
  const edges = [
    { key: "px", outAxis: 0, outSign: 1, alongAxis: 2, c0: [1, 0], c1: [1, 1] },
    { key: "nx", outAxis: 0, outSign: -1, alongAxis: 2, c0: [0, 0], c1: [0, 1] },
    { key: "pz", outAxis: 2, outSign: 1, alongAxis: 0, c0: [0, 1], c1: [1, 1] },
    { key: "nz", outAxis: 2, outSign: -1, alongAxis: 0, c0: [1, 0], c1: [0, 0] }
  ];
  const cornerKey = (sx, sz) => `${sx},${sz}`;
  // 外凸角扫掠集合：两相邻边都有唇且斜对角不遮挡
  const sweeps = new Set();
  for (const sx of [0, 1]) {
    for (const sz of [0, 1]) {
      const dx = sx ? 1 : -1, dz = sz ? 1 : -1;
      const eX = sx ? "px" : "nx", eZ = sz ? "pz" : "nz";
      if (rimOf(eX) && rimOf(eZ) && !occ(ctx, wx + dx, wy, wz + dz)) {
        sweeps.add(cornerKey(sx, sz));
      }
    }
  }

  const lipV = (edge, t, pt, aoEnds) => {
    const p = [wx, wy, wz];
    const wOut = edge.outAxis === 0 ? wx : wz;
    p[edge.outAxis] = (edge.outSign > 0 ? wOut + 1 : wOut) + edge.outSign * pt.o;
    p[edge.alongAxis] = (edge.alongAxis === 0 ? wx : wz) + t;
    p[1] = wy + 1 - pt.v;
    const n = [0, pt.nu, 0];
    n[edge.outAxis] = edge.outSign * pt.no;
    const ao = (aoEnds[0] + (aoEnds[1] - aoEnds[0]) * t) * (1 - 0.13 * (pt.v / 0.26));
    return mkV(ctx, p, n, ao, toneP(p),
      sideRect ? mapUV(sideRect, p[edge.alongAxis] - Math.floor(p[edge.alongAxis]), 1 - (pt.v / 0.26) * 0.38) : [0, 0],
      flatLip, 1);
  };

  for (const edge of edges) {
    if (!rimOf(edge.key)) continue;
    const aoEnds = [topAO[edge.c0[0]][edge.c0[1]], topAO[edge.c1[0]][edge.c1[1]]];
    const cols = [0, 1].map((t) => profile.map((pt) => lipV(edge, t, pt, aoEnds)));
    for (let j = 0; j < profile.length - 1; j += 1) {
      const mid = profile[j + 1];
      const ref = [0, mid.nu, 0];
      ref[edge.outAxis] = edge.outSign * mid.no;
      B.quad(cols[0][j], cols[1][j], cols[0][j + 1], cols[1][j + 1], ref);
    }
    // 两端：有扫掠则由扫掠衔接；沿边方向有同唇邻居且其同边
    // 唇同样暴露时直边续接（不封口，两段剖面在分界面重合）；
    // 否则端帽封口。
    const outDir = { px: [1, 0], nx: [-1, 0], pz: [0, 1], nz: [0, -1] }[edge.key];
    for (const end of [0, 1]) {
      const corner = end === 0 ? edge.c0 : edge.c1;
      if (sweeps.has(cornerKey(corner[0], corner[1]))) continue;
      const nPos = [wx, wy, wz];
      nPos[edge.alongAxis] += end === 0 ? -1 : 1;
      const nId = ctx.get(nPos[0], nPos[1], nPos[2]);
      const nDef = nId !== BLOCK.AIR ? blockDef(nId) : null;
      if (nDef && nDef.lip
        && !occ(ctx, nPos[0], nPos[1] + 1, nPos[2])
        && rimExposed(ctx, nPos[0], nPos[1], nPos[2], outDir[0], outDir[1])) continue;
      const col = cols[end];
      const avg = [0, 0, 0];
      for (const v of col) { avg[0] += v.p[0] / col.length; avg[1] += v.p[1] / col.length; avg[2] += v.p[2] / col.length; }
      const alongUnit = [0, 0, 0];
      alongUnit[edge.alongAxis] = 1;
      const inward = end === 0 ? 1 : -1; // 朝条带内部
      avg[edge.alongAxis] += alongUnit[edge.alongAxis] * inward * 0.012;
      const ref = [0, 0, 0];
      ref[edge.alongAxis] = end === 0 ? -1 : 1;
      const center = { p: avg, n: ref, c: col[0].c, uv: col[0].uv };
      B.fan(center, col, ref);
    }
  }

  // 外凸角扫掠
  for (const key of sweeps) {
    const [sx, sz] = key.split(",").map(Number);
    const dx = sx ? 1 : -1, dz = sz ? 1 : -1;
    const cx0 = sx ? 1 : 0, cz0 = sz ? 1 : 0;
    const outA = [0, 0, dz], outB = [dx, 0, 0];
    const ao = topAO[sx][sz];
    const S = Math.max(1, ctx.S);
    const colAt = (psi) => {
      const dir = [
        outA[0] * Math.cos(psi) + outB[0] * Math.sin(psi), 0,
        outA[2] * Math.cos(psi) + outB[2] * Math.sin(psi)
      ];
      return profile.map((pt) => {
        const p = [wx + cx0 + dir[0] * pt.o, wy + 1 - pt.v, wz + cz0 + dir[2] * pt.o];
        const n = [dir[0] * pt.no, pt.nu, dir[2] * pt.no];
        return mkV(ctx, p, n, ao * (1 - 0.13 * (pt.v / 0.26)), toneP(p),
          sideRect ? mapUV(sideRect, 0.5 + (psi / (Math.PI / 2)) * 0.4, 1 - (pt.v / 0.26) * 0.38) : [0, 0],
          flatLip, 1);
      });
    };
    let prev = colAt(0);
    for (let j = 1; j <= S; j += 1) {
      const psi = (j / S) * Math.PI / 2;
      const cur = colAt(psi);
      const midDir = [
        outA[0] * Math.cos(psi - 0.2) + outB[0] * Math.sin(psi - 0.2), 0,
        outA[2] * Math.cos(psi - 0.2) + outB[2] * Math.sin(psi - 0.2)
      ];
      for (let k = 0; k < profile.length - 1; k += 1) {
        // o=0 的剖面行在所有 ψ 列位置重合：quad 退化为单三角
        if (profile[k].o === 0) emitTri(B, cur[k], prev[k + 1], cur[k + 1], midDir);
        else if (profile[k + 1].o === 0) emitTri(B, prev[k], cur[k], prev[k + 1], midDir);
        else B.quad(prev[k], cur[k], prev[k + 1], cur[k + 1], midDir);
      }
      prev = cur;
    }
  }
}

// ---------- 形态原型（slab / wedge / steps，程序化占位几何） ----------

/** 通用盒面发射（slab/steps 的组成盒用）：box 为局部 [x0,y0,z0,x1,y1,z1]。 */
function emitBox(ctx, wx, wy, wz, def, box, { skip = new Set(), cull = true } = {}) {
  const B = ctx.opaqueB;
  const [x0, y0, z0, x1, y1, z1] = box;
  const assets = defAssets(def);
  const rects = { top: assets.topRect, side: assets.sideRect, bottom: assets.bottomRect };
  const flats = { top: assets.flatTop, side: assets.flatSide, bottom: assets.flatBottom };
  const toneP = (p) => toneAt(ctx.seed, p[0], p[2]);
  const V = (lx, ly, lz, n, pick, tu, tv, shade) => {
    const p = [wx + lx, wy + ly, wz + lz];
    const rect = rects[pick];
    return mkV(ctx, p, n, 1, toneP(p), rect ? mapUV(rect, tu, tv) : [0, 0], flats[pick], shade);
  };
  const faces = [
    { key: "py", pick: "top", shade: 1, ref: [0, 1, 0], nb: [0, 1, 0],
      pts: [[x0, y1, z1], [x1, y1, z1], [x0, y1, z0], [x1, y1, z0]],
      uv: (p) => [(p[0] - x0) / (x1 - x0), 1 - (p[2] - z0) / (z1 - z0)] },
    { key: "ny", pick: "bottom", shade: 0.55, ref: [0, -1, 0], nb: [0, -1, 0],
      pts: [[x0, y0, z0], [x1, y0, z0], [x0, y0, z1], [x1, y0, z1]],
      uv: (p) => [(p[0] - x0) / (x1 - x0), (p[2] - z0) / (z1 - z0)] },
    { key: "px", pick: "side", shade: 0.82, ref: [1, 0, 0], nb: [1, 0, 0],
      pts: [[x1, y0, z1], [x1, y0, z0], [x1, y1, z1], [x1, y1, z0]],
      uv: (p) => [1 - (p[2] - z0) / (z1 - z0), (p[1] - y0) / (y1 - y0)] },
    { key: "nx", pick: "side", shade: 0.82, ref: [-1, 0, 0], nb: [-1, 0, 0],
      pts: [[x0, y0, z0], [x0, y0, z1], [x0, y1, z0], [x0, y1, z1]],
      uv: (p) => [(p[2] - z0) / (z1 - z0), (p[1] - y0) / (y1 - y0)] },
    { key: "pz", pick: "side", shade: 0.7, ref: [0, 0, 1], nb: [0, 0, 1],
      pts: [[x0, y0, z1], [x1, y0, z1], [x0, y1, z1], [x1, y1, z1]],
      uv: (p) => [(p[0] - x0) / (x1 - x0), (p[1] - y0) / (y1 - y0)] },
    { key: "nz", pick: "side", shade: 0.7, ref: [0, 0, -1], nb: [0, 0, -1],
      pts: [[x1, y0, z0], [x0, y0, z0], [x1, y1, z0], [x0, y1, z0]],
      uv: (p) => [1 - (p[0] - x0) / (x1 - x0), (p[1] - y0) / (y1 - y0)] }
  ];
  for (const f of faces) {
    if (skip.has(f.key)) continue;
    if (cull && occ(ctx, wx + f.nb[0], wy + f.nb[1], wz + f.nb[2])) continue;
    const vs = f.pts.map((p) => V(p[0], p[1], p[2], f.ref, f.pick, ...f.uv(p), f.shade));
    B.quad(vs[0], vs[1], vs[2], vs[3], f.ref);
  }
}

function emitSlab(ctx, wx, wy, wz, def) {
  emitBox(ctx, wx, wy, wz, def, [0, 0, 0, 1, 0.5, 1]);
}

function emitSteps(ctx, wx, wy, wz, def) {
  // 下级盒（z 0.5..1, y 0..0.5）+ 上级盒（z 0..0.5, y 0..1）：
  // 跳过两盒相接的内面（下级盒 nz 面、上级盒 pz 面的下半由构造
  // 直接以整面近似：上级盒 pz 面即台阶立面，只保留 y 0.5..1 段
  // ——用独立小盒近似会产生内藏面，故这里手写关键面）。
  emitBox(ctx, wx, wy, wz, def, [0, 0, 0.5, 1, 0.5, 1], { skip: new Set(["nz", "py"]) });
  emitBox(ctx, wx, wy, wz, def, [0, 0, 0, 1, 1, 0.5], { skip: new Set(["pz", "ny"]) });
  // 补：下级盒顶面（z 0.5..1, y=0.5）与上级盒立面（z=0.5, y 0.5..1）
  const B = ctx.opaqueB;
  const assets = defAssets(def);
  const rect = assets.topRect;
  const sideRect2 = assets.sideRect;
  const flatTop = assets.flatTop;
  const flatSide = assets.flatSide;
  const toneP = (p) => toneAt(ctx.seed, p[0], p[2]);
  const mk = (lx, ly, lz, n, tu, tv, flat, shade) => {
    const p = [wx + lx, wy + ly, wz + lz];
    return mkV(ctx, p, n, 1, toneP(p), rect ? mapUV(rect, tu, tv) : [0, 0], flat, shade);
  };
  B.quad(
    mk(0, 0.5, 1, [0, 1, 0], 0, 0, flatTop, 1), mk(1, 0.5, 1, [0, 1, 0], 1, 0, flatTop, 1),
    mk(0, 0.5, 0.5, [0, 1, 0], 0, 0.5, flatTop, 1), mk(1, 0.5, 0.5, [0, 1, 0], 1, 0.5, flatTop, 1),
    [0, 1, 0]);
  const mkS = (lx, ly, lz, n, tu, tv, flat, shade) => {
    const p = [wx + lx, wy + ly, wz + lz];
    return mkV(ctx, p, n, 1, toneP(p), sideRect2 ? mapUV(sideRect2, tu, tv) : [0, 0], flat, shade);
  };
  B.quad(
    mkS(0, 0.5, 0.5, [0, 0, 1], 0, 0.5, flatSide, 0.7), mkS(1, 0.5, 0.5, [0, 0, 1], 1, 0.5, flatSide, 0.7),
    mkS(0, 1, 0.5, [0, 0, 1], 0, 1, flatSide, 0.7), mkS(1, 1, 0.5, [0, 0, 1], 1, 1, flatSide, 0.7),
    [0, 0, 1]);
}

function emitWedge(ctx, wx, wy, wz, def) {
  const B = ctx.opaqueB;
  const assets = defAssets(def);
  const topRect = assets.topRect;
  const sideRect = assets.sideRect;
  const botRect = assets.bottomRect;
  const flatTop = assets.flatTop;
  const flatSide = assets.flatSide;
  const toneP = (p) => toneAt(ctx.seed, p[0], p[2]);
  const mk = (lx, ly, lz, n, rect, tu, tv, flat, shade) => {
    const p = [wx + lx, wy + ly, wz + lz];
    return mkV(ctx, p, n, 1, toneP(p), rect ? mapUV(rect, tu, tv) : [0, 0], flat, shade);
  };
  const inv = Math.SQRT1_2;
  // 坡面（向 -z 升高）：顶面 UV 按坡面投影（v 沿坡面距离压缩映射）
  B.quad(
    mk(0, 0, 1, [0, inv, inv], topRect, 0, 0, flatTop, 1),
    mk(1, 0, 1, [0, inv, inv], topRect, 1, 0, flatTop, 1),
    mk(0, 1, 0, [0, inv, inv], topRect, 0, 0.7071, flatTop, 1),
    mk(1, 1, 0, [0, inv, inv], topRect, 1, 0.7071, flatTop, 1),
    [0, inv, inv]);
  // 背面（z=0 高边）
  B.quad(
    mk(0, 0, 0, [0, 0, -1], sideRect, 0, 0, flatSide, 0.7),
    mk(1, 0, 0, [0, 0, -1], sideRect, 1, 0, flatSide, 0.7),
    mk(0, 1, 0, [0, 0, -1], sideRect, 0, 1, flatSide, 0.7),
    mk(1, 1, 0, [0, 0, -1], sideRect, 1, 1, flatSide, 0.7),
    [0, 0, -1]);
  // 两侧三角
  emitTri(B,
    mk(0, 0, 0, [-1, 0, 0], botRect, 0, 0, flatSide, 0.82),
    mk(0, 0, 1, [-1, 0, 0], botRect, 1, 0, flatSide, 0.82),
    mk(0, 1, 0, [-1, 0, 0], botRect, 0, 1, flatSide, 0.82),
    [-1, 0, 0]);
  emitTri(B,
    mk(1, 0, 1, [1, 0, 0], botRect, 1, 0, flatSide, 0.82),
    mk(1, 0, 0, [1, 0, 0], botRect, 0, 0, flatSide, 0.82),
    mk(1, 1, 0, [1, 0, 0], botRect, 0, 1, flatSide, 0.82),
    [1, 0, 0]);
  // 底面（下方不遮挡时）
  if (!occ(ctx, wx, wy - 1, wz)) {
    B.quad(
      mk(0, 0, 0, [0, -1, 0], botRect, 0, 0, flatSide, 0.55),
      mk(1, 0, 0, [0, -1, 0], botRect, 1, 0, flatSide, 0.55),
      mk(0, 0, 1, [0, -1, 0], botRect, 0, 1, flatSide, 0.55),
      mk(1, 0, 1, [0, -1, 0], botRect, 1, 1, flatSide, 0.55),
      [0, -1, 0]);
  }
}

// ---------- 水体 ----------

// 20.2B A5：降低乳白感，向自然青绿调整（浅水更青、深水更沉，
// 深浅梯度保留）。软件渲染口径下调色，未做真机验收。
const WATER_SHALLOW = [0.33, 0.71, 0.64];
const WATER_DEEP = [0.05, 0.33, 0.46];
const WATER_FOAM = [0.88, 0.96, 0.93];

function emitWater(ctx, wx, wy, wz, def) {
  const B = ctx.waterB;
  // 水深：自本格向下数连续水层，床顶 = 第一个非水格顶面
  let bedY = wy;
  while (ctx.get(wx, bedY, wz) === BLOCK.WATER) bedY -= 1;
  const depthTotal = (wy + 1) - (bedY + 1);
  const faceCorners = (F) => [
    F.O,
    [F.O[0] + F.U[0], F.O[1] + F.U[1], F.O[2] + F.U[2]],
    [F.O[0] + F.V[0], F.O[1] + F.V[1], F.O[2] + F.V[2]],
    [F.O[0] + F.U[0] + F.V[0], F.O[1] + F.U[1] + F.V[1], F.O[2] + F.U[2] + F.V[2]]
  ];
  for (const F of FACES) {
    const nx = wx + F.dir[0], ny = wy + F.dir[1], nz = wz + F.dir[2];
    const neighbor = ctx.get(nx, ny, nz);
    if (isOpaque(neighbor)) continue;
    if (neighbor === BLOCK.WATER) continue;
    const base = B.positions.length / 3;
    const corners = faceCorners(F);
    for (let ci = 0; ci < 4; ci += 1) {
      const c = corners[ci];
      const p = [wx + c[0], wy + c[1], wz + c[2]];
      const isTop = c[1] === 1;
      const d = depthTotal + (isTop ? 0 : 0.7);
      let t = Math.min(1, Math.max(0, (d - 0.4) / 1.7));
      let col = [
        WATER_SHALLOW[0] + (WATER_DEEP[0] - WATER_SHALLOW[0]) * t,
        WATER_SHALLOW[1] + (WATER_DEEP[1] - WATER_SHALLOW[1]) * t,
        WATER_SHALLOW[2] + (WATER_DEEP[2] - WATER_SHALLOW[2]) * t
      ];
      if (isTop && F.pick === "top") {
        // 近岸发泡：角点相邻列在水面层有不透明方块 -> 向泡沫色混合
        const sx = c[0] ? 1 : -1, sz = c[2] ? 1 : -1;
        const shore = occ(ctx, wx + sx, wy, wz) || occ(ctx, wx, wy, wz + sz)
          || occ(ctx, wx + sx, wy, wz + sz) || occ(ctx, wx + sx, wy + 1, wz) || occ(ctx, wx, wy + 1, wz + sz);
        if (shore) {
          col = col.map((v, i) => v + (WATER_FOAM[i] - v) * 0.45);
        }
      }
      B.positions.push(p[0], p[1], p[2]);
      B.normals.push(F.dir[0], F.dir[1], F.dir[2]);
      B.colors.push(col[0], col[1], col[2]);
      // 世界连续 UV（渲染层流动纹理按此偏移）
      if (F.pick === "top" || F.pick === "bottom") B.uvs.push(p[0] * 0.35, p[2] * 0.35);
      else if (F.dir[0] !== 0) B.uvs.push(p[2] * 0.35, p[1] * 0.35);
      else B.uvs.push(p[0] * 0.35, p[1] * 0.35);
    }
    B.indices.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
  }
}

// ---------- 主入口 ----------

/**
 * 邻居快照体积（20.3c-perf）：mesher 的邻接读取半径为切比雪夫
 * 1（AO/rim/唇边读斜对角），唯一例外是水深着色向下读整列。
 * 故快照覆盖 chunk 的 x/z ±1 边框 + 全高 y 列，一次行拷贝后
 * 全部读取走 typed array 索引；旧实现每格约 30 次 world.get，
 * 每次分配坐标对象 + 拼字符串键查 Map（单 chunk 约 4 万次）。
 * 快照在同步构建期间与世界状态逐格一致，输出逐位不变；
 * 快照范围外读取回退 world.get（防御性，正常路径不触发）。
 */
function makeCtx(world, chunk, options) {
  const S = options.cornerSegments == null ? 2 : options.cornerSegments;
  const ox = chunk.coord.x * CHUNK_SIZE;
  const oy = chunk.coord.y * CHUNK_SIZE;
  const oz = chunk.coord.z * CHUNK_SIZE;
  const x0 = ox - 1, z0 = oz - 1;
  const W = CHUNK_SIZE + 2; // x/z 快照边长 18
  const H = Math.max(1, world.sizeY | 0);
  const vol = new Uint8Array(W * H * W);
  // 从 3x3 邻居 chunk 列行拷贝交集（chunk 数据布局 (y*16+z)*16+x）
  for (let dcx = -1; dcx <= 1; dcx += 1) {
    for (let dcz = -1; dcz <= 1; dcz += 1) {
      // 垂直方向：快照全高，需同列全部 chunk 层（稀疏缺层跳过）
      for (let cy = 0; cy * CHUNK_SIZE < H; cy += 1) {
        const c = world.chunks && world.chunks.get(
          `${chunk.coord.x + dcx},${cy},${chunk.coord.z + dcz}`);
        if (!c) continue;
        const cy0 = c.coord.y * CHUNK_SIZE;
        const cx0 = c.coord.x * CHUNK_SIZE;
        const cz0 = c.coord.z * CHUNK_SIZE;
        const ix0 = Math.max(cx0, x0), ix1 = Math.min(cx0 + CHUNK_SIZE, x0 + W);
        const iz0 = Math.max(cz0, z0), iz1 = Math.min(cz0 + CHUNK_SIZE, z0 + W);
        if (ix0 >= ix1 || iz0 >= iz1) continue;
        for (let y = 0; y < CHUNK_SIZE; y += 1) {
          const wy = cy0 + y;
          if (wy < 0 || wy >= H) continue;
          for (let wz = iz0; wz < iz1; wz += 1) {
            const src = (y * CHUNK_SIZE + (wz - cz0)) * CHUNK_SIZE + (ix0 - cx0);
            const dst = (wy * W + (wz - z0)) * W + (ix0 - x0);
            vol.set(c.data.subarray(src, src + (ix1 - ix0)), dst);
          }
        }
      }
    }
  }
  const get = (x, y, z) => {
    const lx = x - x0, lz = z - z0;
    if (lx < 0 || lx >= W || lz < 0 || lz >= W || y < 0 || y >= H) {
      return world.get(x, y, z);
    }
    return vol[(y * W + lz) * W + lx];
  };
  return {
    world,
    seed: world.seed | 0,
    textured: options.textured !== false,
    S,
    r: S > 0 ? (options.cornerRadius == null ? CORNER_RADIUS : options.cornerRadius) : 0,
    lips: options.lips !== false,
    get,
    opaqueB: new Builder(),
    waterB: new Builder()
  };
}

/** 单格发射（全量构建与增量缓存共用，保证逐位一致）。 */
function emitCell(ctx, wx, wy, wz, id) {
  const def = blockDef(id);
  if (def.liquid) { emitWater(ctx, wx, wy, wz, def); return; }
  const shape = def.shape || "cube";
  if (shape === "cube") { emitCube(ctx, wx, wy, wz, def); return; }
  // 20.3A 原型件朝向：先按 rot=0 发射，再把本格新顶点绕
  // 格中心旋转 rot*90°（与 three rotation.y 同向）。
  const vertStart = ctx.opaqueB.positions.length / 3;
  if (shape === "slab") emitSlab(ctx, wx, wy, wz, def);
  else if (shape === "wedge") emitWedge(ctx, wx, wy, wz, def);
  else if (shape === "steps") emitSteps(ctx, wx, wy, wz, def);
  const rot = typeof ctx.world.orientationAt === "function"
    ? ctx.world.orientationAt(wx, wy, wz) : 0;
  if (rot) rotateCellVerts(ctx.opaqueB, vertStart, wx + 0.5, wz + 0.5, rot);
}

/**
 * 生成区块网格数据（全量）。
 * @param {object} world VoxelWorld（跨区块查邻居）
 * @param {object} chunk 目标区块
 * @param {object} [options]
 * @param {boolean} [options.textured=true] 图集 UV 模式；false 为
 *   降级 flat 占位色模式（图集加载失败时渲染层传入）。
 * @param {number} [options.cornerSegments=2] 圆角分段（0=关闭，
 *   画质分级：低 1 / 中 2 / 高 3）。
 * @param {number} [options.cornerRadius] 圆角半径（默认 0.05）。
 * @param {boolean} [options.lips=true] 草唇/雪唇开关。
 * @returns {{opaque: MeshData, water: MeshData}} MeshData =
 *   { positions, normals, colors, uvs, indices }（Float32/Uint32）
 */
export function buildChunkMeshData(world, chunk, options = {}) {
  const ctx = makeCtx(world, chunk, options);
  const ox = chunk.coord.x * CHUNK_SIZE;
  const oy = chunk.coord.y * CHUNK_SIZE;
  const oz = chunk.coord.z * CHUNK_SIZE;
  for (let y = 0; y < CHUNK_SIZE; y += 1) {
    for (let z = 0; z < CHUNK_SIZE; z += 1) {
      for (let x = 0; x < CHUNK_SIZE; x += 1) {
        const id = getBlock(chunk, x, y, z);
        if (id === BLOCK.AIR) continue;
        emitCell(ctx, ox + x, oy + y, oz + z, id);
      }
    }
  }
  return { opaque: ctx.opaqueB.finish(), water: ctx.waterB.finish() };
}

/**
 * 逐格几何缓存 + 增量重建（20.3c-perf，建造卡顿优化核心）。
 *
 * 原理：单格变更只影响切比雪夫半径 1 内的格（AO/rim/唇边/
 * 隐藏面均只读半径 1 邻居）与同列上方连续水柱（水深着色）。
 * 缓存每格的发射结果（局部索引），变更时只重发射受影响格，
 * 再按全量构建相同的格序（局部索引升序 = y,z,x）拼接组装——
 * 组装结果与 buildChunkMeshData 逐字节一致（专项测试断言），
 * 圆角/唇边/AO/色调/接缝视觉零变化，Draw Call 不变。
 *
 * 代价：每 chunk 常驻一份逐格切片（与组装数据同量级，约
 * 0.4MB/chunk）+ 组装时整表拷贝（约 9k 顶点，亚毫秒级）。
 * 选项（画质/textured/lips）或世界变化时由 matches() 判定
 * 失效，渲染层新建缓存全量构建；变更格未知（null）时
 * update() 内部回退全量重发射，语义始终正确。
 */
export class ChunkMeshCache {
  constructor(world, chunk, options = {}) {
    this.world = world;
    this.chunk = chunk;
    this.options = { ...options };
    this.cells = new Array(CHUNK_SIZE * CHUNK_SIZE * CHUNK_SIZE).fill(null);
    this.totals = { opaque: { v: 0, i: 0 }, water: { v: 0, i: 0 } };
    this._data = null;
    this.lastUpdate = { mode: "full", affectedCells: this.cells.length, emittedCells: 0 };
    this._fullBuild(world);
  }

  /** 缓存是否仍适用于该世界与选项（否则渲染层须新建）。 */
  matches(world, options = {}) {
    if (world !== this.world) return false;
    const a = this.options, b = options;
    return (a.textured !== false) === (b.textured !== false)
      && (a.cornerSegments == null ? 2 : a.cornerSegments) === (b.cornerSegments == null ? 2 : b.cornerSegments)
      && (a.cornerRadius == null ? CORNER_RADIUS : a.cornerRadius) === (b.cornerRadius == null ? CORNER_RADIUS : b.cornerRadius)
      && (a.lips !== false) === (b.lips !== false);
  }

  _emitSlice(ctx, lx, ly, lz) {
    const id = getBlock(this.chunk, lx, ly, lz);
    if (id === BLOCK.AIR) return null;
    const prevO = ctx.opaqueB, prevW = ctx.waterB;
    ctx.opaqueB = new Builder();
    ctx.waterB = new Builder();
    emitCell(ctx,
      this.chunk.coord.x * CHUNK_SIZE + lx,
      this.chunk.coord.y * CHUNK_SIZE + ly,
      this.chunk.coord.z * CHUNK_SIZE + lz, id);
    const opaque = ctx.opaqueB.indices.length ? ctx.opaqueB.finish() : null;
    const water = ctx.waterB.indices.length ? ctx.waterB.finish() : null;
    ctx.opaqueB = prevO; ctx.waterB = prevW;
    if (!opaque && !water) return null;
    return { opaque, water };
  }

  _setSlice(idx, slice) {
    const old = this.cells[idx];
    for (const ch of ["opaque", "water"]) {
      if (old && old[ch]) {
        this.totals[ch].v -= old[ch].positions.length / 3;
        this.totals[ch].i -= old[ch].indices.length;
      }
      if (slice && slice[ch]) {
        this.totals[ch].v += slice[ch].positions.length / 3;
        this.totals[ch].i += slice[ch].indices.length;
      }
    }
    this.cells[idx] = slice;
  }

  _fullBuild(world) {
    const ctx = makeCtx(world, this.chunk, this.options);
    let emitted = 0;
    for (let y = 0; y < CHUNK_SIZE; y += 1) {
      for (let z = 0; z < CHUNK_SIZE; z += 1) {
        for (let x = 0; x < CHUNK_SIZE; x += 1) {
          const idx = (y * CHUNK_SIZE + z) * CHUNK_SIZE + x;
          const slice = this._emitSlice(ctx, x, y, z);
          if (slice) emitted += 1;
          this._setSlice(idx, slice);
        }
      }
    }
    this._data = null;
    this.lastUpdate = { mode: "full", affectedCells: this.cells.length, emittedCells: emitted };
  }

  /**
   * 增量更新。changedCells 为世界坐标 [x,y,z] 列表（可含本
   * chunk 外的格，自动过滤）；null 表示变更未知 -> 全量。
   * 返回 lastUpdate 统计 {mode, affectedCells, emittedCells}。
   */
  update(world, changedCells) {
    if (world !== this.world || !changedCells || changedCells.length === 0) {
      this.world = world;
      this._fullBuild(world);
      return this.lastUpdate;
    }
    const ox = this.chunk.coord.x * CHUNK_SIZE;
    const oy = this.chunk.coord.y * CHUNK_SIZE;
    const oz = this.chunk.coord.z * CHUNK_SIZE;
    const affected = new Set();
    const addCell = (x, y, z) => {
      const lx = x - ox, ly = y - oy, lz = z - oz;
      if (lx < 0 || lx >= CHUNK_SIZE || ly < 0 || ly >= CHUNK_SIZE || lz < 0 || lz >= CHUNK_SIZE) return;
      affected.add((ly * CHUNK_SIZE + lz) * CHUNK_SIZE + lx);
    };
    for (const [x, y, z] of changedCells) {
      // 半径 1 邻域与本 chunk 相交时才需重发射邻格
      if (x >= ox - 1 && x <= ox + CHUNK_SIZE && z >= oz - 1 && z <= oz + CHUNK_SIZE) {
        for (let dy = -1; dy <= 1; dy += 1)
          for (let dz = -1; dz <= 1; dz += 1)
            for (let dx = -1; dx <= 1; dx += 1) addCell(x + dx, y + dy, z + dz);
      }
      // 水深着色：同列上方连续水柱逐格重发射（可跨 chunk 层）
      if (x >= ox && x < ox + CHUNK_SIZE && z >= oz && z < oz + CHUNK_SIZE) {
        for (let wy = y + 1; wy < world.sizeY && world.get(x, wy, z) === BLOCK.WATER; wy += 1) {
          addCell(x, wy, z);
        }
      }
    }
    if (affected.size === 0) {
      this.lastUpdate = { mode: "noop", affectedCells: 0, emittedCells: 0 };
      return this.lastUpdate;
    }
    const ctx = makeCtx(world, this.chunk, this.options);
    let emitted = 0;
    for (const idx of affected) {
      const lx = idx % CHUNK_SIZE;
      const lz = ((idx / CHUNK_SIZE) | 0) % CHUNK_SIZE;
      const ly = (idx / (CHUNK_SIZE * CHUNK_SIZE)) | 0;
      const slice = this._emitSlice(ctx, lx, ly, lz);
      if (slice) emitted += 1;
      this._setSlice(idx, slice);
    }
    this._data = null;
    this.lastUpdate = { mode: "incremental", affectedCells: affected.size, emittedCells: emitted };
    return this.lastUpdate;
  }

  /** 组装为整 chunk MeshData（与全量构建逐字节一致，结果缓存）。 */
  data() {
    if (this._data) return this._data;
    const out = {};
    for (const ch of ["opaque", "water"]) {
      const { v, i } = this.totals[ch];
      const positions = new Float32Array(v * 3);
      const normals = new Float32Array(v * 3);
      const colors = new Float32Array(v * 3);
      const uvs = new Float32Array(v * 2);
      const indices = new Uint32Array(i);
      let vo = 0, io = 0;
      for (const cell of this.cells) {
        if (!cell || !cell[ch]) continue;
        const d = cell[ch];
        positions.set(d.positions, vo * 3);
        normals.set(d.normals, vo * 3);
        colors.set(d.colors, vo * 3);
        uvs.set(d.uvs, vo * 2);
        const src = d.indices;
        for (let k = 0; k < src.length; k += 1) indices[io + k] = src[k] + vo;
        vo += d.positions.length / 3;
        io += src.length;
      }
      out[ch] = { positions, normals, colors, uvs, indices };
    }
    this._data = out;
    return out;
  }
}
