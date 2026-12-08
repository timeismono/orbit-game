// ============================================================
// ORBIT 3.0 · orbit3-store —— 3D 世界服务端存取（D1）
// ------------------------------------------------------------
// 职责：把「服务端世界真值」落到 D1：
//   - orbit3_worlds   ：世界元信息（seed / revision / couple_id）
//   - orbit3_chunks   ：区块方块数据（16³ = 4096 字节，base64 文本）
//   - orbit3_entities ：世界实体与「拆除进度」等运行时状态
//
// 真值模型：世界 = 种子生成的地形（确定性）+ 已提交的增量编辑。
//   服务端用同一套地形生成器（src/engine3d/terrain/**，纯逻辑、
//   无 three 依赖）按 seed 重建基线，再用 orbit3_chunks 里存下的
//   区块覆盖基线，于是服务端与客户端看到的是同一份世界。
//
// 降级：表未在目标库创建时，所有 D1 调用都返回
//   { ok:false, code:"WORLD_STORE_UNAVAILABLE" }
// 而不是抛 500。
// ============================================================

import { CHUNK_SIZE, VoxelWorld } from "./engine3d/voxel/index.mjs";
import { DEFAULT_SEED, generateTestWorld } from "./engine3d/terrain/index.mjs";
import { HOME_SEED, HOME_WORLD_ID, generateHomeWorld } from "./engine3d/terrain/home.mjs";
import { SHOWCASE_SEED, SHOWCASE_WORLD_ID, generateShowcaseWorld } from "./engine3d/terrain/showcase.mjs";

/** 区块边长（与引擎一致）。 */
export const ORBIT3_CHUNK_SIZE = CHUNK_SIZE;
/** 单区块字节数（16³）。 */
export const ORBIT3_CHUNK_BYTES = CHUNK_SIZE * CHUNK_SIZE * CHUNK_SIZE;
/** 世界存档格式（与客户端一致）。 */
export const ORBIT3_FORMAT = "orbit3d-world/v1";

/** 存储不可用（表缺失 / D1 异常）。 */
export const WORLD_STORE_UNAVAILABLE = "WORLD_STORE_UNAVAILABLE";
/** 世界不存在。 */
export const WORLD_NOT_FOUND = "WORLD_NOT_FOUND";
/** 乐观锁冲突。 */
export const CONFLICT = "CONFLICT";

const B64_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

/** Uint8Array -> base64（不依赖 Buffer / btoa，Worker 与 Node 通用）。 */
export function encodeChunkBase64(bytes) {
  let out = "";
  const n = bytes.length;
  for (let i = 0; i < n; i += 3) {
    const b0 = bytes[i];
    const b1 = i + 1 < n ? bytes[i + 1] : 0;
    const b2 = i + 2 < n ? bytes[i + 2] : 0;
    const trip = (b0 << 16) | (b1 << 8) | b2;
    out += B64_CHARS[(trip >> 18) & 63];
    out += B64_CHARS[(trip >> 12) & 63];
    out += i + 1 < n ? B64_CHARS[(trip >> 6) & 63] : "=";
    out += i + 2 < n ? B64_CHARS[trip & 63] : "=";
  }
  return out;
}

/** base64 -> Uint8Array。 */
export function decodeChunkBase64(text) {
  const clean = String(text || "").replace(/[^A-Za-z0-9+/]/g, "");
  const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let p = 0;
  let bits = 0;
  let value = 0;
  for (let i = 0; i < clean.length; i += 1) {
    const idx = B64_CHARS.indexOf(clean[i]);
    if (idx < 0) continue;
    value = (value << 6) | idx;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out[p] = (value >> bits) & 0xff;
      p += 1;
    }
  }
  return out;
}

/** worldId -> 地形生成器与默认种子（服务端与客户端共用同一套生成器）。 */
export const ORBIT3_WORLD_KINDS = Object.freeze({
  [HOME_WORLD_ID]: Object.freeze({ generate: generateHomeWorld, seed: HOME_SEED }),
  [SHOWCASE_WORLD_ID]: Object.freeze({ generate: generateShowcaseWorld, seed: SHOWCASE_SEED }),
  "local-test-world": Object.freeze({ generate: generateTestWorld, seed: DEFAULT_SEED })
});

/** 取某个 worldId 的地形生成器（未知 id 回退到测试世界）。 */
export function generatorForWorld(worldId) {
  const kind = ORBIT3_WORLD_KINDS[worldId];
  if (kind) return kind;
  return { generate: generateTestWorld, seed: DEFAULT_SEED };
}

/** 区块内线性索引（与引擎 voxel/index.mjs 的 localIndex 一致）。 */
export function chunkLocalIndex(x, y, z) {
  return (y * CHUNK_SIZE + z) * CHUNK_SIZE + x;
}

/** 由坐标推导区块坐标。 */
export function chunkCoordOf(x, y, z) {
  return {
    x: Math.floor(x / CHUNK_SIZE),
    y: Math.floor(y / CHUNK_SIZE),
    z: Math.floor(z / CHUNK_SIZE)
  };
}

/** 服务端世界状态：元信息 + 体素世界 + 实体表。 */
export function createOrbit3WorldState({ worldId, coupleId = null, seed = null, revision = 0 } = {}) {
  const kind = generatorForWorld(worldId);
  const useSeed = Number.isFinite(seed) ? seed : kind.seed;
  const world = kind.generate(useSeed);
  return {
    worldId,
    coupleId,
    seed: useSeed,
    revision: Number.isFinite(revision) ? revision : 0,
    format: ORBIT3_FORMAT,
    world,
    entities: new Map()
  };
}

function isStoreAvailable(env) {
  return !!(env && env.DB && typeof env.DB.prepare === "function");
}

/** 统一的 D1 异常兜底（表不存在 -> WORLD_STORE_UNAVAILABLE）。 */
function storeFail(err) {
  const msg = err && err.message ? String(err.message) : String(err);
  return { ok: false, code: WORLD_STORE_UNAVAILABLE, message: msg };
}

/**
 * 读取服务端世界真值。
 * @returns {Promise<{ok:true, world:object}|{ok:false, code:string, message?:string}>}
 */
export async function getOrbit3World(env, worldId) {
  if (!isStoreAvailable(env)) {
    return { ok: false, code: WORLD_STORE_UNAVAILABLE, message: "D1 未绑定" };
  }
  let row = null;
  try {
    row = await env.DB
      .prepare("SELECT id, couple_id, format, seed, revision FROM orbit3_worlds WHERE id = ?1")
      .bind(String(worldId))
      .first();
  } catch (err) {
    return storeFail(err);
  }
  if (!row) return { ok: false, code: WORLD_NOT_FOUND, message: `世界不存在：${worldId}` };

  const state = createOrbit3WorldState({
    worldId: row.id,
    coupleId: row.couple_id || null,
    seed: row.seed,
    revision: row.revision || 0
  });

  // 覆盖：已提交编辑过的区块
  try {
    const chunks = await env.DB
      .prepare("SELECT cx, cy, cz, data FROM orbit3_chunks WHERE world_id = ?1")
      .bind(String(worldId))
      .all();
    const rows = (chunks && chunks.results) || [];
    for (const c of rows) {
      const bytes = decodeChunkBase64(c.data);
      const chunk = state.world.chunkAt(c.cx * CHUNK_SIZE, c.cy * CHUNK_SIZE, c.cz * CHUNK_SIZE, true);
      if (!chunk) continue;
      chunk.data.set(bytes.subarray(0, chunk.data.length));
      chunk.dirty = false;
    }
  } catch (err) {
    return storeFail(err);
  }

  // 实体 / 运行时状态（拆除进度等）
  try {
    const ents = await env.DB
      .prepare("SELECT entity_id, kind, state_json FROM orbit3_entities WHERE world_id = ?1")
      .bind(String(worldId))
      .all();
    const rows = (ents && ents.results) || [];
    for (const e of rows) {
      let stateJson = null;
      try { stateJson = JSON.parse(e.state_json || "null"); } catch { stateJson = null; }
      state.entities.set(e.entity_id, { kind: e.kind, state: stateJson });
    }
  } catch (err) {
    return storeFail(err);
  }

  return { ok: true, world: state };
}

/** 创建（幂等 upsert）一个世界元信息行。 */
export async function ensureOrbit3World(env, { worldId, coupleId = null, seed = null } = {}) {
  if (!isStoreAvailable(env)) {
    return { ok: false, code: WORLD_STORE_UNAVAILABLE, message: "D1 未绑定" };
  }
  const kind = generatorForWorld(worldId);
  const useSeed = Number.isFinite(seed) ? seed : kind.seed;
  try {
    await env.DB
      .prepare(
        "INSERT INTO orbit3_worlds (id, couple_id, format, seed, revision, created_at, updated_at) " +
        "VALUES (?1, ?2, ?3, ?4, 0, ?5, ?5) " +
        "ON CONFLICT(id) DO UPDATE SET couple_id = COALESCE(excluded.couple_id, orbit3_worlds.couple_id), " +
        "updated_at = excluded.updated_at"
      )
      .bind(String(worldId), coupleId ? String(coupleId) : null, ORBIT3_FORMAT, useSeed, Date.now())
      .run();
  } catch (err) {
    return storeFail(err);
  }
  return { ok: true, worldId, seed: useSeed, revision: 0 };
}

/** 把世界的全部区块写成 D1 行（UPSERT，不删除任何行）。 */
export async function writeOrbit3Chunks(env, worldId, world, revision) {
  if (!isStoreAvailable(env)) {
    return { ok: false, code: WORLD_STORE_UNAVAILABLE, message: "D1 未绑定" };
  }
  const now = Date.now();
  const statements = [];
  for (const chunk of world.chunks.values()) {
    statements.push(
      env.DB
        .prepare(
          "INSERT INTO orbit3_chunks (world_id, cx, cy, cz, data, revision, updated_at) " +
          "VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7) " +
          "ON CONFLICT(world_id, cx, cy, cz) DO UPDATE SET data = excluded.data, " +
          "revision = excluded.revision, updated_at = excluded.updated_at"
        )
        .bind(
          String(worldId),
          chunk.coord.x,
          chunk.coord.y,
          chunk.coord.z,
          encodeChunkBase64(chunk.data),
          Number(revision) || 0,
          now
        )
    );
  }
  if (!statements.length) return { ok: true, chunks: 0 };
  try {
    await env.DB.batch(statements);
  } catch (err) {
    return storeFail(err);
  }
  return { ok: true, chunks: statements.length };
}

/**
 * 保存世界（整体覆盖区块 + 实体）。
 * @param {object} env
 * @param {{worldId:string, coupleId?:string, seed?:number, revision?:number,
 *          chunks?:Array, entities?:Array}} payload
 */
export async function saveOrbit3World(env, payload = {}) {
  const { worldId, coupleId = null, seed = null, revision = 0 } = payload;
  if (!isStoreAvailable(env)) {
    return { ok: false, code: WORLD_STORE_UNAVAILABLE, message: "D1 未绑定" };
  }
  const ensured = await ensureOrbit3World(env, { worldId, coupleId, seed });
  if (!ensured.ok) return ensured;

  // 区块
  if (Array.isArray(payload.chunks) && payload.chunks.length) {
    const now = Date.now();
    const statements = payload.chunks.map((c) =>
      env.DB
        .prepare(
          "INSERT INTO orbit3_chunks (world_id, cx, cy, cz, data, revision, updated_at) " +
          "VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7) " +
          "ON CONFLICT(world_id, cx, cy, cz) DO UPDATE SET data = excluded.data, " +
          "revision = excluded.revision, updated_at = excluded.updated_at"
        )
        .bind(
          String(worldId),
          c.cx | 0,
          c.cy | 0,
          c.cz | 0,
          typeof c.data === "string" ? c.data : encodeChunkBase64(c.data),
          Number(revision) || 0,
          now
        )
    );
    try {
      await env.DB.batch(statements);
    } catch (err) {
      return storeFail(err);
    }
  }

  // 实体（UPSERT）
  if (Array.isArray(payload.entities) && payload.entities.length) {
    const now = Date.now();
    const statements = payload.entities.map((e) =>
      env.DB
        .prepare(
          "INSERT INTO orbit3_entities (world_id, entity_id, kind, state_json, updated_at) " +
          "VALUES (?1, ?2, ?3, ?4, ?5) " +
          "ON CONFLICT(world_id, entity_id) DO UPDATE SET kind = excluded.kind, " +
          "state_json = excluded.state_json, updated_at = excluded.updated_at"
        )
        .bind(
          String(worldId),
          String(e.entity_id),
          String(e.kind || "generic"),
          typeof e.state_json === "string" ? e.state_json : JSON.stringify(e.state_json ?? null),
          now
        )
    );
    try {
      await env.DB.batch(statements);
    } catch (err) {
      return storeFail(err);
    }
  }
  return { ok: true, worldId, revision: Number(revision) || 0 };
}

/**
 * 应用增量编辑（乐观锁）。
 *
 * 流程：
 *   1. `UPDATE orbit3_worlds SET revision = revision + 1 WHERE id = ? AND revision = ?`
 *      —— 影响行数为 0 说明有并发写入，返回 CONFLICT。
 *   2. 把编辑写进体素世界（有编辑的区块落 D1）。
 *
 * @param {object} env
 * @param {{worldId:string, expectedRevision:number,
 *          edits:Array<{x:number,y:number,z:number,blockId:number}>,
 *          state?:object}} payload
 */
export async function applyOrbit3Edits(env, payload = {}) {
  const { worldId, expectedRevision = 0, edits = [] } = payload;
  if (!isStoreAvailable(env)) {
    return { ok: false, code: WORLD_STORE_UNAVAILABLE, message: "D1 未绑定" };
  }
  const state = payload.state || null;
  if (!state || !state.world) {
    return { ok: false, code: WORLD_NOT_FOUND, message: "缺少世界状态" };
  }
  const now = Date.now();
  let res = null;
  try {
    res = await env.DB
      .prepare(
        "UPDATE orbit3_worlds SET revision = revision + 1, updated_at = ?1 " +
        "WHERE id = ?2 AND revision = ?3"
      )
      .bind(now, String(worldId), Number(expectedRevision) || 0)
      .run();
  } catch (err) {
    return storeFail(err);
  }
  const changes = res && res.meta ? Number(res.meta.changes || 0) : 0;
  if (changes === 0) {
    return { ok: false, code: CONFLICT, message: "世界已被其他客户端更新，请重试" };
  }

  // 应用编辑（trackEdit=false：编辑已由 D1 区块承载）
  const touched = new Set();
  for (const e of edits) {
    const x = Number(e.x), y = Number(e.y), z = Number(e.z);
    const blockId = Number(e.blockId);
    if (!Number.isInteger(x) || !Number.isInteger(y) || !Number.isInteger(z)) continue;
    if (!Number.isInteger(blockId)) continue;
    if (!state.world.inBounds(x, y, z)) continue;
    const keys = state.world.set(x, y, z, blockId, false);
    for (const k of keys) touched.add(k);
    state.world.edits.set(`${x},${y},${z}`, blockId);
  }

  const nextRevision = (Number(expectedRevision) || 0) + 1;
  state.revision = nextRevision;
  const written = await writeOrbit3Chunks(env, worldId, state.world, nextRevision);
  if (!written.ok) return written;
  return { ok: true, revision: nextRevision, applied: edits.length, chunks: written.chunks };
}

// ------------------------------------------------------------
// 拆除进度（pendingRemoval）—— 防「快速请求绕过拆除耗时」
// ------------------------------------------------------------

/** 拆除进度记录的 entity_id。 */
export function removalEntityId(actorId, cellKey) {
  return `removal:${actorId}:${cellKey}`;
}

/** 读取拆除进度（不存在返回 null）。 */
export async function getPendingRemoval(env, worldId, actorId, cellKey) {
  if (!isStoreAvailable(env)) {
    return { ok: false, code: WORLD_STORE_UNAVAILABLE, message: "D1 未绑定" };
  }
  try {
    const row = await env.DB
      .prepare("SELECT state_json FROM orbit3_entities WHERE world_id = ?1 AND entity_id = ?2")
      .bind(String(worldId), removalEntityId(actorId, cellKey))
      .first();
    if (!row) return { ok: true, removal: null };
    let parsed = null;
    try { parsed = JSON.parse(row.state_json || "null"); } catch { parsed = null; }
    return { ok: true, removal: parsed };
  } catch (err) {
    return storeFail(err);
  }
}

/** 写入 / 覆盖拆除进度（UPSERT，不删除行）。 */
export async function putPendingRemoval(env, worldId, actorId, cellKey, state) {
  if (!isStoreAvailable(env)) {
    return { ok: false, code: WORLD_STORE_UNAVAILABLE, message: "D1 未绑定" };
  }
  try {
    await env.DB
      .prepare(
        "INSERT INTO orbit3_entities (world_id, entity_id, kind, state_json, updated_at) " +
        "VALUES (?1, ?2, 'pending_removal', ?3, ?4) " +
        "ON CONFLICT(world_id, entity_id) DO UPDATE SET kind = excluded.kind, " +
        "state_json = excluded.state_json, updated_at = excluded.updated_at"
      )
      .bind(String(worldId), removalEntityId(actorId, cellKey), JSON.stringify(state), Date.now())
      .run();
    return { ok: true };
  } catch (err) {
    return storeFail(err);
  }
}

// ------------------------------------------------------------
// 角色位置真值（反传送的服务端基准）
// ------------------------------------------------------------

/** 角色位置记录的 entity_id。 */
export function actorEntityId(userId) {
  return `actor:${userId}`;
}

/**
 * 读取服务端记录的角色位置真值。
 * @returns {Promise<{ok:true, actor:object|null}|{ok:false, code:string}>}
 */
export async function getActorState(env, worldId, userId) {
  if (!isStoreAvailable(env)) {
    return { ok: false, code: WORLD_STORE_UNAVAILABLE, message: "D1 未绑定" };
  }
  try {
    const row = await env.DB
      .prepare("SELECT state_json FROM orbit3_entities WHERE world_id = ?1 AND entity_id = ?2")
      .bind(String(worldId), actorEntityId(userId))
      .first();
    if (!row) return { ok: true, actor: null };
    let parsed = null;
    try { parsed = JSON.parse(row.state_json || "null"); } catch { parsed = null; }
    return { ok: true, actor: parsed };
  } catch (err) {
    return storeFail(err);
  }
}

/** 写入服务端记录的角色位置真值（UPSERT）。 */
export async function putActorState(env, worldId, userId, state) {
  if (!isStoreAvailable(env)) {
    return { ok: false, code: WORLD_STORE_UNAVAILABLE, message: "D1 未绑定" };
  }
  try {
    await env.DB
      .prepare(
        "INSERT INTO orbit3_entities (world_id, entity_id, kind, state_json, updated_at) " +
        "VALUES (?1, ?2, 'actor', ?3, ?4) " +
        "ON CONFLICT(world_id, entity_id) DO UPDATE SET kind = excluded.kind, " +
        "state_json = excluded.state_json, updated_at = excluded.updated_at"
      )
      .bind(String(worldId), actorEntityId(userId), JSON.stringify(state), Date.now())
      .run();
    return { ok: true };
  } catch (err) {
    return storeFail(err);
  }
}

/** 标记拆除进度完成（保留行，便于审计；不 DELETE）。 */
export async function completePendingRemoval(env, worldId, actorId, cellKey) {
  return putPendingRemoval(env, worldId, actorId, cellKey, {
    cell: cellKey,
    done: true,
    completedAt: Date.now()
  });
}
