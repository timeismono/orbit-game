// ============================================================
// ORBIT 3.0 · test/engine3d-demolition-203b02 —— 拆除系统专项回归
// 覆盖 20.3B-02 的五项要求：
//   1) 命中体一致性：拆除取样时水面永远不是命中面（水面后的方块点得到）
//   2) 会话的工具 / 模式耦合校验（operationState / setTool 合法性）
//   3) 拆除进度可靠性（进度不被外部状态重置 / 目标被改即取消 / 只提交一次）
//   4) 普通方块逐 id 复核（0..15 全表）
//   5) 边界场景：区块交界 / 刚放置 / 地下 / 从下方看向上方
// 纯 Node 运行，不依赖浏览器与 three。直接 node test\engine3d-demolition-203b02.mjs
// ============================================================
import { VoxelWorld, BLOCK } from "../src/engine3d/voxel/index.mjs";
import { TUNING } from "../src/engine3d/config/tuning.mjs";
import {
  PICK_PURPOSE, hitLiquidForPurpose, pickPurposeForTool, pickRayOptions,
  pickCell, canRemove, canPlace, isOccluded
} from "../src/engine3d/building/rules.mjs";
import {
  DemolitionTracker, DEMOLISH_REASONS, removalSecondsForBlock
} from "../src/engine3d/building/demolition.mjs";
import { BuildSession, BUILD_TOOL, isBuildTool } from "../src/engine3d/building/session.mjs";

let passed = 0;
function ok(name, cond, extra) {
  if (cond) { passed += 1; return; }
  throw new Error(`FAIL: ${name}${extra ? ` :: ${extra}` : ""}`);
}
function eq(name, actual, expected) {
  ok(name, actual === expected, `got ${JSON.stringify(actual)} want ${JSON.stringify(expected)}`);
}

function makeWorld(size = 16) {
  return new VoxelWorld({ sizeX: size, sizeY: 8, sizeZ: size, seed: 7 });
}

/** 玩家脚底位置（站在 y=1 的地面上）。 */
function feetAt(x, z) {
  return { x: x + 0.5, y: 1, z: z + 0.5 };
}

// ============================================================
// 1) 命中体一致性：拆除取样时水面不是命中面
// ============================================================
{
  eq("用途 PLACE 常量", PICK_PURPOSE.PLACE, "place");
  eq("用途 REMOVE 常量", PICK_PURPOSE.REMOVE, "remove");

  // 用途 -> 是否把水当命中面
  ok("放置用途下水面是命中面", hitLiquidForPurpose(PICK_PURPOSE.PLACE) === true);
  ok("拆除用途下水面不是命中面", hitLiquidForPurpose(PICK_PURPOSE.REMOVE) === false);
  ok("未知用途按放置处理", hitLiquidForPurpose("whatever") === true);

  // 工具名 -> 用途
  eq("remove 工具对应拆除用途", pickPurposeForTool("remove"), PICK_PURPOSE.REMOVE);
  eq("place 工具对应放置用途", pickPurposeForTool("place"), PICK_PURPOSE.PLACE);
  eq("rotate 工具对应放置用途", pickPurposeForTool("rotate"), PICK_PURPOSE.PLACE);
  eq("未知工具按放置处理", pickPurposeForTool("nope"), PICK_PURPOSE.PLACE);

  // 选项解析
  eq("放置用途默认把水当命中面", pickRayOptions(PICK_PURPOSE.PLACE).hitLiquid, true);
  eq("拆除用途默认不把水当命中面", pickRayOptions(PICK_PURPOSE.REMOVE).hitLiquid, false);
  eq("拆除用途强制不把水当命中面（显式 true 也无效）",
    pickRayOptions(PICK_PURPOSE.REMOVE, { hitLiquid: true }).hitLiquid, false);
  eq("放置用途可显式关闭水体命中",
    pickRayOptions(PICK_PURPOSE.PLACE, { hitLiquid: false }).hitLiquid, false);
  eq("拾取默认距离 60", pickRayOptions().maxDistance, 60);
  ok("拾取忽略集合透传", pickRayOptions(PICK_PURPOSE.PLACE, { ignore: null }).ignore === null);

  // 实际取样：水面 + 水面后的方块（水在上、方块在下）
  const world = makeWorld();
  world.set(5, 2, 5, BLOCK.WATER, true);   // 水面
  world.set(5, 1, 5, BLOCK.STONE, true);   // 水面后的方块
  const down = { x: 0, y: -1, z: 0 };
  const fromAbove = { x: 5.5, y: 4, z: 5.5 };

  const placePick = pickCell(world, fromAbove, down, { purpose: PICK_PURPOSE.PLACE });
  ok("放置取样命中水面", placePick !== null && placePick.blockId === BLOCK.WATER,
    JSON.stringify(placePick));
  eq("水面命中的是水这一格", placePick.y, 2);

  const removePick = pickCell(world, fromAbove, down, { purpose: PICK_PURPOSE.REMOVE });
  ok("拆除取样穿过水面命中后方方块", removePick !== null && removePick.blockId === BLOCK.STONE,
    JSON.stringify(removePick));
  eq("拆除取样命中的是水面后的那一格", removePick.y, 1);

  // 即使显式要求把水当命中面，拆除用途也不采信（水面后的方块必须点得到）
  const forced = pickCell(world, fromAbove, down, {
    purpose: PICK_PURPOSE.REMOVE, hitLiquid: true
  });
  ok("拆除用途忽略显式 hitLiquid=true", forced !== null && forced.blockId === BLOCK.STONE,
    JSON.stringify(forced));

  // 命中面法线（放置目标格要用）
  const solid = makeWorld();
  solid.set(5, 1, 5, BLOCK.STONE, true);
  const topHit = pickCell(solid, { x: 5.5, y: 4, z: 5.5 }, down, { purpose: PICK_PURPOSE.REMOVE });
  ok("命中面法线朝上", topHit.face.x === 0 && topHit.face.y === 1 && topHit.face.z === 0,
    JSON.stringify(topHit && topHit.face));

  // 忽略集合（连续涂抹时刚放下的方块不再挡射线）
  const ig = new Set(["5,1,5"]);
  const igHit = pickCell(solid, { x: 5.5, y: 4, z: 5.5 }, down, {
    purpose: PICK_PURPOSE.REMOVE, ignore: ig
  });
  ok("忽略集合内的方块不再被命中", igHit === null, JSON.stringify(igHit));

  // 什么都没打到 -> null
  const empty = makeWorld();
  ok("空世界拾取返回 null", pickCell(empty, { x: 5.5, y: 4, z: 5.5 }, down,
    { purpose: PICK_PURPOSE.REMOVE }) === null);

  // 规则层：水不可拆，但水面后的方块可拆
  const w2 = makeWorld();
  w2.set(5, 2, 5, BLOCK.WATER, true);
  w2.set(5, 1, 5, BLOCK.STONE, true);
  eq("水体不可拆", canRemove(w2, { x: 5, y: 2, z: 5 }).code, "LIQUID");
  ok("水面后的方块可拆", canRemove(w2, { x: 5, y: 1, z: 5 }).ok === true);
}

// ============================================================
// 2) 会话的工具 / 模式耦合校验
// ============================================================
{
  const world = makeWorld();
  world.set(4, 0, 4, BLOCK.STONE, true);
  world.set(4, 1, 4, BLOCK.BEDROCK, true);
  world.set(5, 1, 4, BLOCK.STONE, true);   // 普通方块占位（放置规则 -> OCCUPIED）
  const session = new BuildSession({ world, actorId: "local" });

  eq("初始工具为放置", session.tool, BUILD_TOOL.PLACE);
  ok("place 是合法工具", isBuildTool("place") === true);
  ok("remove 是合法工具", isBuildTool("remove") === true);
  ok("rotate 是合法工具", isBuildTool("rotate") === true);
  ok("非法工具名不被接受", isBuildTool("dig") === false);
  ok("非字符串工具名不被接受", isBuildTool(123) === false);

  // 连续切换：tool 始终与最后一次一致
  eq("切到 remove", session.setTool(BUILD_TOOL.REMOVE), true);
  eq("tool 变成 remove", session.tool, BUILD_TOOL.REMOVE);
  eq("切到 place", session.setTool(BUILD_TOOL.PLACE), true);
  eq("tool 变成 place", session.tool, BUILD_TOOL.PLACE);
  eq("切到 rotate", session.setTool(BUILD_TOOL.ROTATE), true);
  eq("tool 变成 rotate", session.tool, BUILD_TOOL.ROTATE);

  // 非法工具名：拒绝且不改变现状
  const before = session.operationState();
  eq("非法工具名被拒绝", session.setTool("dig"), false);
  eq("非法工具名不改变 tool", session.operationState().tool, before.tool);
  eq("非法工具名不改变 blockId", session.operationState().blockId, before.blockId);
  eq("非法工具名不改变 rot", session.operationState().rot, before.rot);
  eq("null 工具名被拒绝", session.setTool(null), false);
  eq("undefined 工具名被拒绝", session.setTool(undefined), false);
  eq("空串工具名被拒绝", session.setTool(""), false);
  eq("数字工具名被拒绝", session.setTool(7), false);
  eq("被拒绝后 tool 仍是最后一次合法值", session.tool, BUILD_TOOL.ROTATE);

  // operationState 只读快照
  const state = session.operationState();
  eq("operationState 带 tool", state.tool, BUILD_TOOL.ROTATE);
  ok("operationState 带 blockId", typeof state.blockId === "number");
  ok("operationState 带 rot", typeof state.rot === "number");
  eq("operationState 带 revision", state.revision, session.revision);
  state.tool = "hacked";
  eq("operationState 是副本（改它不影响会话）", session.tool, BUILD_TOOL.ROTATE);

  // previewFor 按当前工具分派规则
  session.setTool(BUILD_TOOL.REMOVE);
  const asRemove = session.previewFor({ x: 4, y: 1, z: 4 });
  eq("remove 工具下 previewFor 用拆除规则", asRemove.code, "INDESTRUCTIBLE");
  session.setTool(BUILD_TOOL.PLACE);
  session.setBlock(BLOCK.STONE);
  const asPlace = session.previewFor({ x: 5, y: 1, z: 4 });
  eq("place 工具下 previewFor 用放置规则", asPlace.code, "OCCUPIED");
}

// ============================================================
// 3) 拆除进度可靠性
// ============================================================
{
  // 3a 进度不被外部状态重置
  const world = makeWorld();
  world.set(4, 0, 4, BLOCK.STONE, true);
  const session = new BuildSession({ world, actorId: "local" });
  session.setActorOrigin(feetAt(4, 4));
  const tracker = session.createDemolitionTracker({});
  ok("可以开始拆除", tracker.begin({ x: 4, y: 0, z: 4 }, BLOCK.STONE, 1.05) === true);
  tracker.tick(0.5);
  const p1 = tracker.progress;
  ok("进度推进", p1 > 0.4 && p1 < 0.6, String(p1));
  // 重复 begin（同一目标）不得重置进度
  eq("同一目标重复 begin 被拒绝", tracker.begin({ x: 4, y: 0, z: 4 }, BLOCK.STONE, 1.05), false);
  ok("重复 begin 后进度保留", Math.abs(tracker.progress - p1) < 1e-9,
    `${tracker.progress} vs ${p1}`);
  // 换目标 begin（锁定模式）也不得重置进度
  eq("换目标 begin 被拒绝", tracker.begin({ x: 6, y: 0, z: 6 }, BLOCK.STONE, 1.05), false);
  ok("换目标后进度保留", Math.abs(tracker.progress - p1) < 1e-9);
  eq("换目标后目标不变", tracker.target.cell.x, 4);
  // 外部世界状态变化（无关格被修改）不影响进度
  world.set(9, 0, 9, BLOCK.STONE, true);
  tracker.tick(0.1);
  ok("无关的外部改动不重置进度", tracker.progress > p1, String(tracker.progress));
  tracker.cancel(DEMOLISH_REASONS.RELEASE);
  ok("取消后无进度", tracker.progress === 0);

  // 3b 目标被改 / 被清空 / 变成基岩 -> target-modified
  const cases = [
    ["目标被换成另一种可拆方块", BLOCK.PLANK, DEMOLISH_REASONS.TARGET_MODIFIED],
    ["目标格被清空", 0, DEMOLISH_REASONS.TARGET_MODIFIED],
    ["目标变成基岩", BLOCK.BEDROCK, DEMOLISH_REASONS.TARGET_MODIFIED]
  ];
  for (const [label, newId, expectReason] of cases) {
    const w = makeWorld();
    w.set(4, 0, 4, BLOCK.STONE, true);
    const s = new BuildSession({ world: w, actorId: "local" });
    s.setActorOrigin(feetAt(4, 4));
    const events = [];
    const t = s.createDemolitionTracker({
      onCancel: (reason) => events.push(reason)
    });
    t.begin({ x: 4, y: 0, z: 4 }, BLOCK.STONE, 1.05);
    t.tick(0.2);
    ok(`${label}：进度已开始`, t.progress > 0);
    w.set(4, 0, 4, newId, true);
    t.tick(0.1);
    ok(`${label}：拆除被取消`, t.isActive === false);
    ok(`${label}：取消理由为 target-modified`, t.lastReason === expectReason,
      `${t.lastReason} / ${JSON.stringify(events)}`);
    ok(`${label}：onCancel 收到理由`,
      events.length === 1 && events[0] === expectReason, JSON.stringify(events));
  }

  // 3c 拆除完成后只能提交一次（防重复拆除 / 重复掉落）
  {
    const w = makeWorld();
    w.set(4, 0, 4, BLOCK.STONE, true);
    const s = new BuildSession({ world: w, actorId: "local" });
    s.setActorOrigin(feetAt(4, 4));
    const t = s.createDemolitionTracker({});
    t.begin({ x: 4, y: 0, z: 4 }, BLOCK.STONE, 1.05);
    t.tick(1.2);
    ok("进度走完后拆除结束", t.isActive === false);
    ok("完成后 lastReason 为 completed", t.lastReason === DEMOLISH_REASONS.COMPLETED);
    const revBefore = s.revision;
    const statsBefore = s.stats.removed;
    const first = s.removeLocked({ cell: { x: 4, y: 0, z: 4 }, expectedBlockId: BLOCK.STONE });
    ok("第一次提交成功", first.ok === true, JSON.stringify(first));
    ok("目标格已清空", w.get(4, 0, 4) === 0);
    const revAfter = s.revision;
    const statsAfter = s.stats.removed;
    const second = s.removeLocked({ cell: { x: 4, y: 0, z: 4 }, expectedBlockId: BLOCK.STONE });
    ok("第二次提交被拒", second.ok === false);
    eq("第二次提交返回明确 code", second.code, "TARGET_MODIFIED");
    ok("第二次提交标记 alreadyRemoved", second.alreadyRemoved === true, JSON.stringify(second));
    eq("第二次提交没有改动世界", w.get(4, 0, 4), 0);
    eq("第二次提交没有推进 revision", s.revision, revAfter);
    eq("第二次提交没有重复计数掉落", s.stats.removed, statsAfter);
    ok("revision 确实推进过一次", revAfter === revBefore + 1);
    ok("stats.removed 恰好 +1", statsAfter === statsBefore + 1);
  }

  // 3d retarget 才允许切换目标（并触发 target-change）
  {
    const w = makeWorld();
    w.set(4, 0, 4, BLOCK.STONE, true);
    w.set(6, 0, 6, BLOCK.STONE, true);
    const s = new BuildSession({ world: w, actorId: "local" });
    s.setActorOrigin(feetAt(4, 4));
    const events = [];
    const t = s.createDemolitionTracker({ onCancel: (r) => events.push(r) });
    t.begin({ x: 4, y: 0, z: 4 }, BLOCK.STONE, 1.05);
    t.tick(0.3);
    const before = t.progress;
    ok("retarget 成功切换目标", t.retarget({ x: 6, y: 0, z: 6 }, BLOCK.STONE, 1.05) === true);
    eq("retarget 触发 target-change", events[0], DEMOLISH_REASONS.TARGET_CHANGE);
    eq("retarget 后目标是新目标", t.target.cell.x, 6);
    ok("retarget 后进度从头开始", t.progress === 0);
    ok("retarget 前确实有进度", before > 0);
  }
}

// ============================================================
// 4) 普通方块逐 id 复核（0..15）
// 结论：
//   1 grass / 2 dirt / 3 stone / 4 sand / 6 plank / 7 snow /
//   8 farmland_dry / 9 farmland_wet / 11 stone_brick / 12 moss_rock
//       -> 实心方块，可拆
//   10 stone_path / 13 grass_slope / 14 stone_steps
//       -> 原型形态（solid=false 仅因未做碰撞适配），仍应可拆
//   5 water -> LIQUID（不可拆）；0 air -> EMPTY（不可拆）
//   15 bedrock -> INDESTRUCTIBLE（不可拆）
// ============================================================
{
  const removable = [
    BLOCK.GRASS, BLOCK.DIRT, BLOCK.STONE, BLOCK.SAND, BLOCK.PLANK,
    BLOCK.SNOW, BLOCK.FARMLAND_DRY, BLOCK.FARMLAND_WET,
    BLOCK.STONE_BRICK, BLOCK.MOSS_ROCK,
    BLOCK.STONE_PATH, BLOCK.GRASS_SLOPE, BLOCK.STEPS ?? BLOCK.STONE_STEPS
  ];
  for (const id of removable) {
    const w = makeWorld();
    w.set(4, 1, 4, id, true);
    const r = canRemove(w, { x: 4, y: 1, z: 4 }, { origin: feetAt(4, 4) });
    ok(`方块 ${id} 在合法距离与视线下可拆`, r.ok === true, JSON.stringify(r));
    ok(`方块 ${id} 有有限拆除耗时`, Number.isFinite(removalSecondsForBlock(id)));
  }
  const w = makeWorld();
  w.set(4, 1, 4, BLOCK.WATER, true);
  eq("id 5 水域不可拆", canRemove(w, { x: 4, y: 1, z: 4 }).code, "LIQUID");
  eq("id 0 空气不可拆", canRemove(w, { x: 5, y: 1, z: 4 }).code, "EMPTY");
  w.set(6, 1, 4, BLOCK.BEDROCK, true);
  const bd = canRemove(w, { x: 6, y: 1, z: 4 });
  eq("id 15 基岩不可拆", bd.code, "INDESTRUCTIBLE");
  ok("基岩拆除耗时为 Infinity", removalSecondsForBlock(BLOCK.BEDROCK) === Infinity);
  ok("基岩不可建造", canPlace(w, { x: 7, y: 1, z: 4 }, BLOCK.BEDROCK).code === "BLOCK_NOT_BUILDABLE");
}

// ============================================================
// 5) 边界场景：区块交界 / 刚放置 / 地下 / 从下方看向上方
// ============================================================
{
  // 5a 区块交界（CHUNK_SIZE = 16：x=15 与 x=16 分属两个区块）
  {
    const world = makeWorld(32);
    world.set(15, 0, 8, BLOCK.STONE, true);   // 支撑层（避免级联把上层带走）
    world.set(16, 0, 8, BLOCK.STONE, true);
    world.set(15, 1, 8, BLOCK.STONE, true);
    world.set(16, 1, 8, BLOCK.STONE, true);
    const session = new BuildSession({ world, actorId: "local" });
    session.setActorOrigin({ x: 15.5, y: 1, z: 8.5 });
    const a = session.remove({ cell: { x: 15, y: 1, z: 8 } });
    ok("区块交界前一格可拆", a.ok === true, JSON.stringify(a));
    ok("前一格命中区块 0", a.chunks.some((k) => k.startsWith("0,")), JSON.stringify(a.chunks));
    ok("交界前一格被清空", world.get(15, 1, 8) === 0);
    ok("交界后一格未被级联误伤", world.get(16, 1, 8) !== 0);
    const b = session.remove({ cell: { x: 16, y: 1, z: 8 } });
    ok("区块交界后一格可拆", b.ok === true, JSON.stringify(b));
    ok("后一格命中区块 1", b.chunks.some((k) => k.startsWith("1,")), JSON.stringify(b.chunks));
    ok("两格都被清空", world.get(15, 1, 8) === 0 && world.get(16, 1, 8) === 0);
  }

  // 5b 刚放置的方块（同一 tick 放置后立刻拆）
  {
    const world = makeWorld();
    world.set(4, 0, 4, BLOCK.STONE, true);
    const session = new BuildSession({ world, actorId: "local" });
    session.setActorOrigin(feetAt(4, 4));
    const placed = session.place({ cell: { x: 4, y: 1, z: 4 }, blockId: BLOCK.PLANK });
    ok("刚放置成功", placed.ok === true, JSON.stringify(placed));
    const removed = session.remove({ cell: { x: 4, y: 1, z: 4 } });
    ok("刚放置的方块立刻可拆", removed.ok === true, JSON.stringify(removed));
    ok("刚放置的方块已被清空", world.get(4, 1, 4) === 0);
    // 走完整长按链路：begin -> tick -> removeLocked
    const world2 = makeWorld();
    world2.set(4, 0, 4, BLOCK.STONE, true);
    const s2 = new BuildSession({ world: world2, actorId: "local" });
    s2.setActorOrigin(feetAt(4, 4));
    const t2 = s2.createDemolitionTracker({});
    t2.begin({ x: 4, y: 1, z: 4 }, BLOCK.PLANK, s2.demolitionSecondsForCell({ x: 4, y: 1, z: 4 }));
    t2.tick(0.8);
    const lock = s2.removeLocked({ cell: { x: 4, y: 1, z: 4 }, expectedBlockId: BLOCK.PLANK });
    ok("长按链路里目标不存在时拒绝落地", lock.ok === false, JSON.stringify(lock));
  }

  // 5c 地下：完全被包裹的方块看不见（视线被挡），
  //     但竖井 / 隧道里能看见的方块可以拆。
  {
    const world = makeWorld(16);
    for (let x = 0; x < 8; x += 1) {
      for (let y = 0; y < 6; y += 1) {
        for (let z = 0; z < 8; z += 1) world.set(x, y, z, BLOCK.STONE, true);
      }
    }
    // 玩家挖出的竖井（脚底 y=1，眼高 y=2.55）
    world.set(2, 1, 2, 0, true);
    world.set(2, 2, 2, 0, true);
    world.set(2, 3, 2, 0, true);
    // 竖井顶部的方块：从下往上看可见
    world.set(2, 4, 2, BLOCK.PLANK, true);
    // 完全埋住的目标（四周全是石头）
    world.set(4, 1, 3, BLOCK.PLANK, true);

    const feet = { x: 2.5, y: 1, z: 2.5 };
    const buried = canRemove(world, { x: 4, y: 1, z: 3 }, {
      origin: feet, requireLineOfSight: true
    });
    eq("完全埋住的目标被判定为遮挡", buried.code, "OCCLUDED");
    ok("完全埋住的目标判为被遮挡", isOccluded(world, feet, { x: 4, y: 1, z: 3 }) === true);

    // 竖井正上方的方块：从下方看向上方，可见可拆
    const up = canRemove(world, { x: 2, y: 4, z: 2 }, {
      origin: feet, requireLineOfSight: true
    });
    ok("竖井里从下往上看可见", up.ok === true, JSON.stringify(up));

    // 水平隧道：玩家站在洞口，目标在隧道尽头的墙上
    for (let x = 2; x <= 4; x += 1) {
      world.set(x, 1, 4, 0, true);
      world.set(x, 2, 4, 0, true);
    }
    world.set(5, 2, 4, BLOCK.PLANK, true);
    const tunnelFeet = { x: 2.5, y: 1, z: 4.5 };
    const tunnel = canRemove(world, { x: 5, y: 2, z: 4 }, {
      origin: tunnelFeet, requireLineOfSight: true
    });
    ok("隧道尽头的方块可拆（视线通畅）", tunnel.ok === true, JSON.stringify(tunnel));
  }

  // 5d 从下方看向上方的方块（视线自下而上，斜向上）
  {
    const world = makeWorld();
    world.set(4, 0, 4, BLOCK.STONE, true);   // 玩家脚下的地面
    world.set(5, 3, 4, BLOCK.STONE, true);   // 斜上方的目标
    world.set(6, 3, 4, BLOCK.STONE, true);   // 目标旁边的依附块
    const feet = { x: 4.5, y: 1, z: 4.5 };
    ok("斜上方的方块不判遮挡", isOccluded(world, feet, { x: 5, y: 3, z: 4 }) === false);
    const up = canRemove(world, { x: 5, y: 3, z: 4 }, { origin: feet, requireLineOfSight: true });
    ok("从下方看向上方的方块可拆", up.ok === true, JSON.stringify(up));
    const dist = canRemove(world, { x: 5, y: 3, z: 4 }, { origin: feet });
    ok("斜上方的方块在拆除距离内", dist.ok === true, JSON.stringify(dist));
  }
}

console.log(`ALL ENGINE3D DEMOLITION 203B02 TESTS PASSED (${passed})`);
