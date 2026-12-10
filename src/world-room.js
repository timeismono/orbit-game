// ============================================================
// ORBIT 20.4B-1 · WorldRoom —— 三维世界的实时房间（Durable Object）
// ------------------------------------------------------------
// 职责：
//   * WebSocket 接入：鉴权（会话）→ 归属（情侣/个人）→ 协议版本 → 升级；
//   * 在线玩家管理与高频状态广播（**只在内存**，不逐帧写 D1）；
//   * 世界权威操作：**复用 20.4A 的 executeBatch**（幂等 + 两级 CAS），
//     成功后广播 world.delta，绝不复制一份校验逻辑；
//   * 心跳 / 会话恢复 / 同账号连接接管 / 解绑踢线。
//
// 硬约束：
//   * 令牌 / sessionId **绝不进 URL**，日志里也不打印；
//   * 不同情侣之间**绝不共享任何状态**（一个 worldId = 一个房间实例）；
//   * 玩家位置**只在心跳/节流窗口落一次 D1**（orbit3_entities 的 actor 行），
//     高频状态一律走内存广播。
//
// 运行：Cloudflare Workers（Durable Object，SQLite 型存储）
// ============================================================

import {
  MESSAGE_TYPES,
  NET_CODES,
  NET_CONFIG,
  NET_PROTOCOL_VERSION,
  NET_SUPPORTED_PROTOCOL_VERSIONS,
  buildEnvelope,
  validateEnvelope,
  validatePayload,
  parseIncoming,
  parseClientIncoming,
  serializeEnvelope,
  messageBytes,
  netMessage,
  isClientMessageType
} from "./engine3d/multiplayer/protocol.mjs";
import { currentAuth, json } from "./session.js";
import * as world from "./orbit3-world.mjs";
import * as store from "./orbit3-store.mjs";
import { validateActorPosition } from "./orbit3-rules.mjs";

/** 房间状态在 DO 存储里的键。 */
export const WORLD_ROOM_STORAGE_KEY = "world-room-state";

/** 关闭码。 */
export const CLOSE_CODES = Object.freeze({
  REPLACED: 4001,      // 同账号新连接接管
  UNAUTHORIZED: 4002,  // 会话失效
  NOT_MEMBER: 4003,    // 解绑 / 情侣关系失效
  TOO_LARGE: 1009,     // 消息体过大
  EXPIRED: 4004,       // 断线恢复窗口已过（视为新连接）
  POLICY: 1008,        // 连续上报非法位置（违反位置约束）
  PROTOCOL: 4406       // 协议不兼容
});

/** 心跳窗口内的消息频率上限（集中配置，勿散落硬编码）。 */
const RATE_WINDOW_MS = 1000;

/** 「需要整包重拉」提示的有效期（毫秒）：超过后由客户端的版本连续性检查兜底补齐。 */
const RESYNC_HINT_TTL_MS = 60000;

/**
 * 位置校验的时间差封顶（毫秒）：与 20.4A 的 MAX_ACTOR_POSITION_REPORT_GAP_MS 一致，
 * 避免「拖长时间差」一次性瞬移。
 */
const MAX_POSITION_GAP_MS = 5000;

/** 高频人物状态消息（单独限流）。 */
const STATE_MESSAGE_TYPES = new Set([
  MESSAGE_TYPES.PLAYER_STATE,
  MESSAGE_TYPES.PLAYER_ANIMATION
]);

/** 失败响应体（统一 {ok:false,error,message,code}）。 */
function failBody(code, message) {
  const text = message || netMessage(code);
  return { ok: false, error: text, message: text, code };
}

/**
 * Worker 侧的 WebSocket 入口（src/index.js 里 `path === "/api/world/ws"`）。
 *
 * 顺序很重要（Lead 口径）：
 *   1. 先鉴权（会话有效）→ 未登录 401；
 *   2. 再确认**情侣关系仍然有效** → 没有 active 情侣关系 403；
 *   3. **worldId 一律由服务端推导**（couple-<coupleSpaceId>），
 *      客户端不得在 URL 里指定世界（那正是 20.4A 修掉的越权洞）；
 *   4. 最后才把升级请求交给 Durable Object 完成握手。
 *
 * @param {Request} request
 * @param {object} env
 */
export async function handleWorldRoom(request, env) {
  if (!env || !env.WORLD_ROOMS || typeof env.WORLD_ROOMS.idFromName !== "function") {
    return json(failBody("WORLD_STORE_UNAVAILABLE", "实时房间未绑定，无法建立连接"), 503);
  }
  const auth = await currentAuth(request, env);
  if (!auth) {
    return json(failBody("AUTH", "请先登录"), 401);
  }
  const couple = await store.findActiveCouple(env, auth.user.id);
  if (!couple.ok) {
    return json(failBody(couple.code || "WORLD_STORE_UNAVAILABLE", couple.message), 503);
  }
  if (!couple.coupleId) {
    return json(failBody("NOT_MEMBER", "匹配之后才能一起进入世界"), 403);
  }
  const worldId = world.coupleWorldId(couple.coupleId);
  // 客户端若在 URL 里指定了世界，必须与服务端推导的一致，否则 403
  let requested = "";
  try {
    requested = String(new URL(request.url).searchParams.get("worldId") || "").trim();
  } catch {
    requested = "";
  }
  if (requested && requested !== worldId) {
    return json(failBody("FORBIDDEN_WORLD", "该世界不属于当前账号"), 403);
  }
  const id = env.WORLD_ROOMS.idFromName(worldId);
  const stub = env.WORLD_ROOMS.get(id);
  return stub.fetch(request);
}

/**
 * 世界房间 Durable Object。
 *
 * 一个实例 = 一个世界（一个情侣或一个人）。
 */
export class WorldRoom {
  /**
   * @param {import("@cloudflare/workers-types").DurableObjectState} ctx
   * @param {object} env
   */
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
    /** @type {Map<object, object>} socket -> 连接记录 */
    this.sockets = new Map();
    /** @type {Map<string, object>} userId -> 连接记录（同账号单连接） */
    this.byUser = new Map();
    /** @type {Map<string, object>} userId -> 玩家记录 */
    this.players = new Map();
    /** @type {Map<string, number>} userId -> 断线时刻（毫秒）：session.resume 的恢复窗口判定 */
    this.disconnectedAt = new Map();
    /** @type {Map<string, object>} entityId -> 实体 */
    this.entities = new Map();
    this.worldId = null;
    this.worldRevision = 0;
    this.sequence = 0;
    this.restored = false;
    /**
     * 增量被截断的标记（Lead 的 resyncRequired 语义）：
     * 一旦 world.delta 因超出单条消息上限而被截断，就记下来，
     * 后续 session.resync / world.snapshot 都会带上 resyncRequired，
     * 客户端据此整包重拉（数据没丢，只是没走 WS 全量下发）。
     */
    this.pendingResync = null;
    /**
     * 单条**下行**消息的字节上限（集中配置的默认值）。
     * 测试可下调它来验证「增量超限 → 截断 + 要求重拉」这条路径。
     */
    this.messageBytesLimit = NET_CONFIG.maxMessageBytes;
    /**
     * 位置校验用的世界真值缓存（VOXEL 边界）：player.state 每秒最多十几条，
     * 不能每次都去 D1 拉整个世界；世界变更（本房间的建造）会主动刷新它。
     */
    this.worldStateCache = null;
    this.worldStateAt = 0;
    this.worldStateTtlMs = 2000;
    /** 连续位置违规次数：达到上限就断开这条连接（防止持续注入非法坐标）。 */
    this.maxPositionViolations = 3;
    // 恢复房间状态（在线玩家、seq、最近 worldRevision、宠物实体）
    this.ready = Promise.resolve(
      this.ctx.blockConcurrencyWhile(async () => {
        try {
          const saved = await this.ctx.storage.get(WORLD_ROOM_STORAGE_KEY);
          if (saved && typeof saved === "object") {
            this.worldId = saved.worldId ? String(saved.worldId) : null;
            this.worldRevision = Number(saved.worldRevision) || 0;
            this.sequence = Number(saved.sequence) || 0;
            for (const entity of saved.entities || []) {
              if (entity && entity.entityId) this.entities.set(String(entity.entityId), entity);
            }
            for (const player of saved.players || []) {
              if (player && player.userId) this.players.set(String(player.userId), { ...player, online: false });
            }
          }
        } catch {
          // 恢复失败不应阻断房间启动：用空状态继续。
        }
        this.restored = true;
      })
    );
  }

  // ------------------------------------------------------------
  // 工具
  // ------------------------------------------------------------

  now() {
    return Date.now();
  }

  nextSequence() {
    this.sequence += 1;
    return this.sequence;
  }

  /** 构造升级响应（测试里可覆写）。 */
  buildUpgradeResponse(client) {
    return new Response(null, { status: 101, webSocket: client });
  }

  /** 房间内玩家快照（只含在线的；不含任何令牌）。 */
  playerSnapshot() {
    const list = [];
    for (const player of this.players.values()) {
      if (player.online === false) continue;
      list.push({
        playerId: player.playerId,
        userId: player.userId,
        name: player.name || "",
        position: player.position || null,
        animation: player.animation || "idle",
        online: true
      });
    }
    return list;
  }

  entitySnapshot() {
    return [...this.entities.values()].map((entity) => ({
      entityId: entity.entityId,
      kind: entity.kind,
      position: entity.position || null,
      state: entity.state || null
    }));
  }

  /**
   * 计算一条 world.delta 最多能带多少格子（**不静默丢格子**）。
   *
   * 两道闸：
   *   1. 协议层：单条 delta 的格子上限 NET_CONFIG.maxDeltaCellsPerMessage；
   *   2. 字节层：序列化后的信封必须 <= 单条消息上限（maxMessageBytes）。
   *
   * 超限时**截断**并在返回值里标记 truncated=true —— 调用方必须同时
   * 广播 world.resync（resyncRequired=true），让客户端整包重拉：
   * 权威数据在 D1 里，丢的只是这一次 WS 广播，不是世界状态。
   *
   * @param {Array} cells
   * @param {object} [basePayload] 除 cells 之外的负载（用于精确测量）
   * @returns {{cells:Array, truncated:boolean}}
   */
  fitCells(cells, basePayload = {}, messageType = MESSAGE_TYPES.WORLD_DELTA) {
    const all = Array.isArray(cells) ? cells : [];
    const cap = NET_CONFIG.maxDeltaCellsPerMessage;
    const limit = Math.max(256, Number(this.messageBytesLimit) || NET_CONFIG.maxMessageBytes);
    let list = all.slice(0, cap);
    const measure = (candidate) => {
      const envelope = buildEnvelope({
        messageType,
        worldId: this.worldId,
        sequence: 0,
        worldRevision: this.worldRevision,
        payload: Object.assign({}, basePayload, { cells: candidate })
      });
      return messageBytes(serializeEnvelope(envelope));
    };
    if (measure(list) <= limit) {
      return { cells: list, truncated: list.length !== all.length };
    }
    // 二分收缩：直到塞得下为止（塞不下就退化为 0 格 + 明确要求重拉）
    while (list.length) {
      list = list.slice(0, Math.floor(list.length / 2));
      if (measure(list) <= limit) break;
    }
    return { cells: list, truncated: true };
  }

  /** 记下「客户端需要整包重拉」的状态。 */
  markResync(reason, extra = null) {
    this.pendingResync = Object.assign({
      reason: String(reason || "delta-too-large"),
      worldRevision: this.worldRevision,
      at: this.now()
    }, extra && typeof extra === "object" ? extra : {});
    return this.pendingResync;
  }

  /**
   * 给客户端的「是否需要整包重拉」提示。
   *
   * 提示只在 RESYNC_HINT_TTL_MS 内有效：更晚的客户端如果版本落后，
   * 客户端自己的版本连续性检查会触发补齐（GET /api/orbit3/world/deltas），
   * 不必一直挂着「需要重拉」。
   */
  resyncHint() {
    const hint = this.pendingResync;
    const fresh = hint && (this.now() - Number(hint.at || 0)) <= RESYNC_HINT_TTL_MS;
    return {
      resyncRequired: !!fresh,
      resyncReason: fresh ? String(hint.reason || "delta-too-large") : null
    };
  }

  /** 发一条消息给某个连接。 */
  sendTo(ws, messageType, payload, extra = null) {
    if (!ws) return null;
    const envelope = buildEnvelope({
      messageType,
      worldId: this.worldId,
      sequence: this.nextSequence(),
      worldRevision: this.worldRevision,
      payload: payload || {}
    });
    if (extra && typeof extra === "object") Object.assign(envelope, extra);
    try {
      ws.send(serializeEnvelope(envelope));
    } catch {
      return null;
    }
    return envelope;
  }

  /** 广播给房间内所有连接（可排除一个）。 */
  broadcast(messageType, payload, exceptWs = null) {
    for (const ws of this.sockets.keys()) {
      if (ws === exceptWs) continue;
      this.sendTo(ws, messageType, payload);
    }
  }

  /** 明确拒绝一条消息（**不得静默丢弃**）。 */
  reject(ws, code, message, extra = null) {
    const payload = { code, message: message || netMessage(code) };
    if (extra && typeof extra === "object") Object.assign(payload, extra);
    return this.sendTo(ws, MESSAGE_TYPES.SESSION_REJECTED, payload);
  }

  // ------------------------------------------------------------
  // P3：宠物实体骨架（entity.spawn / entity.update / entity.remove）
  //
  // 说明（与 motion-lead 的对齐口径）：
  //   * 这三条是**服务端消息**，客户端发送会被 NOT_ALLOWED 拒绝；
  //   * entityId **必须包含 worldId**，避免两个情侣世界的实体串房；
  //   * 宠物的**行为决策（寻路/跟随）暂未共享**，服务端只做「跟随玩家」的
  //     占位跟随，state.ai 标记为 "pending-shared"，等 motion-lead 的
  //     行为方案确定后再替换。
  // ------------------------------------------------------------

  /** 实体的 id 必须在世界命名空间内。 */
  entityIdFor(kind, suffix) {
    return `${this.worldId}:${kind}:${suffix}`;
  }

  /** 判断 entityId 是否属于当前世界。 */
  ownsEntityId(entityId) {
    return typeof entityId === "string" && entityId.startsWith(`${this.worldId}:`);
  }

  /**
   * 生成一个实体并广播 entity.spawn。
   * @param {{kind:string, suffix:string, ownerUserId?:string, position?:object, state?:object}} spec
   */
  spawnEntity(spec) {
    const kind = String(spec.kind || "pet").slice(0, 32);
    const suffix = String(spec.suffix || "0").slice(0, 64);
    const entityId = this.entityIdFor(kind, suffix);
    const entity = {
      entityId,
      kind,
      ownerUserId: spec.ownerUserId || null,
      position: spec.position || null,
      state: Object.assign({ ai: "pending-shared" }, spec.state || {}),
      updatedAt: this.now()
    };
    this.entities.set(entityId, entity);
    this.broadcast(MESSAGE_TYPES.ENTITY_SPAWN, {
      entityId,
      kind,
      position: entity.position,
      state: entity.state
    });
    return entity;
  }

  /** 更新实体并广播 entity.update；实体不存在返回 null。 */
  updateEntity(entityId, patch) {
    const entity = this.entities.get(entityId);
    if (!entity) return null;
    if (!this.ownsEntityId(entityId)) return null;
    if (patch && patch.position) entity.position = patch.position;
    if (patch && patch.state) entity.state = Object.assign({}, entity.state, patch.state);
    entity.updatedAt = this.now();
    this.broadcast(MESSAGE_TYPES.ENTITY_UPDATE, {
      entityId,
      position: entity.position,
      state: entity.state
    });
    return entity;
  }

  /** 移除实体并广播 entity.remove。 */
  removeEntity(entityId) {
    const entity = this.entities.get(entityId);
    if (!entity) return false;
    this.entities.delete(entityId);
    this.broadcast(MESSAGE_TYPES.ENTITY_REMOVE, { entityId });
    return true;
  }

  /** 玩家进房时给他/她生成一只宠物（骨架）。 */
  ensurePetFor(record) {
    const suffix = record.playerId || record.userId;
    const entityId = this.entityIdFor("pet", suffix);
    if (this.entities.has(entityId)) return this.entities.get(entityId);
    return this.spawnEntity({
      kind: "pet",
      suffix,
      ownerUserId: record.userId,
      position: record.position || null,
      // 规格 §2.7 的共享宠物骨架字段：跟随目标 / 动画状态 / 猫屋位置；
      // behaviorShared=false 表示**行为决策仍未共享**（与 motion-lead 对齐前不冒充）。
      state: {
        ai: "pending-shared",
        behaviorShared: false,
        ownerUserId: record.userId,
        followTarget: record.playerId || record.userId,
        animation: "idle",
        home: record.position || null
      }
    });
  }

  /** 玩家移动时让宠物跟随（占位实现，节流由调用方保证）。 */
  followPetOf(record) {
    const entityId = this.entityIdFor("pet", record.playerId || record.userId);
    if (!this.entities.has(entityId)) return null;
    return this.updateEntity(entityId, {
      position: record.position || null,
      state: { followTarget: record.playerId || record.userId, animation: record.moving ? "walk" : "idle" }
    });
  }

  /** 持久化房间状态（低频事件才写）。 */
  async persist() {
    try {
      await this.ctx.storage.put(WORLD_ROOM_STORAGE_KEY, {
        worldId: this.worldId,
        worldRevision: this.worldRevision,
        sequence: this.sequence,
        entities: [...this.entities.values()],
        players: [...this.players.values()].map((player) => ({
          userId: player.userId,
          playerId: player.playerId,
          name: player.name || "",
          position: player.position || null,
          animation: player.animation || "idle"
        }))
      });
    } catch {
      // 存储失败不阻断实时流程（房间状态是可重建的）
    }
  }

  // ------------------------------------------------------------
  // 接入
  // ------------------------------------------------------------

  /**
   * WebSocket 升级入口。
   * 鉴权 → 归属 → 协议版本 → 升级；同账号旧连接被接管。
   */
  async fetch(request) {
    await this.ready;
    const url = new URL(request.url);
    // ------------------------------------------------------------------
    // 内部广播通道：HTTP 建造（POST /api/orbit3/build）成功后，
    // Worker 侧把「已落地的命令 + 权威结果」交给房间 DO，由房间统一广播 world.delta。
    //
    // 为什么需要它：客户端的建造入口是 20.4A 的 HTTP 权威接口，
    // 而 world.delta 的广播原本只发生在 DO 的 world.command 分支 →
    // HTTP 建造成功的变更对方永远收不到实时推送（只能重拉快照）。
    //
    // 安全说明：Durable Object 的 fetch **没有对外路由**（wrangler.toml 里
    // 只有 Worker 的 /api/world/ws），外部无法直接调用本入口；
    // 且这里还会校验 worldId 与本房间一致，跨世界广播会被拒绝。
    // ------------------------------------------------------------------
    if (request.method === "POST" && url.pathname === "/broadcast-delta") {
      return this.handleInternalBroadcast(request);
    }
    const upgrade = String(request.headers.get("Upgrade") || "").toLowerCase();
    if (upgrade !== "websocket") {
      return json(failBody(NET_CODES.INVALID_ENVELOPE, "需要 WebSocket 升级请求"), 426);
    }
    // 协议版本（客户端可声明；不兼容直接拒绝）
    const declared = String(
      request.headers.get("x-orbit3-protocol") || url.searchParams.get("protocol") || ""
    ).trim();
    if (declared && !NET_SUPPORTED_PROTOCOL_VERSIONS.includes(declared)) {
      return json(failBody(NET_CODES.PROTOCOL_VERSION_MISMATCH, "实时协议版本不兼容，请更新客户端"), 426);
    }
    // 鉴权：同源 cookie 随握手带上（令牌绝不放 URL）
    const auth = await currentAuth(request, this.env);
    if (!auth) {
      return json(failBody(NET_CODES.NOT_AUTHENTICATED, "请先登录"), 401);
    }
    // 归属：世界 id 一律由服务端推导（情侣 → couple-<coupleId>）
    const own = await world.resolveOwnership(this.env, auth);
    if (!own.ok) {
      return json(failBody(own.code || NET_CODES.NOT_MEMBER, own.message), 403);
    }
    const ownership = own.ownership;
    const expectedWorldId = ownership.worldId;
    const requested = String(url.searchParams.get("worldId") || "").trim();
    if (requested && requested !== expectedWorldId) {
      return json(failBody(NET_CODES.FORBIDDEN_WORLD, "该世界不属于当前账号"), 403);
    }
    if (this.worldId && this.worldId !== expectedWorldId) {
      return json(failBody(NET_CODES.FORBIDDEN_WORLD, "该世界不属于当前账号"), 403);
    }
    this.worldId = expectedWorldId;

    const Pair = globalThis.WebSocketPair;
    if (!Pair) {
      return json(failBody(NET_CODES.INTERNAL_ERROR, "当前环境不支持 WebSocket"), 500);
    }
    const pair = new Pair();
    const client = pair[0];
    const server = pair[1];
    this.ctx.acceptWebSocket(server);

    const playerId = `p_${auth.user.id}`;
    const sessionId = auth.session && auth.session.id ? String(auth.session.id) : "";
    // 同账号旧连接：先通知再关闭（客户端据此进入只读/退出）
    const previous = this.byUser.get(auth.user.id);
    if (previous && previous.ws !== server) {
      this.sendTo(previous.ws, MESSAGE_TYPES.SESSION_REPLACED, {
        code: NET_CODES.SESSION_REPLACED,
        message: "这个账号在别处重新连接了"
      });
      try { previous.ws.close(CLOSE_CODES.REPLACED, "replaced"); } catch { /* 已经断开 */ }
      this.sockets.delete(previous.ws);
      this.byUser.delete(auth.user.id);
    }

    const record = {
      ws: server,
      userId: String(auth.user.id),
      sessionId,
      playerId,
      ownership,
      name: String(auth.user.nick_name || auth.user.email || "").slice(0, 24),
      position: null,
      animation: "idle",
      joined: false,
      lastSeenAt: this.now(),
      lastPersistAt: 0,
      lastBroadcastAt: 0,
      rateWindowStart: this.now(),
      rateCount: 0,
      stateWindowStart: this.now(),
      stateCount: 0
    };
    this.sockets.set(server, record);
    this.byUser.set(auth.user.id, record);
    this.players.set(record.userId, record);

    try {
      server.serializeAttachment({
        userId: record.userId,
        sessionId,
        playerId,
        worldId: this.worldId
      });
    } catch {
      // 部分运行时不支持 attachment，忽略即可
    }
    await this.persist();
    return this.buildUpgradeResponse(client);
  }

  // ------------------------------------------------------------
  // 收消息
  // ------------------------------------------------------------

  async webSocketMessage(ws, message) {
    await this.ready;
    const record = this.sockets.get(ws);
    if (!record) return;
    const text = typeof message === "string"
      ? message
      : (message && typeof message.byteLength === "number"
        ? new TextDecoder().decode(message)
        : String(message));

    // 1) 消息体过大：明确拒绝
    if (messageBytes(text) > NET_CONFIG.maxMessageBytes) {
      this.reject(ws, NET_CODES.MESSAGE_TOO_LARGE, `单条消息不能超过 ${NET_CONFIG.maxMessageBytes} 字节`);
      try { ws.close(CLOSE_CODES.TOO_LARGE, "message too large"); } catch { /* 已断开 */ }
      return;
    }
    // 2) 解析（服务端收的是**客户端发来的**消息 → 走反伪造方向）
    const parsed = parseClientIncoming(text);
    if (!parsed.ok) {
      this.reject(ws, parsed.code, parsed.message);
      return;
    }
    // 3) 信封校验
    const checked = validateEnvelope(parsed.envelope);
    if (!checked.ok) {
      this.reject(ws, checked.code, checked.message);
      return;
    }
    const envelope = checked.envelope;
    // 4) 负载校验
    const payloadCheck = validatePayload(envelope.messageType, envelope.payload);
    if (!payloadCheck.ok) {
      this.reject(ws, payloadCheck.code, payloadCheck.message);
      return;
    }
    // 5) 只有客户端消息才允许从客户端发来
    if (!isClientMessageType(envelope.messageType)) {
      this.reject(ws, NET_CODES.NOT_ALLOWED, "客户端不能发送这类消息");
      return;
    }
    // 6) 频率限制
    if (!this.allowMessage(record, envelope.messageType)) {
      this.reject(ws, NET_CODES.RATE_LIMITED, "发送太频繁了，请稍等一下");
      return;
    }
    record.lastSeenAt = this.now();

    switch (envelope.messageType) {
      case MESSAGE_TYPES.SESSION_JOIN:
        await this.handleSessionJoin(record, envelope);
        return;
      case MESSAGE_TYPES.SESSION_RESUME:
        await this.handleSessionResume(record, envelope);
        return;
      case MESSAGE_TYPES.HEARTBEAT_PING:
        await this.handleHeartbeat(record, envelope);
        return;
      case MESSAGE_TYPES.PLAYER_STATE:
        await this.handlePlayerState(record, envelope);
        return;
      case MESSAGE_TYPES.PLAYER_ANIMATION:
        await this.handlePlayerAnimation(record, envelope);
        return;
      case MESSAGE_TYPES.PLAYER_ACTION:
        await this.handlePlayerAction(record, envelope);
        return;
      case MESSAGE_TYPES.WORLD_COMMAND:
        await this.handleWorldCommand(record, envelope);
        return;
      case MESSAGE_TYPES.INTERACTION_REQUEST:
        await this.handleInteractionRequest(record, envelope);
        return;
      default:
        this.reject(ws, NET_CODES.UNKNOWN_MESSAGE_TYPE, "不认识的消息类型");
    }
  }

  /** 频率限制（滑动窗口）。 */
  allowMessage(record, messageType = "") {
    const now = this.now();
    if (now - record.rateWindowStart >= RATE_WINDOW_MS) {
      record.rateWindowStart = now;
      record.rateCount = 0;
    }
    record.rateCount += 1;
    if (record.rateCount > NET_CONFIG.maxMessagesPerSecond) return false;
    // 高频人物状态单独计数（规格 §5：玩家状态消息单独限流）
    if (STATE_MESSAGE_TYPES.has(messageType)) {
      if (now - record.stateWindowStart >= RATE_WINDOW_MS) {
        record.stateWindowStart = now;
        record.stateCount = 0;
      }
      record.stateCount += 1;
      if (record.stateCount > NET_CONFIG.maxStateMessagesPerSecond) return false;
    }
    return true;
  }

  // ------------------------------------------------------------
  // 各类消息
  // ------------------------------------------------------------

  async handleSessionJoin(record, envelope) {
    const payload = envelope.payload || {};
    if (payload.playerName) record.name = String(payload.playerName).slice(0, 24);
    record.joined = true;
    record.playerId = record.playerId || `p_${record.userId}`;
    this.players.set(record.userId, record);
    // 位置约束的基准：优先用服务端已落库的位置（20.4A 写的 actor 行），
    // 没有就等第一条 player.state 建立基准（首条只做边界检查，与 20.4A 同口径）。
    try {
      const actorRes = await store.getActorState(this.env, this.worldId, record.userId);
      if (actorRes && actorRes.ok && actorRes.actor && actorRes.actor.position) {
        record.lastAcceptedPosition = actorRes.actor.position;
        record.lastAcceptedAt = Number.isFinite(actorRes.actor.lastMoveAt)
          ? actorRes.actor.lastMoveAt
          : this.now();
      }
    } catch { /* 取不到就用首条上报建立基准 */ }
    // 正常入会 → 之前的断线窗口作废
    this.disconnectedAt.delete(record.userId);
    // 告诉新人：你是谁、你在哪个世界、当前在线的人
    this.sendTo(record.ws, MESSAGE_TYPES.SESSION_ACCEPTED, {
      playerId: record.playerId,
      worldId: this.worldId,
      serverTime: this.now(),
      worldRevision: this.worldRevision,
      protocolVersion: NET_PROTOCOL_VERSION,
      players: this.playerSnapshot(),
      entities: this.entitySnapshot()
    });
    // 告诉别人：有人来了
    this.broadcast(MESSAGE_TYPES.PLAYER_JOIN, {
      userId: record.userId,
      name: record.name,
      position: record.position || null
    }, record.ws);
    this.broadcast(MESSAGE_TYPES.PLAYER_PRESENCE, { players: this.playerSnapshot() });
    // 世界快照（规格 §3.3）：一条统一的 worldRevision + 玩家表 + 实体表
    this.sendTo(record.ws, MESSAGE_TYPES.WORLD_SNAPSHOT, {
      worldRevision: this.worldRevision,
      players: this.playerSnapshot(),
      entities: this.entitySnapshot(),
      ...this.resyncHint()
    });
    // P3：给玩家生成宠物实体骨架（entityId 含 worldId）
    this.ensurePetFor(record);
    await this.persist();
  }

  /** 会话恢复：回当前在线快照 + 最新世界版本。 */
  async handleSessionResume(record, envelope) {
    const payload = envelope.payload || {};
    const last = Number(payload.lastWorldRevision);
    // 规格 §6.3：断线恢复窗口是 sessionResumeTtlMs（120s），
    // 超过窗口的恢复请求**视为新连接**（客户端要重新 session.join）。
    const known = this.players.get(record.userId);
    const disconnectedAt = Number(this.disconnectedAt.get(record.userId) || 0);
    if (disconnectedAt) {
      const idle = this.now() - disconnectedAt;
      if (idle > NET_CONFIG.sessionResumeTtlMs) {
        this.sendTo(record.ws, MESSAGE_TYPES.SESSION_REPLACED, {
          code: NET_CODES.SESSION_EXPIRED,
          message: "断线时间太久，请重新进入房间"
        });
        try { record.ws.close(CLOSE_CODES.EXPIRED, "session expired"); } catch { /* 已断开 */ }
        return;
      }
    }
    void known;
    this.sendTo(record.ws, MESSAGE_TYPES.SESSION_RESYNC, {
      worldId: this.worldId,
      playerId: record.playerId || null,
      sessionId: record.sessionId || null,
      serverTime: this.now(),
      worldRevision: this.worldRevision,
      players: this.playerSnapshot(),
      entities: this.entitySnapshot(),
      ...this.resyncHint()
    });
    if (Number.isFinite(last) && last > this.worldRevision) {
      // 客户端的版本比服务端新：说明它本地有服务端没有的变更 → 要求重拉
      this.sendTo(record.ws, MESSAGE_TYPES.WORLD_RESYNC, {
        worldId: this.worldId,
        serverTime: this.now(),
        worldRevision: this.worldRevision,
        players: this.playerSnapshot(),
        entities: this.entitySnapshot()
      });
    }
  }

  /** 心跳：复查会话/情侣关系是否仍有效，并（节流后）落一次位置。 */
  async handleHeartbeat(record, envelope) {
    const alive = await this.verifyStillMember(record);
    if (!alive) {
      this.sendTo(record.ws, MESSAGE_TYPES.SESSION_REPLACED, {
        code: NET_CODES.NOT_MEMBER,
        message: "情侣关系已失效，连接被断开"
      });
      try { record.ws.close(CLOSE_CODES.NOT_MEMBER, "not member"); } catch { /* 已断开 */ }
      return;
    }
    const payload = envelope.payload || {};
    this.sendTo(record.ws, MESSAGE_TYPES.HEARTBEAT_PONG, {
      serverTime: this.now(),
      clientTime: Number.isFinite(payload.clientTime) ? Number(payload.clientTime) : 0
    });
    await this.maybePersistActor(record);
  }

  /** 高频玩家状态：**只在内存**广播，落库按节流窗口。 */
  /**
   * 取世界真值（用于位置边界检查）：带 TTL 的内存缓存。
   * player.state 每秒最多十几条，不能每条都去 D1 拉整个世界；
   * 本房间的建造落地后会主动把缓存刷新成最新状态。
   */
  async loadWorldForGuards() {
    const now = this.now();
    if (this.worldStateCache && (now - this.worldStateAt) <= this.worldStateTtlMs) return this.worldStateCache;
    const res = await store.getOrbit3World(this.env, this.worldId);
    if (!res.ok || !res.world || !res.world.world) return null;
    this.worldStateCache = res.world.world;
    this.worldStateAt = now;
    return this.worldStateCache;
  }

  /**
   * 校验客户端上报的位置 —— 与 20.4A 的 POST /api/orbit3/position **同口径**：
   *   1) 必须在世界边界内；
   *   2) 位移 ≤ maxSpeed × elapsed + 容差（elapsed 封顶 5 秒）。
   * 与 HTTP 通道的区别只在于：这里**不落库**（落库仍按 5s 节流走 maybePersistActor），
   * 判定用的基准是本房间内存里「最后一次被接受的位置 + 时刻」。
   *
   * @returns {{ok:true, position:{x:number,y:number,z:number}} | {ok:false, code:string, message:string}}
   */
  async validatePlayerPosition(record, claimed, now) {
    const px = Number(claimed && claimed.x);
    const py = Number(claimed && claimed.y);
    const pz = Number(claimed && claimed.z);
    if (!Number.isFinite(px) || !Number.isFinite(py) || !Number.isFinite(pz)) {
      return { ok: false, code: NET_CODES.OUT_OF_BOUNDS, message: "位置坐标非法" };
    }
    const voxel = await this.loadWorldForGuards();
    if (voxel && typeof voxel.inBounds === "function"
      && !voxel.inBounds(Math.floor(px), Math.floor(py), Math.floor(pz))) {
      return { ok: false, code: NET_CODES.OUT_OF_BOUNDS, message: "位置超出世界范围" };
    }
    const base = record.lastAcceptedPosition || null;
    const baseAt = Number.isFinite(record.lastAcceptedAt) ? record.lastAcceptedAt : now;
    // 时间差封顶 5 秒（与 20.4A 一致）：长时间不上报后一次性瞬移要被挡住
    const gap = Math.max(0, now - baseAt);
    const cappedNow = baseAt + Math.min(gap, MAX_POSITION_GAP_MS);
    const check = validateActorPosition(
      { x: px, y: py, z: pz },
      { position: base, lastMoveAt: baseAt },
      { now: cappedNow, world: voxel || null }
    );
    if (!check.ok) {
      return {
        ok: false,
        code: check.code === "OUT_OF_BOUNDS" ? NET_CODES.OUT_OF_BOUNDS : NET_CODES.TELEPORT,
        message: check.message || netMessage(NET_CODES.TELEPORT)
      };
    }
    return { ok: true, position: check.position };
  }

  async handlePlayerState(record, envelope) {
    const payload = envelope.payload || {};
    const now = this.now();
    if (payload.position) {
      // 服务端位置约束：非法坐标既不采纳、也不广播、更不落库（规格 §9）
      const check = await this.validatePlayerPosition(record, payload.position, now);
      if (!check.ok) {
        record.positionViolations = (Number(record.positionViolations) || 0) + 1;
        this.sendTo(record.ws, MESSAGE_TYPES.WORLD_OPERATION_REJECTED, {
          operationId: String(envelope.messageId || `state-${record.userId}`),
          code: check.code,
          message: check.message
        });
        if (record.positionViolations >= this.maxPositionViolations) {
          try { record.ws.close(CLOSE_CODES.POLICY, "position-violation"); } catch { /* 忽略 */ }
        }
        return;
      }
      record.positionViolations = 0;
      record.lastAcceptedPosition = check.position;
      record.lastAcceptedAt = now;
      record.position = check.position;
    }
    record.rotation = payload.rotation ? { ...payload.rotation } : record.rotation;
    record.velocity = payload.velocity ? { ...payload.velocity } : record.velocity;
    if (payload.moving !== undefined) record.moving = !!payload.moving;
    if (now - record.lastBroadcastAt < NET_CONFIG.broadcastIntervalMs) return;
    record.lastBroadcastAt = now;
    this.broadcast(MESSAGE_TYPES.PLAYER_STATE, {
      userId: record.userId,
      playerId: record.playerId || `p_${record.userId}`,
      position: record.position,
      rotation: record.rotation || null,
      velocity: record.velocity || null,
      moving: !!record.moving
    }, record.ws);
    // 宠物跟随（骨架）：与玩家状态同频节流，不额外写 D1
    this.followPetOf(record);
    await this.maybePersistActor(record);
  }

  async handlePlayerAnimation(record, envelope) {
    const payload = envelope.payload || {};
    record.animation = String(payload.animation || "idle");
    this.broadcast(MESSAGE_TYPES.PLAYER_ANIMATION, {
      userId: record.userId,
      playerId: record.playerId || `p_${record.userId}`,
      animation: record.animation,
      sequence: Number(payload.sequence) || 0
    }, record.ws);
  }

  async handlePlayerAction(record, envelope) {
    const payload = envelope.payload || {};
    this.broadcast(MESSAGE_TYPES.PLAYER_ACTION, {
      userId: record.userId,
      playerId: record.playerId || `p_${record.userId}`,
      action: String(payload.action || "idle"),
      targetUserId: payload.targetUserId ? String(payload.targetUserId) : null,
      sequence: Number(payload.sequence) || 0
    }, record.ws);
  }

  /** 互动请求：转发给对方，**服务端不代替对方答应**。 */
  async handleInteractionRequest(record, envelope) {
    const payload = envelope.payload || {};
    const interactionId = String(payload.interactionId || "");
    const targetUserId = payload.targetUserId ? String(payload.targetUserId) : "";
    const target = targetUserId ? this.byUser.get(targetUserId) : null;
    if (!target) {
      this.sendTo(record.ws, MESSAGE_TYPES.INTERACTION_REJECTED, {
        interactionId,
        code: NET_CODES.NOT_JOINED,
        message: "对方不在线"
      });
      return;
    }
    this.sendTo(target.ws, MESSAGE_TYPES.INTERACTION_REQUEST, {
      interactionId,
      kind: String(payload.kind || ""),
      targetUserId: record.userId,
      targetEntityId: payload.targetEntityId ? String(payload.targetEntityId) : null
    });
    this.sendTo(record.ws, MESSAGE_TYPES.INTERACTION_ACCEPTED, { interactionId });
  }

  /**
   * 世界权威操作：复用 20.4A 的 executeBatch（幂等 + 两级 CAS）。
   * 成功后广播 world.delta；失败回 world.operation.rejected（带中文文案）。
   */
  async handleWorldCommand(record, envelope) {
    const commands = (envelope.payload && envelope.payload.commands) || [];
    const operationId = commands.length ? String(commands[0].operationId || "") : "";
    const ownership = record.ownership;
    if (!ownership) {
      this.sendTo(record.ws, MESSAGE_TYPES.WORLD_OPERATION_REJECTED, {
        operationId,
        code: NET_CODES.NOT_AUTHENTICATED,
        message: "尚未建立会话"
      });
      return;
    }
    const loaded = await world.loadOwnedWorld(this.env, ownership, null);
    if (!loaded.ok) {
      this.sendTo(record.ws, MESSAGE_TYPES.WORLD_OPERATION_REJECTED, {
        operationId,
        code: loaded.code || NET_CODES.NOT_MEMBER,
        message: loaded.message || netMessage(NET_CODES.NOT_MEMBER)
      });
      return;
    }
    const meta = loaded.meta;
    const stateRes = await store.getOrbit3World(this.env, meta.id);
    if (!stateRes.ok) {
      this.sendTo(record.ws, MESSAGE_TYPES.WORLD_OPERATION_REJECTED, {
        operationId,
        code: stateRes.code || NET_CODES.WORLD_STORE_UNAVAILABLE,
        message: stateRes.message || netMessage(NET_CODES.WORLD_STORE_UNAVAILABLE)
      });
      return;
    }
    const state = stateRes.world;
    // 角色位置真值（反传送）：用客户端刚上报的位置推进服务端记录
    const actorRes = await store.getActorState(this.env, meta.id, record.userId);
    const accepted = await world.acceptActorPosition(
      this.env,
      meta.id,
      record.userId,
      record.position || null,
      actorRes.actor,
      { world: state.world }
    );
    if (!accepted.ok) {
      this.sendTo(record.ws, MESSAGE_TYPES.WORLD_OPERATION_REJECTED, {
        operationId,
        code: accepted.code || NET_CODES.ACTOR_POSITION_UNKNOWN,
        message: accepted.message || netMessage(NET_CODES.ACTOR_POSITION_UNKNOWN)
      });
      return;
    }
    const result = await world.executeBatch(this.env, {
      batch: { commands },
      ownership,
      meta: { ...meta, revision: Number(state.revision) || 0 },
      world: state.world,
      actor: accepted.actor,
      now: this.now()
    });
    if (!result.ok) {
      this.sendTo(record.ws, MESSAGE_TYPES.WORLD_OPERATION_REJECTED, {
        operationId: result.operationId || operationId,
        code: result.code || NET_CODES.INTERNAL_ERROR,
        message: result.message || netMessage(NET_CODES.INTERNAL_ERROR)
      });
      return;
    }
    // 批次级成功，但单条命令可能被规则层拒绝 → 明确告诉发起者
    if (Array.isArray(result.rejected) && result.rejected.length) {
      const first = result.rejected[0];
      this.sendTo(record.ws, MESSAGE_TYPES.WORLD_OPERATION_REJECTED, {
        operationId: first.operationId || operationId,
        code: first.code || NET_CODES.INVALID_PAYLOAD,
        message: first.message || netMessage(NET_CODES.INVALID_PAYLOAD)
      });
    }
    this.worldRevision = Number(result.worldRevision) || this.worldRevision;
    // 世界真值变了 → 刷新位置边界检查用的缓存（state.world 已是落地后的最新状态）
    this.worldStateCache = state.world;
    this.worldStateAt = this.now();
    // 只把**真正落地**的格子广播出去（重复提交不会重复广播）
    const cells = this.cellsOf(commands, result.accepted);
    if (cells.length) {
      // 超限处理：截断 + 明确要求客户端整包重拉（**绝不静默丢格子**）
      const fitted = this.fitCells(cells, { operationId, actorUserId: record.userId });
      if (fitted.truncated) {
        this.markResync("delta-too-large", { droppedCells: cells.length - fitted.cells.length });
      }
      this.broadcast(MESSAGE_TYPES.WORLD_DELTA, {
        worldRevision: this.worldRevision,
        cells: fitted.cells,
        operationId,
        actorUserId: record.userId,
        truncated: fitted.truncated
      });
      if (fitted.truncated) {
        this.broadcast(MESSAGE_TYPES.WORLD_RESYNC, {
          worldId: this.worldId,
          worldRevision: this.worldRevision,
          resyncRequired: true,
          resyncReason: "delta-too-large"
        });
      }
    }
    const acceptedCells = this.fitCells(cells, { operationId }, MESSAGE_TYPES.WORLD_OPERATION_ACCEPTED);
    this.sendTo(record.ws, MESSAGE_TYPES.WORLD_OPERATION_ACCEPTED, {
      operationId,
      worldRevision: this.worldRevision,
      cells: acceptedCells.cells,
      truncated: acceptedCells.truncated
    });
    await this.persist();
  }

  /**
   * 内部广播：HTTP 建造成功后由 Worker 侧调用（见 fetch() 里的 /broadcast-delta 分支）。
   *
   * 这里**不重新执行**命令（权威执行已经在 HTTP 侧完成并落库），
   * 只负责把「已落地的格子」广播给房间里的所有连接，
   * 让对方客户端实时看到方块变化（规格 §11「双人共同建造」）。
   *
   * 安全：worldId 必须与本房间一致（跨世界广播直接拒绝）；
   *      且本入口没有对外路由，外部无法直接调用。
   */
  async handleInternalBroadcast(request) {
    let body = null;
    try {
      body = await request.json();
    } catch {
      return json({ ok: false, error: "bad-json" }, 400);
    }
    const worldId = String((body && body.worldId) || "");
    if (!this.worldId || !worldId || worldId !== this.worldId) {
      return json({ ok: false, error: "world-mismatch" }, 403);
    }
    const commands = Array.isArray(body.commands) ? body.commands : [];
    const accepted = Array.isArray(body.accepted) ? body.accepted : [];
    const cells = this.cellsOf(commands, accepted);
    if (!cells.length) return json({ ok: true, delivered: 0, cells: 0 });

    this.worldRevision = Number(body.worldRevision) || this.worldRevision;
    // 世界真值变了 → 位置边界检查用的缓存失效（重新读）
    this.worldStateCache = null;
    this.worldStateAt = 0;

    const operationId = String(body.operationId || (accepted[0] && accepted[0].operationId) || "");
    const actorUserId = String(body.actorUserId || "");
    const fitted = this.fitCells(cells, { operationId, actorUserId });
    if (fitted.truncated) {
      this.markResync("delta-too-large", { droppedCells: cells.length - fitted.cells.length });
    }
    this.broadcast(MESSAGE_TYPES.WORLD_DELTA, {
      worldRevision: this.worldRevision,
      cells: fitted.cells,
      operationId,
      actorUserId,
      truncated: fitted.truncated
    });
    if (fitted.truncated) {
      this.broadcast(MESSAGE_TYPES.WORLD_RESYNC, {
        worldId: this.worldId,
        worldRevision: this.worldRevision,
        resyncRequired: true,
        resyncReason: "delta-too-large"
      });
    }
    return json({
      ok: true,
      delivered: this.sockets.size,
      cells: fitted.cells.length,
      truncated: fitted.truncated
    });
  }

  /** 从命令里提取真正落地的格子。 */
  cellsOf(commands, accepted) {
    const byId = new Map();
    for (const cmd of commands) {
      if (cmd && cmd.operationId) byId.set(String(cmd.operationId), cmd);
    }
    const cells = [];
    for (const entry of accepted || []) {
      const cmd = byId.get(String(entry.operationId));
      if (!cmd || !cmd.target) continue;
      const blockId = entry.operationType === "removeBlock" ? 0 : Number(cmd.blockId);
      if (!Number.isInteger(blockId)) continue;
      cells.push({
        x: Number(cmd.target.x),
        y: Number(cmd.target.y),
        z: Number(cmd.target.z),
        blockId
      });
    }
    return cells;
  }

  /** 位置落库：按节流窗口写一次 orbit3_entities 的 actor 行。 */
  async maybePersistActor(record) {
    if (!record.position) return;
    const now = this.now();
    if (now - record.lastPersistAt < NET_CONFIG.playerStatePersistMs) return;
    record.lastPersistAt = now;
    try {
      const meta = await store.getWorldMeta(this.env, this.worldId);
      if (!meta.ok || !meta.meta) return;
      const actorRes = await store.getActorState(this.env, this.worldId, record.userId);
      await world.acceptActorPosition(
        this.env,
        this.worldId,
        record.userId,
        record.position,
        actorRes.actor,
        { now }
      );
    } catch {
      // 落库失败不影响实时流程（位置真值缺失时服务端会拒绝需要距离的操作）
    }
  }

  /** 复查：会话是否仍有效、情侣关系是否仍有效。 */
  async verifyStillMember(record) {
    try {
      if (record.sessionId && this.env && this.env.DB && typeof this.env.DB.prepare === "function") {
        const row = await this.env.DB
          .prepare("SELECT id, revoked_at, expires_at FROM sessions WHERE id = ?1")
          .bind(record.sessionId)
          .first();
        if (!row) return false;
        if (row.revoked_at) return false;
        if (row.expires_at && Number(row.expires_at) <= this.now()) return false;
      }
    } catch {
      return false;
    }
    try {
      const couple = await store.findActiveCouple(this.env, record.userId);
      if (!couple.ok) return false;
      const worldType = record.ownership ? record.ownership.worldType : "personal";
      if (worldType === "couple" && !couple.coupleId) return false;
      if (worldType === "couple" && record.ownership.coupleId
        && couple.coupleId !== record.ownership.coupleId) return false;
      return true;
    } catch {
      return false;
    }
  }

  // ------------------------------------------------------------
  // 断开
  // ------------------------------------------------------------

  async webSocketClose(ws, code, reason) {
    await this.ready;
    const record = this.sockets.get(ws);
    if (!record) return;
    this.sockets.delete(ws);
    if (this.byUser.get(record.userId) === record) this.byUser.delete(record.userId);
    const still = [...this.byUser.values()].some((item) => item.userId === record.userId);
    if (!still) {
      const player = this.players.get(record.userId);
      if (player) {
        player.online = false;
        // 记住断线时刻：超过 sessionResumeTtlMs 的恢复请求要视为新连接
        player.disconnectedAt = this.now();
      }
      this.disconnectedAt.set(record.userId, this.now());
      this.broadcast(MESSAGE_TYPES.PLAYER_LEAVE, { userId: record.userId });
      // P3：玩家离线时收走他的宠物（没有主人的宠物不该留在世界里）
      const petId = this.entityIdFor("pet", record.playerId || record.userId);
      this.removeEntity(petId);
    }
    this.broadcast(MESSAGE_TYPES.PLAYER_PRESENCE, { players: this.playerSnapshot() });
    await this.persist();
  }
}

export default WorldRoom;
