import page from "./page.html";
import home from "./home.html";
import homeMobile from "./home-mobile.html";
import couplePage from "./couple.html";
import profilePage from "./profile.html";
import adminPage from "./admin.html";
import worldPage from "./world.html";
import mapEngineSource from "./map-engine.mjs";
import { handleCouple } from "./couple.js";
import { handleAdmin } from "./admin.js";
import { handleWorld } from "./world.js";
import { handleBuild } from "./build.js";
import { handleFarm } from "./farm.js";
import { handlePet } from "./pet.js";
import { handleCoop } from "./coop.js";
import { handleLife } from "./life.js";
import petAtlas from "./pet-atlas.png";
import asset_building_cathouse_01 from "./assets/building_cathouse_01.webp";
import asset_building_greenhouse_01 from "./assets/building_greenhouse_01.webp";
import asset_building_house_garden_01 from "./assets/building_house_garden_01.webp";
import asset_building_house_starter_01 from "./assets/building_house_starter_01.webp";
import asset_building_house_manor_01 from "./assets/building_house_manor_01.webp";
import asset_building_house_villa_01 from "./assets/building_house_villa_01.webp";
import asset_building_pavilion_01 from "./assets/building_pavilion_01.webp";
import asset_building_postoffice_01 from "./assets/building_postoffice_01.webp";
import asset_building_warehouse_01 from "./assets/building_warehouse_01.webp";
import asset_building_workshop_01 from "./assets/building_workshop_01.webp";
import asset_char_boy_build from "./assets/char_boy_build.webp";
import asset_char_boy_fishing from "./assets/char_boy_fishing.webp";
import asset_char_boy_hold from "./assets/char_boy_hold.webp";
import asset_char_boy_hug from "./assets/char_boy_hug.webp";
import asset_char_boy_idle_back from "./assets/char_boy_idle_back.webp";
import asset_char_boy_idle_front from "./assets/char_boy_idle_front.webp";
import asset_char_boy_idle_left from "./assets/char_boy_idle_left.webp";
import asset_char_boy_idle_right from "./assets/char_boy_idle_right.webp";
import asset_char_boy_jump from "./assets/char_boy_jump.webp";
import asset_char_boy_run_front_0 from "./assets/char_boy_run_front_0.webp";
import asset_char_boy_run_front_1 from "./assets/char_boy_run_front_1.webp";
import asset_char_boy_run_front_2 from "./assets/char_boy_run_front_2.webp";
import asset_char_boy_run_front_3 from "./assets/char_boy_run_front_3.webp";
import asset_char_boy_sit from "./assets/char_boy_sit.webp";
import asset_char_boy_walk_back_0 from "./assets/char_boy_walk_back_0.webp";
import asset_char_boy_walk_back_1 from "./assets/char_boy_walk_back_1.webp";
import asset_char_boy_walk_back_2 from "./assets/char_boy_walk_back_2.webp";
import asset_char_boy_walk_back_3 from "./assets/char_boy_walk_back_3.webp";
import asset_char_boy_walk_front from "./assets/char_boy_walk_front.webp";
import asset_char_boy_walk_front_0 from "./assets/char_boy_walk_front_0.webp";
import asset_char_boy_walk_front_1 from "./assets/char_boy_walk_front_1.webp";
import asset_char_boy_walk_front_2 from "./assets/char_boy_walk_front_2.webp";
import asset_char_boy_walk_front_3 from "./assets/char_boy_walk_front_3.webp";
import asset_char_boy_walk_left_0 from "./assets/char_boy_walk_left_0.webp";
import asset_char_boy_walk_left_1 from "./assets/char_boy_walk_left_1.webp";
import asset_char_boy_walk_left_2 from "./assets/char_boy_walk_left_2.webp";
import asset_char_boy_walk_left_3 from "./assets/char_boy_walk_left_3.webp";
import asset_char_boy_walk_right_0 from "./assets/char_boy_walk_right_0.webp";
import asset_char_boy_walk_right_1 from "./assets/char_boy_walk_right_1.webp";
import asset_char_boy_walk_right_2 from "./assets/char_boy_walk_right_2.webp";
import asset_char_boy_walk_right_3 from "./assets/char_boy_walk_right_3.webp";
import asset_char_boy_watering from "./assets/char_boy_watering.webp";
import asset_char_boy_wave from "./assets/char_boy_wave.webp";
import asset_char_cat_eat from "./assets/char_cat_eat.webp";
import asset_char_cat_pet from "./assets/char_cat_pet.webp";
import asset_char_cat_play from "./assets/char_cat_play.webp";
import asset_char_cat_sit_front from "./assets/char_cat_sit_front.webp";
import asset_char_cat_sleep from "./assets/char_cat_sleep.webp";
import asset_char_cat_walk_0 from "./assets/char_cat_walk_0.webp";
import asset_char_cat_walk_1 from "./assets/char_cat_walk_1.webp";
import asset_char_cat_walk_2 from "./assets/char_cat_walk_2.webp";
import asset_char_cat_walk_3 from "./assets/char_cat_walk_3.webp";
import asset_char_girl_build from "./assets/char_girl_build.webp";
import asset_char_girl_fishing from "./assets/char_girl_fishing.webp";
import asset_char_girl_hold from "./assets/char_girl_hold.webp";
import asset_char_girl_hug from "./assets/char_girl_hug.webp";
import asset_char_girl_idle_back from "./assets/char_girl_idle_back.webp";
import asset_char_girl_idle_front from "./assets/char_girl_idle_front.webp";
import asset_char_girl_idle_left from "./assets/char_girl_idle_left.webp";
import asset_char_girl_idle_right from "./assets/char_girl_idle_right.webp";
import asset_char_girl_jump from "./assets/char_girl_jump.webp";
import asset_char_girl_run_front_0 from "./assets/char_girl_run_front_0.webp";
import asset_char_girl_run_front_1 from "./assets/char_girl_run_front_1.webp";
import asset_char_girl_run_front_2 from "./assets/char_girl_run_front_2.webp";
import asset_char_girl_run_front_3 from "./assets/char_girl_run_front_3.webp";
import asset_char_girl_sit from "./assets/char_girl_sit.webp";
import asset_char_girl_walk_back_0 from "./assets/char_girl_walk_back_0.webp";
import asset_char_girl_walk_back_1 from "./assets/char_girl_walk_back_1.webp";
import asset_char_girl_walk_back_2 from "./assets/char_girl_walk_back_2.webp";
import asset_char_girl_walk_back_3 from "./assets/char_girl_walk_back_3.webp";
import asset_char_girl_walk_front from "./assets/char_girl_walk_front.webp";
import asset_char_girl_walk_front_0 from "./assets/char_girl_walk_front_0.webp";
import asset_char_girl_walk_front_1 from "./assets/char_girl_walk_front_1.webp";
import asset_char_girl_walk_front_2 from "./assets/char_girl_walk_front_2.webp";
import asset_char_girl_walk_front_3 from "./assets/char_girl_walk_front_3.webp";
import asset_char_girl_walk_left_0 from "./assets/char_girl_walk_left_0.webp";
import asset_char_girl_walk_left_1 from "./assets/char_girl_walk_left_1.webp";
import asset_char_girl_walk_left_2 from "./assets/char_girl_walk_left_2.webp";
import asset_char_girl_walk_left_3 from "./assets/char_girl_walk_left_3.webp";
import asset_char_girl_walk_right_0 from "./assets/char_girl_walk_right_0.webp";
import asset_char_girl_walk_right_1 from "./assets/char_girl_walk_right_1.webp";
import asset_char_girl_walk_right_2 from "./assets/char_girl_walk_right_2.webp";
import asset_char_girl_walk_right_3 from "./assets/char_girl_walk_right_3.webp";
import asset_char_girl_watering from "./assets/char_girl_watering.webp";
import asset_char_girl_wave from "./assets/char_girl_wave.webp";
import asset_plant_flowerbed_01 from "./assets/plant_flowerbed_01.webp";
import asset_plant_tree_fruit_round_01 from "./assets/plant_tree_fruit_round_01.webp";
import asset_plant_tree_pine_01 from "./assets/plant_tree_pine_01.webp";
import asset_plant_tree_willow_01 from "./assets/plant_tree_willow_01.webp";
import asset_prop_bench_01 from "./assets/prop_bench_01.webp";
import asset_prop_bench_side_01 from "./assets/prop_bench_side_01.webp";
import asset_prop_bridge_wood_01 from "./assets/prop_bridge_wood_01.webp";
import asset_prop_bridge_stone_01 from "./assets/prop_bridge_stone_01.webp";
import asset_prop_catbed_01 from "./assets/prop_catbed_01.webp";
import asset_prop_chair_wood_01 from "./assets/prop_chair_wood_01.webp";
import asset_prop_fence_wood_01 from "./assets/prop_fence_wood_01.webp";
import asset_prop_fence_wood_y_01 from "./assets/prop_fence_wood_y_01.webp";
import asset_prop_lamp_garden_01 from "./assets/prop_lamp_garden_01.webp";
import asset_prop_mailbox_01 from "./assets/prop_mailbox_01.webp";
import asset_prop_stairs_wood_01 from "./assets/prop_stairs_wood_01.webp";
import asset_prop_table_chair_01 from "./assets/prop_table_chair_01.webp";
import asset_terrain_cliff_01 from "./assets/terrain_cliff_01.webp";
import asset_terrain_corner_in from "./assets/terrain_corner_in.webp";
import asset_terrain_corner_out from "./assets/terrain_corner_out.webp";
import asset_terrain_edge_grass from "./assets/terrain_edge_grass.webp";
import asset_terrain_edge_water from "./assets/terrain_edge_water.webp";
import asset_terrain_face_soil from "./assets/terrain_face_soil.webp";
import asset_terrain_grass_flat_01 from "./assets/terrain_grass_flat_01.webp";
import asset_terrain_grass_flower_01 from "./assets/terrain_grass_flower_01.webp";
import asset_terrain_grass_plain_01 from "./assets/terrain_grass_plain_01.webp";
import asset_terrain_path_stone_01 from "./assets/terrain_path_stone_01.webp";
import asset_terrain_slope_01 from "./assets/terrain_slope_01.webp";
import asset_terrain_top_grass_a from "./assets/terrain_top_grass_a.webp";
import asset_terrain_top_grass_b from "./assets/terrain_top_grass_b.webp";
import asset_terrain_top_grass_c from "./assets/terrain_top_grass_c.webp";
import asset_terrain_top_grass_d from "./assets/terrain_top_grass_d.webp";
import asset_terrain_top_grass_e from "./assets/terrain_top_grass_e.webp";
import asset_terrain_top_grass_f from "./assets/terrain_top_grass_f.webp";
import asset_decor_tuft_01 from "./assets/decor_tuft_01.webp";
import asset_decor_flower_01 from "./assets/decor_flower_01.webp";
import asset_decor_pebble_01 from "./assets/decor_pebble_01.webp";
import asset_decor_leaf_01 from "./assets/decor_leaf_01.webp";
import asset_prop_bed_01 from "./assets/prop_bed_01.webp";
import asset_prop_sofa_01 from "./assets/prop_sofa_01.webp";
import asset_prop_shelf_01 from "./assets/prop_shelf_01.webp";
import asset_prop_kitchen_01 from "./assets/prop_kitchen_01.webp";
import asset_plant_tree_oak_01 from "./assets/plant_tree_oak_01.webp";
import asset_plant_bush_01 from "./assets/plant_bush_01.webp";
import asset_prop_rock_01 from "./assets/prop_rock_01.webp";
import asset_terrain_waterfall_01 from "./assets/terrain_waterfall_01.webp";
import asset_plant_tree_oak_01_autumn from "./assets/plant_tree_oak_01_autumn.webp";
import asset_plant_tree_oak_01_winter from "./assets/plant_tree_oak_01_winter.webp";
import asset_plant_tree_pine_01_autumn from "./assets/plant_tree_pine_01_autumn.webp";
import asset_plant_tree_pine_01_winter from "./assets/plant_tree_pine_01_winter.webp";
import asset_plant_tree_fruit_round_01_autumn from "./assets/plant_tree_fruit_round_01_autumn.webp";
import asset_plant_tree_fruit_round_01_winter from "./assets/plant_tree_fruit_round_01_winter.webp";
import asset_plant_tree_willow_01_autumn from "./assets/plant_tree_willow_01_autumn.webp";
import asset_plant_tree_willow_01_winter from "./assets/plant_tree_willow_01_winter.webp";
import asset_plant_bush_01_autumn from "./assets/plant_bush_01_autumn.webp";
import asset_plant_bush_01_winter from "./assets/plant_bush_01_winter.webp";

const WORLD_ASSETS = {
  "building_cathouse_01.webp": asset_building_cathouse_01,
  "building_greenhouse_01.webp": asset_building_greenhouse_01,
  "building_house_garden_01.webp": asset_building_house_garden_01,
  "building_house_starter_01.webp": asset_building_house_starter_01,
  "building_house_manor_01.webp": asset_building_house_manor_01,
  "building_house_villa_01.webp": asset_building_house_villa_01,
  "building_pavilion_01.webp": asset_building_pavilion_01,
  "building_postoffice_01.webp": asset_building_postoffice_01,
  "building_warehouse_01.webp": asset_building_warehouse_01,
  "building_workshop_01.webp": asset_building_workshop_01,
  "char_boy_build.webp": asset_char_boy_build,
  "char_boy_fishing.webp": asset_char_boy_fishing,
  "char_boy_hold.webp": asset_char_boy_hold,
  "char_boy_hug.webp": asset_char_boy_hug,
  "char_boy_idle_back.webp": asset_char_boy_idle_back,
  "char_boy_idle_front.webp": asset_char_boy_idle_front,
  "char_boy_idle_left.webp": asset_char_boy_idle_left,
  "char_boy_idle_right.webp": asset_char_boy_idle_right,
  "char_boy_jump.webp": asset_char_boy_jump,
  "char_boy_run_front_0.webp": asset_char_boy_run_front_0,
  "char_boy_run_front_1.webp": asset_char_boy_run_front_1,
  "char_boy_run_front_2.webp": asset_char_boy_run_front_2,
  "char_boy_run_front_3.webp": asset_char_boy_run_front_3,
  "char_boy_sit.webp": asset_char_boy_sit,
  "char_boy_walk_back_0.webp": asset_char_boy_walk_back_0,
  "char_boy_walk_back_1.webp": asset_char_boy_walk_back_1,
  "char_boy_walk_back_2.webp": asset_char_boy_walk_back_2,
  "char_boy_walk_back_3.webp": asset_char_boy_walk_back_3,
  "char_boy_walk_front.webp": asset_char_boy_walk_front,
  "char_boy_walk_front_0.webp": asset_char_boy_walk_front_0,
  "char_boy_walk_front_1.webp": asset_char_boy_walk_front_1,
  "char_boy_walk_front_2.webp": asset_char_boy_walk_front_2,
  "char_boy_walk_front_3.webp": asset_char_boy_walk_front_3,
  "char_boy_walk_left_0.webp": asset_char_boy_walk_left_0,
  "char_boy_walk_left_1.webp": asset_char_boy_walk_left_1,
  "char_boy_walk_left_2.webp": asset_char_boy_walk_left_2,
  "char_boy_walk_left_3.webp": asset_char_boy_walk_left_3,
  "char_boy_walk_right_0.webp": asset_char_boy_walk_right_0,
  "char_boy_walk_right_1.webp": asset_char_boy_walk_right_1,
  "char_boy_walk_right_2.webp": asset_char_boy_walk_right_2,
  "char_boy_walk_right_3.webp": asset_char_boy_walk_right_3,
  "char_boy_watering.webp": asset_char_boy_watering,
  "char_boy_wave.webp": asset_char_boy_wave,
  "char_cat_eat.webp": asset_char_cat_eat,
  "char_cat_pet.webp": asset_char_cat_pet,
  "char_cat_play.webp": asset_char_cat_play,
  "char_cat_sit_front.webp": asset_char_cat_sit_front,
  "char_cat_sleep.webp": asset_char_cat_sleep,
  "char_cat_walk_0.webp": asset_char_cat_walk_0,
  "char_cat_walk_1.webp": asset_char_cat_walk_1,
  "char_cat_walk_2.webp": asset_char_cat_walk_2,
  "char_cat_walk_3.webp": asset_char_cat_walk_3,
  "char_girl_build.webp": asset_char_girl_build,
  "char_girl_fishing.webp": asset_char_girl_fishing,
  "char_girl_hold.webp": asset_char_girl_hold,
  "char_girl_hug.webp": asset_char_girl_hug,
  "char_girl_idle_back.webp": asset_char_girl_idle_back,
  "char_girl_idle_front.webp": asset_char_girl_idle_front,
  "char_girl_idle_left.webp": asset_char_girl_idle_left,
  "char_girl_idle_right.webp": asset_char_girl_idle_right,
  "char_girl_jump.webp": asset_char_girl_jump,
  "char_girl_run_front_0.webp": asset_char_girl_run_front_0,
  "char_girl_run_front_1.webp": asset_char_girl_run_front_1,
  "char_girl_run_front_2.webp": asset_char_girl_run_front_2,
  "char_girl_run_front_3.webp": asset_char_girl_run_front_3,
  "char_girl_sit.webp": asset_char_girl_sit,
  "char_girl_walk_back_0.webp": asset_char_girl_walk_back_0,
  "char_girl_walk_back_1.webp": asset_char_girl_walk_back_1,
  "char_girl_walk_back_2.webp": asset_char_girl_walk_back_2,
  "char_girl_walk_back_3.webp": asset_char_girl_walk_back_3,
  "char_girl_walk_front.webp": asset_char_girl_walk_front,
  "char_girl_walk_front_0.webp": asset_char_girl_walk_front_0,
  "char_girl_walk_front_1.webp": asset_char_girl_walk_front_1,
  "char_girl_walk_front_2.webp": asset_char_girl_walk_front_2,
  "char_girl_walk_front_3.webp": asset_char_girl_walk_front_3,
  "char_girl_walk_left_0.webp": asset_char_girl_walk_left_0,
  "char_girl_walk_left_1.webp": asset_char_girl_walk_left_1,
  "char_girl_walk_left_2.webp": asset_char_girl_walk_left_2,
  "char_girl_walk_left_3.webp": asset_char_girl_walk_left_3,
  "char_girl_walk_right_0.webp": asset_char_girl_walk_right_0,
  "char_girl_walk_right_1.webp": asset_char_girl_walk_right_1,
  "char_girl_walk_right_2.webp": asset_char_girl_walk_right_2,
  "char_girl_walk_right_3.webp": asset_char_girl_walk_right_3,
  "char_girl_watering.webp": asset_char_girl_watering,
  "char_girl_wave.webp": asset_char_girl_wave,
  "plant_flowerbed_01.webp": asset_plant_flowerbed_01,
  "plant_tree_fruit_round_01.webp": asset_plant_tree_fruit_round_01,
  "plant_tree_pine_01.webp": asset_plant_tree_pine_01,
  "plant_tree_willow_01.webp": asset_plant_tree_willow_01,
  "prop_bench_01.webp": asset_prop_bench_01,
  "prop_bench_side_01.webp": asset_prop_bench_side_01,
  "prop_bridge_wood_01.webp": asset_prop_bridge_wood_01,
  "prop_bridge_stone_01.webp": asset_prop_bridge_stone_01,
  "prop_catbed_01.webp": asset_prop_catbed_01,
  "prop_chair_wood_01.webp": asset_prop_chair_wood_01,
  "prop_fence_wood_01.webp": asset_prop_fence_wood_01,
  "prop_fence_wood_y_01.webp": asset_prop_fence_wood_y_01,
  "prop_lamp_garden_01.webp": asset_prop_lamp_garden_01,
  "prop_mailbox_01.webp": asset_prop_mailbox_01,
  "prop_stairs_wood_01.webp": asset_prop_stairs_wood_01,
  "prop_table_chair_01.webp": asset_prop_table_chair_01,
  "terrain_cliff_01.webp": asset_terrain_cliff_01,
  "terrain_corner_in.webp": asset_terrain_corner_in,
  "terrain_corner_out.webp": asset_terrain_corner_out,
  "terrain_edge_grass.webp": asset_terrain_edge_grass,
  "terrain_edge_water.webp": asset_terrain_edge_water,
  "terrain_face_soil.webp": asset_terrain_face_soil,
  "terrain_grass_flat_01.webp": asset_terrain_grass_flat_01,
  "terrain_grass_flower_01.webp": asset_terrain_grass_flower_01,
  "terrain_grass_plain_01.webp": asset_terrain_grass_plain_01,
  "terrain_path_stone_01.webp": asset_terrain_path_stone_01,
  "terrain_slope_01.webp": asset_terrain_slope_01,
  "terrain_top_grass_a.webp": asset_terrain_top_grass_a,
  "terrain_top_grass_b.webp": asset_terrain_top_grass_b,
  "terrain_top_grass_c.webp": asset_terrain_top_grass_c,
  "terrain_top_grass_d.webp": asset_terrain_top_grass_d,
  "terrain_top_grass_e.webp": asset_terrain_top_grass_e,
  "terrain_top_grass_f.webp": asset_terrain_top_grass_f,
  "decor_tuft_01.webp": asset_decor_tuft_01,
  "decor_flower_01.webp": asset_decor_flower_01,
  "decor_pebble_01.webp": asset_decor_pebble_01,
  "decor_leaf_01.webp": asset_decor_leaf_01,
  "prop_bed_01.webp": asset_prop_bed_01,
  "prop_sofa_01.webp": asset_prop_sofa_01,
  "prop_shelf_01.webp": asset_prop_shelf_01,
  "prop_kitchen_01.webp": asset_prop_kitchen_01,
  "plant_tree_oak_01.webp": asset_plant_tree_oak_01,
  "plant_bush_01.webp": asset_plant_bush_01,
  "prop_rock_01.webp": asset_prop_rock_01,
  "terrain_waterfall_01.webp": asset_terrain_waterfall_01,
  "plant_tree_oak_01_autumn.webp": asset_plant_tree_oak_01_autumn,
  "plant_tree_oak_01_winter.webp": asset_plant_tree_oak_01_winter,
  "plant_tree_pine_01_autumn.webp": asset_plant_tree_pine_01_autumn,
  "plant_tree_pine_01_winter.webp": asset_plant_tree_pine_01_winter,
  "plant_tree_fruit_round_01_autumn.webp": asset_plant_tree_fruit_round_01_autumn,
  "plant_tree_fruit_round_01_winter.webp": asset_plant_tree_fruit_round_01_winter,
  "plant_tree_willow_01_autumn.webp": asset_plant_tree_willow_01_autumn,
  "plant_tree_willow_01_winter.webp": asset_plant_tree_willow_01_winter,
  "plant_bush_01_autumn.webp": asset_plant_bush_01_autumn,
  "plant_bush_01_winter.webp": asset_plant_bush_01_winter
};

import { handleLive } from "./room.js";
import { localLogin, localLogout, localMe, localRegister } from "./local-auth.js";
import { handleProfile } from "./profile.js";
import {
  ITERATIONS, b64encode, clientIp, fail, json, localAuthEnabled, normalizeEmail, pbkdf2Hash,
  safeEqual, sha256Hex, validEmail
} from "./session.js";

const ORIGIN = "https://waimai-web.pages.dev";
const RESET_TTL_MS = 20 * 60 * 1000;
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const SECURITY = [
  ["X-Content-Type-Options", "nosniff"],
  ["X-Frame-Options", "SAMEORIGIN"],
  ["Referrer-Policy", "strict-origin-when-cross-origin"],
  ["Permissions-Policy", "geolocation=(), microphone=(), camera=(), payment=()"],
  ["Cross-Origin-Opener-Policy", "same-origin"],
  ["Strict-Transport-Security", "max-age=31536000; includeSubDomains"],
  ["Content-Security-Policy", "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'"],
  ["Cache-Control", "no-store"]
];

async function readJson(request) {
  const text = await request.text();
  if (text.length > 65536) return { error: fail("请求体过大", 413, "BODY_TOO_LARGE") };
  try {
    const body = text ? JSON.parse(text) : {};
    return { body, raw: text };
  } catch {
    return { error: fail("请求体不是合法 JSON", 400, "BAD_JSON") };
  }
}
async function tooMany(env, scope, limit, windowMs) {
  const row = await env.DB.prepare(
    "SELECT COUNT(*) AS n FROM auth_attempts WHERE scope = ?1 AND created_at > ?2"
  ).bind(scope, Date.now() - windowMs).first();
  return Number(row && row.n) >= limit;
}
async function markAttempt(env, scope) {
  await env.DB.prepare("INSERT INTO auth_attempts (scope, created_at) VALUES (?1, ?2)")
    .bind(scope, Date.now()).run();
}
async function sweepAttempts(env) {
  if (Math.random() > 0.08) return;
  await env.DB.prepare("DELETE FROM auth_attempts WHERE created_at < ?1")
    .bind(Date.now() - 24 * 60 * 60 * 1000).run();
}
const HOME_CSP = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://tiantianhuzhu.top https://www.tiantianhuzhu.top; media-src 'self' https://tiantianhuzhu.top https://www.tiantianhuzhu.top; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'";

async function legacyAdmin(head) {
  const upstream = await fetch("https://waimai-web.pages.dev/admin/");
  if (!upstream.ok) return fail("原有后台暂时打不开", 502, "LEGACY");
  return htmlResponse(await upstream.text(), HOME_CSP, head);
}
function htmlResponse(body, csp, head = false, extra) {
  const headers = new Headers({ "Content-Type": "text/html; charset=utf-8" });
  for (const [key, value] of SECURITY) headers.set(key, value);
  if (csp) headers.set("Content-Security-Policy", csp);
  if (extra) for (const [key, value] of extra) headers.set(key, value);
  if (head) headers.set("Content-Length", String(new TextEncoder().encode(body).length));
  return new Response(head ? null : body, { headers });
}
function phoneRequest(request, url) {
  const view = url.searchParams.get("view");
  if (view === "desktop") return false;
  if (view === "mobile") return true;
  const ua = request.headers.get("user-agent") || "";
  if (/iPhone|iPod|iPad|Android|HarmonyOS|OpenHarmony|ArkWeb|HuaweiBrowser|\bMobile\b|\bMobi\b/i.test(ua)) return true;
  return (request.headers.get("sec-ch-ua-mobile") || "").replace(/\s/g, "") === "?1";
}
async function proxyAuth(request, rawBody) {
  const url = new URL(request.url);
  const upstream = await fetch(ORIGIN + url.pathname, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "User-Agent": request.headers.get("user-agent") || ""
    },
    body: rawBody
  });
  const text = await upstream.text();
  const headers = new Headers();
  headers.set("Content-Type", upstream.headers.get("content-type") || "application/json; charset=utf-8");
  headers.set("Cache-Control", "no-store");
  headers.set("X-Content-Type-Options", "nosniff");
  const cookies = typeof upstream.headers.getSetCookie === "function" ? upstream.headers.getSetCookie() : [];
  if (cookies.length) cookies.forEach((cookie) => headers.append("Set-Cookie", cookie));
  else if (upstream.headers.get("set-cookie")) headers.append("Set-Cookie", upstream.headers.get("set-cookie"));
  return new Response(text, { status: upstream.status, headers });
}
async function guardedProxy(request, env, kind) {
  const parsed = await readJson(request);
  if (parsed.error) return parsed.error;
  const body = parsed.body || {};
  const email = normalizeEmail(body.email || body.account || "");
  const ip = clientIp(request);
  const windowMs = 10 * 60 * 1000;
  const ipScope = kind + ":ip:" + ip;
  const mailScope = email ? kind + ":mail:" + email : "";
  try {
    await sweepAttempts(env);
    const local = localAuthEnabled(request, env);
    const ipLimit = kind === "register" ? (local ? 40 : 5) : (local ? 40 : 8);
    if (await tooMany(env, ipScope, ipLimit, kind === "register" ? 60 * 60 * 1000 : windowMs)) {
      return fail("尝试过于频繁，请稍后再试", 429, "RATE_LIMIT");
    }
    if (mailScope && await tooMany(env, mailScope, 8, windowMs)) {
      return fail("尝试过于频繁，请稍后再试", 429, "RATE_LIMIT");
    }
    await markAttempt(env, ipScope);
    if (mailScope) await markAttempt(env, mailScope);
  } catch {
    // 计数表暂时不可用时仍放行登录与注册，避免把整个账号入口锁死。
  }
  if (localAuthEnabled(request, env)) {
    if (kind === "login") return localLogin(env, request, body);
    return localRegister(env, request, body);
  }
  return proxyAuth(request, parsed.raw);
}
function resetCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return [...bytes].map((b) => ALPHABET[b % ALPHABET.length]).join("");
}
async function requestReset(request, env) {
  const parsed = await readJson(request);
  if (parsed.error) return parsed.error;
  const email = normalizeEmail(parsed.body && parsed.body.email);
  const ip = clientIp(request);
  if (!validEmail(email)) return fail("邮箱格式不正确", 400, "BAD_EMAIL");
  if (await tooMany(env, "reset:ip:" + ip, 10, 60 * 60 * 1000) || await tooMany(env, "reset:mail:" + email, 5, 60 * 60 * 1000)) {
    return fail("重置请求过于频繁，请稍后再试", 429, "RATE_LIMIT");
  }
  await markAttempt(env, "reset:ip:" + ip);
  await markAttempt(env, "reset:mail:" + email);
  const user = await env.DB.prepare("SELECT id, status FROM users WHERE email = ?1").bind(email).first();
  await sha256Hex(email + ":orbit-reset");
  if (user && user.status === "active") {
    const token = resetCode();
    const now = Date.now();
    const tokenHash = await sha256Hex(token);
    await env.DB.batch([
      env.DB.prepare("UPDATE password_resets SET used_at = ?1 WHERE email = ?2 AND used_at = 0").bind(now, email),
      env.DB.prepare(
        "INSERT INTO password_resets (id, user_id, email, token_hash, expires_at, used_at, created_at) VALUES (?1, ?2, ?3, ?4, ?5, 0, ?6)"
      ).bind("pr_" + crypto.randomUUID().replace(/-/g, "").slice(0, 12), user.id, email, tokenHash, now + RESET_TTL_MS, now)
    ]);
  }
  return json({ ok: true, accepted: true });
}
async function confirmReset(request, env) {
  const parsed = await readJson(request);
  if (parsed.error) return parsed.error;
  const body = parsed.body || {};
  const email = normalizeEmail(body.email);
  const token = String(body.token || body.code || "").trim().toUpperCase();
  const password = String(body.password || "");
  if (!validEmail(email) || !token) return fail("请填写邮箱和重置码", 400, "MISSING_FIELD");
  if (password.length < 8 || password.length > 128) return fail("新密码长度需为 8-128 位", 400, "BAD_PASSWORD");
  const ip = clientIp(request);
  if (await tooMany(env, "confirm:ip:" + ip, 12, 60 * 60 * 1000) || await tooMany(env, "confirm:mail:" + email, 8, 60 * 60 * 1000)) {
    return fail("尝试过于频繁，请稍后再试", 429, "RATE_LIMIT");
  }
  await markAttempt(env, "confirm:ip:" + ip);
  await markAttempt(env, "confirm:mail:" + email);
  const tokenHash = await sha256Hex(token);
  const row = await env.DB.prepare(
    "SELECT * FROM password_resets WHERE email = ?1 AND used_at = 0 AND expires_at > ?2 ORDER BY created_at DESC LIMIT 1"
  ).bind(email, Date.now()).first();
  if (!row || !safeEqual(row.token_hash, tokenHash)) return fail("重置码不正确或已过期", 400, "BAD_RESET");
  const salt = b64encode(crypto.getRandomValues(new Uint8Array(16)));
  const hash = await pbkdf2Hash(password, salt);
  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare(
      "UPDATE users SET password_hash = ?1, password_salt = ?2, pbkdf2_iterations = ?3, updated_at = ?4 WHERE id = ?5 AND email = ?6"
    ).bind(hash, salt, ITERATIONS, now, row.user_id, email),
    env.DB.prepare("UPDATE sessions SET revoked_at = ?1 WHERE user_id = ?2 AND revoked_at = 0").bind(now, row.user_id),
    env.DB.prepare("UPDATE password_resets SET used_at = ?1 WHERE email = ?2 AND used_at = 0").bind(now, email)
  ]);
  return json({ ok: true, reset: true });
}

export { CoupleRoom } from "./room.js";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const head = request.method === "HEAD";
    if ((request.method === "GET" || head) && path === "/m") {
      return htmlResponse(homeMobile, HOME_CSP, head);
    }
    if ((request.method === "GET" || head) && (path === "/" || path === "/index.html")) {
      const mobile = phoneRequest(request, url);
      return htmlResponse(mobile ? homeMobile : home, HOME_CSP, head, [
        ["Vary", "User-Agent, Sec-CH-UA-Mobile"],
        ["Accept-CH", "Sec-CH-UA-Mobile"]
      ]);
    }
    if ((request.method === "GET" || head) && (path === "/login" || path === "/register" || path === "/login.html" || path === "/register.html")) {
      return htmlResponse(page, undefined, head);
    }
    if ((request.method === "GET" || head) && (path === "/couple" || path === "/couple.html")) {
      return htmlResponse(couplePage, HOME_CSP, head);
    }
    if ((request.method === "GET" || head) && (path === "/profile" || path === "/profile.html")) {
      return htmlResponse(profilePage, HOME_CSP, head);
    }
    if ((request.method === "GET" || head) && path === "/world/pet-atlas.png") {
      return new Response(head ? null : petAtlas, {
        headers: { "Content-Type": "image/png", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
      });
    }
    if ((request.method === "GET" || head) && path.startsWith("/world/assets/")) {
      const assetData = WORLD_ASSETS[path.slice("/world/assets/".length)];
      if (!assetData) return fail("资源不存在", 404, "NOT_FOUND");
      return new Response(head ? null : assetData, {
        headers: { "Content-Type": "image/webp", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
      });
    }
    if ((request.method === "GET" || head) && path === "/world/engine.js") {
      return new Response(head ? null : mapEngineSource, {
        headers: { "Content-Type": "application/javascript; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
      });
    }
    const legacyWorld = path.startsWith("/world/") ? path.slice("/world/".length) : "";
    if ((request.method === "GET" || head) && ["home", "memories", "letters", "garden", "dates", "first", "future"].includes(legacyWorld)) {
      return new Response(null, { status: 302, headers: { Location: "/world", "Cache-Control": "no-store" } });
    }
    if ((request.method === "GET" || head) && (path === "/world" || path === "/world.html")) {
      return htmlResponse(worldPage, HOME_CSP, head);
    }
    if (path === "/api/world/live") return handleLive(request, env);
    if (path === "/api/world/build") return handleBuild(request, env);
    if (path === "/api/world/farm") return handleFarm(request, env);
    if (path === "/api/world/pet") return handlePet(request, env);
    if (path === "/api/world/coop" || path.startsWith("/api/world/coop/")) return handleCoop(request, env, path);
    if (path === "/api/world/life") return handleLife(request, env);
    if (path === "/api/world" || path === "/api/world/map" || path === "/api/world/upgrade") return handleWorld(request, env, path);
    if ((request.method === "GET" || head) && path === "/admin/legacy") {
      return legacyAdmin(head);
    }
    if ((request.method === "GET" || head) && (path === "/admin" || path === "/admin/index.html")) {
      return htmlResponse(adminPage, HOME_CSP, head);
    }
    if (path.startsWith("/api/orbit-admin")) return handleAdmin(request, env, path);
    if (localAuthEnabled(request, env) && path === "/api/auth/me" && request.method === "GET") {
      return localMe(request, env);
    }
    if (localAuthEnabled(request, env) && path === "/api/auth/logout" && request.method === "POST") {
      return localLogout(request, env);
    }
    if (path === "/api/profile") return handleProfile(request, env);
    if (path.startsWith("/api/couple")) return handleCouple(request, env, path);
    if (request.method !== "POST") return fail("不支持的请求", 405, "METHOD");
    try {
      if (path === "/api/auth/login") return await guardedProxy(request, env, "login");
      if (path === "/api/auth/register") return await guardedProxy(request, env, "register");
      if (path === "/api/auth/password/request") return await requestReset(request, env);
      if (path === "/api/auth/password/confirm") return await confirmReset(request, env);
      return fail("接口不存在", 404, "NOT_FOUND");
    } catch (error) {
      return fail("服务暂时不可用，请稍后重试", 500, "SERVER");
    }
  }
};
