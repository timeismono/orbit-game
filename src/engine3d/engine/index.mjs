// ============================================================
// ORBIT 3.0 · engine3d/engine
// 职责：引擎核心与装配：主循环（RAF + dt 钳制 + 物理子步）、
// 模块生命周期（init/update/dispose）、体素世界装配（种子
// 生成 + 本地存档增量）、输入意图汇聚（屏幕系 -> 世界系，
// 以镜头水平朝向为基准）、点击拾取派发、WebGL 上下文
// 丢失/恢复、页面隐藏暂停、调试统计。
// 引擎不持有业务规则（存档归属/经济仍走服务端，本阶段
// 世界为本地测试世界）。
// 依赖方向：装配层，组合 rendering/terrain/assets/character/
// camera/interaction/physics/persistence。
// 阶段：第 20.1 —— 真实实现（替换 20.0 骨架）。
// ============================================================
import * as THREE from "three";
import { GameRenderer } from "../rendering/index.mjs";
import { generateTestWorld, DEFAULT_SEED, SPAWN } from "../terrain/index.mjs";
import { generateShowcaseWorld, SHOWCASE_WORLD_ID, SHOWCASE_SEED } from "../terrain/showcase.mjs";
import { AssetManager, CHARACTER_ASSETS, getAssetDef } from "../assets/index.mjs";
import { CharacterController } from "../character/index.mjs";
import { CameraController } from "../camera/index.mjs";
import { pickBlock, interact } from "../interaction/index.mjs";
import { raycast } from "../physics/index.mjs";
import { blockDef } from "../voxel/index.mjs";
import { createLocalStore } from "../persistence/index.mjs";

export const MODULE = Object.freeze({
  name: "engine",
  stage: "20.2A",
  dependsOn: Object.freeze([])
});

export const ENGINE_EVENTS = Object.freeze([
  "boot", "tick", "resize", "shutdown",
  "toast", "path", "quality", "camera-mode", "context-lost", "context-restored"
]);

export class Engine {
  /**
   * @param {object} config
   * @param {HTMLCanvasElement} config.canvas
   * @param {string} [config.worldId] 本地世界 id（存档键）
   * @param {string} [config.quality] low|medium|high
   * @param {(type: string, payload: object) => void} [config.onEvent]
   */
  constructor(config) {
    this.canvas = config.canvas;
    // 20.2A：场景选择——"showcase" 为美术验收世界（独立
    // worldId/存档键，与测试世界和情侣存档完全隔离）
    this.sceneKind = config.scene === "showcase" ? "showcase" : "test";
    this.worldId = config.worldId
      || (this.sceneKind === "showcase" ? SHOWCASE_WORLD_ID : "local-test-world");
    this.quality = config.quality || "medium";
    this.onEvent = config.onEvent || (() => {});
    this.onFrame = config.onFrame || null; // 客户端每帧钩子（自由镜头移动等）
    this.store = createLocalStore(this.worldId);
    this.assets = new AssetManager();
    this.running = false;
    this.disposed = false;
    this.contextLost = false;
    this.inputEnabled = true;
    /** 输入意图（由 client/input 写入）：moveX 右为正，moveZ 下为正（屏幕系） */
    this.input = { moveX: 0, moveZ: 0, run: false, jump: false };
    this.stats = {
      fps: 0, frameMs: 0, drawCalls: 0, triangles: 0,
      geometries: 0, textures: 0, chunks: 0, heapMB: null
    };
    this._raf = 0;
    this._lastTs = 0;
    this._statAccum = 0;
    this._statFrames = 0;
    this._statTime = 0;
    this._boundLoop = (ts) => this._loop(ts);
    this._onContextLost = (e) => {
      e.preventDefault();
      this.contextLost = true;
      this.emit("context-lost", {});
    };
    this._onContextRestored = () => {
      this.contextLost = false;
      if (this.renderer) this.renderer.handleContextRestored();
      this.emit("context-restored", {});
    };
    this._onVisibility = () => {
      if (document.hidden) this._pauseLoop();
      else if (this.running && !this.disposed) this._resumeLoop();
    };
  }

  emit(type, payload) { this.onEvent(type, payload); }

  async init() {
    const doc = this.store.load();
    const defaultSeed = this.sceneKind === "showcase" ? SHOWCASE_SEED : DEFAULT_SEED;
    const seed = doc && Number.isFinite(doc.seed) ? doc.seed : defaultSeed;
    this.world = this.sceneKind === "showcase"
      ? generateShowcaseWorld(seed)
      : generateTestWorld(seed);
    if (doc) this.world.applyEdits(doc);
    this.spawnCol = this.world.spawnPoint || SPAWN;
    this.renderer = new GameRenderer(this.canvas, { quality: this.quality });
    // 图集先行：加载结果决定 mesher 的 textured/flat 模式
    await this.renderer.prepare();
    this.renderer.buildWorld(this.world);
    this.camera = new THREE.PerspectiveCamera(58, 1, 0.1, 220);
    this.camera.position.set(this.spawnCol.x - 4, 10, this.spawnCol.z + 8);
    this.cameraController = new CameraController({ world: this.world, camera: this.camera });
    // 角色：本地测试世界由当前玩家扮演男孩槽位；女孩/猫咪随
    // 多人与宠物阶段入场（槽位映射见 assets 注册表）。
    this.characterAssetId = CHARACTER_ASSETS.boy;
    await this._spawnCharacter(this.characterAssetId);
    this.canvas.addEventListener("webglcontextlost", this._onContextLost);
    this.canvas.addEventListener("webglcontextrestored", this._onContextRestored);
    document.addEventListener("visibilitychange", this._onVisibility);
    this.emit("boot", { seed });
    return this;
  }

  async _spawnCharacter(assetId) {
    const def = getAssetDef(assetId);
    const loaded = await this.assets.loadModel(assetId);
    if (!this.character) {
      const sc = this.spawnCol || SPAWN;
      const stand = this.world.standHeight(sc.x, sc.z) ?? 5;
      this.character = new CharacterController({
        world: this.world,
        spawn: { x: sc.x + 0.5, y: stand, z: sc.z + 0.5 },
        bodySize: def && def.collider
          ? { halfWidth: def.collider.half.x, height: def.collider.height }
          : {}
      });
    }
    const wrap = this.character.attachModel(loaded);
    if (this._charWrap && this._charWrap !== wrap) this.renderer.entityGroup.remove(this._charWrap);
    this._charWrap = wrap;
    this.renderer.entityGroup.add(wrap);
    this.characterAssetId = assetId;
  }

  /** 替换角色模型（资产替换演示/正式 GLB 接入共用同一路径）。 */
  async setCharacterAsset(assetId) {
    const pos = { ...this.character.position };
    const facing = this.character.facing;
    await this._spawnCharacter(assetId);
    this.character.teleport(pos.x, pos.y, pos.z);
    this.character.facing = facing;
    return { ok: true, assetId };
  }

  start() {
    if (this.running || this.disposed) return;
    this.running = true;
    this._lastTs = performance.now();
    this._raf = requestAnimationFrame(this._boundLoop);
  }

  _pauseLoop() {
    if (this._raf) cancelAnimationFrame(this._raf);
    this._raf = 0;
  }

  _resumeLoop() {
    if (this._raf || this.disposed) return;
    this._lastTs = performance.now();
    this._raf = requestAnimationFrame(this._boundLoop);
  }

  stop() {
    this.running = false;
    this._pauseLoop();
  }

  _loop(ts) {
    if (!this.running || this.disposed) return;
    this._raf = requestAnimationFrame(this._boundLoop);
    const rawDt = (ts - this._lastTs) / 1000;
    this._lastTs = ts;
    // 钳制：切后台回来不跳步；低帧率时靠多子步保持物理稳定，
    // 模拟速度最多落后真实时间（子步上限决定），不瞬移穿墙。
    let dt = Math.min(rawDt, 0.1);
    if (dt <= 0) return;
    const frameStart = performance.now();

    const c = this.character;
    if (this.inputEnabled && !this.contextLost) {
      const { moveX, moveZ } = this.input;
      if (moveX !== 0 || moveZ !== 0) {
        const theta = this.cameraController.headingYaw;
        const sin = Math.sin(theta), cos = Math.cos(theta);
        // 屏幕上推（moveZ<0）= 镜头前方；右推（moveX>0）= 镜头右方
        const fwd = -moveZ, rgt = moveX;
        const wx = sin * fwd + (-cos) * rgt;
        const wz = cos * fwd + sin * rgt;
        c.setIntent({ x: wx, z: wz, run: this.input.run, jump: this.input.jump });
      } else {
        c.setIntent({ x: 0, z: 0, run: false, jump: this.input.jump });
      }
      this.input.jump = false;
      const sub = Math.min(4, Math.max(1, Math.ceil(dt / (1 / 45))));
      for (let i = 0; i < sub; i += 1) c.update(dt / sub);
    }
    this.cameraController.update(dt, c.position);
    this.renderer.update(dt);
    if (this.onFrame) this.onFrame(dt);
    if (!this.contextLost) this.renderer.render(this.camera);

    // 统计（0.5s 窗口）：用未钳制的真实帧间隔计 FPS，不粉饰低帧率
    this._statFrames += 1;
    this._statTime += Math.min(rawDt, 1);
    this._statAccum += performance.now() - frameStart;
    if (this._statTime >= 0.5) {
      const info = this.renderer.info();
      this.stats.fps = Math.round(this._statFrames / this._statTime);
      this.stats.frameMs = Math.round((this._statAccum / this._statFrames) * 10) / 10;
      this.stats.drawCalls = info.drawCalls;
      this.stats.triangles = info.triangles;
      this.stats.geometries = info.geometries;
      this.stats.textures = info.textures;
      this.stats.chunks = this.renderer.chunkMeshes.size;
      this.stats.heapMB = (typeof performance !== "undefined" && performance.memory)
        ? Math.round(performance.memory.usedJSHeapSize / 1048576 * 10) / 10 : null;
      this._statFrames = 0;
      this._statTime = 0;
      this._statAccum = 0;
      this.emit("tick", { stats: this.stats });
    }
  }

  resize(width, height) {
    // init 未完成（图集加载中）时 camera 尚不存在，尺寸事件忽略，
    // init 完成后装配层会按实际尺寸再调一次。
    if (!this.renderer || !this.camera || width <= 0 || height <= 0) return;
    this.renderer.setSize(width, height);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.emit("resize", { width, height });
  }

  /** 点击/点按拾取：命中地面则寻路，命中水面明确拒绝并说明。 */
  handleTap(ndc) {
    if (!this.inputEnabled || this.contextLost) return { ok: false, reason: "输入已暂停" };
    const hit = pickBlock(this.world, this.camera, ndc);
    if (!hit) return { ok: false, reason: "没有命中世界" };
    if (hit.block.def.liquid) {
      const msg = "水域不可进入（点桥面或岸边可以寻路过河）";
      this.emit("toast", { text: msg, kind: "warn" });
      return { ok: false, reason: msg };
    }
    const result = this.character.moveTo(hit.point);
    if (result.ok) this.emit("path", { points: result.points });
    else this.emit("toast", { text: result.reason || "无法到达那里", kind: "warn" });
    return result;
  }

  /** 交互按钮：查看角色正前方最近的方块（真实注册表信息）。 */
  interactAhead() {
    const p = this.character.position;
    const dir = { x: Math.sin(this.character.facing), y: 0, z: Math.cos(this.character.facing) };
    const hit = raycast(this.world,
      { x: p.x, y: p.y + 1.2, z: p.z },
      dir, 3.2, { hitLiquid: true });
    if (!hit) {
      this.emit("toast", { text: "前方没有可查看的方块", kind: "info" });
      return { ok: false, reason: "no-target" };
    }
    const out = interact(this.character,
      { x: hit.x, y: hit.y, z: hit.z, def: blockDef(hit.blockId) }, "inspect");
    if (out.ok) this.emit("toast", { text: out.message, kind: "info" });
    return out;
  }

  setQuality(quality) {
    this.quality = quality;
    if (this.renderer) this.renderer.setQuality(quality);
    this.emit("quality", { quality });
  }

  setCameraMode(mode) {
    const okMode = this.cameraController.setMode(mode);
    if (okMode) this.emit("camera-mode", { mode });
    return okMode;
  }

  /** 保存当前世界（种子 + 编辑增量）到本地存档。 */
  saveWorld() {
    return this.store.save(this.world.serializeEdits());
  }

  /** 重置本地世界：清存档并按默认种子重生（角色回到出生点）。 */
  async resetWorld() {
    this.store.clear();
    this.world = this.sceneKind === "showcase"
      ? generateShowcaseWorld(SHOWCASE_SEED)
      : generateTestWorld(DEFAULT_SEED);
    this.spawnCol = this.world.spawnPoint || SPAWN;
    this.renderer.buildWorld(this.world);
    const stand = this.world.standHeight(this.spawnCol.x, this.spawnCol.z) ?? 5;
    this.character.teleport(this.spawnCol.x + 0.5, stand, this.spawnCol.z + 0.5);
    return { ok: true };
  }

  /** 调试快照（测试与 Debug 面板共用）。 */
  debugSnapshot() {
    const p = this.character ? this.character.position : null;
    return {
      running: this.running,
      disposed: this.disposed,
      contextLost: this.contextLost,
      quality: this.quality,
      scene: this.sceneKind,
      worldId: this.worldId,
      material: this.renderer ? this.renderer.materialStatus() : null,
      cameraMode: this.cameraController ? this.cameraController.mode : null,
      character: p ? {
        x: p.x, y: p.y, z: p.z,
        onGround: this.character.body.onGround,
        inWater: this.character.body.inWater
      } : null,
      characterAssetId: this.characterAssetId,
      followingPath: this.character ? this.character.followingPath : false,
      stats: { ...this.stats }
    };
  }

  dispose() {
    if (this.disposed) return;
    this.stop();
    this.disposed = true;
    this.canvas.removeEventListener("webglcontextlost", this._onContextLost);
    this.canvas.removeEventListener("webglcontextrestored", this._onContextRestored);
    document.removeEventListener("visibilitychange", this._onVisibility);
    if (this.character) this.character.dispose();
    if (this.renderer) this.renderer.dispose();
    if (this.assets) this.assets.dispose();
    this.emit("shutdown", {});
  }
}

/** 20.0 骨架接口兼容。 */
export async function createEngine(config) {
  const engine = new Engine(config);
  await engine.init();
  return engine;
}

export function startEngine(engine) { engine.start(); }
export function stopEngine(engine) { engine.dispose(); }
