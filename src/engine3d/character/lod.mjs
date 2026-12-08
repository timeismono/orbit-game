// ============================================================
// ORBIT 3.0 · character/lod —— 角色 LOD 细节等级选择（20.2C）
// 纯逻辑（不依赖 three），供 Engine 的 LOD 管理器与 Node 测试
// 共用。三档语义：0 近景精细 / 1 正常游戏距离 / 2 远景简化。
// 选择依据：相机到角色的距离 + 画质档（低画质把切换阈值整体
// 收缩，更早切到低模，即「低画质自动降低 LOD」；高画质放宽）。
// 防闪烁由调用方负责（候选等级需稳定一段时间才真正切换，
// 且切换时经 AnimationController 状态转移保持动作连续），
// 本模块只做无状态的等级判定。
// ============================================================

/** 画质档对 LOD 距离阈值的缩放（低画质更早降级）。 */
export const LOD_QUALITY_FACTOR = Object.freeze({
  low: 0.55,
  medium: 1,
  high: 1.25
});

/**
 * 按距离与画质选 LOD 等级。
 * @param {number} distance 相机到角色的距离（世界单位）
 * @param {[number, number]} distances 注册表 lod.distances
 *        [LOD0→1 阈值, LOD1→2 阈值]
 * @param {string} quality low|medium|high
 * @returns {0|1|2}
 */
export function lodLevelFor(distance, distances, quality = "medium") {
  if (!Array.isArray(distances) || distances.length < 2) return 0;
  const k = LOD_QUALITY_FACTOR[quality] ?? 1;
  if (distance < distances[0] * k) return 0;
  if (distance < distances[1] * k) return 1;
  return 2;
}

/** 注册表 def 是否启用了文件型 LOD（三档文件齐全）。 */
export function lodFilesOf(def) {
  if (!def || !def.lod || !def.lod.enabled) return null;
  const files = def.lod.files;
  if (!Array.isArray(files) || files.length !== 3) return null;
  return files;
}
