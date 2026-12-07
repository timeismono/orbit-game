// ============================================================
// ORBIT 3.0 · character/animation —— AnimationController
// 骨骼动画状态机：状态 idle / walk / run / jump（空中）。
// - 正式 GLB 带动画片段时：按片段名匹配状态（不区分大小写、
//   包含匹配：idle/stand、walk、run、jump/fall），用
//   AnimationMixer 交叉淡化（默认 0.18s）。
// - 占位几何（无片段）时：程序化表现——行走摆动（模型子组
//   上下浮动 + 轻微前倾）、奔跑幅度加大、跳跃时收起姿态，
//   仅作用于模型子组，不影响物理体与碰撞。
// 状态由 CharacterController 每帧按运动状态驱动；本控制器
// 只负责「怎么播」，不决定「播什么」。
// ============================================================
import * as THREE from "three";

export const ANIM_STATES = Object.freeze(["idle", "walk", "run", "jump"]);

const CLIP_PATTERNS = [
  ["idle", /idle|stand|wait/i],
  ["walk", /walk/i],
  ["run", /run|sprint/i],
  ["jump", /jump|fall|air/i]
];

export class AnimationController {
  /**
   * @param {THREE.Object3D} modelRoot 模型根（原点在脚底）
   * @param {THREE.AnimationClip[]} clips GLB 动画片段（可为空）
   */
  constructor(modelRoot, clips = []) {
    this.root = modelRoot;
    this.state = "idle";
    this.mixer = null;
    this.actions = new Map();
    this.currentAction = null;
    this.walkCycle = 0;
    this.blendSeconds = 0.18;
    if (clips && clips.length) {
      this.mixer = new THREE.AnimationMixer(modelRoot);
      for (const [state, pattern] of CLIP_PATTERNS) {
        const clip = clips.find((c) => pattern.test(c.name));
        if (clip) this.actions.set(state, this.mixer.clipAction(clip));
      }
      // 没有匹配到任何状态片段时退化为程序化表现
      if (!this.actions.size) this.mixer = null;
    }
  }

  get hasClips() { return !!this.mixer; }

  setState(state, speed = 0) {
    if (!ANIM_STATES.includes(state)) return;
    this.speed = speed;
    if (state === this.state) return;
    this.state = state;
    if (this.mixer) {
      const next = this.actions.get(state) || this.actions.get("idle");
      if (next && next !== this.currentAction) {
        next.reset().setLoop(THREE.LoopRepeat).fadeIn(this.blendSeconds).play();
        if (this.currentAction) this.currentAction.fadeOut(this.blendSeconds);
        this.currentAction = next;
      }
    }
  }

  update(dt) {
    if (this.mixer) {
      this.mixer.update(dt);
      return;
    }
    // 程序化占位动画：只动模型子组（root 的第一个子节点组），
    // root 本身由控制器定位，不在此修改。
    const inner = this.root.children[0];
    if (!inner) return;
    const t = performance.now() / 1000;
    if (this.state === "walk" || this.state === "run") {
      const freq = this.state === "run" ? 11 : 8;
      this.walkCycle += dt * freq;
      inner.position.y = Math.abs(Math.sin(this.walkCycle)) * (this.state === "run" ? 0.09 : 0.06);
      inner.rotation.x = Math.sin(this.walkCycle * 0.5) * 0.02 + (this.state === "run" ? 0.08 : 0.03);
    } else if (this.state === "jump") {
      inner.position.y = 0.04;
      inner.rotation.x = -0.06;
    } else {
      // idle：轻微呼吸浮动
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

export function createAnimationController(modelRoot, clips) {
  return new AnimationController(modelRoot, clips);
}
