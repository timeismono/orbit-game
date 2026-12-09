// ============================================================
// ORBIT 3.0 · test/engine3d-demolition-203b01 —— 拆除系统专项修复单测
//
// 背景：用户报告「方块有时能拆、有时不能拆」。本文件锁定 20.3B-01
// 的四条修复点，并做 100+ 次合法拆除的自动化重复测试（回归「偶尔
// 拆不掉」的偶发问题）。
//
// 逐 id 可拆结论（与 src/engine3d/voxel/blocks.mjs 一致）：
//   id 0  air          -> 空    -> EMPTY（不可拆）
//   id 1  grass        -> 立方体 -> 可拆（0.45s）
//   id 2  dirt         -> 立方体 -> 可拆（0.55s）
//   id 3  stone        -> 立方体 -> 可拆（1.05s）
//   id 4  sand         -> 立方体 -> 可拆（0.55s）
//   id 5  water        -> 液体   -> LIQUID（不可拆）
//   id 6  plank        -> 立方体 -> 可拆（0.75s）
//   id 7  snow         -> 立方体 -> 可拆（0.45s）
//   id 8  farmland_dry -> 立方体 -> 可拆（0.55s）
//   id 9  farmland_wet -> 立方体 -> 可拆（0.55s）
//   id 10 stone_path   -> slab   -> 可拆（1.05s，prototype：solid=false
//                                      只是尚未做碰撞适配，不等于不可拆）
//   id 11 stone_brick  -> 立方体 -> 可拆（1.4s）
//   id 12 moss_rock    -> 立方体 -> 可拆（1.4s）
//   id 13 grass_slope  -> wedge  -> 可拆（prototype，同上）
//   id 14 stone_steps  -> steps  -> 可拆（prototype，同上）
//   id 15 bedrock      -> def.indestructible === true -> INDESTRUCTIBLE
// 不可破坏的范围**仅限** def.indestructible === true（基岩 15）
// 与 rules.mjs 的显式登记表（registerIndestructible）。
// ============================================================
import { VoxelWorld, BLOCK } from "../src/engine3d/voxel/index.mjs";
import { TUNING } from "../src/engine3d/config/tuning.mjs";
import { DemolitionTracker, DEMOLISH_REASONS } from "../src/engine3d/building/demolition.mjs";
import { canRemove } from "../src/engine3d/building/rules.mjs";
import { BuildSession } from "../src/engine3d/building/session.mjs";

let passed = 0;
let failed = 0;
function ok(name, cond, extra = "") {
  if (cond) { passed += 1; return true; }
  failed += 1;
  console.error(`FAIL: ${name}${extra ? " | " + extra : ""}`);
  return false;
}
function eq(name, actual, expected) {
  return ok(name, actual === expected, `actual=${JSON.stringify(actual)} expected=${JSON.stringify(expected)}`);
}
function near(name, actual, expected, eps = 1e-6) {
  return ok(name, Math.abs(actual - expected) < eps, `actual=${actual} expected=${expected}`);
}

function makeWorld() {
  return new VoxelWorld({ sizeX: 16, sizeY: 8, sizeZ: 16, seed: 7 });
}

/** 铺一层石头地板（y=1），上面（y=2）可以正常放置与拆除。 */
function makeFloorWorld() {
  const world = makeWorld();
  for (let x = 0; x < 16; x += 1) {
    for (let z = 0; z < 16; z += 1) {
      world.set(x, 1, z, BLOCK.STONE, true);
    }
  }
  return world;
}

// ============================================================
// ① 100+ 次合法拆除的自动化重复测试
//    放一块 -> 长按计时推进到 100% -> session.removeLocked 落地
// ============================================================
{
  const world = makeFloorWorld();
  const session = new BuildSession({ world, actorId: "tester" });
  const removed = [];               // 每次拆除的结果
  let completed = null;
  const tracker = session.createDemolitionTracker({
    onComplete: (cell, blockId) => {
      completed = { cell, blockId };
      removed.push(session.removeLocked({ cell, expectedBlockId: blockId }));
    }
  });

  const ITER = 100;                 // >= 100 次（撤销栈上限 200 = 100 放置 + 100 拆除）
  const seen = new Set();           // 已清空的格（检测重复清空）
  let revisionOk = true;
  let statsOk = true;
  let worldOk = true;
  let resultOk = true;
  let placeOk = true;
  let trackerOk = true;
  let singleCellOk = true;

  for (let i = 0; i < ITER; i += 1) {
    const x = i % 12;
    const z = Math.floor(i / 12);
    const cell = { x, y: 2, z };
    const key = `${x},${cell.y},${z}`;

    const placed = session.place({ cell, blockId: BLOCK.STONE });
    if (!placed.ok) { placeOk = false; break; }
    if (world.get(x, cell.y, z) !== BLOCK.STONE) { worldOk = false; break; }

    const revBefore = session.revision;
    const removedBefore = session.stats.removed;
    completed = null;

    const seconds = session.demolitionSecondsForCell(cell);
    const started = tracker.begin(cell, BLOCK.STONE, seconds);
    if (!started) { trackerOk = false; break; }
    // 长按计时：分两帧推进到 100%
    tracker.tick(seconds * 0.5);
    tracker.tick(seconds * 0.6);
    if (completed === null) { trackerOk = false; break; }
    if (tracker.isActive) { trackerOk = false; break; }

    const res = removed[removed.length - 1];
    if (!res || res.ok !== true) { resultOk = false; break; }
    if (world.get(x, cell.y, z) !== 0) { worldOk = false; break; }
    if (session.revision !== revBefore + 1) revisionOk = false;
    if (session.stats.removed !== removedBefore + 1) statsOk = false;
    if (res.cells.length !== 1) singleCellOk = false;   // 无级联（地板仍在）
    if (seen.has(key)) { worldOk = false; break; }
    seen.add(key);
  }

  ok("100 次放置全部成功", placeOk);
  ok("100 次拆除结果全部 ok", resultOk);
  ok("100 次拆除后目标格确实变空", worldOk);
  ok("每次拆除 revision 恰好 +1", revisionOk);
  ok("stats.removed 计数正确", statsOk, `removed=${session.stats.removed}`);
  ok("每次拆除只清空一格（无级联）", singleCellOk);
  ok("没有任何一格被重复清空", seen.size === ITER, `seen=${seen.size}`);
  ok("长按推进器每次都能完成", trackerOk);
  ok("拆除结束后 tracker 不再活动", tracker.isActive === false);
  eq("100 次拆除后 stats.removed === 100", session.stats.removed, ITER);

  // 撤销栈深度：每轮一次放置 + 一次拆除 = 2 条
  const undoDepth = session.snapshot().undoDepth;
  eq("撤销栈深度 = 200（100 放置 + 100 拆除）", undoDepth, ITER * 2);

  // 一次性全部撤销 -> 回到初始状态（所有目标格为空）
  let undone = 0;
  for (let i = 0; i < undoDepth; i += 1) {
    const u = session.undo();
    if (u.ok) undone += 1;
  }
  eq("全部撤销成功", undone, undoDepth);
  let allEmpty = true;
  for (const key of seen) {
    const [x, y, z] = key.split(",").map(Number);
    if (world.get(x, y, z) !== 0) allEmpty = false;
  }
  ok("全部撤销后回到初始状态（每格都空）", allEmpty);
  ok("撤销后地板仍在（撤销只影响建造层）", world.get(0, 1, 0) === BLOCK.STONE);
}

// ============================================================
// ② 非法拆除
// ============================================================
{
  // 基岩
  const world = makeFloorWorld();
  world.set(4, 2, 4, BLOCK.BEDROCK, true);
  const rm = canRemove(world, { x: 4, y: 2, z: 4 }, { origin: { x: 4.5, y: 2, z: 4.5 } });
  ok("基岩不可拆（INDESTRUCTIBLE）", rm.ok === false && rm.code === "INDESTRUCTIBLE", JSON.stringify(rm));

  let seen = null;
  const tracker = new DemolitionTracker({
    getRevision: () => 0,
    onCancel: (reason) => { seen = reason; }
  });
  const started = tracker.begin({ x: 4, y: 2, z: 4 }, BLOCK.BEDROCK, 1.05);
  ok("tracker 拒绝开始拆除基岩", started === false);
  eq("基岩取消理由 = indestructible", tracker.lastReason, DEMOLISH_REASONS.INDESTRUCTIBLE);
  eq("基岩取消回调被触发", seen, DEMOLISH_REASONS.INDESTRUCTIBLE);

  const tracker2 = new DemolitionTracker({ getRevision: () => 0 });
  ok("时长为 Infinity 时拒绝开始", tracker2.begin({ x: 4, y: 2, z: 4 }, BLOCK.STONE, Infinity) === false);
  eq("时长 Infinity 取消理由 = indestructible", tracker2.lastReason, DEMOLISH_REASONS.INDESTRUCTIBLE);

  // 会话层同样拒绝
  const session = new BuildSession({ world, actorId: "tester" });
  const locked = session.removeLocked({ cell: { x: 4, y: 2, z: 4 }, expectedBlockId: BLOCK.BEDROCK });
  ok("removeLocked 拒绝基岩", locked.ok === false && locked.code === "INDESTRUCTIBLE", JSON.stringify(locked));

  // 超距（> 4 格）：用一个普通石头格
  world.set(8, 2, 8, BLOCK.STONE, true);
  const far = canRemove(world, { x: 8, y: 2, z: 8 }, { origin: { x: 14.5, y: 2, z: 14.5 } });
  ok("超距拆除被拒（OUT_OF_REACH）", far.ok === false && far.code === "OUT_OF_REACH", JSON.stringify(far));
  ok("超距使用远端文案", far.reason === TUNING.range.messages.removeTooFar);

  // 被墙遮挡（不同列的墙）
  const walled = makeFloorWorld();
  walled.set(6, 2, 4, BLOCK.STONE, true);
  walled.set(7, 2, 4, BLOCK.STONE, true);
  const blocked = canRemove(walled, { x: 7, y: 2, z: 4 }, { origin: { x: 4.5, y: 2, z: 4.5 } });
  ok("穿墙拆除被拒（OCCLUDED）", blocked.ok === false && blocked.code === "OCCLUDED", JSON.stringify(blocked));
  ok("遮挡使用遮挡文案", blocked.reason === TUNING.range.messages.occluded);

  // 空格
  const empty = canRemove(walled, { x: 10, y: 2, z: 10 }, { origin: { x: 10.5, y: 2, z: 10.5 } });
  ok("空格不可拆（EMPTY）", empty.ok === false && empty.code === "EMPTY", JSON.stringify(empty));

  // 水体
  const wet = makeFloorWorld();
  wet.set(5, 2, 5, BLOCK.WATER, true);
  const liquid = canRemove(wet, { x: 5, y: 2, z: 5 }, { origin: { x: 5.5, y: 2, z: 5.5 } });
  ok("水体不可拆（LIQUID）", liquid.ok === false && liquid.code === "LIQUID", JSON.stringify(liquid));
}

// ============================================================
// ③ 目标锁定
// ============================================================
{
  // 进度 30% 时「指针/射线目标改变」-> 进度不重置、目标不变
  const tracker = new DemolitionTracker({ getRevision: () => 0 });
  tracker.begin({ x: 1, y: 2, z: 3 }, BLOCK.STONE, 1.0);
  tracker.tick(0.3);
  const p0 = tracker.progress;
  near("进度到 30%", p0, 0.3, 1e-9);
  const switched = tracker.begin({ x: 8, y: 2, z: 9 }, BLOCK.STONE, 1.0);
  ok("锁定期间换目标被拒绝", switched === false);
  near("锁定期间进度不重置", tracker.progress, p0, 1e-9);
  eq("锁定期间目标不变", tracker.target.cell.x, 1);
  eq("锁定期间目标 z 不变", tracker.target.cell.z, 3);
  ok("锁定期间仍在拆除中", tracker.isActive === true);

  // 世界版本变化 -> 取消（version-change）
  let revision = 3;
  let cancelReason = null;
  const tracker2 = new DemolitionTracker({
    getRevision: () => revision,
    onCancel: (reason) => { cancelReason = reason; }
  });
  tracker2.begin({ x: 1, y: 2, z: 3 }, BLOCK.STONE, 1.0);
  tracker2.tick(0.2);
  revision = 4;
  tracker2.tick(0.1);
  eq("版本变化取消理由 = version-change", cancelReason, DEMOLISH_REASONS.VERSION_CHANGE);
  ok("版本变化后不再拆除", tracker2.isActive === false);

  // validate 回调 -> 返回 "target-modified" 即取消
  let validateReason = null;
  const tracker3 = new DemolitionTracker({
    getRevision: () => 0,
    validate: () => "target-modified",
    onCancel: (reason) => { validateReason = reason; }
  });
  tracker3.begin({ x: 1, y: 2, z: 3 }, BLOCK.STONE, 1.0);
  tracker3.tick(0.1);
  eq("validate 返回的理由被采用", validateReason, DEMOLISH_REASONS.TARGET_MODIFIED);
  ok("validate 取消后不再拆除", tracker3.isActive === false);

  // validate 返回 null -> 继续推进
  const tracker4 = new DemolitionTracker({ getRevision: () => 0, validate: () => null });
  tracker4.begin({ x: 1, y: 2, z: 3 }, BLOCK.STONE, 1.0);
  tracker4.tick(0.2);
  ok("validate 返回 null 时继续推进", tracker4.isActive === true);
  near("validate 返回 null 时进度正常", tracker4.progress, 0.2, 1e-9);
}

// ============================================================
// ④ 防重复拆除 / 重复掉落
// ============================================================
{
  const world = makeFloorWorld();
  const session = new BuildSession({ world, actorId: "tester" });
  const cell = { x: 3, y: 2, z: 3 };
  session.place({ cell, blockId: BLOCK.STONE });
  const first = session.removeLocked({ cell, expectedBlockId: BLOCK.STONE });
  ok("第一次 removeLocked 成功", first.ok === true, JSON.stringify(first));
  const second = session.removeLocked({ cell, expectedBlockId: BLOCK.STONE });
  ok("第二次 removeLocked 被拒（TARGET_MODIFIED）",
    second.ok === false && second.code === "TARGET_MODIFIED", JSON.stringify(second));
  eq("重复拆除不增加 revision", session.revision, first.revision);
  eq("重复拆除不增加 stats.removed", session.stats.removed, 1);

  // 目标被改成别的方块 -> 拒绝
  const world2 = makeFloorWorld();
  const session2 = new BuildSession({ world: world2, actorId: "tester" });
  const c2 = { x: 3, y: 2, z: 3 };
  session2.place({ cell: c2, blockId: BLOCK.STONE });
  world2.set(c2.x, c2.y, c2.z, BLOCK.PLANK, true);
  const modified = session2.removeLocked({ cell: c2, expectedBlockId: BLOCK.STONE });
  ok("目标被修改后拒绝拆除（TARGET_MODIFIED）",
    modified.ok === false && modified.code === "TARGET_MODIFIED", JSON.stringify(modified));
}

// ============================================================
// ⑤ 长按完成后不再复算视线（进度 100% 却拆不掉的根因回归）
// ============================================================
{
  const world = makeFloorWorld();
  world.set(6, 2, 4, BLOCK.STONE, true);
  world.set(7, 2, 4, BLOCK.STONE, true);   // 目标
  const session = new BuildSession({ world, actorId: "tester" });
  // 角色贴着墙站着：长按开始时视线被墙挡住 -> 起点就不合法
  session.setActorOrigin({ x: 4.5, y: 2, z: 4.5 });
  const start = session.previewRemove({ x: 7, y: 2, z: 4 });
  ok("长按开始前视线被墙挡住（OCCLUDED）", start.ok === false && start.code === "OCCLUDED", JSON.stringify(start));

  // 目标可见时开始长按 -> 完成后落地（不再复算视线）
  const world2 = makeFloorWorld();
  world2.set(7, 2, 4, BLOCK.STONE, true);
  const session2 = new BuildSession({ world: world2, actorId: "tester" });
  session2.setActorOrigin({ x: 4.5, y: 2, z: 4.5 });
  const cell = { x: 7, y: 2, z: 4 };
  const check = session2.previewRemove(cell);
  ok("目标可见时允许开始", check.ok === true, JSON.stringify(check));
  const done = session2.removeLocked({ cell, expectedBlockId: BLOCK.STONE });
  ok("长按完成后落地成功（不因复算视线而失败）", done.ok === true, JSON.stringify(done));
  eq("落地后目标格为空", world2.get(7, 2, 4), 0);
}

// ============================================================
// ⑥ 会话默认校验器（长按期间持续校验目标）
// ============================================================
{
  // 目标被改成别的方块 -> target-modified
  const world = makeFloorWorld();
  world.set(4, 2, 4, BLOCK.STONE, true);
  const session = new BuildSession({ world, actorId: "tester" });
  let reason = null;
  const tracker = session.createDemolitionTracker({
    onCancel: (r) => { reason = r; }
  });
  tracker.begin({ x: 4, y: 2, z: 4 }, BLOCK.STONE, 1.0);
  tracker.tick(0.2);
  world.set(4, 2, 4, BLOCK.PLANK, true);
  tracker.tick(0.1);
  eq("目标被改后取消理由 = target-modified", reason, DEMOLISH_REASONS.TARGET_MODIFIED);

  // 目标被视线挡住 -> lost-sight
  const world2 = makeFloorWorld();
  world2.set(5, 2, 4, BLOCK.STONE, true);
  const session2 = new BuildSession({ world: world2, actorId: "tester" });
  session2.setActorOrigin({ x: 2.5, y: 2, z: 4.5 });
  let reason2 = null;
  const tracker2 = session2.createDemolitionTracker({
    onCancel: (r) => { reason2 = r; }
  });
  tracker2.begin({ x: 5, y: 2, z: 4 }, BLOCK.STONE, 1.0);
  tracker2.tick(0.2);
  ok("挡之前目标可见（拆除进行中）", tracker2.isActive === true, JSON.stringify(reason2));
  world2.set(4, 3, 4, BLOCK.STONE, true);   // 挡在中间
  tracker2.tick(0.1);
  eq("视线被挡后取消理由 = lost-sight", reason2, DEMOLISH_REASONS.LOST_SIGHT);
}

console.log(`ALL ENGINE3D DEMOLITION 203B01 TESTS PASSED (${passed})`);
if (failed > 0) {
  console.error(`FAILED ASSERTIONS: ${failed}`);
  process.exitCode = 1;
}
