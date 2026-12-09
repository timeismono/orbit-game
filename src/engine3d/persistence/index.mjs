// ============================================================
// ORBIT 3.0 · engine3d/persistence
// 职责：存档：3D 世界文档（orbit3d-world/v1）的读写适配。
// 20.1 落地 LocalAdapter：世界种子 + 编辑增量存 localStorage
// （键 orbit3d:<worldId>），刷新/重进可恢复；服务端适配
// （orbit3_ 表，见 docs/DB-PLAN-3.0.md）随多人阶段接入，
// 接口形状在此定死：loadWorld/saveWorld 返回文档对象，
// save 带 revision 乐观锁（本地适配同样执行校验）。
// 文档结构：{ format, worldId, seed, revision, edits, savedAt }
// 与旧世界存档（couple_builds 等）完全隔离。
// 依赖方向：voxel。
// 阶段：第 20.1 —— 本地适配真实实现（替换 20.0 骨架）。
// ============================================================

export const MODULE = Object.freeze({
  name: "persistence",
  stage: "20.1",
  dependsOn: Object.freeze(["voxel"])
});

/** 3D 世界存档文档格式版本。后续阶段只可递增，并配套迁移器。 */
export const WORLD_DOC_FORMAT = "orbit3d-world/v1";

const KEY_PREFIX = "orbit3d:";

function storage() {
  try {
    return typeof localStorage !== "undefined" ? localStorage : null;
  } catch { return null; }
}

/** 内存兜底（隐私模式/无 localStorage 环境时不崩溃，仅不持久）。 */
const memoryFallback = new Map();

export class LocalWorldStore {
  constructor(worldId = "local-test-world") {
    this.worldId = worldId;
    this.key = KEY_PREFIX + worldId;
  }

  load() {
    const store = storage();
    let raw = null;
    if (store) { try { raw = store.getItem(this.key); } catch { raw = null; } }
    if (!raw) raw = memoryFallback.get(this.key) || null;
    if (!raw) return null;
    try {
      const doc = JSON.parse(raw);
      if (!doc || doc.format !== WORLD_DOC_FORMAT) return null;
      return doc;
    } catch { return null; }
  }

  save(doc) {
    const prev = this.load();
    const expected = doc.expectedRevision ?? null;
    if (expected !== null && prev && prev.revision !== expected) {
      return { ok: false, reason: "revision 冲突", revision: prev.revision };
    }
    const next = {
      format: WORLD_DOC_FORMAT,
      worldId: this.worldId,
      seed: doc.seed,
      revision: (prev ? prev.revision : 0) + 1,
      edits: doc.edits || {},
      savedAt: Date.now()
    };
    const raw = JSON.stringify(next);
    const store = storage();
    if (store) { try { store.setItem(this.key, raw); } catch { memoryFallback.set(this.key, raw); } }
    else memoryFallback.set(this.key, raw);
    return { ok: true, revision: next.revision };
  }

  clear() {
    const store = storage();
    if (store) { try { store.removeItem(this.key); } catch { /* ignore */ } }
    memoryFallback.delete(this.key);
  }
}

/** 20.0 骨架接口兼容（同步本地实现）。 */
export function loadWorld(worldId) {
  return new LocalWorldStore(worldId).load();
}

export function saveWorld(worldId, doc, expectedRevision) {
  return new LocalWorldStore(worldId).save({ ...doc, expectedRevision });
}

export function createLocalStore(worldId) { return new LocalWorldStore(worldId); }
