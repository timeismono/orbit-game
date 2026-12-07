// 第 17.3 阶段测试：角色/宠物多帧选帧（isoFrameFor）、建造旋转变体
// （ISO_ROT_VARIANTS）、新建筑映射。纯函数层验证，不依赖浏览器与服务。
import {
  isoFrameFor, isoAssetFor, ISO_ROT_VARIANTS, ISO_ASSET_MAP
} from "../src/map-engine.mjs";

let failed = 0;
function ok(name, cond) {
  if (cond) console.log("ok - " + name);
  else { failed += 1; console.log("FAIL - " + name); }
}
function eq(name, got, want) {
  ok(name + " (got " + got + ", want " + want + ")", got === want);
}

const boy = (pose) => ({ id: "slot-a", layer: "character", kind: "person", art: { shape: "person" }, pose });
const girl = (pose) => ({ id: "remote-partner", layer: "character", kind: "person", art: { shape: "person" }, pose });
const cat = (pose) => ({ id: "pet-bell", layer: "character", kind: "bell", art: { shape: "bell", pose } });

// ---- 人物 idle 四方向 ----
eq("boy idle s", isoFrameFor(boy({ state: "idle", facing: "s" }), 0).id, "char_boy_idle_front");
eq("boy idle n", isoFrameFor(boy({ state: "idle", facing: "n" }), 0).id, "char_boy_idle_back");
eq("boy idle e", isoFrameFor(boy({ state: "idle", facing: "e" }), 0).id, "char_boy_idle_right");
eq("boy idle w", isoFrameFor(boy({ state: "idle", facing: "w" }), 0).id, "char_boy_idle_left");
eq("girl idle s", isoFrameFor(girl({ state: "idle", facing: "s" }), 0).id, "char_girl_idle_front");
eq("boy no pose defaults idle front", isoFrameFor({ id: "slot-a", layer: "character", kind: "person", art: { shape: "person" } }, 0).id, "char_boy_idle_front");

// ---- walk 四方向 4 帧循环（125ms/帧） ----
eq("boy walk front f0", isoFrameFor(boy({ state: "walk", facing: "s" }), 0).id, "char_boy_walk_front_0");
eq("boy walk front f1", isoFrameFor(boy({ state: "walk", facing: "s" }), 125).id, "char_boy_walk_front_1");
eq("boy walk front f3", isoFrameFor(boy({ state: "walk", facing: "s" }), 375).id, "char_boy_walk_front_3");
eq("boy walk front wraps", isoFrameFor(boy({ state: "walk", facing: "s" }), 500).id, "char_boy_walk_front_0");
eq("boy walk back f2", isoFrameFor(boy({ state: "walk", facing: "n" }), 250).id, "char_boy_walk_back_2");
eq("boy walk left f1", isoFrameFor(boy({ state: "walk", facing: "w" }), 130).id, "char_boy_walk_left_1");
eq("boy walk right f1", isoFrameFor(boy({ state: "walk", facing: "e" }), 130).id, "char_boy_walk_right_1");
eq("girl walk back f0", isoFrameFor(girl({ state: "walk", facing: "n" }), 0).id, "char_girl_walk_back_0");

// ---- run：正面 run 帧组（84ms/帧），其余方向 walk 加速 ----
eq("boy run front f0", isoFrameFor(boy({ state: "run", facing: "s" }), 0).id, "char_boy_run_front_0");
eq("boy run front f2", isoFrameFor(boy({ state: "run", facing: "s" }), 168).id, "char_boy_run_front_2");
eq("boy run left uses walk fast", isoFrameFor(boy({ state: "run", facing: "w" }), 84).id, "char_boy_walk_left_1");
eq("girl run front f1", isoFrameFor(girl({ state: "run", facing: "s" }), 90).id, "char_girl_run_front_1");

// ---- 动作单帧 ----
eq("boy sit", isoFrameFor(boy({ state: "sit", facing: "s" }), 0).id, "char_boy_sit");
eq("boy wave", isoFrameFor(boy({ state: "wave", facing: "s" }), 0).id, "char_boy_wave");
eq("boy hug", isoFrameFor(boy({ state: "hug", facing: "s" }), 0).id, "char_boy_hug");
eq("boy hand -> hold", isoFrameFor(boy({ state: "hand", facing: "s" }), 0).id, "char_boy_hold");
eq("girl watering", isoFrameFor(girl({ state: "watering", facing: "s" }), 0).id, "char_girl_watering");
eq("girl fishing", isoFrameFor(girl({ state: "fishing", facing: "s" }), 0).id, "char_girl_fishing");
eq("boy build", isoFrameFor(boy({ state: "build", facing: "s" }), 0).id, "char_boy_build");
eq("href shape", isoFrameFor(boy({ state: "sit", facing: "s" }), 0).href, "/world/assets/char_boy_sit.webp");

// ---- 猫按 pet pose 映射 ----
eq("cat idle", isoFrameFor(cat("idle"), 0).id, "char_cat_sit_front");
eq("cat sleep", isoFrameFor(cat("sleep"), 0).id, "char_cat_sleep");
eq("cat eat", isoFrameFor(cat("eat"), 0).id, "char_cat_eat");
eq("cat play", isoFrameFor(cat("play"), 0).id, "char_cat_play");
eq("cat pet", isoFrameFor(cat("pet"), 0).id, "char_cat_pet");
eq("cat walk f0", isoFrameFor(cat("walk"), 0).id, "char_cat_walk_0");
eq("cat walk f2", isoFrameFor(cat("walk"), 260).id, "char_cat_walk_2");
eq("cat hold falls back sit", isoFrameFor(cat("hold"), 0).id, "char_cat_sit_front");
eq("cat no art", isoFrameFor({ id: "pet-bell", layer: "character", kind: "bell" }, 0).id, "char_cat_sit_front");

// ---- 非角色返回 null ----
ok("non character null", isoFrameFor({ id: "vis-house", layer: "building", art: { shape: "house" } }, 0) === null);
ok("null object null", isoFrameFor(null, 0) === null);

// ---- 建造旋转变体 ----
eq("rot variants bench", ISO_ROT_VARIANTS.bench.id, "prop_bench_side_01");
eq("rot variants fence", ISO_ROT_VARIANTS.fence.id, "prop_fence_wood_y_01");
const benchFlat = isoAssetFor({ built: true, rot: 0, w: 2, h: 1, art: { shape: "bench" } });
eq("bench rot0 normal", benchFlat.id, "prop_bench_01");
const benchSide = isoAssetFor({ built: true, rot: 90, w: 1, h: 2, art: { shape: "bench" } });
eq("bench rot90 side", benchSide.id, "prop_bench_side_01");
const fenceSide = isoAssetFor({ built: true, rot: 270, w: 1, h: 1, art: { shape: "fence" } });
eq("fence rot270 side", fenceSide.id, "prop_fence_wood_y_01");
const lampRot = isoAssetFor({ built: true, rot: 90, w: 1, h: 1, art: { shape: "lamp" } });
eq("lamp rot90 keeps original (no variant)", lampRot.id, "prop_lamp_garden_01");
const benchTemplate = isoAssetFor({ rot: 90, w: 1, h: 2, art: { shape: "bench" } });
eq("non-built bench rot ignored", benchTemplate.id, "prop_bench_01");

// ---- 新建筑映射 ----
eq("greenhouse map", ISO_ASSET_MAP.greenhouse.id, "building_greenhouse_01");
eq("pavilion map", ISO_ASSET_MAP.pavilion.id, "building_pavilion_01");
eq("cathouse map", ISO_ASSET_MAP.cathouse.id, "building_cathouse_01");

if (failed) {
  console.log("STAGE17 ANIM TESTS FAILED: " + failed);
  process.exit(1);
}
console.log("ALL STAGE17 ANIM TESTS PASSED");
