export const LAYER_ORDER = ["terrain", "road", "water", "plant", "building", "furniture", "character", "collision", "interaction", "light", "effect"];

export function rotatedSize(item, rot) {
  const turn = Number(rot);
  if (!item || ![0, 90, 180, 270].includes(turn)) return null;
  if (!Array.isArray(item.rotations) || !item.rotations.includes(turn)) return null;
  const swap = turn === 90 || turn === 270;
  return { w: swap ? item.h : item.w, h: swap ? item.w : item.h, rot: turn };
}
function cellsFor(x, y, w, h) {
  const cells = [];
  for (let dy = 0; dy < h; dy += 1) for (let dx = 0; dx < w; dx += 1) cells.push({ x: x + dx, y: y + dy });
  return cells;
}
function coversCell(block, x, y) {
  return x >= block.x && y >= block.y && x < block.x + block.w && y < block.y + block.h;
}
export function placementIssue(spec) {
  const size = rotatedSize(spec.item, spec.rot);
  if (!size) return "这个方向不能转。";
  if (!spec.item.maps.includes(spec.mapId)) return "这件东西不能放在这张场景。";
  if (!Number.isInteger(spec.x) || !Number.isInteger(spec.y)) return "只能放在格子上。";
  const map = spec.maps && spec.maps[spec.mapId];
  if (!map) return "没有这张地图。";
  const cells = cellsFor(spec.x, spec.y, size.w, size.h);
  if (cells.some((cell) => cell.x < 0 || cell.y < 0 || cell.x >= map.cols || cell.y >= map.rows)) return "已经到可放置范围外面了。";
  if (cells.some((cell) => (spec.blockers || []).some((block) => coversCell(block, cell.x, cell.y)))) return "这里有东西挡着。";
  for (const other of spec.placed || []) {
    if (other.id === spec.ignoreId || other.mapId !== spec.mapId) continue;
    const otherItem = spec.catalogById && spec.catalogById.get(other.itemId);
    const otherSize = otherItem && rotatedSize(otherItem, other.rot);
    if (!otherSize) continue;
    const used = new Set(cellsFor(other.x, other.y, otherSize.w, otherSize.h).map((cell) => cell.x + ":" + cell.y));
    if (cells.some((cell) => used.has(cell.x + ":" + cell.y))) return "和已经放下的东西重叠了。";
  }
  if (spec.terrain && spec.item.kind !== "bridge") {
    for (const cell of cells) {
      const t = spec.terrain.cellAt(cell.x, cell.y);
      if ((t.t === "water" || t.pass === "water") && t.link !== "deck") return "不能放在水里。";
      if (t.pass === "block" && t.link !== "deck") return "这块地放不了东西。";
    }
  }
  return "";
}

const painters = {};

export function registerPainter(shape, painter) {
  painters[shape] = painter;
}

function hash(text) {
  let n = 2166136261;
  for (let i = 0; i < text.length; i += 1) n = Math.imul(n ^ text.charCodeAt(i), 16777619);
  return n >>> 0;
}

export const LOOK = {
  ink: "#5c4636",
  cream: "#f6f0e4",
  leaf: "#6e8f62",
  gold: "#e2c27a",
  pink: "#e3b7c0",
  water: "#87cdbf"
};

const lookPref = { quality: "full", motion: "auto", garland: false };
const sceneLook = {
  light: 1,
  night: false,
  season: "spring",
  leaf: LOOK.leaf,
  sky: "#efe4d4",
  weather: "clear",
  still: false,
  simple: false,
  phase: "noon",
  particle: 1,
  sway: 0,
  garland: false,
  festival: ""
};

export const FESTIVALS = [
  { month: 1, day: 1, name: "元旦" },
  { month: 2, day: 14, name: "情人节" },
  { month: 12, day: 24, name: "冬日" },
  { month: 12, day: 25, name: "冬日" }
];

function shifted(now) {
  return new Date(Number(now) + 8 * 3600 * 1000);
}

export function dayLight(now) {
  const clock = shifted(now);
  const minutes = clock.getUTCHours() * 60 + clock.getUTCMinutes();
  const rise = 6 * 60;
  const high = 12 * 60;
  const dusk = 17 * 60 + 30;
  const dark = 19 * 60 + 30;
  let light = 0.22;
  if (minutes >= rise && minutes < high) light = 0.22 + 0.78 * ((minutes - rise) / (high - rise));
  else if (minutes >= high && minutes < dusk) light = 1;
  else if (minutes >= dusk && minutes < dark) light = 1 - 0.78 * ((minutes - dusk) / (dark - dusk));
  return { minutes, light, night: light < 0.46 };
}

export function phaseOf(now) {
  const minutes = dayLight(now).minutes;
  if (minutes >= 300 && minutes < 600) return { id: "dawn", name: "清晨" };
  if (minutes >= 600 && minutes < 960) return { id: "noon", name: "正午" };
  if (minutes >= 960 && minutes < 1170) return { id: "dusk", name: "黄昏" };
  return { id: "night", name: "夜晚" };
}

export function seasonOf(now) {
  const month = shifted(now).getUTCMonth() + 1;
  if (month === 12 || month <= 2) return { id: "winter", name: "冬", leaf: "#7f8f78", sky: "#d7e0da" };
  if (month <= 5) return { id: "spring", name: "春", leaf: "#7ea36a", sky: "#e7f0df" };
  if (month <= 8) return { id: "summer", name: "夏", leaf: "#5f8a52", sky: "#e4f0e2" };
  return { id: "autumn", name: "秋", leaf: "#c4a15a", sky: "#f3e6cf" };
}

export function weatherOf(now) {
  const clock = shifted(now);
  const key = clock.getUTCFullYear() * 1000 + (clock.getUTCMonth() + 1) * 50 + clock.getUTCDate();
  const roll = key % 7;
  if (seasonOf(now).id === "winter" && (roll === 0 || roll === 1)) return { id: "snow", name: "雪" };
  if (roll === 2 || roll === 3) return { id: "rain", name: "雨" };
  return { id: "clear", name: "晴" };
}

export function festivalOf(now) {
  const clock = shifted(now);
  const month = clock.getUTCMonth() + 1;
  const day = clock.getUTCDate();
  return FESTIVALS.find((item) => item.month === month && item.day === day) || null;
}

export function readLook(storage) {
  let parsed = {};
  try { parsed = JSON.parse((storage && storage.getItem && storage.getItem("orbit-world-look-v1")) || "{}"); } catch (error) { parsed = {}; }
  return {
    quality: parsed.quality === "low" ? "low" : parsed.quality === "mid" ? "mid" : "full",
    motion: parsed.motion === "reduce" || parsed.motion === "full" ? parsed.motion : "auto"
  };
}

function reduced() {
  if (lookPref.motion === "reduce") return true;
  if (lookPref.motion === "full") return false;
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function applyLook(now) {
  const light = dayLight(now);
  const season = seasonOf(now);
  const weather = weatherOf(now);
  const festival = festivalOf(now);
  sceneLook.light = light.light;
  sceneLook.night = light.night;
  sceneLook.season = season.id;
  sceneLook.leaf = season.leaf;
  sceneLook.sky = season.sky;
  sceneLook.weather = weather.id;
  sceneLook.festival = festival ? festival.name : "";
  sceneLook.still = reduced();
  sceneLook.simple = lookPref.quality === "low";
  sceneLook.particle = lookPref.quality === "low" ? 0 : lookPref.quality === "mid" ? 0.5 : 1;
  sceneLook.phase = phaseOf(now).id;
  sceneLook.sway = sceneLook.still || sceneLook.simple ? 0 : Math.sin(Number(now) / 700);
  sceneLook.garland = !!lookPref.garland || !!festival;
}

function paintSky(ctx, width, height, outdoor) {
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  const night = sceneLook.night ? 1 - sceneLook.light : 0;
  sky.addColorStop(0, sceneLook.night ? "#24343c" : sceneLook.sky);
  // 第 18.2.1 阶段：渐变底端由奶油色改为与场景衔接的柔和草甸绿——围合层
  // 之外只剩极小余量时，露出的也是"远处的草地"而不是空白底色。
  sky.addColorStop(1, night > 0.4 ? "#3c342c" : "#9db98a");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  // 第 18.2.1 阶段：远景幕布（仅户外场景）。等距菱形的四角天然填不满
  // 矩形画布，顶部两角与底部余量用两层远山/林线剪影 + 一层近景草甸
  // 衔接：剪影是屏幕空间的静态波形带（确定性正弦叠加，无逐帧成本），
  // 世界岛屿画在其上，交界处自然被岛屿北缘林带遮住——"空白"从此是
  // 有层次的远景而不是纯色。夜间自动压暗成夜山。
  if (!outdoor) return;
  const ridge = (baseY, amp, freq, phase, style) => {
    ctx.fillStyle = style;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    for (let x = 0; x <= width; x += 14) {
      const y = baseY + Math.sin(x * freq + phase) * amp + Math.sin(x * freq * 2.7 + phase * 1.7) * amp * 0.45;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(width, 0);
    ctx.closePath();
    ctx.fill();
  };
  if (sceneLook.night) {
    ridge(height * 0.20, height * 0.045, 0.006, 1.3, "rgba(38,54,48,0.55)");
    ridge(height * 0.30, height * 0.055, 0.011, 4.1, "rgba(28,42,36,0.65)");
  } else {
    ridge(height * 0.20, height * 0.045, 0.006, 1.3, "rgba(126,150,118,0.50)");
    ridge(height * 0.30, height * 0.055, 0.011, 4.1, "rgba(101,133,90,0.62)");
    // 底部近景草甸：岛屿南缘之外的余量做成虚化的前景草地。
    ctx.fillStyle = "rgba(110,140,92,0.30)";
    ctx.beginPath();
    ctx.moveTo(0, height);
    for (let x = 0; x <= width; x += 14) {
      const y = height * 0.94 + Math.sin(x * 0.009 + 2.2) * height * 0.012;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fill();
  }
}

function paintAir(ctx, width, height, now) {
  if (sceneLook.simple || sceneLook.still || sceneLook.weather === "clear") return;
  const snow = sceneLook.weather === "snow";
  const total = Math.round(24 * (sceneLook.particle == null ? 1 : sceneLook.particle));
  ctx.save();
  ctx.strokeStyle = snow ? "rgba(255,255,255,.82)" : "rgba(90,120,130,.42)";
  ctx.lineWidth = snow ? 2 : 1;
  for (let i = 0; i < total; i += 1) {
    const x = (i * 97 + (snow ? 0 : 12)) % width;
    const y = (i * 53 + now * (snow ? 0.03 : 0.16)) % height;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (snow ? 0 : 2), y + (snow ? 2 : 9));
    ctx.stroke();
  }
  ctx.restore();
}

function paintGarland(ctx, width) {
  if (!sceneLook.garland || sceneLook.simple) return;
  ctx.save();
  for (let i = 0; i < 8; i += 1) {
    ctx.fillStyle = i % 2 ? LOOK.gold : LOOK.pink;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(24 + i * ((width - 48) / 7), 18 + (i % 2) * 6, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function airCount(look) {
  if (!look || look.simple || look.still || !look.weather || look.weather === "clear") return 0;
  const scale = look.particle == null ? 1 : look.particle;
  return Math.round(24 * scale);
}

function paintMist(ctx, width, height, now) {
  if (sceneLook.simple) return;
  const still = sceneLook.still;
  ctx.save();
  for (let i = 0; i < 4; i += 1) {
    const drift = still ? i * 173 : (now / 90 + i * 173) % (width + 480);
    const x = drift - 240 + (i % 2) * 60;
    const y = height * (0.52 + (i % 3) * 0.13);
    const r = width * (0.34 + (i % 3) * 0.09);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, "rgba(255,252,246,0.10)");
    g.addColorStop(1, "rgba(255,252,246,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
function paintFireflies(ctx, width, height, now) {
  if (sceneLook.simple || sceneLook.particle <= 0) return;
  const still = sceneLook.still;
  ctx.save();
  for (let i = 0; i < 14; i += 1) {
    const seed = i * 97.13;
    const bx = ((seed * 37) % 100) / 100 * width;
    const by = height * 0.3 + ((seed * 53) % 100) / 100 * height * 0.42;
    const wx = still ? 0 : Math.sin(now / 1700 + seed) * 16;
    const wy = still ? 0 : Math.cos(now / 1300 + seed * 1.7) * 10;
    const tw = still ? 0.5 : 0.35 + 0.3 * (0.5 + 0.5 * Math.sin(now / 620 + seed * 3.1));
    ctx.fillStyle = "rgba(255,233,138," + (tw * 0.3).toFixed(3) + ")";
    ctx.beginPath();
    ctx.arc(bx + wx, by + wy, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,240,170," + tw.toFixed(3) + ")";
    ctx.beginPath();
    ctx.arc(bx + wx, by + wy, 1.7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
function paintPhase(ctx, width, height) {
  // 第 18.2 阶段：去「大面积纯色覆盖」模拟昼夜——整屏单色只留极低的底色
  // 微调，时段感改由方向渐变（清晨顶部暖染、黄昏左上暖阳、夜晚自上而下
  // 的深蓝渐变）+ 局部光源（窗光/灯晕/萤火虫）+ 清晨雾层共同完成。
  const now = performance.now();
  if (sceneLook.phase === "dawn") {
    ctx.save();
    ctx.fillStyle = "rgba(255,176,120,0.05)";
    ctx.fillRect(0, 0, width, height);
    const top = ctx.createLinearGradient(0, 0, 0, height * 0.7);
    top.addColorStop(0, "rgba(255,196,150,0.10)");
    top.addColorStop(1, "rgba(255,196,150,0)");
    ctx.fillStyle = top;
    ctx.fillRect(0, 0, width, height * 0.7);
    ctx.restore();
    paintMist(ctx, width, height, now);
  }
  if (sceneLook.phase === "dusk") {
    ctx.save();
    ctx.fillStyle = "rgba(255,138,64,0.05)";
    ctx.fillRect(0, 0, width, height);
    const sun = ctx.createRadialGradient(width * 0.16, height * 0.1, 0, width * 0.16, height * 0.1, width * 0.85);
    sun.addColorStop(0, "rgba(255,170,90,0.20)");
    sun.addColorStop(1, "rgba(255,170,90,0)");
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }
  if (sceneLook.light <= 0.92) {
    ctx.save();
    const depth = (1 - sceneLook.light) * 0.34;
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, "rgba(22,32,52," + depth.toFixed(3) + ")");
    grad.addColorStop(1, "rgba(22,32,52," + (depth * 0.5).toFixed(3) + ")");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }
  if (sceneLook.phase === "night") paintFireflies(ctx, width, height, now);
}
function paintSmoke(ctx, cx, cy, scale, now) {
  if (sceneLook.still || sceneLook.simple) return;
  const count = sceneLook.particle >= 1 ? 4 : 2;
  ctx.save();
  for (let i = 0; i < count; i += 1) {
    const t = ((now / 4200) + i / count) % 1;
    const x = cx + t * 14 * scale + Math.sin(now / 900 + i * 1.7) * 2 * scale;
    const y = cy - t * 34 * scale;
    const r = (2.5 + t * 7) * scale;
    ctx.globalAlpha = (1 - t) * 0.32;
    ctx.fillStyle = "#fdfaf4";
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}
function depth(object) {
  if (object.layer === "terrain") return 0;
  if (object.layer === "road") return 1;
  if (object.layer === "water") return 2;
  if (object.layer === "light") return 8000 + (object.z || 0);
  if (object.layer === "effect") return 9000 + (object.z || 0);
  if (object.layer === "collision" || object.layer === "interaction") return 10000;
  return 100 + (object.y + object.h) * 10 + (object.z || 0) / 100;
}
export function sortObjects(objects) {
  return objects.slice().sort((a, b) => depth(a) - depth(b) || String(a.id).localeCompare(String(b.id)));
}
export function cullObjects(objects, view) {
  return objects.filter((item) => item.x < view.x + view.w && item.x + item.w > view.x && item.y < view.y + view.h && item.y + item.h > view.y);
}
export function viewOf(camera, width, height, tile) {
  const zoom = camera.zoom || 1;
  return { x: camera.x, y: camera.y, w: width / (tile * zoom), h: height / (tile * zoom) };
}
export function hitTest(objects, x, y) {
  const hits = objects.filter((item) => x >= item.x && y >= item.y && x < item.x + item.w && y < item.y + item.h);
  const interaction = hits.filter((item) => item.layer === "interaction");
  const pool = interaction.length ? interaction : hits.filter((item) => !["collision", "light", "effect", "terrain", "road"].includes(item.layer));
  pool.sort((a, b) => depth(b) - depth(a));
  return pool[0] || null;
}
// ---------------------------------------------------------------------------
// 第 17.2 阶段：2.5D 等距渲染适配（内联自 src/render-iso.mjs，该文件仍是单一事实
// 来源与测试对象；本文件以 Text 方式下发，浏览器端不能新增模块导入，故内联一份，
// 修改 render-iso.mjs 时必须同步这里）。世界坐标（格子）不变：寻路、碰撞、双人
// 同步与存档都只认格子坐标，投影只影响绘制与输入逆变换。
export const TILE_W = 96;
export const TILE_H = 48;
export const LEVEL_H = 24;

const ISO_LAYER_RANK = {
  terrain: 0, road: 1, water: 2, plant: 3, building: 4, furniture: 5,
  character: 6, collision: 7, interaction: 8, light: 9, effect: 10
};

export function project(x, y, z) {
  const zz = Number(z) || 0;
  return {
    sx: (x - y) * (TILE_W / 2),
    sy: (x + y) * (TILE_H / 2) - zz * LEVEL_H
  };
}

export function unproject(sx, sy) {
  const a = sx / (TILE_W / 2);
  const b = sy / (TILE_H / 2);
  return { x: (a + b) / 2, y: (b - a) / 2 };
}

export function depthKey(object) {
  const w = Number(object.w) || 0;
  const h = Number(object.h) || 0;
  const base = (Number(object.x) || 0) + w / 2 + (Number(object.y) || 0) + h;
  const zTweak = (Number(object.z) || 0) * 0.001;
  const rank = ISO_LAYER_RANK[object.layer] != null ? ISO_LAYER_RANK[object.layer] : 0;
  return base + zTweak + rank * 0.01;
}

export function anchorFor(object) {
  const cellsW = Number(object.iw != null ? object.iw : object.w) || 1;
  const w = cellsW * TILE_W;
  const aspect = Number(object.aspect) > 0 ? Number(object.aspect) : 1;
  const h = w * aspect;
  const ow = Number(object.w) || 1;
  const oh = Number(object.h) || 1;
  const z = Number(object.z) || 0;
  const center = project((Number(object.x) || 0) + ow / 2, (Number(object.y) || 0) + oh / 2, z);
  const bottom = project((Number(object.x) || 0) + ow, (Number(object.y) || 0) + oh, z);
  return {
    dx: center.sx - w / 2,
    dy: bottom.sy - h,
    w,
    h,
    bottom: { sx: center.sx, sy: bottom.sy }
  };
}

export function applyCam(point, cam) {
  const zoom = Number(cam && cam.zoom) > 0 ? Number(cam.zoom) : 1;
  return {
    sx: (point.sx - (Number(cam && cam.x) || 0)) * zoom + (Number(cam && cam.cx) || 0),
    sy: (point.sy - (Number(cam && cam.y) || 0)) * zoom + (Number(cam && cam.cy) || 0)
  };
}

export function screenToWorld(sx, sy, cam) {
  const zoom = Number(cam && cam.zoom) > 0 ? Number(cam.zoom) : 1;
  const wx = (sx - (Number(cam && cam.cx) || 0)) / zoom + (Number(cam && cam.x) || 0);
  const wy = (sy - (Number(cam && cam.cy) || 0)) / zoom + (Number(cam && cam.y) || 0);
  return unproject(wx, wy);
}

// ---------------------------------------------------------------------------
// 第 17.4 阶段：多层立体地形规则（内联自 src/terrain-rules.mjs，该文件仍是单一
// 事实来源与测试对象；服务端 world.js 直接 import terrain-rules.mjs 做规范化，
// 两处规则必须保持一致）。地形缺省即全平地 z=0，与 17.4 之前行为等价。
export const TERRAIN_TYPES = ["grass", "water", "road", "soil", "sand"];
export const TERRAIN_LINKS = ["none", "stairs", "ramp", "deck"];
export const TERRAIN_DEFAULT_CELL = Object.freeze({
  t: "grass", z: 0, top: "grass", face: "soil", pass: "walk", link: "none", deckPeak: 0.85
});

function clampZ(value) {
  const z = Math.round(Number(value));
  if (!Number.isFinite(z)) return 0;
  return Math.min(3, Math.max(0, z));
}

function normalizeCell(raw, base) {
  const cell = Object.assign({}, base || TERRAIN_DEFAULT_CELL);
  if (!raw || typeof raw !== "object") return cell;
  if (TERRAIN_TYPES.includes(raw.t)) cell.t = raw.t;
  if (raw.z != null) cell.z = clampZ(raw.z);
  if (typeof raw.top === "string" && raw.top) cell.top = raw.top;
  if (typeof raw.face === "string" && raw.face) cell.face = raw.face;
  if (raw.pass === "walk" || raw.pass === "block" || raw.pass === "water") cell.pass = raw.pass;
  if (TERRAIN_LINKS.includes(raw.link)) cell.link = raw.link;
  if (Number.isFinite(Number(raw.deckPeak))) cell.deckPeak = Math.min(2, Math.max(0, Number(raw.deckPeak)));
  if (cell.t === "water" && raw.pass == null) cell.pass = "water";
  return cell;
}

// 把任意来源的地形数据（对象 / JSON 字符串 / 空）规范化成
// { version, default, cells }；无效或为空时返回 null（表示全默认平地）。
export function normalizeTerrain(raw) {
  let data = raw;
  if (typeof data === "string") {
    if (!data.trim()) return null;
    try { data = JSON.parse(data); } catch { return null; }
  }
  if (!data || typeof data !== "object") return null;
  const def = normalizeCell(data.default, null);
  const cells = {};
  if (data.cells && typeof data.cells === "object") {
    for (const [key, value] of Object.entries(data.cells)) {
      const match = /^(-?\d+),(-?\d+)$/.exec(key);
      if (!match) continue;
      cells[Number(match[1]) + "," + Number(match[2])] = normalizeCell(value, def);
    }
  }
  return { version: 1, default: def, cells };
}

// 解析一张地图的地形：map = { cols, rows, terrain }（terrain 为 normalizeTerrain
// 的结果、原始对象或 JSON 字符串均可）。返回查询接口对象。
export function parseTerrain(map) {
  const cols = Math.max(0, Math.floor(Number(map && map.cols) || 0));
  const rows = Math.max(0, Math.floor(Number(map && map.rows) || 0));
  const data = normalizeTerrain(map && map.terrain);
  const def = data ? data.default : Object.assign({}, TERRAIN_DEFAULT_CELL);
  const cells = new Map();
  let maxZ = def.z;
  let hasFeatures = false;
  if (data) {
    for (const [key, cell] of Object.entries(data.cells)) {
      cells.set(key, cell);
      if (cell.z > maxZ) maxZ = cell.z;
      if (cell.z !== def.z || cell.t !== def.t || cell.link !== def.link || cell.pass !== def.pass) hasFeatures = true;
    }
  }
  const inBounds = (x, y) => x >= 0 && y >= 0 && x < cols && y < rows;
  function cellAt(x, y) {
    const gx = Math.floor(Number(x));
    const gy = Math.floor(Number(y));
    if (!inBounds(gx, gy)) return def;
    return cells.get(gx + "," + gy) || def;
  }
  function heightAt(x, y) {
    return cellAt(x, y).z;
  }
  function isWater(x, y) {
    const cell = cellAt(x, y);
    return cell.t === "water" || cell.pass === "water";
  }
  function isDeck(x, y) {
    return cellAt(x, y).link === "deck";
  }
  // deck 格的桥面高度（层，可为小数）：沿桥身较长方向按正弦拱形插值，
  // 两端与岸齐平、桥心最高。x/y 为连续世界坐标。
  function deckHeightAt(x, y) {
    const gx = Math.floor(Number(x));
    const gy = Math.floor(Number(y));
    const cell = cellAt(gx, gy);
    if (cell.link !== "deck") return cell.z;
    let x0 = gx;
    let x1 = gx;
    while (cellAt(x0 - 1, gy).link === "deck") x0 -= 1;
    while (cellAt(x1 + 1, gy).link === "deck") x1 += 1;
    let y0 = gy;
    let y1 = gy;
    while (cellAt(gx, y0 - 1).link === "deck") y0 -= 1;
    while (cellAt(gx, y1 + 1).link === "deck") y1 += 1;
    const runX = x1 - x0 + 1;
    const runY = y1 - y0 + 1;
    let t;
    if (runX >= runY) t = (Number(x) - x0) / runX;
    else t = (Number(y) - y0) / runY;
    t = Math.min(1, Math.max(0, t));
    return cell.z + cell.deckPeak * Math.sin(Math.PI * t);
  }
  // 连续坐标处的有效高度：deck 格用桥面高度，其余用格子高度。
  function effectiveHeightAt(x, y) {
    const cell = cellAt(x, y);
    if (cell.link === "deck") return deckHeightAt(x, y);
    return cell.z;
  }
  return {
    cols, rows, default: def, maxZ, hasFeatures,
    inBounds, cellAt, heightAt, isWater, isDeck, deckHeightAt, effectiveHeightAt
  };
}

// 与 buildGrid 兼容的阻挡网格：water/block 格为 true，deck 格强制 false
// （桥面覆盖水面）。物体阻挡由调用方另行叠加。
export function buildTerrainGrid(terrain, cols, rows) {
  const blocked = Array.from({ length: rows }, () => Array(cols).fill(false));
  if (!terrain) return blocked;
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const cell = terrain.cellAt(x, y);
      if (cell.link === "deck") { blocked[y][x] = false; continue; }
      if (cell.pass === "block" || cell.pass === "water" || cell.t === "water") blocked[y][x] = true;
    }
  }
  return blocked;
}

// 相邻两格之间能否步行跨越（from/to 为整数格坐标）：
// - 任一格出界、水面（非 deck）或 block 不可；
// - 有效高度差 <= 0.51 视为同层可走（deck 拱面连续过渡包含在内）；
// - 高度差在 1 层附近（<= 1.51）时，必须任一格 link 为 stairs/ramp/deck；
// - 高度差 >= 2 层（悬崖）永远不可。
export function canStep(terrain, from, to) {
  if (!terrain) return false;
  if (!terrain.inBounds(from.x, from.y) || !terrain.inBounds(to.x, to.y)) return false;
  const a = terrain.cellAt(from.x, from.y);
  const b = terrain.cellAt(to.x, to.y);
  const aDeck = a.link === "deck";
  const bDeck = b.link === "deck";
  if ((b.t === "water" || b.pass === "water") && !bDeck) return false;
  if ((a.t === "water" || a.pass === "water") && !aDeck) return false;
  if (b.pass === "block" && !bDeck) return false;
  if (a.pass === "block" && !aDeck) return false;
  const ha = terrain.effectiveHeightAt(from.x + 0.5, from.y + 0.5);
  const hb = terrain.effectiveHeightAt(to.x + 0.5, to.y + 0.5);
  const diff = Math.abs(ha - hb);
  if (diff <= 0.51) return true;
  if (diff <= 1.51 && (a.link === "stairs" || a.link === "ramp" || b.link === "stairs" || b.link === "ramp" || aDeck || bDeck)) return true;
  return false;
}

// 地形 + 物体联合寻路（A*，四方向）。blockedObjects 为 buildGrid 风格的
// 物体阻挡网格（可为 null）。返回 { ok, path } 或 { ok:false, reason }，
// 与 findPath 的返回风格一致；路径为整数格序列（含起点与终点），不做平滑
// （地形台阶/桥面不能被直线平滑抄近路）。
export function findTerrainPath(terrain, blockedObjects, start, goal) {
  const cols = terrain ? terrain.cols : 0;
  const rows = terrain ? terrain.rows : 0;
  const inside = (p) => p.x >= 0 && p.y >= 0 && p.x < cols && p.y < rows;
  if (!inside(start) || !inside(goal)) return { ok: false, reason: "bounds" };
  const objectBlocked = (x, y) => !!(blockedObjects && blockedObjects[y] && blockedObjects[y][x]);
  const goalCell = terrain.cellAt(goal.x, goal.y);
  if (objectBlocked(goal.x, goal.y)) return { ok: false, reason: "blocked" };
  if ((goalCell.t === "water" || goalCell.pass === "water") && goalCell.link !== "deck") return { ok: false, reason: "blocked" };
  if (goalCell.pass === "block" && goalCell.link !== "deck") return { ok: false, reason: "blocked" };
  if (start.x === goal.x && start.y === goal.y) return { ok: true, path: [{ x: start.x, y: start.y }] };
  const key = (x, y) => y * cols + x;
  const open = [{ x: start.x, y: start.y, g: 0, f: Math.abs(goal.x - start.x) + Math.abs(goal.y - start.y) }];
  const came = new Map();
  const best = new Map([[key(start.x, start.y), 0]]);
  const seen = new Set();
  while (open.length) {
    open.sort((a, b) => a.f - b.f);
    const current = open.shift();
    const id = key(current.x, current.y);
    if (seen.has(id)) continue;
    seen.add(id);
    if (current.x === goal.x && current.y === goal.y) {
      const path = [{ x: goal.x, y: goal.y }];
      let cursor = id;
      while (came.has(cursor)) {
        cursor = came.get(cursor);
        path.push({ x: cursor % cols, y: Math.floor(cursor / cols) });
      }
      path.reverse();
      return { ok: true, path };
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nextCell = { x: current.x + dx, y: current.y + dy };
      if (!inside(nextCell)) continue;
      if (objectBlocked(nextCell.x, nextCell.y)) continue;
      if (!canStep(terrain, current, nextCell)) continue;
      const g = current.g + 1;
      const nid = key(nextCell.x, nextCell.y);
      if (best.has(nid) && best.get(nid) <= g) continue;
      best.set(nid, g);
      came.set(nid, id);
      open.push({ x: nextCell.x, y: nextCell.y, g, f: g + Math.abs(goal.x - nextCell.x) + Math.abs(goal.y - nextCell.y) });
    }
  }
  return { ok: false, reason: "unreachable" };
}

function pointInDiamond(wx, wy, x, y, z) {
  const t = project(x, y, z);
  const r = project(x + 1, y, z);
  const b = project(x + 1, y + 1, z);
  const l = project(x, y + 1, z);
  const pts = [t, r, b, l];
  let sign = 0;
  for (let i = 0; i < 4; i += 1) {
    const p = pts[i];
    const q = pts[(i + 1) % 4];
    const cross = (q.sx - p.sx) * (wy - p.sy) - (q.sy - p.sy) * (wx - p.sx);
    if (Math.abs(cross) < 1e-9) continue;
    const s = cross > 0 ? 1 : -1;
    if (sign === 0) sign = s;
    else if (s !== sign) return false;
  }
  return true;
}

// 高度感知命中：屏幕坐标 -> 世界坐标。逐格按其高度层投影菱形做包含判定，
// 命中多格时取 z 最高者（高地优先），同高取更靠南（x+y 大）者。
// sx/sy 为画布内像素坐标，cam 与 applyCam/screenToWorld 同规格。
// 返回 { x, y, z }（x/y 为该高度层平面上的连续世界坐标，已夹进命中格）。
export function screenToWorldH(sx, sy, cam, terrain) {
  const zoom = Number(cam && cam.zoom) > 0 ? Number(cam.zoom) : 1;
  const wx = (sx - (Number(cam && cam.cx) || 0)) / zoom + (Number(cam && cam.x) || 0);
  const wy = (sy - (Number(cam && cam.cy) || 0)) / zoom + (Number(cam && cam.y) || 0);
  if (!terrain || !terrain.hasFeatures) {
    const flat = unproject(wx, wy);
    return { x: flat.x, y: flat.y, z: 0 };
  }
  let best = null;
  for (let y = 0; y < terrain.rows; y += 1) {
    for (let x = 0; x < terrain.cols; x += 1) {
      const cell = terrain.cellAt(x, y);
      const z = cell.link === "deck" ? terrain.deckHeightAt(x + 0.5, y + 0.5) : cell.z;
      if (!pointInDiamond(wx, wy, x, y, z)) continue;
      const score = z * 1000 + (x + y);
      if (!best || score > best.score) best = { x, y, z, score };
    }
  }
  if (!best) {
    const flat = unproject(wx, wy);
    return { x: flat.x, y: flat.y, z: 0 };
  }
  const local = unproject(wx, wy + best.z * LEVEL_H);
  return {
    x: Math.min(best.x + 0.999, Math.max(best.x, local.x)),
    y: Math.min(best.y + 0.999, Math.max(best.y, local.y)),
    z: best.z
  };
}

// 第 17.5 阶段（内联同版）：与 build-rules.mjs 同语义的有效地形合并、
// 连通性预判与桥/台阶预判。客户端只做预判，服务端最终裁决。
const TERRAIN_DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export function effectiveTerrainData(baseTerrain, edits, placed, catalogById, mapId) {
  const base = normalizeTerrain(baseTerrain);
  const def = base ? base.default : Object.assign({}, TERRAIN_DEFAULT_CELL);
  const cells = {};
  if (base) for (const [key, cell] of Object.entries(base.cells)) cells[key] = Object.assign({}, cell);
  const applyCell = (key, patch) => {
    const cell = Object.assign({}, cells[key] || def);
    if (patch.z != null && Number.isFinite(Number(patch.z))) cell.z = Math.min(3, Math.max(0, Math.round(Number(patch.z))));
    if (patch.t && TERRAIN_TYPES.includes(patch.t)) {
      cell.t = patch.t;
      if (patch.t === "water") cell.pass = "water";
      else if (cell.pass === "water") cell.pass = "walk";
    }
    if (patch.link && TERRAIN_LINKS.includes(patch.link)) cell.link = patch.link;
    if (patch.pass === "walk" || patch.pass === "block" || patch.pass === "water") cell.pass = patch.pass;
    cells[key] = cell;
  };
  if (edits && typeof edits === "object") {
    for (const [key, patch] of Object.entries(edits)) {
      if (!/^-?\d+,-?\d+$/.test(key) || !patch || typeof patch !== "object") continue;
      applyCell(key, patch);
    }
  }
  for (const entry of placed || []) {
    if (!entry || entry.mapId !== mapId) continue;
    const item = catalogById && catalogById.get(entry.itemId);
    if (!item || (item.kind !== "bridge" && item.kind !== "stairs")) continue;
    const size = rotatedSize(item, entry.rot);
    if (!size) continue;
    for (const cell of cellsFor(entry.x, entry.y, size.w, size.h)) {
      if (item.kind === "bridge") applyCell(cell.x + "," + cell.y, { link: "deck", pass: "walk" });
      else applyCell(cell.x + "," + cell.y, { link: "stairs" });
    }
  }
  return { version: 1, default: def, cells };
}
export function objectGridFor(map, blockers, placed, catalogById, mapId, ignoreId) {
  const grid = Array.from({ length: map.rows }, () => Array(map.cols).fill(false));
  const mark = (x, y, w, h) => {
    for (let dy = 0; dy < h; dy += 1) {
      for (let dx = 0; dx < w; dx += 1) {
        const gx = x + dx;
        const gy = y + dy;
        if (gx >= 0 && gy >= 0 && gx < map.cols && gy < map.rows) grid[gy][gx] = true;
      }
    }
  };
  for (const block of blockers || []) mark(block.x, block.y, block.w, block.h);
  for (const entry of placed || []) {
    if (!entry || entry.id === ignoreId || entry.mapId !== mapId) continue;
    const item = catalogById && catalogById.get(entry.itemId);
    if (!item || !item.blocks) continue;
    const size = rotatedSize(item, entry.rot);
    if (size) mark(entry.x, entry.y, size.w, size.h);
  }
  return grid;
}
export function floodVisited(parsed, grid, door) {
  const visited = new Set();
  if (!door || !parsed) return visited;
  visited.add(door.x + "," + door.y);
  const queue = [{ x: door.x, y: door.y }];
  while (queue.length) {
    const cur = queue.shift();
    for (const [dx, dy] of TERRAIN_DIRS) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      const key = nx + "," + ny;
      if (visited.has(key)) continue;
      if (nx < 0 || ny < 0 || nx >= parsed.cols || ny >= parsed.rows) continue;
      if (grid[ny][nx]) continue;
      if (!canStep(parsed, cur, { x: nx, y: ny })) continue;
      visited.add(key);
      queue.push({ x: nx, y: ny });
    }
  }
  return visited;
}
export function connectivityIssue(parsed, grid, pack, placed, catalogById, mapId, full, beforeVisited) {
  const door = pack && pack.door;
  if (!door || !parsed) return "";
  const visited = floodVisited(parsed, grid, door);
  const wasReachable = (key) => !beforeVisited || beforeVisited.has(key);
  void full;
  for (const point of (pack && pack.points) || []) {
    const key = point.x + "," + point.y;
    if (wasReachable(key) && !visited.has(key)) return "这样改会把重要的地方隔开。";
  }
  for (const entry of placed || []) {
    if (!entry || entry.mapId !== mapId) continue;
    const item = catalogById && catalogById.get(entry.itemId);
    if (!item) continue;
    const size = rotatedSize(item, entry.rot);
    if (!size) continue;
    const cells = cellsFor(entry.x, entry.y, size.w, size.h);
    if (!item.blocks) {
      if (cells.some((cell) => wasReachable(cell.x + "," + cell.y) && !visited.has(cell.x + "," + cell.y))) return "这样改会把已经放下的东西隔开。";
      continue;
    }
    const around = new Set();
    for (const cell of cells) {
      for (const [dx, dy] of TERRAIN_DIRS) {
        const nx = cell.x + dx;
        const ny = cell.y + dy;
        if (nx < 0 || ny < 0 || nx >= parsed.cols || ny >= parsed.rows) continue;
        if (cells.some((other) => other.x === nx && other.y === ny)) continue;
        around.add(nx + "," + ny);
      }
    }
    const reachableBefore = [...around].some((key) => wasReachable(key));
    if (around.size && reachableBefore && ![...around].some((key) => visited.has(key))) return "这样改会把已经放下的东西隔开。";
  }
  return "";
}
export function bridgeIssue(parsed, item, x, y, rot) {
  const size = rotatedSize(item, rot);
  if (!size) return "这个方向不能转。";
  const cells = cellsFor(x, y, size.w, size.h);
  for (const cell of cells) {
    const t = parsed.cellAt(cell.x, cell.y);
    if (!((t.t === "water" || t.pass === "water") || t.link === "deck")) return "桥只能架在水面上。";
  }
  const baseZ = parsed.cellAt(cells[0].x, cells[0].y).z;
  const ends = size.w >= size.h
    ? [{ x: x - 1, y }, { x: x + size.w, y }]
    : [{ x, y: y - 1 }, { x, y: y + size.h }];
  for (const end of ends) {
    if (!parsed.inBounds(end.x, end.y)) return "桥的一头没有落到岸上。";
    const t = parsed.cellAt(end.x, end.y);
    if (t.t === "water" || t.pass === "water" || t.pass === "block") return "桥的一头没有落到岸上。";
    if (Math.abs(t.z - baseZ) > 1) return "桥的两头和岸的高差太大了。";
  }
  return "";
}
export function stairsIssue(parsed, x, y) {
  const cell = parsed.cellAt(x, y);
  if (cell.t === "water" || cell.pass === "water") return "台阶不能放在水里。";
  for (const [dx, dy] of TERRAIN_DIRS) {
    const nx = x + dx;
    const ny = y + dy;
    if (!parsed.inBounds(nx, ny)) continue;
    if (Math.abs(parsed.cellAt(nx, ny).z - cell.z) === 1) return "";
  }
  return "台阶要放在有一格落差的边上。";
}

// 渲染模式解析：URL 参数 view > localStorage > 默认 iso。
export function resolveViewMode(search, stored) {
  let fromUrl = "";
  try { fromUrl = new URLSearchParams(search || "").get("view") || ""; } catch { fromUrl = ""; }
  if (fromUrl === "iso" || fromUrl === "flat") return fromUrl;
  if (stored === "iso" || stored === "flat") return stored;
  return "iso";
}

export function isoAssetHref(id) {
  return "/world/assets/" + id + ".webp";
}

// 第 17.5 阶段：住宅外观随情侣建造阶段（doc.stage）选图，游客/无 doc 时 0。
export const HOUSE_STAGE_IDS = ["building_house_starter_01", "building_house_garden_01", "building_house_villa_01", "building_house_manor_01"];

// shape/kind -> 资产映射（与 src/assets/manifest.json 对应）。
// iwPerCell = 图片宽占格数（按物体占格宽 1 格计），实际 iw = iwPerCell × 物体 w。
// 第 18.1 阶段：出生位按 id 后缀识别（slot-a/slot-b 或 <map>-slot-a/-slot-b），
// 使版本化模板（yard-2 的 y2-slot-a/y2-slot-b）与 yard-1 共用同一套语义。
export function slotRole(object) {
  const id = (object && object.id) || "";
  if (id === "slot-a" || id.endsWith("-slot-a")) return "a";
  if (id === "slot-b" || id.endsWith("-slot-b")) return "b";
  return "";
}

export const ISO_ASSET_MAP = {
  house: { id: "building_house_starter_01", iwPerCell: 1.15 },
  workshop: { id: "building_workshop_01", iwPerCell: 1.15 },
  bench: { id: "prop_bench_01", iwPerCell: 0.95 },
  mailbox: { id: "prop_mailbox_01", iwPerCell: 0.8 },
  planter: { id: "plant_flowerbed_01", iwPerCell: 1.6 },
  flower: { id: "plant_flowerbed_01", iwPerCell: 1.1 },
  lamp: { id: "prop_lamp_garden_01", iwPerCell: 0.7 },
  fence: { id: "prop_fence_wood_01", iwPerCell: 1.1 },
  table: { id: "prop_table_chair_01", iwPerCell: 1.4 },
  chair: { id: "prop_table_chair_01", iwPerCell: 1.2 },
  nest: { id: "prop_catbed_01", iwPerCell: 1 },
  shed: { id: "building_warehouse_01", iwPerCell: 1.15 },
  greenhouse: { id: "building_greenhouse_01", iwPerCell: 1.15 },
  pavilion: { id: "building_pavilion_01", iwPerCell: 1.15 },
  cathouse: { id: "building_cathouse_01", iwPerCell: 1.15 },
  bed: { id: "prop_bed_01", iwPerCell: 1.0 },
  sofa: { id: "prop_sofa_01", iwPerCell: 0.95 },
  shelf: { id: "prop_shelf_01", iwPerCell: 0.95 },
  kitchen: { id: "prop_kitchen_01", iwPerCell: 0.95 },
  oak: { id: "plant_tree_oak_01", iwPerCell: 1.6 },
  bush: { id: "plant_bush_01", iwPerCell: 1.05 },
  rock: { id: "prop_rock_01", iwPerCell: 1.2 },
  stairs: { id: "prop_stairs_wood_01", iwPerCell: 1.0 },
  slope: { id: "terrain_slope_01", iwPerCell: 1.4 },
  waterfall: { id: "terrain_waterfall_01", iwPerCell: 1.5 },
  cliff: { id: "terrain_cliff_01", iwPerCell: 1.0 },
  bridge: { id: "prop_bridge_wood_01", iwPerCell: 0.9, deckLine: { base: 0.655, dip: 0.14 } },
  "bridge-stone": { id: "prop_bridge_stone_01", iwPerCell: 0.9, deckLine: { base: 0.655, dip: 0.14 } }
};

// 第 17.3 阶段：建造物品旋转 90/270 时的侧向变体（iw 为绝对占格宽）。
// 缺变体的物品保持原图（在 isoAssetFor 里按 built + rot 命中）。
export const ISO_ROT_VARIANTS = {
  bench: { id: "prop_bench_side_01", iw: 1.9 },
  fence: { id: "prop_fence_wood_y_01", iw: 1.1 }
};

const ISO_TREES = [
  { id: "plant_tree_fruit_round_01", iwPerCell: 1.5 },
  { id: "plant_tree_pine_01", iwPerCell: 1.3 },
  { id: "plant_tree_willow_01", iwPerCell: 1.7 },
  { id: "plant_tree_oak_01", iwPerCell: 1.6 }
];

// 第 18.2.1 阶段：核心植被的季节变体（秋季暖叶/冬季积雪枯枝，由既有
// 原创图程序化调色生成，实测图入 assets 并登记 manifest）。只在绘制期
// （isoObjectBox）按 sceneLook.season 替换，不改 isoAssetFor 的基础映射，
// 规则/集成测试看到的资产 id 不变。春/夏沿用原图。
export const ISO_SEASON_VARIANTS = {
  plant_tree_oak_01: { autumn: "plant_tree_oak_01_autumn", winter: "plant_tree_oak_01_winter" },
  plant_tree_pine_01: { autumn: "plant_tree_pine_01_autumn", winter: "plant_tree_pine_01_winter" },
  plant_tree_fruit_round_01: { autumn: "plant_tree_fruit_round_01_autumn", winter: "plant_tree_fruit_round_01_winter" },
  plant_tree_willow_01: { autumn: "plant_tree_willow_01_autumn", winter: "plant_tree_willow_01_winter" },
  plant_bush_01: { autumn: "plant_bush_01_autumn", winter: "plant_bush_01_winter" }
};

// 物体 -> iso 图片资产（无映射返回 null，调用方回退原 painter，保证未覆盖物体不消失）。
export function isoAssetFor(object) {
  if (!object) return null;
  if (object.id === "pet-bell") {
    // 第 18.2.1 阶段：猫绘制缩放 0.9 → 0.36（原与人物等高）。
    // 第 18.2.1 第二轮校准：人物 iw 提升至 1.1 后，猫微调为 0.35——按可见
    // 像素实测猫/人高比 sit 0.319 / walk 0.334，落入 design-tokens 的
    // 0.25–0.4（第一轮以旧人物高计为 0.401/0.419，超上限）。仅绘制尺寸。
    return { id: "char_cat_sit_front", href: isoAssetHref("char_cat_sit_front"), iw: 0.35 };
  }
  const art = object.art || {};
  if (object.layer === "character" && (object.kind === "person" || art.shape === "person")) {
    // 角色只有正面帧（idle/walk 两帧，按 mover 姿势切换），移动时不翻转。
    // slot-b 与联机对方用女孩帧，其余用男孩帧。
    const girl = slotRole(object) === "b" || object.id === "remote-partner";
    const moving = object.pose && (object.pose.state === "walk" || object.pose.state === "run");
    const id = (girl ? "char_girl_" : "char_boy_") + (moving ? "walk" : "idle") + "_front";
    // 第 18.2.1 第二轮校准：人物 iw 0.9 → 1.1。可见像素实测：人物高
    // 79.2 → 96.8 世界 px，住宅门洞高 ≈121.9 世界 px（门叶 106 img px ×
    // 绘制比 1.15），人/门高比 0.65 → 0.794，落入 design-tokens 的
    // 0.75–0.95。仅绘制尺寸，碰撞/坐标/锚点不变。
    return { id, href: isoAssetHref(id), iw: 1.1 };
  }
  if (art.source === "image" && art.href) {
    return { id: "", href: art.href, iw: Number(art.iw) > 0 ? Number(art.iw) : (Number(object.w) || 1) };
  }
  const shape = art.shape || "";
  if (shape === "tree") {
    const pick = object.id === "vis-tree" ? ISO_TREES[0] : ISO_TREES[hash(String(object.id || "")) % ISO_TREES.length];
    return { id: pick.id, href: isoAssetHref(pick.id), iw: pick.iwPerCell * (Number(object.w) || 1) };
  }
  if (object.built && (object.rot === 90 || object.rot === 270)) {
    const variant = ISO_ROT_VARIANTS[shape] || ISO_ROT_VARIANTS[object.kind] || null;
    if (variant) return { id: variant.id, href: isoAssetHref(variant.id), iw: variant.iw };
  }
  const entry = ISO_ASSET_MAP[shape] || ISO_ASSET_MAP[object.kind] || null;
  if (!entry) return null;
  const out = { id: entry.id, href: isoAssetHref(entry.id), iw: entry.iwPerCell * (Number(object.w) || 1) };
  if (entry.deckLine) out.deckLine = entry.deckLine;
  return out;
}

// 桥面（deck）物体判定：art.deck / shape=bridge / kind=bridge。
export function isoIsDeck(object) {
  if (!object) return false;
  const art = object.art || {};
  return !!(art.deck || art.shape === "bridge" || object.kind === "bridge");
}

// 第 17.3 阶段：角色/宠物多帧选帧。按 mover 的 facing（s/n/e/w）与 pose 状态选帧组：
// walk 四方向 4 帧循环（约 8fps，按传入时间步进）、run 正面用 run 帧组、其余方向
// 用 walk 帧组加速（约 12fps）、动作姿势（sit/wave/hug/hand/use 等）用单帧、
// idle 用对应方向静止帧（呼吸由绘制层做轻微纵向伸缩）。右向帧为左向的镜像
// 素材文件（manifest 标 mirrored），绘制时不需要再翻转。无帧的对象返回 null，
// 调用方回退 isoAssetFor / 原 painter。now 为毫秒时间戳（performance.now）。
const ISO_DIR_OF_FACING = { s: "front", n: "back", e: "right", w: "left" };
function isoFrameOf(id) {
  // 人物帧统一 iw 1.1（与 isoAssetFor 人物分支一致，见彼处第二轮校准注）。
  return { id, href: isoAssetHref(id), iw: 1.1 };
}
export function isoFrameFor(object, now) {
  if (!object) return null;
  const t = Number(now) || 0;
  if (object.id === "pet-bell") {
    // 第 18.2.1 阶段：猫帧统一缩放（仅绘制尺寸）；第二轮校准 0.36 → 0.35
    // （配合人物 iw 1.1，猫/人高比实测 0.32–0.33，见 isoAssetFor 注）。
    const catFrame = (id) => { const f = isoFrameOf(id); f.iw = 0.35; return f; };
    const pose = (object.art && object.art.pose) || "idle";
    if (pose === "sleep") return catFrame("char_cat_sleep");
    if (pose === "eat") return catFrame("char_cat_eat");
    if (pose === "play") return catFrame("char_cat_play");
    if (pose === "pet") return catFrame("char_cat_pet");
    if (pose === "walk") return catFrame("char_cat_walk_" + (Math.floor(t / 125) % 4));
    return catFrame("char_cat_sit_front");
  }
  const art = object.art || {};
  if (object.layer === "character" && (object.kind === "person" || art.shape === "person")) {
    const who = slotRole(object) === "b" || object.id === "remote-partner" ? "char_girl_" : "char_boy_";
    const pose = object.pose || { state: "idle", facing: "s" };
    const dir = ISO_DIR_OF_FACING[pose.facing] || "front";
    if (pose.state === "walk") return isoFrameOf(who + "walk_" + dir + "_" + (Math.floor(t / 125) % 4));
    if (pose.state === "run") {
      if (dir === "front") return isoFrameOf(who + "run_front_" + (Math.floor(t / 84) % 4));
      return isoFrameOf(who + "walk_" + dir + "_" + (Math.floor(t / 84) % 4));
    }
    if (pose.state === "sit") return isoFrameOf(who + "sit");
    if (pose.state === "wave") return isoFrameOf(who + "wave");
    if (pose.state === "hug") return isoFrameOf(who + "hug");
    if (pose.state === "hand") return isoFrameOf(who + "hold");
    if (pose.state === "water" || pose.state === "watering") return isoFrameOf(who + "watering");
    if (pose.state === "fish" || pose.state === "fishing") return isoFrameOf(who + "fishing");
    if (pose.state === "build") return isoFrameOf(who + "build");
    if (pose.state === "photo") return isoFrameOf(who + "wave");
    return isoFrameOf(who + "idle_" + dir);
  }
  return null;
}

export function buildGrid(cols, rows, objects) {
  const blocked = Array.from({ length: rows }, () => Array(cols).fill(false));
  for (const object of objects) {
    if (!object.blocks && object.layer !== "collision") continue;
    const x0 = Math.max(0, Math.floor(object.x));
    const y0 = Math.max(0, Math.floor(object.y));
    const x1 = Math.min(cols - 1, Math.ceil(object.x + object.w) - 1);
    const y1 = Math.min(rows - 1, Math.ceil(object.y + object.h) - 1);
    for (let y = y0; y <= y1; y += 1) for (let x = x0; x <= x1; x += 1) blocked[y][x] = true;
  }
  return blocked;
}
export function segmentBlocked(blocked, a, b) {
  const rows = blocked.length;
  const cols = blocked[0].length;
  const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * 8));
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const x = a.x + (b.x - a.x) * t;
    const y = a.y + (b.y - a.y) * t;
    const x0 = Math.max(0, Math.floor(x + 0.001));
    const y0 = Math.max(0, Math.floor(y + 0.001));
    const x1 = Math.min(cols - 1, Math.floor(x + 0.999));
    const y1 = Math.min(rows - 1, Math.floor(y + 0.999));
    for (let cy = y0; cy <= y1; cy += 1) {
      for (let cx = x0; cx <= x1; cx += 1) if (blocked[cy][cx]) return true;
    }
  }
  return false;
}
export function smoothPath(blocked, points) {
  if (points.length < 3) return points.slice();
  const out = [points[0]];
  let anchor = 0;
  while (anchor < points.length - 1) {
    let next = anchor + 1;
    for (let i = points.length - 1; i > anchor + 1; i -= 1) {
      if (!segmentBlocked(blocked, points[anchor], points[i])) {
        next = i;
        break;
      }
    }
    out.push(points[next]);
    anchor = next;
  }
  return out;
}
export function findPath(blocked, start, goal) {
  const rows = blocked.length;
  const cols = blocked[0].length;
  const inside = (point) => point.x >= 0 && point.y >= 0 && point.x < cols && point.y < rows;
  if (!inside(start) || !inside(goal)) return { ok: false, reason: "bounds" };
  if (blocked[goal.y][goal.x] || blocked[start.y][start.x]) return { ok: false, reason: "blocked" };
  if (start.x === goal.x && start.y === goal.y) return { ok: true, path: [{ x: start.x, y: start.y }] };
  const key = (x, y) => y * cols + x;
  const open = [{ x: start.x, y: start.y, g: 0, f: Math.abs(goal.x - start.x) + Math.abs(goal.y - start.y) }];
  const came = new Map();
  const best = new Map([[key(start.x, start.y), 0]]);
  const seen = new Set();
  while (open.length) {
    open.sort((a, b) => a.f - b.f);
    const current = open.shift();
    const id = key(current.x, current.y);
    if (seen.has(id)) continue;
    seen.add(id);
    if (current.x === goal.x && current.y === goal.y) {
      const path = [{ x: goal.x, y: goal.y }];
      let cursor = id;
      while (came.has(cursor)) {
        cursor = came.get(cursor);
        path.push({ x: cursor % cols, y: Math.floor(cursor / cols) });
      }
      path.reverse();
      return { ok: true, path: smoothPath(blocked, path) };
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = current.x + dx;
      const y = current.y + dy;
      if (!inside({ x, y }) || blocked[y][x]) continue;
      const g = current.g + 1;
      const next = key(x, y);
      if (best.has(next) && best.get(next) <= g) continue;
      best.set(next, g);
      came.set(next, id);
      open.push({ x, y, g, f: g + Math.abs(goal.x - x) + Math.abs(goal.y - y) });
    }
  }
  return { ok: false, reason: "unreachable" };
}
export function createMover(blocked, actor, config) {
  const speed = Number(config && config.speed) > 0 ? Number(config.speed) : 2.4;
  const runAt = Number(config && config.runAt) > 0 ? Number(config.runAt) : 4;
  // 第 17.4 阶段：可选的寻路覆盖（iso 模式传 findTerrainPath 闭包）；缺省仍用 findPath。
  const pathfind = config && typeof config.findPath === "function" ? config.findPath : findPath;
  const motion = { state: "idle", facing: "s", frame: 0, points: [], cursor: 0, goal: null, speed, runAt };
  let overlay = null;
  function pose() {
    actor.pose = overlay
      ? { state: overlay.state, facing: overlay.facing || motion.facing, frame: motion.frame }
      : { state: motion.state, facing: motion.facing, frame: motion.frame };
    return actor.pose;
  }
  function face(dx, dy) {
    if (Math.abs(dx) > Math.abs(dy)) motion.facing = dx > 0 ? "e" : "w";
    else if (dy !== 0) motion.facing = dy > 0 ? "s" : "n";
  }
  pose();
  return {
    motion,
    command(x, y) {
      const goal = { x: Math.floor(x), y: Math.floor(y) };
      const start = { x: Math.floor(actor.x + actor.w / 2), y: Math.floor(actor.y + actor.h / 2) };
      const found = pathfind(blocked, start, goal);
      if (!found.ok) return found;
      const points = [{ x: actor.x, y: actor.y }];
      for (const point of found.path) {
        if (point.x === start.x && point.y === start.y) continue;
        points.push(point);
      }
      overlay = null;
      motion.points = points;
      motion.cursor = 0;
      motion.goal = goal;
      motion.state = points.length < 2 ? "idle" : speed >= runAt ? "run" : "walk";
      pose();
      return {
        ok: true,
        path: found.path,
        state: motion.state,
        arrived: motion.state === "idle",
        intent: { kind: "move", x: actor.x, y: actor.y, goal, path: found.path, speed, state: motion.state }
      };
    },
    cancel() {
      motion.points = [];
      motion.cursor = 0;
      motion.goal = null;
      motion.state = "idle";
      pose();
    },
    setPose(next) {
      overlay = next;
      if (next && next.facing) motion.facing = next.facing;
      pose();
    },
    tick(dt) {
      if (motion.state === "idle" || motion.points.length < 2) return pose();
      let remain = motion.speed * dt;
      while (remain > 0 && motion.cursor < motion.points.length - 1) {
        const next = motion.points[motion.cursor + 1];
        const dx = next.x - actor.x;
        const dy = next.y - actor.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 0.001) {
          motion.cursor += 1;
          continue;
        }
        face(dx, dy);
        const step = Math.min(remain, dist);
        actor.x += dx / dist * step;
        actor.y += dy / dist * step;
        motion.frame += step * (motion.state === "run" ? 6 : 4);
        remain -= step;
        if (step >= dist - 0.0001) motion.cursor += 1;
      }
      if (motion.cursor >= motion.points.length - 1) motion.state = "idle";
      return pose();
    }
  };
}

export const ACTIONS = {
  enter: { label: "进入", pose: "use", kind: "scene" },
  leave: { label: "离开", pose: "use", kind: "scene" },
  sit: { label: "坐下", pose: "sit", kind: "occupy" },
  stand: { label: "起身", pose: "idle", kind: "release" },
  receive: { label: "收取信件", pose: "idle", kind: "life", place: "letters" },
  send: { label: "寄出信件", pose: "idle", kind: "life", place: "letters" },
  memorial: { label: "查看纪念", pose: "use", kind: "memorial" },
  checkin: { label: "打卡", pose: "idle", kind: "life", place: "field" },
  soil: { label: "查看土壤", pose: "use", kind: "soil" },
  plant: { label: "种植", pose: "idle", kind: "farm" },
  pet: { label: "看猫咪", pose: "idle", kind: "pet" },
  lamp: { label: "开关灯", pose: "use", kind: "lamp" },
  photos: { label: "查看照片", pose: "idle", kind: "life", place: "memories" },
  wish: { label: "看看愿望", pose: "idle", kind: "life", place: "wish" },
  square: { label: "看看约定", pose: "idle", kind: "life", place: "town" },
  build: { label: "打开建造", pose: "idle", kind: "mode" },
  craft: { label: "打开工作台", pose: "idle", kind: "farm" }
};

function cloneState(state) {
  return JSON.parse(JSON.stringify(state || {}));
}
export function asInteractable(object) {
  const raw = object && object.interact;
  if (!raw || !raw.type || object.layer !== "interaction") return null;
  const spot = raw.spot && Number.isFinite(Number(raw.spot.x)) && Number.isFinite(Number(raw.spot.y))
    ? { x: Number(raw.spot.x), y: Number(raw.spot.y) }
    : { x: object.x, y: object.y + object.h };
  const actions = Array.isArray(raw.actions) ? raw.actions.filter((id) => ACTIONS[id]) : [];
  return {
    id: object.id,
    type: raw.type,
    name: object.name || raw.type,
    x: object.x,
    y: object.y,
    w: object.w,
    h: object.h,
    spot,
    distance: Number(raw.distance) > 0 ? Number(raw.distance) : 0.8,
    hint: Number(raw.hint) > 0 ? Number(raw.hint) : 1.8,
    actions,
    state: cloneState(raw.state),
    permission: raw.permission === "bound" ? "bound" : "any",
    visual: raw.visual || "",
    light: raw.light || "",
    facing: raw.facing || "s",
    capacity: Number(raw.capacity) > 0 ? Number(raw.capacity) : 0
  };
}
export function listInteractables(objects) {
  return (objects || []).map(asInteractable).filter(Boolean);
}
export function distanceTo(actor, item) {
  const ax = actor.x + (actor.w || 1) / 2;
  const ay = actor.y + (actor.h || 1) / 2;
  return Math.hypot(ax - (item.spot.x + 0.5), ay - (item.spot.y + 0.5));
}
function actionLabel(item, actionId) {
  if (actionId === "lamp") return item.state && item.state.on ? "关灯" : "开灯";
  return (ACTIONS[actionId] && ACTIONS[actionId].label) || actionId;
}
export function memorialLines(relation) {
  if (typeof relation === "string") relation = { state: relation };
  const state = relation && relation.state || "guest";
  if (state === "guest") return ["还没有登录。", "匹配之后，这里才会显示你们的纪念日。"];
  if (state !== "bound" || !relation.home) return ["还没有匹配。", "这里不会编一段纪念日。"];
  const home = relation.home;
  const lines = [(home.name || "你们的空间") + " · " + (home.daysLabel || "相伴天数") + " " + (home.days == null ? "还没有天数" : home.days)];
  lines.push(relation.activity && relation.activity.text ? relation.activity.text : "还没有共同记录。");
  return lines;
}
export function soilLines(state) {
  const plots = state && Array.isArray(state.plots) ? state.plots : [];
  if (!plots.length) return ["还没有地块记录。", "苗长在两个人自己的田里。"];
  return plots.map((plot) => (plot.name || "地块") + "：" + (plot.crop ? plot.crop : "空着") + "，土是" + (plot.soil || "未记录")).concat(["苗长在两个人自己的田里。"]);
}
export function availability(item, actionId, ctx) {
  const spec = ACTIONS[actionId];
  const label = actionLabel(item, actionId);
  const relationState = ctx.relation && typeof ctx.relation === "object" ? ctx.relation.state : ctx.relation || "guest";
  const row = { id: actionId, enabled: false, pending: false, label, reason: "没有这个动作。" };
  if (!spec || !item.actions.includes(actionId)) return row;
  if (item.permission === "bound" && relationState !== "bound") return Object.assign(row, { pending: spec.kind === "pending", reason: "匹配之后才能使用。" });
  if (ctx.distance > item.distance) return Object.assign(row, { pending: spec.kind === "pending", reason: "离得太远了。" });
  if (spec.kind === "occupy" && item.state.occupiedBy && item.state.occupiedBy !== ctx.actorId) return Object.assign(row, { reason: "这里有人了。" });
  if (spec.kind === "occupy" && item.state.occupiedBy === ctx.actorId) return Object.assign(row, { reason: "已经坐在这里。" });
  if ((spec.kind === "scene" || spec.kind === "occupy") && ctx.holdingId && ctx.holdingId !== item.id) return Object.assign(row, { reason: "先起来再走。" });
  if (spec.kind === "release" && item.state.occupiedBy !== ctx.actorId) return Object.assign(row, { reason: "没有坐在这里。" });
  if (spec.kind === "pending") return Object.assign(row, { enabled: true, pending: true, reason: "待开发" });
  return Object.assign(row, { enabled: true, reason: "" });
}
export function performAction(item, actionId, ctx) {
  const gate = availability(item, actionId, ctx);
  const base = { action: actionId, objectId: item.id, pending: gate.pending, lines: [], pose: "idle", nextState: cloneState(item.state), holdingId: ctx.holdingId || "", scene: "", spawn: null };
  if (!gate.enabled) {
    const code = gate.reason === "这里有人了。" ? "OCCUPIED" : gate.reason.includes("先") || gate.reason.includes("已经") || gate.reason.includes("没有坐") ? "CONFLICT" : gate.reason === "离得太远了。" ? "FAR" : gate.reason === "匹配之后才能使用。" ? "DENY" : "DENY";
    return Object.assign(base, { ok: false, code, message: gate.reason });
  }
  if (gate.pending) {
    return Object.assign(base, { ok: false, code: "PENDING", pending: true, message: item.name + "的「" + gate.label + "」还没有接入，不会当成已经完成。" });
  }
  const spec = ACTIONS[actionId];
  const next = cloneState(item.state);
  if (spec.kind === "occupy") {
    next.occupiedBy = ctx.actorId;
    return Object.assign(base, { ok: true, code: "OK", message: "坐下了。", pose: "sit", nextState: next, holdingId: item.id });
  }
  if (spec.kind === "release") {
    next.occupiedBy = null;
    return Object.assign(base, { ok: true, code: "OK", message: "起来了。", pose: "idle", nextState: next, holdingId: "" });
  }
  if (spec.kind === "lamp") {
    next.on = !next.on;
    return Object.assign(base, { ok: true, code: "OK", message: next.on ? "灯现在是亮的。这次画面里有效，还没有写入共享空间。" : "灯现在是灭的。这次画面里有效，还没有写入共享空间。", pose: "use", nextState: next, lines: ["开关只留在这次画面里。"] });
  }
  if (spec.kind === "scene") {
    if (!next.scene) return Object.assign(base, { ok: false, code: "DENY", message: "这扇门还没有连到另一张地图。" });
    return Object.assign(base, {
      ok: true,
      code: "OK",
      message: actionId === "leave" ? "回到庭院。" : "进到屋里。",
      pose: "use",
      nextState: next,
      scene: next.scene,
      spawn: next.spawn || null
    });
  }
  if (spec.kind === "memorial") {
    return Object.assign(base, { ok: true, code: "OK", message: "这是现在能读到的纪念信息。", pose: "use", lines: memorialLines(ctx.relation) });
  }
  if (spec.kind === "soil") {
    return Object.assign(base, { ok: true, code: "OK", message: "这是现在的土壤记录。", pose: "use", lines: soilLines(item.state) });
  }
  if (spec.kind === "farm") {
    const message = actionId === "craft" ? "工作台可以慢慢做东西。" : "田里的苗是两个人一起种的。";
    return Object.assign(base, { ok: true, code: "OK", message, pose: "idle", mode: "farm" });
  }
  if (spec.kind === "mode") {
    return Object.assign(base, { ok: true, code: "OK", message: "可以开始布置了。", pose: "idle", mode: true });
  }
  if (spec.kind === "pet") {
    const relationState = ctx.relation && typeof ctx.relation === "object" ? ctx.relation.state : ctx.relation || "guest";
    if (relationState !== "bound") return Object.assign(base, { ok: false, code: "DENY", message: "匹配之后才能一起养猫。" });
    return Object.assign(base, { ok: true, code: "OK", message: "这只猫是两个人一起养的。", pose: "idle", mode: "pet" });
  }
  if (spec.kind === "life") {
    const relationState = ctx.relation && typeof ctx.relation === "object" ? ctx.relation.state : ctx.relation || "guest";
    if (relationState !== "bound") return Object.assign(base, { ok: false, code: "DENY", message: "匹配之后才能一起记录。" });
    return Object.assign(base, { ok: true, code: "OK", message: "打开" + spec.label + "。还没有写入新的内容。", pose: "idle", mode: "life", place: spec.place });
  }
  return Object.assign(base, { ok: false, code: "DENY", message: "没有这个动作。" });
}
export function hintText(item) {
  const first = item.actions.find((id) => ACTIONS[id] && ACTIONS[id].kind !== "release") || item.actions[0];
  if (!first) return item.name;
  const spec = ACTIONS[first];
  if (spec.kind === "pending") return item.name + " · 待开发";
  return item.name + " · " + actionLabel(item, first);
}
export function createVisit(objects) {
  const memory = new Map();
  const events = [];
  let items = [];
  let phase = "idle";
  let targetId = "";
  let holdingId = "";
  function emit(type, extra) {
    const event = Object.assign({ type, objectId: targetId, action: "" }, extra || {});
    events.push(event);
    if (events.length > 40) events.shift();
    return event;
  }
  function itemOf(id) {
    return items.find((item) => item.id === id) || null;
  }
  function remember(item) {
    const saved = memory.get(item.id);
    if (!saved) return;
    item.state = cloneState(saved);
    if (item.state.occupiedBy) item.state.occupiedBy = null;
  }
  function rebuild(list) {
    items = listInteractables(list);
    for (const item of items) remember(item);
    phase = "idle";
    targetId = "";
    holdingId = "";
  }
  rebuild(objects);
  return {
    events,
    rebuild,
    item: itemOf,
    snapshot() {
      const current = itemOf(targetId);
      return {
        phase,
        targetId,
        holdingId,
        hint: "",
        target: current,
        events: events.slice(),
        items: items.map((item) => ({ id: item.id, type: item.type, state: cloneState(item.state) }))
      };
    },
    approach(id) {
      const item = itemOf(id);
      if (!item) return { ok: false, code: "DENY", message: "这里没有可交互的对象。" };
      if (holdingId && holdingId !== id) {
        return emit("conflict", { ok: false, code: "CONFLICT", objectId: id, message: "先从现在的位置起来。" });
      }
      phase = "approach";
      targetId = id;
      return emit("approach", { ok: true, code: "APPROACH", objectId: id, message: "走向" + item.name + "。", spot: item.spot });
    },
    arrive(actor) {
      const item = itemOf(targetId);
      if (!item || phase !== "approach") return null;
      const distance = distanceTo(actor, item);
      if (distance > item.distance) {
        phase = "idle";
        targetId = "";
        return emit("deny", { ok: false, code: "FAR", objectId: item.id, message: "还没走到跟前。" });
      }
      phase = "ready";
      return emit("arrive", { ok: true, code: "ARRIVE", objectId: item.id, message: item.name, facing: item.facing });
    },
    act(actionId, actor, relation) {
      const item = itemOf(targetId);
      if (!item || phase !== "ready") return { ok: false, code: "CONFLICT", message: "还没有站到跟前。" };
      const result = performAction(item, actionId, {
        actorId: actor.id,
        relation,
        distance: distanceTo(actor, item),
        holdingId
      });
      if (result.ok) {
        item.state = result.nextState;
        memory.set(item.id, cloneState(item.state));
        holdingId = result.holdingId || "";
        if (result.scene) {
          phase = "idle";
          targetId = "";
        }
      }
      return emit(result.pending ? "pending" : result.ok ? "act" : result.code === "OCCUPIED" || result.code === "CONFLICT" ? "conflict" : "deny", result);
    },
    cancel() {
      const item = itemOf(holdingId);
      if (item && item.state.occupiedBy) {
        item.state = Object.assign(cloneState(item.state), { occupiedBy: null });
        memory.set(item.id, cloneState(item.state));
      }
      holdingId = "";
      phase = "idle";
      const previous = targetId;
      targetId = "";
      return emit("cancel", { ok: true, code: "CANCEL", objectId: previous, message: "停在这里。" });
    },
    hint(actor) {
      if (phase !== "idle" || !actor) return null;
      let best = null;
      let bestDistance = Infinity;
      for (const item of items) {
        const distance = distanceTo(actor, item);
        if (distance <= item.hint && distance < bestDistance) {
          best = item;
          bestDistance = distance;
        }
      }
      if (!best) return null;
      return { id: best.id, visual: best.visual, text: hintText(best), x: best.x + best.w / 2, y: best.y };
    },
    panel(actor, relation) {
      const item = itemOf(targetId);
      if (!item || phase !== "ready" || !actor) return null;
      const distance = distanceTo(actor, item);
      const ctx = { actorId: actor.id, relation: relation && relation.state || "guest", distance, holdingId };
      return {
        id: item.id,
        title: item.name,
        type: item.type,
        lines: [],
        actions: item.actions.map((id) => availability(item, id, ctx))
      };
    }
  };
}

function round(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}
function ink(ctx, art, width) {
  ctx.strokeStyle = art.ink || "#6d5a49";
  ctx.lineWidth = Math.max(1, width);
  ctx.stroke();
}

registerPainter("grass", (ctx, x, y, w, h, art, object) => {
  const n = hash(object.id);
  const paper = sceneLook.season === "winter" ? "#e7eeea" : sceneLook.season === "autumn" ? "#f3e6cf" : "#e7f0df";
  ctx.fillStyle = n % 2 ? (art.fill || "#d7e4c4") : paper;
  ctx.fillRect(x, y, w + 1, h + 1);
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = art.ink || sceneLook.leaf || LOOK.leaf;
  ctx.fillRect(x + (n % 7), y + (n % 5), 2, 2);
  ctx.globalAlpha = 1;
  if (sceneLook.simple || sceneLook.sway === 0) return;
  ctx.strokeStyle = "rgba(255,252,244,.7)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  const lean = sceneLook.sway * 4;
  ctx.moveTo(x + w * 0.28, y + h * 0.72);
  ctx.quadraticCurveTo(x + w * 0.28 + lean, y + h * 0.42, x + w * 0.34 + lean, y + h * 0.22);
  ctx.moveTo(x + w * 0.64, y + h * 0.76);
  ctx.quadraticCurveTo(x + w * 0.64 + lean, y + h * 0.48, x + w * 0.7 + lean, y + h * 0.3);
  ctx.stroke();
});
registerPainter("stone", (ctx, x, y, w, h, art) => {
  ctx.fillStyle = art.fill || "#e7d7bc";
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = art.ink || "#b89a6a";
  ctx.lineWidth = 1;
  const step = Math.max(8, Math.floor(Math.min(w, h) / 2));
  for (let px = x + 4; px < x + w; px += step) {
    ctx.beginPath();
    ctx.moveTo(px, y + 2);
    ctx.lineTo(px, y + h - 2);
    ctx.stroke();
  }
});
registerPainter("pond", (ctx, x, y, w, h, art) => {
  ctx.fillStyle = art.fill || LOOK.water;
  round(ctx, x + 2, y + 2, w - 4, h - 4, Math.min(w, h) * 0.4);
  ctx.fill();
  ink(ctx, art, 1.4);
  const ripple = sceneLook.still || sceneLook.simple ? 0 : (performance.now() / 900) % 1;
  ctx.globalAlpha = 0.45;
  ctx.fillStyle = LOOK.cream;
  ctx.beginPath();
  ctx.ellipse(x + w * 0.38, y + h * (0.34 + ripple * 0.08), w * (0.12 + ripple * 0.08), h * 0.08, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
});
registerPainter("sprout", (ctx, x, y, w, h, art) => {
  ctx.fillStyle = art.fill || "#c9a27a";
  round(ctx, x + 3, y + 3, w - 6, h - 6, 8);
  ctx.fill();
  ctx.strokeStyle = art.ink || "#6f8b52";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + w * 0.5, y + h * 0.78);
  ctx.lineTo(x + w * 0.5, y + h * 0.42);
  ctx.moveTo(x + w * 0.5, y + h * 0.55);
  ctx.lineTo(x + w * 0.34, y + h * 0.4);
  ctx.moveTo(x + w * 0.5, y + h * 0.5);
  ctx.lineTo(x + w * 0.66, y + h * 0.36);
  ctx.stroke();
});
registerPainter("soil", (ctx, x, y, w, h, art) => {
  ctx.fillStyle = art.fill || "#c9a27a";
  round(ctx, x + 3, y + 3, w - 6, h - 6, 8);
  ctx.fill();
  ink(ctx, art, 1.2);
  ctx.strokeStyle = "#6f8b52";
  for (let i = 0; i < 4; i += 1) {
    const px = x + w * (0.22 + i * 0.16);
    ctx.beginPath();
    ctx.moveTo(px, y + h * 0.72);
    ctx.quadraticCurveTo(px + 4, y + h * 0.45, px + 1, y + h * 0.32);
    ctx.stroke();
  }
});
registerPainter("flower", (ctx, x, y, w, h, art) => {
  const colors = [LOOK.pink, LOOK.gold, "#d7c4b8"];
  const lean = sceneLook.sway * w * 0.08;
  for (let i = 0; i < 3; i += 1) {
    ctx.fillStyle = colors[i];
    ctx.beginPath();
    ctx.arc(x + w * (0.3 + i * 0.2) + lean, y + h * 0.62, Math.min(w, h) * 0.12, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = art.ink || LOOK.leaf;
  ctx.fillRect(x + w * 0.48 + lean * 0.4, y + h * 0.7, 2, h * 0.2);
});
registerPainter("house", (ctx, x, y, w, h, art) => {
  ctx.fillStyle = art.fill || "#f4e3d0";
  round(ctx, x + w * 0.12, y + h * 0.38, w * 0.76, h * 0.52, 6);
  ctx.fill();
  ink(ctx, art, 1.4);
  ctx.fillStyle = art.roof || LOOK.pink;
  ctx.beginPath();
  ctx.moveTo(x + w * 0.08, y + h * 0.42);
  ctx.lineTo(x + w * 0.5, y + h * 0.12);
  ctx.lineTo(x + w * 0.92, y + h * 0.42);
  ctx.closePath();
  ctx.fill();
  ink(ctx, art, 1.3);
  ctx.fillStyle = LOOK.ink;
  round(ctx, x + w * 0.42, y + h * 0.62, w * 0.16, h * 0.28, 3);
  ctx.fill();
  ctx.fillStyle = sceneLook.night ? LOOK.gold : LOOK.cream;
  ctx.fillRect(x + w * 0.22, y + h * 0.52, w * 0.12, h * 0.12);
  ctx.fillRect(x + w * 0.64, y + h * 0.52, w * 0.12, h * 0.12);
  if (!sceneLook.simple && !sceneLook.still) {
    const puff = (performance.now() / 1400) % 1;
    ctx.fillStyle = "rgba(246,240,228," + String(0.45 * (1 - puff)) + ")";
    ctx.beginPath();
    ctx.arc(x + w * 0.72, y + h * 0.2 - puff * h * 0.22, 3 + puff * 4, 0, Math.PI * 2);
    ctx.fill();
  }
});
registerPainter("workshop", (ctx, x, y, w, h, art) => {
  ctx.fillStyle = art.fill || "#e7d3b4";
  round(ctx, x + w * 0.08, y + h * 0.34, w * 0.84, h * 0.56, 5);
  ctx.fill();
  ink(ctx, art, 1.4);
  ctx.fillStyle = sceneLook.night ? LOOK.gold : "#c4b49a";
  ctx.fillRect(x + w * 0.14, y + h * 0.22, w * 0.72, h * 0.16);
  ctx.strokeStyle = art.ink || "#6d5a49";
  ctx.strokeRect(x + w * 0.2, y + h * 0.48, w * 0.22, h * 0.16);
});
registerPainter("bench", (ctx, x, y, w, h, art) => {
  ctx.strokeStyle = art.ink || "#8a6248";
  ctx.lineWidth = Math.max(2, h * 0.08);
  ctx.beginPath();
  ctx.moveTo(x + w * 0.12, y + h * 0.62);
  ctx.lineTo(x + w * 0.88, y + h * 0.62);
  ctx.moveTo(x + w * 0.2, y + h * 0.62);
  ctx.lineTo(x + w * 0.2, y + h * 0.84);
  ctx.moveTo(x + w * 0.8, y + h * 0.62);
  ctx.lineTo(x + w * 0.8, y + h * 0.84);
  ctx.stroke();
  ctx.fillStyle = art.fill || "#d7b089";
  round(ctx, x + w * 0.1, y + h * 0.4, w * 0.8, h * 0.16, 4);
  ctx.fill();
});
registerPainter("mailbox", (ctx, x, y, w, h, art) => {
  ctx.strokeStyle = art.ink || "#6d5a49";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + w * 0.5, y + h * 0.42);
  ctx.lineTo(x + w * 0.5, y + h * 0.86);
  ctx.stroke();
  ctx.fillStyle = art.fill || "#d98b8b";
  round(ctx, x + w * 0.22, y + h * 0.16, w * 0.56, h * 0.3, 4);
  ctx.fill();
  ink(ctx, art, 1.2);
});
registerPainter("tree", (ctx, x, y, w, h, art) => {
  ctx.fillStyle = "#8d6248";
  round(ctx, x + w * 0.42, y + h * 0.58, w * 0.16, h * 0.32, 3);
  ctx.fill();
  ctx.fillStyle = art.fill || sceneLook.leaf || LOOK.leaf;
  ctx.beginPath();
  const lean = sceneLook.sway * w * 0.05;
  ctx.arc(x + w * 0.5 + lean, y + h * 0.4, Math.min(w, h) * 0.28, 0, Math.PI * 2);
  ctx.fill();
  if (!sceneLook.simple && sceneLook.season !== "summer") {
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = sceneLook.leaf || LOOK.leaf;
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ink(ctx, art, 1.3);
});
registerPainter("catyard", (ctx, x, y, w, h, art) => {
  ctx.fillStyle = art.fill || "#f0d9c4";
  round(ctx, x + 4, y + h * 0.35, w - 8, h * 0.5, 16);
  ctx.fill();
  ink(ctx, art, 1.2);
  ctx.strokeStyle = "#d98b8b";
  ctx.beginPath();
  ctx.arc(x + w * 0.7, y + h * 0.58, Math.min(w, h) * 0.08, 0, Math.PI * 1.6);
  ctx.stroke();
});
registerPainter("person", (ctx, x, y, w, h, art, object) => {
  const pose = object.pose || { state: "idle", facing: "s", frame: 0 };
  const frames = art.frames && art.frames[pose.state + "-" + pose.facing];
  if (Array.isArray(frames) && frames.length && typeof Image !== "undefined") {
    const href = frames[Math.floor(pose.frame) % frames.length];
    if (/^(?:https:\/\/|\/)/.test(href || "")) {
      let image = images.get(href);
      if (!image) {
        image = new Image();
        image.decoding = "async";
        image.src = href;
        images.set(href, image);
      }
      if (image.complete && image.naturalWidth) {
        ctx.drawImage(image, x, y, w, h);
        return;
      }
    }
  }
  const shift = pose.facing === "e" ? w * 0.08 : pose.facing === "w" ? -w * 0.08 : 0;
  const seated = pose.state === "sit";
  const step = pose.state === "idle" || seated ? 0 : Math.sin(pose.frame) * (pose.state === "run" ? 0.16 : 0.1);
  const bodyY = seated ? 0.58 : 0.46;
  ctx.fillStyle = "#f7f1e8";
  ctx.beginPath();
  ctx.arc(x + w * 0.5 + shift, y + h * 0.3, Math.min(w, h) * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ink(ctx, art, 1.2);
  ctx.fillStyle = art.fill || "#e7c9d4";
  round(ctx, x + w * (0.34 + (pose.facing === "e" ? 0.04 : pose.facing === "w" ? -0.04 : 0)), y + h * bodyY, w * 0.32, h * (seated ? 0.2 : 0.28), 8);
  ctx.fill();
  ctx.strokeStyle = art.ink || "#7d5b45";
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (seated) {
    ctx.moveTo(x + w * 0.34, y + h * 0.78);
    ctx.lineTo(x + w * 0.68, y + h * 0.78);
  } else {
    ctx.moveTo(x + w * (0.42 - step), y + h * 0.74);
    ctx.lineTo(x + w * (0.42 - step), y + h * 0.92);
    ctx.moveTo(x + w * (0.58 + step), y + h * 0.74);
    ctx.lineTo(x + w * (0.58 + step), y + h * 0.92);
  }
  ctx.stroke();
  ctx.beginPath();
  if (pose.state === "wave") {
    const lift = 0.18 + Math.sin(pose.frame || 0) * 0.08;
    ctx.moveTo(x + w * 0.66, y + h * 0.5);
    ctx.lineTo(x + w * 0.78, y + h * (0.5 - lift));
  } else if (pose.state === "hug") {
    ctx.moveTo(x + w * 0.28, y + h * 0.56);
    ctx.lineTo(x + w * 0.72, y + h * 0.56);
  } else if (pose.state === "hand") {
    const sway = Math.sin(pose.frame || 0) * 0.04;
    ctx.moveTo(x + w * 0.34, y + h * 0.58);
    ctx.lineTo(x + w * (0.18 + sway), y + h * 0.66);
    ctx.moveTo(x + w * 0.66, y + h * 0.58);
    ctx.lineTo(x + w * (0.82 - sway), y + h * 0.66);
  } else if (pose.state === "photo") {
    ctx.moveTo(x + w * 0.36, y + h * 0.52);
    ctx.lineTo(x + w * 0.24, y + h * 0.4);
    ctx.moveTo(x + w * 0.64, y + h * 0.52);
    ctx.lineTo(x + w * 0.76, y + h * 0.4);
  }
  ctx.stroke();
  ctx.fillStyle = "#2d3142";
  ctx.font = Math.max(10, Math.floor(h * 0.2)) + "px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(object.emoji || "·", x + w * 0.5 + shift, y + h * 0.34);
});
registerPainter("glow", (ctx, x, y, w, h, art) => {
  if (art.on === false) return;
  const gradient = ctx.createRadialGradient(x + w / 2, y + h / 2, 2, x + w / 2, y + h / 2, Math.max(w, h) / 2);
  gradient.addColorStop(0, art.fill || "rgba(255,226,170,0.55)");
  gradient.addColorStop(1, "rgba(255,226,170,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(x, y, w, h);
});
registerPainter("sparkle", (ctx, x, y, w, h, art, object) => {
  const shift = object.bob || 0;
  ctx.globalAlpha = 0.75;
  ctx.fillStyle = art.fill || "#fff6d8";
  ctx.beginPath();
  ctx.arc(x + w * 0.5, y + h * 0.5 + shift, Math.max(1.5, Math.min(w, h) * 0.08), 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
});
registerPainter("wood", (ctx, x, y, w, h, art) => {
  ctx.fillStyle = art.fill || "#e7d3b8";
  ctx.fillRect(x, y, w + 1, h + 1);
  ctx.strokeStyle = art.ink || "#c4a484";
  ctx.strokeRect(x + 2, y + h * 0.5, w - 4, 1);
});
registerPainter("lamp", (ctx, x, y, w, h, art) => {
  ctx.strokeStyle = art.ink || "#6d5a49";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + w * 0.5, y + h * 0.42);
  ctx.lineTo(x + w * 0.5, y + h * 0.92);
  ctx.stroke();
  const lit = art.on === true;
  const dim = !lit && sceneLook.night;
  ctx.fillStyle = lit ? LOOK.gold : dim ? "#c4a574" : "#d9d0c4";
  ctx.beginPath();
  ctx.arc(x + w * 0.5, y + h * 0.28, Math.min(w, h) * (lit || dim ? 0.2 : 0.14), 0, Math.PI * 2);
  ctx.fill();
});
registerPainter("wall", (ctx, x, y, w, h, art) => {
  ctx.fillStyle = art.fill || "#f4efe6";
  round(ctx, x + 2, y + h * 0.2, w - 4, h * 0.62, 4);
  ctx.fill();
  ink(ctx, art, 1.2);
  ctx.strokeStyle = art.ink || "#c4b4a2";
  ctx.strokeRect(x + w * 0.18, y + h * 0.34, w * 0.22, h * 0.32);
  ctx.strokeRect(x + w * 0.56, y + h * 0.34, w * 0.22, h * 0.32);
});
registerPainter("cat", (ctx, x, y, w, h, art) => {
  ctx.fillStyle = art.fill || "#f3eee6";
  ctx.beginPath();
  ctx.arc(x + w * 0.5, y + h * 0.58, Math.min(w, h) * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ink(ctx, art, 1.2);
  ctx.beginPath();
  ctx.moveTo(x + w * 0.38, y + h * 0.42);
  ctx.lineTo(x + w * 0.32, y + h * 0.24);
  ctx.lineTo(x + w * 0.48, y + h * 0.4);
  ctx.moveTo(x + w * 0.62, y + h * 0.42);
  ctx.lineTo(x + w * 0.68, y + h * 0.24);
  ctx.lineTo(x + w * 0.52, y + h * 0.4);
  ctx.stroke();
});
registerPainter("fence", (ctx, x, y, w, h, art) => {
  ctx.fillStyle = art.fill || "#c4a484";
  ctx.fillRect(x + w * 0.18, y + h * 0.28, w * 0.12, h * 0.62);
  ctx.fillRect(x + w * 0.7, y + h * 0.28, w * 0.12, h * 0.62);
  ctx.fillRect(x + 2, y + h * 0.4, w - 4, Math.max(3, h * 0.12));
});
registerPainter("planter", (ctx, x, y, w, h, art) => {
  ctx.fillStyle = art.ink || "#8d6248";
  ctx.fillRect(x + 3, y + h * 0.45, w - 6, h * 0.4);
  ctx.fillStyle = art.fill || "#d7e4c4";
  ctx.beginPath();
  ctx.arc(x + w * 0.35, y + h * 0.38, Math.max(3, w * 0.12), 0, Math.PI * 2);
  ctx.arc(x + w * 0.62, y + h * 0.32, Math.max(3, w * 0.14), 0, Math.PI * 2);
  ctx.fill();
});
registerPainter("table", (ctx, x, y, w, h, art) => {
  ctx.fillStyle = art.fill || "#e7d3b8";
  ctx.fillRect(x + w * 0.16, y + h * 0.28, w * 0.68, h * 0.22);
  ctx.fillRect(x + w * 0.28, y + h * 0.5, w * 0.1, h * 0.32);
  ctx.fillRect(x + w * 0.62, y + h * 0.5, w * 0.1, h * 0.32);
});
registerPainter("chair", (ctx, x, y, w, h, art) => {
  ctx.fillStyle = art.fill || "#f4e3d0";
  ctx.fillRect(x + w * 0.28, y + h * 0.22, w * 0.44, h * 0.16);
  ctx.fillRect(x + w * 0.3, y + h * 0.46, w * 0.4, h * 0.14);
  ctx.fillRect(x + w * 0.34, y + h * 0.6, w * 0.08, h * 0.24);
  ctx.fillRect(x + w * 0.58, y + h * 0.6, w * 0.08, h * 0.24);
});
registerPainter("bed", (ctx, x, y, w, h, art) => {
  ctx.fillStyle = art.fill || "#f7f1ea";
  ctx.fillRect(x + 3, y + h * 0.28, w - 6, h * 0.58);
  ctx.fillStyle = art.ink || "#c9897a";
  ctx.fillRect(x + 6, y + h * 0.32, w * 0.28, h * 0.22);
});
registerPainter("sofa", (ctx, x, y, w, h, art) => {
  ctx.fillStyle = art.fill || "#e7c9d4";
  ctx.fillRect(x + 3, y + h * 0.34, w - 6, h * 0.42);
  ctx.fillRect(x + 3, y + h * 0.22, w * 0.16, h * 0.42);
  ctx.fillRect(x + w - w * 0.16 - 3, y + h * 0.22, w * 0.16, h * 0.42);
});
registerPainter("shelf", (ctx, x, y, w, h, art) => {
  ctx.fillStyle = art.fill || "#c4a484";
  ctx.fillRect(x + w * 0.22, y + h * 0.16, w * 0.56, h * 0.72);
  ctx.fillStyle = art.ink || "#5c4636";
  ctx.fillRect(x + w * 0.3, y + h * 0.3, w * 0.4, 2);
  ctx.fillRect(x + w * 0.3, y + h * 0.5, w * 0.4, 2);
  ctx.fillRect(x + w * 0.3, y + h * 0.7, w * 0.4, 2);
});
registerPainter("nest", (ctx, x, y, w, h, art) => {
  ctx.fillStyle = art.fill || "#f6d98a";
  ctx.beginPath();
  ctx.ellipse(x + w / 2, y + h * 0.58, w * 0.32, h * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = art.ink || "#8d6248";
  ctx.fillRect(x + w * 0.46, y + h * 0.42, w * 0.08, h * 0.12);
});
registerPainter("shed", (ctx, x, y, w, h, art) => {
  ctx.fillStyle = art.fill || LOOK.cream;
  ctx.fillRect(x + w * 0.16, y + h * 0.42, w * 0.68, h * 0.46);
  ctx.fillStyle = art.ink || "#7d5b45";
  ctx.beginPath();
  ctx.moveTo(x + w * 0.08, y + h * 0.44);
  ctx.lineTo(x + w / 2, y + h * 0.16);
  ctx.lineTo(x + w * 0.92, y + h * 0.44);
  ctx.fill();
});
registerPainter("marker", (ctx, x, y, w, h, art) => {
  ctx.fillStyle = art.fill || "#f7f1e8";
  ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
  ink(ctx, art, 1);
});
registerPainter("bell", (ctx, x, y, w, h, art) => {
  ctx.fillStyle = "rgba(90,70,50,0.18)";
  ctx.beginPath();
  ctx.ellipse(x + w * 0.5, y + h * 0.9, w * 0.28, h * 0.07, 0, 0, Math.PI * 2);
  ctx.fill();
  const frame = Number.isInteger(art.frame) ? art.frame : 0;
  const atlasBook = "/world/pet-atlas.png";
  if (art.atlas && art.atlas !== atlasBook) return;
  const sleep = art.pose === "sleep";
  const bob = sceneLook.still || sceneLook.simple ? 0 : Math.sin((art.anim || 0) / 280) * h * 0.04;
  const step = sceneLook.still || sceneLook.simple ? 0 : Math.sin(frame) * w * 0.04;
  const blink = sleep || frame % 4 === 2;
  const bodyY = sleep ? 0.72 : 0.62;
  ctx.fillStyle = LOOK.cream;
  ctx.beginPath();
  ctx.ellipse(x + w * 0.5 + step, y + h * bodyY + bob, w * 0.28, h * (sleep ? 0.16 : 0.22), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = LOOK.ink;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = LOOK.pink;
  ctx.beginPath();
  ctx.moveTo(x + w * (0.36) + step, y + h * (bodyY - 0.16) + bob);
  ctx.lineTo(x + w * (0.32) + step, y + h * (bodyY - 0.34) + bob);
  ctx.lineTo(x + w * (0.46) + step, y + h * (bodyY - 0.18) + bob);
  ctx.moveTo(x + w * (0.64) + step, y + h * (bodyY - 0.16) + bob);
  ctx.lineTo(x + w * (0.68) + step, y + h * (bodyY - 0.34) + bob);
  ctx.lineTo(x + w * (0.54) + step, y + h * (bodyY - 0.18) + bob);
  ctx.fill();
  ctx.fillStyle = LOOK.gold;
  ctx.beginPath();
  ctx.arc(x + w * 0.5 + step, y + h * (bodyY + 0.08) + bob, Math.max(2, w * 0.05), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = blink ? "#c9a48a" : LOOK.ink;
  ctx.beginPath();
  ctx.arc(x + w * 0.42 + step, y + h * (bodyY - 0.04) + bob, Math.max(1.5, w * 0.035), 0, Math.PI * 2);
  ctx.arc(x + w * 0.58 + step, y + h * (bodyY - 0.04) + bob, Math.max(1.5, w * 0.035), 0, Math.PI * 2);
  ctx.fill();
  if (art.accessory === "flower") {
    ctx.fillStyle = LOOK.pink;
    ctx.beginPath();
    ctx.arc(x + w * 0.68, y + h * 0.24, Math.max(3, w * 0.06), 0, Math.PI * 2);
    ctx.fill();
  }
  if (art.accessory === "ribbon") {
    ctx.fillStyle = "#d98b84";
    ctx.fillRect(x + w * 0.58, y + h * 0.32, w * 0.16, Math.max(3, h * 0.045));
  }
  if (art.toy === "ball" && (art.pose === "play" || art.pose === "walk")) {
    const bounce = Math.abs(Math.sin((art.anim || 0) / 180)) * h * 0.08;
    ctx.fillStyle = LOOK.gold;
    ctx.beginPath();
    ctx.arc(x + w * 0.8, y + h * 0.78 - bounce, Math.max(3, w * 0.07), 0, Math.PI * 2);
    ctx.fill();
  }
  if (art.toy === "feather" && art.pose === "play") {
    ctx.strokeStyle = "#c9897a";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.72, y + h * 0.55);
    ctx.quadraticCurveTo(x + w * 0.92, y + h * 0.4, x + w * 0.84, y + h * 0.28);
    ctx.stroke();
  }
  if (art.caption) {
    ctx.font = "12px \"Songti SC\", serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(255,250,243,0.9)";
    const width = Math.max(36, Math.min(w, ctx.measureText(art.caption).width + 12));
    ctx.fillRect(x + w / 2 - width / 2, y - 4, width, 16);
    ctx.fillStyle = "#5c4636";
    ctx.fillText(art.caption, x + w / 2, y + 8);
  }
});

const images = new Map();
function paintObject(ctx, object, x, y, w, h) {
  const art = object.art || {};
  if (art.source === "image" && /^(?:https:\/\/|\/)/.test(art.href || "")) {
    let image = images.get(art.href);
    if (!image && typeof Image !== "undefined") {
      image = new Image();
      image.decoding = "async";
      image.src = art.href;
      images.set(art.href, image);
    }
    if (image && image.complete && image.naturalWidth) {
      ctx.drawImage(image, x, y, w, h);
      return;
    }
  }
  const painter = painters[art.shape] || painters.marker;
  painter(ctx, x, y, w, h, art, object);
}

function drawName(ctx, object, x, y, w, h) {
  if (!object.name || ["terrain", "collision", "interaction", "light", "effect", "character"].includes(object.layer)) return;
  if (object.kind === "grass" || object.kind === "stone") return;
  // 第 18.2.1 阶段：名称改为精致小气泡（深色半透胶囊），取代白色矩形大标签；
  // 出现条件仍由 nameVisible 门控（建造模式/选中/靠近）。
  ctx.save();
  ctx.font = "600 11px \"Songti SC\", serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const label = String(object.name).slice(0, 8);
  const bw = Math.max(30, ctx.measureText(label).width + 16);
  const bh = 17;
  const bx = x + w / 2 - bw / 2;
  const by = y + h - bh - 2;
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") ctx.roundRect(bx, by, bw, bh, bh / 2);
  else ctx.rect(bx, by, bw, bh);
  ctx.fillStyle = "rgba(46,42,36,0.72)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255,246,230,0.35)";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = "#fff6e6";
  ctx.fillText(label, x + w / 2, by + bh / 2 + 0.5);
  ctx.restore();
}

export function nextServerSeq(previous, incoming) {
  const prior = previous || { seq: 0, events: [] };
  if (!incoming || !Number.isFinite(incoming.serverSeq)) return { ok: false, reason: "bad", seq: prior.seq, events: prior.events };
  if (incoming.serverSeq <= prior.seq) return { ok: false, reason: "stale", seq: prior.seq, events: prior.events };
  if (incoming.eventId && prior.events.includes(incoming.eventId)) return { ok: false, reason: "dup", seq: prior.seq, events: prior.events };
  const events = prior.events.concat(incoming.eventId ? [incoming.eventId] : []).slice(-40);
  return { ok: true, reason: "", seq: incoming.serverSeq, events };
}

export function createMap(canvas, map, objects, hooks) {
  let ctx = canvas.getContext("2d");
  const tile = map.tile || 48;
  let viewMode = resolveViewMode(
    typeof location !== "undefined" ? location.search : "",
    (() => { try { return typeof localStorage !== "undefined" ? localStorage.getItem("orbit-world-view") : null; } catch { return null; } })()
  );
  const isoCam = { x: 0, y: 0, zoom: 1 };
  const isoGridWanted = (() => { try { return new URLSearchParams(typeof location !== "undefined" ? location.search : "").get("grid") === "1"; } catch { return false; } })();
  const state = {
    camera: { x: 0, y: 0, zoom: 1 },
    objects: objects.filter((item) => !(item.kind === "cat" && item.layer === "furniture")),
    running: true,
    frameTimes: [],
    drawn: 0,
    culled: 0,
    selected: null
  };
  let layout = { id: map.id, name: map.name, cols: map.cols, rows: map.rows };
  // 第 17.4 阶段：当前地图的地形（缺省全平地，与旧行为等价）。
  let terrain = parseTerrain(map);
  // 第 17.5 阶段：地图基础地形原文（规范化数据），情侣编辑层叠加其上。
  let baseTerrainRaw = map.terrain || null;
  let grid = buildGrid(layout.cols, layout.rows, objects);
  const visit = createVisit(objects);
  let relation = { state: "guest", home: null, activity: null };
  let panelNote = [];
  let lastRemote = null;
  let selfMoved = false;
  let lastReportKey = "";
  let lastReportAt = 0;
  let netStatus = "idle";
  let peerMemory = { seq: 0, events: [] };
  let peers = [];
  const build = { mode: false, catalog: [], surfaces: [], stages: [], doc: null, draft: null };
  const farm = { data: null };
  const pet = {
    data: null,
    localAt: 0,
    refreshing: false,
    echo: null,
    echoAt: null,
    walk: { x: 13, y: 8, facing: "s", key: "", path: [], leg: 0, wanderKey: "", wanderPath: null }
  };
  const coop = { data: null, going: "", seen: "", lastFollow: 0, ending: false, waveUntil: 0, menu: false };
  function buildSnapshot() {
    const doc = build.doc;
    const stage = build.stages.find((item) => doc && item.id === doc.stage);
    return {
      mode: build.mode,
      ready: !!doc,
      revision: doc ? doc.revision : 0,
      dust: doc ? doc.dust : 0,
      stage: doc ? doc.stage : 0,
      stageName: stage ? stage.name : "",
      placeLimit: stage ? stage.placeLimit : 0,
      floorId: doc ? doc.floorId : "",
      wallId: doc ? doc.wallId : "",
      stock: doc ? Object.assign({}, doc.stock) : {},
      placed: doc ? doc.placed.map((item) => Object.assign({}, item)) : [],
      terrain: doc ? JSON.parse(JSON.stringify(doc.terrain || {})) : {},
      catalog: build.catalog.map((item) => ({ id: item.id, name: item.name, kind: item.kind, cost: item.cost, unlockStage: item.unlockStage, maps: item.maps.slice(), w: item.w, h: item.h, shape: (item.art && item.art.shape) || "" })),
      surfaces: build.surfaces.map((item) => ({ id: item.id, kind: item.kind, name: item.name, cost: item.cost })),
      stages: build.stages.map((item) => ({ id: item.id, name: item.name, summary: item.summary, cost: item.cost, status: item.status, placeLimit: item.placeLimit })),
      draft: build.draft ? Object.assign({}, build.draft) : null,
      mapId: layout.id
    };
  }
  function emitBuild() {
    if (hooks && hooks.onBuild) hooks.onBuild(buildSnapshot());
  }
  function blockerRects() {
    return state.objects
      .filter((item) => (item.blocks || item.layer === "collision") && !item.placedId && item.id !== "build-draft" && !String(item.id).startsWith("surface:"))
      .map((item) => ({ x: item.x, y: item.y, w: item.w, h: item.h }));
  }
  // 第 17.5 阶段：从当前场景物体推导连通性关键点（与服务端 catalog 同口径：
  // 住宅入口 = house 互动的 spot，出生点 = 角色位，另加全部互动点与农田格）。
  function couplePack() {
    const pack = { door: null, guards: [], points: [] };
    const seen = new Set();
    const add = (point, guard) => {
      const key = point.x + "," + point.y;
      if (!seen.has(key)) {
        seen.add(key);
        pack.points.push(point);
      }
      if (guard) pack.guards.push(point);
    };
    for (const object of state.objects) {
      if (object.layer === "character" && slotRole(object)) {
        add({ x: Math.floor(object.x), y: Math.floor(object.y) }, true);
        continue;
      }
      const raw = object.interact;
      if (!raw || !raw.spot) continue;
      const point = { x: Number(raw.spot.x), y: Number(raw.spot.y) };
      if (!Number.isInteger(point.x) || !Number.isInteger(point.y)) continue;
      add(point, false);
      if (raw.type === "house") {
        pack.door = point;
        pack.guards.push(point);
      }
    }
    for (const plot of (farm.data && farm.data.plots) || []) {
      if (plot.mapId === layout.id) add({ x: plot.x, y: plot.y }, false);
    }
    return pack;
  }
  function catalogById() {
    return new Map(build.catalog.map((entry) => [entry.id, entry]));
  }
  // 情侣有效地图（基础地形 + 本情侣编辑 + 桥/台阶叠加层）的解析结果；
  // ignoreId 用于移动预判时排除被移动物自身的叠加。
  function coupleTerrainParsed(ignoreId) {
    const doc = build.doc;
    const placed = ((doc && doc.placed) || []).filter((entry) => entry.id !== ignoreId);
    return parseTerrain({
      cols: layout.cols,
      rows: layout.rows,
      terrain: effectiveTerrainData(baseTerrainRaw, (doc && doc.terrain || {})[layout.id], placed, catalogById(), layout.id)
    });
  }
  function refreshCoupleTerrain() {
    terrain = coupleTerrainParsed("");
    invalidateGround();
  }
  function issueFor(item, x, y, rot, ignoreId) {
    const byId = catalogById();
    const parsed = coupleTerrainParsed(ignoreId || "");
    const base = placementIssue({
      item,
      mapId: layout.id,
      x, y, rot,
      maps: { [layout.id]: { cols: layout.cols, rows: layout.rows } },
      blockers: blockerRects(),
      placed: (build.doc && build.doc.placed) || [],
      ignoreId: ignoreId || "",
      catalogById: byId,
      terrain: parsed
    });
    if (base) return base;
    if (item.kind === "bridge") return bridgeIssue(parsed, item, x, y, rot);
    if (item.kind === "stairs") return stairsIssue(parsed, x, y);
    return "";
  }
  // 地形工具预判（与服务端 terrain op 同规则，服务端最终裁决）。
  const TERRAIN_TOOL_LABEL = { raise: "提升地形", lower: "降低地形", stairs: "设为台阶", ramp: "设为斜坡", clear: "取消连接" };
  function terrainDraftIssue(draft) {
    const doc = build.doc;
    if (!doc) return "建造目录还没有准备好。";
    const x = draft.x;
    const y = draft.y;
    if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= layout.cols || y >= layout.rows) return "已经到可放置范围外面了。";
    const parsed = coupleTerrainParsed("");
    const current = parsed.cellAt(x, y);
    let patch = null;
    if (draft.terrainTool === "raise") patch = { z: Math.min(2, current.z + 1) };
    else if (draft.terrainTool === "lower") patch = { z: Math.max(0, current.z - 1) };
    else if (draft.terrainTool === "stairs") patch = { link: "stairs" };
    else if (draft.terrainTool === "ramp") patch = { link: "ramp" };
    else if (draft.terrainTool === "clear") patch = { link: "none" };
    if (!patch) return "没有这个工具。";
    const changed = (patch.z != null && patch.z !== current.z) || (patch.link != null && patch.link !== current.link);
    if (!changed) return "这格已经是这样了。";
    if (blockerRects().some((block) => coversCell(block, x, y))) return "这格上面有建筑，不能改地形。";
    const byId = catalogById();
    for (const entry of doc.placed || []) {
      if (entry.mapId !== layout.id) continue;
      const placedItem = byId.get(entry.itemId);
      const placedSize = placedItem && rotatedSize(placedItem, entry.rot);
      if (placedSize && cellsFor(entry.x, entry.y, placedSize.w, placedSize.h).some((cell) => cell.x === x && cell.y === y)) return "这格上面有东西，先把它挪开。";
    }
    const pack = couplePack();
    if (patch.z != null && pack.guards.some((point) => point.x === x && point.y === y)) return "入口和出生点不能改高低。";
    if (doc.dust < 2) return "星尘不够。";
    const edits = Object.assign({}, (doc.terrain || {})[layout.id] || {});
    const key = x + "," + y;
    const nextEdit = Object.assign({}, edits[key] || {});
    if (patch.z != null) nextEdit.z = patch.z;
    if (patch.link != null) nextEdit.link = patch.link;
    edits[key] = nextEdit;
    const after = parseTerrain({
      cols: layout.cols,
      rows: layout.rows,
      terrain: effectiveTerrainData(baseTerrainRaw, edits, doc.placed || [], byId, layout.id)
    });
    const grid = objectGridFor({ cols: layout.cols, rows: layout.rows }, blockerRects(), doc.placed || [], byId, layout.id, "");
    const beforeVisited = floodVisited(parsed, grid, pack.door);
    return connectivityIssue(after, grid, pack, doc.placed || [], byId, layout.id, true, beforeVisited);
  }
  function syncPlacements(quiet) {
    invalidateGround();
    const kept = [];
    const collisions = [];
    for (const item of state.objects) {
      if (item.placedId || item.id === "build-draft" || String(item.id).startsWith("surface:") || String(item.id).startsWith("farmplot:")) continue;
      kept.push(item);
      if (item.layer === "collision") collisions.push(item);
    }
    state.objects = kept;
    const doc = build.doc;
    if (doc && layout.id === "house-1") {
      const floor = build.surfaces.find((item) => item.id === doc.floorId);
      const wall = build.surfaces.find((item) => item.id === doc.wallId);
      for (const object of state.objects) {
        if (floor && object.layer === "terrain" && object.kind === "wood") {
          object.art = Object.assign({}, object.art, { fill: floor.art.fill, ink: floor.art.ink });
        }
      }
      if (wall) {
        for (const object of collisions) {
          state.objects.push({
            id: "surface:" + object.id,
            layer: "building",
            kind: "wall",
            name: wall.name,
            x: object.x, y: object.y, w: object.w, h: object.h, z: 1,
            blocks: false,
            built: true,
            art: Object.assign({ source: "placeholder", label: "临时", shape: "wall" }, wall.art || {})
          });
        }
      }
    }
    for (const placed of (doc && doc.placed) || []) {
      if (placed.mapId !== layout.id || (build.draft && build.draft.movingId === placed.id)) continue;
      const item = build.catalog.find((entry) => entry.id === placed.itemId);
      const size = item && rotatedSize(item, placed.rot);
      if (!item || !size) continue;
      state.objects.push({
        id: "placed:" + placed.id,
        placedId: placed.id,
        layer: "furniture",
        kind: item.kind,
        name: item.name,
        x: placed.x, y: placed.y, w: size.w, h: size.h, z: 6,
        blocks: !!item.blocks,
        built: true,
        rot: placed.rot,
        art: Object.assign({ source: "placeholder", label: "临时" }, item.art || {}, item.kind === "nest" && pet.data && pet.data.nest && pet.data.nest.tint ? { fill: pet.data.nest.tint } : {})
      });
    }
    if (build.draft) {
      const item = build.catalog.find((entry) => entry.id === build.draft.itemId);
      const size = item && rotatedSize(item, build.draft.rot);
      if (item && size) {
        const issue = issueFor(item, build.draft.x, build.draft.y, build.draft.rot, build.draft.movingId);
        build.draft.valid = !issue;
        build.draft.message = issue || (build.draft.movingId ? "可以挪到这里。" : "可以放下。");
        state.objects.push({
          id: "build-draft",
          layer: "furniture",
          name: item.name,
          x: build.draft.x, y: build.draft.y, w: size.w, h: size.h, z: 9,
          blocks: false,
          ghost: true,
          invalid: !!issue,
          built: true,
          rot: build.draft.rot,
          art: Object.assign({ source: "placeholder", label: "临时" }, item.art || {})
        });
      }
    }
    if (build.draft && build.draft.terrainTool) {
      const issue = terrainDraftIssue(build.draft);
      build.draft.valid = !issue;
      build.draft.message = issue || "可以这样改。";
      state.objects.push({
        id: "build-draft",
        layer: "furniture",
        name: TERRAIN_TOOL_LABEL[build.draft.terrainTool] || "地形",
        x: build.draft.x, y: build.draft.y, w: 1, h: 1, z: 9,
        blocks: false,
        ghost: true,
        invalid: !!issue,
        built: false,
        art: { source: "placeholder", label: "临时", shape: "stone", fill: "#a8c686", ink: "#5c4636" }
      });
    }
    for (const plot of (farm.data && farm.data.plots) || []) {
      if (plot.mapId !== layout.id) continue;
      state.objects.push({
        id: "farmplot:" + plot.id,
        layer: "plant",
        kind: "crop",
        name: plot.stageLabel || plot.name,
        x: plot.x,
        y: plot.y,
        w: 1,
        h: 1,
        z: 5,
        blocks: false,
        art: { source: "placeholder", label: "临时", shape: plot.shape || "soil" }
      });
    }
    grid = buildGrid(layout.cols, layout.rows, state.objects.filter((item) => !item.hidden && !item.ghost));
    // 17.7 验收修复：布局刷新（对方编辑、农场同步等）重建网格时会作废 mover，
    // 此前行走中的目标随之丢失、角色会无故停下。作废前记下未完成的步行目标，
    // ensureMover 重建 mover 后按新网格重新寻路续行（目标被堵死时自然停下）。
    if (mover && mover.motion && mover.motion.goal) resumeGoal = { x: mover.motion.goal.x, y: mover.motion.goal.y };
    mover = null;
    draw();
    if (!quiet) emitBuild();
    else if (hooks && hooks.onDraft) hooks.onDraft(build.draft ? Object.assign({}, build.draft) : null);
  }
  function findSpot(item) {
    const rot = item.rotations.includes(0) ? 0 : item.rotations[0];
    const size = rotatedSize(item, rot);
    if (!size) return null;
    for (let y = 0; y <= layout.rows - size.h; y += 1) {
      for (let x = 0; x <= layout.cols - size.w; x += 1) {
        if (!issueFor(item, x, y, rot, "")) return { x, y, rot };
      }
    }
    return null;
  }
  function liftPlaced(placedId) {
    const placed = build.doc && build.doc.placed.find((item) => item.id === placedId);
    if (!placed || placed.mapId !== layout.id) return { ok: false, message: "它不在这张场景。" };
    build.mode = true;
    build.draft = { itemId: placed.itemId, x: placed.x, y: placed.y, rot: placed.rot, movingId: placed.id, valid: true, message: "" };
    syncPlacements();
    return { ok: true };
  }
  let mover = null;
  let resumeGoal = null;
  let userHold = false;
  let followEnabled = true;
  const savedLook = readLook(typeof localStorage === "undefined" ? null : localStorage);
  lookPref.quality = savedLook.quality;
  lookPref.motion = savedLook.motion;
  // 第 18.1 阶段：名称标签门控——常驻全显示会互相重叠压住建筑（17.7 遗留）。
  // 只在建造模式、当前选中、或角色靠近（<=2.3 格）时显示名称。
  function nameVisible(object) {
    if (build.mode) return true;
    if (state.selected && state.selected.id === object.id) return true;
    const actor = localActor();
    if (!actor) return false;
    const cx = object.x + (object.w || 1) / 2;
    const cy = object.y + (object.h || 1) / 2;
    return Math.hypot(cx - (actor.x + 0.5), cy - (actor.y + 0.5)) <= 2.3;
  }
  function localActor() {
    const wanted = hooks && hooks.actorId;
    if (wanted) return state.objects.find((item) => item.id === wanted && item.layer === "character");
    return state.objects.find((item) => item.layer === "character" && slotRole(item) === "a")
      || state.objects.find((item) => item.id === "slot-a" && item.layer === "character");
  }
  // iso 模式的地形寻路闭包：地形规则 + 物体阻挡联合判定（findTerrainPath）。
  function terrainFindPath(blocked, start, goal) {
    return findTerrainPath(terrain, blocked, start, goal);
  }
  function ensureMover() {
    const actor = localActor();
    if (!actor) return null;
    if (!mover || mover.actor !== actor) {
      const art = actor.art || {};
      mover = createMover(grid, actor, {
        speed: art.speed,
        runAt: art.runAt,
        findPath: viewMode === "iso" ? terrainFindPath : undefined
      });
      mover.actor = actor;
      if (resumeGoal) {
        const goal = resumeGoal;
        resumeGoal = null;
        mover.command(goal.x, goal.y);
      }
    }
    return mover;
  }
  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dprCap = lookPref.quality === "low" ? 1 : lookPref.quality === "mid" ? 1.5 : 2;
    const dpr = Math.min(window.devicePixelRatio || 1, dprCap);
    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }
  function originOf(rect) {
    const view = viewOf(state.camera, rect.width, rect.height, tile);
    return {
      view,
      x: view.w >= layout.cols ? (layout.cols - view.w) / 2 : state.camera.x,
      y: view.h >= layout.rows ? (layout.rows - view.h) / 2 : state.camera.y
    };
  }
  // 第 18.1 阶段：进入世界时的初始镜头——聚焦本人与附近建筑，而不是把
  // 整张地图缩成一团。目标可视宽度约 11 格（390px 宽下 zoom≈0.37）。
  // 只对新正式世界 yard-2 生效：yard-1 是老情侣的世界，按 18.1 要求
  // 行为零变化（继续 fit 全览）；室内与 demo-1 同理。reset() 保持
  // fit 全览语义不变。
  function focusStart() {
    if (layout.id !== "yard-2") return;
    const actor = localActor();
    if (!actor) return;
    const rect = canvas.getBoundingClientRect();
    if (viewMode === "iso") {
      const target = (rect.width || 390) / (22 * (TILE_W / 2));
      isoCam.zoom = Math.max(0.3, Math.min(1.1, target));
      const center = project(actor.x + 0.5, actor.y + 0.5, 0);
      isoCam.x = center.sx;
      isoCam.y = center.sy;
      isoClamp();
      return;
    }
    state.camera.zoom = Math.max(0.45, Math.min(1.6, (rect.width || 390) / (11 * tile)));
    const view = viewOf(state.camera, rect.width, rect.height, tile);
    state.camera.x = actor.x + 0.5 - view.w / 2;
    state.camera.y = actor.y + 0.5 - view.h / 2;
    clamp();
  }
  function fit() {
    if (viewMode === "iso") { isoFit(); return; }
    const rect = canvas.getBoundingClientRect();
    const zoom = Math.min(rect.width / ((layout.cols + 0.6) * tile), rect.height / ((layout.rows + 0.6) * tile));
    state.camera.zoom = Math.max(0.45, Math.min(zoom || 1, 1.6));
    state.camera.x = 0;
    state.camera.y = 0;
    clamp();
  }
  function clamp() {
    if (viewMode === "iso") { isoClamp(); return; }
    const rect = canvas.getBoundingClientRect();
    const view = viewOf(state.camera, rect.width, rect.height, tile);
    if (view.w < layout.cols) state.camera.x = Math.min(layout.cols - view.w, Math.max(0, state.camera.x));
    else state.camera.x = 0;
    if (view.h < layout.rows) state.camera.y = Math.min(layout.rows - view.h, Math.max(0, state.camera.y));
    else state.camera.y = 0;
  }
  // ---- iso 模式的相机与坐标变换（viewMode === "iso" 时替代平面公式） ----
  function isoBounds() {
    const pts = [project(0, 0, 0), project(layout.cols, 0, 0), project(0, layout.rows, 0), project(layout.cols, layout.rows, 0)];
    return {
      minX: Math.min(pts[0].sx, pts[1].sx, pts[2].sx, pts[3].sx),
      maxX: Math.max(pts[0].sx, pts[1].sx, pts[2].sx, pts[3].sx),
      minY: Math.min(pts[0].sy, pts[1].sy, pts[2].sy, pts[3].sy),
      maxY: Math.max(pts[0].sy, pts[1].sy, pts[2].sy, pts[3].sy)
    };
  }
  function isoFit() {
    const rect = canvas.getBoundingClientRect();
    const b = isoBounds();
    const bw = b.maxX - b.minX;
    const bh = b.maxY - b.minY;
    const head = LEVEL_H * 8;
    const zoom = Math.min((rect.width || 1) / (bw + 48), (rect.height || 1) / (bh + head + 48));
    isoCam.zoom = Math.max(0.3, Math.min(2.2, zoom || 1));
    isoCam.x = (b.minX + b.maxX) / 2;
    isoCam.y = (b.minY + b.maxY) / 2 - head / 2;
  }
  // 第 18.2.1 阶段：镜头边界 = 含围合层的世界边界（无围合层时退回地图
  // 边界，行为与旧版一致）。过冲余量收紧到 5%，边缘不再露出大面积空白。
  function isoWorldBounds() {
    const A = apronSpec();
    if (!A) return isoBounds();
    const pts = [
      project(-A.w, -A.n, 0), project(layout.cols + A.e, -A.n, 0),
      project(-A.w, layout.rows + A.s, 0), project(layout.cols + A.e, layout.rows + A.s, 0)
    ];
    return {
      minX: Math.min(pts[0].sx, pts[1].sx, pts[2].sx, pts[3].sx),
      maxX: Math.max(pts[0].sx, pts[1].sx, pts[2].sx, pts[3].sx),
      minY: Math.min(pts[0].sy, pts[1].sy, pts[2].sy, pts[3].sy),
      maxY: Math.max(pts[0].sy, pts[1].sy, pts[2].sy, pts[3].sy)
    };
  }
  function isoClamp() {
    const rect = canvas.getBoundingClientRect();
    const b = isoWorldBounds();
    const over = apronSpec() ? 0.05 : 0.15;
    const overY = apronSpec() ? 0.05 : 0.2;
    const vw = (rect.width || 1) / isoCam.zoom;
    const vh = (rect.height || 1) / isoCam.zoom;
    const bw = b.maxX - b.minX;
    const bh = b.maxY - b.minY;
    if (bw <= vw) isoCam.x = (b.minX + b.maxX) / 2;
    else isoCam.x = Math.min(b.maxX - vw / 2 + bw * over, Math.max(b.minX + vw / 2 - bw * over, isoCam.x));
    if (bh <= vh) isoCam.y = (b.minY + b.maxY) / 2 - LEVEL_H * 2;
    else isoCam.y = Math.min(b.maxY - vh / 2 + bh * overY, Math.max(b.minY + vh / 2 - bh * overY, isoCam.y));
  }
  function isoScreenPoint(p, rect) {
    return {
      sx: (p.sx - isoCam.x) * isoCam.zoom + rect.width / 2,
      sy: (p.sy - isoCam.y) * isoCam.zoom + rect.height / 2
    };
  }
  function isoWorldAt(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return screenToWorld(clientX - rect.left, clientY - rect.top, {
      x: isoCam.x, y: isoCam.y, zoom: isoCam.zoom, cx: rect.width / 2, cy: rect.height / 2
    });
  }
  // 第 17.4 阶段：高度感知命中——点击高地时按高地层投影回世界坐标，
  // 不会错误地落到与之投影重叠的低地格（screenToWorldH，地形无高差时等价旧版）。
  function isoWorldAtH(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return screenToWorldH(clientX - rect.left, clientY - rect.top, {
      x: isoCam.x, y: isoCam.y, zoom: isoCam.zoom, cx: rect.width / 2, cy: rect.height / 2
    }, terrain);
  }
  function pointAlong(path, t) {
    if (!path || !path.length) return { x: 0, y: 0, facing: "s" };
    if (path.length === 1 || t <= 0) return { x: path[0].x, y: path[0].y, facing: "s" };
    const lengths = [];
    let total = 0;
    for (let i = 1; i < path.length; i += 1) {
      const len = Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y);
      lengths.push(len);
      total += len;
    }
    let left = Math.min(1, t) * total;
    for (let i = 1; i < path.length; i += 1) {
      const len = lengths[i - 1] || 0.0001;
      if (left <= len) {
        const f = left / len;
        const dx = path[i].x - path[i - 1].x;
        const dy = path[i].y - path[i - 1].y;
        const facing = Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? "e" : "w") : (dy >= 0 ? "s" : "n");
        return { x: path[i - 1].x + dx * f, y: path[i - 1].y + dy * f, facing };
      }
      left -= len;
    }
    const last = path[path.length - 1];
    return { x: last.x, y: last.y, facing: "s" };
  }
  function placePet() {
    const data = pet.data;
    // 第 18.1 阶段：猫咪只出现在它所属世界模板的场景里（moment.mapId 由
    // 服务端按情侣 home_map 给出；旧响应没有 mapId 时按 yard-1）。
    const momentMap = (data && data.moment && data.moment.mapId) || "yard-1";
    if (!data || !data.ok || !data.moment || momentMap !== layout.id) {
      if (state.objects.some((item) => item.id === "pet-bell")) state.objects = state.objects.filter((item) => item.id !== "pet-bell");
      return;
    }
    const moment = data.moment;
    const clock = (data.now || Date.now()) + (performance.now() - (pet.localAt || performance.now()));
    const phase = moment.slotMs > 0 ? (clock - moment.slotStart) / moment.slotMs : 0;
    if (phase >= 1 && moment.mode !== "hold" && !pet.refreshing && hooks && hooks.onPetRefresh) {
      pet.refreshing = true;
      hooks.onPetRefresh();
    }
    const revision = (build.doc && build.doc.revision) || 0;
    let spot = { x: moment.from.x, y: moment.from.y, facing: moment.facing || "s", moving: false };
    let pose = moment.pose || "idle";
    if (moment.mode === "wander") {
      const key = moment.slotStart + ":" + moment.from.x + "," + moment.from.y + ">" + moment.to.x + "," + moment.to.y + ":" + revision;
      if (pet.walk.wanderKey !== key) {
        const found = viewMode === "iso" ? findTerrainPath(terrain, grid, moment.from, moment.to) : findPath(grid, moment.from, moment.to);
        pet.walk.wanderPath = found.ok ? found.path : [moment.from];
        pet.walk.wanderKey = key;
      }
      const along = pointAlong(pet.walk.wanderPath, Math.max(0, Math.min(1, phase)));
      const moving = phase < 1 && (moment.from.x !== moment.to.x || moment.from.y !== moment.to.y);
      spot = { x: along.x, y: along.y, facing: moving ? along.facing : (moment.facing || along.facing), moving };
      pose = moving ? "walk" : "idle";
    } else if (moment.mode === "follow") {
      const target = data.follow === "self" ? localActor() : state.objects.find((item) => item.id === "remote-partner" && !item.hidden);
      const goal = target ? { x: Math.round(target.x), y: Math.round(target.y) } : { x: 2, y: 4 };
      const key = goal.x + "," + goal.y + ":" + revision;
      if (pet.walk.key !== key) {
        const found = viewMode === "iso" ? findTerrainPath(terrain, grid, { x: Math.round(pet.walk.x), y: Math.round(pet.walk.y) }, goal) : findPath(grid, { x: Math.round(pet.walk.x), y: Math.round(pet.walk.y) }, goal);
        pet.walk.path = found.ok ? found.path : [{ x: pet.walk.x, y: pet.walk.y }];
        pet.walk.key = key;
        pet.walk.leg = 0;
      }
      const path = pet.walk.path.length ? pet.walk.path : [goal];
      const dt = Math.min(0.05, (performance.now() - (pet.walk.at || performance.now())) / 1000);
      pet.walk.at = performance.now();
      pet.walk.leg = Math.min(path.length - 1, (pet.walk.leg || 0) + dt * 1.8);
      const i0 = Math.floor(pet.walk.leg);
      const i1 = Math.min(path.length - 1, i0 + 1);
      const f = pet.walk.leg - i0;
      const dx = path[i1].x - path[i0].x;
      const dy = path[i1].y - path[i0].y;
      const moving = i0 < path.length - 1 && Math.hypot(goal.x - path[i0].x, goal.y - path[i0].y) > 0.8;
      const facing = Math.abs(dx) + Math.abs(dy) > 0.01 ? (Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? "e" : "w") : (dy >= 0 ? "s" : "n")) : pet.walk.facing;
      spot = { x: path[i0].x + dx * f, y: path[i0].y + dy * f, facing, moving };
      pose = moving ? "walk" : "idle";
    } else if (moment.mode === "sleep") {
      const placed = (build.doc && build.doc.placed) || [];
      const nest = placed.find((item) => item.itemId === "nest-cat" && item.mapId === layout.id);
      const home = nest ? { x: nest.x, y: nest.y } : (moment.home || moment.from);
      spot = { x: home.x, y: home.y, facing: "s", moving: false };
      pose = "sleep";
    } else if (moment.mode === "hold") {
      const anchor = data.holder === "self"
        ? localActor()
        : state.objects.find((item) => item.id === "remote-partner" && !item.hidden);
      if (anchor) spot = { x: anchor.x + 0.05, y: anchor.y - 0.35, facing: "s", moving: false };
      pose = "hold";
    }
    if (pet.echo && pet.echo.until > Date.now()) {
      if (!pet.echoAt) pet.echoAt = { x: spot.x, y: spot.y, facing: spot.facing };
      spot = { x: pet.echoAt.x, y: pet.echoAt.y, facing: pet.echoAt.facing || spot.facing, moving: false };
      pose = pet.echo.pose || pose;
    } else pet.echoAt = null;
    pet.walk.x = spot.x;
    pet.walk.y = spot.y;
    pet.walk.facing = spot.facing;
    const clips = (data.sprite && data.sprite.clips) || {};
    const clip = clips[pose + "-" + spot.facing] || clips[pose + "-s"] || clips["idle-s"] || [0, 1];
    const pace = reduced() ? 700 : (pose === "sleep" ? 520 : (pose === "walk" || pose === "play") ? 160 : 280);
    const frame = clip[Math.floor(performance.now() / pace) % clip.length];
    let obj = state.objects.find((item) => item.id === "pet-bell");
    if (!obj) {
      obj = { id: "pet-bell", layer: "character", kind: "bell", blocks: false, w: 1.25, h: 1.55, z: 12, art: {} };
      state.objects.push(obj);
    }
    obj.name = data.name || "";
    obj.w = 1.25;
    obj.h = 1.55;
    obj.x = spot.x + 0.5 - obj.w / 2;
    obj.y = spot.y + 0.92 - obj.h;
    obj.art = {
      shape: "bell",
      atlas: data.sprite && data.sprite.url,
      cell: data.sprite && data.sprite.cell,
      cols: data.sprite && data.sprite.cols,
      frame,
      pose,
      accessory: data.accessory || "",
      toy: data.toy || "",
      caption: data.name || "",
      anim: performance.now()
    };
  }
  function draw() {
    applyLook(Date.now());
    placePet();
    const started = performance.now();
    if (viewMode === "iso") { drawIso(started); return; }
    const rect = canvas.getBoundingClientRect();
    ctx.clearRect(0, 0, rect.width, rect.height);
    paintSky(ctx, rect.width, rect.height, !!apronSpec());
    const placed = originOf(rect);
    const view = { x: placed.x, y: placed.y, w: placed.view.w, h: placed.view.h };
    const visible = cullObjects(state.objects, view);
    state.culled = state.objects.length - visible.length;
    const ordered = sortObjects(visible).filter((item) => item.layer !== "collision" && item.layer !== "interaction");
    state.drawn = ordered.length;
    const focus = visit.snapshot();
    const glowId = focus.target && (focus.phase === "approach" || focus.phase === "ready") ? (focus.target.visual || focus.target.id) : "";
    for (const object of ordered) {
      if (object.hidden) continue;
      if (object.layer === "light" && object.art && object.art.on === false) continue;
      const bob = object.layer === "effect" && !reduced() ? Math.sin(performance.now() / 500 + hash(object.id)) * 3 : 0;
      const px = (object.x - view.x) * tile * state.camera.zoom;
      const py = (object.y - view.y) * tile * state.camera.zoom + bob;
      const pw = object.w * tile * state.camera.zoom;
      const ph = object.h * tile * state.camera.zoom;
      ctx.save();
      if (object.id === glowId) {
        ctx.globalAlpha = 0.55;
        ctx.fillStyle = "rgba(246, 217, 138, 0.95)";
        ctx.beginPath();
        ctx.ellipse(px + pw / 2, py + ph * 0.78, Math.max(12, pw * 0.42), Math.max(6, ph * 0.16), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      if (object.ghost) ctx.globalAlpha = 0.45;
      if (object.offline) ctx.globalAlpha = 0.5;
      if (object.layer === "light") ctx.globalCompositeOperation = "lighter";
      paintObject(ctx, Object.assign({}, object, { bob }), px, py, pw, ph);
      const flatShape = object.art && object.art.shape;
      if (flatShape === "house" || flatShape === "workshop") {
        paintSmoke(ctx, px + pw * 0.7, py + ph * 0.06, Math.max(0.6, pw / (tile * 4)), performance.now() + (hash(object.id) % 3000));
      }
      if (object.invalid) {
        ctx.globalAlpha = 0.28;
        ctx.fillStyle = "#9a3b32";
        ctx.fillRect(px, py, pw, ph);
      }
      if (object.ghost && !object.invalid) {
        ctx.globalAlpha = 0.22;
        ctx.fillStyle = "#3e7d32";
        ctx.fillRect(px, py, pw, ph);
      }
      if (object.built && Number.isInteger(object.rot)) {
        ctx.globalAlpha = object.ghost ? 0.8 : 1;
        ctx.fillStyle = "#5c4636";
        const mx = object.rot === 90 ? px + pw - 6 : object.rot === 270 ? px + 2 : px + pw / 2 - 2;
        const my = object.rot === 180 ? py + ph - 6 : object.rot === 0 ? py + 2 : py + ph / 2 - 2;
        ctx.fillRect(mx, my, 4, 4);
      }
      if (object.id === "remote-partner" && object.offline) {
        ctx.globalAlpha = 1;
        ctx.fillStyle = "#5c4636";
        ctx.font = "12px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("离线", px + pw / 2, py - 4);
      }
      if (state.selected && state.selected.id === object.id) {
        ctx.strokeStyle = "#8d6248";
        ctx.lineWidth = 2;
        ctx.strokeRect(px + 1, py + 1, pw - 2, ph - 2);
      }
      if (nameVisible(object)) drawName(ctx, object, px, py, pw, ph);
      ctx.restore();
    }
    const link = coop.data && coop.data.session;
    const partnerSprite = state.objects.find((item) => item.id === "remote-partner" && !item.hidden && item.online);
    const linked = localActor();
    if (link && link.actionId === "hold" && link.phase === "active" && !link.stale && partnerSprite && linked) {
      ctx.strokeStyle = "rgba(201,137,122,0.85)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo((linked.x + linked.w / 2 - view.x) * tile * state.camera.zoom, (linked.y + linked.h * 0.55 - view.y) * tile * state.camera.zoom);
      ctx.lineTo((partnerSprite.x + partnerSprite.w / 2 - view.x) * tile * state.camera.zoom, (partnerSprite.y + partnerSprite.h * 0.55 - view.y) * tile * state.camera.zoom);
      ctx.stroke();
    }
    if (mover && mover.motion.goal && mover.motion.state !== "idle") {
      const px = (mover.motion.goal.x + 0.5 - view.x) * tile * state.camera.zoom;
      const py = (mover.motion.goal.y + 0.5 - view.y) * tile * state.camera.zoom;
      ctx.strokeStyle = "#c9897a";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px, py, Math.max(6, tile * state.camera.zoom * 0.18), 0, Math.PI * 2);
      ctx.stroke();
    }
    paintPhase(ctx, rect.width, rect.height);
    if (sceneLook.night && !sceneLook.simple) {
      for (const object of ordered) {
        const shape = object.art && object.art.shape;
        if (shape !== "house" && shape !== "lamp") continue;
        if (object.hidden) continue;
        const nx = (object.x - view.x) * tile * state.camera.zoom;
        const ny = (object.y - view.y) * tile * state.camera.zoom;
        const nw = object.w * tile * state.camera.zoom;
        const nh = object.h * tile * state.camera.zoom;
        ctx.fillStyle = LOOK.gold;
        if (shape === "house") {
          ctx.fillRect(nx + nw * 0.22, ny + nh * 0.52, nw * 0.12, nh * 0.12);
          ctx.fillRect(nx + nw * 0.64, ny + nh * 0.52, nw * 0.12, nh * 0.12);
        } else {
          const bright = object.art.on === true;
          const glowR = Math.min(nw, nh) * (bright ? 0.85 : 0.6);
          const grad = ctx.createRadialGradient(nx + nw * 0.5, ny + nh * 0.28, 0, nx + nw * 0.5, ny + nh * 0.28, glowR);
          grad.addColorStop(0, "rgba(246,217,138,0.5)");
          grad.addColorStop(1, "rgba(246,217,138,0)");
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(nx + nw * 0.5, ny + nh * 0.28, glowR, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = LOOK.gold;
          ctx.globalAlpha = bright ? 1 : 0.8;
          ctx.beginPath();
          ctx.arc(nx + nw * 0.5, ny + nh * 0.28, Math.min(nw, nh) * (bright ? 0.22 : 0.16), 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      }
    }
    paintAir(ctx, rect.width, rect.height, performance.now());
    paintGarland(ctx, rect.width);
    const hint = visit.hint(localActor());
    if (hint) {
      const hx = (hint.x - view.x) * tile * state.camera.zoom;
      const hy = (hint.y - view.y) * tile * state.camera.zoom - 6;
      ctx.font = "12px sans-serif";
      ctx.textAlign = "center";
      const width = Math.max(44, ctx.measureText(hint.text).width + 16);
      ctx.fillStyle = "rgba(255,250,243,0.78)";
      round(ctx, hx - width / 2, hy - 18, width, 22, 11);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,.85)";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = "#5c4636";
      ctx.fillText(hint.text, hx, hy - 2);
    }
    if (typeof document !== "undefined" && document.body && document.body.classList.contains("still") !== sceneLook.still) {
      document.body.classList.toggle("still", sceneLook.still);
    }
    state.frameTimes.push(performance.now() - started);
    if (state.frameTimes.length > 60) state.frameTimes.shift();
  }
  // ---- iso 绘制（第 17.2 阶段）：与平面 draw() 并行，viewMode 切换二选一 ----
  function loadIsoImage(href) {
    if (!href || typeof Image === "undefined") return null;
    let image = images.get(href);
    if (!image) {
      image = new Image();
      image.decoding = "async";
      image.src = href;
      images.set(href, image);
    }
    return image.complete && image.naturalWidth ? image : null;
  }
  function isoDepthOf(object) {
    if (object.layer === "road") return 10 + depthKey(object);
    if (object.layer === "water") return 20 + depthKey(object);
    if (object.layer === "light") return 8000 + (object.z || 0);
    if (object.layer === "effect") return 9000 + (object.z || 0);
    return 100 + depthKey(object);
  }
  function isoDiamond(toScreen, x, y, z) {
    const zz = Number(z) || 0;
    return [project(x, y, zz), project(x + 1, y, zz), project(x + 1, y + 1, zz), project(x, y + 1, zz)].map(toScreen);
  }
  function isoTrace(pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0].sx, pts[0].sy);
    for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].sx, pts[i].sy);
    ctx.closePath();
  }
  function isoFootprintPts(object, toScreen) {
    return [
      project(object.x, object.y, 0),
      project(object.x + object.w, object.y, 0),
      project(object.x + object.w, object.y + object.h, 0),
      project(object.x, object.y + object.h, 0)
    ].map(toScreen);
  }
  // 第 17.3 阶段：地面纹理拆分。旧 3 种是带土层的立体块图（只作低透明叠纹），
  // 新 3 种是纯地面顶部纹理，按格子基向量仿射贴进菱形并随机镜像。
  const ISO_GRASS_LEGACY = ["terrain_grass_flat_01", "terrain_grass_flower_01", "terrain_grass_plain_01"];
  const ISO_GRASS_TOPS = ["terrain_top_grass_a", "terrain_top_grass_b", "terrain_top_grass_c"];
  // 第 18.1 阶段：填充色差收窄（17.7 棋盘格问题）——六色亮度接近，
  // 配合按坐标哈希选色（见 isoGroundCell），只留轻微的自然斑驳感。
  const ISO_GRASS_FILL = ["#77b356", "#74b153", "#79b658", "#76b455", "#75b254", "#78b757"];
  // 第 18.2 阶段：草地改走「连续值噪声 + 六纹理分区」——噪声在数格尺度上
  // 平滑变化，填充色沿深绿→亮绿连续插值、纹理由另一通道噪声按区域选取，
  // 相邻格不再有任何系统性交替，从根本上消除棋盘格（17.7 未通过项）。
  // c 号纹理已换成全幅草纹（旧点阵图是格纹感主犯），d/e/f 为本阶段新增。
  // 按明暗从深到亮排序：选纹理与填充色调共用同一噪声通道，明暗处处一致。
  const ISO_GRASS_TOPS6 = ["terrain_top_grass_c", "terrain_top_grass_a", "terrain_top_grass_d", "terrain_top_grass_b", "terrain_top_grass_e", "terrain_top_grass_f"];
  function isoLattice(ix, iy, seed) { return (hash(seed + ix + "," + iy) % 1000) / 1000; }
  function isoNoise(x, y, scale, seed) {
    const fx = x / scale;
    const fy = y / scale;
    const ix = Math.floor(fx);
    const iy = Math.floor(fy);
    const tx = fx - ix;
    const ty = fy - iy;
    const sx = tx * tx * (3 - 2 * tx);
    const sy = ty * ty * (3 - 2 * ty);
    const v00 = isoLattice(ix, iy, seed);
    const v10 = isoLattice(ix + 1, iy, seed);
    const v01 = isoLattice(ix, iy + 1, seed);
    const v11 = isoLattice(ix + 1, iy + 1, seed);
    return (v00 * (1 - sx) + v10 * sx) * (1 - sy) + (v01 * (1 - sx) + v11 * sx) * sy;
  }
  function isoLerpColor(a, b, t) {
    const pa = [parseInt(a.slice(1, 3), 16), parseInt(a.slice(3, 5), 16), parseInt(a.slice(5, 7), 16)];
    const pb = [parseInt(b.slice(1, 3), 16), parseInt(b.slice(3, 5), 16), parseInt(b.slice(5, 7), 16)];
    return "rgb(" + Math.round(pa[0] + (pb[0] - pa[0]) * t) + "," + Math.round(pa[1] + (pb[1] - pa[1]) * t) + "," + Math.round(pa[2] + (pb[2] - pa[2]) * t) + ")";
  }
  let isoWaterCells = new Set();
  let isoWaterDepth = new Map();
  let isoOccupiedCells = new Set();
  let isoGrassCells = new Set();
  const isoZMemo = new Map();
  let deckRailQueue = [];
  // ================= 第 18.2.1 阶段：环境围合层 + 静态地块分块预渲染 =================
  // 围合层是纯绘制层：不进 DB、不进 state.objects、不参与碰撞/寻路/命中。
  // 可玩区外按地图边缘地形程序化外延（北高地/山林、南河道入湖、东西林带），
  // 让默认手机视角被自然场景覆盖，而不是悬浮在纯色背景上的一块地块。
  // 围合规格按当前场景动态判定（同一引擎实例会 loadScene 切场景）：
  // 室内 house-1 无围合，其余户外地图统一外延。
  function apronSpec() { return layout.id === "house-1" ? null : { n: 18, s: 14, w: 12, e: 12 }; }
  let groundRev = 0; // 地面缓存版本号：地形/场景/占位变化时 +1，块缓存随之失效
  // 第 18.2.1 第二轮校准：地面分层排查开关（验收诊断专用，默认全开，
  // 全开时渲染结果与无开关完全一致）。texture=草纹+色调和，decor=地表
  // 装饰贴花，path=石/土/沙路径层（关时回退草地渲染），shore=岸线叠加。
  // 经 view.setLayerFlags 切换，切换后 invalidateGround 触发分块重烘焙。
  const layerFlags = { texture: true, decor: true, path: true, shore: true };
  let groundStatic = false; // 分块预渲染中为 true：水纹/岸线/装饰取静态相位
  let camMode = "explore"; // explore | panorama（全景为临时全览，退出恢复探索镜头）
  let savedCam = null;
  function invalidateGround() { groundRev += 1; }
  // 围合层伪格：由最近的地图边缘格外推。返回与 terrain.cellAt 同形的对象；
  // 地图内返回 null（用真实格），围合范围外返回 null（不画）。
  function apronCellAt(gx, gy) {
    const A = apronSpec();
    if (!A) return null;
    if (gx >= 0 && gy >= 0 && gx < layout.cols && gy < layout.rows) return null;
    if (gx < -A.w || gy < -A.n || gx >= layout.cols + A.e || gy >= layout.rows + A.s) return null;
    const ex = Math.max(0, Math.min(layout.cols - 1, gx));
    const ey = Math.max(0, Math.min(layout.rows - 1, gy));
    const edge = terrain.cellAt(ex, ey);
    const nd = gy < 0 ? -gy : 0;
    const sd = gy >= layout.rows ? gy - layout.rows + 1 : 0;
    const wd = gx < 0 ? -gx : 0;
    const ed = gx >= layout.cols ? gx - layout.cols + 1 : 0;
    const d = Math.max(nd, sd, wd, ed);
    // 高度：北侧逐圈抬升成高地/山体（封顶 3 层）；西北/东北上半部缓升；
    // 南侧与下半部保持边缘高度（草坡）。
    let z = edge.z || 0;
    if (nd > 0) z = Math.min(3, z + Math.floor(nd / 2));
    else if ((wd > 0 || ed > 0) && gy < layout.rows * 0.55) z = Math.min(2, z + Math.floor(Math.max(wd, ed) / 3));
    // 水体外延：河道按边缘水格轮廓向外延续（带哈希蜿蜒），南侧汇入小湖。
    if (edge.t === "water" || edge.pass === "water") {
      let water = false;
      if (sd > 0) {
        const cx = ex + Math.round(Math.sin(sd * 0.85) * 0.9);
        const ccx = Math.max(0, Math.min(layout.cols - 1, cx));
        if (terrain.cellAt(ccx, ey).t === "water" && sd <= 6) water = true;
        // 湖面：以南缘水格中心为圆心的椭圆水域。
        let lakeCx = 0;
        let lakeN = 0;
        for (let x = 0; x < layout.cols; x += 1) {
          if (terrain.cellAt(x, layout.rows - 1).t === "water") { lakeCx += x; lakeN += 1; }
        }
        if (lakeN) {
          lakeCx = lakeCx / lakeN + 0.5;
          const lx = (gx + 0.5 - lakeCx) / 4.6;
          const ly = (gy + 0.5 - (layout.rows + 5.6)) / 2.7;
          if (lx * lx + ly * ly <= 1) water = true;
        }
      } else if (nd > 0) {
        if (nd <= 4) water = true; // 北侧源头泉池向外延续一小段
      } else if ((wd > 0 && wd <= 3) || (ed > 0 && ed <= 3)) {
        water = true;
      }
      if (water) return { t: "water", z: edge.z || 0, top: "water", face: "soil", pass: "water", link: "none" };
    }
    if ((edge.top === "stone" || edge.t === "road") && d === 1) {
      return { t: "grass", z, top: "stone", face: "soil", pass: "walk", link: "none" };
    }
    if (edge.t === "sand" && d === 1) return { t: "sand", z, top: "sand", face: "soil", pass: "walk", link: "none" };
    return { t: "grass", z, top: "grass", face: "soil", pass: "walk", link: "none" };
  }
  // 统一取格：地图内走真实地形，地图外走围合层；都无则 null。
  function groundCellAt(gx, gy) {
    if (gx >= 0 && gy >= 0 && gx < layout.cols && gy < layout.rows) return terrain.cellAt(gx, gy);
    return apronCellAt(gx, gy);
  }
  function groundHeightAt(gx, gy) {
    const cell = groundCellAt(gx, gy);
    return cell ? (cell.t === "water" || cell.pass === "water" ? cell.z - 0.35 : cell.z) : 0;
  }
  // 水深 BFS（离岸格数，封顶 2）：从给定水格集合计算，绘制层共用。
  function computeWaterDepth(waterSet) {
    const depth = new Map();
    const queue = [];
    for (const key of waterSet) {
      const parts = key.split(":");
      const wx = Number(parts[0]);
      const wy = Number(parts[1]);
      let shore = false;
      for (const [ddx, ddy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
        if (!waterSet.has((wx + ddx) + ":" + (wy + ddy))) { shore = true; break; }
      }
      if (shore) { depth.set(key, 0); queue.push(key); }
    }
    while (queue.length) {
      const key = queue.shift();
      const parts = key.split(":");
      const wx = Number(parts[0]);
      const wy = Number(parts[1]);
      const d = depth.get(key);
      if (d >= 2) continue;
      for (const [ddx, ddy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
        const nk = (wx + ddx) + ":" + (wy + ddy);
        if (waterSet.has(nk) && !depth.has(nk)) { depth.set(nk, d + 1); queue.push(nk); }
      }
    }
    return depth;
  }
  let waterDepthMemo = { key: "", depth: new Map() };
  function memoizedWaterDepth(waterSet) {
    const key = layout.id + "|" + groundRev + "|" + waterSet.size;
    if (waterDepthMemo.key !== key) waterDepthMemo = { key, depth: computeWaterDepth(waterSet) };
    return waterDepthMemo.depth;
  }
  // ---- 静态地块分块预渲染：8×8 格一块离屏 canvas，键 = 地图/地面版本/
  // 天气/画质缩放。帧循环只贴图 + 画动态层（水光、倒影、涟漪、网格）。
  // 块内绘制临时切换 ctx/isoCam 与三个格集合（水/占用/草），画完恢复。
  const GROUND_CHUNK = 8;
  const groundChunks = new Map();
  function groundScale() {
    // 第 18.2.1 阶段修正：分块分辨率随镜头缩放自适应——默认探索缩放
    // （≈0.37）下 1.25 已足够（地面纹理本身柔和），放大时再升到 2；
    // 固定 2 倍曾让默认视角的工作集达数百 MB 并引发缓存抖动。
    if (sceneLook.simple) return 1;
    if (lookPref.quality === "low") return 1;
    if (isoCam.zoom < 0.55) return 1.25;
    if (isoCam.zoom < 1.1 || lookPref.quality === "medium") return 1.5;
    return 2;
  }
  function paintGroundSkirt(toScreen, x0, y0, x1, y1) {
    // 围合版裙边：以每格自身高度挂土层立面（旧版固定 z=0），出现在扩展
    // 网格的最外圈（邻格不存在处），即世界边缘的土层厚度。
    const img = loadIsoImage(isoAssetHref("terrain_face_soil"));
    const drop = LEVEL_H * 1.6 * isoCam.zoom;
    for (let gy = y0; gy < y1; gy += 1) {
      for (let gx = x0; gx < x1; gx += 1) {
        if (!isoGrassCells.has(gx + ":" + gy)) continue;
        const cell = groundCellAt(gx, gy);
        if (!cell) continue;
        const z = cell.t === "water" || cell.pass === "water" ? cell.z - 0.35 : cell.z;
        const edges = [];
        if (!isoGrassCells.has(gx + ":" + (gy + 1))) edges.push([project(gx, gy + 1, z), project(gx + 1, gy + 1, z)]);
        if (!isoGrassCells.has((gx + 1) + ":" + gy)) edges.push([project(gx + 1, gy, z), project(gx + 1, gy + 1, z)]);
        for (const edge of edges) {
          const p1 = toScreen(edge[0]);
          const p2 = toScreen(edge[1]);
          ctx.beginPath();
          ctx.moveTo(p1.sx, p1.sy);
          ctx.lineTo(p2.sx, p2.sy);
          ctx.lineTo(p2.sx, p2.sy + drop);
          ctx.lineTo(p1.sx, p1.sy + drop);
          ctx.closePath();
          ctx.fillStyle = "#8a6a48";
          ctx.fill();
          if (img) {
            const base = ctx.getTransform();
            ctx.save();
            ctx.clip();
            ctx.setTransform(base.multiply(new DOMMatrix([p2.sx - p1.sx, p2.sy - p1.sy, 0, drop, p1.sx, p1.sy])));
            ctx.drawImage(img, 0, 0, 1, 1);
            ctx.restore();
          }
          ctx.fillStyle = "rgba(60,40,20,0.16)";
          ctx.fill();
          for (const [f, style] of [[0.42, "rgba(58,36,16,0.20)"], [0.68, "rgba(255,238,205,0.10)"]]) {
            ctx.beginPath();
            ctx.moveTo(p1.sx, p1.sy + drop * f);
            ctx.lineTo(p2.sx, p2.sy + drop * f);
            ctx.lineTo(p2.sx, p2.sy + drop * (f + 0.09));
            ctx.lineTo(p1.sx, p1.sy + drop * (f + 0.09));
            ctx.closePath();
            ctx.fillStyle = style;
            ctx.fill();
          }
        }
      }
    }
  }
  function paintGroundFaces(toScreen, x0, y0, x1, y1) {
    // 围合版高差立面：与 isoDrawFaces 同规则（南/东共享边、高侧挂面），
    // 取格走 groundCellAt，围合高地与地图内高地共用同一套立面语言。
    for (let gy = y0; gy < y1; gy += 1) {
      for (let gx = x0; gx < x1; gx += 1) {
        const cell = groundCellAt(gx, gy);
        if (!cell || cell.t === "water" || cell.pass === "water") continue;
        const h = cell.z;
        const grassTop = cell.t === "grass" && cell.top !== "stone" && cell.top !== "soil";
        const south = groundCellAt(gx, gy + 1);
        if (south) {
          const hn = south.t === "water" || south.pass === "water" ? south.z - 0.35 : south.z;
          if (hn < h) {
            isoFaceQuad(toScreen,
              toScreen(project(gx, gy + 1, h)), toScreen(project(gx + 1, gy + 1, h)),
              toScreen(project(gx + 1, gy + 1, hn)), toScreen(project(gx, gy + 1, hn)),
              h - hn >= 2, grassTop);
          }
        }
        const east = groundCellAt(gx + 1, gy);
        if (east) {
          const hn = east.t === "water" || east.pass === "water" ? east.z - 0.35 : east.z;
          if (hn < h) {
            isoFaceQuad(toScreen,
              toScreen(project(gx + 1, gy, h)), toScreen(project(gx + 1, gy + 1, h)),
              toScreen(project(gx + 1, gy + 1, hn)), toScreen(project(gx + 1, gy, hn)),
              h - hn >= 2, grassTop);
          }
        }
      }
    }
  }
  function renderGroundChunk(cx, cy) {
    const S = groundScale();
    const gx0 = cx * GROUND_CHUNK;
    const gy0 = cy * GROUND_CHUNK;
    const corners = [
      project(gx0, gy0, 0), project(gx0 + GROUND_CHUNK, gy0, 0),
      project(gx0, gy0 + GROUND_CHUNK, 0), project(gx0 + GROUND_CHUNK, gy0 + GROUND_CHUNK, 0)
    ];
    const minX = Math.min(corners[0].sx, corners[1].sx, corners[2].sx, corners[3].sx) - TILE_W * 0.6;
    const maxX = Math.max(corners[0].sx, corners[1].sx, corners[2].sx, corners[3].sx) + TILE_W * 0.6;
    const minY = Math.min(corners[0].sy, corners[1].sy, corners[2].sy, corners[3].sy) - (TILE_H * 0.6 + LEVEL_H * 3.4);
    const maxY = Math.max(corners[0].sy, corners[1].sy, corners[2].sy, corners[3].sy) + (LEVEL_H * 3.8 + TILE_H * 0.8);
    const w = Math.max(2, Math.ceil((maxX - minX) * S));
    const h = Math.max(2, Math.ceil((maxY - minY) * S));
    const cnv = document.createElement("canvas");
    cnv.width = w;
    cnv.height = h;
    const terrainObj = new Map();
    for (const o of state.objects) if (o.layer === "terrain") terrainObj.set(o.x + ":" + o.y, o);
    const water = new Set();
    const grass = new Set();
    const occ = new Set();
    for (let gy = gy0 - 1; gy < gy0 + GROUND_CHUNK + 1; gy += 1) {
      for (let gx = gx0 - 1; gx < gx0 + GROUND_CHUNK + 1; gx += 1) {
        const cell = groundCellAt(gx, gy);
        if (!cell) continue;
        const key = gx + ":" + gy;
        const tobj = terrainObj.get(key);
        if (!tobj || tobj.kind !== "wood") grass.add(key);
        if (cell.t === "water" || cell.pass === "water") water.add(key);
      }
    }
    for (const o of state.objects) {
      if (o.layer === "water" || (o.art && o.art.shape === "pond")) {
        for (let cy2 = 0; cy2 < (o.h || 1); cy2 += 1) {
          for (let cx2 = 0; cx2 < (o.w || 1); cx2 += 1) water.add((o.x + cx2) + ":" + (o.y + cy2));
        }
      }
      if (o.hidden) continue;
      if (["terrain", "road", "water", "light", "effect", "character", "collision", "interaction"].includes(o.layer)) continue;
      for (let cy2 = 0; cy2 < (o.h || 1); cy2 += 1) {
        for (let cx2 = 0; cx2 < (o.w || 1); cx2 += 1) occ.add((o.x + cx2) + ":" + (o.y + cy2));
      }
    }
    const chunkMissing = [];
    const saved = {
      ctx, camX: isoCam.x, camY: isoCam.y, camZ: isoCam.zoom,
      water: isoWaterCells, depth: isoWaterDepth, occ: isoOccupiedCells, grass: isoGrassCells, stat: groundStatic
    };
    try {
      ctx = cnv.getContext("2d");
      isoCam.x = (minX + maxX) / 2;
      isoCam.y = (minY + maxY) / 2;
      isoCam.zoom = S;
      isoWaterCells = water;
      isoWaterDepth = computeWaterDepth(water);
      isoOccupiedCells = occ;
      isoGrassCells = grass;
      groundStatic = true;
      const vrect = { width: w, height: h };
      const toScreen = (p) => isoScreenPoint(p, vrect);
      // 基底填充（第 18.2.1 阶段修正）：只在本块自有格的菱形下垫一层
      // 草甸底色（每格菱形向外扩 ~1.5px 封住抗锯齿接缝）。早期版本整块
      // 画布满铺底色，相邻块后画时其边距区的满铺色会盖掉先画块的纹理
      // 地面，形成规则的平板绿带与三角碎片——围合截图中地面呈碎片状
      // 散布的根源。边距区必须保持透明，只留立面/精灵的自然外溢。
      ctx.fillStyle = "#6f8f4e";
      for (let gy = gy0; gy < gy0 + GROUND_CHUNK; gy += 1) {
        for (let gx = gx0; gx < gx0 + GROUND_CHUNK; gx += 1) {
          const cell = groundCellAt(gx, gy);
          if (!cell) continue;
          const pts = isoDiamond(toScreen, gx, gy, cell.z);
          const ccx = (pts[0].sx + pts[2].sx) / 2;
          const ccy = (pts[0].sy + pts[2].sy) / 2;
          ctx.beginPath();
          for (let i = 0; i < pts.length; i += 1) {
            const px = pts[i].sx + (pts[i].sx - ccx) * 0.03;
            const py = pts[i].sy + (pts[i].sy - ccy) * 0.06;
            if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
        }
      }
      for (let gy = gy0; gy < gy0 + GROUND_CHUNK; gy += 1) {
        for (let gx = gx0; gx < gx0 + GROUND_CHUNK; gx += 1) {
          const cell = groundCellAt(gx, gy);
          if (!cell) continue;
          const real = terrainObj.get(gx + ":" + gy);
          const obj = real
            ? Object.assign({}, real, { envCell: cell })
            : { id: "apron:" + gx + ":" + gy, layer: "terrain", kind: "grass", name: "", x: gx, y: gy, w: 1, h: 1, art: {}, envCell: cell };
          isoGroundCell(obj, toScreen, false);
        }
      }
      paintGroundSkirt(toScreen, gx0, gy0, gx0 + GROUND_CHUNK, gy0 + GROUND_CHUNK);
      paintGroundFaces(toScreen, gx0, gy0, gx0 + GROUND_CHUNK, gy0 + GROUND_CHUNK);
      // 围合精灵烘焙：林带/湖岸/草坡精灵按锚点所在块画入静态层（含接触
      // 阴影与季节变体），帧循环不再逐棵绘制——默认视角下数百棵远景树
      // 的逐帧 drawImage 曾是帧时间大头。地图内群落仍逐帧画（带摇曳）。
      for (const s of envSprites) {
        if (!s.baked) continue;
        if (Math.floor(s.x / GROUND_CHUNK) !== cx || Math.floor(s.y / GROUND_CHUNK) !== cy) continue;
        let href = s.art.href;
        let imgId = s.envBaseId;
        const variants = ISO_SEASON_VARIANTS[s.envBaseId];
        if (variants && variants[sceneLook.season]) {
          imgId = variants[sceneLook.season];
          href = isoAssetHref(imgId);
        }
        const img = loadIsoImage(href);
        if (!img) { chunkMissing.push(imgId); continue; }
        const a = anchorFor({ x: s.x, y: s.y, w: 1, h: 1, iw: s.art.iw, z: s.envZ, aspect: img.naturalHeight / img.naturalWidth });
        const tl = toScreen({ sx: a.dx, sy: a.dy });
        const bt = toScreen(a.bottom);
        ctx.fillStyle = "rgba(20,40,16,0.13)";
        ctx.beginPath();
        ctx.ellipse(bt.sx, bt.sy, a.w * S * 0.26, a.w * S * 0.11, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.drawImage(img, tl.sx, tl.sy, a.w * S, a.h * S);
      }
    } finally {
      ctx = saved.ctx;
      isoCam.x = saved.camX;
      isoCam.y = saved.camY;
      isoCam.zoom = saved.camZ;
      isoWaterCells = saved.water;
      isoWaterDepth = saved.depth;
      isoOccupiedCells = saved.occ;
      isoGrassCells = saved.grass;
      groundStatic = saved.stat;
    }
    // 纹理未就绪时先交一版平色地面，待图片到齐后由 drawGroundChunks
    // 触发整块重烘焙，避免把"没纹理的一帧"永久冻进缓存。
    const WATCH = ISO_GRASS_TOPS6.concat(["terrain_face_soil", "terrain_edge_grass", "terrain_edge_water", "terrain_path_stone_01", "decor_tuft_01", "decor_flower_01", "decor_pebble_01", "decor_leaf_01"]);
    const missing = WATCH.filter((id) => !loadIsoImage(isoAssetHref(id))).concat(chunkMissing);
    return { cnv, minX, minY, w: maxX - minX, h: maxY - minY, missing };
  }
  function drawGroundChunks(rect, minWX, minWY, maxWX, maxWY) {
    const S = groundScale();
    const cx0 = Math.floor(minWX / GROUND_CHUNK);
    const cx1 = Math.floor(maxWX / GROUND_CHUNK);
    const cy0 = Math.floor(minWY / GROUND_CHUNK);
    const cy1 = Math.floor(maxWY / GROUND_CHUNK);
    const jobs = [];
    for (let cy = cy0; cy <= cy1; cy += 1) {
      for (let cx = cx0; cx <= cx1; cx += 1) jobs.push([cx, cy]);
    }
    jobs.sort((a, b) => (a[0] + a[1]) - (b[0] + b[1]) || a[1] - b[1]);
    const keep = new Set();
    for (const [cx, cy] of jobs) {
      const key = layout.id + "|" + groundRev + "|" + sceneLook.weather + "|" + sceneLook.season + "|" + S + "|" + cx + ":" + cy;
      keep.add(key);
      let entry = groundChunks.get(key);
      if (entry && !(entry.missing && entry.missing.length)) {
        // LRU 刷新：命中即移到队尾，淘汰只发生在队首的旧块上。
        groundChunks.delete(key);
        groundChunks.set(key, entry);
      }
      if (!entry || (entry.missing && entry.missing.length && entry.missing.every((id) => loadIsoImage(isoAssetHref(id))))) {
        entry = renderGroundChunk(cx, cy);
        entry.px = entry.cnv.width * entry.cnv.height;
        groundChunks.set(key, entry);
      }
      const dx = (entry.minX - isoCam.x) * isoCam.zoom + rect.width / 2;
      const dy = (entry.minY - isoCam.y) * isoCam.zoom + rect.height / 2;
      ctx.drawImage(entry.cnv, dx, dy, entry.w * isoCam.zoom, entry.h * isoCam.zoom);
    }
    // 像素预算淘汰（约 36M px ≈ 144MB 上限）：只淘汰本帧未用到的块，
    // 当前工作集永不淘汰——杜绝"淘汰→重烘→再淘汰"的缓存抖动。
    let totalPx = 0;
    for (const entry of groundChunks.values()) totalPx += entry.px || 0;
    if (totalPx > 36000000) {
      for (const [key, entry] of groundChunks) {
        if (totalPx <= 36000000) break;
        if (!keep.has(key)) {
          groundChunks.delete(key);
          totalPx -= entry.px || 0;
        }
      }
    }
  }
  // 建造/调试网格：动态叠加层，只在 showGrid 时画（普通模式永不出现）。
  function isoGridOverlay(toScreen) {
    ctx.save();
    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.lineWidth = 1;
    for (let gy = 0; gy < layout.rows; gy += 1) {
      for (let gx = 0; gx < layout.cols; gx += 1) {
        const cell = terrain.cellAt(gx, gy);
        const z = cell.t === "water" || cell.pass === "water" ? cell.z - 0.35 : cell.z;
        isoTrace(isoDiamond(toScreen, gx, gy, z));
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  // ---- 环境精灵：围合林带 + 地图内植被群落（纯视觉，不入 state.objects） ----
  let envSprites = [];
  let envSceneId = ""; // envSprites 的归属场景；切场景后必须与 layout.id 一致
  function buildEnvSprites() {
    envSprites = [];
    envSceneId = layout.id;
    const APRON = apronSpec();
    if (!APRON) return;
    const blocked = new Set();
    for (const o of state.objects) {
      if (["terrain", "road", "water", "light", "effect", "collision"].includes(o.layer)) continue;
      for (let cy = 0; cy < (o.h || 1); cy += 1) {
        for (let cx = 0; cx < (o.w || 1); cx += 1) blocked.add((o.x + cx) + ":" + (o.y + cy));
      }
      if (o.interact && o.interact.spot) blocked.add(o.interact.spot.x + ":" + o.interact.spot.y);
    }
    const TREES = ["plant_tree_oak_01", "plant_tree_pine_01", "plant_tree_oak_01", "plant_tree_fruit_round_01"];
    const push = (gx, gy, id, iw, z, cellKey) => {
      envSprites.push({
        id: "env:" + envSprites.length, layer: "plant", kind: "env", name: "",
        x: gx, y: gy, w: 1, h: 1, envZ: z, envCell: cellKey || "",
        envBaseId: id, baked: !cellKey,
        art: { source: "image", href: isoAssetHref(id), iw }, blocks: false
      });
    };
    const treeAt = (gx, gy, z, far) => {
      const pick = TREES[hash("et" + gx + "," + gy) % TREES.length];
      const iw = (pick === "plant_tree_pine_01" ? 1.3 : pick === "plant_tree_fruit_round_01" ? 1.5 : 1.6)
        * (0.85 + (hash("es" + gx + "," + gy) % 50) / 100) * (far || 1);
      push(gx + 0.1 + (hash("ejx" + gx + "," + gy) % 60) / 100, gy + 0.1 + (hash("ejy" + gx + "," + gy) % 60) / 100, pick, iw, z, "");
    };
    // 北侧林带（高地/山林）：两格以外成林，越远越大（景深由尺度与雾化层补足）。
    for (let gy = -APRON.n + 1; gy <= -1; gy += 1) {
      for (let gx = -APRON.w; gx < layout.cols + APRON.e; gx += 1) {
        const cell = apronCellAt(gx, gy);
        if (!cell || cell.t === "water") continue;
        const r = hash("env" + gx + "," + gy) % 100;
        const dist = -gy;
        if (dist >= 2 && r < 48) treeAt(gx, gy, cell.z, 1 + (dist - 2) * 0.07);
        else if (r < 62) push(gx + 0.2, gy + 0.2, "plant_bush_01", 0.8 + (hash("eb" + gx + "," + gy) % 40) / 100, cell.z, "");
      }
    }
    // 西/东林带：上半部密、下半部疏。
    for (const side of [-1, 1]) {
      for (let gy = -2; gy < layout.rows; gy += 1) {
        for (let k = 2; k <= (side < 0 ? APRON.w : APRON.e); k += 1) {
          const gx = side < 0 ? -k : layout.cols + k - 1;
          const cell = apronCellAt(gx, gy);
          if (!cell || cell.t === "water") continue;
          const r = hash("env" + gx + "," + gy) % 100;
          const density = gy < layout.rows * 0.55 ? 44 : 26;
          if (r < density) treeAt(gx, gy, cell.z, 1);
          else if (r < density + 16) push(gx + 0.2, gy + 0.2, "plant_bush_01", 0.75 + (hash("eb" + gx + "," + gy) % 40) / 100, cell.z, "");
        }
      }
    }
    // 南侧草坡：只放低矮灌木/草簇，不遮挡可玩区；湖岸放草簇（芦苇代用）。
    for (let gy = layout.rows; gy < layout.rows + APRON.s; gy += 1) {
      for (let gx = -APRON.w; gx < layout.cols + APRON.e; gx += 1) {
        const cell = apronCellAt(gx, gy);
        if (!cell) continue;
        const r = hash("env" + gx + "," + gy) % 100;
        if (cell.t === "water") {
          if (r < 30) push(gx + 0.25, gy + 0.25, "decor_tuft_01", 0.55, cell.z - 0.35, "");
          continue;
        }
        if (gy === layout.rows && r < 34) push(gx + 0.2, gy + 0.2, "plant_bush_01", 0.7 + (hash("eb" + gx + "," + gy) % 35) / 100, cell.z, "");
        else if (r < 16) push(gx + 0.3, gy + 0.3, "decor_tuft_01", 0.5, cell.z, "");
      }
    }
    // 地图内群落：噪声场成簇（乔木不新增——模板树已定点；这里补灌木/花
    // 簇/岸边草簇/高地边缘灌木），锚格被情侣放置物占用时绘制时跳过。
    for (let gy = 0; gy < layout.rows; gy += 1) {
      for (let gx = 0; gx < layout.cols; gx += 1) {
        const cell = terrain.cellAt(gx, gy);
        if (cell.t !== "grass" || cell.top === "stone" || cell.top === "soil") continue;
        const key = gx + ":" + gy;
        if (blocked.has(key)) continue;
        const r = hash("envin" + gx + "," + gy) % 100;
        const shore = [[0, 1], [0, -1], [1, 0], [-1, 0]].some(([ddx, ddy]) => {
          const c = groundCellAt(gx + ddx, gy + ddy);
          return c && (c.t === "water" || c.pass === "water");
        });
        if (shore) {
          if (r < 52) push(gx + 0.2 + (hash("ejx" + gx + "," + gy) % 50) / 100, gy + 0.2 + (hash("ejy" + gx + "," + gy) % 50) / 100, "decor_tuft_01", 0.52, cell.z, key);
          continue;
        }
        const cluster = isoNoise(gx, gy, 2.6, "env");
        if (cluster > 0.64 && r < 72) {
          if (r < 30) push(gx + 0.15, gy + 0.15, "plant_bush_01", 0.8 + (hash("eb" + gx + "," + gy) % 35) / 100, cell.z, key);
          else if (r < 52) push(gx + 0.3, gy + 0.3, "decor_flower_01", 0.55, cell.z, key);
          else push(gx + 0.3, gy + 0.3, "decor_tuft_01", 0.5, cell.z, key);
          continue;
        }
        if (cell.z >= 1 && r < 20) {
          const lower = [[0, 1], [0, -1], [1, 0], [-1, 0]].some(([ddx, ddy]) => {
            const c = groundCellAt(gx + ddx, gy + ddy);
            return c && c.z < cell.z;
          });
          if (lower) push(gx + 0.2, gy + 0.2, "plant_bush_01", 0.75, cell.z, key);
        }
      }
    }
  }
  // 把方形纹理按格子基向量仿射贴进菱形：菱形是平行四边形，单位正方形可精确
  // 映射，纹理方向与格子方向一致。flipX/flipY/swap 提供镜像与旋转变体。
  function isoCellTexture(img, toScreen, gx, gy, flipX, flipY, swap) {
    const t = toScreen(project(gx, gy, 0));
    const r = toScreen(project(gx + 1, gy, 0));
    const l = toScreen(project(gx, gy + 1, 0));
    let ux = r.sx - t.sx;
    let uy = r.sy - t.sy;
    let vx = l.sx - t.sx;
    let vy = l.sy - t.sy;
    let ox = t.sx;
    let oy = t.sy;
    if (swap) { const px = ux; const py = uy; ux = vx; uy = vy; vx = px; vy = py; }
    if (flipX) { ox += ux; oy += uy; ux = -ux; uy = -uy; }
    if (flipY) { ox += vx; oy += vy; vx = -vx; vy = -vy; }
    const base = ctx.getTransform();
    ctx.save();
    ctx.setTransform(base.multiply(new DOMMatrix([ux, uy, vx, vy, ox, oy])));
    ctx.drawImage(img, 0, 0, 1, 1);
    ctx.restore();
  }
  function isoWaterDir(x, y) {
    if (isoWaterCells.has(x + ":" + (y + 1))) return "s";
    if (isoWaterCells.has(x + ":" + (y - 1))) return "n";
    if (isoWaterCells.has((x + 1) + ":" + y)) return "e";
    if (isoWaterCells.has((x - 1) + ":" + y)) return "w";
    return "";
  }
  // 第 17.4 阶段：水面格的波光（时间驱动的绘制层动画，不影响走路；
  // 减少动态时静态）。now 为 performance.now()。
  // 第 18.2 阶段：世界空间连续采样——整幅纹理按 period×period 格切分，
  // 每格只采样与世界坐标对应的子矩形，相邻格采样相邻条带，纹理跨格
  // 连续（逐格整幅贴图时纹理自带的明暗结构逐格重复，远看仍是格纹）。
  function isoCellTextureSub(img, toScreen, gx, gy, z, u0, v0, su, sv) {
    const p1 = toScreen(project(gx, gy, z));
    const p2 = toScreen(project(gx + 1, gy, z));
    const p4 = toScreen(project(gx, gy + 1, z));
    const base = ctx.getTransform();
    ctx.setTransform(base.multiply(new DOMMatrix([
      p2.sx - p1.sx, p2.sy - p1.sy,
      p4.sx - p1.sx, p4.sy - p1.sy,
      p1.sx, p1.sy
    ])).multiply(new DOMMatrix([su, 0, 0, sv, u0, v0])));
    ctx.drawImage(img, 0, 0, 1, 1);
    ctx.setTransform(base);
  }
  function isoWaterShimmer(toScreen, gx, gy, z) {
    const now = performance.now();
    const still = reduced();
    const phase = still ? 0 : now / 520 + (gx * 7 + gy * 3) * 1.7;
    const c = toScreen(project(gx + 0.5 + (still ? 0 : Math.sin(phase) * 0.08), gy + 0.5, z));
    ctx.save();
    ctx.fillStyle = "rgba(255,255,255," + (0.16 + (still ? 0 : 0.07 * Math.sin(phase))).toFixed(3) + ")";
    ctx.beginPath();
    ctx.ellipse(c.sx, c.sy, TILE_W * 0.22 * isoCam.zoom, TILE_H * 0.1 * isoCam.zoom, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // 第 18.2 阶段：河岸过渡——草/土/沙格与水相邻时叠加 edge_water 纹理，
  // 泡沫线 alpha 脉动（减少动态时静态）。从草格分支抽出，三种地表共用。
  function isoShoreOverlay(object, toScreen, pts, cell) {
    const waterDir = isoWaterDir(object.x, object.y);
    if (!waterDir) return;
    const edge = loadIsoImage(isoAssetHref("terrain_edge_water"));
    if (!edge) return;
    ctx.save();
    isoTrace(pts);
    ctx.clip();
    // 第 18.2.1 阶段：分块预渲染时 alpha 按格哈希取静态值（0.6–0.9 参差，
    // 岸线不再是一条等亮度的规则白带）；动态脉动只留在旧的逐帧路径。
    ctx.globalAlpha = groundStatic
      ? 0.6 + (hash("sa" + object.x + "," + object.y) % 30) / 100
      : reduced() ? 0.85 : 0.68 + 0.2 * Math.sin(performance.now() / 700 + (object.x * 5 + object.y) * 1.3);
    if (waterDir === "s") isoCellTextureZ(edge, toScreen, object.x, object.y, cell.z, false, false, false);
    else if (waterDir === "n") isoCellTextureZ(edge, toScreen, object.x, object.y, cell.z, false, true, false);
    else if (waterDir === "e") isoCellTextureZ(edge, toScreen, object.x, object.y, cell.z, false, false, true);
    else isoCellTextureZ(edge, toScreen, object.x, object.y, cell.z, false, true, true);
    ctx.restore();
    // 湿润岸带：靠水一侧一条不规则深色带（宽度按格哈希变化），压住岸线
    // 的几何感，让草地是"渐渐湿润着没入水里"而不是硬边相接。
    if (groundStatic) {
      const c = { sx: (pts[0].sx + pts[1].sx + pts[2].sx + pts[3].sx) / 4, sy: (pts[0].sy + pts[1].sy + pts[2].sy + pts[3].sy) / 4 };
      const edgeIdx = waterDir === "s" ? [3, 2] : waterDir === "n" ? [0, 1] : waterDir === "e" ? [1, 2] : [0, 3];
      const inset = 0.14 + (hash("sb" + object.x + "," + object.y) % 14) / 100;
      const a = pts[edgeIdx[0]];
      const b = pts[edgeIdx[1]];
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(a.sx, a.sy);
      ctx.lineTo(b.sx, b.sy);
      ctx.lineTo(b.sx + (c.sx - b.sx) * inset, b.sy + (c.sy - b.sy) * inset);
      ctx.lineTo(a.sx + (c.sx - a.sx) * inset, a.sy + (c.sy - a.sy) * inset);
      ctx.closePath();
      ctx.fillStyle = "rgba(64,88,46,0.20)";
      ctx.fill();
      ctx.restore();
    }
  }
  // 第 18.2 阶段：地表装饰层——纯视觉贴花（草簇/小花/碎石/落叶），只落在
  // 可步行草地格上，零碰撞零规则；按格哈希确定性分布（双端一致、刷新不
  // 跳动），密度随画质分级；被物体占用的格与近水岸线格不落贴花，避免
  // 视觉与实际占位不一致。草簇/小花在非静态时随风轻摆。
  const ISO_DECOR = [
    { id: "decor_tuft_01", sway: true }, { id: "decor_tuft_01", sway: true },
    { id: "decor_flower_01", sway: true }, { id: "decor_tuft_01", sway: true },
    { id: "decor_flower_01", sway: true }, { id: "decor_leaf_01", sway: false },
    { id: "decor_tuft_01", sway: true }, { id: "decor_flower_01", sway: true },
    { id: "decor_pebble_01", sway: false }, { id: "decor_tuft_01", sway: true },
    // 第 18.2.1 第二轮：蕨类入池（低占比，作林下/湿润感群落点缀）。
    { id: "plant_fern_01", sway: true }, { id: "decor_tuft_01", sway: true }
  ];
  function isoGroundDecor(object, toScreen, cell) {
    if (layout.id === "house-1") return;
    if (isoOccupiedCells.has(object.x + ":" + object.y)) return;
    if (isoWaterDir(object.x, object.y)) return;
    // 第 18.2.1 阶段：装饰改成簇状分布——先过噪声簇门（成片出现、成片
    // 留白），再按画质密度抽样；旧版均匀随机撒点在画面上读作"深色小
    // 方块"。碎石份额下调且尺寸缩小、落叶减半，草簇/小花为主。
    const cluster = isoNoise(object.x, object.y, 3.4, "dc");
    if (cluster < 0.42) return;
    const gate = hash("dg" + object.x + "," + object.y) % 100;
    const limit = sceneLook.simple ? 16 : sceneLook.particle >= 1 ? 44 : 30;
    if (gate >= limit) return;
    const pick = ISO_DECOR[hash("dt" + object.x + "," + object.y) % ISO_DECOR.length];
    const img = loadIsoImage(isoAssetHref(pick.id));
    if (!img) return;
    const jx = 0.24 + (hash("jx" + object.x + "," + object.y) % 52) / 100;
    const jy = 0.24 + (hash("jy" + object.x + "," + object.y) % 52) / 100;
    const c = toScreen(project(object.x + jx, object.y + jy, cell.z));
    const sizeBase = pick.id === "decor_pebble_01" ? 0.2 : pick.id === "decor_leaf_01" ? 0.24 : 0.3;
    const w = TILE_W * isoCam.zoom * (sizeBase + (hash("jw" + object.x + "," + object.y) % 16) / 100);
    const h = w * (img.naturalHeight / img.naturalWidth);
    let dx = 0;
    if (pick.sway && !sceneLook.still && !sceneLook.simple && !groundStatic) {
      dx = Math.sin(performance.now() / 850 + hash("sw" + object.x + "," + object.y) % 7) * 1.6 * isoCam.zoom;
    }
    ctx.drawImage(img, c.sx - w / 2 + dx, c.sy - h + TILE_H * isoCam.zoom * 0.16, w, h);
  }
  // 第 18.2.1 第二轮校准：河岸石块与水草——与水相邻的草/沙格在靠水一侧
  // 点缀水草簇（decor_tuft）或石块簇（decor_pebble），呼应参考图的河岸
  // 石块与水草。isoGroundDecor 按设计避开近水格（防贴花压岸线），故岸边
  // 装饰独立一层：确定性哈希分布、约四成留白、纯视觉零碰撞；占用格不落。
  function isoBankDecor(object, toScreen, cell) {
    if (layout.id === "house-1") return;
    if (isoOccupiedCells.has(object.x + ":" + object.y)) return;
    const dir = isoWaterDir(object.x, object.y);
    if (!dir) return;
    const gate = hash("bk" + object.x + "," + object.y) % 100;
    if (gate >= 62) return;
    const reed = gate % 10 < 5;
    // 水草用 18.2.1 第二轮新增的专用芦苇素材 plant_reed_01（香蒲水草簇，
    // 384 画布底锚），石块簇沿用 decor_pebble_01。
    const img = loadIsoImage(isoAssetHref(reed ? "plant_reed_01" : "decor_pebble_01"));
    if (!img) return;
    const dv = { s: [0, 1], n: [0, -1], e: [1, 0], w: [-1, 0] }[dir];
    const jx = 0.5 + dv[0] * 0.30 + ((hash("bjx" + object.x + "," + object.y) % 21) - 10) / 100;
    const jy = 0.5 + dv[1] * 0.30 + ((hash("bjy" + object.x + "," + object.y) % 21) - 10) / 100;
    const c = toScreen(project(object.x + jx, object.y + jy, cell.z));
    const sizeBase = reed ? 0.52 : 0.30;
    const w = TILE_W * isoCam.zoom * (sizeBase + (hash("bjw" + object.x + "," + object.y) % 12) / 100);
    const h = w * (img.naturalHeight / img.naturalWidth);
    ctx.drawImage(img, c.sx - w / 2, c.sy - h + TILE_H * isoCam.zoom * 0.16, w, h);
  }
  function isoGroundCell(object, toScreen, showGrid) {
    // 第 18.2.1 阶段：取格优先用调用方注入的 envCell（分块渲染时为
    // groundCellAt 结果，含围合层伪格）；缺省时与旧行为一致走真实地形。
    const cell = object.envCell || terrain.cellAt(object.x, object.y);
    // 地形水格：水面画在本地形层下方 0.35 层（低于两岸）。
    // 第 18.2 阶段：按离岸距离分深浅（岸边浅、中央深）+ 沿河道流向的
    // 缓慢水纹（方向取自更深的相邻水格），波光保留。动画克制：流速慢、
    // 透明度低，避免闪烁。
    if (cell.t === "water" || cell.pass === "water") {
      const wz = cell.z - 0.35;
      const pts = isoDiamond(toScreen, object.x, object.y, wz);
      const depthHere = isoWaterDepth.get(object.x + ":" + object.y) || 0;
      isoTrace(pts);
      // 第 18.2.1 第二轮校准：水色由蓝系改青绿系，向 design-tokens 靠拢
      // （调整前 #79b4d6/#5ea3cc/#478cbc → 浅 #87CDBF / 中 #5FB3A6 / 深 #357D80）。
      ctx.fillStyle = depthHere <= 0 ? "#87cdbf" : depthHere === 1 ? "#5fb3a6" : "#357d80";
      ctx.fill();
      ctx.save();
      isoTrace(pts);
      ctx.clip();
      if (!sceneLook.simple) {
        // 流向水纹：向更深一格的方向缓慢漂移的短弧线。
        let fdx = 0;
        let fdy = 1;
        let best = depthHere;
        for (const [ddx, ddy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
          const nd = isoWaterDepth.get((object.x + ddx) + ":" + (object.y + ddy));
          if (nd != null && nd > best) { best = nd; fdx = ddx; fdy = ddy; }
        }
        // 第 18.2.1 阶段：本函数只在分块预渲染中调用，水纹取固定相位
        // （按格哈希错开）；动态波光由帧循环的水面 FX 层绘制。
        const drift = (0.5 + (hash("fl" + object.x + "," + object.y) % 40) / 40) % 1;
        ctx.strokeStyle = "rgba(255,255,255,0.16)";
        ctx.lineWidth = Math.max(1, 1.4 * isoCam.zoom);
        for (const off of [-0.22, 0.18]) {
          const cxp = object.x + 0.5 + fdx * (drift - 0.5) * 0.7 + (fdy !== 0 ? off : 0);
          const cyp = object.y + 0.5 + fdy * (drift - 0.5) * 0.7 + (fdx !== 0 ? off : 0);
          const c = toScreen(project(cxp, cyp, wz));
          ctx.beginPath();
          ctx.ellipse(c.sx, c.sy, TILE_W * 0.13 * isoCam.zoom, TILE_H * 0.055 * isoCam.zoom, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        // 浅水水底石块（静态）：只在离岸 0 层、按格哈希疏落。
        if (depthHere <= 0 && hash("st" + object.x + "," + object.y) % 3 === 0) {
          ctx.fillStyle = "rgba(88,108,118,0.35)";
          for (const [sox, soy, sr] of [[0.3, 0.62, 0.10], [0.68, 0.4, 0.07]]) {
            const c = toScreen(project(object.x + sox, object.y + soy, wz));
            ctx.beginPath();
            ctx.ellipse(c.sx, c.sy, TILE_W * sr * isoCam.zoom, TILE_H * sr * isoCam.zoom, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      ctx.restore();
      if (showGrid) {
        isoTrace(pts);
        ctx.strokeStyle = "rgba(255,255,255,0.35)";
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      return;
    }
    const pts = isoDiamond(toScreen, object.x, object.y, cell.z);
    isoTrace(pts);
    if (object.kind === "wood") {
      ctx.fillStyle = (object.art && object.art.fill) || "#e7d3b8";
      ctx.fill();
    } else if (cell.top === "stone" && layerFlags.path) {
      // 第 18.2.1 第二轮校准：石板路基色 #cfc4ae → #d6c09c，向 design-tokens
      // 的 path #D5B890 沙土系靠拢（数据层 top=stone 不变，仅渲染色）。
      ctx.fillStyle = "#d6c09c";
      ctx.fill();
      const stoneImg = loadIsoImage(isoAssetHref("terrain_path_stone_01"));
      if (stoneImg) {
        const minX = Math.min(pts[0].sx, pts[1].sx, pts[2].sx, pts[3].sx);
        const maxX = Math.max(pts[0].sx, pts[1].sx, pts[2].sx, pts[3].sx);
        const minY = Math.min(pts[0].sy, pts[1].sy, pts[2].sy, pts[3].sy);
        const maxY = Math.max(pts[0].sy, pts[1].sy, pts[2].sy, pts[3].sy);
        ctx.save();
        ctx.clip();
        ctx.drawImage(stoneImg, minX, minY - (maxY - minY) * 0.35, maxX - minX, (maxY - minY) * 1.7);
        ctx.restore();
      }
    } else if ((cell.top === "soil" || cell.t === "soil") && layerFlags.path) {
      // 第 18.2 阶段：土色也走同一噪声通道，与草地明暗起伏同源、衔接不跳色。
      // 第 18.2.1 第二轮校准：土路色 #bd9264→#d3ac7c 改为 #c7a677→#d8bc92，
      // 向 design-tokens 的 path #D5B890 靠拢。
      ctx.fillStyle = isoLerpColor("#c7a677", "#d8bc92", isoNoise(object.x, object.y, 3.1, "a"));
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = "rgba(122,91,58,0.30)";
      const c = toScreen(project(object.x + 0.5, object.y + 0.5, cell.z));
      ctx.beginPath();
      ctx.ellipse(c.sx, c.sy, TILE_W * 0.3 * isoCam.zoom, TILE_H * 0.15 * isoCam.zoom, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      if (layerFlags.shore) isoShoreOverlay(object, toScreen, pts, cell);
    } else if ((cell.t === "sand" || cell.top === "sand") && layerFlags.path) {
      ctx.fillStyle = isoLerpColor("#d8c49a", "#ead9b4", isoNoise(object.x, object.y, 3.1, "a"));
      ctx.fill();
      if (layerFlags.shore) isoShoreOverlay(object, toScreen, pts, cell);
      if (layerFlags.decor) isoBankDecor(object, toScreen, cell);
    } else {
      // 第 18.2 阶段：填充色沿值噪声连续插值（深绿→亮绿），纹理由另一
      // 通道噪声按「区域」选取六张全幅草纹之一（同区域同纹理、边界平滑
      // 过渡），镜像由哈希决定。旧的逐格哈希选纹+旧点阵 c 纹理已退役：
      // 远景不再出现任何格状规律（17.7 棋盘格未通过项的最终处理）。
      const tone = isoNoise(object.x, object.y, 3.1, "a");
      // 第 18.2.1 第二轮校准：填充基色由 #6fae50→#80bd5d 改为 #5f7c44→#8cab60，
      // 向 design-tokens 的 grassShade #566E41 / grassBase #829D54 /
      // grassLight #A7BD69 色带靠拢（仍沿同一噪声通道连续插值，不回棋盘）。
      ctx.fillStyle = isoLerpColor("#5f7c44", "#8cab60", tone);
      ctx.fill();
      // 纹理按同一色调从深到亮选取（六张已按明暗排序）：相邻格即使跨纹
      // 理，明暗也连续，不会再出现交替格纹；逐格镜像翻转会让纹理自带
      // 渐变方向逐格反转、同样形成棋盘感，故此处不翻转。
      const pick = Math.min(ISO_GRASS_TOPS6.length - 1, Math.floor(tone * ISO_GRASS_TOPS6.length));
      const img = layerFlags.texture ? loadIsoImage(isoAssetHref(ISO_GRASS_TOPS6[pick])) : null;
      if (img) {
        ctx.save();
        ctx.clip();
        ctx.globalAlpha = 0.95;
        const period = 4;
        isoCellTextureSub(img, toScreen, object.x, object.y, cell.z, ((object.x % period) + period) % period / period, ((object.y % period) + period) % period / period, 1 / period, 1 / period);
        ctx.restore();
        // 色调和：六张纹理自带色偏差异较大（均值 #1a451c–#9c9031），在纹理
        // 之上压一层低透明的 token 基色 #829D54，把整体色相拉回色板带，
        // 同时保留纹理细节与噪声明暗（alpha 仅 0.13，不平涂）。
        isoTrace(pts);
        ctx.fillStyle = "rgba(130,157,84,0.13)";
        ctx.fill();
      }
      if (sceneLook.weather === "snow") {
        isoTrace(pts);
        ctx.fillStyle = "rgba(255,255,255,0.26)";
        ctx.fill();
      }
      if (layerFlags.shore) isoShoreOverlay(object, toScreen, pts, cell);
      if (layerFlags.decor) isoGroundDecor(object, toScreen, cell);
      if (layerFlags.decor) isoBankDecor(object, toScreen, cell);
    }
    if (showGrid) {
      isoTrace(pts);
      ctx.strokeStyle = "rgba(255,255,255,0.35)";
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
  // isoCellTexture 的高度版本：菱形基向量取自指定高度层的投影。
  function isoCellTextureZ(img, toScreen, gx, gy, z, flipX, flipY, swap) {
    const t = toScreen(project(gx, gy, z));
    const r = toScreen(project(gx + 1, gy, z));
    const l = toScreen(project(gx, gy + 1, z));
    let ux = r.sx - t.sx;
    let uy = r.sy - t.sy;
    let vx = l.sx - t.sx;
    let vy = l.sy - t.sy;
    let ox = t.sx;
    let oy = t.sy;
    if (swap) { const px = ux; const py = uy; ux = vx; uy = vy; vx = px; vy = py; }
    if (flipX) { ox += ux; oy += uy; ux = -ux; uy = -uy; }
    if (flipY) { ox += vx; oy += vy; vx = -vx; vy = -vy; }
    const base = ctx.getTransform();
    ctx.save();
    ctx.setTransform(base.multiply(new DOMMatrix([ux, uy, vx, vy, ox, oy])));
    ctx.drawImage(img, 0, 0, 1, 1);
    ctx.restore();
  }
  function isoDrawSkirt(toScreen) {
    // 地图外围裙边：草格朝向非草格的前缘（南西 B-L 边、南东 R-B 边）挂一层
    // 泥土立面，整张地块因此有厚度。立面纹理按边基向量仿射贴图，底部加一层
    // 暗色收尾；转角处两边用同一立面纹理收尾（近似，corner 件已备在资产里，
    // 引擎暂未单独贴角件）。草格邻接水面时裙边即为土岸。
    const img = loadIsoImage(isoAssetHref("terrain_face_soil"));
    const drop = LEVEL_H * 1.6 * isoCam.zoom;
    for (const key of isoGrassCells) {
      const parts = key.split(":");
      const gx = Number(parts[0]);
      const gy = Number(parts[1]);
      const edges = [];
      if (!isoGrassCells.has(gx + ":" + (gy + 1))) edges.push([project(gx, gy + 1, 0), project(gx + 1, gy + 1, 0)]);
      if (!isoGrassCells.has((gx + 1) + ":" + gy)) edges.push([project(gx + 1, gy, 0), project(gx + 1, gy + 1, 0)]);
      for (const edge of edges) {
        const p1 = toScreen(edge[0]);
        const p2 = toScreen(edge[1]);
        ctx.beginPath();
        ctx.moveTo(p1.sx, p1.sy);
        ctx.lineTo(p2.sx, p2.sy);
        ctx.lineTo(p2.sx, p2.sy + drop);
        ctx.lineTo(p1.sx, p1.sy + drop);
        ctx.closePath();
        ctx.fillStyle = "#8a6a48";
        ctx.fill();
        if (img) {
          const base = ctx.getTransform();
          ctx.save();
          ctx.clip();
          ctx.setTransform(base.multiply(new DOMMatrix([p2.sx - p1.sx, p2.sy - p1.sy, 0, drop, p1.sx, p1.sy])));
          ctx.drawImage(img, 0, 0, 1, 1);
          ctx.restore();
        }
        ctx.fillStyle = "rgba(60,40,20,0.16)";
        ctx.fill();
        // 第 18.2 阶段：裙边同样加两道沉积层理色带，与内部立面统一。
        for (const [f, style] of [[0.42, "rgba(58,36,16,0.20)"], [0.68, "rgba(255,238,205,0.10)"]]) {
          ctx.beginPath();
          ctx.moveTo(p1.sx, p1.sy + drop * f);
          ctx.lineTo(p2.sx, p2.sy + drop * f);
          ctx.lineTo(p2.sx, p2.sy + drop * (f + 0.09));
          ctx.lineTo(p1.sx, p1.sy + drop * (f + 0.09));
          ctx.closePath();
          ctx.fillStyle = style;
          ctx.fill();
        }
      }
    }
  }
  // 第 17.4 阶段：相邻格高差立面。南向与东向的共享边上，较高格向较低格
  // 挂一面土层立面（仿射贴 terrain_face_soil）；高差 >= 2 层时叠深色作
  // 悬崖色调。地图外围的整体裙边仍由 isoDrawSkirt 负责，这里只管内部高差。
  function isoFaceQuad(toScreen, p1, p2, p3, p4, cliff, grassTop) {
    const img = loadIsoImage(isoAssetHref("terrain_face_soil"));
    const lipImg = loadIsoImage(isoAssetHref("terrain_edge_grass"));
    // p1->p2 为上沿（较高格一侧的边），p4/p3 为下沿。
    ctx.beginPath();
    ctx.moveTo(p1.sx, p1.sy);
    ctx.lineTo(p2.sx, p2.sy);
    ctx.lineTo(p3.sx, p3.sy);
    ctx.lineTo(p4.sx, p4.sy);
    ctx.closePath();
    ctx.fillStyle = cliff ? "#77572f" : "#8a6a48";
    ctx.fill();
    if (img) {
      const base = ctx.getTransform();
      ctx.save();
      ctx.clip();
      ctx.setTransform(base.multiply(new DOMMatrix([
        p2.sx - p1.sx, p2.sy - p1.sy,
        p4.sx - p1.sx, p4.sy - p1.sy,
        p1.sx, p1.sy
      ])));
      ctx.drawImage(img, 0, 0, 1, 1);
      // 第 18.2 阶段：土层分层——纹理空间里两道横向色带（上暗下亮），
      // 让立面有沉积层理而不是一整块平涂。
      ctx.fillStyle = "rgba(58,36,16,0.20)";
      ctx.fillRect(0, 0.40, 1, 0.10);
      ctx.fillStyle = "rgba(255,238,205,0.10)";
      ctx.fillRect(0, 0.66, 1, 0.07);
      // 第 18.2.1 第二轮校准：石砌层理——在土层纹理上叠一层低透明的
      // 石墙分缝（横向灰缝 + 逐行错位的竖缝 + 石色轻染），呼应参考图的
      // 住宅台地石墙质感；alpha 克制，读作"土石混合挡墙"而非整面换贴图。
      // 竖缝错位按立面屏幕位置哈希，相邻立面不完全对齐、避免规则感。
      ctx.fillStyle = "rgba(170,165,138,0.10)";
      ctx.fillRect(0, 0, 1, 1);
      ctx.fillStyle = "rgba(66,60,48,0.22)";
      for (const v of [0.30, 0.55, 0.80]) ctx.fillRect(0, v, 1, 0.030);
      const seedOff = (Math.abs(Math.round(p1.sx * 3 + p1.sy * 7)) % 2) * 0.25;
      for (let row = 0; row < 4; row += 1) {
        const v0 = row * 0.25;
        const off = (row % 2 ? 0.22 : 0.0) + seedOff * 0.1;
        for (const u of [0.18 + off, 0.52 + off, 0.84 - off * 0.4]) {
          if (u > 0.02 && u < 0.97) ctx.fillRect(u, v0 + 0.02, 0.026, 0.21);
        }
      }
      ctx.restore();
    }
    if (cliff) {
      ctx.fillStyle = "rgba(52,34,16,0.28)";
      ctx.fill();
    }
    // 第 18.2 阶段：草唇——terrain_edge_grass 条带沿立面上沿贴一段，
    // 草 fringe 垂过土面，高台边缘不再是硬切线。两面在转角处自然交叠，
    // 代替整块立体渲染的 corner 件（其比例与逐格仿射管线不合，见 18.2 节）。
    if (grassTop && lipImg) {
      const q1 = { sx: p1.sx + (p4.sx - p1.sx) * 0.52, sy: p1.sy + (p4.sy - p1.sy) * 0.52 };
      const q2 = { sx: p2.sx + (p3.sx - p2.sx) * 0.52, sy: p2.sy + (p3.sy - p2.sy) * 0.52 };
      const base = ctx.getTransform();
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(p1.sx, p1.sy);
      ctx.lineTo(p2.sx, p2.sy);
      ctx.lineTo(q2.sx, q2.sy);
      ctx.lineTo(q1.sx, q1.sy);
      ctx.closePath();
      ctx.clip();
      ctx.setTransform(base.multiply(new DOMMatrix([
        p2.sx - p1.sx, p2.sy - p1.sy,
        q1.sx - p1.sx, q1.sy - p1.sy,
        p1.sx, p1.sy
      ])));
      ctx.globalAlpha = 0.95;
      ctx.drawImage(lipImg, 0, 0, 1, 1);
      ctx.restore();
    }
  }
  function isoDrawFaces(toScreen) {
    if (!terrain.hasFeatures) return;
    for (let y = 0; y < layout.rows; y += 1) {
      for (let x = 0; x < layout.cols; x += 1) {
        const cell = terrain.cellAt(x, y);
        if (cell.t === "water") continue;
        const h = cell.z;
        const grassTop = cell.t === "grass" && cell.top !== "stone" && cell.top !== "soil";
        // 南边（与 y+1 格的共享边）
        if (y + 1 < layout.rows) {
          const hn = terrain.heightAt(x, y + 1);
          if (hn < h) {
            isoFaceQuad(toScreen,
              toScreen(project(x, y + 1, h)), toScreen(project(x + 1, y + 1, h)),
              toScreen(project(x + 1, y + 1, hn)), toScreen(project(x, y + 1, hn)),
              h - hn >= 2, grassTop
            );
          }
        }
        // 东边（与 x+1 格的共享边）
        if (x + 1 < layout.cols) {
          const hn = terrain.heightAt(x + 1, y);
          if (hn < h) {
            isoFaceQuad(toScreen,
              toScreen(project(x + 1, y, h)), toScreen(project(x + 1, y + 1, h)),
              toScreen(project(x + 1, y + 1, hn)), toScreen(project(x + 1, y, hn)),
              h - hn >= 2, grassTop
            );
          }
        }
      }
    }
  }
  // 第 18.2 阶段：轻微倒影——北岸一格内的高大物体（树/建筑）在水面留一个
  // 纵向压扁的镜像（翻转 + 低透明 + 随时间轻微横摆），裁剪在水格菱形内。
  // 只做贴岸一格、低画质关闭，成本可控。
  function isoDrawReflections(toScreen) {
    if (sceneLook.simple || !isoWaterCells.size || isoCam.zoom < 0.7) return;
    const byCell = new Map();
    for (const object of state.objects) {
      if (object.hidden) continue;
      if (object.layer !== "plant" && object.layer !== "building") continue;
      const info = isoAssetFor(object);
      if (!info || info.iw < 1.1) continue;
      for (let cy = 0; cy < (object.h || 1); cy += 1) {
        for (let cx = 0; cx < (object.w || 1); cx += 1) byCell.set((object.x + cx) + ":" + (object.y + cy), object);
      }
    }
    if (!byCell.size) return;
    const still = reduced();
    for (const key of isoWaterCells) {
      const parts = key.split(":");
      const wx = Number(parts[0]);
      const wy = Number(parts[1]);
      const obj = byCell.get(wx + ":" + (wy - 1)) || byCell.get(wx + ":" + (wy - 2));
      if (!obj) continue;
      const info = isoAssetFor(obj);
      const img = info && loadIsoImage(info.href);
      if (!img) continue;
      const wz = (terrain.cellAt(wx, wy).z || 0) - 0.35;
      const pts = isoDiamond(toScreen, wx, wy, wz);
      const topMid = { sx: (pts[0].sx + pts[1].sx) / 2, sy: (pts[0].sy + pts[1].sy) / 2 };
      const bw = info.iw * TILE_W * isoCam.zoom;
      const bh = bw * (img.naturalHeight / img.naturalWidth);
      const wob = still ? 0 : Math.sin(performance.now() / 900 + wx * 2 + wy) * 1.5 * isoCam.zoom;
      ctx.save();
      isoTrace(pts);
      ctx.clip();
      ctx.globalAlpha = 0.15;
      ctx.translate(topMid.sx + wob, topMid.sy);
      ctx.scale(1, -0.5);
      ctx.drawImage(img, -bw / 2, -bh, bw, bh);
      ctx.restore();
    }
  }
  // 第 18.2 阶段：雨天水面涟漪——水格上扩散的小椭圆环，相位按格哈希错开。
  function isoRainRipples(toScreen) {
    if (sceneLook.weather !== "rain" || sceneLook.simple) return;
    const now = performance.now();
    const still = reduced();
    let n = 0;
    for (const key of isoWaterCells) {
      if (n >= 22) break;
      const parts = key.split(":");
      const wx = Number(parts[0]);
      const wy = Number(parts[1]);
      const wz = (terrain.cellAt(wx, wy).z || 0) - 0.35;
      const phase = still ? 0.4 : (now / 850 + (hash("rr" + key) % 100) / 100) % 1;
      const jx = 0.2 + (hash("rx" + key) % 60) / 100;
      const jy = 0.2 + (hash("ry" + key) % 60) / 100;
      const c = toScreen(project(wx + jx, wy + jy, wz));
      ctx.save();
      ctx.strokeStyle = "rgba(255,255,255," + (0.34 * (1 - phase)).toFixed(3) + ")";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(c.sx, c.sy, (2 + phase * 9) * isoCam.zoom, (1 + phase * 4) * isoCam.zoom, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      n += 1;
    }
  }
  // 第 18.2 阶段：蝴蝶——最多两只，沿花坛/花丛物体的利萨茹曲线低飞，
  // 翅膀高频轻扇。纯绘制层；低画质与减少动态时不画。
  function isoButterflies(toScreen) {
    if (sceneLook.simple || sceneLook.still || sceneLook.particle < 0.5) return;
    const anchors = [];
    for (const object of state.objects) {
      if (object.hidden) continue;
      const shape = (object.art && object.art.shape) || "";
      if (shape === "flower" || shape === "planter" || object.kind === "garden") anchors.push(object);
      if (anchors.length >= 2) break;
    }
    if (!anchors.length) return;
    const now = performance.now();
    const s = isoCam.zoom;
    anchors.forEach((object, i) => {
      const t = now / 1000;
      const cx = object.x + (object.w || 1) / 2 + Math.sin(t * 0.6 + i * 2.4) * 0.9;
      const cy = object.y + (object.h || 1) / 2 + Math.cos(t * 0.83 + i * 1.7) * 0.6;
      const cz = (terrain.cellAt(Math.floor(cx), Math.floor(cy)).z || 0) + 0.55 + Math.sin(t * 2.1 + i) * 0.08;
      const p = toScreen(project(cx, cy, cz));
      const flap = Math.sin(now / 60 + i * 2) * 0.5;
      ctx.save();
      ctx.translate(p.sx, p.sy);
      ctx.fillStyle = i ? "rgba(240,164,90,0.92)" : "rgba(233,150,180,0.92)";
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.rotate(side * (0.55 + flap * 0.45));
        ctx.beginPath();
        ctx.ellipse(side * 4.5 * s, 0, 4.5 * s, 2.6 * s, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = "rgba(70,50,40,0.9)";
      ctx.fillRect(-0.7 * s, -2.6 * s, 1.4 * s, 5.2 * s);
      ctx.restore();
    });
  }
  function isoGroundTexture(object, toScreen) {
    // 道路（石板）与水面：逐格菱形贴图/填色，不用一张大图拉伸。
    const isWater = object.layer === "water" || (object.art && object.art.shape === "pond");
    const stoneImg = isWater ? null : loadIsoImage(isoAssetHref("terrain_path_stone_01"));
    for (let cy = 0; cy < (object.h || 1); cy += 1) {
      for (let cx = 0; cx < (object.w || 1); cx += 1) {
        const gx = object.x + cx;
        const gy = object.y + cy;
        const pts = isoDiamond(toScreen, gx, gy);
        isoTrace(pts);
        if (isWater) {
          ctx.fillStyle = (gx + gy) % 2 ? "#63a9cf" : "#5da3c9";
          ctx.fill();
          ctx.save();
          ctx.clip();
          isoWaterShimmer(toScreen, gx, gy, 0);
          ctx.restore();
        } else {
          ctx.fillStyle = "#cfc4ae";
          ctx.fill();
          if (stoneImg) {
            const minX = Math.min(pts[0].sx, pts[1].sx, pts[2].sx, pts[3].sx);
            const maxX = Math.max(pts[0].sx, pts[1].sx, pts[2].sx, pts[3].sx);
            const minY = Math.min(pts[0].sy, pts[1].sy, pts[2].sy, pts[3].sy);
            const maxY = Math.max(pts[0].sy, pts[1].sy, pts[2].sy, pts[3].sy);
            ctx.save();
            ctx.clip();
            ctx.drawImage(stoneImg, minX, minY - (maxY - minY) * 0.35, maxX - minX, (maxY - minY) * 1.7);
            ctx.restore();
          }
        }
      }
    }
  }
  const ISO_FILL_SHAPES = { soil: 1, sprout: 1, catyard: 1, rug: 1, wall: 1 };
  function isoFillFootprint(object, toScreen) {
    for (let cy = 0; cy < (object.h || 1); cy += 1) {
      for (let cx = 0; cx < (object.w || 1); cx += 1) {
        const pts = isoDiamond(toScreen, object.x + cx, object.y + cy);
        isoTrace(pts);
        ctx.fillStyle = (object.art && object.art.fill) || "#d7e4c4";
        ctx.fill();
      }
    }
  }
  function isoDeckZ(object) {
    // 角色站在桥面格上时，按桥图片的桥面线反推脚底高度（沿用 standalone 的 deckZAt 思路）。
    if (object.layer !== "character") return 0;
    const cx = object.x + (object.w || 1) / 2;
    const cy = object.y + (object.h || 1) / 2;
    for (const deck of state.objects) {
      if (!isoIsDeck(deck)) continue;
      if (cx < deck.x || cx >= deck.x + deck.w || cy < deck.y || cy >= deck.y + deck.h) continue;
      const info = isoAssetFor(deck);
      const img = info && loadIsoImage(info.href);
      if (!info || !img || !info.deckLine) return 0.35;
      const a = anchorFor({ x: deck.x, y: deck.y, w: deck.w, h: deck.h, iw: info.iw, z: 0, aspect: img.naturalHeight / img.naturalWidth });
      const feet = project(cx, cy, 0);
      const ti = Math.min(1, Math.max(0, (feet.sx - a.dx) / a.w));
      const f = info.deckLine.base - info.deckLine.dip * Math.sin(Math.PI * ti);
      return Math.max(0, (feet.sy - (a.dy + f * a.h)) / LEVEL_H);
    }
    return 0;
  }
  // 第 17.4 阶段：物体的渲染高度（层）。静态物体按其南缘中心所在格的地形
  // 高度抬升；角色按脚下格的有效高度（高地/台阶/桥面插值）并做平滑过渡，
  // 无地形 deck 时回退 17.2 的物体桥面高度（isoDeckZ）。
  function isoRenderZ(object) {
    // 第 18.2.1 阶段：环境精灵自带锚点高度（围合高地/水面），优先于地形查询。
    if (object.envZ != null) return object.envZ;
    if (object.layer === "character") {
      const cx = object.x + (object.w || 1) / 2;
      const cy = object.y + (object.h || 1) / 2;
      const cell = terrain.cellAt(cx, cy);
      let target;
      if (cell.link === "deck" || cell.z > 0) target = terrain.effectiveHeightAt(cx, cy);
      else target = isoDeckZ(object);
      const prev = isoZMemo.get(object.id);
      const next = prev == null ? target : prev + (target - prev) * 0.45;
      isoZMemo.set(object.id, next);
      return next;
    }
    const sx = object.x + (object.w || 1) / 2;
    const sy = object.y + (object.h || 1) - 0.01;
    return terrain.heightAt(sx, sy);
  }
  function isoObjectBox(object, toScreen) {
    let info = (object.layer === "character" ? isoFrameFor(object, performance.now()) : null) || isoAssetFor(object);
    // 第 18.2.1 阶段：季节变体在绘制期替换（基础映射不变，见 ISO_SEASON_VARIANTS）。
    if (info && ISO_SEASON_VARIANTS[info.id]) {
      const variant = ISO_SEASON_VARIANTS[info.id][sceneLook.season];
      if (variant) info = Object.assign({}, info, { id: variant, href: isoAssetHref(variant) });
    }
    if (info && object.id === "vis-house") {
      const stageId = HOUSE_STAGE_IDS[build.doc ? build.doc.stage : 0] || HOUSE_STAGE_IDS[0];
      if (stageId !== info.id) info = { id: stageId, href: isoAssetHref(stageId), iw: info.iw };
    }
    const img = info && loadIsoImage(info.href);
    if (info && img) {
      const a = anchorFor({ x: object.x, y: object.y, w: object.w, h: object.h, iw: info.iw, z: isoRenderZ(object), aspect: img.naturalHeight / img.naturalWidth });
      const tl = toScreen({ sx: a.dx, sy: a.dy });
      const bt = toScreen(a.bottom);
      return { x: tl.sx, y: tl.sy, w: a.w * isoCam.zoom, h: a.h * isoCam.zoom, bottom: bt, img, info };
    }
    const corners = isoFootprintPts(object, toScreen);
    const minX = Math.min(corners[0].sx, corners[1].sx, corners[2].sx, corners[3].sx);
    const maxX = Math.max(corners[0].sx, corners[1].sx, corners[2].sx, corners[3].sx);
    const minY = Math.min(corners[0].sy, corners[1].sy, corners[2].sy, corners[3].sy);
    const maxY = Math.max(corners[0].sy, corners[1].sy, corners[2].sy, corners[3].sy);
    return { x: minX, y: minY, w: maxX - minX, h: maxY - minY, bottom: { sx: (minX + maxX) / 2, sy: maxY }, img: null, info: null };
  }
  // 第 17.4 阶段：桥分层绘制。桥图片按桥面线（deckLine）拆三层：
  // 远侧栏杆+桥面（线以上）与支撑桥拱（线+栏杆带以下）在正常深度序绘制，
  // 近侧栏杆带留到所有角色画完后补画，站在桥面上的人脚部被近栏遮住。
  const DECK_RAIL_BAND = 0.16;
  function isoDeckCurvePts(box, offset) {
    const dl = box.info.deckLine;
    const pts = [];
    for (let i = 0; i <= 10; i += 1) {
      const t = i / 10;
      pts.push({ sx: box.x + t * box.w, sy: box.y + (dl.base - dl.dip * Math.sin(Math.PI * t)) * box.h + offset });
    }
    return pts;
  }
  function isoDeckClip(topPts, bottomPts) {
    ctx.beginPath();
    ctx.moveTo(topPts[0].sx, topPts[0].sy);
    for (const p of topPts.slice(1)) ctx.lineTo(p.sx, p.sy);
    for (const p of bottomPts.slice().reverse()) ctx.lineTo(p.sx, p.sy);
    ctx.closePath();
    ctx.clip();
  }
  function isoDeckBase(box) {
    const curve = isoDeckCurvePts(box, 0);
    const band = DECK_RAIL_BAND * box.h;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(box.x, box.y);
    ctx.lineTo(box.x + box.w, box.y);
    for (const p of curve.slice().reverse()) ctx.lineTo(p.sx, p.sy);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(box.img, box.x, box.y, box.w, box.h);
    ctx.restore();
    ctx.save();
    isoDeckClip(isoDeckCurvePts(box, band), [
      { sx: box.x, sy: box.y + box.h },
      { sx: box.x + box.w, sy: box.y + box.h }
    ]);
    ctx.drawImage(box.img, box.x, box.y, box.w, box.h);
    ctx.restore();
  }
  function isoDeckRail(box) {
    const band = DECK_RAIL_BAND * box.h;
    ctx.save();
    isoDeckClip(isoDeckCurvePts(box, 0), isoDeckCurvePts(box, band));
    ctx.drawImage(box.img, box.x, box.y, box.w, box.h);
    ctx.restore();
  }
  // 瀑布动画：资产图 + 向下滚动的半透明水纹 + 落点泡沫脉动（减少动态时静态）。
  function isoWaterfallFx(box) {
    const now = performance.now();
    const still = reduced();
    ctx.save();
    ctx.beginPath();
    ctx.rect(box.x, box.y, box.w, box.h);
    ctx.clip();
    if (!still) {
      ctx.strokeStyle = "rgba(255,255,255,0.35)";
      ctx.lineWidth = Math.max(2, box.w * 0.03);
      ctx.setLineDash([box.h * 0.08, box.h * 0.14]);
      ctx.lineDashOffset = -(now / 28) % (box.h * 0.22);
      for (const f of [0.38, 0.52, 0.66]) {
        ctx.beginPath();
        ctx.moveTo(box.x + box.w * f, box.y + box.h * 0.3);
        ctx.lineTo(box.x + box.w * f, box.y + box.h * 0.97);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }
    const foamA = still ? 0.3 : 0.26 + 0.13 * Math.sin(now / 300);
    ctx.fillStyle = "rgba(255,255,255," + foamA.toFixed(3) + ")";
    ctx.beginPath();
    ctx.ellipse(box.x + box.w / 2, box.y + box.h * 0.97, box.w * 0.3, box.h * 0.05, 0, 0, Math.PI * 2);
    ctx.fill();
    // 第 18.2.1 阶段：落点水雾——底部一团缓慢呼吸的径向白雾 + 外扩泡沫圈。
    const mistA = still ? 0.13 : 0.11 + 0.04 * Math.sin(now / 700);
    const mist = ctx.createRadialGradient(box.x + box.w / 2, box.y + box.h * 0.96, 0, box.x + box.w / 2, box.y + box.h * 0.96, box.w * 0.55);
    mist.addColorStop(0, "rgba(255,255,255," + mistA.toFixed(3) + ")");
    mist.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = mist;
    ctx.beginPath();
    ctx.ellipse(box.x + box.w / 2, box.y + box.h * 0.96, box.w * 0.55, box.h * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
    const ringPhase = still ? 0.5 : (now / 1400) % 1;
    ctx.strokeStyle = "rgba(255,255,255," + (0.22 * (1 - ringPhase)).toFixed(3) + ")";
    ctx.lineWidth = Math.max(1, box.w * 0.012);
    ctx.beginPath();
    ctx.ellipse(box.x + box.w / 2, box.y + box.h * 0.97, box.w * (0.2 + ringPhase * 0.3), box.h * (0.03 + ringPhase * 0.05), 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  function drawIsoObject(object, toScreen, glowId, boxes) {
    const art = object.art || {};
    const shape = art.shape || "";
    const bob = object.layer === "effect" && !reduced() ? Math.sin(performance.now() / 500 + hash(object.id)) * 3 : 0;
    const box = isoObjectBox(object, toScreen);
    boxes.set(object, box);
    ctx.save();
    if (object.id === glowId) {
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = "rgba(246, 217, 138, 0.95)";
      ctx.beginPath();
      ctx.ellipse(box.bottom.sx, box.bottom.sy, Math.max(12, box.w * 0.3), Math.max(6, box.w * 0.15), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (object.ghost) ctx.globalAlpha = 0.45;
    if (object.offline) ctx.globalAlpha = 0.5;
    if (object.layer === "light") {
      ctx.globalCompositeOperation = "lighter";
      const c = toScreen(project(object.x + object.w / 2, object.y + object.h / 2, 0));
      const r = Math.max(object.w, object.h) * TILE_W * isoCam.zoom * 0.45;
      paintObject(ctx, object, c.sx - r, c.sy - r * 0.6, r * 2, r * 1.2);
    } else if (shape === "waterfall") {
      if (box.img) {
        ctx.drawImage(box.img, box.x, box.y, box.w, box.h);
        isoWaterfallFx(box);
      } else {
        isoGroundTexture(object, toScreen);
      }
    } else if (shape === "stone" || object.layer === "water" || shape === "pond") {
      isoGroundTexture(object, toScreen);
    } else if (box.img) {
      if (object.layer === "building") {
        // 第 17.3 阶段：建筑接触阴影。日光自左上，影子落向右下，按占地放大
        // 一层柔和椭圆垫在建筑脚底，替代大建筑原先无垫影的悬浮感。
        ctx.fillStyle = "rgba(20,40,16,0.16)";
        ctx.beginPath();
        ctx.ellipse(box.bottom.sx + box.w * 0.1, box.bottom.sy + box.h * 0.02, box.w * 0.42, box.w * 0.17, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (object.layer !== "character" && box.info && box.info.iw <= 2.2) {
        ctx.fillStyle = "rgba(20,40,16,0.13)";
        ctx.beginPath();
        ctx.ellipse(box.bottom.sx, box.bottom.sy, box.w * 0.26, box.w * 0.11, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      let drawY = box.y + bob;
      let drawH = box.h;
      if (object.layer === "character" && object.id !== "pet-bell" && (!object.pose || object.pose.state === "idle")) {
        // 站立呼吸：整图绕脚底做极轻微的纵向伸缩（脚底锚点不动）。
        const breathe = 1 + Math.sin(performance.now() / 560 + hash(object.id)) * 0.012;
        drawH = box.h * breathe;
        drawY = box.y + bob + (box.h - drawH);
      }
      if (isoIsDeck(object) && box.info && box.info.deckLine) {
        isoDeckBase(box);
        box.deckObject = object;
        deckRailQueue.push(box);
      } else if (object.layer === "plant" && !sceneLook.still && !sceneLook.simple) {
        const swayA = Math.sin(performance.now() / 900 + hash(object.id)) * 0.022;
        ctx.save();
        ctx.translate(box.bottom.sx, box.bottom.sy);
        ctx.rotate(swayA);
        ctx.translate(-box.bottom.sx, -box.bottom.sy);
        ctx.drawImage(box.img, box.x, drawY, box.w, drawH);
        ctx.restore();
      } else {
        ctx.drawImage(box.img, box.x, drawY, box.w, drawH);
      }
      if (shape === "house" || shape === "workshop") {
        paintSmoke(ctx, box.x + box.w * 0.7, box.y + box.h * 0.08, Math.max(0.6, box.w / (TILE_W * 3)), performance.now() + (hash(object.id) % 3000));
      }
      if (sceneLook.weather === "snow" && (object.layer === "building" || object.layer === "plant")) {
        // 第 18.2 阶段：雪天积雪——屋顶/树冠顶部一层柔和的白色覆盖
        // （径向渐变椭圆，越靠顶部越实），与地面落雪呼应。
        const capY = box.y + box.h * (object.layer === "plant" ? 0.13 : 0.10);
        const cap = ctx.createRadialGradient(box.x + box.w / 2, capY, 0, box.x + box.w / 2, capY, box.w * 0.42);
        cap.addColorStop(0, "rgba(255,255,255,0.55)");
        cap.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = cap;
        ctx.beginPath();
        ctx.ellipse(box.x + box.w / 2, capY, box.w * 0.42, box.h * 0.13, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (ISO_FILL_SHAPES[shape]) {
      isoFillFootprint(object, toScreen);
      if (shape === "sprout") paintObject(ctx, Object.assign({}, object, { bob }), box.x, box.y, box.w, box.h);
    } else {
      paintObject(ctx, Object.assign({}, object, { bob }), box.x, box.y + bob, box.w, box.h);
    }
    if (object.invalid) {
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = "#9a3b32";
      isoTrace(isoFootprintPts(object, toScreen));
      ctx.fill();
    }
    if (object.ghost && !object.invalid) {
      ctx.globalAlpha = 0.25;
      ctx.fillStyle = "#3e7d32";
      isoTrace(isoFootprintPts(object, toScreen));
      ctx.fill();
    }
    if (object.built && Number.isInteger(object.rot)) {
      ctx.globalAlpha = object.ghost ? 0.8 : 1;
      ctx.fillStyle = "#5c4636";
      const mx = object.rot === 90 ? box.x + box.w - 6 : object.rot === 270 ? box.x + 2 : box.x + box.w / 2 - 2;
      const my = object.rot === 180 ? box.y + box.h - 6 : object.rot === 0 ? box.y + 2 : box.y + box.h / 2 - 2;
      ctx.fillRect(mx, my, 4, 4);
    }
    if (object.id === "remote-partner" && object.offline) {
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#5c4636";
      ctx.font = "12px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("离线", box.x + box.w / 2, box.y - 4);
    }
    if (state.selected && state.selected.id === object.id) {
      ctx.strokeStyle = "#8d6248";
      ctx.lineWidth = 2;
      isoTrace(isoFootprintPts(object, toScreen));
      ctx.stroke();
    }
    if (nameVisible(object)) drawName(ctx, object, box.x, box.y, box.w, box.h);
    ctx.restore();
  }
  // 第 18.2.1 阶段：水面动态层（帧循环绘制，不进地块缓存）——波光 +
  // 岸线泡沫微光。只遍历当前可见水格。
  function isoWaterFx(toScreen) {
    if (!isoWaterCells.size) return;
    const still = reduced();
    for (const key of isoWaterCells) {
      const parts = key.split(":");
      const wx = Number(parts[0]);
      const wy = Number(parts[1]);
      const cell = groundCellAt(wx, wy);
      if (!cell) continue;
      const wz = cell.z - 0.35;
      isoWaterShimmer(toScreen, wx, wy, wz);
      // 泡沫微光：只在离岸 0 层（贴岸水格），低透明慢脉动。
      if ((isoWaterDepth.get(key) || 0) <= 0 && !sceneLook.simple) {
        const c = toScreen(project(wx + 0.5, wy + 0.5, wz));
        const pulse = still ? 0.10 : 0.08 + 0.05 * Math.sin(performance.now() / 900 + (wx * 3 + wy * 7));
        ctx.save();
        ctx.strokeStyle = "rgba(255,255,255," + pulse.toFixed(3) + ")";
        ctx.lineWidth = Math.max(1, 1.6 * isoCam.zoom);
        ctx.beginPath();
        ctx.ellipse(c.sx, c.sy, TILE_W * 0.34 * isoCam.zoom, TILE_H * 0.3 * isoCam.zoom, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
  }
  // 第 18.2.1 阶段：桥影——桥面在水面上投下沿光源反方向（右下）偏移的
  // 暗色半透形，只落在真实水格上（与 deck 逻辑一致，不越界上岸）。
  function isoDeckShadows(toScreen, visible) {
    for (const object of visible) {
      if (object.hidden || !isoIsDeck(object)) continue;
      for (let cy = 0; cy < (object.h || 1); cy += 1) {
        for (let cx = 0; cx < (object.w || 1); cx += 1) {
          const gx = object.x + cx;
          const gy = object.y + cy;
          if (!isoWaterCells.has(gx + ":" + gy)) continue;
          const cell = groundCellAt(gx, gy);
          if (!cell) continue;
          const wz = cell.z - 0.35;
          const pts = [
            project(gx + 0.35, gy + 0.5, wz), project(gx + 1.35, gy + 0.5, wz),
            project(gx + 1.35, gy + 1.5, wz), project(gx + 0.35, gy + 1.5, wz)
          ].map((p) => toScreen(p));
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(pts[0].sx, pts[0].sy);
          for (const p of pts.slice(1)) ctx.lineTo(p.sx, p.sy);
          ctx.closePath();
          ctx.fillStyle = "rgba(23,43,66,0.16)";
          ctx.fill();
          ctx.restore();
        }
      }
    }
  }
  function drawIso(started) {
    const rect = canvas.getBoundingClientRect();
    ctx.clearRect(0, 0, rect.width, rect.height);
    paintSky(ctx, rect.width, rect.height, !!apronSpec());
    const toScreen = (p) => isoScreenPoint(p, rect);
    const camSpec = { x: isoCam.x, y: isoCam.y, zoom: isoCam.zoom, cx: rect.width / 2, cy: rect.height / 2 };
    const wc = [
      screenToWorld(0, 0, camSpec), screenToWorld(rect.width, 0, camSpec),
      screenToWorld(0, rect.height, camSpec), screenToWorld(rect.width, rect.height, camSpec)
    ];
    const minWX = Math.min(wc[0].x, wc[1].x, wc[2].x, wc[3].x) - 4;
    const maxWX = Math.max(wc[0].x, wc[1].x, wc[2].x, wc[3].x) + 4;
    const minWY = Math.min(wc[0].y, wc[1].y, wc[2].y, wc[3].y) - 4;
    const maxWY = Math.max(wc[0].y, wc[1].y, wc[2].y, wc[3].y) + 4;
    const visible = cullObjects(state.objects, { x: minWX, y: minWY, w: maxWX - minWX, h: maxWY - minWY });
    state.culled = state.objects.length - visible.length;
    const focus = visit.snapshot();
    const glowId = focus.target && (focus.phase === "approach" || focus.phase === "ready") ? (focus.target.visual || focus.target.id) : "";
    const showGrid = isoGridWanted || build.mode;
    let drawn = 0;
    isoGrassCells = new Set();
    isoWaterCells = new Set();
    for (const object of visible) {
      if (object.layer === "water" || (object.art && object.art.shape === "pond")) {
        for (let cy = 0; cy < (object.h || 1); cy += 1) {
          for (let cx = 0; cx < (object.w || 1); cx += 1) isoWaterCells.add((object.x + cx) + ":" + (object.y + cy));
        }
      }
      if (object.layer === "terrain" && object.kind !== "wood") {
        for (let cy = 0; cy < (object.h || 1); cy += 1) {
          for (let cx = 0; cx < (object.w || 1); cx += 1) {
            isoGrassCells.add((object.x + cx) + ":" + (object.y + cy));
            if (terrain.isWater(object.x + cx, object.y + cy)) isoWaterCells.add((object.x + cx) + ":" + (object.y + cy));
          }
        }
      }
    }
    // 第 18.2 阶段：水深（离岸格数，封顶 2）供水面深浅分层；占用格供地表
    // 装饰避让。每帧按当前可见物体重算，纯绘制层数据。
    isoWaterDepth = memoizedWaterDepth(isoWaterCells);
    isoOccupiedCells = new Set();
    for (const object of visible) {
      if (object.hidden) continue;
      if (["terrain", "road", "water", "light", "effect", "character", "collision", "interaction"].includes(object.layer)) continue;
      for (let cy = 0; cy < (object.h || 1); cy += 1) {
        for (let cx = 0; cx < (object.w || 1); cx += 1) isoOccupiedCells.add((object.x + cx) + ":" + (object.y + cy));
      }
    }
    for (const object of visible) {
      if (object.layer !== "terrain" || object.hidden) continue;
      drawn += 1;
    }
    // 第 18.2.1 阶段：静态地面走分块预渲染（含围合层/裙边/立面/岸线/
    // 装饰），帧循环只叠加动态水光、桥影与（建造/调试时的）网格层。
    // 环境精灵归属校验：任何切场景路径若没重建精灵表（实测存在经
    // loadScene 之外切换 layout 的时序），这里按场景强制对齐，避免把
    // 上一场景的围合精灵烘进新场景的地块（室内出现院子林带的根源）。
    if (envSceneId !== layout.id) buildEnvSprites();
    drawGroundChunks(rect, minWX, minWY, maxWX, maxWY);
    isoWaterFx(toScreen);
    isoDeckShadows(toScreen, visible);
    if (showGrid) isoGridOverlay(toScreen);
    isoDrawReflections(toScreen);
    const envVisible = envSprites.filter((s) => {
      if (s.baked) return false; // 围合精灵已烘焙进地块，只剩地图内群落逐帧画
      if (s.x < minWX - 3 || s.x > maxWX + 3 || s.y < minWY - 3 || s.y > maxWY + 3) return false;
      if (s.envCell && isoOccupiedCells.has(s.envCell)) return false;
      return true;
    });
    const ordered = visible
      .filter((item) => item.layer !== "terrain" && item.layer !== "collision" && item.layer !== "interaction")
      .concat(envVisible)
      .sort((a, b) => isoDepthOf(a) - isoDepthOf(b) || String(a.id).localeCompare(String(b.id)));
    const boxes = new Map();
    deckRailQueue = [];
    for (const object of ordered) {
      if (object.hidden) continue;
      if (object.layer === "light" && object.art && object.art.on === false) continue;
      drawIsoObject(object, toScreen, glowId, boxes);
      drawn += 1;
    }
    if (deckRailQueue.length) {
      const chars = visible.filter((item) => item.layer === "character" && !item.hidden);
      for (const box of deckRailQueue) {
        const deckObj = box.deckObject;
        const near = chars.some((c) => {
          const cx = c.x + (c.w || 1) / 2;
          const cy = c.y + (c.h || 1) / 2;
          return cx >= deckObj.x - 0.6 && cx < deckObj.x + deckObj.w + 0.6 && cy >= deckObj.y - 0.6 && cy < deckObj.y + deckObj.h + 0.6;
        });
        if (near) isoDeckRail(box);
      }
      deckRailQueue = [];
    }
    state.drawn = drawn;
    isoRainRipples(toScreen);
    isoButterflies(toScreen);
    const link = coop.data && coop.data.session;
    const partnerSprite = state.objects.find((item) => item.id === "remote-partner" && !item.hidden && item.online);
    const linked = localActor();
    if (link && link.actionId === "hold" && link.phase === "active" && !link.stale && partnerSprite && linked) {
      const a = toScreen(project(linked.x + linked.w / 2, linked.y + linked.h * 0.55, 0));
      const b = toScreen(project(partnerSprite.x + partnerSprite.w / 2, partnerSprite.y + partnerSprite.h * 0.55, 0));
      ctx.strokeStyle = "rgba(201,137,122,0.85)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(a.sx, a.sy);
      ctx.lineTo(b.sx, b.sy);
      ctx.stroke();
    }
    if (mover && mover.motion.goal && mover.motion.state !== "idle") {
      const p = toScreen(project(mover.motion.goal.x + 0.5, mover.motion.goal.y + 0.5, 0));
      ctx.strokeStyle = "#c9897a";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, Math.max(6, TILE_H * isoCam.zoom * 0.36), 0, Math.PI * 2);
      ctx.stroke();
    }
    paintPhase(ctx, rect.width, rect.height);
    if (sceneLook.night && !sceneLook.simple) {
      for (const object of ordered) {
        const shape = object.art && object.art.shape;
        if (shape !== "house" && shape !== "lamp") continue;
        if (object.hidden) continue;
        const box = boxes.get(object);
        if (!box) continue;
        ctx.fillStyle = LOOK.gold;
        if (shape === "house") {
          // 第 18.2 阶段：灯光呼吸——窗光亮度随时间极缓起伏（静态时恒定）。
          ctx.globalAlpha = sceneLook.still ? 1 : 0.88 + 0.12 * Math.sin(performance.now() / 1700 + hash(object.id));
          ctx.fillRect(box.x + box.w * 0.22, box.y + box.h * 0.52, box.w * 0.12, box.h * 0.12);
          ctx.fillRect(box.x + box.w * 0.64, box.y + box.h * 0.52, box.w * 0.12, box.h * 0.12);
          ctx.globalAlpha = 1;
        } else {
          const bright = object.art.on === true;
          const breathe = sceneLook.still ? 1 : 1 + 0.07 * Math.sin(performance.now() / 1500 + hash(object.id));
          const glowR = Math.min(box.w, box.h) * (bright ? 0.85 : 0.6) * breathe;
          const grad = ctx.createRadialGradient(box.x + box.w * 0.5, box.y + box.h * 0.28, 0, box.x + box.w * 0.5, box.y + box.h * 0.28, glowR);
          grad.addColorStop(0, "rgba(246,217,138,0.5)");
          grad.addColorStop(1, "rgba(246,217,138,0)");
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(box.x + box.w * 0.5, box.y + box.h * 0.28, glowR, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = LOOK.gold;
          ctx.globalAlpha = bright ? 1 : 0.8;
          ctx.beginPath();
          ctx.arc(box.x + box.w * 0.5, box.y + box.h * 0.28, Math.min(box.w, box.h) * (bright ? 0.22 : 0.16), 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      }
    }
    paintAir(ctx, rect.width, rect.height, performance.now());
    paintGarland(ctx, rect.width);
    const hint = visit.hint(localActor());
    if (hint) {
      const hp = toScreen(project(hint.x, hint.y, 0));
      const hy = hp.sy - 6;
      ctx.font = "12px sans-serif";
      ctx.textAlign = "center";
      const width = Math.max(44, ctx.measureText(hint.text).width + 16);
      ctx.fillStyle = "rgba(255,250,243,0.78)";
      round(ctx, hp.sx - width / 2, hy - 18, width, 22, 11);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,.85)";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = "#5c4636";
      ctx.fillText(hint.text, hp.sx, hy - 2);
    }
    if (typeof document !== "undefined" && document.body && document.body.classList.contains("still") !== sceneLook.still) {
      document.body.classList.toggle("still", sceneLook.still);
    }
    state.frameTimes.push(performance.now() - started);
    if (state.frameTimes.length > 60) state.frameTimes.shift();
  }
  let lastFrame = performance.now();
  let looping = false;
  function kick() {
    if (looping || !state.running || (typeof document !== "undefined" && document.hidden)) return;
    looping = true;
    lastFrame = performance.now();
    requestAnimationFrame(frame);
  }
  function follow(dt) {
    const actor = localActor();
    if (!followEnabled || userHold || !actor || !mover || mover.motion.state === "idle") return;
    if (camMode === "panorama") return; // 全景模式下不跟随（临时全览）
    if (viewMode === "iso") {
      const rect = canvas.getBoundingClientRect();
      const b = isoWorldBounds();
      if ((b.maxX - b.minX) * isoCam.zoom <= rect.width && (b.maxY - b.minY) * isoCam.zoom <= rect.height) return;
      const target = project(actor.x + actor.w / 2, actor.y + actor.h / 2, 0);
      const blend = reduced() ? 1 : Math.min(1, dt * 3);
      isoCam.x += (target.sx - isoCam.x) * blend;
      isoCam.y += (target.sy - isoCam.y) * blend;
      isoClamp();
      return;
    }
    const rect = canvas.getBoundingClientRect();
    const view = viewOf(state.camera, rect.width, rect.height, tile);
    const blend = reduced() ? 1 : Math.min(1, dt * 3);
    if (view.w < layout.cols) state.camera.x += (actor.x + actor.w / 2 - view.w / 2 - state.camera.x) * blend;
    if (view.h < layout.rows) state.camera.y += (actor.y + actor.h / 2 - view.h / 2 - state.camera.y) * blend;
    clamp();
  }
  function releasePose(names) {
    const actor = localActor();
    const active = ensureMover();
    if (!actor || !active || !actor.pose || names.indexOf(actor.pose.state) < 0) return;
    active.setPose(null);
  }
  function stepTogether() {
    const actor = localActor();
    const active = ensureMover();
    if (coop.waveUntil && performance.now() > coop.waveUntil) {
      coop.waveUntil = 0;
      releasePose(["wave"]);
    }
    const session = coop.data && coop.data.session;
    if (!session || !actor || !active) {
      if (!coop.waveUntil) releasePose(["hug", "hand", "photo"]);
      return;
    }
    const remoteNow = state.objects.find((item) => item.id === "remote-partner");
    const left = !!(remoteNow && !remoteNow.hidden && remoteNow.offline);
    const expired = session.endsAt > 0 && Date.now() > session.endsAt;
    if (session.stale || expired || left) {
      releasePose(["hug", "hand", "photo", "wave"]);
      if (!coop.ending && hooks && hooks.onCoopStale) {
        coop.ending = true;
        hooks.onCoopStale();
      }
      return;
    }
    if (session.phase !== "active") return;
    if (session.mapId && session.mapId !== layout.id) return;
    if (session.kind === "follow") {
      if (session.role !== "from") return;
      const remote = state.objects.find((item) => item.id === "remote-partner" && !item.hidden && item.online);
      if (!remote) return;
      if (performance.now() - coop.lastFollow < 400) return;
      const gx = Math.round(remote.x);
      const gy = Math.round(remote.y);
      const ax = Math.round(actor.x);
      let tx = gx + (ax <= gx ? -1 : 1);
      let ty = gy;
      if (tx < 0 || tx >= layout.cols) tx = gx;
      if (tx === gx && ty === gy) ty = Math.min(layout.rows - 1, gy + 1);
      if (tx === gx && ty === gy) return;
      const key = session.id + ":" + tx + "," + ty;
      if (coop.going === key && active.motion.state !== "idle") return;
      if (Math.abs(ax - tx) + Math.abs(Math.round(actor.y) - ty) === 0 && active.motion.state === "idle") {
        coop.going = key;
        return;
      }
      coop.lastFollow = performance.now();
      coop.going = key;
      active.command(tx + 0.2, ty + 0.2);
      return;
    }
    const cell = session.you;
    if (!cell || !Number.isInteger(cell.x) || !Number.isInteger(cell.y)) return;
    const key = session.id + ":" + cell.x + "," + cell.y;
    const near = Math.hypot(actor.x + actor.w / 2 - (cell.x + 0.5), actor.y + actor.h / 2 - (cell.y + 0.5)) < 0.45;
    if (near && active.motion.state === "idle") {
      const pose = session.pose || "idle";
      const facing = cell.facing || "s";
      if (!actor.pose || actor.pose.state !== pose || actor.pose.facing !== facing) active.setPose({ state: pose, facing });
      return;
    }
    if (coop.going === key) return;
    coop.going = key;
    active.command(cell.x + 0.2, cell.y + 0.2);
  }
  function frame() {
    if (!state.running || document.hidden) {
      looping = false;
      return;
    }
    const now = performance.now();
    const dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;
    if (ensureMover()) {
      mover.tick(dt);
      const posed = localActor() && localActor().pose;
      if (posed && ["wave", "hug", "hand", "photo"].indexOf(posed.state) >= 0 && mover.motion.state === "idle") {
        mover.motion.frame += dt * 6;
        mover.setPose({ state: posed.state, facing: posed.facing || "s" });
      }
    }
    stepTogether();
    stepRemote(dt);
    noteLocal();
    const walking = mover && mover.motion.state !== "idle";
    if (!walking && visit.snapshot().phase === "approach") {
      const actor = localActor();
      const arrived = actor && visit.arrive(actor);
      if (arrived && arrived.ok && mover) mover.setPose({ state: "idle", facing: arrived.facing || "s" });
      if (arrived) {
        say(arrived.ok ? "到" + arrived.message + "跟前了。" : arrived.message);
        publish(arrived.ok ? [] : [arrived.message]);
      }
    }
    follow(dt);
    draw();
    const petAlive = !!(pet.data && pet.data.ok && pet.data.moment && ((pet.data.moment.mapId || "yard-1") === layout.id));
    const together = !!(coop.data && coop.data.session) || coop.waveUntil > performance.now();
    const lively = !sceneLook.still && !sceneLook.simple && sceneLook.weather !== "clear";
    if (!reduced() || (mover && mover.motion.state !== "idle") || petAlive || together || lively) requestAnimationFrame(frame);
    else looping = false;
  }
  function worldPoint(event) {
    const rect = canvas.getBoundingClientRect();
    const point = event.touches ? event.touches[0] : event;
    if (viewMode === "iso") return isoWorldAtH(point.clientX, point.clientY);
    const placed = originOf(rect);
    return {
      x: placed.x + (point.clientX - rect.left) / (tile * state.camera.zoom),
      y: placed.y + (point.clientY - rect.top) / (tile * state.camera.zoom)
    };
  }
  let drag = null;
  let gesture = "";
  function say(text, object) {
    if (hooks && hooks.onNotice) hooks.onNotice(text, object || null);
  }
  canvas.addEventListener("pointerdown", (event) => {
    if (pointers.size >= 1) {
      gesture = "pinch";
      drag = null;
      return;
    }
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, cx: state.camera.x, cy: state.camera.y, icx: isoCam.x, icy: isoCam.y, moved: false, type: event.pointerType || "mouse", kind: "camera", grabX: 0, grabY: 0 };
    if (build.mode && build.draft) {
      const point = worldPoint(event);
      const ghost = state.objects.find((item) => item.id === "build-draft");
      if (ghost && point.x >= ghost.x && point.y >= ghost.y && point.x < ghost.x + ghost.w && point.y < ghost.y + ghost.h) {
        drag.kind = "piece";
        drag.grabX = point.x - ghost.x;
        drag.grabY = point.y - ghost.y;
      }
    }
    try { canvas.setPointerCapture(event.pointerId); } catch { /* 合成指针事件没有捕获目标，点按仍然有效。 */ }
  });
  canvas.addEventListener("pointermove", (event) => {
    if (pointers.size >= 2) {
      gesture = "pinch";
      drag = null;
      return;
    }
    if (!drag || drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    const limit = drag.type === "touch" ? 12 : 5;
    if (Math.abs(dx) + Math.abs(dy) <= limit) return;
    if (drag.kind === "piece" && build.draft) {
      drag.moved = true;
      const point = worldPoint(event);
      const item = build.catalog.find((entry) => entry.id === build.draft.itemId);
      const size = build.draft.terrainTool ? { w: 1, h: 1 } : item && rotatedSize(item, build.draft.rot);
      if (size) {
        build.draft.x = Math.max(0, Math.min(layout.cols - size.w, Math.round(point.x - drag.grabX)));
        build.draft.y = Math.max(0, Math.min(layout.rows - size.h, Math.round(point.y - drag.grabY)));
        syncPlacements(true);
      }
      return;
    }
    drag.moved = true;
    userHold = true;
    if (viewMode === "iso") {
      isoCam.x = drag.icx - dx / isoCam.zoom;
      isoCam.y = drag.icy - dy / isoCam.zoom;
      isoClamp();
    } else {
      state.camera.x = drag.cx - dx / (tile * state.camera.zoom);
      state.camera.y = drag.cy - dy / (tile * state.camera.zoom);
      clamp();
    }
    draw();
  });
  canvas.addEventListener("pointerup", (event) => {
    const pinched = gesture === "pinch";
    if (!drag || drag.id !== event.pointerId) return;
    const tap = !drag.moved && !pinched;
    const piece = drag.kind === "piece";
    drag = null;
    if (build.mode) {
      if (tap && !piece) {
        const point = worldPoint(event);
        if (build.draft && build.draft.terrainTool) {
          build.draft.x = Math.max(0, Math.min(layout.cols - 1, Math.floor(point.x)));
          build.draft.y = Math.max(0, Math.min(layout.rows - 1, Math.floor(point.y)));
          syncPlacements(true);
          draw();
          return;
        }
        const hit = state.objects.find((item) => item.placedId && point.x >= item.x && point.y >= item.y && point.x < item.x + item.w && point.y < item.y + item.h);
        if (hit) liftPlaced(hit.placedId);
      }
      return;
    }
    if (!tap) return;
    const point = worldPoint(event);
    const petHit = state.objects.find((item) => item.id === "pet-bell" && point.x >= item.x && point.y >= item.y && point.x < item.x + item.w && point.y < item.y + item.h);
    if (petHit) {
      if (hooks && hooks.onPet) hooks.onPet();
      return;
    }
    const partnerHit = state.objects.find((item) => item.id === "remote-partner" && !item.hidden && point.x >= item.x && point.y >= item.y && point.x < item.x + item.w && point.y < item.y + item.h);
    if (partnerHit) {
      if (hooks && hooks.onPartner) hooks.onPartner(partnerHit, { clientX: event.clientX, clientY: event.clientY });
      return;
    }
    const hit = hitTest(state.objects, point.x, point.y);
    const interactable = asInteractable(hit);
    if (interactable && visit.item(interactable.id)) {
      approachId(interactable.id);
      return;
    }
    const snap = visit.snapshot();
    if (snap.phase !== "idle" || snap.holdingId) {
      visit.cancel();
      const activePose = ensureMover();
      if (activePose) activePose.setPose(null);
      publish([]);
    }
    const together = coop.data && coop.data.session;
    if (together && together.phase === "active" && (together.actionId === "hold" || together.kind === "follow") && hooks && hooks.onCoopRelease) hooks.onCoopRelease();
    const active = ensureMover();
    if (!active) return;
    const command = active.command(point.x, point.y);
    if (!command.ok) {
      state.selected = hit;
      const name = hit && hit.layer !== "character" ? hit.name + " · " : "";
      say(name + (command.reason === "bounds" ? "已经到地图边缘了。" : "这里走不过去。"));
    } else {
      userHold = false;
      state.selected = null;
      selfMoved = true;
      say(command.arrived ? "已经在这里。" : active.motion.state === "run" ? "跑过去。" : "正在走过去。");
      kick();
    }
    draw();
  });
  canvas.addEventListener("wheel", (event) => {
    event.preventDefault();
    zoomAt(event.clientX, event.clientY, event.deltaY < 0 ? 1.08 : 0.92);
  }, { passive: false });
  const pointers = new Map();
  // 第 18.2.1 阶段：捏合缩放锚定——手势开始时捕获捏合中心对应的投影
  // 锚点与起始距离/缩放，移动时按比例设缩放并反解相机位置，使锚点
  // 始终压在当前捏合中心下（旧版逐事件以移动中的中点重算锚点，中心漂移）。
  let pinchState = null;
  canvas.addEventListener("pointerdown", (event) => {
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      pinchState = { d: Math.hypot(a.x - b.x, a.y - b.y), zoom: isoCam.zoom, flatZoom: state.camera.zoom, anchor: null };
      if (viewMode === "iso") {
        const wp = isoWorldAt(mid.x, mid.y);
        pinchState.anchor = project(wp.x, wp.y, 0);
      }
    }
  });
  canvas.addEventListener("pointerup", (event) => {
    pointers.delete(event.pointerId);
    if (pointers.size < 2) pinchState = null;
    if (pointers.size === 0) gesture = "";
  });
  canvas.addEventListener("pointercancel", (event) => {
    pointers.delete(event.pointerId);
    if (pointers.size < 2) pinchState = null;
  });
  canvas.addEventListener("pointermove", (event) => {
    if (!pointers.has(event.pointerId) || pointers.size < 2) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const next = [...pointers.values()];
    const after = Math.hypot(next[0].x - next[1].x, next[0].y - next[1].y);
    gesture = "pinch";
    drag = null;
    userHold = true;
    if (!pinchState || !(pinchState.d > 0) || !(after > 0)) return;
    const mid = { x: (next[0].x + next[1].x) / 2, y: (next[0].y + next[1].y) / 2 };
    if (viewMode === "iso" && pinchState.anchor) {
      const rect = canvas.getBoundingClientRect();
      isoCam.zoom = Math.min(2.6, Math.max(0.3, pinchState.zoom * after / pinchState.d));
      isoCam.x = pinchState.anchor.sx - (mid.x - rect.left - rect.width / 2) / isoCam.zoom;
      isoCam.y = pinchState.anchor.sy - (mid.y - rect.top - rect.height / 2) / isoCam.zoom;
      isoClamp();
      draw();
      return;
    }
    // 平面模式保持原有增量缩放（zoomAt 内部按中心点对齐）。
    const before = pinchState.d;
    if (Math.abs(after - before) > 2) {
      zoomAt(mid.x, mid.y, after / before);
      pinchState.d = after;
      pinchState.zoom = isoCam.zoom;
    }
  });
  function zoomAt(clientX, clientY, factor) {
    const rect = canvas.getBoundingClientRect();
    if (viewMode === "iso") {
      const before = isoWorldAt(clientX, clientY);
      const anchorPoint = project(before.x, before.y, 0);
      isoCam.zoom = Math.min(2.6, Math.max(0.3, isoCam.zoom * factor));
      isoCam.x = anchorPoint.sx - (clientX - rect.left - rect.width / 2) / isoCam.zoom;
      isoCam.y = anchorPoint.sy - (clientY - rect.top - rect.height / 2) / isoCam.zoom;
      isoClamp();
      draw();
      return;
    }
    const before = worldPoint({ clientX, clientY });
    state.camera.zoom = Math.min(2.2, Math.max(0.45, state.camera.zoom * factor));
    const after = {
      x: (clientX - rect.left) / (tile * state.camera.zoom),
      y: (clientY - rect.top) / (tile * state.camera.zoom)
    };
    state.camera.x = before.x - after.x;
    state.camera.y = before.y - after.y;
    clamp();
    draw();
  }
  function focus(object) {
    if (!object) return;
    if (viewMode === "iso") {
      const center = project(object.x + object.w / 2, object.y + object.h / 2, 0);
      isoCam.x = center.sx;
      isoCam.y = center.sy;
      state.selected = object;
      userHold = true;
      isoClamp();
      draw();
      if (hooks && hooks.onSelect) hooks.onSelect(object);
      return;
    }
    const rect = canvas.getBoundingClientRect();
    const view = viewOf(state.camera, rect.width, rect.height, tile);
    state.camera.x = object.x + object.w / 2 - view.w / 2;
    state.camera.y = object.y + object.h / 2 - view.h / 2;
    state.selected = object;
    userHold = true;
    clamp();
    draw();
    if (hooks && hooks.onSelect) hooks.onSelect(object);
  }
  new ResizeObserver(resize).observe(canvas);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) kick();
  });
  function syncItem(item) {
    if (!item) return;
    if (item.visual) {
      const visual = state.objects.find((object) => object.id === item.visual);
      if (visual) visual.art = Object.assign({}, visual.art, { on: !!item.state.on });
    }
    if (item.light) {
      const light = state.objects.find((object) => object.id === item.light);
      if (light) light.art = Object.assign({}, light.art, { on: !!item.state.on });
    }
  }
  function hidePartnerSlot() {
    if (relation.state !== "bound") return;
    const slot = state.objects.find((item) => slotRole(item) === "b");
    if (slot) slot.hidden = true;
  }
  function applyRemote(remote) {
    lastRemote = remote;
    let existing = state.objects.find((item) => item.id === "remote-partner");
    const sameMap = remote && remote.mapId === layout.id && Number.isFinite(remote.x) && Number.isFinite(remote.y);
    if (!sameMap) {
      if (existing) existing.hidden = true;
      return;
    }
    if (!existing) {
      existing = {
        id: "remote-partner",
        layer: "character",
        kind: "person",
        name: remote.name || "对方",
        emoji: remote.emoji || "·",
        x: remote.x,
        y: remote.y,
        w: 1,
        h: 1,
        z: 8,
        blocks: false,
        art: { source: "placeholder", label: "临时", shape: "person", fill: "#d7e4f2", ink: "#7d5b45" }
      };
      state.objects.push(existing);
    }
    const jump = Math.hypot((existing.x || 0) - remote.x, (existing.y || 0) - remote.y);
    existing.hidden = false;
    existing.online = !!remote.online;
    existing.offline = !remote.online;
    existing.mapId = remote.mapId;
    existing.name = remote.name || existing.name;
    existing.emoji = remote.emoji || existing.emoji;
    existing.netX = remote.x;
    existing.netY = remote.y;
    existing.netPose = remote.online ? remote.pose || "idle" : (remote.pose === "sit" ? "sit" : "idle");
    existing.netFacing = remote.facing || "s";
    if (!existing.pose || !remote.online || jump > 3 || existing.snap) {
      existing.x = remote.x;
      existing.y = remote.y;
      existing.snap = false;
    }
    existing.pose = { state: existing.netPose, facing: existing.netFacing, frame: existing.pose && existing.pose.frame || 0 };
  }
  function stepRemote(dt) {
    const remote = state.objects.find((item) => item.id === "remote-partner" && !item.hidden && item.online);
    if (!remote) return;
    const blend = reduced() ? 1 : Math.min(1, dt * 8);
    remote.x += ((remote.netX || remote.x) - remote.x) * blend;
    remote.y += ((remote.netY || remote.y) - remote.y) * blend;
    const pose = remote.netPose || "idle";
    const lively = pose === "walk" || pose === "run" || pose === "wave" || pose === "hug" || pose === "hand" || pose === "photo";
    const frame = (remote.pose && remote.pose.frame || 0) + (lively ? dt * 6 : 0);
    remote.pose = { state: pose, facing: remote.netFacing || "s", frame };
  }
  function noteLocal() {
    const actor = localActor();
    if (!actor) return;
    const pose = actor.pose || { state: "idle", facing: "s" };
    const sample = {
      mapId: layout.id,
      x: Math.round(actor.x * 100) / 100,
      y: Math.round(actor.y * 100) / 100,
      facing: pose.facing || "s",
      pose: pose.state || "idle"
    };
    const key = [sample.mapId, sample.pose, sample.facing, sample.x, sample.y].join("|");
    const now = performance.now();
    if (key === lastReportKey) return;
    const important = !lastReportKey || key.split("|")[0] !== lastReportKey.split("|")[0] || key.split("|")[1] !== lastReportKey.split("|")[1] || key.split("|")[2] !== lastReportKey.split("|")[2];
    if (!important && now - lastReportAt < 120) return;
    lastReportAt = now;
    lastReportKey = key;
    if (hooks && hooks.onLocalSample) hooks.onLocalSample(sample);
  }
  function publish(lines) {
    panelNote = lines || [];
    const actor = localActor();
    const model = visit.panel(actor, relation);
    if (hooks && hooks.onInteract) {
      hooks.onInteract(model ? { id: model.id, title: model.title, type: model.type, lines: panelNote, actions: model.actions } : null);
    }
  }
  function approachId(id) {
    const actor = localActor();
    const active = ensureMover();
    if (!actor || !active) return { ok: false, code: "DENY", message: "现在没有可移动的人。" };
    const begun = visit.approach(id);
    if (!begun.ok) {
      say(begun.message);
      publish([begun.message]);
      return begun;
    }
    userHold = false;
    selfMoved = true;
    const command = active.command(begun.spot.x + 0.2, begun.spot.y + 0.2);
    if (!command.ok) {
      visit.cancel();
      say(command.reason === "bounds" ? "已经到地图边缘了。" : "这边走不过去。");
      publish([command.reason === "bounds" ? "已经到地图边缘了。" : "这边走不过去。"]);
      draw();
      return command;
    }
    say(begun.message);
    if (command.arrived) {
      const arrived = visit.arrive(actor);
      if (arrived && arrived.ok) active.setPose({ state: "idle", facing: arrived.facing || "s" });
      if (arrived) {
        say(arrived.ok ? "到" + arrived.message + "跟前了。" : arrived.message);
        publish(arrived.ok ? [] : [arrived.message]);
      }
    } else {
      publish([]);
      kick();
    }
    draw();
    return begun;
  }
  function loadScene(nextMap, nextObjects, spawn) {
    const previous = localActor();
    layout = { id: nextMap.id, name: nextMap.name, cols: nextMap.cols, rows: nextMap.rows };
    baseTerrainRaw = nextMap.terrain || null;
    terrain = parseTerrain(nextMap);
    refreshCoupleTerrain();
    state.objects = nextObjects.filter((item) => !(item.kind === "cat" && item.layer === "furniture")).map((item) => Object.assign({}, item, { art: Object.assign({}, item.art || {}) }));
    let actor = localActor();
    if (!actor) {
      actor = {
        id: hooks && hooks.actorId || "slot-a",
        layer: "character",
        kind: "person",
        name: previous && previous.name || "空位",
        emoji: previous && previous.emoji || "·",
        x: 0,
        y: 0,
        w: 1,
        h: 1,
        z: 8,
        blocks: false,
        art: Object.assign({ source: "placeholder", label: "临时", shape: "person", speed: 2.4, runAt: 4, frames: {} }, previous && previous.art || {})
      };
      state.objects.push(actor);
    } else if (previous) {
      if (previous.emoji) actor.emoji = previous.emoji;
      if (previous.name) actor.name = previous.name;
    }
    if (spawn) {
      actor.x = Number(spawn.x) || 0;
      actor.y = Number(spawn.y) || 0;
    }
    grid = buildGrid(layout.cols, layout.rows, state.objects);
    mover = null;
    resumeGoal = null;
    visit.rebuild(state.objects);
    for (const item of listInteractables(state.objects)) syncItem(visit.item(item.id));
    panelNote = [];
    userHold = false;
    hidePartnerSlot();
    applyRemote(lastRemote);
    lastReportKey = "";
    syncPlacements();
    buildEnvSprites();
    fit();
    focusStart();
    publish([]);
    if (hooks && hooks.onMap) hooks.onMap(layout, state.objects);
    draw();
  }
  buildEnvSprites();
  fit();
  focusStart();
  resize();
  if (!reduced()) kick();
  return {
    ready: true,
    focus,
    zoomBy(factor) { zoomAt(canvas.getBoundingClientRect().left + canvas.clientWidth / 2, canvas.getBoundingClientRect().top + canvas.clientHeight / 2, factor); },
    reset() { fit(); draw(); },
    // 第 18.2.1 阶段：镜头模式——explore（局部探索，默认）/ panorama
    // （家园全景：临时 fit 全览，退出时恢复进入前的探索镜头）。
    camMode() { return camMode; },
    setCamMode(next) {
      const target = next === "panorama" ? "panorama" : "explore";
      if (target === camMode) return;
      if (target === "panorama") {
        savedCam = {
          iso: { x: isoCam.x, y: isoCam.y, zoom: isoCam.zoom },
          flat: { x: state.camera.x, y: state.camera.y, zoom: state.camera.zoom }
        };
        camMode = "panorama";
        fit();
      } else {
        camMode = "explore";
        if (savedCam) {
          isoCam.x = savedCam.iso.x;
          isoCam.y = savedCam.iso.y;
          isoCam.zoom = savedCam.iso.zoom;
          state.camera.x = savedCam.flat.x;
          state.camera.y = savedCam.flat.y;
          state.camera.zoom = savedCam.flat.zoom;
          savedCam = null;
          if (viewMode === "iso") isoClamp(); else clamp();
        }
      }
      draw();
    },
    // 快速回到人物：yard-2 用 focusStart 的定版取景；其它地图只把镜头
    // 中心平移到人物（不改缩放、不改 fit 语义，老世界行为不变）。
    focusHome() {
      const actor = localActor();
      if (!actor) { draw(); return; }
      if (layout.id === "yard-2") { focusStart(); draw(); return; }
      if (viewMode === "iso") {
        const center = project(actor.x + 0.5, actor.y + 0.5, 0);
        isoCam.x = center.sx;
        isoCam.y = center.sy;
        isoClamp();
      } else {
        const rect = canvas.getBoundingClientRect();
        const view = viewOf(state.camera, rect.width, rect.height, tile);
        state.camera.x = actor.x + 0.5 - view.w / 2;
        state.camera.y = actor.y + 0.5 - view.h / 2;
        clamp();
      }
      draw();
    },
    viewMode() { return viewMode; },
    setFollowEnabled(on) {
      followEnabled = !!on;
      if (followEnabled) userHold = false;
      return followEnabled;
    },
    followEnabled() { return followEnabled; },
    setViewMode(next) {
      if (next !== "iso" && next !== "flat") return viewMode;
      viewMode = next;
      mover = null;
      try { localStorage.setItem("orbit-world-view", next); } catch { /* 隐私模式下不保存选择 */ }
      fit();
      draw();
      kick();
      return viewMode;
    },
    setActors(actors) {
      for (const item of state.objects) {
        const extra = actors && actors[item.id];
        if (extra) Object.assign(item, extra);
      }
      draw();
    },
    moveTo(x, y) {
      const active = ensureMover();
      if (!active) return { ok: false, reason: "missing" };
      userHold = false;
      selfMoved = true;
      const result = active.command(x, y);
      if (result.ok && !result.arrived) kick();
      draw();
      return result;
    },
    cancel() {
      if (mover) mover.cancel();
      const snap = visit.snapshot();
      if (snap.phase !== "idle" || snap.holdingId) {
        visit.cancel();
        if (mover) mover.setPose(null);
      }
      publish([]);
      draw();
    },
    approach(id) {
      if (!visit.item(id)) {
        const object = state.objects.find((item) => item.id === id);
        if (object) focus(object);
        return { ok: false, code: "DENY", message: "" };
      }
      return approachId(id);
    },
    act(actionId) {
      const actor = localActor();
      const active = ensureMover();
      if (!actor || !active) return { ok: false, code: "DENY", message: "现在没有可移动的人。" };
      const result = visit.act(actionId, actor, relation);
      if (result.ok) {
        const item = visit.item(result.objectId);
        syncItem(item);
        active.setPose({ state: result.pose || "idle", facing: item && item.facing || "s" });
      }
      const lines = result.lines && result.lines.length ? result.lines : [result.message];
      if (result.ok && result.mode === true && hooks && hooks.onEnterBuild) hooks.onEnterBuild();
      if (result.ok && result.mode === "farm" && hooks && hooks.onEnterFarm) hooks.onEnterFarm();
      if (result.ok && result.mode === "pet" && hooks && hooks.onEnterPet) hooks.onEnterPet();
      if (result.ok && result.mode === "life" && hooks && hooks.onEnterLife) hooks.onEnterLife(result.place);
      if (result.ok && result.scene && hooks && hooks.onScene) {
        hooks.onScene({ mapId: result.scene, spawn: result.spawn, message: result.message });
      } else {
        say(result.message);
        publish(lines);
      }
      draw();
      return result;
    },
    loadScene,
    setBuild(payload) {
      build.catalog = payload && payload.catalog || [];
      build.surfaces = payload && payload.surfaces || [];
      build.stages = payload && payload.stages || [];
      build.doc = payload ? {
        revision: payload.revision,
        stage: payload.stage,
        dust: payload.dust,
        floorId: payload.floorId,
        wallId: payload.wallId,
        stock: Object.assign({}, payload.stock || {}),
        placed: (payload.placed || []).map((item) => Object.assign({}, item)),
        terrain: JSON.parse(JSON.stringify(payload.terrain || {}))
      } : null;
      refreshCoupleTerrain();
      if (build.draft && build.draft.movingId && build.doc && !build.doc.placed.some((item) => item.id === build.draft.movingId)) build.draft = null;
      if (farm.data && payload) {
        farm.data.revision = payload.revision;
        farm.data.dust = payload.dust;
        farm.data.stock = Object.assign({}, payload.stock || {});
        if (farm.data.currency) farm.data.currency = Object.assign({}, farm.data.currency, { count: payload.dust });
      }
      syncPlacements();
      if (farm.data && hooks && hooks.onFarmState) hooks.onFarmState(farm.data);
    },
    setFarm(payload) {
      if (!payload) return;
      farm.data = payload;
      if (build.doc) {
        build.doc.revision = payload.revision;
        build.doc.dust = payload.dust;
        if (payload.stock) build.doc.stock = Object.assign({}, payload.stock);
      }
      syncPlacements();
      if (hooks && hooks.onFarmState) hooks.onFarmState(payload);
    },
    farmState() {
      return farm.data;
    },
    setPet(payload) {
      pet.data = payload && payload.ok ? payload : null;
      pet.localAt = performance.now();
      pet.refreshing = false;
      if (pet.data) kick();
      draw();
    },
    playEcho(echo) {
      if (!echo || !echo.pose) return;
      pet.echo = echo;
      pet.echoAt = null;
      kick();
      draw();
    },
    petRefreshDone() {
      pet.refreshing = false;
    },
    setCoop(payload) {
      const previous = coop.seen;
      coop.data = payload && payload.ok ? payload : coop.data;
      if (payload && payload.ok) {
        const id = payload.session && payload.session.id || "";
        if (id !== previous) {
          coop.going = "";
          coop.ending = false;
          coop.seen = id;
        }
        if (!payload.session) {
          coop.going = "";
          coop.seen = "";
          coop.ending = false;
        }
      }
      if (payload && payload.pose === "wave") {
        const active = ensureMover();
        if (active) active.setPose({ state: "wave", facing: (localActor() && localActor().pose && localActor().pose.facing) || "s" });
        coop.waveUntil = performance.now() + 2400;
      }
      kick();
      draw();
    },
    setCoopMenu(open) { coop.menu = !!open; },
    coopState() {
      const actor = localActor();
      const remote = state.objects.find((item) => item.id === "remote-partner" && !item.hidden);
      const session = coop.data && coop.data.session;
      return {
        phase: session && session.phase || "",
        role: session && session.role || "",
        actionId: session && session.actionId || "",
        kind: session && session.kind || "",
        partnerOnline: !!(coop.data && coop.data.partnerOnline),
        you: session && session.you || null,
        partner: session && session.partner || null,
        remotePose: remote && remote.pose ? remote.pose.state : "",
        menu: coop.menu,
        stale: !!(session && session.stale),
        prompt: session && session.prompt || "",
        revision: coop.data && coop.data.revision || 0,
        pose: actor && actor.pose ? actor.pose.state : "",
        x: actor ? actor.x : 0,
        y: actor ? actor.y : 0
      };
    },
    petState() {
      const obj = state.objects.find((item) => item.id === "pet-bell");
      const sprite = pet.data && pet.data.sprite;
      return {
        ready: !!(pet.data && pet.data.ok),
        name: pet.data && pet.data.name || "",
        bond: pet.data && pet.data.bond || 0,
        revision: pet.data && pet.data.revision || 0,
        x: obj ? obj.x : 0,
        y: obj ? obj.y : 0,
        w: obj ? obj.w : 0,
        h: obj ? obj.h : 0,
        frame: obj && obj.art ? obj.art.frame : -1,
        pose: obj && obj.art ? obj.art.pose : "",
        atlas: !!(sprite && sprite.url === "/world/pet-atlas.png")
      };
    },
    enterBuild(on) {
      if (on && relation.state !== "bound") return { ok: false, message: "匹配之后才能一起布置。" };
      if (on && !build.doc) return { ok: false, message: "建造目录还没有准备好。" };
      build.mode = !!on;
      if (!build.mode) build.draft = null;
      if (mover) mover.cancel();
      visit.cancel();
      publish([]);
      syncPlacements();
      return { ok: build.mode || !on, message: build.mode ? "拖动半透明的预览，对准格子后确认。" : "回到走动。" };
    },
    chooseItem(itemId) {
      if (!build.mode) return { ok: false, message: "先进入建造。" };
      const item = build.catalog.find((entry) => entry.id === itemId);
      if (!item) return { ok: false, message: "没有这件东西。" };
      if (item.unlockStage > (build.doc ? build.doc.stage : 0)) return { ok: false, message: "还没有解锁。" };
      const spot = findSpot(item);
      const rot = item.rotations.includes(0) ? 0 : item.rotations[0];
      build.draft = { itemId, x: spot ? spot.x : 0, y: spot ? spot.y : 0, rot, movingId: "", valid: false, message: "" };
      syncPlacements();
      return { ok: true, valid: !!build.draft.valid, message: build.draft.message || "" };
    },
    chooseTerrainTool(tool) {
      if (!build.mode) return { ok: false, message: "先进入建造。" };
      if (!Object.prototype.hasOwnProperty.call(TERRAIN_TOOL_LABEL, tool)) return { ok: false, message: "没有这个工具。" };
      const actor = localActor();
      build.draft = {
        terrainTool: tool,
        itemId: "",
        x: actor ? Math.max(0, Math.min(layout.cols - 1, Math.floor(actor.x))) : 2,
        y: actor ? Math.max(0, Math.min(layout.rows - 1, Math.floor(actor.y))) : 4,
        rot: 0,
        movingId: "",
        valid: false,
        message: ""
      };
      syncPlacements();
      return { ok: true, valid: !!build.draft.valid, message: build.draft.message || "" };
    },
    moveDraft(x, y) {
      if (!build.draft) return { ok: false, message: "还没有选中东西。" };
      if (build.draft.terrainTool) {
        build.draft.x = Math.max(0, Math.min(layout.cols - 1, Math.round(x)));
        build.draft.y = Math.max(0, Math.min(layout.rows - 1, Math.round(y)));
        syncPlacements();
        return { ok: true, valid: !!build.draft.valid, x: build.draft.x, y: build.draft.y, message: build.draft.message };
      }
      const item = build.catalog.find((entry) => entry.id === build.draft.itemId);
      const size = item && rotatedSize(item, build.draft.rot);
      if (!size) return { ok: false, message: "这个方向不能转。" };
      build.draft.x = Math.max(0, Math.min(layout.cols - size.w, Math.round(x)));
      build.draft.y = Math.max(0, Math.min(layout.rows - size.h, Math.round(y)));
      syncPlacements();
      return { ok: true, valid: !!build.draft.valid, x: build.draft.x, y: build.draft.y, message: build.draft.message };
    },
    rotateDraft() {
      if (!build.draft) return { ok: false, message: "还没有选中东西。" };
      if (build.draft.terrainTool) return { ok: false, message: "地形工具不用旋转。" };
      const item = build.catalog.find((entry) => entry.id === build.draft.itemId);
      if (!item) return { ok: false, message: "没有这件东西。" };
      const index = item.rotations.indexOf(build.draft.rot);
      build.draft.rot = item.rotations[(index + 1) % item.rotations.length];
      syncPlacements();
      return { ok: true, rot: build.draft.rot, valid: !!build.draft.valid, message: build.draft.message };
    },
    confirmOp() {
      if (!build.doc || !build.draft) return null;
      if (!build.draft.valid) return null;
      if (build.draft.terrainTool) {
        const base = { op: "terrain", revision: build.doc.revision, mapId: layout.id, x: build.draft.x, y: build.draft.y };
        if (build.draft.terrainTool === "raise") return Object.assign(base, { dz: 1 });
        if (build.draft.terrainTool === "lower") return Object.assign(base, { dz: -1 });
        if (build.draft.terrainTool === "stairs") return Object.assign(base, { set: { link: "stairs" } });
        if (build.draft.terrainTool === "ramp") return Object.assign(base, { set: { link: "ramp" } });
        if (build.draft.terrainTool === "clear") return Object.assign(base, { set: { link: "none" } });
        return null;
      }
      const base = { revision: build.doc.revision, mapId: layout.id, x: build.draft.x, y: build.draft.y, rot: build.draft.rot };
      if (build.draft.movingId) return Object.assign({ op: "move", placedId: build.draft.movingId }, base);
      return Object.assign({ op: "place", itemId: build.draft.itemId }, base);
    },
    recycleOp() {
      if (!build.doc || !build.draft || !build.draft.movingId) return null;
      return { op: "recycle", revision: build.doc.revision, placedId: build.draft.movingId };
    },
    clearDraft() {
      build.draft = null;
      syncPlacements();
    },
    buildState: buildSnapshot,
    terrainCellAt(x, y) {
      const cell = terrain.cellAt(x, y);
      return { z: cell.z, t: cell.t, link: cell.link };
    },
    tileToClient(x, y) {
      const rect = canvas.getBoundingClientRect();
      const placed = originOf(rect);
      return {
        x: rect.left + (x - placed.x) * tile * state.camera.zoom,
        y: rect.top + (y - placed.y) * tile * state.camera.zoom
      };
    },
    worldToClient(x, y) {
      const rect = canvas.getBoundingClientRect();
      if (viewMode === "iso") {
        const pt = isoScreenPoint(project(x, y, 0), rect);
        return { x: rect.left + pt.sx, y: rect.top + pt.sy };
      }
      const placed = originOf(rect);
      return {
        x: rect.left + (x - placed.x) * tile * state.camera.zoom,
        y: rect.top + (y - placed.y) * tile * state.camera.zoom
      };
    },
    setRelation(next) {
      relation = next || { state: "guest", home: null, activity: null };
      hidePartnerSlot();
      draw();
    },
    setLook(next) {
      const saved = readLook(typeof localStorage === "undefined" ? null : localStorage);
      if (next && next.quality) {
        lookPref.quality = next.quality === "low" ? "low" : next.quality === "mid" ? "mid" : "full";
        resize();
      }
      if (next && next.motion) lookPref.motion = next.motion === "reduce" || next.motion === "full" ? next.motion : "auto";
      if (next && Object.prototype.hasOwnProperty.call(next, "garland")) lookPref.garland = !!next.garland;
      try {
        if (typeof localStorage !== "undefined") {
          localStorage.setItem("orbit-world-look-v1", JSON.stringify({
            quality: next && next.quality ? lookPref.quality : saved.quality,
            motion: next && next.motion ? lookPref.motion : saved.motion
          }));
        }
      } catch { /* 这台设备拒绝保存画面偏好时，本次画面仍然生效。 */ }
      draw();
      if (typeof document === "undefined" || !document.hidden) kick();
      return this.lookState();
    },
    lookState() {
      applyLook(Date.now());
      return {
        quality: lookPref.quality,
        motion: lookPref.motion,
        light: sceneLook.light,
        night: sceneLook.night,
        season: sceneLook.season,
        weather: sceneLook.weather,
        festival: sceneLook.festival,
        garland: sceneLook.garland,
        still: sceneLook.still,
        simple: sceneLook.simple,
        phase: sceneLook.phase,
        particle: sceneLook.particle,
        drawn: state.drawn || 0,
        culled: state.culled || 0
      };
    },
    placeSelf(sample) {
      if (selfMoved || !sample) return false;
      const actor = localActor();
      if (!actor) return false;
      actor.x = sample.x;
      actor.y = sample.y;
      const active = ensureMover();
      const pose = sample.pose === "sit" ? "sit" : "idle";
      if (active) active.setPose({ state: pose, facing: sample.facing || "s" });
      lastReportKey = "";
      draw();
      return true;
    },
    showRemote(remote) {
      const gate = nextServerSeq(peerMemory, remote);
      if (remote && Number.isFinite(remote.serverSeq) && !gate.ok) return false;
      if (gate.ok) peerMemory = { seq: gate.seq, events: gate.events };
      applyRemote(remote);
      peers = remote && remote.peers ? remote.peers : peers;
      draw();
      return true;
    },
    setNetStatus(status) { netStatus = status || "idle"; },
    netState() {
      const remote = state.objects.find((item) => item.id === "remote-partner" && !item.hidden);
      return {
        status: netStatus,
        selfMoved,
        peers,
        remote: remote ? { x: remote.x, y: remote.y, online: !!remote.online, pose: remote.pose && remote.pose.state, mapId: remote.mapId, name: remote.name } : null
      };
    },
    interactState() {
      const actor = localActor();
      const snap = visit.snapshot();
      return Object.assign(snap, { mapId: layout.id, mapName: layout.name, x: actor && actor.x, y: actor && actor.y, pose: actor && actor.pose || null });
    },
    actorState() {
      const actor = localActor();
      const active = ensureMover();
      if (!actor || !active) return null;
      const actorId = actor.id;
      const camNow = viewMode === "iso" ? { x: isoCam.x, y: isoCam.y, zoom: isoCam.zoom } : { x: state.camera.x, y: state.camera.y, zoom: state.camera.zoom };
      return { id: actorId, x: actor.x, y: actor.y, pose: active.motion, goal: active.motion.goal, camera: camNow };
    },
    intent() {
      const actor = localActor();
      const active = ensureMover();
      if (!actor || !active) return null;
      return {
        kind: "move",
        actorId: actor.id,
        x: actor.x,
        y: actor.y,
        facing: active.motion.facing,
        state: active.motion.state,
        speed: active.motion.speed,
        goal: active.motion.goal
      };
    },
    stats() {
      const sum = state.frameTimes.reduce((total, item) => total + item, 0);
      return { frames: state.frameTimes.length, avgMs: state.frameTimes.length ? sum / state.frameTimes.length : 0, drawn: state.drawn, culled: state.culled, objects: state.objects.length };
    },
    // 第 18.2.1 第二轮校准：验收诊断面——地面分层开关与原始帧时序列
    // （供分层像素对照与 P50/P95 统计；默认全开，不影响正常游玩）。
    setLayerFlags(patch) {
      Object.assign(layerFlags, patch || {});
      invalidateGround();
      draw();
      return { ...layerFlags };
    },
    layerFlags() { return { ...layerFlags }; },
    frameTimes() { return state.frameTimes.slice(); },
    stop() { state.running = false; }
  };
}

function renderInteract(model) {
  const box = document.getElementById("interact");
  if (!box) return;
  if (!model) {
    box.hidden = true;
    box.replaceChildren();
    return;
  }
  box.hidden = false;
  box.replaceChildren();
  const title = document.createElement("strong");
  title.textContent = model.title;
  box.appendChild(title);
  for (const line of model.lines || []) {
    const note = document.createElement("p");
    note.textContent = line;
    box.appendChild(note);
  }
  const row = document.createElement("div");
  row.className = "actions";
  for (const action of model.actions || []) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = action.pending ? action.label + " · 待开发" : action.label;
    button.disabled = !action.enabled;
    if (action.reason) button.title = action.reason;
    button.addEventListener("click", () => window.__orbitMap && window.__orbitMap.act(action.id || action.label));
    row.appendChild(button);
  }
  box.appendChild(row);
}
function fillChips(list, view) {
  const chips = document.getElementById("chips");
  if (!chips) return;
  chips.replaceChildren();
  for (const place of list.filter((item) => item.layer === "interaction")) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = place.name;
    button.addEventListener("click", () => view.approach(place.id));
    chips.appendChild(button);
  }
}
async function boot() {
  const canvas = document.getElementById("map");
  if (!canvas) return;
  const panel = document.getElementById("inspector");
  // ?map=<id> 可指定初始地图（示范/调试用）；缺省时已绑定情侣按服务端
  // home_map 进入自己的正式世界（第 18.1 阶段：yard-1/yard-2 双模板），
  // 游客与未绑定用户仍是服务端默认地图。
  const wantedMap = new URLSearchParams(location.search).get("map");
  let bootWho = null;
  try { bootWho = await (await fetch("/api/world", { credentials: "same-origin" })).json(); } catch { bootWho = null; }
  const homeMap = bootWho && bootWho.state === "bound" && bootWho.home && bootWho.home.mapId;
  const initialMap = wantedMap || homeMap || "";
  const mapRes = await fetch(initialMap ? "/api/world/map?id=" + encodeURIComponent(initialMap) : "/api/world/map", { credentials: "same-origin" });
  const mapBody = await mapRes.json();
  if (!mapBody.map) {
    if (panel) panel.textContent = "地图还没有写入当前数据库。";
    return;
  }
  const live = { ws: null, seq: 0, delay: 600, you: "", allow: false, timer: 0 };
  function showPresence(text) {
    const node = document.getElementById("presence");
    if (node) node.textContent = text;
  }
  function describeOther(player) {
    if (!player) return "对方不在线";
    if (!player.online) return "对方不在线";
    if (player.mapId && player.mapId !== view.interactState().mapId) return "对方在另一处";
    return "对方在线";
  }
  function applyOther(player, serverSeq) {
    if (!player || player.userId === live.you) return;
    view.showRemote({
      serverSeq,
      eventId: player.eventId || "",
      name: player.name,
      emoji: player.emoji,
      online: !!player.online,
      mapId: player.mapId,
      x: player.x,
      y: player.y,
      facing: player.facing,
      pose: player.pose,
      peers: window.__orbitNet.peers
    });
    showPresence(describeOther(player));
  }
  async function takeSnapshot(message) {
    live.you = message.you || "";
    const players = message.players || [];
    const others = players.filter((player) => player.userId !== live.you);
    const self = players.find((player) => player.userId === live.you);
    window.__orbitNet.selfId = live.you;
    window.__orbitNet.peers = others.map((player) => player.userId);
    if (self && !view.netState().selfMoved) {
      let anchor = true;
      if (self.mapId && self.mapId !== view.interactState().mapId) {
        // 第 18.1 阶段：房间存档若停留在另一个户外模板（升级/回退后房间
        // 尚未同步），以服务端 home_map 为准，不把人拉回旧世界；
        // 室内 house-1 的锚定保持原样。
        const homeId = bootWho && bootWho.home && bootWho.home.mapId;
        if (homeId && self.mapId !== "house-1" && self.mapId !== homeId) anchor = false;
        else {
          const res = await fetch("/api/world/map?id=" + encodeURIComponent(self.mapId), { credentials: "same-origin" });
          const body = await res.json().catch(() => ({}));
          if (res.ok && body.map) view.loadScene(body.map, body.objects, { x: self.x, y: self.y });
        }
      }
      if (anchor) view.placeSelf(self);
    }
    if (others[0]) applyOther(others[0], message.serverSeq);
    else {
      view.showRemote(null);
      showPresence("对方不在线");
    }
    window.__orbitNet.ready = true;
    window.__orbitNet.status = "open";
    view.setNetStatus("open");
  }
  function connectLive() {
    if (!live.allow) return;
    const socket = new WebSocket((location.protocol === "https:" ? "wss://" : "ws://") + location.host + "/api/world/live");
    live.ws = socket;
    showPresence("正在连接");
    socket.addEventListener("open", () => { live.delay = 600; });
    socket.addEventListener("message", (event) => {
      let message;
      try { message = JSON.parse(event.data); } catch { return; }
      if (message.type === "snapshot") takeSnapshot(message);
      if (message.type === "build" && typeof refreshBuild === "function") refreshBuild(message.revision);
      if (message.type === "pet") {
        const current = view.petState();
        if (!Number.isInteger(message.revision) || message.revision !== current.revision) loadPet();
        else if (message.echo) view.playEcho(message.echo);
      }
      if (message.type === "coop") loadCoop();
      if (message.type === "life") {
        loadLife().then((data) => { if (lifeOpen && data && data.ok) renderLife(data); });
        if (message.mailbox) {
          const button = document.getElementById("lifeToggle");
          setBtnLabel(button, "手账 · 新信");
          if (panel) panel.textContent = "信箱有新的信。";
        }
      }
      if (message.type === "state" || message.type === "presence") {
        if (!window.__orbitNet.peers.includes(message.userId) && message.userId !== live.you) {
          window.__orbitNet.peers = window.__orbitNet.peers.concat(message.userId);
        }
        applyOther(message, message.serverSeq);
      }
    });
    socket.addEventListener("close", () => {
      window.__orbitNet.ready = false;
      if (!live.allow) return;
      window.__orbitNet.status = "closed";
      view.setNetStatus("closed");
      showPresence("联机中断，正在重连");
      clearTimeout(live.timer);
      live.timer = setTimeout(connectLive, live.delay);
      live.delay = Math.min(8000, live.delay * 2);
    });
  }
  window.__orbitNet = { status: "idle", peers: [], selfId: "", ready: false, stop() { live.allow = false; if (live.ws) live.ws.close(); } };
  let farmOpen = false;
  let petOpen = false;
  let lifeOpen = false;
  let lifePlace = "letters";
  let lifeData = null;
  let lifeSaving = false;
  let coopOpen = false;
  let coopSaving = false;
  let coopGifts = false;
  let coopPreview = "";
  let coopView = null;
  let farmTimer = 0;
  let farmSaving = false;
  const view = createMap(canvas, mapBody.map, mapBody.objects, {
    onLocalSample(sample) {
      if (!live.allow || !window.__orbitNet.ready || !live.ws || live.ws.readyState !== 1) return;
      live.seq += 1;
      live.ws.send(JSON.stringify({
        type: "state",
        eventId: "c" + live.seq + "-" + Math.random().toString(36).slice(2, 8),
        clientSeq: live.seq,
        mapId: sample.mapId,
        x: sample.x,
        y: sample.y,
        facing: sample.facing,
        pose: sample.pose
      }));
    },
    onSelect(object) {
      if (!panel) return;
      panel.textContent = object ? object.name + " · " + object.id : "点地面走路。";
    },
    onNotice(text) {
      if (panel && text) panel.textContent = text;
    },
    onInteract(model) {
      renderInteract(model);
    },
    onEnterBuild() {
      farmOpen = false;
      renderFarm(null, false);
      petOpen = false;
      renderPet(null, false);
      lifeOpen = false;
      renderLife(null);
      if (!view.buildState().mode) document.getElementById("buildToggle")?.click();
    },
    onEnterLife(place) {
      openLife(place);
    },
    onEnterFarm() {
      openFarm();
    },
    onEnterPet() {
      openPet();
    },
    onPet() {
      openPet();
    },
    onPartner(_object, point) {
      coopOpen = true;
      coopGifts = false;
      placeMenu(point && point.clientX, point && point.clientY);
      view.setCoopMenu(true);
      loadCoop();
    },
    onCoopStale() {
      const current = view.coopState();
      if (!current.phase) return;
      postCoop({ op: "end", revision: current.revision });
    },
    onCoopRelease() {
      const current = view.coopState();
      if (current.phase !== "active") return;
      postCoop({ op: "end", revision: current.revision });
    },
    onPetRefresh() {
      loadPet();
    },
    onFarmState(data) {
      scheduleFarm(data);
      if (farmOpen) renderFarm(data, true);
    },
    onBuild(snap) { renderBuild(snap); },
    onDraft(draft) {
      const button = document.getElementById("buildConfirm");
      if (button) button.disabled = !draft || !draft.valid;
      if (panel && draft && draft.message) panel.textContent = draft.message;
    },
    onMap(layout, objects) {
      canvas.setAttribute("aria-label", layout.name || "场景");
      fillChips(objects, view);
    },
    async onScene(detail) {
      const res = await fetch("/api/world/map?id=" + encodeURIComponent(detail.mapId), { credentials: "same-origin" });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || !body.map) {
        if (panel) panel.textContent = "这张场景还没有写进当前数据库。人还在原地。";
        renderInteract(null);
        return;
      }
      view.loadScene(body.map, body.objects, detail.spawn);
      if (panel) panel.textContent = detail.message;
    }
  });
  window.__orbitMap = view;
  fillChips(mapBody.objects, view);
  document.getElementById("stopMove")?.addEventListener("click", () => {
    view.cancel();
    renderInteract(null);
    if (panel) panel.textContent = "停在这里。";
  });
  document.getElementById("zoomIn")?.addEventListener("click", () => view.zoomBy(1.12));
  document.getElementById("zoomOut")?.addEventListener("click", () => view.zoomBy(0.88));
  document.getElementById("resetView")?.addEventListener("click", () => view.focusHome());
  let buildSaving = false;
  async function loadBuild() {
    const res = await fetch("/api/world/build", { credentials: "same-origin" });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.ok) view.setBuild(data);
    return data;
  }
  async function refreshBuild(revision) {
    const current = view.buildState();
    if (Number.isInteger(revision) && revision === current.revision) return;
    await loadBuild();
    await loadFarm();
    if (panel && current.draft) panel.textContent = "对方刚改过布局。确认时会按最新的位置再检查一次。";
  }
  async function loadFarm() {
    const res = await fetch("/api/world/farm", { credentials: "same-origin" });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.ok) view.setFarm(data);
    return data;
  }
  function scheduleFarm(data) {
    clearTimeout(farmTimer);
    const waits = ((data && data.plots) || []).map((plot) => plot.remainingMs).filter((ms) => ms > 0);
    if (!waits.length) return;
    farmTimer = setTimeout(() => {
      if (!document.hidden) loadFarm();
    }, Math.min(Math.min.apply(null, waits) + 800, 2147483647));
  }
  async function postFarm(action) {
    const current = view.farmState();
    if (!current || farmSaving || !action) return;
    const op = { op: action.op, revision: current.revision };
    if (action.plotId) op.plotId = action.plotId;
    if (action.cropId) op.cropId = action.cropId;
    if (action.resourceId) op.resourceId = action.resourceId;
    if (action.recipeId) op.recipeId = action.recipeId;
    farmSaving = true;
    try {
      const res = await fetch("/api/world/farm", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(op)
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 409) {
        await loadFarm();
        if (panel) panel.textContent = data.error || "田里刚刚有变化，这次没有收下。";
        return;
      }
      if (!res.ok || !data.ok) {
        if (panel) panel.textContent = data.error || "这次没有完成。";
        return;
      }
      view.setFarm(data);
      if (panel) panel.textContent = data.message || "已经记下了。";
    } finally {
      farmSaving = false;
    }
  }
  function renderFarm(data, open) {
    const box = document.getElementById("farmbox");
    if (!box) return;
    if (!open || !data || !data.ok) {
      box.hidden = true;
      box.replaceChildren();
      return;
    }
    box.hidden = false;
    box.replaceChildren();
    const note = document.createElement("p");
    note.textContent = data.note || "";
    box.appendChild(note);
    const bag = document.createElement("p");
    const bits = [];
    if (data.currency) bits.push(data.currency.name + " " + data.currency.count);
    for (const item of data.resources || []) bits.push(item.name + " " + item.count);
    bag.textContent = bits.join(" · ");
    box.appendChild(bag);
    for (const plot of data.plots || []) {
      const line = document.createElement("p");
      line.textContent = plot.line || plot.name;
      box.appendChild(line);
    }
    const row = document.createElement("div");
    row.className = "row";
    const add = (label, action, enabled) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = label;
      button.disabled = enabled === false;
      button.addEventListener("click", () => postFarm(action));
      row.appendChild(button);
    };
    for (const plot of data.plots || []) {
      for (const action of plot.actions || []) add(action.label, action, action.enabled);
    }
    if (data.gather) add(data.gather.label, { op: "gather" }, data.gather.enabled);
    for (const item of data.resources || []) {
      if (item.buyLabel) add(item.buyLabel, { op: "buy", resourceId: item.id }, item.buyEnabled);
    }
    for (const recipe of data.recipes || []) add(recipe.name, { op: "craft", recipeId: recipe.id }, recipe.enabled);
    box.appendChild(row);
    if ((data.recipes || []).length) {
      const made = document.createElement("p");
      made.textContent = data.recipes.map((item) => item.summary).join("；");
      box.appendChild(made);
    }
    for (const card of data.memories || []) {
      const line = document.createElement("p");
      line.textContent = (card.title || "成长记录") + " · 成长记录 · 临时";
      box.appendChild(line);
    }
    for (const line of (data.log || []).slice(0, 4)) {
      const node = document.createElement("p");
      node.textContent = line.text || "";
      box.appendChild(node);
    }
  }
  async function loadPet() {
    const res = await fetch("/api/world/pet", { credentials: "same-origin" });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.ok) view.setPet(data);
    else view.setPet(null);
    view.petRefreshDone();
    if (petOpen) renderPet(data, !!(res.ok && data.ok));
    return data;
  }
  async function postPet(action) {
    const current = view.petState();
    if (!current.ready || petSaving || !action) return;
    const op = { op: action.op, revision: current.revision };
    if (action.name) op.name = action.name;
    if (action.styleId) op.styleId = action.styleId;
    petSaving = true;
    try {
      const res = await fetch("/api/world/pet", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(op)
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 409) {
        await loadPet();
        if (panel) panel.textContent = data.error || "猫咪刚刚有变化，这次没有记下。";
        return;
      }
      if (!res.ok || !data.ok) {
        if (panel) panel.textContent = data.error || "这次没有完成。";
        return;
      }
      view.setPet(data);
      if (data.echo) view.playEcho(data.echo);
      if (petOpen) renderPet(data, true);
      if (panel) panel.textContent = data.message || "已经记下了。";
    } finally {
      petSaving = false;
    }
  }
  function renderPet(data, open) {
    const box = document.getElementById("petbox");
    if (!box) return;
    if (!open || !data || !data.ok) {
      box.hidden = !petOpen;
      box.replaceChildren();
      if (petOpen) {
        const note = document.createElement("p");
        note.textContent = (data && data.error) || "匹配之后才能一起养猫。";
        box.appendChild(note);
      }
      return;
    }
    box.hidden = false;
    box.replaceChildren();
    const profile = document.createElement("p");
    profile.textContent = (data.name || "") + " · 相伴 " + (data.days || 0) + " 天 · " + (data.stage || "") + " · " + (data.mood || "");
    box.appendChild(profile);
    const note = document.createElement("p");
    note.textContent = data.note || "";
    box.appendChild(note);
    if (data.stageLine) {
      const line = document.createElement("p");
      line.textContent = data.stageLine;
      box.appendChild(line);
    }
    if ((data.memories || []).some((item) => item.kind === "photo")) {
      const card = document.createElement("p");
      const names = (data.partners || []).filter(Boolean).join("、");
      card.textContent = "临时合影 · " + (names || "两个人") + " · " + (data.name || "");
      box.appendChild(card);
    }
    for (const memory of (data.memories || []).slice(-4)) {
      const line = document.createElement("p");
      line.textContent = memory.title || "";
      box.appendChild(line);
    }
    const row = document.createElement("div");
    row.className = "row";
    for (const action of data.actions || []) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = action.label;
      button.addEventListener("click", () => postPet(action));
      row.appendChild(button);
    }
    box.appendChild(row);
    const styles = document.createElement("div");
    styles.className = "row";
    for (const style of data.styles || []) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = style.name + (style.equipped ? " · 当前" : "");
      button.disabled = !style.enabled;
      button.addEventListener("click", () => postPet({ op: "style", styleId: style.id }));
      styles.appendChild(button);
    }
    box.appendChild(styles);
    const naming = document.createElement("div");
    naming.className = "row";
    const input = document.createElement("input");
    input.id = "petName";
    input.maxLength = 16;
    input.value = data.name || "";
    input.setAttribute("aria-label", "猫咪名字");
    const save = document.createElement("button");
    save.type = "button";
    save.textContent = "保存名字";
    save.addEventListener("click", () => postPet({ op: "rename", name: input.value }));
    naming.appendChild(input);
    naming.appendChild(save);
    box.appendChild(naming);
  }
  function paintLiving() {
    const farm = document.getElementById("farmToggle");
    const pet = document.getElementById("petToggle");
    if (farm) farm.classList.toggle("on", !!farmOpen);
    if (pet) pet.classList.toggle("on", !!petOpen);
  }
  async function openPet() {
    petOpen = true;
    farmOpen = false;
    lifeOpen = false;
    renderLife(null);
    renderFarm(null, false);
    if (view.buildState().mode) view.enterBuild(false);
    const data = await loadPet();
    paintLiving();
    showSheet("living");
    if (panel) panel.textContent = data && data.ok ? (data.name || "猫咪") + "在庭院里。" : ((data && data.error) || "匹配之后才能一起养猫。");
  }
  let petSaving = false;
  async function openFarm() {
    farmOpen = true;
    petOpen = false;
    lifeOpen = false;
    renderLife(null);
    renderPet(null, false);
    if (view.buildState().mode) view.enterBuild(false);
    const data = await loadFarm();
    if (!data || !data.ok) {
      farmOpen = false;
      renderFarm(null, false);
      if (panel) panel.textContent = (data && data.error) || "匹配之后才能一起种田。";
      return;
    }
    renderFarm(data, true);
    paintLiving();
    showSheet("living");
  }
  // 第 17.5 阶段：建造会话撤销栈。撤销 = 把逆操作当新 op 提交（服务端
  // 仍按 revision 乐观锁验证）；栈深 50（要求 ≥20）。expand 无逆操作。
  const buildHistory = [];
  let buildTab = "全部";
  let buildQuery = "";
  function inverseOf(op, before, beforeCell) {
    if (!op || op.op === "expand") return null;
    if (op.op === "place") {
      const beforeIds = new Set((before.placed || []).map((item) => item.id));
      return { op: "__after", kind: "place", itemId: op.itemId, beforeIds: [...beforeIds] };
    }
    if (op.op === "recycle") {
      const gone = (before.placed || []).find((item) => item.id === op.placedId);
      return gone ? { op: "place", itemId: gone.itemId, mapId: gone.mapId, x: gone.x, y: gone.y, rot: gone.rot } : null;
    }
    if (op.op === "move") {
      const prev = (before.placed || []).find((item) => item.id === op.placedId);
      return prev ? { op: "move", placedId: prev.id, mapId: prev.mapId, x: prev.x, y: prev.y, rot: prev.rot } : null;
    }
    if (op.op === "surface") {
      const entry = (before.surfaces || []).find((item) => item.id === op.surfaceId);
      if (!entry) return null;
      return { op: "surface", surfaceId: entry.kind === "wall" ? before.wallId : before.floorId };
    }
    if (op.op === "terrain" && beforeCell) {
      return { op: "terrain", mapId: op.mapId, x: op.x, y: op.y, set: { z: beforeCell.z, link: beforeCell.link } };
    }
    return null;
  }
  function settleInverse(marker, after) {
    if (!marker) return null;
    if (marker.op !== "__after") return marker;
    const added = (after.placed || []).find((item) => !marker.beforeIds.includes(item.id) && item.itemId === marker.itemId);
    return added ? { op: "recycle", placedId: added.id } : null;
  }
  async function postBuild(op, isUndo) {
    if (!op || buildSaving) {
      const draft = view.buildState().draft;
      if (!op && panel) panel.textContent = draft && draft.message || "这里放不下。";
      return false;
    }
    buildSaving = true;
    const before = view.buildState();
    const beforeCell = op.op === "terrain" ? view.terrainCellAt(op.x, op.y) : null;
    try {
      const res = await fetch("/api/world/build", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(op)
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 409) {
        view.clearDraft();
        await loadBuild();
        if (panel) panel.textContent = data.error || "对方刚改过这里，这次没有保存。";
        return false;
      }
      if (!res.ok || !data.ok) {
        if (panel) panel.textContent = data.error || "这次没有放下。";
        return false;
      }
      view.clearDraft();
      view.setBuild(data);
      if (isUndo) buildHistory.pop();
      else {
        const inverse = settleInverse(inverseOf(op, before, beforeCell), view.buildState());
        if (inverse) {
          buildHistory.push(inverse);
          if (buildHistory.length > 50) buildHistory.shift();
        }
      }
      renderBuild(view.buildState());
      if (panel) panel.textContent = data.message || "已经保存。";
      return true;
    } finally {
      buildSaving = false;
    }
  }
  async function undoBuild() {
    const inverse = buildHistory[buildHistory.length - 1];
    if (!inverse) {
      if (panel) panel.textContent = "没有可以撤销的了。";
      return;
    }
    await postBuild(Object.assign({}, inverse, { revision: view.buildState().revision }), true);
  }
  function buildButton(label, onClick) {
    const node = document.createElement("button");
    node.type = "button";
    node.textContent = label;
    node.addEventListener("click", onClick);
    return node;
  }
  // 第 17.5 阶段：建造面板按参考布局定型——左侧竖向物件面板（Search +
  // 分类 + 真实素材缩略图网格）、右侧竖排工具列、底部中央操作提示胶囊。
  const BUILD_CATS = ["全部", "地形", "道路", "桥梁", "台阶", "建筑", "家具", "植物", "照明", "装饰"];
  const BUILD_CAT_OF = {
    road: "道路", bridge: "桥梁", stairs: "台阶",
    shed: "建筑", greenhouse: "建筑", pavilion: "建筑", cathouse: "建筑",
    bench: "家具", table: "家具", chair: "家具", bed: "家具", sofa: "家具", shelf: "家具", kitchen: "家具",
    planter: "植物", oak: "植物", bush: "植物", lamp: "照明", fence: "装饰", nest: "装饰", rock: "装饰"
  };
  const TERRAIN_TOOLS = [
    { tool: "raise", label: "提升地形", thumb: "terrain_top_grass_a" },
    { tool: "lower", label: "降低地形", thumb: "terrain_face_soil" },
    { tool: "stairs", label: "设为台阶", thumb: "prop_stairs_wood_01" },
    { tool: "ramp", label: "设为斜坡", thumb: "terrain_slope_01" },
    { tool: "clear", label: "取消连接", thumb: "terrain_grass_plain_01" }
  ];
  function thumbButton(thumbId, label, onClick) {
    const node = document.createElement("button");
    node.type = "button";
    node.className = "build-item";
    const img = document.createElement("img");
    img.alt = "";
    img.loading = "lazy";
    img.src = "/world/assets/" + thumbId + ".webp";
    const text = document.createElement("span");
    text.textContent = label;
    node.appendChild(img);
    node.appendChild(text);
    node.addEventListener("click", onClick);
    return node;
  }
  function renderBuild(snap) {
    const bar = document.getElementById("buildbar");
    const toggle = document.getElementById("buildToggle");
    const chips = document.getElementById("chips");
    setBtnLabel(toggle, snap.mode ? "完成" : "建造");
    if (toggle) toggle.classList.toggle("on", !!snap.mode);
    // 第 18.2.1 阶段：星尘余额上移到右上系统簇常驻显示；背包抽屉里
    // 同步一份仓库（stock）清单——与建造坞内的星尘/仓库口径一致。
    const dustChip = document.getElementById("dustChip");
    if (dustChip) dustChip.textContent = "星尘 " + snap.dust;
    const packStock = document.getElementById("packStock");
    if (packStock) {
      const names = Object.entries(snap.stock || {}).filter(([, n]) => Number(n) > 0).map(([id, n]) => {
        const item = (snap.catalog || []).find((c) => c.id === id);
        return (item ? item.name : id) + " ×" + n;
      });
      packStock.textContent = names.length
        ? "背包（仓库）：" + names.join("、") + "。在「建造」里可以把它们重新摆出来。"
        : "背包（仓库）：还没有存放的物品。在「建造」里收起来的东西会放进这里。";
    }
    const stageEl = document.querySelector(".stage");
    if (stageEl) stageEl.classList.toggle("building", !!snap.mode);
    if (chips) chips.hidden = !!snap.mode;
    if (!bar) return;
    bar.hidden = !snap.mode;
    bar.replaceChildren();
    if (!snap.mode) return;
    // 第 17.6 阶段：建造坞——底部横向资产栏（真实素材缩略图滑动选择）+ 分类行
    // + 工具行；17.5 的左侧大面板退役，搜索保留为资产栏上方的可折叠小输入。
    const dock = document.createElement("div");
    dock.className = "build-dock glass";
    const head = document.createElement("div");
    head.className = "build-head";
    const dust = document.createElement("span");
    dust.className = "build-dust";
    dust.textContent = "星尘 " + snap.dust;
    head.appendChild(dust);
    const upcoming = snap.stages.find((item) => item.id === snap.stage + 1);
    if (upcoming) {
      head.appendChild(buildButton(upcoming.status === "open" ? "扩建为" + upcoming.name : upcoming.name + "未开放", () => {
        postBuild({ op: "expand", revision: view.buildState().revision });
      }));
    }
    const search = document.createElement("input");
    search.className = "build-search";
    search.type = "search";
    search.placeholder = "Search";
    search.setAttribute("aria-label", "Search");
    search.value = buildQuery;
    head.appendChild(search);
    dock.appendChild(head);
    const cats = document.createElement("div");
    cats.className = "build-cats";
    for (const cat of BUILD_CATS) {
      const node = buildButton(cat, () => {
        buildTab = cat;
        renderBuild(view.buildState());
      });
      if (cat === buildTab) node.classList.add("on");
      cats.appendChild(node);
    }
    dock.appendChild(cats);
    const rail = document.createElement("div");
    rail.className = "build-rail";
    if (buildTab === "地形") {
      for (const entry of TERRAIN_TOOLS) {
        const node = thumbButton(entry.thumb, entry.label + " 2", () => {
          const chosen = view.chooseTerrainTool(entry.tool);
          if (panel && chosen.message) panel.textContent = chosen.message;
        });
        node.dataset.name = entry.label;
        rail.appendChild(node);
      }
    }
    for (const item of snap.catalog) {
      if (item.maps.indexOf(snap.mapId) < 0) continue;
      const cat = BUILD_CAT_OF[item.kind] || "装饰";
      if (buildTab !== "全部" && buildTab !== cat) continue;
      const entry = ISO_ASSET_MAP[item.shape] || ISO_ASSET_MAP[item.kind] || null;
      const node = entry
        ? thumbButton(entry.id, item.name + " " + item.cost, () => {
          const chosen = view.chooseItem(item.id);
          if (panel && chosen.message) panel.textContent = chosen.message;
        })
        : buildButton(item.name + " " + item.cost, () => {
          const chosen = view.chooseItem(item.id);
          if (panel && chosen.message) panel.textContent = chosen.message;
        });
      node.dataset.name = item.name;
      node.disabled = item.unlockStage > snap.stage;
      rail.appendChild(node);
    }
    if (snap.mapId === "house-1") {
      for (const surface of snap.surfaces) {
        const current = surface.kind === "wall" ? snap.wallId : snap.floorId;
        const node = buildButton(current === surface.id ? surface.name + " · 使用中" : surface.name + " " + surface.cost, () => {
          postBuild({ op: "surface", revision: view.buildState().revision, surfaceId: surface.id });
        });
        node.dataset.name = surface.name;
        node.disabled = current === surface.id;
        rail.appendChild(node);
      }
    }
    dock.appendChild(rail);
    search.addEventListener("input", () => {
      buildQuery = search.value;
      const query = buildQuery.trim();
      for (const node of rail.children) {
        const name = node.dataset.name || "";
        node.style.display = !query || name.includes(query) ? "" : "none";
      }
    });
    const tools = document.createElement("div");
    tools.className = "build-toolsrow";
    const hint = document.createElement("span");
    hint.className = "build-hint";
    hint.textContent = snap.draft
      ? (snap.draft.message || "拖动预览对准格子，点确认放下。")
      : "选下面的物件放下预览 · 拖动对准格子 · 点已放下的东西可以挪动";
    tools.appendChild(hint);
    tools.appendChild(buildButton("旋转", () => {
      const turned = view.rotateDraft();
      if (panel && turned.message) panel.textContent = turned.message;
    }));
    const recycle = buildButton("收回", () => postBuild(view.recycleOp()));
    recycle.disabled = !snap.draft || !snap.draft.movingId;
    tools.appendChild(recycle);
    const undo = buildButton("撤销", () => undoBuild());
    undo.disabled = !buildHistory.length;
    tools.appendChild(undo);
    tools.appendChild(buildButton("取消", () => {
      view.clearDraft();
      if (panel) panel.textContent = "已取消。";
    }));
    const confirm = buildButton("确认", () => postBuild(view.confirmOp()));
    confirm.id = "buildConfirm";
    confirm.disabled = !snap.draft || !snap.draft.valid;
    tools.appendChild(confirm);
    dock.appendChild(tools);
    bar.appendChild(dock);
  }
  function placeMenu(clientX, clientY) {
    const stage = document.querySelector(".stage");
    const box = document.getElementById("coopbox");
    if (!stage || !box) return;
    const rect = stage.getBoundingClientRect();
    const width = Math.min(280, Math.max(160, rect.width - 24));
    const left = Math.max(12, Math.min(rect.width - width - 12, (clientX || rect.left + rect.width / 2) - rect.left - width / 2));
    const top = Math.max(12, Math.min(rect.height - 120, (clientY || rect.top + rect.height * 0.32) - rect.top));
    box.style.left = left + "px";
    box.style.top = top + "px";
    box.style.width = width + "px";
  }
  function captureScene() {
    const source = document.getElementById("map");
    if (!source || !source.width) return "";
    const scale = Math.min(1, 480 / source.width);
    const out = document.createElement("canvas");
    out.width = Math.max(1, Math.round(source.width * scale));
    out.height = Math.max(1, Math.round(source.height * scale));
    const pen = out.getContext("2d");
    if (!pen) return "";
    pen.drawImage(source, 0, 0, out.width, out.height);
    let quality = 0.72;
    let url = out.toDataURL("image/jpeg", quality);
    while (url.length > 110000 && quality > 0.42) {
      quality -= 0.08;
      url = out.toDataURL("image/jpeg", quality);
    }
    return url.length > 120000 ? "" : url;
  }
  function coopButton(label, onClick) {
    const node = document.createElement("button");
    node.type = "button";
    node.textContent = label;
    node.addEventListener("click", onClick);
    return node;
  }
  function renderCoop(data) {
    const box = document.getElementById("coopbox");
    if (!box) return;
    if (!coopOpen || !data || !data.ok) {
      box.hidden = true;
      box.replaceChildren();
      view.setCoopMenu(false);
      return;
    }
    view.setCoopMenu(true);
    box.hidden = false;
    box.replaceChildren();
    const title = document.createElement("p");
    const session = data.session;
    title.textContent = session ? (session.prompt || session.name || "一起") : "一起做点什么";
    box.appendChild(title);
    if (session && session.phase === "invite" && session.role === "to") {
      box.appendChild(coopButton("接受", () => postCoop({ op: "accept", revision: view.coopState().revision })));
      box.appendChild(coopButton("拒绝", () => postCoop({ op: "reject", revision: view.coopState().revision })));
    } else if (session && session.phase === "invite") {
      box.appendChild(coopButton("取消邀请", () => postCoop({ op: "end", revision: view.coopState().revision })));
    } else if (session && session.phase === "active") {
      if (session.kind === "photo") {
        box.appendChild(coopButton("捕获画面", () => {
          coopPreview = captureScene();
          if (!coopPreview && panel) panel.textContent = "这一帧没有捕获到画面。";
          renderCoop(coopView);
        }));
        if (coopPreview) {
          const img = document.createElement("img");
          img.alt = "合影预览";
          img.src = coopPreview;
          box.appendChild(img);
          box.appendChild(coopButton("保存到共享相册", () => {
            const image = coopPreview;
            coopPreview = "";
            postCoop({ op: "save", revision: view.coopState().revision, image });
          }));
          box.appendChild(coopButton("先不保存", () => {
            coopPreview = "";
            postCoop({ op: "end", revision: view.coopState().revision });
          }));
        }
      }
      const endLabel = session.actionId === "hold" ? "松开手" : session.kind === "follow" ? "结束跟随" : "结束";
      box.appendChild(coopButton(endLabel, () => {
        coopPreview = "";
        postCoop({ op: "end", revision: view.coopState().revision });
      }));
    }
    if (!session) {
      const list = coopGifts ? (data.gifts || []).map((item) => ({ id: item.id, name: item.name, enabled: item.enabled, reason: item.reason, gift: true })) : (data.actions || []);
      for (const item of list) {
        const node = coopButton(item.name, () => {
          if (!item.enabled) return;
          if (!item.gift && item.id === "gift") {
            coopGifts = true;
            renderCoop(coopView);
            return;
          }
          if (!item.gift && item.id === "wave") {
            postCoop({ op: "wave", revision: view.coopState().revision });
            return;
          }
          const body = item.gift
            ? { op: "invite", revision: view.coopState().revision, actionId: "gift", giftId: item.id }
            : { op: "invite", revision: view.coopState().revision, actionId: item.id };
          postCoop(body);
        });
        node.disabled = !item.enabled;
        if (item.reason || item.summary) node.title = item.reason || item.summary;
        box.appendChild(node);
        if (!item.enabled && item.reason) {
          const note = document.createElement("p");
          note.textContent = item.reason;
          box.appendChild(note);
        }
      }
      if (coopGifts) box.appendChild(coopButton("返回", () => { coopGifts = false; renderCoop(coopView); }));
    }
    for (const photo of data.album || []) {
      const line = document.createElement("p");
      line.textContent = "共享相册 · " + (photo.caption || "一起的画面");
      box.appendChild(line);
      const img = document.createElement("img");
      img.alt = photo.caption || "合影";
      img.src = "/api/world/coop/photo?id=" + encodeURIComponent(photo.id);
      box.appendChild(img);
    }
    box.appendChild(coopButton("关闭", () => {
      coopOpen = false;
      coopGifts = false;
      renderCoop(coopView);
    }));
  }
  async function loadCoop() {
    const res = await fetch("/api/world/coop", { credentials: "same-origin" });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.ok) {
      coopView = data;
      view.setCoop(data);
      if (data.session && data.session.phase === "invite" && data.session.role === "to") {
        coopOpen = true;
        placeMenu();
      }
      if (coopOpen) renderCoop(data);
    }
    return data;
  }
  async function postCoop(op) {
    if (coopSaving || !op) return null;
    coopSaving = true;
    try {
      const res = await fetch("/api/world/coop", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(op)
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 409) {
        await loadCoop();
        if (panel) panel.textContent = data.error || "互动刚刚有变化。";
        return data;
      }
      if (res.ok && data.ok) {
        coopView = data;
        view.setCoop(data);
        if (coopOpen) renderCoop(data);
      }
      if (panel && (data.message || data.error)) panel.textContent = data.message || data.error;
      return data;
    } finally {
      coopSaving = false;
    }
  }
  // 第 18.2.1 阶段：底部五入口与抽屉模式的对应——生活=living（田地/猫咪
  // 子导航）、建造=build（独立建造坞）、互动=play、手账=life（lifebox 自
  // 管理显隐）、背包=explore（地点+仓库+设置）。showSheet 统一维护抽屉
  // 显隐与拇指栏的 .on 高亮。
  const TAB_FOR_MODE = { living: "livingToggle", play: "playToggle", life: "lifeToggle", explore: "packToggle" };
  function paintTabs(mode) {
    for (const [m, id] of Object.entries(TAB_FOR_MODE)) {
      const node = document.getElementById(id);
      if (node) node.classList.toggle("on", mode === m);
    }
  }
  function showSheet(mode) {
    const sheet = document.getElementById("sheet");
    const stage = document.querySelector(".stage");
    const explore = document.getElementById("exploreBox");
    const play = document.getElementById("playBox");
    const living = document.getElementById("livingBox");
    if (sheet) sheet.classList.remove("shut");
    if (stage) stage.classList.add("sheet-open");
    if (explore) explore.hidden = mode !== "explore";
    if (play) play.hidden = mode !== "play";
    if (living) living.hidden = mode !== "living";
    paintTabs(mode);
    if (mode === "explore") paintLook();
  }
  function hideSheet() {
    const sheet = document.getElementById("sheet");
    const stage = document.querySelector(".stage");
    const explore = document.getElementById("exploreBox");
    const play = document.getElementById("playBox");
    const living = document.getElementById("livingBox");
    if (explore) explore.hidden = true;
    if (play) play.hidden = true;
    if (living) living.hidden = true;
    paintTabs("");
    if (sheet) sheet.classList.add("shut");
    if (stage) stage.classList.remove("sheet-open");
  }
  function fillHomeChip(who) {
    const name = document.getElementById("homeName");
    if (!name) return;
    const days = document.getElementById("homeDays");
    const me = document.getElementById("avatarMe");
    const partner = document.getElementById("avatarPartner");
    if (who && who.state === "bound" && who.home) {
      name.textContent = who.home.name || "我们的家园";
      const mine = who.home.me || {};
      const theirs = who.home.partner || {};
      if (me) me.textContent = mine.emoji || (mine.nickName ? mine.nickName.slice(0, 1) : "我");
      if (partner) partner.textContent = theirs.emoji || (theirs.nickName ? theirs.nickName.slice(0, 1) : "TA");
      if (days) days.textContent = who.home.days != null ? " · " + (who.home.daysLabel || "相伴天数") + " " + who.home.days + " 天" : "";
    } else {
      name.textContent = "ORBIT · OUR LIFE";
      if (days) days.textContent = "";
    }
  }
  function setBtnLabel(node, text) {
    if (!node) return;
    const span = node.querySelector ? node.querySelector(".btn-label") : null;
    if (span) span.textContent = text;
    else node.textContent = text;
  }
  function paintLook() {
    const look = view.lookState();
    const quality = document.getElementById("qualityToggle");
    const motion = document.getElementById("motionToggle");
    const line = document.getElementById("lookLine");
    const seasonName = { spring: "春", summer: "夏", autumn: "秋", winter: "冬" };
    const weatherName = { clear: "晴", rain: "雨", snow: "雪" };
    setBtnLabel(quality, look.quality === "low" ? "低画质" : look.quality === "mid" ? "中画质" : "高画质");
    const chip = document.getElementById("weatherChip");
    if (chip) {
      const phaseName = { dawn: "清晨", noon: "正午", dusk: "黄昏", night: "夜晚" };
      chip.textContent = (seasonName[look.season] || look.season) + " · " + (weatherName[look.weather] || look.weather) + " · " + (phaseName[look.phase] || "") + (look.festival ? " · " + look.festival : "");
    }
    if (motion) motion.textContent = look.motion === "reduce" ? "减少动态" : look.motion === "full" ? "保留动态" : "动态随系统";
    if (line) line.textContent = (seasonName[look.season] || look.season) + " · " + (weatherName[look.weather] || look.weather) + (look.night ? " · 夜里" : " · 白天") + (look.festival ? " · " + look.festival : "") + "。节日装饰不改变走路和记录。";
  }
  document.getElementById("exploreToggle")?.addEventListener("click", () => {
    const explore = document.getElementById("exploreBox");
    const sheet = document.getElementById("sheet");
    const open = explore && !explore.hidden && sheet && !sheet.classList.contains("shut");
    if (open) hideSheet();
    else showSheet("explore");
  });
  document.getElementById("playToggle")?.addEventListener("click", () => {
    const play = document.getElementById("playBox");
    const sheet = document.getElementById("sheet");
    const open = play && !play.hidden && sheet && !sheet.classList.contains("shut");
    if (open) {
      farmOpen = false;
      petOpen = false;
      renderFarm(null, false);
      renderPet(null, false);
      hideSheet();
      return;
    }
    showSheet("play");
  });
  document.getElementById("qualityToggle")?.addEventListener("click", () => {
    const look = view.lookState();
    const order = ["low", "mid", "full"];
    const next = order[(order.indexOf(look.quality) + 1) % order.length];
    view.setLook({ quality: next });
    paintLook();
  setInterval(() => { paintLook(); }, 30000);
  });
  document.getElementById("motionToggle")?.addEventListener("click", () => {
    const look = view.lookState();
    const next = look.motion === "auto" ? "reduce" : look.motion === "reduce" ? "full" : "auto";
    view.setLook({ motion: next });
    paintLook();
  });
  const viewToggle = document.getElementById("viewToggle");
  function paintViewToggle() {
    setBtnLabel(viewToggle, view.viewMode() === "iso" ? "2.5D 视图" : "平面视图");
  }
  paintViewToggle();
  viewToggle?.addEventListener("click", () => {
    view.setViewMode(view.viewMode() === "iso" ? "flat" : "iso");
    paintViewToggle();
  });
  const followToggle = document.getElementById("followToggle");
  function paintFollow() {
    if (!followToggle) return;
    followToggle.classList.toggle("on", view.followEnabled());
    followToggle.setAttribute("aria-pressed", view.followEnabled() ? "true" : "false");
  }
  paintFollow();
  followToggle?.addEventListener("click", () => {
    view.setFollowEnabled(!view.followEnabled());
    paintFollow();
    if (panel) panel.textContent = view.followEnabled() ? "镜头会跟着你走。" : "镜头先停在这里，走路时不会跟随。";
  });
  // 第 18.2.1 阶段：底部五入口的新增接线——生活（抽屉+子导航）、背包
  // （地点/仓库/设置抽屉，与右上设置共用同一面板）、全景（镜头组）。
  document.getElementById("livingToggle")?.addEventListener("click", () => {
    const living = document.getElementById("livingBox");
    const sheet = document.getElementById("sheet");
    const open = living && !living.hidden && sheet && !sheet.classList.contains("shut");
    if (open) {
      farmOpen = false;
      petOpen = false;
      renderFarm(null, false);
      renderPet(null, false);
      paintLiving();
      hideSheet();
      return;
    }
    showSheet("living");
  });
  document.getElementById("packToggle")?.addEventListener("click", () => {
    const explore = document.getElementById("exploreBox");
    const sheet = document.getElementById("sheet");
    const open = explore && !explore.hidden && sheet && !sheet.classList.contains("shut");
    if (open) hideSheet();
    else showSheet("explore");
  });
  const panoramaToggle = document.getElementById("panoramaToggle");
  function paintPanorama() {
    if (!panoramaToggle) return;
    const on = view.camMode() === "panorama";
    panoramaToggle.classList.toggle("on", on);
    panoramaToggle.setAttribute("aria-pressed", on ? "true" : "false");
    setBtnLabel(panoramaToggle, on ? "退出" : "全景");
  }
  paintPanorama();
  panoramaToggle?.addEventListener("click", () => {
    view.setCamMode(view.camMode() === "panorama" ? "explore" : "panorama");
    paintPanorama();
    if (panel) panel.textContent = view.camMode() === "panorama" ? "家园全景。再点一次回到刚才的镜头。" : "回到刚才的镜头。";
  });
  // 提示小浮丸：inspector 文案变化时浮现，3.4 秒后自动收起（不再常驻占位）。
  const dockBarEl = document.getElementById("dockBar");
  if (dockBarEl && panel) {
    let hintTimer = 0;
    const armHint = () => {
      dockBarEl.classList.remove("gone");
      clearTimeout(hintTimer);
      hintTimer = setTimeout(() => dockBarEl.classList.add("gone"), 3400);
    };
    new MutationObserver(armHint).observe(panel, { childList: true, characterData: true, subtree: true });
    armHint();
  }
  // 首次进入简短引导：localStorage 标记，只出一次；卡片不拦截画布。
  const guideCard = document.getElementById("guideCard");
  if (guideCard) {
    let seen = false;
    try { seen = !!localStorage.getItem("orbit-guide-v1"); } catch { seen = true; }
    if (!seen) {
      guideCard.hidden = false;
      const closeGuide = () => {
        guideCard.hidden = true;
        try { localStorage.setItem("orbit-guide-v1", "1"); } catch { /* 隐私模式下放弃记忆 */ }
      };
      document.getElementById("guideClose")?.addEventListener("click", closeGuide);
      setTimeout(closeGuide, 12000);
    }
  }
  document.getElementById("petToggle")?.addEventListener("click", () => {
    if (petOpen) {
      petOpen = false;
      renderPet(null, false);
      paintLiving();
      if (panel) panel.textContent = "回到走动。";
      return;
    }
    openPet();
  });
  document.getElementById("farmToggle")?.addEventListener("click", () => {
    if (farmOpen) {
      farmOpen = false;
      renderFarm(null, false);
      paintLiving();
      if (panel) panel.textContent = "回到走动。";
      return;
    }
    openFarm();
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && view.farmState()) loadFarm();
    if (!document.hidden && view.petState().ready) loadPet();
    if (!document.hidden && coopView) loadCoop();
    if (!document.hidden && lifeData) loadLife().then((data) => { if (lifeOpen && data && data.ok) renderLife(data); });
  });
  function publishLife(data) {
    const items = data && data.items || [];
    window.__orbitLife = {
      open: !!lifeOpen,
      place: lifePlace,
      unread: data && data.unread || 0,
      titles: items.map((item) => item.title || ""),
      bodies: items.map((item) => item.body || "")
    };
    const button = document.getElementById("lifeToggle");
    setBtnLabel(button, data && data.unread ? "手账 · 新信" : "手账");
  }
  async function loadLife() {
    const res = await fetch("/api/world/life", { credentials: "same-origin" });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.ok) {
      lifeData = data;
      publishLife(data);
      view.setLook({ garland: !!(data.decor && data.decor.active) });
    }
    return data;
  }
  async function postLife(op) {
    if (lifeSaving) return null;
    lifeSaving = true;
    try {
      const res = await fetch("/api/world/life", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(op)
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 409) {
        const fresh = await loadLife();
        if (lifeOpen && fresh && fresh.ok) renderLife(fresh);
      } else if (res.ok && data.ok) {
        lifeData = data;
        publishLife(data);
        if (lifeOpen) renderLife(data);
      }
      if (panel && (data.message || data.error)) panel.textContent = data.message || data.error;
      return data;
    } finally {
      lifeSaving = false;
    }
  }
  function lifeButton(label, onClick) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.addEventListener("click", onClick);
    return button;
  }
  function renderLife(data) {
    const box = document.getElementById("lifebox");
    if (!box) return;
    publishLife(data && data.ok ? data : lifeData);
    if (!lifeOpen || !data || !data.ok) {
      box.hidden = true;
      box.replaceChildren();
      return;
    }
    lifeData = data;
    box.hidden = false;
    box.replaceChildren();
    const note = document.createElement("p");
    note.textContent = data.notice || "";
    box.appendChild(note);
    const tabs = document.createElement("div");
    tabs.className = "row";
    for (const place of data.places || []) {
      const button = lifeButton(place.name, () => {
        lifePlace = place.id;
        renderLife(lifeData);
        if (place.id === "letters" && lifeData.unread) postLife({ op: "read", revision: lifeData.revision });
      });
      button.dataset.place = place.id;
      if (place.id === lifePlace) button.disabled = true;
      tabs.appendChild(button);
    }
    box.appendChild(tabs);
    const current = (data.places || []).find((place) => place.id === lifePlace) || (data.places || [])[0];
    if (!current) return;
    lifePlace = current.id;
    const summary = document.createElement("p");
    summary.textContent = current.summary || "";
    box.appendChild(summary);
    if (current.id === "field" && data.clock) {
      const clock = document.createElement("p");
      clock.textContent = (data.clock.daysLabel || "相伴天数") + " " + (data.clock.days == null ? "还没有天数" : data.clock.days) + " · 相识 " + (data.clock.metOn || "未写") + " · 纪念日 " + (data.clock.anniversary || "未写");
      box.appendChild(clock);
      const dates = document.createElement("div");
      dates.className = "row";
      const met = document.createElement("input");
      met.id = "lifeMet";
      met.type = "date";
      met.value = data.clock.metOn || "";
      met.setAttribute("aria-label", "相识日");
      const ann = document.createElement("input");
      ann.id = "lifeAnn";
      ann.type = "date";
      ann.value = data.clock.anniversary || "";
      ann.setAttribute("aria-label", "纪念日");
      dates.append(
        met,
        ann,
        lifeButton("记下相识日", () => { if (met.value) postLife({ op: "date", field: "metOn", value: met.value, revision: data.revision }); }),
        lifeButton("记下纪念日", () => { if (ann.value) postLife({ op: "date", field: "anniversary", value: ann.value, revision: data.revision }); })
      );
      box.appendChild(dates);
      const decor = document.createElement("p");
      decor.textContent = data.decor && data.decor.reason || "";
      box.appendChild(decor);
      box.appendChild(lifeButton(data.decor && data.decor.armed ? "关上纪念日装饰" : "打开纪念日装饰", () => {
        postLife({ op: "decor", on: !(data.decor && data.decor.armed), revision: data.revision });
      }));
      box.appendChild(lifeButton("今日打卡", () => postLife({ op: "checkin", revision: data.revision })));
      if (data.todayPrompt) {
        const ask = document.createElement("p");
        ask.textContent = data.todayPrompt.text || "";
        box.appendChild(ask);
        const answer = document.createElement("textarea");
        answer.id = "lifeAnswer";
        answer.maxLength = 2000;
        answer.setAttribute("aria-label", "今天的回答");
        box.appendChild(answer);
        box.appendChild(lifeButton("回答", () => postLife({ op: "answer", promptId: data.todayPrompt.id, body: answer.value, revision: data.revision })));
      }
    }
    if (current.id === "memories") {
      for (const photo of data.album || []) {
        const line = document.createElement("p");
        line.textContent = photo.caption || "相册";
        const img = document.createElement("img");
        img.alt = photo.caption || "相册";
        img.src = "/api/world/coop/photo?id=" + encodeURIComponent(photo.id);
        box.append(line, img);
      }
      const past = document.createElement("p");
      past.textContent = (data.history || []).slice(0, 4).map((item) => item.detail).filter(Boolean).join(" · ");
      if (past.textContent) box.appendChild(past);
    }
    const kinds = (data.kinds || []).filter((item) => item.placeId === current.id && item.status === "open" && item.id !== "checkin" && item.id !== "answer");
    if (kinds.length) {
      const form = document.createElement("div");
      form.className = "row";
      const kind = document.createElement("select");
      kind.id = "lifeKind";
      kind.setAttribute("aria-label", "记录类型");
      for (const item of kinds) {
        const option = document.createElement("option");
        option.value = item.id;
        option.textContent = item.name;
        kind.appendChild(option);
      }
      const title = document.createElement("input");
      title.id = "lifeTitle";
      title.maxLength = 80;
      title.placeholder = "标题";
      title.setAttribute("aria-label", "标题");
      const body = document.createElement("textarea");
      body.id = "lifeBody";
      body.maxLength = 2000;
      body.setAttribute("aria-label", "内容");
      const when = document.createElement("input");
      when.id = "lifeWhen";
      when.type = "datetime-local";
      when.setAttribute("aria-label", "时间");
      const prompt = document.createElement("select");
      prompt.id = "lifePrompt";
      prompt.setAttribute("aria-label", "小事");
      for (const item of (data.prompts || []).filter((entry) => entry.kindId === "thing")) {
        const option = document.createElement("option");
        option.value = item.id;
        option.textContent = item.text;
        prompt.appendChild(option);
      }
      const save = lifeButton("写下", () => submitLife(false));
      save.id = "lifeSave";
      const draft = lifeButton("存成草稿", () => submitLife(false));
      draft.id = "lifeDraft";
      const send = lifeButton("寄出", () => submitLife(true));
      send.id = "lifeSend";
      function chosen() {
        return kinds.find((item) => item.id === kind.value) || kinds[0];
      }
      function syncKind() {
        const item = chosen();
        const timed = item && (item.scope === "couple" || item.id === "date" || item.id === "capsule");
        when.hidden = !timed;
        prompt.hidden = !item || item.id !== "thing";
        const shared = !item || item.scope !== "couple";
        save.hidden = !shared;
        draft.hidden = shared;
        send.hidden = shared;
      }
      function submitLife(publish) {
        const item = chosen();
        if (!item) return;
        const at = when.value ? new Date(when.value).getTime() : 0;
        postLife({
          op: "add",
          kindId: item.id,
          title: title.value,
          body: body.value,
          promptId: item.id === "thing" ? prompt.value : "",
          deliverAt: at || 0,
          publish: publish === true,
          revision: data.revision
        });
      }
      kind.addEventListener("change", syncKind);
      form.append(kind, title, body, when, prompt, save, draft, send);
      box.appendChild(form);
      syncKind();
    }
    for (const item of (data.items || []).filter((entry) => entry.placeId === current.id)) {
      const line = document.createElement("p");
      const name = ((data.kinds || []).find((entry) => entry.id === item.kindId) || {}).name || "";
      line.textContent = [name, item.title, item.body, item.status === "draft" ? "草稿" : "", item.status === "done" ? "已完成" : ""].filter(Boolean).join(" · ");
      box.appendChild(line);
      if (item.status === "draft" && item.mine) {
        const row = document.createElement("div");
        row.className = "row";
        row.append(lifeButton("寄出这封", () => postLife({ op: "send", id: item.id, revision: data.revision })), lifeButton("收回", () => postLife({ op: "remove", id: item.id, revision: data.revision })));
        box.appendChild(row);
      }
      if (item.status === "open" && ["wish", "goal", "plan", "thing"].includes(item.kindId)) {
        const words = document.createElement("input");
        words.maxLength = 2000;
        words.placeholder = "完成时的一句感言";
        words.setAttribute("aria-label", "感言");
        const file = document.createElement("input");
        file.type = "file";
        file.accept = "image/jpeg,image/png";
        file.setAttribute("aria-label", "可选照片");
        const row = document.createElement("div");
        row.className = "row";
        row.append(words, file, lifeButton("完成并记下", async () => {
          const op = { op: "done", id: item.id, body: words.value, revision: data.revision };
          const picked = file.files && file.files[0];
          if (picked) {
            if (picked.size > 90000) {
              if (panel) panel.textContent = "这张图片太大，感言可以先留下。";
              return;
            }
            op.image = await new Promise((resolve) => {
              const reader = new FileReader();
              reader.onload = () => resolve(String(reader.result || ""));
              reader.readAsDataURL(picked);
            });
          }
          postLife(op);
        }));
        box.appendChild(row);
      }
    }
  }
  async function openLife(place) {
    if (place) lifePlace = place;
    lifeOpen = true;
    farmOpen = false;
    petOpen = false;
    renderFarm(null, false);
    renderPet(null, false);
    if (view.buildState().mode) view.enterBuild(false);
    const data = await loadLife();
    if (!data || !data.ok) {
      lifeOpen = false;
      renderLife(null);
      hideSheet();
      if (panel) panel.textContent = (data && data.error) || "匹配之后才能一起记录。";
      return;
    }
    showSheet("life");
    renderLife(data);
    if (panel) panel.textContent = "打开同一本记录。";
    if (lifePlace === "letters" && data.unread) postLife({ op: "read", revision: data.revision });
  }
  document.getElementById("lifeToggle")?.addEventListener("click", () => {
    if (lifeOpen) {
      lifeOpen = false;
      renderLife(null);
      hideSheet();
      if (panel) panel.textContent = "回到走动。";
      return;
    }
    openLife(lifePlace || "letters");
  });
  document.getElementById("buildToggle")?.addEventListener("click", async () => {
    if (!view.buildState().mode) {
      farmOpen = false;
      renderFarm(null, false);
      petOpen = false;
      renderPet(null, false);
      lifeOpen = false;
      renderLife(null);
    }
    if (!view.buildState().ready) {
      const loaded = await loadBuild();
      if (!loaded || !loaded.ok) {
        if (panel) panel.textContent = loaded && loaded.error || "匹配之后才能一起布置。";
        return;
      }
    }
    const entered = view.enterBuild(!view.buildState().mode);
    hideSheet();
    if (panel && entered.message) panel.textContent = entered.message;
  });
  // 第 18.1 阶段：世界升级入口（设置面板内）。预览来自服务端纯函数裁决，
  // 确认/回退成功后整页刷新进入新世界（boot 按 home_map 重新选图）。
  async function postUpgrade(op, revision) {
    const res = await fetch("/api/world/upgrade", {
      method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" },
      body: JSON.stringify({ op, revision })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      if (panel) panel.textContent = data.error || "世界升级暂时没有完成。";
      return;
    }
    location.reload();
  }
  function upgradeLine(text) {
    const p = document.createElement("p");
    p.className = "quiet";
    p.textContent = text;
    return p;
  }
  async function loadUpgrade() {
    const box = document.getElementById("upgradeBox");
    if (!box) return;
    const data = await fetch("/api/world/upgrade", { credentials: "same-origin" }).then((res) => res.json()).catch(() => null);
    if (!data || !data.ok) return;
    box.textContent = "";
    if (data.target && data.available) {
      const report = data.report || { keepPlaced: [], returnPlaced: [], keepTerrain: 0, dropTerrain: [] };
      box.appendChild(upgradeLine("新庭院已经准备好了：有河流、石桥、高地花园和更大的建造区。"));
      box.appendChild(upgradeLine(data.message || ""));
      box.appendChild(upgradeLine("原样搬过去的家具 " + report.keepPlaced.length + " 件；退回仓库 " + report.returnPlaced.length + " 件"
        + (report.returnPlaced.length ? "（" + report.returnPlaced.map((item) => item.name).join("、") + "）" : "")
        + "；保留的地形改动 " + report.keepTerrain + " 格，放弃 " + (report.dropTerrain || []).length + " 格。"));
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = "预览无误，升级到新庭院";
      button.addEventListener("click", () => postUpgrade("apply", data.revision));
      const row = document.createElement("div");
      row.className = "tools";
      row.appendChild(button);
      box.appendChild(row);
    } else if (data.target && !data.available) {
      box.appendChild(upgradeLine(data.message || "新庭院暂时还不能升级。"));
    } else if (data.home === "yard-2" && data.canRollback) {
      box.appendChild(upgradeLine("你们正在新庭院里。随时可以回到原来的庭院，家具、地形和仓库会按升级前恢复。"));
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = "回到原来的庭院";
      button.addEventListener("click", () => postUpgrade("rollback", view.buildState().revision));
      const row = document.createElement("div");
      row.className = "tools";
      row.appendChild(button);
      box.appendChild(row);
    }
  }
  paintLook();
  const who = bootWho || await fetch("/api/world", { credentials: "same-origin" }).then((res) => res.json()).catch(() => null);
  view.setRelation(who || { state: "guest", home: null, activity: null });
  fillHomeChip(who);
  if (who && who.state === "bound" && who.home) {
    const selfId = (view.actorState() || {}).id || "slot-a";
    view.setActors({ [selfId]: { emoji: who.home.me.emoji || "·", name: who.home.me.nickName } });
    await loadBuild();
    await loadFarm();
    await loadPet();
    await loadCoop();
    loadUpgrade();
    live.allow = true;
    connectLive();
  } else {
    showPresence(who && who.user ? "匹配之后才能和对方同步" : "登录并匹配后才能看到对方");
  }
}
if (typeof document !== "undefined") boot().catch(() => {
  const panel = document.getElementById("inspector");
  if (panel) panel.textContent = "地图暂时没有连上。";
});
