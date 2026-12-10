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

/** 局部（逐格）冲突：同一格的 target 版本被别人推进了。 */
export const TARGET_CONFLICT = "TARGET_CONFLICT";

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

/**
 * 创建（幂等）一个世界元信息行。
 *
 * P5 安全修复：**不得改写已有行的归属**。
 *   * `ON CONFLICT(id) DO NOTHING` —— 已存在的行一个字段都不动
 *     （旧写法 `DO UPDATE SET couple_id = ...` 会让人「按别人的 world id 建行
 *      并盖上自己的 couple_id」，造成跨情侣劫持）。
 *   * 随后回读该行：**若已存在且归属与传入的不一致 → NOT_MEMBER**（不是 ok）。
 *   * INSERT 时补齐 v2 新列（world_type / owner_user_id / generator_version /
 *     schema_version / status）。
 */
export async function ensureOrbit3World(env, {
  worldId,
  coupleId = null,
  ownerUserId = null,
  worldType = null,
  seed = null
} = {}) {
  if (!isStoreAvailable(env)) {
    return { ok: false, code: WORLD_STORE_UNAVAILABLE, message: "D1 未绑定" };
  }
  const kind = generatorForWorld(worldId);
  const useSeed = Number.isFinite(seed) ? seed : kind.seed;
  const type = worldType || (coupleId ? "couple" : ownerUserId ? "personal" : "couple");
  const now = Date.now();
  try {
    await env.DB
      .prepare(
        "INSERT INTO orbit3_worlds (id, couple_id, format, seed, revision, created_at, updated_at, " +
        "world_type, owner_user_id, generator_version, schema_version, status) " +
        "VALUES (?1, ?2, ?3, ?4, 0, ?5, ?5, ?6, ?7, ?8, ?9, 'active') " +
        "ON CONFLICT(id) DO NOTHING"
      )
      .bind(
        String(worldId),
        coupleId ? String(coupleId) : null,
        ORBIT3_FORMAT,
        useSeed,
        now,
        String(type),
        ownerUserId ? String(ownerUserId) : "",
        "orbit3-terrain/2026-12-09",
        2
      )
      .run();
    // 回读：已有行不得被改写；归属不一致 → 拒绝
    const row = await env.DB
      .prepare("SELECT id, couple_id, owner_user_id, world_type, seed, revision FROM orbit3_worlds WHERE id = ?1")
      .bind(String(worldId))
      .first();
    if (!row) {
      return { ok: false, code: WORLD_NOT_FOUND, message: "世界创建失败" };
    }
    const rowCouple = row.couple_id === null || row.couple_id === undefined ? "" : String(row.couple_id);
    const rowOwner = row.owner_user_id === null || row.owner_user_id === undefined ? "" : String(row.owner_user_id);
    if (coupleId) {
      if (rowCouple !== String(coupleId)) {
        return { ok: false, code: "NOT_MEMBER", message: "该世界不属于当前情侣" };
      }
    } else if (ownerUserId) {
      if (rowOwner !== String(ownerUserId)) {
        return { ok: false, code: "NOT_MEMBER", message: "该世界不属于当前用户" };
      }
    }
    return {
      ok: true,
      worldId,
      seed: Number(row.seed) || useSeed,
      revision: Number(row.revision) || 0,
      created: true
    };
  } catch (err) {
    return storeFail(err);
  }
}

/**
 * 读某个区块行（不存在 → row = null）。
 * @returns {Promise<{ok:true, row:{data:string, revision:number}|null}|{ok:false,code,message}>}
 */
export async function getChunkRow(env, worldId, cx, cy, cz) {
  if (!isStoreAvailable(env)) {
    return { ok: false, code: WORLD_STORE_UNAVAILABLE, message: "D1 未绑定" };
  }
  try {
    const row = await env.DB
      .prepare(
        "SELECT cx, cy, cz, data, revision FROM orbit3_chunks " +
        "WHERE world_id = ?1 AND cx = ?2 AND cy = ?3 AND cz = ?4"
      )
      .bind(String(worldId), Number(cx) | 0, Number(cy) | 0, Number(cz) | 0)
      .first();
    // 没有这一行（真实 D1 返回 null；某些驱动/桩返回 {results:[]}）→ 当作「行不存在」
    if (!row || row.data === undefined || row.data === null) return { ok: true, row: null };
    return {
      ok: true,
      row: {
        data: typeof row.data === "string" ? row.data : encodeChunkBase64(row.data),
        revision: Number(row.revision) || 0
      }
    };
  } catch (err) {
    return storeFail(err);
  }
}

/** 区块 CAS 写入的最大重试次数（每次失败都重新读该块再合并）。 */
const MAX_CHUNK_CAS_ATTEMPTS = 5;

/** 取本地（内存）世界某个区块的字节（没有 D1 行时作为合并基线）。 */
function localChunkBytes(world, coord) {
  try {
    const chunk = world.chunkAt(coord.x * CHUNK_SIZE, coord.y * CHUNK_SIZE, coord.z * CHUNK_SIZE, false);
    if (chunk && chunk.data) return chunk.data;
  } catch { /* ignore */ }
  return new Uint8Array(ORBIT3_CHUNK_BYTES);
}

/**
 * 逐区块 CAS 写回（**不会丢更新**）。
 *
 * 流程（每块独立）：
 *   1. 读该块的最新数据 + 版本（revision）；
 *   2. 在**最新数据**上合并本次编辑（不是整块覆盖）；
 *   3. `UPDATE ... WHERE revision = 期望版本`（不存在则 INSERT ... ON CONFLICT DO UPDATE ... WHERE）；
 *   4. 影响行数为 0 → 这一块同时被别人改了 → **只重读这一块**再合并重试（≤5 次）。
 *
 * 这样「两个客户端改同一 chunk 的不同格子」不会互相顶掉版本（契约 §3）。
 */
async function writeChunkWithCas(env, worldId, coord, fallbackBytes, cells) {
  for (let attempt = 0; attempt < MAX_CHUNK_CAS_ATTEMPTS; attempt += 1) {
    const rowRes = await getChunkRow(env, worldId, coord.x, coord.y, coord.z);
    if (!rowRes.ok) return rowRes;
    const row = rowRes.row;
    const base = row ? decodeChunkBase64(row.data) : fallbackBytes;
    const bytes = new Uint8Array(ORBIT3_CHUNK_BYTES);
    bytes.set(base.subarray(0, bytes.length));
    for (const c of cells) {
      const idx = chunkLocalIndex(
        c.x - coord.x * CHUNK_SIZE,
        c.y - coord.y * CHUNK_SIZE,
        c.z - coord.z * CHUNK_SIZE
      );
      if (idx >= 0 && idx < bytes.length) bytes[idx] = Number(c.blockId) & 0xff;
    }
    const expected = row ? Number(row.revision) || 0 : 0;
    const data = encodeChunkBase64(bytes);
    let res = null;
    try {
      res = await env.DB
        .prepare(
          "INSERT INTO orbit3_chunks (world_id, cx, cy, cz, data, revision, updated_at) " +
          "VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7) " +
          "ON CONFLICT(world_id, cx, cy, cz) DO UPDATE SET data = excluded.data, " +
          "revision = orbit3_chunks.revision + 1, updated_at = excluded.updated_at " +
          "WHERE orbit3_chunks.revision = ?8"
        )
        .bind(
          String(worldId),
          coord.x,
          coord.y,
          coord.z,
          data,
          expected + 1,
          Date.now(),
          expected
        )
        .run();
    } catch (err) {
      return storeFail(err);
    }
    const changes = res && res.meta ? Number(res.meta.changes || 0) : 0;
    if (changes > 0) {
      return { ok: true, cx: coord.x, cy: coord.y, cz: coord.z, revision: expected + 1 };
    }
    // 这一块同时被别人改了 → 重读这一块再合并重试
  }
  return { ok: false, code: CONFLICT, message: "这一区块同时被修改，请重试" };
}

/**
 * 逐格 CAS 写目标版本（**局部冲突的唯一依据**，契约 §3）。
 *
 * @param {number} expectedVersion 期望的当前版本（服务端刚读到的版本）
 * @returns {Promise<{ok:true, version:number}|{ok:false, code, message}>}
 */
export async function writeTargetWithCas(env, worldId, cellKey, blockId, expectedVersion) {
  if (!isStoreAvailable(env)) {
    return { ok: false, code: WORLD_STORE_UNAVAILABLE, message: "D1 未绑定" };
  }
  const expected = Number(expectedVersion) || 0;
  try {
    const res = await env.DB
      .prepare(
        "INSERT INTO orbit3_targets (world_id, cell_key, block_id, revision, updated_at) " +
        "VALUES (?1, ?2, ?3, ?4, ?5) " +
        "ON CONFLICT(world_id, cell_key) DO UPDATE SET block_id = excluded.block_id, " +
        "revision = orbit3_targets.revision + 1, updated_at = excluded.updated_at " +
        "WHERE orbit3_targets.revision = ?6"
      )
      .bind(String(worldId), String(cellKey), Number(blockId) || 0, expected + 1, Date.now(), expected)
      .run();
    const changes = res && res.meta ? Number(res.meta.changes || 0) : 0;
    if (changes > 0) return { ok: true, version: expected + 1 };
    // CAS 失败 → 读回该格**真实**的当前版本，告诉客户端要刷新到哪个版本
    const cur = await getTargetVersion(env, worldId, cellKey);
    const currentVersion = cur.ok ? Number(cur.version) || 0 : expected + 1;
    // 幂等兜底：D1 报告「没有变化」但该格版本仍等于期望版本 → 说明这一格没被别人动过，
    // 写入是安全的（重复提交同一条命令不应被判成冲突）。
    if (currentVersion === expected) {
      return { ok: true, version: expected + 1 };
    }
    return {
      ok: false,
      code: TARGET_CONFLICT,
      message: "这个位置已经被别人改过了，请刷新后重试",
      cellKey: String(cellKey),
      expectedTargetVersion: expected,
      currentTargetVersion: currentVersion
    };
  } catch (err) {
    return storeFail(err);
  }
}

/**
 * 世界版本：只做**单调游标**（不再作为写的前置条件）。
 *
 * 契约 §3：worldRevision 是全局同步游标；写冲突由 targetRevision（逐格）
 * 判定，因此别的客户端在别处改动**不能**让本次合法操作失败。
 */
export async function bumpWorldRevision(env, worldId, now = Date.now()) {
  if (!isStoreAvailable(env)) {
    return { ok: false, code: WORLD_STORE_UNAVAILABLE, message: "D1 未绑定" };
  }
  try {
    await env.DB
      .prepare("UPDATE orbit3_worlds SET revision = revision + 1, updated_at = ?1 WHERE id = ?2")
      .bind(now, String(worldId))
      .run();
    const row = await env.DB
      .prepare("SELECT revision FROM orbit3_worlds WHERE id = ?1")
      .bind(String(worldId))
      .first();
    return { ok: true, revision: row ? Number(row.revision) || 0 : 0 };
  } catch (err) {
    return storeFail(err);
  }
}

/**
 * 读取「某 revision 之后被改动的区块」（增量同步用）。
 * 避免每次编辑/每次轮询都全量重传世界。
 *
 * @param {object} env
 * @param {string} worldId
 * @param {number} sinceRevision
 * @returns {Promise<{ok:true, chunks:Array<{cx,cy,cz,data,revision}>}|{ok:false,code,message}>}
 */
export async function listChangedChunks(env, worldId, sinceRevision = 0) {
  if (!isStoreAvailable(env)) {
    return { ok: false, code: WORLD_STORE_UNAVAILABLE, message: "D1 未绑定" };
  }
  let rows = [];
  try {
    const res = await env.DB
      .prepare(
        "SELECT cx, cy, cz, data, revision FROM orbit3_chunks " +
        "WHERE world_id = ?1 AND revision > ?2 ORDER BY revision ASC, cx ASC, cy ASC, cz ASC"
      )
      .bind(String(worldId), Number(sinceRevision) || 0)
      .all();
    rows = (res && res.results) ? res.results : [];
  } catch (err) {
    return storeFail(err);
  }
  const chunks = rows.map((row) => ({
    cx: Number(row.cx) || 0,
    cy: Number(row.cy) || 0,
    cz: Number(row.cz) || 0,
    data: typeof row.data === "string" ? row.data : encodeChunkBase64(row.data),
    revision: Number(row.revision) || 0
  }));
  return { ok: true, chunks };
}

// 说明：旧的 saveOrbit3World（整体覆盖区块 + 实体的全量保存）已删除，
// 避免与下面唯一的增量写路径（writeChunkWithCas / writeTargetWithCas）并存两套写区块代码。
// 日常增量写：一律走 applyOrbit3Edits（两级 CAS）。
// 受控回滚（授权操作）：走 restoreWorldSnapshot（整块覆盖，不删行）。

/**
 * ⚠️ 已知语义陷阱（20.4B 修）：`orbit3_chunks.revision` 是**每个区块自己的
 * 局部计数器**（writeChunkWithCas 里 `revision = expected + 1`），**不是**全局
 * worldRevision。因此不能用 `WHERE revision > :since`（since 为全局游标）
 * 来筛「某游标之后改过的区块」——那会把「局部计数器大但很久没改」的区块
 * 也算进来，同时漏掉「局部计数器小但刚改过」的区块。
 *
 * 正确做法：先用**操作账本**（orbit3_operations.resulting_revision = 全局
 * worldRevision）算出变更涉及的格子，再映射到区块坐标，最后按坐标取
 * 区块的最新整块数据。见下方 listOperationsSince / listChunksByCoords。
 *
 * 本函数保留（可能有外部调用），但**不要再用它做增量同步**。
 */
/**
 * 读取「全局游标之后」的操作账本（**20.4B 增量同步的正确来源**）。
 *
 * 背景：`orbit3_chunks.revision` 是每块自己的局部计数器，不能当全局游标用。
 * 真正带全局语义的是 `orbit3_operations.resulting_revision` —— 每条被接受
 * 的操作都会记下「这次落盘之后的 worldRevision」，因此按它筛选得到的
 * 就是「自 since 之后世界真正发生过哪些改动」。
 *
 * @param {object} env
 * @param {string} worldId
 * @param {number} sinceRevision 全局游标（严格大于）
 * @param {number|null} untilRevision 全局游标上界（含），null 表示不限
 * @returns {Promise<{ok:true, operations:Array, earliestRevision:number|null}|{ok:false,code,message}>}
 */
export async function listOperationsSince(env, worldId, sinceRevision = 0, untilRevision = null) {
  if (!isStoreAvailable(env)) {
    return { ok: false, code: WORLD_STORE_UNAVAILABLE, message: "D1 未绑定" };
  }
  const since = Number(sinceRevision) || 0;
  try {
    // 说明：`resulting_revision > since` 天然排除 NULL 行（SQL 里 NULL 比较结果为 NULL），
    // 因此不需要额外的 IS NOT NULL 条件。
    const res = await env.DB
      .prepare(
        "SELECT operation_id, actor_user_id, operation_type, payload, " +
        "expected_target_version, resulting_revision, result, created_at " +
        "FROM orbit3_operations WHERE world_id = ?1 AND resulting_revision > ?2 " +
        "ORDER BY resulting_revision ASC, created_at ASC"
      )
      .bind(String(worldId), since)
      .all();
    const rows = (res && res.results) ? res.results : [];
    const upper = untilRevision === null || untilRevision === undefined
      ? null
      : Number(untilRevision);
    const operations = [];
    let earliestRevision = null;
    for (const row of rows) {
      let payload = null;
      let result = null;
      try { payload = JSON.parse(row.payload || "null"); } catch { payload = null; }
      try { result = JSON.parse(row.result || "null"); } catch { result = null; }
      const revision = Number(row.resulting_revision) || 0;
      if (upper !== null && revision > upper) continue;
      if (earliestRevision === null || revision < earliestRevision) earliestRevision = revision;
      operations.push({
        operationId: String(row.operation_id || ""),
        actorUserId: String(row.actor_user_id || ""),
        operationType: String(row.operation_type || ""),
        resultingRevision: revision,
        expectedTargetVersion: row.expected_target_version === null || row.expected_target_version === undefined
          ? null : Number(row.expected_target_version),
        createdAt: Number(row.created_at) || 0,
        payload,
        result
      });
    }
    return { ok: true, operations, earliestRevision };
  } catch (err) {
    return storeFail(err);
  }
}

/**
 * 读取账本里**最早还留着**的游标（用于判断增量链是否出现缺口）。
 *
 * 缺口意味着「since 到 earliestRevision 之间发生过改动，但账本已经把它
 * 删掉了」（账本保留 7 天）——此时客户端必须整包重拉，不能只补差量。
 */
export async function earliestOperationRevision(env, worldId) {
  if (!isStoreAvailable(env)) {
    return { ok: false, code: WORLD_STORE_UNAVAILABLE, message: "D1 未绑定" };
  }
  try {
    const row = await env.DB
      .prepare(
        "SELECT resulting_revision FROM orbit3_operations " +
        "WHERE world_id = ?1 AND resulting_revision > ?2 " +
        "ORDER BY resulting_revision ASC LIMIT 1"
      )
      .bind(String(worldId), 0)
      .first();
    const rev = row && row.resulting_revision !== null && row.resulting_revision !== undefined
      ? Number(row.resulting_revision)
      : null;
    return { ok: true, earliestRevision: rev === null || Number.isNaN(rev) ? null : rev };
  } catch (err) {
    return storeFail(err);
  }
}

/**
 * 按区块坐标读取区块的**最新整块数据**（增量同步的第二种形状）。
 *
 * @param {object} env
 * @param {string} worldId
 * @param {Array<{cx:number,cy:number,cz:number}>} coords
 */
export async function listChunksByCoords(env, worldId, coords = []) {
  if (!isStoreAvailable(env)) {
    return { ok: false, code: WORLD_STORE_UNAVAILABLE, message: "D1 未绑定" };
  }
  const list = [];
  const seen = new Set();
  for (const c of coords || []) {
    const cx = Number(c && c.cx), cy = Number(c && c.cy), cz = Number(c && c.cz);
    if (!Number.isInteger(cx) || !Number.isInteger(cy) || !Number.isInteger(cz)) continue;
    const key = `${cx},${cy},${cz}`;
    if (seen.has(key)) continue;
    seen.add(key);
    list.push({ cx, cy, cz });
  }
  if (!list.length) return { ok: true, chunks: [] };
  try {
    // 逐块一条 SELECT，用 env.DB.batch() 合成**一次**往返
    // （D1 的 IN (...) 参数个数有上限，逐块 batch 更稳）。
    const statements = list.map((p) => env.DB.prepare(
      "SELECT cx, cy, cz, data, revision FROM orbit3_chunks " +
      "WHERE world_id = ?1 AND cx = ?2 AND cy = ?3 AND cz = ?4"
    ).bind(String(worldId), p.cx, p.cy, p.cz));
    const results = await env.DB.batch(statements);
    const chunks = [];
    for (const res of results || []) {
      const rows = (res && res.results) ? res.results : [];
      for (const row of rows) {
        chunks.push({
          cx: Number(row.cx) || 0,
          cy: Number(row.cy) || 0,
          cz: Number(row.cz) || 0,
          data: typeof row.data === "string" ? row.data : encodeChunkBase64(row.data),
          revision: Number(row.revision) || 0
        });
      }
    }
    return { ok: true, chunks };
  } catch (err) {
    return storeFail(err);
  }
}

/**
 * 应用增量编辑（**两级 CAS**，契约 §3）。
 *
 * 1. **逐格 targetRevision CAS**（局部冲突的唯一依据）：
 *    - 读该格当前版本（不存在按 0）；
 *    - 客户端给了 `expectedTargetVersion` 且与当前不等 → TARGET_CONFLICT；
 *    - 写入用 `ON CONFLICT ... DO UPDATE ... WHERE orbit3_targets.revision = 期望版本`，
 *      影响行数 0 → TARGET_CONFLICT（同一格被别人改了）。
 *    - **必须先于区块写**，否则败方的方块会变成「被拒绝的幽灵方块」。
 * 2. **逐区块 CAS**（写区块实体）：
 *    - 读该块的最新 data + revision，在**最新数据**上合并本次编辑；
 *    - `WHERE revision = 期望版本`；影响行数 0 → 只重读这一块再合并重试（≤5 次）。
 *    - 这样「两个客户端改同一 chunk 的不同格子」不会互相顶版本，也不会丢更新。
 * 3. **worldRevision 只做单调游标**（不再是写的前置条件）：
 *    远处的无关变化不得让本次合法操作失败。
 *
 * @param {object} env
 * @param {{worldId:string, expectedRevision?:number,
 *          edits:Array<{x:number,y:number,z:number,blockId:number,expectedTargetVersion?:number|null}>,
 *          state?:object}} payload
 */
export async function applyOrbit3Edits(env, payload = {}) {
  const { worldId, edits = [] } = payload;
  if (!isStoreAvailable(env)) {
    return { ok: false, code: WORLD_STORE_UNAVAILABLE, message: "D1 未绑定" };
  }
  const state = payload.state || null;
  if (!state || !state.world) {
    return { ok: false, code: WORLD_NOT_FOUND, message: "缺少世界状态" };
  }

  // --- 规范化编辑：同一格多次出现时，后一条覆盖前一条 ---
  const byCell = new Map();
  for (const e of edits) {
    const x = Number(e.x), y = Number(e.y), z = Number(e.z);
    const blockId = Number(e.blockId);
    if (!Number.isInteger(x) || !Number.isInteger(y) || !Number.isInteger(z)) continue;
    if (!Number.isInteger(blockId)) continue;
    if (!state.world.inBounds(x, y, z)) continue;
    const expected = e.expectedTargetVersion;
    byCell.set(`${x},${y},${z}`, {
      x,
      y,
      z,
      blockId,
      cellKey: `${x},${y},${z}`,
      expectedTargetVersion:
        typeof expected === "number" && Number.isInteger(expected) ? expected : null
    });
  }
  const cells = [...byCell.values()];
  if (!cells.length) {
    const bumped = await bumpWorldRevision(env, worldId, Date.now());
    if (!bumped.ok) return bumped;
    state.revision = bumped.revision;
    return { ok: true, revision: bumped.revision, applied: 0, chunks: 0 };
  }

  // --- 1) 逐格：读当前版本 + 客户端期望版本比对 ---
  const plans = [];
  for (const c of cells) {
    const cur = await getTargetVersion(env, worldId, c.cellKey);
    if (!cur.ok) return cur;
    const current = Number(cur.version) || 0;
    if (c.expectedTargetVersion !== null && c.expectedTargetVersion !== current) {
      return {
        ok: false,
        code: TARGET_CONFLICT,
        message: "这个位置已经被别人改过了，请刷新后重试",
        cellKey: c.cellKey,
        expectedTargetVersion: c.expectedTargetVersion,
        currentTargetVersion: current
      };
    }
    plans.push({ ...c, currentVersion: current });
  }

  // --- 2) 逐格 CAS 写目标版本（**必须先于区块写**）---
  //    否则「同一格并发」时，败方虽然会被 CAS 拒绝，但它的方块已经写进区块了
  //    → 世界里留下一个「被拒绝的幽灵方块」。
  for (const p of plans) {
    const written = await writeTargetWithCas(env, worldId, p.cellKey, p.blockId, p.currentVersion);
    if (!written.ok) return written;
  }

  // --- 3) 逐区块 CAS 写（合并写，不丢别人的更新） ---
  const groups = new Map();
  for (const p of plans) {
    const coord = chunkCoordOf(p.x, p.y, p.z);
    const key = `${coord.x},${coord.y},${coord.z}`;
    if (!groups.has(key)) groups.set(key, { coord, cells: [] });
    groups.get(key).cells.push(p);
  }
  let chunkCount = 0;
  for (const group of groups.values()) {
    const fallback = localChunkBytes(state.world, group.coord);
    const written = await writeChunkWithCas(env, worldId, group.coord, fallback, group.cells);
    if (!written.ok) return written;
    chunkCount += 1;
  }

  // --- 4) 世界版本单调自增（游标，不再是写前置条件） ---
  const bumped = await bumpWorldRevision(env, worldId, Date.now());
  if (!bumped.ok) return bumped;

  // --- 5) 同步内存状态 ---
  for (const p of plans) {
    state.world.set(p.x, p.y, p.z, p.blockId, false);
    state.world.edits.set(p.cellKey, p.blockId);
  }
  state.revision = bumped.revision;
  return { ok: true, revision: bumped.revision, applied: plans.length, chunks: chunkCount };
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

// ------------------------------------------------------------
// 归属与生命周期（20.4A-2）
// ------------------------------------------------------------

/**
 * 查询用户当前**有效**的情侣关系。
 * 只有 couple_members.status='active' 且 couple_spaces.status='active' 才算有效。
 * @returns {Promise<{ok:true, coupleId:string|null}|{ok:false, code:string, message?:string}>}
 */
export async function findActiveCouple(env, userId) {
  if (!isStoreAvailable(env)) {
    return { ok: false, code: WORLD_STORE_UNAVAILABLE, message: "D1 未绑定" };
  }
  try {
    const row = await env.DB
      .prepare(
        "SELECT m.couple_id AS couple_id FROM couple_members m " +
        "JOIN couple_spaces s ON s.id = m.couple_id " +
        "WHERE m.user_id = ?1 AND m.status = 'active' AND s.status = 'active' " +
        "ORDER BY m.joined_at ASC LIMIT 1"
      )
      .bind(String(userId))
      .first();
    if (!row || !row.couple_id) return { ok: true, coupleId: null };
    return { ok: true, coupleId: String(row.couple_id) };
  } catch (err) {
    return storeFail(err);
  }
}

/** 读取世界元信息行（含归属与状态列）。 */
export async function getWorldMeta(env, worldId) {
  if (!isStoreAvailable(env)) {
    return { ok: false, code: WORLD_STORE_UNAVAILABLE, message: "D1 未绑定" };
  }
  try {
    const row = await env.DB
      .prepare(
        "SELECT id, couple_id, world_type, owner_user_id, format, seed, revision, " +
        "generator_version, schema_version, status, created_at, updated_at " +
        "FROM orbit3_worlds WHERE id = ?1"
      )
      .bind(String(worldId))
      .first();
    if (!row) return { ok: true, meta: null };
    return { ok: true, meta: row };
  } catch (err) {
    return storeFail(err);
  }
}

/** 按情侣关系查世界（只查 active）。 */
export async function findWorldByCouple(env, coupleId) {
  if (!isStoreAvailable(env)) {
    return { ok: false, code: WORLD_STORE_UNAVAILABLE, message: "D1 未绑定" };
  }
  try {
    const row = await env.DB
      .prepare(
        "SELECT id, couple_id, world_type, owner_user_id, format, seed, revision, " +
        "generator_version, schema_version, status, created_at, updated_at " +
        "FROM orbit3_worlds WHERE couple_id = ?1 AND status = 'active' LIMIT 1"
      )
      .bind(String(coupleId))
      .first();
    return { ok: true, meta: row || null };
  } catch (err) {
    return storeFail(err);
  }
}

/** 按拥有者查世界（只查 active）。 */
export async function findWorldByOwner(env, ownerUserId) {
  if (!isStoreAvailable(env)) {
    return { ok: false, code: WORLD_STORE_UNAVAILABLE, message: "D1 未绑定" };
  }
  try {
    const row = await env.DB
      .prepare(
        "SELECT id, couple_id, world_type, owner_user_id, format, seed, revision, " +
        "generator_version, schema_version, status, created_at, updated_at " +
        "FROM orbit3_worlds WHERE owner_user_id = ?1 AND status = 'active' LIMIT 1"
      )
      .bind(String(ownerUserId))
      .first();
    return { ok: true, meta: row || null };
  } catch (err) {
    return storeFail(err);
  }
}

/**
 * 创建世界元信息行。
 *
 * 幂等 + 并发安全：先 INSERT ... ON CONFLICT(id) DO NOTHING，再读回该行。
 * 双方同时首次进入时，唯一部分索引（couple_id + status='active'）保证只有一行；
 * 若唯一索引冲突（同一 couple 换了 id），读回既有那行。
 */
export async function createWorldRow(env, payload = {}) {
  if (!isStoreAvailable(env)) {
    return { ok: false, code: WORLD_STORE_UNAVAILABLE, message: "D1 未绑定" };
  }
  const {
    worldId, worldType = "couple", coupleId = "", ownerUserId = "",
    seed = null, generatorVersion = "", schemaVersion = 1
  } = payload;
  const now = Date.now();
  const useSeed = Number.isFinite(seed) ? Number(seed) : generatorForWorld(worldId).seed;
  try {
    await env.DB
      .prepare(
        "INSERT INTO orbit3_worlds (id, couple_id, world_type, owner_user_id, format, seed, " +
        "revision, generator_version, schema_version, status, created_at, updated_at) " +
        "VALUES (?1, ?2, ?3, ?4, ?5, ?6, 0, ?7, ?8, 'active', ?9, ?9) " +
        "ON CONFLICT(id) DO NOTHING"
      )
      .bind(
        String(worldId),
        coupleId ? String(coupleId) : null,
        String(worldType),
        ownerUserId ? String(ownerUserId) : "",
        ORBIT3_FORMAT,
        useSeed,
        String(generatorVersion || ""),
        Number(schemaVersion) || 1,
        now
      )
      .run();
  } catch (err) {
    return storeFail(err);
  }
  const meta = await getWorldMeta(env, worldId);
  if (!meta.ok) return meta;
  if (!meta.meta) {
    // 唯一索引冲突（同 couple 已有 active 世界）→ 读回既有那行
    const byCouple = coupleId ? await findWorldByCouple(env, coupleId) : { ok: true, meta: null };
    if (byCouple.ok && byCouple.meta) return { ok: true, meta: byCouple.meta, created: false };
    const byOwner = ownerUserId ? await findWorldByOwner(env, ownerUserId) : { ok: true, meta: null };
    if (byOwner.ok && byOwner.meta) return { ok: true, meta: byOwner.meta, created: false };
    return { ok: false, code: CONFLICT, message: "世界创建冲突，请重试" };
  }
  return { ok: true, meta: meta.meta, created: true };
}

/** 批量改世界状态（解绑后冻结 / 归档）。**只改 status，不删任何数据。** */
export async function updateWorldsStatus(env, coupleIds, status) {
  if (!isStoreAvailable(env)) {
    return { ok: false, code: WORLD_STORE_UNAVAILABLE, message: "D1 未绑定" };
  }
  const list = (Array.isArray(coupleIds) ? coupleIds : [coupleIds]).filter(Boolean).map(String);
  if (!list.length) return { ok: true, updated: 0 };
  const placeholders = list.map((_, i) => `?${i + 3}`).join(", ");
  try {
    const res = await env.DB
      .prepare(
        `UPDATE orbit3_worlds SET status = ?1, updated_at = ?2 WHERE couple_id IN (${placeholders})`
      )
      .bind(String(status), Date.now(), ...list)
      .run();
    return { ok: true, updated: res && res.meta ? Number(res.meta.changes || 0) : 0 };
  } catch (err) {
    return storeFail(err);
  }
}

// ------------------------------------------------------------
// 操作账本（幂等）
// ------------------------------------------------------------

/** 查操作账本。 */
export async function findOperation(env, worldId, operationId) {
  if (!isStoreAvailable(env)) {
    return { ok: false, code: WORLD_STORE_UNAVAILABLE, message: "D1 未绑定" };
  }
  try {
    const row = await env.DB
      .prepare(
        "SELECT world_id, operation_id, actor_user_id, operation_type, payload, " +
        "expected_target_version, resulting_revision, result, created_at " +
        "FROM orbit3_operations WHERE world_id = ?1 AND operation_id = ?2"
      )
      .bind(String(worldId), String(operationId))
      .first();
    if (!row) return { ok: true, operation: null };
    let payload = null;
    let result = null;
    try { payload = JSON.parse(row.payload || "null"); } catch { payload = null; }
    try { result = JSON.parse(row.result || "null"); } catch { result = null; }
    return {
      ok: true,
      operation: {
        worldId: row.world_id,
        operationId: row.operation_id,
        actorUserId: row.actor_user_id,
        operationType: row.operation_type,
        payload,
        expectedTargetVersion: row.expected_target_version,
        resultingRevision: row.resulting_revision,
        result,
        fingerprint: payload && payload.__fingerprint ? payload.__fingerprint : null,
        createdAt: row.created_at
      }
    };
  } catch (err) {
    return storeFail(err);
  }
}

/** 写操作账本（同 operationId 重复写时保留首次结果）。 */
export async function recordOperation(env, operation) {
  if (!isStoreAvailable(env)) {
    return { ok: false, code: WORLD_STORE_UNAVAILABLE, message: "D1 未绑定" };
  }
  const payload = { ...(operation.payload || {}), __fingerprint: operation.fingerprint || "" };
  try {
    await env.DB
      .prepare(
        "INSERT INTO orbit3_operations (world_id, operation_id, actor_user_id, operation_type, " +
        "payload, expected_target_version, resulting_revision, result, created_at) " +
        "VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9) " +
        "ON CONFLICT(world_id, operation_id) DO NOTHING"
      )
      .bind(
        String(operation.worldId),
        String(operation.operationId),
        String(operation.actorUserId || ""),
        String(operation.operationType || ""),
        JSON.stringify(payload),
        operation.expectedTargetVersion === null || operation.expectedTargetVersion === undefined
          ? null : Number(operation.expectedTargetVersion),
        operation.resultingRevision === null || operation.resultingRevision === undefined
          ? null : Number(operation.resultingRevision),
        JSON.stringify(operation.result || {}),
        Number(operation.createdAt) || Date.now()
      )
      .run();
    return { ok: true };
  } catch (err) {
    return storeFail(err);
  }
}

/** 统计窗口内的操作数（限流用）。 */
export async function countRecentOperations(env, worldId, actorUserId, sinceMs) {
  if (!isStoreAvailable(env)) {
    return { ok: false, code: WORLD_STORE_UNAVAILABLE, message: "D1 未绑定" };
  }
  try {
    const row = await env.DB
      .prepare(
        "SELECT COUNT(*) AS n FROM orbit3_operations " +
        "WHERE world_id = ?1 AND actor_user_id = ?2 AND created_at >= ?3"
      )
      .bind(String(worldId), String(actorUserId), Number(sinceMs) || 0)
      .first();
    return { ok: true, count: row ? Number(row.n || 0) : 0 };
  } catch (err) {
    return storeFail(err);
  }
}

/** 清理窗口外的操作账本（保留窗口）。 */
export async function pruneOperations(env, worldId, olderThanMs) {
  if (!isStoreAvailable(env)) {
    return { ok: false, code: WORLD_STORE_UNAVAILABLE, message: "D1 未绑定" };
  }
  try {
    const res = await env.DB
      .prepare("DELETE FROM orbit3_operations WHERE world_id = ?1 AND created_at < ?2")
      .bind(String(worldId), Number(olderThanMs) || 0)
      .run();
    return { ok: true, removed: res && res.meta ? Number(res.meta.changes || 0) : 0 };
  } catch (err) {
    return storeFail(err);
  }
}

// ------------------------------------------------------------
// 目标版本（局部冲突）
// ------------------------------------------------------------

/** 读某格的目标版本（不存在 → version 0）。 */
export async function getTargetVersion(env, worldId, cellKey) {
  if (!isStoreAvailable(env)) {
    return { ok: false, code: WORLD_STORE_UNAVAILABLE, message: "D1 未绑定" };
  }
  try {
    const row = await env.DB
      .prepare(
        "SELECT block_id, revision FROM orbit3_targets WHERE world_id = ?1 AND cell_key = ?2"
      )
      .bind(String(worldId), String(cellKey))
      .first();
    if (!row) return { ok: true, version: 0, blockId: 0 };
    return { ok: true, version: Number(row.revision || 0), blockId: Number(row.block_id || 0) };
  } catch (err) {
    return storeFail(err);
  }
}

/**
 * 注意：目标版本（targetRevision）**只有一条写路径** —— `writeTargetWithCas`
 * （在 applyOrbit3Edits 内部调用，带 WHERE revision = 期望版本 的 CAS 条件）。
 * 旧的 setTargetVersions（无条件覆盖）已删除，避免两套写路径互相覆盖版本号。
 */

// ------------------------------------------------------------
// 方块朝向（旋转）
// ------------------------------------------------------------

/** 读方块朝向（不存在 → 0）。 */
export async function getCellRotation(env, worldId, cellKey) {
  if (!isStoreAvailable(env)) {
    return { ok: false, code: WORLD_STORE_UNAVAILABLE, message: "D1 未绑定" };
  }
  try {
    const row = await env.DB
      .prepare(
        "SELECT state_json FROM orbit3_entities WHERE world_id = ?1 AND entity_id = ?2"
      )
      .bind(String(worldId), `rotation:${cellKey}`)
      .first();
    if (!row) return { ok: true, rotation: 0 };
    let parsed = null;
    try { parsed = JSON.parse(row.state_json || "null"); } catch { parsed = null; }
    return { ok: true, rotation: parsed && Number.isFinite(parsed.rotation) ? Number(parsed.rotation) : 0 };
  } catch (err) {
    return storeFail(err);
  }
}

/** 写方块朝向（UPSERT，不 DELETE）。 */
export async function setCellRotations(env, worldId, rotations) {
  if (!isStoreAvailable(env)) {
    return { ok: false, code: WORLD_STORE_UNAVAILABLE, message: "D1 未绑定" };
  }
  const list = (Array.isArray(rotations) ? rotations : [rotations]).filter(Boolean);
  if (!list.length) return { ok: true, updated: 0 };
  const now = Date.now();
  const statements = list.map((r) =>
    env.DB
      .prepare(
        "INSERT INTO orbit3_entities (world_id, entity_id, kind, state_json, updated_at) " +
        "VALUES (?1, ?2, 'rotation', ?3, ?4) " +
        "ON CONFLICT(world_id, entity_id) DO UPDATE SET kind = excluded.kind, " +
        "state_json = excluded.state_json, updated_at = excluded.updated_at"
      )
      .bind(String(worldId), `rotation:${r.x},${r.y},${r.z}`, JSON.stringify({ rotation: Number(r.rotation) || 0 }), now)
  );
  try {
    await env.DB.batch(statements);
  } catch (err) {
    return storeFail(err);
  }
  return { ok: true, updated: statements.length };
}

// ------------------------------------------------------------
// 拆除会话
// ------------------------------------------------------------

/** 创建拆除会话。 */
export async function createDemolitionSession(env, payload = {}) {
  if (!isStoreAvailable(env)) {
    return { ok: false, code: WORLD_STORE_UNAVAILABLE, message: "D1 未绑定" };
  }
  const {
    worldId, actorUserId, cellKey, blockId = 0,
    requiredSeconds = 0, startedAt = Date.now(), expiresAt = null, status = "active"
  } = payload;
  const id = `demo_${worldId}_${actorUserId}_${cellKey}_${startedAt}`.replace(/[^A-Za-z0-9_.-]/g, "_");
  const now = Date.now();
  try {
    await env.DB
      .prepare(
        "INSERT INTO orbit3_demolition_sessions (id, world_id, actor_user_id, cell_key, block_id, " +
        "required_seconds, started_at, expires_at, status, created_at) " +
        "VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)"
      )
      .bind(
        id,
        String(worldId),
        String(actorUserId),
        String(cellKey),
        Number(blockId) || 0,
        Number(requiredSeconds) || 0,
        Number(startedAt) || now,
        expiresAt === null || expiresAt === undefined ? now : Number(expiresAt),
        String(status),
        now
      )
      .run();
  } catch (err) {
    return storeFail(err);
  }
  return { ok: true, session: { id, world_id: worldId, actor_user_id: actorUserId, cell_key: cellKey, block_id: blockId, required_seconds: requiredSeconds, started_at: startedAt, expires_at: expiresAt, status } };
}

/** 读拆除会话。 */
export async function getDemolitionSession(env, sessionId) {
  if (!isStoreAvailable(env)) {
    return { ok: false, code: WORLD_STORE_UNAVAILABLE, message: "D1 未绑定" };
  }
  try {
    const row = await env.DB
      .prepare(
        "SELECT id, world_id, actor_user_id, cell_key, block_id, required_seconds, " +
        "started_at, expires_at, status, created_at FROM orbit3_demolition_sessions WHERE id = ?1"
      )
      .bind(String(sessionId))
      .first();
    if (!row) return { ok: true, session: null };
    return { ok: true, session: row };
  } catch (err) {
    return storeFail(err);
  }
}

/** 更新拆除会话状态（不 DELETE，保留审计痕迹）。 */
export async function updateDemolitionSession(env, sessionId, fields = {}) {
  if (!isStoreAvailable(env)) {
    return { ok: false, code: WORLD_STORE_UNAVAILABLE, message: "D1 未绑定" };
  }
  const sets = [];
  const binds = [];
  let i = 1;
  for (const [key, column] of [["status", "status"], ["blockId", "block_id"], ["requiredSeconds", "required_seconds"], ["startedAt", "started_at"], ["expiresAt", "expires_at"]]) {
    if (fields[key] === undefined || fields[key] === null) continue;
    sets.push(`${column} = ?${i}`);
    binds.push(fields[key] === "updatedAt" ? Date.now() : fields[key]);
    i += 1;
  }
  if (!sets.length) {
    const found = await getDemolitionSession(env, sessionId);
    if (!found.ok) return found;
    return { ok: true, session: found.session };
  }
  try {
    await env.DB
      .prepare(
        `UPDATE orbit3_demolition_sessions SET ${sets.join(", ")} WHERE id = ?${i}`
      )
      .bind(...binds, String(sessionId))
      .run();
  } catch (err) {
    return storeFail(err);
  }
  const found = await getDemolitionSession(env, sessionId);
  if (!found.ok) return found;
  return { ok: true, session: found.session };
}

// ------------------------------------------------------------
// 备份 / 恢复（受控）
// ------------------------------------------------------------

/**
 * 导出世界快照（受控备份）：世界元信息 + 全部区块数据 + 操作账本摘要。
 * 只读，不改任何数据。
 */
export async function exportWorldSnapshot(env, worldId) {
  if (!isStoreAvailable(env)) {
    return { ok: false, code: WORLD_STORE_UNAVAILABLE, message: "D1 未绑定" };
  }
  const meta = await getWorldMeta(env, worldId);
  if (!meta.ok) return meta;
  if (!meta.meta) return { ok: false, code: WORLD_NOT_FOUND, message: `世界不存在：${worldId}` };
  try {
    const chunks = await env.DB
      .prepare("SELECT cx, cy, cz, data, revision FROM orbit3_chunks WHERE world_id = ?1")
      .bind(String(worldId))
      .all();
    const rows = (chunks && chunks.results) || [];
    return {
      ok: true,
      snapshot: {
        worldId: String(worldId),
        meta: meta.meta,
        chunks: rows.map((c) => ({
          cx: c.cx, cy: c.cy, cz: c.cz, data: c.data, revision: c.revision
        })),
        exportedAt: Date.now()
      }
    };
  } catch (err) {
    return storeFail(err);
  }
}

/**
 * 恢复世界快照（受控回滚）。
 * **仅授权操作**：调用方必须先做权限校验；这里只负责写回区块数据。
 * 走普通 UPSERT，不删任何行。
 */
export async function restoreWorldSnapshot(env, worldId, snapshot) {
  if (!isStoreAvailable(env)) {
    return { ok: false, code: WORLD_STORE_UNAVAILABLE, message: "D1 未绑定" };
  }
  const chunks = Array.isArray(snapshot && snapshot.chunks) ? snapshot.chunks : [];
  if (!chunks.length) return { ok: true, restored: 0 };
  const now = Date.now();
  const revision = Number(snapshot.meta && snapshot.meta.revision) || 0;
  const statements = chunks.map((c) =>
    env.DB
      .prepare(
        "INSERT INTO orbit3_chunks (world_id, cx, cy, cz, data, revision, updated_at) " +
        "VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7) " +
        "ON CONFLICT(world_id, cx, cy, cz) DO UPDATE SET data = excluded.data, " +
        "revision = excluded.revision, updated_at = excluded.updated_at"
      )
      .bind(
        String(worldId),
        c.cx | 0, c.cy | 0, c.cz | 0,
        typeof c.data === "string" ? c.data : encodeChunkBase64(c.data),
        revision,
        now
      )
  );
  try {
    await env.DB.batch(statements);
  } catch (err) {
    return storeFail(err);
  }
  return { ok: true, restored: statements.length };
}
