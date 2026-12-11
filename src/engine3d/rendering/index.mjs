// ============================================================
// ORBIT 3.0 · engine3d/rendering
// 职责：渲染系统：Three.js 渲染器封装、场景与光照、画质分级、
// 区块网格管理（合并网格 + 隐藏面剔除的成果在此提交 GPU）、
// 视锥裁剪（按区块 Mesh 粒度由 three 自动执行，几何带包围球）、
// 资源释放与 WebGL 上下文丢失/恢复处理。
// 依赖方向：engine、voxel、assets。
// 阶段：第 20.1 —— 真实实现（替换 20.0 骨架）。渲染后端为
// Three.js 0.187.0（自托管，见 vendor/VERSION.md）。
// ============================================================
import * as THREE from "three";
import { chunkKey } from "../voxel/index.mjs";
import { isSolid } from "../voxel/blocks.mjs";
import { ChunkMeshCache } from "../voxel/mesher.mjs";
import { MaterialRegistry } from "./materials.mjs";
import { buildDecorations, disposeDecorations } from "./decorations.mjs";

export const MODULE = Object.freeze({
  name: "rendering",
  stage: "20.2B",
  dependsOn: Object.freeze(["engine", "voxel", "assets"])
});

export const QUALITY_TIERS = Object.freeze(["low", "medium", "high"]);

/**
 * 画质档位参数：像素比上限、阴影、抗锯齿（创建时生效），以及
 * 20.2A 的几何分级：圆角分段 cornerSegments（低 1 / 中 2 /
 * 高 3）与装饰密度 decorDensity。
 */
export const QUALITY_PRESETS = Object.freeze({
  low: { dprCap: 1, shadows: false, shadowMapSize: 0, antialias: false, cornerSegments: 1, decorDensity: 0.45 },
  medium: { dprCap: 1.5, shadows: true, shadowMapSize: 1024, antialias: true, cornerSegments: 2, decorDensity: 0.75 },
  high: { dprCap: 2, shadows: true, shadowMapSize: 2048, antialias: true, cornerSegments: 3, decorDensity: 1 }
});

export class GameRenderer {
  constructor(canvas, { quality = "medium" } = {}) {
    this.canvas = canvas;
    this.quality = QUALITY_PRESETS[quality] ? quality : "medium";
    this.materials = new MaterialRegistry();
    this.chunkMeshes = new Map(); // chunkKey -> {opaque?: Mesh, water?: Mesh}
    // 20.3c-perf：逐格几何缓存（增量重建），chunkKey -> ChunkMeshCache
    this.chunkCaches = new Map();
    this.lastRefreshStats = null; // 最近一次脏区块刷新统计（Debug/验收）
    this.decorations = null;
    this.disposed = false;
    this._flowT = 0;
    // mesher 选项：textured 在 prepare() 后按图集加载结果确定
    this.meshOptions = {
      textured: false,
      cornerSegments: QUALITY_PRESETS[this.quality].cornerSegments,
      lips: true
    };
    this._buildThree();
    this._buildScene();
  }

  /**
   * 构建世界前调用：加载地形图集。成功 -> textured 模式；
   * 失败 -> flat 占位色模式（状态经 materialStatus 如实暴露）。
   */
  async prepare() {
    const status = await this.materials.prepareTerrain();
    this.meshOptions.textured = status === "atlas";
    return status;
  }

  /** 材质状态（Debug 面板/测试用）：terrain 与当前 mesher 模式。 */
  materialStatus() {
    return {
      terrain: this.materials.terrainStatus,
      textured: this.meshOptions.textured,
      cornerSegments: this.meshOptions.cornerSegments,
      normalStrength: this.materials.normalStrength
    };
  }

  /** 法线强度三档切换（20.2B A4）。返回生效值。 */
  setNormalStrength(value) {
    return this.materials.setNormalStrength(value);
  }

  _buildThree() {
    const preset = QUALITY_PRESETS[this.quality];
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: preset.antialias,
      powerPreference: "high-performance"
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, preset.dprCap));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    // 20.2A：ACES 电影级色调映射，压制过曝/过饱和
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    if (preset.shadows) {
      this.renderer.shadowMap.enabled = true;
      // 20.3B-02：three r186 起 PCFSoftShadowMap 已移除，强行设置会在首次
      // 阴影渲染时打印 "WebGLShadowMap: PCFSoftShadowMap has been removed.
      // Using PCFShadowMap instead."（用户明确要求消除该警告）。
      // 直接使用 PCFShadowMap：three 内部本来就会回退到它，观感等价。
      this.renderer.shadowMap.type = THREE.PCFShadowMap;
    }
  }

  _buildScene() {
    const preset = QUALITY_PRESETS[this.quality];
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x9fd0ee);
    this.scene.fog = new THREE.Fog(0x9fd0ee, 60, 125);
    const hemi = new THREE.HemisphereLight(0xe6f3ff, 0x71855a, 1.0);
    this.scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xffe9c4, 2.0);
    sun.position.set(-18, 30, -12);
    if (preset.shadows) {
      sun.castShadow = true;
      sun.shadow.mapSize.set(preset.shadowMapSize, preset.shadowMapSize);
      sun.shadow.camera.left = -30; sun.shadow.camera.right = 30;
      sun.shadow.camera.top = 30; sun.shadow.camera.bottom = -30;
      sun.shadow.camera.far = 90;
      sun.shadow.bias = -0.0008;
    }
    sun.target.position.set(16, 0, 16);
    this.scene.add(sun);
    this.scene.add(sun.target);
    this.sun = sun;
    this.worldGroup = new THREE.Group();
    this.worldGroup.name = "voxel-world";
    this.scene.add(this.worldGroup);
    this.entityGroup = new THREE.Group();
    this.entityGroup.name = "entities";
    this.scene.add(this.entityGroup);
  }

  /** 全量构建所有区块网格（世界生成后调用一次）。 */
  buildWorld(world) {
    this.world = world;
    this.chunkCaches.clear();
    for (const chunk of world.allChunks()) this.rebuildChunk(world, chunk, null);
    if (typeof world.consumeMeshDirtyCells === "function") world.consumeMeshDirtyCells();
    this._buildDecorations(this._supportedSpots(world));
  }

  /**
   * 仍然有支撑的装饰点位（支撑方块被挖掉的点位会被剔除）。
   * 装饰只依据世界数据判断是否绘制 -> 消除「方块拆了但草/树悬空」的幽灵。
   */
  _supportedSpots(world) {
    if (!world) return [];
    if (typeof world.supportedDecorSpots === "function") return world.supportedDecorSpots();
    const spots = Array.isArray(world.decorSpots) ? world.decorSpots : [];
    return spots.filter((s) => s && isSolid(world.get(s.x, s.topY, s.z)));
  }

  /** 装饰点位签名：用于判断「编辑后装饰集合是否变化」。 */
  _decorSignature(spots) {
    return spots.map((s) => `${s.x},${s.topY},${s.z},${s.kind}`).join(";");
  }

  _buildDecorations(spots = null) {
    if (this.decorations) {
      this.worldGroup.remove(this.decorations);
      disposeDecorations(this.decorations);
      this.decorations = null;
    }
    if (!this.world) return;
    const list = Array.isArray(spots) ? spots : [];
    this._decorSig = this._decorSignature(list);
    if (!list.length) return;
    const preset = QUALITY_PRESETS[this.quality];
    const view = { seed: this.world.seed, decorSpots: list };
    this.decorations = buildDecorations(view, { density: preset.decorDensity });
    this.worldGroup.add(this.decorations);
  }

  /**
   * 编辑后刷新装饰：只有当「有支撑的装饰点位集合」变化时才重建，
   * 避免每帧重建 InstancedMesh。
   */
  _refreshDecorations(world) {
    if (!this.world) return false;
    const spots = this._supportedSpots(world || this.world);
    const sig = this._decorSignature(spots);
    if (sig === this._decorSig) return false;
    this._buildDecorations(spots);
    return true;
  }

  /**
   * 局部重建一个区块（编辑/脏标记时调用），旧几何释放。
   * changedCells 为世界变更格列表时走逐格增量重建（只重发射
   * 半径 1 邻格 + 水柱，组装结果与全量逐字节一致）；null/空
   * 或选项变化时全量重建（增量 mesher 移植）。
   */
  rebuildChunk(world, chunk, changedCells = null) {
    const key = chunkKey(chunk.coord);
    this._removeChunkMeshes(key);
    let cache = this.chunkCaches.get(key);
    if (!cache || !cache.matches(world, this.meshOptions)) {
      cache = new ChunkMeshCache(world, chunk, this.meshOptions);
      this.chunkCaches.set(key, cache);
    } else {
      cache.update(world, changedCells);
    }
    const data = cache.data();
    const entry = {};
    for (const channel of ["opaque", "water"]) {
      const d = data[channel];
      if (!d.indices.length) continue;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(d.positions, 3));
      geo.setAttribute("normal", new THREE.BufferAttribute(d.normals, 3));
      geo.setAttribute("color", new THREE.BufferAttribute(d.colors, 3));
      geo.setAttribute("uv", new THREE.BufferAttribute(d.uvs, 2));
      geo.setIndex(new THREE.BufferAttribute(d.indices, 1));
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, this.materials.get(channel === "water" ? "voxel-water" : "voxel-opaque"));
      mesh.name = `chunk:${key}:${channel}`;
      mesh.matrixAutoUpdate = false;
      if (channel === "opaque") { mesh.castShadow = false; mesh.receiveShadow = true; }
      this.worldGroup.add(mesh);
      entry[channel] = mesh;
    }
    this.chunkMeshes.set(key, entry);
    chunk.dirty = false;
  }

  /** 扫描脏区块并重建（编辑后的局部网格更新入口）。
   *  一次取走全部变更格，脏区合并去重：一次多格操作每个受
   *  影响 chunk 只增量更新一次。变更格溢出/未知时回退全量。 */
  refreshDirtyChunks(world) {
    const changed = typeof world.consumeMeshDirtyCells === "function"
      ? world.consumeMeshDirtyCells() : null;
    let n = 0;
    const stats = { chunks: 0, modes: {}, affectedCells: 0, changedCells: changed ? changed.length : null };
    for (const chunk of world.allChunks()) {
      if (!chunk.dirty) continue;
      this.rebuildChunk(world, chunk, changed);
      const st = this.chunkCaches.get(chunkKey(chunk.coord)).lastUpdate;
      stats.modes[st.mode] = (stats.modes[st.mode] || 0) + 1;
      stats.affectedCells += st.affectedCells;
      n += 1;
    }
    stats.chunks = n;
    this.lastRefreshStats = stats;
    // 编辑后装饰集合可能变化（支撑方块被挖掉 -> 装饰消失），按需重建
    if (n > 0) this._refreshDecorations(world);
    return n;
  }

  _removeChunkMeshes(key) {
    const entry = this.chunkMeshes.get(key);
    if (!entry) return;
    for (const mesh of Object.values(entry)) {
      this.worldGroup.remove(mesh);
      mesh.geometry.dispose();
    }
    this.chunkMeshes.delete(key);
  }

  /**
   * 20.4B-3：区块数据被服务端权威仓储回收时释放对应网格。
   *
   * 数据层回收（provider.pruneChunks → world.onChunkEvicted）与渲染层是
   * 两套生命周期：不释放就会留下「幽灵网格」（数据没了、网格还在）。
   *
   * @param {{x:number,y:number,z:number}} coord 区块坐标
   * @returns {boolean} 是否真的释放了网格
   */
  releaseChunk(coord) {
    if (!coord) return false;
    const key = chunkKey(coord);
    // 增量 mesher 移植：逐格缓存与网格同生命周期，回收时一并释放，
    // 否则区块重建时会复活过期切片。
    this.chunkCaches?.delete(key);
    if (!this.chunkMeshes.has(key)) return false;
    this._removeChunkMeshes(key);
    return true;
  }

  setSize(width, height) {
    this.renderer.setSize(width, height, false);
  }

  setQuality(quality) {
    if (!QUALITY_PRESETS[quality] || quality === this.quality) return;
    this.quality = quality;
    const preset = QUALITY_PRESETS[quality];
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, preset.dprCap));
    this.renderer.shadowMap.enabled = preset.shadows;
    if (this.sun) {
      this.sun.castShadow = preset.shadows;
      if (preset.shadows && this.sun.shadow.mapSize.x !== preset.shadowMapSize) {
        this.sun.shadow.mapSize.set(preset.shadowMapSize, preset.shadowMapSize);
        if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
      }
    }
    // 材质 needsUpdate 才能让阴影开关生效
    for (const m of this.materials.materials.values()) m.needsUpdate = true;
    // 20.2A：圆角分段/装饰密度随画质变化 -> 几何全量重建
    this.meshOptions.cornerSegments = preset.cornerSegments;
    if (this.world) {
      for (const chunk of this.world.allChunks()) chunk.dirty = true;
      this.refreshDirtyChunks(this.world);
      this._buildDecorations(this._supportedSpots(this.world));
    }
  }

  /** 每帧更新：水面流动纹理缓慢偏移（世界空间 UV）。 */
  update(dt) {
    this._flowT += dt;
    const flow = this.materials.flowTexture;
    if (flow) {
      flow.offset.set((this._flowT * 0.008) % 1, (this._flowT * 0.0053) % 1);
    }
  }

  render(camera) {
    this.renderer.render(this.scene, camera);
  }

  /** renderer.info 快照（Debug 面板用）。 */
  info() {
    const i = this.renderer.info;
    return {
      drawCalls: i.render.calls,
      triangles: i.render.triangles,
      geometries: i.memory.geometries,
      textures: i.memory.textures,
      programs: i.programs ? i.programs.length : 0
    };
  }

  /** 上下文丢失后重建 GPU 资源（几何数据可由 mesher 重新生成）。 */
  handleContextRestored() {
    if (this.world) {
      for (const chunk of this.world.allChunks()) chunk.dirty = true;
      this.refreshDirtyChunks(this.world);
    }
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    if (this.decorations) {
      disposeDecorations(this.decorations);
      this.decorations = null;
    }
    for (const key of [...this.chunkMeshes.keys()]) this._removeChunkMeshes(key);
    this.chunkCaches.clear();
    this.scene.traverse((obj) => {
      if (obj.geometry && obj.name && !obj.name.startsWith("chunk:")) obj.geometry.dispose();
      if (obj.material && obj.material._ownedByEntity) obj.material.dispose();
    });
    this.materials.dispose();
    this.renderer.dispose();
    if (typeof this.renderer.forceContextLoss === "function") this.renderer.forceContextLoss();
  }
}

/** 20.0 骨架接口兼容。 */
export function createRenderer(canvas, options = {}) {
  return new GameRenderer(canvas, options);
}

export function renderFrame(renderer, scene, cameraState) {
  renderer.render(cameraState.camera);
}
