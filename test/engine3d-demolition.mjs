// ============================================================
// ORBIT 3.0 · test/engine3d-demolition —— 拆除进度系统单测
// 覆盖：各材质拆除时长表、进度推进与钳位、取消的 5 种理由、
// 世界版本变化取消、不可破坏方块拒绝开始、一次长按只对应一个
// 目标格、超距取消。纯 Node 运行，不依赖浏览器与 three。
// ============================================================
import { VoxelWorld, BLOCK } from "../src/engine3d/voxel/index.mjs";
import { TUNING, demolitionSecondsFor } from "../src/engine3d/config/tuning.mjs";
import {
  DemolitionTracker, DEMOLISH_REASONS, removalProgress,
  removalSecondsForBlock, isUnbreakableBlock
} from "../src/engine3d/building/demolition.mjs";
import {
  registerIndestructible, unregisterIndestructible, canRemove, cascadeRemoval
} from "../src/engine3d/building/rules.mjs";
import { BuildSession } from "../src/engine3d/building/session.mjs";

let passed = 0;
function ok(name, cond) {
  if (cond) { passed += 1; return; }
  throw new Error(`FAIL: ${name}`);
}
function eq(name, actual, expected) {
  ok(name, actual === expected);
}

function makeWorld() {
  return new VoxelWorld({ sizeX: 16, sizeY: 8, sizeZ: 16, seed: 7 });
}

// ---------- 各材质拆除时长表 ----------
{
  eq("草地拆除耗时 0.45s", removalSecondsForBlock(BLOCK.GRASS), 0.45);
  eq("泥土拆除耗时 0.55s", removalSecondsForBlock(BLOCK.DIRT), 0.55);
  eq("沙子拆除耗时 0.55s", removalSecondsForBlock(BLOCK.SAND), 0.55);
  eq("干耕地拆除耗时 0.55s", removalSecondsForBlock(BLOCK.FARMLAND_DRY), 0.55);
  eq("湿耕地拆除耗时 0.55s", removalSecondsForBlock(BLOCK.FARMLAND_WET), 0.55);
  eq("积雪拆除耗时 0.45s", removalSecondsForBlock(BLOCK.SNOW), 0.45);
  eq("木板拆除耗时 0.75s", removalSecondsForBlock(BLOCK.PLANK), 0.75);
  eq("石头拆除耗时 1.05s", removalSecondsForBlock(BLOCK.STONE), 1.05);
  eq("石板路拆除耗时 1.05s", removalSecondsForBlock(BLOCK.STONE_PATH), 1.05);
  eq("石砖拆除耗时 1.4s", removalSecondsForBlock(BLOCK.STONE_BRICK), 1.4);
  eq("苔藓岩石拆除耗时 1.4s", removalSecondsForBlock(BLOCK.MOSS_ROCK), 1.4);
  eq("未登记方块走兜底值", demolitionSecondsFor("no_such_block"), TUNING.demolition.defaultSeconds);
  eq("基岩不可破坏（Infinity）", demolitionSecondsFor("bedrock"), Infinity);
  ok("普通方块不算不可破坏", isUnbreakableBlock(BLOCK.STONE) === false);
  ok("基岩算不可破坏", isUnbreakableBlock(BLOCK.BEDROCK) === true);
}

// ---------- 进度钳位 ----------
{
  eq("进度起点为 0", removalProgress(0, 1), 0);
  eq("进度线性推进", removalProgress(0.5, 1), 0.5);
  eq("进度上限钳位到 1", removalProgress(9, 1), 1);
  eq("负时间钳位到 0", removalProgress(-3, 1), 0);
  eq("无限耗时进度恒为 0", removalProgress(5, Infinity), 0);
  eq("零耗时视为已完成", removalProgress(0, 0), 1);
}

// ---------- 进度推进与完成 ----------
{
  const events = [];
  const tracker = new DemolitionTracker({
    getRevision: () => 0,
    onComplete: (cell, blockId) => events.push(["complete", cell, blockId]),
    onCancel: (reason, cell) => events.push(["cancel", reason, cell]),
    onProgress: (p) => events.push(["progress", p])
  });
  ok("初始无目标", tracker.isActive === false && tracker.target === null);
  ok("初始进度为 0", tracker.progress === 0);
  const started = tracker.begin({ x: 1, y: 2, z: 3 }, BLOCK.STONE, 1.05);
  ok("可以开始拆除", started === true);
  ok("有目标时 isActive", tracker.isActive === true);
  ok("目标记录正确", tracker.target.cell.x === 1 && tracker.target.blockId === BLOCK.STONE);
  tracker.tick(0.5);
  ok("进度推进到一半附近", tracker.progress > 0.4 && tracker.progress < 0.6);
  tracker.tick(0.6);
  ok("进度完成后停止", tracker.isActive === false);
  ok("完成后进度归零（无目标即无进度）", tracker.progress === 0);
  ok("触发了一次完成回调", events.filter((e) => e[0] === "complete").length === 1);
  ok("完成回调携带目标格与方块", events[events.length - 1][1].x === 1 && events[events.length - 1][2] === BLOCK.STONE);
  ok("完成不触发取消回调", events.filter((e) => e[0] === "cancel").length === 0);
}

// ---------- 取消的五种理由 ----------
{
  const reasons = [
    DEMOLISH_REASONS.RELEASE,
    DEMOLISH_REASONS.TARGET_CHANGE,
    DEMOLISH_REASONS.OUT_OF_RANGE,
    DEMOLISH_REASONS.MODE_EXIT,
    DEMOLISH_REASONS.VERSION_CHANGE
  ];
  for (const reason of reasons) {
    let seen = null;
    const tracker = new DemolitionTracker({
      getRevision: () => 0,
      onCancel: (r) => { seen = r; }
    });
    tracker.begin({ x: 1, y: 2, z: 3 }, BLOCK.STONE, 1.05);
    tracker.cancel(reason);
    ok(`取消理由 ${reason} 被回调`, seen === reason);
    ok(`取消理由 ${reason} 后无目标`, tracker.isActive === false);
    ok(`取消理由 ${reason} 被记录`, tracker.lastReason === reason);
  }
}

// ---------- 目标锁定（20.3B-01）：换目标不改变已锁定的目标 ----------
{
  const seen = [];
  const tracker = new DemolitionTracker({
    getRevision: () => 0,
    onCancel: (reason) => seen.push(reason)
  });
  tracker.begin({ x: 1, y: 2, z: 3 }, BLOCK.STONE, 1.05);
  tracker.tick(0.3);
  const progressBefore = tracker.progress;
  // 射线重算得到新目标 -> 不得改变锁定目标，也不得重置进度
  const switched = tracker.begin({ x: 2, y: 2, z: 3 }, BLOCK.STONE, 1.05);
  ok("锁定模式下换目标被拒绝", switched === false);
  ok("锁定模式下换目标不触发取消", seen.length === 0);
  ok("锁定模式下目标保持不变", tracker.target.cell.x === 1);
  ok("锁定模式下进度不重置", Math.abs(tracker.progress - progressBefore) < 1e-9);
  // 同格重复 begin 也不得重置进度
  const again = tracker.begin({ x: 1, y: 2, z: 3 }, BLOCK.STONE, 1.05);
  ok("同格重复 begin 被拒绝", again === false);
  ok("同格重复 begin 进度不重置", Math.abs(tracker.progress - progressBefore) < 1e-9);
  ok("locked 快照含 cell/blockId/revision", tracker.locked
    && tracker.locked.cell.x === 1 && tracker.locked.blockId === BLOCK.STONE
    && Number.isFinite(tracker.locked.revision));
}

// ---------- 显式 retarget 才切目标（取消理由 target-change） ----------
{
  const seen = [];
  const tracker = new DemolitionTracker({
    getRevision: () => 0,
    onCancel: (reason) => seen.push(reason)
  });
  tracker.begin({ x: 1, y: 2, z: 3 }, BLOCK.STONE, 1.05);
  const switched = tracker.retarget({ x: 2, y: 2, z: 3 }, BLOCK.STONE, 1.05);
  ok("retarget 先取消旧的", seen.length === 1 && seen[0] === DEMOLISH_REASONS.TARGET_CHANGE);
  ok("retarget 后目标是新格", tracker.target.cell.x === 2);
  ok("retarget 返回 true", switched === true);
}

// ---------- lockTarget=false 时保留旧行为（换目标即取消） ----------
{
  const seen = [];
  const tracker = new DemolitionTracker({
    getRevision: () => 0,
    lockTarget: false,
    onCancel: (reason) => seen.push(reason)
  });
  tracker.begin({ x: 1, y: 2, z: 3 }, BLOCK.STONE, 1.05);
  tracker.begin({ x: 2, y: 2, z: 3 }, BLOCK.STONE, 1.05);
  ok("lockTarget=false 换目标先取消旧的", seen.length === 1 && seen[0] === DEMOLISH_REASONS.TARGET_CHANGE);
  ok("lockTarget=false 换目标后目标是新格", tracker.target.cell.x === 2);
}

// ---------- 外部 validate 回调取消（20.3B-01） ----------
{
  let seen = null;
  const tracker = new DemolitionTracker({
    getRevision: () => 0,
    validate: (locked) => (locked.cell.x === 2 ? "target-modified" : null),
    onCancel: (reason) => { seen = reason; }
  });
  tracker.begin({ x: 2, y: 2, z: 3 }, BLOCK.STONE, 1.05);
  tracker.tick(0.1);
  ok("validate 返回理由即取消", seen === DEMOLISH_REASONS.TARGET_MODIFIED);
  ok("validate 取消后不再拆除", tracker.isActive === false);
}
{
  let seen = null;
  let calls = 0;
  const tracker = new DemolitionTracker({
    getRevision: () => 0,
    validate: () => { calls += 1; return null; },
    onCancel: (reason) => { seen = reason; }
  });
  tracker.begin({ x: 1, y: 2, z: 3 }, BLOCK.STONE, 1.05);
  tracker.tick(0.1);
  tracker.tick(0.1);
  ok("validate 返回 null 继续推进", tracker.isActive === true && seen === null);
  ok("validate 每帧被调用", calls >= 2);
}

// ---------- 世界版本变化 -> 立即取消 ----------
{
  let revision = 7;
  let seen = null;
  const tracker = new DemolitionTracker({
    getRevision: () => revision,
    onCancel: (reason) => { seen = reason; }
  });
  tracker.begin({ x: 1, y: 2, z: 3 }, BLOCK.STONE, 1.05);
  revision = 8;
  tracker.tick(0.1);
  ok("版本变化触发取消", seen === DEMOLISH_REASONS.VERSION_CHANGE);
  ok("版本变化后不再拆除", tracker.isActive === false);
}

// ---------- 超距取消 ----------
{
  const world = makeWorld();
  world.set(3, 1, 3, BLOCK.STONE, true);
  let seen = null;
  const tracker = new DemolitionTracker({
    getRevision: () => 0,
    getActorPosition: () => ({ x: 12.5, y: 1, z: 12.5 }),
    onCancel: (reason) => { seen = reason; }
  });
  const started = tracker.begin({ x: 3, y: 1, z: 3 }, BLOCK.STONE, 1.05);
  ok("超距时无法开始拆除", started === false);
  ok("超距给出 out-of-range 理由", seen === DEMOLISH_REASONS.OUT_OF_RANGE);
}

// ---------- 移动出范围 -> 拆除中取消 ----------
{
  let pos = { x: 3.5, y: 1, z: 3.5 };
  let seen = null;
  const tracker = new DemolitionTracker({
    getRevision: () => 0,
    getActorPosition: () => pos,
    onCancel: (reason) => { seen = reason; }
  });
  tracker.begin({ x: 3, y: 1, z: 3 }, BLOCK.STONE, 1.05);
  pos = { x: 20.5, y: 1, z: 3.5 };
  tracker.tick(0.1);
  ok("走出范围后取消拆除", seen === DEMOLISH_REASONS.OUT_OF_RANGE);
  ok("走出范围后不再拆除", tracker.isActive === false);
}

// ---------- 不可破坏方块：拒绝开始 ----------
{
  let seen = null;
  const tracker = new DemolitionTracker({
    getRevision: () => 0,
    onCancel: (reason) => { seen = reason; }
  });
  const started = tracker.begin({ x: 1, y: 0, z: 1 }, BLOCK.BEDROCK, Infinity);
  ok("无限耗时不可开始拆除", started === false);
  ok("不可破坏给出明确理由", seen === DEMOLISH_REASONS.INDESTRUCTIBLE);
  ok("不可破坏不会留下目标", tracker.isActive === false);

  // def.indestructible === true（防御式识别）
  registerIndestructible(BLOCK.STONE);
  try {
    const seen2 = [];
    const t2 = new DemolitionTracker({
      getRevision: () => 0,
      onCancel: (reason) => seen2.push(reason)
    });
    ok("被标记不可破坏的方块拒绝开始", t2.begin({ x: 1, y: 1, z: 1 }, BLOCK.STONE, 1.05) === false);
    ok("被标记不可破坏的方块给出理由", seen2[0] === DEMOLISH_REASONS.INDESTRUCTIBLE);
    const world = makeWorld();
    world.set(1, 1, 1, BLOCK.STONE, true);
    const rm = canRemove(world, { x: 1, y: 1, z: 1 });
    ok("不可破坏方块不可拆", rm.ok === false && rm.code === "INDESTRUCTIBLE");
    const chain = cascadeRemoval(world, { x: 1, y: 1, z: 1 });
    ok("不可破坏方块不参与级联", chain.length === 0);
  } finally {
    unregisterIndestructible(BLOCK.STONE);
  }
}

// ---------- 一次长按只对应一个目标格 ----------
{
  let completed = 0;
  let completedCell = null;
  const tracker = new DemolitionTracker({
    getRevision: () => 0,
    onComplete: (cell) => { completed += 1; completedCell = cell; }
  });
  tracker.begin({ x: 1, y: 2, z: 3 }, BLOCK.STONE, 0.5);
  const again = tracker.begin({ x: 1, y: 2, z: 3 }, BLOCK.STONE, 0.5);
  ok("同目标重复 begin 被忽略", again === false);
  ok("同目标重复 begin 不重置进度", tracker.elapsed === 0);
  tracker.tick(0.6);
  ok("只完成一个目标", completed === 1);
  ok("完成的是最初的目标格", completedCell.x === 1 && completedCell.y === 2 && completedCell.z === 3);
  ok("完成后不再自动拆除下一格", tracker.isActive === false);
  // 完成后再松手取消：无目标也不抛错
  tracker.cancel(DEMOLISH_REASONS.RELEASE);
  ok("完成后松手取消是安全的", tracker.isActive === false);
}

// ---------- 与规则层联动：不可破坏方块不进入拆除流程 ----------
{
  const world = makeWorld();
  world.set(1, 1, 1, BLOCK.STONE, true);
  world.set(1, 2, 1, BLOCK.PLANK, true);
  const chain = cascadeRemoval(world, { x: 1, y: 1, z: 1 });
  ok("正常方块级联会带上悬空方块", chain.length === 2);
}

// ---------- 20.3B-02：拆除完成只提交一次（防重复拆除 / 重复掉落） ----------
{
  const world = makeWorld();
  world.set(1, 1, 1, BLOCK.STONE, true);
  const session = new BuildSession({ world, actorId: "local" });
  session.setActorOrigin({ x: 1.5, y: 1, z: 1.5 });
  const first = session.removeLocked({ cell: { x: 1, y: 1, z: 1 }, expectedBlockId: BLOCK.STONE });
  ok("removeLocked 第一次提交成功", first.ok === true);
  ok("目标格已清空", world.get(1, 1, 1) === 0);
  const rev = session.revision;
  const removed = session.stats.removed;
  const second = session.removeLocked({ cell: { x: 1, y: 1, z: 1 }, expectedBlockId: BLOCK.STONE });
  ok("removeLocked 第二次提交被拒", second.ok === false);
  ok("第二次提交返回明确 code", second.code === "TARGET_MODIFIED");
  ok("第二次提交没有改动世界", world.get(1, 1, 1) === 0);
  ok("第二次提交没有推进 revision", session.revision === rev);
  ok("第二次提交没有重复计数掉落", session.stats.removed === removed);
}

// ---------- 20.3B-02：目标被换成另一种可拆方块 -> 立即取消 ----------
{
  const world = makeWorld();
  world.set(2, 1, 2, BLOCK.STONE, true);
  const session = new BuildSession({ world, actorId: "local" });
  session.setActorOrigin({ x: 2.5, y: 1, z: 2.5 });
  const reasons = [];
  const tracker = session.createDemolitionTracker({ onCancel: (r) => reasons.push(r) });
  tracker.begin({ x: 2, y: 1, z: 2 }, BLOCK.STONE, 1.05);
  tracker.tick(0.3);
  ok("进度已开始", tracker.progress > 0);
  world.set(2, 1, 2, BLOCK.PLANK, true);   // 目标被换成另一种可拆方块
  tracker.tick(0.1);
  ok("目标被改后拆除被取消", tracker.isActive === false);
  ok("取消理由为 target-modified", tracker.lastReason === "target-modified");
  ok("onCancel 收到 target-modified",
    reasons.length === 1 && reasons[0] === "target-modified");
}

console.log(`ALL ENGINE3D DEMOLITION TESTS PASSED (${passed})`);
