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
   */
  constructor({ world, character, rng, homePoint = null }) {
    this.world = world;
    this.character = character;
    this.brain = new PetBrain({ rng: rng || seededRng(20261208) });
    this._repath = 0;
    this._hasTarget = false;
    /** 猫屋等待点（世界坐标中心 {x,z}）；null = 本场景无猫屋。 */
    this.homePoint = homePoint ? { x: homePoint.x, z: homePoint.z } : null;
    if (this.homePoint) this.brain.setHome(this.homePoint);
  }

  get state() { return this.brain.state; }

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
