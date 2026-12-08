// ============================================================
// ORBIT 3.0 · character/animation —— AnimationController
// 骨骼动画状态机（20.2B）：状态契约共十个——
//   移动类（locomotion）：idle / walk / run / jump / fall
//   一次性（one-shot）：land / wave / happy / interact
//   保持类：sit（进入后保持，移动或再次触发时起身）
// 映射以 GLB 实际片段为准（mapClipsToStates）：有片段的接
// 骨骼动画并用 AnimationMixer 交叉淡化（默认 0.22s，契约
// 区间 0.15–0.3s）；没有片段的状态列入 missingStates()，
// 由《缺失动作待补清单》管理，禁止用程序化位移冒充。
// 播放速度同步：walk/run 片段按标称速度（注册表
// animationConfig 的 walkNominalSpeed/runNominalSpeed，源自
// 片段步频估算）与实际移动速度之比设置 timeScale 并钳制，
// 减少滑步。
// 程序化表现（上下浮动/前倾）只允许用于开发占位模型
// （allowProcedural=true，占位几何没有骨骼），正式模型无
// 片段时保持静态（mode="static"），二者严格区分并经
// debugSnapshot 如实暴露。
// ============================================================
import * as THREE from "three";
import {
  ANIM_STATES, LOCO_STATES, ONESHOT_STATES, CLIP_PATTERNS, mapClipsToStates
} from "./clipmap.mjs";

export { ANIM_STATES, LOCO_STATES, ONESHOT_STATES, CLIP_PATTERNS, mapClipsToStates };

export class AnimationController {
  /**
   * @param {THREE.Object3D} modelRoot 模型根（原点在脚底）
   * @param {THREE.AnimationClip[]} clips GLB 动画片段（可为空）
   * @param {object} [options]
   * @param {boolean} [options.allowProcedural] 仅占位模型可为 true
   * @param {number} [options.blendSeconds] 交叉淡化时长（0.15–0.3）
   * @param {number} [options.walkNominalSpeed] walk 片段标称速度
   * @param {number} [options.runNominalSpeed] run 片段标称速度
   */
  constructor(modelRoot, clips = [], options = {}) {
    this.root = modelRoot;
    this.blendSeconds = THREE.MathUtils.clamp(options.blendSeconds ?? 0.22, 0.15, 0.3);
    this.walkNominalSpeed = options.walkNominalSpeed || 3.2;
    this.runNominalSpeed = options.runNominalSpeed || 5.6;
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

  /** 移动类状态（由 CharacterController 每帧驱动）。 */
  setLocomotion(state, speed = 0) {
    if (!LOCO_STATES.includes(state)) return;
    this.loco = state;
    this.speed = speed;
    if (this._oneshot) return;            // 一次性动作播完再回落
    if (this.sitHeld) {
      if (state === "idle") return;        // 坐着待机保持坐姿
      this.sitHeld = false;                // 移动/跳跃自动起身
    }
    if (state !== this.active) this._switchTo(state);
  }

  /** 一次性动作（land/wave/happy/interact）。无片段返回 false。 */
  playOnce(state) {
    if (!ONESHOT_STATES.includes(state)) return false;
    if (!this.mixer || !this.actions.has(state)) return false;
    this.sitHeld = false;
    this._switchTo(state, { once: true });
    return true;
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
      speed: this.speed
    };
  }

  /** 在新模型上恢复 snapshotState 的状态（片段按新模型映射）。 */
  restoreState(snap) {
    if (!snap) return;
    this.loco = snap.loco || "idle";
    this.speed = snap.speed || 0;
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
    if (this.mixer) {
      // 播放速度同步：walk/run 按实际速度与标称速度之比缩放
      if (this.currentAction && (this.active === "walk" || this.active === "run")) {
        const nominal = this.active === "run" ? this.runNominalSpeed : this.walkNominalSpeed;
        this.speedRatio = THREE.MathUtils.clamp(this.speed / Math.max(0.01, nominal), 0.55, 1.7);
        this.currentAction.timeScale = this.speedRatio;
      }
      this.mixer.update(dt);
      return;
    }
    if (this.mode !== "procedural") return;
    // 程序化占位表现（仅占位几何）：只动模型子组，不影响物理。
    const inner = this.root.children[0];
    if (!inner) return;
    const t = performance.now() / 1000;
    const loco = this.loco;
    if (loco === "walk" || loco === "run") {
      const freq = loco === "run" ? 11 : 8;
      this.walkCycle += dt * freq;
      inner.position.y = Math.abs(Math.sin(this.walkCycle)) * (loco === "run" ? 0.09 : 0.06);
      inner.rotation.x = Math.sin(this.walkCycle * 0.5) * 0.02 + (loco === "run" ? 0.08 : 0.03);
    } else if (loco === "jump" || loco === "fall") {
      inner.position.y = 0.04;
      inner.rotation.x = -0.06;
    } else {
      inner.position.y = Math.sin(t * 1.6) * 0.015;
      inner.rotation.x = 0;
    }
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
