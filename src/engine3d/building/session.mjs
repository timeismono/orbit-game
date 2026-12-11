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
  buildableBlockIds, canPlace, canRemove, cascadeRemoval, isBuildableBlock,
  isIndestructibleBlock, isOccluded
} from "./rules.mjs";
import { DemolitionTracker, DEMOLISH_REASONS, removalSecondsForBlock } from "./demolition.mjs";
import { TUNING } from "../config/tuning.mjs";
import { BLOCK, isLiquid } from "../voxel/blocks.mjs";

/** 建造工具。 */
export const BUILD_TOOL = Object.freeze({
  PLACE: "place",
  REMOVE: "remove",
  ROTATE: "rotate"
});

/** 全部合法工具名（供外部做「工具 ↔ 模式」强耦合校验）。 */
export const BUILD_TOOL_VALUES = Object.freeze(Object.values(BUILD_TOOL));

/** 工具名是否合法。 */
export function isBuildTool(tool) {
  return typeof tool === "string" && BUILD_TOOL_VALUES.includes(tool);
}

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
    /**
     * 乐观待确认操作：opId -> {opId, command, action, prevCells, seq}。
     * 已本地落地、等服务端裁决；确认后进撤销栈，回滚时整串撤销。
     */
    this._optimistic = new Map();
    this._optimisticSeq = 0;
    this.log = [];
    this.stats = { placed: 0, removed: 0, rotated: 0, commands: 0, cascades: 0 };
  }

  /**
   * 切换建造工具。
   *
   * 合法性校验（20.3B-02）：工具名必须是 BUILD_TOOL 中的字符串，
   * 非法工具名**一律拒绝且不改变现状**（tool / blockId / rot 全部保持）。
   * 这样「模式 ↔ 工具」的强耦合可以放在引擎层（唯一操作状态源），
   * 而会话层不再依赖「调用方记住了当前工具」的隐含约定。
   *
   * @param {string} tool "place" | "remove" | "rotate"
   * @returns {boolean} 是否切换成功
   */
  setTool(tool) {
    if (!isBuildTool(tool)) return false;
    this.tool = tool;
    return true;
  }

  /**
   * 当前操作状态快照（只读）。
   * 引擎层用它把「模式 ↔ 工具」对齐到唯一状态源：
   * mode=build -> tool ∈ {place, rotate}；mode=demolish -> tool=remove；
   * mode=normal/interact/ui-modal -> tool 归一化为 place。
   * @returns {{tool:string, blockId:number, rot:number, revision:number}}
   */
  operationState() {
    return {
      tool: this.tool,
      blockId: this.blockId,
      rot: this.rot,
      revision: this.revision
    };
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
   * 按「当前工具」预演（20.3B-02）。
   * 调用方不必自己记住当前工具该用放置规则还是拆除规则：
   *   tool=remove -> 拆除规则；tool=place/rotate -> 放置规则。
   * @param {{x:number,y:number,z:number}} cell
   * @returns {{ok:boolean, reason?:string, code?:string}}
   */
  previewFor(cell) {
    return this.tool === BUILD_TOOL.REMOVE
      ? this.previewRemove(cell)
      : this.previewPlace(cell);
  }

  /**
   * 放置方块。
   * @returns {{ok:boolean, reason?:string, code?:string, command?:object, cells?:Array}}
   */
  place({ cell, face = null, blockId = this.blockId, opId = null, rot = this.rot } = {}) {
    const prepared = this.preparePlace({ cell, face, blockId, opId, rot });
    if (!prepared.ok) return prepared;
    return this._applyLocal(prepared.command);
  }

  /**
   * 20.4A：**只准备、不落地**一条放置命令。
   *
   * 服务端权威模式（RemoteWorldProvider）下必须走
   *   preparePlace → provider.submit() → 服务端确认 → applyRemote()
   * 这样「服务端确认之前本地世界不发生任何写入」（契约 §6）。
   * 本地模式（游客）直接 place() 即可（内部同样复用本方法，规则不分叉）。
   *
   * @param {object} opts {cell, face, blockId, opId, rot}
   * @returns {{ok:boolean, reason?:string, code?:string, command?:object, cell?:object, face?:object, blockId?:number, rot?:number}}
   */
  preparePlace({ cell, face = null, blockId = this.blockId, opId = null, rot = this.rot } = {}) {
    if (!cell) return { ok: false, reason: "无效目标格", code: "INVALID" };
    const check = canPlace(this.world, cell, blockId, this._ruleOpts("place"));
    if (!check.ok) return check;
    const command = createBuildCommand({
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
    return { ok: true, command, cell: { ...cell }, face, blockId, rot };
  }

  /**
   * 拆除方块（连带失去支撑的悬空方块级联移除）。
   *
   * @param {object} opts
   * @param {{x:number,y:number,z:number}} opts.cell 目标格
   * @param {string} [opts.opId] 命令 id（幂等账本）
   * @param {boolean} [opts.revalidate] 是否重新做「距离 + 视线」全量校验，
   *   默认 true。**长按拆除完成时应当传 false**（复算视线会因为拆除
   *   过程中目标自身的变化而误判为 OCCLUDED，出现「进度满了却拆不掉」）。
   *   传 false 时仍会校验：格是否为空 / 是否是水体 / 是否不可破坏，
   *   以及（若提供）expectedBlockId 是否仍与该格一致。
   * @param {number} [opts.expectedBlockId] 期望的方块 id（长按开始时锁定）
   * @returns {{ok:boolean, reason?:string, code?:string, cells?:Array, chunks?:Array, revision?:number}}
   */
  remove({ cell, opId = null, revalidate = true, expectedBlockId = null } = {}) {
    const prepared = this.prepareRemove({ cell, opId, revalidate, expectedBlockId });
    if (!prepared.ok) {
      return { ...prepared, cells: [], chunks: [], revision: this.revision };
    }
    const result = this._applyLocal(prepared.command, { skipReach: !revalidate });
    if (result.ok && prepared.chain && prepared.chain.length > 1) {
      this.stats.cascades += prepared.chain.length - 1;
    }
    return result;
  }

  /**
   * 20.4A：**只准备、不落地**一条拆除命令（与 preparePlace 同理）。
   *
   * @param {object} opts {cell, opId, revalidate, expectedBlockId}
   * @returns {{ok:boolean, reason?:string, code?:string, command?:object, cell?:object, chain?:Array, affected?:Array}}
   */
  prepareRemove({ cell, opId = null, revalidate = true, expectedBlockId = null } = {}) {
    if (!cell) return { ok: false, reason: "无效目标格", code: "INVALID" };
    const check = revalidate
      ? canRemove(this.world, cell, this._ruleOpts("remove"))
      : this._canRemoveUnchecked(cell, expectedBlockId);
    if (!check.ok) return check;
    const current = this.world.get(cell.x, cell.y, cell.z);
    // 级联清单不受距离限制（否则拆柱子时级联会卡住），但排除不可破坏方块
    const chain = cascadeRemoval(this.world, cell, TUNING.demolition.cascadeLimit);
    // affected 的 id = 被拆除前的方块 id（撤销时据此还原）
    const affected = chain.map((c) => ({
      x: c.x, y: c.y, z: c.z, id: this.world.get(c.x, c.y, c.z)
    }));
    const command = createBuildCommand({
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
    return { ok: true, command, cell: { ...cell }, chain, affected };
  }

  /**
   * 长按拆除完成后的落地入口（20.3B-01）。
   *
   * 与 remove() 的差别：**不重复做距离 / 视线复算** —— 长按开始时已经
   * 通过一次 canRemove，长按期间由 DemolitionTracker 的 validate 回调
   * 持续校验（目标是否还在 / 视线是否仍成立）。这里只做：
   *   ① 该格当前方块 id === expectedBlockId（目标没被改过）
   *   ② 该格非空 / 非水体 / 非不可破坏
   * 因此「同一个目标只可能生效一次」：拆完该格变成空气，第二次调用
   * 会因 id 不匹配返回 {ok:false, code:"TARGET_MODIFIED"}。
   *
   * @param {object} opts
   * @param {{x:number,y:number,z:number}} opts.cell
   * @param {number} opts.expectedBlockId 长按开始时锁定的方块 id
   * @param {string} [opts.opId]
   * @returns {{ok:boolean, reason?:string, code?:string, cells?:Array, chunks?:Array, revision?:number}}
   */
  removeLocked({ cell, expectedBlockId = null, opId = null } = {}) {
    if (!cell) return { ok: false, reason: "无效目标格", code: "INVALID" };
    return this.remove({ cell, opId, revalidate: false, expectedBlockId });
  }

  /**
   * 「跳过距离 / 视线复算」的拆除前置校验。
   * 只做：坐标有效 / 在界内 / 目标未被修改 / 非空 / 非水体 / 非不可破坏。
   * @private
   */
  _canRemoveUnchecked(cell, expectedBlockId = null) {
    const { x, y, z } = cell;
    if (!Number.isInteger(x) || !Number.isInteger(y) || !Number.isInteger(z)) {
      return { ok: false, reason: "坐标不是整数格", code: "INVALID" };
    }
    if (!this.world.inBounds(x, y, z)) {
      return { ok: false, reason: "超出世界范围", code: "OUT_OF_BOUNDS" };
    }
    const current = this.world.get(x, y, z);
    // 目标锁定校验：该格已被改成别的东西（甚至已被拆空）-> 拒绝
    if (expectedBlockId !== null && current !== expectedBlockId) {
      // 该格已被清空 = 「同一个目标已经拆过一次」：明确标记，防止重复掉落
      const alreadyRemoved = current === 0;
      return {
        ok: false,
        reason: alreadyRemoved ? "目标已被拆除（不可重复提交）" : "目标已被修改",
        code: "TARGET_MODIFIED",
        alreadyRemoved
      };
    }
    if (current === 0) return { ok: false, reason: "该格没有方块", code: "EMPTY" };
    if (isLiquid(current)) return { ok: false, reason: "水域不可拆除", code: "LIQUID" };
    if (isIndestructibleBlock(current)) {
      return { ok: false, reason: "基岩无法破坏", code: "INDESTRUCTIBLE" };
    }
    return { ok: true };
  }

  /**
   * 旋转方块朝向（当前方块均为立方体，旋转只更新朝向元数据，
   * 不改变几何；命令携带 rot 供未来非立方体扩展）。
   */
  rotateBlock({ cell, opId = null, rot = null } = {}) {
    const prepared = this.prepareRotate({ cell, opId, rot });
    if (!prepared.ok) return prepared;
    this.rot = prepared.rot;
    return this._applyLocal(prepared.command);
  }

  /**
   * 20.4A：**只准备、不落地**一条旋转命令。
   * 旋转不改几何（当前方块均为立方体），只更新朝向元数据。
   */
  prepareRotate({ cell, opId = null, rot = null } = {}) {
    if (!cell) return { ok: false, reason: "无效目标格", code: "INVALID" };
    const current = this.world.get(cell.x, cell.y, cell.z);
    if (current === 0) return { ok: false, reason: "该格没有方块", code: "EMPTY" };
    const nextRot = rot === null ? ((this.rot + 1) % 4) : ((rot % 4) + 4) % 4;
    const command = createBuildCommand({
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
    return { ok: true, command, cell: { ...cell }, rot: nextRot };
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
   *          每帧 → tracker.tick(dt)；完成后回调里调用
   *          session.removeLocked({cell, expectedBlockId})（长按期间已持续校验，
   *          落地时不必再复算距离/视线）。
   *
   * hooks 会原样透传给 DemolitionTracker 构造器，可传：
   *   - onComplete(cell, blockId) / onCancel(reason, cell) / onProgress(progress, cell)
   *   - **validate(target)** → 返回 null 继续，返回理由字符串则取消拆除
   *     （引擎侧可在这里校验「目标是否还在」「视线是否仍成立」，
   *      理由字符串取 DEMOLISH_REASONS：target-modified / lost-sight / mode-blocked 等）
   *   - lockTarget（默认 true）：长按期间目标锁定，不因射线重算而改变
   * @param {object} [hooks] {onComplete, onCancel, onProgress, validate, lockTarget}
   */
  createDemolitionTracker(hooks = {}) {
    // 默认校验器（长按期间持续校验目标）：
    //   ① 目标格内容变了 / 没了 -> target-modified
    //      （被换成另一种**可拆**方块、或直接被清空，都属于「目标被改」）
    //   ② 目标变成了不可破坏方块（基岩）-> target-modified
    //   ③ 目标不再满足视线（被新方块挡住）-> lost-sight
    // 距离由 DemolitionTracker 自己判定（out-of-range）。
    // hooks.validate 若存在则覆盖本默认实现。
    const defaultValidate = (locked) => {
      if (!locked || !locked.cell) return DEMOLISH_REASONS.INVALID_TARGET;
      const current = this.world.get(locked.cell.x, locked.cell.y, locked.cell.z);
      // 目标格被清空 / 被换成别的方块 -> 目标被修改
      if (current !== locked.blockId) return DEMOLISH_REASONS.TARGET_MODIFIED;
      // 目标变成不可破坏方块（基岩）-> 同样视为目标被修改（不可拆）
      if (isIndestructibleBlock(current)) return DEMOLISH_REASONS.TARGET_MODIFIED;
      if (!this.actorOrigin) return null;
      if (!TUNING.range.requireLineOfSightForRemove) return null;
      const occluded = isOccluded(this.world, this.actorOrigin, locked.cell, {
        maxDistance: TUNING.range.remove
      });
      return occluded ? DEMOLISH_REASONS.LOST_SIGHT : null;
    };
    return new DemolitionTracker({
      getRevision: () => this.revision,
      getActorPosition: () => this.actorOrigin,
      maxDistance: TUNING.range.remove,
      verticalWeight: TUNING.range.verticalWeight,
      validate: defaultValidate,
      ...hooks
    });
  }

  /**
   * 协议校验上下文（服务端与本地同口径）。
   * 未设置本地玩家位置时不传 actorPosition → 跳过距离/遮挡判定。
   *
   * @param {string} type 命令类型
   * @param {object} [options]
   * @param {boolean} [options.skipReach] true = 不做距离/遮挡判定
   *   （长按拆除落地时用：长按开始时已校验过一次，期间由 DemolitionTracker
   *    持续校验，落地时复算会把「刚要拆的目标」误判成被遮挡）
   */
  _protocolCtx(type, options = {}) {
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
    if (this.actorOrigin && !options.skipReach) ctx.actorPosition = { ...this.actorOrigin };
    return ctx;
  }

  /**
   * 应用一条本地命令（校验 -> 幂等 -> 落地 -> 记账）。
   * @param {object} draft 命令
   * @param {object} [options] {skipReach} 透传给 _protocolCtx（跳过距离/遮挡复算）
   */
  _applyLocal(draft, options = {}) {
    const hash = commandHash(draft);
    const verdict = this.ledger.check(draft.opId, hash);
    if (verdict === "duplicate") {
      return { ok: false, reason: "重复命令已忽略", code: "DUPLICATE", duplicate: true };
    }
    if (verdict === "conflict") {
      return { ok: false, reason: "opId 冲突（载荷不一致）", code: "OP_CONFLICT" };
    }
    const validation = validateBuildCommand(draft, this._protocolCtx(draft.type, options));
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
   *
   * 20.4A：新增 `skipReach` 选项 —— 服务端已经做过距离 / 视线校验，
   * 落地时不再复算（否则长按拆除完成后会因本地视线差异而落地失败）。
   *
   * @param {object} raw 远端命令（内部命令或可解析的原始结构）
   * @param {object} [options] {skipReach}
   */
  applyRemote(raw, options = {}) {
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
    const validation = validateBuildCommand(cmd, this._protocolCtx(cmd.type, options));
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

  // ------------------------------------------------------------
  // 乐观建造（服务端权威模式）：先本地落地，异步对账。
  //
  // 语义（专项测试锁定）：
  //   · applyOptimistic：校验 → 落地 → 登记待确认。**不进撤销栈**、
  //     不触发 onCommand 的 local 出口（提交由协调器负责，避免双发）；
  //     onChange 带 optimistic:true，渲染层照常增量重建。
  //   · confirmOptimistic：服务端确认后只做账本对账（**不重复落地**），
  //     此时才进撤销栈、计 stats。未知/已回滚 opId → 明确失败。
  //   · rollbackOptimistic：服务端拒绝后**条件逆操作**逐格恢复——
  //     只恢复「当前值仍等于乐观写入值」的格子；已被对方增量改过
  //     的格子保留对方真值（skipped 报告），绝不覆盖服务端真值。
  //     拆除回滚按 affected 级联清单整串恢复（仍为空的格子）。
  //   · 撤销栈：待确认操作不在栈内，undo() 只撤销已确认操作，
  //     撤销待确认操作 = 无此入口（等确认后才可撤销），不崩。
  //   · 游客/本地模式不走本路径（place/remove 行为不变）。
  // ------------------------------------------------------------

  /** 待确认乐观操作数。 */
  get optimisticCount() { return this._optimistic.size; }

  /** 某操作是否处于乐观待确认。 */
  isOptimisticPending(opId) { return this._optimistic.has(opId); }

  /** 待确认乐观操作快照（按落地顺序）。 */
  pendingOptimistic() {
    return [...this._optimistic.values()]
      .sort((a, b) => a.seq - b.seq)
      .map((e) => ({ opId: e.opId, command: e.command, action: e.action }));
  }

  /**
   * 乐观落地一条已准备好的命令（preparePlace/prepareRemove 产物）。
   * @param {object} draft 命令
   * @param {object} [options] {skipReach} 透传协议校验（拆除完成时用）
   */
  applyOptimistic(draft, options = {}) {
    if (!draft || !draft.opId) {
      return { ok: false, reason: "乐观命令缺少 opId", code: "INVALID" };
    }
    if (this._optimistic.has(draft.opId)) {
      return { ok: false, reason: "该操作已在待确认中", code: "DUPLICATE", duplicate: true };
    }
    const hash = commandHash(draft);
    const verdict = this.ledger.check(draft.opId, hash);
    if (verdict === "duplicate") {
      return { ok: false, reason: "重复命令已忽略", code: "DUPLICATE", duplicate: true };
    }
    if (verdict === "conflict") {
      return { ok: false, reason: "opId 冲突（载荷不一致）", code: "OP_CONFLICT" };
    }
    const validation = validateBuildCommand(draft, this._protocolCtx(draft.type, options));
    if (!validation.ok) return validation;
    const action = this._resolveAction(draft);
    if (!action) return { ok: false, reason: "命令无法落地", code: "NOT_APPLICABLE" };
    // 落地前逐格快照（回滚恢复目标；place 的 prev 可能是空气/水体）
    const prevCells = action.cells.map((c) => ({
      x: c.x, y: c.y, z: c.z, id: this.world.get(c.x, c.y, c.z)
    }));
    const chunks = this._writeAction(action);
    this.revision += 1;
    this.ledger.record(draft.opId, hash);
    const command = createBuildCommand({ ...draft, worldVersion: this.revision });
    this._optimistic.set(draft.opId, {
      opId: draft.opId, command, action, prevCells, seq: this._optimisticSeq += 1
    });
    if (this.onChange) {
      this.onChange({ cells: action.cells, chunks, command, action, optimistic: true });
    }
    return { ok: true, command, cells: action.cells, chunks, revision: this.revision, optimistic: true };
  }

  /**
   * 服务端确认一条乐观操作：只对账，不重复落地。
   * 确认后进撤销栈（与游客 place 语义一致；正式世界引擎层仍禁用撤销入口）。
   */
  confirmOptimistic(opId) {
    const entry = this._optimistic.get(opId);
    if (!entry) {
      return { ok: false, reason: "没有待确认的该操作（可能已回滚）", code: "NOT_PENDING" };
    }
    this._optimistic.delete(opId);
    const { command, action } = entry;
    this.log.push(command);
    if (this.log.length > 512) this.log.shift();
    this.stats.commands += 1;
    if (command.type === BUILD_CMD.PLACE) this.stats.placed += 1;
    else if (command.type === BUILD_CMD.REMOVE) this.stats.removed += action.cells.length;
    else if (command.type === BUILD_CMD.ROTATE) this.stats.rotated += 1;
    this.undoStack.push(action);
    if (this.undoStack.length > 200) this.undoStack.shift();
    this.redoStack.length = 0;
    if (this.onCommand) this.onCommand(command, { source: "optimistic-confirmed" });
    return { ok: true, command, cells: action.cells, revision: this.revision };
  }

  /**
   * 服务端拒绝一条乐观操作：条件逆操作逐格恢复。
   * @returns {{ok:boolean, restored:Array, skipped:Array, chunks:Array}}
   *   restored = 已恢复的格子；skipped = 当前值已被改动、保留现状的格子
   *   （对方真值优先，调用方须向玩家明示）。
   */
  rollbackOptimistic(opId) {
    const entry = this._optimistic.get(opId);
    if (!entry) {
      return { ok: false, reason: "没有待确认的该操作", code: "NOT_PENDING", restored: [], skipped: [], chunks: [] };
    }
    this._optimistic.delete(opId);
    // 本地落地已撤销 → 账本忘记该 opId（仅未提交过的后续操作会复用
    // opId rebase 重新落地；被服务端拒绝的 opId 本身不得再提交）。
    this.ledger.forget(opId);
    const { action, prevCells, command } = entry;
    const restored = [];
    const skipped = [];
    const chunks = new Set();
    action.cells.forEach((cell, i) => {
      const prev = prevCells[i];
      const optimisticValue = action.kind === "remove" ? 0 : cell.id;
      const current = this.world.get(cell.x, cell.y, cell.z);
      if (current === prev.id) {
        skipped.push({ x: cell.x, y: cell.y, z: cell.z, id: current, why: "already" });
        return;
      }
      if (current !== optimisticValue) {
        // 已被对方增量/后续操作改过 → 保留现状（服务端真值优先）
        skipped.push({ x: cell.x, y: cell.y, z: cell.z, id: current, why: "modified" });
        return;
      }
      const touched = this.world.set(cell.x, cell.y, cell.z, prev.id, true);
      for (const key of touched || []) chunks.add(key);
      restored.push({ x: cell.x, y: cell.y, z: cell.z, id: prev.id });
    });
    if (restored.length) this.revision += 1;
    const inverse = invertAction(action);
    if (this.onChange) {
      this.onChange({
        cells: restored, chunks: [...chunks], command, action: inverse,
        optimistic: true, rollback: true, skipped
      });
    }
    if (this.onCommand) this.onCommand(command, { source: "optimistic-rollback" });
    return { ok: true, restored, skipped, chunks: [...chunks], revision: this.revision };
  }

  /**
   * 撤销上一次建造操作。
   * 乐观待确认操作不在撤销栈内（确认后才入栈）：undo 只作用于
   * 已确认操作，待确认期间调用不会误撤乐观落地，也不会崩。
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
