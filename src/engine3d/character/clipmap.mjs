// ============================================================
// ORBIT 3.0 · character/clipmap —— 动画状态契约与片段映射
// 纯逻辑（不依赖 three），供 AnimationController 与 Node
// 测试共用。状态契约十个：移动类 idle/walk/run/jump/fall、
// 一次性 land/wave/happy/interact、保持类 sit。映射以 GLB
// 实际片段名为准；无片段的状态即 missing（待补清单），
// 禁止以程序化位移冒充缺失的骨骼动画。
//
// 20.3B（角色运动与跳跃）补充：
//   - 空中状态（jump/fall）优先级高于 locomotion，跳跃期间
//     不得被 idle/walk/run 抢占；
//   - 资产暂无 land 片段：落地改用「Jump 片段尾部 → locomotion」
//     的短过渡 + 程序化下沉回弹补偿（不换模型、不伪造骨骼
//     动画），落地过渡参数集中在本文件，避免魔法数散落。
//
//   过渡参数（timeScale 上下限、落地下沉比例）优先取自 TUNING
//   （motion.timeScaleMin/timeScaleMax/landSinkRatio/landSinkMinRatio），
//   TUNING 尚未提供时使用同义回退值（待 Lead 迁入 config/tuning.mjs）。
// ============================================================
import { TUNING } from "../config/tuning.mjs";

export const ANIM_STATES = Object.freeze([
  "idle", "walk", "run", "jump", "fall",
  "land", "sit", "wave", "happy", "interact"
]);
export const LOCO_STATES = Object.freeze(["idle", "walk", "run", "jump", "fall"]);
export const ONESHOT_STATES = Object.freeze(["land", "wave", "happy", "interact"]);
/** 空中状态：期间 locomotion（idle/walk/run）不得抢占。 */
export const AIR_STATES = Object.freeze(["jump", "fall"]);
/**
 * 落地过渡的片段回退顺序（资产缺 land 片段时）：
 * 优先复用 Jump 片段尾部（同一空中姿态），其次 Idle。
 */
export const LAND_FALLBACK_STATES = Object.freeze(["jump", "idle"]);
/** timeScale 钳制区间（与真实速度比）。 */
export const TIME_SCALE_MIN = TUNING.motion.timeScaleMin ?? 0.55;
export const TIME_SCALE_MAX = TUNING.motion.timeScaleMax ?? 1.7;
/** 落地程序化下沉深度 / 角色身高。 */
export const LAND_SINK_RATIO = TUNING.motion.landSinkRatio ?? 0.06;
/** 落地程序化下沉的最小时长占比（轻落地也要有反馈）。 */
export const LAND_SINK_MIN_RATIO = TUNING.motion.landSinkMinRatio ?? 0.25;

/** 片段名 -> 状态的匹配规则（不区分大小写、包含匹配）。 */
export const CLIP_PATTERNS = Object.freeze([
  ["idle", /idle|stand|wait/i],
  ["walk", /walk/i],
  ["run", /run|sprint/i],
  ["jump", /jump/i],
  ["fall", /fall|air|drop/i],
  ["land", /land/i],
  ["sit", /sit|seat/i],
  ["wave", /wave|hello|greet/i],
  ["happy", /happy|joy|cheer/i],
  ["interact", /interact|pet|touch|play/i]
]);

/**
 * 把 GLB 实际片段映射到状态契约。
 * @param {{name: string}[]} clips
 * @returns {{byState: Map<string, object>, missing: string[]}}
 */
export function mapClipsToStates(clips = []) {
  const byState = new Map();
  for (const [state, pattern] of CLIP_PATTERNS) {
    const clip = clips.find((c) => pattern.test(c.name));
    if (clip) byState.set(state, clip);
  }
  const missing = ANIM_STATES.filter((s) => !byState.has(s));
  return { byState, missing };
}

/**
 * 挑选落地过渡的回退片段状态（资产缺 land 片段时）。
 * @param {string[]} available 实际可用的片段状态名
 * @returns {string|null}
 */
export function pickLandFallback(available = []) {
  return LAND_FALLBACK_STATES.find((s) => available.includes(s)) || null;
}

/**
 * 落地程序化下沉深度（格）。
 * 下沉深度随落地冲击速度增大，最深不超过角色身高的
 * LAND_SINK_RATIO（轻微下沉，不改变碰撞体）。
 * @param {object} o
 * @param {number} [o.impact=0] 落地垂直冲击速度（绝对值）
 * @param {number} [o.impactSpeed=3.2] 参考冲击速度（取自 TUNING.motion.landImpactSpeed）
 * @param {number} [o.bodyHeight=1.8] 角色身高
 * @returns {number}
 */
export function landSinkDepth({ impact = 0, impactSpeed = 3.2, bodyHeight = 1.8 } = {}) {
  const ratio = Math.min(1, Math.max(LAND_SINK_MIN_RATIO, Math.abs(impact) / Math.max(0.01, impactSpeed)));
  return ratio * LAND_SINK_RATIO * bodyHeight;
}
