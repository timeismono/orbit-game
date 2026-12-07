// 第 17.2 阶段集成测试：验证内联进 map-engine.mjs 的 iso 投影与引擎既有逻辑一致。
// 覆盖：project/unproject 往返、screenToWorld 与 hitTest 命中一致性、
// resolveViewMode 优先级、shape->资产映射存在性、桥面 deck 判定。
import assert from "node:assert";
import {
  project, unproject, screenToWorld, depthKey, anchorFor,
  resolveViewMode, isoAssetFor, isoIsDeck, isoAssetHref, ISO_ASSET_MAP, hitTest,
  parseTerrain, screenToWorldH, findTerrainPath, canStep, buildGrid
} from "../src/map-engine.mjs";

let passed = 0;
function ok(name, cond) {
  assert.ok(cond, name);
  passed += 1;
  console.log("ok -", name);
}

// 1) 投影往返
for (const [x, y] of [[0, 0], [3.5, 5.25], [15, 9], [7.2, 0.4], [10, 5.5]]) {
  const p = project(x, y, 0);
  const back = unproject(p.sx, p.sy);
  ok(`roundtrip ${x},${y}`, Math.abs(back.x - x) < 1e-6 && Math.abs(back.y - y) < 1e-6);
}
// z 只抬升 sy
{
  const a = project(4, 4, 0);
  const b = project(4, 4, 2);
  ok("z lifts sy by 2*LEVEL_H", a.sx === b.sx && Math.abs(a.sy - b.sy - 48) < 1e-9);
}

// 2) screenToWorld 与 hitTest 一致性：
//    构造一个 iso 相机，把某物体的脚底中心投影到屏幕，再逆变换回世界坐标，
//    hitTest 必须命中同一个物体。
{
  const cam = { x: 120, y: 60, zoom: 1.4, cx: 400, cy: 300 };
  const objects = [
    { id: "ground", layer: "terrain", x: 0, y: 0, w: 16, h: 10, z: 0 },
    { id: "house", layer: "building", x: 1, y: 1, w: 4, h: 3, z: 4 },
    { id: "bench", layer: "furniture", x: 8, y: 8, w: 2, h: 1, z: 3 },
    { id: "int-bench", layer: "interaction", x: 8, y: 8, w: 2, h: 1, z: 0 }
  ];
  const applyCamLocal = (p) => ({ sx: (p.sx - cam.x) * cam.zoom + cam.cx, sy: (p.sy - cam.y) * cam.zoom + cam.cy });
  for (const target of [objects[1], objects[2]]) {
    const foot = project(target.x + target.w / 2, target.y + target.h - 0.01, 0);
    const screen = applyCamLocal(foot);
    const world = screenToWorld(screen.sx, screen.sy, cam);
    const hit = hitTest(objects, world.x, world.y);
    ok(`hit consistency ${target.id}`, hit && (hit.id === target.id || hit.id === "int-" + target.id));
  }
  // 深度键：南侧物体大于北侧同列物体
  const north = { x: 5, y: 2, w: 1, h: 1, layer: "plant" };
  const south = { x: 5, y: 6, w: 1, h: 1, layer: "plant" };
  ok("depthKey south > north", depthKey(south) > depthKey(north));
  // anchorFor：底边中心对齐占格菱形南角
  const a = anchorFor({ x: 1, y: 1, w: 4, h: 3, iw: 4.6, aspect: 1 });
  const southCorner = project(5, 4, 0);
  ok("anchorFor bottom aligns", Math.abs(a.bottom.sy - southCorner.sy) < 1e-9 && Math.abs(a.dy + a.h - a.bottom.sy) < 1e-9);
}

// 3) viewMode 解析优先级
ok("view url wins", resolveViewMode("?view=flat", "iso") === "flat");
ok("view url iso", resolveViewMode("?view=iso", "flat") === "iso");
ok("stored fallback", resolveViewMode("", "flat") === "flat");
ok("default iso", resolveViewMode("", null) === "iso");
ok("bad values ignored", resolveViewMode("?view=3d", "weird") === "iso");

// 4) shape -> 资产映射存在性（对照 src/assets/manifest 的关键条目）
{
  const cases = [
    [{ art: { shape: "house" } }, "building_house_starter_01"],
    [{ art: { shape: "workshop" } }, "building_workshop_01"],
    [{ art: { shape: "bench" } }, "prop_bench_01"],
    [{ art: { shape: "planter" } }, "plant_flowerbed_01"],
    [{ art: { shape: "lamp" } }, "prop_lamp_garden_01"],
    [{ art: { shape: "fence" } }, "prop_fence_wood_01"],
    [{ art: { shape: "table" } }, "prop_table_chair_01"],
    [{ art: { shape: "nest" } }, "prop_catbed_01"],
    [{ art: { shape: "shed" } }, "building_warehouse_01"],
    [{ art: { shape: "mailbox" } }, "prop_mailbox_01"],
    [{ id: "vis-tree", art: { shape: "tree" } }, "plant_tree_fruit_round_01"],
    [{ id: "slot-a", layer: "character", kind: "person", art: { shape: "person" }, pose: { state: "idle" } }, "char_boy_idle_front"],
    [{ id: "slot-a", layer: "character", kind: "person", art: { shape: "person" }, pose: { state: "walk" } }, "char_boy_walk_front"],
    [{ id: "remote-partner", layer: "character", kind: "person", art: { shape: "person" }, pose: { state: "run" } }, "char_girl_walk_front"],
    [{ id: "pet-bell", layer: "character", kind: "bell", art: { shape: "bell" } }, "char_cat_sit_front"]
  ];
  for (const [object, want] of cases) {
    const got = isoAssetFor(object);
    ok(`asset map ${want}`, got && got.id === want && got.href === isoAssetHref(want));
  }
  // 第 18.2 阶段：bed/sofa/shelf/kitchen/oak/bush/rock 已有正式素材映射，
  // “未映射回退”的例子改用至今无素材的 marker（门口/地毯）。
  ok("unmapped falls back null", isoAssetFor({ art: { shape: "marker" } }) === null);
  for (const [shape, want] of [["bed", "prop_bed_01"], ["sofa", "prop_sofa_01"], ["shelf", "prop_shelf_01"], ["kitchen", "prop_kitchen_01"], ["oak", "plant_tree_oak_01"], ["bush", "plant_bush_01"], ["rock", "prop_rock_01"]]) {
    const got = isoAssetFor({ art: { shape } });
    ok(`asset map 18.2 ${want}`, got && got.id === want && got.href === isoAssetHref(want));
  }
  ok("bridge entry has deckLine", !!(ISO_ASSET_MAP.bridge && ISO_ASSET_MAP.bridge.deckLine));
  const bridge = isoAssetFor({ art: { shape: "bridge" }, w: 3 });
  ok("bridge iw scales with w", bridge && Math.abs(bridge.iw - 2.7) < 1e-9 && !!bridge.deckLine);
}

// 5) deck 判定
ok("deck by shape", isoIsDeck({ art: { shape: "bridge" } }));
ok("deck by kind", isoIsDeck({ kind: "bridge", art: {} }));
ok("deck by art flag", isoIsDeck({ art: { deck: true } }));
ok("not deck", !isoIsDeck({ art: { shape: "house" } }));


// ---- 17.4 高度感知命中：高低两格投影重叠时命中高地格 ----
const demoTerrain = parseTerrain({
  cols: 18, rows: 12,
  terrain: {
    version: 1,
    default: { t: "grass", z: 0, top: "grass", face: "soil", pass: "walk", link: "none" },
    cells: Object.fromEntries(
      Array.from({ length: 18 * 4 }, (_, i) => {
        const x = i % 18;
        const y = Math.floor(i / 18);
        return [x + "," + y, { z: 1 }];
      })
    )
  }
});
ok("demo terrain has features", demoTerrain.hasFeatures);
const hitCam = { x: 0, y: 0, zoom: 1, cx: 0, cy: 0 };
// 台地格 (2,1)@z1 内的屏幕点：平面命中会错落到 (1,0)（偏半格），
// 高度感知命中必须返回台地格 (2,1,z=1)。
const overlap = project(2.3, 1.3, 1);
const hitH = screenToWorldH(overlap.sx, overlap.sy, hitCam, demoTerrain);
ok("height-aware hit prefers plateau", Math.floor(hitH.x) === 2 && Math.floor(hitH.y) === 1 && hitH.z === 1);
const hitFlat = screenToWorld(overlap.sx, overlap.sy, hitCam);
ok("flat hit differs from height-aware hit", !(Math.floor(hitFlat.x) === 2 && Math.floor(hitFlat.y) === 1));
const low = project(10.5, 9.5, 0);
const hitLow = screenToWorldH(low.sx, low.sy, hitCam, demoTerrain);
ok("height-aware hit lowland", Math.floor(hitLow.x) === 10 && Math.floor(hitLow.y) === 9 && hitLow.z === 0);
ok("engine canStep blocks cliff", !canStep(demoTerrain, { x: 4, y: 3 }, { x: 4, y: 4 }));
const blockedFlat = buildGrid(18, 12, []);
const noPath = findTerrainPath(demoTerrain, blockedFlat, { x: 4, y: 6 }, { x: 4, y: 2 });
ok("engine terrain path blocked by cliff without stairs", !noPath.ok);

console.log(`ALL STAGE17 INTEGRATION TESTS PASSED (${passed})`);
