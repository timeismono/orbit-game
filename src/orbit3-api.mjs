// ============================================================
// ORBIT 3.0 · orbit3-api —— 服务端权威世界的 Worker 请求处理器
// ------------------------------------------------------------
// 端点一览（Lead 在 src/index.js 里接线，推荐直接接 dispatcher）：
//
//   新协议（protocol=orbit3-world/v1）
//   GET  /api/orbit3/world?protocol=orbit3-world/v1   -> 世界真值
//   POST /api/orbit3/world?protocol=orbit3-world/v1   -> 按需初始化世界
//   GET  /api/orbit3/world/deltas?since=<revision>    -> 增量区块
//   GET  /api/orbit3/world/status                    -> 世界状态
//   POST /api/orbit3/build                           -> 批量命令（权威校验）
//   POST /api/orbit3/demolition/start                -> 开始拆除会话
//   POST /api/orbit3/demolition/complete             -> 完成拆除（需到期会话）
//   POST /api/orbit3/demolition/cancel               -> 取消拆除会话
//   GET  /api/orbit3/operations/<operationId>        -> 操作状态查询
//
//   旧协议（无 protocol 字段的老客户端，保持向后兼容）
//   GET  /api/orbit3/world?worldId=xxx               -> 世界真值（情侣语义）
//   POST /api/orbit3/build                           -> {op,target,blockId}
//
// 统一约定：
//   - 鉴权：currentAuth -> 401 AUTH；归属不符 -> 403 NOT_MEMBER
//   - 失败体统一 { ok:false, error, message, code, ...extra }
//     （error 与 message 同文；message 是给 UI 直接显示的中文文案）
//   - 反伪造：请求体顶层与每条命令都过 validateBatchEnvelope
//   - 幂等：operationId 在世界内唯一（同内容复用结果，异内容 OPERATION_MISMATCH）
//   - 并发：worldRevision 全局游标 + targetRevision 局部游标
//   - 拆除：必须先 start 会话、服务端计时到期后才能 complete
//   - 降级：D1 未绑定 / 表不存在 -> 503 WORLD_STORE_UNAVAILABLE（不 500）
// ============================================================

import { json, currentAuth } from "./session.js";
import { TUNING } from "./engine3d/config/tuning.mjs";
import * as proto from "./orbit3-protocol.mjs";
import * as rules from "./orbit3-rules.mjs";
import * as store from "./orbit3-store.mjs";
import * as world from "./orbit3-world.mjs";

/** 请求体最大长度（字节）。 */
const MAX_BODY_BYTES = proto.MAX_BODY_BYTES || 64 * 1024;

/** 情侣成员校验（旧协议的语义；新协议走归属模型）。 */
async function memberOf(env, userId) {
  if (!env || !env.DB || typeof env.DB.prepare !== "function") return null;
  const row = await env.DB
    .prepare(
      "SELECT m.couple_id FROM couple_members m JOIN couple_spaces s ON s.id = m.couple_id " +
      "WHERE m.user_id = ?1 AND m.status = 'active' AND s.status = 'active'"
    )
    .bind(userId)
    .first();
  return row || null;
}

/** 错误码 -> HTTP 状态。 */
function statusForCode(code) {
  switch (code) {
    case proto.ORBIT3_CODES.AUTH: return 401;
    case proto.ORBIT3_CODES.NOT_MEMBER: return 403;
    case proto.ORBIT3_CODES.WORLD_NOT_FOUND: return 404;
    case proto.ORBIT3_CODES.CONFLICT:
    case proto.ORBIT3_CODES.TARGET_CONFLICT:
    case proto.ORBIT3_CODES.OPERATION_MISMATCH:
    case proto.ORBIT3_CODES.DUPLICATE_OPERATION:
    case proto.ORBIT3_CODES.REMOVAL_NOT_READY: return 409;
    case proto.ORBIT3_CODES.RATE_LIMITED: return 429;
    case proto.ORBIT3_CODES.WORLD_STORE_UNAVAILABLE: return 503;
    case proto.ORBIT3_CODES.SERVER: return 500;
    case proto.ORBIT3_CODES.METHOD: return 405;
    default: return 400;
  }
}

/**
 * 统一失败体：{ ok:false, error, message, code, ...extra }。
 * error 与 message 同文（前者兼容旧客户端，后者给 UI 直接显示）。
 */
function failDetail(code, message, extra = null, status = null) {
  const text = message || proto.orbit3Message(code) || code;
  const body = { ok: false, error: text, message: text, code };
  if (extra && typeof extra === "object") {
    for (const key of Object.keys(extra)) {
      if (extra[key] === undefined) continue;
      body[key] = extra[key];
    }
  }
  return json(body, status == null ? statusForCode(code) : status);
}

/** 领域层失败对象 -> HTTP 响应。 */
function failFrom(result, extra = null) {
  const merged = extra && typeof extra === "object" ? { ...result, ...extra } : result;
  return failDetail(result.code, result.message, merged);
}

/** 情侣默认世界 id（无请求指定时）。 */
function defaultWorldId(coupleId) {
  const safe = String(coupleId || "unknown").replace(/[^A-Za-z0-9_-]/g, "_");
  return `couple-${safe}`;
}

/** 是否走新协议（body.protocol / 查询参数 / 请求头）。 */
function wantsNewProtocol(request, body) {
  if (body && typeof body === "object" && body.protocol) {
    return body.protocol === proto.ORBIT3_PROTOCOL_VERSION;
  }
  try {
    const url = new URL(request.url);
    const q = url.searchParams.get("protocol");
    if (q) return q === proto.ORBIT3_PROTOCOL_VERSION;
  } catch { /* ignore */ }
  const header = request.headers && request.headers.get
    ? request.headers.get("x-orbit3-protocol")
    : null;
  return header === proto.ORBIT3_PROTOCOL_VERSION;
}

/** 读取并解析请求体（限长 + JSON 校验）。 */
async function readBody(request) {
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) {
    return { ok: false, code: proto.ORBIT3_CODES.LARGE, message: "请求体过大" };
  }
  let body = null;
  try {
    body = JSON.parse(text || "{}");
  } catch {
    return { ok: false, code: proto.ORBIT3_CODES.BAD_JSON, message: "请求体不是合法 JSON" };
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, code: proto.ORBIT3_CODES.INVALID_COMMAND, message: "请求体格式不对" };
  }
  return { ok: true, body };
}

// ------------------------------------------------------------
// 旧协议（兼容老客户端）
// ------------------------------------------------------------

/**
 * 解析并加载「服务端世界真值」（旧协议：情侣语义）。
 *
 * P5 安全修复（世界 id 抢占 / 跨情侣劫持）：
 *   1. **客户端不得决定正式世界归属** —— 只要请求带了 worldId 且它不是
 *      「当前情侣自己的默认世界 id（couple-<coupleId>）」，直接 403 NOT_MEMBER；
 *      不再拿它去 getOrbit3World / ensureOrbit3World（那会给人「按别人的 id
 *      建行、并盖上自己的 couple_id」的机会）。
 *   2. 不再「按 couple_id 反查任意 world 行」——世界 id 一律 = defaultWorldId(coupleId)。
 *   3. 归属仍要**严格相等**（couple_id 为空一律拒绝）。
 *
 * P6 安全收尾（共享开发世界默认关闭）：
 *   `dev-` / `local-` 前缀的世界属于「无归属共享命名空间」，正式环境是越权面，
 *   因此**默认拒绝**；只有 env.ORBIT3_DEV_WORLD === "1" 时才开放（本地开发/测试用
 *   `--var ORBIT3_DEV_WORLD:1` 打开）。
 */
async function resolveLegacyWorld(env, coupleId, requestedId) {
  const ownWorldId = defaultWorldId(coupleId);
  const wanted = typeof requestedId === "string" && requestedId.trim() ? requestedId.trim() : null;
  // dev / local 命名空间是「共享开发世界」，不属于任何情侣 →
  //   **默认拒绝**（正式环境不能留越权面）；只有 env.ORBIT3_DEV_WORLD === "1" 时才开放。
  const devNamespace = !!wanted && /^(dev|local)-/.test(wanted);
  const sharedDevWorld = devNamespace && world.isDevWorldAllowed(env);
  if (devNamespace && !sharedDevWorld) {
    return { ok: false, code: proto.ORBIT3_CODES.NOT_MEMBER, message: "开发世界未开放" };
  }
  if (wanted && wanted !== ownWorldId && !sharedDevWorld) {
    return { ok: false, code: proto.ORBIT3_CODES.NOT_MEMBER, message: "该世界不属于当前情侣" };
  }
  const worldId = wanted || ownWorldId;
  let loaded = await store.getOrbit3World(env, worldId);
  if (!loaded.ok && loaded.code === store.WORLD_NOT_FOUND) {
    // 共享开发世界不挂情侣（谁都能用，但谁也不能「占为己有」）
    const ensured = await store.ensureOrbit3World(env, {
      worldId,
      coupleId: sharedDevWorld ? null : coupleId,
      worldType: sharedDevWorld ? "dev" : null
    });
    if (!ensured.ok) return ensured;
    loaded = await store.getOrbit3World(env, worldId);
  }
  if (!loaded.ok) return loaded;
  // 归属校验：有情侣归属必须严格相等；无归属的行只有共享开发世界才允许
  const rowCouple = String(loaded.world.coupleId || "");
  if (rowCouple) {
    if (rowCouple !== String(coupleId)) {
      return { ok: false, code: proto.ORBIT3_CODES.NOT_MEMBER, message: "该世界不属于当前情侣" };
    }
  } else if (!sharedDevWorld) {
    // 无主世界一律拒绝（只有共享开发世界例外）
    return { ok: false, code: proto.ORBIT3_CODES.NOT_MEMBER, message: "该世界不属于当前情侣" };
  }
  return loaded;
}

/** 世界真值的统一序列化。 */
function serializeWorld(state, extra = {}) {
  const chunks = [];
  for (const chunk of state.world.chunks.values()) {
    chunks.push({
      cx: chunk.coord.x,
      cy: chunk.coord.y,
      cz: chunk.coord.z,
      data: store.encodeChunkBase64(chunk.data)
    });
  }
  const entities = [];
  for (const [entityId, ent] of state.entities.entries()) {
    entities.push({ entity_id: entityId, kind: ent.kind, state: ent.state });
  }
  return {
    worldId: state.worldId,
    coupleId: state.coupleId,
    format: state.format,
    seed: state.seed,
    revision: state.revision,
    size: { x: state.world.sizeX, y: state.world.sizeY, z: state.world.sizeZ },
    chunks,
    entities,
    ...extra
  };
}

// ------------------------------------------------------------
// 公共：鉴权 + 归属 + 世界加载（新协议）
// ------------------------------------------------------------

/** 鉴权 -> 归属解析。 */
async function requireOwnership(request, env) {
  const auth = await currentAuth(request, env);
  if (!auth) {
    return { ok: false, response: failDetail(proto.ORBIT3_CODES.AUTH) };
  }
  const own = await world.resolveOwnership(env, auth);
  if (!own.ok) {
    return { ok: false, response: failFrom(own) };
  }
  return { ok: true, auth, ownership: own.ownership };
}

/** 加载世界元信息 + 体素状态。 */
async function loadWorldState(env, worldId) {
  const meta = await store.getWorldMeta(env, worldId);
  if (!meta.ok) return meta;
  if (!meta.meta) {
    return { ok: false, code: proto.ORBIT3_CODES.WORLD_NOT_FOUND, message: "找不到这个世界" };
  }
  const state = await store.getOrbit3World(env, worldId);
  if (!state.ok) return state;
  return { ok: true, meta: meta.meta, state: state.world };
}

/** 从请求体里取客户端上报的角色位置。 */
function pickActorPosition(body, commands) {
  if (body && body.actorPosition && typeof body.actorPosition === "object") {
    return body.actorPosition;
  }
  const list = Array.isArray(commands) ? commands : [];
  for (const cmd of list) {
    if (cmd && cmd.actorPosition && typeof cmd.actorPosition === "object") return cmd.actorPosition;
  }
  return null;
}

// ------------------------------------------------------------
// GET /api/orbit3/world
// ------------------------------------------------------------

/**
 * GET /api/orbit3/world —— 拉取服务端世界真值。
 * - 新协议（protocol=orbit3-world/v1）：归属模型（情侣 / 个人 / dev）。
 * - 旧协议：情侣语义（保持兼容）。
 */
export async function handleOrbit3World(request, env, ctx = {}) {
  const method = (ctx.method || request.method || "GET").toUpperCase();
  if (!env || !env.DB || typeof env.DB.prepare !== "function") {
    return failDetail(proto.ORBIT3_CODES.WORLD_STORE_UNAVAILABLE, "D1 未绑定，无法读取服务端世界");
  }
  let requestedId = null;
  try {
    const url = new URL(request.url);
    requestedId = url.searchParams.get("worldId");
  } catch { requestedId = null; }

  try {
    if (wantsNewProtocol(request, null)) {
      if (method === "POST") return handleOrbit3WorldInit(request, env, ctx);
      if (method !== "GET") return failDetail(proto.ORBIT3_CODES.METHOD, null, null, 405);
      return newWorldGet(request, env, requestedId);
    }
    if (method !== "GET") return failDetail(proto.ORBIT3_CODES.METHOD, null, null, 405);
    return legacyWorldGet(request, env, requestedId);
  } catch (err) {
    return failDetail(proto.ORBIT3_CODES.SERVER, null, null, 500);
  }
}

/** 旧协议：世界真值（情侣语义）。 */
async function legacyWorldGet(request, env, requestedId) {
  const auth = await currentAuth(request, env);
  if (!auth) return failDetail(proto.ORBIT3_CODES.AUTH);
  const member = await memberOf(env, auth.user.id);
  if (!member) return failDetail(proto.ORBIT3_CODES.NOT_MEMBER, "匹配之后才能一起布置");
  const loaded = await resolveLegacyWorld(env, member.couple_id, requestedId);
  if (!loaded.ok) return failFrom(loaded);
  return json({ ok: true, world: serializeWorld(loaded.world) });
}

/** 新协议：世界真值（归属模型）。 */
async function newWorldGet(request, env, requestedId) {
  const own = await requireOwnership(request, env);
  if (!own.ok) return own.response;
  const loaded = await world.loadOwnedWorld(env, own.ownership, requestedId || null);
  if (!loaded.ok) return failFrom(loaded);
  const stateRes = await loadWorldState(env, loaded.meta.id);
  if (!stateRes.ok) return failFrom(stateRes);
  return json({
    ok: true,
    protocol: proto.ORBIT3_PROTOCOL_VERSION,
    world: serializeWorld(stateRes.state, {
      worldType: String(loaded.meta.world_type || ""),
      ownerUserId: String(loaded.meta.owner_user_id || ""),
      generatorVersion: String(loaded.meta.generator_version || ""),
      schemaVersion: Number(loaded.meta.schema_version) || 0,
      status: String(loaded.meta.status || "active")
    })
  });
}

// ------------------------------------------------------------
// POST /api/orbit3/world  -> 按需初始化
// ------------------------------------------------------------

/** POST /api/orbit3/world —— 按需初始化世界（双方同时进入不会重复创建）。 */
export async function handleOrbit3WorldInit(request, env, ctx = {}) {
  const method = (ctx.method || request.method || "POST").toUpperCase();
  if (method !== "POST") return failDetail(proto.ORBIT3_CODES.METHOD, null, null, 405);
  if (!env || !env.DB || typeof env.DB.prepare !== "function") {
    return failDetail(proto.ORBIT3_CODES.WORLD_STORE_UNAVAILABLE, "D1 未绑定，无法初始化世界");
  }
  try {
    const own = await requireOwnership(request, env);
    if (!own.ok) return own.response;
    const bodyRes = await readBody(request);
    if (!bodyRes.ok) return failDetail(bodyRes.code, bodyRes.message);
    const body = bodyRes.body;
    if (proto.isUntrustedPayload(body)) {
      return failDetail(proto.ORBIT3_CODES.UNTRUSTED, "请求里带了不该由客户端提供的字段");
    }
    const loaded = await world.loadOwnedWorld(env, own.ownership, body.worldId || null);
    if (!loaded.ok) return failFrom(loaded);
    return json({
      ok: true,
      protocol: proto.ORBIT3_PROTOCOL_VERSION,
      created: !!loaded.created,
      world: {
        worldId: loaded.meta.id,
        worldType: String(loaded.meta.world_type || ""),
        coupleId: String(loaded.meta.couple_id || ""),
        ownerUserId: String(loaded.meta.owner_user_id || ""),
        seed: loaded.meta.seed,
        revision: Number(loaded.meta.revision) || 0,
        status: String(loaded.meta.status || "active"),
        generatorVersion: String(loaded.meta.generator_version || ""),
        schemaVersion: Number(loaded.meta.schema_version) || 0
      }
    });
  } catch (err) {
    return failDetail(proto.ORBIT3_CODES.SERVER, null, null, 500);
  }
}

// ------------------------------------------------------------
// GET /api/orbit3/world/deltas
// ------------------------------------------------------------

/**
 * 从操作账本的 payload 里还原「这一条操作改了哪些格子」。
 *
 * payload 是客户端发来的那条 WorldCommand（协议层原样记账）：
 *   - placeBlock  -> cells: [{x,y,z,blockId}]
 *   - removeBlock -> cells: [{x,y,z,blockId:0}]（拆掉 = 该格变空）
 *   - rotateBlock -> rotations: [{x,y,z,rotation}]（朝向不进方块数据）
 */
function cellsFromOperationPayload(payload, operationType) {
  const out = { cells: [], rotations: [] };
  if (!payload || typeof payload !== "object") return out;
  const t = payload.target || payload.cell || null;
  if (!t) return out;
  const x = Number(t.x), y = Number(t.y), z = Number(t.z);
  if (!Number.isInteger(x) || !Number.isInteger(y) || !Number.isInteger(z)) return out;
  const type = String(operationType || payload.operationType || "");
  if (type === "rotateBlock" || type === "rotate") {
    const rotation = Number(payload.rotation);
    out.rotations.push({ x, y, z, rotation: Number.isInteger(rotation) ? rotation : 0 });
    return out;
  }
  if (type === "removeBlock" || type === "remove") {
    out.cells.push({ x, y, z, blockId: 0 });
    return out;
  }
  const blockId = Number(payload.blockId);
  out.cells.push({ x, y, z, blockId: Number.isInteger(blockId) ? blockId : 0 });
  return out;
}

/**
 * GET /api/orbit3/world/deltas?since=<worldRevision>[&until=<worldRevision>]
 *
 * **20.4B 修好了 20.4A 遗留的游标语义错误**：
 * `orbit3_chunks.revision` 是**每个区块自己的局部计数器**，不是全局
 * worldRevision，所以不能拿它和全局游标比较（20.4A 的实现正是错的，
 * 会漏块也会多传块）。正确来源是操作账本
 * `orbit3_operations.resulting_revision`（= 该次落盘后的全局 worldRevision）。
 *
 * 返回两种增量形状，客户端按需要取用：
 *   - `operations` / `deltas`（别名）：**逐格**增量，最精确、体积最小；
 *   - `chunks`：**受影响区块的最新整块数据**（冷启动/大跨度补齐用）。
 *
 * 若账本里最早还留着的游标已经大于 `since + 1`，说明中间有改动已被
 * 7 天保留窗口裁掉 → `resyncRequired: true`，客户端必须整包重拉。
 */
export async function handleOrbit3WorldDeltas(request, env, ctx = {}) {
  const method = (ctx.method || request.method || "GET").toUpperCase();
  if (method !== "GET") return failDetail(proto.ORBIT3_CODES.METHOD, null, null, 405);
  if (!env || !env.DB || typeof env.DB.prepare !== "function") {
    return failDetail(proto.ORBIT3_CODES.WORLD_STORE_UNAVAILABLE, "D1 未绑定，无法读取增量");
  }
  try {
    const own = await requireOwnership(request, env);
    if (!own.ok) return own.response;
    let since = 0;
    let untilRaw = null;
    let requestedId = null;
    try {
      const url = new URL(request.url);
      since = Number(url.searchParams.get("since") || 0) || 0;
      const untilParam = url.searchParams.get("until");
      untilRaw = untilParam === null || untilParam === "" ? null : Number(untilParam);
      requestedId = url.searchParams.get("worldId");
    } catch { /* ignore */ }
    const loaded = await world.loadOwnedWorld(env, own.ownership, requestedId || null);
    if (!loaded.ok) return failFrom(loaded);
    const worldId = loaded.meta.id;
    const currentRevision = Number(loaded.meta.revision) || 0;
    const until = Number.isFinite(Number(untilRaw)) && untilRaw !== null
      ? Math.min(Number(untilRaw), currentRevision)
      : currentRevision;

    const ops = await store.listOperationsSince(env, worldId, since, until);
    if (!ops.ok) return failFrom(ops);
    const earliest = await store.earliestOperationRevision(env, worldId);
    const earliestRevision = earliest && earliest.ok ? earliest.earliestRevision : null;
    // 游标缺口：since 之后最早的改动已经不在账本里了。
    const resyncRequired = earliestRevision !== null && earliestRevision > since + 1;

    const operations = [];
    const coords = new Map();
    // 每个区块「内容对应的全局版本」= 账本里最后改动该区块的那次操作的结果版本。
    // 注意：orbit3_chunks.revision 是**区块局部计数器**，不能拿来判断全局新旧。
    const chunkRevision = new Map();
    const chunkCoord = (x, y, z, revision) => {
      const cx = Math.floor(x / store.ORBIT3_CHUNK_SIZE);
      const cy = Math.floor(y / store.ORBIT3_CHUNK_SIZE);
      const cz = Math.floor(z / store.ORBIT3_CHUNK_SIZE);
      const key = `${cx},${cy},${cz}`;
      if (!coords.has(key)) {
        coords.set(key, { cx, cy, cz });
      }
      const prev = chunkRevision.get(key);
      if (prev === undefined || Number(revision) > prev) {
        chunkRevision.set(key, Number(revision) || 0);
      }
    };
    for (const op of ops.operations || []) {
      const { cells, rotations } = cellsFromOperationPayload(op.payload, op.operationType);
      for (const c of cells) chunkCoord(c.x, c.y, c.z, op.resultingRevision);
      for (const r of rotations) chunkCoord(r.x, r.y, r.z, op.resultingRevision);
      operations.push({
        operationId: op.operationId,
        actorUserId: op.actorUserId,
        operationType: op.operationType,
        resultingRevision: op.resultingRevision,
        createdAt: op.createdAt,
        cells,
        rotations
      });
    }
    const chunkList = await store.listChunksByCoords(env, worldId, [...coords.values()]);
    if (!chunkList.ok) return failFrom(chunkList);
    // 给每个区块带上「这份数据对应的全局版本」，客户端据此判断能否安全套用。
    const chunks = (chunkList.chunks || []).map((c) => ({
      ...c,
      worldRevision: chunkRevision.get(`${c.cx},${c.cy},${c.cz}`) ?? null
    }));

    return json({
      ok: true,
      protocol: proto.ORBIT3_PROTOCOL_VERSION,
      worldId,
      worldRevision: currentRevision,
      since,
      until,
      resyncRequired,
      resyncReason: resyncRequired ? "增量链有缺口，请整包重拉世界" : "",
      operations,
      // 别名：兼容不同客户端对「增量列表」的命名习惯
      deltas: operations,
      // 受影响区块的**当前整块内容**（服务端当前版本）。
      // 每项带 worldRevision = 该区块内容对应的全局版本（= 最后改动它的操作的
      // resulting_revision）。客户端只有在本地游标 >= 该版本时才可直接套用，
      // 否则会「跳版本」；默认只在整包重拉路径使用。
      chunks
    });
  } catch (err) {
    return failDetail(proto.ORBIT3_CODES.SERVER, null, null, 500);
  }
}

// ------------------------------------------------------------
// POST /api/orbit3/position
// ------------------------------------------------------------

/**
 * 位置上报体里绝对不允许出现的字段（身份与归属一律由服务端从会话推导）。
 *
 * 注意：**worldId 允许出现**（客户端 remote-provider 会带上服务端下发的 worldId），
 * 但它只用于「收紧校验」——必须等于服务端自己推导出来的那个世界，
 * 否则一律 NOT_MEMBER（见下方 loadOwnedWorld 调用处）。
 */
const POSITION_FORBIDDEN_FIELDS = [
  "userId", "user_id", "actorUserId", "actor_user_id", "ownerUserId", "owner_user_id",
  "coupleId", "couple_id", "worldType", "world_type",
  "seed", "revision", "worldRevision", "startedAt", "durationMs"
];

/**
 * POST /api/orbit3/position —— 角色位置上报（remote-provider 每 2s 调用）。
 *
 * 请求体：{ position: {x, y, z} }（**不接受任何 userId / worldId 字段**：
 * 用户与世界归属一律由服务端从登录会话 + 真实情侣关系推导）。
 *
 * 位置**不是可信证据**：只有通过速度约束（位移 ≤ 速度 × 经过时间 + 容差）
 * 才被接受为新的服务端真值（反传送），记录落在
 * orbit3_entities（entity_id = `actor:<userId>`，kind = 'actor'）。
 *
 * 响应：{ ok:true, position:{x,y,z}, worldRevision }
 */
export async function handleOrbit3Position(request, env, ctx = {}) {
  const method = (ctx.method || request.method || "POST").toUpperCase();
  if (method !== "POST") return failDetail(proto.ORBIT3_CODES.METHOD, null, null, 405);
  if (!env || !env.DB || typeof env.DB.prepare !== "function") {
    return failDetail(proto.ORBIT3_CODES.WORLD_STORE_UNAVAILABLE, "D1 未绑定，无法记录角色位置");
  }
  try {
    // 鉴权前置：未登录一律 401，**不先碰请求体**（与 /build、/demolition/* 等端点一致）。
    // 位置上报虽然不是敏感写入，但保持同一套「先鉴权后解析」口径，避免未登录探测到
    // 校验细节（400 vs 401 的差异本身就是信息）。
    const own = await requireOwnership(request, env);
    if (!own.ok) return own.response;

    const parsed = await readBody(request);
    if (!parsed.ok) return failDetail(parsed.code, parsed.message);
    const body = parsed.body;

    // 顶层反伪造：身份字段一律不接受
    for (const field of POSITION_FORBIDDEN_FIELDS) {
      if (Object.prototype.hasOwnProperty.call(body, field)) {
        return failDetail(proto.ORBIT3_CODES.UNTRUSTED, "请求里不能带身份或归属字段");
      }
    }
    const claimed = body.position;
    if (!claimed || typeof claimed !== "object" || Array.isArray(claimed)) {
      return failDetail(proto.ORBIT3_CODES.INVALID_TARGET, "缺少位置数据");
    }
    const raw = [claimed.x, claimed.y, claimed.z];
    if (!raw.every((v) => typeof v === "number" && Number.isFinite(v))) {
      return failDetail(proto.ORBIT3_CODES.INVALID_TARGET, "位置坐标必须是有限数字");
    }
    const nums = raw;

    // 归属（情侣 / 个人）-> 服务端自行决定属于哪个世界

    // 客户端带的 worldId 只用于收紧校验：必须等于服务端推导出来的世界（P5）
    const requestedWorldId = typeof body.worldId === "string" && body.worldId.trim()
      ? body.worldId.trim()
      : null;
    const loaded = await world.loadOwnedWorld(env, own.ownership, requestedWorldId);
    if (!loaded.ok) return failFrom(loaded);

    const stateRes = await loadWorldState(env, loaded.meta.id);
    if (!stateRes.ok) return failFrom(stateRes);

    const actorRes = await store.getActorState(env, loaded.meta.id, own.auth.user.id);
    if (!actorRes.ok) return failFrom(actorRes);

    const accepted = await world.acceptActorPosition(
      env,
      loaded.meta.id,
      own.auth.user.id,
      { x: nums[0], y: nums[1], z: nums[2] },
      actorRes.actor,
      { world: stateRes.state.world }
    );
    if (!accepted.ok) return failFrom(accepted);

    return json({
      ok: true,
      protocol: proto.ORBIT3_PROTOCOL_VERSION,
      worldId: loaded.meta.id,
      position: accepted.actor.position,
      worldRevision: Number(loaded.meta.revision) || 0
    });
  } catch (err) {
    return failDetail(proto.ORBIT3_CODES.SERVER, null, null, 500);
  }
}

// ------------------------------------------------------------
// GET /api/orbit3/world/status
// ------------------------------------------------------------

/** GET /api/orbit3/world/status —— 世界状态（revision / 归属 / 存活统计）。 */
export async function handleOrbit3WorldStatus(request, env, ctx = {}) {
  const method = (ctx.method || request.method || "GET").toUpperCase();
  if (method !== "GET") return failDetail(proto.ORBIT3_CODES.METHOD, null, null, 405);
  if (!env || !env.DB || typeof env.DB.prepare !== "function") {
    return failDetail(proto.ORBIT3_CODES.WORLD_STORE_UNAVAILABLE, "D1 未绑定，无法读取状态");
  }
  try {
    const own = await requireOwnership(request, env);
    if (!own.ok) return own.response;
    const loaded = await world.loadOwnedWorld(env, own.ownership, null);
    if (!loaded.ok) return failFrom(loaded);
    const meta = loaded.meta;
    return json({
      ok: true,
      protocol: proto.ORBIT3_PROTOCOL_VERSION,
      worldId: meta.id,
      worldRevision: Number(meta.revision) || 0,
      worldType: String(meta.world_type || ""),
      status: String(meta.status || "active"),
      generatorVersion: String(meta.generator_version || ""),
      schemaVersion: Number(meta.schema_version) || 0,
      serverTime: Date.now()
    });
  } catch (err) {
    return failDetail(proto.ORBIT3_CODES.SERVER, null, null, 500);
  }
}

// ------------------------------------------------------------
// POST /api/orbit3/build
// ------------------------------------------------------------

/**
 * POST /api/orbit3/build —— 提交批量命令（服务端权威校验）。
 *
 * 新协议请求体：
 *   { protocol:"orbit3-world/v1", worldId?:string, actorPosition?:{x,y,z},
 *     commands:[ { protocol, operationId, operationType:"placeBlock"|"removeBlock"|"rotateBlock",
 *                  target:{x,y,z}, blockId?, rotation?, expectedTargetVersion? } ] }
 *
 * 旧协议请求体（兼容）：
 *   { worldId?:string, revision?:number,
 *     commands:[ { op:"place"|"remove"|"interact", target:{x,y,z}, blockId?:number } ] }
 */
export async function handleOrbit3Build(request, env, ctx = {}) {
  const method = (ctx.method || request.method || "POST").toUpperCase();
  if (method !== "POST") return failDetail(proto.ORBIT3_CODES.METHOD, null, null, 405);
  if (!env || !env.DB || typeof env.DB.prepare !== "function") {
    return failDetail(proto.ORBIT3_CODES.WORLD_STORE_UNAVAILABLE, "D1 未绑定，无法处理 3D 建造请求");
  }
  try {
    // P5：**鉴权先于请求体校验** —— 未登录一律 401（不再因为命令形状不对而 400）
    const preAuth = await currentAuth(request, env);
    if (!preAuth) return failDetail(proto.ORBIT3_CODES.AUTH);
    const bodyRes = await readBody(request);
    if (!bodyRes.ok) return failDetail(bodyRes.code, bodyRes.message);
    const body = bodyRes.body;
    if (wantsNewProtocol(request, body)) {
      return newBuild(request, env, body);
    }
    return legacyBuild(request, env, body);
  } catch (err) {
    return failDetail(proto.ORBIT3_CODES.SERVER, null, null, 500);
  }
}

/** 新协议：批量命令。 */
async function newBuild(request, env, body) {
  // 顶层反伪造 + 条数上限 + 每条命令形状
  const envelope = proto.validateBatchEnvelope(body);
  if (!envelope.ok) return failDetail(envelope.code, envelope.message);

  const own = await requireOwnership(request, env);
  if (!own.ok) return own.response;

  const loaded = await world.loadOwnedWorld(env, own.ownership, body.worldId || null);
  if (!loaded.ok) return failFrom(loaded);

  const stateRes = await loadWorldState(env, loaded.meta.id);
  if (!stateRes.ok) return failFrom(stateRes);
  const state = stateRes.state;

  // 角色位置真值（反传送）
  const actorRes = await store.getActorState(env, loaded.meta.id, own.auth.user.id);
  if (!actorRes.ok) return failFrom(actorRes);
  const claimed = pickActorPosition(body, envelope.commands);
  const accepted = await world.acceptActorPosition(
    env,
    loaded.meta.id,
    own.auth.user.id,
    claimed,
    actorRes.actor,
    { world: state.world }
  );
  if (!accepted.ok) return failFrom(accepted);
  if (!accepted.actor.position) {
    return failDetail(proto.ORBIT3_CODES.ACTOR_POSITION_UNKNOWN, "服务端尚未记录角色位置");
  }

  const meta = { ...loaded.meta, revision: Number(state.revision) || 0 };
  const result = await executeBatchWithRebase(env, {
    worldId: loaded.meta.id,
    userId: own.auth.user.id,
    ownership: own.ownership,
    batch: body,
    actor: accepted.actor,
    meta,
    world: state.world
  });
  if (!result.ok) return failFrom(result);
  return json(proto.buildWorldResponse(result));
}

/** 并发重基（rebase）最大尝试次数。 */
const MAX_REBASE_ATTEMPTS = 3;

/**
 * 执行一批命令。
 *
 * 契约 §3：worldRevision 是全局游标，targetRevision 才是局部冲突依据。
 * 因此当「别的客户端在别处改了世界」导致乐观锁失败时，
 * **不能**直接判客户端的合法操作失败——应当重新读取世界真值后重试；
 * 只有「同一格被改动」才会由目标版本校验（TARGET_CONFLICT）拒绝。
 */
async function executeBatchWithRebase(env, ctx) {
  let meta = ctx.meta;
  let voxelWorld = ctx.world;   // 注意：不要用 `world` 命名，会遮蔽同名的模块导入
  let actor = ctx.actor;
  let result = null;
  for (let attempt = 0; attempt < MAX_REBASE_ATTEMPTS; attempt += 1) {
    result = await world.executeBatch(env, {
      batch: ctx.batch,
      ownership: ctx.ownership,
      meta: { ...meta, revision: Number(meta.revision) || 0 },
      world: voxelWorld,
      actor
    });
    if (result.ok || result.code !== proto.ORBIT3_CODES.CONFLICT) break;
    if (attempt === MAX_REBASE_ATTEMPTS - 1) break;

    // 重新读取世界真值（区块 + 版本）后重试
    const reloaded = await loadWorldState(env, ctx.worldId);
    if (!reloaded.ok) return result;
    const actorRes = await store.getActorState(env, ctx.worldId, ctx.userId);
    if (!actorRes.ok) return result;
    meta = { ...reloaded.meta, revision: Number(reloaded.state.revision) || 0 };
    voxelWorld = reloaded.state.world;
    if (actorRes.actor && actorRes.actor.position) actor = actorRes.actor;
  }
  // ------------------------------------------------------------------
  // 实时广播：HTTP 建造成功后，把「已落地的命令 + 权威结果」交给房间 DO，
  // 由房间统一广播 world.delta → 对方客户端实时看到方块变化。
  //
  // 广播失败**绝不影响**已经成功的建造（建造早已落库），
  // 客户端仍可通过 GET /api/orbit3/world/deltas 补齐。
  // ------------------------------------------------------------------
  if (result && result.ok) {
    await notifyRoomOfWorldChange(env, ctx.worldId, {
      commands: (ctx.batch && ctx.batch.commands) || [],
      accepted: result.accepted || [],
      worldRevision: result.worldRevision,
      operationId: (result.accepted && result.accepted[0] && result.accepted[0].operationId) || "",
      actorUserId: ctx.userId
    });
  }
  return result;
}

/**
 * 通知房间 DO 广播一次世界变更（内部通道，见 src/world-room.js 的 /broadcast-delta）。
 *
 * - 没有 WORLD_ROOMS 绑定（本地旧配置）→ 安静跳过；
 * - 房间不存在 / 没人在线 → 安静跳过；
 * - 任何异常都不抛出（**不能因为广播失败让建造变成失败**）。
 */
async function notifyRoomOfWorldChange(env, worldId, payload) {
  try {
    const binding = env && env.WORLD_ROOMS;
    if (!binding || typeof binding.idFromName !== "function" || !worldId) {
      return { ok: false, skipped: "no-room-binding" };
    }
    const stub = binding.get(binding.idFromName(worldId));
    const res = await stub.fetch("https://world-room.internal/broadcast-delta", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ worldId, ...payload })
    });
    return { ok: !!res && res.ok, status: res ? res.status : null };
  } catch (err) {
    return { ok: false, error: String((err && err.message) || err) };
  }
}

/** 旧协议：批量命令（兼容老客户端）。 */
async function legacyBuild(request, env, body) {
  const auth = await currentAuth(request, env);
  if (!auth) return failDetail(proto.ORBIT3_CODES.AUTH);
  const member = await memberOf(env, auth.user.id);
  if (!member) return failDetail(proto.ORBIT3_CODES.NOT_MEMBER, "匹配之后才能一起布置");

  const commands = Array.isArray(body.commands)
    ? body.commands
    : (body.command ? [body.command] : []);
  if (!commands.length) return failDetail(proto.ORBIT3_CODES.INVALID_COMMAND, "没有要执行的命令");
  if (commands.length > proto.MAX_COMMANDS_PER_BATCH) {
    return failDetail(proto.ORBIT3_CODES.LARGE, `一次最多提交 ${proto.MAX_COMMANDS_PER_BATCH} 条命令`);
  }

  const loaded = await resolveLegacyWorld(env, member.couple_id, body.worldId);
  if (!loaded.ok) return failFrom(loaded);
  const state = loaded.world;

  const actorRes = await store.getActorState(env, state.worldId, auth.user.id);
  if (!actorRes.ok) return failFrom(actorRes);
  const claimed = body.position
    || (commands.find((c) => c && c.position) || {}).position
    || null;
  const accepted = await world.acceptActorPosition(
    env,
    state.worldId,
    auth.user.id,
    claimed,
    actorRes.actor,
    { world: state.world }
  );
  if (!accepted.ok) return failFrom(accepted);
  const actor = accepted.actor;
  if (!actor.position) {
    return failDetail(proto.ORBIT3_CODES.ACTOR_POSITION_UNKNOWN, "服务端尚未记录角色位置");
  }

  const now = Date.now();
  const edits = [];
  const applied = [];
  for (const cmd of commands) {
    const verdict = rules.validateOrbit3Command(cmd, {
      world: state.world,
      actor,
      range: TUNING.range,
      bedrock: TUNING.bedrock,
      now
    });
    if (!verdict.ok) return failDetail(verdict.code, verdict.message);

    const target = rules.normalizeTarget(cmd);
    if (!target) return failDetail(proto.ORBIT3_CODES.INVALID_TARGET, "目标坐标非法");
    if (cmd.op === "remove") {
      const gate = await gateRemoval(env, state.worldId, auth.user.id, target, state.world, now);
      if (!gate.ok) {
        return failDetail(gate.code, gate.message, {
          requiredSeconds: gate.requiredSeconds,
          elapsedSeconds: gate.elapsedSeconds
        });
      }
    }
    if (cmd.op === "place") {
      edits.push({ x: target.x, y: target.y, z: target.z, blockId: Number(cmd.blockId) });
    } else if (cmd.op === "remove") {
      edits.push({ x: target.x, y: target.y, z: target.z, blockId: 0 });
    }
    applied.push({
      op: cmd.op,
      target,
      blockId: cmd.op === "place" ? Number(cmd.blockId) : 0
    });
  }

  const expectedRevision = Number.isFinite(Number(body.revision))
    ? Number(body.revision)
    : state.revision;
  const result = await store.applyOrbit3Edits(env, {
    worldId: state.worldId,
    expectedRevision,
    edits,
    state
  });
  if (!result.ok) return failFrom(result);

  for (const item of applied) {
    if (item.op !== "remove") continue;
    await store.completePendingRemoval(
      env,
      state.worldId,
      auth.user.id,
      `${item.target.x},${item.target.y},${item.target.z}`
    );
  }

  return json({ ok: true, revision: result.revision, applied });
}

// ------------------------------------------------------------
// 拆除会话端点
// ------------------------------------------------------------

/**
 * POST /api/orbit3/demolition/start —— 开始一次拆除会话。
 *
 * 请求体：{ worldId?:string, target:{x,y,z}, actorPosition?:{x,y,z} }
 * 响应：  { ok:true, sessionId, blockId, requiredSeconds, earliestCompleteAt, expiresAt }
 *
 * 服务端记录方块类型与最早允许完成时间（**服务端时钟**，客户端上报耗时不可信）。
 */
export async function handleOrbit3DemolitionStart(request, env, ctx = {}) {
  const method = (ctx.method || request.method || "POST").toUpperCase();
  if (method !== "POST") return failDetail(proto.ORBIT3_CODES.METHOD, null, null, 405);
  if (!env || !env.DB || typeof env.DB.prepare !== "function") {
    return failDetail(proto.ORBIT3_CODES.WORLD_STORE_UNAVAILABLE, "D1 未绑定，无法开始拆除");
  }
  try {
    const own = await requireOwnership(request, env);
    if (!own.ok) return own.response;
    const bodyRes = await readBody(request);
    if (!bodyRes.ok) return failDetail(bodyRes.code, bodyRes.message);
    const body = bodyRes.body;
    if (proto.isUntrustedPayload(body)) {
      return failDetail(proto.ORBIT3_CODES.UNTRUSTED, "请求里带了不该由客户端提供的字段");
    }
    const target = proto.normalizeTarget(body.target || body);
    if (!target) return failDetail(proto.ORBIT3_CODES.INVALID_TARGET, "目标坐标非法");

    const loaded = await world.loadOwnedWorld(env, own.ownership, body.worldId || null);
    if (!loaded.ok) return failFrom(loaded);
    const stateRes = await loadWorldState(env, loaded.meta.id);
    if (!stateRes.ok) return failFrom(stateRes);

    const actorRes = await store.getActorState(env, loaded.meta.id, own.auth.user.id);
    if (!actorRes.ok) return failFrom(actorRes);
    const accepted = await world.acceptActorPosition(
      env,
      loaded.meta.id,
      own.auth.user.id,
      pickActorPosition(body, []),
      actorRes.actor,
      { world: stateRes.state.world }
    );
    if (!accepted.ok) return failFrom(accepted);

    const started = await world.startDemolitionSession(env, {
      worldId: loaded.meta.id,
      actorUserId: own.auth.user.id,
      world: stateRes.state.world,
      actor: accepted.actor,
      target,
      now: Date.now()
    });
    if (!started.ok) return failFrom(started);
    return json({
      ok: true,
      protocol: proto.ORBIT3_PROTOCOL_VERSION,
      sessionId: started.session.id,
      target,
      blockId: Number(started.session.block_id) || 0,
      requiredSeconds: Number(started.session.required_seconds) || 0,
      earliestCompleteAt: started.earliestCompleteAt,
      expiresAt: started.expiresAt
    });
  } catch (err) {
    return failDetail(proto.ORBIT3_CODES.SERVER, null, null, 500);
  }
}

/**
 * POST /api/orbit3/demolition/complete —— 完成拆除。
 *
 * 请求体：{ worldId?:string, sessionId, operationId, target:{x,y,z},
 *           expectedTargetVersion?:number, actorPosition?:{x,y,z} }
 * 响应：  buildWorldResponse 形态（worldRevision / results）
 */
export async function handleOrbit3DemolitionComplete(request, env, ctx = {}) {
  const method = (ctx.method || request.method || "POST").toUpperCase();
  if (method !== "POST") return failDetail(proto.ORBIT3_CODES.METHOD, null, null, 405);
  if (!env || !env.DB || typeof env.DB.prepare !== "function") {
    return failDetail(proto.ORBIT3_CODES.WORLD_STORE_UNAVAILABLE, "D1 未绑定，无法完成拆除");
  }
  try {
    const own = await requireOwnership(request, env);
    if (!own.ok) return own.response;
    const bodyRes = await readBody(request);
    if (!bodyRes.ok) return failDetail(bodyRes.code, bodyRes.message);
    const body = bodyRes.body;
    if (proto.isUntrustedPayload(body)) {
      return failDetail(proto.ORBIT3_CODES.UNTRUSTED, "请求里带了不该由客户端提供的字段");
    }
    const sessionId = String(body.sessionId || body.demolitionSessionId || "");
    if (!sessionId) {
      return failDetail(proto.ORBIT3_CODES.INVALID_COMMAND, "缺少拆除会话编号");
    }
    const operationId = String(body.operationId || "");
    if (!proto.isValidOperationId(operationId)) {
      return failDetail(proto.ORBIT3_CODES.INVALID_COMMAND, "操作编号非法");
    }
    const target = proto.normalizeTarget(body.target || {});
    if (!target) return failDetail(proto.ORBIT3_CODES.INVALID_TARGET, "目标坐标非法");

    const loaded = await world.loadOwnedWorld(env, own.ownership, body.worldId || null);
    if (!loaded.ok) return failFrom(loaded);
    const stateRes = await loadWorldState(env, loaded.meta.id);
    if (!stateRes.ok) return failFrom(stateRes);

    const actorRes = await store.getActorState(env, loaded.meta.id, own.auth.user.id);
    if (!actorRes.ok) return failFrom(actorRes);
    const claimed = pickActorPosition(body, []);
    const accepted = await world.acceptActorPosition(
      env,
      loaded.meta.id,
      own.auth.user.id,
      claimed,
      actorRes.actor,
      { world: stateRes.state.world }
    );
    if (!accepted.ok) return failFrom(accepted);

    const command = {
      protocol: proto.ORBIT3_PROTOCOL_VERSION,
      operationId,
      operationType: proto.OPERATION_TYPE.REMOVE_BLOCK,
      target,
      sessionId,
      expectedTargetVersion: Number.isFinite(Number(body.expectedTargetVersion))
        ? Number(body.expectedTargetVersion) : null
    };
    const meta = { ...loaded.meta, revision: Number(stateRes.state.revision) || 0 };
    const result = await executeBatchWithRebase(env, {
      worldId: loaded.meta.id,
      userId: own.auth.user.id,
      ownership: own.ownership,
      batch: { protocol: proto.ORBIT3_PROTOCOL_VERSION, commands: [command] },
      actor: accepted.actor,
      meta,
      world: stateRes.state.world
    });
    if (!result.ok) return failFrom(result);
    await store.updateDemolitionSession(env, sessionId, { status: "completed" });
    return json(proto.buildWorldResponse(result));
  } catch (err) {
    return failDetail(proto.ORBIT3_CODES.SERVER, null, null, 500);
  }
}

/**
 * POST /api/orbit3/demolition/cancel —— 取消拆除会话。
 * 请求体：{ sessionId }
 */
export async function handleOrbit3DemolitionCancel(request, env, ctx = {}) {
  const method = (ctx.method || request.method || "POST").toUpperCase();
  if (method !== "POST") return failDetail(proto.ORBIT3_CODES.METHOD, null, null, 405);
  if (!env || !env.DB || typeof env.DB.prepare !== "function") {
    return failDetail(proto.ORBIT3_CODES.WORLD_STORE_UNAVAILABLE, "D1 未绑定，无法取消拆除");
  }
  try {
    const own = await requireOwnership(request, env);
    if (!own.ok) return own.response;
    const bodyRes = await readBody(request);
    if (!bodyRes.ok) return failDetail(bodyRes.code, bodyRes.message);
    const body = bodyRes.body;
    if (proto.isUntrustedPayload(body)) {
      return failDetail(proto.ORBIT3_CODES.UNTRUSTED, "请求里带了不该由客户端提供的字段");
    }
    const sessionId = String(body.sessionId || "");
    if (!sessionId) {
      return failDetail(proto.ORBIT3_CODES.INVALID_COMMAND, "缺少拆除会话编号");
    }
    const cancelled = await world.cancelDemolitionSession(env, {
      sessionId,
      actorUserId: own.auth.user.id,
      now: Date.now()
    });
    if (!cancelled.ok) return failFrom(cancelled);
    return json({ ok: true, protocol: proto.ORBIT3_PROTOCOL_VERSION, sessionId, status: "cancelled" });
  } catch (err) {
    return failDetail(proto.ORBIT3_CODES.SERVER, null, null, 500);
  }
}

// ------------------------------------------------------------
// GET /api/orbit3/operations/<operationId>
// ------------------------------------------------------------

/** GET /api/orbit3/operations/<operationId> —— 操作状态查询（幂等账本）。 */
export async function handleOrbit3Operation(request, env, ctx = {}) {
  const method = (ctx.method || request.method || "GET").toUpperCase();
  if (method !== "GET") return failDetail(proto.ORBIT3_CODES.METHOD, null, null, 405);
  if (!env || !env.DB || typeof env.DB.prepare !== "function") {
    return failDetail(proto.ORBIT3_CODES.WORLD_STORE_UNAVAILABLE, "D1 未绑定，无法查询操作");
  }
  try {
    const own = await requireOwnership(request, env);
    if (!own.ok) return own.response;
    const path = ctx.path || "/";
    const m = path.match(/\/api\/orbit3\/operations\/([^/?#]+)/);
    const operationId = m ? decodeURIComponent(m[1]) : "";
    if (!operationId) {
      return failDetail(proto.ORBIT3_CODES.INVALID_COMMAND, "缺少操作编号");
    }
    const loaded = await world.loadOwnedWorld(env, own.ownership, null);
    if (!loaded.ok) return failFrom(loaded);
    const found = await world.findRecordedOperation(env, loaded.meta.id, operationId);
    if (!found.ok) return failFrom(found);
    if (!found.operation) {
      return json({
        ok: true,
        protocol: proto.ORBIT3_PROTOCOL_VERSION,
        operationId,
        found: false,
        operation: null
      });
    }
    const op = found.operation;
    return json({
      ok: true,
      protocol: proto.ORBIT3_PROTOCOL_VERSION,
      operationId,
      found: true,
      operation: {
        operationId: op.operationId,
        operationType: op.operationType,
        applied: !!(op.result && op.result.applied),
        revision: op.resultingRevision ?? null,
        createdAt: op.createdAt ?? null
      }
    });
  } catch (err) {
    return failDetail(proto.ORBIT3_CODES.SERVER, null, null, 500);
  }
}

// ------------------------------------------------------------
// 旧协议的拆除耗时闸门（保留兼容）
// ------------------------------------------------------------

/**
 * 拆除耗时闸门：同一 (角色, 格) 的拆除必须累计到 TUNING.demolition
 * 给出的时长才允许真正删除，避免快速请求绕过拆除限制。
 */
async function gateRemoval(env, worldId, actorId, target, world, now) {
  const cellKey = `${target.x},${target.y},${target.z}`;
  const currentId = world.get(target.x, target.y, target.z);
  const seconds = rules.demolitionSecondsForId(currentId);
  if (!Number.isFinite(seconds)) {
    return { ok: false, code: proto.ORBIT3_CODES.BEDROCK_LOCKED, message: "基岩无法破坏" };
  }
  const durationMs = Math.max(0, seconds * 1000);
  const pendingRes = await store.getPendingRemoval(env, worldId, actorId, cellKey);
  if (!pendingRes.ok) {
    return { ok: false, code: pendingRes.code, message: pendingRes.message };
  }
  const pending = pendingRes.removal;
  const fresh = pending && !pending.done && pending.cell === cellKey && Number.isFinite(pending.startedAt);
  const requiredSeconds = Math.round((durationMs / 1000) * 1000) / 1000;
  if (!fresh) {
    const started = await store.putPendingRemoval(env, worldId, actorId, cellKey, {
      cell: cellKey,
      startedAt: now,
      durationMs,
      done: false
    });
    if (!started.ok) return { ok: false, code: started.code, message: started.message };
    return {
      ok: false,
      code: proto.ORBIT3_CODES.REMOVAL_NOT_READY,
      message: `拆除进行中，还需 ${requiredSeconds.toFixed(2)} 秒`,
      requiredSeconds,
      elapsedSeconds: 0
    };
  }
  const elapsed = now - pending.startedAt;
  if (elapsed < durationMs) {
    return {
      ok: false,
      code: proto.ORBIT3_CODES.REMOVAL_NOT_READY,
      message: `拆除进行中，还需 ${((durationMs - elapsed) / 1000).toFixed(2)} 秒`,
      requiredSeconds,
      elapsedSeconds: Math.round((elapsed / 1000) * 1000) / 1000
    };
  }
  return { ok: true, requiredSeconds, elapsedSeconds: Math.round((elapsed / 1000) * 1000) / 1000 };
}

// ------------------------------------------------------------
// Dispatcher（推荐 Lead 直接接这一个）
// ------------------------------------------------------------

/**
 * 统一分发器：把 `/api/orbit3/*` 全部交给它，Lead 只需在 src/index.js
 * 里加一条 `if (path.startsWith("/api/orbit3/")) return handleOrbit3Request(...)`。
 *
 * @param {Request} request
 * @param {object} env
 * @param {{path?:string, method?:string}} ctx
 */
export async function handleOrbit3Request(request, env, ctx = {}) {
  const path = ctx.path || (() => {
    try { return new URL(request.url).pathname; } catch { return "/"; }
  })();
  const method = (ctx.method || request.method || "GET").toUpperCase();
  if (path === "/api/orbit3/world" || path === "/api/orbit3/world/map") {
    return handleOrbit3World(request, env, { path, method });
  }
  if (path === "/api/orbit3/world/init") {
    return handleOrbit3WorldInit(request, env, { path, method });
  }
  if (path === "/api/orbit3/world/deltas") {
    return handleOrbit3WorldDeltas(request, env, { path, method });
  }
  if (path === "/api/orbit3/world/status") {
    return handleOrbit3WorldStatus(request, env, { path, method });
  }
  if (path === "/api/orbit3/build") {
    return handleOrbit3Build(request, env, { path, method });
  }
  if (path === "/api/orbit3/position") {
    return handleOrbit3Position(request, env, { path, method });
  }
  if (path === "/api/orbit3/demolition/start") {
    return handleOrbit3DemolitionStart(request, env, { path, method });
  }
  if (path === "/api/orbit3/demolition/complete") {
    return handleOrbit3DemolitionComplete(request, env, { path, method });
  }
  if (path === "/api/orbit3/demolition/cancel") {
    return handleOrbit3DemolitionCancel(request, env, { path, method });
  }
  if (path.startsWith("/api/orbit3/operations/")) {
    return handleOrbit3Operation(request, env, { path, method });
  }
  return failDetail(proto.ORBIT3_CODES.METHOD, "未知的 3D 接口", null, 404);
}
