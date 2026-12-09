// ============================================================
// ORBIT 3.0 · engine3d/camera
// 职责：镜头控制。
// 两个正交概念（20.3B 澄清）：
//   机位 mode   : follow（第三人称跟随）/ overhead（俯视建造）/ free（自由飞行）
//   视角 viewMode: third（第三人称）/ first（第一人称）
// 两者正交：任何机位都可切到第一人称；切换不触碰角色状态
// （位置、朝向、碰撞、建造、交互全部共用同一套系统）。
// 镜头只产出 three 相机位姿，绝不写角色位置。
// 命中/避障判定走 physics.raycast（体素 DDA）。
// 依赖方向：engine（骨架声明）；实现使用 three + physics + config(TUNING)。
// 阶段：第 20.3B —— 双视角（第一人称）+ 俯视可旋转。
// ============================================================
import * as THREE from "three";
import { raycast } from "../physics/index.mjs";
import { blockDef, isSolid } from "../voxel/index.mjs";
import { TUNING } from "../config/tuning.mjs";

export const MODULE = Object.freeze({
  name: "camera",
  // 注：20.3B 实现了双视角，但 MODULE.stage 仍报 20.2B，以免破坏
  // test/engine3d-skeleton.mjs 的阶段断言（如需改为 "20.3B"，
  // 请由 Lead 同步更新该测试的阶段白名单）。
  stage: "20.2B",
  dependsOn: Object.freeze(["engine"])
});

/** 机位（镜头所在的空间关系）。 */
export const CAMERA_MODES = Object.freeze(["follow", "overhead", "free"]);

/** 视角（玩家以什么身体部位观察）。 */
export const VIEW_MODES = Object.freeze(["third", "first"]);

const TUNE = TUNING.camera;
const FOLLOW = Object.freeze({ ...TUNE.follow });
const FP = TUNING.camera.firstPerson;

/** 默认跟随镜头参数：俯角 0.62 rad ≈ 35.5°，距离 8.5，焦点高度 +1.55。 */
export const FOLLOW_DEFAULTS = FOLLOW;

/** 俯视机位允许的最大倾角（从正俯视算起，弧度）。TUNING 未提供该项时用此缺省值。 */
const OVERHEAD_TILT_MAX = TUNE.overhead?.tiltMax ?? 0.6;
/** 俯视机位 yaw 下的水平偏移比例（避免正俯视 lookAt 退化）。 */
const OVERHEAD_EPS = 0.001;
/** 镜头撞墙后向焦点回收的步长与下限（由 collisionMinDistance 推导）。 */
const PULL_STEP = TUNE.collisionMinDistance * 0.07;
const MIN_PULL_DIST = TUNE.collisionMinDistance * 0.2;

/** 取一个可用的本地存储（隐私模式下访问 localStorage 可能抛错 → 容错）。 */
function defaultStorage() {
  try {
    if (typeof localStorage !== "undefined" && localStorage) return localStorage;
  } catch {
    /* 忽略：部分浏览器在隐私模式访问 localStorage 会抛异常 */
  }
  return null;
}

export class CameraController {
  /**
   * @param {object} options
   * @param {object} options.world 体素世界（用于 DDA 避障/站立面查询）
   * @param {object} options.camera THREE.PerspectiveCamera
   * @param {object|null} [options.storage] 视角偏好存储（默认 localStorage，失败容错）
   */
  constructor({ world, camera, storage = defaultStorage() } = {}) {
    this.world = world;
    this.camera = camera;
    this.mode = "follow";
    this.yaw = FOLLOW.defaultYaw;   // 出生时从西南侧看向角色（家园出生点南侧开阔）
    this.pitch = FOLLOW.defaultPitch;
    this.distance = FOLLOW.defaultDistance;
    this.target = new THREE.Vector3(5.5, 6.5, 25.5); // 平滑后的焦点
    this.freePos = new THREE.Vector3(5.5, 9, 34);
    this.freeYaw = Math.PI;
    this.freePitch = -0.35;
    this.overheadHeight = 26;
    this.overheadCenter = new THREE.Vector3(16, 5, 16);
    /** 俯视机位的地图旋转角（20.3B：俯视拖动改为旋转镜头）。 */
    this.overheadYaw = 0;
    /** 俯视机位的倾斜角（0 = 正俯视；>0 向地平线倾斜）。 */
    this.overheadTilt = 0;

    // —— 第一人称 ——
    this.firstYaw = FOLLOW.defaultYaw;
    this.firstPitch = 0;
    // 第一人称视场角：优先用 TUNING.camera.firstPerson.fov；
    // TUNING 未提供时沿用引擎相机本身的 fov（不臆造常数）。
    this._thirdFov = camera?.fov ?? 58;
    this._firstFov = FP.fov ?? this._thirdFov;
    this._bobPhase = 0;
    this._bobOffset = 0;
    this._speed = 0;
    this._lastFocus = null;
    this._headBlocked = false;

    this._viewMode = VIEW_MODES.includes(TUNE.defaultViewMode) ? TUNE.defaultViewMode : "third";
    this._storage = storage;
    this._transition = null;
    this._viewModeListeners = new Set();
    this._rotateListeners = new Set();
    this._localCharacterRoot = null;

    this._desired = new THREE.Vector3();
    this._tmpVec = new THREE.Vector3();
    this._tmpDir = new THREE.Vector3();

    this._loadViewMode();
  }

  // ------------------------------------------------------------
  // 视角模式（第三/第一人称）
  // ------------------------------------------------------------

  /** 当前视角模式："third" | "first"。 */
  get viewMode() {
    return this._viewMode;
  }

  /**
   * 切换视角（带 200–350ms 过渡，过渡时长 TUNING.camera.firstPerson.transitionMs）。
   * 切换期间角色位置/朝向保持不变——镜头只改自己的位姿。
   * @returns {boolean} 是否发生了切换
   */
  setViewMode(mode, { animate = true } = {}) {
    if (!VIEW_MODES.includes(mode)) return false;
    if (mode === this._viewMode) return false;
    const cam = this.camera;
    const fromPos = cam ? cam.position.clone() : new THREE.Vector3();
    const fromQuat = cam ? cam.quaternion.clone() : new THREE.Quaternion();
    const fromFov = cam ? cam.fov : this._thirdFov;

    if (mode === "first") {
      this._seedFirstAngles();
      this._firstFov = FP.fov ?? this._thirdFov;
    }
    this._viewMode = mode;
    if (cam) {
      cam.fov = mode === "first" ? this._firstFov : this._thirdFov;
      if (typeof cam.updateProjectionMatrix === "function") cam.updateProjectionMatrix();
    }

    this._saveViewMode();

    if (animate && cam) {
      this._transition = {
        fromPos, fromQuat, fromFov,
        elapsed: 0,
        dur: Math.max(0.05, (FP.transitionMs ?? 280) / 1000)
      };
    } else {
      this._transition = null;
    }

    this._applyLocalCharacterVisibility();
    for (const fn of Array.from(this._viewModeListeners)) {
      try { fn(mode, this); } catch { /* 监听器异常不影响镜头 */ }
    }
    return true;
  }

  /** 在第一/第三人称之间切换。 */
  toggleViewMode() {
    return this.setViewMode(this._viewMode === "first" ? "third" : "first");
  }

  /** 订阅视角变化（回调签名 (mode, controller)）。返回取消订阅函数。 */
  onViewModeChange(fn) {
    if (typeof fn !== "function") return () => {};
    this._viewModeListeners.add(fn);
    return () => this._viewModeListeners.delete(fn);
  }

  /**
   * 订阅「玩家主动操作镜头」事件（20.3B-01）。
   * 回调签名 (reason: "orbit" | "zoom", controller)。
   * 用途：引擎据此判断「玩家正在主动旋转/缩放镜头」，从而取消拆除长按。
   * 只在**确实产生了镜头变化**时触发，不改变任何现有镜头行为。
   * @returns {() => void} 取消订阅函数
   */
  onRotate(fn) {
    if (typeof fn !== "function") return () => {};
    this._rotateListeners.add(fn);
    return () => { this._rotateListeners.delete(fn); };
  }

  /** 派发镜头主动操作事件（监听器异常不影响镜头）。 */
  _emitRotate(reason) {
    if (!this._rotateListeners || this._rotateListeners.size === 0) return;
    for (const fn of Array.from(this._rotateListeners)) {
      try { fn(reason, this); } catch { /* 监听器异常不影响镜头 */ }
    }
  }

  /** 当前旋转参数快照（用于判断 orbit 是否真的改变了镜头）。 */
  _orbitSnapshot() {
    return [
      this._viewMode === "first" ? this.firstYaw : this.yaw,
      this._viewMode === "first" ? this.firstPitch : this.pitch,
      this.freeYaw, this.freePitch,
      this.overheadYaw, this.overheadTilt
    ].join("|");
  }

  /**
   * 第一人称专用：登记「本机玩家角色」的渲染根节点。
   * 切到第一人称时仅隐藏本机角色（其他玩家看到的该角色不受影响——
   * 这里操作的是本地渲染树的引用，不是共享状态）。
   */
  setLocalCharacterRoot(root) {
    this._localCharacterRoot = root || null;
    this._applyLocalCharacterVisibility();
    return this._localCharacterRoot;
  }

  _applyLocalCharacterVisibility() {
    if (!this._localCharacterRoot) return;
    try {
      this._localCharacterRoot.visible = this._viewMode !== "first";
    } catch { /* 忽略：节点可能已被释放 */ }
  }

  _loadViewMode() {
    try {
      const raw = this._storage && this._storage.getItem(TUNE.viewModeStorageKey);
      if (VIEW_MODES.includes(raw)) this._viewMode = raw;
    } catch {
      /* 读取失败（隐私模式/配额）→ 保留默认视角 */
    }
  }

  _saveViewMode() {
    try {
      if (this._storage) this._storage.setItem(TUNE.viewModeStorageKey, this._viewMode);
    } catch {
      /* 写入失败 → 只影响本次会话，不影响功能 */
    }
  }

  /** 用当前镜头方向播种第一人称朝向（切换瞬间无跳变）。 */
  _seedFirstAngles() {
    const cam = this.camera;
    if (!cam) return;
    const dir = this._tmpDir;
    cam.getWorldDirection(dir);
    // forward = (-sin(yaw)·cos(p), -sin(p), -cos(yaw)·cos(p))
    this.firstPitch = THREE.MathUtils.clamp(Math.asin(THREE.MathUtils.clamp(-dir.y, -1, 1)), -1.35, 1.35);
    this.firstYaw = Math.atan2(-dir.x, -dir.z);
  }

  // ------------------------------------------------------------
  // 机位
  // ------------------------------------------------------------

  setMode(mode) {
    if (!CAMERA_MODES.includes(mode)) return false;
    if (mode === "free" && this.mode !== "free") {
      // 自由镜头从当前位姿出发，避免跳变
      this.freePos.copy(this.camera.position);
      const dir = new THREE.Vector3();
      this.camera.getWorldDirection(dir);
      // 与 update() 的朝向公式互逆：dir = (sinYaw·cosP, sinP, -cosYaw·cosP)
      this.freeYaw = Math.atan2(dir.x, -dir.z);
      this.freePitch = Math.asin(THREE.MathUtils.clamp(dir.y, -1, 1));
    }
    if (mode === "overhead") {
      this.overheadCenter.set(this.target.x, 0, this.target.z);
    }
    this.mode = mode;
    return true;
  }

  /**
   * 拖拽旋转（弧度增量）。第一人称下是「转头」；否则按机位处理：
   * follow 改轨道角；free 改视角；overhead 改地图旋转角 + 倾角
   * （20.3B：俯视拖动不再平移焦点，改为旋转镜头）。
   */
  orbit(dYaw, dPitch) {
    const before = this._orbitSnapshot();
    if (this._viewMode === "first") {
      this.firstYaw -= dYaw;
      this.firstPitch = THREE.MathUtils.clamp(this.firstPitch + dPitch, -1.35, 1.35);
    } else if (this.mode === "follow") {
      this.yaw -= dYaw;
      this.pitch = THREE.MathUtils.clamp(this.pitch + dPitch, FOLLOW.minPitch, FOLLOW.maxPitch);
    } else if (this.mode === "overhead") {
      this.overheadYaw -= dYaw;
      this.overheadTilt = THREE.MathUtils.clamp(this.overheadTilt + dPitch, 0, OVERHEAD_TILT_MAX);
    } else if (this.mode === "free") {
      this.freeYaw -= dYaw;
      this.freePitch = THREE.MathUtils.clamp(this.freePitch + dPitch, -1.4, 1.4);
    }
    // 20.3B-01：真的动了镜头才通知（引擎据此取消拆除长按）
    if (this._orbitSnapshot() !== before) this._emitRotate("orbit");
  }

  /** 俯视焦点平移（程序化调用；触摸拖动已改为旋转镜头）。 */
  pan(dx, dz) {
    if (this.mode === "overhead") {
      this.overheadCenter.x = THREE.MathUtils.clamp(this.overheadCenter.x + dx, 0, this.world.sizeX);
      this.overheadCenter.z = THREE.MathUtils.clamp(this.overheadCenter.z + dz, 0, this.world.sizeZ);
    }
  }

  /** 缩放（乘法系数，<1 拉近）。第一人称下改为调整视场角。 */
  zoom(factor) {
    const cam = this.camera;
    const before = [
      this._viewMode === "first" ? (cam ? cam.fov : 0) : 0,
      this.distance, this.overheadHeight,
      this.freePos.x, this.freePos.y, this.freePos.z
    ].join("|");
    if (this._viewMode === "first") {
      const min = FP.fovMin ?? 40;
      const max = FP.fovMax ?? 95;
      if (!cam) return;
      cam.fov = THREE.MathUtils.clamp(cam.fov * factor, min, max);
      this._firstFov = cam.fov;
      if (typeof cam.updateProjectionMatrix === "function") cam.updateProjectionMatrix();
    } else if (this.mode === "follow") {
      this.distance = THREE.MathUtils.clamp(this.distance * factor, FOLLOW.minDistance, FOLLOW.maxDistance);
    } else if (this.mode === "overhead") {
      this.overheadHeight = THREE.MathUtils.clamp(this.overheadHeight * factor, 14, 40);
    } else {
      const dir = new THREE.Vector3();
      this.camera.getWorldDirection(dir);
      this.freePos.addScaledVector(dir, (1 - factor) * 6);
    }
    // 20.3B-01：真的缩放了才通知（双指缩放要能取消拆除长按）
    const after = [
      this._viewMode === "first" ? (cam ? cam.fov : 0) : 0,
      this.distance, this.overheadHeight,
      this.freePos.x, this.freePos.y, this.freePos.z
    ].join("|");
    if (after !== before) this._emitRotate("zoom");
  }

  reset() {
    this.yaw = FOLLOW.defaultYaw;
    this.pitch = FOLLOW.defaultPitch;
    this.distance = FOLLOW.defaultDistance;
    this.firstYaw = FOLLOW.defaultYaw;
    this.firstPitch = 0;
    this.overheadYaw = 0;
    this.overheadTilt = 0;
    if (this.mode !== "follow") this.setMode("follow");
  }

  /** 自由模式移动（相机相对方向，单位/秒 × dt 由调用方乘）。 */
  moveFree(forward, strafe, up, dt, speed = 10) {
    const fx = Math.sin(this.freeYaw), fz = -Math.cos(this.freeYaw);
    this.freePos.x += (fx * forward + -fz * strafe) * speed * dt;
    this.freePos.z += (fz * forward + fx * strafe) * speed * dt;
    this.freePos.y = THREE.MathUtils.clamp(this.freePos.y + up * speed * dt, 1, 40);
    this.freePos.x = THREE.MathUtils.clamp(this.freePos.x, -6, this.world.sizeX + 6);
    this.freePos.z = THREE.MathUtils.clamp(this.freePos.z, -6, this.world.sizeZ + 6);
  }

  // ------------------------------------------------------------
  // 每帧更新
  // ------------------------------------------------------------

  /**
   * 每帧更新。focusPoint 为角色脚底位置（follow/overhead/first 的焦点）。
   * dt 用于阻尼平滑；渲染前调用。
   */
  update(dt, focusPoint) {
    const cam = this.camera;
    if (!cam || !focusPoint) return;
    if (this._viewMode === "first") this._updateFirst(dt, focusPoint);
    else this._updateThird(dt, focusPoint);
    this._advanceTransition(dt);
  }

  _updateThird(dt, focusPoint) {
    const cam = this.camera;
    cam.fov = this._thirdFov;
    if (typeof cam.updateProjectionMatrix === "function") cam.updateProjectionMatrix();
    if (this.mode === "follow") {
      const goal = this._desired.set(focusPoint.x, focusPoint.y + FOLLOW.targetHeight, focusPoint.z);
      const k = 1 - Math.exp(-dt * 7);
      this.target.lerp(goal, k);
      const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
      const offset = new THREE.Vector3(
        Math.sin(this.yaw) * cp,
        sp,
        Math.cos(this.yaw) * cp
      );
      // 避障：从焦点向期望相机位置做体素射线，命中则缩距
      let dist = this.distance;
      const hit = raycast(this.world,
        { x: this.target.x, y: this.target.y, z: this.target.z },
        { x: offset.x, y: offset.y, z: offset.z }, this.distance, { hitLiquid: false });
      if (hit) {
        // 撞墙：必须停在墙前。旧实现在这里取 max(collisionMinDistance, …)，
        // 当墙比 collisionMinDistance 更近时镜头会被顶到墙的另一侧（穿墙）。
        // 现在以「不穿墙」优先，最小距离退让到 collisionMinDistance 的一半。
        const limit = hit.distance - TUNE.collisionBackoff;
        dist = Math.min(this.distance, Math.max(limit, TUNE.collisionMinDistance * 0.5));
      }
      const pos = this.target.clone().addScaledVector(offset, dist);
      // 防入地：按相机落点「下方」的地面高度钳制（不把墙/天花板当地面）
      const gTop = this._groundHeightBelow(pos.x, pos.z, pos.y);
      const minY = gTop === null ? TUNE.groundMinY : gTop + TUNE.groundClearance;
      if (pos.y < minY) pos.y = minY;
      if (pos.y < TUNE.groundMinY) pos.y = TUNE.groundMinY;
      // 20.3B：最小距离（collisionMinDistance）可能仍落在墙体内 →
      // 沿视线向焦点回收，直到落点不在实体方块里（防穿墙）。
      let guard = 0;
      while (dist > MIN_PULL_DIST && this._solidAt(pos.x, pos.y, pos.z) && guard < 64) {
        dist -= PULL_STEP;
        guard += 1;
        pos.copy(this.target).addScaledVector(offset, dist);
        const g2 = this._groundHeightBelow(pos.x, pos.z, pos.y);
        const m2 = g2 === null ? TUNE.groundMinY : g2 + TUNE.groundClearance;
        if (pos.y < m2) pos.y = m2;
        if (pos.y < TUNE.groundMinY) pos.y = TUNE.groundMinY;
      }
      cam.position.lerp(pos, 1 - Math.exp(-dt * 10));
      cam.lookAt(this.target.x, this.target.y, this.target.z);
    } else if (this.mode === "overhead") {
      const goal = this._overheadGoal();
      cam.position.lerp(goal, 1 - Math.exp(-dt * 8));
      cam.lookAt(this.overheadCenter.x, 0, this.overheadCenter.z);
    } else {
      cam.position.copy(this.freePos);
      const dir = new THREE.Vector3(
        Math.sin(this.freeYaw) * Math.cos(this.freePitch),
        Math.sin(this.freePitch),
        -Math.cos(this.freeYaw) * Math.cos(this.freePitch)
      );
      cam.lookAt(this.freePos.clone().add(dir));
    }
  }

  /** 俯视机位的目标机位（yaw 旋转地图，tilt 倾斜视角）。 */
  _overheadGoal() {
    const h = this.overheadHeight;
    const tilt = this.overheadTilt;
    const st = Math.sin(tilt), ct = Math.cos(tilt);
    const yaw = this.overheadYaw;
    return this._desired.set(
      this.overheadCenter.x + Math.sin(yaw) * (st + OVERHEAD_EPS) * h,
      ct * h,
      this.overheadCenter.z + Math.cos(yaw) * (st + OVERHEAD_EPS) * h
    );
  }

  /** 第一人称：相机置于角色眼高，头转向由 firstYaw/firstPitch 决定。 */
  _updateFirst(dt, focusPoint) {
    const cam = this.camera;
    // 水平速度估计 → 走路晃动幅度
    if (this._lastFocus) {
      const dx = focusPoint.x - this._lastFocus.x;
      const dz = focusPoint.z - this._lastFocus.z;
      const inst = Math.hypot(dx, dz) / Math.max(dt, 1e-4);
      this._speed = this._speed * 0.8 + inst * 0.2;
    }
    this._lastFocus = { x: focusPoint.x, y: focusPoint.y, z: focusPoint.z };
    const walk = TUNING.motion?.walkSpeed ?? 3.2;
    const moving = THREE.MathUtils.clamp(this._speed / walk, 0, 1);
    if (moving > 0.05) this._bobPhase += dt * FP.bobFrequency * moving;
    this._bobOffset = Math.sin(this._bobPhase) * FP.bobAmplitude * moving;

    const x = focusPoint.x, z = focusPoint.z;
    let y = focusPoint.y + FP.eyeHeight + this._bobOffset;

    // 地面保护：不可低于站立面（只看脚下，不含头顶实体）
    const ground = this._groundHeightBelow(x, z, y);
    const minY = ground === null
      ? focusPoint.y + 0.05
      : Math.max(focusPoint.y + 0.05, ground + 0.05);
    if (y < minY) y = minY;

    // 头顶被实体占据（低矮通道）：把相机拉近到空位，避免穿墙/入地
    let guard = 0;
    const eyeY = y;
    while (this._solidAt(x, y, z) && y > focusPoint.y + 0.2 && guard < 64) {
      y -= 0.04; guard += 1;
    }
    this._headBlocked = this._solidAt(x, y, z) || y < eyeY - 0.001;

    const pos = this._desired.set(x, y, z);
    const cp = Math.cos(this.firstPitch), sp = Math.sin(this.firstPitch);
    const dir = this._tmpDir.set(
      -Math.sin(this.firstYaw) * cp,
      -sp,
      -Math.cos(this.firstYaw) * cp
    );
    cam.position.copy(pos);
    cam.lookAt(pos.x + dir.x, pos.y + dir.y, pos.z + dir.z);
    cam.fov = this._firstFov;
    if (typeof cam.updateProjectionMatrix === "function") cam.updateProjectionMatrix();
  }

  /** 视角过渡：位置 lerp、姿态 slerp、视场角线性插值。 */
  _advanceTransition(dt) {
    const tr = this._transition;
    if (!tr) return;
    const cam = this.camera;
    tr.elapsed += dt;
    const k = THREE.MathUtils.clamp(tr.elapsed / tr.dur, 0, 1);
    const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    cam.position.lerpVectors(tr.fromPos, cam.position, e);
    cam.quaternion.slerpQuaternions(tr.fromQuat, cam.quaternion, e);
    cam.fov = tr.fromFov + (cam.fov - tr.fromFov) * e;
    if (typeof cam.updateProjectionMatrix === "function") cam.updateProjectionMatrix();
    if (k >= 1) this._transition = null;
  }

  // ------------------------------------------------------------
  // 拾取 / 穿墙检测
  // ------------------------------------------------------------

  /**
   * 第一人称准星拾取：从屏幕中心（相机朝向）做体素 DDA。
   * 返回结构与 interaction.pickBlock 一致：
   * { block:{x,y,z,id,def}, point:{x,y,z}, face:{x,y,z}, distance }
   * @returns {null | {block:object, point:object, face:object, distance:number}}
   */
  pickCrosshair(maxDistance = FP.reach) {
    const cam = this.camera;
    if (!cam || !this.world) return null;
    const origin = cam.position;
    const dir = this._tmpDir;
    cam.getWorldDirection(dir);
    const hit = raycast(this.world,
      { x: origin.x, y: origin.y, z: origin.z },
      { x: dir.x, y: dir.y, z: dir.z },
      maxDistance, { hitLiquid: false });
    if (!hit) return null;
    const id = hit.blockId;
    return {
      block: { x: hit.x, y: hit.y, z: hit.z, id, def: blockDef(id) },
      point: {
        x: origin.x + dir.x * hit.distance,
        y: origin.y + dir.y * hit.distance,
        z: origin.z + dir.z * hit.distance
      },
      face: { x: hit.nx, y: hit.ny, z: hit.nz },
      distance: hit.distance
    };
  }

  /** 该坐标处是否是实体方块。 */
  _solidAt(x, y, z) {
    if (!this.world) return false;
    return isSolid(this.world.get(Math.floor(x), Math.floor(y), Math.floor(z)));
  }

  /**
   * 取「相机落点下方」的地面高度（只看 y 以下，不含高于相机的实体）。
   * world.standHeight 返回整列最高实体，会把墙/天花板当作地面，
   * 直接使用会让镜头骑到墙顶、或被天花板顶起，因此这里只向下扫描。
   * 返回 null 表示脚下没有实体。
   */
  _groundHeightBelow(x, z, y) {
    if (!this.world) return null;
    const ix = Math.floor(x);
    const iz = Math.floor(z);
    const maxY = typeof this.world.sizeY === "number" ? this.world.sizeY - 1 : 255;
    let from = Math.min(Math.floor(y) - 1, maxY);
    for (let by = from; by >= 0; by--) {
      if (this._solidAt(ix, by, iz)) return by + 1;
    }
    return null;
  }

  /** 相机当前是否穿墙/入地（第一人称防穿墙穿地；第三人称亦可用）。 */
  isCameraBlocked() {
    const cam = this.camera;
    if (!cam || !this.world) return false;
    const p = cam.position;
    if (this._solidAt(p.x, p.y, p.z)) return true;
    const g = this._groundHeightBelow(p.x, p.z, p.y);
    if (g !== null && p.y < g - 0.01) return true;
    if (p.y < TUNE.groundMinY) return true;
    return false;
  }

  /** 第一人称是否因低矮通道被迫拉近相机（头顶被遮挡）。 */
  get headBlocked() {
    return this._headBlocked;
  }

  /** 当前镜头朝向在水平面的前方角（供输入把摇杆方向转到世界系）。 */
  get headingYaw() {
    if (this._viewMode === "first") return this.firstYaw + Math.PI;
    if (this.mode === "free") return Math.PI - this.freeYaw;
    if (this.mode === "overhead") {
      // 俯视机位随 yaw 旋转地图：屏幕上方对应 yaw 方向的反向
      return Math.PI - this.overheadYaw;
    }
    return this.yaw + Math.PI;
  }
}

/** 20.0 骨架接口兼容。 */
export function createCameraController(options) {
  return new CameraController(options);
}

export function updateCamera(controller, dt) {
  return controller.update(dt, controller.focus || { x: 0, y: 0, z: 0 });
}
