// ============================================================
// ORBIT 3.0 · engine3d/character
// 职责：角色控制：把输入意图（移动方向/奔跑/跳跃）与点击寻路
// 目标交给 physics 解算，驱动物理体与模型表现；动画状态由
// AnimationController 按运动状态切换。模型来自 AssetManager
// （占位或正式 GLB），控制器与具体模型零耦合：替换模型只换
// modelRoot 与动画片段，物理参数取自资产注册表的碰撞体声明。
// 依赖方向：assets、physics、navigation。
// 阶段：第 20.1 —— 真实实现（替换 20.0 骨架）。
//
// 20.3B（角色运动与跳跃）：
//   - 跳跃接入五相位机（TAKEOFF/RISE/APEX/FALL/LAND，见
//     ./jump.mjs），相位由真实垂直速度与真实高度驱动；
//   - 土狼时间（coyoteMs）与跳跃缓冲（jumpBufferMs）落地；
//   - 自动跨越（自动跳）替代物理层的瞬时抬升：满 1 格走真实
//     起跳流程（有速度、有动画），半砖/小台阶走平滑抬升；
//   - 空中转向（airTurnRate）与空中水平控制（airAccel）；
//   - 男孩/女孩/猫共用同一套代码路径（无性别分支），猫
//     canJump=false 时自动跳退化为台阶抬升。
// ============================================================
import * as THREE from "three";
import { TUNING } from "../config/tuning.mjs";
import { createBody, stepBody } from "../physics/index.mjs";
import { findPath } from "../navigation/index.mjs";
import { AnimationController } from "./animation.mjs";
import {
  JUMP_PHASE, canStartJump, consumeJump, createJumpState,
  evaluateAutoStep, pressJump, updateJumpPhase
} from "./jump.mjs";

export const MODULE = Object.freeze({
  name: "character",
  stage: "20.2C",
  dependsOn: Object.freeze(["assets", "physics", "navigation"])
});

export const CHARACTER_SLOTS = Object.freeze(["boy", "girl", "cat"]);

export const WALK_SPEED = TUNING.motion.walkSpeed;
export const RUN_SPEED = TUNING.motion.runSpeed;
export const JUMP_VELOCITY = TUNING.motion.jumpVelocity;
/** 平滑转向角速度上限（弧度/秒）：杜绝瞬间转身。 */
export const TURN_RATE = TUNING.motion.turnRate;
const PATH_REACH = 0.32;

export class CharacterController {
  /**
   * @param {object} options
   * @param {VoxelWorld} options.world
   * @param {{x,y,z}} options.spawn 脚底出生点（世界坐标）
   * @param {{halfWidth?: number, height?: number}} options.bodySize 取自资产碰撞体
   * @param {number} [options.walkSpeed] 默认 WALK_SPEED（猫咪等可调低）
   * @param {number} [options.runSpeed]
   * @param {number} [options.jumpVelocity]
   * @param {boolean} [options.canJump] 猫咪为 false（不伪造跳跃）
   * @param {number} [options.turnRate] 转向角速度上限
   */
  constructor({ world, spawn, bodySize = {}, walkSpeed = WALK_SPEED, runSpeed = RUN_SPEED,
    jumpVelocity = JUMP_VELOCITY, canJump = true, turnRate = TURN_RATE }) {
    this.world = world;
    this.body = createBody({
      position: { x: spawn.x, y: spawn.y, z: spawn.z },
      halfWidth: bodySize.halfWidth ?? 0.32,
      height: bodySize.height ?? 1.8
    });
    this.walkSpeed = walkSpeed;
    this.runSpeed = runSpeed;
    this.jumpVelocity = jumpVelocity;
    this.canJump = canJump;
    this.turnRate = turnRate;
    this.facing = 0; // 朝向角（弧度，0 = +Z，逆时针为正朝向 +X 侧与 three 一致用 atan2(x,z)）
    this.intent = { x: 0, z: 0, run: false, jump: false };
    this.path = null;       // 点击寻路的剩余路径点
    this.pathIndex = 0;
    this.pathRun = false;   // 寻路时是否奔跑（宠物追赶主人时用）
    this.modelRoot = null;
    this.anim = null;
    this.wasGrounded = true;
    this.landPulse = 0;
    this.lastLanding = null;  // 最近一次着陆 {fallSpeed}（验收/调试用）
    this._vel = { x: 0, z: 0 }; // 平滑后的水平速度（防滑步起停）
    this._airState = "jump";
    this.animState = "idle";
    // --- 20.3B：跳跃相位机 / 自动跨越 ---
    /** 跳跃相位状态（纯逻辑，见 ./jump.mjs）。 */
    this.jump = createJumpState();
    /** 当前跳跃相位（调试/验收读取）。 */
    this.jumpPhase = JUMP_PHASE.LAND;
    /** 跳跃按下边沿（一次按下只触发一次）。 */
    this._jumpPressed = false;
    /** 自动跨越确认时长（毫秒）：持续朝障碍移动的累计时长。 */
    this._autoConfirmMs = 0;
    /** 上次自动跨越的时刻（毫秒，内部时钟）。 */
    this._lastAutoStepAt = -Infinity;
    /** 最近一次自动跨越评估（调试/验收读取）。 */
    this.autoStep = null;
    /** 起跳点脚底高度（格）。 */
    this._takeoffY = spawn.y;
    /** 台阶抬升的视觉补偿（负值 = 模型暂留原高度）。 */
    this._stepOffset = 0;
    this._stepOffsetFrom = 0;
    this._stepOffsetT = 0;
  }

  /** 挂载模型（占位或 GLB）。模型外包一层组供动画子组摆动。 */
  attachModel(loaded, animationConfig = {}) {
    const wrap = new THREE.Group();
    wrap.name = "character-model-wrap";
    const inner = new THREE.Group();
    inner.name = "character-model";
    const model = loaded.group;
    // 朝向约定：注册表 facing 已由 AssetManager 在接入时统一
    // 到 +Z（见 assets 的 applyDefTransform），此处不重复修正。
    inner.add(model);
    wrap.add(inner);
    this.modelRoot = wrap;
    this.anim = new AnimationController(wrap, loaded.animations || [], {
      // 程序化占位动效只允许用于占位模型，正式模型严格区分
      allowProcedural: !!loaded.placeholder,
      blendSeconds: animationConfig.blendSeconds,
      walkNominalSpeed: animationConfig.walkNominalSpeed,
      runNominalSpeed: animationConfig.runNominalSpeed,
      jumpVelocity: this.jumpVelocity
    });
    this.modelPlaceholder = !!loaded.placeholder;
    this.modelFallback = !!loaded.fallback;
    this._animationConfig = animationConfig || {};
    this._syncModel();
    return wrap;
  }

  /**
   * 热替换模型（20.2C LOD 切换）：复用既有 wrap/inner 包装
   * （位置/朝向/物理体完全不动），仅换 inner 内的模型组并
   * 重建 AnimationController，再把旧动画状态（移动状态 +
   * 当前片段播放时间）转移到新控制器，保证 LOD 切换不重置
   * 动作、不跳位、不改尺寸（各档同原点同比例由资产保证）。
   * 旧模型几何/材质为缓存共享资源，此处只摘除不释放。
   */
  swapModel(loaded, animationConfig = null) {
    if (!this.modelRoot || !this.anim) return false;
    const cfg = animationConfig || this._animationConfig || {};
    const snap = this.anim.snapshotState ? this.anim.snapshotState() : null;
    this.anim.dispose();
    const inner = this.modelRoot.children[0];
    if (!inner) return false;
    while (inner.children.length) inner.remove(inner.children[0]);
    inner.add(loaded.group);
    this.anim = new AnimationController(this.modelRoot, loaded.animations || [], {
      allowProcedural: !!loaded.placeholder,
      blendSeconds: cfg.blendSeconds,
      walkNominalSpeed: cfg.walkNominalSpeed,
      runNominalSpeed: cfg.runNominalSpeed,
      jumpVelocity: this.jumpVelocity
    });
    if (snap) this.anim.restoreState(snap);
    this.modelPlaceholder = !!loaded.placeholder;
    this.modelFallback = !!loaded.fallback;
    this._animationConfig = cfg;
    return true;
  }

  /** 设置移动意图（摇杆/键盘，x/z 为世界系期望方向，模长 ≤1）。 */
  setIntent({ x = 0, z = 0, run = false, jump = false } = {}) {
    const prevJump = this.intent.jump;
    this.intent = { x, z, run, jump };
    // 跳跃按下的边沿：一次按下只登记一次（空中按跳进缓冲，不重复起跳）。
    if (jump && !prevJump) this._jumpPressed = true;
    if (x !== 0 || z !== 0) this.cancelPath();
  }

  /** 点击寻路：给定世界目标点（地面命中点），返回寻路结果。 */
  moveTo(point) {
    const start = { x: Math.floor(this.body.position.x), z: Math.floor(this.body.position.z) };
    const goal = { x: Math.floor(point.x), z: Math.floor(point.z) };
    const result = findPath(this.world, start, goal);
    if (!result.ok) return result;
    this.path = result.path;
    this.pathIndex = 0;
    return { ok: true, points: result.path.length };
  }

  cancelPath() { this.path = null; this.pathIndex = 0; }
  get followingPath() { return !!this.path; }

  /** 瞬移（调试/测试与出生点校正用，不作为 gameplay 移动手段）。 */
  teleport(x, y, z) {
    this.body.position.x = x;
    this.body.position.y = y;
    this.body.position.z = z;
    this.body.velocity.y = 0;
    this.body.onGround = false;
    this._vel.x = 0;
    this._vel.z = 0;
    this.cancelPath();
    // 位置被重置：跳跃相位机与自动跨越确认一并重置。
    this.jump = createJumpState();
    this.jumpPhase = JUMP_PHASE.LAND;
    this._autoConfirmMs = 0;
    this._lastAutoStepAt = -Infinity;
    this._stepOffset = 0;
    this._stepOffsetFrom = 0;
    this._stepOffsetT = 0;
    this._syncModel();
  }

  update(dt) {
    const body = this.body;
    const motion = TUNING.motion;
    let wishX = 0, wishZ = 0;
    let running = false;

    if (this.path && this.pathIndex < this.path.length) {
      const target = this.path[this.pathIndex];
      const dx = target.x - body.position.x;
      const dz = target.z - body.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < PATH_REACH) {
        this.pathIndex += 1;
        if (this.pathIndex >= this.path.length) this.cancelPath();
      } else {
        const ps = this.pathRun ? this.runSpeed : this.walkSpeed;
        wishX = (dx / dist) * ps;
        wishZ = (dz / dist) * ps;
        if (this.pathRun) running = true;
      }
    }
    if (this.intent.x !== 0 || this.intent.z !== 0) {
      const speed = this.intent.run ? this.runSpeed : this.walkSpeed;
      const len = Math.hypot(this.intent.x, this.intent.z) || 1;
      wishX = (this.intent.x / len) * speed * Math.min(1, len);
      wishZ = (this.intent.z / len) * speed * Math.min(1, len);
      running = this.intent.run;
    }

    // --- 跳跃输入：登记缓冲（空中按跳由此进入缓冲） -----------
    if (this._jumpPressed) {
      this._jumpPressed = false;
      this.jump = pressJump(this.jump);
    }
    this.intent.jump = false;

    // --- 水平速度平滑（地面/空中不同加速度） -------------------
    const accel = (body.onGround ? motion.groundAccel : motion.airAccel) * dt;
    this._vel.x = approach(this._vel.x, wishX, accel);
    this._vel.z = approach(this._vel.z, wishZ, accel);
    if (Math.abs(this._vel.x) < 0.01 && wishX === 0) this._vel.x = 0;
    if (Math.abs(this._vel.z) < 0.01 && wishZ === 0) this._vel.z = 0;

    // --- 自动跨越（自动跳）评估 ---------------------------------
    const auto = this._evaluateAutoStep(dt);
    let jumped = false;
    let allowStep = true;
    if (auto.ok && auto.needsJump) {
      this._lastAutoStepAt = this.jump.time;
      if (this.canJump) {
        // 满 1 格：走真实起跳流程（有速度、有动画），禁止瞬移。
        this._startJump();
        jumped = true;
        allowStep = false;
      }
      // 不能跳的角色（猫）：保留物理层的台阶抬升，不伪造跳跃。
    }

    // --- 手动跳跃：土狼时间 + 跳跃缓冲 -------------------------
    if (!jumped && this.canJump && canStartJump(this.jump, {
      onGround: body.onGround,
      coyoteMs: this.jump.coyoteMs,
      bufferMs: this.jump.bufferedMs
    })) {
      this._startJump();
      jumped = true;
      allowStep = false;
    }

    const vyBefore = body.velocity.y;
    const wasGround = body.onGround;
    const res = stepBody(this.world, body, dt, { x: this._vel.x, z: this._vel.z }, { allowStep });
    const stepped = res && res.stepped ? res.stepped : null;
    if (stepped) this._applyStepLift(stepped);

    // --- 落地检测与落地过渡 -------------------------------------
    const landed = !wasGround && body.onGround;
    let landImpact = 0;
    if (landed) {
      landImpact = Math.max(0, -vyBefore);
      this.lastLanding = { fallSpeed: Math.round(landImpact * 10) / 10 };
      this.landPulse = 0.25;
    }
    // 落地瞬间跳跃缓冲仍有效 → 立即起跳（不播落地过渡）。
    let bufferedTakeoff = false;
    if (landed && this.canJump && this.jump.bufferedMs > 0) {
      this._startJump();
      bufferedTakeoff = true;
    }

    // --- 跳跃相位机推进 -----------------------------------------
    this.jump = updateJumpPhase(this.jump, {
      vy: body.velocity.y,
      dt,
      onGround: body.onGround,
      landed,
      y: body.position.y,
      takeoffY: this._takeoffY
    });
    this.jumpPhase = this.jump.phase;

    // --- 水平朝向（空中用 airTurnRate，不能瞬时刹车/转身） -----
    const speedNow = Math.hypot(this._vel.x, this._vel.z);
    if (speedNow > 0.1) {
      const targetFacing = Math.atan2(this._vel.x, this._vel.z);
      const rate = body.onGround ? this.turnRate : motion.airTurnRate;
      this.facing = turnToward(this.facing, targetFacing, rate * dt);
    }

    // --- 动画状态：空中按跳跃相位分 jump/fall；落地播 land ------
    let state;
    if (!body.onGround) {
      state = (this.jump.phase === JUMP_PHASE.FALL) ? "fall" : "jump";
      this._airState = state;
    } else {
      state = speedNow < 0.15 ? "idle" : (running || speedNow > this.walkSpeed + 0.3 ? "run" : "walk");
    }
    this.animState = state;
    if (this.anim) {
      this.anim.setAirborne(!body.onGround, body.velocity.y);
      if (landed && !bufferedTakeoff) {
        // 落地真的播出来（无 land 片段时走程序化下沉回弹过渡）。
        this.anim.playOnce("land", {
          impact: landImpact,
          next: state,
          bodyHeight: body.height
        });
      }
      this.anim.setLocomotion(state, speedNow, { vy: body.velocity.y });
      this.anim.update(dt);
    }
    this._advanceStepLift(dt);
    this._syncModel();
    return { state, speed: speedNow };
  }

  /** 真实起跳：写入起跳速度（不做瞬移），并作废土狼时间与缓冲。 */
  _startJump() {
    const body = this.body;
    body.velocity.y = this.jumpVelocity;
    body.onGround = false;
    this._airState = "jump";
    this._takeoffY = body.position.y;
    this.jump = consumeJump(this.jump);
    this.jump = { ...this.jump, takeoffY: this._takeoffY };
  }

  /**
   * 自动跨越评估：八条件全部满足才允许触发。
   * 确认时长仅在「确实朝可跨越障碍移动」时累计。
   */
  _evaluateAutoStep(dt) {
    const body = this.body;
    const speed = Math.hypot(this._vel.x, this._vel.z);
    const result = evaluateAutoStep({
      world: this.world,
      position: body.position,
      moveDirX: this._vel.x,
      moveDirZ: this._vel.z,
      moveSpeed: speed,
      facingX: Math.sin(this.facing),
      facingZ: Math.cos(this.facing),
      onGround: body.onGround,
      confirmMs: this._autoConfirmMs,
      sinceLastStepMs: this.jump.time - this._lastAutoStepAt,
      canJump: this.canJump,
      halfWidth: body.halfWidth,
      bodyHeight: body.height
    });
    this._autoConfirmMs = result.toward ? this._autoConfirmMs + dt * 1000 : 0;
    this.autoStep = result;
    return result;
  }

  /** 半砖/小台阶：抬升瞬间模型暂留原高度，再用插值平滑升上去。 */
  _applyStepLift(stepped) {
    if (!stepped || !(stepped.lift > 0)) return;
    this._stepOffsetFrom = -stepped.lift;
    this._stepOffset = -stepped.lift;
    this._stepOffsetT = 0;
  }

  _advanceStepLift(dt) {
    if (this._stepOffset === 0) return;
    this._stepOffsetT += dt;
    const duration = TUNING.motion.blendSeconds;
    const k = Math.min(1, this._stepOffsetT / Math.max(0.01, duration));
    this._stepOffset = this._stepOffsetFrom * (1 - k);
    if (k >= 1) {
      this._stepOffset = 0;
      this._stepOffsetFrom = 0;
    }
  }

  /** 原地平滑转向到面向某点（宠物停留/互动反馈用）。 */
  facePoint(x, z, dt) {
    const dx = x - this.body.position.x;
    const dz = z - this.body.position.z;
    if (Math.hypot(dx, dz) < 0.05) return;
    const target = Math.atan2(dx, dz);
    this.facing = turnToward(this.facing, target, this.turnRate * dt);
    this._syncModel();
  }

  /** 表情/一次性动作（wave/happy/interact/sit）。返回是否真实播放。 */
  playEmote(state) {
    if (!this.anim) return false;
    if (state === "sit") return this.anim.toggleSit();
    return this.anim.playOnce(state);
  }

  _syncModel() {
    if (!this.modelRoot) return;
    this.modelRoot.position.set(
      this.body.position.x,
      this.body.position.y + this._stepOffset,
      this.body.position.z
    );
    this.modelRoot.rotation.y = this.facing;
  }

  get position() { return this.body.position; }

  /** 当前水平速度大小（平滑后），供宠物 AI/调试读取。 */
  get speed2d() { return Math.hypot(this._vel.x, this._vel.z); }

  dispose() {
    if (this.anim) this.anim.dispose();
  }
}

function turnToward(current, target, maxStep) {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  if (Math.abs(diff) <= maxStep) return target;
  return current + Math.sign(diff) * maxStep;
}

function approach(value, target, maxDelta) {
  if (value < target) return Math.min(target, value + maxDelta);
  return Math.max(target, value - maxDelta);
}

/** 20.0 骨架接口兼容：创建角色控制器（模型由引擎随后 attachModel）。 */
export function createCharacter(def = {}) {
  return new CharacterController(def);
}

/** 20.0 骨架接口兼容：按状态名播放（映射到动画状态机）。 */
export function playAnimation(character, clip, options = {}) {
  if (character && character.anim) character.anim.setState(clip, options.speed || 0);
}
