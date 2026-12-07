// ============================================================
// ORBIT 3.0 · character/pet —— 猫咪伙伴（本地行为，20.2B）
// 两层结构：
// - PetBrain：纯逻辑行为状态机（rest 休息 / wander 闲逛 /
//   follow 跟随 / approach 互动接近 / stay 附近停留），只做
//   决策，不依赖 three/物理，可独立单元测试。随机源可注入
//   （测试用确定性 rng，运行时用种子 rng）。
// - PetController：把大脑决策落到 CharacterController（独立
//   碰撞尺寸、较低速度、无跳跃）+ Navigation 寻路避障。
// 边界（如实）：仅本地行为，不做联网同步；猫咪模型无骨骼
// 动画，移动为整体平移 + 平滑转向，不伪造骨骼动作；互动
// 反馈 = 主动接近 + 面向主人 + 引擎侧名牌气泡/toast。
// ============================================================
import { isWalkable } from "../navigation/index.mjs";

export const PET_STATES = Object.freeze(["rest", "wander", "follow", "approach", "stay"]);

export class PetBrain {
  constructor({ rng = Math.random } = {}) {
    this.rng = rng;
    this.state = "rest";
    this.timer = 2 + rng() * 2;
  }

  /** 玩家点击猫咪：进入 approach（主动接近主人）。 */
  interact() {
    this.state = "approach";
    this.timer = 8;
    return this.state;
  }

  /**
   * @param {number} dt
   * @param {{dist: number, ownerMoving: boolean, arrived: boolean}} env
   * @returns {string} 当前状态
   */
  update(dt, env) {
    this.timer -= dt;
    const r = this.rng;
    switch (this.state) {
      case "rest":
        if (env.dist > 4.2) this._to("follow");
        else if (this.timer <= 0) this._to(r() < 0.6 ? "wander" : "rest", 2 + r() * 3);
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
  constructor({ world, character, rng }) {
    this.world = world;
    this.character = character;
    this.brain = new PetBrain({ rng: rng || seededRng(20261208) });
    this._repath = 0;
    this._hasTarget = false;
  }

  get state() { return this.brain.state; }

  interact() {
    this.brain.interact();
    this._repath = 0;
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
    const arrived = !c.followingPath && this._hasTarget;
    const state = this.brain.update(dt, {
      dist,
      ownerMoving: owner.speed2d > 0.3,
      arrived
    });
    this._repath -= dt;

    if (state === "follow" || state === "approach") {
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
