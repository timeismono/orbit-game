// ============================================================
// ORBIT 3.0 · engine3d/building/protocol —— 建造命令协议（纯逻辑）
// 职责：定义 20.3A 自由建造的标准命令模型：放置/拆除/旋转三类
// 命令的字段、序列化、幂等账本（同一 opId 只生效一次）与服务端
// 合法性校验（坐标越界、方块类型白名单、支撑关系、版本冲突）。
// 协议不依赖 three —— 世界只以「鸭子类型」注入
// （{ inBounds(x,y,z), get(x,y,z) }），因此 Worker 端与浏览器端
// 可共用同一份校验代码，为 20.4 双人联网预留服务端权威校验。
// 注：20.3B 起校验复用了 rules.mjs 的纯函数（距离/遮挡/支撑/不可破坏），
// rules.mjs 本身不依赖 three / 引擎，仍然是 Worker 安全的。
// 阶段：第 20.3A —— 真实实现（替换 20.0 骨架）。
// ============================================================

import { TUNING } from "../config/tuning.mjs";
import {
  BUILD_MESSAGES, bedrockLayerThickness, hasNeighborSupport,
  isIndestructibleBlock, withinReach, isOccluded
} from "./rules.mjs";

/** 建造协议版本（后续不兼容变更必须升版本号）。 */
export const BUILD_PROTOCOL_VERSION = "orbit3d-build/v2";

/**
 * 历史版本（仍然可以解析与校验，保证旧存档/旧命令向后兼容）。
 * v1 → v2 未改变线格式（仍是 15 段竖线分隔），只是校验口径变严
 * （不可破坏方块、距离、支撑）。
 */
export const LEGACY_PROTOCOL_VERSIONS = Object.freeze(["orbit3d-build/v1"]);

/** 当前支持的全部协议版本（当前版本 + 历史版本）。 */
export const SUPPORTED_PROTOCOL_VERSIONS = Object.freeze([
  BUILD_PROTOCOL_VERSION, ...LEGACY_PROTOCOL_VERSIONS
]);

/** 协议版本是否受支持。 */
export function isSupportedProtocol(version) {
  return SUPPORTED_PROTOCOL_VERSIONS.includes(version);
}

/** 命令类型。 */
export const BUILD_CMD = Object.freeze({
  PLACE: "place",
  REMOVE: "remove",
  ROTATE: "rotate"
});

/** 允许的命令类型集合（服务端白名单用）。 */
export const BUILD_CMD_TYPES = Object.freeze([
  BUILD_CMD.PLACE, BUILD_CMD.REMOVE, BUILD_CMD.ROTATE
]);

/** 六个面法线（放置吸附只用这六种方向）。 */
export const FACE_NORMALS = Object.freeze([
  Object.freeze({ x: 1, y: 0, z: 0 }),
  Object.freeze({ x: -1, y: 0, z: 0 }),
  Object.freeze({ x: 0, y: 1, z: 0 }),
  Object.freeze({ x: 0, y: -1, z: 0 }),
  Object.freeze({ x: 0, z: 1, y: 0 }),
  Object.freeze({ x: 0, z: -1, y: 0 })
]);

/** 归一化面法线：返回 {x,y,z}（单位轴向），非法方向返回 null。 */
export function normalizeFace(face) {
  if (!face) return null;
  const x = Math.sign(Number(face.x) || 0);
  const y = Math.sign(Number(face.y) || 0);
  const z = Math.sign(Number(face.z) || 0);
  if (Math.abs(x) + Math.abs(y) + Math.abs(z) !== 1) return null;
  return { x, y, z };
}

/** 朝向（绕 Y 轴 90° 步进）归一化到 0..3。 */
export function normalizeRot(rot) {
  const r = Number.isFinite(rot) ? Math.round(rot) : 0;
  return ((r % 4) + 4) % 4;
}

let opCounter = 0;

/** 生成本地唯一操作 id（幂等键）。 */
export function nextOpId(prefix = "op") {
  opCounter += 1;
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${opCounter.toString(36)}-${rand}`;
}

/**
 * 构造一条标准化建造命令（字段缺失一律补默认值并做类型收敛）。
 * 命令一经生成即为不可变对象：网络传输与存档都按值使用。
 *
 * affected: 受本次命令影响的格子清单（拆除级联时多于 1 格），
 * 每项 {x,y,z,id}。语义按命令类型区分：
 * - place/rotate：id = 该格变更后的方块 id（放置为新方块，转向为原方块）；
 * - remove：id = 该格被拆除「之前」的方块 id（撤销时据此原样还原）。
 * 权威端生成该字段并随命令下发，客户端据此落地，保证两端
 * 拆除级联结果完全一致（不依赖各自重算世界状态）。
 */
export function createBuildCommand({
  protocol = BUILD_PROTOCOL_VERSION,
  type = BUILD_CMD.PLACE,
  opId = nextOpId(),
  actor = "local",
  worldVersion = 0,
  baseVersion = null,
  x = 0,
  y = 0,
  z = 0,
  blockId = 0,
  face = null,
  rot = 0,
  expectedBlockId = null,
  affected = null,
  ts = 0
} = {}) {
  const cells = Array.isArray(affected)
    ? affected
        .filter((c) => c && Number.isFinite(c.x) && Number.isFinite(c.y) && Number.isFinite(c.z))
        .map((c) => Object.freeze({
          x: Math.round(c.x), y: Math.round(c.y), z: Math.round(c.z),
          id: Math.round(Number(c.id) || 0)
        }))
    : null;
  return Object.freeze({
    protocol: isSupportedProtocol(protocol) ? protocol : BUILD_PROTOCOL_VERSION,
    opId: String(opId),
    type: String(type),
    actor: String(actor),
    worldVersion: Number.isFinite(worldVersion) ? worldVersion : 0,
    baseVersion: Number.isFinite(baseVersion) ? baseVersion : null,
    x: Math.round(Number(x) || 0),
    y: Math.round(Number(y) || 0),
    z: Math.round(Number(z) || 0),
    blockId: Math.round(Number(blockId) || 0),
    face: normalizeFace(face),
    rot: normalizeRot(rot),
    expectedBlockId: Number.isFinite(expectedBlockId) ? Math.round(expectedBlockId) : null,
    affected: cells ? Object.freeze(cells) : null,
    ts: Number.isFinite(ts) ? ts : 0
  });
}

/** 命令的规范序列化（用于哈希与传输；字段顺序固定）。 */
export function serializeCommand(cmd) {
  if (!cmd) return "";
  const face = cmd.face ? `${cmd.face.x},${cmd.face.y},${cmd.face.z}` : "0,0,0";
  const affected = (cmd.affected || [])
    .map((c) => `${c.x},${c.y},${c.z},${c.id}`)
    .join(";");
  return [
    cmd.protocol, cmd.opId, cmd.type, cmd.actor, cmd.worldVersion,
    cmd.baseVersion === null ? "-" : cmd.baseVersion,
    cmd.x, cmd.y, cmd.z, cmd.blockId, face, cmd.rot,
    cmd.expectedBlockId === null ? "-" : cmd.expectedBlockId,
    affected, cmd.ts
  ].join("|");
}

/** 解析受影响格清单（"x,y,z,id;x,y,z,id"）。 */
function parseAffected(raw) {
  if (typeof raw !== "string" || raw.length === 0) return null;
  const cells = [];
  for (const part of raw.split(";")) {
    if (!part) continue;
    const bits = part.split(",").map(Number);
    if (bits.length < 3 || bits.some((n) => !Number.isFinite(n))) return null;
    cells.push({ x: bits[0], y: bits[1], z: bits[2], id: bits.length > 3 && Number.isFinite(bits[3]) ? bits[3] : 0 });
  }
  return cells.length > 0 ? cells : null;
}

/**
 * 反序列化：serializeCommand 的逆运算（字段顺序固定）。
 */
export function deserializeCommand(text) {
  if (typeof text !== "string" || text.length === 0) return { ok: false, reason: "命令为空" };
  const parts = text.split("|");
  if (parts.length < 15) return { ok: false, reason: "命令格式不完整" };
  const [
    protocol, opId, type, actor, worldVersion, baseVersion,
    x, y, z, blockId, face, rot, expectedBlockId, affected, ts
  ] = parts;
  if (!isSupportedProtocol(protocol)) {
    return { ok: false, reason: `协议版本不兼容：${protocol}` };
  }
  if (!BUILD_CMD_TYPES.includes(type)) {
    return { ok: false, reason: `未知命令类型：${type}` };
  }
  if (!opId) return { ok: false, reason: "命令缺少 opId（无法保证幂等）" };
  const num = (v, fallback = null) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : fallback;
  };
  const faceBits = String(face).split(",").map(Number);
  const command = createBuildCommand({
    protocol,
    opId,
    type,
    actor,
    worldVersion: num(worldVersion, 0),
    baseVersion: baseVersion === "-" ? null : num(baseVersion, null),
    x: num(x, 0), y: num(y, 0), z: num(z, 0),
    blockId: num(blockId, 0),
    face: faceBits.length === 3 && faceBits.every(Number.isFinite)
      ? { x: faceBits[0], y: faceBits[1], z: faceBits[2] }
      : null,
    rot: num(rot, 0),
    expectedBlockId: expectedBlockId === "-" ? null : num(expectedBlockId, null),
    affected: parseAffected(affected),
    ts: num(ts, 0)
  });
  return { ok: true, command };
}

/** 命令载荷哈希（幂等判定：同 opId 不同载荷 = 冲突）。 */
export function commandHash(cmd) {
  const s = serializeCommand(cmd);
  let h = 2166136261;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}

/**
 * 解析来自网络/存档的原始命令对象（也接受序列化字符串）。
 * @returns {{ok:true, command:object} | {ok:false, reason:string}}
 */
export function parseCommand(raw) {
  if (typeof raw === "string") return deserializeCommand(raw);
  if (!raw || typeof raw !== "object") return { ok: false, reason: "命令为空" };
  if (raw.protocol && !isSupportedProtocol(raw.protocol)) {
    return { ok: false, reason: `协议版本不兼容：${raw.protocol}` };
  }
  if (!BUILD_CMD_TYPES.includes(raw.type)) {
    return { ok: false, reason: `未知命令类型：${raw.type}` };
  }
  if (!raw.opId) return { ok: false, reason: "命令缺少 opId（无法保证幂等）" };
  const x = Number(raw.x), y = Number(raw.y), z = Number(raw.z);
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
    return { ok: false, reason: "命令坐标非法" };
  }
  const command = createBuildCommand({
    ...raw,
    affected: Array.isArray(raw.affected) ? raw.affected : parseAffected(raw.affected)
  });
  return { ok: true, command };
}

/**
 * 幂等账本：记录 opId -> 载荷哈希。
 * - 首次出现 -> "new"
 * - 相同 opId 相同载荷 -> "duplicate"（重放，直接忽略）
 * - 相同 opId 不同载荷 -> "conflict"（说明客户端状态错乱，拒绝）
 */
export class CommandLedger {
  constructor(limit = 4096) {
    this.limit = limit;
    this.entries = new Map();
  }

  get size() { return this.entries.size; }

  /** @returns {"new"|"duplicate"|"conflict"} */
  check(opId, hash) {
    if (!this.entries.has(opId)) return "new";
    return this.entries.get(opId) === hash ? "duplicate" : "conflict";
  }

  record(opId, hash) {
    this.entries.set(opId, hash);
    while (this.entries.size > this.limit) {
      const oldest = this.entries.keys().next().value;
      this.entries.delete(oldest);
    }
    return hash;
  }

  /** 预登记（收到远端命令时先查重，再决定是否应用）。 */
  admit(cmd) {
    const hash = commandHash(cmd);
    const verdict = this.check(cmd.opId, hash);
    if (verdict === "new") this.record(cmd.opId, hash);
    return verdict;
  }

  /**
   * 忘记一条记录（乐观操作回滚后用：该 opId 的本地落地已撤销，
   * 允许同一 opId 重新乐观落地——仅限**从未提交服务端**的操作；
   * 已被服务端拒绝的 opId 不得复用，调用方负责区分）。
   */
  forget(opId) { return this.entries.delete(opId); }

  clear() { this.entries.clear(); }
}

/**
 * 服务端权威校验（客户端本地也复用同一份，保证两端判定一致）。
 *
 * 20.3B 起校验口径统一：
 *   - 不可破坏方块（基岩）不可被 remove / 替换；
 *   - 基岩层（y < TUNING.bedrock.layerThickness）不可建造；
 *   - 距离校验以「角色位置」为基准（ctx.actorPosition）；
 *   - 支撑校验不再依赖调用方是否传 supportOk：显式传了就用，
 *     没传就用 hasNeighborSupport 自行判定（六面依附语义）。
 *
 * @param {object} cmd 建造命令
 * @param {object} ctx
 * @param {{inBounds:Function,get:Function}} ctx.world 世界只读视图
 * @param {Set<number>} [ctx.allowedBlocks] 允许放置的方块 id 白名单
 * @param {number} [ctx.revision] 服务端当前世界版本（乐观锁）
 * @param {boolean} [ctx.checkSupport] 是否校验支撑关系（默认 true；false = 完全跳过）
 * @param {boolean} [ctx.supportOk] 显式的支撑结论；未传则自行判定
 * @param {{x:number,y:number,z:number}} [ctx.actorPosition] 角色脚底位置（距离/遮挡基准）
 * @param {number} [ctx.maxDistance] 距离上限（默认按命令类型取 TUNING.range.place / remove）
 * @param {boolean} [ctx.requireLineOfSight] 是否要求视线通畅（默认按命令类型取 TUNING.range.*）
 * @param {number} [ctx.verticalWeight] 垂直距离权重（默认 TUNING.range.verticalWeight）
 * @returns {{ok:boolean, reason?:string, code?:string}}
 */
export function validateBuildCommand(cmd, ctx = {}) {
  if (!cmd) return { ok: false, reason: "命令为空", code: "INVALID" };
  if (!isSupportedProtocol(cmd.protocol)) {
    return { ok: false, reason: `协议版本不兼容：${cmd.protocol}`, code: "PROTOCOL" };
  }
  if (!BUILD_CMD_TYPES.includes(cmd.type)) {
    return { ok: false, reason: `未知命令类型：${cmd.type}`, code: "INVALID" };
  }
  if (!cmd.opId) return { ok: false, reason: "缺少 opId", code: "INVALID" };
  const world = ctx.world;
  const isPlace = cmd.type === BUILD_CMD.PLACE;
  const isRemove = cmd.type === BUILD_CMD.REMOVE;
  const maxDistance = Number.isFinite(ctx.maxDistance)
    ? ctx.maxDistance
    : (isPlace ? TUNING.range.place : (isRemove ? TUNING.range.remove : TUNING.range.interact));
  const requireLineOfSight = typeof ctx.requireLineOfSight === "boolean"
    ? ctx.requireLineOfSight
    : (isPlace
      ? TUNING.range.requireLineOfSightForPlace
      : TUNING.range.requireLineOfSightForRemove);
  const verticalWeight = Number.isFinite(ctx.verticalWeight)
    ? ctx.verticalWeight
    : TUNING.range.verticalWeight;
  const origin = ctx.actorPosition || null;
  if (world) {
    if (!world.inBounds(cmd.x, cmd.y, cmd.z)) {
      return { ok: false, reason: "坐标超出世界范围", code: "OUT_OF_BOUNDS" };
    }
    if (Array.isArray(cmd.affected)) {
      for (const cell of cmd.affected) {
        if (!world.inBounds(cell.x, cell.y, cell.z)) {
          return { ok: false, reason: "受影响格超出世界范围", code: "OUT_OF_BOUNDS" };
        }
      }
    }
  }
  if (isPlace) {
    const allowed = ctx.allowedBlocks;
    if (allowed && !allowed.has(cmd.blockId)) {
      return { ok: false, reason: "方块类型不在允许清单内", code: "BLOCK_NOT_ALLOWED" };
    }
    if (world) {
      const current = world.get(cmd.x, cmd.y, cmd.z);
      if (current !== 0) {
        return { ok: false, reason: "目标格已被占用", code: "OCCUPIED" };
      }
      // 基岩层不可建造
      if (cmd.y < bedrockLayerThickness()) {
        return { ok: false, reason: BUILD_MESSAGES.protectedCell, code: "PROTECTED" };
      }
    }
    // 距离（基准 = 角色位置；缺 actorPosition 时不判定）
    if (origin && !withinReach(origin, cmd, maxDistance, verticalWeight)) {
      return { ok: false, reason: TUNING.range.messages.placeTooFar, code: "OUT_OF_REACH" };
    }
    // 视线（放置默认不要求，见 TUNING.range.requireLineOfSightForPlace）
    if (origin && requireLineOfSight && world && isOccluded(world, origin, cmd, { maxDistance })) {
      return { ok: false, reason: TUNING.range.messages.occluded, code: "OCCLUDED" };
    }
    // 支撑：显式结论优先，否则自行判定（六面依附）
    if (ctx.checkSupport !== false && world) {
      const supportOk = typeof ctx.supportOk === "boolean"
        ? ctx.supportOk
        : hasNeighborSupport(world, cmd.x, cmd.y, cmd.z);
      if (!supportOk) {
        return { ok: false, reason: BUILD_MESSAGES.noSupport, code: "NO_SUPPORT" };
      }
    }
  } else if (isRemove) {
    if (world) {
      const current = world.get(cmd.x, cmd.y, cmd.z);
      if (current === 0) {
        return { ok: false, reason: "该格没有可拆除的方块", code: "EMPTY" };
      }
      if (isIndestructibleBlock(current)) {
        return { ok: false, reason: BUILD_MESSAGES.indestructible, code: "INDESTRUCTIBLE" };
      }
    }
    if (origin && !withinReach(origin, cmd, maxDistance, verticalWeight)) {
      return { ok: false, reason: TUNING.range.messages.removeTooFar, code: "OUT_OF_REACH" };
    }
    if (origin && requireLineOfSight && world && isOccluded(world, origin, cmd, { maxDistance })) {
      return { ok: false, reason: TUNING.range.messages.occluded, code: "OCCLUDED" };
    }
  } else if (cmd.type === BUILD_CMD.ROTATE) {
    if (world) {
      const current = world.get(cmd.x, cmd.y, cmd.z);
      if (current === 0) {
        return { ok: false, reason: "该格没有可旋转的方块", code: "EMPTY" };
      }
      if (isIndestructibleBlock(current)) {
        return { ok: false, reason: BUILD_MESSAGES.indestructible, code: "INDESTRUCTIBLE" };
      }
    }
  }
  // 版本冲突：命令基准版本落后且目标格实际内容已改变 -> 冲突
  if (Number.isFinite(ctx.revision) && Number.isFinite(cmd.baseVersion)
      && cmd.baseVersion !== ctx.revision && world
      && Number.isFinite(cmd.expectedBlockId)) {
    const current = world.get(cmd.x, cmd.y, cmd.z);
    if (current !== cmd.expectedBlockId) {
      return {
        ok: false,
        reason: `世界版本冲突（本地 ${ctx.revision}，命令基准 ${cmd.baseVersion}）`,
        code: "VERSION_CONFLICT"
      };
    }
  }
  return { ok: true };
}

/** 构造冲突响应体（服务端 409 语义，供未来 HTTP 接口复用）。 */
export function conflictResponse(validation, revision) {
  return {
    ok: false,
    error: validation.code || "CONFLICT",
    message: validation.reason || "版本冲突",
    revision
  };
}
