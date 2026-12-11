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
import { migrateBedrockLayer } from "../voxel/bedrock.mjs";
import { resolveVoidFall } from "../voxel/void-guard.mjs";
import { LocalWorldProvider } from "../world/local-provider.mjs";
import { RemoteWorldProvider } from "../world/remote-provider.mjs";
import { NET_STATE, SAVE_STATE, DELTA_STATUS } from "../world/world-repository.mjs";
import { BuildSession, BUILD_TOOL } from "../building/session.mjs";
import { BuildPreview } from "../building/preview.mjs";
import {
  targetCellFromHit, canPlace, canRemove, BUILD_MESSAGES,
  distanceToCell, withinReach, isOccluded, isIndestructibleBlock
} from "../building/rules.mjs";
import { pickBuildTarget } from "../building/picker.mjs";
import { DemolitionTracker, DEMOLISH_REASONS, removalSecondsForBlock } from "../building/demolition.mjs";
import { DemolitionEffects } from "../building/effects.mjs";
import { OptimisticCoordinator, optimisticCellKey } from "../building/optimistic.mjs";
import { OperationModes, OPERATION_MODE } from "./modes.mjs";
// 20.4B：远端多人会话（传输 + 表现层）。游客模式（LocalWorldProvider）
// **完全不联网**：引擎不会创建 MultiplayerSession，也就没有 WebSocket。
import { MultiplayerSession, REMOTE_MOVEMENT, MESSAGE_TYPES, PARTNER_STATUS_INTERVAL_MS } from "../multiplayer/index.mjs";
import { TUNING } from "../config/tuning.mjs";

export const MODULE = Object.freeze({
  name: "engine",
  stage: "20.3A",
  dependsOn: Object.freeze([])
});

export const ENGINE_EVENTS = Object.freeze([
  "boot", "tick", "resize", "shutdown",
  "toast", "path", "quality", "camera-mode", "context-lost", "context-restored",
  // 20.3B-02：op-state 是**唯一的操作状态事件**（模式 + 工具 + 选中方块），
  // 所有按钮高亮、建造面板可见性、快捷栏选中态都必须由它驱动，
  // 不允许 UI 侧自行 toggle（那正是 bug2「建造与拆除同时高亮」的根因）。
  "build", "build-mode", "op-mode", "op-state", "view-mode", "demolition",
  // 20.4A：net-state（游客试玩 / 正在连接 / 已连接 / 正在恢复世界状态 /
  // 网络已断开 / 操作冲突）与 save-state（正在保存 / 已保存 / 存档失败）。
  // HUD 的状态位只由这两个事件驱动，不允许 UI 自行猜测。
  "net-state", "save-state",
  // 20.4B：多人状态（连接 / 重连 / 远端玩家上下线）。
  "multiplayer"
]);

/**
 * 20.4B：协议动作 → 现有动画片段名。
 * 只映射引擎真正有的片段；其余动作忽略（不报错、不打断画面）。
 */
const REMOTE_ACTION_CLIPS = Object.freeze({
  wave: "wave",
  hug: "happy",
  pet: "happy",
  photo: "happy",
  give: "happy",
  hand: "happy",
  sit: "sit"
});

/**
 * 整包重拉世界（增量跳号 / 服务端要求 resync）的冷却时间（毫秒）。
 *
 * 连续多条增量都可能要求重同步；没有冷却会在世界较大时反复整包下载。
 */
const RESYNC_COOLDOWN_MS = 2000;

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
    /**
     * 20.4A：世界仓储（数据访问层）。
     *   - 游客试玩 → LocalWorldProvider（存档只在本浏览器，行为与 20.3B 一致）
     *   - 情侣共享 → RemoteWorldProvider（服务端权威：先提交、后落地）
     * 引擎其余部分（渲染 / 网格 / 碰撞 / 预览 / 状态机 / 角色 / 镜头 / 输入）
     * **完全共用**，只替换数据来源与「谁能拍板」。
     */
    this.provider = config.provider || this._createProvider(config);
    this._providerUnsub = null;
    /** 20.4A：服务端权威模式下的待确认操作（UI 可展示「正在提交」）。 */
    this.pendingOps = new Set();
    /**
     * 20.4B：远端多人会话。
     *   - 游客（LocalWorldProvider）→ **恒为 null**（完全不联网）
     *   - 情侣共享（RemoteWorldProvider）→ MultiplayerSession（WebSocket）
     */
    this.multiplayer = null;
    /** 20.4B：远端玩家实体表（playerId → {controller, wrap, assetId, player}）。 */
    this._remoteEntities = new Map();
    /** 20.4B：HUD 情侣状态位的节流累加器（毫秒）。 */
    this._partnerPublishAccum = 0;
    /** 20.4B-3d：整包重拉世界的节流（时间戳 ms）。 */
    this._lastResyncAt = 0;
    /** 20.4B：本地昵称（发给服务端的 playerName，≤24 字符）。 */
    this.playerName = String(config.playerName || "").slice(0, 24);
    this.assets = new AssetManager();
    this.running = false;
    this.disposed = false;
    this.contextLost = false;
    this.inputEnabled = true;
    /** 输入意图（由 client/input 写入）：moveX 右为正，moveZ 下为正（屏幕系） */
    this.input = { moveX: 0, moveZ: 0, run: false, jump: false };
    this.stats = {
      fps: 0, frameMs: 0, frameMsP95: null, drawCalls: 0, triangles: 0,
      geometries: 0, textures: 0, chunks: 0, heapMB: null,
      // 20.4A §17：区块重建耗时 / 重建次数 / 待确认命令数 / 网络往返 / 最近失败
      chunkRebuildMs: 0, chunkRebuilds: 0, pendingOps: 0,
      netRttMs: null, lastFailure: null,
      // 20.4B §18：多人调试字段（连接状态 / 在线人数 / RTT / 收发计数 /
      // 插值缓冲 / 纠正误差 / 权威版本）—— 调试面板直接读 engine.stats。
      // 注意：rttMs = **WebSocket 心跳** RTT（heartbeat.pong 往返）；
      //       netRttMs = HTTP 请求 RTT；两者含义不同，不要混用。
      worldId: this.worldId, connectionState: "offline", sessionState: "idle",
      onlinePlayers: 0, rttMs: null, stateUploadHz: 0, idleStateUploadHz: 0,
      sentMessages: 0, receivedMessages: 0, sentBytes: 0, receivedBytes: 0,
      interpolationBufferLength: 0, lastCorrectionError: 0, worldRevision: 0,
      // 20.4B-3：区块内存统计（provider.chunkMemoryStats）与最近一次重同步原因
      chunkMemory: null, lastResyncReason: null
    };
    /** 20.4A §17：帧时间采样窗口（用于 P95），真实采样不估算。 */
    this._frameSamples = [];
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
      lastChunkRebuilds: 0,
      lastChunkRebuildMs: 0,
      // 乐观建造协调器（服务端权威模式懒创建）+ 回滚闪红计时器
      optimistic: null,
      rejectFlashTimer: 0,
      pressCell: null
    };
    /** 20.3B LOD 跟踪：controller -> {assetId, level, candidate, since, busy} */
    this.lodState = new Map();
    /**
     * 20.3B 操作状态机：建造 / 拆除 / 交互 / 遮罩互斥。
     * 引擎是状态机的持有者；客户端只读状态并转发输入。
     */
    this.modes = new OperationModes({
      onChange: (mode, prev, reason) => this._onModeChange(mode, prev, reason),
      onExitBuild: (reason) => this._exitBuildState(reason)
    });
    /** 20.3B 视角：third（第三人称）/ first（第一人称） */
    this.viewMode = TUNING.camera.defaultViewMode || "third";
    /**
     * 20.3B 拆除进度（长按）：状态在 DemolitionTracker 内，
     * 这里只保留引擎侧快照与特效句柄。
     */
    this.demolition = {
      tracker: null,
      effects: null,
      active: false,
      progress: 0,
      target: null,
      reason: null,
      // 20.3B-01：拆除目标锁定信息（世界坐标 + 方块类型 + 版本）
      lock: null,
      // 20.3B-01：最近一次拆除请求结果（成功/失败 + 错误码）
      lastRequest: null,
      // 20.3B-01：最近一次失败原因（供调试面板与 HUD 提示）
      lastFailure: null,
      // 20.3B-01：最近一次射线命中（调试面板）
      lastHit: null,
      // 拆除会话提前建立（pointerdown 发出）：{cellKey, cell, promise}
      prewarm: null
    };
    this._lodTimer = 0;
    this._lastTs = 0;
    this._statAccum = 0;
    this._statFrames = 0;
    this._statTime = 0;
    /** 20.3B-02：_applyOperation 同步期间抑制中间态事件（只广播最终态） */
    this._opSyncing = false;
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

  /**
   * 20.4A：按配置创建世界仓储。
   *   - 游客试玩（默认）→ LocalWorldProvider：存档只在本浏览器。
   *   - `config.remote === true` → RemoteWorldProvider（服务端权威）。
   * 也可以由客户端直接注入 `config.provider`（正式流程由登录态决定）。
   */
  _createProvider(config) {
    if (config && config.remote === true) {
      return new RemoteWorldProvider({
        baseUrl: (config && config.apiBase) || "",
        worldId: null
      });
    }
    return new LocalWorldProvider({ worldId: this.worldId });
  }

  /**
   * 20.4A：仓储状态变化 → 引擎事件（net-state / save-state）。
   * HUD 的状态位只由这两个事件驱动。
   */
  _onProviderState(evt) {
    if (!evt) return;
    if (evt.kind === "net") this.emit("net-state", evt);
    else if (evt.kind === "save") this.emit("save-state", evt);
  }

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
    // 20.4A：世界数据来源由仓储决定（游客本地存档 / 服务端权威快照）。
    // 状态事件（net-state / save-state）在这里订阅，UI 只听引擎事件。
    if (this.provider && typeof this.provider.onStateChange === "function") {
      this._providerUnsub = this.provider.onStateChange((evt) => this._onProviderState(evt));
      // 20.4A：provider 在构造时就已确定初始网络状态（游客/远端），
      // 那时还没有订阅者 —— 这里补发一次，保证 HUD 第一帧就能显示状态。
      try {
        this._onProviderState({
          kind: "net",
          state: this.provider.netState,
          worldId: this.provider.worldId || this.worldId,
          mode: this.provider.mode || null,
          message: "",
          at: Date.now(),
        });
      } catch { /* 状态补发失败不影响启动 */ }
    }
    const loaded = await this._loadWorldData();
    const seed = Number.isFinite(loaded.seed) ? loaded.seed : this._defaultSeed();
    this.worldSeed = seed;
    this.world = this._generateWorld(seed);
    // 20.4A：把体素世界交给仓储（服务端权威模式下仓储据此落地增量）
    if (this.provider && typeof this.provider.attachWorld === "function") {
      this.provider.attachWorld(this.world);
    }
    if (loaded.doc) this.world.applyEdits(loaded.doc);
    else if (loaded.chunks && loaded.chunks.length) {
      this._applyRemoteChunks(loaded.chunks);
      // 20.4A：快照写入世界之后**必须**放行缓冲中的增量（顺序不可反）
      if (this.provider && typeof this.provider.commitSnapshot === "function") {
        await this.provider.commitSnapshot();
      }
    }
    // 20.4A：服务端权威模式下世界 id 由服务端下发（客户端不自选）
    if (loaded.worldId) this.worldId = loaded.worldId;
    // 20.3B：基岩层补齐（旧存档 y=0 被挖穿的洞恢复基岩；玩家自建的实体方块保留；
    // 补齐走 world.set(..., false)，不写进 world.edits，存档不膨胀）
    migrateBedrockLayer(this.world, this.world.edits, {
      preserveExisting: TUNING.bedrock.preserveExistingOnMigration
    });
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
    // 20.4B-3：把角色碰撞体 / 区块回收接到仓储（数据层解穿插 + 幽灵网格清理）
    this._registerProviderHooks();
    this._initBuilding();
    this._initDemolition();
    // 20.4B：远端多人会话（游客不联网 → 内部直接返回 null）
    await this._initMultiplayer();
    // 20.3B-01：玩家主动旋转镜头 → 取消拆除进度
    //（规格：只有「主动转镜头 / 双指缩放 / 松手 / 换目标 / 超距 /
    //  目标被改 / 视线失效 / 退出拆除模式 / 打开面板」才取消）
    if (this.cameraController && typeof this.cameraController.onRotate === "function") {
      this.cameraController.onRotate(() => {
        if (this.demolition.tracker && this.demolition.tracker.isActive) {
          this.cancelDemolish("camera-move");
        }
      });
    }
    // 20.3B：第一人称时隐藏本地角色模型（引擎负责把模型根交给相机）
    if (this.cameraController && this.character && this.character.modelRoot) {
      this.cameraController.setLocalCharacterRoot(this.character.modelRoot);
    }
    this.canvas.addEventListener("webglcontextlost", this._onContextLost);
    this.canvas.addEventListener("webglcontextrestored", this._onContextRestored);
    document.addEventListener("visibilitychange", this._onVisibility);
    this.emit("boot", { seed });
    return this;
  }

  /**
   * 20.4A：读取世界数据（由仓储实现）。
   * 读取失败**如实报告**（toast + 仓储自己的 net-state），不静默假装成功。
   */
  async _loadWorldData() {
    if (!this.provider || typeof this.provider.loadWorld !== "function") {
      return { seed: null, doc: null, chunks: null, worldId: null };
    }
    let res = null;
    try {
      res = await this.provider.loadWorld();
    } catch (err) {
      this.emit("toast", { text: "世界数据读取失败，已使用默认世界", kind: "warn" });
      return { seed: null, doc: null, chunks: null, worldId: null };
    }
    if (!res || res.ok === false) {
      const msg = (res && res.message) || "世界数据读取失败";
      this.emit("toast", { text: msg, kind: "warn" });
      return { seed: null, doc: null, chunks: null, worldId: null };
    }
    return {
      seed: Number.isFinite(res.seed) ? res.seed : null,
      doc: res.doc || null,
      chunks: res.chunks || null,
      worldId: res.worldId || null
    };
  }

  /**
   * 20.4A：把服务端区块快照写进客户端体素世界。
   * 客户端仍用同一套体素数据结构（区块 16³、索引 (y*16+z)*16+x），
   * 因此只是数据来源不同，渲染 / 碰撞 / 寻路完全共用。
   */
  _applyRemoteChunks(chunks) {
    if (!Array.isArray(chunks) || !chunks.length || !this.world) return 0;
    let applied = 0;
    for (const c of chunks) {
      const bytes = c && c.bytes;
      if (!bytes || !bytes.length) continue;
      const cx = c.cx | 0, cy = c.cy | 0, cz = c.cz | 0;
      for (let y = 0; y < 16; y += 1) {
        for (let z = 0; z < 16; z += 1) {
          for (let x = 0; x < 16; x += 1) {
            const wx = cx * 16 + x;
            const wy = cy * 16 + y;
            const wz = cz * 16 + z;
            if (!this.world.inBounds(wx, wy, wz)) continue;
            const id = bytes[(y * 16 + z) * 16 + x] | 0;
            // trackEdit=false：服务端真值不算「本地编辑」，不写进本地增量
            this.world.set(wx, wy, wz, id, false);
          }
        }
      }
      applied += 1;
    }
    return applied;
  }

  /**
   * 20.4B-3：把客户端**数据层**接到服务端权威仓储上。
   *
   * 只用 provider 的公开接口，provider 内部实现不外泄：
   *   · setCollisionBody(body)  角色碰撞体 → 远端在脚下放方块时数据层立即解穿插
   *   · onChunkEvicted(coord)    区块被回收 → 渲染层必须释放网格（否则留幽灵网格）
   *   · pruneChunks({limit,keepRadius}) 定期回收远处区块（字节进 provider 的 LRU）
   *   · chunkMemoryStats()       区块内存统计 → engine.stats.chunks（调试面板）
   */
  _registerProviderHooks() {
    const provider = this.provider;
    if (!provider) return;
    // ① 角色碰撞体注册（body.position = 脚底中心）
    if (typeof provider.setCollisionBody === "function" && this.character && this.character.body) {
      try {
        provider.setCollisionBody(this.character.body);
      } catch { /* 注册失败不影响启动 */ }
    }
    // ② 区块回收 → 释放渲染网格
    if (this.world && typeof this.world.onChunkEvicted === "function") {
      try {
        this.world.onChunkEvicted((coord) => {
          if (this.renderer && typeof this.renderer.releaseChunk === "function") {
            this.renderer.releaseChunk(coord);
          }
        });
      } catch { /* 监听失败不影响启动 */ }
    }
    // ③ 定期回收远处区块（10s 一次；provider 侧按 keepRadius 保护角色周围）
    if (typeof provider.pruneChunks === "function" && typeof setInterval === "function") {
      this._pruneTimer = setInterval(() => {
        try {
          provider.pruneChunks({ limit: 64, keepRadius: 2 });
        } catch { /* 回收失败不影响游戏 */ }
      }, 10000);
      if (this._pruneTimer && typeof this._pruneTimer.unref === "function") this._pruneTimer.unref();
    }
  }

  /**
   * 20.4B-3：整包重拉世界（增量被截断 / 服务端要求 resync 时）。
   *
   * 协议规定：被截断的增量**不能当完整增量用** → 必须整包重拉
   * （GET /api/orbit3/world），走 provider 的公开 loadWorld() + commitSnapshot()。
   */
  async _resyncWorld(reason = "resync") {
    const provider = this.provider;
    if (!provider || typeof provider.loadWorld !== "function") return null;
    // 重同步冷却：避免连续多条增量反复触发整包重拉（世界大时很贵）
    const now = Date.now();
    if (this._lastResyncAt && (now - this._lastResyncAt) < RESYNC_COOLDOWN_MS) {
      this.stats.lastResyncReason = `${reason}(冷却中)`;
      return null;
    }
    this._lastResyncAt = now;
    let res = null;
    try {
      res = await provider.loadWorld();
    } catch (err) {
      this.emit("toast", { text: "世界重新同步失败，已保留本地画面", kind: "warn" });
      return null;
    }
    if (!res || res.ok === false) {
      const msg = (res && res.message) || "世界重新同步失败";
      this.emit("toast", { text: msg, kind: "warn" });
      return null;
    }
    if (res.chunks && res.chunks.length) this._applyRemoteChunks(res.chunks);
    // 快照写入世界之后**必须**放行缓冲中的增量（顺序不可反）
    if (typeof provider.commitSnapshot === "function") {
      try { await provider.commitSnapshot(); } catch { /* 放行失败不影响画面 */ }
    }
    if (res.worldId) this.worldId = res.worldId;
    this.stats.lastResyncReason = reason;
    this.stats.worldRevision = provider.worldRevision ?? this.stats.worldRevision;
    return res;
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

  // ============================================================
  // 20.4B：远端多人（会话 / 远端玩家实体 / 状态上传 / 弱网降级）
  // ============================================================

  /**
   * 建立远端房间会话。
   *
   * **游客（LocalWorldProvider）完全不联网**：不创建 WebSocket、不创建
   * 远端玩家实体（回归会检查「游客模式没有任何网络连接」）。
   * 只有服务端权威模式（情侣共享世界）才建立 MultiplayerSession。
   */
  async _initMultiplayer() {
    if (!this.provider || !this.provider.isAuthoritative()) {
      this._publishPartnerState({ guest: true, connected: false, players: [] });
      return null;
    }
    if (typeof window === "undefined" || typeof window.WebSocket === "undefined") {
      this._publishPartnerState({
        guest: false, connected: false, players: [], message: "当前环境不支持实时联机"
      });
      return null;
    }
    const session = new MultiplayerSession({
      location: window.location,
      // 房间键由服务端按登录会话推导，客户端只是**告知**当前世界上下文
      worldId: this.worldId,
      worldRevision: this.provider.worldRevision ?? 0,
      actor: { name: this.playerName },
      onRemoteJoin: (player) => { this._spawnRemotePlayer(player); },
      onRemoteLeave: (playerId) => { this._removeRemotePlayer(playerId); },
      onState: (state, info) => { this._onMultiplayerState(state, info); },
      onMessage: (envelope) => { this._onMultiplayerMessage(envelope); },
      onReject: (code, message) => { this._onMultiplayerReject(code, message); }
    });
    this.multiplayer = session;
    session.connect();
    session.join();
    this._publishPartnerState({ guest: false, connected: false, players: [] });
    return session;
  }

  /** 会话状态变化 → HUD 状态位 + 调试统计。 */
  _onMultiplayerState(state, info = {}) {
    const message = (info && (info.reason || info.message)) || "";
    this._publishPartnerState({ state, message });
    this._updateMultiplayerStats();
  }

  /** 协议层拒绝（未知类型 / 超大消息 / 版本不兼容…）→ 如实提示，不静默丢弃。 */
  _onMultiplayerReject(code, message) {
    this.stats.lastFailure = `${code}: ${message || ""}`.trim();
    this.emit("toast", { text: message || "联机消息被服务端拒绝", kind: "warn" });
  }

  /**
   * 把「情侣 / 远端玩家」状态广播给 HUD。
   *
   * client/game.mjs 不在本模块的写入作用域内，因此用 DOM CustomEvent 通知
   * （hud.mjs 监听 document 上的 "orbit3d-partner" 事件）。
   */
  _publishPartnerState(extra = {}) {
    const session = this.multiplayer;
    const players = [];
    if (session) {
      for (const player of session.remotePlayers.values()) {
        const pos = player.renderPosition || player.position || { x: 0, y: 0, z: 0 };
        const local = this.character ? this.character.position : null;
        const distance = local
          ? Math.round(Math.hypot(local.x - pos.x, local.z - pos.z) * 10) / 10
          : null;
        players.push({
          userId: player.userId,
          playerId: player.playerId,
          nickname: player.nickname || "",
          online: player.connected !== false,
          sameWorld: true,
          distance,
          movementState: player.movementState
        });
      }
    }
    const detail = {
      guest: !this.provider || !this.provider.isAuthoritative(),
      connected: !!(session && session.isOnline),
      state: session ? session.state : "idle",
      rttMs: session ? session.netClient.rttMs : null,
      players,
      message: extra.message || ""
    };
    this._partnerState = detail;
    if (typeof document !== "undefined" && typeof CustomEvent === "function") {
      try {
        document.dispatchEvent(new CustomEvent("orbit3d-partner", { detail }));
      } catch { /* 事件派发失败不影响游戏 */ }
    }
    return detail;
  }

  /** 服务端下发的角色模型 id → 本地注册表里的资产 id（未知则退回女孩槽位）。 */
  _resolveRemoteAssetId(assetId) {
    const raw = String(assetId || "").trim();
    if (raw && getAssetDef(raw)) return raw;
    const slot = raw.toLowerCase();
    if (slot === "boy" || slot === "girl" || slot === "cat") {
      const mapped = CHARACTER_ASSETS[slot];
      if (getAssetDef(mapped)) return mapped;
    }
    return CHARACTER_ASSETS.girl;
  }

  /** 远端玩家加入 → 建实体（复用现有模型 / 碰撞体 / LOD，不新建渲染栈）。 */
  async _spawnRemotePlayer(player) {
    if (!player || this.disposed) return null;
    const key = player.playerId || player.userId;
    if (!key) return null;
    // 身份可能只到 userId、也可能只到 playerId → 用双向匹配避免重复建实体
    const existingKey = this._remoteEntityKey(key);
    if (existingKey) return this._remoteEntities.get(existingKey);    const assetId = this._resolveRemoteAssetId(player.characterAssetId);
    const def = getAssetDef(assetId);
    let loaded = null;
    try {
      loaded = await this.assets.loadModel(assetId);
    } catch (err) {
      console.warn("[orbit3d] 远端角色模型加载失败", err);
    }
    if (this.disposed || !loaded || !this.renderer) return null;
    const p0 = player.renderPosition || player.position || { x: 0, y: 0, z: 0 };
    const stand = this.world.standHeight(Math.floor(p0.x), Math.floor(p0.z));
    const spawnY = Number.isFinite(p0.y) && p0.y > 0 ? p0.y : (stand === null ? 5 : stand);
    const controller = new CharacterController({
      world: this.world,
      spawn: { x: p0.x, y: spawnY, z: p0.z },
      bodySize: def && def.collider
        ? { halfWidth: def.collider.half.x, height: def.collider.height }
        : {}
    });
    const wrap = controller.attachModel(loaded, def ? def.animationConfig : undefined);
    this.renderer.entityGroup.add(wrap);
    this._trackLod(controller, assetId);
    const entry = { controller, wrap, assetId, player, lastActionId: null };
    this._remoteEntities.set(key, entry);
    this._publishPartnerState();
    return entry;
  }

  /**
   * 远端实体的键解析。
   *
   * 远端玩家的身份会**分两步**到齐：player.join 先只给 userId，
   * 之后 players 列表才补上 playerId（服务端形如 `p_<userId>`）。
   * 如果建实体时用 userId 当键、离场时用 playerId 找，就会找不到实体
   * → 模型 / 动画控制器泄漏。所以这里做双向 + 跨前缀匹配。
   */
  _remoteEntityKey(id) {
    if (!id) return null;
    if (this._remoteEntities.has(id)) return id;
    const raw = String(id);
    const stripped = raw.startsWith("p_") ? raw.slice(2) : raw;
    for (const [key, entry] of this._remoteEntities) {
      const p = entry && entry.player;
      if (!p) continue;
      if (p.playerId === raw || p.userId === raw) return key;
      if (p.userId && (p.userId === stripped || raw === `p_${p.userId}`)) return key;
      if (p.playerId && (p.playerId === `p_${stripped}` || p.playerId.slice(2) === stripped)) return key;
    }
    return null;
  }

  /** 远端玩家离开 → 销毁实体（LOD 登记 / 模型包装 / 动画控制器都释放）。 */
  _removeRemotePlayer(playerId) {
    const key = this._remoteEntityKey(playerId);
    if (!key) return false;
    const entry = this._remoteEntities.get(key);
    if (!entry) return false;
    this._remoteEntities.delete(key);
    this.lodState.delete(entry.controller);
    if (entry.wrap && this.renderer && this.renderer.entityGroup) {
      this.renderer.entityGroup.remove(entry.wrap);
    }
    if (entry.controller && typeof entry.controller.dispose === "function") {
      entry.controller.dispose();
    }
    this._publishPartnerState();
    return true;
  }

  /**
   * playerId 后补时，把实体表的键统一成 playerId。
   * 口径稳定：`remoteEntities` 的键 = 服务端 playerId（已知时）。
   */
  _rekeyRemoteEntity(entry) {
    const p = entry && entry.player;
    if (!p || !p.playerId) return;
    for (const [key, value] of this._remoteEntities) {
      if (value !== entry) continue;
      if (key === p.playerId) return;
      this._remoteEntities.delete(key);
      this._remoteEntities.set(p.playerId, entry);
      return;
    }
  }

  /** 每帧：上传本地状态（10–15Hz，静止降频）+ 推进远端玩家表现。 */
  _updateMultiplayer(dt) {
    const session = this.multiplayer;
    if (!session) return;
    const c = this.character;
    if (c) {
      const velocity = (c.body && c.body.velocity) || { x: 0, y: 0, z: 0 };
      const speed = c.speed2d;
      session.update(dt, {
        position: { x: c.position.x, y: c.position.y, z: c.position.z },
        rotation: c.facing,
        velocity: { x: velocity.x || 0, y: velocity.y || 0, z: velocity.z || 0 },
        speed,
        moving: speed > 0.15,
        animation: this._localMovementState(c)
      });
    }
    for (const entry of Array.from(this._remoteEntities.values())) {
      this._rekeyRemoteEntity(entry);
      this._driveRemoteEntity(entry, dt);
    }
    // 20.4B-3c：周期性地把「情侣状态位」推给 HUD（距离 / 在线人数是实时量）。
    // 只在联机在线时跑；离线与游客不做空转（游客路径已在 _initMultiplayer 发布空状态）。
    // 节流在引擎里做，避免每帧写 DOM。
    this._partnerPublishAccum += dt * 1000;
    if (this._partnerPublishAccum >= PARTNER_STATUS_INTERVAL_MS) {
      this._partnerPublishAccum = 0;
      if (session.isOnline) this._publishPartnerState();
    }
  }

  /** 本地玩家的移动状态（idle / walk / run / jump / fall）→ 上传给服务端。 */
  _localMovementState(c) {
    if (!c) return REMOTE_MOVEMENT.IDLE;
    const grounded = !c.body || c.body.onGround !== false;
    if (!grounded) {
      return c.jump && c.jump.phase === "fall"
        ? REMOTE_MOVEMENT.FALL
        : REMOTE_MOVEMENT.JUMP;
    }
    const speed = c.speed2d;
    if (speed <= 0.15) return REMOTE_MOVEMENT.IDLE;
    return speed > c.walkSpeed + 0.3 ? REMOTE_MOVEMENT.RUN : REMOTE_MOVEMENT.WALK;
  }

  /** 把远端玩家的插值结果写进模型（不走本地寻路 / 物理）。 */
  _driveRemoteEntity(entry, dt) {
    const player = entry.player;
    const controller = entry.controller;
    if (!player || !controller) return;
    const p = player.renderPosition || player.position;
    if (p) {
      controller.body.position.x = p.x;
      controller.body.position.y = p.y;
      controller.body.position.z = p.z;
    }
    controller.facing = player.renderRotation;
    if (controller.modelRoot) {
      controller.modelRoot.position.set(
        controller.body.position.x,
        controller.body.position.y,
        controller.body.position.z
      );
      controller.modelRoot.rotation.y = controller.facing;
    }
    const anim = controller.anim;
    if (!anim) return;
    const state = player.movementState || REMOTE_MOVEMENT.IDLE;
    const speed = player.speed || 0;
    if (state === REMOTE_MOVEMENT.JUMP || state === REMOTE_MOVEMENT.FALL) {
      const vy = player.verticalVelocity || 0;
      anim.setAirborne(true, vy);
      anim.setLocomotion(state, speed, { vy });
    } else {
      anim.setAirborne(false, 0);
      anim.setLocomotion(state, speed);
    }
    // 一次性动作：按 eventId 去重（同一事件只播一次）
    const action = player.lastAction;
    if (action && action.eventId && action.eventId !== entry.lastActionId) {
      entry.lastActionId = action.eventId;
      this._playRemoteAction(anim, action.action);
    }
    anim.update(dt);
  }

  /** 协议动作 → 现有动画片段（未知动作忽略，不报错）。 */
  _playRemoteAction(anim, action) {
    if (!anim || !action) return false;
    const clip = REMOTE_ACTION_CLIPS[String(action)];
    if (!clip) return false;
    try {
      if (clip === "sit") return anim.toggleSit();
      return anim.playOnce(clip);
    } catch {
      return false;
    }
  }

  /**
   * 服务端广播的世界增量 / 操作结果 → 转交仓储落地。
   * （客户端不直接改世界：写入权仍在服务端）
   */
  _onMultiplayerMessage(envelope) {
    const type = envelope && envelope.messageType;
    const payload = (envelope && envelope.payload) || {};
    if (!this.provider) return;
    if (type === MESSAGE_TYPES.WORLD_DELTA) {
      // 20.4B-3b：**截断增量由 provider 自己处理**（先补齐差量，补不齐再整包重拉，
      // 省一次整包传输）；只有「快照还没落地」(needsSnapshot) 时才需要引擎重载快照。
      if (typeof this.provider.applyWorldDelta !== "function") return;
      Promise.resolve(this.provider.applyWorldDelta(payload)).then((res) => {
        if (!res) return;
        // 补齐失败 / provider 判定需要重同步 → 引擎整包重拉（否则世界停在旧版本，
        // 对方放的新方块永远看不到：e2e 3.11「放置实时可见」就是踩在这里）。
        const status = res.status || null;
        if (res.ok === false && res.needsSnapshot === true) {
          this._resyncWorld("delta-needs-snapshot");
          return;
        }
        if (status === DELTA_STATUS.RESYNC || status === DELTA_STATUS.GAP) {
          this._resyncWorld(status === DELTA_STATUS.GAP ? "delta-gap" : "delta-resync");
        }
      }).catch((err) => {
        // 不静默吞掉：增量没落地必须留痕（否则表现为「对方改了但我这边没变」）
        this.stats.lastFailure = `world.delta 处理失败：${(err && err.message) || err}`;
        this.emit("toast", { text: "同步对方的世界改动失败，正在重试", kind: "warn" });
      });
      return;
    }
    if (type === MESSAGE_TYPES.WORLD_RESYNC) {
      // 服务端要求重新同步 → 整包重拉 + 刷新玩家列表
      if (Array.isArray(payload.players) && this.multiplayer
        && typeof this.multiplayer._applyPlayerList === "function") {
        this.multiplayer._applyPlayerList(payload.players);
      }
      if (payload.resyncRequired === true) {
        this._resyncWorld("resync-required");
      }
      return;
    }
    if (type === MESSAGE_TYPES.WORLD_OPERATION_ACCEPTED) {
      if (typeof this.provider.applyOperationResult === "function") {
        this.provider.applyOperationResult({
          operationId: payload.operationId,
          accepted: true,
          worldRevision: payload.worldRevision,
          cells: payload.cells
        });
      }
      return;
    }
    if (type === MESSAGE_TYPES.WORLD_OPERATION_REJECTED) {
      if (typeof this.provider.applyOperationResult === "function") {
        this.provider.applyOperationResult({
          operationId: payload.operationId,
          accepted: false,
          code: payload.code,
          message: payload.message
        });
      }
      this.emit("toast", { text: payload.message || "操作未被服务端接受", kind: "warn" });
    }
  }

  /**
   * 20.4B 弱网降级：服务端权威模式下断线 → **暂停正式世界修改**。
   * 未提交的意图如实标注（不伪装成已保存）。
   */
  _worldEditPaused() {
    if (!this.provider || !this.provider.isAuthoritative()) return false;
    if (!this.multiplayer) return false;
    return !this.multiplayer.isOnline;
  }

  /** 调试面板字段（规格 §18）：网络 / 多人相关的一览。 */
  _updateMultiplayerStats() {
    const s = this.stats;
    const session = this.multiplayer;
    if (!session) {
      s.connectionState = "offline";
      s.sessionState = "idle";
      s.onlinePlayers = 0;
      s.rttMs = null;
      s.stateUploadHz = 0;
      s.idleStateUploadHz = 0;
      s.sentMessages = 0;
      s.receivedMessages = 0;
      s.sentBytes = 0;
      s.receivedBytes = 0;
      s.interpolationBufferLength = 0;
      s.lastCorrectionError = 0;
      s.worldRevision = this.provider ? (this.provider.worldRevision ?? 0) : 0;
      s.pendingOps = this.pendingOps.size;
      s.chunkMemory = this.provider && typeof this.provider.chunkMemoryStats === "function"
        ? this.provider.chunkMemoryStats()
        : null;
      return s;
    }
    const st = session.stats;
    s.worldId = st.worldId || this.worldId;
    s.connectionState = st.connectionState;
    s.sessionState = st.sessionState;
    s.onlinePlayers = st.onlinePlayers;
    s.rttMs = st.rttMs;
    s.stateUploadHz = st.stateUploadHz;
    s.idleStateUploadHz = st.idleStateUploadHz;
    s.sentMessages = st.sentMessages;
    s.receivedMessages = st.receivedMessages;
    s.sentBytes = st.sentBytes;
    s.receivedBytes = st.receivedBytes;
    s.interpolationBufferLength = st.interpolationBufferLength;
    s.lastCorrectionError = st.lastCorrectionError;
    s.worldRevision = st.worldRevision ?? 0;
    s.pendingOps = this.pendingOps.size;
    s.lastFailure = st.lastFailure || s.lastFailure;
    // 20.4B-3：区块内存统计（服务端权威模式才有 provider）
    s.chunkMemory = this.provider && typeof this.provider.chunkMemoryStats === "function"
      ? this.provider.chunkMemoryStats()
      : null;
    // 20.4B-3d：增量落盘统计 + 最近收到的 WS 消息类型（排障用）
    s.deltaStats = this.provider && this.provider.deltaStats ? this.provider.deltaStats : null;
    s.lastMessages = session && session.netClient ? session.netClient.recentMessages : [];
    return s;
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
      onChange: (info) => this._onBuildChanged(info),
      // 20.4A：命令出站钩子（服务端权威模式下由引擎转交 provider 提交）
      onCommand: (command, meta) => this._onSessionCommand(command, meta)
    });
    this.build.preview = new BuildPreview({ scene: this.renderer.scene, gridSize: 32 });
    this.build.blockId = BLOCK.PLANK;
    this.build.tool = BUILD_TOOL.PLACE;
  }

  /**
   * 20.4A：当前角色位置（服务端做距离 / 反传送校验的依据）。
   */
  _actorPosition() {
    const p = this.character ? this.character.position : null;
    if (!p) return null;
    return { x: p.x, y: p.y, z: p.z };
  }

  /**
   * 20.4A：会话命令出站钩子。
   *   - source:"remote" → 服务端确认后的落地，**不再回传**（避免回环）。
   *   - source:"local"  → 游客模式：标记待存档；
   *     服务端权威模式属于异常路径（引擎正常流程走 prepare → submit →
   *     applyRemote），这里兜底提交，保证两端最终一致。
   */
  _onSessionCommand(command, meta = {}) {
    if (!command) return;
    const source = (meta && meta.source) || "local";
    if (source === "remote") return;
    // 乐观落地/确认/回滚由协调器提交对账，不走兜底补提交（防双发）
    if (source.startsWith("optimistic")) return;
    if (!this.provider || !this.provider.isAuthoritative()) {
      this.build.pendingSaveMs = 600;
      return;
    }
    this._submitLocalCommand(command);
  }

  /**
   * 20.4A：把一条已经本地落地的命令补提交给服务端（兜底路径）。
   */
  async _submitLocalCommand(command) {
    const provider = this.provider;
    if (!provider || typeof provider.toTransportCommand !== "function") return null;
    const transport = provider.toTransportCommand(command, { actorPosition: this._actorPosition() });
    if (!transport) return null;
    this.pendingOps.add(transport.operationId);
    try {
      const res = await provider.submit([transport]);
      if (res && res.ok === false) {
        this.emit("toast", { text: (res && res.message) || "服务端拒绝了这次操作", kind: "warn" });
      }
      return res;
    } catch {
      this.emit("toast", { text: "提交失败：网络异常", kind: "warn" });
      return null;
    } finally {
      this.pendingOps.delete(transport.operationId);
    }
  }

  /**
   * 参与建造占位检测的角色（玩家 / 女孩）。
   * 猫咪**不参与**：它体积小、一直在玩家身边闲逛跟随，若参与占位判定，
   * 玩家在身侧建造时会随机撞上「该位置被角色占据」却看不到原因。
   */
  _buildActors() {
    return [this.character, this.girl].filter((a) => a && a.body);
  }

  // ==========================================================
  // 20.3B 操作状态机 / 拆除进度 / 视角
  // ==========================================================

  /** 装配拆除进度跟踪器与表现层（碎屑 / 音效 / 触觉）。 */
  _initDemolition() {
    const hooks = {
      onComplete: (cell, blockId) => this._onDemolitionComplete(cell, blockId),
      onCancel: (reason, cell) => this._onDemolitionCancel(reason, cell),
      onProgress: (progress, cell) => this._onDemolitionProgress(progress, cell),
      // 20.3B-01：进度期间持续校验锁定目标（不再每帧重算射线）
      validate: (target) => this._validateDemolitionTarget(target)
    };
    // 优先用会话自带的跟踪器（与世界版本号 / 角色位置绑定）
    this.demolition.tracker = (this.build.session
      && typeof this.build.session.createDemolitionTracker === "function")
      ? this.build.session.createDemolitionTracker(hooks)
      : new DemolitionTracker({
        getRevision: () => (this.build.session ? this.build.session.revision : 0),
        getActorPosition: () => (this.character ? { ...this.character.position } : null),
        ...hooks
      });
    this.demolition.effects = new DemolitionEffects({
      scene: this.renderer ? this.renderer.scene : null,
      camera: this.camera
    });
  }

  /**
   * 20.3B-01：拆除进度期间的目标校验器。
   * 只做「锁定目标是否仍然合法」的检查，**不做射线重算**，
   * 因此角色呼吸动画、镜头轻微晃动、每帧拾取都不会重置进度。
   * @param {{cell:object, blockId:number}|null} target
   * @returns {string|null} null = 继续；否则为取消理由
   */
  _validateDemolitionTarget(target) {
    if (!target || !target.cell) return "invalid-target";
    const cell = target.cell;
    if (!this.world || !this.world.inBounds(cell.x, cell.y, cell.z)) return "target-modified";
    // 目标方块被别的操作改动 / 移除
    const current = this.world.get(cell.x, cell.y, cell.z);
    if (current !== target.blockId) return "target-modified";
    // 模式被切换（点交互、打开面板等）
    if (this.modes && !this.modes.isDemolish) return "mode-blocked";
    const origin = this.character ? this.character.position : null;
    if (!origin) return null;
    // 距离（角色位置 -> 目标格中心，禁止用摄像机位置）
    if (!withinReach(origin, cell, TUNING.range.remove, TUNING.range.verticalWeight)) {
      return "out-of-range";
    }
    // 视线（目标被新放下的方块挡住时取消；判定与 canRemove 完全同源）
    if (TUNING.demolition.requireSightDuringProgress
      && TUNING.range.requireLineOfSightForRemove
      && isOccluded(this.world, origin, cell, { maxDistance: TUNING.range.remove })) {
      return "lost-sight";
    }
    return null;
  }

  /** 模式切换：统一广播给 UI，并同步建造面板可见性。 */
  _onModeChange(mode, prev, reason) {
    const building = mode === OPERATION_MODE.BUILD || mode === OPERATION_MODE.DEMOLISH;
    this.build.enabled = building;
    // 20.3B-02：模式与工具强耦合 —— 离开/进入建造类模式时按模式归一化工具，
    // 杜绝「界面显示建造模式、系统却走拆除分支」的分叉状态。
    this._normalizeToolForMode(mode);
    if (this.build.preview) {
      this.build.preview.setGridVisible(building, this.character ? this.character.position : null);
      if (!building) this.build.preview.hide();
    }
    if (!this._opSyncing) this._emitOperationState(reason, prev);
  }

  /**
   * 20.3B-02：按操作模式归一化建造工具（模式与工具的唯一耦合规则）。
   *   demolish            → remove（拆除模式一定是拆除工具）
   *   build               → 不得是 remove（进入建造模式即回到放置/转向）
   *   normal/interact/modal → 工具不参与判定，保持原值
   */
  _normalizeToolForMode(mode) {
    const session = this.build.session;
    if (!session) return;
    let target = this.build.tool;
    if (mode === OPERATION_MODE.DEMOLISH) {
      target = BUILD_TOOL.REMOVE;
    } else if (mode === OPERATION_MODE.BUILD && target === BUILD_TOOL.REMOVE) {
      target = BUILD_TOOL.PLACE;
    }
    if (target === this.build.tool && session.tool === this.build.tool) return;
    if (session.setTool(target)) this.build.tool = session.tool;
  }

  /**
   * 20.3B-02：当前操作状态快照（唯一状态源）。
   * mode = normal|build|demolish|interact|ui-modal
   * tool = place|remove|rotate
   */
  operationState() {
    const mode = this.modes ? this.modes.mode : OPERATION_MODE.NORMAL;
    return {
      mode,
      tool: this.build.tool,
      buildEnabled: !!this.build.enabled,
      blockId: this.build.blockId,
      rot: this.build.rot,
      viewMode: this.viewMode
    };
  }

  /**
   * 20.3B-02：广播唯一操作状态（op-state 是 UI 高亮的唯一依据）。
   * 同时保留 op-mode / build-mode 两个旧事件以兼容既有调用方。
   */
  _emitOperationState(reason = "operation", prev = null) {
    const state = this.operationState();
    this.emit("op-state", state);
    this.emit("op-mode", { mode: state.mode, prev, reason });
    this.emit("build-mode", {
      enabled: state.buildEnabled,
      tool: state.tool,
      blockId: state.blockId,
      rot: state.rot,
      mode: state.mode
    });
  }

  /**
   * 20.3B-02：**唯一的操作状态写入口**。
   * 模式与工具在这里强耦合一次写完，UI / 事件监听 / 建造预览 /
   * 拆除计时全部由同一次调用派生，不再各自维护状态。
   * @param {{mode?:string, tool?:string, reason?:string}} next
   */
  _applyOperation({ mode = null, tool = null, reason = "operation" } = {}) {
    if (!this.build.session) return false;
    const targetMode = mode || this.modes.mode;
    const targetTool = tool || this.build.tool;
    this._opSyncing = true;
    try {
      if (targetMode !== this.modes.mode) this.modes.set(targetMode, reason);
      if (this.build.session.setTool(targetTool)) {
        this.build.tool = this.build.session.tool;
      }
      this.build.lastPaintCell = null;
    } finally {
      this._opSyncing = false;
    }
    this._emitOperationState(reason);
    return true;
  }

  /**
   * 离开建造类模式：清除放置框 / 目标描边 / 未完成的拆除进度。
   * （规格第九节第 4 条）
   */
  _exitBuildState(reason) {
    this.build.lastPaintCell = null;
    this.build.ignoreCells.clear();
    if (this.build.preview) {
      this.build.preview.hide();
      if (typeof this.build.preview.reset === "function") this.build.preview.reset();
    }
    this.cancelDemolish(reason === "enter-demolish" ? DEMOLISH_REASONS.MODE_EXIT : DEMOLISH_REASONS.MODE_EXIT);
  }

  /**
   * 清除建造预览（指针离开画布 / 窗口失焦时调用）。
   * 规格第六节：「无合法命中立即隐藏」「退建造立即清除」——
   * 指针移出画布后画布不再收到 pointermove，预览会残留，必须显式清掉。
   */
  clearBuildPreview() {
    if (!this.build) return;
    this.build.lastPaintCell = null;
    if (this.build.preview) {
      this.build.preview.hide();
      if (typeof this.build.preview.reset === "function") this.build.preview.reset();
    }
  }

  // ---------------- 拆除进度 ----------------

  /**
   * 开始一次拆除长按（拆除模式下按住目标方块）。
   * 20.3B-01：成功即**锁定**目标（世界坐标 + 方块类型 + 世界版本），
   * 此后不再因每帧射线重算而重置进度。
   * @param {{x:number,y:number,z:number}} cell
   * @returns {{ok:boolean, reason?:string, code?:string, seconds?:number}}
   */
  beginDemolishHold(cell) {
    if (!this.modes.isDemolish || !this.demolition.tracker) {
      const msg = this.modes && this.modes.isInteract
        ? (TUNING.range.messages.modeBlocked || "当前处于交互模式，先退出再操作")
        : "不在拆除模式";
      this._demolitionFail("mode-blocked", msg, cell);
      return { ok: false, reason: msg, code: "MODE_BLOCKED" };
    }
    if (!cell) {
      this._demolitionFail("no-target", "没有命中方块", cell);
      return { ok: false, reason: "没有命中方块", code: "NO_TARGET" };
    }
    // 20.4B 弱网降级：断线时暂停正式世界修改（拆除同样暂停，进度不推进）
    if (this._worldEditPaused()) {
      const reason = "网络未连接，拆除操作已暂停（未提交）";
      this.emit("toast", { text: reason, kind: "warn" });
      return { ok: false, reason, code: "OFFLINE" };
    }
    const blockId = this.world.get(cell.x, cell.y, cell.z);
    if (!blockId) {
      this._demolitionFail("empty-cell", BUILD_MESSAGES.emptyCell, cell);
      return { ok: false, reason: BUILD_MESSAGES.emptyCell, code: "EMPTY" };
    }
    const check = canRemove(this.world, cell, {
      origin: this.character ? this.character.position : null,
      maxDistance: TUNING.range.remove,
      requireLineOfSight: TUNING.range.requireLineOfSightForRemove
    });
    if (!check.ok) {
      this.build.lastError = { op: "remove", code: check.code || "", reason: check.reason || "", cell: { ...cell } };
      this._demolitionFail(check.code || "remove-failed", check.reason || "无法拆除", cell);
      this.emit("toast", { text: this._buildErrorText(check), kind: "warn" });
      return { ok: false, reason: check.reason, code: check.code };
    }
    const seconds = (this.build.session && typeof this.build.session.demolitionSecondsForCell === "function")
      ? this.build.session.demolitionSecondsForCell(cell)
      : removalSecondsForBlock(blockId);
    const tracker = this.demolition.tracker;
    // 20.3B-01：长按期间目标已锁定。
    //   · 同一格再次按下 → **保持进度不重置**（需求：不得因重新按下而重置进度）
    //   · 换成另一格     → 显式 retarget（先 cancel(target-change) 再 begin），不算「误操作」
    let started = false;
    if (tracker.isActive) {
      const locked = tracker.locked;
      const same = !!(locked && locked.cell &&
        locked.cell.x === cell.x && locked.cell.y === cell.y && locked.cell.z === cell.z);
      if (same) {
        const msg = "正在拆除该方块，请保持按住";
        this._demolitionFail("already-active", msg, cell);
        return { ok: false, reason: msg, code: "ALREADY_ACTIVE" };
      }
      if (typeof tracker.retarget === "function") {
        started = tracker.retarget(cell, blockId, seconds);
      } else {
        tracker.cancel(DEMOLISH_REASONS.TARGET_CHANGE);
        started = tracker.begin(cell, blockId, seconds);
      }
    } else {
      started = tracker.begin(cell, blockId, seconds);
    }
    if (!started) {
      const reason2 = tracker.lastReason;
      const msg = reason2 === DEMOLISH_REASONS.INDESTRUCTIBLE
        ? BUILD_MESSAGES.indestructible
        : (reason2 || "无法开始拆除");
      const code = reason2 === DEMOLISH_REASONS.INDESTRUCTIBLE
        ? "INDESTRUCTIBLE"
        : (reason2 || "BEGIN_FAILED");
      this._demolitionFail(reason2 || "begin-failed", msg, cell);
      this.emit("toast", { text: msg, kind: "warn" });
      return { ok: false, reason: reason2, code };
    }
    // 20.3B-01：锁定目标（世界坐标 + 方块类型 + 世界版本）
    this.demolition.active = true;
    this.demolition.progress = 0;
    this.demolition.target = { ...cell };
    this.demolition.lock = {
      cell: { x: cell.x, y: cell.y, z: cell.z },
      blockId,
      revision: this.build.session ? this.build.session.revision : 0,
      seconds
    };
    this.demolition.lastFailure = null;
    this.demolition.lastRequest = {
      op: "remove", cell: { ...cell }, blockId, seconds,
      ok: true, code: "STARTED", at: Date.now()
    };
    // 服务端权威 —— 拆除会话通常已在 pointerdown 提前建立（prewarm），
    // 这里复用同一会话（provider 去重）；没提前建立时在此建立。
    if (this.provider && this.provider.isAuthoritative()) {
      if (!this.demolition.prewarm
        || this.demolition.prewarm.cellKey !== optimisticCellKey(cell)) {
        this.prewarmDemolition(cell);
      }
      this._startRemoteRemoval({ cell, blockId });
    }
    return { ok: true, seconds };
  }

  /**
   * 20.4A：建立服务端拆除会话。
   * 服务端拒绝（越权 / 超距 / 遮挡 / 目标不对 / 网络异常）→ 取消本地进度，
   * **不假装还在拆**，并显示服务端的中文 message。
   */
  async _startRemoteRemoval({ cell, blockId }) {
    const provider = this.provider;
    let res = null;
    try {
      res = await provider.startRemoval({
        cell, blockId, actorPosition: this._actorPosition()
      });
    } catch {
      res = { ok: false, code: "SERVER", message: "拆除会话建立失败：网络异常" };
    }
    if (!res || res.ok === false) {
      const message = (res && res.message) || "服务端拒绝了这次拆除";
      if (this.demolition.prewarm
        && this.demolition.prewarm.cellKey === optimisticCellKey(cell)) {
        this.demolition.prewarm = null;
      }
      this.cancelDemolish("server-rejected");
      this.demolition.lastRequest = {
        op: "remove", cell: { ...cell }, blockId,
        ok: false, code: (res && res.code) || "SERVER", reason: message, at: Date.now()
      };
      this._demolitionFail((res && res.code) || "server-rejected", message, cell);
      this.emit("toast", { text: message, kind: "warn" });
    }
  }

  /**
   * 20.3B-01：记录一次拆除失败（调试面板 + HUD 文案分流）。
   */
  _demolitionFail(code, reason, cell) {
    this.demolition.lastFailure = {
      code: code || "",
      reason: reason || "",
      cell: cell ? { x: cell.x, y: cell.y, z: cell.z } : null,
      at: Date.now()
    };
  }

  /** 结束拆除长按（抬手 / 取消 / 目标切换）。 */
  endDemolishHold(reason = DEMOLISH_REASONS.RELEASE) {
    if (!this.demolition.tracker) return false;
    const lock = this.demolition.lock;
    const canceled = this.demolition.tracker.cancel(reason);
    if (!this.demolition.tracker.isActive) {
      this.demolition.active = false;
      this.demolition.progress = 0;
      this.demolition.target = null;
      this.demolition.lock = null;
      if (lock && lock.cell && this.demolition.prewarm
        && this.demolition.prewarm.cellKey === optimisticCellKey(lock.cell)) {
        this.demolition.prewarm = null;
      }
      // 服务端权威 —— 抬手 / 取消时同步取消服务端的拆除会话
      if (lock && lock.cell && this.provider && this.provider.isAuthoritative()
        && typeof this.provider.cancelRemoval === "function") {
        try {
          const p = this.provider.cancelRemoval({ cell: lock.cell });
          if (p && typeof p.catch === "function") p.catch(() => {});
        } catch { /* 取消失败不影响本地收尾 */ }
      }
    }
    return canceled;
  }

  /** 取消当前拆除（引擎内部统一入口）。 */
  cancelDemolish(reason = DEMOLISH_REASONS.MODE_EXIT) {
    return this.endDemolishHold(reason);
  }

  _onDemolitionProgress(progress, cell) {
    this.demolition.progress = progress;
    const target = cell || this.demolition.target;
    if (this.build.preview && typeof this.build.preview.showDemolition === "function") {
      this.build.preview.showDemolition(target, progress);
    }
    this.emit("demolition", {
      active: this.demolition.tracker ? this.demolition.tracker.isActive : false,
      progress,
      target
    });
  }

  /**
   * 20.3B-01：拆除被取消 → 给出明确反馈（区分「玩家主动」与「规则拒绝」）。
   * 玩家主动（松手 / 转镜头 / 双指缩放 / 打开面板 / 退出模式）不打扰；
   * 规则拒绝（超距 / 遮挡 / 目标被改 / 模式不对 / 世界同步）必须提示。
   */
  _onDemolitionCancel(reason, cell) {
    this.demolition.active = false;
    this.demolition.progress = 0;
    this.demolition.target = null;
    this.demolition.lock = null;
    this.demolition.reason = reason;
    if (this.build.preview && typeof this.build.preview.showDemolition === "function") {
      // 20.3B：取消/完成时整体复位（showDemolition(cell,0) 会留下空环）
      this.build.preview.reset();
    }
    const M = TUNING.range.messages || {};
    const FEEDBACK = {
      "out-of-range": M.removeTooFar || "距离太远，走近一点再拆除",
      "lost-sight": M.occluded || "目标被挡住了",
      "target-modified": M.targetModified || "目标已被改动，请重新选择",
      "mode-blocked": M.modeBlocked || "当前处于交互模式，先退出再操作",
      "version-change": M.syncing || "世界状态正在同步，请稍后重试",
      "indestructible": BUILD_MESSAGES.indestructible
    };
    const text = FEEDBACK[reason];
    if (text) {
      this._demolitionFail(reason, text, cell);
      this.emit("toast", { text, kind: "warn" });
    }
    this.emit("demolition", { active: false, progress: 0, target: null, reason });
  }

  _onDemolitionComplete(cell, blockId) {
    this.demolition.active = false;
    this.demolition.progress = 0;
    this.demolition.target = null;
    this.demolition.reason = DEMOLISH_REASONS.COMPLETED;
    this.demolition.lock = null;
    if (this.build.preview && typeof this.build.preview.showDemolition === "function") {
      this.build.preview.reset();
    }
    // 服务端权威 —— 进度满瞬间乐观拆除，completeRemoval 异步对账；
    // 提前建立的会话在此被 complete 消费（不取消）。
    if (this.provider && this.provider.isAuthoritative()) {
      if (this.demolition.prewarm
        && this.demolition.prewarm.cellKey === optimisticCellKey(cell)) {
        this.demolition.prewarm = null;
      }
      this._completeRemoteRemoval({ cell, blockId });
      return;
    }
    // 真正拆除走会话（统一校验 + 撤销栈 + 增量重建）
    // 20.3B-01：长按已通过 canRemove 且期间持续校验目标未变，
    // 因此这里用 removeLocked（跳过距离/视线复算），避免
    // 「进度满 100% 却因为二次视线判定失败而拆不掉」。
    const session = this.build.session;
    let res = { ok: false, reason: "建造会话未就绪" };
    if (session) {
      if (typeof session.removeLocked === "function") {
        res = session.removeLocked({ cell, expectedBlockId: blockId });
      } else {
        res = session.remove({ cell });
      }
    }
    this.demolition.lastRequest = {
      op: "remove",
      cell: { x: cell.x, y: cell.y, z: cell.z },
      blockId,
      ok: !!res.ok,
      code: res.code || (res.ok ? "OK" : "FAILED"),
      reason: res.reason || "",
      at: Date.now()
    };
    if (!res.ok) {
      this._demolitionFail(res.code || "remove-failed", res.reason || "无法拆除", cell);
      this.emit("toast", { text: this._buildErrorText(res), kind: "warn" });
      return;
    }
    this.build.lastError = null;
    this.demolition.lastFailure = null;
    this.build.ignoreCells.delete(`${cell.x},${cell.y},${cell.z}`);
    // 碎屑 / 音效 / 触觉
    if (this.demolition.effects && typeof this.demolition.effects.burst === "function") {
      this.demolition.effects.burst(cell, blockId);
    }
  }

  /**
   * 服务端权威下的乐观拆除完成：进度满瞬间本地拆除+碎屑，
   * completeRemoval 异步对账；被拒按 affected 级联清单整串恢复+toast。
   * 拆除进度耗时不变（tuning 与服务端 demolitionSecondsForId 均未动）。
   */
  _completeRemoteRemoval({ cell, blockId }) {
    const session = this.build.session;
    const provider = this.provider;
    const prepared = session.prepareRemove({ cell, revalidate: false, expectedBlockId: blockId });
    if (!prepared.ok) {
      this._demolitionFail(prepared.code || "remove-failed", prepared.reason || "无法拆除", cell);
      this.demolition.lastRequest = {
        op: "remove", cell: { ...cell }, blockId,
        ok: false, code: prepared.code || "FAILED", reason: prepared.reason || "", at: Date.now()
      };
      this.emit("toast", { text: this._buildErrorText(prepared), kind: "warn" });
      return prepared;
    }
    const operationId = prepared.command.opId;
    provider.registerOptimistic(operationId);
    const applied = session.applyOptimistic(prepared.command, { skipReach: true });
    if (!applied.ok) {
      provider.rejectOptimistic(operationId);
      this._demolitionFail(applied.code || "remove-failed", applied.reason || "无法拆除", cell);
      this.emit("toast", { text: this._buildErrorText(applied), kind: "warn" });
      return applied;
    }
    this.build.lastError = null;
    this.demolition.lastFailure = null;
    this.build.ignoreCells.delete(`${cell.x},${cell.y},${cell.z}`);
    this.demolition.lastRequest = {
      op: "remove", cell: { ...cell }, blockId,
      ok: true, code: "OPTIMISTIC", reason: "", at: Date.now()
    };
    // 进度满瞬间碎屑/音效/触觉（不等确认）
    if (this.demolition.effects) this.demolition.effects.feedback(cell, blockId);
    const op = {
      operationId, cellKey: optimisticCellKey(cell), kind: "remove",
      cell: { ...cell }, blockId, command: prepared.command,
      affected: prepared.affected, enqueuedAt: performance.now()
    };
    const outcome = this._optimisticCoordinator().enqueue(op);
    return {
      ok: true, pending: true, optimistic: true,
      cell: { ...cell }, operationId, outcome,
      cells: applied.cells, chunks: applied.chunks
    };
  }

  /**
   * 20.3B-01：拆除调试信息（仅开发调试面板使用；生产默认不显示）。
   */
  demolitionDebug() {
    const lock = this.demolition.lock;
    const origin = this.character ? this.character.position : null;
    const target = lock ? lock.cell : (this.demolition.tracker ? this.demolition.tracker.target : null);
    const cell = target ? target.cell : null;
    const current = cell ? this.world.get(cell.x, cell.y, cell.z) : 0;
    const def = cell ? blockDef(current) : null;
    const distance = (origin && cell)
      ? Math.round(distanceToCell(origin, cell, TUNING.range.verticalWeight) * 1000) / 1000
      : null;
    return {
      opMode: this.modes ? this.modes.mode : null,
      viewMode: this.viewMode,
      active: !!(this.demolition.tracker && this.demolition.tracker.isActive),
      progress: this.demolition.tracker ? this.demolition.tracker.progress : 0,
      elapsed: this.demolition.tracker ? this.demolition.tracker.elapsed : 0,
      required: lock ? lock.seconds : null,
      lock: lock ? { ...lock, cell: { ...lock.cell } } : null,
      cell: cell ? { ...cell } : null,
      blockId: cell ? current : null,
      blockName: def ? (def.name || def.id) : null,
      protected: cell ? isIndestructibleBlock(current) : false,
      distance,
      allowedDistance: TUNING.range.remove,
      inReach: distance === null ? null : distance <= TUNING.range.remove,
      lastHit: this.demolition.lastHit ? { ...this.demolition.lastHit } : null,
      lastRequest: this.demolition.lastRequest ? { ...this.demolition.lastRequest } : null,
      lastFailure: this.demolition.lastFailure ? { ...this.demolition.lastFailure } : null,
      lastReason: this.demolition.reason || null
    };
  }

  // ---------------- 视角 ----------------

  /** 设置视角（first / third）。 */
  setViewMode(mode, options = {}) {
    if (!this.cameraController || typeof this.cameraController.setViewMode !== "function") return false;
    const ok = this.cameraController.setViewMode(mode, options);
    if (!ok) return false;
    this.viewMode = this.cameraController.viewMode;
    this.emit("view-mode", { viewMode: this.viewMode });
    return true;
  }

  /** 切换视角。 */
  toggleViewMode() {
    if (!this.cameraController || typeof this.cameraController.toggleViewMode !== "function") return this.viewMode;
    this.cameraController.toggleViewMode();
    this.viewMode = this.cameraController.viewMode;
    this.emit("view-mode", { viewMode: this.viewMode });
    return this.viewMode;
  }

  /** 退出所有操作模式回到 NORMAL（清建造预览 / 描边 / 未完成的拆除）。 */
  exitToNormal(reason = "api") {
    if (!this.modes) return false;
    return this.modes.exitToNormal(reason);
  }

  /** 读取当前操作模式（normal / build / demolish / interact / ui-modal）。 */
  get operationMode() {
    return this.modes ? this.modes.mode : null;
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
    if (enabled) {
      this._applyOperation({
        mode: OPERATION_MODE.BUILD, tool: BUILD_TOOL.PLACE, reason: "set-build-mode"
      });
    } else {
      this._applyOperation({
        mode: OPERATION_MODE.NORMAL, tool: BUILD_TOOL.PLACE, reason: "set-build-mode"
      });
    }
    return this.modes.isBuilding;
  }

  /**
   * 建造按钮的三态语义（20.3B-02）：
   *   建造模式 → 退出建造，回到探索
   *   拆除模式 → 切回放置模式（不是退出建造）
   *   其它     → 进入建造（放置工具）
   */
  toggleBuildMode() {
    if (this.modes.isBuild) return this.setBuildMode(false);
    return this.setBuildMode(true);
  }

  /**
   * 切换建造工具（放置 / 拆除 / 转向）。
   * 20.3B-02：工具与模式强耦合 —— 拆除工具 ⇔ 拆除模式，放置/转向 ⇔ 建造模式。
   */
  setBuildTool(tool) {
    if (!this.build.session) return false;
    if (!Object.values(BUILD_TOOL).includes(tool)) return false;
    if (tool === BUILD_TOOL.REMOVE) {
      return this._applyOperation({
        mode: OPERATION_MODE.DEMOLISH, tool: BUILD_TOOL.REMOVE, reason: "set-build-tool"
      });
    }
    return this._applyOperation({
      mode: OPERATION_MODE.BUILD, tool, reason: "set-build-tool"
    });
  }

  /** 选择建造方块。 */
  setBuildBlock(blockId) {
    if (!this.build.session || !this.build.session.setBlock(blockId)) return false;
    this.build.blockId = this.build.session.blockId;
    this._emitOperationState("set-build-block");
    return true;
  }

  /** 旋转当前朝向（0..3）。 */
  rotateBuild() {
    if (!this.build.session) return 0;
    this.build.rot = this.build.session.rotate(1);
    this._emitOperationState("rotate-build");
    return this.build.rot;
  }

  /** 撤销上一次建造。 */
  undoBuild() {
    if (!this.build.session) return { ok: false, reason: "建造会话未就绪" };
    if (this.provider && this.provider.isAuthoritative()) {
      // 20.4A：撤销会**直接改本地世界**，绕过服务端权威确认 —— 正式世界里不做。
      const res = { ok: false, reason: "正式世界暂不支持撤销（服务端权威模式）", code: "OPERATION_NOT_IMPLEMENTED" };
      this.emit("toast", { text: res.reason, kind: "warn" });
      return res;
    }
    const result = this.build.session.undo();
    if (result.ok) this.emit("toast", { text: "已撤销", kind: "info" });
    return result;
  }

  /** 重做上一次被撤销的建造。 */
  redoBuild() {
    if (!this.build.session) return { ok: false, reason: "建造会话未就绪" };
    if (this.provider && this.provider.isAuthoritative()) {
      const res = { ok: false, reason: "正式世界暂不支持重做（服务端权威模式）", code: "OPERATION_NOT_IMPLEMENTED" };
      this.emit("toast", { text: res.reason, kind: "warn" });
      return res;
    }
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
      mode: this.modes ? this.modes.mode : null,
      blockId: this.build.blockId,
      rot: this.build.rot,
      revision: s ? s.revision : 0,
      undoDepth: s ? s.undoStack.length : 0,
      redoDepth: s ? s.redoStack.length : 0,
      chunkRebuilds: this.build.chunkRebuilds || 0,
      lastChunkRebuilds: this.build.lastChunkRebuilds || 0,
      previewVisible: !!(this.build.preview
        && (this.build.preview.visible
          ?? (this.build.preview.group ? this.build.preview.group.visible : false))),
      lastError: this.build.lastError || null,
      // 增量 mesher 移植：最近一次脏区块刷新统计（mode/affectedCells）
      lastMeshRefresh: this.renderer ? this.renderer.lastRefreshStats : null,
      optimisticPending: s ? s.optimisticCount : 0,
      optimisticStats: this.build.optimistic ? { ...this.build.optimistic.stats } : null,
      removalStats: this.provider && this.provider.removalStats
        ? this.provider.removalStats : null,
      stats: s ? { ...s.stats } : null
    };
  }

  /**
   * 更新建造预览（鼠标/手指移动时调用）：半透明幽灵方块 +
   * 绿/红合法性提示 + 命中面高亮。
   */
  updateBuildPreview(ndc) {
    if (!this.build.enabled || !this.build.preview) return null;
    if (!this.modes.acceptsBuildInput()) { this.build.preview.hide(); return null; }
    // 20.3B：拆除进行中不动放置预览（否则 show() 会清掉进度环导致闪烁）
    if (this.demolition.tracker && this.demolition.tracker.isActive) return null;
    const tool = this.build.tool;
    // 20.3B-02：拾取用途（purpose）由规则层判定 —— REMOVE 用途下
    // 水面永远不作为命中面（显式传 hitLiquid 也绕不过），避免三处
    // 调用各写一份口径导致「偶发拆不掉」。
    const hit = pickBuildTarget(this.world, this.camera, ndc, {
      ignore: this.build.ignoreCells,
      tool
    });
    this.demolition.lastHit = hit ? {
      cell: { x: hit.block.x, y: hit.block.y, z: hit.block.z },
      blockId: hit.block.id,
      name: hit.block.def ? (hit.block.def.name || hit.block.def.id) : null,
      face: { ...hit.face },
      distance: Math.round(hit.distance * 1000) / 1000
    } : null;
    if (!hit) { this.build.preview.hide(); return null; }
    let cell = null;
    let check = null;
    const origin = this.character ? this.character.position : null;
    if (tool === BUILD_TOOL.REMOVE || tool === BUILD_TOOL.ROTATE) {
      cell = { x: hit.block.x, y: hit.block.y, z: hit.block.z };
      check = tool === BUILD_TOOL.REMOVE
        ? canRemove(this.world, cell, {
          origin,
          maxDistance: TUNING.range.remove,
          requireLineOfSight: TUNING.range.requireLineOfSightForRemove
        })
        : { ok: this.world.get(cell.x, cell.y, cell.z) !== 0, reason: "该格没有方块" };
    } else {
      cell = targetCellFromHit(hit);
      if (!cell) { this.build.preview.hide(); return null; }
      check = canPlace(this.world, cell, this.build.blockId, {
        actors: this._buildActors(),
        origin,
        maxDistance: TUNING.range.place,
        requireLineOfSight: TUNING.range.requireLineOfSightForPlace
      });
    }
    this.build.preview.show(cell, !!check.ok, this.build.rot);
    this.build.preview.setFace(hit.face, hit.block);
    return { cell, valid: !!check.ok, reason: check.reason || null, code: check.code || null, tool, hit };
  }

  /** 探测建造命中（不含副作用，供输入层判断「涂抹」还是「转镜头」）。 */
  probeBuildHit(ndc) {
    if (!this.build.enabled) return null;
    const hit = pickBuildTarget(this.world, this.camera, ndc, {
      ignore: this.build.ignoreCells,
      tool: this.build.tool
    });
    this.demolition.lastHit = hit ? {
      cell: { x: hit.block.x, y: hit.block.y, z: hit.block.z },
      blockId: hit.block.id,
      name: hit.block.def ? (hit.block.def.name || hit.block.def.id) : null,
      face: { ...hit.face },
      distance: Math.round(hit.distance * 1000) / 1000
    } : null;
    return hit;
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
    if (!this.modes.acceptsBuildInput()) {
      return { ok: false, reason: "当前状态不接受建造输入", code: "MODE_BLOCKED" };
    }
    // 20.4B 弱网降级：服务端权威模式下断线 → 暂停正式世界修改，
    // 未提交的意图**如实标注**（不伪装成已保存）。
    if (this._worldEditPaused()) {
      const reason = "网络未连接，建造操作已暂停（未提交）";
      this.emit("toast", { text: reason, kind: "warn" });
      return { ok: false, reason, code: "OFFLINE" };
    }
    const hit = pickBuildTarget(this.world, this.camera, ndc, {
      ignore: this.build.ignoreCells,
      // 20.3B-01 / 20.3B-02：拆除取样由规则层强制「水不作为命中面」
      //（工具 → 用途映射在 rules.mjs，三处调用共用同一口径）。
      tool: this.build.tool
    });
    if (!hit) return { ok: false, reason: "没有命中世界" };
    const session = this.build.session;
    const tool = this.build.tool;

    if (tool === BUILD_TOOL.REMOVE) {
      // 20.3B：拆除必须长按走进度，单击不拆（规格第六节）
      const cell = { x: hit.block.x, y: hit.block.y, z: hit.block.z };
      const res = this.beginDemolishHold(cell);
      if (!res.ok && res.reason !== "已在拆除该方块") {
        this.emit("toast", { text: this._buildErrorText(res), kind: "warn" });
      }
      return res;
    }

    if (tool === BUILD_TOOL.ROTATE) {
      const cell = { x: hit.block.x, y: hit.block.y, z: hit.block.z };
      if (this.provider && this.provider.isAuthoritative()) {
        // 20.4A：服务端权威模式下没有「旋转」接口（build API 只收 place/remove/
        // interact），本地直接写会绕过权威确认 —— 明确拒绝并给出原因，不假装成功。
        const res = {
          ok: false,
          reason: "正式世界暂不支持旋转方块（服务端权威模式）",
          code: "OPERATION_NOT_IMPLEMENTED",
        };
        this.emit("toast", { text: res.reason, kind: "warn" });
        return res;
      }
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
    if (this.provider && this.provider.isAuthoritative()) {
      // 乐观放置：本地即时落地，异步提交对账（拒绝回滚+明示）。
      return this._submitPlace({ cell, face: hit.face, blockId: this.build.blockId, ndc, continuous });
    }
    const res = session.place({
      cell, face: hit.face, blockId: this.build.blockId
    });
    if (res.ok) {
      this.build.lastError = null;
      if (this.demolition.effects) this.demolition.effects.placeBurst(cell, this.build.blockId);
      this.releaseBuildPreview();
      // 本次手势内忽略刚放下的方块：拖动时继续贴着原表面铺，
      // 不会变成「越叠越高的塔」。
      // 注意：只有「连续涂抹」才需要忽略；单次点按后如果还留着忽略格，
      // 下一次射线会穿过刚放下的方块（叠层/屋顶/立柱全部点不上去）。
      if (continuous) this.build.ignoreCells.add(`${cell.x},${cell.y},${cell.z}`);
      // 20.3B：放置成功后立刻重算目标（规格第七节）
      this.updateBuildPreview(ndc);
    } else {
      this.build.lastError = { op: "place", code: res.code || "", reason: res.reason || "", cell: { ...cell } };
      this.emit("toast", { text: this._buildErrorText(res), kind: "warn" });
    }
    return res;
  }


  // ==========================================================
  // 乐观建造（服务端权威）：本地即时落地 + 异步对账
  //   点按 → session.applyOptimistic 立即上屏（增量网格重建）
  //        → 协调器同格串行/异格并行提交（预测版本链）
  //        → 确认只对账；拒绝条件回滚 + 闪红 + 人话 toast。
  // 服务端仍是最终裁决者；游客模式不走本路径。
  // ==========================================================

  _optimisticCoordinator() {
    if (this.build.optimistic) return this.build.optimistic;
    const provider = this.provider;
    const coordinator = new OptimisticCoordinator({
      confirmedVersion: (cellKey) => {
        const [x, y, z] = cellKey.split(",").map(Number);
        return provider.confirmedTargetVersion({ x, y, z });
      },
      submit: (op) => this._submitOptimisticOp(op),
      onConfirm: (op, res) => this._onOptimisticConfirm(op, res),
      onReject: (op, res, laterOps) => this._onOptimisticReject(op, res, laterOps)
    });
    this.build.optimistic = coordinator;
    return coordinator;
  }

  /** 协调器提交回调：按 kind 走 build / demolition-complete 端点。 */
  async _submitOptimisticOp(op) {
    const provider = this.provider;
    this.pendingOps.add(op.operationId);
    try {
      let res = null;
      if (op.kind === "remove") {
        res = await provider.completeRemoval({
          cell: op.cell, blockId: op.blockId,
          actorPosition: this._actorPosition(),
          operationId: op.operationId,
          expectedTargetVersion: op.expectedTargetVersion
        });
      } else {
        const transport = provider.toTransportCommand(op.command, {
          actorPosition: this._actorPosition(),
          expectedTargetVersion: op.expectedTargetVersion
        });
        if (!transport) {
          return { ok: false, code: "OPERATION_NOT_IMPLEMENTED", message: "服务端命令构造失败" };
        }
        res = await provider.submit([transport]);
      }
      // HTTP 响应异常但自有回声已到 = 服务端其实已接受 → 按确认处理，
      // 绝不把已落库的操作回滚掉。
      if ((!res || res.ok === false) && provider.wasEchoConfirmed(op.operationId)) {
        return { ok: true, echoConfirmed: true, worldRevision: provider.worldRevision };
      }
      return res || { ok: false, code: "SERVER", message: "服务端无响应" };
    } catch {
      if (provider.wasEchoConfirmed(op.operationId)) {
        return { ok: true, echoConfirmed: true, worldRevision: provider.worldRevision };
      }
      return { ok: false, code: "SERVER", message: "提交失败：网络异常" };
    } finally {
      this.pendingOps.delete(op.operationId);
    }
  }

  _onOptimisticConfirm(op, res) {
    const session = this.build.session;
    const provider = this.provider;
    if (session) session.confirmOptimistic(op.operationId);
    if (provider) provider.confirmOptimistic(op.operationId);
    this.build.lastError = null;
    if (op.kind === "remove") {
      this.demolition.lastFailure = null;
      this.demolition.lastRequest = {
        op: "remove", cell: { ...op.cell }, blockId: op.blockId,
        ok: true, code: "OK", reason: "", at: Date.now()
      };
    }
    // 对账校验：无同格后续待确认时，该格应等于乐观结果。
    // 不等说明期间被整包重拉/对方增量覆盖 → 全量校正，不留静默不一致。
    const coordinator = this.build.optimistic;
    const laterPending = coordinator ? coordinator.pendingForCell(op.cellKey) : 0;
    if (laterPending === 0 && this.world) {
      const expected = op.kind === "remove" ? 0 : op.blockId;
      const current = this.world.get(op.cell.x, op.cell.y, op.cell.z);
      if (current !== expected) {
        this.emit("toast", { text: "世界状态与服务端不一致，正在重新同步", kind: "warn" });
        this._resyncWorld("optimistic-confirm-mismatch");
        return;
      }
    }
    if (op.ndc) this.updateBuildPreview(op.ndc);
  }

  /**
   * 拒绝回滚：逆序回滚同格后续待确认 + 本操作，再尝试 rebase
   * 后续操作（重新校验+重新乐观落地，仍成立才重新排队提交）。
   * @returns {{rebase: object[]}}
   */
  _onOptimisticReject(op, res, laterOps) {
    const session = this.build.session;
    const provider = this.provider;
    // 1) 逆序回滚后续操作（条件恢复：不覆盖对方真值）
    for (let i = laterOps.length - 1; i >= 0; i -= 1) {
      if (session) session.rollbackOptimistic(laterOps[i].operationId);
    }
    // 2) 回滚被拒操作本身
    const rolled = session ? session.rollbackOptimistic(op.operationId) : null;
    if (provider) provider.rejectOptimistic(op.operationId);
    this.build.ignoreCells.delete(op.cellKey);
    // 3) rebase 后续操作：按原顺序重新准备+落地
    const rebase = [];
    let dropped = 0;
    for (const later of laterOps) {
      const prepared = later.kind === "remove"
        ? session.prepareRemove({
          cell: later.cell, opId: later.operationId,
          revalidate: false, expectedBlockId: later.blockId
        })
        : session.preparePlace({
          cell: later.cell, face: later.face, blockId: later.blockId,
          opId: later.operationId
        });
      const applied = prepared.ok
        ? session.applyOptimistic(prepared.command, { skipReach: later.kind === "remove" })
        : prepared;
      if (applied.ok) {
        later.command = prepared.command;
        rebase.push(later);
      } else {
        dropped += 1;
        if (provider) provider.rejectOptimistic(later.operationId);
        this.build.ignoreCells.delete(later.cellKey);
        if (later.kind === "remove" && provider) {
          // 失效的拆除：清理其服务端会话（靠 cancel 端点/过期）
          Promise.resolve(provider.cancelRemoval({ cell: later.cell })).catch(() => {});
        }
      }
    }
    // 4) 可见反馈：闪红 + 音效/震动 + 人话原因（禁止静默消失）
    if (this.demolition.effects) {
      this.demolition.effects.rejectFlash(op.cell, op.blockId);
    }
    if (this.build.preview && typeof this.build.preview.flashReject === "function") {
      this.build.preview.flashReject(op.cell, this.build.rot);
      clearTimeout(this.build.rejectFlashTimer);
      this.build.rejectFlashTimer = setTimeout(() => {
        if (this.build.preview) this.build.preview.hide();
      }, 1600);
    }
    const message = this._optimisticRejectText(op, res, dropped);
    this.build.lastError = {
      op: op.kind, code: (res && res.code) || "SERVER",
      reason: message, cell: { ...op.cell }
    };
    if (op.kind === "remove") {
      this.demolition.lastRequest = {
        op: "remove", cell: { ...op.cell }, blockId: op.blockId,
        ok: false, code: (res && res.code) || "SERVER", reason: message, at: Date.now()
      };
      this._demolitionFail((res && res.code) || "remove-failed", message, op.cell);
    }
    this.emit("toast", { text: message, kind: "warn", ms: 4000 });
    return { rebase, rolled };
  }

  /** 乐观被拒的人话原因。 */
  _optimisticRejectText(op, res, dropped = 0) {
    const code = (res && res.code) || "";
    const verb = op.kind === "remove" ? "拆除" : "放置";
    let text;
    if (code === "TARGET_CONFLICT" || code === "CONFLICT" || code === "OCCUPIED") {
      text = `对方刚改了这里，这次${verb}已撤销`;
    } else if (code === "OUT_OF_REACH") {
      text = `超出建造范围，这次${verb}已撤销`;
    } else if (code === "RATE_LIMITED") {
      text = `操作太频繁（服务端限流），这次${verb}已撤销，稍等再试`;
    } else if (code === "NO_SUPPORT") {
      text = `缺少支撑，这次${verb}已撤销`;
    } else if (code === "WORLD_STORE_UNAVAILABLE" || code === "SERVER") {
      text = `网络异常，这次${verb}没有保存，已撤销`;
    } else if (code === "EMPTY_CELL") {
      text = `目标格已经空了，这次${verb}已撤销`;
    } else {
      text = `${(res && res.message) || "服务端拒绝了这次操作"}，这次${verb}已撤销`;
    }
    if (dropped > 0) text += `（连带的 ${dropped} 次操作一并撤销）`;
    return text;
  }

  /**
   * 按下即反馈（放置模式 pointerdown）：幽灵转实感 + 轻音效/震动。
   * 真正提交仍在 pointerup 点按判定后；拖动升级转镜头时
   * releaseBuildPreview 复位，不误放。
   */
  pressBuildPreview(ndc) {
    if (!this.build.enabled || !this.build.preview) return null;
    const res = this.updateBuildPreview(ndc);
    if (res && res.cell && res.valid) {
      this.build.pressCell = { ...res.cell };
      if (typeof this.build.preview.setPressed === "function") {
        this.build.preview.setPressed(true);
      }
      if (this.demolition.effects) {
        this.demolition.effects.playSound("tick");
        this.demolition.effects.vibrate(8);
      }
    }
    return res;
  }

  /** 松手/拖动升级/取消：复位按下实感。 */
  releaseBuildPreview() {
    this.build.pressCell = null;
    if (this.build.preview && typeof this.build.preview.setPressed === "function") {
      this.build.preview.setPressed(false);
    }
  }

  /**
   * 拆除会话提前建立（拆除模式 pointerdown 发出，与长按阈值+
   * 进度并行）：服务端时钟从按下起算，进度满时 complete 不再
   * REMOVAL_NOT_READY。误触点按靠 cancelPrewarmedDemolition 清理。
   */
  prewarmDemolition(cell) {
    if (!cell || !this.provider || !this.provider.isAuthoritative()) return null;
    const cellKey = optimisticCellKey(cell);
    const cur = this.demolition.prewarm;
    if (cur && cur.cellKey === cellKey) return cur.promise;
    if (cur) this.cancelPrewarmedDemolition("retarget");
    const blockId = this.world ? this.world.get(cell.x, cell.y, cell.z) : 0;
    const promise = Promise.resolve(this.provider.startRemoval({
      cell: { ...cell }, blockId, actorPosition: this._actorPosition()
    })).catch(() => ({ ok: false, code: "SERVER", message: "拆除会话建立失败：网络异常" }));
    this.demolition.prewarm = { cellKey, cell: { ...cell }, promise };
    return promise;
  }

  /** 取消提前建立的拆除会话（点按误触/拖动升级/模式切换）。 */
  cancelPrewarmedDemolition(reason = "tap-cancel") {
    const cur = this.demolition.prewarm;
    if (!cur) return false;
    // 长按已锁定同一格时会话归拆除流程所有，不在这里取消
    const lock = this.demolition.lock;
    if (lock && lock.cell && optimisticCellKey(lock.cell) === cur.cellKey
      && this.demolition.tracker && this.demolition.tracker.isActive) {
      return false;
    }
    this.demolition.prewarm = null;
    if (this.provider && typeof this.provider.cancelRemoval === "function") {
      Promise.resolve(this.provider.cancelRemoval({ cell: cur.cell })).catch(() => {});
    }
    return true;
  }

  /**
   * 服务端权威下的乐观放置：点按瞬间本地落地+反馈，异步提交对账。
   * 返回 {ok:true, pending:true, optimistic:true, outcome}（outcome 为
   * 最终确认/拒绝的 Promise）；本地校验不过则同步返回失败。
   */
  _submitPlace({ cell, face, blockId, ndc, continuous }) {
    const session = this.build.session;
    const provider = this.provider;
    const prepared = session.preparePlace({ cell, face, blockId });
    if (!prepared.ok) {
      this.build.lastError = {
        op: "place", code: prepared.code || "", reason: prepared.reason || "", cell: { ...cell }
      };
      this.emit("toast", { text: this._buildErrorText(prepared), kind: "warn" });
      return prepared;
    }
    const operationId = prepared.command.opId;
    // 自有回声预登记必须在提交前（delta 可能先于 HTTP 响应到达）
    provider.registerOptimistic(operationId);
    const applied = session.applyOptimistic(prepared.command);
    if (!applied.ok) {
      provider.rejectOptimistic(operationId);
      this.build.lastError = {
        op: "place", code: applied.code || "", reason: applied.reason || "", cell: { ...cell }
      };
      this.emit("toast", { text: this._buildErrorText(applied), kind: "warn" });
      return applied;
    }
    this.build.lastError = null;
    if (continuous) this.build.ignoreCells.add(`${cell.x},${cell.y},${cell.z}`);
    // 即时反馈：放置 burst + 音效 + 轻震动（不等确认）
    if (this.demolition.effects) this.demolition.effects.placeBurst(cell, blockId);
    this.releaseBuildPreview();
    this.updateBuildPreview(ndc);
    const op = {
      operationId, cellKey: optimisticCellKey(cell), kind: "place",
      cell: { ...cell }, face, blockId, command: prepared.command,
      ndc, continuous: !!continuous, enqueuedAt: performance.now()
    };
    const outcome = this._optimisticCoordinator().enqueue(op);
    return {
      ok: true, pending: true, optimistic: true,
      cell: { ...cell }, operationId, outcome,
      cells: applied.cells, chunks: applied.chunks
    };
  }

  /** 建造失败的统一文案（按 code 分流，规格第四节「超出范围时显示明确反馈」）。 */
  _buildErrorText(res) {
    if (!res) return "操作失败";
    const code = res.code || "";
    const M = TUNING.range.messages || {};
    if (code === "OUT_OF_REACH") {
      return this.build.tool === BUILD_TOOL.REMOVE ? (M.removeTooFar || "距离太远，无法拆除")
        : (M.placeTooFar || "距离太远，无法放置");
    }
    if (code === "OCCLUDED") return M.occluded || "目标被遮挡";
    if (code === "INDESTRUCTIBLE") return BUILD_MESSAGES.indestructible;
    if (code === "PROTECTED") return BUILD_MESSAGES.protectedCell;
    if (code === "NO_SUPPORT") return BUILD_MESSAGES.noSupport;
    if (code === "ACTOR_OCCUPIED") return BUILD_MESSAGES.actorOccupied;
    if (code === "OCCUPIED") return BUILD_MESSAGES.occupied;
    if (code === "OUT_OF_BOUNDS") return BUILD_MESSAGES.outOfBounds;
    if (code === "BLOCK_NOT_BUILDABLE") return BUILD_MESSAGES.blockNotBuildable;
    if (code === "EMPTY_CELL") return BUILD_MESSAGES.emptyCell;
    if (code === "LIQUID") return BUILD_MESSAGES.liquid;
    if (code === "NOT_SOLID") return BUILD_MESSAGES.notSolid;
    return res.reason || "操作失败";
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

  /**
   * 20.3B 虚空保护：角色异常跌出地图（y < killPlaneY）时，
   * 恢复到最近的合法站立点，找不到则回出生点（不清存档）。
   */
  _guardVoidFall(c) {
    if (!c || !c.body || !this.world) return;
    const killPlane = TUNING.voidGuard.killPlaneY;
    if (c.position.y >= killPlane) return;
    const spawn = this.world.spawnPoint || this.spawnCol || SPAWN;
    const v = resolveVoidFall(this.world, c.body, {
      killPlaneY: killPlane,
      searchUpTo: TUNING.voidGuard.searchUpTo,
      fallbackToSpawn: TUNING.voidGuard.fallbackToSpawn,
      spawnPoint: spawn
    });
    if (!v || !v.position) {
      this.emit("toast", { text: "角色掉出了世界，暂时无法安全送回", kind: "warn" });
      return;
    }
    c.teleport(v.position.x, v.position.y, v.position.z);
    this.emit("toast", {
      text: v.action === "respawn" ? "角色掉出了世界，已回到出生点" : "角色掉出了世界，已被安全送回",
      kind: "warn"
    });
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
      // 跳跃是一次性脉冲：男孩与女孩共用同一份输入（规格第十节「男女表现一致」）
      const jumpPressed = !!this.input.jump;
      if (moveX !== 0 || moveZ !== 0) {
        const theta = this.cameraController.headingYaw;
        const sin = Math.sin(theta), cos = Math.cos(theta);
        // 屏幕上推（moveZ<0）= 镜头前方；右推（moveX>0）= 镜头右方
        const fwd = -moveZ, rgt = moveX;
        const wx = sin * fwd + (-cos) * rgt;
        const wz = cos * fwd + sin * rgt;
        c.setIntent({ x: wx, z: wz, run: this.input.run, jump: jumpPressed });
      } else {
        c.setIntent({ x: 0, z: 0, run: false, jump: jumpPressed });
      }
      this.input.jump = false;
      const sub = Math.min(4, Math.max(1, Math.ceil(dt / (1 / 45))));
      for (let i = 0; i < sub; i += 1) c.update(dt / sub);
      // 本地实体同子步推进（女孩待机/物理 settle；猫咪行为）
      if (this.girl) {
        // 女孩不走动，但共享跳跃输入 → 与男孩同一条跳跃/动画通路
        if (typeof this.girl.setIntent === "function") {
          this.girl.setIntent({ x: 0, z: 0, run: false, jump: jumpPressed });
        }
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
    // 20.4B：远端玩家插值 + 本地状态上传（游客模式无会话 → 直接返回）
    this._updateMultiplayer(dt);
    // 20.3B：会话绑定角色位置（距离 / 遮挡判定的权威来源）
    if (this.build && this.build.session && typeof this.build.session.setActorOrigin === "function") {
      this.build.session.setActorOrigin(c.position);
    }
    // 20.3B：拆除进度推进（长按 → 进度 → 完成拆除）
    if (this.demolition.tracker && this.demolition.tracker.isActive) {
      this.demolition.tracker.tick(dt);
    }
    if (this.demolition.effects && typeof this.demolition.effects.update === "function") {
      this.demolition.effects.update(dt);
    }
    // 20.3B：虚空保护（跌出地图 → 安全恢复到最近合法站立点 / 出生点）
    this._guardVoidFall(c);
    // 20.3A：只重建被改动的区块（增量），不做全量重建
    if (this.renderer && this.renderer.refreshDirtyChunks) {
      // 20.4A §17：记录本次区块重建耗时（性能面板显示「区块重建耗时」）
      const rebuildStart = performance.now();
      const rebuilt = this.renderer.refreshDirtyChunks(this.world) || 0;
      if (rebuilt > 0 && this.build) {
        this.build.chunkRebuilds = (this.build.chunkRebuilds || 0) + rebuilt;
        this.build.lastChunkRebuilds = rebuilt;
        this.build.lastChunkRebuildMs =
          Math.round((performance.now() - rebuildStart) * 10) / 10;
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
    // 20.4A：服务端权威模式下周期上报角色位置（服务端据此做距离 / 视线 /
    // 反传送校验；长时间不上报会被判为「位置未知」而拒绝命令）。
    if (this.provider && this.provider.isAuthoritative()) {
      this._positionReportMs = (this._positionReportMs || 0) + dt * 1000;
      if (this._positionReportMs >= 2000) {
        this._positionReportMs = 0;
        const pos = this._actorPosition();
        if (pos) {
          Promise.resolve(this.provider.reportPosition(pos)).catch(() => {
            // 位置上报失败不打断游戏（状态位由 provider 自己广播）
          });
        }
      }
    }
    this.renderer.update(dt);
    if (this.onFrame) this.onFrame(dt);
    if (!this.contextLost) this.renderer.render(this.camera);

    // 统计（0.5s 窗口）：用未钳制的真实帧间隔计 FPS，不粉饰低帧率
    this._statFrames += 1;
    this._statTime += Math.min(rawDt, 1);
    this._statAccum += performance.now() - frameStart;
    // 20.4A §17：P95 帧时间（近 120 帧窗口，真实采样，不估算）
    this._frameSamples.push(performance.now() - frameStart);
    if (this._frameSamples.length > 120) this._frameSamples.shift();
    if (this._statTime >= 0.5) {
      const info = this.renderer.info();
      this.stats.fps = Math.round(this._statFrames / this._statTime);
      this.stats.frameMs = Math.round((this._statAccum / this._statFrames) * 10) / 10;
      this.stats.frameMsP95 = percentile(this._frameSamples, 0.95);
      this.stats.drawCalls = info.drawCalls;
      this.stats.triangles = info.triangles;
      this.stats.geometries = info.geometries;
      this.stats.textures = info.textures;
      this.stats.chunks = this.renderer.chunkMeshes.size;
      this.stats.chunkRebuildMs = this.build.lastChunkRebuildMs || 0;
      this.stats.chunkRebuilds = this.build.chunkRebuilds || 0;
      this.stats.pendingOps = this.pendingOps ? this.pendingOps.size : 0;
      this.stats.netRttMs = this.provider && this.provider.netRttMs !== undefined
        ? this.provider.netRttMs : null;
      this.stats.lastFailure = (this.provider && this.provider.lastFailure) || null;
      this.stats.heapMB = (typeof performance !== "undefined" && performance.memory)
        ? Math.round(performance.memory.usedJSHeapSize / 1048576 * 10) / 10 : null;
      // 20.4B：多人调试字段（连接状态 / 在线人数 / RTT / 收发计数 / 插值缓冲 …）
      this._updateMultiplayerStats();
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
      // 20.3B：拆除模式必须长按，单击不拆
      if (this.modes.isDemolish) {
        return { ok: false, reason: "拆除需长按方块", code: "HOLD_REQUIRED" };
      }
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
    // 20.3B：交互与建造/拆除互斥（规格第九节第 3 条）
    this.modes.enterInteract("interact-ahead");
    const p = this.character.position;
    const dir = { x: Math.sin(this.character.facing), y: 0, z: Math.cos(this.character.facing) };
    const hit = raycast(this.world,
      { x: p.x, y: p.y + 1.2, z: p.z },
      dir, TUNING.range.interact, { hitLiquid: true });
    if (!hit) {
      this.emit("toast", { text: "前方没有可查看的方块", kind: "info" });
      this.modes.exitToNormal("interact-done");
      return { ok: false, reason: "no-target" };
    }
    const out = interact(this.character,
      { x: hit.x, y: hit.y, z: hit.z, def: blockDef(hit.blockId) }, "inspect");
    if (out.ok) this.emit("toast", { text: out.message, kind: "info" });
    // 本期交互为瞬时反馈，结束后回到普通探索
    this.modes.exitToNormal("interact-done");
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

  /**
   * 保存当前世界（种子 + 编辑增量）。
   * 游客模式 → 本地存档（行为与 20.3B 完全一致）；
   * 服务端权威模式 → 服务端负责落盘，本地**不**写存档，
   * 未确认的修改不得伪装成已保存（契约 §6）。
   */
  saveWorld() {
    if (!this.provider || typeof this.provider.saveLocal !== "function") {
      return { ok: false, reason: "没有可用的世界仓储" };
    }
    return this.provider.saveLocal(this.world.serializeEdits());
  }

  /** 重置本地世界：清存档并按默认种子重生（角色回到出生点）。 */
  async resetWorld() {
    if (this.provider && typeof this.provider.clearLocal === "function") {
      this.provider.clearLocal();
    }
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
      jumpPhase: controller.jumpPhase || null,
      jump: controller.jump ? {
        airborne: !!controller.jump.airborne,
        height: Math.round((controller.jump.height || 0) * 1000) / 1000,
        peakHeight: Math.round((controller.jump.peakHeight || 0) * 1000) / 1000
      } : null,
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
      // 20.4A：世界仓储状态（游客 / 正式、net-state、save-state）
      world: {
        kind: this.provider ? this.provider.kind : null,
        authoritative: this.provider ? !!this.provider.isAuthoritative() : false,
        netState: this.provider ? this.provider.netState : null,
        saveState: this.provider ? this.provider.saveState : null,
        pendingOps: this.pendingOps ? this.pendingOps.size : 0
      },
      // 20.4B：多人状态（游客恒为 null —— 游客完全不联网）
      multiplayer: {
        enabled: !!this.multiplayer,
        state: this.multiplayer ? this.multiplayer.state : "offline",
        online: this.multiplayer ? this.multiplayer.isOnline : false,
        // 房间在线人数（**含自己**）：服务端 players 列表的长度。
        // 远端玩家数 = players - 1；远端实体数另计（两者不等说明有残留实体）。
        players: this.multiplayer ? this.multiplayer.roomPlayerCount : 0,
        remotePlayers: this.multiplayer ? this.multiplayer.onlinePlayers : 0,
        remoteEntities: this._remoteEntities.size,
        rttMs: this.multiplayer ? this.multiplayer.netClient.rttMs : null
      },
      material: this.renderer ? this.renderer.materialStatus() : null,
      cameraMode: this.cameraController ? this.cameraController.mode : null,
      viewMode: this.viewMode,
      opMode: this.modes ? this.modes.mode : null,
      // 20.3B-02：唯一操作状态（模式 + 工具 + 选中方块）——测试与调试面板读它
      operation: this.operationState(),
      demolition: {
        active: !!(this.demolition.tracker && this.demolition.tracker.isActive),
        progress: this.demolition.tracker ? this.demolition.tracker.progress : 0,
        elapsed: this.demolition.tracker ? this.demolition.tracker.elapsed : 0,
        target: this.demolition.tracker ? this.demolition.tracker.target : null,
        reason: this.demolition.reason || null,
        // 20.3B-01：目标锁定 / 最近请求 / 最近失败（调试面板与测试断言用）
        lock: this.demolition.lock ? { ...this.demolition.lock } : null,
        lastRequest: this.demolition.lastRequest ? { ...this.demolition.lastRequest } : null,
        lastFailure: this.demolition.lastFailure ? { ...this.demolition.lastFailure } : null,
        lastHit: this.demolition.lastHit ? { ...this.demolition.lastHit } : null
      },
      camera: this.cameraController ? {
        mode: this.cameraController.mode || null,
        pitch: Math.round(this.cameraController.pitch * 1000) / 1000,
        yaw: Math.round((this.cameraController.yaw ?? 0) * 1000) / 1000,
        overheadYaw: Math.round((this.cameraController.overheadYaw ?? 0) * 1000) / 1000,
        overheadTilt: Math.round((this.cameraController.overheadTilt ?? 0) * 1000) / 1000,
        distance: Math.round(this.cameraController.distance * 10) / 10
      } : null,
      character: p ? {
        x: p.x, y: p.y, z: p.z,
        onGround: this.character.body.onGround,
        inWater: this.character.body.inWater,
        animState: this.character.anim ? this.character.anim.state : null,
        animMode: this.character.anim ? this.character.anim.mode : null,
        jumpPhase: this.character.jumpPhase || null,
        jump: this.character.jump ? {
          airborne: !!this.character.jump.airborne,
          height: Math.round((this.character.jump.height || 0) * 1000) / 1000,
          peakHeight: Math.round((this.character.jump.peakHeight || 0) * 1000) / 1000
        } : null,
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
    if (this.demolition && this.demolition.tracker) {
      this.demolition.tracker.reset();
    }
    if (this.demolition && this.demolition.effects
      && typeof this.demolition.effects.dispose === "function") {
      this.demolition.effects.dispose();
    }
    // 20.4A：退订世界仓储状态
    if (this._providerUnsub) {
      try { this._providerUnsub(); } catch { /* 退订失败不影响释放 */ }
      this._providerUnsub = null;
    }
    // 20.4B：释放远端多人（远端玩家实体 + 会话连接）
    for (const playerId of Array.from(this._remoteEntities.keys())) {
      this._removeRemotePlayer(playerId);
    }
    // 20.4B-3：停止区块回收定时器
    if (this._pruneTimer) {
      clearInterval(this._pruneTimer);
      this._pruneTimer = null;
    }
    if (this.multiplayer) {
      try { this.multiplayer.dispose(); } catch { /* 释放失败不影响退出 */ }
      this.multiplayer = null;
    }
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

/**
 * 20.4A §17：样本分位数（线性插值）。
 * @param {number[]} samples 样本（可为空）
 * @param {number} p 分位（0..1）
 * @returns {number|null}
 */
function percentile(samples, p) {
  if (!Array.isArray(samples) || !samples.length) return null;
  const arr = samples.slice().sort((a, b) => a - b);
  const idx = (arr.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  const v = lo === hi ? arr[lo] : arr[lo] + (arr[hi] - arr[lo]) * (idx - lo);
  return Math.round(v * 10) / 10;
}

export function startEngine(engine) { engine.start(); }
export function stopEngine(engine) { engine.dispose(); }
