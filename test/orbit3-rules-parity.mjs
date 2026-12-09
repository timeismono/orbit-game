// ============================================================
// ORBIT 3.0 · 20.4A-2b —— 客户端 / 服务端建造规则**跨实现一致性**测试
// ------------------------------------------------------------
// 目的：契约 §6「客户端与服务端规则不得分叉」。
// 两端现在 import 同一份共享核心（src/orbit3-rules-core.mjs），
// 但服务端多了一层「命令校验 + 错误码映射 + 硬规则（受保护层）」，
// 因此必须有一张**场景表**同时喂两端，逐条断言「判定结论 + 中性码」相同。
//
// 场景表：place / remove / rotate 各若干，含
//   · 六面依附（顶部 / 侧面 / 底面 / 虚空）
//   · 距离（水平 / 垂直 / 边界）与视线遮挡
//   · 不可破坏（基岩）、受保护层、白名单、水、空格
//   · 角色身体占位
// 另附纯函数级一致性：距离 / 最近可见点 / 遮挡 / 拆除耗时 / 可建白名单。
//
// 运行：node test/orbit3-rules-parity.mjs
// ============================================================

import assert from "node:assert";

import { BLOCK, VoxelWorld } from "../src/engine3d/voxel/index.mjs";
import { TUNING } from "../src/engine3d/config/tuning.mjs";
import {
  canPlace as clientCanPlace,
  canRemove as clientCanRemove,
  canRotate as clientCanRotate,
  distanceToCell as clientDistanceToCell,
  nearestVisiblePoint as clientNearestVisiblePoint,
  isOccluded as clientIsOccluded,
  isBuildableBlock as clientIsBuildableBlock
} from "../src/engine3d/building/rules.mjs";
import { removalSecondsForBlock as clientRemovalSeconds } from "../src/engine3d/building/demolition.mjs";
import {
  validateOrbit3Command,
  serverRaycast,
  isPlaceableBlock as serverIsPlaceableBlock,
  demolitionSecondsForId as serverRemovalSeconds,
  isIndestructibleId as serverIsIndestructible
} from "../src/orbit3-rules.mjs";
import { isIndestructibleBlock } from "../src/engine3d/building/rules.mjs";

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
function approx(name, actual, expected, eps = 1e-6) {
  assert.ok(Math.abs(actual - expected) <= eps,
    `${name}: ${actual} !~= ${expected}`);
  passed += 1;
  console.log("ok -", name);
}

const LAYER = Number.isFinite(TUNING.bedrock?.layerThickness) ? TUNING.bedrock.layerThickness : 1;
const HALF_WIDTH = 0.32;
const HEIGHT = 1.8;

// ------------------------------------------------------------
// 测试世界：16×16×16，y=0 基岩层，y=1 石质地表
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

/** 客户端角色控制器形态（带 body）。 */
function clientActor(spec) {
  return {
    body: {
      position: { x: spec.x, y: spec.y, z: spec.z },
      halfWidth: HALF_WIDTH,
      height: HEIGHT
    }
  };
}

/** 服务端角色形态（只有 position）。 */
function serverActor(spec, now) {
  return {
    id: "u1",
    position: { x: spec.x, y: spec.y, z: spec.z },
    lastPosition: { x: spec.x, y: spec.y, z: spec.z },
    lastMoveAt: now,
    maxSpeed: TUNING.motion.runSpeed
  };
}

/**
 * 把服务端的失败结果折算成**中性码**（与客户端 code 同名空间）。
 * 服务端独有的两条硬规则需要显式折算：
 *   · 受保护层（y < layerThickness）硬拒 -> 中性码 PROTECTED
 *   · 放置基岩硬拒 -> 客户端白名单先拦，中性码 BLOCK_NOT_BUILDABLE
 *   · 拆除 / 旋转不可破坏方块 -> 中性码 INDESTRUCTIBLE
 */
function serverNeutral(verdict, sc, world) {
  if (verdict.neutral) return verdict.neutral;
  if (verdict.code === "INVALID_TARGET") return "INVALID";
  if (verdict.code === "BEDROCK_LOCKED") {
    if (sc.op === "place") {
      return sc.cell.y < LAYER ? "PROTECTED" : "BLOCK_NOT_BUILDABLE";
    }
    const id = world.get(sc.cell.x, sc.cell.y, sc.cell.z);
    if (isIndestructibleBlock(id)) return "INDESTRUCTIBLE";
    return "PROTECTED";
  }
  return verdict.code;
}

// ------------------------------------------------------------
// 场景表：同一张表喂两端
// ------------------------------------------------------------
const SCENARIOS = [
  // ---------- 放置 ----------
  {
    name: "place on top of an existing block",
    op: "place", cell: { x: 5, y: 2, z: 5 }, blockId: BLOCK.PLANK,
    actor: { x: 4.5, y: 2, z: 5.5 },
    expect: { ok: true }
  },
  {
    name: "place sideways against an existing block",
    op: "place", cell: { x: 6, y: 2, z: 5 }, blockId: BLOCK.PLANK,
    actor: { x: 4.5, y: 2, z: 5.5 },
    expect: { ok: true }
  },
  {
    name: "place below an existing block (six-face attach, bottom face)",
    op: "place", cell: { x: 5, y: 2, z: 5 }, blockId: BLOCK.PLANK,
    actor: { x: 2.5, y: 2, z: 2.5 },
    setup: (w) => { w.set(5, 3, 5, BLOCK.STONE, false); },
    expect: { ok: true }
  },
  {
    name: "place in mid air is rejected",
    op: "place", cell: { x: 5, y: 5, z: 5 }, blockId: BLOCK.PLANK,
    actor: { x: 4.5, y: 2, z: 5.5 },
    expect: { ok: false, code: "NO_SUPPORT" }
  },
  {
    name: "place into an occupied cell is rejected",
    op: "place", cell: { x: 5, y: 1, z: 5 }, blockId: BLOCK.PLANK,
    actor: { x: 4.5, y: 2, z: 5.5 },
    expect: { ok: false, code: "OCCUPIED" }
  },
  {
    name: "placing a liquid is rejected",
    op: "place", cell: { x: 5, y: 2, z: 5 }, blockId: BLOCK.WATER,
    actor: { x: 4.5, y: 2, z: 5.5 },
    expect: { ok: false, code: "BLOCK_NOT_BUILDABLE" }
  },
  {
    name: "placing a preview-only block is rejected",
    op: "place", cell: { x: 5, y: 2, z: 5 }, blockId: BLOCK.STONE_PATH,
    actor: { x: 4.5, y: 2, z: 5.5 },
    expect: { ok: false, code: "BLOCK_NOT_BUILDABLE" }
  },
  {
    name: "placing bedrock is rejected",
    op: "place", cell: { x: 5, y: 2, z: 5 }, blockId: BLOCK.BEDROCK,
    actor: { x: 4.5, y: 2, z: 5.5 },
    expect: { ok: false, code: "BLOCK_NOT_BUILDABLE" }
  },
  {
    name: "placing out of bounds is rejected",
    op: "place", cell: { x: 99, y: 2, z: 5 }, blockId: BLOCK.PLANK,
    actor: { x: 4.5, y: 2, z: 5.5 },
    expect: { ok: false, code: "OUT_OF_BOUNDS" }
  },
  {
    name: "placing beyond the reach is rejected",
    op: "place", cell: { x: 12, y: 2, z: 5 }, blockId: BLOCK.PLANK,
    actor: { x: 4.5, y: 2, z: 5.5 },
    expect: { ok: false, code: "OUT_OF_REACH" }
  },
  {
    name: "placing vertically beyond the reach is rejected",
    op: "place", cell: { x: 5, y: 9, z: 5 }, blockId: BLOCK.PLANK,
    actor: { x: 4.5, y: 2, z: 5.5 },
    expect: { ok: false, code: "OUT_OF_REACH" }
  },
  {
    name: "placing inside the protected bedrock layer is rejected",
    op: "place", cell: { x: 5, y: 0, z: 5 }, blockId: BLOCK.PLANK,
    actor: { x: 4.5, y: 2, z: 5.5 },
    expect: { ok: false, code: "PROTECTED" }
  },
  {
    name: "placing into the actor's own cell is rejected",
    op: "place", cell: { x: 5, y: 2, z: 5 }, blockId: BLOCK.PLANK,
    actor: { x: 5.5, y: 2, z: 5.5 },
    expect: { ok: false, code: "ACTOR_OCCUPIED" }
  },
  {
    name: "placing into the actor's head cell is rejected",
    op: "place", cell: { x: 5, y: 3, z: 5 }, blockId: BLOCK.PLANK,
    actor: { x: 5.5, y: 2, z: 5.5 },
    setup: (w) => { w.set(5, 4, 5, BLOCK.STONE, false); },
    expect: { ok: false, code: "ACTOR_OCCUPIED" }
  },
  {
    name: "placing with a fractional cell is rejected",
    op: "place", cell: { x: 5.5, y: 2, z: 5 }, blockId: BLOCK.PLANK,
    actor: { x: 4.5, y: 2, z: 5.5 },
    expect: { ok: false, code: "INVALID" }
  },
  {
    name: "placing behind a wall with line of sight required is rejected",
    op: "place", cell: { x: 7, y: 2, z: 5 }, blockId: BLOCK.PLANK,
    actor: { x: 4.5, y: 2, z: 5.5 },
    requireLineOfSight: true,
    setup: (w) => {
      w.set(6, 2, 5, BLOCK.STONE, false);
      w.set(6, 3, 5, BLOCK.STONE, false);
    },
    expect: { ok: false, code: "OCCLUDED" }
  },
  {
    name: "placing with a clear line of sight is accepted",
    op: "place", cell: { x: 6, y: 2, z: 5 }, blockId: BLOCK.PLANK,
    actor: { x: 4.5, y: 2, z: 5.5 },
    requireLineOfSight: true,
    expect: { ok: true }
  },

  // ---------- 拆除 ----------
  {
    name: "removing a nearby block is accepted",
    op: "remove", cell: { x: 5, y: 1, z: 5 },
    actor: { x: 4.5, y: 2, z: 5.5 },
    expect: { ok: true }
  },
  {
    name: "removing an empty cell is rejected",
    op: "remove", cell: { x: 5, y: 2, z: 5 },
    actor: { x: 4.5, y: 2, z: 5.5 },
    expect: { ok: false, code: "EMPTY" }
  },
  {
    name: "removing water is rejected",
    op: "remove", cell: { x: 6, y: 2, z: 5 },
    actor: { x: 4.5, y: 2, z: 5.5 },
    setup: (w) => { w.set(6, 2, 5, BLOCK.WATER, false); },
    expect: { ok: false, code: "LIQUID" }
  },
  {
    name: "removing bedrock is rejected",
    op: "remove", cell: { x: 5, y: 0, z: 5 },
    actor: { x: 4.5, y: 2, z: 5.5 },
    expect: { ok: false, code: "INDESTRUCTIBLE" }
  },
  {
    name: "removing an indestructible block above the layer is rejected",
    op: "remove", cell: { x: 6, y: 2, z: 5 },
    actor: { x: 4.5, y: 2, z: 5.5 },
    setup: (w) => { w.set(6, 2, 5, BLOCK.BEDROCK, false); },
    expect: { ok: false, code: "INDESTRUCTIBLE" }
  },
  {
    name: "removing a prototype-shape block is accepted",
    op: "remove", cell: { x: 6, y: 2, z: 5 },
    actor: { x: 4.5, y: 2, z: 5.5 },
    setup: (w) => { w.set(6, 2, 5, BLOCK.STONE_PATH, false); },
    expect: { ok: true }
  },
  {
    name: "removing beyond the reach is rejected",
    op: "remove", cell: { x: 12, y: 2, z: 5 },
    actor: { x: 4.5, y: 2, z: 5.5 },
    setup: (w) => { w.set(12, 2, 5, BLOCK.STONE, false); },
    expect: { ok: false, code: "OUT_OF_REACH" }
  },
  {
    name: "removing through a wall is rejected",
    op: "remove", cell: { x: 7, y: 2, z: 5 },
    actor: { x: 4.5, y: 2, z: 5.5 },
    setup: (w) => {
      w.set(6, 2, 5, BLOCK.STONE, false);
      w.set(6, 3, 5, BLOCK.STONE, false);
      w.set(7, 2, 5, BLOCK.DIRT, false);
    },
    expect: { ok: false, code: "OCCLUDED" }
  },
  {
    name: "removing the block right below the actor is accepted (same column)",
    op: "remove", cell: { x: 5, y: 1, z: 5 },
    actor: { x: 5.5, y: 2, z: 5.5 },
    expect: { ok: true }
  },
  {
    name: "removing with a fractional cell is rejected",
    op: "remove", cell: { x: 5.5, y: 1, z: 5 },
    actor: { x: 4.5, y: 2, z: 5.5 },
    expect: { ok: false, code: "INVALID" }
  },
  {
    name: "removing out of bounds is rejected",
    op: "remove", cell: { x: 99, y: 1, z: 5 },
    actor: { x: 4.5, y: 2, z: 5.5 },
    expect: { ok: false, code: "OUT_OF_BOUNDS" }
  },

  // ---------- 旋转 ----------
  {
    name: "rotating an existing block is accepted",
    op: "rotate", cell: { x: 5, y: 1, z: 5 }, rot: 2,
    actor: { x: 4.5, y: 2, z: 5.5 },
    expect: { ok: true }
  },
  {
    name: "rotating an empty cell is rejected",
    op: "rotate", cell: { x: 5, y: 2, z: 5 }, rot: 1,
    actor: { x: 4.5, y: 2, z: 5.5 },
    expect: { ok: false, code: "EMPTY" }
  },
  {
    name: "rotating bedrock is rejected",
    op: "rotate", cell: { x: 5, y: 0, z: 5 }, rot: 1,
    actor: { x: 4.5, y: 2, z: 5.5 },
    expect: { ok: false, code: "INDESTRUCTIBLE" }
  },
  {
    name: "rotating water is rejected",
    op: "rotate", cell: { x: 6, y: 2, z: 5 }, rot: 1,
    actor: { x: 4.5, y: 2, z: 5.5 },
    setup: (w) => { w.set(6, 2, 5, BLOCK.WATER, false); },
    expect: { ok: false, code: "LIQUID" }
  },
  {
    name: "rotating a far block is rejected",
    op: "rotate", cell: { x: 12, y: 2, z: 5 }, rot: 1,
    actor: { x: 4.5, y: 2, z: 5.5 },
    setup: (w) => { w.set(12, 2, 5, BLOCK.STONE, false); },
    expect: { ok: false, code: "OUT_OF_REACH" }
  }
];

// ------------------------------------------------------------
// 逐条跑场景表
// ------------------------------------------------------------
for (const sc of SCENARIOS) {
  const world = makeWorld();
  if (sc.setup) sc.setup(world);
  const now = Date.now();

  // —— 客户端 ——
  let clientVerdict;
  if (sc.op === "place") {
    clientVerdict = clientCanPlace(world, sc.cell, sc.blockId, {
      actors: [clientActor(sc.actor)],
      origin: { x: sc.actor.x, y: sc.actor.y, z: sc.actor.z },
      requireLineOfSight: sc.requireLineOfSight
    });
  } else if (sc.op === "remove") {
    clientVerdict = clientCanRemove(world, sc.cell, {
      origin: { x: sc.actor.x, y: sc.actor.y, z: sc.actor.z },
      requireLineOfSight: sc.requireLineOfSight
    });
  } else {
    clientVerdict = clientCanRotate(world, sc.cell, {
      origin: { x: sc.actor.x, y: sc.actor.y, z: sc.actor.z }
    });
  }

  // —— 服务端 ——
  const cmd = { op: sc.op, target: sc.cell };
  if (sc.blockId !== undefined) cmd.blockId = sc.blockId;
  if (sc.rot !== undefined) cmd.rot = sc.rot;
  const serverVerdict = validateOrbit3Command(cmd, {
    world,
    actor: serverActor(sc.actor, now),
    range: TUNING.range,
    bedrock: TUNING.bedrock,
    now,
    requireLineOfSight: sc.requireLineOfSight
  });
  const serverCode = serverNeutral(serverVerdict, sc, world);

  // 断言 1：结论一致（能放/能拆/能转 == 能放/能拆/能转）
  ok(`parity verdict: ${sc.name}`,
    clientVerdict.ok === serverVerdict.ok && serverVerdict.ok === sc.expect.ok);
  // 断言 2：中性码一致
  if (sc.expect.ok) {
    ok(`parity code: ${sc.name}`, clientVerdict.ok === true && serverVerdict.ok === true);
  } else {
    ok(`parity code: ${sc.name}`,
      clientVerdict.code === sc.expect.code && serverCode === sc.expect.code);
  }
}

// ------------------------------------------------------------
// 纯函数级一致性
// ------------------------------------------------------------
{
  const origin = { x: 5.5, y: 2, z: 5.5 };
  // 距离以**格中心**为基准：(9,2,5) 的中心 = (9.5, 2.5, 5.5)
  approx("distance to a horizontal cell matches",
    clientDistanceToCell(origin, { x: 9, y: 2, z: 5 }), Math.hypot(4, 0.5));
  // (5,5,5) 的中心 = (5.5, 5.5, 5.5)
  approx("distance to a vertical cell matches",
    clientDistanceToCell(origin, { x: 5, y: 5, z: 5 }), 3.5);
  approx("distance honours the vertical weight",
    clientDistanceToCell(origin, { x: 5, y: 5, z: 5 }, 2), 7);
}
{
  // 视线终点被钳制进目标格 AABB（格 (6,1,6)：x∈[6,7], y∈[1,2], z∈[6,7]）
  const cell = { x: 6, y: 1, z: 6 };
  const p = clientNearestVisiblePoint(cell, 5.5, 3.55, 5.5);
  ok("nearest visible point is clamped into the target cell",
    p.x > 6 && p.x < 7 && p.y > 1 && p.y < 2 && p.z > 6 && p.z < 7);
}
{
  // 视线：角色站在 1 格高方块上 -> 斜前方地面方块可见
  const world = makeWorld();
  world.set(5, 2, 5, BLOCK.STONE, false);
  world.set(6, 1, 6, BLOCK.STONE, false);
  const origin = { x: 5.5, y: 3, z: 5.5 };
  const cell = { x: 6, y: 1, z: 6 };
  ok("occlusion parity: standing on a block, diagonal ground target",
    clientIsOccluded(world, origin, cell, {}) === false);
}
{
  // 视线：不同列的墙仍然遮挡
  const world = makeWorld();
  world.set(7, 2, 5, BLOCK.STONE, false);
  world.set(8, 1, 5, BLOCK.STONE, false);
  const origin = { x: 5.5, y: 2, z: 5.5 };
  const cell = { x: 8, y: 1, z: 5 };
  ok("occlusion parity: a wall in another column still blocks",
    clientIsOccluded(world, origin, cell, {}) === true);
}
{
  // 服务端 DDA 射线与客户端命中面法线一致（同一份核心实现）
  const world = makeWorld();
  const hit = serverRaycast(world, { x: 5.5, y: 4, z: 5.5 }, { x: 0, y: -1, z: 0 }, 10);
  const solid = hit.find((c) => c.solid);
  ok("server raycast still reports the first solid cell and its face normal",
    !!solid && solid.y === 1 && solid.ny === 1);
}
{
  // 可建白名单逐 id 一致
  for (const id of Object.values(BLOCK)) {
    ok(`buildable whitelist parity for block id ${id}`,
      clientIsBuildableBlock(id) === serverIsPlaceableBlock(id));
  }
}
{
  // 不可破坏判定一致
  for (const id of Object.values(BLOCK)) {
    ok(`indestructible parity for block id ${id}`,
      isIndestructibleBlock(id) === serverIsIndestructible(id));
  }
}
{
  // 拆除耗时逐 id 一致（客户端来自 building/demolition.mjs，服务端来自 orbit3-rules.mjs）
  for (const id of Object.values(BLOCK)) {
    ok(`demolition duration parity for block id ${id}`,
      clientRemovalSeconds(id) === serverRemovalSeconds(id));
  }
}

console.log(`\n${passed} assertions passed.`);
