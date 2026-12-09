// ============================================================
// ORBIT 3.0 · orbit3-world —— 服务端权威世界领域服务
// ------------------------------------------------------------
// 本模块是「服务端世界真值」的领域层：归属解析、世界生命周期、
// 命令执行（幂等 / 冲突 / 拆除会话）。
//
// 归属模型（契约 §2）：
//   guest    —— 游客试玩，**只在本机**，绝不写正式世界表；
//               服务端一律拒绝（HTTP 401），客户端走 LocalWorldProvider。
//   personal —— 登录用户独占（couple_id 空，owner_user_id = 用户 id）。
//   couple   —— 按情侣关系 ID 唯一建立，双方平等建造权限。
//   dev      —— 仅开发/测试环境（env.ORBIT3_DEV_WORLD === "1"）。
//
// 安全边界（审计发现的越权洞已修）：
//   * 客户端传入的 worldId / coupleId / userId **一律不可信**；
//     归属只由「登录会话 + 数据库里的真实情侣关系」推导。
//   * 旧的写法 `if (world.coupleId && world.coupleId !== coupleId) reject`
//     在 couple_id 为空时会短路跳过校验 —— 现在**无主世界一律拒绝**。
//   * 解绑后：旧会话立刻失去访问权，共同建筑保留（只冻结/归档），
//     不自动转移归属；重新绑定生成新 worldId，读不到上一段关系的数据。
//
// 本模块不直接写 SQL（D1 访问全在 src/orbit3-store.mjs），
// 便于用内存假库做单元测试。
// ============================================================

import {
  OPERATION_TYPE,
  WORLD_STATUS,
  WORLD_TYPE,
  DEMOLITION_SESSION_TTL_MS,
  MAX_ACTOR_POSITION_REPORT_GAP_MS,
  ORBIT3_CODES,
  cellKey,
  commandFingerprint,
  isValidOperationId,
  normalizeTarget,
  orbit3Message,
  parseCellKey
} from "./orbit3-protocol.mjs";
import { TUNING } from "./engine3d/config/tuning.mjs";
import { BLOCK } from "./engine3d/voxel/blocks.mjs";
import * as rules from "./orbit3-rules.mjs";
import * as store from "./orbit3-store.mjs";

/** 情侣共享世界的确定性 id（双方各自算出同一个 id，不会重复创建）。 */
export function coupleWorldId(coupleId) {
  return `couple-${String(coupleId || "").replace(/[^A-Za-z0-9_-]/g, "_")}`;
}

/** 个人世界的确定性 id。 */
export function personalWorldId(userId) {
  return `personal-${String(userId || "").replace(/[^A-Za-z0-9_-]/g, "_")}`;
}

/** 当前地形生成器版本（写进 orbit3_worlds.generator_version）。 */
export const GENERATOR_VERSION = "orbit3-terrain/2026-12-09";

/** 服务端存档结构版本。 */
export const SCHEMA_VERSION = 2;

/** 世界 id -> 地形生成器（与客户端共用同一套生成器）。 */
export function generatorForWorld(worldId) {
  return store.generatorForWorld(worldId);
}

// ------------------------------------------------------------
// 归属解析
// ------------------------------------------------------------

/**
 * 解析「当前会话」在世界体系里的归属。
 *
 * 只信任服务端自己的数据：登录会话（auth.user.id）与数据库里的
 * 情侣关系（couple_members.status='active' 且 couple_spaces.status='active'）。
 * 客户端传来的任何 userId / coupleId 都不参与判定。
 *
 * @param {object} env
 * @param {{user:{id:string}} | null} auth
 * @returns {Promise<{ok:true, ownership:object}|{ok:false, code:string, message:string}>}
 */
export async function resolveOwnership(env, auth) {
  if (!auth || !auth.user || !auth.user.id) {
    return fail(ORBIT3_CODES.AUTH, "请先登录");
  }
  const userId = String(auth.user.id);
  const membership = await store.findActiveCouple(env, userId);
  if (membership && membership.ok && membership.coupleId) {
    return {
      ok: true,
      ownership: {
        userId,
        worldType: WORLD_TYPE.COUPLE,
        coupleId: String(membership.coupleId),
        ownerUserId: "",
        worldId: coupleWorldId(membership.coupleId),
        role: "member"
      }
    };
  }
  if (membership && !membership.ok) return membership;   // WORLD_STORE_UNAVAILABLE
  return {
    ok: true,
    ownership: {
      userId,
      worldType: WORLD_TYPE.PERSONAL,
      coupleId: "",
      ownerUserId: userId,
      worldId: personalWorldId(userId),
      role: "owner"
    }
  };
}

/**
 * 校验「某个世界行」是否属于该归属。
 *
 * 无主世界（couple_id 与 owner_user_id 都为空）**一律拒绝**。
 * 已冻结 / 已归档的世界拒绝访问（解绑后旧会话不得再读写）。
 *
 * @param {object} meta orbit3_worlds 行
 * @param {object} ownership resolveOwnership 的结果
 */
export function checkWorldOwnership(meta, ownership, env = null) {
  if (!meta) return fail(ORBIT3_CODES.WORLD_NOT_FOUND, "找不到这个世界");
  const status = String(meta.status || WORLD_STATUS.ACTIVE);
  if (status !== WORLD_STATUS.ACTIVE) {
    return fail(ORBIT3_CODES.NOT_MEMBER, status === WORLD_STATUS.ARCHIVED
      ? "这个世界已经归档，无法继续访问"
      : "这个世界已被冻结，暂时无法访问");
  }
  const type = String(meta.world_type || meta.worldType || WORLD_TYPE.COUPLE);
  if (type === WORLD_TYPE.COUPLE) {
    if (!meta.couple_id) {
      return fail(ORBIT3_CODES.NOT_MEMBER, "这个世界没有归属者，无法访问");
    }
    if (String(meta.couple_id) !== String(ownership.coupleId)) {
      return fail(ORBIT3_CODES.NOT_MEMBER, "该世界不属于当前情侣");
    }
    return { ok: true };
  }
  if (type === WORLD_TYPE.PERSONAL) {
    const owner = String(meta.owner_user_id || "");
    if (!owner) return fail(ORBIT3_CODES.NOT_MEMBER, "这个世界没有归属者，无法访问");
    if (owner !== String(ownership.userId)) {
      return fail(ORBIT3_CODES.NOT_MEMBER, "该世界不属于当前用户");
    }
    return { ok: true };
  }
  if (type === WORLD_TYPE.DEV) {
    if (!isDevWorldAllowed(env)) return fail(ORBIT3_CODES.NOT_MEMBER, "开发世界未开放");
    return { ok: true };
  }
  // guest 世界绝不进正式表，出现即视为非法
  return fail(ORBIT3_CODES.NOT_MEMBER, "不支持的世界类型");
}

/** dev 世界是否开放（默认关闭；仅本地开发显式开启）。 */
export function isDevWorldAllowed(env) {
  return !!(env && String(env.ORBIT3_DEV_WORLD || "") === "1");
}

// ------------------------------------------------------------
// 世界生命周期
// ------------------------------------------------------------

/**
 * 按需初始化 / 加载「当前会话唯一的世界」。
 *
 * - 双方同时首次进入不得重复创建：worldId 由归属**确定性推导**
 *   （couple-<coupleId>），配合 ON CONFLICT(id) DO NOTHING + 唯一部分索引
 *   （idx_orbit3_worlds_couple_active）保证只有一行；并发时后到者读回
 *   先到者创建的那一行。
 * - 刷新 / 重复登录不生成新世界：已存在时直接复用，seed 不变。
 * - 已存在优先加载已有存档（不做任何重置）。
 *
 * @param {object} env
 * @param {object} ownership
 * @returns {Promise<{ok:true, meta:object, created:boolean}|{ok:false, code:string, message:string}>}
 */
export async function ensureWorld(env, ownership) {
  if (!ownership || !ownership.worldId) {
    return fail(ORBIT3_CODES.INVALID_COMMAND, "缺少世界归属");
  }
  const existing = await store.getWorldMeta(env, ownership.worldId);
  if (!existing.ok) return existing;
  if (existing.meta) {
    const check = checkWorldOwnership(existing.meta, ownership, env);
    if (!check.ok) return check;
    return { ok: true, meta: existing.meta, created: false };
  }
  // 归属唯一性兜底：可能已用别的 id 建过（历史数据）
  const byOwner = ownership.worldType === WORLD_TYPE.COUPLE
    ? await store.findWorldByCouple(env, ownership.coupleId)
    : await store.findWorldByOwner(env, ownership.ownerUserId);
  if (!byOwner.ok) return byOwner;
  if (byOwner.meta) {
    const check = checkWorldOwnership(byOwner.meta, ownership, env);
    if (!check.ok) return check;
    return { ok: true, meta: byOwner.meta, created: false };
  }
  const kind = generatorForWorld(ownership.worldId);
  const created = await store.createWorldRow(env, {
    worldId: ownership.worldId,
    worldType: ownership.worldType,
    coupleId: ownership.coupleId || "",
    ownerUserId: ownership.ownerUserId || "",
    seed: kind.seed,
    generatorVersion: GENERATOR_VERSION,
    schemaVersion: SCHEMA_VERSION
  });
  if (!created.ok) return created;
  // 双保险：即使这一行是「别人先建好的」，也必须过归属校验
  const createdCheck = checkWorldOwnership(created.meta, ownership, env);
  if (!createdCheck.ok) return createdCheck;
  return { ok: true, meta: created.meta, created: true };
}

/**
 * 解绑 / 关系解除后的世界冻结与归档。
 *
 * - 立即撤销访问权限：关系失效后 resolveOwnership 不再返回该 coupleId，
 *   旧的会话自然拿不到归属；这里额外把世界冻结/归档，保证不写。
 * - **不删除共同建筑**：只改 status，不删任何 chunk / 操作记录。
 * - **不自动转移归属**：owner / couple_id 保持原值。
 *
 * @param {object} env
 * @param {string[]} coupleIds 已失效的情侣关系 id
 */
export async function archiveWorldsOfCouples(env, coupleIds) {
  const list = (Array.isArray(coupleIds) ? coupleIds : [coupleIds]).filter(Boolean).map(String);
  if (!list.length) return { ok: true, archived: 0 };
  return store.updateWorldsStatus(env, list, WORLD_STATUS.ARCHIVED);
}

/**
 * 加载「客户端指定的 worldId」并校验归属。
 *
 * 客户端**只能指定 worldId**（不能带 coupleId / ownerUserId）；
 * 而且**不能自己决定正式世界的归属**：
 *   * 指定的 worldId 必须等于「本次会话应当使用的世界」（ownership.worldId），
 *     否则一律 NOT_MEMBER（哪怕那一行的归属字段被写坏）；
 *   * 再叠加 checkWorldOwnership（行归属必须真的属于当前情侣 / 本人）。
 *
 * @param {object} env
 * @param {object} ownership
 * @param {string|null} requestedWorldId
 */
export async function loadOwnedWorld(env, ownership, requestedWorldId) {
  const wanted = typeof requestedWorldId === "string" ? requestedWorldId.trim() : "";
  if (!wanted) {
    const ensured = await ensureWorld(env, ownership);
    if (!ensured.ok) return ensured;
    return { ok: true, meta: ensured.meta, created: ensured.created };
  }
  // 收紧（P5）：客户端不得用别人的 worldId 访问任何世界
  if (wanted !== ownership.worldId) {
    return fail(ORBIT3_CODES.NOT_MEMBER, "该世界不属于当前情侣");
  }
  const meta = await store.getWorldMeta(env, wanted);
  if (!meta.ok) return meta;
  if (!meta.meta) {
    // 指定的世界不存在：它就是「本次应当使用的世界」→ 按需创建
    const ensured = await ensureWorld(env, ownership);
    if (!ensured.ok) return ensured;
    return { ok: true, meta: ensured.meta, created: ensured.created };
  }
  const check = checkWorldOwnership(meta.meta, ownership, env);
  if (!check.ok) return check;
  return { ok: true, meta: meta.meta, created: false };
}

// ------------------------------------------------------------
// 工具
// ------------------------------------------------------------

function fail(code, message) {
  return { ok: false, code, message: message || orbit3Message(code) };
}

/** 失败体（统一 {ok:false,error,message,code}）。 */
export function failResult(code, message, extra = null) {
  const text = message || orbit3Message(code);
  const body = { ok: false, error: text, message: text, code };
  if (extra && typeof extra === "object") Object.assign(body, extra);
  return body;
}

// ------------------------------------------------------------
// 角色位置信任边界
// ------------------------------------------------------------

/**
 * 校验并推进「服务端记录的角色位置」。
 *
 * 客户端上报的位置**不是可信证据**：只有通过速度约束（位移 ≤ 速度 × 经过时间
 * + 容差）才被接受为新的服务端真值（反传送）。
 *
 * 剩余信任边界（必须在汇报里如实说明）：
 *   * 客户端可以把「经过时间」拖长 —— 本实现把用于速度约束的时间差
 *     **封顶在 MAX_ACTOR_POSITION_REPORT_GAP_MS（5 秒）**，避免长时间不
 *     上报后一次性瞬移；但只要在 5 秒内移动不超过 maxSpeed×5+容差，
 *     服务端无法区分「跑过来的」与「伪造的」，这是位置类反作弊的固有边界。
 *   * 客户端可以完全不上报位置 —— 此时服务端拒绝一切需要距离判定的操作
 *     （ACTOR_POSITION_UNKNOWN），不会退化成「不校验」。
 *
 * @param {object} env
 * @param {string} worldId
 * @param {string} userId
 * @param {{x:number,y:number,z:number}|null} claimed 客户端上报位置
 * @param {object|null} prevActor 服务端已记录的位置
 * @param {{world?:object, now?:number}} opts
 */
export async function acceptActorPosition(env, worldId, userId, claimed, prevActor, opts = {}) {
  const now = Number.isFinite(opts.now) ? opts.now : Date.now();
  const maxSpeed = Number.isFinite(TUNING.motion?.runSpeed) ? TUNING.motion.runSpeed : 5.6;
  const actor = {
    id: userId,
    position: prevActor && prevActor.position ? prevActor.position : null,
    lastPosition: prevActor && prevActor.lastPosition ? prevActor.lastPosition : null,
    lastMoveAt: prevActor && Number.isFinite(prevActor.lastMoveAt) ? prevActor.lastMoveAt : now,
    maxSpeed
  };
  const gap = now - actor.lastMoveAt;
  if (!claimed) {
    if (!actor.position) return fail(ORBIT3_CODES.ACTOR_POSITION_UNKNOWN, "服务端尚未记录角色位置");
    if (gap > MAX_ACTOR_POSITION_REPORT_GAP_MS) {
      return fail(ORBIT3_CODES.ACTOR_POSITION_UNKNOWN, "角色位置太久未上报，请重新同步位置");
    }
    const saved = await store.putActorState(env, worldId, userId, {
      position: actor.position,
      lastPosition: actor.lastPosition,
      lastMoveAt: now
    });
    if (!saved.ok) return saved;
    return { ok: true, actor };
  }
  // 时间差封顶：防止「拖长时间差」一次性瞬移
  const cappedNow = actor.lastMoveAt + Math.min(Math.max(0, gap), MAX_ACTOR_POSITION_REPORT_GAP_MS);
  // 速度约束的基准必须是「上一次被接受的位置」（rules 侧 lastPosition 优先，这里不传 lastPosition）
  const check = rules.validateActorPosition(claimed, {
    position: actor.position,
    lastMoveAt: actor.lastMoveAt,
    maxSpeed
  }, {
    now: cappedNow,
    world: opts.world || null,
    maxSpeed
  });
  if (!check.ok) return fail(check.code, check.message);
  const saved = await store.putActorState(env, worldId, userId, {
    position: check.position,
    lastPosition: actor.position,
    lastMoveAt: now
  });
  if (!saved.ok) return saved;
  return {
    ok: true,
    actor: {
      id: userId,
      position: check.position,
      lastPosition: actor.position,
      lastMoveAt: now,
      maxSpeed
    }
  };
}

// ------------------------------------------------------------
// 命令执行
// ------------------------------------------------------------

/** operationType -> 规则层 op 名。 */
export function ruleOpFor(operationType) {
  if (operationType === OPERATION_TYPE.PLACE_BLOCK) return "place";
  if (operationType === OPERATION_TYPE.REMOVE_BLOCK) return "remove";
  if (operationType === OPERATION_TYPE.ROTATE_BLOCK) return "rotate";
  return null;
}

/** 传输层命令 -> 规则层命令（规则核心按 op 语义实现）。 */
export function toRuleCommand(cmd) {
  const target = normalizeTarget(cmd);
  return {
    op: ruleOpFor(cmd && cmd.operationType),
    target,
    blockId: cmd && cmd.blockId === null || cmd && cmd.blockId === undefined ? null : Number(cmd.blockId),
    rotation: cmd && cmd.rotation === null || cmd && cmd.rotation === undefined ? null : Number(cmd.rotation),
    position: cmd && cmd.actorPosition ? cmd.actorPosition : null
  };
}

/**
 * 用共享规则核心校验一条命令（世界真值层面）。
 *
 * 规则核心（src/orbit3-rules.mjs，build-rules-lead 所有）负责：
 * 距离、视线遮挡、基岩硬拒、方块白名单、占位/空位。
 * 本层只做**协议形状适配**，不复制规则。
 */
export function validateCommandAgainstWorld(cmd, ctx) {
  const ruleCmd = toRuleCommand(cmd);
  if (!ruleCmd.op) return fail(ORBIT3_CODES.UNKNOWN_OP);
  if (ruleCmd.op === "rotate") {
    // 规则核心尚未覆盖 rotate：这里用同一套基岩 / 距离 / 视线原语判定
    return validateRotateAgainstWorld(cmd, ctx);
  }
  const verdict = rules.validateOrbit3Command(ruleCmd, ctx);
  if (!verdict) return fail(ORBIT3_CODES.SERVER, "规则核心未返回结论");
  if (verdict.ok) return { ok: true };
  return fail(verdict.code, verdict.message);
}

/** rotateBlock 的世界真值校验（基岩 / 边界 / 距离 / 视线 / 占位）。 */
function validateRotateAgainstWorld(cmd, ctx) {
  const world = ctx.world;
  if (!world || typeof world.get !== "function") {
    return fail(ORBIT3_CODES.WORLD_STORE_UNAVAILABLE);
  }
  const target = normalizeTarget(cmd);
  if (!target) return fail(ORBIT3_CODES.INVALID_TARGET);
  const layerThickness = Number.isFinite(ctx.bedrock?.layerThickness)
    ? ctx.bedrock.layerThickness
    : TUNING.bedrock.layerThickness;
  if (target.y < layerThickness) return fail(ORBIT3_CODES.BEDROCK_LOCKED);
  if (typeof world.inBounds === "function" && !world.inBounds(target.x, target.y, target.z)) {
    return fail(ORBIT3_CODES.OUT_OF_BOUNDS);
  }
  const currentId = world.get(target.x, target.y, target.z);
  if (rules.isBedrockId(currentId) || rules.isIndestructibleId(currentId)) {
    return fail(ORBIT3_CODES.BEDROCK_LOCKED);
  }
  if (currentId === BLOCK.AIR) return fail(ORBIT3_CODES.EMPTY_CELL);
  const origin = ctx.actor && ctx.actor.position ? ctx.actor.position : null;
  if (!origin) return fail(ORBIT3_CODES.ACTOR_POSITION_UNKNOWN);
  const range = ctx.range || TUNING.range;
  const maxDistance = Number.isFinite(range.place) ? range.place : TUNING.range.place;
  const dist = rules.distanceToCell(origin, target, range.verticalWeight);
  if (Number.isFinite(maxDistance) && dist > maxDistance) {
    return fail(ORBIT3_CODES.OUT_OF_REACH);
  }
  if (TUNING.range.requireLineOfSightForPlace
    && rules.isOccluded(world, origin, target, { maxDistance })) {
    return fail(ORBIT3_CODES.OCCLUDED);
  }
  return { ok: true };
}

// ------------------------------------------------------------
// 幂等：operationId 在世界内唯一
// ------------------------------------------------------------

/** 进程内幂等镜像（快路径）；持久化真相在 orbit3_operations 表。 */
const operationMemory = new Map();

/** 幂等键：worldId + operationId。 */
function opKey(worldId, operationId) {
  return `${worldId}::${operationId}`;
}

/** 清空进程内幂等镜像（测试用）。 */
export function resetOperationMemory() {
  operationMemory.clear();
}

/**
 * 查找已记录的操作。
 * @returns {Promise<{ok:true, operation:object|null}>}
 */
export async function findRecordedOperation(env, worldId, operationId) {
  const cached = operationMemory.get(opKey(worldId, operationId));
  if (cached) return { ok: true, operation: cached };
  const found = await store.findOperation(env, worldId, operationId);
  if (!found.ok) return found;
  if (found.operation) {
    operationMemory.set(opKey(worldId, operationId), found.operation);
    return { ok: true, operation: found.operation };
  }
  return { ok: true, operation: null };
}

/**
 * 记录一次操作结果（幂等账本）。
 * @param {object} env
 * @param {{worldId:string, operationId:string, actorUserId:string,
 *          operationType:string, payload:object, expectedTargetVersion:number|null,
 *          resultingRevision:number|null, result:object, fingerprint:string}} entry
 */
export async function recordOperation(env, entry) {
  const operation = {
    worldId: entry.worldId,
    operationId: entry.operationId,
    actorUserId: entry.actorUserId,
    operationType: entry.operationType,
    fingerprint: entry.fingerprint,
    payload: entry.payload || {},
    expectedTargetVersion: entry.expectedTargetVersion ?? null,
    resultingRevision: entry.resultingRevision ?? null,
    result: entry.result || {},
    createdAt: Date.now()
  };
  operationMemory.set(opKey(entry.worldId, entry.operationId), operation);
  const saved = await store.recordOperation(env, operation);
  if (!saved.ok) return saved;
  maybePruneOperations(env, entry.worldId);
  return { ok: true, operation };
}

// ------------------------------------------------------------
// 操作表保留窗口（契约 §03：操作表要有保留窗口）
// ------------------------------------------------------------

/** 操作账本保留时长（毫秒）：默认 7 天。 */
export const OPERATION_RETENTION_MS = 7 * 24 * 60 * 60 * 1000;
/** 两次清理之间的最小间隔（毫秒）：默认 1 小时。 */
export const OPERATION_PRUNE_INTERVAL_MS = 60 * 60 * 1000;

let lastPruneAt = 0;

/** 定期清理过期操作记录（失败不影响主流程）。 */
export async function maybePruneOperations(env, worldId, now = Date.now()) {
  if (now - lastPruneAt < OPERATION_PRUNE_INTERVAL_MS) return { ok: true, skipped: true };
  lastPruneAt = now;
  try {
    const res = await store.pruneOperations(env, worldId, now - OPERATION_RETENTION_MS);
    return res && res.ok ? res : { ok: true, skipped: true };
  } catch {
    return { ok: true, skipped: true };
  }
}

// ------------------------------------------------------------
// 速率限制
// ------------------------------------------------------------

/** 限流窗口（毫秒）。 */
export const RATE_LIMIT_WINDOW_MS = 10 * 1000;
/** 窗口内单个用户允许提交的命令条数。 */
export const RATE_LIMIT_MAX_COMMANDS = 40;

/**
 * 每用户操作频率限制（基于 orbit3_operations 的写入记录计数，
 * 因此是跨进程 / 跨实例生效的，不是纯内存计数）。
 */
export async function checkRateLimit(env, worldId, userId, now = Date.now()) {
  const counted = await store.countRecentOperations(env, worldId, userId, now - RATE_LIMIT_WINDOW_MS);
  if (!counted.ok) return counted;
  if (counted.count >= RATE_LIMIT_MAX_COMMANDS) {
    return fail(ORBIT3_CODES.RATE_LIMITED, `操作太频繁，请稍后再试（每 ${RATE_LIMIT_WINDOW_MS / 1000} 秒最多 ${RATE_LIMIT_MAX_COMMANDS} 条）`);
  }
  return { ok: true, count: counted.count };
}

// ------------------------------------------------------------
// 拆除会话（契约 §4 / 规格 §09）
// ------------------------------------------------------------

/** 拆除会话的 cell_key。 */
export function demolitionCellKey(target) {
  return cellKey(target);
}

/**
 * 开始一次拆除会话。
 *
 * 服务端校验：目标 / 权限 / 位置 / 距离 / 视线（全部走共享规则核心），
 * 然后记录**方块类型与最早允许完成时间**（服务端时钟，客户端上报的耗时不可信）。
 * 会话有 TTL，过期必须重新开始。
 *
 * @param {object} env
 * @param {{worldId:string, actorUserId:string, world:object, actor:object, target:object, now?:number}} params
 */
export async function startDemolitionSession(env, params) {
  const now = Number.isFinite(params.now) ? params.now : Date.now();
  const { worldId, actorUserId, world, actor, target } = params;
  if (!world || typeof world.get !== "function") {
    return fail(ORBIT3_CODES.WORLD_STORE_UNAVAILABLE);
  }
  const blockId = world.get(target.x, target.y, target.z);
  if (blockId === BLOCK.AIR) return fail(ORBIT3_CODES.EMPTY_CELL);
  if (rules.isBedrockId(blockId) || rules.isIndestructibleId(blockId)) {
    return fail(ORBIT3_CODES.BEDROCK_LOCKED, "基岩无法破坏");
  }
  const requiredSeconds = rules.demolitionSecondsForId(blockId);
  if (!Number.isFinite(requiredSeconds)) {
    return fail(ORBIT3_CODES.BEDROCK_LOCKED, "这个方块无法破坏");
  }
  const range = TUNING.range;
  const origin = actor && actor.position ? actor.position : null;
  if (!origin) return fail(ORBIT3_CODES.ACTOR_POSITION_UNKNOWN);
  const dist = rules.distanceToCell(origin, target, range.verticalWeight);
  if (Number.isFinite(range.remove) && dist > range.remove) {
    return fail(ORBIT3_CODES.OUT_OF_REACH);
  }
  if (TUNING.range.requireLineOfSightForRemove
    && rules.isOccluded(world, origin, target, { maxDistance: range.remove })) {
    return fail(ORBIT3_CODES.OCCLUDED);
  }
  const created = await store.createDemolitionSession(env, {
    worldId,
    actorUserId,
    cellKey: cellKey(target),
    blockId,
    requiredSeconds,
    startedAt: now,
    expiresAt: now + DEMOLITION_SESSION_TTL_MS,
    status: "active"
  });
  if (!created.ok) return created;
  return {
    ok: true,
    session: created.session,
    earliestCompleteAt: now + Math.round(requiredSeconds * 1000),
    expiresAt: now + DEMOLITION_SESSION_TTL_MS
  };
}

/**
 * 校验一个拆除会话是否可以完成（到期 / 未过期 / 目标未变）。
 * @returns {Promise<{ok:true, session:object}|{ok:false, code:string, message:string, requiredSeconds?:number, elapsedSeconds?:number}>}
 */
export async function checkDemolitionSession(env, { worldId, actorUserId, sessionId, target, now = Date.now() }) {
  const found = await store.getDemolitionSession(env, sessionId);
  if (!found.ok) return found;
  const session = found.session;
  if (!session) {
    return fail(ORBIT3_CODES.REMOVAL_NOT_READY, "拆除会话不存在，请重新开始拆除");
  }
  if (String(session.world_id) !== String(worldId)
    || String(session.actor_user_id) !== String(actorUserId)) {
    return fail(ORBIT3_CODES.NOT_MEMBER, "拆除会话不属于当前操作者");
  }
  if (session.status === "cancelled") {
    return fail(ORBIT3_CODES.REMOVAL_NOT_READY, "拆除已取消，请重新开始拆除");
  }
  if (session.status === "completed") {
    return fail(ORBIT3_CODES.DUPLICATE_OPERATION, "该拆除已经完成");
  }
  if (session.status === "expired" || Number(session.expires_at) <= now) {
    await store.updateDemolitionSession(env, sessionId, { status: "expired" });
    return fail(ORBIT3_CODES.REMOVAL_NOT_READY, "拆除会话已过期，请重新开始拆除");
  }
  const key = cellKey(target);
  if (String(session.cell_key) !== key) {
    return fail(ORBIT3_CODES.TARGET_CONFLICT, "拆除会话与目标不匹配");
  }
  const elapsed = Math.max(0, now - Number(session.started_at));
  const requiredSeconds = Number(session.required_seconds) || 0;
  if (elapsed < requiredSeconds * 1000) {
    return {
      ok: false,
      code: ORBIT3_CODES.REMOVAL_NOT_READY,
      message: `拆除进行中，还需 ${((requiredSeconds * 1000 - elapsed) / 1000).toFixed(2)} 秒`,
      requiredSeconds,
      elapsedSeconds: Math.round((elapsed / 1000) * 1000) / 1000
    };
  }
  return { ok: true, session };
}

/** 取消拆除会话。 */
export async function cancelDemolitionSession(env, { sessionId, actorUserId, now = Date.now() }) {
  const found = await store.getDemolitionSession(env, sessionId);
  if (!found.ok) return found;
  const session = found.session;
  if (!session) return fail(ORBIT3_CODES.REMOVAL_NOT_READY, "拆除会话不存在");
  if (String(session.actor_user_id) !== String(actorUserId)) {
    return fail(ORBIT3_CODES.NOT_MEMBER, "拆除会话不属于当前操作者");
  }
  if (session.status === "completed") {
    return fail(ORBIT3_CODES.DUPLICATE_OPERATION, "该拆除已经完成");
  }
  const updated = await store.updateDemolitionSession(env, sessionId, {
    status: "cancelled",
    updatedAt: now
  });
  if (!updated.ok) return updated;
  return { ok: true, session: updated.session };
}

// ------------------------------------------------------------
// 批量执行（命令 -> 结果）
// ------------------------------------------------------------

/**
 * 执行一批命令（协议 §3 幂等 + §4 拆除会话 + §9 并发）。
 *
 * 处理顺序（**先全部校验，后一次性落盘**）：
 *   1. 逐条查幂等账本：同 operationId 同内容 → 直接复用已记录结果；
 *      同 operationId 异内容 → OPERATION_MISMATCH。
 *   2. 逐条做世界真值校验（距离 / 视线 / 基岩 / 方块白名单 / 占位）。
 *   3. 目标版本校验（expectedTargetVersion）：不匹配 → TARGET_CONFLICT。
 *      这是**局部**冲突：只影响同一格，不受远处无关变化影响。
 *   4. removeBlock 必须带**已到期的拆除会话**，否则 REMOVAL_NOT_READY。
 *   5. 全部通过后一次性写入区块 + 递增 worldRevision + 记录操作账本。
 *
 * @param {object} env
 * @param {{batch:object, ownership:object, meta:object, world:object, actor:object, now?:number}} params
 * @returns {Promise<object>} buildWorldResponse 形态的响应体
 */
export async function executeBatch(env, params) {
  const { batch, ownership, meta, world, actor } = params;
  const now = Number.isFinite(params.now) ? params.now : Date.now();
  const worldId = meta.id;
  const commands = Array.isArray(batch && batch.commands) ? batch.commands : [];

  const limited = await checkRateLimit(env, worldId, ownership.userId, now);
  if (!limited.ok) return failResult(limited.code, limited.message);

  const results = [];
  const accepted = [];
  const rejected = [];
  const edits = [];
  const rotations = [];
  const toRecord = [];

  for (const cmd of commands) {
    const operationId = String(cmd.operationId || "");
    const fingerprint = commandFingerprint(cmd);
    // 1) 幂等
    const recorded = await findRecordedOperation(env, worldId, operationId);
    if (!recorded.ok) return failResult(recorded.code, recorded.message);
    if (recorded.operation) {
      if (recorded.operation.fingerprint && recorded.operation.fingerprint !== fingerprint) {
        const body = failResult(ORBIT3_CODES.OPERATION_MISMATCH,
          "同一个操作编号对应了不同的内容");
        body.operationId = operationId;
        return body;
      }
      results.push({
        operationId,
        operationType: cmd.operationType,
        status: "duplicate",
        ok: true,
        applied: recorded.operation.result?.applied ?? false,
        revision: recorded.operation.resultingRevision ?? null
      });
      continue;
    }
    // 2) 目标版本（局部冲突：只看同一格的版本，不受远处变化影响）
    //    —— 必须排在世界真值校验之前：格子被别人改过时，
    //    客户端应该先收到 TARGET_CONFLICT，而不是 OCCUPIED / EMPTY_CELL。
    const target = normalizeTarget(cmd);
    const key = cellKey(target);
    const current = await store.getTargetVersion(env, worldId, key);
    if (!current.ok) return failResult(current.code, current.message);
    const version = current.version === null || current.version === undefined ? 0 : Number(current.version);
    const expected = Number.isFinite(cmd.expectedTargetVersion)
      ? Number(cmd.expectedTargetVersion) : null;
    if (expected !== null && version !== expected) {
      const body = failResult(ORBIT3_CODES.TARGET_CONFLICT,
        "这个位置已经被别人改过了，请刷新后重试");
      body.operationId = operationId;
      body.target = target;
      body.expectedTargetVersion = expected;
      body.currentTargetVersion = version;
      return body;
    }
    // 3) 拆除会话（removeBlock 专用）
    //    —— 排在世界真值校验之前：重复完成 / 已取消 / 已过期
    //    应该报会话状态，而不是「目标格没有可交互的内容」。
    if (cmd.operationType === OPERATION_TYPE.REMOVE_BLOCK) {
      const sessionId = cmd.sessionId || cmd.demolitionSessionId;
      if (!sessionId) {
        // 目标格已经空了（上一轮已经拆掉了）→ 明确报「目标已不存在」，
        // 而不是笼统的「没按够时间」；同时保证**不会重复掉落**。
        const currentBlock = world.get(target.x, target.y, target.z);
        if (!currentBlock || currentBlock === BLOCK.AIR) {
          const empty = failResult(ORBIT3_CODES.EMPTY_CELL,
            "这个位置已经没有东西可以拆了");
          empty.operationId = operationId;
          return empty;
        }
        const body = failResult(ORBIT3_CODES.REMOVAL_NOT_READY,
          "拆除需要先按住方块，等待拆除完成");
        body.operationId = operationId;
        body.requiredSeconds = rules.demolitionSecondsForId(currentBlock);
        body.elapsedSeconds = 0;
        return body;
      }
      const session = await checkDemolitionSession(env, {
        worldId,
        actorUserId: ownership.userId,
        sessionId: String(sessionId),
        target,
        now
      });
      if (!session.ok) {
        const body = failResult(session.code, session.message, {
          requiredSeconds: session.requiredSeconds,
          elapsedSeconds: session.elapsedSeconds
        });
        body.operationId = operationId;
        return body;
      }
      cmd.sessionId = String(sessionId);
    }
    // 4) 世界真值校验（规则层：距离 / 视线 / 基岩 / 占位 / 依附）
    const verdict = validateCommandAgainstWorld(cmd, {
      world,
      actor,
      range: TUNING.range,
      bedrock: TUNING.bedrock,
      now
    });
    if (!verdict.ok) {
      results.push({
        operationId,
        operationType: cmd.operationType,
        status: "rejected",
        ok: false,
        code: verdict.code,
        message: verdict.message
      });
      rejected.push({ operationId, code: verdict.code, message: verdict.message });
      continue;
    }
    // 5) 收集变更（带上客户端的 expectedTargetVersion，落盘时做逐格 CAS）
    if (cmd.operationType === OPERATION_TYPE.PLACE_BLOCK) {
      edits.push({
        x: target.x,
        y: target.y,
        z: target.z,
        blockId: Number(cmd.blockId),
        expectedTargetVersion: expected
      });
    } else if (cmd.operationType === OPERATION_TYPE.REMOVE_BLOCK) {
      edits.push({
        x: target.x,
        y: target.y,
        z: target.z,
        blockId: BLOCK.AIR,
        expectedTargetVersion: expected
      });
    } else if (cmd.operationType === OPERATION_TYPE.ROTATE_BLOCK) {
      rotations.push({
        x: target.x,
        y: target.y,
        z: target.z,
        rotation: Number.isFinite(cmd.rotation) ? Number(cmd.rotation) : 0
      });
    }
    accepted.push({ operationId, operationType: cmd.operationType, target });
    toRecord.push({
      worldId,
      operationId,
      actorUserId: ownership.userId,
      operationType: cmd.operationType,
      fingerprint,
      payload: cmd,
      expectedTargetVersion: expected,
      result: { applied: true }
    });
  }

  if (!edits.length && !rotations.length) {
    return {
      ok: true,
      worldId,
      worldRevision: Number(meta.revision) || 0,
      results,
      accepted,
      rejected
    };
  }

  // 一次性落盘（两级 CAS：逐格 targetRevision + 逐区块合并写）
  // 注意：applyOrbit3Edits 需要的是「状态包装」（含 .world），这里做一次归一化，
  // 保证调用方传 VoxelWorld 或状态包装都能工作。
  const voxelWorld = world && typeof world.get === "function"
    ? world
    : (world && world.world ? world.world : null);
  const applied = await store.applyOrbit3Edits(env, {
    worldId,
    edits,
    state: world && world.world ? world : { world: voxelWorld, revision: Number(meta.revision) || 0 },
    rotations
  });
  if (!applied.ok) {
    return failResult(applied.code, applied.message, {
      operationId: accepted.length ? accepted[0].operationId : undefined,
      cellKey: applied.cellKey,
      expectedTargetVersion: applied.expectedTargetVersion,
      currentTargetVersion: applied.currentTargetVersion
    });
  }

  if (rotations.length) {
    await store.setCellRotations(env, worldId, rotations);
  }
  // 目标版本（targetRevision）由 applyOrbit3Edits 内部的逐格 CAS 写入，
  // 这里**不再**重复写（避免两套写路径互相覆盖）。
  for (const entry of toRecord) {
    entry.resultingRevision = applied.revision;
    const recordedEntry = await recordOperation(env, entry);
    if (!recordedEntry.ok) return failResult(recordedEntry.code, recordedEntry.message);
    const idx = results.findIndex((r) => r.operationId === entry.operationId);
    const row = {
      operationId: entry.operationId,
      operationType: entry.operationType,
      status: "applied",
      ok: true,
      applied: true,
      revision: applied.revision
    };
    if (idx >= 0) results[idx] = row;
    else results.push(row);
  }

  return {
    ok: true,
    worldId,
    worldRevision: applied.revision,
    results,
    accepted,
    rejected
  };
}
