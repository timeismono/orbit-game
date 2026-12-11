// ============================================================
// ORBIT 3.0 · engine3d/building/effects —— 拆除反馈（视觉/音效/触觉）
// 职责：
//   - 碎屑粒子：少量小方块（数量取自 TUNING.demolition.debrisCount），
//     有初速度与重力，寿命结束必须回收；几何体共享、材质按颜色
//     引用计数，绝不每次 new（无泄漏）。
//   - 拆除音效：WebAudio 现场合成（不新增资源文件），音量取自
//     TUNING.demolition.volume；无用户交互时静默失败，绝不抛错。
//   - 触觉：navigator.vibrate，不支持时静默。
//   - 方块消失动画：时长常量 TUNING.demolition.breakAnimSeconds，
//     由本模块的 playBreakAnimation 提供缩放消散，引擎也可自行驱动。
// 本模块可 import three（仅在浏览器/打包环境使用）。
// ============================================================

import * as THREE from "three";
import { TUNING } from "../config/tuning.mjs";
import { blockDef } from "../voxel/blocks.mjs";

/** 方块消失动画时长（秒）。 */
export const BREAK_ANIM_SECONDS = TUNING.demolition.breakAnimSeconds;

/** 碎屑粒子数上限（TUNING）。 */
export const DEBRIS_COUNT = TUNING.demolition.debrisCount;

const GRAVITY = -18;

/** 取材质颜色（def.colors.top 优先）。 */
function blockColor(blockId, fallback) {
  if (fallback !== undefined && fallback !== null) return fallback;
  const def = blockDef(blockId);
  const colors = def && def.colors;
  if (colors) {
    if (colors.top !== undefined) return colors.top;
    if (colors.side !== undefined) return colors.side;
  }
  return 0xb9b3a6;
}

export class DemolitionEffects {
  /**
   * @param {object} [opts]
   * @param {THREE.Scene} [opts.scene] 场景（缺省则只做音效/触觉）
   * @param {THREE.Camera} [opts.camera] 相机（可选，用于朝向）
   */
  constructor({ scene = null, camera = null } = {}) {
    this.scene = scene || null;
    this.camera = camera || null;
    /** 共享的单位立方体几何体（所有碎屑/消散块复用）。 */
    this.geometry = new THREE.BoxGeometry(1, 1, 1);
    /** 材质缓存：颜色 -> {material, refs} */
    this.materials = new Map();
    /** 活跃粒子数组。 */
    this.particles = [];
    /** WebAudio 上下文（懒创建）。 */
    this.audioCtx = null;
    this.audioBuffer = null;
    this.disposed = false;
  }

  // ------------------------------------------------------------
  // 碎屑
  // ------------------------------------------------------------

  /**
   * 生成一组碎屑粒子。
   * @param {{x:number,y:number,z:number}} cell 被拆方块所在格
   * @param {number} blockId 被拆方块 id（决定默认颜色）
   * @param {number} [color] 可选颜色覆盖
   * @returns {number} 实际生成的粒子数
   */
  burst(cell, blockId, color = null) {
    if (this.disposed || !this.scene) return 0;
    if (TUNING.demolition.spawnDebris === false) return 0;
    if (!cell) return 0;
    const count = Math.max(0, Math.min(DEBRIS_COUNT, Math.floor(TUNING.demolition.debrisCount) || 0));
    if (count <= 0) return 0;
    const hex = blockColor(blockId, color);
    const cx = cell.x + 0.5;
    const cy = cell.y + 0.5;
    const cz = cell.z + 0.5;
    for (let i = 0; i < count; i += 1) {
      const mesh = this._makeMesh(hex, 0.09 + Math.random() * 0.07);
      mesh.position.set(
        cx + (Math.random() - 0.5) * 0.6,
        cy + (Math.random() - 0.5) * 0.6,
        cz + (Math.random() - 0.5) * 0.6
      );
      this.scene.add(mesh);
      const life = 0.45 + Math.random() * 0.45;
      this.particles.push({
        mesh,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 2.6,
          1.4 + Math.random() * 2.2,
          (Math.random() - 0.5) * 2.6
        ),
        life,
        maxLife: life,
        spin: (Math.random() - 0.5) * 6,
        baseScale: mesh.scale.x
      });
    }
    return count;
  }

  /**
   * 放置 burst：少量向上小粒子 + 放置音效 + 轻震动。
   * 乐观落地瞬间调用（不等服务端确认）。
   */
  placeBurst(cell, blockId, color = null) {
    const n = this.burst(cell, blockId, color);
    this.playSound("place");
    this.vibrate(10);
    return n;
  }

  /** 乐观回滚闪红：红色消散块 + 拒绝音效 + 震动（回滚必须可见）。 */
  rejectFlash(cell, blockId = null) {
    if (cell) this.playBreakAnimation(cell, blockId, 0xe05252, 0.35);
    this.playSound("reject");
    this.vibrate([30, 40, 30]);
  }

  /**
   * 方块消失动画（缩放消散）：与碎屑粒子共用几何体/材质。
   * @param {{x:number,y:number,z:number}} cell
   * @param {number} blockId
   * @param {number} [color]
   * @param {number} [durationSeconds] 默认 TUNING.demolition.breakAnimSeconds
   */
  playBreakAnimation(cell, blockId, color = null, durationSeconds = BREAK_ANIM_SECONDS) {
    if (this.disposed || !this.scene || !cell) return null;
    const hex = blockColor(blockId, color);
    const mesh = this._makeMesh(hex, 1);
    mesh.position.set(cell.x + 0.5, cell.y + 0.5, cell.z + 0.5);
    this.scene.add(mesh);
    const life = Number.isFinite(durationSeconds) && durationSeconds > 0
      ? durationSeconds : BREAK_ANIM_SECONDS;
    const particle = {
      mesh,
      vel: new THREE.Vector3(0, 0, 0),
      life,
      maxLife: life,
      spin: 0,
      baseScale: 1,
      shrink: true
    };
    this.particles.push(particle);
    return mesh;
  }

  // ------------------------------------------------------------
  // 音效 / 触觉
  // ------------------------------------------------------------

  /**
   * 播放拆除音效（WebAudio 现场合成，不新增资源文件）。
   * @param {string} [kind] "break" | "tick" | "reject"
   * @returns {boolean} 是否真的播放
   */
  playSound(kind = "break") {
    if (this.disposed) return false;
    if (TUNING.demolition.playSound === false) return false;
    try {
      const Ctor = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!Ctor) return false;
      if (!this.audioCtx) {
        // 首次创建 AudioContext 可能阻塞主线程数百毫秒：若发生在
        // pointerdown 按下反馈里，会把点按时长撑过 tapMaxMs 导致
        // 第一次点击丢失。异步创建、本次静默，下次起正常发声。
        if (!this._audioCtxPending) {
          this._audioCtxPending = true;
          setTimeout(() => {
            this._audioCtxPending = false;
            try { if (!this.audioCtx && !this.disposed) this.audioCtx = new Ctor(); } catch { /* 静默 */ }
          }, 0);
        }
        return false;
      }
      const ctx = this.audioCtx;
      if (ctx.state === "suspended" && typeof ctx.resume === "function") {
        // 没有用户交互时恢复会失败：静默忽略
        try { ctx.resume(); } catch { /* 忽略 */ }
      }
      const volume = Number.isFinite(TUNING.demolition.volume) ? TUNING.demolition.volume : 0.25;
      const now = ctx.currentTime;
      if (kind === "tick") {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(680, now);
        gain.gain.setValueAtTime(volume * 0.35, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(now); osc.stop(now + 0.08);
        return true;
      }
      if (kind === "place") {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(320, now);
        osc.frequency.exponentialRampToValueAtTime(180, now + 0.09);
        gain.gain.setValueAtTime(volume * 0.7, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(now); osc.stop(now + 0.13);
        return true;
      }
      if (kind === "reject") {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(180, now);
        osc.frequency.exponentialRampToValueAtTime(90, now + 0.14);
        gain.gain.setValueAtTime(volume * 0.4, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(now); osc.stop(now + 0.18);
        return true;
      }
      // 默认 break：短促噪声爆裂
      const src = ctx.createBufferSource();
      src.buffer = this._noiseBuffer(ctx);
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(1400, now);
      filter.frequency.exponentialRampToValueAtTime(320, now + 0.18);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
      src.connect(filter); filter.connect(gain); gain.connect(ctx.destination);
      src.start(now); src.stop(now + 0.22);
      return true;
    } catch {
      // 没有用户交互 / 浏览器不支持：静默
      return false;
    }
  }

  /**
   * 触觉反馈（navigator.vibrate）；不支持时静默。
   * @param {number|number[]} [pattern]
   */
  vibrate(pattern = 18) {
    if (this.disposed) return false;
    if (TUNING.demolition.haptics === false) return false;
    try {
      const nav = globalThis.navigator;
      if (!nav || typeof nav.vibrate !== "function") return false;
      nav.vibrate(pattern);
      return true;
    } catch {
      return false;
    }
  }

  /** 组合反馈：碎屑 + 音效 + 触觉。 */
  feedback(cell, blockId, color = null) {
    this.burst(cell, blockId, color);
    this.playSound("break");
    this.vibrate(18);
  }

  // ------------------------------------------------------------
  // 更新与回收
  // ------------------------------------------------------------

  /**
   * 推进粒子（每帧调用）。
   * @param {number} dt 帧间隔（秒）
   */
  update(dt) {
    if (this.disposed) return;
    const step = Number.isFinite(dt) ? Math.max(0, dt) : 0;
    if (step <= 0) return;
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const p = this.particles[i];
      p.life -= step;
      if (p.life <= 0) {
        this._releaseMesh(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      if (!p.shrink) {
        p.vel.y += GRAVITY * step;
        p.mesh.position.addScaledVector(p.vel, step);
        p.mesh.rotation.x += p.spin * step;
        p.mesh.rotation.z += p.spin * 0.6 * step;
        // 落地反弹（简化：到 y=0 附近停下）
        if (p.mesh.position.y < 0.05) {
          p.mesh.position.y = 0.05;
          p.vel.y = Math.abs(p.vel.y) * 0.32;
          p.vel.x *= 0.7; p.vel.z *= 0.7;
          p.spin *= 0.6;
        }
      } else {
        const k = Math.max(0, p.life / p.maxLife);
        p.mesh.scale.setScalar(p.baseScale * k);
        p.mesh.position.y += 0.6 * step;
      }
    }
  }

  /** 全部回收（几何体、材质、粒子、音频上下文）。 */
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    for (const p of this.particles) this._releaseMesh(p.mesh);
    this.particles.length = 0;
    for (const entry of this.materials.values()) {
      if (entry.material && typeof entry.material.dispose === "function") entry.material.dispose();
    }
    this.materials.clear();
    if (this.geometry && typeof this.geometry.dispose === "function") this.geometry.dispose();
    this.geometry = null;
    if (this.audioCtx) {
      try { this.audioCtx.close(); } catch { /* 忽略 */ }
      this.audioCtx = null;
    }
    this.audioBuffer = null;
  }

  // ------------------------------------------------------------
  // 内部
  // ------------------------------------------------------------

  /** 取（必要时创建）共享几何体 + 按颜色引用计数的材质。 */
  _makeMesh(colorHex, scale) {
    const key = Number(colorHex) || 0xffffff;
    let entry = this.materials.get(key);
    if (!entry) {
      entry = {
        material: new THREE.MeshBasicMaterial({ color: key, transparent: true, opacity: 0.95 }),
        refs: 0
      };
      this.materials.set(key, entry);
    }
    entry.refs += 1;
    const mesh = new THREE.Mesh(this.geometry, entry.material);
    mesh.scale.setScalar(scale);
    mesh.renderOrder = 9;
    return mesh;
  }

  /** 释放一个粒子的网格：材质引用计数 -1，归零即销毁材质。 */
  _releaseMesh(mesh) {
    if (!mesh) return;
    if (this.scene) this.scene.remove(mesh);
    const material = mesh.material;
    if (material && material.userData && material.userData.refKey !== undefined) {
      // 兼容路径（当前实现用 Map 记账，保留钩子）
    }
    for (const [key, entry] of this.materials) {
      if (entry.material === material) {
        entry.refs -= 1;
        if (entry.refs <= 0) {
          if (typeof entry.material.dispose === "function") entry.material.dispose();
          this.materials.delete(key);
        }
        break;
      }
    }
    mesh.material = null;
  }

  /** 1 段短噪声（缓存复用）。 */
  _noiseBuffer(ctx) {
    if (this.audioBuffer && this.audioBuffer.sampleRate === ctx.sampleRate) return this.audioBuffer;
    const len = Math.floor(ctx.sampleRate * 0.25);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    this.audioBuffer = buffer;
    return buffer;
  }
}
