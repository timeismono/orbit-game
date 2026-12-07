// 第十七阶段渲染适配层测试：node test/stage17-iso.mjs
import { TILE_W, TILE_H, LEVEL_H, project, unproject, depthKey, anchorFor, applyCam, screenToWorld } from "../src/render-iso.mjs";

let failures = 0;
function check(name, cond) {
  if (cond) console.log("ok - " + name);
  else { failures += 1; console.log("FAIL - " + name); }
}
const EPS = 1e-6;

// 常量
check("TILE_W=96 TILE_H=48 LEVEL_H=24", TILE_W === 96 && TILE_H === 48 && LEVEL_H === 24);

// project/unproject 往返（多组点，含小数、负数、大坐标）
const points = [
  { x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: 3.5, y: 7.25 },
  { x: 15.9, y: 9.1 }, { x: -2.5, y: 4.75 }, { x: 100.125, y: -40.5 },
  { x: 8, y: 8 }, { x: 0.001, y: 999.999 }
];
for (const p of points) {
  const s = project(p.x, p.y, 0);
  const back = unproject(s.sx, s.sy);
  check("roundtrip world->screen->world " + JSON.stringify(p),
    Math.abs(back.x - p.x) < EPS && Math.abs(back.y - p.y) < EPS);
}
// 反向往返
const screens = [
  { sx: 0, sy: 0 }, { sx: 96, sy: 48 }, { sx: -123.4, sy: 567.8 }, { sx: 2048, sy: -333.25 }
];
for (const s of screens) {
  const w = unproject(s.sx, s.sy);
  const back = project(w.x, w.y, 0);
  check("roundtrip screen->world->screen " + JSON.stringify(s),
    Math.abs(back.sx - s.sx) < EPS && Math.abs(back.sy - s.sy) < EPS);
}
// z 只影响 sy
const flat = project(4, 4, 0);
const raised = project(4, 4, 2);
check("z raises sy by z*LEVEL_H, sx unchanged",
  raised.sx === flat.sx && Math.abs(flat.sy - raised.sy - 2 * LEVEL_H) < EPS);
// 已知值：project(1,0) = (48,24)，project(0,1) = (-48,24)
const e1 = project(1, 0, 0);
const e2 = project(0, 1, 0);
check("project known values", e1.sx === 48 && e1.sy === 24 && e2.sx === -48 && e2.sy === 24);

// depthKey 排序
const north = { x: 5, y: 3, w: 1, h: 1, layer: "plant" };
const south = { x: 5, y: 6, w: 1, h: 1, layer: "plant" };
check("south object deeper than north object in same column", depthKey(south) > depthKey(north));
const tree = { x: 5, y: 5, w: 1, h: 1, layer: "plant" };
const heroSouth = { x: 5.5, y: 7, w: 0, h: 0, layer: "character" };
const heroNorth = { x: 5.5, y: 4.5, w: 0, h: 0, layer: "character" };
check("character south of tree is deeper than tree", depthKey(heroSouth) > depthKey(tree));
check("character north of tree is shallower than tree", depthKey(heroNorth) < depthKey(tree));
// 同格 layer 微调：角色在同格家具之后绘制
const chair = { x: 3, y: 3, w: 1, h: 1, layer: "furniture" };
const sitter = { x: 3.5, y: 3.9, w: 0, h: 0, layer: "character" };
check("character layer tweak beats furniture at same cell area", depthKey(sitter) > depthKey(chair) - 1);

// anchorFor：1 格物体，aspect=1.5
const a = anchorFor({ x: 2, y: 2, w: 1, h: 1, aspect: 1.5 });
check("anchor width = cells * TILE_W", a.w === TILE_W);
check("anchor height = width * aspect", Math.abs(a.h - TILE_W * 1.5) < EPS);
const center = project(2.5, 2.5, 0);
const bottomPt = project(3, 3, 0);
check("anchor bottom-center x aligns with footprint center",
  Math.abs(a.dx + a.w / 2 - center.sx) < EPS);
check("anchor bottom edge aligns with diamond bottom point",
  Math.abs(a.dy + a.h - bottomPt.sy) < EPS);
// 多格物体：4x3 住宅，aspect=1
const house = anchorFor({ x: 1, y: 1, w: 4, h: 3, aspect: 1 });
const houseBottom = project(5, 4, 0);
const houseCenter = project(3, 2.5, 0);
check("house anchor bottom aligns", Math.abs(house.dy + house.h - houseBottom.sy) < EPS);
check("house anchor center aligns", Math.abs(house.dx + house.w / 2 - houseCenter.sx) < EPS);
check("house anchor width uses w cells", house.w === 4 * TILE_W);

// 相机往返：screenToWorld(applyCam(project(p))) == p
const cam = { x: 120, y: -40, zoom: 1.6, cx: 640, cy: 400 };
for (const p of points) {
  const s = applyCam(project(p.x, p.y, 0), cam);
  const back = screenToWorld(s.sx, s.sy, cam);
  check("camera roundtrip " + JSON.stringify(p),
    Math.abs(back.x - p.x) < EPS && Math.abs(back.y - p.y) < EPS);
}

if (failures) {
  console.log("STAGE17 ISO: " + failures + " FAILURES");
  process.exit(1);
}
console.log("ALL STAGE17 ISO TESTS PASSED");
