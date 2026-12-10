// ============================================================
// ORBIT 3.0 · 20.4B-3 · 「HTTP 建造 → 房间广播 world.delta」
// ------------------------------------------------------------
// 背景（Lead 在 20.4B 集成阶段定位到的真实架构缺口）：
//   客户端建造走 HTTP POST /api/orbit3/build，而房间广播 world.delta
//   原本只在 Durable Object 的 world.command 分支里发生 —— 于是
//   HTTP 建造成功的变更永远不会实时推给对方（违反规格 §11 实时共同建造）。
//   修法：HTTP 建造成功后由 Worker 侧通知对应世界的房间 DO 广播增量。
//
// 覆盖：
//   A. 建造成功后确实通知了房间（POST /broadcast-delta，字段齐全）；
//   B. 没有 WORLD_ROOMS 绑定时建造仍然成功（安静跳过，不影响主流程）；
//   C. 房间广播抛异常时建造**仍然成功**（广播失败不得把成功变失败）；
//   D. 房间侧：worldId 不匹配直接 403；匹配时把已落地的格子广播出去；
//   E. 拆除（removeBlock）广播的格子 blockId 必须是 0（清空语义）。
//
// 运行：node test/orbit3-204b-broadcast.mjs
// ============================================================

import * as world from "../src/orbit3-world.mjs";
import * as store from "../src/orbit3-store.mjs";
import * as proto from "../src/orbit3-protocol.mjs";
import { BLOCK } from "../src/engine3d/voxel/blocks.mjs";
import { handleOrbit3Build } from "../src/orbit3-api.mjs";
import { WorldRoom, WORLD_ROOM_STORAGE_KEY } from "../src/world-room.js";
import { makeFakeEnv, fakeRequest, readJson } from "./support/fake-d1.mjs";

let passed = 0;
let failed = 0;
const failures = [];

function ok(name, cond, detail = "") {
  if (cond) {
    passed += 1;
    console.log("ok - " + name);
  } else {
    failed += 1;
    failures.push(name + (detail ? " :: " + detail : ""));
    console.log("not ok - " + name + (detail ? " :: " + detail : ""));
  }
}

/** 记录所有房间广播请求的假 WORLD_ROOMS 绑定。 */
function makeRoomsBinding({ throwOnFetch = false } = {}) {
  const calls = [];
  const binding = {
    idFromName: (name) => `id-${name}`,
    get: () => ({
      fetch: async (url, init) => {
        calls.push({ url: String(url), method: init && init.method, body: init && init.body ? JSON.parse(init.body) : null });
        if (throwOnFetch) throw new Error("room unavailable");
        return new Response(JSON.stringify({ ok: true, delivered: 2, cells: 1 }), {
          status: 200,
          headers: { "content-type": "application/json" }
        });
      }
    })
  };
  return { binding, calls };
}

function findSpots(state) {
  const w = state.world;
  const solid = (x, y, z) => {
    const id = w.get(x, y, z);
    return id !== BLOCK.AIR && id !== BLOCK.WATER;
  };
  for (let z = 1; z < w.sizeZ - 2; z += 1) {
    for (let x = 1; x < w.sizeX - 2; x += 1) {
      const y = w.standHeight(x, z);
      if (!Number.isFinite(y) || y < 2) continue;
      const groundY = y - 1;
      if (!solid(x, groundY, z)) continue;
      const nx = x + 1;
      if (w.standHeight(nx, z) !== y) continue;
      if (!solid(nx, groundY, z)) continue;
      if (w.get(nx, groundY + 1, z) !== BLOCK.AIR) continue;
      return {
        actor: { x: x + 0.5, y, z: z + 0.5 },
        placeTarget: { x: nx, y: groundY + 1, z },
        removeTarget: { x: nx, y: groundY, z }
      };
    }
  }
  return null;
}

async function setup(coupleId = "c1", extraEnv = {}) {
  const { env, tables } = makeFakeEnv({ coupleId });
  Object.assign(env, extraEnv);
  const own = await world.resolveOwnership(env, { user: { id: "u1" } });
  const meta = (await world.ensureWorld(env, own.ownership)).meta;
  const state = (await store.getOrbit3World(env, meta.id)).world;
  const spots = findSpots(state);
  return { env, tables, meta, spots };
}

function buildCommand(meta, operationId, target, blockId) {
  return proto.buildWorldCommand({
    operationId,
    worldId: meta.id,
    operationType: proto.OPERATION_TYPE.PLACE_BLOCK,
    target,
    blockId,
    rotation: null,
    expectedTargetVersion: null
  });
}

async function build(env, meta, spots, operationId, target, blockId) {
  const cmd = buildCommand(meta, operationId, target, blockId);
  const res = await readJson(await handleOrbit3Build(
    fakeRequest("/api/orbit3/build", {
      method: "POST",
      body: { protocol: proto.ORBIT3_PROTOCOL_VERSION, worldId: meta.id, actorPosition: spots.actor, commands: [cmd] }
    }),
    env,
    { path: "/api/orbit3/build", method: "POST" }
  ));
  return { res, cmd };
}

/** 最小假 Durable Object 上下文。 */
function fakeCtx() {
  const store = new Map();
  return {
    blockConcurrencyWhile: (fn) => fn(),
    storage: {
      get: async (key) => store.get(key),
      put: async (key, value) => { store.set(key, value); },
      delete: async (key) => { store.delete(key); }
    },
    getWebSockets: () => [],
    acceptWebSocket: () => {},
    _store: store
  };
}

/** 造一个假 socket，记录发出去的信封。 */
function fakeSocket() {
  const sent = [];
  return {
    sent,
    send(data) { sent.push(JSON.parse(data)); },
    close() {}
  };
}

// ------------------------------------------------------------
// A) 建造成功后确实通知了房间
// ------------------------------------------------------------
{
  const { binding, calls } = makeRoomsBinding();
  const { env, meta, spots } = await setup("c1", { WORLD_ROOMS: binding });
  const { res } = await build(env, meta, spots, "op_broadcast_0001", spots.placeTarget, BLOCK.PLANK);
  ok("A0 建造成功（前置）", res && res.ok === true, JSON.stringify(res));
  ok("A1 房间被通知了一次", calls.length === 1, JSON.stringify(calls.length));
  ok("A2 通知走 POST /broadcast-delta 内部通道",
    calls[0] && calls[0].method === "POST" && calls[0].url.includes("/broadcast-delta"),
    calls[0] && calls[0].url);
  ok("A3 通知带上服务端推导的 worldId", calls[0] && calls[0].body && calls[0].body.worldId === meta.id,
    calls[0] && JSON.stringify(calls[0].body && calls[0].body.worldId));
  ok("A4 通知带上命令与接受结果",
    calls[0] && calls[0].body && Array.isArray(calls[0].body.commands) && calls[0].body.commands.length === 1
    && Array.isArray(calls[0].body.accepted) && calls[0].body.accepted.length === 1,
    calls[0] && JSON.stringify(calls[0].body));
  ok("A5 通知带 operationId 与操作者",
    calls[0] && calls[0].body && calls[0].body.operationId === "op_broadcast_0001" && !!calls[0].body.actorUserId,
    calls[0] && JSON.stringify(calls[0].body && { op: calls[0].body.operationId, actor: calls[0].body.actorUserId }));
}

// ------------------------------------------------------------
// B) 没有房间绑定时建造仍然成功
// ------------------------------------------------------------
{
  const { env, meta, spots } = await setup("c1");
  const { res } = await build(env, meta, spots, "op_broadcast_0002", spots.placeTarget, BLOCK.PLANK);
  ok("B1 无 WORLD_ROOMS 绑定时建造仍然成功", res && res.ok === true, JSON.stringify(res));
}

// ------------------------------------------------------------
// C) 房间广播抛异常时建造仍然成功
// ------------------------------------------------------------
{
  const { binding, calls } = makeRoomsBinding({ throwOnFetch: true });
  const { env, meta, spots } = await setup("c1", { WORLD_ROOMS: binding });
  const { res } = await build(env, meta, spots, "op_broadcast_0003", spots.placeTarget, BLOCK.PLANK);
  ok("C1 房间不可用时建造仍然成功（广播失败不影响已成功的建造）", res && res.ok === true, JSON.stringify(res));
  ok("C2 确实尝试过通知房间", calls.length === 1, JSON.stringify(calls.length));
}

// ------------------------------------------------------------
// D) 房间侧：worldId 不匹配拒绝；匹配则广播已落地的格子
// ------------------------------------------------------------
{
  const ctx = fakeCtx();
  const room = new WorldRoom(ctx, { DB: makeFakeEnv({ coupleId: "c1" }).env.DB });
  room.worldId = "couple-c1";
  room.worldRevision = 7;

  const bad = await readJson(await room.handleInternalBroadcast(new Request("https://world-room.internal/broadcast-delta", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ worldId: "couple-other", commands: [], accepted: [] })
  })));
  ok("D1 跨世界广播被拒绝（403 world-mismatch）",
    bad && bad.ok === false && bad.error === "world-mismatch", JSON.stringify(bad));

  const sock = fakeSocket();
  room.sockets.set(sock, { userId: "u2" });
  const good = await readJson(await room.handleInternalBroadcast(new Request("https://world-room.internal/broadcast-delta", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      worldId: "couple-c1",
      worldRevision: 8,
      operationId: "op_broadcast_0004",
      actorUserId: "u1",
      commands: [{ operationId: "op_broadcast_0004", operationType: "placeBlock", target: { x: 3, y: 4, z: 5 }, blockId: 3 }],
      accepted: [{ operationId: "op_broadcast_0004", operationType: "placeBlock" }]
    })
  })));
  ok("D2 匹配时广播被受理", good && good.ok === true && good.cells === 1, JSON.stringify(good));
  ok("D3 广播确实发给了房间里的连接", sock.sent.length === 1, JSON.stringify(sock.sent.length));
  const env0 = sock.sent[0] || {};
  ok("D4 广播消息类型是 world.delta", env0.messageType === "world.delta", JSON.stringify(env0.messageType));
  ok("D5 广播带格子与全局版本",
    env0.payload && Array.isArray(env0.payload.cells) && env0.payload.cells.length === 1
    && env0.payload.cells[0].x === 3 && env0.payload.cells[0].blockId === 3
    && Number(env0.payload.worldRevision) === 8,
    JSON.stringify(env0.payload));
}

// ------------------------------------------------------------
// E) 拆除广播的格子 blockId 必须是 0
// ------------------------------------------------------------
{
  const ctx = fakeCtx();
  const room = new WorldRoom(ctx, { DB: makeFakeEnv({ coupleId: "c1" }).env.DB });
  room.worldId = "couple-c1";
  const sock = fakeSocket();
  room.sockets.set(sock, { userId: "u2" });
  await room.handleInternalBroadcast(new Request("https://world-room.internal/broadcast-delta", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      worldId: "couple-c1",
      worldRevision: 9,
      operationId: "op_broadcast_0005",
      actorUserId: "u1",
      commands: [{ operationId: "op_broadcast_0005", operationType: "removeBlock", target: { x: 6, y: 7, z: 8 }, blockId: 3 }],
      accepted: [{ operationId: "op_broadcast_0005", operationType: "removeBlock" }]
    })
  }));
  const p = (sock.sent[0] || {}).payload || {};
  ok("E1 拆除广播的格子 blockId 为 0（清空语义）",
    p.cells && p.cells.length === 1 && p.cells[0].blockId === 0 && p.cells[0].x === 6,
    JSON.stringify(p.cells));
}

console.log("");
if (failed) {
  console.log("FAILED " + failed + " / passed " + passed);
  for (const f of failures) console.log("  - " + f);
  process.exit(1);
}
console.log("ALL orbit3-204b-broadcast PASSED (" + passed + ")");
