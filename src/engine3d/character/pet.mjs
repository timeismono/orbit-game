// ============================================================
// ORBIT 3.0 · character/pet —— 猫咪伙伴（本地行为，20.2B；
// 20.2C 新增 gohome 回猫屋 / wait 指定地点等待）
// 两层结构：
// - PetBrain：纯逻辑行为状态机（rest 休息 / wander 闲逛 /
//   follow 跟随 / approach 互动接近 / stay 附近停留 /
//   gohome 回猫屋 / wait 在指定点等待），只做决策，不依赖
//   three/物理，可独立单元测试。随机源可注入（测试用确定性
//   rng，运行时用种子 rng）。
// - PetController：把大脑决策落到 CharacterController（独立
//   碰撞尺寸、较低速度、无跳跃）+ Navigation 寻路避障。
// 边界（如实）：仅本地行为，不做联网同步；20.2C 起猫咪有
// 程序化骨骼动画（Idle/Walk/Run），移动状态由动画状态机按
// 控制器速度真实驱动；互动反馈 = 主动接近 + 面向主人 +
// 引擎侧名牌气泡/toast。
//
// 20.4B（规格 §16）新增**共享宠物实体骨架**（文件后半段）：
// - 唯一 entityId：`pet:<worldId>:cat`（含所属 worldId，不同
//   情侣的猫绝不混）；服务端为行为权威（authority="server"）。
// - 共享模式下**客户端本地大脑停止决策**：只镜像服务端下发的
//   位置/朝向/行为状态/跟随目标/动画状态/猫屋位置。
// - 客户端本地无法覆写权威状态；跨世界/跨实体的状态包一律
//   拒收（wrong-world / wrong-entity）；迟到/重复的旧序号包
//   丢弃（stale-sequence）。
// - **如实标注**：本阶段只做「唯一实体 + 权威状态同步」骨架，
//   猫的 AI 决策（闲逛/跟随/回屋）仍在服务端一侧待实现，客户端
//   不得把两只各走各一的本地猫当成正式共享宠物展示。
// ============================================================
import { isWalkable } from "../navigation/index.mjs";

export const PET_STATES = Object.freeze([
  "rest", "wander", "follow", "approach", "stay", "gohome", "wait"
]);

export class PetBrain {
  constructor({ rng = Math.random } = {}) {
    this.rng = rng;
    this.state = "rest";
    this.timer = 2 + rng() * 2;
    /** 猫屋等待点（世界坐标 {x,z}），由控制器经 setHome 注入。 */
    this.homePoint = null;
    /** wait 状态的目标点（世界坐标 {x,z}）。 */
    this.waitPoint = null;
  }

  /** 玩家点击猫咪：进入 approach（主动接近主人）。 */
  interact() {
    this.state = "approach";
    this.timer = 8;
    return this.state;
  }

  /** 登记猫屋位置（有猫屋的场景才注入；无猫屋时 gohome 不可用）。 */
  setHome(point) {
    this.homePoint = point ? { x: point.x, z: point.z } : null;
    return this.homePoint;
  }

  /** 命令回猫屋：无猫屋登记时返回 false（不伪造行为）。 */
  goHome() {
    if (!this.homePoint) return false;
    this._to("gohome", 25);
    return true;
  }

  /** 命令到指定点等待 seconds 秒（到点后回落 rest/wander 循环）。 */
  waitAt(point, seconds = 8) {
    if (!point) return false;
    this.waitPoint = { x: point.x, z: point.z };
    this._to("wait", seconds);
    return true;
  }

  /**
   * @param {number} dt
   * @param {{dist: number, ownerMoving: boolean, arrived: boolean,
   *          homeDist?: number|null}} env homeDist 为到猫屋的距离
   *          （无猫屋时为 null/undefined，gohome 分支不触发）
   * @returns {string} 当前状态
   */
  update(dt, env) {
    this.timer -= dt;
    const r = this.rng;
    switch (this.state) {
      case "rest":
        if (env.dist > 4.2) this._to("follow");
        else if (this.timer <= 0) {
          // 有猫屋且离屋较远时，偶尔自己回屋休息（20.2C）
          if (this.homePoint && env.homeDist != null && env.homeDist > 3 && r() < 0.3) {
            this._to("gohome", 25);
          } else {
            this._to(r() < 0.6 ? "wander" : "rest", 2 + r() * 3);
          }
        }
        break;
      case "wander":
        if (env.dist > 5.2) this._to("follow");
        else if (env.arrived || this.timer <= 0) this._to("rest", 2.5 + r() * 3.5);
        break;
      case "follow":
        if (env.dist <= 1.7) this._to("stay", 2 + r() * 2);
        break;
      case "approach":
        if (env.dist <= 1.35) this._to("stay", 3 + r() * 2);
        else if (this.timer <= 0) this._to("stay", 2);
        break;
      case "stay":
        if (env.dist > 3.4) this._to("follow");
        else if (this.timer <= 0 && !env.ownerMoving) {
          this._to(r() < 0.5 ? "wander" : "rest", 2 + r() * 3);
        }
        break;
      case "gohome":
        // 已到猫屋：在屋里等待休息一阵；超时未达则放弃回普通循环
        if (env.homeDist != null && env.homeDist <= 0.9) {
          this.waitPoint = this.homePoint ? { ...this.homePoint } : null;
          this._to("wait", 6 + r() * 6);
        } else if (this.timer <= 0) this._to("rest", 2);
        break;
      case "wait":
        if (env.dist > 6.5) this._to("follow"); // 主人走远才离开等待点
        else if (this.timer <= 0) this._to("rest", 2 + r() * 3);
        break;
      default:
        this._to("rest", 2);
    }
    return this.state;
  }

  _to(state, timer) {
    this.state = state;
    if (timer !== undefined) this.timer = timer;
    return state;
  }

  /** 停留类状态需要面向主人。 */
  get wantsFaceOwner() { return this.state === "stay"; }
}

/** 确定性 rng（mulberry32）：引擎按世界种子注入，行为可复现。 */
export function seededRng(seed) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class PetController {
  /**
   * @param {object} options
   * @param {VoxelWorld} options.world
   * @param {CharacterController} options.character 已按猫咪碰撞体/速度配置
   * @param {() => number} [options.rng]
   * @param {boolean} [options.shared] 20.4B：true = 共享宠物镜像模式（本地不做行为决策）
   * @param {string} [options.sharedWorldId] 共享实体所属 worldId（服务端下发，客户端不得自选）
   * @param {string} [options.sharedPetId]
   * @param {string} [options.sharedEntityId]
   * @param {object} [options.petRegistry] 见 createSharedPetRegistry()：保证一个客户端内同一实体只有一个实例
   */
  constructor({
    world, character, rng, homePoint = null,
    shared = false, sharedWorldId = null, sharedPetId = "cat",
    sharedEntityId = null, petRegistry = null
  }) {
    this.world = world;
    this.character = character;
    this.brain = new PetBrain({ rng: rng || seededRng(20261208) });
    this._repath = 0;
    this._hasTarget = false;
    /** 猫屋等待点（世界坐标中心 {x,z}）；null = 本场景无猫屋。 */
    this.homePoint = homePoint ? { x: homePoint.x, z: homePoint.z } : null;
    if (this.homePoint) this.brain.setHome(this.homePoint);

    // 20.4B（§16）共享宠物骨架：默认关闭 ⇒ 20.2B 本地行为完全不变。
    this.shared = !!shared;
    this.petRegistry = petRegistry || null;
    this.sharedState = this.shared
      ? createSharedPetState({
        worldId: sharedWorldId,
        petId: sharedPetId,
        entityId: sharedEntityId,
        homePoint: this.homePoint
      })
      : null;
    /**
     * 角色：
     * - "local"    本地独立宠物（行为不共享，20.2B 语义）
     * - "mirror"   共享实体的唯一本地镜像（只回放服务端权威状态）
     * - "duplicate"同一共享实体的重复本地实例（不得展示为正式共享宠物）
     */
    this.sharedRole = this.shared ? "mirror" : "local";
    /** 镜像显示位置（客户端视觉插值，不产生权威写）。 */
    this._mirrorPos = null;
    if (this.shared && this.sharedState && this.petRegistry) {
      const claim = this.petRegistry.claim(this.sharedState.entityId, this);
      this.sharedRole = claim.ok ? "mirror" : "duplicate";
    }
  }

  get state() { return this.brain.state; }

  // ==========================================================
  // 20.4B（§16）共享宠物：实体绑定 / 权威状态同步 / 上行请求
  // ==========================================================

  /** 共享实体 id（本地宠物为 null）。 */
  get entityId() { return this.sharedState ? this.sharedState.entityId : null; }
  /** 是否共享宠物实例。 */
  get isSharedPet() { return this.shared; }
  /** 当前角色：local（本地独立）/ mirror（共享实体唯一镜像）/ duplicate（重复实例）。 */
  get role() { return this.sharedRole; }
  /** 服务端是否已下发该共享实体（未下发时客户端不得自行决策）。 */
  get sharedSpawned() { return !!(this.sharedState && this.sharedState.spawned); }
  /** 共享状态快照（调试面板 / 验收读取）。 */
  get sharedSnapshot() { return describeSharedPet(this); }

  /**
   * 绑定共享实体（服务端 session.accepted / world.snapshot 后）。
   * @returns {{ok:boolean, reason:string, entityId:string|null}}
   */
  bindSharedEntity({ worldId = null, entityId = null, petId = "cat" } = {}) {
    if (!this.shared) return { ok: false, reason: "not-shared", entityId: null };
    const wid = worldId || (this.sharedState && this.sharedState.worldId);
    if (!wid) return { ok: false, reason: "missing-world", entityId: null };
    const eid = entityId || petEntityId(wid, petId);
    if (this.sharedState && this.sharedState.worldId && this.sharedState.worldId !== wid) {
      return { ok: false, reason: "wrong-world", entityId: this.sharedState.entityId };
    }
    const parsed = parsePetEntityId(eid);
    if (!parsed || parsed.worldId !== wid) {
      return { ok: false, reason: "malformed-entity-id", entityId: eid };
    }
    this.sharedState = createSharedPetState({
      worldId: wid,
      petId: parsed.petId,
      entityId: eid,
      homePoint: this.homePoint
    });
    this._mirrorPos = null;
    if (this.petRegistry) {
      const claim = this.petRegistry.claim(eid, this);
      this.sharedRole = claim.ok ? "mirror" : "duplicate";
    }
    return { ok: true, reason: "bound", entityId: eid };
  }

  /**
   * 应用服务端下发的共享实体消息。
   * 接受 {type,payload} 信封或扁平对象；type ∈ entity.spawn /
   * entity.update / entity.remove。
   * @returns {{ok:boolean, reason:string, entityId:string|null}}
   */
  applyRemoteEntity(message, { source = "server" } = {}) {
    if (!this.shared) return { ok: false, reason: "not-shared", entityId: null };
    if (!message) return { ok: false, reason: "empty", entityId: this.entityId };
    const payload = message.payload && typeof message.payload === "object" ? message.payload : message;
    const rawType = message.type || message.messageType || message.kind || payload.type || "";
    const type = String(rawType).toLowerCase();
    if (type === "entity.remove" || type === "remove") {
      this.detachSharedEntity("entity.remove");
      return { ok: true, reason: "removed", entityId: this.entityId };
    }
    if (type === "entity.spawn" || type === "spawn") {
      const res = this.bindSharedEntity({
        worldId: payload.worldId || null,
        entityId: payload.entityId || null,
        petId: payload.petId || "cat"
      });
      if (!res.ok) return res;
      const applied = applySharedPetUpdate(this.sharedState, payload, { source });
      this.sharedState = applied.state;
      this._mirrorPos = null;
      return { ok: applied.applied, reason: applied.reason, entityId: this.entityId };
    }
    if (type === "entity.update" || type === "update") {
      if (!this.sharedState) {
        const res = this.bindSharedEntity({
          worldId: payload.worldId || null,
          entityId: payload.entityId || null,
          petId: payload.petId || "cat"
        });
        if (!res.ok) return res;
      }
      const applied = applySharedPetUpdate(this.sharedState, payload, { source });
      this.sharedState = applied.state;
      return { ok: applied.applied, reason: applied.reason, entityId: this.entityId };
    }
    return { ok: false, reason: "unknown-message-type", entityId: this.entityId };
  }

  /** 断开共享实体（服务端 entity.remove / 会话结束）：本地不再展示共享猫。 */
  detachSharedEntity(reason = "removed") {
    if (!this.shared) return { ok: false, reason: "not-shared", entityId: null };
    const eid = this.entityId;
    this.sharedState = createSharedPetState({
      worldId: this.sharedState ? this.sharedState.worldId : null,
      entityId: eid,
      homePoint: this.homePoint
    });
    this.sharedState.spawned = false;
    this._mirrorPos = null;
    if (this.petRegistry && eid) this.petRegistry.release(eid, this);
    return { ok: true, reason, entityId: eid };
  }

  /**
   * 生成上行请求（客户端 → 服务端）。**本地不改变正式行为**：
   * 跟随目标等正式决策由服务端裁决后通过 entity.update 下发。
   */
  sharedRequest(type, payload = {}) {
    if (!this.shared || !this.sharedState) return null;
    return {
      protocol: "orbit3-multiplayer/v1",
      type,
      entityId: this.sharedState.entityId,
      worldId: this.sharedState.worldId,
      payload: { ...payload }
    };
  }

  /** 请求服务端让猫跟随某玩家（只是请求，不本地生效）。 */
  requestFollow(targetId) {
    if (!targetId) return null;
    return this.sharedRequest("pet.follow.request", { targetId });
  }

  /**
   * 共享模式每帧：本地**不做任何行为决策**，只镜像服务端权威状态。
   * 服务端尚未下发实体时保持静止（不得自行闲逛冒充共享宠物）。
   */
  _updateShared(dt, owner) {
    const c = this.character;
    const st = this.sharedState;
    if (!st || !st.spawned) {
      if (c && c.followingPath) c.cancelPath();
      this.brain.state = "rest";
      if (c && c.update) c.update(dt);
      return { state: "pending", role: this.sharedRole, spawned: false };
    }
    const target = st.position;
    if (target) {
      if (!this._mirrorPos) this._mirrorPos = { x: target.x, y: target.y, z: target.z };
      const k = Math.min(1, Math.max(0, dt * SHARED_PET_LERP));
      this._mirrorPos.x += (target.x - this._mirrorPos.x) * k;
      this._mirrorPos.y += (target.y - this._mirrorPos.y) * k;
      this._mirrorPos.z += (target.z - this._mirrorPos.z) * k;
    }
    // 行为状态直接采用服务端值（本地大脑不决策）。
    if (st.behaviorState && PET_STATES.includes(st.behaviorState)) {
      this.brain.state = st.behaviorState;
    }
    if (c) {
      if (c.followingPath) c.cancelPath();
      if (this._mirrorPos) {
        c.body.position.x = this._mirrorPos.x;
        c.body.position.y = this._mirrorPos.y;
        c.body.position.z = this._mirrorPos.z;
        c.body.velocity.x = 0;
        c.body.velocity.y = 0;
        c.body.velocity.z = 0;
        c.body.onGround = true;
      }
      if (typeof st.facing === "number") c.facing = st.facing;
      if (c.update) c.update(dt);
      if (c.anim) {
        if (c.anim.setAirborne) c.anim.setAirborne(false, 0);
        const animState = st.animationState || "idle";
        if (c.anim.setState) c.anim.setState(animState, st.speed || 0);
      }
    }
    return { state: this.brain.state, role: this.sharedRole, spawned: true };
  }

  interact() {
    this.brain.interact();
    this._repath = 0;
  }

  /** 命令回猫屋（无猫屋返回 false）。 */
  goHome() {
    const ok = this.brain.goHome();
    if (ok) this._repath = 0;
    return ok;
  }

  /** 命令到指定点等待（世界坐标 {x,z}）。 */
  waitAt(point, seconds = 8) {
    const ok = this.brain.waitAt(point, seconds);
    if (ok) this._repath = 0;
    return ok;
  }

  _distTo(point) {
    if (!point) return null;
    const p = this.character.position;
    return Math.hypot(point.x - p.x, point.z - p.z);
  }

  /** 随机挑一个可达的闲逛目标列（世界坐标中心），失败返回 null。 */
  pickWanderPoint() {
    const p = this.character.position;
    const rng = this.brain.rng;
    for (let i = 0; i < 8; i += 1) {
      const ang = rng() * Math.PI * 2;
      const dist = 1.6 + rng() * 3.2;
      const cx = Math.floor(p.x + Math.cos(ang) * dist);
      const cz = Math.floor(p.z + Math.sin(ang) * dist);
      if (cx < 1 || cz < 1 || cx >= this.world.sizeX - 1 || cz >= this.world.sizeZ - 1) continue;
      if (!isWalkable(this.world, cx, cz)) continue;
      return { x: cx + 0.5, z: cz + 0.5 };
    }
    return null;
  }

  /**
   * 每帧驱动。owner 为主人 CharacterController。
   * 移动全部经 CharacterController 的寻路 + 物理（避障、
   * 台阶、水域规则与玩家同源），大脑只给目标。
   */
  update(dt, owner) {
    // 20.4B：共享宠物模式 → 只镜像权威状态，不跑本地大脑决策。
    if (this.shared) return this._updateShared(dt, owner);
    const c = this.character;
    const op = owner.position;
    const sp = c.position;
    const dist = Math.hypot(op.x - sp.x, op.z - sp.z);
    const homeDist = this._distTo(this.homePoint);
    const arrived = !c.followingPath && this._hasTarget;
    const state = this.brain.update(dt, {
      dist,
      ownerMoving: owner.speed2d > 0.3,
      arrived,
      homeDist
    });
    this._repath -= dt;

    if (state === "gohome" && this.homePoint) {
      // 回猫屋：寻路到猫屋等待点；大脑按 homeDist 判定到达
      c.pathRun = homeDist !== null && homeDist > 5.5;
      if (homeDist !== null && homeDist <= 0.9) {
        if (c.followingPath) c.cancelPath();
        this._hasTarget = false;
      } else if (this._repath <= 0) {
        const res = c.moveTo({ x: this.homePoint.x, z: this.homePoint.z });
        this._hasTarget = res.ok;
        this._repath = 0.6;
      }
    } else if (state === "wait") {
      // 在指定点等待：先走到等待点（容差 1.1），到位后原地停留
      c.pathRun = false;
      const wp = this.brain.waitPoint;
      const wd = this._distTo(wp);
      if (wp && wd !== null && wd > 1.1) {
        if (this._repath <= 0) {
          const res = c.moveTo({ x: wp.x, z: wp.z });
          this._hasTarget = res.ok;
          this._repath = 0.6;
        }
      } else {
        if (c.followingPath) c.cancelPath();
        this._hasTarget = false;
      }
    } else if (state === "follow" || state === "approach") {
      c.pathRun = dist > 5.5; // 落后太多时小跑追赶
      if (dist < 1.45) {
        if (c.followingPath) c.cancelPath();
        this._hasTarget = false;
      } else if (this._repath <= 0) {
        const res = c.moveTo({ x: op.x, z: op.z });
        this._hasTarget = res.ok;
        this._repath = 0.6;
      }
    } else if (state === "wander") {
      c.pathRun = false;
      if (!c.followingPath && this._repath <= 0) {
        const target = this.pickWanderPoint();
        if (target) {
          const res = c.moveTo(target);
          this._hasTarget = res.ok;
        } else {
          this._hasTarget = true; // 无处可去：视为已到达，回休息
        }
        this._repath = 0.6;
      }
    } else { // rest / stay
      c.pathRun = false;
      if (c.followingPath) c.cancelPath();
      this._hasTarget = false;
      if (state === "stay") c.facePoint(op.x, op.z, dt);
    }

    c.update(dt);
    return state;
  }

  dispose() {
    if (this.character) this.character.dispose();
  }
}

export function createPetController(options) { return new PetController(options); }

// ============================================================
// 20.4B（规格 §16）共享宠物实体骨架
// ------------------------------------------------------------
// 目标（诚实边界）：
// 1. 唯一实体：entityId = `pet:<worldId>:cat`，含所属 worldId，
//    不同情侣的猫绝不混；服务端按 worldId 派生房间，客户端
//    不得自选 worldId。
// 2. 权威状态同步：位置 / 朝向 / 行为状态 / 跟随目标 / 动画
//    状态 / 猫屋位置全部由服务端下发，客户端只镜像。
// 3. 唯一决策者：同一只猫的正式行为由服务端裁决；客户端
//    本地大脑在共享模式下停摆，不得两只各走各的本地猫被
//    当成正式共享宠物。
// 4. **如实标注**：本阶段猫的 AI 决策（闲逛/跟随/回猫屋）仍
//    未迁移到房间层 —— 状态字段已就绪，决策待 20.4C。
// ============================================================

/** 共享实体 kind（与 orbit3_entities.kind='member' 预留位对应）。 */
export const PET_ENTITY_KIND = "pet";
/** entityId 前缀。 */
export const PET_ENTITY_ID_PREFIX = "pet";
/** 行为权威方：服务端。客户端永不覆写。 */
export const SHARED_PET_AUTHORITY = "server";
/** 客户端视觉插值跟随系数（越大越跟手，越小越平滑）。 */
export const SHARED_PET_LERP = 12;
/** 默认宠物逻辑 id。 */
export const PET_DEFAULT_ID = "cat";
/** 如实标注：共享宠物行为尚未共享。 */
export const SHARED_PET_STATUS_NOTE =
  "共享宠物：唯一实体 + 权威状态同步骨架已就绪；猫的行为决策（AI）仍在服务端一侧待实现，客户端仅镜像服务端下发状态。";

/**
 * 共享猫唯一 entityId。
 * @param {string} worldId 服务端按登录会话 + 情侣关系派生的真实 worldId
 * @param {string} [petId]
 * @returns {string|null}
 */
export function petEntityId(worldId, petId = PET_DEFAULT_ID) {
  if (!worldId) return null;
  return `${PET_ENTITY_ID_PREFIX}:${worldId}:${petId || PET_DEFAULT_ID}`;
}

/**
 * 解析 entityId → {worldId, petId}；非法格式返回 null。
 * @param {string} entityId
 */
export function parsePetEntityId(entityId) {
  if (typeof entityId !== "string" || !entityId) return null;
  const head = `${PET_ENTITY_ID_PREFIX}:`;
  if (!entityId.startsWith(head)) return null;
  const rest = entityId.slice(head.length);
  const cut = rest.lastIndexOf(":");
  if (cut <= 0 || cut === rest.length - 1) return null;
  const worldId = rest.slice(0, cut);
  const petId = rest.slice(cut + 1);
  if (!worldId || !petId) return null;
  return { worldId, petId };
}

/**
 * 创建共享宠物状态（客户端侧的**只读镜像**）。
 * @param {object} options
 * @returns {object|null}
 */
export function createSharedPetState({
  worldId = null,
  petId = PET_DEFAULT_ID,
  entityId = null,
  position = null,
  facing = 0,
  behaviorState = "rest",
  followTargetId = null,
  animationState = "idle",
  homePoint = null,
  speed = 0,
  revision = 0,
  sequence = 0,
  authority = SHARED_PET_AUTHORITY,
  spawned = false
} = {}) {
  if (!worldId && !entityId) return null;
  const eid = entityId || petEntityId(worldId, petId);
  const parsed = parsePetEntityId(eid);
  const wid = worldId || (parsed ? parsed.worldId : null);
  if (!wid || !eid) return null;
  return {
    kind: PET_ENTITY_KIND,
    entityId: eid,
    worldId: wid,
    petId: parsed ? parsed.petId : petId,
    position: position
      ? { x: position.x, y: position.y, z: position.z }
      : null,
    facing: Number.isFinite(facing) ? facing : 0,
    behaviorState: PET_STATES.includes(behaviorState) ? behaviorState : "rest",
    followTargetId: followTargetId === undefined ? null : followTargetId,
    animationState: animationState || "idle",
    homePoint: homePoint ? { x: homePoint.x, z: homePoint.z } : null,
    speed: Number.isFinite(speed) ? speed : 0,
    revision: Number.isFinite(revision) ? revision : 0,
    sequence: Number.isFinite(sequence) ? sequence : 0,
    authority,
    spawned: !!spawned
  };
}

/** 是否是共享宠物状态对象。 */
export function isSharedPetState(state) {
  return !!(state && state.kind === PET_ENTITY_KIND && !!state.entityId);
}

/**
 * 应用服务端权威状态更新。
 * 拒收条件：非权威来源 / 跨世界 / 跨实体 / 迟到或重复序号。
 * @param {object} state
 * @param {object} payload
 * @param {{source?: string}} [options]
 * @returns {{state: object, applied: boolean, reason: string}}
 */
export function applySharedPetUpdate(state, payload, { source = SHARED_PET_AUTHORITY } = {}) {
  if (!isSharedPetState(state)) return { state, applied: false, reason: "no-state" };
  if (!payload || typeof payload !== "object") return { state, applied: false, reason: "empty" };
  const authority = payload.authority || source;
  if (authority !== SHARED_PET_AUTHORITY) {
    return { state, applied: false, reason: "not-authoritative" };
  }
  if (payload.worldId && payload.worldId !== state.worldId) {
    return { state, applied: false, reason: "wrong-world" };
  }
  if (payload.entityId && payload.entityId !== state.entityId) {
    return { state, applied: false, reason: "wrong-entity" };
  }
  const seq = payload.sequence;
  if (seq !== undefined && seq !== null) {
    if (!Number.isFinite(seq)) return { state, applied: false, reason: "bad-sequence" };
    if (state.spawned && seq <= state.sequence) {
      return { state, applied: false, reason: "stale-sequence" };
    }
  }
  const next = { ...state };
  if (payload.position && typeof payload.position === "object") {
    const p = payload.position;
    if (Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z)) {
      next.position = { x: p.x, y: p.y, z: p.z };
    }
  }
  if (Number.isFinite(payload.facing)) next.facing = payload.facing;
  if (payload.behaviorState) {
    next.behaviorState = PET_STATES.includes(payload.behaviorState)
      ? payload.behaviorState
      : state.behaviorState;
  }
  if (payload.followTargetId !== undefined) next.followTargetId = payload.followTargetId;
  if (payload.animationState) next.animationState = payload.animationState;
  if (payload.homePoint && typeof payload.homePoint === "object") {
    next.homePoint = { x: payload.homePoint.x, z: payload.homePoint.z };
  }
  if (Number.isFinite(payload.speed)) next.speed = payload.speed;
  if (Number.isFinite(payload.revision)) next.revision = payload.revision;
  if (seq !== undefined && seq !== null) next.sequence = seq;
  next.spawned = true;
  next.authority = SHARED_PET_AUTHORITY;
  return { state: next, applied: true, reason: "applied" };
}

/**
 * 断线重连后的整包快照（server.resync / world.snapshot）。
 * 快照整体覆盖（允许序号回退，因为是服务端全量真值）。
 */
export function applySharedPetSnapshot(state, snapshot) {
  if (!snapshot || typeof snapshot !== "object") {
    return { state, applied: false, reason: "empty" };
  }
  if (state && snapshot.worldId && snapshot.worldId !== state.worldId) {
    return { state, applied: false, reason: "wrong-world" };
  }
  const base = createSharedPetState({
    worldId: (snapshot.worldId || (state && state.worldId)) || null,
    petId: snapshot.petId || (state && state.petId) || PET_DEFAULT_ID,
    entityId: snapshot.entityId || (state && state.entityId) || null,
    homePoint: snapshot.homePoint || (state && state.homePoint) || null
  });
  if (!base) return { state, applied: false, reason: "no-state" };
  const merged = applySharedPetUpdate(base, snapshot, { source: SHARED_PET_AUTHORITY });
  if (!merged.applied) return { state, applied: false, reason: merged.reason };
  return { state: { ...merged.state, spawned: true }, applied: true, reason: "snapshot" };
}

/**
 * 共享实体载荷（entity.spawn / entity.update 的 payload 形态）。
 * @param {object} state
 */
export function sharedPetPayload(state) {
  if (!isSharedPetState(state)) return null;
  return {
    kind: PET_ENTITY_KIND,
    entityId: state.entityId,
    worldId: state.worldId,
    petId: state.petId,
    position: state.position ? { ...state.position } : null,
    facing: state.facing,
    behaviorState: state.behaviorState,
    followTargetId: state.followTargetId,
    animationState: state.animationState,
    homePoint: state.homePoint ? { ...state.homePoint } : null,
    speed: state.speed,
    revision: state.revision,
    sequence: state.sequence,
    authority: state.authority
  };
}

/**
 * 共享宠物状态摘要（调试面板 / 验收读取）。
 * @param {PetController|object} controller
 */
export function describeSharedPet(controller) {
  if (!controller) return null;
  const st = controller.sharedState || null;
  return {
    shared: !!controller.shared,
    role: controller.sharedRole || "local",
    entityId: st ? st.entityId : null,
    worldId: st ? st.worldId : null,
    petId: st ? st.petId : null,
    spawned: !!(st && st.spawned),
    authority: st ? st.authority : SHARED_PET_AUTHORITY,
    position: st && st.position ? { ...st.position } : null,
    facing: st ? st.facing : null,
    behaviorState: st ? st.behaviorState : null,
    followTargetId: st ? st.followTargetId : null,
    animationState: st ? st.animationState : null,
    homePoint: st && st.homePoint ? { ...st.homePoint } : null,
    sequence: st ? st.sequence : null,
    note: SHARED_PET_STATUS_NOTE
  };
}

/**
 * 客户端内共享宠物登记表：保证**同一实体在一个客户端里只有一个
 * 实例**（第二个只能当 duplicate，不得当成正式共享宠物展示）。
 */
export function createSharedPetRegistry() {
  const owners = new Map();
  return {
    /** @returns {{ok:boolean, reason:string}} */
    claim(entityId, controller) {
      if (!entityId) return { ok: false, reason: "missing-entity-id" };
      const existing = owners.get(entityId);
      if (existing && existing.controller !== controller) {
        return { ok: false, reason: "already-claimed" };
      }
      owners.set(entityId, { controller, claimedAt: Date.now() });
      return { ok: true, reason: "claimed" };
    },
    release(entityId, controller) {
      const existing = owners.get(entityId);
      if (!existing) return { ok: false, reason: "not-claimed" };
      if (existing.controller !== controller) return { ok: false, reason: "owner-mismatch" };
      owners.delete(entityId);
      return { ok: true, reason: "released" };
    },
    ownerOf(entityId) {
      const existing = owners.get(entityId);
      return existing ? existing.controller : null;
    },
    size() { return owners.size; },
    entities() { return [...owners.keys()]; },
    clear() { owners.clear(); }
  };
}

