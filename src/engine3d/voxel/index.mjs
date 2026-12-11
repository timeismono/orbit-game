// ============================================================
// ORBIT 3.0 · engine3d/voxel
// 职责：体素数据层：方块注册表、区块存储、世界容器、高度数据、
// 编辑增量（delta）序列化。本模块是 3D 世界的唯一空间数据源，
// 纯逻辑实现（不依赖 three），可在 Node 中直接测试。
// 依赖方向：无内部依赖（数据基础层）。
// 阶段：第 20.1 —— 真实实现（替换 20.0 的 notImplemented 骨架）。
// ============================================================
import { BLOCK, blockDef, isLiquid, isSolid } from "./blocks.mjs";

export * from "./blocks.mjs";

export const MODULE = Object.freeze({
  name: "voxel",
  stage: "20.2B",
  dependsOn: Object.freeze([])
});

/** 区块边长（方块数）：水平与垂直同为 16，世界按区块索引。 */
export const CHUNK_SIZE = 16;

/** 世界格式版本（与 persistence 的文档格式对齐）。 */
export const WORLD_FORMAT = "orbit3d-world/v1";

/** 区块坐标 -> 稳定键。 @param {{x:number,y:number,z:number}} coord */
export function chunkKey(coord) {
  return `${coord.x},${coord.y},${coord.z}`;
}

export function chunkCoordOf(x, y, z) {
  return {
    x: Math.floor(x / CHUNK_SIZE),
    y: Math.floor(y / CHUNK_SIZE),
    z: Math.floor(z / CHUNK_SIZE)
  };
}

/** 创建空区块（全部空气）。数据为 Uint8Array，索引 = (y*16+z)*16+x。 */
export function createChunk(coord) {
  return {
    coord: { x: coord.x, y: coord.y, z: coord.z },
    data: new Uint8Array(CHUNK_SIZE * CHUNK_SIZE * CHUNK_SIZE),
    dirty: true
  };
}

function localIndex(x, y, z) {
  return (y * CHUNK_SIZE + z) * CHUNK_SIZE + x;
}

/** 读取区块内方块 id（局部坐标 0..15）。 */
export function getBlock(chunk, x, y, z) {
  return chunk.data[localIndex(x, y, z)];
}

/** 写入区块内方块并标脏，返回是否发生变化。 */
export function setBlock(chunk, x, y, z, blockId) {
  const idx = localIndex(x, y, z);
  if (chunk.data[idx] === blockId) return false;
  chunk.data[idx] = blockId;
  chunk.dirty = true;
  return true;
}

/**
 * 体素世界容器。尺寸以方块为单位：sizeX/sizeY/sizeZ。
 * 内部按区块稀疏存储；越界读取一律空气、写入忽略。
 */
export class VoxelWorld {
  /**
   * @param {object} [opts]
   * @param {number} [opts.chunkLimit=0] 区块驻留上限（LRU 回收目标）。
   *   0 = 不限制（本地世界默认不回收：没有服务端可按需重拉）。
   *   远端世界由 provider 设定上限并负责回收后的恢复。
   */
  constructor({ sizeX = 32, sizeY = 16, sizeZ = 32, seed = 1, chunkLimit = 0 } = {}) {
    this.sizeX = sizeX;
    this.sizeY = sizeY;
    this.sizeZ = sizeZ;
    this.seed = seed | 0;
    this.format = WORLD_FORMAT;
    this.chunks = new Map();
    /** 编辑增量："x,y,z" -> blockId（相对种子地形的覆盖，用于存档）。 */
    this.edits = new Map();
    // ------------------------------------------------------------
    // 20.4B-3b：客户端区块缓存 LRU（长时运行内存治理）
    // ------------------------------------------------------------
    /** 区块驻留上限（0 = 不限制）。 */
    this.chunkLimit = Number.isFinite(chunkLimit) && chunkLimit > 0 ? chunkLimit | 0 : 0;
    /** 区块 LRU 顺序表：chunkKey -> 递增序号（越大越「新」）。 */
    this._chunkUse = new Map();
    this._chunkSeq = 0;
    /** 区块回收事件监听（渲染层据此释放对应网格，避免幽灵网格）。 */
    this._chunkEvictListeners = [];
    /** 网格变更格记录（增量 mesher 用，移植自本地线 20.3c-perf）：
     *  set 实际改变的格坐标 [x,y,z] 列表，渲染层
     *  refreshDirtyChunks 时 consumeMeshDirtyCells() 取走，
     *  只重建受影响格（切比雪夫半径 1 + 水柱）的几何。
     *  超过上限置 overflow，消费方回退整 chunk 重建。 */
    this.meshDirtyCells = [];
    this.meshDirtyOverflow = false;
  }

  _recordMeshDirty(x, y, z) {
    if (this.meshDirtyOverflow) return;
    if (this.meshDirtyCells.length >= 8192) {
      this.meshDirtyOverflow = true;
      this.meshDirtyCells.length = 0;
      return;
    }
    this.meshDirtyCells.push([x, y, z]);
  }

  /** 取走并清空网格变更格；overflow 时返回 null（须全量重建）。 */
  consumeMeshDirtyCells() {
    if (this.meshDirtyOverflow) {
      this.meshDirtyOverflow = false;
      this.meshDirtyCells.length = 0;
      return null;
    }
    const cells = this.meshDirtyCells;
    this.meshDirtyCells = [];
    return cells;
  }

  inBounds(x, y, z) {
    return x >= 0 && y >= 0 && z >= 0 && x < this.sizeX && y < this.sizeY && z < this.sizeZ;
  }

  chunkAt(x, y, z, create = false) {
    const coord = chunkCoordOf(x, y, z);
    const key = chunkKey(coord);
    let chunk = this.chunks.get(key);
    if (!chunk && create) {
      chunk = createChunk(coord);
      this.chunks.set(key, chunk);
    }
    return chunk || null;
  }

  get(x, y, z) {
    if (!this.inBounds(x, y, z)) return BLOCK.AIR;
    const chunk = this.chunkAt(x, y, z, false);
    if (!chunk) return BLOCK.AIR;
    return getBlock(
      chunk,
      x - chunk.coord.x * CHUNK_SIZE,
      y - chunk.coord.y * CHUNK_SIZE,
      z - chunk.coord.z * CHUNK_SIZE
    );
  }

  /**
   * 写入方块。trackEdit=true 时记入编辑增量（玩家编辑用）；
   * 地形生成用 trackEdit=false。返回实际发生变化的区块键集合
   * （含跨界邻居，供渲染层局部重建）。
   */
  set(x, y, z, blockId, trackEdit = false) {
    if (!this.inBounds(x, y, z)) return [];
    const chunk = this.chunkAt(x, y, z, true);
    this.markChunkUsed(chunk.coord);
    const lx = x - chunk.coord.x * CHUNK_SIZE;
    const ly = y - chunk.coord.y * CHUNK_SIZE;
    const lz = z - chunk.coord.z * CHUNK_SIZE;
    if (!setBlock(chunk, lx, ly, lz, blockId)) return [];
    if (trackEdit) this.edits.set(`${x},${y},${z}`, blockId);
    this._recordMeshDirty(x, y, z);
    const touched = new Set([chunkKey(chunk.coord)]);
    // 20.3c-perf：mesher 邻接读取半径为切比雪夫 1（AO/rim/唇边
    // 读斜对角），贴界时对角邻居 chunk 的角格同样受影响——旧实现
    // 只标轴向邻居，对角 chunk 角格 AO 会残留旧值。现按贴界方向
    // 枚举全部相邻 chunk（含对角）标脏。
    const dxs = lx === 0 ? [-1, 0] : lx === CHUNK_SIZE - 1 ? [0, 1] : [0];
    const dys = ly === 0 ? [-1, 0] : ly === CHUNK_SIZE - 1 ? [0, 1] : [0];
    const dzs = lz === 0 ? [-1, 0] : lz === CHUNK_SIZE - 1 ? [0, 1] : [0];
    for (const dcx of dxs) for (const dcy of dys) for (const dcz of dzs) {
      if (!dcx && !dcy && !dcz) continue;
      const neighbor = this.chunks.get(chunkKey({
        x: chunk.coord.x + dcx, y: chunk.coord.y + dcy, z: chunk.coord.z + dcz
      }));
      if (neighbor) { neighbor.dirty = true; touched.add(chunkKey(neighbor.coord)); }
    }
    // 水深着色读整列下方：本格上方连续水柱所在 chunk 同样标脏
    // （水柱跨 chunk 时旧实现会漏标，深度色残留）。
    for (let wy = y + 1; wy < this.sizeY && this.get(x, wy, z) === BLOCK.WATER; wy += 1) {
      const wc = this.chunkAt(x, wy, z, false);
      if (wc && !touched.has(chunkKey(wc.coord))) {
        wc.dirty = true;
        touched.add(chunkKey(wc.coord));
      }
    }
    return [...touched];
  }

  /** 某列最高非空方块的 y（无方块返回 -1）。 */
  columnTop(x, z) {
    if (x < 0 || z < 0 || x >= this.sizeX || z >= this.sizeZ) return -1;
    for (let y = this.sizeY - 1; y >= 0; y -= 1) {
      if (this.get(x, y, z) !== BLOCK.AIR) return y;
    }
    return -1;
  }

  /**
   * 某列的站立面高度：最高「实体」方块顶面（y+1，角色脚底落点）。
   * 水列不作为站立面（水域不可进入）；无实体方块返回 null。
   */
  standHeight(x, z) {
    if (x < 0 || z < 0 || x >= this.sizeX || z >= this.sizeZ) return null;
    for (let y = this.sizeY - 1; y >= 0; y -= 1) {
      const id = this.get(x, y, z);
      if (isSolid(id)) return y + 1;
      if (isLiquid(id)) return null;
    }
    return null;
  }

  /** 该列是否为水域列（顶层非空方块是液体）。 */
  isWaterColumn(x, z) {
    const top = this.columnTop(x, z);
    return top >= 0 && isLiquid(this.get(x, top, z));
  }

  *allChunks() { yield* this.chunks.values(); }

  /**
   * 过滤装饰点位：**支撑方块已被挖掉的点位不再生成装饰**。
   *
   * 20.3B-01「幽灵方块」修复：装饰（草簇/小花/碎石/占位树）的点位
   * 由地形生成器在生成期确定性给出，之前渲染层只按点位生成装饰，
   * 玩家挖掉支撑方块后装饰会悬空留在空中（视觉幽灵）。
   * 这里以**世界数据**为准过滤：支撑方块不实心了就不画装饰。
   *
   * @param {Array<{x:number,y:number,topY:number,kind:string}>} [spots]
   * @returns {Array} 仍然有支撑的点位
   */
  supportedDecorSpots(spots = this.decorSpots) {
    const out = [];
    if (!Array.isArray(spots)) return out;
    for (const spot of spots) {
      if (!spot) continue;
      if (isSolid(this.get(spot.x, spot.topY, spot.z))) out.push(spot);
    }
    return out;
  }

  /**
   * 批量应用**权威增量**（服务端广播的 world.delta / 快照补齐共用）。
   *
   * 语义（20.4B-3 · 世界增量与一致性）：
   *   · 写格子 → 标记受影响 chunk 脏（含跨界邻居）→ 渲染层**只重建受影响 chunk**；
   *   · **不写进 world.edits**：远端权威增量不是「本地未确认编辑」，
   *     既不会进入本地存档，也不会被本地存档回放覆盖（契约 §2.2「服务端权威」）；
   *   · 碰撞与渲染同源：数据层改完，物理查询（world.get）与网格重建
   *     （chunk.dirty）看到的是同一份真值，不会出现「看得见但撞不到」。
   *
   * @param {Array<{x:number,y:number,z:number,blockId:number}>} cells
   * @returns {{changed:number, chunks:string[], applied:Array<{x:number,y:number,z:number,blockId:number}>}}
   *          changed = 真正发生变化的格子数（值没变的格子不标脏、不重建）
   */
  applyCells(cells) {
    const touched = new Set();
    const applied = [];
    if (!Array.isArray(cells) || !cells.length) {
      return { changed: 0, chunks: [], applied };
    }
    for (const cell of cells) {
      if (!cell) continue;
      const x = Number(cell.x);
      const y = Number(cell.y);
      const z = Number(cell.z);
      const blockId = Number(cell.blockId) | 0;
      if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) continue;
      // trackEdit=false：远端权威增量不进本地编辑增量（不写本地存档）
      const keys = this.set(x, y, z, blockId, false);
      // 远端是权威的：同格的本地未确认编辑作废（避免之后被本地增量回放覆盖远端真值）
      this.edits.delete(`${x},${y},${z}`);
      if (!keys.length) continue; // 越界或值未变化 → 不标脏、不重建
      for (const key of keys) touched.add(key);
      applied.push({ x, y, z, blockId });
    }
    return { changed: applied.length, chunks: [...touched], applied };
  }

  /**
   * 应用一个服务端区块快照（字节布局 (y*16+z)*16+x，与渲染层 localIndex 一致）。
   * 只重建受影响 chunk（chunk.dirty 由 set() 标记）。
   *
   * @param {{x:number,y:number,z:number}} coord 区块坐标
   * @param {Uint8Array|number[]} bytes 区块字节
   * @returns {number} 真正发生变化的格子数
   */
  applyChunkBytes(coord, bytes) {
    if (!coord || !bytes || !bytes.length) return 0;
    const cx = coord.x | 0;
    const cy = coord.y | 0;
    const cz = coord.z | 0;
    let changed = 0;
    for (let y = 0; y < CHUNK_SIZE; y += 1) {
      for (let z = 0; z < CHUNK_SIZE; z += 1) {
        for (let x = 0; x < CHUNK_SIZE; x += 1) {
          const wx = cx * CHUNK_SIZE + x;
          const wy = cy * CHUNK_SIZE + y;
          const wz = cz * CHUNK_SIZE + z;
          if (!this.inBounds(wx, wy, wz)) continue;
          const id = bytes[(y * CHUNK_SIZE + z) * CHUNK_SIZE + x] | 0;
          if (this.set(wx, wy, wz, id, false).length) changed += 1;
        }
      }
    }
    return changed;
  }

  // ------------------------------------------------------------
  // 20.4B-3b：客户端区块缓存 LRU（长时运行内存治理）
  // ------------------------------------------------------------

  /**
   * 标记区块为「最近使用」（LRU 顺序更新）。
   * 写入时自动调用；读取路径不自动调用（避免每次 get 都改 Map），
   * 由调用方（provider / 引擎）在关注点移动时显式调用。
   * @param {object|string} coord 区块坐标或区块键
   * @returns {string} 区块键
   */
  markChunkUsed(coord) {
    const key = typeof coord === "string" ? coord : chunkKey(coord);
    this._chunkUse.delete(key);
    this._chunkUse.set(key, (this._chunkSeq += 1));
    return key;
  }

  /** 当前驻留区块数。 */
  get chunkCount() { return this.chunks.size; }

  /** 区块驻留统计（调试面板 / 自测用）。 */
  chunkResidency() {
    return {
      resident: this.chunks.size,
      limit: this.chunkLimit,
      tracked: this._chunkUse.size
    };
  }

  /**
   * 订阅「区块被回收」事件。
   * 渲染层据此释放该区块的网格（否则会留下幽灵网格）。
   * @param {(coord:object, bytes:Uint8Array)=>void} fn
   * @returns {()=>void} 取消订阅
   */
  onChunkEvicted(fn) {
    if (typeof fn !== "function") return () => {};
    this._chunkEvictListeners.push(fn);
    return () => {
      const i = this._chunkEvictListeners.indexOf(fn);
      if (i >= 0) this._chunkEvictListeners.splice(i, 1);
    };
  }

  /**
   * **LRU 回收区块数据**：驻留区块数超过上限时，回收最久未使用的区块。
   *
   * 语义（20.4B-3b）：
   *   · 只回收**数据**，回收时把字节一并交还调用方（provider 缓存起来，
   *     需要时可按需重拉恢复；Lead 口径：整包 `GET /api/orbit3/world`
   *     或 `/api/orbit3/world/deltas` 的 chunks + worldRevision 判定）；
   *   · `keep` 保护集合内的区块永不回收（角色所在区块及其邻域）；
   *   · 回收后该区块在本地读作空气 → **调用方必须保证可恢复**
   *     （provider 在应用增量前会先 ensureChunkResidency）。
   *
   * @param {object} [opts]
   * @param {number} [opts.limit] 驻留上限（默认取 this.chunkLimit）
   * @param {Set<string>|((coord:object)=>boolean)} [opts.keep] 保护集合 / 判定函数
   * @returns {{evicted:Array<{key:string,coord:object,bytes:Uint8Array}>, resident:number}}
   */
  pruneChunks({ limit = this.chunkLimit, keep = null } = {}) {
    const evicted = [];
    if (!Number.isFinite(limit) || limit <= 0) {
      return { evicted, resident: this.chunks.size };
    }
    const keepFn = typeof keep === "function"
      ? keep
      : (keep && typeof keep.has === "function"
        ? (coord) => keep.has(chunkKey(coord))
        : null);
    while (this.chunks.size > limit) {
      let victimKey = null;
      // _chunkUse 的插入顺序 = 最旧 → 最新
      for (const key of this._chunkUse.keys()) {
        if (!this.chunks.has(key)) { this._chunkUse.delete(key); continue; }
        const chunk = this.chunks.get(key);
        if (keepFn && keepFn(chunk.coord)) continue;
        victimKey = key;
        break;
      }
      if (!victimKey) break; // 剩下的都在保护范围内 → 不再回收
      const chunk = this.chunks.get(victimKey);
      const bytes = chunk.data.slice();
      this.chunks.delete(victimKey);
      this._chunkUse.delete(victimKey);
      for (const fn of this._chunkEvictListeners) {
        try { fn(chunk.coord, bytes); } catch { /* 监听者异常不影响回收 */ }
      }
      evicted.push({ key: victimKey, coord: chunk.coord, bytes });
    }
    return { evicted, resident: this.chunks.size };
  }

  /**
   * 恢复一个被回收的区块（按需重拉后落地）。
   * @param {{x:number,y:number,z:number}} coord 区块坐标
   * @param {Uint8Array|number[]} bytes 区块字节
   * @returns {number} 真正发生变化的格子数
   */
  restoreChunkBytes(coord, bytes) {
    const changed = this.applyChunkBytes(coord, bytes);
    if (coord) this.markChunkUsed(coord);
    return changed;
  }

  // ------------------------------------------------------------
  // 20.4B-3b：远端增量落地后的碰撞一致性（解穿插）
  // ------------------------------------------------------------

  /**
   * 身体 AABB 与实体方块的重叠检测（内部）。
   * 语义与 physics/index.mjs 的 collides 一致（精确 AABB 相交）。
   */
  _solidOverlaps(x, y, z, halfWidth, height) {
    const cells = [];
    const minX = Math.floor(x - halfWidth);
    const maxX = Math.floor(x + halfWidth);
    const minY = Math.floor(y);
    const maxY = Math.floor(y + height);
    const minZ = Math.floor(z - halfWidth);
    const maxZ = Math.floor(z + halfWidth);
    for (let cy = minY; cy <= maxY; cy += 1) {
      for (let cx = minX; cx <= maxX; cx += 1) {
        for (let cz = minZ; cz <= maxZ; cz += 1) {
          if (!this.inBounds(cx, cy, cz)) continue;
          const id = this.get(cx, cy, cz);
          if (!isSolid(id)) continue;
          const hitX = (x + halfWidth) > cx && (x - halfWidth) < cx + 1;
          const hitY = (y + height) > cy && y < cy + 1;
          const hitZ = (z + halfWidth) > cz && (z - halfWidth) < cz + 1;
          if (hitX && hitY && hitZ) cells.push({ x: cx, y: cy, z: cz, id });
        }
      }
    }
    return cells;
  }

  /**
   * **把角色从实体方块里推出来**（远端权威增量落在脚下/身上的兜底）。
   *
   * 背景（20.4B-3b）：对方把方块放在我脚下/身上时，我的 AABB 会与新方块
   * 相交 → 水平移动被回退（卡死）、竖直下落找不到支撑面（掉进方块）。
   * 数据层是唯一真值，所以解穿插必须在这里按**世界真值**算。
   *
   * 策略顺序：
   *   ① 脚下/身位（cell.y <= 脚底格）有重叠 → 抬到重叠块顶面（站上去）；
   *   ② 头顶有重叠 → 侧向让位（四邻列依次尝试）；
   *   ③ 都不通 → 落到重叠块下方。
   *
   * @param {object} body {position:{x,y,z}, halfWidth, height, velocity?, onGround?}
   * @param {object} [opts] {halfWidth, height} 覆盖体型
   * @returns {{resolved:boolean, cell:object|null, strategy:string|null,
   *            from:object, to:object, reason?:string}}
   */
  resolveBodyPenetration(body, { halfWidth = null, height = null } = {}) {
    const empty = { resolved: false, cell: null, strategy: null };
    if (!body || !body.position) return { ...empty, reason: "no-body" };
    const p = body.position;
    const hw = Number.isFinite(halfWidth)
      ? halfWidth
      : (Number.isFinite(body.halfWidth) ? body.halfWidth : 0.32);
    const h = Number.isFinite(height)
      ? height
      : (Number.isFinite(body.height) ? body.height : 1.8);
    const hits = this._solidOverlaps(p.x, p.y, p.z, hw, h);
    const from = { x: p.x, y: p.y, z: p.z };
    if (!hits.length) {
      return { ...empty, from, to: { ...from } };
    }
    const feetCellY = Math.floor(p.y);
    const below = hits.filter((c) => c.y <= feetCellY);
    const above = hits.filter((c) => c.y > feetCellY);
    const cx = Math.floor(p.x);
    const cz = Math.floor(p.z);
    const candidates = [];
    // ① 脚下被塞了方块 → 站到它顶面
    if (below.length) {
      const top = below.reduce((m, c) => Math.max(m, c.y + 1), -Infinity);
      candidates.push({ strategy: "up", x: p.x, y: top, z: p.z });
    }
    // ② 身上/头顶被塞了方块 → 侧向让位
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      candidates.push({ strategy: "side", x: cx + dx + 0.5, y: p.y, z: cz + dz + 0.5 });
    }
    // ③ 头顶被塞且侧向不通 → 抬到头顶那块之上
    if (above.length) {
      const top = above.reduce((m, c) => Math.max(m, c.y + 1), -Infinity);
      candidates.push({ strategy: "up", x: p.x, y: top, z: p.z });
    }
    // ④ 兜底 → 落到重叠块下方
    const bottom = hits.reduce((m, c) => Math.min(m, c.y), Infinity);
    candidates.push({ strategy: "down", x: p.x, y: bottom - h, z: p.z });
    for (const c of candidates) {
      if (this._solidOverlaps(c.x, c.y, c.z, hw, h).length) continue;
      body.position.x = c.x;
      body.position.y = c.y;
      body.position.z = c.z;
      if (body.velocity) { body.velocity.x = 0; body.velocity.y = 0; body.velocity.z = 0; }
      if (c.strategy === "up") body.onGround = true;
      return {
        resolved: true,
        cell: hits[0],
        strategy: c.strategy,
        from,
        to: { x: c.x, y: c.y, z: c.z }
      };
    }
    return { ...empty, cell: hits[0], from, to: { ...from }, reason: "no-free-spot" };
  }

  /** 编辑增量序列化（存档用，格式见 docs/VOXEL-FORMAT.md）。 */
  serializeEdits() {
    const out = {};
    for (const [key, id] of this.edits) out[key] = id;
    return { format: this.format, seed: this.seed, edits: out };
  }

  /** 应用编辑增量（在地形生成之后调用）。返回受影响区块键。 */
  applyEdits(doc) {
    const touched = new Set();
    if (!doc || doc.format !== this.format || !doc.edits) return [];
    for (const [key, id] of Object.entries(doc.edits)) {
      const [x, y, z] = key.split(",").map(Number);
      if (!Number.isFinite(x + y + z)) continue;
      const blockId = Number(id) | 0;
      this.edits.set(key, blockId);
      for (const k of this.set(x, y, z, blockId, false)) touched.add(k);
    }
    return [...touched];
  }

  clearEdits() { this.edits.clear(); }
}

export { blockDef };
