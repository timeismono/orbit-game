// ============================================================
// ORBIT 3.0 · engine3d/building/optimistic —— 乐观建造协调器
// 职责（纯逻辑，不 import three / 网络，可在 Node 单测）：
//   - 乐观操作已由 BuildSession.applyOptimistic 本地落地后，
//     本协调器负责「异步提交 + 确认/拒绝对账」的排队语义。
//   - **同格串行、异格并行**：同一目标格的操作按入队顺序逐个
//     提交（本地落地不等待，连点叠放/连拆即时上屏）；不同格
//     互不阻塞，快速连放多块不串行等待。
//   - **expectedTargetVersion 预测链**：入队时预测值 =
//     服务端已确认版本 + 同格排在前面的待确认操作数；真正
//     提交（轮到队首）时以当刻已确认版本为准填值——前面全部
//     确认时两者相等；前面有被拒时预测被修正，不会拿着过期
//     预测去撞服务端 CAS。
//   - **拒绝处理**：被拒操作与其后同格待确认操作一并交给
//     onReject 回调（引擎负责 session 逆序回滚 + 尝试 rebase
//     重新落地仍成立的后续操作）；回调返回的 rebase 操作按
//     原顺序重新排队提交（预测值重算），未返回的后续操作
//     明确失效（outcome.cascaded=true），绝不静默悬空。
// 服务端仍是最终裁决者：本模块不做任何规则判定。
// ============================================================

export class OptimisticCoordinator {
  /**
   * @param {object} opts
   * @param {(cellKey:string)=>number} opts.confirmedVersion
   *   某格服务端已确认的目标版本（provider.confirmedTargetVersion）。
   * @param {(op:object)=>Promise<object>} opts.submit
   *   真正提交一条操作（op.expectedTargetVersion 已由协调器填好）。
   *   返回 {ok:boolean, code?:string, message?:string}；抛错视为拒绝。
   * @param {(op:object, res:object)=>void} [opts.onConfirm]
   *   服务端确认后的对账回调（session.confirmOptimistic 等）。
   * @param {(op:object, res:object, laterOps:object[])=>({rebase?:object[]}|null)} [opts.onReject]
   *   服务端拒绝后的回滚回调。laterOps = 同格排在其后、尚未提交的
   *   待确认操作（本地已乐观落地）。回调须回滚 op 与 laterOps
   *   （逆序），并可把 rebase 后仍成立、已重新本地落地的操作
   *   以 {rebase:[...]} 返回重新排队；未返回者失效。
   */
  constructor({ confirmedVersion, submit, onConfirm = null, onReject = null } = {}) {
    if (typeof confirmedVersion !== "function") throw new Error("confirmedVersion 必须是函数");
    if (typeof submit !== "function") throw new Error("submit 必须是函数");
    this._confirmedVersion = confirmedVersion;
    this._submit = submit;
    this._onConfirm = onConfirm;
    this._onReject = onReject;
    /** cellKey -> {items: op[], running: boolean} */
    this._queues = new Map();
    /** operationId -> op（待确认索引） */
    this._pending = new Map();
    this.stats = { enqueued: 0, confirmed: 0, rejected: 0, cascaded: 0, rebased: 0 };
  }

  /** 待确认操作总数。 */
  get pendingCount() { return this._pending.size; }

  /** 某操作是否仍待确认。 */
  isPending(operationId) { return this._pending.has(operationId); }

  /** 某格待确认操作数（含正在提交的队首）。 */
  pendingForCell(cellKey) {
    const q = this._queues.get(cellKey);
    return q ? q.items.length : 0;
  }

  /** 某格下一条新操作的预测版本（已确认 + 待确认数）。 */
  predictedVersionFor(cellKey) {
    return this._confirmedVersion(cellKey) + this.pendingForCell(cellKey);
  }

  /**
   * 入队一条已本地乐观落地的操作。
   * @param {object} op 至少含 {operationId, cellKey}；其余字段透传给回调。
   * @returns {Promise<{ok:boolean, op:object, res?:object, cascaded?:boolean}>}
   *   最终结局：确认 ok=true；被拒/级联失效 ok=false（不 reject，调用方不必 catch）。
   */
  enqueue(op) {
    if (!op || !op.operationId || !op.cellKey) {
      return Promise.resolve({
        ok: false, op,
        res: { ok: false, code: "INVALID_COMMAND", message: "乐观操作缺少 operationId/cellKey" }
      });
    }
    let q = this._queues.get(op.cellKey);
    if (!q) {
      q = { items: [], running: false };
      this._queues.set(op.cellKey, q);
    }
    // 预测链：已确认版本 + 排在前面的待确认数（队首正在提交的也算在内，
    // 因为它确认后已确认版本会 +1）。
    op.predictedVersion = this._confirmedVersion(op.cellKey) + q.items.length;
    op.expectedTargetVersion = null;
    q.items.push(op);
    this._pending.set(op.operationId, op);
    this.stats.enqueued += 1;
    const outcome = new Promise((resolve) => { op._resolveOutcome = resolve; });
    this._pump(op.cellKey);
    return outcome;
  }

  /** 推进某格队列：队首空闲时提交队首。 */
  _pump(cellKey) {
    const q = this._queues.get(cellKey);
    if (!q || q.running || q.items.length === 0) return;
    q.running = true;
    const op = q.items[0];
    // 提交时刻以已确认版本为准：预测链在此兑现（或被修正）。
    op.expectedTargetVersion = this._confirmedVersion(cellKey);
    let submitted;
    try {
      submitted = Promise.resolve(this._submit(op));
    } catch (err) {
      submitted = Promise.resolve({
        ok: false, code: "SERVER",
        message: `提交失败：${(err && err.message) || err}`
      });
    }
    submitted.then(
      (res) => this._settle(cellKey, op, res || { ok: false, code: "SERVER", message: "服务端无响应" }),
      (err) => this._settle(cellKey, op, {
        ok: false, code: "SERVER",
        message: `提交失败：${(err && err.message) || err}`
      })
    );
  }

  _settle(cellKey, op, res) {
    const q = this._queues.get(cellKey);
    if (!q) return;
    // 队首必须是 op（同格串行保证）；防御性按 id 移除。
    const idx = q.items.indexOf(op);
    if (idx >= 0) q.items.splice(idx, 1);
    this._pending.delete(op.operationId);
    q.running = false;

    if (res && res.ok) {
      this.stats.confirmed += 1;
      if (this._onConfirm) {
        try { this._onConfirm(op, res); } catch { /* 对账回调异常不堵队列 */ }
      }
      op._resolveOutcome({ ok: true, op, res });
    } else {
      this.stats.rejected += 1;
      const laterOps = q.items.slice();
      let rebase = [];
      if (this._onReject) {
        try {
          const out = this._onReject(op, res, laterOps);
          if (out && Array.isArray(out.rebase)) rebase = out.rebase;
        } catch { rebase = []; }
      }
      // 只接受 laterOps 的子集且保持原顺序；其余明确失效。
      const rebaseSet = new Set(rebase);
      const kept = laterOps.filter((o) => rebaseSet.has(o));
      const dropped = laterOps.filter((o) => !rebaseSet.has(o));
      q.items = kept;
      // 预测修正：rebase 操作按新的已确认版本 + 新位置重算预测。
      kept.forEach((o, i) => {
        o.predictedVersion = this._confirmedVersion(cellKey) + i;
        o.expectedTargetVersion = null;
        o.rebased = (o.rebased || 0) + 1;
      });
      this.stats.rebased += kept.length;
      for (const o of dropped) {
        this._pending.delete(o.operationId);
        this.stats.cascaded += 1;
        o._resolveOutcome({
          ok: false, op: o, cascaded: true,
          res: { ok: false, code: (res && res.code) || "SERVER", message: "前置操作被服务端拒绝，本次操作已一并撤销" }
        });
      }
      op._resolveOutcome({ ok: false, op, res });
    }
    if (q.items.length === 0) this._queues.delete(cellKey);
    else this._pump(cellKey);
  }
}

/** 目标格键（与 provider 的 targetVersions 键口径一致）。 */
export function optimisticCellKey(cell) {
  return cell ? `${cell.x},${cell.y},${cell.z}` : "";
}
