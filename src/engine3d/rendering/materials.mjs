// ============================================================
// ORBIT 3.0 · rendering/materials —— MaterialRegistry（材质注册）
// 体素通道材质集中登记：不透明（顶点色 Lambert）与水（半透明）。
// 方块颜色来自 voxel/blocks 的占位色表；正式材质（贴图等）由
// 用户资产接入后在本注册表内替换，调用方不感知。
// ============================================================
import * as THREE from "three";

export const MATERIAL_KEYS = Object.freeze(["voxel-opaque", "voxel-water"]);

export class MaterialRegistry {
  constructor() {
    this.materials = new Map();
    this.materials.set("voxel-opaque", new THREE.MeshLambertMaterial({
      vertexColors: true
    }));
    this.materials.set("voxel-water", new THREE.MeshLambertMaterial({
      vertexColors: true, transparent: true, opacity: 0.78, depthWrite: false
    }));
    // 占位实体材质（角色/道具占位几何用，颜色在几何工厂内指定，
    // 这里登记阴影友好的默认 Lambert 供通用占位件使用）
    this.materials.set("placeholder", new THREE.MeshLambertMaterial({ color: 0xcccccc }));
  }

  get(key) {
    const m = this.materials.get(key);
    if (!m) throw new Error(`未登记的材质：${key}`);
    return m;
  }

  dispose() {
    for (const m of this.materials.values()) m.dispose();
    this.materials.clear();
  }
}

export function createMaterialRegistry() { return new MaterialRegistry(); }
