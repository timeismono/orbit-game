// ============================================================
// ORBIT 3.0 · engine3d/assets
// 职责：素材管理：资产注册表（registry.mjs，唯一登记处）、
// GLB 按需加载与缓存、占位几何工厂、运行时替换（检验工具/
// 测试导入的 GLB 可按 assetId 覆盖注册表指向，引擎不改）。
// 正式美术全部由用户提供 GLB；本模块不生产任何正式资产，
// 占位几何一律明确标注 placeholder。
// 依赖方向：无内部依赖（资源基础层）；运行时使用 three。
// 阶段：第 20.1 —— 真实实现（替换 20.0 骨架）。
// ============================================================
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone as skeletonClone } from "three/addons/utils/SkeletonUtils.js";
import {
  ASSET_REGISTRY, ASSET_CATEGORIES, CHARACTER_ASSETS,
  getAssetDef, listAssets, validateRegistry
} from "./registry.mjs";

export const MODULE = Object.freeze({
  name: "assets",
  stage: "20.2C",
  dependsOn: Object.freeze([])
});

export const ASSET_KINDS = Object.freeze(["model", "texture", "animation", "audio"]);
export {
  ASSET_REGISTRY, ASSET_CATEGORIES, CHARACTER_ASSETS,
  getAssetDef, listAssets, validateRegistry
};

/** 注册表 facing -> 绕 Y 修正角（把模型正前方统一到 +Z）。 */
const FACING_YAW = Object.freeze({ "+z": 0, "-z": Math.PI, "+x": -Math.PI / 2, "-x": Math.PI / 2 });

/**
 * 按注册表对克隆体做接入变换：整体均匀缩放（def.scale，唯一
 * 允许的缩放入口）、朝向修正、原点补偿（def.originOffset，
 * 模型源单位）。变换只作用于包装组，不改模型本体。
 */
function applyDefTransform(group, def) {
  if (!def) return group;
  const scale = def.scale || 1;
  const yaw = FACING_YAW[def.facing] || 0;
  const off = def.originOffset || null;
  if (scale === 1 && yaw === 0 && !off) return group;
  const wrap = new THREE.Group();
  wrap.name = `asset-transform:${def.assetId}`;
  if (off) group.position.set(off.x || 0, off.y || 0, off.z || 0);
  group.scale.setScalar(scale);
  group.rotation.y = yaw;
  wrap.add(group);
  return wrap;
}

/**
 * 资产管理器。
 * - loadModel(assetId)：按注册表加载 GLB（同 id 缓存 Promise）。
 * - loadModelFromBuffer(buffer, label)：解析内存中的 GLB（文件
 *   导入/CSP 友好的方式，不走 fetch blob:）。
 * - 占位资产（glb 为 null 且 placeholder:true）由占位工厂以
 *   基础几何体生成，返回的 Group 名称带 placeholder 标记。
 * - registerRuntimeOverride(assetId, {buffer|object})：把某个
 *   assetId 的模型替换为运行时导入的对象（检验/替换演示用），
 *   后续 loadModel 直接返回替换对象的新克隆。
 */
export class AssetManager {
  constructor() {
    this.loader = new GLTFLoader();
    this.cache = new Map();       // assetId -> Promise<{group, animations}>
    this.overrides = new Map();   // assetId -> {group, animations}
    this.disposed = false;
  }

  /** 20.0 骨架接口兼容：登记在 20.1 改为静态注册表，运行时登记只接受覆盖。 */
  registerAsset(def) {
    if (!def || !def.assetId) throw new Error("registerAsset 需要 assetId");
    this.overrides.set(def.assetId, def.object || null);
    this.cache.delete(def.assetId);
    return def.assetId;
  }

  registerRuntimeOverride(assetId, loaded) {
    this.overrides.set(assetId, loaded);
    this.cache.delete(assetId);
  }

  clearOverride(assetId) {
    this.overrides.delete(assetId);
    this.cache.delete(assetId);
  }

  async loadAsset(assetId) { return this.loadModel(assetId); }

  async loadModel(assetId) {
    if (this.overrides.has(assetId)) {
      const o = this.overrides.get(assetId);
      if (o && o.group) return cloneLoaded(o);
      // override 为 null 表示强制走占位
      return { group: buildPlaceholder(assetId), animations: [], placeholder: true };
    }
    if (this.cache.has(assetId)) {
      try {
        const loaded = cloneLoaded(await this.cache.get(assetId));
        loaded.group = applyDefTransform(loaded.group, getAssetDef(assetId));
        return loaded;
      } catch (err) {
        this.cache.delete(assetId);
        return this._fallback(assetId, err);
      }
    }
    const def = getAssetDef(assetId);
    if (!def) throw new Error(`未登记的资产：${assetId}`);
    if (!def.glb) {
      return { group: buildPlaceholder(assetId), animations: [], placeholder: true };
    }
    const promise = (async () => {
      const gltf = await this.loader.loadAsync(def.glb);
      return { group: gltf.scene, animations: gltf.animations || [], placeholder: false };
    })();
    this.cache.set(assetId, promise);
    try {
      const loaded = cloneLoaded(await promise);
      loaded.group = applyDefTransform(loaded.group, def);
      return loaded;
    } catch (err) {
      this.cache.delete(assetId);
      return this._fallback(assetId, err);
    }
  }

  /** 正式 GLB 加载失败的如实降级（占位几何 + fallback 标记）。 */
  _fallback(assetId, err) {
    const def = getAssetDef(assetId);
    console.warn(`[orbit3d] 正式模型加载失败，降级为占位：${assetId}`, err);
    const phId = (def && def.placeholderAsset) || assetId;
    return {
      group: buildPlaceholder(phId),
      animations: [],
      placeholder: true,
      fallback: true,
      fallbackFor: assetId
    };
  }

  /**
   * 按显式 GLB 路径加载同一资产的变体（20.2C LOD 档位文件）。
   * 缓存键为 assetId@path，与 loadModel 的主文件缓存分离；
   * 接入变换仍按 assetId 的注册表条目（LOD 各档共享同一
   * scale/朝向/原点约定）。变体加载失败时回退主文件（LOD0）
   * 并 console.warn 如实标注，不静默。
   */
  async loadModelFile(assetId, glbPath) {
    if (!this._fileCache) this._fileCache = new Map();
    const key = `${assetId}@${glbPath}`;
    const def = getAssetDef(assetId);
    if (this._fileCache.has(key)) {
      const loaded = cloneLoaded(await this._fileCache.get(key));
      loaded.group = applyDefTransform(loaded.group, def);
      return loaded;
    }
    const promise = (async () => {
      const gltf = await this.loader.loadAsync(glbPath);
      return { group: gltf.scene, animations: gltf.animations || [], placeholder: false };
    })();
    this._fileCache.set(key, promise);
    try {
      const loaded = cloneLoaded(await promise);
      loaded.group = applyDefTransform(loaded.group, def);
      return loaded;
    } catch (err) {
      this._fileCache.delete(key);
      console.warn(`[orbit3d] LOD 变体加载失败，回退主文件：${key}`, err);
      return this.loadModel(assetId);
    }
  }

  /** 解析内存 GLB（检验工具/测试用）。返回 {group, animations, info}。 */
  async loadModelFromBuffer(buffer) {
    const gltf = await this.loader.parseAsync(buffer, "");
    return { group: gltf.scene, animations: gltf.animations || [], placeholder: false };
  }

  dispose() {
    this.disposed = true;
    this.cache.clear();
    if (this._fileCache) this._fileCache.clear();
    this.overrides.clear();
  }
}

function cloneLoaded(loaded) {
  // 用 SkeletonUtils.clone：普通与骨骼模型都能正确克隆（骨骼绑定
  // 会重定向到克隆体），几何/材质共享，释放由场景统一管理。
  return { group: skeletonClone(loaded.group), animations: loaded.animations || [], placeholder: !!loaded.placeholder };
}

/** 占位几何工厂：只用 Three.js 基础几何体，颜色为占位色，名称含 placeholder。 */
export function buildPlaceholder(assetId) {
  const group = new THREE.Group();
  group.name = `placeholder:${assetId}`;
  const mk = (geo, color, x, y, z) => {
    const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color }));
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    group.add(mesh);
    return mesh;
  };
  const def = getAssetDef(assetId);
  if (assetId === "char-cat-placeholder" || (def && def.category === "PET")) {
    mk(new THREE.SphereGeometry(0.26, 12, 10), 0xf2f2f2, 0, 0.26, 0);          // 体
    mk(new THREE.SphereGeometry(0.17, 12, 10), 0xf2f2f2, 0, 0.48, 0.22);       // 头
    mk(new THREE.ConeGeometry(0.06, 0.14, 6), 0xf2f2f2, -0.1, 0.64, 0.22);     // 耳
    mk(new THREE.ConeGeometry(0.06, 0.14, 6), 0xf2f2f2, 0.1, 0.64, 0.22);      // 耳
    const tail = mk(new THREE.CylinderGeometry(0.035, 0.05, 0.42, 6), 0xe8e8e8, 0, 0.34, -0.3);
    tail.rotation.x = 0.7;
    return group;
  }
  // 人形占位（男孩/女孩同结构，占位色区分）
  const color = assetId === "char-girl-placeholder" ? 0xe88bb0 : 0x5b8dd9;
  mk(new THREE.CapsuleGeometry(0.3, 0.85, 4, 10), color, 0, 0.95, 0);          // 身体
  mk(new THREE.SphereGeometry(0.24, 14, 12), 0xf2c9a0, 0, 1.62, 0);            // 头
  mk(new THREE.BoxGeometry(0.34, 0.1, 0.34), 0x3d3d3d, 0, 1.86, 0);            // 占位标记帽
  return group;
}

/** 默认单例（引擎装配用）。 */
export function createAssetManager() { return new AssetManager(); }
