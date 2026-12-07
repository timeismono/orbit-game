// ORBIT 第十七阶段：2.5D 等距渲染适配层（纯函数，无 DOM 依赖）。
// 单一事实来源：正式集成时按 HANDOFF 约束内联进 map-engine.mjs 本体。
// 坐标约定：世界坐标为格子坐标（可为小数），z 为高度层（1 层 = LEVEL_H 像素）。
// project 输出的是"世界屏幕坐标"（未过相机），相机变换单独走 applyCam。

export const TILE_W = 96;
export const TILE_H = 48;
export const LEVEL_H = 24;

// 与 map-engine 的 LAYER_ORDER 对齐的层序，仅用于深度键微调（同格内排序）。
const LAYER_RANK = {
  terrain: 0,
  road: 1,
  water: 2,
  plant: 3,
  building: 4,
  furniture: 5,
  character: 6,
  collision: 7,
  interaction: 8,
  light: 9,
  effect: 10
};

// 世界坐标 -> 世界屏幕坐标。z 缺省 0。
export function project(x, y, z) {
  const zz = Number(z) || 0;
  return {
    sx: (x - y) * (TILE_W / 2),
    sy: (x + y) * (TILE_H / 2) - zz * LEVEL_H
  };
}

// 世界屏幕坐标 -> 世界坐标（z=0 平面）。project 的严格逆运算。
export function unproject(sx, sy) {
  const a = sx / (TILE_W / 2); // x - y
  const b = sy / (TILE_H / 2); // x + y
  return { x: (a + b) / 2, y: (b - a) / 2 };
}

// 深度键：越大越靠前（越晚绘制）。
// 主序 (x + y)：取占格的南缘中点 —— x + w/2 + y + h，
// 这样带占格的物体以其南侧底边参与排序，人物走到物体南侧自然遮挡、北侧被遮挡。
// z 与 layer 只做小于一格的微调，不改变主序。
export function depthKey(object) {
  const w = Number(object.w) || 0;
  const h = Number(object.h) || 0;
  const base = (Number(object.x) || 0) + w / 2 + (Number(object.y) || 0) + h;
  const zTweak = (Number(object.z) || 0) * 0.001;
  const rank = LAYER_RANK[object.layer] != null ? LAYER_RANK[object.layer] : 0;
  return base + zTweak + rank * 0.01;
}

// 图片绘制锚点：返回世界屏幕坐标下的绘制矩形 {dx, dy, w, h}。
// 图片宽 = 占格宽(object.iw 优先，否则 object.w，缺省 1) × TILE_W；
// 图片高 = 宽 × aspect（aspect = 图高/图宽，由调用方从图片自然尺寸传入）；
// 图片底边中心对齐占格菱形的底点（南角）。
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

// 相机：cam = {x, y, zoom, cx, cy}
// 屏幕坐标 = (世界屏幕坐标 - cam.x/y) * zoom + (cx, cy)，cx/cy 一般为画布中心。
export function applyCam(point, cam) {
  const zoom = Number(cam && cam.zoom) > 0 ? Number(cam.zoom) : 1;
  return {
    sx: (point.sx - (Number(cam && cam.x) || 0)) * zoom + (Number(cam && cam.cx) || 0),
    sy: (point.sy - (Number(cam && cam.y) || 0)) * zoom + (Number(cam && cam.cy) || 0)
  };
}

// 屏幕坐标 -> 世界坐标：先逆相机，再逆投影（z=0 平面）。
export function screenToWorld(sx, sy, cam) {
  const zoom = Number(cam && cam.zoom) > 0 ? Number(cam.zoom) : 1;
  const wx = (sx - (Number(cam && cam.cx) || 0)) / zoom + (Number(cam && cam.x) || 0);
  const wy = (sy - (Number(cam && cam.cy) || 0)) / zoom + (Number(cam && cam.y) || 0);
  return unproject(wx, wy);
}
