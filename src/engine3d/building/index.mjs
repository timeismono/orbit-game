// ============================================================
// ORBIT 3.0 · engine3d/building —— 自由建造系统（第 20.3A 真实实现）
// 职责：体素放置 / 拆除 / 旋转的完整闭环 ——
//   规则层 rules.mjs   ：放置/拆除/级联/占位的纯逻辑判定
//   协议层 protocol.mjs：标准化建造命令（opId/类型/坐标/朝向/版本）
//   会话层 session.mjs ：revision 乐观锁 + 幂等账本 + 撤销重做 + 同步出口
//   预览层 preview.mjs ：半透明幽灵方块、绿/红提示、朝向指示、建造网格
//     （preview.mjs 依赖 three，故不在本聚合入口导出，避免 Node 侧
//       与 Worker 侧引入渲染依赖；请从 "./preview.mjs" 直接引入。）
// 依赖方向：voxel（唯一数据源）、navigation（建造后重算路径）。
// 20.4 双人联网预留：命令即同步单元，服务端复用 protocol 的
// 校验与幂等逻辑；客户端不决定归属、数量与余额（UNTRUSTED 纪律）。
// ============================================================

export const MODULE = Object.freeze({
  name: "building",
  stage: "20.3a-free-build",
  dependsOn: Object.freeze(["voxel", "physics", "navigation", "persistence"])
});

export {
  BUILD_PROTOCOL_VERSION, LEGACY_PROTOCOL_VERSIONS, SUPPORTED_PROTOCOL_VERSIONS,
  isSupportedProtocol,
  BUILD_CMD, BUILD_CMD_TYPES, FACE_NORMALS,
  normalizeFace, normalizeRot, nextOpId, createBuildCommand,
  serializeCommand, commandHash, parseCommand, CommandLedger,
  validateBuildCommand, conflictResponse
} from "./protocol.mjs";
export {
  FACE_DIRS, NEIGHBORS, SUPPORT_DIRS, ATTACH_DIRS, BUILD_MESSAGES,
  buildableBlockIds, isBuildableBlock, isIndestructibleBlock,
  registerIndestructible, unregisterIndestructible,
  targetCellFromHit, hasSupport, hasNeighborSupport,
  cellCenter, distanceToCell, withinReach, raycastIgnore, isOccluded,
  bedrockLayerThickness, nearestVisiblePoint, isPrototypeShape,
  canPlace, canRemove, cascadeRemoval,
  actorCells, actorOverlapsCell,
  // 拾取用途（20.3B-02）：拆除取样时水面永远不是命中面
  PICK_PURPOSE, hitLiquidForPurpose, pickPurposeForTool, pickRayOptions, pickCell
} from "./rules.mjs";
export {
  DEMOLISH_REASONS, DemolitionTracker, removalProgress,
  removalSecondsForBlock, isUnbreakableBlock
} from "./demolition.mjs";
export { BuildSession, BUILD_TOOL, BUILD_TOOL_VALUES, isBuildTool } from "./session.mjs";
