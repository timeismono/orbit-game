// ============================================================
// ORBIT 3.0 · test/engine3d-204a-provider
// 20.4A：世界仓储（WorldRepository）验收 —— 游客本地存档 与 服务端权威。
//
// 覆盖（契约 §3/§4/§5/§16）：
//   1. LocalWorldProvider 行为与旧本地存档（LocalWorldStore）完全一致
//   2. 命令构造正确（buildWorldCommand / 传输层协议）
//   3. 批次校验失败（validateBatchEnvelope）→ 不发起任何请求
//   4. 服务端接受后，本地世界才落（applyRemote 之前世界不变）
//   5. 服务端拒绝 → 本地世界不变 + 错误码 + 中文文案
//   6. 断网 → 未确认的修改不落盘（不静默假成功）
//   7. 重复 operationId → 不重复应用、不重复请求
//   8. net-state / save-state 事件时序
//   9. 服务端拆除会话（REMOVAL_NOT_READY → 完成确认）
//
// 不依赖浏览器与 three：纯 Node 可跑。
// ============================================================

import assert from "node:assert";

import {
  LocalWorldProvider
} from "../src/engine3d/world/local-provider.mjs";
import {
  RemoteWorldProvider
} from "../src/engine3d/world/remote-provider.mjs";
import {
  NET_STATE, SAVE_STATE, WORLD_REPO_KIND
} from "../src/engine3d/world/world-repository.mjs";
import {
  buildWorldCommand, validateBatchEnvelope, validateWorldCommandShape,
  ORBIT3_CODES, ORBIT3_PROTOCOL_VERSION, OPERATION_TYPE
} from "../src/orbit3-protocol.mjs";
import { BuildSession } from "../src/engine3d/building/session.mjs";
import { VoxelWorld } from "../src/engine3d/voxel/index.mjs";
import { createLocalStore } from "../src/engine3d/persistence/index.mjs";

let passed = 0;
function ok(name, cond, detail = "") {
  assert.ok(cond, `${name}${detail ? " :: " + detail : ""}`);
  passed += 1;
  console.log("ok -", name);
}

// ------------------------------------------------------------
// 假 fetch / 假服务端
// ------------------------------------------------------------

function makeResponse(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => (body === undefined ? "" : JSON.stringify(body))
  };
}

/** 记录所有请求的假 fetch；handler 按 url + method 决定响应。 */
function makeFakeFetch(handler) {
  const calls = [];
  const impl = async (url, init = {}) => {
    const method = init.method || "GET";
    const body = init.body ? JSON.parse(init.body) : null;
    calls.push({ url, method, body });
    if (typeof handler === "function") return handler({ url, method, body, calls });
    return makeResponse(200, { ok: true });
  };
  impl.calls = calls;
  return impl;
}

/** 铺一层地面（y=4 为草方块），让放置规则里的「支撑」判定能通过。 */
function fillGround(world) {
  for (let x = 0; x < world.sizeX; x += 1) {
    for (let z = 0; z < world.sizeZ; z += 1) {
      world.set(x, 4, z, 1, false);
    }
  }
}

/** 世界快照响应（服务端下发世界 id / 区块）。 */
function worldBody(worldId = "world-server-1") {
  const bytes = Buffer.alloc(4096, 0);
  return {
    ok: true,
    world: {
      worldId,
      coupleId: "couple-9",
      format: "orbit3d-world/v1",
      seed: 4242,
      revision: 7,
      size: { x: 32, y: 16, z: 32 },
      chunks: [{ cx: 0, cy: 0, cz: 0, data: bytes.toString("base64") }],
      entities: []
    }
  };
}

// ------------------------------------------------------------
// 一、游客本地仓储（LocalWorldProvider）
// ------------------------------------------------------------

async function testLocalProvider() {
  const worldId = "test-guest-world";
  const store = createLocalStore(worldId);
  store.clear();

  const events = [];
  const provider = new LocalWorldProvider({ worldId, store, onState: (e) => events.push(e) });

  ok("本地仓储：非服务端权威", provider.isAuthoritative() === false);
  ok("本地仓储：kind = local", provider.kind === WORLD_REPO_KIND.LOCAL);

  const empty = await provider.loadWorld();
  ok("本地仓储：空存档时 loadWorld 成功", empty.ok === true);
  ok("本地仓储：空存档时 doc 为 null", empty.doc === null);
  ok("本地仓储：空存档时 worldType = guest", empty.worldType === "guest");
  ok("本地仓储：发出 guest 网络状态",
    events.some((e) => e.kind === "net" && e.state === NET_STATE.GUEST));

  const saved = provider.saveLocal({ seed: 4242, edits: { "1,1,1": 6 } });
  ok("本地仓储：saveLocal 成功", saved.ok === true);
  ok("本地仓储：saveLocal 返回递增 revision", saved.revision === 1);
  const saveStates = events.filter((e) => e.kind === "save").map((e) => e.state);
  ok("本地仓储：save-state 时序 saving → saved",
    saveStates[0] === SAVE_STATE.SAVING && saveStates[1] === SAVE_STATE.SAVED, saveStates.join(","));

  const loaded = await provider.loadWorld();
  ok("本地仓储：再次载入拿到文档", loaded.ok === true && !!loaded.doc);
  ok("本地仓储：文档格式与旧存档一致", loaded.doc.format === "orbit3d-world/v1");
  ok("本地仓储：编辑增量一致", loaded.doc.edits["1,1,1"] === 6);
  ok("本地仓储：种子一致", loaded.doc.seed === 4242);

  // 与旧 LocalWorldStore 完全一致（同一份存档、同一个键）
  const legacy = createLocalStore(worldId).load();
  assert.deepStrictEqual(loaded.doc, legacy);
  ok("本地仓储：与旧本地存档逐字段一致", true);

  // 乐观锁：revision 冲突必须被拒（不能静默覆盖）
  const conflict = provider.saveLocal({ seed: 4242, edits: {}, expectedRevision: 0 });
  ok("本地仓储：revision 冲突被拒", conflict.ok === false && conflict.code === ORBIT3_CODES.CONFLICT);
  ok("本地仓储：冲突时 save-state = error",
    events.some((e) => e.kind === "save" && e.state === SAVE_STATE.ERROR));

  // 游客不提交服务端命令（明确报错，不静默假成功）
  const submit = await provider.submit([]);
  ok("本地仓储：游客提交命令明确报不支持",
    submit.ok === false && submit.code === ORBIT3_CODES.OPERATION_NOT_IMPLEMENTED);

  provider.clearLocal();
  const cleared = await provider.loadWorld();
  ok("本地仓储：clearLocal 后无存档", cleared.doc === null);
}

// ------------------------------------------------------------
// 二、服务端权威仓储（RemoteWorldProvider）
// ------------------------------------------------------------

async function testRemoteProvider() {
  // --- 2.1 载入世界：世界 id 由服务端决定 ---
  const netEvents = [];
  const fake = makeFakeFetch(({ url, method }) => {
    if (url.endsWith("/api/orbit3/world")) return makeResponse(200, worldBody());
    return makeResponse(404, { ok: false, code: "WORLD_NOT_FOUND", message: "没有这个世界" });
  });
  const provider = new RemoteWorldProvider({
    fetchImpl: fake, onState: (e) => netEvents.push(e)
  });
  ok("远端仓储：服务端权威", provider.isAuthoritative() === true);

  const loaded = await provider.loadWorld();
  ok("远端仓储：loadWorld 成功", loaded.ok === true);
  ok("远端仓储：世界 id 由服务端下发", loaded.worldId === "world-server-1");
  ok("远端仓储：客户端没有自选世界 id", provider.worldId === "world-server-1");
  ok("远端仓储：种子来自服务端", loaded.seed === 4242);
  ok("远端仓储：区块已解码", loaded.chunks.length === 1 && loaded.chunks[0].bytes.length === 4096);
  const netStates = netEvents.filter((e) => e.kind === "net").map((e) => e.state);
  ok("远端仓储：net-state 时序 connecting → recovering → online",
    netStates[0] === NET_STATE.CONNECTING
    && netStates[1] === NET_STATE.RECOVERING
    && netStates[2] === NET_STATE.ONLINE, netStates.join(","));

  // --- 2.2 命令构造（内部命令 → 传输层命令） ---
  const internal = {
    protocol: "orbit3d-build/v2",
    opId: "op-test-1",
    type: "place",
    actor: "local",
    worldVersion: 0,
    baseVersion: 0,
    x: 3, y: 5, z: 4,
    blockId: 6,
    face: { x: 0, y: 1, z: 0 },
    rot: 0,
    expectedBlockId: null,
    affected: [],
    ts: Date.now()
  };
  const transport = provider.toTransportCommand(internal, { actorPosition: { x: 3, y: 5, z: 4 } });
  ok("命令构造：协议版本正确", transport.protocol === ORBIT3_PROTOCOL_VERSION);
  ok("命令构造：操作类型 placeBlock", transport.operationType === OPERATION_TYPE.PLACE_BLOCK);
  ok("命令构造：目标坐标正确",
    transport.target.x === 3 && transport.target.y === 5 && transport.target.z === 4);
  ok("命令构造：方块编号正确", transport.blockId === 6);
  ok("命令构造：operationId 沿用内部 opId", transport.operationId === "op-test-1");
  ok("命令构造：期望目标版本取本地版本", transport.expectedTargetVersion === 0);
  ok("命令构造：角色位置随命令上报",
    transport.actorPosition && transport.actorPosition.x === 3);
  ok("命令构造：形状校验通过", validateWorldCommandShape(transport).ok === true);
  ok("命令构造：批次信封校验通过",
    validateBatchEnvelope({ protocol: ORBIT3_PROTOCOL_VERSION, worldId: "world-server-1", commands: [transport] }).ok === true);

  // --- 2.3 批次校验失败 → 不发请求 ---
  const badBatch = makeFakeFetch(() => makeResponse(200, { ok: true, revision: 8 }));
  const p2 = new RemoteWorldProvider({ fetchImpl: badBatch });
  await p2.loadWorld();
  const before = badBatch.calls.length;
  const badCmd = buildWorldCommand({
    operationId: "op-bad-1",
    worldId: "world-server-1",
    operationType: "notARealOp",
    target: { x: 1, y: 1, z: 1 },
    blockId: 6
  });
  const badRes = await p2.submit([badCmd]);
  ok("批次校验失败：返回失败", badRes.ok === false);
  ok("批次校验失败：给出错误码", !!badRes.code);
  ok("批次校验失败：给出中文文案", typeof badRes.message === "string" && badRes.message.length > 0);
  ok("批次校验失败：逐条列出被拒命令", Array.isArray(badRes.rejected) && badRes.rejected.length === 1);
  ok("批次校验失败：没有发起任何请求", badBatch.calls.length === before);

  // --- 2.4 服务端接受 → 本地世界才落 ---
  const acceptFetch = makeFakeFetch(({ url, method, body }) => {
    if (method === "GET" && url.endsWith("/api/orbit3/world")) return makeResponse(200, worldBody());
    if (method === "POST" && url.endsWith("/api/orbit3/build")) {
      return makeResponse(200, {
        ok: true, revision: 8,
        applied: (body.commands || []).map((c) => ({ op: c.op, target: c.target, blockId: c.blockId }))
      });
    }
    return makeResponse(404, { ok: false, code: "WORLD_NOT_FOUND" });
  });
  const p3 = new RemoteWorldProvider({ fetchImpl: acceptFetch });
  await p3.loadWorld();

  const world = new VoxelWorld({ sizeX: 32, sizeY: 16, sizeZ: 32, seed: 1 });
  fillGround(world);
  const session = new BuildSession({ world, actorId: "local", actorOrigin: { x: 3, y: 5, z: 4 } });
  const prepared = session.preparePlace({ cell: { x: 3, y: 5, z: 4 }, face: { x: 0, y: 1, z: 0 }, blockId: 6 });
  ok("会话：preparePlace 只准备命令不落地", prepared.ok === true && !!prepared.command);
  ok("会话：确认前世界未变化", world.get(3, 5, 4) === 0);

  const cmd = p3.toTransportCommand(prepared.command, { actorPosition: { x: 3, y: 5, z: 4 } });
  const accepted = await p3.submit([cmd]);
  ok("服务端接受：submit 成功", accepted.ok === true);
  ok("服务端接受：返回 accepted 列表", Array.isArray(accepted.accepted) && accepted.accepted.length === 1);
  ok("服务端接受：确认后世界仍未变化（需 applyRemote 才落地）", world.get(3, 5, 4) === 0);

  // 线上格式必须就是传输层 WorldCommand（服务端 validateBatchEnvelope 逐条校验）
  const buildCall = acceptFetch.calls.find((c) => c.url.endsWith("/api/orbit3/build"));
  ok("线上格式：请求体带协议版本", buildCall.body.protocol === ORBIT3_PROTOCOL_VERSION);
  ok("线上格式：每条命令带 operationType",
    Array.isArray(buildCall.body.commands)
    && buildCall.body.commands.every((c) => c.operationType === OPERATION_TYPE.PLACE_BLOCK));
  ok("线上格式：每条命令带 protocol 字段（服务端逐条校验 protocol）",
    Array.isArray(buildCall.body.commands)
    && buildCall.body.commands.every((c) => c.protocol === ORBIT3_PROTOCOL_VERSION));
  ok("线上格式：每条命令带 operationId 与 expectedTargetVersion",
    Array.isArray(buildCall.body.commands)
    && buildCall.body.commands.every((c) => typeof c.operationId === "string"
      && Number.isInteger(c.expectedTargetVersion)));
  ok("线上格式：服务端可直接通过 validateBatchEnvelope",
    validateBatchEnvelope(buildCall.body).ok === true);

  const applied = session.applyRemote(prepared.command);
  ok("服务端接受：applyRemote 之后世界才落地", applied.ok === true && world.get(3, 5, 4) === 6);

  // --- 2.5 重复 operationId → 不重复应用、不重复请求 ---
  const dupCalls = acceptFetch.calls.length;
  const again = await p3.submit([cmd]);
  ok("重复 operationId：返回已记录结果", again.ok === true && again.replayed === true);
  ok("重复 operationId：没有再次请求服务端", acceptFetch.calls.length === dupCalls);

  // --- 2.6 服务端拒绝 → 本地世界不变 + 文案 ---
  const rejectFetch = makeFakeFetch(({ url, method }) => {
    if (method === "GET") return makeResponse(200, worldBody());
    return makeResponse(409, {
      ok: false, code: ORBIT3_CODES.TARGET_CONFLICT,
      message: "目标方块已被别人改动，请重新选择"
    });
  });
  const conflictEvents = [];
  const p4 = new RemoteWorldProvider({ fetchImpl: rejectFetch, onState: (e) => conflictEvents.push(e) });
  await p4.loadWorld();
  const world2 = new VoxelWorld({ sizeX: 32, sizeY: 16, sizeZ: 32, seed: 1 });
  fillGround(world2);
  const session2 = new BuildSession({ world: world2, actorId: "local" });
  const prepared2 = session2.preparePlace({ cell: { x: 2, y: 5, z: 2 }, face: { x: 0, y: 1, z: 0 }, blockId: 6 });
  const cmd2 = p4.toTransportCommand(prepared2.command, { actorPosition: { x: 2, y: 5, z: 2 } });
  const rejected = await p4.submit([cmd2]);
  ok("服务端拒绝：submit 失败", rejected.ok === false);
  ok("服务端拒绝：错误码来自服务端", rejected.code === ORBIT3_CODES.TARGET_CONFLICT);
  ok("服务端拒绝：中文文案来自服务端",
    rejected.message === "目标方块已被别人改动，请重新选择");
  ok("服务端拒绝：本地世界未变化", world2.get(2, 5, 2) === 0);
  ok("服务端拒绝：进入 conflict 状态",
    conflictEvents.some((e) => e.kind === "net" && e.state === NET_STATE.CONFLICT));

  // --- 2.7 断网 → 未确认的修改不落盘 ---
  const offlineFetch = makeFakeFetch(() => { throw new Error("network down"); });
  const offlineEvents = [];
  const p5 = new RemoteWorldProvider({ fetchImpl: offlineFetch, onState: (e) => offlineEvents.push(e) });
  const world3 = new VoxelWorld({ sizeX: 32, sizeY: 16, sizeZ: 32, seed: 1 });
  fillGround(world3);
  const session3 = new BuildSession({ world: world3, actorId: "local" });
  const prepared3 = session3.preparePlace({ cell: { x: 5, y: 5, z: 5 }, face: { x: 0, y: 1, z: 0 }, blockId: 6 });
  const cmd3 = p5.toTransportCommand(prepared3.command, { actorPosition: { x: 5, y: 5, z: 5 } });
  const offlineRes = await p5.submit([cmd3]);
  ok("断网：submit 失败", offlineRes.ok === false);
  ok("断网：映射为 WORLD_STORE_UNAVAILABLE",
    offlineRes.code === ORBIT3_CODES.WORLD_STORE_UNAVAILABLE);
  ok("断网：给出中文提示", typeof offlineRes.message === "string" && offlineRes.message.length > 0);
  ok("断网：本地世界未变化（未确认不落盘）", world3.get(5, 5, 5) === 0);
  ok("断网：进入 offline 状态",
    offlineEvents.some((e) => e.kind === "net" && e.state === NET_STATE.OFFLINE));

  // --- 2.8 服务端拆除会话（走 /api/orbit3/demolition/start|complete 两个端点） ---
  let removalCalls = 0;
  const removalFetch = makeFakeFetch(({ url, method, body }) => {
    if (method === "GET") return makeResponse(200, worldBody());
    if (url.endsWith("/api/orbit3/demolition/start")) {
      removalCalls += 1;
      return makeResponse(200, {
        ok: true,
        sessionId: "ds_test_1",
        target: body.target,
        blockId: 6,
        requiredSeconds: 0.05,
        earliestCompleteAt: Date.now() + 50,
        expiresAt: Date.now() + 60000
      });
    }
    if (url.endsWith("/api/orbit3/demolition/complete")) {
      removalCalls += 1;
      if (removalCalls === 2) {
        return makeResponse(409, {
          ok: false, code: ORBIT3_CODES.REMOVAL_NOT_READY,
          message: "拆除时间不足", requiredSeconds: 0.05, elapsedSeconds: 0
        });
      }
      return makeResponse(200, {
        ok: true,
        worldRevision: 9,
        accepted: [body.operationId],
        results: [{ operationId: body.operationId, ok: true }]
      });
    }
    return makeResponse(404, { ok: false, code: ORBIT3_CODES.METHOD, message: "未知的 3D 接口" });
  });
  const p6 = new RemoteWorldProvider({ fetchImpl: removalFetch });
  await p6.loadWorld();
  const start = await p6.startRemoval({ cell: { x: 6, y: 6, z: 6 }, blockId: 6, actorPosition: { x: 6, y: 6, z: 6 } });
  ok("拆除会话：首次请求建立会话", start.ok === true && start.started === true);
  ok("拆除会话：尚未完成", start.completed === false);
  ok("拆除会话：服务端给出所需时长", start.requiredSeconds === 0.05);
  ok("拆除会话：服务端下发会话编号", typeof start.sessionId === "string" && start.sessionId.length > 0);
  const done = await p6.completeRemoval({ cell: { x: 6, y: 6, z: 6 }, blockId: 6, actorPosition: { x: 6, y: 6, z: 6 } });
  ok("拆除会话：到时后完成确认成功", done.ok === true);
  ok("拆除会话：完成时版本推进", done.worldRevision === 9);
  ok("拆除会话：走的是专用拆除端点",
    removalFetch.calls.some((c) => c.url.endsWith("/api/orbit3/demolition/start"))
    && removalFetch.calls.some((c) => c.url.endsWith("/api/orbit3/demolition/complete")));

  // --- 2.9 服务端权威不写本地存档 ---
  const skipped = await p6.saveLocal({ seed: 1, edits: {} });
  ok("远端仓储：不写本地存档", skipped.ok === true && skipped.skipped === true);

  // --- 2.10 位置上报（端点不存在也不报错） ---
  const pos = await p6.reportPosition({ x: 1, y: 2, z: 3 });
  ok("远端仓储：位置上报有明确回执", pos.ok === true);
  const badPos = await p6.reportPosition({ x: 1, y: 2 });
  ok("远端仓储：非法位置被拒", badPos.ok === false && badPos.code === ORBIT3_CODES.INVALID_COMMAND);
}

// ------------------------------------------------------------
// 主流程
// ------------------------------------------------------------

async function main() {
  await testLocalProvider();
  await testRemoteProvider();
  console.log(`ALL engine3d-204a-provider PASSED (${passed})`);
}

main().catch((err) => {
  console.error("FAIL engine3d-204a-provider:", err && err.message ? err.message : err);
  console.error(err && err.stack ? err.stack : "");
  process.exitCode = 1;
});
