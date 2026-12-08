// ============================================================
// ORBIT 3.0 · engine3d/building/preview —— 建造预览（视觉层）
// 职责：半透明建造预览方块 + 合法/非法配色（绿/红）+ 命中面高亮
//   + 朝向指示 + 建造网格（仅建造模式显示，浏览模式不显示）。
// 预览只读，不写世界；数据层（rules/session）与本模块完全分离。
// ============================================================

import * as THREE from "three";

const VALID_COLOR = 0x6ee36e;
const INVALID_COLOR = 0xe05a5a;
const FACE_COLOR = 0xffffff;

/** 建造预览：半透明幽灵方块 + 面高亮 + 朝向指示 + 网格。 */
export class BuildPreview {
  constructor({ scene, gridSize = 32 } = {}) {
    this.scene = scene || null;
    this.gridSize = gridSize;
    this.group = new THREE.Group();
    this.group.name = "orbit3d-build-preview";
    this.group.visible = false;
    this.group.renderOrder = 10;

    // 幽灵方块（半透明）
    const geo = new THREE.BoxGeometry(1.02, 1.02, 1.02);
    this.ghostMaterial = new THREE.MeshBasicMaterial({
      color: VALID_COLOR,
      transparent: true,
      opacity: 0.42,
      depthWrite: false
    });
    this.ghost = new THREE.Mesh(geo, this.ghostMaterial);
    this.ghost.name = "build-ghost";

    // 轮廓线（让方块在复杂地形里也看得清）
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1.04, 1.04, 1.04)),
      new THREE.LineBasicMaterial({ color: VALID_COLOR, transparent: true, opacity: 0.95, depthTest: false })
    );
    this.outline = edges;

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

    this.group.add(this.ghost, this.outline, this.face, this.rotMark);

    // 建造网格（只在建造模式出现；浏览模式完全隐藏）
    this.grid = new THREE.GridHelper(gridSize, gridSize, 0x9fd8ff, 0x6f96b4);
    this.grid.name = "build-grid";
    this.grid.material.transparent = true;
    this.grid.material.opacity = 0.28;
    this.grid.material.depthWrite = false;
    this.grid.visible = false;
    this.group.add(this.grid);

    if (this.scene) this.scene.add(this.group);
  }

  /**
   * 显示预览。
   * @param {{x:number,y:number,z:number}} cell 目标格
   * @param {boolean} valid 是否合法（决定绿/红）
   * @param {number} rot 朝向 0..3
   */
  show(cell, valid = true, rot = 0) {
    if (!cell) return this.hide();
    const color = valid ? VALID_COLOR : INVALID_COLOR;
    this.ghostMaterial.color.setHex(color);
    this.outline.material.color.setHex(color);
    const cx = cell.x + 0.5;
    const cy = cell.y + 0.5;
    const cz = cell.z + 0.5;
    this.ghost.position.set(cx, cy, cz);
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
    this.group.visible = true;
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

  hide() {
    this.group.visible = false;
    this.face.visible = false;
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

  dispose() {
    this.ghost.geometry.dispose();
    this.ghostMaterial.dispose();
    this.outline.geometry.dispose();
    this.outline.material.dispose();
    this.face.geometry.dispose();
    this.faceMaterial.dispose();
    this.rotMark.geometry.dispose();
    this.rotMark.material.dispose();
    if (this.grid) {
      if (this.grid.geometry) this.grid.geometry.dispose();
      if (this.grid.material) this.grid.material.dispose();
    }
    if (this.scene) this.scene.remove(this.group);
  }
}
