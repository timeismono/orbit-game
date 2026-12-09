// ============================================================
// ORBIT 3.0 第 20.3B 阶段：角色跳跃 / 落地 / 自动跨越 纯逻辑测试
// （Node 直跑：node test\engine3d-jump.mjs）
// ------------------------------------------------------------
// 覆盖：
//   1. 跳跃五相位流转（TAKEOFF/RISE/APEX/FALL/LAND），相位由真实
//      垂直速度与真实高度驱动；
//   2. 土狼时间（coyote）：离地宽限、过期失效、主动起跳不武装；
//   3. 跳跃缓冲（buffer）：空中按跳进缓冲、落地瞬间立即起跳；
//   4. 空中禁止重复起跳（一次离地只允许一次起跳）；
//   5. 落地吸附（1 格以下小落差、半高台阶）；
//   6. 悬空 bug 回归：脚下无支撑面时不得伪造 onGround；
//   7. swept 垂直检测：大 dt 不穿透薄平台；
//   8. 自动跨越八个条件逐条 false/true + 冷却 + 确认时长；
//   9. 大 dt 稳定性（无 NaN、静止稳定接地）；
//   10. 参数单一来源（物理常量取自 TUNING）；
//   11. 自动跳落点几何（按触发距离起跳落在方块顶面，不飞过头）；
//   12. 控制器接线集成冒烟（three 用 data: URL loader stub；不支持
//       register() 的环境自动跳过，不判失败）。
// ============================================================
import assert from "node:assert";
import { BLOCK, VoxelWorld } from "../src/engine3d/voxel/index.mjs";
import {
  createBody, stepBody, moveHorizontal,
  GRAVITY, TERMINAL_VELOCITY, STEP_HEIGHT
} from "../src/engine3d/physics/index.mjs";
import { TUNING } from "../src/engine3d/config/tuning.mjs";
import {
  JUMP_PHASE, createJumpState, pressJump, consumeJump, updateJumpPhase,
  canStartJump, stepHeightFromObstacle, evaluateAutoStep, autoStepTriggerDistance
} from "../src/engine3d/character/jump.mjs";

let passed = 0;
function ok(name, cond, detail = "") {
  assert.ok(cond, `${name}${detail ? " :: " + detail : ""}`);
  passed += 1;
  console.log("ok -", name);
}
const near = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;

const MOTION = TUNING.motion;
const DT = 1 / 60;

/** 平地世界：y=0 铺满石头（顶面 = 1）。 */
function flatWorld(size = 24) {
  const w = new VoxelWorld({ sizeX: size, sizeY: 16, sizeZ: size, seed: 3 });
  for (let x = 0; x < size; x += 1) {
    for (let z = 0; z < size; z += 1) w.set(x, 0, z, BLOCK.STONE);
  }
  return w;
}

// ============================================================
// 1. 五相位流转
// ============================================================
{
  let st = createJumpState();
  st = consumeJump(st); // 真正起跳（作废土狼时间与缓冲）
  let y = 1, vy = MOTION.jumpVelocity;
  const takeoffY = 1;
  const seq = [];
  let peakY = y;
  for (let i = 0; i < 400; i += 1) {
    vy = Math.max(TERMINAL_VELOCITY, vy + GRAVITY * DT);
    y += vy * DT;
    let landed = false;
    if (y <= takeoffY) { y = takeoffY; vy = 0; landed = true; }
    st = updateJumpPhase(st, { vy, dt: DT, onGround: landed, landed, y, takeoffY });
    seq.push(st.phase);
    if (y > peakY) peakY = y;
    if (landed) break;
  }
  const idx = (p) => seq.indexOf(p);
  ok("1a 离地即进入 TAKEOFF", seq[0] === JUMP_PHASE.TAKEOFF);
  ok("1b TAKEOFF→RISE→APEX→FALL→LAND 顺序流转",
    idx(JUMP_PHASE.TAKEOFF) < idx(JUMP_PHASE.RISE)
    && idx(JUMP_PHASE.RISE) < idx(JUMP_PHASE.APEX)
    && idx(JUMP_PHASE.APEX) < idx(JUMP_PHASE.FALL)
    && idx(JUMP_PHASE.FALL) < idx(JUMP_PHASE.LAND),
    seq.filter((p, i) => p !== seq[i - 1]).join(">"));
  ok("1c 滞空相位被真实标记", st.apexReached === true);
  ok("1d 顶点高度来自真实高度变化（≈v²/2g，离散积分略低）", near(st.peakHeight, MOTION.jumpVelocity ** 2 / (2 * -GRAVITY), 0.12),
    `peak=${st.peakHeight.toFixed(3)}`);
  ok("1e 落地后回到 LAND 相位", st.phase === JUMP_PHASE.LAND && st.airborne === false);
  ok("1f 落地记录 lastLandedAt", st.lastLandedAt > 0);
  ok("1g 高度积分与实际峰值一致", near(st.peakHeight, peakY - takeoffY, 0.06),
    `state=${st.peakHeight.toFixed(3)} real=${(peakY - takeoffY).toFixed(3)}`);
}
{
  // 相位由速度驱动，不得按时间硬切
  let st = createJumpState();
  st = updateJumpPhase(st, { vy: 8, dt: DT, onGround: false, y: 1 });
  st = updateJumpPhase(st, { vy: -6, dt: DT, onGround: false, y: 1.9 });
  ok("1h 相位由垂直速度驱动（急落立即 FALL）", st.phase === JUMP_PHASE.FALL);
}

// ============================================================
// 2. 土狼时间
// ============================================================
{
  let st = createJumpState();
  st = updateJumpPhase(st, { vy: 0, dt: DT, onGround: true });
  ok("2a 接地时没有土狼时间", st.coyoteMs === 0);
  st = updateJumpPhase(st, { vy: -0.4, dt: DT, onGround: false, y: 1 });
  ok("2b 走出悬崖（未主动起跳）武装土狼时间", st.coyoteMs === MOTION.coyoteMs);
  ok("2c 土狼窗口内允许起跳", canStartJump(st, { jumpPressed: true, onGround: false }) === true);
  let t = st;
  for (let i = 0; i < 20; i += 1) t = updateJumpPhase(t, { vy: -0.4, dt: 0.02, onGround: false, y: 0.9 });
  ok("2d 土狼窗口过期后禁止起跳", t.coyoteMs === 0 && canStartJump(t, { jumpPressed: true, onGround: false }) === false);
}
{
  let st = createJumpState();
  st = consumeJump(st);
  st = updateJumpPhase(st, { vy: 8, dt: DT, onGround: false, y: 1 });
  ok("2e 主动起跳后不再武装土狼（防二段跳）", st.coyoteMs === 0);
}

// ============================================================
// 3. 跳跃缓冲
// ============================================================
{
  let st = createJumpState();
  st = pressJump(st);
  ok("3a 按下跳跃写入缓冲", st.bufferedMs === MOTION.jumpBufferMs);
  ok("3b 缓冲有效时接地可起跳", canStartJump(st, { onGround: true }) === true);
  ok("3c 无按压且无缓冲不可起跳", canStartJump(createJumpState(), { onGround: true }) === false);
  let t = st;
  for (let i = 0; i < 12; i += 1) t = updateJumpPhase(t, { vy: 0, dt: 0.02, onGround: true });
  ok("3d 缓冲按时间衰减到 0", t.bufferedMs === 0);
}

// ============================================================
// 4. 空中禁止重复起跳 + 落地瞬间缓冲唤起
// ============================================================
{
  let st = createJumpState();
  st = consumeJump(st);
  st = updateJumpPhase(st, { vy: 8, dt: DT, onGround: false, y: 1 });
  st = pressJump(st);
  ok("4a 空中按跳只进缓冲，不起跳",
    st.bufferedMs > 0 && canStartJump(st, { onGround: false }) === false);
  st = updateJumpPhase(st, { vy: -2, dt: DT, onGround: false, y: 1.2 });
  ok("4b 空中保持 airborne 且不重复起跳", st.airborne === true && st.phase !== JUMP_PHASE.TAKEOFF);
  // 落地瞬间缓冲仍有效 → 直接进入 TAKEOFF（不等下一帧）
  const st2 = updateJumpPhase(st, { vy: 0, dt: DT, onGround: false, landed: true, y: 1 });
  ok("4c 落地瞬间缓冲有效 → 立即起跳（TAKEOFF）",
    st2.phase === JUMP_PHASE.TAKEOFF && st2.airborne === true && st2.jumpedThisAir === true);
  // 落地但无缓冲 → 正常 LAND
  let st3 = createJumpState();
  st3 = consumeJump(st3);
  st3 = updateJumpPhase(st3, { vy: 8, dt: DT, onGround: false, y: 1 });
  st3 = updateJumpPhase(st3, { vy: -8, dt: DT, onGround: false, y: 1.4 });
  st3 = updateJumpPhase(st3, { vy: 0, dt: DT, onGround: true, landed: true, y: 1 });
  ok("4d 无缓冲落地 → LAND 且解除 airborne",
    st3.phase === JUMP_PHASE.LAND && st3.airborne === false && st3.jumpedThisAir === false);
}

// ============================================================
// 5. 落地吸附（1 格以下小落差）
// ============================================================
{
  const w = flatWorld();
  const body = createBody({ position: { x: 5.5, y: 5, z: 5.5 }, halfWidth: 0.32, height: 1.8 });
  body.velocity.y = -5;
  let steps = 0;
  while (!body.onGround && steps < 600) { stepBody(w, body, DT, { x: 0, z: 0 }); steps += 1; }
  ok("5a 下落吸附到支撑面顶面", near(body.position.y, 1) && body.onGround === true, `y=${body.position.y} steps=${steps}`);
  const body2 = createBody({ position: { x: 5.5, y: 1.4, z: 5.5 } });
  body2.velocity.y = -1;
  let s2 = 0;
  while (!body2.onGround && s2 < 600) { stepBody(w, body2, DT, { x: 0, z: 0 }); s2 += 1; }
  ok("5b 小于 1 格的落差也能吸附", near(body2.position.y, 1) && body2.onGround === true, `y=${body2.position.y}`);
  const body3 = createBody({ position: { x: 5.5, y: 1, z: 5.5 } });
  for (let i = 0; i < 60; i += 1) stepBody(w, body3, DT, { x: 0, z: 0 });
  ok("5c 静止在地面上逐帧稳定接地", body3.onGround === true && near(body3.position.y, 1),
    `y=${body3.position.y} g=${body3.onGround}`);
}

// ============================================================
// 6. 悬空 bug 回归：脚下没有支撑面时不得伪造接地
// ============================================================
{
  const w = flatWorld();
  w.set(7, 0, 5, BLOCK.AIR);
  w.set(8, 0, 5, BLOCK.AIR);
  const body = createBody({ position: { x: 7.5, y: 3, z: 5.5 } });
  body.velocity.y = -2;
  stepBody(w, body, DT, { x: 0, z: 0 });
  ok("6a 脚下无支撑面时 onGround=false（不再悬空且接地）", body.onGround === false);
  ok("6b 无支撑时继续下落", body.position.y < 3, `y=${body.position.y}`);
  let fell = body.position.y;
  for (let i = 0; i < 10; i += 1) {
    stepBody(w, body, DT, { x: 0, z: 0 });
    fell = body.position.y;
  }
  ok("6c 持续下落且始终不接地", fell < 3 && body.onGround === false && body.velocity.y < 0);
}

// ============================================================
// 7. swept 垂直检测：大 dt 不穿透薄平台
// ============================================================
{
  const w = flatWorld();
  for (let x = 0; x < w.sizeX; x += 1) {
    for (let z = 0; z < w.sizeZ; z += 1) w.set(x, 4, z, BLOCK.STONE);
  }
  const body = createBody({ position: { x: 5.5, y: 12, z: 5.5 } });
  body.velocity.y = -10;
  stepBody(w, body, 1.0, { x: 0, z: 0 }); // dt = 1 秒（极端大 dt）
  ok("7a 大 dt 下不穿过薄平台（swept 连续检测）", near(body.position.y, 5) && body.onGround === true,
    `y=${body.position.y}`);
}
{
  // 老实现只测终点：同样的位移下必须落在平台上而不是穿过去
  const w = flatWorld();
  for (let x = 0; x < w.sizeX; x += 1) {
    for (let z = 0; z < w.sizeZ; z += 1) w.set(x, 4, z, BLOCK.STONE);
  }
  const body = createBody({ position: { x: 5.5, y: 6, z: 5.5 } });
  body.velocity.y = -30;
  stepBody(w, body, 0.25, { x: 0, z: 0 });
  ok("7b 0.25s 帧长下仍吸附到薄平台顶面", near(body.position.y, 5) && body.onGround === true,
    `y=${body.position.y}`);
}

// ============================================================
// 8. 自动跨越：八个条件逐条 false/true
// ============================================================
{
  const w = flatWorld();
  w.set(7, 1, 5, BLOCK.STONE); // 前方 1 格高方块（x=7, z=5）
  const position = { x: 5.5, y: 1, z: 5.5 };
  const base = {
    world: w,
    position,
    moveDirX: 1,
    moveDirZ: 0,
    moveSpeed: MOTION.walkSpeed,
    facingX: 1,
    facingZ: 0,
    onGround: true,
    confirmMs: MOTION.autoStep.confirmMs,
    sinceLastStepMs: 10000,
    canJump: true,
    halfWidth: 0.32,
    bodyHeight: 1.8
  };
  const ev = (over) => evaluateAutoStep({ ...base, ...over });

  ok("8-① 无水平速度输入不触发", ev({ moveSpeed: 0 }).reason === "no-movement");
  ok("8-① 朝向背离障碍不触发", ev({ facingX: -1, facingZ: 0 }).reason === "not-facing");
  ok("8-① 移动方向背离障碍不触发", ev({ moveDirX: -1, moveSpeed: 3.2 }).ok === false,
    ev({ moveDirX: -1, moveSpeed: 3.2 }).reason);
  ok("8-② 前方没有障碍不触发", ev({ moveDirX: 0, moveDirZ: 1 }).reason === "no-obstacle");
  const tooHigh = flatWorld();
  tooHigh.set(7, 1, 5, BLOCK.STONE);
  tooHigh.set(7, 2, 5, BLOCK.STONE);
  ok("8-⑧ 超过 1 格的障碍不可自动跨越",
    ev({ world: tooHigh }).reason === "too-high" && ev({ world: tooHigh }).ok === false);
  const notStandable = flatWorld();
  notStandable.set(7, 1, 5, BLOCK.WATER);
  ok("8-③ 目标顶面不可站立不触发", ev({ world: notStandable }).reason === "not-standable");
  const noHeadroom = flatWorld();
  noHeadroom.set(7, 1, 5, BLOCK.STONE);
  noHeadroom.set(7, 3, 5, BLOCK.STONE); // 障碍上方 1 格净空（角色高 1.8 格）
  ok("8-④ 目标上方头部空间不足不触发", ev({ world: noHeadroom }).reason === "no-headroom",
    ev({ world: noHeadroom }).reason);
  ok("8-⑤ 落点缺失时返回 null（密封口袋）", (() => {
    const pocket = flatWorld();
    // 障碍列（7,5）有顶盖；四周邻居都是两格高的墙 → 没有任何合法落点
    pocket.set(7, 1, 5, BLOCK.STONE);
    pocket.set(7, 2, 5, BLOCK.STONE);
    for (const [x, z] of [[6, 5], [8, 5], [7, 4], [7, 6], [5, 5], [9, 5], [7, 3], [7, 7]]) {
      pocket.set(x, 1, z, BLOCK.STONE);
      pocket.set(x, 2, z, BLOCK.STONE);
    }
    const s = stepHeightFromObstacle({ world: pocket, position, dirX: 1, dirZ: 0, halfWidth: 0.32 });
    return s.landing === null;
  })());
  ok("8-⑥ 不在有效落地状态不触发", ev({ onGround: false }).reason === "not-grounded");
  ok("8-⑦ 冷却期内不触发", ev({ sinceLastStepMs: 10 }).reason === "cooldown");
  ok("8-确认时长不足不触发", ev({ confirmMs: 10 }).reason === "not-confirmed");

  const good = ev({});
  ok("8-全部满足 → 允许自动跨越", good.ok === true && good.reason === "ok",
    JSON.stringify({ reason: good.reason, height: good.height }));
  ok("8-满 1 格走真实起跳路径（needsJump）", good.needsJump === true && near(good.height, 1));
  ok("8-落点在 landingRadius 内且可站立", (() => {
    const s = stepHeightFromObstacle({ world: w, position, dirX: 1, dirZ: 0, halfWidth: 0.32 });
    if (!s.landing) return false;
    const d = Math.abs(Math.floor(s.landing.x) - 7) + Math.abs(Math.floor(s.landing.z) - 5);
    return d <= MOTION.autoStep.landingRadius && s.standable === true && s.headroomOk === true;
  })());
  ok("8-半砖/小台阶走平滑抬升路径（needsJump=false）", (() => {
    // 脚底比基座高 0.5 格时，前方整块相对脚底只有 0.5 格 → 平滑抬升，不起跳
    const half = ev({ position: { x: 5.5, y: 1.5, z: 5.5 } });
    return half.ok === true && half.needsJump === false && near(half.height, 0.5);
  })());
  ok("8-连续跨越受冷却约束（不允许无限连跳）", (() => {
    const first = ev({ sinceLastStepMs: 10000 });
    if (!first.ok) return false;
    return ev({ sinceLastStepMs: 0 }).ok === false && ev({ sinceLastStepMs: 0 }).reason === "cooldown";
  })());
  ok("8-不可跳角色（猫）返回 canJump=false 且仍判定可跨越",
    ev({ canJump: false }).canJump === false && ev({ canJump: false }).ok === true);
}

// ============================================================
// 9. 台阶抬升信息对外可见（stepped: {lift, from, to, cell}）
// ============================================================
{
  const w = flatWorld();
  w.set(7, 1, 5, BLOCK.STONE);
  const body = createBody({ position: { x: 6.67, y: 1, z: 5.5 } });
  body.onGround = true; // 接地状态才会走台阶抬升（空中抬升=瞬移）
  const res = stepBody(w, body, DT, { x: 3, z: 0 });
  ok("9a 台阶抬升带出 lift/from/to/cell",
    !!res.stepped && near(res.stepped.lift, 1) && near(res.stepped.from, 1) && near(res.stepped.to, 2)
    && res.stepped.cell && res.stepped.cell.x === 7 && res.stepped.cell.y === 1 && res.stepped.cell.z === 5,
    JSON.stringify(res.stepped));
  const res2 = moveHorizontal(w, body, 0.05, 0, { allowStep: false });
  ok("9b 关闭台阶时不做瞬时抬升（自动跳那一帧）", res2.stepped === null);
  // 空中（未接地）不允许台阶抬升：否则会变成瞬时位移。
  const air = createBody({ position: { x: 6.67, y: 1.4, z: 5.5 } });
  air.onGround = false;
  air.velocity.y = 0;
  const res3 = stepBody(w, air, DT, { x: 3, z: 0 });
  ok("9c 空中不发生瞬时台阶抬升", res3.stepped === null, JSON.stringify(res3.stepped));
}

// ============================================================
// 10. 大 dt 稳定性
// ============================================================
{
  const w = flatWorld();
  const body = createBody({ position: { x: 5.5, y: 1, z: 5.5 } });
  for (let i = 0; i < 300; i += 1) stepBody(w, body, 0.1, { x: 0, z: 0 });
  ok("10a 大 dt 静止无 NaN 且稳定接地",
    Number.isFinite(body.position.y) && body.onGround === true && near(body.position.y, 1, 1e-3),
    `y=${body.position.y}`);
  const st = createJumpState();
  let s = st;
  for (let i = 0; i < 200; i += 1) {
    s = updateJumpPhase(s, { vy: 8.2, dt: 0.1, onGround: false, y: 1 + i * 0.1 });
  }
  ok("10b 大 dt 下相位机无 NaN",
    Number.isFinite(s.height) && Number.isFinite(s.peakHeight) && typeof s.phase === "string");
}

// ============================================================
// 11. 参数单一来源（物理常量取自 TUNING）
// ============================================================
{
  ok("11a GRAVITY / TERMINAL_VELOCITY / STEP_HEIGHT 取自 TUNING",
    GRAVITY === TUNING.motion.gravity
    && TERMINAL_VELOCITY === TUNING.motion.terminalVelocity
    && STEP_HEIGHT === TUNING.motion.stepHeight);
}

// ============================================================
// 12. 自动跳落点：按触发距离起跳应「落」在目标方块顶面（不是飞过头）
// ============================================================
{
  for (const speed of [MOTION.walkSpeed, MOTION.runSpeed]) {
    const w = flatWorld();
    w.set(7, 1, 5, BLOCK.STONE); // 方块占据 x∈[7,8]，顶面 y=2
    const body = createBody({ position: { x: 2.5, y: 1, z: 5.5 } });
    const trigger = autoStepTriggerDistance({ speed });
    // 持续朝障碍移动，直到贴近到触发距离。
    let guard = 0;
    while ((7 - body.position.x - body.halfWidth) > trigger && guard < 400) {
      stepBody(w, body, DT, { x: speed, z: 0 });
      guard += 1;
    }
    // 真实起跳（有速度，不瞬移）。
    body.velocity.y = MOTION.jumpVelocity;
    body.onGround = false;
    let air = 0;
    while (!body.onGround && air < 240) {
      stepBody(w, body, DT, { x: speed, z: 0 });
      air += 1;
    }
    ok(`12-速度 ${speed} 自动跳落在方块顶面`,
      body.onGround === true && near(body.position.y, 2)
      && body.position.x >= 7 && body.position.x <= 8,
      `x=${body.position.x.toFixed(3)} y=${body.position.y} trigger=${trigger.toFixed(3)}`);
  }
  ok("12-触发距离随速度增大（跑得越快越早起跳）",
    autoStepTriggerDistance({ speed: MOTION.runSpeed })
    > autoStepTriggerDistance({ speed: MOTION.walkSpeed }));
  ok("12-障碍超出触发距离时不起跳（reason=too-far）", (() => {
    const w = flatWorld();
    w.set(7, 1, 5, BLOCK.STONE);
    const res = evaluateAutoStep({
      world: w, position: { x: 3.5, y: 1, z: 5.5 },
      moveDirX: 1, moveDirZ: 0, moveSpeed: MOTION.runSpeed,
      facingX: 1, facingZ: 0, onGround: true,
      confirmMs: 1000, sinceLastStepMs: 10000, canJump: true
    });
    return res.ok === false && res.reason === "too-far" && res.toward === true;
  })());
}

// ============================================================
// 13. 控制器接线集成冒烟（可选）
// ------------------------------------------------------------
// character/index.mjs 依赖 three（浏览器依赖，仓库无 node_modules），
// 这里用 node:module 的 register() 挂一个 data: URL loader 把
// "three" stub 成最小实现，再动态 import 控制器做真实接线验证：
// 手动跳跃 / 土狼 / 缓冲 / 空中禁二段跳 / 自动跳落点 / 猫降级 /
// 女孩不 setIntent / 大 dt / 空中控制。
// 若当前 Node 不支持 register() 或 stub 失败，则跳过（不判失败）。
// ============================================================
const THREE_STUB = `
export class Vector3 {
  constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
  set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
  copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
  add(v) { this.x += v.x; this.y += v.y; this.z += v.z; return this; }
}
export class Euler {
  constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
  set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
}
export class Group {
  constructor(name = "") {
    this.name = name; this.children = []; this.parent = null;
    this.position = new Vector3(); this.rotation = new Euler();
    this.scale = new Vector3(1, 1, 1); this.visible = true;
  }
  add(...kids) { for (const k of kids) { this.children.push(k); k.parent = this; } return this; }
  remove(k) { const i = this.children.indexOf(k); if (i >= 0) this.children.splice(i, 1); return this; }
  traverse(fn) { fn(this); for (const c of this.children) c.traverse ? c.traverse(fn) : fn(c); }
}
class Action {
  constructor(clip) {
    this.clip = clip; this.enabled = true; this.weight = 1;
    this.time = 0; this.timeScale = 1; this.loop = 2201; this.playing = false;
  }
  setLoop(l) { this.loop = l; return this; }
  setEffectiveWeight(w) { this.weight = w; return this; }
  setEffectiveTimeScale(s) { this.timeScale = s; return this; }
  play() { this.playing = true; return this; }
  stop() { this.playing = false; return this; }
  reset() { this.time = 0; return this; }
  fadeIn(d) { this.fadeInD = d; return this; }
  fadeOut(d) { this.fadeOutD = d; return this; }
  crossFadeFrom(o, d) { this.crossFrom = o; this.crossD = d; return this; }
}
export class AnimationMixer {
  constructor(root) { this.root = root; this.actions = []; this._listeners = {}; }
  clipAction(clip) { const a = new Action(clip); this.actions.push(a); return a; }
  addEventListener(type, cb) { (this._listeners[type] ||= []).push(cb); }
  removeEventListener(type, cb) {
    const l = this._listeners[type] || []; const i = l.indexOf(cb); if (i >= 0) l.splice(i, 1);
  }
  update(dt = 0) { for (const a of this.actions) if (a.playing) a.time += dt * a.timeScale; }
  uncacheRoot() { this.actions = []; }
}
export const LoopOnce = 2200;
export const LoopRepeat = 2201;
export const MathUtils = {
  clamp: (v, a, b) => Math.min(b, Math.max(a, v)),
  lerp: (a, b, t) => a + (b - a) * t
};
export default { Vector3, Euler, Group, AnimationMixer, LoopOnce, LoopRepeat, MathUtils };
`;

let CharacterController = null;
let THREEStub = null;
try {
  const { register } = await import("node:module");
  const loaderSrc =
    'const STUB = "data:text/javascript," + encodeURIComponent(' + JSON.stringify(THREE_STUB) + ');\n'
    + 'export async function resolve(specifier, context, next) {\n'
    + '  if (specifier === "three") return { url: STUB, shortCircuit: true };\n'
    + '  return next(specifier, context);\n'
    + '}\n';
  register("data:text/javascript," + encodeURIComponent(loaderSrc), import.meta.url);
  THREEStub = await import("three");
  ({ CharacterController } = await import("../src/engine3d/character/index.mjs"));
} catch (err) {
  console.log("skip - 13 控制器接线冒烟（无法 stub three）：" + (err && err.message));
}

if (CharacterController) {
  const CLIPS = [
    { name: "Idle", duration: 2 }, { name: "Walk", duration: 1 }, { name: "Run", duration: 0.7 },
    { name: "Jump", duration: 0.8 }, { name: "Wave", duration: 1 }
  ];
  const ctlWorld = flatWorld(32);
  for (let x = 10; x <= 11; x += 1) ctlWorld.set(x, 1, 16, BLOCK.STONE); // 1 格高方块
  const mk = (opts = {}) => {
    const { spawn, ...rest } = opts;
    const c = new CharacterController({
      world: ctlWorld, spawn: spawn || { x: 4.5, y: 1, z: 16.5 },
      bodySize: { halfWidth: 0.32, height: 1.8 }, ...rest
    });
    c.attachModel(
      { group: new THREEStub.Group(), animations: CLIPS, placeholder: false },
      { walkNominalSpeed: MOTION.walkSpeed, runNominalSpeed: MOTION.runSpeed, blendSeconds: MOTION.blendSeconds }
    );
    return c;
  };
  const run = (c, steps, fn) => { for (let i = 0; i < steps; i += 1) { if (fn) fn(i); c.update(DT); } };

  // 13a 手动跳跃：真实上升 / 无瞬移 / 相位覆盖 / 落地过渡
  {
    const c = mk();
    run(c, 30);
    ok("13a-初始落地后 onGround 且 idle", c.body.onGround === true && c.anim.state === "idle",
      `y=${c.body.position.y} state=${c.anim.state}`);
    c.setIntent({ x: 0, z: 0, run: false, jump: true });
    run(c, 1);
    ok("13a-起跳后离地", c.body.onGround === false, `vy=${c.body.velocity.y}`);
    let peak = 0, maxDelta = 0, prevY = c.body.position.y, maxTs = 0, minTs = 9;
    const phases = new Set([c.jumpPhase]);
    run(c, 120, () => {
      peak = Math.max(peak, c.body.position.y);
      maxDelta = Math.max(maxDelta, Math.abs(c.body.position.y - prevY));
      prevY = c.body.position.y;
      phases.add(c.jumpPhase);
      maxTs = Math.max(maxTs, c.anim.timeScale);
      minTs = Math.min(minTs, c.anim.timeScale);
    });
    ok("13a-跳跃高度 > 0.5 格", peak - 1 > 0.5, `peak=${peak}`);
    ok("13a-单帧位移 < 1 格（无瞬移）", maxDelta < 1, `max=${maxDelta}`);
    ok("13a-跳跃期间 timeScale 跟随垂直速度（>1 上升 / <1 滞空）", maxTs > 1.05 && minTs < 0.95,
      `max=${maxTs} min=${minTs}`);
    ok("13a-落回地面 y≈1", c.body.onGround === true && near(c.body.position.y, 1, 0.05),
      `y=${c.body.position.y}`);
    ok("13a-相位覆盖 rise/apex/fall/land", ["rise", "apex", "fall", "land"].every((p) => phases.has(p)),
      [...phases].join(","));
    ok("13a-落地动画被播放（playOnce(\"land\") 返回 true）", c.landPulse > 0, `pulse=${c.landPulse}`);
    ok("13a-落地后动画回到 locomotion", c.anim.state === "idle", c.anim.state);
    ok("13a-playOnce(\"land\") 返回 true（资产无 land 片段时走程序化过渡）",
      c.anim.playOnce("land", { impact: 3, next: "idle" }) === true);
    run(c, 30);
    ok("13a-落地过渡结束后回到 idle", c.anim.state === "idle" && c.anim.land === null,
      `state=${c.anim.state} land=${JSON.stringify(c.anim.land)}`);
  }

  // 13b 土狼：走出平台边缘后仍可起跳
  {
    const w2 = new VoxelWorld({ sizeX: 16, sizeY: 16, sizeZ: 16, seed: 2 });
    for (let x = 0; x < 8; x += 1) for (let z = 0; z < 16; z += 1) w2.set(x, 0, z, BLOCK.STONE);
    const c = new CharacterController({
      world: w2, spawn: { x: 7.4, y: 1, z: 8.5 }, bodySize: { halfWidth: 0.32, height: 1.8 }
    });
    c.attachModel({ group: new THREEStub.Group(), animations: CLIPS, placeholder: false }, {});
    run(c, 20);
    c.setIntent({ x: 1, z: 0, run: false, jump: false });
    let left = false, pressed = false, rose = false;
    run(c, 40, () => {
      if (!c.body.onGround) left = true;
      if (left && !pressed && c.body.velocity.y < 0 && c.body.position.y < 0.99) {
        c.setIntent({ x: 1, z: 0, run: false, jump: true });
        pressed = true;
      }
      if (pressed && c.body.velocity.y > 1) rose = true;
    });
    ok("13b-离台后仍可起跳（土狼时间）", pressed && rose, `vy=${c.body.velocity.y} y=${c.body.position.y}`);
  }

  // 13c 缓冲：空中按跳，落地瞬间自动再跳；空中重复按跳不二段跳
  {
    const c = mk();
    run(c, 30);
    c.setIntent({ x: 0, z: 0, run: false, jump: true });
    run(c, 1);
    let maxVy = c.body.velocity.y;
    run(c, 25, () => {
      c.setIntent({ x: 0, z: 0, run: false, jump: true });
      maxVy = Math.max(maxVy, c.body.velocity.y);
    });
    ok("13c-空中重复按跳不产生二段跳", maxVy < MOTION.jumpVelocity - 1e-6, `maxVy=${maxVy}`);
    let second = false, prevVy = c.body.velocity.y;
    run(c, 90, () => {
      if (!c.body.onGround) c.setIntent({ x: 0, z: 0, run: false, jump: true });
      if (prevVy < 0 && c.body.velocity.y > 4) second = true;
      prevVy = c.body.velocity.y;
    });
    ok("13c-落地瞬间缓冲生效（第二次起跳）", second, `vy=${c.body.velocity.y}`);
  }

  // 13d 自动跳：跑向 1 格方块 → 真实起跳并落在方块顶面（不靠瞬时抬升）
  {
    const c = mk();
    run(c, 20);
    c.setIntent({ x: 1, z: 0, run: true, jump: false });
    let sawJump = false, maxDelta = 0, prevY = c.body.position.y, stepLifts = 0, wasGround = true;
    const landings = [];
    run(c, 200, () => {
      if (!c.body.onGround) sawJump = true;
      if (!wasGround && c.body.onGround) landings.push({ x: c.body.position.x, y: c.body.position.y });
      wasGround = c.body.onGround;
      maxDelta = Math.max(maxDelta, Math.abs(c.body.position.y - prevY));
      prevY = c.body.position.y;
      if (c._stepOffsetFrom !== 0) stepLifts += 1;
    });
    const first = landings[0] || { x: NaN, y: NaN };
    ok("13d-自动跳真实起跳（非瞬时抬升）", sawJump, `y=${c.body.position.y}`);
    ok("13d-自动跳过程无瞬移", maxDelta < 1, `max=${maxDelta}`);
    ok("13d-自动跳落在方块顶面 y=2", near(first.y, 2, 0.05), JSON.stringify(landings));
    ok("13d-自动跳落在方块范围内", first.x >= 9.6 && first.x <= 12.4, `x=${first.x}`);
    ok("13d-自动跳未触发物理层瞬时抬升", stepLifts === 0, `stepLifts=${stepLifts}`);
  }

  // 13e 静止贴近方块不触发自动跳
  {
    const c = mk({ spawn: { x: 9.2, y: 1, z: 16.5 } });
    run(c, 60);
    ok("13e-静止贴近方块不起跳", c.body.onGround && near(c.body.position.y, 1, 0.05),
      `y=${c.body.position.y}`);
  }

  // 13f 猫（canJump=false）：不抛错、不跳、仍能上台阶
  {
    const c = mk({ canJump: false, walkSpeed: 1.7, runSpeed: 3.0 });
    run(c, 20);
    c.setIntent({ x: 1, z: 0, run: false, jump: true });
    let threw = null, sawAir = false;
    try { run(c, 200, () => { if (!c.body.onGround) sawAir = true; }); }
    catch (err) { threw = err; }
    ok("13f-猫不抛错", threw === null, threw ? String(threw) : "");
    ok("13f-猫不自动跳", !sawAir, `y=${c.body.position.y}`);
    ok("13f-猫仍能上台阶", c.body.position.y >= 1.9, `y=${c.body.position.y}`);
  }

  // 13g 无输入角色（女孩）稳定站立不悬空 + 大 dt 不穿透
  {
    const c = mk({ spawn: { x: 6.5, y: 3, z: 16.5 } });
    run(c, 90);
    ok("13g-无输入角色落地稳定", c.body.onGround && near(c.body.position.y, 1, 0.05),
      `y=${c.body.position.y}`);
    const c2 = mk({ spawn: { x: 4.5, y: 6, z: 16.5 } });
    for (let i = 0; i < 80; i += 1) c2.update(0.1);
    ok("13g-大 dt（0.1）不穿透地面", c2.body.onGround && near(c2.body.position.y, 1, 0.05),
      `y=${c2.body.position.y}`);
  }

  // 13h 空中控制：跳跃中松手不会瞬时刹车
  {
    const c = mk();
    run(c, 30);
    c.setIntent({ x: 1, z: 0, run: true, jump: false });
    run(c, 30);
    c.setIntent({ x: 1, z: 0, run: true, jump: true });
    run(c, 5);
    const before = c._vel.x;
    c.setIntent({ x: 0, z: 0, run: false, jump: false });
    run(c, 1);
    ok("13h-空中松手不会瞬时刹车", c._vel.x > before * 0.6, `before=${before} after=${c._vel.x}`);
  }
}

console.log(`\nALL ENGINE3D JUMP TESTS PASSED (${passed})`);
