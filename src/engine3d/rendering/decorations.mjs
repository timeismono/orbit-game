// ============================================================
// ORBIT 3.0 · rendering/decorations（20.2A 新增）
// 职责：非碰撞装饰物渲染——草簇/小花/碎石。点位由地形生成
// 器按世界种子确定性给出（world.decorSpots），本模块只负责
// 按画质密度抽样并以 InstancedMesh 成簇实例化（禁止逐格
// 独立 Mesh）。装饰纯视觉：不参与碰撞、寻路与落脚高度。
// 依赖方向：three（vendor）。
// ============================================================
import * as THREE from "three";

/** 坐标哈希（0..1），与地形层同风格的确定性随机。 */
function hash01(seed, a, b, c) {
  let h = seed | 0;
  h = Math.imul(h ^ (a | 0), 374761393);
  h = Math.imul(h ^ (b | 0), 668265263);
  h = Math.imul(h ^ (c | 0), 974634211);
  h = (h ^ (h >>> 13)) | 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const TUFT_COLORS = [0x69a84f, 0x7cb45e, 0x5c9a45, 0x86bd6a];
const FLOWER_COLORS = [0xf6e7a1, 0xf2b8c6, 0xffffff, 0xe88ca0];
const PEBBLE_COLORS = [0xb9b3a4, 0xa8a294, 0xc6c0b0];
const TRUNK_COLORS = [0x8a6844, 0x79563a, 0x94714c];
const CANOPY_COLORS = [0x5da24e, 0x6db35c, 0x4f9440, 0x67ac55];

function buildInstanced(geo, mat, items) {
  const mesh = new THREE.InstancedMesh(geo, mat, items.length);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const col = new THREE.Color();
  items.forEach((it, i) => {
    e.set(it.rx || 0, it.ry || 0, it.rz || 0);
    q.setFromEuler(e);
    m4.compose(
      new THREE.Vector3(it.x, it.y, it.z),
      q,
      new THREE.Vector3(it.s, it.sy || it.s, it.s)
    );
    mesh.setMatrixAt(i, m4);
    mesh.setColorAt(i, col.setHex(it.color));
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * 按世界装饰点位构建装饰组。
 * @param {object} world 带 decorSpots 的 VoxelWorld
 * @param {{density?: number}} [options] density 0..1（画质分级抽样）
 * @returns {THREE.Group} userData.counts = {tuft, flower, pebble, instances}
 */
export function buildDecorations(world, { density = 1 } = {}) {
  const group = new THREE.Group();
  group.name = "decorations";
  const spots = Array.isArray(world.decorSpots) ? world.decorSpots : [];
  const seed = world.seed | 0;
  const tufts = [], flowers = [], pebbles = [], trunks = [], canopies = [];
  for (const spot of spots) {
    if (hash01(seed, spot.x, spot.z, 991) > density) continue;
    const baseX = spot.x + 0.5, baseZ = spot.z + 0.5, baseY = spot.topY + 1;
    if (spot.kind === "tree") {
      // 占位树（vegetation-tree-prototype）：树干+树冠两个
      // InstancedMesh，全图共享几何/材质，非逐树独立 Mesh。
      const s = 0.9 + hash01(seed, spot.x, spot.z, 21) * 0.5;
      trunks.push({
        x: baseX, y: baseY + 0.55 * s, z: baseZ,
        ry: hash01(seed, spot.x, spot.z, 22) * Math.PI,
        s,
        color: TRUNK_COLORS[Math.floor(hash01(seed, spot.x, spot.z, 23) * TRUNK_COLORS.length)]
      });
      canopies.push({
        x: baseX, y: baseY + 1.62 * s, z: baseZ,
        ry: hash01(seed, spot.x, spot.z, 24) * Math.PI,
        s: s * (0.9 + hash01(seed, spot.x, spot.z, 25) * 0.3),
        color: CANOPY_COLORS[Math.floor(hash01(seed, spot.x, spot.z, 26) * CANOPY_COLORS.length)]
      });
      continue;
    }
    if (spot.kind === "tuft") {
      const n = 3 + Math.floor(hash01(seed, spot.x, spot.z, 1) * 3);
      for (let i = 0; i < n; i += 1) {
        tufts.push({
          x: baseX + (hash01(seed, spot.x * 3 + i, spot.z, 2) - 0.5) * 0.62,
          y: baseY + 0.13,
          z: baseZ + (hash01(seed, spot.x, spot.z * 3 + i, 3) - 0.5) * 0.62,
          ry: hash01(seed, spot.x + i, spot.z, 4) * Math.PI,
          s: 0.75 + hash01(seed, spot.x, spot.z + i, 5) * 0.6,
          color: TUFT_COLORS[Math.floor(hash01(seed, spot.x + i, spot.z, 6) * TUFT_COLORS.length)]
        });
      }
    } else if (spot.kind === "flower") {
      const n = 2 + Math.floor(hash01(seed, spot.x, spot.z, 7) * 2);
      for (let i = 0; i < n; i += 1) {
        flowers.push({
          x: baseX + (hash01(seed, spot.x * 5 + i, spot.z, 8) - 0.5) * 0.55,
          y: baseY + 0.17,
          z: baseZ + (hash01(seed, spot.x, spot.z * 5 + i, 9) - 0.5) * 0.55,
          s: 0.8 + hash01(seed, spot.x, spot.z + i, 10) * 0.5,
          color: FLOWER_COLORS[Math.floor(hash01(seed, spot.x + i, spot.z, 11) * FLOWER_COLORS.length)]
        });
      }
    } else {
      const n = 2 + Math.floor(hash01(seed, spot.x, spot.z, 12) * 2);
      for (let i = 0; i < n; i += 1) {
        pebbles.push({
          x: baseX + (hash01(seed, spot.x * 7 + i, spot.z, 13) - 0.5) * 0.6,
          y: baseY + 0.03,
          z: baseZ + (hash01(seed, spot.x, spot.z * 7 + i, 14) - 0.5) * 0.6,
          ry: hash01(seed, spot.x + i, spot.z, 15) * Math.PI,
          s: 0.7 + hash01(seed, spot.x, spot.z + i, 16) * 0.7,
          sy: 0.4,
          color: PEBBLE_COLORS[Math.floor(hash01(seed, spot.x + i, spot.z, 17) * PEBBLE_COLORS.length)]
        });
      }
    }
  }
  const mat = () => new THREE.MeshLambertMaterial({ color: 0xffffff });
  if (tufts.length) {
    group.add(buildInstanced(new THREE.ConeGeometry(0.15, 0.3, 5), mat(), tufts));
  }
  if (flowers.length) {
    group.add(buildInstanced(new THREE.IcosahedronGeometry(0.075, 0), mat(), flowers));
  }
  if (pebbles.length) {
    group.add(buildInstanced(new THREE.DodecahedronGeometry(0.1, 0), mat(), pebbles));
  }
  if (trunks.length) {
    const trunkMesh = buildInstanced(new THREE.CylinderGeometry(0.09, 0.14, 1.1, 6), mat(), trunks);
    trunkMesh.castShadow = true;
    group.add(trunkMesh);
    const canopyMesh = buildInstanced(new THREE.IcosahedronGeometry(0.85, 0), mat(), canopies);
    canopyMesh.castShadow = true;
    group.add(canopyMesh);
  }
  group.userData.counts = {
    tuft: tufts.length, flower: flowers.length, pebble: pebbles.length,
    tree: trunks.length,
    instances: tufts.length + flowers.length + pebbles.length + trunks.length + canopies.length
  };
  return group;
}

/** 释放装饰组几何/材质。 */
export function disposeDecorations(group) {
  if (!group) return;
  group.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) obj.material.dispose();
  });
}
