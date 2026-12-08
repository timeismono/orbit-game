// ============================================================
// ORBIT 3.0 · engine3d/building/session —— 建造会话（状态与命令）
// 职责：把「规则判定」与「世界落地」串起来，并集中管理
//   - 世界版本 revision（乐观锁：每条命令 +1）
//   - 幂等账本 ledger（同一 opId 只生效一次；重复下发直接丢弃）
//   - 撤销 / 重做栈（动作记录式：可精确还原被拆方块）
//   - 同步出口 onCommand(cmd)：20.4 双人联网时，把命令原样
//     发往服务端/伙伴即可，本地不再需要第二套逻辑。
// 该模块不 import three，可在 Node 中直接单测。
// ============================================================

import {
  BUILD_CMD, BUILD_PROTOCOL_VERSION, CommandLedger,
  createBuildCommand, commandHash, validateBuildCommand, parseCommand
} from "./protocol.mjs";
import {
  buildableBlockIds, canPlace, canRemove, cascadeRemoval, isBuildableBlock
} from "./rules.mjs";
import { DemolitionTracker, removalSecondsForBlock } from "./demolition.mjs";
import { TUNING } from "../config/tuning.mjs";
import { BLOCK } from "../voxel/blocks.mjs";

/** 建造工具。 */
export const BUILD_TOOL = Object.freeze({
  PLACE: "place",
  REMOVE: "remove",
  ROTATE: "rotate"
});

export class BuildSession {
  /**
   * @param {object} opts
   * @param {object} opts.world VoxelWorld 实例（唯一数据源）
   * @param {string} [opts.actorId] 操作者标识（本地为 "local"）
   * @param {Function} [opts.getActors] 返回参与占位检测的角色控制器数组
   * @param {Function} [opts.onCommand] 命令出口（本地/远端命令都会回调）
   * @param {Function} [opts.onChange] 落地回调 ({cells, chunks, command})
   * @param {{x:number,y:number,z:number}} [opts.actorOrigin] 本地玩家脚底位置
   *   （距离判定的基准；未设置 → 跳过距离/遮挡判定，保持旧行为）
   */
  constructor({
    world,
    actorId = "local",
    getActors = () => [],
    onCommand = null,
    onChange = null,
    allowedBlocks = null,
    actorOrigin = null
  } = {}) {
    this.world = world;
    this.actorId = actorId;
    this.getActors = getActors;
    this.onCommand = onCommand;
    this.onChange = onChange;
    this.allowedBlocks = allowedBlocks || buildableBlockIds();
    /** 本地玩家脚底位置（距离/遮挡判定基准）；null = 不做距离判定。 */
    this.actorOrigin = actorOrigin ? { ...actorOrigin } : null;

    this.revision = 0;
    this.tool = BUILD_TOOL.PLACE;
    this.blockId = BLOCK.PLANK;
    this.rot = 0;

    this.ledger = new CommandLedger();
    this.undoStack = [];
    this.redoStack = [];
    this.log = [];
    this.stats = { placed: 0, removed: 0, rotated: 0, commands: 0, cascades: 0 };
  }

  /** 切换建造工具。 */
  setTool(tool) {
    if (!Object.values(BUILD_TOOL).includes(tool)) return false;
    this.tool = tool;
    return true;
  }

  /** 选择当前建造方块（非法方块拒绝）。 */
  setBlock(blockId) {
    if (!isBuildableBlock(blockId)) return false;
    this.blockId = blockId;
    return true;
  }

  /** 旋转朝向（0..3）。 */
  rotate(dir = 1) {
    this.rot = ((this.rot + dir) % 4 + 4) % 4;
    return this.rot;
  }

  /**
   * 更新本地玩家脚底位置（距离/遮挡判定的基准）。
   * 引擎每帧或每次操作前调用；传 null 表示「未接线」→ 跳过距离判定。
   * @param {{x:number,y:number,z:number}|null} origin
   */
  setActorOrigin(origin) {
    this.actorOrigin = origin
      ? { x: Number(origin.x) || 0, y: Number(origin.y) || 0, z: Number(origin.z) || 0 }
      : null;
    return this.actorOrigin;
  }

  /** 当前本地玩家位置（可能为 null）。 */
  getActorOrigin() {
    return this.actorOrigin ? { ...this.actorOrigin } : null;
  }

  /**
   * 组装规则层 opts。
   * @param {"place"|"remove"} kind
   */
  _ruleOpts(kind) {
    const isPlace = kind === "place";
    const opts = {
      actors: this.getActors(),
      maxDistance: isPlace ? TUNING.range.place : TUNING.range.remove,
      requireLineOfSight: isPlace
        ? TUNING.range.requireLineOfSightForPlace
        : TUNING.range.requireLineOfSightForRemove,
      verticalWeight: TUNING.range.verticalWeight
    };
    // 未设置本地玩家位置 → 不传 origin → 规则层跳过距离/遮挡判定（降级兼容）
    if (this.actorOrigin) opts.origin = { ...this.actorOrigin };
    return opts;
  }

  /**
   * 预演：给定目标格，判断放置是否合法（不落地）。
   * @returns {{ok:boolean, reason?:string, code?:string}}
   */
  previewPlace(cell, blockId = this.blockId) {
    return canPlace(this.world, cell, blockId, this._ruleOpts("place"));
  }

  /** 预演：判断拆除是否合法。 */
  previewRemove(cell) {
    return canRemove(this.world, cell, this._ruleOpts("remove"));
  }

  /**
   * 放置方块。
   * @returns {{ok:boolean, reason?:string, code?:string, command?:object, cells?:Array}}
   */
  place({ cell, face = null, blockId = this.blockId, opId = null, rot = this.rot } = {}) {
    if (!cell) return { ok: false, reason: "无效目标格", code: "INVALID" };
    const check = canPlace(this.world, cell, blockId, this._ruleOpts("place"));
    if (!check.ok) return check;
    const cmd = createBuildCommand({
      type: BUILD_CMD.PLACE,
      opId: opId || undefined,
      actor: this.actorId,
      baseVersion: this.revision,
      x: cell.x, y: cell.y, z: cell.z,
      blockId,
      face,
      rot,
      expectedBlockId: this.world.get(cell.x, cell.y, cell.z),
      affected: [{ x: cell.x, y: cell.y, z: cell.z, id: blockId }],
      ts: Date.now()
    });
    return this._applyLocal(cmd);
  }

  /**
   * 拆除方块（连带失去支撑的悬空方块级联移除）。
   */
  remove({ cell, opId = null } = {}) {
    if (!cell) return { ok: false, reason: "无效目标格", code: "INVALID" };
    const check = canRemove(this.world, cell, this._ruleOpts("remove"));
    if (!check.ok) return check;
    const current = this.world.get(cell.x, cell.y, cell.z);
    // 级联清单不受距离限制（否则拆柱子时级联会卡住），但排除不可破坏方块
    const chain = cascadeRemoval(this.world, cell, TUNING.demolition.cascadeLimit);
    // affected 的 id = 被拆除前的方块 id（撤销时据此还原）
    const affected = chain.map((c) => ({
      x: c.x, y: c.y, z: c.z, id: this.world.get(c.x, c.y, c.z)
    }));
    const cmd = createBuildCommand({
      type: BUILD_CMD.REMOVE,
      opId: opId || undefined,
      actor: this.actorId,
      baseVersion: this.revision,
      x: cell.x, y: cell.y, z: cell.z,
      blockId: current,
      expectedBlockId: current,
      affected,
      ts: Date.now()
    });
    const result = this._applyLocal(cmd);
    if (result.ok && chain.length > 1) this.stats.cascades += chain.length - 1;
    return result;
  }

  /**
   * 旋转方块朝向（当前方块均为立方体，旋转只更新朝向元数据，
   * 不改变几何；命令携带 rot 供未来非立方体扩展）。
   */
  rotateBlock({ cell, opId = null, rot = null } = {}) {
    if (!cell) return { ok: false, reason: "无效目标格", code: "INVALID" };
    const current = this.world.get(cell.x, cell.y, cell.z);
    if (current === 0) return { ok: false, reason: "该格没有方块", code: "EMPTY" };
    const nextRot = rot === null ? ((this.rot + 1) % 4) : ((rot % 4) + 4) % 4;
    const cmd = createBuildCommand({
      type: BUILD_CMD.ROTATE,
      opId: opId || undefined,
      actor: this.actorId,
      baseVersion: this.revision,
      x: cell.x, y: cell.y, z: cell.z,
      blockId: current,
      rot: nextRot,
      expectedBlockId: current,
      affected: [{ x: cell.x, y: cell.y, z: cell.z, id: current }],
      ts: Date.now()
    });
    this.rot = nextRot;
    return this._applyLocal(cmd);
  }

  /**
   * 某格的拆除耗时（秒）；不可破坏返回 Infinity。
   * @param {{x:number,y:number,z:number}} cell
   */
  demolitionSecondsForCell(cell) {
    if (!cell) return TUNING.demolition.unbreakable;
    return removalSecondsForBlock(this.world.get(cell.x, cell.y, cell.z));
  }

  /**
   * 创建与本会话绑定的拆除进度跟踪器。
   * 引擎用法：pointerdown → tracker.begin(cell, blockId, session.demolitionSecondsForCell(cell))
   *          每帧 → tracker.tick(dt)；完成后回调里调用 session.remove({cell})。
   * @param {object} [hooks] {onComplete, onCancel, onProgress}
   */
  createDemolitionTracker(hooks = {}) {
    return new DemolitionTracker({
      getRevision: () => this.revision,
      getActorPosition: () => this.actorOrigin,
      maxDistance: TUNING.range.remove,
      verticalWeight: TUNING.range.verticalWeight,
      ...hooks
    });
  }

  /**
   * 协议校验上下文（服务端与本地同口径）。
   * 未设置本地玩家位置时不传 actorPosition → 跳过距离/遮挡判定。
   */
  _protocolCtx(type) {
    const isPlace = type === BUILD_CMD.PLACE;
    const ctx = {
      world: this.world,
      allowedBlocks: this.allowedBlocks,
      revision: this.revision,
      maxDistance: isPlace ? TUNING.range.place : TUNING.range.remove,
      requireLineOfSight: isPlace
        ? TUNING.range.requireLineOfSightForPlace
        : TUNING.range.requireLineOfSightForRemove,
      verticalWeight: TUNING.range.verticalWeight
    };
    if (this.actorOrigin) ctx.actorPosition = { ...this.actorOrigin };
    return ctx;
  }

  /**
   * 应用一条本地命令（校验 -> 幂等 -> 落地 -> 记账）。
   */
  _applyLocal(draft) {
    const hash = commandHash(draft);
    const verdict = this.ledger.check(draft.opId, hash);
    if (verdict === "duplicate") {
      return { ok: false, reason: "重复命令已忽略", code: "DUPLICATE", duplicate: true };
    }
    if (verdict === "conflict") {
      return { ok: false, reason: "opId 冲突（载荷不一致）", code: "OP_CONFLICT" };
    }
    const validation = validateBuildCommand(draft, this._protocolCtx(draft.type));
    if (!validation.ok) return validation;

    const action = this._resolveAction(draft);
    if (!action) return { ok: false, reason: "命令无法落地", code: "NOT_APPLICABLE" };

    const chunks = this._writeAction(action);
    this.revision += 1;
    this.ledger.record(draft.opId, hash);
    const command = createBuildCommand({
      ...draft,
      worldVersion: this.revision
    });
    this.log.push(command);
    if (this.log.length > 512) this.log.shift();
    this.stats.commands += 1;
    if (draft.type === BUILD_CMD.PLACE) this.stats.placed += 1;
    else if (draft.type === BUILD_CMD.REMOVE) this.stats.removed += action.cells.length;
    else if (draft.type === BUILD_CMD.ROTATE) this.stats.rotated += 1;

    this.undoStack.push(action);
    if (this.undoStack.length > 200) this.undoStack.shift();
    this.redoStack.length = 0;

    if (this.onCommand) this.onCommand(command, { source: "local" });
    if (this.onChange) this.onChange({ cells: action.cells, chunks, command, action });
    return { ok: true, command, cells: action.cells, chunks, revision: this.revision };
  }

  /**
   * 应用远端命令（20.4 联网入口）。本地同样走校验与幂等，
   * 保证「两端判定一致」；远端命令不进本地撤销栈。
   */
  applyRemote(raw) {
    let cmd = null;
    if (raw && raw.protocol && raw.opId && raw.type) {
      cmd = createBuildCommand(raw);
    } else {
      const p = parseCommand(raw);
      if (!p.ok) return p;
      cmd = p.command;
    }
    const hash = commandHash(cmd);
    const verdict = this.ledger.check(cmd.opId, hash);
    if (verdict === "duplicate") {
      this.ledger.record(cmd.opId, hash);
      return { ok: true, duplicate: true, command: cmd };
    }
    if (verdict === "conflict") {
      return { ok: false, reason: "opId 冲突（载荷不一致）", code: "OP_CONFLICT" };
    }
    const validation = validateBuildCommand(cmd, this._protocolCtx(cmd.type));
    if (!validation.ok) return validation;

    const action = this._resolveAction(cmd, { remote: true });
    if (!action) return { ok: false, reason: "命令无法落地", code: "NOT_APPLICABLE" };
    const chunks = this._writeAction(action);
    this.revision += 1;
    this.ledger.record(cmd.opId, hash);
    const command = createBuildCommand({ ...cmd, worldVersion: this.revision });
    this.stats.commands += 1;
    if (this.onCommand) this.onCommand(command, { source: "remote" });
    if (this.onChange) this.onChange({ cells: action.cells, chunks, command, action });
    return { ok: true, command, cells: action.cells, chunks, revision: this.revision };
  }

  /**
   * 撤销上一次建造操作。
   */
  undo() {
    const action = this.undoStack.pop();
    if (!action) return { ok: false, reason: "没有可撤销的操作", code: "EMPTY" };
    const inverse = invertAction(action);
    const chunks = this._writeAction(inverse);
    this.revision += 1;
    this.redoStack.push(action);
    if (this.onChange) {
      this.onChange({ cells: inverse.cells, chunks, command: null, action: inverse, undo: true });
    }
    if (this.onCommand) {
      const first = inverse.cells[0] || { x: 0, y: 0, z: 0, id: 0 };
      this.onCommand(createBuildCommand({
        type: inverse.kind === "place" ? BUILD_CMD.PLACE
          : inverse.kind === "remove" ? BUILD_CMD.REMOVE : BUILD_CMD.ROTATE,
        actor: this.actorId,
        baseVersion: this.revision,
        x: first.x, y: first.y, z: first.z,
        blockId: inverse.kind === "remove" ? first.id : (first.id || 0),
        affected: inverse.cells.map((c) => ({
          x: c.x, y: c.y, z: c.z,
          id: inverse.kind === "remove" ? c.id : (c.id || 0)
        })),
        ts: Date.now()
      }), { source: "local", undo: true });
    }
    return { ok: true, cells: inverse.cells, chunks, revision: this.revision };
  }

  /**
   * 重做上一次被撤销的操作。
   */
  redo() {
    const action = this.redoStack.pop();
    if (!action) return { ok: false, reason: "没有可重做的操作", code: "EMPTY" };
    const chunks = this._writeAction(action);
    this.revision += 1;
    this.undoStack.push(action);
    if (this.onChange) {
      this.onChange({ cells: action.cells, chunks, command: null, action, redo: true });
    }
    return { ok: true, cells: action.cells, chunks, revision: this.revision };
  }

  /**
   * 把命令翻译成可落地的动作记录。
   * place/rotate -> kind "place"（写入方块）
   * remove       -> kind "remove"（清空方块；级联清单来自命令）
   */
  _resolveAction(cmd, { remote = false } = {}) {
    if (cmd.type === BUILD_CMD.PLACE) {
      const cells = [{ x: cmd.x, y: cmd.y, z: cmd.z, id: cmd.blockId }];
      return { kind: "place", cells };
    }
    if (cmd.type === BUILD_CMD.ROTATE) {
      // 转向只更新朝向元数据，不改几何：写回同一个方块 id。
      const cells = [{ x: cmd.x, y: cmd.y, z: cmd.z, id: cmd.blockId, rot: cmd.rot }];
      return { kind: "rotate", cells };
    }
    if (cmd.type === BUILD_CMD.REMOVE) {
      let cells = Array.isArray(cmd.affected) && cmd.affected.length > 0
        ? cmd.affected.map((c) => ({ x: c.x, y: c.y, z: c.z, id: c.id }))
        : null;
      if (!cells) {
        const chain = cascadeRemoval(this.world, { x: cmd.x, y: cmd.y, z: cmd.z });
        cells = chain.map((c) => ({ x: c.x, y: c.y, z: c.z, id: this.world.get(c.x, c.y, c.z) }));
      }
      return { kind: "remove", cells };
    }
    return null;
  }

  /** 把动作写进世界，返回受影响的区块键集合（数组）。 */
  _writeAction(action) {
    const chunks = new Set();
    for (const cell of action.cells) {
      const id = action.kind === "remove" ? 0 : cell.id;
      const touched = this.world.set(cell.x, cell.y, cell.z, id, true);
      for (const key of touched || []) chunks.add(key);
    }
    return [...chunks];
  }

  /** 当前状态快照（调试面板 / 未来同步用）。 */
  snapshot() {
    return {
      revision: this.revision,
      tool: this.tool,
      blockId: this.blockId,
      rot: this.rot,
      undoDepth: this.undoStack.length,
      redoDepth: this.redoStack.length,
      ledger: this.ledger.size,
      stats: { ...this.stats }
    };
  }

  /** 导出命令日志（未来联网：整段重放或对账）。 */
  serializeCommands() {
    return {
      protocol: BUILD_PROTOCOL_VERSION,
      revision: this.revision,
      commands: this.log.map((c) => ({
        ...c,
        affected: c.affected ? c.affected.map((a) => ({ ...a })) : null
      }))
    };
  }
}

/** 动作取反（用于撤销）。 */
function invertAction(action) {
  const cells = action.cells.map((c) => ({ x: c.x, y: c.y, z: c.z, id: c.id, rot: c.rot }));
  if (action.kind === "place") return { kind: "remove", cells };
  if (action.kind === "remove") return { kind: "place", cells };
  // 转向的逆操作仍是转向（几何不变，只换朝向）
  return { kind: "rotate", cells };
}
