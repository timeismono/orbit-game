// ============================================================
// ORBIT 3.0 · rendering/materials —— MaterialRegistry（材质注册）
// 体素通道材质集中登记：不透明地形与半透明水体。
// 20.2A：地形接入软陶材质图集（albedo/normal/roughness，全
// 世界共享一份 GPU 纹理）：albedo=sRGB、normal/roughness=
// NoColorSpace、OpenGL +Y 法线（three 默认约定）、flipY=true
// 与 terrain-materials.json 的 uvConvention 一致；法线强度
// 0.7、金属度 0。图集加载失败时如实降级为 20.1 的顶点色
// Lambert 占位材质（terrainStatus="fallback-flat"，并在
// 控制台与 Debug 面板标注），mesher 同步切换 flat UV 模式。
// 水体：Phong 材质 + 程序化流动纹理（世界空间 UV 缓慢偏移），
// 顶点色承载深浅/近岸色差（mesher 生成）。
// 依赖方向：three（vendor）。
// ============================================================
import * as THREE from "three";

export const MATERIAL_KEYS = Object.freeze(["voxel-opaque", "voxel-water"]);

/** 法线强度三档（20.2B A4：设置/调试可切换，默认 0.7）。 */
export const NORMAL_STRENGTH_LEVELS = Object.freeze([0.4, 0.7, 1.0]);
export const DEFAULT_NORMAL_STRENGTH = 0.7;

/** 运行时图集文件名（与材质包一致；height 图集不运行时加载）。 */
export const TERRAIN_ATLAS_FILES = Object.freeze({
  albedo: "terrain_albedo.png",
  normal: "terrain_normal.png",
  roughness: "terrain_roughness.png"
});

/** 程序化水面流动纹理：近白底 + 柔和亮纹，乘算在顶点色上。 */
function makeFlowTexture() {
  const S = 128;
  const cv = document.createElement("canvas");
  cv.width = S; cv.height = S;
  const g = cv.getContext("2d");
  // 20.2B A5：底色由近白 #eef4f2 改为淡青 #dcebe7，降低水面
  // 乳白感（乘算纹理不再把水色整体抬白）；亮纹 alpha 同步调低。
  g.fillStyle = "#dcebe7";
  g.fillRect(0, 0, S, S);
  // 确定性伪随机亮纹（固定种子，纹理本身无随机性要求）
  let h = 1234567;
  const rnd = () => {
    h = (Math.imul(h ^ (h >>> 15), 2246822519) >>> 0);
    return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
  };
  for (let i = 0; i < 46; i += 1) {
    const y = rnd() * S;
    const len = 14 + rnd() * 42;
    const x = rnd() * S;
    const grad = g.createLinearGradient(x, y, x + len, y);
    grad.addColorStop(0, "rgba(255,255,255,0)");
    grad.addColorStop(0.5, "rgba(255,255,255,0.4)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.fillRect(x, y, len, 1.6 + rnd() * 1.6);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class MaterialRegistry {
  constructor() {
    this.materials = new Map();
    this.terrainStatus = "pending"; // pending | atlas | fallback-flat
    this.terrainTextures = null;
    this.normalStrength = DEFAULT_NORMAL_STRENGTH;
    this.flowTexture = makeFlowTexture();
    this.materials.set("voxel-opaque", new THREE.MeshLambertMaterial({
      vertexColors: true
    }));
    this.materials.set("voxel-water", new THREE.MeshPhongMaterial({
      vertexColors: true, transparent: true, opacity: 0.82, depthWrite: false,
      shininess: 60, specular: new THREE.Color(0x6fa8a0),
      map: this.flowTexture
    }));
    // 占位实体材质（角色/道具占位几何用，颜色在几何工厂内指定，
    // 这里登记阴影友好的默认 Lambert 供通用占位件使用）
    this.materials.set("placeholder", new THREE.MeshLambertMaterial({ color: 0xcccccc }));
  }

  /**
   * 加载地形图集并切换不透明材质。成功返回 "atlas"；失败
   * 保持 flat 占位材质并返回 "fallback-flat"（不抛错，调用方
   * 据此让 mesher 使用 flat 模式重建网格）。
   * @param {string} [basePath] 图集同源路径前缀
   */
  async prepareTerrain(basePath = "/world/terrain/") {
    const loader = new THREE.TextureLoader();
    const load = (file) => new Promise((resolve, reject) => {
      loader.load(basePath + file, resolve, undefined, reject);
    });
    try {
      const [albedo, normal, roughness] = await Promise.all([
        load(TERRAIN_ATLAS_FILES.albedo),
        load(TERRAIN_ATLAS_FILES.normal),
        load(TERRAIN_ATLAS_FILES.roughness)
      ]);
      for (const tex of [albedo, normal, roughness]) {
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.anisotropy = 4;
        // flipY 保持 TextureLoader 默认 true（与 JSON 约定一致）
      }
      albedo.colorSpace = THREE.SRGBColorSpace;
      normal.colorSpace = THREE.NoColorSpace;
      roughness.colorSpace = THREE.NoColorSpace;
      this.terrainTextures = { albedo, normal, roughness };
      const prev = this.materials.get("voxel-opaque");
      this.materials.set("voxel-opaque", new THREE.MeshStandardMaterial({
        map: albedo,
        normalMap: normal,
        normalScale: new THREE.Vector2(this.normalStrength, this.normalStrength),
        roughnessMap: roughness,
        roughness: 1,
        metalness: 0,
        vertexColors: true
      }));
      if (prev) prev.dispose();
      this.terrainStatus = "atlas";
    } catch (err) {
      this.terrainStatus = "fallback-flat";
      // 如实标注降级（控制台 + Debug 面板 materialStatus）
      console.warn("[orbit3d] 地形图集加载失败，降级为占位色材质（fallback-flat）", err);
    }
    return this.terrainStatus;
  }

  /**
   * 设置法线强度（仅接受 NORMAL_STRENGTH_LEVELS 三档）。
   * 图集材质生效时立即更新 normalScale；flat 降级模式下仅
   * 记录取值（无 normalMap 可调）。返回当前生效值。
   */
  setNormalStrength(value) {
    if (!NORMAL_STRENGTH_LEVELS.includes(value)) return this.normalStrength;
    this.normalStrength = value;
    const mat = this.materials.get("voxel-opaque");
    if (mat && mat.normalScale) mat.normalScale.set(value, value);
    return this.normalStrength;
  }

  get(key) {
    const m = this.materials.get(key);
    if (!m) throw new Error(`未登记的材质：${key}`);
    return m;
  }

  dispose() {
    for (const m of this.materials.values()) m.dispose();
    this.materials.clear();
    if (this.terrainTextures) {
      for (const tex of Object.values(this.terrainTextures)) tex.dispose();
      this.terrainTextures = null;
    }
    if (this.flowTexture) { this.flowTexture.dispose(); this.flowTexture = null; }
  }
}

export function createMaterialRegistry() { return new MaterialRegistry(); }
