// ============================================================
// ORBIT 3.0 · engine3d/world/local-provider
// 职责：**游客试玩**模式的世界仓储 —— 存档只在本浏览器，
//       行为与 20.3B 的本地存档完全一致（回归不得破）。
//
// 语义要点：
//   - 非服务端权威：建造 / 拆除直接在本地会话落地，
//     不产生任何网络请求（游客绝不写正式世界表，契约 §2）。
//   - loadWorld() 返回与 LocalWorldStore.load() 同构的文档，
//     引擎 init() 的用法不变（world.applyEdits(doc)）。
//   - saveLocal(doc) 走 LocalWorldStore.save(doc)，
//     保留 expectedRevision 乐观锁语义。
//   - save-state 事件：saving → saved / error（契约 §16）。
// 依赖方向：world → persistence（不依赖 three）。
// ============================================================

import { createLocalStore } from "../persistence/index.mjs";
import { WorldRepository, WORLD_REPO_KIND, NET_STATE, SAVE_STATE, repoOk, repoFail } from "./world-repository.mjs";

export const MODULE = Object.freeze({
  name: "world-local-provider",
  stage: "20.4A",
  dependsOn: Object.freeze(["persistence"])
});

export class LocalWorldProvider extends WorldRepository {
  /**
   * @param {object} opts
   * @param {string} [opts.worldId] 本地世界 id（存档键 orbit3d:<worldId>）
   * @param {object} [opts.store] 注入的 LocalWorldStore（测试用）
   * @param {(evt:object)=>void} [opts.onState]
   */
  constructor({ worldId = "local-test-world", store = null, onState = null } = {}) {
    super({ worldId, kind: WORLD_REPO_KIND.LOCAL, onState });
    this.store = store || createLocalStore(worldId);
  }

  /** 游客模式：非服务端权威。 */
  isAuthoritative() { return false; }

  /**
   * 载入本地存档。
   * @returns {{ok:boolean, worldId:string, doc:object|null, seed:number|null, revision:number}}
   */
  async loadWorld() {
    const doc = this.store.load();
    // 重新广播一次 net-state：保证 HUD 一定收到「游客试玩」状态
    //（构造函数里已经把初始值设成 guest，_setNetState 会因值相同而跳过广播）。
    this._emitState("net", NET_STATE.GUEST, { worldId: this.worldId });
    if (!doc) {
      return repoOk({ worldId: this.worldId, doc: null, seed: null, revision: 0, worldType: "guest" });
    }
    return repoOk({
      worldId: doc.worldId || this.worldId,
      doc,
      seed: doc.seed ?? null,
      revision: doc.revision ?? 0,
      worldType: "guest"
    });
  }

  /**
   * 游客模式不提交服务端命令（引擎在非权威模式下不会调用）。
   * 显式报错而不是静默假成功（契约 §6）。
   */
  async submit() {
    return repoFail("OPERATION_NOT_IMPLEMENTED", "游客试玩模式不支持服务端命令提交");
  }

  /** 游客模式拆除是本地行为：直接回执成功。 */
  async startRemoval() {
    return repoOk({ removalId: null, local: true });
  }

  async completeRemoval() {
    return repoOk({ local: true });
  }

  async cancelRemoval() {
    return repoOk({ local: true });
  }

  /** 游客模式不需要上报位置。 */
  async reportPosition() {
    return repoOk({ local: true });
  }

  /**
   * 落盘到本地存档（行为与 20.3B 一致）。
   * @param {object} doc {seed, edits, expectedRevision?}
   */
  saveLocal(doc) {
    this._setSaveState(SAVE_STATE.SAVING, { worldId: this.worldId });
    let res;
    try {
      res = this.store.save(doc);
    } catch (err) {
      this._setSaveState(SAVE_STATE.ERROR, { message: "本地存档写入失败" });
      return repoFail("SERVER", "本地存档写入失败", { reason: String(err && err.message || err) });
    }
    if (!res || !res.ok) {
      this._setSaveState(SAVE_STATE.ERROR, { message: (res && res.reason) || "本地存档写入失败" });
      return repoFail("CONFLICT", (res && res.reason) || "本地存档写入失败", {
        revision: res ? res.revision : null
      });
    }
    this._setSaveState(SAVE_STATE.SAVED, { worldRevision: res.revision });
    return repoOk({ revision: res.revision });
  }

  /** 清空本地存档。 */
  clearLocal() {
    try { this.store.clear(); } catch { /* ignore */ }
    this._setSaveState(SAVE_STATE.IDLE, {});
    return repoOk();
  }
}

/** 便捷工厂。 */
export function createLocalWorldProvider(options = {}) {
  return new LocalWorldProvider(options);
}
