// ORBIT 3.0 · 20.4A-4 · P1：服务端并发与幂等压测（真实 HTTP 调用）
//
// 目标（CONTRACT-BRIEF §10 / WORLD-PROTOCOL.md §6）：
//   1. ≥100 组「双方同时向同一目标提交命令」→ 只应落一个赢家，另一方得到冲突；
//   2. ≥100 组「双方同时修改互不相关的目标」→ 两边都应成功（远处无关修改不得取消当前合法操作）；
//   3. ≥50 组「同一命令重复提交」→ 幂等命中，不得重复执行。
//
// 运行：node test\orbit3-concurrency.mjs
//   环境变量：
//     ORBIT_TEST_BASE              默认为 http://127.0.0.1:8788（独立测试库 dev server）
//     ORBIT_CONCURRENCY_ITERS      同目标 / 独立目标两组各跑多少组（默认 100）
//     ORBIT_CONCURRENCY_IDEM_ITERS 幂等组跑多少组（默认 50）
//
// 所有结论都来自服务端真实响应；脚本不会伪造任何计数。
//
// 三组分别使用**三对不同的情侣**（各自独立的世界），避免上一组的建造物
// 吃掉下一组的目标格；目标格从当前世界快照里实时计算，每轮都用新格。

import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import {
  TEST_BASE, TEST_PERSIST_DIR, REPO_ROOT, waitForServer, setupCouples, fetchWorld,
  decodeWorldBlocks, chooseBuildZone, chooseDistantZones, detectServerFlavor, SERVER_FLAVOR,
  buildPlaceCommand, buildRequestBody, createPacer, createReporter, primeActorPosition, parseBuildResult,
  createFreshCouple
} from "./support/orbit3-test-env.mjs";

const ITERS = Number(process.env.ORBIT_CONCURRENCY_ITERS || 100);
const IDEM_ITERS = Number(process.env.ORBIT_CONCURRENCY_IDEM_ITERS || 50);
const BLOCK_STONE = 3;
const BLOCK_PLANK = 6;

const report = createReporter("ORBIT3 并发压测");
const logLines = [];
function log(text) {
  console.log(text);
  logLines.push(text);
}

await waitForServer(TEST_BASE, { timeoutMs: 60000 });
log(`# 测试库 persist：${TEST_PERSIST_DIR}`);
log(`# 服务端：${TEST_BASE}`);

log("\n## 0. 准备：3 对情侣 / 6 个账号 / 各自独立世界");
const setup = await setupCouples({ base: TEST_BASE, stamp: Date.now().toString(36), count: 3 });
for (const couple of setup.couples) {
  log(`- 情侣${couple.key}：${couple.coupleId}（${couple.reused ? "复用已有情侣" : "现场绑定"}）`);
}

/**
 * 为一个情侣准备世界、两个角色站位与「可搭塔目标格」。
 * 角色位置在整轮压测中保持不变（服务端反传送：位置变化会被判 TELEPORT）。
 */
async function prepareCouple(couple, { distant = false } = {}) {
  const [c1, c2] = couple.members;
  const worldRes = await fetchWorld(c1);
  if (worldRes.status !== 200 || !worldRes.data.world) {
    throw new Error(`读取世界失败 HTTP ${worldRes.status} ${JSON.stringify(worldRes.data).slice(0, 200)}`);
  }
  const worldId = worldRes.data.world.worldId;
  const blocks = decodeWorldBlocks(worldRes.data);
  let zone;
  if (distant) {
    zone = chooseDistantZones(blocks, { maxDistance: 4.6, minCells: 90, minGap: 6, maxLevels: 6 });
    if (!zone) throw new Error("找不到两个相距较远且各自目标充足的建造区");
  } else {
    zone = chooseBuildZone(blocks, { maxDistance: 4.8, maxLevels: 6, minCommon: 20 });
    if (!zone) throw new Error("找不到可用的建造区");
  }
  const selfCells = new Set([
    `${zone.a.cell.x},${zone.a.cell.y},${zone.a.cell.z}`,
    `${zone.b.cell.x},${zone.b.cell.y},${zone.b.cell.z}`
  ]);
  const filter = (list) => list.filter((item) => !selfCells.has(`${item.cell.x},${item.cell.y},${item.cell.z}`));
  return {
    key: couple.key,
    coupleId: couple.coupleId,
    c1, c2, worldId, zone,
    commonCells: filter(zone.commonCells || []),
    cellsA: filter(zone.cellsA || []),
    cellsB: filter(zone.cellsB || []),
    used: new Set(),
    attempts: new Map(),
    pacer1: createPacer({ max: 30, windowMs: 10000 }),
    pacer2: createPacer({ max: 30, windowMs: 10000 })
  };
}

const couples = {
  A: await prepareCouple(setup.couples[0]),
  B: await prepareCouple(setup.couples[1], { distant: true }),
  C: await prepareCouple(setup.couples[2])
};
for (const ctx of Object.values(couples)) {
  log(`- 情侣${ctx.key} 世界 ${ctx.worldId}`);
  log(`  · 角色1 站在 ${JSON.stringify(ctx.zone.a.cell)}，角色2 站在 ${JSON.stringify(ctx.zone.b.cell)}`);
  log(`  · 共同可达目标格 ${ctx.commonCells.length}，角色1 可达 ${ctx.cellsA.length}，角色2 可达 ${ctx.cellsB.length}`);
}

/**
 * 目标格用尽时换一对**全新**情侣（新账号 → 新情侣 → 新世界 → 空的）。
 *
 * 为什么必须这么做：测试库里的世界是持久的，上一轮压测搭的塔会把
 * 「连续可达前缀」目标格吃掉，本轮能凑出的有效迭代就会少于 100
 * （实测第 2 轮起从 100 掉到 88/91）。换新世界是唯一能保证
 * 「同一命令连跑 N 次都得到同样的有效迭代数」的办法。
 */
const freshWorlds = [];
let freshSeq = 0;
async function provisionFresh(ctx, { distant = false } = {}) {
  freshSeq += 1;
  const stamp = `${Date.now().toString(36)}f${freshSeq}`;
  try {
    const couple = await createFreshCouple({ base: TEST_BASE, stamp });
    const next = await prepareCouple(couple, { distant });
    next.key = `${ctx.key}#${freshSeq}`;
    const r1 = await primeActorPosition(next.c1, { worldId: next.worldId, position: next.zone.a, flavor });
    const r2 = await primeActorPosition(next.c2, { worldId: next.worldId, position: next.zone.b, flavor });
    next.primed = { a: r1.map((r) => r.code || "OK"), b: r2.map((r) => r.code || "OK") };
    freshWorlds.push({ group: ctx.key, coupleId: couple.coupleId, worldId: next.worldId, targets: next.commonCells.length });
    log(`- 目标格用尽 → 换新情侣 ${couple.coupleId}（新世界 ${next.worldId}，共同可达 ${next.commonCells.length} 格）`);
    return next;
  } catch (error) {
    log(`- 换新情侣失败（${error && error.message}）`);
    return null;
  }
}

// ---------------------------------------------------------------- 探测服务端形状
log("\n## 1. 探测服务端命令形状");
const probeCtx = couples.A;
const probeItems = [
  probeCtx.commonCells[0] || null,
  probeCtx.cellsB[0] || null
].filter(Boolean);
const flavorInfo = await detectServerFlavor(probeCtx.c1, {
  worldId: probeCtx.worldId,
  position: probeCtx.zone.a,
  targets: probeItems.map((item) => item.cell)
});
const flavor = flavorInfo.flavor;
log(`- 探测结果：${flavor || "未知"}（${JSON.stringify(flavorInfo.probes)}）`);
if (!flavor) {
  report.blocked("服务端命令形状探测", "协议形状与引擎形状都未被接受，服务端接口尚未就绪");
  console.log(JSON.stringify(report.summary(), null, 2));
  process.exit(2);
}
report.ok("服务端命令形状探测", Boolean(flavor), JSON.stringify(flavorInfo.probes));

// 探测如果真的落地了（协议形状下探测请求会真的执行），那一格已经被占用：
// 标记为已用并把该列推进一层，避免后面撞上 OCCUPIED。
for (let i = 0; i < flavorInfo.probes.length && i < probeItems.length; i += 1) {
  const probe = flavorInfo.probes[i];
  if (!probe.ok || probe.code) continue;
  const item = probeItems[i];
  const key = `${item.cell.x},${item.cell.y},${item.cell.z}`;
  probeCtx.used.add(key);
  item.column.nextLevel += 1;
  log(`- 探测占用了 ${key}（该列已推进一层）`);
}

// 角色位置预热：把服务端记录的角色位置对齐到本轮站位（之后全程不变）
log("\n## 1b. 角色位置预热（服务端反传送：位置必须保持不变）");
for (const ctx of Object.values(couples)) {
  const r1 = await primeActorPosition(ctx.c1, { worldId: ctx.worldId, position: ctx.zone.a, flavor });
  const r2 = await primeActorPosition(ctx.c2, { worldId: ctx.worldId, position: ctx.zone.b, flavor });
  log(`- 情侣${ctx.key}：角色1 ${JSON.stringify(r1.map((r) => r.code || "OK"))}，角色2 ${JSON.stringify(r2.map((r) => r.code || "OK"))}`);
  ctx.primed = { a: r1.map((r) => r.code || "OK"), b: r2.map((r) => r.code || "OK") };
}
// 探测用掉的目标格已经落地，直接跳过它们（否则第一轮会撞上 OCCUPIED）

/* ------------------------------------------------------------------ *
 * 响应解析：见 test/support/orbit3-test-env.mjs 的 parseBuildResult
 *   协议形状 = { ok, worldRevision, accepted[], rejected[], results[] }
 *   引擎形状 = { ok, revision, applied[] }
 * ------------------------------------------------------------------ */
const parseBuild = parseBuildResult;

let opSeq = 0;
function nextOperationId(tag) {
  opSeq += 1;
  return `op_${tag}_${Date.now().toString(36)}_${opSeq.toString(36)}`;
}

/** 提交一条放置命令（协议形状下带 operationId）。 */
async function placeRequest(ctx, client, pacer, target, blockId, { operationId = null, position } = {}) {
  const id = operationId || nextOperationId("p");
  const cmd = buildPlaceCommand(flavor, {
    target, blockId, operationId: id, actorPosition: position, worldId: ctx.worldId
  });
  const body = buildRequestBody(flavor, { worldId: ctx.worldId, commands: [cmd] });
  await pacer();
  const res = await client.call("/api/orbit3/build", body);
  return { id, res, parsed: parseBuild(res, id) };
}

/**
 * 取下一个可放的目标格：
 *   - 必须是该列「下一层」（服务端要求放置依附支撑，自下而上搭塔）；
 *   - 不能重复使用同一格；
 *   - 同一格连续瞬时失败（网络/位置类）超过 3 次就跳过，避免死循环。
 */
function pickCell(list, ctx, exclude = null) {
  for (const item of list) {
    const { cell, column } = item;
    if (column.dead) continue;
    const key = `${cell.x},${cell.y},${cell.z}`;
    if (ctx.used.has(key)) continue;
    if (exclude && exclude.key === key) continue;
    const index = column.levels.findIndex((l) => l.x === cell.x && l.y === cell.y && l.z === cell.z);
    if (index !== column.nextLevel) continue;
    if ((ctx.attempts.get(key) || 0) >= 3) continue;
    return { item, key };
  }
  return null;
}

/**
 * 记录一次放置结果并推进该列的层数。
 *
 * 关键：**只有「真的落地」或「该格已被占用」才推进层数**。
 * 瞬时失败（TELEPORT / 网络抖动）若推进层数，下一层就会因为没有支撑而 NO_SUPPORT，
 * 造成「目标不合法」级联失败。
 */
function advanceColumn(ctx, column, key, code, landed) {
  const text = String(code || "");
  if (landed || text.includes("OCCUPIED")) {
    ctx.used.add(key);
    column.nextLevel += 1;
    return "advanced";
  }
  if (text.includes("NO_SUPPORT")) {
    ctx.used.add(key);
    column.dead = true;
    return "dead";
  }
  const attempts = (ctx.attempts.get(key) || 0) + 1;
  ctx.attempts.set(key, attempts);
  if (attempts >= 3) {
    ctx.used.add(key);
    column.dead = true;
    return "poisoned";
  }
  return "retry";
}

const bump = (map, code) => map.set(code, (map.get(code) || 0) + 1);
const winnerOf = (r) => r.parsed.ok && r.parsed.status !== "duplicate";

// ---------------------------------------------------------------- 组 1：同目标冲突
log(`\n## 2. 同目标冲突（目标 ${ITERS} 组，双方同时提交到同一个格子）`);
const sameTarget = { iterations: 0, oneWinner: 0, bothOk: 0, bothRejected: 0, other: 0, noTarget: 0, skipped: 0 };
const sameTargetCodes = new Map();
const sameTargetSamples = [];

{
  let ctx = couples.A;
  let done = 0;
  while (done < ITERS) {
    const picked = pickCell(ctx.commonCells, ctx);
    if (!picked) {
      const next = await provisionFresh(ctx, { distant: false });
      if (!next) { sameTarget.noTarget += 1; break; }
      ctx = next;
      continue;
    }
    const { item, key } = picked;
    const cell = item.cell;
    const [r1, r2] = await Promise.all([
      placeRequest(ctx, ctx.c1, ctx.pacer1, cell, BLOCK_STONE, { position: ctx.zone.a }),
      placeRequest(ctx, ctx.c2, ctx.pacer2, cell, BLOCK_PLANK, { position: ctx.zone.b })
    ]);
    sameTarget.iterations += 1;
    const winners = [r1, r2].filter(winnerOf);
    if (winners.length === 2) {
      sameTarget.bothOk += 1;
      if (sameTargetSamples.length < 5) sameTargetSamples.push({ couple: ctx.key, cell, note: "同一目标被写两次" });
      advanceColumn(ctx, item.column, key, null, true);
    } else if (winners.length === 1) {
      sameTarget.oneWinner += 1;
      const loser = [r1, r2].find((r) => !winnerOf(r));
      bump(sameTargetCodes, String(loser.parsed.code || `HTTP_${loser.parsed.httpStatus}`));
      advanceColumn(ctx, item.column, key, null, true);
    } else {
      const code = String(r1.parsed.code || r2.parsed.code || "NO_CODE");
      bump(sameTargetCodes, code);
      sameTarget.skipped += 1;
      if (sameTargetSamples.length < 5) {
        sameTargetSamples.push({ couple: ctx.key, cell, code, s1: r1.parsed.httpStatus, s2: r2.parsed.httpStatus });
      }
      advanceColumn(ctx, item.column, key, code, false);
    }
    done += 1;
  }
}
log(`- 有效迭代 ${sameTarget.iterations} 组：单方落地 ${sameTarget.oneWinner} 组、双方都落地 ${sameTarget.bothOk} 组、双方都被拒 ${sameTarget.bothRejected} 组、其他错误 ${sameTarget.other} 组、目标不合法 ${sameTarget.skipped} 组、无可用目标格 ${sameTarget.noTarget} 组`);
log(`- 落败方错误码分布：${JSON.stringify([...sameTargetCodes.entries()])}`);
if (sameTargetSamples.length) log(`- 样本：${JSON.stringify(sameTargetSamples)}`);
report.ok("同目标冲突：同一目标只应落地一次", sameTarget.bothOk === 0 && sameTarget.oneWinner >= ITERS && sameTarget.iterations >= ITERS,
  `bothOk=${sameTarget.bothOk} 单方落地=${sameTarget.oneWinner} 有效迭代=${sameTarget.iterations} 目标不合法=${sameTarget.skipped}`);

// ---------------------------------------------------------------- 组 2：独立目标并发
log(`\n## 3. 独立目标并发（目标 ${ITERS} 组，双方各改各的格子，两个角色相隔 ${couples.B.zone.gap} 格）`);
const independent = { iterations: 0, bothOk: 0, oneConflict: 0, bothRejected: 0, other: 0, noTarget: 0, skipped: 0 };
const independentCodes = new Map();
const independentSamples = [];

{
  let ctx = couples.B;
  let done = 0;
  while (done < ITERS) {
    const first = pickCell(ctx.cellsA, ctx);
    if (!first) {
      const next = await provisionFresh(ctx, { distant: true });
      if (!next) { independent.noTarget += 1; break; }
      ctx = next;
      continue;
    }
    const second = pickCell(ctx.cellsB, ctx, { key: first.key });
    if (!second) {
      const next = await provisionFresh(ctx, { distant: true });
      if (!next) { independent.noTarget += 1; break; }
      ctx = next;
      continue;
    }
    const [r1, r2] = await Promise.all([
      placeRequest(ctx, ctx.c1, ctx.pacer1, first.item.cell, BLOCK_STONE, { position: ctx.zone.a }),
      placeRequest(ctx, ctx.c2, ctx.pacer2, second.item.cell, BLOCK_PLANK, { position: ctx.zone.b })
    ]);
    independent.iterations += 1;
    const ok1 = winnerOf(r1);
    const ok2 = winnerOf(r2);
    if (ok1 && ok2) independent.bothOk += 1;
    else if (ok1 || ok2) {
      independent.oneConflict += 1;
      const loser = ok1 ? r2 : r1;
      bump(independentCodes, String(loser.parsed.code || `HTTP_${loser.parsed.httpStatus}`));
      if (independentSamples.length < 5) {
        independentSamples.push({ couple: ctx.key, a: first.item.cell, b: second.item.cell, code: loser.parsed.code });
      }
    } else {
      const code = String(r1.parsed.code || r2.parsed.code || "NO_CODE");
      bump(independentCodes, code);
      independent.skipped += 1;
    }
    advanceColumn(ctx, first.item.column, first.key, ok1 ? null : r1.parsed.code, ok1);
    advanceColumn(ctx, second.item.column, second.key, ok2 ? null : r2.parsed.code, ok2);
    done += 1;
  }
}
log(`- 有效迭代 ${independent.iterations} 组：双方都成功 ${independent.bothOk} 组、一方被冲突 ${independent.oneConflict} 组、双方都被拒 ${independent.bothRejected} 组、其他 ${independent.other} 组、目标不合法 ${independent.skipped} 组、无可用目标格 ${independent.noTarget} 组`);
log(`- 失败码分布：${JSON.stringify([...independentCodes.entries()])}`);
if (independentSamples.length) log(`- 样本：${JSON.stringify(independentSamples)}`);
report.ok("独立目标并发：互不相关的修改都应成功",
  independent.oneConflict === 0 && independent.bothOk >= ITERS && independent.iterations >= ITERS,
  `bothOk=${independent.bothOk} oneConflict=${independent.oneConflict} 有效迭代=${independent.iterations} 目标不合法=${independent.skipped}`);

// ---------------------------------------------------------------- 组 3：幂等
log(`\n## 4. 幂等（目标 ${IDEM_ITERS} 组，同一 operationId 重复提交）`);
const idem = { iterations: 0, submitted: 0, duplicateHit: 0, rejected: 0, revisionAdvanced: 0, noTarget: 0, skipped: 0 };
const idemCodes = new Map();
const idemSamples = [];

{
  let ctx = couples.C;
  let done = 0;
  while (done < IDEM_ITERS) {
    const picked = pickCell(ctx.cellsA, ctx);
    if (!picked) {
      const next = await provisionFresh(ctx, { distant: false });
      if (!next) { idem.noTarget += 1; break; }
      ctx = next;
      continue;
    }
    const { item, key } = picked;
    const operationId = nextOperationId("idem");
    const first = await placeRequest(ctx, ctx.c1, ctx.pacer1, item.cell, BLOCK_STONE, { operationId, position: ctx.zone.a });
    if (!winnerOf(first)) {
      idem.skipped += 1;
      bump(idemCodes, String(first.parsed.code || "NO_CODE"));
      advanceColumn(ctx, item.column, key, first.parsed.code, false);
      continue;
    }
    const second = await placeRequest(ctx, ctx.c1, ctx.pacer1, item.cell, BLOCK_STONE, { operationId, position: ctx.zone.a });
    idem.iterations += 1;
    idem.submitted += 1;
    if (second.parsed.status === "duplicate") {
      idem.duplicateHit += 1;
    } else if (winnerOf(second)) {
      // 服务端没把重复请求识别成 duplicate → 至少必须保证「没有再执行一次」
      if (second.parsed.revision !== null && first.parsed.revision !== null
        && second.parsed.revision !== first.parsed.revision) {
        idem.revisionAdvanced += 1;
        if (idemSamples.length < 5) {
          idemSamples.push({ couple: ctx.key, cell: item.cell, note: "重复提交后 revision 又推进", r1: first.parsed.revision, r2: second.parsed.revision });
        }
      }
    } else {
      idem.rejected += 1;
      bump(idemCodes, String(second.parsed.code || "NO_CODE"));
      if (idemSamples.length < 5) {
        idemSamples.push({ couple: ctx.key, cell: item.cell, code: second.parsed.code, status: second.parsed.httpStatus });
      }
    }
    advanceColumn(ctx, item.column, key, null, true);
    done += 1;
  }
}
log(`- 有效迭代 ${idem.iterations} 组：幂等命中（duplicate）${idem.duplicateHit} 组、重复被拒 ${idem.rejected} 组、重复后 revision 又推进 ${idem.revisionAdvanced} 组、首次即失败跳过 ${idem.skipped} 组、无可用目标格 ${idem.noTarget} 组`);
log(`- 错误码分布：${JSON.stringify([...idemCodes.entries()])}`);
if (idemSamples.length) log(`- 样本：${JSON.stringify(idemSamples)}`);
report.ok("幂等：重复提交不重复执行", idem.revisionAdvanced === 0 && idem.iterations >= IDEM_ITERS,
  `revisionAdvanced=${idem.revisionAdvanced} duplicateHit=${idem.duplicateHit} rejected=${idem.rejected} 有效迭代=${idem.iterations}`);

// ---------------------------------------------------------------- 汇总落盘
const summary = report.summary();
const payload = {
  generatedAt: new Date().toISOString(),
  base: TEST_BASE,
  persist: TEST_PERSIST_DIR,
  flavor,
  flavorProbes: flavorInfo.probes,
  worlds: Object.values(couples).map((ctx) => ({
    couple: ctx.key,
    worldId: ctx.worldId,
    actorA: ctx.zone.a.cell,
    actorB: ctx.zone.b.cell,
    gap: ctx.zone.gap ?? null,
    commonTargets: ctx.commonCells.length,
    targetsA: ctx.cellsA.length,
    targetsB: ctx.cellsB.length,
    primed: ctx.primed
  })),
  iterations: { sameTarget: ITERS, independent: ITERS, idempotent: IDEM_ITERS },
  freshWorlds,
  counts: { sameTarget, independent, idempotent: idem },
  summary: { pass: summary.pass, fail: summary.fail, blocked: summary.blocked, total: summary.total }
};
try {
  const dir = join(REPO_ROOT, "stage20.4a", "logs");
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `orbit3-concurrency-${Date.now()}.json`);
  writeFileSync(file, JSON.stringify(payload, null, 2), "utf8");
  log(`\n明细已写入：${file}`);
  writeFileSync(join(dir, "orbit3-concurrency-latest.log"), logLines.join("\n"), "utf8");
} catch (error) {
  log(`\n（明细写入失败：${error && error.message}）`);
}
console.log(JSON.stringify({ pass: summary.pass, fail: summary.fail, blocked: summary.blocked, total: summary.total }));
process.exit(summary.fail > 0 ? 1 : 0);
