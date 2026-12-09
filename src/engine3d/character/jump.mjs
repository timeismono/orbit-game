// ============================================================
// ORBIT 3.0 · engine3d/character/jump
// 职责：跳跃相位机（TAKEOFF / RISE / APEX / FALL / LAND）、
// 土狼时间（coyote）、跳跃缓冲（buffer）、自动跨越（自动跳）
// 判定。纯逻辑（不依赖 three），可在 Node 里直接单测。
// 依赖方向：config（集中调参表）、voxel（方块固体/液体判定）。
// 阶段：第 20.3B —— 角色运动与跳跃。
// ------------------------------------------------------------
// 设计要点：
//   1. 相位由「真实垂直速度 + 真实高度变化」驱动，禁止按时间硬切；
//   2. 空中按跳进入缓冲，落地瞬间缓冲仍有效则立即起跳；
//   3. 一次离地只允许一次起跳（土狼时间在真正起跳后立即作废）；
//   4. 自动跨越八条件全部满足才允许触发，半砖/小台阶走平滑
//      抬升，满 1 格才走真实起跳流程。
// ============================================================
import { TUNING } from "../config/tuning.mjs";
import { isLiquid, isSolid } from "../voxel/index.mjs";

/** 跳跃相位枚举。 */
export const JUMP_PHASE = Object.freeze({
  /** 起跳：离地瞬间。 */
  TAKEOFF: "takeoff",
  /** 上升：垂直速度高于 riseExitSpeed。 */
  RISE: "rise",
  /** 滞空：垂直速度绝对值不超过 apexSpeed。 */
  APEX: "apex",
  /** 下降。 */
  FALL: "fall",
  /** 落地：触地那一帧（地面静止态同样用 LAND 表示）。 */
  LAND: "land"
});

/** 浮点容差（格）。 */
const EPS = 1e-3;
/** 整块方块高度（格）：达到该高度即视为「满格」，必须走真实起跳。 */
const FULL_BLOCK_HEIGHT = TUNING.motion.blockHeight ?? 1;
/**
 * 以下自动跳几何常量优先取自 TUNING（20.3B 单一来源），
 * TUNING 尚未提供时使用同义回退值（待 Lead 迁入 config/tuning.mjs）：
 *   motion.blockHeight=1、motion.autoStep.triggerMin=0.45、
 *   motion.autoStep.triggerMax=3.2、motion.autoStep.triggerTolerance=0.15、
 *   motion.autoStep.descendBias=0.025、motion.autoStep.facingMinDot=0.5、
 *   motion.autoStep.minSpeed=0.05、motion.autoStep.probeStep=0.25
 */
const AUTO = TUNING.motion.autoStep || {};
/** 自动跳触发距离下限/上限（格）。 */
const TRIGGER_MIN = AUTO.triggerMin ?? 0.45;
const TRIGGER_MAX = AUTO.triggerMax ?? 3.2;
/** 触发距离容差（格）：提前一帧触发即可，避免高速时错过窗口。 */
const TRIGGER_TOLERANCE = AUTO.triggerTolerance ?? 0.15;
/**
 * 离散积分的落点偏差（秒）：物理层用半隐式欧拉积分，实际回到目标
 * 高度的时刻比解析解略早，触发距离要按离散时刻算才不会落偏。
 */
const DISCRETE_DESCEND_BIAS = AUTO.descendBias ?? 0.025;

/**
 * 自动跳触发距离（格）：障碍近侧面距角色中心多远时起跳，才能让角色
 * 「落」在目标方块顶面上而不是飞过头。
 * 推导：标准跳跃回落时越过 h 格高度的时刻 tDesc = (v+√(v²-2gh))/g，
 * 起跳后的水平位移 = speed × tDesc；减去半块宽度即让落点落在方块中心。
 * @param {object} [o]
 * @param {number} [o.speed] 当前水平速度
 * @param {number} [o.jumpVelocity] 默认 TUNING.motion.jumpVelocity
 * @param {number} [o.gravity] 重力绝对值（默认取 TUNING）
 * @param {number} [o.blockHeight] 目标高度（默认整块）
 * @returns {number} 触发距离；跳不到该高度时返回 Infinity
 */
export function autoStepTriggerDistance({
  speed = 0,
  jumpVelocity = TUNING.motion.jumpVelocity,
  gravity = Math.abs(TUNING.motion.gravity),
  blockHeight = FULL_BLOCK_HEIGHT,
  tolerance = TRIGGER_TOLERANCE
} = {}) {
  if (!(speed > 0)) return 0;
  const disc = jumpVelocity * jumpVelocity - 2 * gravity * blockHeight;
  if (!(disc > 0)) return Infinity; // 这一跳够不到目标高度
  const tDescend = (jumpVelocity + Math.sqrt(disc)) / gravity - DISCRETE_DESCEND_BIAS;
  const raw = speed * Math.max(0, tDescend) - blockHeight / 2;
  return Math.min(TRIGGER_MAX, Math.max(TRIGGER_MIN, raw)) + tolerance;
}

/**
 * 障碍探测余量（格）：沿移动方向向前扫描多远寻找障碍。
 * 推导自 TUNING：确认时长 confirmMs 内以奔跑速度跑完的距离
 * + 奔跑速度下的自动跳触发距离，保证「跑向方块」时确认条件
 * 能在到达触发距离之前满足（否则会被物理层的瞬时抬升截胡）。
 */
const PROBE_MARGIN = Math.max(
  0.4,
  (TUNING.motion.autoStep.confirmMs / 1000) * TUNING.motion.runSpeed
    + autoStepTriggerDistance({ speed: TUNING.motion.runSpeed })
);
/** 障碍扫描步进（格）。 */
const PROBE_STEP = AUTO.probeStep ?? 0.25;
/** 朝向判定下限：移动方向与障碍方向夹角的余弦下限（cos 60°）。 */
const FACING_MIN_DOT = AUTO.facingMinDot ?? 0.5;
/** 触发自动跨越所需的最小水平速度（单位/秒）。 */
const MIN_AUTO_SPEED = AUTO.minSpeed ?? 0.05;

/**
 * 创建跳跃状态。
 * @returns {{
 *   phase: string, airborne: boolean, sinceAirborne: number,
 *   coyoteMs: number, bufferedMs: number, apexReached: boolean,
 *   height: number, peakHeight: number, lastLandedAt: number,
 *   time: number, takeoffY: number, jumpedThisAir: boolean
 * }}
 */
export function createJumpState(now = 0) {
  return {
    /** 当前相位（地面静止态 = LAND）。 */
    phase: JUMP_PHASE.LAND,
    /** 是否在空中。 */
    airborne: false,
    /** 离地已过毫秒数。 */
    sinceAirborne: 0,
    /** 剩余土狼时间（毫秒）：离地后仍允许起跳的宽限期。 */
    coyoteMs: 0,
    /** 剩余跳跃缓冲（毫秒）：空中提前按跳的保留时长。 */
    bufferedMs: 0,
    /** 本次离地是否已越过顶点。 */
    apexReached: false,
    /** 当前高度（相对起跳点，格）。 */
    height: 0,
    /** 本次跳跃最高点（相对起跳点，格）。 */
    peakHeight: 0,
    /** 最近一次落地时刻（毫秒，未落地为 -1）。 */
    lastLandedAt: -1,
    /** 内部时钟（毫秒）。 */
    time: now,
    /** 起跳点脚底高度（格）。 */
    takeoffY: 0,
    /** 本次离地是否已经真正起跳（防止空中重复起跳）。 */
    jumpedThisAir: false
  };
}

/**
 * 登记一次跳跃按下（写入跳跃缓冲）。
 * @param {object} state 跳跃状态
 * @param {number} [now] 当前时刻（毫秒）
 */
export function pressJump(state, now = state.time) {
  return {
    ...state,
    time: Math.max(state.time, now),
    bufferedMs: TUNING.motion.jumpBufferMs
  };
}

/**
 * 消耗跳跃缓冲：真正起跳时调用（作废土狼时间与缓冲，防止空中二段跳）。
 */
export function consumeJump(state) {
  return {
    ...state,
    bufferedMs: 0,
    coyoteMs: 0,
    jumpedThisAir: true,
    apexReached: false,
    height: 0,
    peakHeight: 0
  };
}

/**
 * 推进跳跃相位机。
 * @param {object} state 当前状态（不会被原地修改，返回新对象）
 * @param {object} p
 * @param {number} p.vy 真实垂直速度（单位/秒，向上为正）
 * @param {number} p.dt 帧时长（秒）
 * @param {boolean} p.onGround 当前是否接地（来自物理解算）
 * @param {boolean} [p.landed] 本帧是否刚刚触地
 * @param {number} [p.y] 当前脚底高度（格），用于真实高度积分
 * @param {number} [p.takeoffY] 起跳点脚底高度（格）
 * @returns {object} 新状态
 */
export function updateJumpPhase(state, { vy = 0, dt = 0, onGround = false, landed = false, y = null, takeoffY = null } = {}) {
  const s = { ...state };
  const motion = TUNING.motion;
  const dtMs = Math.max(0, dt * 1000);
  s.time = (state.time || 0) + dtMs;
  if (s.bufferedMs > 0) s.bufferedMs = Math.max(0, s.bufferedMs - dtMs);

  const wasAirborne = s.airborne;

  // --- 落地（触地那一帧） -------------------------------------
  if (landed || (wasAirborne && onGround)) {
    s.lastLandedAt = s.time;
    s.phase = JUMP_PHASE.LAND;
    s.height = 0;
    s.coyoteMs = 0;
    if (!onGround) {
      // 落地瞬间被跳跃缓冲唤起：直接进入起跳相位。
      s.airborne = true;
      s.sinceAirborne = 0;
      s.phase = JUMP_PHASE.TAKEOFF;
      s.jumpedThisAir = true;
      s.apexReached = false;
      s.takeoffY = takeoffY != null ? takeoffY : (y != null ? y : s.takeoffY);
      s.height = y != null ? y - s.takeoffY : 0;
      s.peakHeight = s.height;
    } else {
      s.airborne = false;
      s.sinceAirborne = 0;
      s.jumpedThisAir = false;
    }
    return s;
  }

  // --- 地面静止 ------------------------------------------------
  if (onGround) {
    s.airborne = false;
    s.sinceAirborne = 0;
    s.coyoteMs = 0;
    s.height = 0;
    s.phase = JUMP_PHASE.LAND;
    s.jumpedThisAir = false;
    return s;
  }

  // --- 空中 ----------------------------------------------------
  if (!wasAirborne) {
    // 刚刚离地：起跳相位；土狼时间只在「非主动起跳」的离地时武装。
    s.airborne = true;
    s.sinceAirborne = 0;
    s.phase = JUMP_PHASE.TAKEOFF;
    s.apexReached = false;
    s.height = 0;
    s.peakHeight = 0;
    s.takeoffY = takeoffY != null ? takeoffY : (y != null ? y : s.takeoffY);
    s.coyoteMs = s.jumpedThisAir ? 0 : motion.coyoteMs;
  } else {
    s.sinceAirborne += dtMs;
    if (s.coyoteMs > 0) s.coyoteMs = Math.max(0, s.coyoteMs - dtMs);
    // 真实高度积分（优先用真实脚底高度，缺失时用速度积分）。
    if (y != null) s.height = y - s.takeoffY;
    else s.height += vy * dt;
    if (s.height > s.peakHeight) s.peakHeight = s.height;
    // 相位推进（由真实垂直速度驱动）。
    if (s.phase === JUMP_PHASE.TAKEOFF) {
      if (vy > motion.riseExitSpeed) s.phase = JUMP_PHASE.RISE;
      else if (vy < -motion.apexSpeed) s.phase = JUMP_PHASE.FALL;
    } else if (s.phase === JUMP_PHASE.RISE) {
      if (Math.abs(vy) <= motion.apexSpeed) {
        s.phase = JUMP_PHASE.APEX;
        s.apexReached = true;
      } else if (vy < -motion.apexSpeed) {
        s.phase = JUMP_PHASE.FALL;
        s.apexReached = true;
      }
    } else if (s.phase === JUMP_PHASE.APEX) {
      if (vy < -motion.apexSpeed) {
        s.phase = JUMP_PHASE.FALL;
        s.apexReached = true;
      } else if (vy > motion.riseExitSpeed) {
        s.phase = JUMP_PHASE.RISE;
      }
    }
  }
  return s;
}

/**
 * 起跳许可判定（土狼时间 + 跳跃缓冲）。
 * @param {object} state 跳跃状态
 * @param {object} p
 * @param {boolean} [p.jumpPressed] 本帧是否有新的跳跃按下
 * @param {boolean} [p.onGround] 当前是否接地
 * @param {number} [p.coyoteMs] 土狼时间（毫秒），缺省取 state.coyoteMs
 * @param {number} [p.bufferMs] 跳跃缓冲（毫秒），缺省取 state.bufferedMs
 * @returns {boolean}
 */
export function canStartJump(state, { jumpPressed = false, onGround = false, coyoteMs = null, bufferMs = null } = {}) {
  const coyote = coyoteMs == null ? (state.coyoteMs || 0) : coyoteMs;
  const buffer = bufferMs == null ? (state.bufferedMs || 0) : bufferMs;
  // 必须真的有「按下」或仍有效的缓冲。
  if (!jumpPressed && !(buffer > 0)) return false;
  // 必须接地，或处于土狼时间宽限期内（走下悬崖后的一小段时间）。
  return !!(onGround || coyote > 0);
}

// ------------------------------------------------------------
// 自动跨越（自动跳）判定
// ------------------------------------------------------------

function makeProbes(world, solidAt) {
  const solid = solidAt || ((x, y, z) => {
    if (x < 0 || z < 0 || x >= world.sizeX || z >= world.sizeZ) return true;
    if (y < 0) return false;
    return isSolid(world.get(x, y, z));
  });
  const block = (x, y, z) => {
    if (x < 0 || z < 0 || x >= world.sizeX || z >= world.sizeZ) return true;
    if (y < 0) return false;
    const id = world.get(x, y, z);
    return isSolid(id) || isLiquid(id);
  };
  return { solid, block };
}

function failResult(reason, extra = {}) {
  return {
    obstacle: false,
    reason,
    direction: { x: 0, z: 0 },
    probeCell: null,
    distance: Infinity,
    height: 0,
    lift: 0,
    from: 0,
    to: 0,
    cell: null,
    landing: null,
    standable: false,
    headroomOk: false,
    withinMaxHeight: false,
    ...extra
  };
}

/**
 * 前方障碍探测：返回跨越所需的抬升高度、目标方块与落点。
 * 沿移动方向做短程扫描（ray march），取第一个「脚底之上有阻挡」
 * 的列；纯查询，不修改任何状态。
 * @param {object} o
 * @param {object} o.world 体素世界（需支持 get/sizeX/sizeY/sizeZ）
 * @param {{x:number,y:number,z:number}} o.position 脚底中心
 * @param {number} o.dirX 探测方向 X（不必归一）
 * @param {number} o.dirZ 探测方向 Z
 * @param {number} [o.halfWidth=0.32]
 * @param {number} [o.bodyHeight=1.8]
 * @param {number} [o.maxHeight] 默认 TUNING.motion.autoStep.maxHeight
 * @param {number} [o.headroom] 默认 TUNING.motion.autoStep.headroom
 * @param {number} [o.landingRadius] 默认 TUNING.motion.autoStep.landingRadius
 * @param {number} [o.probeMargin] 探测余量（默认由 TUNING 推导）
 * @param {Function} [o.solidAt] 自定义实体判定
 * @returns {object} 障碍信息
 */
export function stepHeightFromObstacle({
  world,
  position,
  dirX = 0,
  dirZ = 0,
  halfWidth = 0.32,
  bodyHeight = 1.8,
  maxHeight = TUNING.motion.autoStep.maxHeight,
  headroom = TUNING.motion.autoStep.headroom,
  landingRadius = TUNING.motion.autoStep.landingRadius,
  probeMargin = PROBE_MARGIN,
  solidAt = null
} = {}) {
  const feet = position.y;
  const len = Math.hypot(dirX, dirZ);
  if (!(len > 1e-6)) return failResult("no-direction", { from: feet, to: feet });

  const ux = dirX / len, uz = dirZ / len;
  const { solid, block } = makeProbes(world, solidAt);
  const maxProbe = halfWidth + probeMargin;
  const marchSteps = Math.max(1, Math.ceil(maxProbe / PROBE_STEP));
  const yStart = Math.floor(feet + EPS);
  const yEnd = Math.min((world.sizeY || 64) - 1, yStart + Math.ceil(bodyHeight) + 1);

  // 沿移动方向扫描：第一个「脚底之上有阻挡」的列即障碍。
  let hit = null;
  for (let i = 1; i <= marchSteps; i += 1) {
    const t = (i / marchSteps) * maxProbe;
    const cx = Math.floor(position.x + ux * t);
    const cz = Math.floor(position.z + uz * t);
    let blockY = null;
    for (let y = yStart; y <= yEnd; y += 1) {
      if (block(cx, y, cz)) { blockY = y; break; }
    }
    if (blockY === null) continue;
    // 连续阻挡段的高度（> 1 格即不可自动跨越）。
    let topY = blockY;
    while (topY + 1 <= yEnd && block(cx, topY + 1, cz)) topY += 1;
    hit = { cx, cz, blockY, topY, obstacleTop: topY + 1, distance: t };
    break;
  }
  if (!hit) {
    return failResult("no-obstacle", { from: feet, to: feet, direction: { x: ux, z: uz } });
  }

  const { cx, cz, obstacleTop, distance } = hit;
  const height = obstacleTop - feet;
  const withinMaxHeight = height <= maxHeight + EPS;
  // 射线真正进入障碍格的时刻（格）：沿方向逐轴求交，取较大者。
  const enterX = ux > EPS ? (cx - position.x) / ux
    : (ux < -EPS ? (cx + 1 - position.x) / ux : -Infinity);
  const enterZ = uz > EPS ? (cz - position.z) / uz
    : (uz < -EPS ? (cz + 1 - position.z) / uz : -Infinity);
  const enter = Math.max(enterX, enterZ);
  const exactDistance = Number.isFinite(enter) ? Math.max(0, enter) : distance;
  // 障碍近侧面到角色中心的水平距离（近似：进入距离减去半身宽）。
  const distanceToFace = Math.max(0, exactDistance - halfWidth);
  const base = {
    obstacle: true,
    direction: { x: ux, z: uz },
    probeCell: { x: cx, z: cz },
    distance: exactDistance,
    distanceToFace,
    height,
    lift: withinMaxHeight ? height : 0,
    from: feet,
    to: obstacleTop,
    withinMaxHeight,
    reason: withinMaxHeight ? "ok" : "too-high"
  };
  if (!withinMaxHeight) {
    return { ...base, cell: null, landing: null, standable: false, headroomOk: false };
  }

  // 目标顶面是否可站立（脚下必须是实体方块）。
  const standable = solid(cx, obstacleTop - 1, cz);
  const headroomOk = hasHeadroom(block, cx, cz, obstacleTop, headroom);
  const cell = standable ? { x: cx, y: obstacleTop - 1, z: cz } : null;
  const landing = (standable && headroomOk)
    ? { x: cx + 0.5, y: obstacleTop, z: cz + 0.5 }
    : findLanding({ solid, block, cx, cz, feet, maxHeight, headroom, landingRadius });

  const reason = !standable ? "not-standable"
    : (!headroomOk && !landing ? "no-headroom" : (!landing ? "no-landing" : "ok"));
  return { ...base, cell, landing, standable, headroomOk, reason };
}

function hasHeadroom(block, cx, cz, top, headroom) {
  for (let i = 0; i < Math.max(0, headroom); i += 1) {
    if (block(cx, top + i, cz)) return false;
  }
  return true;
}

/** 落点搜索：在 landingRadius 内找一个可站立且头部空间足够的落点。 */
function findLanding({ solid, block, cx, cz, feet, maxHeight, headroom, landingRadius }) {
  const radius = Math.max(0, Math.round(landingRadius));
  const maxTop = feet + maxHeight;
  let best = null;
  for (let dz = -radius; dz <= radius; dz += 1) {
    for (let dx = -radius; dx <= radius; dx += 1) {
      if (dx === 0 && dz === 0) continue;
      const x = cx + dx, z = cz + dz;
      // 从「可跨越的最高面」往下找最近的实体顶面。
      let top = null;
      for (let y = Math.floor(maxTop + EPS); y >= Math.floor(feet - maxHeight - EPS); y -= 1) {
        if (solid(x, y, z)) { top = y + 1; break; }
      }
      if (top === null) continue;
      if (top - feet > maxHeight + EPS) continue;
      if (!hasHeadroom(block, x, z, top, headroom)) continue;
      const dist = Math.abs(dx) + Math.abs(dz);
      if (!best || dist < best.dist) best = { x: x + 0.5, y: top, z: z + 0.5, dist };
    }
  }
  return best ? { x: best.x, y: best.y, z: best.z } : null;
}

/**
 * 自动跨越（自动跳）综合判定 —— 八个条件全部满足才允许触发。
 * @param {object} o
 * @param {object} o.world 体素世界
 * @param {{x:number,y:number,z:number}} o.position 脚底中心
 * @param {number} o.moveDirX 实际水平移动方向 X（速度向量，未归一）
 * @param {number} o.moveDirZ 实际水平移动方向 Z
 * @param {number} o.moveSpeed 水平速度大小（单位/秒）
 * @param {number} [o.facingX] 朝向 X（可选；提供时也必须朝向障碍）
 * @param {number} [o.facingZ] 朝向 Z
 * @param {boolean} o.onGround 是否处于有效落地状态
 * @param {number} o.confirmMs 已持续朝障碍移动的毫秒数
 * @param {number} o.sinceLastStepMs 距上次自动跨越的毫秒数
 * @param {boolean} [o.canJump=true] 是否允许起跳（猫为 false）
 * @param {number} [o.halfWidth=0.32]
 * @param {number} [o.bodyHeight=1.8]
 * @param {Function} [o.solidAt]
 * @returns {{ok:boolean, reason:string, step:object|null, toward:boolean,
 *   height:number, needsJump:boolean, canJump:boolean, triggerDistance:number}}
 *   reason 取值：no-movement / no-obstacle / not-facing / too-high /
 *   not-standable / no-headroom / no-landing / not-grounded / cooldown /
 *   not-confirmed / too-far / ok
 */
export function evaluateAutoStep({
  world,
  position,
  moveDirX = 0,
  moveDirZ = 0,
  moveSpeed = 0,
  facingX = null,
  facingZ = null,
  onGround = false,
  confirmMs = 0,
  sinceLastStepMs = Infinity,
  canJump = true,
  halfWidth = 0.32,
  bodyHeight = 1.8,
  maxHeight = TUNING.motion.autoStep.maxHeight,
  headroom = TUNING.motion.autoStep.headroom,
  landingRadius = TUNING.motion.autoStep.landingRadius,
  probeMargin = PROBE_MARGIN,
  solidAt = null
} = {}) {
  const auto = TUNING.motion.autoStep;
  const empty = {
    obstacle: false, reason: "no-movement", height: 0, lift: 0, landing: null,
    direction: { x: 0, z: 0 }, distance: Infinity, distanceToFace: Infinity,
    from: position.y, to: position.y,
    cell: null, standable: false, headroomOk: false, withinMaxHeight: false
  };
  const triggerDistance = autoStepTriggerDistance({ speed: Math.abs(moveSpeed) });
  const out = (reason, step = empty, toward = false) => ({
    ok: false,
    reason,
    step,
    // toward = 角色确实在朝障碍移动（用于累计确认时长）
    toward,
    height: step && step.height ? step.height : 0,
    needsJump: false,
    canJump: !!canJump,
    triggerDistance
  });

  // ① 角色持续朝障碍移动：必须有水平速度输入。
  if (!(Math.abs(moveSpeed) > MIN_AUTO_SPEED) || (moveDirX === 0 && moveDirZ === 0)) {
    return out("no-movement");
  }
  // 探测前方障碍（沿移动方向扫描）。
  const step = stepHeightFromObstacle({
    world, position, dirX: moveDirX, dirZ: moveDirZ,
    halfWidth, bodyHeight, maxHeight, headroom, landingRadius, probeMargin, solidAt
  });
  if (!step.obstacle) return out(step.reason === "no-direction" ? "no-movement" : step.reason, step);

  // ① 朝向判定：移动方向必须指向障碍（不能只是靠近或转视角）。
  const toX = (step.probeCell.x + 0.5) - position.x;
  const toZ = (step.probeCell.z + 0.5) - position.z;
  const toLen = Math.hypot(toX, toZ) || 1;
  const moveLen = Math.hypot(moveDirX, moveDirZ) || 1;
  const dot = (moveDirX / moveLen) * (toX / toLen) + (moveDirZ / moveLen) * (toZ / toLen);
  if (dot < FACING_MIN_DOT) return out("not-facing", step);
  if (facingX != null && facingZ != null) {
    const faceLen = Math.hypot(facingX, facingZ) || 1;
    const faceDot = (facingX / faceLen) * (toX / toLen) + (facingZ / faceLen) * (toZ / toLen);
    if (faceDot < FACING_MIN_DOT) return out("not-facing", step);
  }

  // ② 前方确实存在阻挡（已由 step.obstacle 保证）。
  // ⑧ 障碍高度 ≤ maxHeight（超过 1 格不可自动跨越）。
  if (!step.withinMaxHeight) return out("too-high", step);
  // ③ 目标方块顶部可站立。
  if (!step.standable) return out("not-standable", step);
  // ④ 目标上方头部空间足够。
  if (!step.headroomOk) return out("no-headroom", step);
  // ⑤ 落点合法。
  if (!step.landing) return out("no-landing", step);

  // 以上条件满足即视为「正在朝障碍移动」，确认时长在此累计。
  const toward = true;

  // ⑥ 有效落地状态。
  if (auto.requireGrounded && !onGround) return out("not-grounded", step, toward);
  // ⑦ 冷却：距上次自动跨越需超过 cooldownMs。
  if (!(sinceLastStepMs >= auto.cooldownMs)) return out("cooldown", step, toward);
  // 障碍确认时间：持续朝障碍移动的累计时长。
  if (!(confirmMs >= auto.confirmMs)) return out("not-confirmed", step, toward);

  // 起跳时机：障碍还在「触发距离」之外时先不起跳，等贴近到能落上去
  // 的距离再跳（否则会飞过头）。仍属于「持续朝障碍移动」，确认时长照常累计。
  if (step.distanceToFace > triggerDistance) return out("too-far", step, toward);

  // 满 1 格（整块）才走真实起跳；更低的障碍（半砖/小台阶）走平滑抬升。
  const fullBlock = step.height >= FULL_BLOCK_HEIGHT - EPS;
  return {
    ok: true,
    reason: "ok",
    step,
    toward: true,
    height: step.height,
    // 满 1 格必须走真实起跳流程；半砖/小台阶走平滑抬升。
    needsJump: fullBlock,
    canJump: !!canJump,
    triggerDistance
  };
}
