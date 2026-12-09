// ORBIT 3.0 第 20.3B 阶段：3D 服务端权威校验测试（Node 直跑）
// 覆盖：
//   A) orbit3-rules.mjs：命令结构、越界、基岩硬拒、距离、遮挡、
//      方块白名单、反伪造、反传送、服务端 DDA 射线
//   B) orbit3-api.mjs：401 / 403 / 409 CONFLICT / 409 REMOVAL_NOT_READY /
//      400 BEDROCK_LOCKED / 400 OUT_OF_REACH / 400 UNTRUSTED /
//      400 TELEPORT / 503 WORLD_STORE_UNAVAILABLE（内存假 D1）
import assert from "node:assert";

import { BLOCK, VoxelWorld } from "../src/engine3d/voxel/index.mjs";
import { TUNING } from "../src/engine3d/config/tuning.mjs";
import {
  ORBIT3_CODES,
  demolitionSecondsForId,
  eyeOrigin,
  isOccluded,
  isPlaceableBlock,
  nearestVisiblePoint,
  orbit3Message,
  serverRaycast,
  validateActorPosition,
  validateOrbit3Command
} from "../src/orbit3-rules.mjs";
import {
  isOccluded as clientIsOccluded,
  nearestVisiblePoint as clientNearestVisiblePoint
} from "../src/engine3d/building/rules.mjs";
import { handleOrbit3Build, handleOrbit3World } from "../src/orbit3-api.mjs";
import { decodeChunkBase64, encodeChunkBase64 } from "../src/orbit3-store.mjs";

let passed = 0;
function ok(name, cond) {
  assert.ok(cond, name);
  passed += 1;
  console.log("ok -", name);
}
function eq(name, a, b) {
  assert.deepStrictEqual(a, b, `${name}: ${JSON.stringify(a)} !== ${JSON.stringify(b)}`);
  passed += 1;
  console.log("ok -", name);
}

// ------------------------------------------------------------
// 测试用世界：16×16×16，y=0 基岩，y=1 石质地表
// ------------------------------------------------------------
function makeWorld() {
  const world = new VoxelWorld({ sizeX: 16, sizeY: 16, sizeZ: 16 });
  for (let z = 0; z < 16; z += 1) {
    for (let x = 0; x < 16; x += 1) {
      world.set(x, 0, z, BLOCK.BEDROCK, false);
      world.set(x, 1, z, BLOCK.STONE, false);
    }
  }
  return world;
}
const ACTOR = { x: 5.5, y: 2, z: 5.5 };
function ctxFor(world, extra = {}) {
  const now = Date.now();
  return {
    world,
    actor: {
      id: "u1",
      position: ACTOR,
      lastPosition: ACTOR,
      lastMoveAt: now,
      maxSpeed: TUNING.motion.runSpeed
    },
    range: TUNING.range,
    bedrock: TUNING.bedrock,
    now,
    ...extra
  };
}

// ------------------------------------------------------------
// A) 规则层
// ------------------------------------------------------------
ok("null command is rejected", validateOrbit3Command(null, ctxFor(makeWorld())).code === "INVALID_COMMAND");
ok("array command is rejected", validateOrbit3Command([], ctxFor(makeWorld())).code === "INVALID_COMMAND");
ok("unknown op is rejected", validateOrbit3Command({ op: "destroy", target: { x: 5, y: 2, z: 5 } }, ctxFor(makeWorld())).code === "UNKNOWN_OP");
ok("missing op is rejected", validateOrbit3Command({ target: { x: 5, y: 2, z: 5 } }, ctxFor(makeWorld())).code === "UNKNOWN_OP");
ok("non integer target is rejected", validateOrbit3Command({ op: "place", target: { x: 5.5, y: 2, z: 5 }, blockId: 6 }, ctxFor(makeWorld())).code === "INVALID_TARGET");
ok("out of bounds target is rejected", validateOrbit3Command({ op: "place", target: { x: 99, y: 2, z: 5 }, blockId: 6 }, ctxFor(makeWorld())).code === "OUT_OF_BOUNDS");
ok("negative y target is rejected", validateOrbit3Command({ op: "place", target: { x: 5, y: -1, z: 5 }, blockId: 6 }, ctxFor(makeWorld())).code === "OUT_OF_BOUNDS");

{
  // 基岩硬拒
  const world = makeWorld();
  const below = validateOrbit3Command({ op: "place", target: { x: 5, y: 0, z: 5 }, blockId: BLOCK.PLANK }, ctxFor(world));
  ok("placing into the bedrock layer is locked", below.code === "BEDROCK_LOCKED");
  const onBedrock = validateOrbit3Command({ op: "remove", target: { x: 5, y: 0, z: 5 } }, ctxFor(world));
  ok("removing bedrock is locked", onBedrock.code === "BEDROCK_LOCKED");
  const placeBedrock = validateOrbit3Command({ op: "place", target: { x: 5, y: 2, z: 5 }, blockId: BLOCK.BEDROCK }, ctxFor(world));
  ok("placing bedrock itself is locked", placeBedrock.code === "BEDROCK_LOCKED");
  const bedrockAnywhere = makeWorld();
  bedrockAnywhere.set(7, 2, 5, BLOCK.BEDROCK, false);
  const removeBedrockCell = validateOrbit3Command({ op: "remove", target: { x: 7, y: 2, z: 5 } }, ctxFor(bedrockAnywhere));
  ok("removing a cell that currently holds bedrock is locked", removeBedrockCell.code === "BEDROCK_LOCKED");
}
{
  // 距离
  const world = makeWorld();
  const far = validateOrbit3Command({ op: "place", target: { x: 12, y: 2, z: 5 }, blockId: BLOCK.PLANK }, ctxFor(world));
  ok("place beyond reach is rejected", far.code === "OUT_OF_REACH");
  const near = validateOrbit3Command({ op: "place", target: { x: 9, y: 2, z: 5 }, blockId: BLOCK.PLANK }, ctxFor(world));
  ok("place within reach is accepted", near.ok === true);
  // 远距离拆除必须先有方块：空格的判定先于距离（与服务端统一顺序一致）
  world.set(12, 2, 5, BLOCK.STONE, false);
  const farRemove = validateOrbit3Command({ op: "remove", target: { x: 12, y: 2, z: 5 } }, ctxFor(world));
  ok("remove beyond reach is rejected", farRemove.code === "OUT_OF_REACH");
}
{
  // 拆除距离判定之前先判「目标格为空」：远且空的格子返回 EMPTY_CELL
  // （与服务端/客户端统一判定顺序一致：空 -> 水 -> 不可破坏 -> 距离 -> 视线）
  const world = makeWorld();
  const farEmpty = validateOrbit3Command({ op: "remove", target: { x: 12, y: 5, z: 5 } }, ctxFor(world));
  ok("removing a far empty cell reports EMPTY_CELL (order: empty before distance)",
    farEmpty.code === "EMPTY_CELL");
  world.set(12, 5, 5, BLOCK.STONE, false);
  const farSolid = validateOrbit3Command({ op: "remove", target: { x: 12, y: 5, z: 5 } }, ctxFor(world));
  ok("removing a far solid cell reports OUT_OF_REACH", farSolid.code === "OUT_OF_REACH");
}
{
  // 遮挡（拆除要求视线通畅）
  const world = makeWorld();
  world.set(7, 2, 5, BLOCK.STONE, false);
  world.set(7, 3, 5, BLOCK.STONE, false);
  world.set(8, 2, 5, BLOCK.DIRT, false);
  const blocked = validateOrbit3Command({ op: "remove", target: { x: 8, y: 2, z: 5 } }, ctxFor(world));
  ok("removal through a wall is rejected", blocked.code === "OCCLUDED");
  world.set(6, 2, 5, BLOCK.DIRT, false);
  const direct = validateOrbit3Command({ op: "remove", target: { x: 6, y: 2, z: 5 } }, ctxFor(world));
  ok("removal with clear line of sight is accepted", direct.ok === true);}
{
  // 反伪造
  const world = makeWorld();
  const forged = validateOrbit3Command({ op: "place", target: { x: 5, y: 2, z: 5 }, blockId: 6, coupleId: "c9" }, ctxFor(world));
  ok("coupleId in payload is rejected", forged.code === "UNTRUSTED");
  const forged2 = validateOrbit3Command({ op: "place", target: { x: 5, y: 2, z: 5 }, blockId: 6, dust: 999 }, ctxFor(world));
  ok("dust in payload is rejected", forged2.code === "UNTRUSTED");
  const forged3 = validateOrbit3Command({ op: "place", target: { x: 5, y: 2, z: 5 }, blockId: 6, items: [] }, ctxFor(world));
  ok("items in payload is rejected", forged3.code === "UNTRUSTED");
}
{
  // 反传送
  const world = makeWorld();
  const ctx = ctxFor(world);
  const far = validateOrbit3Command({
    op: "place", target: { x: 5, y: 2, z: 5 }, blockId: 6, position: { x: 40, y: 2, z: 5 }
  }, ctx);
  ok("impossible movement is rejected as teleport", far.code === "TELEPORT");
  const near = validateOrbit3Command({
    op: "place", target: { x: 6, y: 2, z: 5 }, blockId: 6, position: { x: 5.8, y: 2, z: 5.5 }
  }, ctx);
  ok("plausible movement is accepted", near.ok === true);
  const first = validateActorPosition({ x: 3, y: 2, z: 3 }, { position: null }, { now: Date.now() });
  ok("first reported position has no speed baseline", first.ok === true);
}
{
  // 方块白名单
  const world = makeWorld();
  const water = validateOrbit3Command({ op: "place", target: { x: 5, y: 2, z: 5 }, blockId: BLOCK.WATER }, ctxFor(world));
  ok("placing a liquid is rejected", water.code === "BLOCK_NOT_ALLOWED");
  const preview = validateOrbit3Command({ op: "place", target: { x: 5, y: 2, z: 5 }, blockId: BLOCK.STONE_PATH }, ctxFor(world));
  ok("placing a preview-only block is rejected", preview.code === "BLOCK_NOT_ALLOWED");
  const occupied = validateOrbit3Command({ op: "place", target: { x: 5, y: 1, z: 5 }, blockId: BLOCK.PLANK }, ctxFor(world));
  ok("placing into an occupied cell is rejected", occupied.code === "OCCUPIED");
  const empty = validateOrbit3Command({ op: "remove", target: { x: 5, y: 3, z: 5 } }, ctxFor(world));
  ok("removing an empty cell is rejected", empty.code === "EMPTY_CELL");
}
{
  // ---- P1 新增：六面依附（支撑面）----
  // 服务端此前没有任何支撑判定，客户端可以在空中凭空造块；
  // 现在两端共用同一套「六面任一相邻实体」规则（契约 §6：两端规则不得分叉）。
  const world = makeWorld();
  const floating = validateOrbit3Command({ op: "place", target: { x: 5, y: 5, z: 5 }, blockId: BLOCK.PLANK }, ctxFor(world));
  ok("placing in mid air without any adjacent block is rejected", floating.code === "NO_SUPPORT");
  const onTop = validateOrbit3Command({ op: "place", target: { x: 4, y: 2, z: 5 }, blockId: BLOCK.PLANK }, ctxFor(world));
  ok("placing on top of an existing block is accepted", onTop.ok === true);
  const sideways = validateOrbit3Command({ op: "place", target: { x: 6, y: 2, z: 5 }, blockId: BLOCK.PLANK }, ctxFor(world));
  ok("placing sideways against an existing block is accepted", sideways.ok === true);
  const under = validateOrbit3Command({ op: "place", target: { x: 6, y: 1, z: 5 }, blockId: BLOCK.PLANK }, ctxFor(world));
  ok("placing into an occupied cell is rejected before the support check", under.code === "OCCUPIED");
}
{
  // ---- P1 新增：水不可拆 ----
  const world = makeWorld();
  world.set(4, 2, 5, BLOCK.WATER, false);
  const water = validateOrbit3Command({ op: "remove", target: { x: 4, y: 2, z: 5 } }, ctxFor(world));
  ok("removing water is rejected with LIQUID", water.code === "LIQUID");
}
{
  // ---- P1 新增：角色身体占位 ----
  // 角色脚底 (5.5,2,5.5) -> 身体覆盖 (5,2,5) 与 (5,3,5)
  const world = makeWorld();
  const onActor = validateOrbit3Command({ op: "place", target: { x: 5, y: 2, z: 5 }, blockId: BLOCK.PLANK }, ctxFor(world));
  ok("placing into the actor's own cell is rejected", onActor.code === "ACTOR_OCCUPIED");
  const head = validateOrbit3Command({ op: "place", target: { x: 5, y: 3, z: 5 }, blockId: BLOCK.PLANK }, ctxFor(world));
  ok("placing into the actor's head cell without support is rejected as NO_SUPPORT",
    head.code === "NO_SUPPORT");
  world.set(5, 4, 5, BLOCK.STONE, false);        // 给头顶格补一个依附面
  const head2 = validateOrbit3Command({ op: "place", target: { x: 5, y: 3, z: 5 }, blockId: BLOCK.PLANK }, ctxFor(world));
  ok("placing into the actor's head cell is rejected", head2.code === "ACTOR_OCCUPIED");
}
{
  // ---- P1 新增：rotate ----
  const world = makeWorld();
  world.set(4, 2, 5, BLOCK.PLANK, false);
  const rot = validateOrbit3Command({ op: "rotate", target: { x: 4, y: 2, z: 5 }, rot: 2 }, ctxFor(world));
  ok("rotating an existing block is accepted", rot.ok === true);
  const rotEmpty = validateOrbit3Command({ op: "rotate", target: { x: 6, y: 2, z: 5 }, rot: 1 }, ctxFor(world));
  ok("rotating an empty cell is rejected", rotEmpty.code === "EMPTY_CELL");
  const rotBedrock = validateOrbit3Command({ op: "rotate", target: { x: 5, y: 0, z: 5 }, rot: 1 }, ctxFor(world));
  ok("rotating a cell inside the bedrock layer is locked", rotBedrock.code === "BEDROCK_LOCKED");
  world.set(6, 2, 5, BLOCK.BEDROCK, false);
  const rotIndestructible = validateOrbit3Command({ op: "rotate", target: { x: 6, y: 2, z: 5 }, rot: 1 }, ctxFor(world));
  ok("rotating an indestructible block is locked", rotIndestructible.code === "BEDROCK_LOCKED");
  world.set(12, 2, 5, BLOCK.STONE, false);
  const rotFar = validateOrbit3Command({ op: "rotate", target: { x: 12, y: 2, z: 5 }, rot: 1 }, ctxFor(world));
  ok("rotating a far block is rejected", rotFar.code === "OUT_OF_REACH");
}
{
  // ---- P1 新增：乐观锁（expectedTargetVersion，契约 §3）----
  const world = makeWorld();
  world.set(4, 2, 5, BLOCK.PLANK, false);
  const stale = validateOrbit3Command(
    { op: "remove", target: { x: 4, y: 2, z: 5 }, expectedTargetVersion: 7 },
    ctxFor(world, { currentTargetVersion: 3 })
  );
  ok("a stale expectedTargetVersion is rejected", stale.code === "TARGET_CONFLICT");
  const fresh = validateOrbit3Command(
    { op: "remove", target: { x: 4, y: 2, z: 5 }, expectedTargetVersion: 3 },
    ctxFor(world, { currentTargetVersion: 3 })
  );
  ok("a matching expectedTargetVersion is accepted", fresh.ok === true);
  const noVersion = validateOrbit3Command(
    { op: "remove", target: { x: 4, y: 2, z: 5 } },
    ctxFor(world, { currentTargetVersion: 3 })
  );
  ok("a missing expectedTargetVersion still passes the rule check", noVersion.ok === true);
}
ok("bedrock demolition time is infinite", demolitionSecondsForId(BLOCK.BEDROCK) === Infinity);
ok("stone demolition time comes from TUNING", demolitionSecondsForId(BLOCK.STONE) === TUNING.demolition.seconds.stone);
ok("placeable whitelist excludes bedrock and liquids", isPlaceableBlock(BLOCK.BEDROCK) === false
  && isPlaceableBlock(BLOCK.WATER) === false && isPlaceableBlock(BLOCK.PLANK) === true);

{
  // 服务端 DDA 射线与客户端语义一致（命中第一个实体格并给出面法线）
  const world = makeWorld();
  const hit = serverRaycast(world, { x: 5.5, y: 4, z: 5.5 }, { x: 0, y: -1, z: 0 }, 10);
  const solid = hit.find((c) => c.solid);
  ok("server raycast hits the first solid cell", !!solid && solid.y === 1 && solid.ny === 1);
  ok("occlusion detection agrees with the raycast", isOccluded(world, { x: 5.5, y: 4, z: 5.5 }, { x: 5, y: 1, z: 5 }) === false);
}

// ------------------------------------------------------------
// B) 端点层（内存假 D1）
// ------------------------------------------------------------
function makeFakeEnv(options = {}) {
  const state = {
    worldRow: options.worldRow !== undefined
      ? options.worldRow
      : { id: "dev-test", couple_id: "c1", format: "orbit3d-world/v1", seed: 20261207, revision: 0 },
    entities: new Map(),
    updateChanges: options.updateChanges !== undefined ? options.updateChanges : 1,
    session: options.session !== undefined ? options.session
      : { id: "s1", user_id: "u1", expires_at: Date.now() + 3600000, revoked_at: 0, last_seen_at: Date.now() },
    user: options.user !== undefined ? options.user : { id: "u1", email: "a@b.c", status: "active" },
    member: options.member !== undefined ? options.member : { couple_id: "c1" }
  };
  function exec(sql, args) {
    const s = String(sql).replace(/\s+/g, " ").trim();
    if (/FROM sessions WHERE token_hash/.test(s)) return state.session;
    if (/FROM users WHERE id/.test(s)) return state.user;
    if (/FROM couple_members/.test(s)) return state.member;
    if (/FROM orbit3_worlds WHERE id =/.test(s)) return state.worldRow;
    if (/FROM orbit3_worlds WHERE couple_id/.test(s)) return state.worldRow ? { id: state.worldRow.id } : null;
    if (/FROM orbit3_chunks/.test(s)) return { results: [] };
    if (/FROM orbit3_entities/.test(s)) {
      if (/entity_id = \?2/.test(s)) {
        const row = state.entities.get(`${args[0]}|${args[1]}`);
        return row ? { state_json: row.state_json } : null;
      }
      const results = [];
      for (const [key, row] of state.entities.entries()) {
        if (key.startsWith(`${args[0]}|`)) results.push(row);
      }
      return { results };
    }
    if (/UPDATE orbit3_worlds SET revision/.test(s)) {
      if (state.updateChanges === 0) return { meta: { changes: 0 } };
      state.worldRow = { ...state.worldRow, revision: (state.worldRow.revision || 0) + 1 };
      return { meta: { changes: 1 } };
    }
    if (/INSERT INTO orbit3_entities/.test(s)) {
      // 两种写法：kind 用字面量（'actor' / 'pending_removal'）或占位符
      const literal = /VALUES \(\?1, \?2, '([^']+)'/.exec(s);
      const kind = literal ? literal[1] : args[2];
      const stateJson = literal ? args[2] : args[3];
      state.entities.set(`${args[0]}|${args[1]}`, {
        entity_id: args[1], kind, state_json: stateJson
      });
      return { meta: { changes: 1 } };
    }
    if (/INSERT INTO orbit3_worlds/.test(s)) return { meta: { changes: 1 } };
    if (/INSERT INTO orbit3_chunks/.test(s)) return { meta: { changes: 1 } };
    return { meta: { changes: 0 }, results: [] };
  }
  const db = {
    prepare(sql) {
      return {
        __sql: sql,
        bind(...args) {
          return {
            __sql: sql,
            __args: args,
            first: async () => exec(sql, args),
            all: async () => exec(sql, args),
            run: async () => exec(sql, args)
          };
        },
        first: async () => exec(sql, []),
        all: async () => exec(sql, []),
        run: async () => exec(sql, [])
      };
    },
    async batch(stmts) {
      const out = [];
      for (const st of stmts) out.push(await st.run());
      return out;
    }
  };
  // 共享开发世界命名空间（dev- / local- 前缀）默认关闭：只有 env.ORBIT3_DEV_WORLD === "1"
  // 才放行（服务端 P6 安全收尾）。本文件用的是 dev-test 世界，所以默认打开；
  // options.devWorld === false 可显式测「默认拒绝」分支。
  const env = { DB: db };
  if (options.devWorld !== false) env.ORBIT3_DEV_WORLD = "1";
  return { env, state };
}

function postRequest(body, cookie = "wm_sid=token") {
  return new Request("http://127.0.0.1:8787/api/orbit3/build", {
    method: "POST",
    headers: { "content-type": "application/json", cookie },
    body: JSON.stringify(body)
  });
}
function getRequest(url = "http://127.0.0.1:8787/api/orbit3/world?worldId=dev-test", cookie = "wm_sid=token") {
  return new Request(url, { method: "GET", headers: { cookie } });
}
async function bodyOf(res) {
  try { return await res.json(); } catch { return null; }
}

{
  // 未登录
  const { env } = makeFakeEnv();
  const res = await handleOrbit3Build(postRequest({}, ""), env, { method: "POST" });
  const body = await bodyOf(res);
  ok("missing session returns 401 AUTH", res.status === 401 && body.code === "AUTH");
}
{
  // 已登录但不是情侣成员
  const { env } = makeFakeEnv({ member: null });
  const res = await handleOrbit3Build(postRequest({}), env, { method: "POST" });
  const body = await bodyOf(res);
  ok("non member returns 403 NOT_MEMBER", res.status === 403 && body.code === "NOT_MEMBER");
}
{
  // 正常放置
  const { env, state } = makeFakeEnv();
  const res = await handleOrbit3Build(postRequest({
    worldId: "dev-test",
    revision: 0,
    position: { x: 5.5, y: 5, z: 25.5 },
    commands: [{ op: "place", target: { x: 6, y: 5, z: 25 }, blockId: BLOCK.PLANK }]
  }), env, { method: "POST" });
  const body = await bodyOf(res);
  ok("valid place returns 200 with the new revision", res.status === 200 && body.ok === true && body.revision === 1);
  ok("applied list echoes the command", Array.isArray(body.applied) && body.applied.length === 1
    && body.applied[0].op === "place" && body.applied[0].blockId === BLOCK.PLANK);
  ok("actor position is stored server side", state.entities.has("dev-test|actor:u1"));
}
{
  // 角色身体占位（服务端与客户端同一套规则）
  const { env } = makeFakeEnv();
  const res = await handleOrbit3Build(postRequest({
    worldId: "dev-test",
    revision: 0,
    position: { x: 5.5, y: 5, z: 25.5 },
    commands: [{ op: "place", target: { x: 5, y: 5, z: 25 }, blockId: BLOCK.PLANK }]
  }), env, { method: "POST" });
  const body = await bodyOf(res);
  ok("placing into the actor's own cell returns 400 ACTOR_OCCUPIED",
    res.status === 400 && body.code === "ACTOR_OCCUPIED");
}
{
  // 六面依附：服务端此前可以空中造块
  const { env } = makeFakeEnv();
  const res = await handleOrbit3Build(postRequest({
    worldId: "dev-test",
    revision: 0,
    position: { x: 5.5, y: 5, z: 25.5 },
    commands: [{ op: "place", target: { x: 5, y: 8, z: 27 }, blockId: BLOCK.PLANK }]
  }), env, { method: "POST" });
  const body = await bodyOf(res);
  ok("placing a floating block returns 400 NO_SUPPORT", res.status === 400 && body.code === "NO_SUPPORT");
}
{
  // 基岩锁定
  const { env } = makeFakeEnv();
  const res = await handleOrbit3Build(postRequest({
    worldId: "dev-test",
    revision: 0,
    position: { x: 5.5, y: 5, z: 25.5 },
    commands: [{ op: "place", target: { x: 5, y: 0, z: 25 }, blockId: BLOCK.PLANK }]
  }), env, { method: "POST" });
  const body = await bodyOf(res);
  ok("placing into bedrock returns 400 BEDROCK_LOCKED", res.status === 400 && body.code === "BEDROCK_LOCKED");
}
{
  // 超距
  const { env } = makeFakeEnv();
  const res = await handleOrbit3Build(postRequest({
    worldId: "dev-test",
    revision: 0,
    position: { x: 5.5, y: 5, z: 25.5 },
    commands: [{ op: "place", target: { x: 30, y: 5, z: 30 }, blockId: BLOCK.PLANK }]
  }), env, { method: "POST" });
  const body = await bodyOf(res);
  ok("out of reach placement returns 400 OUT_OF_REACH", res.status === 400 && body.code === "OUT_OF_REACH");
}
{
  // 反伪造
  const { env } = makeFakeEnv();
  const res = await handleOrbit3Build(postRequest({
    worldId: "dev-test",
    revision: 0,
    position: { x: 5.5, y: 5, z: 25.5 },
    commands: [{ op: "place", target: { x: 6, y: 5, z: 25 }, blockId: BLOCK.PLANK, dust: 5 }]
  }), env, { method: "POST" });
  const body = await bodyOf(res);
  ok("forged payload returns 400 UNTRUSTED", res.status === 400 && body.code === "UNTRUSTED");
}
{
  // 反传送（第二次请求位置跳变）
  const { env } = makeFakeEnv();
  await handleOrbit3Build(postRequest({
    worldId: "dev-test",
    revision: 0,
    position: { x: 5.5, y: 5, z: 25.5 },
    commands: [{ op: "place", target: { x: 6, y: 5, z: 25 }, blockId: BLOCK.PLANK }]
  }), env, { method: "POST" });
  const res = await handleOrbit3Build(postRequest({
    worldId: "dev-test",
    revision: 1,
    position: { x: 25.5, y: 5, z: 25.5 },
    commands: [{ op: "place", target: { x: 6, y: 5, z: 25 }, blockId: BLOCK.PLANK }]
  }), env, { method: "POST" });
  const body = await bodyOf(res);
  ok("position jump returns 400 TELEPORT", res.status === 400 && body.code === "TELEPORT");
}
{
  // 乐观锁冲突（20.4A-2 P4：世界级 revision 乐观锁已改为逐格 targetRevision CAS +
  // 逐区块 CAS，worldRevision 退化为单调游标 —— 远处无关改动不再取消当前合法操作）
  const { env } = makeFakeEnv({ updateChanges: 0 });
  const res = await handleOrbit3Build(postRequest({
    worldId: "dev-test",
    revision: 0,
    position: { x: 5.5, y: 5, z: 25.5 },
    commands: [{ op: "place", target: { x: 6, y: 5, z: 25 }, blockId: BLOCK.PLANK }]
  }), env, { method: "POST" });
  const body = await bodyOf(res);
  ok("a stale world revision no longer blocks a legal write (per-cell CAS guards conflicts)",
    res.status === 200 && body.ok === true);
}
{
  // 拆除耗时闸门
  const { env, state } = makeFakeEnv();
  const first = await handleOrbit3Build(postRequest({
    worldId: "dev-test",
    revision: 0,
    position: { x: 5.5, y: 5, z: 25.5 },
    commands: [{ op: "remove", target: { x: 5, y: 4, z: 25 } }]
  }), env, { method: "POST" });
  const firstBody = await bodyOf(first);
  ok("first removal attempt is rejected with REMOVAL_NOT_READY", first.status === 409
    && firstBody.code === "REMOVAL_NOT_READY");
  const pendingKey = [...state.entities.keys()].find((k) => k.includes("removal:"));
  ok("pending removal is persisted", !!pendingKey);
  const rec = state.entities.get(pendingKey);
  const recState = JSON.parse(rec.state_json);
  recState.startedAt = Date.now() - 100000;      // 模拟已拆除够时长
  rec.state_json = JSON.stringify(recState);
  const second = await handleOrbit3Build(postRequest({
    worldId: "dev-test",
    revision: 0,
    position: { x: 5.5, y: 5, z: 25.5 },
    commands: [{ op: "remove", target: { x: 5, y: 4, z: 25 } }]
  }), env, { method: "POST" });
  const secondBody = await bodyOf(second);
  ok("removal is accepted once the duration elapsed", second.status === 200 && secondBody.ok === true);
}
{
  // 存储不可用
  const env = { DB: null };
  const res = await handleOrbit3Build(postRequest({
    worldId: "dev-test", revision: 0,
    position: { x: 5.5, y: 5, z: 25.5 },
    commands: [{ op: "place", target: { x: 6, y: 5, z: 25 }, blockId: BLOCK.PLANK }]
  }), env, { method: "POST" });
  const body = await bodyOf(res);
  ok("missing D1 returns 503 WORLD_STORE_UNAVAILABLE", res.status === 503 && body.code === "WORLD_STORE_UNAVAILABLE");
}
{
  // GET 世界真值
  const { env } = makeFakeEnv();
  const res = await handleOrbit3World(getRequest(), env, { method: "GET" });
  const body = await bodyOf(res);
  ok("world endpoint returns seed, revision and chunks", res.status === 200 && body.ok === true
    && body.world.seed === 20261207 && Array.isArray(body.world.chunks) && body.world.chunks.length > 0);
  const chunk = body.world.chunks[0];
  const bytes = decodeChunkBase64(chunk.data);
  ok("chunk payload decodes to 4096 bytes", bytes.length === 4096);
}
{
  // GET 世界真值：未登录
  const { env } = makeFakeEnv();
  const res = await handleOrbit3World(getRequest("http://127.0.0.1:8787/api/orbit3/world", ""), env, { method: "GET" });
  const body = await bodyOf(res);
  ok("world endpoint requires a session", res.status === 401 && body.code === "AUTH");
}
ok("base64 chunk codec round-trips", (() => {
  const bytes = new Uint8Array(4096);
  for (let i = 0; i < bytes.length; i += 1) bytes[i] = i % 256;
  const back = decodeChunkBase64(encodeChunkBase64(bytes));
  if (back.length !== bytes.length) return false;
  for (let i = 0; i < bytes.length; i += 1) if (back[i] !== bytes[i]) return false;
  return true;
})());

// ------------------------------------------------------------
// C) 跨实现一致性：客户端 building/rules.mjs 与服务端 orbit3-rules.mjs
//    的 isOccluded 必须是同一套算法（同列忽略 + 最近可见点 + 眼高 1.55）
// ------------------------------------------------------------
function occlusionScenarios() {
  const list = [];

  // ① 角色站在 1 格高方块上，目标在斜前方地面方块 -> 可见
  //    （旧实现会先命中脚下支撑块 -> 假阳性遮挡，这就是「有时能拆有时不能拆」）
  {
    const world = new VoxelWorld({ sizeX: 16, sizeY: 16, sizeZ: 16 });
    world.set(5, 1, 5, BLOCK.STONE, false);   // 角色脚下的支撑块
    world.set(6, 1, 6, BLOCK.STONE, false);   // 斜前方的地面目标
    list.push({
      name: "standing on a block, diagonal ground target",
      world, origin: { x: 5.5, y: 2, z: 5.5 }, cell: { x: 6, y: 1, z: 6 }, expect: false
    });
  }
  // ② 目标在不同列、中间有墙 -> 遮挡
  {
    const world = new VoxelWorld({ sizeX: 16, sizeY: 16, sizeZ: 16 });
    world.set(5, 1, 5, BLOCK.STONE, false);   // 脚下支撑
    world.set(7, 2, 5, BLOCK.STONE, false);   // 挡在中间的墙（不同列）
    world.set(8, 1, 5, BLOCK.STONE, false);   // 目标
    list.push({
      name: "wall between actor and target",
      world, origin: { x: 5.5, y: 2, z: 5.5 }, cell: { x: 8, y: 1, z: 5 }, expect: true
    });
  }
  // ③ 目标在脚下正下方（同一列，中间隔着支撑块）-> 可见
  {
    const world = new VoxelWorld({ sizeX: 16, sizeY: 16, sizeZ: 16 });
    world.set(5, 1, 5, BLOCK.STONE, false);   // 脚下的支撑块
    world.set(5, 0, 5, BLOCK.STONE, false);   // 再下面一格（目标）
    list.push({
      name: "target straight below the feet",
      world, origin: { x: 5.5, y: 2, z: 5.5 }, cell: { x: 5, y: 0, z: 5 }, expect: false
    });
  }
  // ④ 目标在同列但不同高度（脚下正下方，无遮挡物）-> 可见
  {
    const world = new VoxelWorld({ sizeX: 16, sizeY: 16, sizeZ: 16 });
    world.set(5, 2, 5, BLOCK.STONE, false);
    world.set(6, 2, 5, BLOCK.STONE, false);
    list.push({
      name: "neighbour block at the same height",
      world, origin: { x: 5.5, y: 3, z: 5.5 }, cell: { x: 6, y: 2, z: 5 }, expect: false
    });
  }
  // ⑤ 超出 maxDistance -> 直接不判遮挡（交给距离规则）
  {
    const world = new VoxelWorld({ sizeX: 16, sizeY: 16, sizeZ: 16 });
    world.set(7, 2, 5, BLOCK.STONE, false);   // 墙
    world.set(8, 1, 5, BLOCK.STONE, false);   // 目标
    list.push({
      name: "beyond maxDistance short-circuits",
      world, origin: { x: 5.5, y: 2, z: 5.5 }, cell: { x: 8, y: 1, z: 5 },
      opts: { maxDistance: 1 }, expect: false
    });
  }
  // ⑥ 显式关闭「忽略同列」-> 两端必须同时把同列支撑块算作遮挡
  //    （角色站在 1 格高的方块上、目标在斜下方；默认忽略同列 -> 可见，
  //      关掉忽略 -> 脚下的支撑块挡住视线 -> 遮挡）
  {
    const world = new VoxelWorld({ sizeX: 16, sizeY: 16, sizeZ: 16 });
    world.set(5, 2, 5, BLOCK.STONE, false);   // 角色脚下的支撑块（同列）
    world.set(6, 1, 5, BLOCK.STONE, false);   // 斜下方的目标
    list.push({
      name: "ignoreColumn disabled (same column counts as blocker)",
      world, origin: { x: 5.5, y: 3, z: 5.5 }, cell: { x: 6, y: 1, z: 5 },
      opts: { ignoreColumn: false }, expect: true
    });
    list.push({
      name: "ignoreColumn enabled (default, support block ignored)",
      world, origin: { x: 5.5, y: 3, z: 5.5 }, cell: { x: 6, y: 1, z: 5 },
      expect: false
    });
  }
  // ⑦ 显式眼高 -> 两端都必须用传入的眼高
  {
    const world = new VoxelWorld({ sizeX: 16, sizeY: 16, sizeZ: 16 });
    world.set(7, 2, 5, BLOCK.STONE, false);   // 墙
    world.set(8, 1, 5, BLOCK.STONE, false);   // 目标
    list.push({
      name: "explicit eye height",
      world, origin: { x: 5.5, y: 2, z: 5.5 }, cell: { x: 8, y: 1, z: 5 },
      opts: { eyeHeight: 3.0 }, expect: true
    });
  }
  return list;
}
for (const sc of occlusionScenarios()) {
  const clientVerdict = clientIsOccluded(sc.world, sc.origin, sc.cell, sc.opts || {});
  const serverVerdict = isOccluded(sc.world, sc.origin, sc.cell, sc.opts || {});
  ok(`occlusion consistency (client == server): ${sc.name}`, clientVerdict === serverVerdict);
  ok(`occlusion expectation: ${sc.name}`, serverVerdict === sc.expect);
}

// —— 眼高起点：服务端 eyeOrigin 必须与客户端内联的 `origin.y + eye` 一致 ——
{
  const eye = Number.isFinite(TUNING.camera?.follow?.targetHeight) ? TUNING.camera.follow.targetHeight : 1.55;
  const origin = { x: 5.5, y: 2, z: 5.5 };
  const p = eyeOrigin(origin);
  ok("eye origin x/z keep the actor position", p.x === origin.x && p.z === origin.z);
  ok("eye origin uses the configured eye height", p.y === origin.y + eye);
  eq("eye origin falls back to 1.55 without tuning", eyeOrigin(origin, { eyeHeight: undefined }).y, origin.y + eye);
  eq("eye origin honours an explicit eye height", eyeOrigin(origin, { eyeHeight: 3 }).y, origin.y + 3);
}

// —— 最近可见点：两端逐值相等（钳制进目标格 AABB 内缩 1e-4） ——
{
  const cell = { x: 6, y: 1, z: 6 };
  const s = nearestVisiblePoint(cell, 5.5, 3.55, 5.5);
  const c = clientNearestVisiblePoint(cell, 5.5, 3.55, 5.5);
  eq("nearest visible point matches the client implementation", s, c);
  ok("nearest visible point lies inside the target cell",
    s.x > cell.x && s.x < cell.x + 1 && s.y > cell.y && s.y < cell.y + 1 && s.z > cell.z && s.z < cell.z + 1);
}

// ------------------------------------------------------------
// D) 错误码文案覆盖：每个 code 都有非空中文 message
// ------------------------------------------------------------
const ALL_CODES = [
  ...Object.values(ORBIT3_CODES),
  "AUTH", "NOT_MEMBER", "CONFLICT", "REMOVAL_NOT_READY",
  "WORLD_NOT_FOUND", "METHOD", "LARGE", "BAD_JSON", "SERVER"
];
for (const code of ALL_CODES) {
  const msg = orbit3Message(code);
  ok(`message exists and is Chinese: ${code}`,
    typeof msg === "string" && msg.trim().length > 0 && msg !== "校验失败"
    && /[\u4e00-\u9fa5]/.test(msg));
}
{
  // 401 / 403 的响应体也必须带 message
  const { env } = makeFakeEnv();
  const noAuth = await handleOrbit3Build(postRequest({ commands: [] }, ""), env, { method: "POST" });
  const naBody = await bodyOf(noAuth);
  ok("401 response carries a message", noAuth.status === 401 && typeof naBody.message === "string"
    && naBody.message.length > 0 && naBody.message === naBody.error);
  const notMemberEnv = makeFakeEnv({ member: null });
  const notMember = await handleOrbit3Build(postRequest({ commands: [] }), notMemberEnv.env, { method: "POST" });
  const nmBody = await bodyOf(notMember);
  ok("403 response carries a message", notMember.status === 403 && nmBody.code === "NOT_MEMBER"
    && typeof nmBody.message === "string" && nmBody.message.length > 0 && nmBody.message === nmBody.error);
}
{
  // 共享开发世界（dev- / local- 前缀）默认拒绝：只有 env.ORBIT3_DEV_WORLD === "1" 才放行
  const { env } = makeFakeEnv({ devWorld: false });
  const res = await handleOrbit3Build(postRequest({
    worldId: "dev-test",
    revision: 0,
    position: { x: 5.5, y: 5, z: 25.5 },
    commands: [{ op: "place", target: { x: 6, y: 5, z: 25 }, blockId: BLOCK.PLANK }]
  }), env, { method: "POST" });
  const body = await bodyOf(res);
  ok("a dev-prefixed world is rejected by default (ORBIT3_DEV_WORLD not set)",
    res.status === 403 && body.code === "NOT_MEMBER"
    && typeof body.message === "string" && body.message.length > 0);
}
{
  // REMOVAL_NOT_READY 必须带 requiredSeconds / elapsedSeconds
  const { env } = makeFakeEnv();
  const res = await handleOrbit3Build(postRequest({
    worldId: "dev-test",
    revision: 0,
    position: { x: 5.5, y: 5, z: 25.5 },
    commands: [{ op: "remove", target: { x: 5, y: 4, z: 25 } }]
  }), env, { method: "POST" });
  const body = await bodyOf(res);
  ok("REMOVAL_NOT_READY carries requiredSeconds", res.status === 409 && body.code === "REMOVAL_NOT_READY"
    && Number.isFinite(body.requiredSeconds) && body.requiredSeconds > 0);
  ok("REMOVAL_NOT_READY carries elapsedSeconds", Number.isFinite(body.elapsedSeconds) && body.elapsedSeconds >= 0);
  ok("REMOVAL_NOT_READY message tells the remaining time",
    typeof body.message === "string" && /还需/.test(body.message));
}

console.log(`\n${passed} assertions passed.`);
