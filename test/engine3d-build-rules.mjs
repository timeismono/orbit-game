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
  cascadeRemoval, targetCellFromHit, actorOverlapsCell,
  ATTACH_DIRS, SUPPORT_DIRS, hasNeighborSupport, hasSupport,
  distanceToCell, withinReach, isOccluded, raycastIgnore,
  registerIndestructible, unregisterIndestructible, BUILD_MESSAGES,
  PICK_PURPOSE, hitLiquidForPurpose, pickPurposeForTool, pickRayOptions, pickCell
} from "../src/engine3d/building/rules.mjs";
import {
  BUILD_CMD, BUILD_PROTOCOL_VERSION, LEGACY_PROTOCOL_VERSIONS,
  createBuildCommand, serializeCommand, parseCommand,
  commandHash, CommandLedger, validateBuildCommand
} from "../src/engine3d/building/protocol.mjs";
import { BuildSession, BUILD_TOOL, isBuildTool } from "../src/engine3d/building/session.mjs";
import { TUNING } from "../src/engine3d/config/tuning.mjs";

let passed = 0;
function ok(name, cond) {
  if (cond) { passed += 1; return; }
  throw new Error(`FAIL: ${name}`);
}
/** 浮点近似相等断言。 */
function eq0(name, actual, expected, eps = 1e-6) {
  ok(name, Math.abs(actual - expected) <= eps);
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
  ok("序列化含协议版本", s.startsWith(BUILD_PROTOCOL_VERSION));
  ok("协议版本已升到 v2", BUILD_PROTOCOL_VERSION === "orbit3d-build/v2");
  ok("保留 v1 作为兼容版本", LEGACY_PROTOCOL_VERSIONS.includes("orbit3d-build/v1"));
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
  world.set(1, 1, 3, BLOCK.STONE, true);   // 给命令格 (1,2,3) 补一个依附方块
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

// ============================================================
// 六面放置（规格第五节 + 第八节）
// ============================================================
{
  ok("ATTACH_DIRS 为六面", ATTACH_DIRS.length === 6);
  ok("ATTACH_DIRS 含正上方", ATTACH_DIRS.some((d) => d.x === 0 && d.y === 1 && d.z === 0));
  ok("SUPPORT_DIRS 仍是旧语义（不含正上方）", SUPPORT_DIRS.length === 5 && !SUPPORT_DIRS.some((d) => d.y === 1));

  const world = makeWorld();
  world.set(5, 3, 5, BLOCK.STONE, true);

  // 点方块底面 -> 目标格在方块下方（该格上方即方块）-> 允许放置
  const under = canPlace(world, { x: 5, y: 2, z: 5 }, BLOCK.PLANK);
  ok("点底面在下方可以建造", under.ok === true);
  // 点侧面 -> 横向延伸
  const side = canPlace(world, { x: 6, y: 3, z: 5 }, BLOCK.PLANK);
  ok("点侧面可以横向延伸", side.ok === true);
  const side2 = canPlace(world, { x: 4, y: 3, z: 5 }, BLOCK.PLANK);
  ok("点侧面另一侧也可以延伸", side2.ok === true);
  // 点顶面 -> 向上堆叠
  const above = canPlace(world, { x: 5, y: 4, z: 5 }, BLOCK.PLANK);
  ok("点顶面可以向上堆叠", above.ok === true);

  // 旧语义 vs 新语义
  ok("旧语义：下方无实体时 hasSupport=false", hasSupport(world, 5, 2, 5) === false);
  ok("六面语义：上方相邻有实体 hasNeighborSupport=true", hasNeighborSupport(world, 5, 2, 5) === true);
  ok("六面语义：完全孤立格无依附", hasNeighborSupport(world, 9, 4, 9) === false);

  // 桥梁（横向连排）
  world.set(6, 3, 5, BLOCK.STONE, true);
  ok("桥梁可以逐格延伸", canPlace(world, { x: 7, y: 3, z: 5 }, BLOCK.PLANK).ok === true);
  // 悬挑 / 屋顶（在已有方块上方挂一排）
  world.set(5, 4, 5, BLOCK.STONE, true);
  ok("悬挑（屋檐）可以建造", canPlace(world, { x: 6, y: 4, z: 5 }, BLOCK.PLANK).ok === true);
  ok("屋顶可以建造", canPlace(world, { x: 5, y: 5, z: 5 }, BLOCK.PLANK).ok === true);
  // 倒置阶梯：上 -> 右 -> 上
  world.set(6, 4, 5, BLOCK.STONE, true);
  ok("倒置阶梯第一段可以建造", canPlace(world, { x: 6, y: 5, z: 5 }, BLOCK.PLANK).ok === true);
  world.set(6, 5, 5, BLOCK.STONE, true);
  ok("倒置阶梯第二段可以建造", canPlace(world, { x: 7, y: 5, z: 5 }, BLOCK.PLANK).ok === true);

  // 虚空放置被拒
  const voidCell = canPlace(world, { x: 9, y: 4, z: 9 }, BLOCK.PLANK);
  ok("虚空放置被拒（NO_SUPPORT）", voidCell.ok === false && voidCell.code === "NO_SUPPORT");
  const diagonal = canPlace(world, { x: 7, y: 4, z: 7 }, BLOCK.PLANK);
  ok("只有对角相邻也算虚空（NO_SUPPORT）", diagonal.ok === false && diagonal.code === "NO_SUPPORT");
}

// ============================================================
// 距离与遮挡（规格第四节）
// ============================================================
{
  const world = makeWorld();
  world.set(5, 3, 5, BLOCK.STONE, true);

  // 纯函数：水平 / 垂直距离
  eq0("水平距离为 3 格", distanceToCell({ x: 0.5, y: 0.5, z: 0.5 }, { x: 3, y: 0, z: 0 }), 3);
  eq0("垂直距离为 3 格", distanceToCell({ x: 0.5, y: 0.5, z: 0.5 }, { x: 0, y: 3, z: 0 }), 3);
  ok("垂直权重生效", distanceToCell({ x: 0.5, y: 0.5, z: 0.5 }, { x: 0, y: 3, z: 0 }, 2) === 6);
  ok("距离边界：正好 5 格可达", withinReach({ x: 0.5, y: 1.5, z: 0.5 }, { x: 5, y: 1, z: 0 }, 5) === true);
  ok("距离边界：超出 5 格不可达", withinReach({ x: 0.5, y: 1.5, z: 0.5 }, { x: 5, y: 1, z: 0 }, 4.99) === false);

  // 放置距离：默认 TUNING.range.place = 5
  const near = canPlace(world, { x: 6, y: 3, z: 5 }, BLOCK.PLANK, { origin: { x: 5.5, y: 3, z: 5.5 } });
  ok("近距离放置允许", near.ok === true);
  const far = canPlace(world, { x: 6, y: 3, z: 5 }, BLOCK.PLANK, { origin: { x: 15.5, y: 3, z: 5.5 } });
  ok("超距放置被拒（OUT_OF_REACH）", far.ok === false && far.code === "OUT_OF_REACH");
  ok("超距放置使用远端文案", far.reason === TUNING.range.messages.placeTooFar);
  // 垂直方向同样受限
  const high = canPlace(world, { x: 5, y: 6, z: 5 }, BLOCK.PLANK, { origin: { x: 5.5, y: 0.5, z: 5.5 } });
  ok("垂直超距放置被拒", high.ok === false && high.code === "OUT_OF_REACH");
  // 不传 origin -> 不做距离判定（降级兼容）
  const noOrigin = canPlace(world, { x: 6, y: 3, z: 5 }, BLOCK.PLANK);
  ok("未传 origin 时不做距离判定", noOrigin.ok === true);

  // 拆除距离：默认 TUNING.range.remove = 4
  const rw = makeWorld();
  rw.set(0, 4, 0, BLOCK.STONE, true);
  rw.set(0, 5, 0, BLOCK.STONE, true);
  const rmOk = canRemove(rw, { x: 0, y: 4, z: 0 }, { origin: { x: 0.5, y: 0.5, z: 0.5 } });
  ok("距离正好 4 格可以拆除", rmOk.ok === true);
  const rmFar = canRemove(rw, { x: 0, y: 5, z: 0 }, { origin: { x: 0.5, y: 0.5, z: 0.5 } });
  ok("超出 4 格拆除被拒", rmFar.ok === false && rmFar.code === "OUT_OF_REACH");
  ok("超距拆除使用远端文案", rmFar.reason === TUNING.range.messages.removeTooFar);
}

// ============================================================
// 遮挡（穿墙拆除被拒）
// ============================================================
{
  const world = makeWorld();
  world.set(4, 1, 1, BLOCK.STONE, true);   // 目标
  const origin = { x: 1.5, y: 1, z: 1.5 };
  ok("无遮挡时目标可见", isOccluded(world, origin, { x: 4, y: 1, z: 1 }) === false);
  world.set(3, 1, 1, BLOCK.STONE, true);   // 墙
  ok("有墙时目标被遮挡", isOccluded(world, origin, { x: 4, y: 1, z: 1 }) === true);
  const blocked = canRemove(world, { x: 4, y: 1, z: 1 }, { origin });
  ok("穿墙拆除被拒（OCCLUDED）", blocked.ok === false && blocked.code === "OCCLUDED");
  ok("遮挡使用遮挡文案", blocked.reason === TUNING.range.messages.occluded);
  // 放置默认不要求视线（requireLineOfSightForPlace = false）
  const placeThroughWall = canPlace(world, { x: 5, y: 1, z: 1 }, BLOCK.PLANK, { origin });
  ok("放置默认不因遮挡被拒", placeThroughWall.code !== "OCCLUDED");
  // 显式要求视线时放置也会被拒
  const placeNeedLos = canPlace(world, { x: 5, y: 1, z: 1 }, BLOCK.PLANK, { origin, requireLineOfSight: true });
  ok("显式要求视线时放置被拒", placeNeedLos.ok === false && placeNeedLos.code === "OCCLUDED");
  // 相机看得见但角色够不到 -> 距离判定优先（不是相机位置）
  const farBlock = makeWorld();
  farBlock.set(12, 1, 12, BLOCK.STONE, true);
  const far = canRemove(farBlock, { x: 12, y: 1, z: 12 }, { origin: { x: 1.5, y: 1, z: 1.5 } });
  ok("角色太远时即便看得见也拆不了", far.ok === false && far.code === "OUT_OF_REACH");

  // 回归：视线射线必须从「眼高」出发，而不是脚底。
  // 角色站在 1 格高的台阶上时，从脚底出发的射线会立刻钻进脚下那块
  // 支撑方块 → 身边所有地面方块都被误判 OCCLUDED → 拆除永远点不动。
  const step = makeWorld();
  step.set(2, 0, 0, BLOCK.STONE, true);    // 角色脚下的支撑方块
  step.set(1, 0, 1, BLOCK.STONE, true);    // 斜前方一格的地面方块（拆除目标）
  const feet = { x: 2.5, y: 1, z: 0.5 };   // 脚底（站在台阶顶面 y=1）
  ok("站在台阶上时斜前方的地面方块可见",
    isOccluded(step, feet, { x: 1, y: 0, z: 1 }) === false);
  const stepRemove = canRemove(step, { x: 1, y: 0, z: 1 }, { origin: feet, requireLineOfSight: true });
  ok("站在台阶上时可以拆除斜前方的地面方块",
    stepRemove.ok === true, JSON.stringify(stepRemove));
  // 但脚下正下方那块本身是「先抵达目标格」-> 视为可见（可以拆掉脚下的方块）
  const under = canRemove(step, { x: 2, y: 0, z: 0 }, { origin: feet, requireLineOfSight: true });
  ok("脚下正下方的方块可以拆掉（先抵达目标格视为可见）",
    under.ok === true, JSON.stringify(under));
}

// ============================================================
// 20.3B-01：视线假阳性回归（站高处 / 台阶 / 矮墙）
// 根因：射线从眼高射向「目标格中心」，角色站在 1 格高的方块上时，
//       自己脚下那块支撑方块（同一竖直列）先被命中 -> 身边所有地面
//       方块都被判 OCCLUDED -> 「有时能拆有时不能拆」。
// 修法：① 忽略与角色同一竖直列（x 与 z 都相同）的格；
//       ② 视线终点用目标格内离角色最近的那个点（钳制在 AABB 内）。
// ============================================================
{
  // ① 站在 1 格高方块上 -> 斜前方地面方块可见且可拆
  const stand = makeWorld();
  stand.set(4, 0, 4, BLOCK.STONE, true);      // 角色脚下的支撑方块（同一列）
  stand.set(5, 0, 5, BLOCK.STONE, true);      // 斜前方一格的地面方块（拆除目标）
  stand.set(4, 1, 4, BLOCK.STONE, true);      // 角色头顶（同一列，不该遮挡）
  const feet = { x: 4.5, y: 1, z: 4.5 };
  ok("站高处：斜前方地面方块不判遮挡",
    isOccluded(stand, feet, { x: 5, y: 0, z: 5 }) === false);
  const standRemove = canRemove(stand, { x: 5, y: 0, z: 5 }, { origin: feet, requireLineOfSight: true });
  ok("站高处：斜前方地面方块可拆", standRemove.ok === true, JSON.stringify(standRemove));

  // ② 脚下正下方那块（先抵达目标格）视为可见可拆
  const under = canRemove(stand, { x: 4, y: 0, z: 4 }, { origin: feet, requireLineOfSight: true });
  ok("站高处：脚下正下方的方块可拆", under.ok === true, JSON.stringify(under));

  // ③ 不同列的墙仍然遮挡（不得因放宽规则导致穿墙拆除）
  const wall = makeWorld();
  wall.set(4, 0, 4, BLOCK.STONE, true);      // 角色脚下的支撑方块（同一列）
  wall.set(6, 0, 4, BLOCK.STONE, true);      // 挡在中间 different 列的墙
  wall.set(6, 1, 4, BLOCK.STONE, true);
  wall.set(7, 0, 4, BLOCK.STONE, true);      // 墙后的目标
  const blocked = canRemove(wall, { x: 7, y: 0, z: 4 }, { origin: feet, requireLineOfSight: true });
  ok("站高处：不同列的墙仍然遮挡",
    isOccluded(wall, feet, { x: 7, y: 0, z: 4 }) === true);
  ok("站高处：穿墙拆除被拒（OCCLUDED）",
    blocked.ok === false && blocked.code === "OCCLUDED", JSON.stringify(blocked));
  // 同一列的支撑方块不参与遮挡判定（站高处时脚下那列不再是障碍）
  ok("站高处：同一列的支撑方块不算遮挡",
    isOccluded(wall, feet, { x: 4, y: 0, z: 4 }) === false);

  // 同一列的高墙不遮挡（角色贴着它站，拆它自己那一列的目标）
  const column = makeWorld();
  column.set(4, 0, 4, BLOCK.STONE, true);
  column.set(4, 1, 4, BLOCK.STONE, true);
  column.set(4, 0, 5, BLOCK.STONE, true);
  ok("同一列的方块不算遮挡",
    isOccluded(column, feet, { x: 4, y: 0, z: 5 }) === false);

  // ignoreColumn=false 时恢复旧口径（整列实体都算遮挡）
  const strict = isOccluded(column, feet, { x: 4, y: 0, z: 5 }, { ignoreColumn: false });
  ok("ignoreColumn=false 时同列实体也算遮挡", strict === true);
}

// ============================================================
// 20.3B-01：可拆白名单复核（逐 id）
// 结论：
//   grass/dirt/stone/sand/plank/snow/farmland_dry/farmland_wet/
//   stone_brick/moss_rock/stone_path/grass_slope/stone_steps -> 可拆
//   water -> LIQUID（不可拆）；air -> EMPTY（不可拆）；bedrock -> INDESTRUCTIBLE
// ============================================================
{
  const removable = [
    BLOCK.GRASS, BLOCK.DIRT, BLOCK.STONE, BLOCK.SAND, BLOCK.PLANK,
    BLOCK.SNOW, BLOCK.FARMLAND_DRY, BLOCK.FARMLAND_WET,
    BLOCK.STONE_BRICK, BLOCK.MOSS_ROCK,
    BLOCK.STONE_PATH, BLOCK.GRASS_SLOPE, BLOCK.STONE_STEPS
  ];
  for (const id of removable) {
    const w = makeWorld();
    w.set(4, 1, 4, id, true);
    const r = canRemove(w, { x: 4, y: 1, z: 4 }, { origin: { x: 4.5, y: 1, z: 4.5 } });
    ok(`普通方块 ${id} 可拆`, r.ok === true, JSON.stringify(r));
  }
  const w2 = makeWorld();
  w2.set(4, 1, 4, BLOCK.WATER, true);
  ok("水体不可拆（LIQUID）",
    canRemove(w2, { x: 4, y: 1, z: 4 }).code === "LIQUID");
  ok("空格不可拆（EMPTY）",
    canRemove(w2, { x: 5, y: 1, z: 4 }).code === "EMPTY");
}

// ============================================================
// 不可破坏方块（基岩）
// ============================================================
{
  const world = makeWorld();
  world.set(2, 1, 2, BLOCK.BEDROCK, true);
  const rm = canRemove(world, { x: 2, y: 1, z: 2 });
  ok("基岩不可拆（INDESTRUCTIBLE）", rm.ok === false && rm.code === "INDESTRUCTIBLE");
  ok("基岩不可建造", canPlace(world, { x: 3, y: 1, z: 2 }, BLOCK.BEDROCK).code === "BLOCK_NOT_BUILDABLE");
  ok("基岩层（y<1）受保护", canPlace(world, { x: 3, y: 0, z: 3 }, BLOCK.PLANK).code === "PROTECTED");
  ok("基岩不参与级联", cascadeRemoval(world, { x: 2, y: 1, z: 2 }).length === 0);

  // 级联不误伤不可破坏方块：拆除它上方的方块，基岩仍在
  world.set(2, 2, 2, BLOCK.PLANK, true);
  const chain = cascadeRemoval(world, { x: 2, y: 2, z: 2 });
  ok("级联不连带不可破坏方块", !chain.some((c) => c.x === 2 && c.y === 1 && c.z === 2));
  ok("级联清掉可拆的悬空方块", chain.some((c) => c.x === 2 && c.y === 2 && c.z === 2));

  // 覆盖表（防御式识别：字段不存在时视为可破坏）
  registerIndestructible(BLOCK.STONE);
  try {
    world.set(4, 1, 4, BLOCK.STONE, true);
    const rm2 = canRemove(world, { x: 4, y: 1, z: 4 });
    ok("被标记不可破坏的方块不可拆", rm2.ok === false && rm2.code === "INDESTRUCTIBLE");
    ok("被标记不可破坏的方块不进级联", cascadeRemoval(world, { x: 4, y: 1, z: 4 }).length === 0);
  } finally {
    unregisterIndestructible(BLOCK.STONE);
  }
  ok("取消标记后恢复可拆", canRemove(world, { x: 4, y: 1, z: 4 }).ok === true);
}

// ============================================================
// 协议 v2：新增校验码 + 旧版本兼容
// ============================================================
{
  const world = makeWorld();
  world.set(2, 1, 2, BLOCK.BEDROCK, true);
  world.set(1, 1, 3, BLOCK.STONE, true);

  const rmCmd = createBuildCommand({
    type: BUILD_CMD.REMOVE, opId: "rm-bedrock", actor: "local",
    x: 2, y: 1, z: 2, blockId: BLOCK.BEDROCK, baseVersion: 0
  });
  const rmv = validateBuildCommand(rmCmd, { world, allowedBlocks: buildableBlockIds(), revision: 0 });
  ok("协议拦截拆除基岩", rmv.ok === false && rmv.code === "INDESTRUCTIBLE");

  const protCmd = createBuildCommand({
    type: BUILD_CMD.PLACE, opId: "place-bedrock-layer", actor: "local",
    x: 3, y: 0, z: 3, blockId: BLOCK.PLANK, baseVersion: 0
  });
  const protv = validateBuildCommand(protCmd, { world, allowedBlocks: buildableBlockIds(), revision: 0 });
  ok("协议拦截基岩层建造", protv.ok === false && protv.code === "PROTECTED");

  const farCmd = createBuildCommand({
    type: BUILD_CMD.PLACE, opId: "place-far", actor: "local",
    x: 2, y: 2, z: 2, blockId: BLOCK.PLANK, baseVersion: 0
  });
  const farv = validateBuildCommand(farCmd, {
    world, allowedBlocks: buildableBlockIds(), revision: 0,
    actorPosition: { x: 14.5, y: 1, z: 14.5 }
  });
  ok("协议拦截超距放置", farv.ok === false && farv.code === "OUT_OF_REACH");

  // 支撑校验：不再依赖调用方是否传 supportOk
  const noSupport = createBuildCommand({
    type: BUILD_CMD.PLACE, opId: "place-void", actor: "local",
    x: 9, y: 4, z: 9, blockId: BLOCK.PLANK, baseVersion: 0
  });
  const voidv = validateBuildCommand(noSupport, { world, allowedBlocks: buildableBlockIds(), revision: 0 });
  ok("协议自行判定支撑（不传 supportOk 也拦截）", voidv.ok === false && voidv.code === "NO_SUPPORT");
  const forced = validateBuildCommand(noSupport, {
    world, allowedBlocks: buildableBlockIds(), revision: 0, supportOk: true
  });
  ok("显式 supportOk=true 时放行", forced.ok === true);

  // v1 旧命令仍可解析、可校验
  const v1Line = ["orbit3d-build/v1", "op-legacy", "place", "local", "0", "0", "1", "2", "3",
    String(BLOCK.PLANK), "0,1,0", "0", "-", "", "1000"].join("|");
  const parsedV1 = parseCommand(v1Line);
  ok("v1 旧命令仍可解析", parsedV1.ok === true && parsedV1.command.protocol === "orbit3d-build/v1");
  const v1World = makeWorld();
  v1World.set(1, 1, 3, BLOCK.STONE, true);
  const v1v = validateBuildCommand(parsedV1.command, {
    world: v1World, allowedBlocks: buildableBlockIds(), revision: 0
  });
  ok("v1 旧命令仍可通过校验", v1v.ok === true);
}

// ============================================================
// 会话：角色位置作为距离基准
// ============================================================
{
  const world = makeWorld();
  world.set(4, 0, 4, BLOCK.STONE, true);
  world.set(12, 0, 12, BLOCK.STONE, true);
  const session = new BuildSession({ world, actorId: "local" });

  // 未接线角色位置 -> 跳过距离判定（保持旧行为）
  const freePlace = session.place({ cell: { x: 4, y: 1, z: 4 }, blockId: BLOCK.PLANK });
  ok("未设置角色位置时不做距离判定", freePlace.ok === true);

  session.setActorOrigin({ x: 12.5, y: 1, z: 12.5 });
  ok("可读取角色位置", session.getActorOrigin().x === 12.5);
  const farPlace = session.place({ cell: { x: 4, y: 2, z: 4 }, blockId: BLOCK.PLANK });
  ok("会话放置返回 OUT_OF_REACH", farPlace.ok === false && farPlace.code === "OUT_OF_REACH");
  const farPreview = session.previewPlace({ x: 4, y: 2, z: 4 }, BLOCK.PLANK);
  ok("会话预览同样返回 OUT_OF_REACH", farPreview.ok === false && farPreview.code === "OUT_OF_REACH");
  const farRemove = session.remove({ cell: { x: 4, y: 0, z: 4 } });
  ok("会话拆除返回 OUT_OF_REACH", farRemove.ok === false && farRemove.code === "OUT_OF_REACH");
  const farRemovePreview = session.previewRemove({ x: 4, y: 0, z: 4 });
  ok("会话拆除预览返回 OUT_OF_REACH", farRemovePreview.ok === false && farRemovePreview.code === "OUT_OF_REACH");

  // 走近之后可以操作
  session.setActorOrigin({ x: 11.5, y: 1, z: 11.5 });
  const nearRemove = session.remove({ cell: { x: 12, y: 0, z: 12 } });
  ok("走近后可以拆除", nearRemove.ok === true);
}

// ---------- 20.3B-02：拾取用途语义（拆除取样时水面永远不是命中面） ----------
{
  ok("放置用途常量", PICK_PURPOSE.PLACE === "place");
  ok("拆除用途常量", PICK_PURPOSE.REMOVE === "remove");
  ok("放置用途把水当命中面", hitLiquidForPurpose(PICK_PURPOSE.PLACE) === true);
  ok("拆除用途不把水当命中面", hitLiquidForPurpose(PICK_PURPOSE.REMOVE) === false);
  ok("remove 工具 -> 拆除用途", pickPurposeForTool("remove") === PICK_PURPOSE.REMOVE);
  ok("place 工具 -> 放置用途", pickPurposeForTool("place") === PICK_PURPOSE.PLACE);
  ok("rotate 工具 -> 放置用途", pickPurposeForTool("rotate") === PICK_PURPOSE.PLACE);
  ok("拆除用途强制不把水当命中面（显式 true 也无效）",
    pickRayOptions(PICK_PURPOSE.REMOVE, { hitLiquid: true }).hitLiquid === false);
  ok("放置用途可显式关闭水体命中",
    pickRayOptions(PICK_PURPOSE.PLACE, { hitLiquid: false }).hitLiquid === false);
  ok("拾取默认最大距离 60", pickRayOptions().maxDistance === 60);

  const world = makeWorld();
  world.set(5, 2, 5, BLOCK.WATER, true);   // 水面在上
  world.set(5, 1, 5, BLOCK.STONE, true);   // 方块在水下
  const down = { x: 0, y: -1, z: 0 };
  const from = { x: 5.5, y: 4, z: 5.5 };
  const placeHit = pickCell(world, from, down, { purpose: PICK_PURPOSE.PLACE });
  ok("放置取样命中水面", placeHit !== null && placeHit.blockId === BLOCK.WATER);
  const removeHit = pickCell(world, from, down, { purpose: PICK_PURPOSE.REMOVE });
  ok("拆除取样穿过水面命中水面后的方块",
    removeHit !== null && removeHit.blockId === BLOCK.STONE);
  ok("水面后的方块本身可拆", canRemove(world, { x: 5, y: 1, z: 5 }).ok === true);
  ok("水体本身不可拆", canRemove(world, { x: 5, y: 2, z: 5 }).code === "LIQUID");
}

// ---------- 20.3B-02：会话的工具 / 模式耦合校验 ----------
{
  const world = makeWorld();
  const session = new BuildSession({ world, actorId: "local" });
  ok("place 是合法工具", isBuildTool("place") === true);
  ok("remove 是合法工具", isBuildTool("remove") === true);
  ok("rotate 是合法工具", isBuildTool("rotate") === true);
  ok("非法工具名不被接受", isBuildTool("dig") === false);
  ok("非字符串工具名不被接受", isBuildTool(7) === false);

  ok("切到 remove", session.setTool(BUILD_TOOL.REMOVE) === true);
  ok("切到 place", session.setTool(BUILD_TOOL.PLACE) === true);
  ok("切到 rotate", session.setTool(BUILD_TOOL.ROTATE) === true);
  ok("tool 始终与最后一次一致", session.tool === BUILD_TOOL.ROTATE);

  ok("非法工具名被拒绝", session.setTool("dig") === false);
  ok("非法工具名不改变现状", session.tool === BUILD_TOOL.ROTATE);
  ok("null 工具名被拒绝", session.setTool(null) === false);
  ok("undefined 工具名被拒绝", session.setTool(undefined) === false);
  ok("空串工具名被拒绝", session.setTool("") === false);
  ok("被拒绝后 tool 不变", session.tool === BUILD_TOOL.ROTATE);

  const state = session.operationState();
  ok("operationState 带 tool", state.tool === BUILD_TOOL.ROTATE);
  ok("operationState 带 blockId", typeof state.blockId === "number");
  ok("operationState 带 rot", typeof state.rot === "number");
  ok("operationState 带 revision", state.revision === session.revision);
  state.tool = "hacked";
  ok("operationState 是只读副本", session.tool === BUILD_TOOL.ROTATE);
}

console.log(`ALL ENGINE3D BUILD RULES TESTS PASSED (${passed})`);
