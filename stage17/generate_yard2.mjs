// ORBIT 第 18.1 阶段：yard-2 正式情侣世界模板的生成与自检脚本。
// 地形数据先在这里组装，用 src/terrain-rules.mjs 做可达性自检（住宅入口出发
// flood 覆盖全部关键点、桥跨水、台阶落差），通过后才打印 terrain_json 与
// 物体清单，供 db/20261207_world_yard2.sql 使用（SQL 已生成并入库，本脚本
// 保留作设计审计与复现）。运行：node stage17/generate_yard2.mjs
import { parseTerrain, findTerrainPath } from "../src/terrain-rules.mjs";

export const YARD2 = { id: "yard-2", cols: 24, rows: 16 };

const cells = {};
const put = (x, y, patch) => { cells[x + "," + y] = Object.assign({}, cells[x + "," + y] || {}, patch); };
// 高地花园台地：x0..10、y0..3，z=1。
for (let x = 0; x <= 10; x += 1) for (let y = 0; y <= 3; y += 1) put(x, y, { z: 1 });
// 河流：源头水池（高地肩 z=1）-> 瀑布唇 -> 主河道（x=11）-> 下游双宽（x=11,12）。
for (const y of [1, 2, 3]) put(11, y, { z: 1, t: "water", pass: "water" });
for (let y = 4; y <= 9; y += 1) put(11, y, { t: "water", pass: "water" });
put(12, 9, { t: "water", pass: "water" });
for (let y = 10; y <= 15; y += 1) { put(11, y, { t: "water", pass: "water" }); put(12, y, { t: "water", pass: "water" }); }
// 台阶与斜坡（台地南缘，两格成对带 link，与 demo-1 同语义）。
put(4, 3, { link: "stairs" }); put(4, 4, { link: "stairs" });
put(8, 3, { link: "ramp" }); put(8, 4, { link: "ramp" });
// 桥面与钓鱼平台 deck：木桥 (11,7)、石桥 (11..12,12)、平台 (11,14)。
put(11, 7, { link: "deck" });
put(11, 12, { link: "deck" }); put(12, 12, { link: "deck" });
put(11, 14, { link: "deck" });
// 道路（t=road / top=stone）：门前主街、广场、桥头、东岸小径、农田小径、台地小径。
for (let x = 1; x <= 10; x += 1) put(x, 9, { t: "road", top: "stone" });
for (const [x, y] of [[5, 10], [6, 10], [7, 10], [8, 10], [5, 11], [6, 11], [7, 11], [8, 11]]) put(x, y, { t: "road", top: "stone" });
for (const [x, y] of [[9, 7], [10, 7], [13, 7], [14, 8], [14, 9], [14, 10], [14, 11], [13, 12], [14, 12], [2, 10], [2, 11]]) put(x, y, { t: "road", top: "stone" });
for (const [x, y] of [[3, 2], [4, 2], [5, 2]]) put(x, y, { t: "road", top: "stone" });
// 农田土格与果树位土格。
for (const [x, y] of [[1, 12], [2, 12], [3, 12], [1, 13], [5, 13]]) put(x, y, { t: "soil", top: "soil" });
// 沙岸。
for (const [x, y] of [[10, 4], [10, 5], [10, 6], [10, 8], [10, 10], [10, 13], [10, 15], [12, 4], [12, 5], [13, 10], [13, 13], [13, 14], [13, 15]]) put(x, y, { t: "sand", top: "sand" });

export const YARD2_TERRAIN = {
  version: 1,
  default: { t: "grass", z: 0, top: "grass", face: "soil", pass: "walk", link: "none" },
  cells
};

// 关键点：住宅入口（door）、出生位、全部互动 spot、农田格、桥面、猫窝点。
export const YARD2_POINTS = {
  door: { x: 2, y: 9 },
  points: [
    { x: 2, y: 9 },   // 住宅入口
    { x: 3, y: 9 },   // 出生 slot-a
    { x: 4, y: 9 },   // 出生 slot-b
    { x: 8, y: 7 },   // 工坊（工具棚）
    { x: 5, y: 9 },   // 邮箱
    { x: 7, y: 9 },   // 路灯
    { x: 2, y: 11 },  // 农田互动
    { x: 1, y: 12 }, { x: 2, y: 12 }, { x: 3, y: 12 }, { x: 1, y: 13 }, { x: 5, y: 13 }, // 农田格
    { x: 6, y: 2 },   // 纪念树（台地）
    { x: 6, y: 10 },  // 广场长椅
    { x: 19, y: 2 },  // 回忆墙
    { x: 21, y: 2 },  // 回忆角长椅
    { x: 19, y: 13 }, // 猫咪乐园
    { x: 11, y: 7 },  // 木桥桥面
    { x: 11, y: 12 }, // 石桥桥面
    { x: 11, y: 14 }, // 钓鱼平台
    { x: 18, y: 7 },  // 自由建造区中心
    { x: 1, y: 1 }    // 台地西北角（亭子预留地）
  ]
};

function selfCheck() {
  const terrain = parseTerrain({ cols: YARD2.cols, rows: YARD2.rows, terrain: YARD2_TERRAIN });
  let bad = 0;
  for (const point of YARD2_POINTS.points) {
    const found = findTerrainPath(terrain, null, YARD2_POINTS.door, point);
    if (!found.ok) { bad += 1; console.log("UNREACHABLE", point, found.reason); }
  }
  // 桥面格必须是水面 deck；台阶两侧落差恰为 1。
  for (const [x, y] of [[11, 7], [11, 12], [12, 12], [11, 14]]) {
    const c = terrain.cellAt(x, y);
    if (!(c.link === "deck" && (c.t === "water" || c.pass === "water"))) { bad += 1; console.log("BAD DECK", x, y, c); }
  }
  for (const [x, y] of [[4, 3], [8, 3]]) {
    const dz = Math.abs(terrain.cellAt(x, y).z - terrain.cellAt(x, y + 1).z);
    if (dz !== 1) { bad += 1; console.log("BAD STAIRS DZ", x, y, dz); }
  }
  console.log(bad ? "YARD2 SELF CHECK FAILED " + bad : "YARD2 SELF CHECK PASSED", "cells:", Object.keys(cells).length);
  return bad;
}

if (import.meta.url === "file://" + process.argv[1]) {
  const bad = selfCheck();
  console.log(JSON.stringify(YARD2_TERRAIN));
  process.exit(bad ? 1 : 0);
}
