// ============================================================
// ORBIT 3.0 · engine3d/building/preview —— 建造预览（视觉层）
// 职责：半透明建造预览方块 + 合法/非法配色 + 命中面高亮 + 朝向
//   指示 + 建造网格 + 拆除进度环。
// 生命周期纪律（第七节）：
//   - 全局只维护固定数量的对象：ghost / outline / face / rotMark /
//     progressRing / grid。绝不按方块类型或目标数量动态创建对象。
//   - 目标变化 → 立即更新坐标；没有合法命中 → 立即隐藏；
//     切换物品 / 退出建造模式 / 切换地图 → reset() 立即清除。
//   - dispose() 回收全部几何体、材质、纹理；不注册任何全局
//     事件监听器（无监听器可泄漏）。
// 视觉口径全部取自 TUNING.preview，禁止硬编码。
// 预览只读，不写世界；数据层（rules/session）与本模块完全分离。
// ============================================================

import * as THREE from "three";
import { TUNING } from "../config/tuning.mjs";

const PREVIEW = TUNING.preview;
const FACE_COLOR = 0xffffff;
const RING_TRACK_COLOR = "rgba(243,247,232,0.22)";

/** 建造预览：半透明幽灵方块 + 面高亮 + 朝向指示 + 进度环 + 网格。 */
export class BuildPreview {
  constructor({ scene = null, camera = null, gridSize = 32 } = {}) {
    this.scene = scene || null;
    this.camera = camera || null;
    this.gridSize = gridSize;
    this.group = new THREE.Group();
    this.group.name = "orbit3d-build-preview";
    this.group.visible = false;
    this.group.renderOrder = 10;

    // 幽灵方块（半透明）—— 尺度略大于 1 格，避免与目标块重合闪烁
    const geo = new THREE.BoxGeometry(PREVIEW.scale, PREVIEW.scale, PREVIEW.scale);
    this.ghostMaterial = new THREE.MeshBasicMaterial({
      color: PREVIEW.validColor,
      transparent: true,
      opacity: PREVIEW.opacity,
      depthWrite: false
    });
    this.ghost = new THREE.Mesh(geo, this.ghostMaterial);
    this.ghost.name = "build-ghost";

    // 轮廓线：柔和描边（固定配色，只高亮当前选中目标）
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(PREVIEW.scale * 1.02, PREVIEW.scale * 1.02, PREVIEW.scale * 1.02)),
      new THREE.LineBasicMaterial({
        color: PREVIEW.outlineColor,
        transparent: true,
        opacity: PREVIEW.outlineOpacity,
        depthTest: false
      })
    );
    this.outline = edges;
    this.outline.material.linewidth = PREVIEW.outlineWidth;

    // 命中面高亮（贴在被点击的那个面上）
    this.faceMaterial = new THREE.MeshBasicMaterial({
      color: FACE_COLOR,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    this.face = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 0.98), this.faceMaterial);

    // 朝向指示（当前方块均为立方体，旋转仅作为朝向元数据可视化）
    this.rotMark = new THREE.Mesh(
      new THREE.ConeGeometry(0.12, 0.28, 4),
      new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.95, depthTest: false })
    );
    this.rotMark.rotation.z = -Math.PI / 2;

    // 拆除进度环（Sprite，永远面向相机）——懒创建，仅一个实例
    this.ring = null;
    this.ringCanvas = null;
    this.ringTexture = null;
    this.ringProgress = -1;

    this.group.add(this.ghost, this.outline, this.face, this.rotMark);

    // 建造网格（只在建造模式出现；浏览模式完全隐藏）
    this.grid = new THREE.GridHelper(gridSize, gridSize, 0x9fd8ff, 0x6f96b4);
    this.grid.name = "build-grid";
    this.grid.material.transparent = true;
    this.grid.material.opacity = 0.28;
    this.grid.material.depthWrite = false;
    this.grid.visible = false;
    this.group.add(this.grid);

    /** 当前状态（供外部判断是否需要重算）。 */
    this.mode = "none";        // "none" | "place" | "demolish"
    this.cell = null;          // 当前目标格
    this.valid = true;         // 当前目标是否合法

    if (this.scene) this.scene.add(this.group);
  }

  // ------------------------------------------------------------
  // 放置预览
  // ------------------------------------------------------------

  /**
   * 显示放置预览。
   * @param {{x:number,y:number,z:number}} cell 目标格（null → 隐藏）
   * @param {boolean} [valid] 是否合法（决定淡绿 / 淡红）
   * @param {number} [rot] 朝向 0..3
   */
  show(cell, valid = true, rot = 0) {
    if (!cell) return this.hide();
    this.mode = "place";
    this.cell = { x: cell.x, y: cell.y, z: cell.z };
    this.valid = !!valid;
    const color = valid ? PREVIEW.validColor : PREVIEW.invalidColor;
    this.ghostMaterial.color.setHex(color);
    this.ghostMaterial.opacity = PREVIEW.opacity;
    const cx = cell.x + 0.5;
    const cy = cell.y + 0.5;
    const cz = cell.z + 0.5;
    this.ghost.position.set(cx, cy, cz);
    this.ghost.scale.setScalar(1);
    this.outline.position.set(cx, cy, cz);
    // 朝向指示：贴在方块的一个面上，随 rot 绕 Y 轴转动
    const angle = (rot % 4) * (Math.PI / 2);
    const radius = 0.56;
    this.rotMark.position.set(
      cx + Math.cos(angle) * radius,
      cy,
      cz + Math.sin(angle) * radius
    );
    this.rotMark.rotation.set(0, -angle, -Math.PI / 2);
    // 放置预览与拆除进度互斥
    this._hideRing();
    this.group.visible = true;
    return this;
  }

  /**
   * 显示拆除进度表现（进度环 + 破损着色）。
   * 与放置预览互斥：调用时隐藏 ghost / face / rotMark。
   * @param {{x:number,y:number,z:number}} cell 正在拆除的目标格
   * @param {number} progress 0..1
   */
  showDemolition(cell, progress = 0) {
    if (!cell) return this.hide();
    const p = Math.max(0, Math.min(1, Number(progress) || 0));
    this.mode = "demolish";
    this.cell = { x: cell.x, y: cell.y, z: cell.z };
    this.valid = false;
    const cx = cell.x + 0.5;
    const cy = cell.y + 0.5;
    const cz = cell.z + 0.5;
    // 目标块用淡红表示「正在被破坏」，透明度随进度提升
    this.ghostMaterial.color.setHex(PREVIEW.invalidColor);
    this.ghostMaterial.opacity = 0.18 + 0.42 * p;
    this.ghost.position.set(cx, cy, cz);
    this.ghost.scale.setScalar(1 + 0.04 * p);
    this.outline.position.set(cx, cy, cz);
    this.face.visible = false;
    this.rotMark.visible = false;
    this._ensureRing();
    this._updateRing(p, cx, cy, cz);
    this.group.visible = true;
    return this;
  }

  /**
   * 按下即反馈：幽灵转「实感」（不透明度提升 + 轻微内缩），
   * pointerup 确认提交前给玩家即时触感；松手/拖动升级时复位。
   */
  setPressed(pressed) {
    this.pressed = !!pressed;
    if (this.mode === "place") {
      this.ghostMaterial.opacity = pressed ? 0.85 : PREVIEW.opacity;
      this.ghost.scale.setScalar(pressed ? 0.98 : 1);
    }
    return this;
  }

  /** 乐观回滚闪红：该格幽灵变红高亮（禁止静默消失）。 */
  flashReject(cell, rot = 0) {
    if (!cell) return this;
    this.show(cell, false, rot);
    this.ghostMaterial.opacity = 0.8;
    this.ghost.scale.setScalar(1.04);
    return this;
  }

  /** 高亮被点击的命中面（face 为面法线）。 */
  setFace(face, cell) {
    if (!face || !cell) { this.face.visible = false; return this; }
    this.face.visible = true;
    const cx = cell.x + 0.5;
    const cy = cell.y + 0.5;
    const cz = cell.z + 0.5;
    this.face.position.set(cx + face.x * 0.51, cy + face.y * 0.51, cz + face.z * 0.51);
    if (face.y !== 0) this.face.rotation.set(-Math.PI / 2 * Math.sign(face.y), 0, 0);
    else if (face.x !== 0) this.face.rotation.set(0, Math.PI / 2 * Math.sign(face.x), 0);
    else this.face.rotation.set(0, 0, face.z > 0 ? 0 : Math.PI);
    return this;
  }

  /** 隐藏全部预览（不清网格）。 */
  hide() {
    this.group.visible = false;
    this.face.visible = false;
    this.mode = "none";
    this.cell = null;
    this._hideRing();
    return this;
  }

  /**
   * 彻底复位：隐藏预览 + 清进度环 + 清状态。
   * 用于「切换物品 / 退出建造模式 / 切换地图 / 触屏取消 / 窗口失焦」。
   */
  reset() {
    this.hide();
    this.rotMark.visible = true;
    this.ghost.scale.setScalar(1);
    this.pressed = false;
    this.ghostMaterial.opacity = PREVIEW.opacity;
    this.ghostMaterial.color.setHex(PREVIEW.validColor);
    this.valid = true;
    this.ringProgress = -1;
    return this;
  }

  /** 建造模式开关网格显示。 */
  setGridVisible(visible, center = null) {
    this.grid.visible = !!visible;
    if (visible && center) {
      this.grid.position.set(
        Math.floor(center.x / this.gridSize) * this.gridSize + this.gridSize / 2,
        0.02,
        Math.floor(center.z / this.gridSize) * this.gridSize + this.gridSize / 2
      );
    }
    return this;
  }

  /** 网格贴合地面高度（避免被地形遮住）。 */
  liftGrid(y) {
    this.grid.position.y = (Number.isFinite(y) ? y : 0) + 0.02;
    return this;
  }

  /** 设置相机（进度环为 Sprite，始终朝向相机；此参数仅供将来扩展）。 */
  setCamera(camera) {
    this.camera = camera || null;
    return this;
  }

  /** 全部回收（几何体 / 材质 / 纹理），不泄漏。 */
  dispose() {
    this.ghost.geometry.dispose();
    this.ghostMaterial.dispose();
    this.outline.geometry.dispose();
    this.outline.material.dispose();
    this.face.geometry.dispose();
    this.faceMaterial.dispose();
    this.rotMark.geometry.dispose();
    this.rotMark.material.dispose();
    if (this.ring) {
      if (this.ring.material) this.ring.material.dispose();
      if (this.ringTexture) this.ringTexture.dispose();
      this.ring = null;
      this.ringTexture = null;
      this.ringCanvas = null;
    }
    if (this.grid) {
      if (this.grid.geometry) this.grid.geometry.dispose();
      if (this.grid.material) this.grid.material.dispose();
    }
    if (this.scene) this.scene.remove(this.group);
    this.mode = "none";
    this.cell = null;
  }

  // ------------------------------------------------------------
  // 进度环（内部）
  // ------------------------------------------------------------

  /** 懒创建唯一的进度环对象。 */
  _ensureRing() {
    if (this.ring) return this.ring;
    if (typeof document === "undefined") return null;
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 128;
    const texture = new THREE.CanvasTexture(canvas);
    texture.needsUpdate = true;
    const material = new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      depthTest: false,
      depthWrite: false
    });
    const sprite = new THREE.Sprite(material);
    sprite.scale.setScalar(1.6);
    sprite.renderOrder = 12;
    sprite.visible = false;
    this.group.add(sprite);
    this.ringCanvas = canvas;
    this.ringTexture = texture;
    this.ring = sprite;
    return this.ring;
  }

  /** 绘制进度环（仅在进度变化时重绘）。 */
  _updateRing(progress, cx, cy, cz) {
    const ring = this._ensureRing();
    if (!ring) return;
    ring.visible = true;
    ring.position.set(cx, cy, cz);
    if (Math.abs(progress - this.ringProgress) < 0.01) return;
    this.ringProgress = progress;
    const ctx = this.ringCanvas.getContext("2d");
    if (!ctx) return;
    const size = this.ringCanvas.width;
    const r = size / 2 - 8;
    const c = size / 2;
    ctx.clearRect(0, 0, size, size);
    // 轨道
    ctx.beginPath();
    ctx.arc(c, c, r, 0, Math.PI * 2);
    ctx.strokeStyle = RING_TRACK_COLOR;
    ctx.lineWidth = 7;
    ctx.stroke();
    // 进度弧（从正上方顺时针）
    ctx.beginPath();
    ctx.arc(c, c, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
    ctx.strokeStyle = "#e08a8a";
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    ctx.stroke();
    if (this.ringTexture) this.ringTexture.needsUpdate = true;
  }

  /** 隐藏进度环。 */
  _hideRing() {
    if (this.ring) this.ring.visible = false;
    this.ringProgress = -1;
  }
}
