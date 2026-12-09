// ============================================================
// ORBIT 3.0 · engine3d/physics
// 职责：碰撞与空间规则：AABB 对体素的碰撞解算、重力与地面检测、
// 台阶通行、水域边界、体素射线（DDA）。只回答空间问题，
// 不持有业务状态。纯逻辑（不依赖 three），可 Node 测试。
// 依赖方向：voxel、config（集中调参表）。
// 阶段：第 20.1 —— 真实实现（替换 20.0 骨架）；
//        20.3B —— 落地改 swept 连续检测、支撑面探测不再伪造接地、
//        台阶抬升信息对外可见（stepped: {lift, from, to, cell}）。
// ============================================================
import { BLOCK, isLiquid, isSolid } from "../voxel/index.mjs";
import { TUNING } from "../config/tuning.mjs";

// 注：本模块同时读取 config/tuning.mjs（20.3B 集中调参表）；config
// 目录不是 engine3d 的业务模块（无 MODULE 元数据），故不写进
// dependsOn，避免污染模块依赖图声明。
export const MODULE = Object.freeze({
  name: "physics",
  stage: "20.1",
  dependsOn: Object.freeze(["voxel"])
});

/** 重力加速度（单位/秒²，负值向下）—— 单一来源：TUNING.motion。 */
export const GRAVITY = TUNING.motion.gravity;
/** 终端下落速度。 */
export const TERMINAL_VELOCITY = TUNING.motion.terminalVelocity;
/** 可自动登上的最大落差（格）。 */
export const STEP_HEIGHT = TUNING.motion.stepHeight;
/** 台阶扫描步进（格）。 */
const STEP_SCAN_STEP = 0.25;
/** 支撑探针容差（格）：脚底下方该距离内存在支撑面即视为接地。 */
const SUPPORT_PROBE = 0.06;
/** 虚空兜底下沉余量（格）：夹在 killPlane 之下，保证引擎层能检测到。 */
const VOID_FLOOR = TUNING.voidGuard.killPlaneY - 0.5;

/**
 * 物理体：position 为脚底中心点（x,z 为中心，y 为脚底）。
 * halfWidth: 水平半宽；height: 总高。
 */
export function createBody(desc = {}) {
  const position = desc.position || { x: 0, y: 0, z: 0 };
  return {
    position: { x: position.x, y: position.y, z: position.z },
    velocity: { x: 0, y: 0, z: 0 },
    halfWidth: desc.halfWidth ?? 0.32,
    height: desc.height ?? 1.8,
    onGround: false,
    inWater: false
  };
}

function bodyBox(body) {
  const hw = body.halfWidth;
  return {
    minX: body.position.x - hw, maxX: body.position.x + hw,
    minY: body.position.y, maxY: body.position.y + body.height,
    minZ: body.position.z - hw, maxZ: body.position.z + hw
  };
}

/**
 * 水域规则（20.1，规则编号 W1）：角色不可进入水体。
 * - 液体方块对角色恒按固体阻挡（不会沉入水中）；
 * - 接地行走时另有「水面悬空防护」（见 stepBody）：脚底悬于
 *   水列上方且无实体支撑时，水平移动被回退——不能从岸边/桥面
 *   直接走到水面上空再坠落。跳跃落到水面会被承托在水面高度
 *   （防溺兜底），但接地防护会阻止其继续向水中移动，只能退回岸边。
 */
function blocksBody(world, x, y, z, body) {
  // 世界水平边界外按固体处理：有界世界不可走出（垂直方向不限制）
  if (x < 0 || z < 0 || x >= world.sizeX || z >= world.sizeZ) return true;
  const id = world.get(x, y, z);
  if (isSolid(id)) return true;
  if (isLiquid(id)) return true;
  return false;
}

/**
 * 支撑面搜索：脚印范围内、顶面落在 [minTop, maxTop] 区间的最高
 * 阻挡面顶面。找不到返回 null（= 脚下没有支撑面）。
 * 这是 20.3B 的关键修复点：旧实现只往下搜 2 格且找不到时会把
 * 角色「悬空且接地」，现在搜索区间由 swept 位移决定。
 * @param {number} minTop 允许的最低支撑面高度
 * @param {number} maxTop 允许的最高支撑面高度
 */
function supportTopBetween(world, body, minTop, maxTop) {
  const box = bodyBox(body);
  const x0 = Math.floor(box.minX), x1 = Math.floor(box.maxX);
  const z0 = Math.floor(box.minZ), z1 = Math.floor(box.maxZ);
  const yTop = Math.floor(maxTop);
  const yBottom = Math.floor(minTop);
  let best = null;
  for (let x = x0; x <= x1; x += 1) {
    for (let z = z0; z <= z1; z += 1) {
      for (let y = yTop; y >= yBottom; y -= 1) {
        if (!blocksBody(world, x, y, z, body)) continue;
        const top = y + 1;
        if (top > maxTop + 0.001) continue;
        if (top < minTop - 0.001) continue;
        if (best === null || top > best) best = top;
        break;
      }
    }
  }
  return best;
}

/** 抬升落点的支撑方块坐标（用于把台阶信息带给上层）。 */
function supportCell(world, body, top) {
  const box = bodyBox(body);
  const x0 = Math.floor(box.minX), x1 = Math.floor(box.maxX);
  const z0 = Math.floor(box.minZ), z1 = Math.floor(box.maxZ);
  const y = Math.floor(top) - 1;
  if (y < 0) return null;
  for (let x = x0; x <= x1; x += 1) {
    for (let z = z0; z <= z1; z += 1) {
      if (blocksBody(world, x, y, z, body)) return { x, y, z };
    }
  }
  return null;
}

/** 天花板：头顶上方最低的阻挡面下沿（用于顶头解算）。 */
function ceilingBottom(world, body, feetStart, limit) {
  const box = bodyBox(body);
  const x0 = Math.floor(box.minX), x1 = Math.floor(box.maxX);
  const z0 = Math.floor(box.minZ), z1 = Math.floor(box.maxZ);
  const yTop = Math.floor(limit);
  let best = null;
  for (let x = x0; x <= x1; x += 1) {
    for (let z = z0; z <= z1; z += 1) {
      for (let y = Math.floor(feetStart); y <= yTop; y += 1) {
        if (!blocksBody(world, x, y, z, body)) continue;
        if (best === null || y < best) best = y;
        break;
      }
    }
  }
  return best;
}

function collides(world, body) {
  const box = bodyBox(body);
  const x0 = Math.floor(box.minX), x1 = Math.floor(box.maxX);
  const y0 = Math.floor(box.minY), y1 = Math.floor(box.maxY);
  const z0 = Math.floor(box.minZ), z1 = Math.floor(box.maxZ);
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      for (let z = z0; z <= z1; z += 1) {
        if (!blocksBody(world, x, y, z, body)) continue;
        // 精确 AABB 相交（避免贴边误判）
        if (box.maxX > x && box.minX < x + 1 &&
            box.maxY > y && box.minY < y + 1 &&
            box.maxZ > z && box.minZ < z + 1) return true;
      }
    }
  }
  return false;
}

/**
 * 尝试水平移动（含台阶自动登高）。
 * @returns {{stepped: {lift:number, from:number, to:number, cell:object|null}|null}}
 *   stepped 非空表示本次移动发生了台阶抬升，cell 为落点支撑方块。
 */
export function moveHorizontal(world, body, dx, dz, { allowStep = true } = {}) {
  const none = { stepped: null };
  if (dx === 0 && dz === 0) return none;
  const startX = body.position.x;
  const startZ = body.position.z;
  const baseY = body.position.y;
  body.position.x += dx;
  body.position.z += dz;
  if (!collides(world, body)) return none;
  // 台阶尝试：扫描可抬升高度（以 STEP_SCAN_STEP 步进到 STEP_HEIGHT）
  if (allowStep) {
    for (let lift = STEP_SCAN_STEP; lift <= STEP_HEIGHT + 0.001; lift += STEP_SCAN_STEP) {
      body.position.y = baseY + lift;
      if (!collides(world, body)) {
        // 抬升点必须有落脚（正下方有阻挡体），避免爬上墙头
        body.position.y = baseY + lift - 0.5;
        const supported = collides(world, body);
        body.position.y = baseY + lift;
        if (supported) {
          return {
            stepped: {
              lift,
              from: baseY,
              to: baseY + lift,
              cell: supportCell(world, body, baseY + lift)
            }
          };
        }
      }
    }
    body.position.y = baseY;
  }
  // 整体失败：分轴重试（沿墙滑动）
  body.position.x = startX + dx;
  body.position.z = startZ;
  if (collides(world, body)) body.position.x = startX;
  body.position.z = startZ + dz;
  if (collides(world, body)) body.position.z = startZ;
  return none;
}

/**
 * 推进物理体一步：施加重力（可关）、水平移动（台阶/滑墙）、
 * 垂直解算（swept 连续检测：落地吸附 / 顶头）。
 * wishVelocity 为期望水平速度（单位/秒），由角色控制器给出；
 * 本函数负责把它解算为不穿模的实际位移。
 * @param {object} [opts]
 * @param {boolean} [opts.gravity=true] 是否施加重力
 * @param {boolean} [opts.allowStep=true] 是否允许台阶抬升
 *   （自动跳那一帧需关闭，避免「瞬时抬升」与真实起跳叠加）
 * @returns {{stepped: {lift:number, from:number, to:number, cell:object|null}|null}}
 */
export function stepBody(world, body, dt, wishVelocity, { gravity = true, allowStep = true } = {}) {
  if (gravity) {
    body.velocity.y = Math.max(TERMINAL_VELOCITY, body.velocity.y + GRAVITY * dt);
  }
  const wasGrounded = body.onGround;
  const prevX = body.position.x;
  const prevZ = body.position.z;
  // 台阶抬升只在「接地状态」下允许：空中若遇到 ≤1 格的障碍，
  // 抬升会变成瞬移（破坏「单帧位移 < 1 格」与空中姿态）。
  // 空中跨越由角色控制器的自动跳（真实起跳）负责。
  const moved = moveHorizontal(world, body, (wishVelocity.x || 0) * dt, (wishVelocity.z || 0) * dt,
    { allowStep: allowStep && wasGrounded });
  const stepped = moved.stepped;
  // 水面悬空防护（规则 W1）：接地状态下，若新位置的中心列是水列
  // 且脚底低于「水面+可登台阶高度」，说明正试图走到水面上空——
  // 回退本次水平移动（桥面列顶层是木板而非水，不受影响；已经
  // 站在水面上时，向岸边方向的移动不受此防护拦截，可退回）。
  if (wasGrounded && (body.position.x !== prevX || body.position.z !== prevZ)) {
    const cx = Math.floor(body.position.x), cz = Math.floor(body.position.z);
    if (world.isWaterColumn(cx, cz)) {
      const waterSurface = world.columnTop(cx, cz) + 1;
      if (body.position.y < waterSurface + STEP_HEIGHT) {
        // 前缘列：移动方向上脚印前方的列。前缘仍是水 -> 回退；
        // 前缘是陆地（正逃向岸边）-> 放行，保证落水可退回。
        const leadX = Math.floor(body.position.x + Math.sign(body.position.x - prevX) * (body.halfWidth + 0.15));
        const leadZ = Math.floor(body.position.z + Math.sign(body.position.z - prevZ) * (body.halfWidth + 0.15));
        if (world.isWaterColumn(leadX, leadZ)) {
          body.position.x = prevX;
          body.position.z = prevZ;
        }
      }
    }
  }
  // 垂直移动：swept 连续检测（20.3B）。
  // 旧实现只检测位移终点，大 dt 会直接穿过薄平台；现在下落时在
  // [目标高度, 起始高度] 区间内连续扫描支撑面，命中即吸附。
  const dy = body.velocity.y * dt;
  body.onGround = false;
  if (dy < 0) {
    const feetStart = body.position.y;
    const targetY = feetStart + dy;
    const top = supportTopBetween(world, body, targetY, feetStart);
    if (top !== null) {
      // 精确落点：吸附到支撑面顶面（无残差浮空）
      body.position.y = top;
      body.onGround = true;
      body.velocity.y = 0;
    } else {
      // 脚下没有支撑面 —— 保持下落，绝不伪造接地。
      body.position.y = targetY;
    }
  } else if (dy > 0) {
    const feetStart = body.position.y;
    const targetY = feetStart + dy;
    const ceil = ceilingBottom(world, body, feetStart, targetY + body.height);
    const maxFeet = ceil !== null ? ceil - body.height : Infinity;
    if (maxFeet < targetY && maxFeet > feetStart) {
      // 顶头：停在天花板下方
      body.position.y = maxFeet;
      body.velocity.y = 0;
    } else {
      body.position.y = targetY;
    }
  }
  // 支撑探针：脚下 SUPPORT_PROBE 内确有支撑面才置接地——
  // 保证静止/行走时接地状态逐帧稳定，同时不再把侧墙误判为接地。
  if (!body.onGround && body.velocity.y <= 0) {
    const probe = body.position.y;
    const top = supportTopBetween(world, body, probe - SUPPORT_PROBE, probe + 0.001);
    if (top !== null) {
      body.position.y = top;
      body.onGround = true;
      if (body.velocity.y < 0) body.velocity.y = 0;
    }
  }
  // 世界边界兜底：不允许离开世界范围（与 terrain 的边界石埂双保险）
  body.position.x = Math.min(world.sizeX - body.halfWidth - 0.01, Math.max(body.halfWidth + 0.01, body.position.x));
  body.position.z = Math.min(world.sizeZ - body.halfWidth - 0.01, Math.max(body.halfWidth + 0.01, body.position.z));
  // 虚空兜底（最后一道防线）：只防 NaN / 无限下落，不伪造接地。
  // 跌出地图的完整恢复由引擎层 resolveVoidFall + character.teleport
  // 负责（见 TUNING.voidGuard）。
  if (!Number.isFinite(body.position.y)) body.position.y = 0;
  if (!Number.isFinite(body.velocity.y)) body.velocity.y = 0;
  if (body.position.y < VOID_FLOOR) {
    body.position.y = VOID_FLOOR;
    body.velocity.y = 0;
  }
  // 水面承托状态标记（被兜底承托在水面上时为 true，供 UI/动画提示）
  const ccx = Math.floor(body.position.x), ccz = Math.floor(body.position.z);
  body.inWater = world.isWaterColumn(ccx, ccz) &&
    body.position.y <= world.columnTop(ccx, ccz) + 1.01;
  return { stepped };
}

/** 20.0 骨架接口兼容：批量推进。 */
export function stepPhysics(world, bodies, dt) {
  for (const body of bodies) stepBody(world, body, dt, body.velocity);
}

/**
 * 体素射线检测（Amanatides & Woo DDA）。
 * @returns {null | {x,y,z, nx,ny,nz, distance, blockId}}
 * 命中方块坐标与命中面法线；液体可选是否命中（拾取地面时通常
 * 忽略液体，镜头避障只认实体）。
 */
export function raycast(world, origin, direction, maxDistance, { hitLiquid = false } = {}) {
  const len = Math.hypot(direction.x, direction.y, direction.z) || 1;
  const dx = direction.x / len, dy = direction.y / len, dz = direction.z / len;
  let x = Math.floor(origin.x), y = Math.floor(origin.y), z = Math.floor(origin.z);
  const stepX = dx > 0 ? 1 : -1, stepY = dy > 0 ? 1 : -1, stepZ = dz > 0 ? 1 : -1;
  const tDeltaX = dx !== 0 ? Math.abs(1 / dx) : Infinity;
  const tDeltaY = dy !== 0 ? Math.abs(1 / dy) : Infinity;
  const tDeltaZ = dz !== 0 ? Math.abs(1 / dz) : Infinity;
  const fracX = origin.x - x, fracY = origin.y - y, fracZ = origin.z - z;
  let tMaxX = dx !== 0 ? (dx > 0 ? 1 - fracX : fracX) * tDeltaX : Infinity;
  let tMaxY = dy !== 0 ? (dy > 0 ? 1 - fracY : fracY) * tDeltaY : Infinity;
  let tMaxZ = dz !== 0 ? (dz > 0 ? 1 - fracZ : fracZ) * tDeltaZ : Infinity;
  let nx = 0, ny = 0, nz = 0, t = 0;
  for (let i = 0; i < 256; i += 1) {
    const id = world.get(x, y, z);
    if (id !== BLOCK.AIR && (isSolid(id) || (hitLiquid && isLiquid(id)))) {
      return { x, y, z, nx, ny, nz, distance: t, blockId: id };
    }
    if (tMaxX < tMaxY && tMaxX < tMaxZ) {
      x += stepX; t = tMaxX; tMaxX += tDeltaX; nx = -stepX; ny = 0; nz = 0;
    } else if (tMaxY < tMaxZ) {
      y += stepY; t = tMaxY; tMaxY += tDeltaY; nx = 0; ny = -stepY; nz = 0;
    } else {
      z += stepZ; t = tMaxZ; tMaxZ += tDeltaZ; nx = 0; ny = 0; nz = -stepZ;
    }
    if (t > maxDistance) return null;
  }
  return null;
}
