// ============================================================
// ORBIT 3.0 · character/animation —— AnimationController
// 骨骼动画状态机（20.2B）：状态契约共十个——
//   移动类（locomotion）：idle / walk / run / jump / fall
//   一次性（one-shot）：land / wave / happy / interact
//   保持类：sit（进入后保持，移动或再次触发时起身）
// 映射以 GLB 实际片段为准（mapClipsToStates）：有片段的接
// 骨骼动画并用 AnimationMixer 交叉淡化（默认取自
// TUNING.motion.blendSeconds，契约区间 blendMin/Max）；没有
// 片段的状态列入 missingStates()，由《缺失动作待补清单》管理，
// 禁止用程序化位移冒充。
// 播放速度同步：walk/run 片段按标称速度与实际移动速度之比
// 设置 timeScale 并钳制，减少滑步。
// 程序化表现（上下浮动/前倾）只允许用于开发占位模型
// （allowProcedural=true），正式模型无片段时保持静态
// （mode="static"），二者严格区分并经 debugSnapshot 如实暴露。
//
// 20.3B（角色运动与跳跃）扩展：
//   1. timeScale 同步覆盖 jump/fall：按真实垂直速度缩放
//      （上升慢、顶点更慢、下落加速），跟随平滑度取自
//      TUNING.motion.timeScaleLerp；
//   2. 空中锁定：setAirborne(true) 之后 locomotion 片段
//      （idle/walk/run）不得抢占 jump/fall；
//   3. 落地真的播出来：资产暂无 land 片段时，改用
//      「Jump 片段尾部 → locomotion」的短过渡 + 程序化
//      下沉→回弹位移（不更换模型、不伪造骨骼动作），
//      playOnce("land") 返回 true；
//   4. 混合时长统一取自 TUNING.motion.blendSeconds 并按
//      blendMin/blendMax 钳制。
// ============================================================
import * as THREE from "three";
import { TUNING } from "../config/tuning.mjs";
import {
  ANIM_STATES, LOCO_STATES, ONESHOT_STATES, AIR_STATES, CLIP_PATTERNS,
  LAND_FALLBACK_STATES, TIME_SCALE_MIN, TIME_SCALE_MAX,
  mapClipsToStates, pickLandFallback, landSinkDepth
} from "./clipmap.mjs";

export {
  ANIM_STATES, LOCO_STATES, ONESHOT_STATES, AIR_STATES, CLIP_PATTERNS,
  LAND_FALLBACK_STATES, mapClipsToStates, pickLandFallback, landSinkDepth
};

export class AnimationController {
  /**
   * @param {THREE.Object3D} modelRoot 模型根（原点在脚底）
   * @param {THREE.AnimationClip[]} clips GLB 动画片段（可为空）
   * @param {object} [options]
   * @param {boolean} [options.allowProcedural] 仅占位模型可为 true
   * @param {number} [options.blendSeconds] 交叉淡化时长（缺省取 TUNING）
   * @param {number} [options.walkNominalSpeed] walk 片段标称速度
   * @param {number} [options.runNominalSpeed] run 片段标称速度
   * @param {number} [options.jumpVelocity] 起跳初速度（timeScale 换算用）
   */
  constructor(modelRoot, clips = [], options = {}) {
    this.root = modelRoot;
    this.blendSeconds = THREE.MathUtils.clamp(
      options.blendSeconds ?? TUNING.motion.blendSeconds,
      TUNING.motion.blendMinSeconds,
      TUNING.motion.blendMaxSeconds
    );
    this.walkNominalSpeed = options.walkNominalSpeed || TUNING.motion.walkSpeed;
    this.runNominalSpeed = options.runNominalSpeed || TUNING.motion.runSpeed;
    this.jumpVelocity = options.jumpVelocity || TUNING.motion.jumpVelocity;
    this.loco = "idle";       // 底层移动状态（控制器驱动）
    this.active = "idle";     // 当前实际播放状态（含一次性/坐）
    this.speed = 0;
    this.speedRatio = 1;
    this.walkCycle = 0;
    this.sitHeld = false;
    this._oneshot = null;
    this.mixer = null;
    this.actions = new Map();
    this.currentAction = null;
    // --- 20.3B：空中/落地 ---
    /** 是否在空中（跳跃相位机驱动）。 */
    this.airborne = false;
    /** 真实垂直速度（单位/秒，向上为正）。 */
    this.vy = 0;
    /** 当前 timeScale（平滑后的实际值）。 */
    this.timeScale = 1;
    /** 落地过渡状态 {elapsed, duration, depth}；null = 无过渡中。 */
    this.land = null;
    /** 落地程序化位移（负值 = 下沉）。 */
    this.landOffsetY = 0;

    const { byState, missing } = mapClipsToStates(clips || []);
    this.missing = missing;
    if (byState.size) {
      this.mixer = new THREE.AnimationMixer(modelRoot);
      for (const [state, clip] of byState) {
        this.actions.set(state, this.mixer.clipAction(clip));
      }
      this.mode = "clips";
      this.mixer.addEventListener("finished", (e) => {
        if (this._oneshot && e.action === this._oneshot) this._endOneshot();
      });
      this._switchTo("idle");
    } else if (options.allowProcedural) {
      this.mode = "procedural"; // 开发占位专用，正式模型禁止
    } else {
      this.mode = "static";     // 正式模型无片段：保持静态，不伪造
    }
  }

  get hasClips() { return this.mode === "clips"; }
  hasState(state) { return this.actions.has(state); }
  missingStates() { return [...this.missing]; }

  _actionFor(state) {
    // fall 无片段时退到 jump 片段（同一空中姿态，属映射规则非伪造）
    if (state === "fall" && !this.actions.has("fall")) return this.actions.get("jump");
    return this.actions.get(state) || this.actions.get("idle");
  }

  _switchTo(state, { once = false } = {}) {
    if (!this.mixer) { this.active = state; return; }
    const next = this._actionFor(state);
    this.active = state;
    if (!next || next === this.currentAction) return;
    next.reset();
    next.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat);
    next.clampWhenFinished = once;
    next.timeScale = 1;
    next.fadeIn(this.blendSeconds).play();
    if (this.currentAction) this.currentAction.fadeOut(this.blendSeconds);
    this.currentAction = next;
    if (once) this._oneshot = next;
  }

  _endOneshot() {
    this._oneshot = null;
    this._switchTo(this.loco);
  }

  /**
   * 空中状态（由 CharacterController 每帧驱动）。
   * 空中锁定：jump/fall 期间 locomotion 片段不得抢占。
   * @param {boolean} airborne
   * @param {number} [vy] 真实垂直速度
   */
  setAirborne(airborne, vy = null) {
    this.airborne = !!airborne;
    if (vy != null) this.vy = vy;
    if (this.airborne) {
      // 起跳：坐姿与一次性动作让位给空中姿态。
      this.sitHeld = false;
      this._oneshot = null;
    }
  }

  /** 移动类状态（由 CharacterController 每帧驱动）。 */
  setLocomotion(state, speed = 0, options = {}) {
    if (!LOCO_STATES.includes(state)) return;
    this.loco = state;
    this.speed = speed;
    if (options.vy != null) this.vy = options.vy;
    // 空中锁定：跳跃期间不得被 locomotion 片段抢占（只记录不切换）。
    if (this.airborne && !AIR_STATES.includes(state)) return;
    if (this._oneshot) return;            // 一次性动作播完再回落
    if (this.land) return;                // 落地过渡期间不被抢占
    if (this.sitHeld) {
      if (state === "idle") return;        // 坐着待机保持坐姿
      this.sitHeld = false;                // 移动/跳跃自动起身
    }
    if (state !== this.active) this._switchTo(state);
  }

  /**
   * 一次性动作（land/wave/happy/interact）。
   * land 特殊：资产无 land 片段时走「程序化下沉回弹 + 混合回
   * locomotion」的过渡，仍返回 true（有可播放的落地过渡）。
   * @param {string} state
   * @param {object} [options]
   * @param {number} [options.impact] 落地冲击速度（决定下沉深度）
   * @param {string} [options.next] 落地后要回落到哪个 locomotion 状态
   * @param {number} [options.bodyHeight] 角色身高（换算下沉深度）
   */
  playOnce(state, options = {}) {
    if (!ONESHOT_STATES.includes(state)) return false;
    if (state === "land") return this._playLand(options);
    if (!this.mixer || !this.actions.has(state)) return false;
    this.sitHeld = false;
    this._switchTo(state, { once: true });
    return true;
  }

  /**
   * 落地过渡：
   * - 有 land 片段：直接播（一次性）。
   * - 无 land 片段（当前资产）：用 Jump 片段尾部（或 Idle）与
   *   locomotion 的短过渡 + 程序化下沉→回弹位移实现落地表现。
   * 不更换模型，不伪造缺失的骨骼动画。
   */
  _playLand({ impact = 0, next = null, bodyHeight = 1.8 } = {}) {
    if (this.mixer && this.actions.has("land")) {
      this.sitHeld = false;
      this._switchTo("land", { once: true });
      return true;
    }
    if (!this.mixer && this.mode !== "procedural") return false; // 正式模型无片段：不伪造
    const depth = landSinkDepth({
      impact,
      impactSpeed: TUNING.motion.landImpactSpeed,
      bodyHeight
    });
    const targetState = next && LOCO_STATES.includes(next) ? next : this.loco;
    const fallback = pickLandFallback([...this.actions.keys()]);
    this.sitHeld = false;
    this.land = { elapsed: 0, duration: this.blendSeconds, depth };
    this.landOffsetY = -depth;
    if (this.mixer) {
      const target = this._actionFor(LOCO_STATES.includes(targetState) ? targetState : (fallback || "idle"));
      if (target && target !== this.currentAction) {
        target.reset();
        target.setLoop(THREE.LoopRepeat);
        target.clampWhenFinished = false;
        const blend = Math.max(0.05, this.blendSeconds * 0.6);
        target.fadeIn(blend).play();
        if (this.currentAction) this.currentAction.fadeOut(blend);
        this.currentAction = target;
      }
    }
    this.active = "land";
    this._applyLandOffset();
    return true;
  }

  /** 落地过渡推进：下沉 → 回弹 → 回落到 locomotion。 */
  _updateLand(dt) {
    if (!this.land) return;
    const land = this.land;
    land.elapsed += dt;
    const p = THREE.MathUtils.clamp(land.elapsed / land.duration, 0, 1);
    // 正弦包络：起于 0（下沉最深在中段）→ 回弹到 0。
    this.landOffsetY = -land.depth * Math.sin(Math.PI * p);
    this._applyLandOffset();
    if (p >= 1) {
      this.land = null;
      this.landOffsetY = 0;
      this._applyLandOffset();
      this.active = this.loco;
      if (this.mixer) this._switchTo(this.loco);
    }
  }

  /** 落地程序化位移写入模型子组（不改变物理体）。 */
  _applyLandOffset() {
    if (!this.root || this.mode === "procedural") return;
    const inner = this.root.children[0];
    if (!inner) return;
    inner.position.y = this.landOffsetY;
  }

  /** 空中 timeScale：上升按起跳初速度、下落按落地冲击速度换算。 */
  _airTimeScale(state) {
    const v = Math.abs(this.vy);
    if (state === "fall") {
      return v / Math.max(0.01, TUNING.motion.landImpactSpeed);
    }
    return v / Math.max(0.01, this.jumpVelocity);
  }

  /** timeScale 同步（walk/run 按水平速度，jump/fall 按垂直速度）。 */
  _syncTimeScale(dt) {
    if (!this.currentAction) return;
    const state = this.active === "land" ? this.loco : this.active;
    let target = 1;
    if (state === "walk" || state === "run") {
      const nominal = state === "run" ? this.runNominalSpeed : this.walkNominalSpeed;
      this.speedRatio = THREE.MathUtils.clamp(this.speed / Math.max(0.01, nominal), TIME_SCALE_MIN, TIME_SCALE_MAX);
      target = this.speedRatio;
    } else if (state === "jump" || state === "fall") {
      this.speedRatio = THREE.MathUtils.clamp(this._airTimeScale(state), TIME_SCALE_MIN, TIME_SCALE_MAX);
      target = this.speedRatio;
    }
    // 平滑跟随：避免 timeScale 跳变（tuning.timeScaleLerp = 跟随强度）。
    const k = 1 - Math.exp(-TUNING.motion.timeScaleLerp * Math.max(0, dt));
    this.timeScale += (target - this.timeScale) * k;
    this.currentAction.timeScale = this.timeScale;
  }

  /** 坐下/起身切换。无 sit 片段返回 false（不伪造坐姿）。 */
  toggleSit() {
    if (!this.mixer || !this.actions.has("sit")) return false;
    if (this.sitHeld) {
      this.sitHeld = false;
      this._switchTo(this.loco);
    } else {
      this.sitHeld = true;
      this._oneshot = null;
      this._switchTo("sit");
    }
    return true;
  }

  get sitting() { return this.sitHeld; }

  /** 兼容旧接口：状态名直达（移动类走 setLocomotion，其余走 playOnce/toggleSit）。 */
  setState(state, speed = 0) {
    if (LOCO_STATES.includes(state)) return this.setLocomotion(state, speed);
    if (state === "sit") return this.toggleSit();
    return this.playOnce(state);
  }

  /** 当前状态（供 Debug/验收读取）。 */
  get state() { return this.active; }

  /**
   * 状态快照（20.2C LOD 切换用）：记录移动状态、当前实际
   * 状态、一次性动作标记与当前片段播放时间。LOD 换模后用
   * restoreState 在新模型上恢复，保证切换不重置动作/进度。
   */
  snapshotState() {
    return {
      loco: this.loco,
      active: this.active,
      sitHeld: this.sitHeld,
      oneshot: !!this._oneshot,
      time: this.currentAction ? this.currentAction.time : 0,
      speed: this.speed,
      // --- 20.3B ---
      airborne: this.airborne,
      vy: this.vy,
      timeScale: this.timeScale,
      land: this.land ? { ...this.land } : null,
      landOffsetY: this.landOffsetY
    };
  }

  /** 在新模型上恢复 snapshotState 的状态（片段按新模型映射）。 */
  restoreState(snap) {
    if (!snap) return;
    this.loco = snap.loco || "idle";
    this.speed = snap.speed || 0;
    this.airborne = !!snap.airborne;
    this.vy = snap.vy || 0;
    this.timeScale = snap.timeScale || 1;
    this.land = snap.land ? { ...snap.land } : null;
    this.landOffsetY = snap.landOffsetY || 0;
    if (!this.mixer) { this.active = this.loco; return; }
    if (snap.sitHeld && this.actions.has("sit")) {
      this.sitHeld = true;
      this._switchTo("sit");
    } else if (snap.oneshot && ONESHOT_STATES.includes(snap.active) && this.actions.has(snap.active)) {
      this._switchTo(snap.active, { once: true });
    } else {
      this._switchTo(this.loco);
    }
    if (this.currentAction) {
      const dur = this.currentAction.getClip ? this.currentAction.getClip().duration : 0;
      if (dur > 0 && snap.time > 0) this.currentAction.time = snap.time % dur;
    }
  }

  update(dt) {
    this._updateLand(dt);
    if (this.mixer) {
      this._syncTimeScale(dt);
      this.mixer.update(dt);
      return;
    }
    if (this.mode !== "procedural") return;
    // 程序化占位表现（仅占位几何）：只动模型子组，不影响物理。
    const inner = this.root.children[0];
    if (!inner) return;
    const t = performance.now() / 1000;
    const loco = this.loco;
    let procY = 0;
    let procRot = 0;
    if (loco === "walk" || loco === "run") {
      const freq = loco === "run" ? 11 : 8;
      this.walkCycle += dt * freq;
      procY = Math.abs(Math.sin(this.walkCycle)) * (loco === "run" ? 0.09 : 0.06);
      procRot = Math.sin(this.walkCycle * 0.5) * 0.02 + (loco === "run" ? 0.08 : 0.03);
    } else if (loco === "jump" || loco === "fall") {
      procY = 0.04;
      procRot = -0.06;
    } else {
      procY = Math.sin(t * 1.6) * 0.015;
    }
    inner.position.y = procY + this.landOffsetY;
    inner.rotation.x = procRot;
  }

  dispose() {
    if (this.mixer) {
      this.mixer.stopAllAction();
      this.mixer.uncacheRoot(this.root);
      this.mixer = null;
    }
  }
}

export function createAnimationController(modelRoot, clips, options) {
  return new AnimationController(modelRoot, clips, options);
}
