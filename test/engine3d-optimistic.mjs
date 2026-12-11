// ============================================================
// ORBIT 3.0 · 乐观放置+乐观拆除专项测试
// 运行：node test/engine3d-optimistic.mjs
// 覆盖：
//   · 乐观落地即时性（不等响应）/ 确认对账不重复落地
//   · 拒绝条件回滚逐格恢复（对方真值不被覆盖）/ 拆除级联整串恢复
//   · expectedTargetVersion 预测链（同格连放/连拆/放拆混合、
//     中间被拒后后续 rebase 预测修正 / 失效明确处理）
//   · 自有回声 delta 先到不重复应用、revision 游标推进、跳号补齐
//   · 撤销栈语义（待确认不入栈、确认后入栈、待确认期间 undo 不误撤）
//   · 拆除会话提前建立后 complete 不再 REMOVAL_NOT_READY（模拟服务端时钟）
//     + 去重 + 误触 cancel（含在途建立）+ 兜底重试留痕
//   · 限流（429）拒绝回滚 / 冲突拒绝回滚 / 300ms 延迟下即时上屏
//   · 连点叠放 / 异格并行提交 / 同格串行提交
//   · holdMsTouch=120 且拆除耗时不变 / 游客模式不回退
// ============================================================
import { VoxelWorld, BLOCK } from "../src/engine3d/voxel/index.mjs";
import { BuildSession } from "../src/engine3d/building/session.mjs";
import { OptimisticCoordinator, optimisticCellKey } from "../src/engine3d/building/optimistic.mjs";
import { RemoteWorldProvider } from "../src/engine3d/world/remote-provider.mjs";
import { TUNING, demolitionSecondsFor } from "../src/engine3d/config/tuning.mjs";

let passed = 0; let failed = 0; const failures = [];
function ok(name, cond, extra = "") {
  if (cond) { passed += 1; console.log(`ok - ${name}`); }
  else { failed += 1; failures.push(name); console.log(`not ok - ${name} ${extra}`); }
}
function eq(name, a, b) { ok(`${name}（实际 ${JSON.stringify(a)} / 期望 ${JSON.stringify(b)}）`, a === b); }
function section(t) { console.log(`\n# ${t}`); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function makeWorld() {
  const world = new VoxelWorld({ sizeX: 16, sizeY: 10, sizeZ: 16, seed: 7 });
  for (let x = 0; x < 16; x += 1) for (let z = 0; z < 16; z += 1) {
    world.set(x, 0, z, BLOCK.BEDROCK, true);
    world.set(x, 1, z, BLOCK.GRASS, true);
  }
  return world;
}

// ------------------------------------------------------------
// 模拟服务端（权威真值 + CAS 版本 + 拆除时钟 + 可注入延迟/限流）
// ------------------------------------------------------------
function makeMockServer({ latencyMs = 0 } = {}) {
  const state = {
    revision: 10,
    cells: new Map(),       // "x,y,z" -> blockId
    versions: new Map(),    // "x,y,z" -> targetVersion
    ops: [],                // 已接受操作（deltas 补齐用）
    removals: new Map(),    // sessionId -> {cell, earliest, requiredSeconds}
    rateLimited: false,
    starts: 0, cancels: 0, completes: 0, notReady: 0,
    concurrent: 0, maxConcurrent: 0,
    latencyMs
  };
  const key = (c) => `${c.x},${c.y},${c.z}`;
  const removalSeconds = { [BLOCK.GRASS]: 0.45, [BLOCK.PLANK]: 0.75, [BLOCK.STONE]: 1.05, [BLOCK.STONE_BRICK]: 1.4 };
  function reply(status, body) {
    return { ok: status >= 200 && status < 300, status, text: async () => JSON.stringify(body) };
  }
  async function fetchImpl(url, init = {}) {
    state.concurrent += 1;
    state.maxConcurrent = Math.max(state.maxConcurrent, state.concurrent);
    try {
      if (state.latencyMs) await sleep(state.latencyMs);
      const body = init.body ? JSON.parse(init.body) : {};
      if (url.includes("/demolition/start")) {
        state.starts += 1;
        const cell = body.target;
        const blockId = state.cells.get(key(cell)) || 0;
        if (!blockId) return reply(409, { ok: false, code: "EMPTY_CELL", message: "目标格没有可交互的内容" });
        const requiredSeconds = removalSeconds[blockId] ?? 1.05;
        const sessionId = `rm-${state.starts}`;
        const earliest = Date.now() + requiredSeconds * 1000;
        state.removals.set(sessionId, { cell, earliest, requiredSeconds, blockId });
        return reply(200, {
          ok: true, sessionId, blockId, requiredSeconds,
          earliestCompleteAt: earliest, expiresAt: Date.now() + 30000
        });
      }
      if (url.includes("/demolition/complete")) {
        state.completes += 1;
        if (state.rateLimited) return reply(429, { ok: false, code: "RATE_LIMITED", message: "操作太频繁，请稍后再试" });
        const sess = state.removals.get(body.sessionId);
        if (!sess) return reply(409, { ok: false, code: "INVALID_COMMAND", message: "拆除会话不存在" });
        const now = Date.now();
        if (now < sess.earliest) {
          state.notReady += 1;
          return reply(409, {
            ok: false, code: "REMOVAL_NOT_READY", message: "拆除进行中，还没到拆除时间",
            requiredSeconds: sess.requiredSeconds,
            elapsedSeconds: Math.max(0, sess.requiredSeconds - (sess.earliest - now) / 1000)
          });
        }
        const k = key(body.target);
        if (body.expectedTargetVersion !== (state.versions.get(k) || 0)) {
          return reply(409, { ok: false, code: "TARGET_CONFLICT", message: "目标方块已被别人改动，请重新选择" });
        }
        state.removals.delete(body.sessionId);
        state.cells.delete(k);
        state.versions.set(k, (state.versions.get(k) || 0) + 1);
        state.revision += 1;
        state.ops.push({
          operationId: body.operationId, resultingRevision: state.revision,
          cells: [{ ...body.target, blockId: 0 }]
        });
        return reply(200, { ok: true, worldRevision: state.revision, accepted: [{ operationId: body.operationId }] });
      }
      if (url.includes("/demolition/cancel")) {
        state.cancels += 1;
        state.removals.delete(body.sessionId);
        return reply(200, { ok: true });
      }
      if (url.includes("/world/deltas")) {
        const since = Number(new URLSearchParams(url.split("?")[1] || "").get("since") || 0);
        return reply(200, {
          ok: true, worldRevision: state.revision,
          operations: state.ops.filter((o) => o.resultingRevision > since)
        });
      }
      if (url.includes("/build")) {
        if (state.rateLimited) return reply(429, { ok: false, code: "RATE_LIMITED", message: "操作太频繁，请稍后再试" });
        const accepted = [];
        for (const cmd of body.commands || []) {
          const k = key(cmd.target);
          if (cmd.expectedTargetVersion !== (state.versions.get(k) || 0)) {
            return reply(409, { ok: false, code: "TARGET_CONFLICT", message: "目标方块已被别人改动，请重新选择" });
          }
          if (cmd.operationType === "placeBlock" && state.cells.has(k)) {
            return reply(409, { ok: false, code: "OCCUPIED", message: "目标格已被占用" });
          }
          if (cmd.operationType === "placeBlock") state.cells.set(k, cmd.blockId);
          else state.cells.delete(k);
          state.versions.set(k, (state.versions.get(k) || 0) + 1);
          state.revision += 1;
          state.ops.push({
            operationId: cmd.operationId, resultingRevision: state.revision,
            cells: [{ ...cmd.target, blockId: cmd.operationType === "placeBlock" ? cmd.blockId : 0 }]
          });
          accepted.push({ operationId: cmd.operationId });
        }
        return reply(200, { ok: true, worldRevision: state.revision, accepted, applied: accepted });
      }
      return reply(404, { ok: false, code: "WORLD_NOT_FOUND", message: "未知端点" });
    } finally {
      state.concurrent -= 1;
    }
  }
  return { state, fetchImpl, key };
}

/** 引擎同款接线（session+provider+coordinator），供集成断言。 */
function makeHarness({ latencyMs = 0 } = {}) {
  const world = makeWorld();
  const server = makeMockServer({ latencyMs });
  // 服务端真值与本地初始世界对齐（草地层）
  for (let x = 0; x < 16; x += 1) for (let z = 0; z < 16; z += 1) {
    server.state.cells.set(`${x},1,${z}`, BLOCK.GRASS);
  }
  const provider = new RemoteWorldProvider({ fetchImpl: server.fetchImpl, world });
  provider._worldId = "world-opt";
  provider._revision = server.state.revision;
  const session = new BuildSession({ world, actorId: "local" });
  const events = { confirms: [], rejects: [], toasts: [] };
  const coordinator = new OptimisticCoordinator({
    confirmedVersion: (cellKey) => {
      const [x, y, z] = cellKey.split(",").map(Number);
      return provider.confirmedTargetVersion({ x, y, z });
    },
    submit: async (op) => {
      let res;
      if (op.kind === "remove") {
        res = await provider.completeRemoval({
          cell: op.cell, blockId: op.blockId, operationId: op.operationId,
          expectedTargetVersion: op.expectedTargetVersion
        });
      } else {
        const transport = provider.toTransportCommand(op.command, {
          expectedTargetVersion: op.expectedTargetVersion
        });
        res = await provider.submit([transport]);
      }
      if ((!res || !res.ok) && provider.wasEchoConfirmed(op.operationId)) {
        return { ok: true, echoConfirmed: true };
      }
      return res;
    },
    onConfirm: (op) => {
      session.confirmOptimistic(op.operationId);
      provider.confirmOptimistic(op.operationId);
      events.confirms.push(op.operationId);
    },
    onReject: (op, res, laterOps) => {
      events.rejects.push({ op, res, later: laterOps.length });
      for (let i = laterOps.length - 1; i >= 0; i -= 1) {
        session.rollbackOptimistic(laterOps[i].operationId);
      }
      session.rollbackOptimistic(op.operationId);
      provider.rejectOptimistic(op.operationId);
      const rebase = [];
      for (const later of laterOps) {
        const prepared = later.kind === "remove"
          ? session.prepareRemove({
            cell: later.cell, opId: later.operationId,
            revalidate: false, expectedBlockId: later.blockId
          })
          : session.preparePlace({
            cell: later.cell, face: later.face, blockId: later.blockId, opId: later.operationId
          });
        const applied = prepared.ok
          ? session.applyOptimistic(prepared.command, { skipReach: later.kind === "remove" })
          : prepared;
        if (applied.ok) { later.command = prepared.command; rebase.push(later); }
        else provider.rejectOptimistic(later.operationId);
      }
      return { rebase };
    }
  });

  function place(cell, blockId = BLOCK.PLANK) {
    const prepared = session.preparePlace({ cell, blockId });
    if (!prepared.ok) return prepared;
    provider.registerOptimistic(prepared.command.opId);
    const applied = session.applyOptimistic(prepared.command);
    if (!applied.ok) { provider.rejectOptimistic(prepared.command.opId); return applied; }
    const op = {
      operationId: prepared.command.opId, cellKey: optimisticCellKey(cell),
      kind: "place", cell: { ...cell }, blockId, command: prepared.command
    };
    op.outcome = coordinator.enqueue(op);
    return { ok: true, op, applied };
  }
  function remove(cell) {
    const blockId = world.get(cell.x, cell.y, cell.z);
    const prepared = session.prepareRemove({ cell, revalidate: false, expectedBlockId: blockId });
    if (!prepared.ok) return prepared;
    provider.registerOptimistic(prepared.command.opId);
    const applied = session.applyOptimistic(prepared.command, { skipReach: true });
    if (!applied.ok) { provider.rejectOptimistic(prepared.command.opId); return applied; }
    const op = {
      operationId: prepared.command.opId, cellKey: optimisticCellKey(cell),
      kind: "remove", cell: { ...cell }, blockId, command: prepared.command,
      affected: prepared.affected
    };
    op.outcome = coordinator.enqueue(op);
    return { ok: true, op, applied };
  }
  return { world, server, provider, session, coordinator, events, place, remove };
}

// ------------------------------------------------------------
section("调参：holdMsTouch=120，拆除耗时不变");
eq("holdMsTouch", TUNING.demolition.holdMsTouch, 120);
eq("草拆除耗时", demolitionSecondsFor("grass"), 0.45);
eq("木板拆除耗时", demolitionSecondsFor("plank"), 0.75);
eq("石拆除耗时", demolitionSecondsFor("stone"), 1.05);
eq("石砖拆除耗时", demolitionSecondsFor("stone_brick"), 1.4);

// ------------------------------------------------------------
section("乐观放置即时性 + 确认对账不重复（300ms 延迟注入）");
{
  const h = makeHarness({ latencyMs: 300 });
  const cell = { x: 4, y: 2, z: 4 };
  const t0 = performance.now();
  const r = h.place(cell);
  const landedMs = performance.now() - t0;
  ok("点按后同步落地（不等响应）", r.ok && h.world.get(4, 2, 4) === BLOCK.PLANK);
  ok(`落地耗时 ≤1帧量级（${landedMs.toFixed(2)}ms < 16ms）`, landedMs < 16);
  eq("确认前待确认数", h.session.optimisticCount, 1);
  eq("确认前不进撤销栈", h.session.undoStack.length, 0);
  const outcome = await r.op.outcome;
  const confirmMs = performance.now() - t0;
  ok("服务端确认成功", outcome.ok === true);
  ok(`确认耗时≈注入延迟（${confirmMs.toFixed(0)}ms ≥ 280ms）`, confirmMs >= 280);
  eq("确认后不重复落地（仍为木板）", h.world.get(4, 2, 4), BLOCK.PLANK);
  eq("确认后待确认清零", h.session.optimisticCount, 0);
  eq("确认后进撤销栈", h.session.undoStack.length, 1);
  eq("目标版本只 bump 一次", h.provider.confirmedTargetVersion(cell), 1);
  eq("服务端真值一致", h.server.state.cells.get("4,2,4"), BLOCK.PLANK);
  // 撤销已确认操作
  const undone = h.session.undo();
  ok("确认后可撤销", undone.ok && h.world.get(4, 2, 4) === 0);
}

// ------------------------------------------------------------
section("撤销栈语义：待确认期间 undo 不误撤、不崩");
{
  const h = makeHarness({ latencyMs: 120 });
  const r = h.place({ x: 5, y: 2, z: 5 });
  const undone = h.session.undo();
  ok("待确认期间 undo 无可撤销（不误撤乐观落地）",
    undone.ok === false && h.world.get(5, 2, 5) === BLOCK.PLANK);
  const outcome = await r.op.outcome;
  ok("随后确认成功", outcome.ok && h.session.undoStack.length === 1);
}

// ------------------------------------------------------------
section("连点叠放 + 预测链（同格放→拆→放）");
{
  const h = makeHarness({ latencyMs: 60 });
  const a = h.place({ x: 6, y: 2, z: 6 });                    // 放木板
  const b = h.place({ x: 6, y: 3, z: 6 }, BLOCK.STONE);       // 立即叠放（本地已有下层）
  ok("叠放即时落地", h.world.get(6, 2, 6) === BLOCK.PLANK && h.world.get(6, 3, 6) === BLOCK.STONE);
  const [oa, ob] = await Promise.all([a.op.outcome, b.op.outcome]);
  ok("叠放双双确认", oa.ok && ob.ok);

  const h2 = makeHarness({ latencyMs: 40 });
  const cell = { x: 7, y: 2, z: 7 };
  const p1 = h2.place(cell, BLOCK.PLANK);
  const r1 = h2.remove(cell);
  const p2 = h2.place(cell, BLOCK.STONE);
  eq("预测链 p1", p1.op.predictedVersion, 0);
  eq("预测链 r1（已确认0+待确认1）", r1.op.predictedVersion, 1);
  eq("预测链 p2（已确认0+待确认2）", p2.op.predictedVersion, 2);
  ok("本地最终态即时为石", h2.world.get(7, 2, 7) === BLOCK.STONE);
  // remove 需要服务端拆除会话：先 start 并等够草/木板耗时
  // （本段 remove 的 complete 会因无会话被拒 → 验证失效处理，见下段专门测拆除）
  const outcomes = await Promise.all([p1.op.outcome, r1.op.outcome, p2.op.outcome]);
  ok("p1 确认", outcomes[0].ok === true);
  ok("r1 无拆除会话被拒（明确失效）", outcomes[1].ok === false);
  // r1 被拒后 p2 rebase：格子恢复为木板 → p2 放置因占用失效，本地回到木板=服务端真值
  ok("p2 级联失效且本地=服务端真值（木板）",
    outcomes[2].ok === false && h2.world.get(7, 2, 7) === BLOCK.PLANK
    && h2.server.state.cells.get("7,2,7") === BLOCK.PLANK);
  eq("待确认清零", h2.session.optimisticCount, 0);
}

// ------------------------------------------------------------
section("中间被拒后后续 rebase 预测修正（放A被拒→拆失效→放B成立）");
{
  const h = makeHarness({ latencyMs: 30 });
  const cell = { x: 8, y: 2, z: 8 };
  // 服务端该格已被对方改过（版本=1，本地不知）→ 第一个操作必被 CAS 拒
  h.server.state.cells.set("8,2,8", BLOCK.SNOW);
  h.server.state.versions.set("8,2,8", 1);
  const pA = h.place(cell, BLOCK.PLANK);
  const rA = h.remove(cell);
  const pB = h.place(cell, BLOCK.STONE);
  eq("pB 入队预测", pB.op.predictedVersion, 2);
  const [oA, oR, oB] = await Promise.all([pA.op.outcome, rA.op.outcome, pB.op.outcome]);
  ok("pA 被 CAS 拒绝", oA.ok === false && oA.res.code === "TARGET_CONFLICT");
  ok("rA 失效（目标已回滚为空）", oR.ok === false);
  // pB rebase 后本地重新落地，但服务端格子是对方的雪 → 仍被拒并回滚
  ok("pB rebase 后仍被服务端裁决拒绝", oB.ok === false);
  eq("本地最终为空（回滚干净）", h.world.get(8, 2, 8), 0);
  eq("服务端保留对方真值（雪）", h.server.state.cells.get("8,2,8"), BLOCK.SNOW);
  eq("待确认清零", h.session.optimisticCount, 0);
  ok("rebase 计数留痕", h.coordinator.stats.rebased >= 1);
}

// ------------------------------------------------------------
section("冲突回滚条件恢复：对方真值不被覆盖");
{
  const world = makeWorld();
  const session = new BuildSession({ world });
  const cell = { x: 3, y: 2, z: 3 };
  const prepared = session.preparePlace({ cell, blockId: BLOCK.PLANK });
  session.applyOptimistic(prepared.command);
  eq("乐观落地", world.get(3, 2, 3), BLOCK.PLANK);
  world.set(3, 2, 3, BLOCK.SNOW, true); // 对方增量覆盖
  const rolled = session.rollbackOptimistic(prepared.command.opId);
  ok("回滚跳过已被改格（保留对方雪）",
    rolled.ok && rolled.restored.length === 0 && rolled.skipped.length === 1
    && world.get(3, 2, 3) === BLOCK.SNOW);
  const again = session.rollbackOptimistic(prepared.command.opId);
  ok("重复回滚明确失败", again.ok === false && again.code === "NOT_PENDING");
  const confirmLate = session.confirmOptimistic(prepared.command.opId);
  ok("回滚后确认明确失败", confirmLate.ok === false && confirmLate.code === "NOT_PENDING");
}

// ------------------------------------------------------------
section("乐观拆除 + 级联整串恢复");
{
  const world = makeWorld();
  world.set(9, 2, 9, BLOCK.PLANK, true);
  world.set(9, 3, 9, BLOCK.PLANK, true);
  world.set(9, 4, 9, BLOCK.STONE, true);
  const session = new BuildSession({ world });
  const prepared = session.prepareRemove({
    cell: { x: 9, y: 2, z: 9 }, revalidate: false, expectedBlockId: BLOCK.PLANK
  });
  ok("级联清单含上层", prepared.ok && prepared.affected.length >= 3,
    JSON.stringify(prepared.affected));
  session.applyOptimistic(prepared.command, { skipReach: true });
  ok("乐观拆除即时消失（含级联）",
    world.get(9, 2, 9) === 0 && world.get(9, 3, 9) === 0 && world.get(9, 4, 9) === 0);
  const rolled = session.rollbackOptimistic(prepared.command.opId);
  ok("被拒整串恢复逐格一致",
    rolled.ok && world.get(9, 2, 9) === BLOCK.PLANK
    && world.get(9, 3, 9) === BLOCK.PLANK && world.get(9, 4, 9) === BLOCK.STONE);
}

// ------------------------------------------------------------
section("自有回声先到：不重复应用、游标推进、版本不双计");
{
  const h = makeHarness({ latencyMs: 150 });
  const cell = { x: 10, y: 2, z: 10 };
  const r = h.place(cell);
  const revBefore = h.provider.worldRevision;
  // WS 回声先于 HTTP 响应到达（服务端已接受，rev+1）
  const echo = await h.provider.applyWorldDelta({
    worldRevision: revBefore + 1, operationId: r.op.operationId,
    cells: [{ ...cell, blockId: BLOCK.PLANK }]
  });
  ok("回声判 duplicate", echo.ok && echo.status === "duplicate" && echo.echo === true);
  eq("游标推进到回声版本", h.provider.worldRevision, revBefore + 1);
  eq("目标版本未被回声 bump", h.provider.confirmedTargetVersion(cell), 0);
  eq("格子仍为乐观木板", h.world.get(10, 2, 10), BLOCK.PLANK);
  const outcome = await r.op.outcome;
  ok("HTTP 确认随后到达并成功", outcome.ok === true);
  eq("目标版本只 bump 一次", h.provider.confirmedTargetVersion(cell), 1);
  // 确认后再来一次回声
  const echo2 = await h.provider.applyWorldDelta({
    worldRevision: revBefore + 1, operationId: r.op.operationId,
    cells: [{ ...cell, blockId: BLOCK.PLANK }]
  });
  ok("确认后回声仍 duplicate", echo2.status === "duplicate");
  eq("版本仍为 1", h.provider.confirmedTargetVersion(cell), 1);
}

// ------------------------------------------------------------
section("回声跳号（对方增量在前未到）→ 补齐后游标正确");
{
  const h = makeHarness({ latencyMs: 0 });
  const cell = { x: 11, y: 2, z: 11 };
  const r = h.place(cell);
  await r.op.outcome; // 服务端 rev 11，本地游标 11
  // 模拟：对方操作 rev12、我的下一操作 rev13 的回声先到，12 未到
  h.server.state.revision = 13;
  h.server.state.ops.push(
    { operationId: "partner-1", resultingRevision: 12, cells: [{ x: 12, y: 2, z: 12, blockId: BLOCK.SNOW }] },
    { operationId: "mine-2", resultingRevision: 13, cells: [{ x: 11, y: 3, z: 11, blockId: BLOCK.STONE }] }
  );
  h.provider.registerOptimistic("mine-2");
  h.world.set(11, 3, 11, BLOCK.STONE, true); // 乐观落地
  const res = await h.provider.applyWorldDelta({
    worldRevision: 13, operationId: "mine-2",
    cells: [{ x: 11, y: 3, z: 11, blockId: BLOCK.STONE }]
  });
  ok("跳号回声触发补齐并收尾", res.ok === true);
  eq("游标推进到 13", h.provider.worldRevision, 13);
  eq("对方增量已补齐落地", h.world.get(12, 2, 12), BLOCK.SNOW);
  eq("我的乐观格未被重复改动", h.world.get(11, 3, 11), BLOCK.STONE);
  ok("回声确认标记", h.provider.wasEchoConfirmed("mine-2"));
}

// ------------------------------------------------------------
section("限流拒绝回滚（429）");
{
  const h = makeHarness({ latencyMs: 10 });
  h.server.state.rateLimited = true;
  const r = h.place({ x: 13, y: 2, z: 13 });
  eq("乐观先落地", h.world.get(13, 2, 13), BLOCK.PLANK);
  const outcome = await r.op.outcome;
  ok("限流被拒", outcome.ok === false && outcome.res.code === "RATE_LIMITED");
  eq("回滚后格子恢复为空", h.world.get(13, 2, 13), 0);
  eq("待确认清零", h.session.optimisticCount, 0);
  eq("不进撤销栈", h.session.undoStack.length, 0);
}

// ------------------------------------------------------------
section("异格并行 / 同格串行提交");
{
  const h = makeHarness({ latencyMs: 80 });
  const a = h.place({ x: 2, y: 2, z: 12 });
  const b = h.place({ x: 3, y: 2, z: 12 });
  const c = h.place({ x: 4, y: 2, z: 12 });
  ok("三格即时全部落地",
    h.world.get(2, 2, 12) === BLOCK.PLANK
    && h.world.get(3, 2, 12) === BLOCK.PLANK
    && h.world.get(4, 2, 12) === BLOCK.PLANK);
  await Promise.all([a.op.outcome, b.op.outcome, c.op.outcome]);
  ok(`异格并行提交（服务端最大并发 ${h.server.state.maxConcurrent} ≥ 2）`,
    h.server.state.maxConcurrent >= 2);
}

// ------------------------------------------------------------
section("拆除会话提前建立：complete 不再 NOT_READY（模拟服务端时钟）");
{
  const h = makeHarness({ latencyMs: 0 });
  const cell = { x: 14, y: 1, z: 14 }; // 草 0.45s
  const t0 = Date.now();
  const started = await h.provider.startRemoval({ cell, blockId: BLOCK.GRASS });
  ok("pointerdown 提前建立会话", started.ok === true);
  const again = await h.provider.startRemoval({ cell, blockId: BLOCK.GRASS });
  ok("长按到期再次 start 去重复用", again.ok && again.deduped === true
    && again.sessionId === started.sessionId);
  eq("服务端只建一次会话", h.server.state.starts, 1);
  // 模拟 120ms 阈值 + 0.45s 进度（与提前建立并行）
  await sleep(Math.max(0, 120 + 450 - (Date.now() - t0)));
  const r = h.remove(cell);
  eq("进度满乐观拆除即时消失", h.world.get(14, 1, 14), 0);
  const outcome = await r.op.outcome;
  ok("complete 一次成功", outcome.ok === true);
  eq("NOT_READY 重试为 0", h.provider.removalStats.notReadyRetries, 0);
  eq("服务端未回 NOT_READY", h.server.state.notReady, 0);
  eq("服务端真值已拆", h.server.state.cells.has("14,1,14"), false);
}

// ------------------------------------------------------------
section("兜底：会话晚建立时 NOT_READY 重试仍工作且留痕");
{
  const h = makeHarness({ latencyMs: 0 });
  const cell = { x: 15, y: 1, z: 15 };
  await h.provider.startRemoval({ cell, blockId: BLOCK.GRASS });
  const done = await h.provider.completeRemoval({ cell, blockId: BLOCK.GRASS });
  ok("晚建立靠兜底重试最终成功", done.ok === true);
  ok("重试留痕 ≥1", h.provider.removalStats.notReadyRetries >= 1);
}

// ------------------------------------------------------------
section("误触点按：提前会话主动 cancel（含在途建立）");
{
  const h = makeHarness({ latencyMs: 60 });
  const cell = { x: 1, y: 1, z: 14 };
  const startPromise = h.provider.startRemoval({ cell, blockId: BLOCK.GRASS });
  const cancelPromise = h.provider.cancelRemoval({ cell }); // 建立还在路上
  const [started, cancelled] = await Promise.all([startPromise, cancelPromise]);
  ok("在途建立完成后被取消", started.ok && cancelled.ok && cancelled.serverCancelled === true);
  eq("服务端收到 cancel", h.server.state.cancels, 1);
  eq("服务端无残留会话", h.server.state.removals.size, 0);
}

// ------------------------------------------------------------
section("乐观拆除被拒整串恢复（服务端版本冲突）");
{
  const h = makeHarness({ latencyMs: 0 });
  const cell = { x: 14, y: 2, z: 1 };
  h.world.set(14, 2, 1, BLOCK.PLANK, true);
  h.world.set(14, 3, 1, BLOCK.STONE, true);
  h.server.state.cells.set("14,2,1", BLOCK.PLANK);
  await h.provider.startRemoval({ cell, blockId: BLOCK.PLANK });
  await sleep(800); // 木板 0.75s
  h.server.state.versions.set("14,2,1", 5); // 对方期间改过（版本漂移）
  const r = h.remove(cell);
  ok("乐观拆除即时消失", h.world.get(14, 2, 1) === 0 && h.world.get(14, 3, 1) === 0);
  const outcome = await r.op.outcome;
  ok("complete 被 CAS 拒绝", outcome.ok === false && outcome.res.code === "TARGET_CONFLICT");
  ok("级联整串恢复", h.world.get(14, 2, 1) === BLOCK.PLANK && h.world.get(14, 3, 1) === BLOCK.STONE);
  eq("待确认清零", h.session.optimisticCount, 0);
}

// ------------------------------------------------------------
section("游客/本地模式不回退");
{
  const world = makeWorld();
  const session = new BuildSession({ world });
  const placed = session.place({ cell: { x: 2, y: 2, z: 2 }, blockId: BLOCK.PLANK });
  ok("游客放置即时落地+进撤销栈",
    placed.ok && world.get(2, 2, 2) === BLOCK.PLANK && session.undoStack.length === 1);
  const removed = session.removeLocked({ cell: { x: 2, y: 2, z: 2 }, expectedBlockId: BLOCK.PLANK });
  ok("游客拆除即时落地", removed.ok && world.get(2, 2, 2) === 0);
  eq("游客无乐观待确认", session.optimisticCount, 0);
}

console.log(`\n通过 ${passed} / 失败 ${failed}`);
if (failed) { console.log("失败项：", failures.join("；")); process.exit(1); }
console.log(`ALL ENGINE3D OPTIMISTIC TESTS PASSED (${passed})`);
