// ============================================================
// ORBIT 3.0 · character/clipmap —— 动画状态契约与片段映射
// 纯逻辑（不依赖 three），供 AnimationController 与 Node
// 测试共用。状态契约十个：移动类 idle/walk/run/jump/fall、
// 一次性 land/wave/happy/interact、保持类 sit。映射以 GLB
// 实际片段名为准；无片段的状态即 missing（待补清单），
// 禁止以程序化位移冒充缺失的骨骼动画。
// ============================================================

export const ANIM_STATES = Object.freeze([
  "idle", "walk", "run", "jump", "fall",
  "land", "sit", "wave", "happy", "interact"
]);
export const LOCO_STATES = Object.freeze(["idle", "walk", "run", "jump", "fall"]);
export const ONESHOT_STATES = Object.freeze(["land", "wave", "happy", "interact"]);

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
