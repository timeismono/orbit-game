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
import {
  generateHomeWorld, HOME_WORLD_ID, HOME_SEED,
  HOME_GIRL_SPOT, HOME_CAT_SPOT, HOME_CAT_HOUSE
} from "../terrain/home.mjs";
import { AssetManager, CHARACTER_ASSETS, getAssetDef } from "../assets/index.mjs";
import { CharacterController } from "../character/index.mjs";
import { PetController, seededRng } from "../character/pet.mjs";
import { lodLevelFor, lodFilesOf } from "../character/lod.mjs";
import { CameraController } from "../camera/index.mjs";
import { pickBlock, interact } from "../interaction/index.mjs";
import { raycast } from "../physics/index.mjs";
import { blockDef } from "../voxel/index.mjs";
import { BLOCK } from "../voxel/blocks.mjs";
import { createLocalStore } from "../persistence/index.mjs";
import { BuildSession, BUILD_TOOL } from "../building/session.mjs";
import { BuildPreview } from "../building/preview.mjs";
import { targetCellFromHit, canPlace, canRemove } from "../building/rules.mjs";
import { pickBuildTarget } from "../building/picker.mjs";

export const MODULE = Object.freeze({
  name: "engine",
  stage: "20.3A",
  dependsOn: Object.freeze([])
});

export const ENGINE_EVENTS = Object.freeze([
  "boot", "tick", "resize", "shutdown",
  "toast", "path", "quality", "camera-mode", "context-lost", "context-restored",
  "build", "build-mode"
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
    // 场景选择（均与情侣真实存档隔离，独立 worldId/存档键）：
    // "showcase" 20.2A 美术验收世界；"home" 20.2B 家园测试
    // 世界；其余为 20.1 测试世界。
    this.sceneKind = config.scene === "showcase" ? "showcase"
      : config.scene === "home" ? "home" : "test";
    this.worldId = config.worldId
      || (this.sceneKind === "showcase" ? SHOWCASE_WORLD_ID
        : this.sceneKind === "home" ? HOME_WORLD_ID : "local-test-world");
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
    /** 20.3A 自由建造状态（会话 + 预览 + 增量重建 + 存档节流） */
    this.build = {
      enabled: false,
      tool: BUILD_TOOL.PLACE,
      blockId: BLOCK.PLANK,
      rot: 0,
      session: null,
      preview: null,
      lastPaintCell: null,
      ignoreCells: new Set(),
      pendingSaveMs: 0,
      lastAction: null,
      chunkRebuilds: 0,
      lastChunkRebuilds: 0
    };
    /** 20.2C LOD 跟踪：controller -> {assetId, level, candidate, since, busy} */
    this.lodState = new Map();
    this._lodTimer = 0;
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

  _defaultSeed() {
    return this.sceneKind === "showcase" ? SHOWCASE_SEED
      : this.sceneKind === "home" ? HOME_SEED : DEFAULT_SEED;
  }

  _generateWorld(seed) {
    if (this.sceneKind === "showcase") return generateShowcaseWorld(seed);
    if (this.sceneKind === "home") return generateHomeWorld(seed);
    return generateTestWorld(seed);
  }

  async init() {
    const doc = this.store.load();
    const seed = doc && Number.isFinite(doc.seed) ? doc.seed : this._defaultSeed();
    this.worldSeed = seed;
    this.world = this._generateWorld(seed);
    if (doc) this.world.applyEdits(doc);
    this.spawnCol = this.world.spawnPoint || SPAWN;
    this.renderer = new GameRenderer(this.canvas, { quality: this.quality });
    // 图集先行：加载结果决定 mesher 的 textured/flat 模式
    await this.renderer.prepare();
    this.renderer.buildWorld(this.world);
    this.camera = new THREE.PerspectiveCamera(58, 1, 0.1, 220);
    this.camera.position.set(this.spawnCol.x - 4, 10, this.spawnCol.z + 8);
    this.cameraController = new CameraController({ world: this.world, camera: this.camera });
    // 角色：本地玩家扮演男孩槽位（正式 GLB，失败自动降级
    // 占位并标注）；女孩为本地陪伴实体（待机/面向玩家，
    // 非联网同步）；猫咪为本地伙伴（PetController 行为）。
    this.characterAssetId = CHARACTER_ASSETS.boy;
    await this._spawnCharacter(this.characterAssetId);
    await this._spawnCompanions();
    this._initBuilding();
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
    const wrap = this.character.attachModel(loaded, def ? def.animationConfig : undefined);
    if (this._charWrap && this._charWrap !== wrap) this.renderer.entityGroup.remove(this._charWrap);
    this._charWrap = wrap;
    this.renderer.entityGroup.add(wrap);
    this.characterAssetId = assetId;
    this._trackLod(this.character, assetId);
  }

  /** 在指定列生成一个角色控制器并挂载槽位模型（女孩/猫咪共用）。 */
  async _spawnEntity(slot, col, controllerOptions = {}) {
    const assetId = CHARACTER_ASSETS[slot];
    const def = getAssetDef(assetId);
    const loaded = await this.assets.loadModel(assetId);
    const stand = this.world.standHeight(col.x, col.z);
    const spawnCol = stand === null ? (this.spawnCol || SPAWN) : col;
    const y = this.world.standHeight(spawnCol.x, spawnCol.z) ?? 5;
    const controller = new CharacterController({
      world: this.world,
      spawn: { x: spawnCol.x + 0.5, y, z: spawnCol.z + 0.5 },
      bodySize: def && def.collider
        ? { halfWidth: def.collider.half.x, height: def.collider.height }
        : {},
      ...controllerOptions
    });
    const wrap = controller.attachModel(loaded, def ? def.animationConfig : undefined);
    this.renderer.entityGroup.add(wrap);
    this._trackLod(controller, assetId);
    return { controller, wrap, assetId };
  }

  /** 登记 LOD 跟踪（仅对注册表启用了三档文件的资产）。 */
  _trackLod(controller, assetId) {
    if (!controller) return;
    const def = getAssetDef(assetId);
    if (!lodFilesOf(def)) { this.lodState.delete(controller); return; }
    this.lodState.set(controller, { assetId, level: 0, candidate: -1, since: 0, busy: false });
  }

  /** 执行一次 LOD 换模（异步加载变体 + 状态保持热替换）。 */
  async _applyLod(entry, controller, level) {
    const def = getAssetDef(entry.assetId);
    const files = lodFilesOf(def);
    if (!files || entry.busy) return;
    entry.busy = true;
    try {
      const loaded = await this.assets.loadModelFile(entry.assetId, files[level]);
      if (this.disposed) return;
      if (controller.swapModel(loaded, def ? def.animationConfig : undefined)) {
        entry.level = level;
      }
    } catch (err) {
      console.warn(`[orbit3d] LOD 切换失败，保持当前档位：${entry.assetId} -> LOD${level}`, err);
    } finally {
      entry.busy = false;
    }
  }

  /**
   * LOD 周期检查（0.25s 节流）：按相机距离 + 画质档判定目标
   * 档位；候选档位需稳定 ≥0.4s 才切换，避免临界距离来回跳
   * 档造成闪烁。切换本身经 swapModel 保持动画状态与播放
   * 时间，位置/尺寸不变。
   */
  _updateLod(dt) {
    if (!this.camera || this.lodState.size === 0) return;
    this._lodTimer += dt;
    if (this._lodTimer < 0.25) return;
    const step = this._lodTimer;
    this._lodTimer = 0;
    const camPos = this.camera.position;
    for (const [controller, entry] of this.lodState) {
      if (entry.busy) continue;
      const def = getAssetDef(entry.assetId);
      if (!def || !def.lod) continue;
      const p = controller.position;
      const dist = Math.hypot(camPos.x - p.x, camPos.y - p.y, camPos.z - p.z);
      const desired = lodLevelFor(dist, def.lod.distances, this.quality);
      if (desired === entry.level) { entry.candidate = -1; entry.since = 0; continue; }
      if (entry.candidate !== desired) { entry.candidate = desired; entry.since = 0; continue; }
      entry.since += step;
      if (entry.since >= 0.4) {
        entry.candidate = -1;
        entry.since = 0;
        this._applyLod(entry, controller, desired);
      }
    }
  }

  /**
   * 女孩陪伴实体 + 猫咪伙伴（20.2B，均为本地实体）：
   * - 女孩：站在住宅/出生点附近，待机动画；玩家靠近时平滑
   *   转向玩家；玩家挥手时以真实 Wave 片段回应。非联网同步，
   *   对方在线状态仍以 HUD 的「未接入」标注为准。
   * - 猫咪：PetController 本地行为（闲逛/休息/跟随/停留）。
   */
  async _spawnCompanions() {
    const sc = this.spawnCol || SPAWN;
    const girlCol = this.sceneKind === "home" ? HOME_GIRL_SPOT : { x: sc.x + 2, z: sc.z + 1 };
    const girlEnt = await this._spawnEntity("girl", girlCol);
    this.girl = girlEnt.controller;
    this.girlAssetId = girlEnt.assetId;

    const catDef = getAssetDef(CHARACTER_ASSETS.cat);
    const catCol = this.sceneKind === "home" ? HOME_CAT_SPOT : { x: sc.x - 2, z: sc.z + 2 };
    const catEnt = await this._spawnEntity("cat", catCol, {
      walkSpeed: (catDef && catDef.animationConfig && catDef.animationConfig.walkNominalSpeed) || 1.7,
      runSpeed: (catDef && catDef.animationConfig && catDef.animationConfig.runNominalSpeed) || 3.0,
      canJump: false,
      turnRate: 6
    });
    this.cat = catEnt.controller;
    this.catAssetId = catEnt.assetId;
    this.pet = new PetController({
      world: this.world,
      character: this.cat,
      rng: seededRng((this.worldSeed || 0) + 7),
      // 20.2C：home 场景有猫咪小屋，注入等待点启用回猫屋/等待
      // 行为；其他场景无猫屋，homePoint 为 null（行为不触发）。
      homePoint: this.sceneKind === "home"
        ? { x: HOME_CAT_HOUSE.x + 0.5, z: HOME_CAT_HOUSE.z + 0.5 }
        : null
    });
  }

  // ==========================================================
  // 20.3A 自由建造（真实实现）
  // ==========================================================

  /** 装配建造会话与预览（20.3A 起不再是骨架）。 */
  _initBuilding() {
    this.build.session = new BuildSession({
      world: this.world,
      actorId: "local",
      getActors: () => this._buildActors(),
      onChange: (info) => this._onBuildChanged(info)
    });
    this.build.preview = new BuildPreview({ scene: this.renderer.scene, gridSize: 32 });
    this.build.blockId = BLOCK.PLANK;
    this.build.tool = BUILD_TOOL.PLACE;
  }

  /** 参与建造占位检测的角色（玩家 / 女孩 / 猫咪）。 */
  _buildActors() {
    return [this.character, this.girl, this.cat].filter((a) => a && a.body);
  }

  /**
   * 建造落地回调：脏区块由渲染层增量重建（只重建受影响区块），
   * 同时刷新角色寻路并节流存档。
   */
  _onBuildChanged({ cells, chunks, command } = {}) {
    this.build.lastAction = { cells, chunks, command };
    this._refreshPathAfterBuild();
    this.build.pendingSaveMs = 600;
    this.emit("build", {
      cells: (cells || []).map((c) => ({ x: c.x, y: c.y, z: c.z })),
      chunks: chunks || [],
      revision: this.build.session ? this.build.session.revision : 0,
      command: command || null
    });
  }

  /**
   * 建造后动态更新角色寻路：原目标仍可达则重算新路径，
   * 被彻底阻断则停下并提示（不假装还能走到）。
   */
  _refreshPathAfterBuild() {
    const c = this.character;
    if (!c || !c.followingPath || !c.path || c.path.length === 0) return;
    const goal = c.path[c.path.length - 1];
    const result = c.moveTo({ x: goal.x + 0.5, y: goal.y, z: goal.z + 0.5 });
    if (!result.ok) {
      c.cancelPath();
      this.emit("toast", { text: "新建筑挡住了去路，角色已停下", kind: "warn" });
    }
  }

  /** 开关建造模式（网格与幽灵预览仅在建造模式出现）。 */
  setBuildMode(on) {
    const enabled = !!on;
    this.build.enabled = enabled;
    this.build.lastPaintCell = null;
    if (this.build.preview) {
      this.build.preview.setGridVisible(enabled, this.character ? this.character.position : null);
      if (!enabled) this.build.preview.hide();
    }
    this.emit("build-mode", {
      enabled, tool: this.build.tool, blockId: this.build.blockId, rot: this.build.rot
    });
    return enabled;
  }

  toggleBuildMode() { return this.setBuildMode(!this.build.enabled); }

  /** 切换建造工具（放置 / 拆除 / 旋转）。 */
  setBuildTool(tool) {
    if (!this.build.session || !this.build.session.setTool(tool)) return false;
    this.build.tool = this.build.session.tool;
    this.build.lastPaintCell = null;
    this.emit("build-mode", {
      enabled: this.build.enabled, tool: this.build.tool,
      blockId: this.build.blockId, rot: this.build.rot
    });
    return true;
  }

  /** 选择建造方块。 */
  setBuildBlock(blockId) {
    if (!this.build.session || !this.build.session.setBlock(blockId)) return false;
    this.build.blockId = this.build.session.blockId;
    this.emit("build-mode", {
      enabled: this.build.enabled, tool: this.build.tool,
      blockId: this.build.blockId, rot: this.build.rot
    });
    return true;
  }

  /** 旋转当前朝向（0..3）。 */
  rotateBuild() {
    if (!this.build.session) return 0;
    this.build.rot = this.build.session.rotate(1);
    this.emit("build-mode", {
      enabled: this.build.enabled, tool: this.build.tool,
      blockId: this.build.blockId, rot: this.build.rot
    });
    return this.build.rot;
  }

  /** 撤销上一次建造。 */
  undoBuild() {
    if (!this.build.session) return { ok: false, reason: "建造会话未就绪" };
    const result = this.build.session.undo();
    if (result.ok) this.emit("toast", { text: "已撤销", kind: "info" });
    return result;
  }

  /** 重做上一次被撤销的建造。 */
  redoBuild() {
    if (!this.build.session) return { ok: false, reason: "建造会话未就绪" };
    const result = this.build.session.redo();
    if (result.ok) this.emit("toast", { text: "已重做", kind: "info" });
    return result;
  }

  /** 建造状态快照（调试面板 / 自动化验收）。 */
  buildSnapshot() {
    const s = this.build.session;
    return {
      enabled: this.build.enabled,
      tool: this.build.tool,
      blockId: this.build.blockId,
      rot: this.build.rot,
      revision: s ? s.revision : 0,
      undoDepth: s ? s.undoStack.length : 0,
      redoDepth: s ? s.redoStack.length : 0,
      chunkRebuilds: this.build.chunkRebuilds || 0,
      lastChunkRebuilds: this.build.lastChunkRebuilds || 0,
      stats: s ? { ...s.stats } : null
    };
  }

  /**
   * 更新建造预览（鼠标/手指移动时调用）：半透明幽灵方块 +
   * 绿/红合法性提示 + 命中面高亮。
   */
  updateBuildPreview(ndc) {
    if (!this.build.enabled || !this.build.preview) return null;
    const hit = pickBuildTarget(this.world, this.camera, ndc, { ignore: this.build.ignoreCells });
    if (!hit) { this.build.preview.hide(); return null; }
    const tool = this.build.tool;
    let cell = null;
    let check = null;
    if (tool === BUILD_TOOL.REMOVE || tool === BUILD_TOOL.ROTATE) {
      cell = { x: hit.block.x, y: hit.block.y, z: hit.block.z };
      check = tool === BUILD_TOOL.REMOVE
        ? canRemove(this.world, cell)
        : { ok: this.world.get(cell.x, cell.y, cell.z) !== 0, reason: "该格没有方块" };
    } else {
      cell = targetCellFromHit(hit);
      if (!cell) { this.build.preview.hide(); return null; }
      check = canPlace(this.world, cell, this.build.blockId, { actors: this._buildActors() });
    }
    this.build.preview.show(cell, !!check.ok, this.build.rot);
    this.build.preview.setFace(hit.face, hit.block);
    return { cell, valid: !!check.ok, reason: check.reason || null, tool, hit };
  }

  /** 探测建造命中（不含副作用，供输入层判断「涂抹」还是「转镜头」）。 */
  probeBuildHit(ndc) {
    if (!this.build.enabled) return null;
    return pickBuildTarget(this.world, this.camera, ndc, { ignore: this.build.ignoreCells });
  }

  /** 开始一次建造手势：清空忽略集合与上一格记录。 */
  beginBuildGesture() {
    this.build.ignoreCells.clear();
    this.build.lastPaintCell = null;
  }

  /** 结束一次建造手势。 */
  endBuildGesture() {
    this.build.ignoreCells.clear();
    this.build.lastPaintCell = null;
  }

  _sameCell(a, b) {
    return !!a && !!b && a.x === b.x && a.y === b.y && a.z === b.z;
  }

  /**
   * 执行一次建造动作（放置 / 拆除 / 旋转）。
   * @param {{x:number,y:number}} ndc 归一化设备坐标
   * @param {boolean} continuous 连续涂抹（同一格只生效一次）
   */
  handleBuildAction(ndc, { continuous = false } = {}) {
    if (!this.build.enabled || !this.build.session) {
      return { ok: false, reason: "建造模式未开启" };
    }
    const hit = pickBuildTarget(this.world, this.camera, ndc, { ignore: this.build.ignoreCells });
    if (!hit) return { ok: false, reason: "没有命中世界" };
    const session = this.build.session;
    const tool = this.build.tool;

    if (tool === BUILD_TOOL.REMOVE) {
      const cell = { x: hit.block.x, y: hit.block.y, z: hit.block.z };
      if (continuous && this._sameCell(this.build.lastPaintCell, cell)) {
        return { ok: true, skipped: true };
      }
      this.build.lastPaintCell = cell;
      const res = session.remove({ cell });
      if (res.ok) this.build.ignoreCells.delete(`${cell.x},${cell.y},${cell.z}`);
      else this.emit("toast", { text: res.reason || "无法拆除", kind: "warn" });
      return res;
    }

    if (tool === BUILD_TOOL.ROTATE) {
      const cell = { x: hit.block.x, y: hit.block.y, z: hit.block.z };
      const res = session.rotateBlock({ cell });
      if (!res.ok) this.emit("toast", { text: res.reason || "无法旋转", kind: "warn" });
      return res;
    }

    const cell = targetCellFromHit(hit);
    if (!cell) return { ok: false, reason: "无效目标格" };
    if (continuous && this._sameCell(this.build.lastPaintCell, cell)) {
      return { ok: true, skipped: true };
    }
    this.build.lastPaintCell = cell;
    const res = session.place({
      cell, face: hit.face, blockId: this.build.blockId
    });
    if (res.ok) {
      // 本次手势内忽略刚放下的方块：拖动时继续贴着原表面铺，
      // 不会变成「越叠越高的塔」。
      this.build.ignoreCells.add(`${cell.x},${cell.y},${cell.z}`);
    } else {
      this.emit("toast", { text: res.reason || "无法放置", kind: "warn" });
    }
    return res;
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
      // 本地实体同子步推进（女孩待机/物理 settle；猫咪行为）
      if (this.girl) {
        for (let i = 0; i < sub; i += 1) this.girl.update(dt / sub);
        const gp = this.girl.position;
        if (Math.hypot(gp.x - c.position.x, gp.z - c.position.z) < 4.5) {
          this.girl.facePoint(c.position.x, c.position.z, dt);
        }
      }
      if (this.pet) {
        for (let i = 0; i < sub; i += 1) this.pet.update(dt / sub, c);
      }
    }
    this.cameraController.update(dt, c.position);
    this._updateLod(dt);
    // 20.3A：只重建被改动的区块（增量），不做全量重建
    if (this.renderer && this.renderer.refreshDirtyChunks) {
      const rebuilt = this.renderer.refreshDirtyChunks(this.world) || 0;
      if (rebuilt > 0 && this.build) {
        this.build.chunkRebuilds = (this.build.chunkRebuilds || 0) + rebuilt;
        this.build.lastChunkRebuilds = rebuilt;
      }
    }
    // 建造网格贴合脚下地面高度（仅建造模式可见）
    if (this.build && this.build.enabled && this.build.preview) {
      const stand = this.world.standHeight(
        Math.floor(c.position.x), Math.floor(c.position.z)
      );
      this.build.preview.liftGrid(stand === null ? 0 : stand);
    }
    // 建造存档节流：停止操作 0.6s 后落盘（刷新后可恢复建造状态）
    if (this.build && this.build.pendingSaveMs > 0) {
      this.build.pendingSaveMs -= dt * 1000;
      if (this.build.pendingSaveMs <= 0) {
        this.build.pendingSaveMs = 0;
        this.saveWorld();
      }
    }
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

  /** 点击/点按拾取：先判猫咪（互动），再判地面寻路。 */
  handleTap(ndc) {
    if (!this.inputEnabled || this.contextLost) return { ok: false, reason: "输入已暂停" };
    if (this.cat && this.cat.modelRoot) {
      const raycaster = new THREE.Raycaster();
      raycaster.setFromCamera(new THREE.Vector2(ndc.x, ndc.y), this.camera);
      const hits = raycaster.intersectObject(this.cat.modelRoot, true);
      if (hits.length) {
        this.pet.interact();
        this.emit("toast", { text: "摸了摸蓝铃 · 它凑了过来", kind: "info" });
        return { ok: true, entity: "cat" };
      }
    }
    // 20.3A：建造模式下点按不驱动角色寻路（避免建造与移动冲突）
    if (this.build && this.build.enabled) {
      return this.handleBuildAction(ndc, { continuous: false });
    }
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

  /** 法线强度三档切换（20.2B A4）。 */
  setNormalStrength(value) {
    if (!this.renderer) return null;
    const applied = this.renderer.setNormalStrength(value);
    this.emit("normal-strength", { value: applied });
    return applied;
  }

  /**
   * 表情动作（wave/sit/happy/interact）：以模型实际片段为准。
   * 无片段时如实提示待补，不伪造。女孩对 wave 以真实片段回应。
   */
  triggerEmote(state) {
    const LABELS = { wave: "挥手", sit: "坐下", happy: "开心", interact: "互动" };
    const okPlay = this.character.playEmote(state);
    if (!okPlay) {
      this.emit("toast", {
        text: `「${LABELS[state] || state}」动作待补：当前模型暂无此动画片段`,
        kind: "warn"
      });
      return { ok: false, reason: "clip-missing", state };
    }
    if (state === "wave" && this.girl) this.girl.playEmote("wave");
    return { ok: true, state };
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
    this.worldSeed = this._defaultSeed();
    this.world = this._generateWorld(this.worldSeed);
    this.spawnCol = this.world.spawnPoint || SPAWN;
    // 20.3A：重建世界后建造会话换绑新世界并清空撤销栈
    if (this.build && this.build.session) {
      this.build.session.world = this.world;
      this.build.session.undoStack.length = 0;
      this.build.session.redoStack.length = 0;
      this.build.session.revision = 0;
      this.build.lastPaintCell = null;
    }
    this.renderer.buildWorld(this.world);
    const stand = this.world.standHeight(this.spawnCol.x, this.spawnCol.z) ?? 5;
    this.character.teleport(this.spawnCol.x + 0.5, stand, this.spawnCol.z + 0.5);
    // 陪伴实体回到各自站位（世界对象已更换，控制器重绑）
    this.character.world = this.world;
    for (const ent of [this.girl, this.cat]) {
      if (ent) ent.world = this.world;
    }
    if (this.pet) this.pet.world = this.world;
    if (this.cameraController) this.cameraController.world = this.world;
    if (this.girl) {
      const col = this.sceneKind === "home" ? HOME_GIRL_SPOT
        : { x: this.spawnCol.x + 2, z: this.spawnCol.z + 1 };
      const y = this.world.standHeight(col.x, col.z) ?? stand;
      this.girl.teleport(col.x + 0.5, y, col.z + 0.5);
    }
    if (this.cat) {
      const col = this.sceneKind === "home" ? HOME_CAT_SPOT
        : { x: this.spawnCol.x - 2, z: this.spawnCol.z + 2 };
      const y = this.world.standHeight(col.x, col.z) ?? stand;
      this.cat.teleport(col.x + 0.5, y, col.z + 0.5);
    }
    return { ok: true };
  }

  /** 调试快照（测试与 Debug 面板共用）。 */
  debugSnapshot() {
    const p = this.character ? this.character.position : null;
    const entityInfo = (slot, controller, assetId) => controller ? {
      slot,
      assetId,
      assetVersion: (getAssetDef(assetId) || {}).version || null,
      lod: this.lodState.has(controller) ? this.lodState.get(controller).level : null,
      x: Math.round(controller.position.x * 10) / 10,
      y: Math.round(controller.position.y * 10) / 10,
      z: Math.round(controller.position.z * 10) / 10,
      onGround: controller.body.onGround,
      animState: controller.anim ? controller.anim.state : null,
      animMode: controller.anim ? controller.anim.mode : null,
      placeholder: !!controller.modelPlaceholder,
      fallback: !!controller.modelFallback
    } : null;
    const entities = [
      entityInfo("boy", this.character, this.characterAssetId),
      entityInfo("girl", this.girl, this.girlAssetId),
      entityInfo("cat", this.cat, this.catAssetId)
    ].filter(Boolean);
    const activeAnimations = entities.filter((e) => e.animMode === "clips").length;
    return {
      running: this.running,
      disposed: this.disposed,
      contextLost: this.contextLost,
      quality: this.quality,
      scene: this.sceneKind,
      worldId: this.worldId,
      material: this.renderer ? this.renderer.materialStatus() : null,
      cameraMode: this.cameraController ? this.cameraController.mode : null,
      camera: this.cameraController ? {
        pitch: Math.round(this.cameraController.pitch * 1000) / 1000,
        distance: Math.round(this.cameraController.distance * 10) / 10
      } : null,
      character: p ? {
        x: p.x, y: p.y, z: p.z,
        onGround: this.character.body.onGround,
        inWater: this.character.body.inWater,
        animState: this.character.anim ? this.character.anim.state : null,
        animMode: this.character.anim ? this.character.anim.mode : null,
        speed: Math.round(this.character.speed2d * 10) / 10,
        lastLanding: this.character.lastLanding
      } : null,
      characterAssetId: this.characterAssetId,
      entities,
      entityCount: entities.length,
      activeAnimations,
      pet: this.pet ? { state: this.pet.state } : null,
      followingPath: this.character ? this.character.followingPath : false,
      build: this.buildSnapshot(),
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
    if (this.girl) this.girl.dispose();
    if (this.pet) this.pet.dispose();
    if (this.build && this.build.preview) this.build.preview.dispose();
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
