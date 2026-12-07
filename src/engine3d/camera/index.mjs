// ============================================================
// ORBIT 3.0 · engine3d/camera
// 职责：镜头控制：三模式——
//   follow   第三人称跟随（默认探索视角）：绕角色轨道旋转/缩放，
//            平滑阻尼跟随，体素射线避障缩距；
//   overhead 高角度俯视（建造模式预备）：高空俯瞰，拖拽平移焦点；
//   free     自由观察：镜头独立飞行（WASD/拖拽），角色不移动。
// 镜头只产出 three 相机位姿，绝不写角色位置；模式切换保持角色
// 状态不变。命中/避障判定走 physics.raycast（体素 DDA）。
// 依赖方向：engine（骨架声明）；实现使用 three + physics。
// 阶段：第 20.1 —— 真实实现（替换 20.0 骨架）。
// ============================================================
import * as THREE from "three";
import { raycast } from "../physics/index.mjs";

export const MODULE = Object.freeze({
  name: "camera",
  stage: "20.2B",
  dependsOn: Object.freeze(["engine"])
});

export const CAMERA_MODES = Object.freeze(["follow", "overhead", "free"]);

const FOLLOW = {
  minDistance: 3.5, maxDistance: 16, defaultDistance: 8.5,
  minPitch: 0.12, maxPitch: 1.35, defaultPitch: 0.62,
  // 默认偏航：offset=(sinYaw, ·, cosYaw)，取 -0.47 使相机落在
  // 角色西南侧（家园出生点南侧开阔；原值 π·0.85 使相机朝向
  // 东北，正对住宅屋顶，出生即被避障缩距到 ~3.4，20.2B 实测修正）
  defaultYaw: -0.47,
  targetHeight: 1.55
};
/** 默认跟随镜头参数（20.2B 文档化）：俯角 0.62 rad ≈ 35.5°，
 * 距离 8.5，焦点高度 +1.55——斜俯视可爱沙盒的默认构图。 */
export const FOLLOW_DEFAULTS = Object.freeze({ ...FOLLOW });

export class CameraController {
  constructor({ world, camera }) {
    this.world = world;
    this.camera = camera;
    this.mode = "follow";
    this.yaw = FOLLOW.defaultYaw;   // 出生时从西南侧看向角色（家园出生点南侧开阔，不被住宅屋顶遮挡）
    this.pitch = FOLLOW.defaultPitch;
    this.distance = FOLLOW.defaultDistance;
    this.target = new THREE.Vector3(5.5, 6.5, 25.5); // 平滑后的焦点
    this.freePos = new THREE.Vector3(5.5, 9, 34);
    this.freeYaw = Math.PI;
    this.freePitch = -0.35;
    this.overheadHeight = 26;
    this.overheadCenter = new THREE.Vector3(16, 5, 16);
    this._desired = new THREE.Vector3();
  }

  setMode(mode) {
    if (!CAMERA_MODES.includes(mode)) return false;
    if (mode === "free" && this.mode !== "free") {
      // 自由镜头从当前跟随位姿出发，避免跳变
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

  /** 拖拽旋转（弧度增量）。follow 改轨道角；free 改视角；overhead 平移焦点。 */
  orbit(dYaw, dPitch) {
    if (this.mode === "follow") {
      this.yaw -= dYaw;
      this.pitch = THREE.MathUtils.clamp(this.pitch + dPitch, FOLLOW.minPitch, FOLLOW.maxPitch);
    } else if (this.mode === "free") {
      this.freeYaw -= dYaw;
      this.freePitch = THREE.MathUtils.clamp(this.freePitch + dPitch, -1.4, 1.4);
    }
  }

  pan(dx, dz) {
    if (this.mode === "overhead") {
      this.overheadCenter.x = THREE.MathUtils.clamp(this.overheadCenter.x + dx, 0, this.world.sizeX);
      this.overheadCenter.z = THREE.MathUtils.clamp(this.overheadCenter.z + dz, 0, this.world.sizeZ);
    }
  }

  /** 缩放（乘法系数，<1 拉近）。 */
  zoom(factor) {
    if (this.mode === "follow") {
      this.distance = THREE.MathUtils.clamp(this.distance * factor, FOLLOW.minDistance, FOLLOW.maxDistance);
    } else if (this.mode === "overhead") {
      this.overheadHeight = THREE.MathUtils.clamp(this.overheadHeight * factor, 14, 40);
    } else {
      const dir = new THREE.Vector3();
      this.camera.getWorldDirection(dir);
      this.freePos.addScaledVector(dir, (1 - factor) * 6);
    }
  }

  reset() {
    this.yaw = FOLLOW.defaultYaw;
    this.pitch = FOLLOW.defaultPitch;
    this.distance = FOLLOW.defaultDistance;
    if (this.mode !== "follow") this.setMode("follow");
  }

  /** 自由模式移动（相机相对方向，单位/秒 × dt 由调用方乘）。 */
  moveFree(forward, strafe, up, dt, speed = 10) {
    const sin = Math.sin(this.freeYaw), cos = Math.cos(this.freeYaw);
    // freeYaw 定义：朝向向量 = (sin(yaw)*cos(p), sin(p), -cos(yaw)*cos(p)) 的水平分量
    const fx = Math.sin(this.freeYaw), fz = -Math.cos(this.freeYaw);
    this.freePos.x += (fx * forward + -fz * strafe) * speed * dt;
    this.freePos.z += (fz * forward + fx * strafe) * speed * dt;
    this.freePos.y = THREE.MathUtils.clamp(this.freePos.y + up * speed * dt, 1, 40);
    this.freePos.x = THREE.MathUtils.clamp(this.freePos.x, -6, this.world.sizeX + 6);
    this.freePos.z = THREE.MathUtils.clamp(this.freePos.z, -6, this.world.sizeZ + 6);
  }

  /**
   * 每帧更新。focusPoint 为角色脚底位置（follow/overhead 焦点）。
   * dt 用于阻尼平滑；渲染前调用。
   */
  update(dt, focusPoint) {
    const cam = this.camera;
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
      const dir = offset.clone();
      const hit = raycast(this.world,
        { x: this.target.x, y: this.target.y, z: this.target.z },
        { x: dir.x, y: dir.y, z: dir.z }, this.distance, { hitLiquid: false });
      if (hit) dist = Math.max(1.4, hit.distance - 0.35);
      const pos = this.target.clone().addScaledVector(offset, dist);
      // 防入地（20.2B 补强）：按相机落点列的地形表面高度钳制，
      // 避免低角度绕到高地背面时镜头钻入地形。
      const gTop = this.world.standHeight(Math.floor(pos.x), Math.floor(pos.z));
      const minY = gTop === null ? 0.6 : gTop + 0.45;
      if (pos.y < minY) pos.y = minY;
      if (pos.y < 0.6) pos.y = 0.6;
      cam.position.lerp(pos, 1 - Math.exp(-dt * 10));
      cam.lookAt(this.target.x, this.target.y, this.target.z);
    } else if (this.mode === "overhead") {
      const goal = new THREE.Vector3(
        this.overheadCenter.x, this.overheadHeight, this.overheadCenter.z + 0.02
      );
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

  /** 当前镜头朝向在水平面的前方角（供输入把摇杆方向转到世界系）。 */
  get headingYaw() {
    if (this.mode === "free") return Math.PI - this.freeYaw;
    if (this.mode === "overhead") return Math.PI; // 俯视固定北向：屏幕上 = -Z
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
