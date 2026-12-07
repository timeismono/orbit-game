// ============================================================
// ORBIT 3.0 · engine3d/physics
// 职责：碰撞与空间规则：AABB 对体素的碰撞解算、重力与地面检测、
// 台阶通行、水域边界、体素射线（DDA）。只回答空间问题，
// 不持有业务状态。纯逻辑（不依赖 three），可 Node 测试。
// 依赖方向：voxel。
// 阶段：第 20.1 —— 真实实现（替换 20.0 骨架）。
// ============================================================
import { BLOCK, isLiquid, isSolid } from "../voxel/index.mjs";

export const MODULE = Object.freeze({
  name: "physics",
  stage: "20.1",
  dependsOn: Object.freeze(["voxel"])
});

export const GRAVITY = -24;          // 单位/秒²
export const TERMINAL_VELOCITY = -32;
export const STEP_HEIGHT = 1.02;     // 可自动登上的最大落差（1 格台阶）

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
 * 脚下支撑面高度：脚印范围内、顶面不高于 feetStart 的最高阻挡面。
 * 用于落地精确吸附。找不到返回 null。
 */
function supportTop(world, body, feetStart) {
  const box = bodyBox(body);
  const x0 = Math.floor(box.minX), x1 = Math.floor(box.maxX);
  const z0 = Math.floor(box.minZ), z1 = Math.floor(box.maxZ);
  let best = null;
  for (let x = x0; x <= x1; x += 1) {
    for (let z = z0; z <= z1; z += 1) {
      for (let y = Math.floor(feetStart); y >= Math.floor(feetStart) - 2; y -= 1) {
        if (!blocksBody(world, x, y, z, body)) continue;
        const top = y + 1;
        if (top <= feetStart + 0.001 && (best === null || top > best)) best = top;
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
 * 尝试水平移动（含台阶自动登高）。返回是否发生了台阶抬升。
 * 做法：先直接移动；若碰撞，尝试把脚底抬升至 STEP_HEIGHT 内
 * 的落点后重试（落点上方须无碰撞、且抬升后确实能通过）。
 */
function moveHorizontal(world, body, dx, dz) {
  if (dx === 0 && dz === 0) return false;
  const startX = body.position.x;
  const startZ = body.position.z;
  body.position.x += dx;
  body.position.z += dz;
  if (!collides(world, body)) return false;
  // 台阶尝试：扫描可抬升高度（以 0.25 步进到 STEP_HEIGHT）
  const baseY = body.position.y;
  for (let lift = 0.25; lift <= STEP_HEIGHT; lift += 0.25) {
    body.position.y = baseY + lift;
    if (!collides(world, body)) {
      // 抬升点必须有落脚（正下方有阻挡体），避免爬上墙头
      body.position.y = baseY + lift - 0.5;
      const supported = collides(world, body);
      body.position.y = baseY + lift;
      if (supported) return true;
    }
  }
  body.position.y = baseY;
  // 整体失败：分轴重试（沿墙滑动）
  body.position.x = startX + dx;
  body.position.z = startZ;
  if (collides(world, body)) body.position.x = startX;
  body.position.z = startZ + dz;
  if (collides(world, body)) body.position.z = startZ;
  return false;
}

/**
 * 推进物理体一步：施加重力（可关）、水平移动（台阶/滑墙）、
 * 垂直解算（落地/顶头）。wishVelocity 为期望水平速度（单位/秒），
 * 由角色控制器给出；本函数负责把它解算为不穿模的实际位移。
 * @returns {{stepped: boolean}}
 */
export function stepBody(world, body, dt, wishVelocity, { gravity = true } = {}) {
  if (gravity) {
    body.velocity.y = Math.max(TERMINAL_VELOCITY, body.velocity.y + GRAVITY * dt);
  }
  const wasGrounded = body.onGround;
  const prevX = body.position.x;
  const prevZ = body.position.z;
  const stepped = moveHorizontal(world, body, wishVelocity.x * dt, wishVelocity.z * dt);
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
  // 垂直移动
  const dy = body.velocity.y * dt;
  body.onGround = false;
  if (dy !== 0) {
    const feetStart = body.position.y;
    body.position.y += dy;
    if (collides(world, body)) {
      if (dy < 0) {
        // 精确落点：吸附到脚下最高的阻挡面顶面（无残差浮空）
        const top = supportTop(world, body, feetStart);
        body.position.y = top !== null ? top : feetStart;
        body.onGround = true;
      } else {
        let guard = 0;
        while (collides(world, body) && guard < 64) { body.position.y -= 0.02; guard += 1; }
      }
      body.velocity.y = 0;
    }
  }
  // 支撑探针：脚下 0.06 内有阻挡即视为接地——保证静止/行走时
  // 接地状态逐帧稳定（水域防护、跳跃判定都依赖它不抖动）。
  if (!body.onGround && body.velocity.y <= 0) {
    const probe = body.position.y;
    body.position.y = probe - 0.06;
    if (collides(world, body)) {
      body.onGround = true;
      if (body.velocity.y < 0) body.velocity.y = 0;
    }
    body.position.y = probe;
  }
  // 世界边界兜底：不允许离开世界范围（与 terrain 的边界石埂双保险）
  body.position.x = Math.min(world.sizeX - body.halfWidth - 0.01, Math.max(body.halfWidth + 0.01, body.position.x));
  body.position.z = Math.min(world.sizeZ - body.halfWidth - 0.01, Math.max(body.halfWidth + 0.01, body.position.z));
  if (body.position.y < 0) { body.position.y = 0; body.velocity.y = 0; body.onGround = true; }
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
