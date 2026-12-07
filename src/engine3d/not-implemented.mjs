// engine3d 内部共用工具（非业务模块）：骨架阶段的统一未实现标记。
// 第 20.0 阶段只建立接口边界；任何骨架函数被调用都必须显式失败，
// 不允许静默返回假数据冒充已实现功能。
export function notImplemented(moduleName, feature) {
const err = new Error(`[orbit3d:${moduleName}] ${feature} 尚未实现（20.0 骨架，待后续阶段）`);
err.code = "NOT_IMPLEMENTED";
throw err;
}
