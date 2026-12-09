// ============================================================
// ORBIT 3.0 · engine3d/client/modes —— 操作状态机的客户端再导出
// ------------------------------------------------------------
// 20.3B：状态机实现迁到 engine/modes.mjs（引擎层持有状态机，
// 不能让 engine 反向依赖 client/）。此文件保留原 import 路径
// 兼容性，内容全部来自 engine/modes.mjs。
// ============================================================
export {
  OperationModes,
  OPERATION_MODE,
  OPERATION_MODES,
  default
} from "../engine/modes.mjs";
