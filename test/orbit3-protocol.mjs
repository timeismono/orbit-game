// ============================================================
// ORBIT 20.4A-2 · 传输层契约单测（src/orbit3-protocol.mjs）
// ------------------------------------------------------------
// 契约是客户端与服务端唯一事实来源：这里锁定它的行为，
// 防止任何一侧偷偷改语义。
// 运行：node test\orbit3-protocol.mjs
// ============================================================

import {
  ORBIT3_PROTOCOL_VERSION,
  ORBIT3_SUPPORTED_PROTOCOL_VERSIONS,
  WORLD_TYPE,
  WORLD_STATUS,
  OPERATION_TYPE,
  OPERATION_TYPES,
  RESERVED_OPERATION_TYPES,
  MAX_COMMANDS_PER_BATCH,
  MAX_BODY_BYTES,
  DEMOLITION_SESSION_TTL_MS,
  MAX_ACTOR_POSITION_REPORT_GAP_MS,
  ORBIT3_CODES,
  ORBIT3_FORBIDDEN_FIELDS,
  orbit3Message,
  isUntrustedPayload,
  normalizeTarget,
  cellKey,
  parseCellKey,
  makeOperationId,
  isValidOperationId,
  buildWorldCommand,
  validateWorldCommandShape,
  commandFingerprint,
  hashString,
  validateBatch,
  validateBatchEnvelope,
  buildWorldResponse
} from "../src/orbit3-protocol.mjs";

let passed = 0;
let failed = 0;
const failures = [];

function ok(name, cond, detail) {
  if (cond) {
    passed += 1;
    console.log(`ok - ${name}`);
  } else {
    failed += 1;
    failures.push(name);
    console.log(`not ok - ${name}${detail !== undefined ? ` :: ${JSON.stringify(detail)}` : ""}`);
  }
}

function eq(name, actual, expected) {
  ok(name, actual === expected, { actual, expected });
}

// ------------------------------------------------------------
// 1) 常量与版本
// ------------------------------------------------------------
eq("协议版本固定", ORBIT3_PROTOCOL_VERSION, "orbit3-world/v1");
ok("支持的协议版本列表包含当前版本", ORBIT3_SUPPORTED_PROTOCOL_VERSIONS.includes(ORBIT3_PROTOCOL_VERSION));
ok("世界类型四类齐全", WORLD_TYPE.GUEST === "guest" && WORLD_TYPE.PERSONAL === "personal"
  && WORLD_TYPE.COUPLE === "couple" && WORLD_TYPE.DEV === "dev");
ok("世界状态三态齐全", WORLD_STATUS.ACTIVE === "active" && WORLD_STATUS.FROZEN === "frozen"
  && WORLD_STATUS.ARCHIVED === "archived");
eq("开放的操作类型数量", OPERATION_TYPES.length, 3);
ok("预留操作类型不得混入开放列表", RESERVED_OPERATION_TYPES.every((t) => !OPERATION_TYPES.includes(t)));
eq("批量上限", MAX_COMMANDS_PER_BATCH, 64);
eq("请求体上限", MAX_BODY_BYTES, 65536);
eq("拆除会话 TTL", DEMOLITION_SESSION_TTL_MS, 60000);
eq("位置上报最大间隔", MAX_ACTOR_POSITION_REPORT_GAP_MS, 5000);

// ------------------------------------------------------------
// 2) 错误码与中文文案
// ------------------------------------------------------------
{
  const codes = Object.values(ORBIT3_CODES);
  ok("错误码集合非空", codes.length > 20);
  const missing = codes.filter((c) => !String(orbit3Message(c) || "").trim());
  ok("每个错误码都有中文文案", missing.length === 0, missing);
  const bad = codes.filter((c) => !/[\u4e00-\u9fa5]/.test(String(orbit3Message(c))));
  ok("每条文案都含中文", bad.length === 0, bad);
  eq("未知错误码兜底文案", orbit3Message("NOT_A_CODE"), "校验失败");
  eq("已知错误码文案一致", orbit3Message(ORBIT3_CODES.BEDROCK_LOCKED),
    orbit3Message(ORBIT3_CODES.BEDROCK_LOCKED));
}

// ------------------------------------------------------------
// 3) 反伪造字段
// ------------------------------------------------------------
{
  ok("禁止字段列表覆盖归属/身份类字段",
    ["coupleId", "userId", "worldType", "seed", "revision", "dust", "cost", "items", "startedAt", "durationMs"]
      .every((f) => ORBIT3_FORBIDDEN_FIELDS.includes(f)));
  ok("空对象不算不可信", isUntrustedPayload({}) === false);
  ok("null 不算不可信", isUntrustedPayload(null) === false);
  ok("携带 coupleId 判为不可信", isUntrustedPayload({ coupleId: "c1" }) === true);
  ok("携带 seed 判为不可信", isUntrustedPayload({ seed: 3 }) === true);
  ok("携带 durationMs 判为不可信", isUntrustedPayload({ durationMs: 10 }) === true);
  ok("字段值为 null 不算不可信", isUntrustedPayload({ coupleId: null }) === false);
}

// ------------------------------------------------------------
// 4) 目标格归一化（严格整数）
// ------------------------------------------------------------
{
  eq("嵌套 target 归一化", JSON.stringify(normalizeTarget({ target: { x: 1, y: 2, z: 3 } })), JSON.stringify({ x: 1, y: 2, z: 3 }));
  eq("扁平坐标归一化", JSON.stringify(normalizeTarget({ x: 4, y: 5, z: 6 })), JSON.stringify({ x: 4, y: 5, z: 6 }));
  eq("NaN 坐标被拒", normalizeTarget({ x: NaN, y: 0, z: 0 }), null);
  eq("Infinity 坐标被拒", normalizeTarget({ x: Infinity, y: 0, z: 0 }), null);
  eq("-Infinity 坐标被拒", normalizeTarget({ x: -Infinity, y: 0, z: 0 }), null);
  eq("小数坐标被拒", normalizeTarget({ x: 1.5, y: 0, z: 0 }), null);
  eq("缺字段被拒", normalizeTarget({ x: 1, y: 0 }), null);
  eq("字符串数字也按数值解析但需整数", normalizeTarget({ x: "3", y: "4", z: "5" }) ? "parsed" : "rejected", "parsed");
  eq("字符串小数被拒", normalizeTarget({ x: "3.5", y: 0, z: 0 }), null);
}

// ------------------------------------------------------------
// 5) cellKey / parseCellKey
// ------------------------------------------------------------
{
  eq("cellKey 格式", cellKey({ x: 1, y: 2, z: 3 }), "1,2,3");
  eq("parseCellKey 还原", JSON.stringify(parseCellKey("1,2,3")), JSON.stringify({ x: 1, y: 2, z: 3 }));
  eq("parseCellKey 段数不对返回 null", parseCellKey("1,2"), null);
  eq("parseCellKey 非数字返回 null", parseCellKey("a,b,c"), null);
  eq("parseCellKey 小数返回 null", parseCellKey("1.5,2,3"), null);
  ok("cellKey 与 parseCellKey 互逆",
    JSON.stringify(parseCellKey(cellKey({ x: -2, y: 0, z: 7 }))) === JSON.stringify({ x: -2, y: 0, z: 7 }));
}

// ------------------------------------------------------------
// 6) operationId
// ------------------------------------------------------------
{
  const id = makeOperationId("op");
  ok("生成的 operationId 合法", isValidOperationId(id), id);
  ok("生成的 operationId 以前缀开头", id.startsWith("op_"), id);
  eq("太短的 id 非法", isValidOperationId("short"), false);
  eq("太长的 id 非法", isValidOperationId("a".repeat(129)), false);
  eq("含非法字符的 id 非法", isValidOperationId("op 1234/abc"), false);
  eq("恰好 8 个字符合法", isValidOperationId("abcdefgh"), true);
  eq("恰好 128 个字符合法", isValidOperationId("a".repeat(128)), true);
  ok("两次生成不重复", makeOperationId() !== makeOperationId());
}

// ------------------------------------------------------------
// 7) 命令构造与形状校验
// ------------------------------------------------------------
{
  const cmd = buildWorldCommand({
    operationId: "op_test_0001",
    worldId: "couple-c1",
    operationType: OPERATION_TYPE.PLACE_BLOCK,
    target: { x: 2, y: 3, z: 4 },
    blockId: 6,
    actorPosition: { x: 1, y: 2, z: 3 }
  });
  eq("构造出的命令带协议版本", cmd.protocol, ORBIT3_PROTOCOL_VERSION);
  eq("构造出的命令目标归一化", JSON.stringify(cmd.target), JSON.stringify({ x: 2, y: 3, z: 4 }));
  ok("构造出的命令通过形状校验", validateWorldCommandShape(cmd).ok === true);

  const bad = { ...cmd, protocol: "orbit3-world/v0" };
  eq("协议版本不匹配被拒", validateWorldCommandShape(bad).code, ORBIT3_CODES.INVALID_COMMAND);
  eq("operationId 非法被拒", validateWorldCommandShape({ ...cmd, operationId: "x" }).code, ORBIT3_CODES.INVALID_COMMAND);
  eq("未知操作类型被拒", validateWorldCommandShape({ ...cmd, operationType: "teleport" }).code, ORBIT3_CODES.UNKNOWN_OP);
  eq("预留操作类型被拒", validateWorldCommandShape({ ...cmd, operationType: "placeEntity" }).code,
    ORBIT3_CODES.OPERATION_NOT_IMPLEMENTED);
  eq("非法目标被拒", validateWorldCommandShape({ ...cmd, target: { x: NaN, y: 0, z: 0 } }).code,
    ORBIT3_CODES.INVALID_TARGET);
  eq("place 缺 blockId 被拒", validateWorldCommandShape({ ...cmd, blockId: null }).code, ORBIT3_CODES.INVALID_COMMAND);
  eq("place 的 blockId 非整数被拒", validateWorldCommandShape({ ...cmd, blockId: 1.5 }).code, ORBIT3_CODES.INVALID_COMMAND);
  eq("rotation 越界被拒", validateWorldCommandShape({ ...cmd, rotation: 9 }).code, ORBIT3_CODES.INVALID_COMMAND);
  eq("rotation 合法值通过", validateWorldCommandShape({ ...cmd, rotation: 3 }).ok, true);
  eq("expectedTargetVersion 非整数被拒", validateWorldCommandShape({ ...cmd, expectedTargetVersion: 1.5 }).code,
    ORBIT3_CODES.INVALID_COMMAND);
  eq("携带禁用字段被拒", validateWorldCommandShape({ ...cmd, coupleId: "c1" }).code, ORBIT3_CODES.UNTRUSTED);
  eq("actorPosition 含 NaN 被拒", validateWorldCommandShape({ ...cmd, actorPosition: { x: NaN, y: 0, z: 0 } }).code,
    ORBIT3_CODES.INVALID_COMMAND);
  eq("remove 不要求 blockId", validateWorldCommandShape({ ...cmd, operationType: OPERATION_TYPE.REMOVE_BLOCK, blockId: null }).ok, true);
  eq("remove 带多余 blockId 仍通过", validateWorldCommandShape({ ...cmd, operationType: OPERATION_TYPE.REMOVE_BLOCK }).ok, true);
}

// ------------------------------------------------------------
// 8) 指纹（幂等判定基础）
// ------------------------------------------------------------
{
  const a = buildWorldCommand({ operationId: "op_a_000001", operationType: OPERATION_TYPE.PLACE_BLOCK, target: { x: 1, y: 2, z: 3 }, blockId: 6 });
  const b = buildWorldCommand({ operationId: "op_b_000002", operationType: OPERATION_TYPE.PLACE_BLOCK, target: { x: 1, y: 2, z: 3 }, blockId: 6 });
  const c = buildWorldCommand({ operationId: "op_c_000003", operationType: OPERATION_TYPE.PLACE_BLOCK, target: { x: 9, y: 2, z: 3 }, blockId: 6 });
  const d = buildWorldCommand({ operationId: "op_d_000004", operationType: OPERATION_TYPE.PLACE_BLOCK, target: { x: 1, y: 2, z: 3 }, blockId: 2 });
  eq("同内容不同 operationId 指纹相同", commandFingerprint(a), commandFingerprint(b));
  ok("不同目标指纹不同", commandFingerprint(a) !== commandFingerprint(c));
  ok("不同方块指纹不同", commandFingerprint(a) !== commandFingerprint(d));
  ok("指纹是 8 位十六进制", /^[0-9a-f]{8}$/.test(commandFingerprint(a)), commandFingerprint(a));
  eq("hashString 稳定", hashString("orbit"), hashString("orbit"));
  ok("hashString 不同输入不同输出", hashString("a") !== hashString("b"));
}

// ------------------------------------------------------------
// 9) 批量与顶层反伪造
// ------------------------------------------------------------
{
  const mk = (i) => buildWorldCommand({
    operationId: `op_batch_${String(i).padStart(4, "0")}`,
    operationType: OPERATION_TYPE.PLACE_BLOCK,
    target: { x: i % 16, y: 3, z: 1 },
    blockId: 6
  });
  const okBatch = { protocol: ORBIT3_PROTOCOL_VERSION, commands: [mk(1), mk(2)] };
  ok("合法批量通过", validateBatch(okBatch).ok === true);
  ok("顶层 envelope 通过", validateBatchEnvelope(okBatch).ok === true);
  eq("空命令被拒", validateBatch({ protocol: ORBIT3_PROTOCOL_VERSION, commands: [] }).code, ORBIT3_CODES.INVALID_COMMAND);
  eq("超出批量上限被拒", validateBatch({ protocol: ORBIT3_PROTOCOL_VERSION, commands: Array.from({ length: 65 }, (_, i) => mk(i)) }).code,
    ORBIT3_CODES.LARGE);
  ok("正好 64 条通过", validateBatch({ protocol: ORBIT3_PROTOCOL_VERSION, commands: Array.from({ length: 64 }, (_, i) => mk(i)) }).ok === true);
  eq("顶层夹带 coupleId 被拒", validateBatchEnvelope({ ...okBatch, coupleId: "c1" }).code, ORBIT3_CODES.UNTRUSTED);
  eq("顶层夹带 seed 被拒", validateBatchEnvelope({ ...okBatch, seed: 1 }).code, ORBIT3_CODES.UNTRUSTED);
  eq("顶层夹带 revision 被拒", validateBatchEnvelope({ ...okBatch, revision: 9 }).code, ORBIT3_CODES.UNTRUSTED);
  eq("顶层夹带 worldType 被拒", validateBatchEnvelope({ ...okBatch, worldType: "couple" }).code, ORBIT3_CODES.UNTRUSTED);
  eq("非对象批量被拒", validateBatch(null).code, ORBIT3_CODES.INVALID_COMMAND);
  eq("协议版本不符的批量被拒", validateBatch({ protocol: "v0", commands: [mk(1)] }).code, ORBIT3_CODES.INVALID_COMMAND);
}

// ------------------------------------------------------------
// 10) 响应构造
// ------------------------------------------------------------
{
  const res = buildWorldResponse({ worldId: "couple-c1", worldRevision: 7, results: [{ ok: true }] });
  eq("响应 ok", res.ok, true);
  eq("响应带协议版本", res.protocol, ORBIT3_PROTOCOL_VERSION);
  eq("响应带世界 id", res.worldId, "couple-c1");
  eq("响应带世界版本", res.worldRevision, 7);
  ok("响应默认 accepted 数组", Array.isArray(res.accepted));
  ok("响应默认 rejected 数组", Array.isArray(res.rejected));
  ok("响应带服务端时间", Number.isFinite(res.serverTime));
  const res2 = buildWorldResponse({});
  eq("缺省世界版本为 0", res2.worldRevision, 0);
}

// ------------------------------------------------------------
console.log(`\n通过 ${passed} / 失败 ${failed}`);
if (failed) {
  console.log("失败用例：");
  for (const f of failures) console.log("  - " + f);
  process.exitCode = 1;
}
