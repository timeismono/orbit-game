// ============================================================
// ORBIT 3.0 · test/engine3d-build-rules —— 自由建造规则单测
// 覆盖：可建造白名单、放置/拆除/级联规则、角色占位检测、
// 命令协议（序列化/解析/幂等/校验）、建造会话（落地/撤销/重做/
// 远端幂等）。纯 Node 运行，不依赖浏览器与 three。
// ============================================================
import assert from "node:assert";
import { VoxelWorld, BLOCK } from "../src/engine3d/voxel/index.mjs";
import {
  buildableBlockIds, isBuildableBlock, canPlace, canRemove,
  cascadeRemoval, targetCellFromHit, actorOverlapsCell
} from "../src/engine3d/building/rules.mjs";
import {
  BUILD_CMD, createBuildCommand, serializeCommand, parseCommand,
  commandHash, CommandLedger, validateBuildCommand
} from "../src/engine3d/building/protocol.mjs";
import { BuildSession, BUILD_TOOL } from "../src/engine3d/building/session.mjs";

let passed = 0;
function ok(name, cond) {
  if (cond) { passed += 1; return; }
  throw new Error(`FAIL: ${name}`);
}

function makeWorld() {
  const world = new VoxelWorld({ sizeX: 16, sizeY: 8, sizeZ: 16, seed: 7 });
  return world;
}

// ---------- 白名单 ----------
{
  const ids = buildableBlockIds();
  ok("白名单包含木板", ids.has(BLOCK.PLANK));
  ok("白名单包含草方块", ids.has(BLOCK.GRASS));
  ok("白名单不含水", !ids.has(BLOCK.WATER));
  ok("白名单不含空气", !ids.has(BLOCK.AIR));
  ok("白名单不含预览形态（石阶）", !ids.has(BLOCK.STONE_STEPS));
  ok("白名单不含预览形态（坡面）", !ids.has(BLOCK.GRASS_SLOPE));
  ok("单块判定与集合一致", isBuildableBlock(BLOCK.STONE_BRICK) && !isBuildableBlock(BLOCK.WATER));
}

// ---------- 放置规则 ----------
{
  const world = makeWorld();
  world.set(2, 0, 2, BLOCK.STONE, true);
  const free = canPlace(world, { x: 5, y: 3, z: 5 }, BLOCK.PLANK);
  ok("无支撑时不可放置", free.ok === false && free.code === "NO_SUPPORT");
  const good = canPlace(world, { x: 2, y: 1, z: 2 }, BLOCK.PLANK);
  ok("贴靠实体时可放置", good.ok === true);
  world.set(2, 1, 2, BLOCK.PLANK, true);
  const occ = canPlace(world, { x: 2, y: 1, z: 2 }, BLOCK.PLANK);
  ok("已占用格不可放置", occ.ok === false && occ.code === "OCCUPIED");
  const bad = canPlace(world, { x: 2, y: 1, z: 2 }, BLOCK.WATER);
  ok("水不可建造", bad.ok === false && bad.code === "BLOCK_NOT_BUILDABLE");
  const oob = canPlace(world, { x: 99, y: 1, z: 2 }, BLOCK.PLANK);
  ok("越界不可放置", oob.ok === false && oob.code === "OUT_OF_BOUNDS");
  // 角色占位：角色站在 (2,1,2) 的木板上方（脚底 y=2）
  const actor = { body: { position: { x: 2.5, y: 2, z: 2.5 }, halfWidth: 0.32, height: 1.8 } };
  const hitActor = canPlace(world, { x: 2, y: 2, z: 2 }, BLOCK.PLANK, { actors: [actor] });
  ok("角色占据的格不可放置", hitActor.ok === false && hitActor.code === "ACTOR_OCCUPIED");
  ok("角色占位判定命中该格", actorOverlapsCell(actor, 2, 2, 2) === true);
  ok("角色占位判定不误伤邻格", actorOverlapsCell(actor, 6, 1, 6) === false);
}

// ---------- 拆除与级联 ----------
{
  const world = makeWorld();
  world.set(2, 0, 2, BLOCK.STONE, true);
  world.set(2, 1, 2, BLOCK.PLANK, true);
  world.set(2, 2, 2, BLOCK.PLANK, true);
  ok("空不可拆", canRemove(world, { x: 8, y: 0, z: 8 }).code === "EMPTY");
  ok("实体方块可拆", canRemove(world, { x: 2, y: 1, z: 2 }).ok === true);
  const chain = cascadeRemoval(world, { x: 2, y: 0, z: 2 });
  ok("级联拆除包含失去支撑的上层", chain.length === 3);
  ok("级联拆除含目标格", chain.some((c) => c.x === 2 && c.y === 0 && c.z === 2));
}

// ---------- 命中面 -> 目标格 ----------
{
  const hit = { block: { x: 3, y: 4, z: 5 }, face: { x: 0, y: 1, z: 0 } };
  const cell = targetCellFromHit(hit);
  ok("顶面命中得到上方一格", cell.x === 3 && cell.y === 5 && cell.z === 5);
  ok("无命中返回 null", targetCellFromHit(null) === null);
}

// ---------- 命令协议 ----------
{
  const cmd = createBuildCommand({
    type: BUILD_CMD.PLACE, opId: "op-1", actor: "local",
    baseVersion: 0,
    x: 1, y: 2, z: 3, blockId: BLOCK.PLANK,
    face: { x: 0, y: 1, z: 0 }, rot: 2,
    expectedBlockId: BLOCK.STONE,
    affected: [{ x: 1, y: 2, z: 3, id: BLOCK.PLANK }], ts: 1000
  });
  const s = serializeCommand(cmd);
  ok("序列化含协议版本", s.startsWith("orbit3d-build/v1"));
  const parsed = parseCommand(s);
  ok("字符串可解析回命令", parsed.ok === true);
  ok("解析后字段一致", parsed.command.x === 1 && parsed.command.rot === 2 && parsed.command.blockId === BLOCK.PLANK);

  const ledger = new CommandLedger();
  const h = commandHash(cmd);
  ok("账本首次为 new", ledger.check(cmd.opId, h) === "new");
  ledger.record(cmd.opId, h);
  ok("账本重复为 duplicate", ledger.check(cmd.opId, h) === "duplicate");
  ok("账本异载荷为 conflict", ledger.check(cmd.opId, "deadbeef") === "conflict");

  const world = makeWorld();
  world.set(0, 0, 0, BLOCK.STONE, true);
  const v1 = validateBuildCommand(cmd, { world, allowedBlocks: buildableBlockIds(), revision: 0 });
  ok("合法命令通过校验", v1.ok === true);
  const v2 = validateBuildCommand(cmd, { world, allowedBlocks: buildableBlockIds(), revision: 5 });
  ok("版本冲突被拦截", v2.ok === false && v2.code === "VERSION_CONFLICT");
  const oobCmd = createBuildCommand({ type: BUILD_CMD.PLACE, x: 999, y: 0, z: 0, blockId: BLOCK.PLANK });
  const v3 = validateBuildCommand(oobCmd, { world, allowedBlocks: buildableBlockIds() });
  ok("越界命令被拦截", v3.ok === false && v3.code === "OUT_OF_BOUNDS");
  const waterCmd = createBuildCommand({ type: BUILD_CMD.PLACE, x: 1, y: 1, z: 1, blockId: BLOCK.WATER });
  const v4 = validateBuildCommand(waterCmd, { world, allowedBlocks: buildableBlockIds() });
  ok("非白名单方块被拦截", v4.ok === false && v4.code === "BLOCK_NOT_ALLOWED");
  const badParse = parseCommand({ protocol: "orbit3d-build/v0", type: "place", opId: "x" });
  ok("协议版本不兼容被拦截", badParse.ok === false);
}

// ---------- 建造会话：落地 / 撤销 / 重做 ----------
{
  const world = makeWorld();
  world.set(4, 0, 4, BLOCK.STONE, true);
  const session = new BuildSession({ world, actorId: "local" });
  ok("初始工具为放置", session.tool === BUILD_TOOL.PLACE);
  ok("初始 revision 为 0", session.revision === 0);

  const r1 = session.place({ cell: { x: 4, y: 1, z: 4 }, face: { x: 0, y: 1, z: 0 }, blockId: BLOCK.PLANK });
  ok("放置成功", r1.ok === true);
  ok("世界已写入方块", world.get(4, 1, 4) === BLOCK.PLANK);
  ok("放置后 revision=1", session.revision === 1);
  ok("撤销栈深度 1", session.undoStack.length === 1);

  const u1 = session.undo();
  ok("撤销成功", u1.ok === true);
  ok("撤销后该格为空", world.get(4, 1, 4) === 0);
  const r2 = session.redo();
  ok("重做成功", r2.ok === true);
  ok("重做后方块回来了", world.get(4, 1, 4) === BLOCK.PLANK);

  // 拆除 + 级联 + 撤销还原
  session.place({ cell: { x: 4, y: 2, z: 4 }, blockId: BLOCK.PLANK });
  const rm = session.remove({ cell: { x: 4, y: 0, z: 4 } });
  ok("拆除成功", rm.ok === true);
  ok("拆除清空目标格", world.get(4, 0, 4) === 0);
  ok("级联清掉悬空方块", world.get(4, 1, 4) === 0 && world.get(4, 2, 4) === 0);
  const u2 = session.undo();
  ok("撤销拆除成功", u2.ok === true);
  ok("撤销拆除后底层方块还原", world.get(4, 0, 4) === BLOCK.STONE);
  ok("撤销拆除后上层方块还原", world.get(4, 1, 4) === BLOCK.PLANK && world.get(4, 2, 4) === BLOCK.PLANK);

  // 旋转不改几何
  const rot = session.rotateBlock({ cell: { x: 4, y: 1, z: 4 } });
  ok("旋转命令成功", rot.ok === true);
  ok("旋转后方块仍在", world.get(4, 1, 4) === BLOCK.PLANK);
  const urot = session.undo();
  ok("撤销旋转成功", urot.ok === true);
  ok("撤销旋转不会删掉方块", world.get(4, 1, 4) === BLOCK.PLANK);

  // 幂等：同一 opId 重复下发
  const cmd = createBuildCommand({
    type: BUILD_CMD.PLACE, opId: "dup-1", actor: "remote",
    x: 5, y: 1, z: 4, blockId: BLOCK.PLANK, baseVersion: session.revision
  });
  world.set(5, 0, 4, BLOCK.STONE, true);
  const a1 = session.applyRemote(cmd);
  ok("远端命令首次应用成功", a1.ok === true && a1.duplicate !== true);
  const a2 = session.applyRemote(cmd);
  ok("同 opId 重复命令被识别为重复", a2.ok === true && a2.duplicate === true);
  ok("重复命令没有二次写入", world.get(5, 1, 4) === BLOCK.PLANK && session.revision === a1.revision);
}

console.log(`ALL ENGINE3D BUILD RULES TESTS PASSED (${passed})`);
