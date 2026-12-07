// ============================================================
// ORBIT 3.0 · engine3d/character
// 职责：角色控制：把输入意图（移动方向/奔跑/跳跃）与点击寻路
// 目标交给 physics 解算，驱动物理体与模型表现；动画状态由
// AnimationController 按运动状态切换。模型来自 AssetManager
// （占位或正式 GLB），控制器与具体模型零耦合：替换模型只换
// modelRoot 与动画片段，物理参数取自资产注册表的碰撞体声明。
// 依赖方向：assets、physics、navigation。
// 阶段：第 20.1 —— 真实实现（替换 20.0 骨架）。
// ============================================================
import * as THREE from "three";
import { createBody, stepBody } from "../physics/index.mjs";
import { findPath } from "../navigation/index.mjs";
import { AnimationController } from "./animation.mjs";

export const MODULE = Object.freeze({
  name: "character",
  stage: "20.1",
  dependsOn: Object.freeze(["assets", "physics", "navigation"])
});

export const CHARACTER_SLOTS = Object.freeze(["boy", "girl", "cat"]);

export const WALK_SPEED = 3.2;
export const RUN_SPEED = 5.6;
export const JUMP_VELOCITY = 8.2;
const PATH_REACH = 0.32;

export class CharacterController {
  /**
   * @param {object} options
   * @param {VoxelWorld} options.world
   * @param {{x,y,z}} options.spawn 脚底出生点（世界坐标）
   * @param {{halfWidth?: number, height?: number}} options.bodySize 取自资产碰撞体
   */
  constructor({ world, spawn, bodySize = {} }) {
    this.world = world;
    this.body = createBody({
      position: { x: spawn.x, y: spawn.y, z: spawn.z },
      halfWidth: bodySize.halfWidth ?? 0.32,
      height: bodySize.height ?? 1.8
    });
    this.facing = 0; // 朝向角（弧度，0 = +Z，逆时针为正朝向 +X 侧与 three 一致用 atan2(x,z)）
    this.intent = { x: 0, z: 0, run: false, jump: false };
    this.path = null;       // 点击寻路的剩余路径点
    this.pathIndex = 0;
    this.modelRoot = null;  // three Group，原点在脚底
    this.anim = null;
    this.wasGrounded = true;
    this.landPulse = 0;
  }

  /** 挂载模型（占位或 GLB）。模型外包一层组供动画子组摆动。 */
  attachModel(loaded) {
    const wrap = new THREE.Group();
    wrap.name = "character-model-wrap";
    const inner = new THREE.Group();
    inner.name = "character-model";
    const model = loaded.group;
    // 朝向约定：注册表 facing 统一到 +Z；占位与规范 GLB 均按 +Z 制作，
    // 非常规朝向在资产接入时由 def.facing 修正（见 MODEL-SPEC）。
    inner.add(model);
    wrap.add(inner);
    this.modelRoot = wrap;
    this.anim = new AnimationController(wrap, loaded.animations || []);
    this._syncModel();
    return wrap;
  }

  /** 设置移动意图（摇杆/键盘，x/z 为世界系期望方向，模长 ≤1）。 */
  setIntent({ x = 0, z = 0, run = false, jump = false } = {}) {
    this.intent = { x, z, run, jump };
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
    this.cancelPath();
    this._syncModel();
  }

  update(dt) {
    const body = this.body;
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
        wishX = (dx / dist) * WALK_SPEED;
        wishZ = (dz / dist) * WALK_SPEED;
      }
    }
    if (this.intent.x !== 0 || this.intent.z !== 0) {
      const speed = this.intent.run ? RUN_SPEED : WALK_SPEED;
      const len = Math.hypot(this.intent.x, this.intent.z) || 1;
      wishX = (this.intent.x / len) * speed * Math.min(1, len);
      wishZ = (this.intent.z / len) * speed * Math.min(1, len);
      running = this.intent.run;
    }

    if (this.intent.jump && body.onGround) {
      body.velocity.y = JUMP_VELOCITY;
      body.onGround = false;
    }
    this.intent.jump = false;

    stepBody(this.world, body, dt, { x: wishX, z: wishZ });

    const speedNow = Math.hypot(wishX, wishZ);
    if (speedNow > 0.1) {
      const targetFacing = Math.atan2(wishX, wishZ);
      this.facing = turnToward(this.facing, targetFacing, dt * 12);
    }
    // 动画状态
    let state = "idle";
    if (!body.onGround) state = "jump";
    else if (speedNow > 0.1) state = running || speedNow > WALK_SPEED + 0.1 ? "run" : "walk";
    if (this.anim) this.anim.setState(state, speedNow);
    if (this.anim) this.anim.update(dt);
    this._syncModel();
    return { state, speed: speedNow };
  }

  _syncModel() {
    if (!this.modelRoot) return;
    this.modelRoot.position.set(this.body.position.x, this.body.position.y, this.body.position.z);
    this.modelRoot.rotation.y = this.facing;
  }

  get position() { return this.body.position; }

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

/** 20.0 骨架接口兼容：创建角色控制器（模型由引擎随后 attachModel）。 */
export function createCharacter(def = {}) {
  return new CharacterController(def);
}

/** 20.0 骨架接口兼容：按状态名播放（映射到动画状态机）。 */
export function playAnimation(character, clip, options = {}) {
  if (character && character.anim) character.anim.setState(clip, options.speed || 0);
}
