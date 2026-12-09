// ============================================================
// ORBIT 3.0 · orbit3-api —— 3D 世界的 Worker 请求处理器
// ------------------------------------------------------------
// 两个端点（由 Lead 在 src/index.js 里接线）：
//   GET  /api/orbit3/world?worldId=xxx   -> 服务端世界真值
//   POST /api/orbit3/build                -> 提交增量编辑（权威校验）
//
// 约定（与 2.5D 的 src/build.js 对齐）：
//   - currentAuth -> 401 AUTH
//   - memberOf    -> 403 NOT_MEMBER
//   - 乐观锁冲突  -> 409 CONFLICT
//   - 统一失败体  -> { ok:false, error, message, code }
//     （error 与 message 同文：error 兼容既有客户端，message 是
//      给 UI 直接显示的人类可读中文文案）
//   - 反伪造：命令体不得携带服务端字段（见 orbit3-rules.mjs）
//   - 服务端不信任客户端坐标：距离/遮挡一律用服务端记录的角色位置
//
// 降级：D1 未绑定或表不存在 -> 503 WORLD_STORE_UNAVAILABLE（不 500）。
// ============================================================

import { json, currentAuth } from "./session.js";
import { TUNING } from "./engine3d/config/tuning.mjs";
import {
  ORBIT3_CODES,
  demolitionSecondsForId,
  normalizeTarget,
  orbit3Message,
  validateActorPosition,
  validateOrbit3Command
} from "./orbit3-rules.mjs";
import {
  CONFLICT,
  WORLD_NOT_FOUND,
  WORLD_STORE_UNAVAILABLE,
  applyOrbit3Edits,
  completePendingRemoval,
  encodeChunkBase64,
  ensureOrbit3World,
  getActorState,
  getOrbit3World,
  getPendingRemoval,
  putActorState,
  putPendingRemoval
} from "./orbit3-store.mjs";

/** 请求体最大长度（字节）。 */
const MAX_BODY_BYTES = 64 * 1024;

/** 情侣成员校验（照抄 src/build.js 的 memberOf 语义，本模块自持一份）。 */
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
    case "AUTH": return 401;
    case "NOT_MEMBER": return 403;
    case "WORLD_NOT_FOUND": return 404;
    case CONFLICT:
    case "REMOVAL_NOT_READY": return 409;
    case WORLD_STORE_UNAVAILABLE: return 503;
    default: return 400;
  }
}

/**
 * 统一失败体：{ ok:false, error, message, code, ...extra }。
 * error 与 message 同文（前者兼容既有客户端，后者是给 UI 直接显示的
 * 人类可读文案），extra 用于 REMOVAL_NOT_READY 之类的附加字段。
 */
function failDetail(code, message, extra = null, status = null) {
  const text = message || orbit3Message(code);
  const body = { ok: false, error: text, message: text, code };
  if (extra && typeof extra === "object") Object.assign(body, extra);
  return json(body, status == null ? statusForCode(code) : status);
}

function failCode(code, message) {
  return failDetail(code, message);
}

/** 情侣默认世界 id（无请求指定时）。 */
function defaultWorldId(coupleId) {
  const safe = String(coupleId || "unknown").replace(/[^A-Za-z0-9_-]/g, "_");
  return `couple-${safe}`;
}

/**
 * 解析并加载「服务端世界真值」。
 * @returns {Promise<{ok:true, world:object}|{ok:false, code:string, message?:string}>}
 */
async function resolveWorld(env, coupleId, requestedId) {
  let worldId = typeof requestedId === "string" && requestedId.trim() ? requestedId.trim() : null;
  if (!worldId) {
    try {
      const row = await env.DB
        .prepare("SELECT id FROM orbit3_worlds WHERE couple_id = ?1 ORDER BY created_at ASC LIMIT 1")
        .bind(String(coupleId))
        .first();
      worldId = row && row.id ? row.id : defaultWorldId(coupleId);
    } catch {
      worldId = defaultWorldId(coupleId);
    }
  }
  let loaded = await getOrbit3World(env, worldId);
  if (!loaded.ok && loaded.code === WORLD_NOT_FOUND) {
    const ensured = await ensureOrbit3World(env, { worldId, coupleId });
    if (!ensured.ok) return ensured;
    loaded = await getOrbit3World(env, worldId);
  }
  if (loaded.ok && loaded.world.coupleId && loaded.world.coupleId !== coupleId) {
    return { ok: false, code: "NOT_MEMBER", message: "该世界不属于当前情侣" };
  }
  return loaded;
}

/** 校验「客户端上报的位置」并推进服务端真值。 */
async function acceptActorPosition(env, worldId, userId, claimed, prevActor, opts = {}) {
  const now = Date.now();
  const actor = {
    id: userId,
    position: prevActor && prevActor.position ? prevActor.position : null,
    lastPosition: prevActor && prevActor.lastPosition ? prevActor.lastPosition : null,
    lastMoveAt: prevActor && Number.isFinite(prevActor.lastMoveAt) ? prevActor.lastMoveAt : now,
    maxSpeed: TUNING.motion.runSpeed
  };
  let accepted = actor.position;
  if (claimed) {
    const check = validateActorPosition(claimed, actor, { now, world: opts.world || null });
    if (!check.ok) return { ok: false, code: check.code, message: check.message };
    accepted = check.position;
  }
  const next = {
    position: accepted,
    lastPosition: actor.position,
    lastMoveAt: now
  };
  const saved = await putActorState(env, worldId, userId, next);
  if (!saved.ok) return { ok: false, code: saved.code, message: saved.message };
  return {
    ok: true,
    actor: {
      id: userId,
      position: accepted,
      lastPosition: actor.position,
      lastMoveAt: now,
      maxSpeed: actor.maxSpeed
    }
  };
}

/**
 * GET /api/orbit3/world —— 拉取服务端世界真值。
 * @param {Request} request
 * @param {object} env
 * @param {{path?:string, method?:string}} [ctx]
 */
export async function handleOrbit3World(request, env, ctx = {}) {
  const method = (ctx.method || request.method || "GET").toUpperCase();
  if (method !== "GET") return failDetail("METHOD", null, null, 405);
  if (!env || !env.DB || typeof env.DB.prepare !== "function") {
    return failDetail(WORLD_STORE_UNAVAILABLE, "D1 未绑定，无法读取服务端世界");
  }
  try {
    const auth = await currentAuth(request, env);
    if (!auth) return failDetail("AUTH");
    const member = await memberOf(env, auth.user.id);
    if (!member) return failDetail("NOT_MEMBER");

    let requestedId = null;
    try {
      const url = new URL(request.url);
      requestedId = url.searchParams.get("worldId");
    } catch { requestedId = null; }
    const loaded = await resolveWorld(env, member.couple_id, requestedId);
    if (!loaded.ok) return failCode(loaded.code, loaded.message);

    const state = loaded.world;
    const chunks = [];
    for (const chunk of state.world.chunks.values()) {
      chunks.push({
        cx: chunk.coord.x,
        cy: chunk.coord.y,
        cz: chunk.coord.z,
        data: encodeChunkBase64(chunk.data)
      });
    }
    const entities = [];
    for (const [entityId, ent] of state.entities.entries()) {
      entities.push({ entity_id: entityId, kind: ent.kind, state: ent.state });
    }
    return json({
      ok: true,
      world: {
        worldId: state.worldId,
        coupleId: state.coupleId,
        format: state.format,
        seed: state.seed,
        revision: state.revision,
        size: { x: state.world.sizeX, y: state.world.sizeY, z: state.world.sizeZ },
        chunks,
        entities
      }
    });
  } catch (err) {
    return failDetail("SERVER", null, null, 500);
  }
}

/**
 * POST /api/orbit3/build —— 提交增量编辑（服务端权威校验）。
 *
 * 请求体：
 *   { worldId?:string, revision?:number,
 *     commands:[ { op:"place"|"remove"|"interact",
 *                  target:{x,y,z}, blockId?:number,
 *                  position?:{x,y,z} } ] }
 *
 * 响应：
 *   200 { ok:true, revision, applied:[...] }
 *   4xx { ok:false, error, message, code }
 */
export async function handleOrbit3Build(request, env, ctx = {}) {
  const method = (ctx.method || request.method || "POST").toUpperCase();
  if (method !== "POST") return failDetail("METHOD", null, null, 405);
  if (!env || !env.DB || typeof env.DB.prepare !== "function") {
    return failDetail(WORLD_STORE_UNAVAILABLE, "D1 未绑定，无法处理 3D 建造请求");
  }
  try {
    const auth = await currentAuth(request, env);
    if (!auth) return failDetail("AUTH");
    const member = await memberOf(env, auth.user.id);
    if (!member) return failDetail("NOT_MEMBER");

    const text = await request.text();
    if (text.length > MAX_BODY_BYTES) return failDetail("LARGE");
    let body = null;
    try { body = JSON.parse(text || "{}"); } catch { return failDetail("BAD_JSON"); }
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return failCode(ORBIT3_CODES.INVALID_COMMAND);
    }

    const commands = Array.isArray(body.commands)
      ? body.commands
      : (body.command ? [body.command] : []);
    if (!commands.length) return failCode(ORBIT3_CODES.INVALID_COMMAND);
    if (commands.length > 64) return failDetail("LARGE", "单次命令过多");

    const loaded = await resolveWorld(env, member.couple_id, body.worldId);
    if (!loaded.ok) return failCode(loaded.code, loaded.message);
    const state = loaded.world;

    // ---- 角色位置真值（反传送） ----
    const actorRes = await getActorState(env, state.worldId, auth.user.id);
    if (!actorRes.ok) return failCode(actorRes.code, actorRes.message);
    const claimed = body.position
      || (commands.find((c) => c && c.position) || {}).position
      || null;
    const accepted = await acceptActorPosition(env, state.worldId, auth.user.id, claimed, actorRes.actor, {
      world: state.world
    });
    if (!accepted.ok) return failCode(accepted.code, accepted.message);
    const actor = accepted.actor;
    if (!actor.position) {
      // 服务端尚无位置真值，且客户端也没上报 -> 无法做距离校验
      return failCode(ORBIT3_CODES.ACTOR_POSITION_UNKNOWN);
    }

    // ---- 逐条校验 ----
    const now = Date.now();
    const edits = [];
    const applied = [];
    for (const cmd of commands) {
      const verdict = validateOrbit3Command(cmd, {
        world: state.world,
        actor,
        range: TUNING.range,
        bedrock: TUNING.bedrock,
        now
      });
      if (!verdict.ok) return failCode(verdict.code, verdict.message);

      const target = normalizeTarget(cmd);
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

    // ---- 应用（乐观锁） ----
    const expectedRevision = Number.isFinite(Number(body.revision))
      ? Number(body.revision)
      : state.revision;
    const result = await applyOrbit3Edits(env, {
      worldId: state.worldId,
      expectedRevision,
      edits,
      state
    });
    if (!result.ok) return failCode(result.code, result.message);

    // ---- 拆除进度归档 ----
    for (const item of applied) {
      if (item.op !== "remove") continue;
      await completePendingRemoval(env, state.worldId, auth.user.id, `${item.target.x},${item.target.y},${item.target.z}`);
    }

    return json({ ok: true, revision: result.revision, applied });
  } catch (err) {
    return failDetail("SERVER", null, null, 500);
  }
}

/**
 * 拆除耗时闸门：同一 (角色, 格) 的拆除必须累计到 TUNING.demolition
 * 给出的时长才允许真正删除，避免快速请求绕过拆除限制。
 * 拒绝时返回 requiredSeconds / elapsedSeconds，客户端可显示
 * 「还要按住 0.6 秒」。
 */
async function gateRemoval(env, worldId, actorId, target, world, now) {
  const cellKey = `${target.x},${target.y},${target.z}`;
  const currentId = world.get(target.x, target.y, target.z);
  const seconds = demolitionSecondsForId(currentId);
  if (!Number.isFinite(seconds)) {
    return { ok: false, code: ORBIT3_CODES.BEDROCK_LOCKED, message: "基岩无法破坏" };
  }
  const durationMs = Math.max(0, seconds * 1000);
  const pendingRes = await getPendingRemoval(env, worldId, actorId, cellKey);
  if (!pendingRes.ok) {
    return { ok: false, code: pendingRes.code, message: pendingRes.message };
  }
  const pending = pendingRes.removal;
  const fresh = pending && !pending.done && pending.cell === cellKey && Number.isFinite(pending.startedAt);
  const requiredSeconds = Math.round((durationMs / 1000) * 1000) / 1000;
  if (!fresh) {
    const started = await putPendingRemoval(env, worldId, actorId, cellKey, {
      cell: cellKey,
      startedAt: now,
      durationMs,
      done: false
    });
    if (!started.ok) return { ok: false, code: started.code, message: started.message };
    return {
      ok: false,
      code: "REMOVAL_NOT_READY",
      message: `拆除进行中，还需 ${requiredSeconds.toFixed(2)} 秒`,
      requiredSeconds,
      elapsedSeconds: 0
    };
  }
  const elapsed = now - pending.startedAt;
  if (elapsed < durationMs) {
    return {
      ok: false,
      code: "REMOVAL_NOT_READY",
      message: `拆除进行中，还需 ${((durationMs - elapsed) / 1000).toFixed(2)} 秒`,
      requiredSeconds,
      elapsedSeconds: Math.round((elapsed / 1000) * 1000) / 1000
    };
  }
  return { ok: true, requiredSeconds, elapsedSeconds: Math.round((elapsed / 1000) * 1000) / 1000 };
}
