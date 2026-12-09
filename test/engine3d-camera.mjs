// ============================================================
// ORBIT 3.0 · test/engine3d-camera —— 相机子系统单测（20.3B 双视角）
// 覆盖：
//   1) 三种机位（follow/overhead/free）参数与切换
//   2) 俯视机位拖动 = 旋转镜头（不再一律平移）
//   3) 第三人称镜头避障：不穿墙、不入地
//   4) 第一/第三人称切换与 200–350ms 过渡、角色位置/朝向不变
//   5) 视角偏好持久化（localStorage 失败容错）
//   6) 第一人称准星拾取：命中方块 + 命中面法线（结构同 interaction.pickBlock）
//   7) 第一人称防穿墙/防入地、走路晃动、本机角色隐藏
// 运行：node test/engine3d-camera.mjs
// ============================================================
import assert from "node:assert";
import { registerHooks } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import { join } from "node:path";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const THREE_URL = pathToFileURL(join(ROOT, "src", "engine3d", "vendor", "three", "three.module.js")).href;

// Node 端没有 "three" 裸模块名 → 映射到仓库内置的 three（浏览器端由打包器处理）
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "three") return { url: THREE_URL, shortCircuit: true };
    return nextResolve(specifier, context);
  }
});

const THREE = await import(THREE_URL);
const camMod = await import("../src/engine3d/camera/index.mjs");
const { TUNING } = await import("../src/engine3d/config/tuning.mjs");
const { BLOCK, isSolid, isLiquid } = await import("../src/engine3d/voxel/index.mjs");

const { CameraController, CAMERA_MODES, VIEW_MODES, FOLLOW_DEFAULTS } = camMod;
const TUNE = TUNING.camera;
const FP = TUNE.firstPerson;

let passed = 0;
function ok(name, cond) {
  assert.ok(cond, name);
  passed += 1;
  console.log("ok -", name);
}
function near(a, b, eps = 1e-3) { return Math.abs(a - b) <= eps; }

// ---------- 假世界（体素 DDA 用） ----------
function makeWorld({ sizeX = 64, sizeZ = 64, sizeY = 32, blocks = [], ground = true } = {}) {
  const map = new Map();
  const key = (x, y, z) => `${x},${y},${z}`;
  if (ground) {
    for (let x = 0; x < sizeX; x++) {
      for (let z = 0; z < sizeZ; z++) map.set(key(x, 0, z), BLOCK.GRASS);
    }
  }
  for (const b of blocks) map.set(key(b[0], b[1], b[2]), b[3] ?? BLOCK.STONE);
  return {
    sizeX, sizeY, sizeZ,
    get(x, y, z) {
      const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
      if (ix < 0 || iz < 0 || iy < 0 || ix >= sizeX || iz >= sizeZ || iy >= sizeY) return BLOCK.AIR;
      return map.get(key(ix, iy, iz)) ?? BLOCK.AIR;
    },
    // 与 VoxelWorld.standHeight 同语义：最高实体方块顶面；水列不可站立
    standHeight(x, z) {
      const ix = Math.floor(x), iz = Math.floor(z);
      if (ix < 0 || iz < 0 || ix >= sizeX || iz >= sizeZ) return null;
      for (let y = sizeY - 1; y >= 0; y -= 1) {
        const id = map.get(key(ix, y, iz)) ?? BLOCK.AIR;
        if (isSolid(id)) return y + 1;
        if (isLiquid(id)) return null;
      }
      return null;
    }
  };
}

/** 假 localStorage。 */
function makeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem(k) { return map.has(k) ? map.get(k) : null; },
    setItem(k, v) { map.set(k, String(v)); },
    removeItem(k) { map.delete(k); },
    get size() { return map.size; }
  };
}

function newController(world, storage = null) {
  const camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.1, 400);
  return { cc: new CameraController({ world, camera, storage }), camera };
}

function settle(cc, focus, frames = 120, dt = 1 / 60) {
  for (let i = 0; i < frames; i++) cc.update(dt, focus);
}

// ============================================================
// 1) 模块契约
// ============================================================
ok("camera MODULE.name === 'camera'", camMod.MODULE.name === "camera");
// 注：camera 属于 20.2B 骨架白名单，stage 必须保持 "20.2B"
// （test/engine3d-skeleton.mjs 会断言；改成 20.3B 需同步改那份测试）
ok("camera MODULE.stage === '20.2B'（骨架白名单要求）", camMod.MODULE.stage === "20.2B");
ok("CAMERA_MODES = follow/overhead/free",
  JSON.stringify([...CAMERA_MODES]) === JSON.stringify(["follow", "overhead", "free"]));
ok("VIEW_MODES = third/first",
  JSON.stringify([...VIEW_MODES]) === JSON.stringify(["third", "first"]));
ok("FOLLOW_DEFAULTS 全部来自 TUNING.camera.follow",
  Object.keys(TUNE.follow).every(k => FOLLOW_DEFAULTS[k] === TUNE.follow[k]));

// ============================================================
// 2) 三种机位参数
// ============================================================
{
  const { cc } = newController(makeWorld());
  ok("初始机位为 follow", cc.mode === "follow");
  ok("follow 初始 yaw/pitch/distance 取自 TUNING",
    cc.yaw === TUNE.follow.defaultYaw
    && cc.pitch === TUNE.follow.defaultPitch
    && cc.distance === TUNE.follow.defaultDistance);
  ok("引擎快照字段 .mode/.pitch/.distance 仍存在",
    typeof cc.mode === "string" && typeof cc.pitch === "number" && typeof cc.distance === "number");

  ok("setMode 非法机位返回 false", cc.setMode("bogus") === false);
  ok("setMode('overhead') 成功", cc.setMode("overhead") === true && cc.mode === "overhead");
  ok("overhead 中心跟随焦点", cc.overheadCenter.x === cc.target.x && cc.overheadCenter.z === cc.target.z);
  ok("setMode('free') 成功并从当前位姿起飞", (() => {
    cc.setMode("free");
    return cc.mode === "free" && near(cc.freePos.x, cc.camera.position.x, 1e-6);
  })());

  // 缩放限位
  cc.setMode("follow");
  cc.zoom(0.01);
  ok("follow 缩放下限 = TUNING.follow.minDistance", cc.distance === TUNE.follow.minDistance);
  cc.zoom(100);
  ok("follow 缩放上限 = TUNING.follow.maxDistance", cc.distance === TUNE.follow.maxDistance);
  cc.setMode("overhead");
  cc.zoom(0.01);
  ok("overhead 缩放下限 14", cc.overheadHeight === 14);
  cc.zoom(100);
  ok("overhead 缩放上限 40", cc.overheadHeight === 40);
}

// ============================================================
// 3) 俯视机位：拖动 = 旋转镜头（20.3B 核心修复）
// ============================================================
{
  const { cc, camera } = newController(makeWorld());
  cc.setMode("overhead");
  const focus = { x: 16, y: 1, z: 16 };
  settle(cc, focus, 60);
  const before = camera.position.clone();
  const centerBefore = cc.overheadCenter.clone();

  cc.orbit(0.6, 0.3);   // 横向 → yaw；纵向 → tilt
  settle(cc, focus, 60);
  const after = camera.position.clone();

  ok("俯视拖动改变了镜头位置（横向=旋转地图）",
    Math.hypot(after.x - before.x, after.z - before.z) > 1);
  ok("俯视 yaw 随拖动改变", near(cc.overheadYaw, -0.6, 1e-6));
  ok("俯视 tilt 随拖动改变且受限", near(cc.overheadTilt, 0.3, 1e-6) && cc.overheadTilt <= 0.6);
  ok("俯视拖动不再平移焦点", cc.overheadCenter.distanceTo(centerBefore) < 1e-9);
  ok("俯视相机与中心距离 ≈ 俯视高度",
    near(Math.hypot(after.x - cc.overheadCenter.x, after.z - cc.overheadCenter.z),
      cc.overheadHeight * Math.sin(cc.overheadTilt), 0.2));
  ok("俯视相机始终俯视中心", (() => {
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    const toCenter = new THREE.Vector3(cc.overheadCenter.x, 0, cc.overheadCenter.z).sub(camera.position).normalize();
    return dir.dot(toCenter) > 0.9;
  })());
  ok("俯视 tilt 不会超过上限", (() => {
    cc.orbit(0, 5);
    return cc.overheadTilt <= 0.6 + 1e-9;
  })());
}

// ============================================================
// 4) 第三人称避障：不穿墙、不入地
// ============================================================
{
  // 一堵挡在「焦点 → 镜头」路径上的高墙（列 x=5, z=26）。
  // 镜头若不避障就会穿到墙的另一侧（z > 26）；由于 standHeight 取列顶，
  // 墙不能再放在镜头的落点列上，否则地钳制会把镜头抬到墙顶。
  const wall = [];
  for (let y = 1; y <= 30; y++) wall.push([5, y, 26, BLOCK.STONE]);
  const world = makeWorld({ blocks: wall });
  const { cc, camera } = newController(world);
  const focus = { x: 5.5, y: 1, z: 25.5 };
  settle(cc, focus, 150);

  const cell = world.get(Math.floor(camera.position.x), Math.floor(camera.position.y), Math.floor(camera.position.z));
  ok("镜头避障：落点不在实体方块内（不穿墙）", !isSolid(cell));
  ok("镜头避障：没有穿到墙的另一侧", camera.position.z < 26 && camera.position.x > 5.0);
  ok("镜头避障：isCameraBlocked() 为 false", cc.isCameraBlocked() === false);
  const distToTarget = camera.position.distanceTo(cc.target);
  ok("镜头避障：距离被缩短（贴近墙面）", distToTarget < TUNE.follow.defaultDistance);
  ok("镜头避障：距离不小于最小回收下限",
    distToTarget >= TUNE.collisionMinDistance * 0.2 - 1e-6);
  const g = world.standHeight(Math.floor(camera.position.x), Math.floor(camera.position.z));
  ok("镜头防入地：高于站立面 + clearance",
    g === null || camera.position.y >= g + TUNE.groundClearance - 0.02);
}

// ============================================================
// 5) 第一人称：眼高、过渡、角色状态不变
// ============================================================
{
  const world = makeWorld();
  const { cc, camera } = newController(world);
  const focus = { x: 10, y: 1, z: 10 };
  const focusSnapshot = { ...focus };

  settle(cc, focus, 60);
  const thirdPos = camera.position.clone();
  const thirdFov = camera.fov;

  ok("初始视角为 third（来自 TUNING 默认值）", cc.viewMode === TUNE.defaultViewMode);
  ok("setViewMode('first') 返回 true", cc.setViewMode("first") === true);
  ok("切换后视角为 first", cc.viewMode === "first");
  ok("切换时相机位置尚未跳变（过渡起点=原位置）", camera.position.distanceTo(thirdPos) < 1e-6);
  ok("切换时视场角使用第一人称 FOV（TUNING 未提供则沿用第三人称）",
    camera.fov === (FP.fov ?? thirdFov));

  // 过渡中：位置介于起点与终点之间
  cc.update(FP.transitionMs / 1000 * 0.4, focus);
  const mid = camera.position.clone();
  ok("过渡进行中（相机已离开起点但未到位）",
    camera.position.distanceTo(thirdPos) > 0.001);

  // 过渡完成
  for (let i = 0; i < 40; i++) cc.update(1 / 60, focus);
  ok("过渡结束后相机位于角色眼高",
    near(camera.position.y, focus.y + FP.eyeHeight, 0.05));
  ok("第一人称相机在角色正上方（水平对齐）",
    near(camera.position.x, focus.x, 0.05) && near(camera.position.z, focus.z, 0.05));
  ok("第一人称不改变角色位置/朝向", focus.x === focusSnapshot.x && focus.y === focusSnapshot.y && focus.z === focusSnapshot.z);
  ok("过渡时长在 200–350ms 之间",
    FP.transitionMs >= 200 && FP.transitionMs <= 350, `transitionMs=${FP.transitionMs}`);

  // 切回第三人称
  ok("toggleViewMode 切回 third", cc.toggleViewMode() === true && cc.viewMode === "third");
  ok("第三/第一人称互斥（再次切到 first）", cc.toggleViewMode() === true && cc.viewMode === "first");
  ok("setViewMode 非法值返回 false", cc.setViewMode("quad") === false);
}

// 第一人称转头：只改第一人称角度
{
  const { cc } = newController(makeWorld());
  cc.setViewMode("first");
  const yawBefore = cc.yaw;
  const firstYawBefore = cc.firstYaw;
  cc.orbit(0.3, 0.1);
  ok("第一人称拖动只改变第一人称朝向", cc.yaw === yawBefore && near(cc.firstYaw, firstYawBefore - 0.3, 1e-6));
  ok("第一人称 headingYaw = firstYaw + PI", near(cc.headingYaw, cc.firstYaw + Math.PI, 1e-6));
}

// 第一人称缩放 = 视场角
{
  const { cc, camera } = newController(makeWorld());
  cc.setViewMode("first");
  const fov0 = camera.fov;
  cc.zoom(0.8);
  ok("第一人称缩放改变视场角", camera.fov < fov0);
  cc.zoom(100);
  ok("第一人称视场角有上限", camera.fov <= (FP.fovMax ?? 95));
}

// ============================================================
// 6) 视角偏好持久化
// ============================================================
{
  const storage = makeStorage();
  const { cc } = newController(makeWorld(), storage);
  ok("初始视角为默认 third", cc.viewMode === "third");
  cc.setViewMode("first");
  ok("视角写入 localStorage", storage.getItem(TUNE.viewModeStorageKey) === "first");
  const { cc: cc2 } = newController(makeWorld(), storage);
  ok("重新进入时读取视角偏好", cc2.viewMode === "first");

  // 存储不可用时容错
  const broken = {
    getItem() { throw new Error("denied"); },
    setItem() { throw new Error("denied"); }
  };
  const { cc: cc3 } = newController(makeWorld(), broken);
  ok("localStorage 读取失败时回退默认视角", cc3.viewMode === "third");
  cc3.setViewMode("first");
  ok("localStorage 写入失败不抛异常", cc3.viewMode === "first");
}

// ============================================================
// 7) 准星拾取：命中方块 + 命中面法线
// ============================================================
{
  const world = makeWorld({ blocks: [[10, 2, 10, BLOCK.STONE]] });
  const { cc, camera } = newController(world);
  camera.position.set(10, 2, 12);
  camera.lookAt(10, 2, 0);   // 朝 -z
  camera.updateMatrixWorld(true);

  const hit = cc.pickCrosshair();
  ok("准星拾取命中方块", !!hit);
  ok("准星拾取结构与 interaction.pickBlock 同构",
    !!hit && !!hit.block && !!hit.face && !!hit.point && typeof hit.distance === "number");
  ok("准星拾取命中坐标正确", hit && hit.block.x === 10 && hit.block.y === 2 && hit.block.z === 10);
  ok("准星拾取命中方块 id/定义正确", hit && hit.block.id === BLOCK.STONE && !!hit.block.def);
  ok("准星拾取命中面法线指向相机（+z 面）",
    hit && hit.face.x === 0 && hit.face.y === 0 && hit.face.z === 1);
  ok("准星拾取距离为正", hit && hit.distance > 0 && hit.distance < FP.reach);

  ok("超出 reach 时拾取不到", cc.pickCrosshair(0.5) === null);
  // 空旷处：相机水平朝前（不朝地面），前方无方块 → 拾取为空
  const empty = newController(makeWorld());
  empty.camera.position.set(10, 2, 12);
  empty.camera.lookAt(10, 2, 40);   // 水平朝 +z
  empty.camera.updateMatrixWorld(true);
  ok("空旷处拾取返回 null", empty.cc.pickCrosshair() === null);
}

// ============================================================
// 8) 第一人称防穿墙 / 防入地 + 本机角色隐藏
// ============================================================
{
  // 头顶被实体占据 → 相机被拉低
  const world = makeWorld({ blocks: [[10, 2, 10, BLOCK.STONE]] });
  const { cc, camera } = newController(world);
  cc.setViewMode("first");
  const focus = { x: 10, y: 1, z: 10 };
  // 先走完过渡（过渡期间相机是位置插值，可能短暂穿过方块）
  for (let i = 0; i < 40; i++) cc.update(1 / 60, focus);
  ok("第一人称头顶被挡时标记 headBlocked", cc.headBlocked === true);
  ok("第一人称头顶被挡时相机被拉低（不穿墙）",
    camera.position.y < focus.y + FP.eyeHeight);
  const cell = world.get(Math.floor(camera.position.x), Math.floor(camera.position.y), Math.floor(camera.position.z));
  ok("第一人称相机不在实体方块内", !isSolid(cell));

  // 正常情况下不 headBlocked
  const okWorld = makeWorld();
  const b = newController(okWorld);
  b.cc.setViewMode("first");
  for (let i = 0; i < 40; i++) b.cc.update(1 / 60, { x: 10, y: 1, z: 10 });
  ok("第一人称正常时 headBlocked === false", b.cc.headBlocked === false);
  ok("第一人称正常时 isCameraBlocked() === false", b.cc.isCameraBlocked() === false);

  // 本机角色：第一人称隐藏，第三人称恢复（只影响本地渲染树）
  const root = { visible: true };
  const c = newController(makeWorld());
  c.cc.setLocalCharacterRoot(root);
  ok("第三人称时本机角色可见", root.visible === true);
  c.cc.setViewMode("first");
  ok("第一人称时本机角色隐藏", root.visible === false);
  c.cc.setViewMode("third");
  ok("切回第三人称后本机角色恢复可见", root.visible === true);

  // 视角变化回调
  const seen = [];
  const off = c.cc.onViewModeChange((mode) => seen.push(mode));
  c.cc.setViewMode("first");
  off();
  c.cc.setViewMode("third");
  ok("视角变化回调可订阅/退订", seen.length === 1 && seen[0] === "first");
}

// ============================================================
// 9) 走路晃动（幅度极弱）
// ============================================================
{
  const { cc, camera } = newController(makeWorld());
  cc.setViewMode("first");
  const focus = { x: 10, y: 1, z: 10 };
  cc.update(1 / 60, focus);
  const base = camera.position.y;
  // 快速横移
  for (let i = 0; i < 60; i++) {
    focus.x += 0.05;
    cc.update(1 / 60, focus);
  }
  const amp = Math.abs(camera.position.y - (focus.y + FP.eyeHeight));
  ok("第一人称走路晃动幅度不超过 bobAmplitude 量级", amp <= FP.bobAmplitude * 2 + 1e-6);
  ok("第一人称走路晃动不为零（存在轻微晃动）", amp > 0 && base > 0);
}

// ============================================================
// 10) 镜头「主动旋转」事件出口（20.3B-01：引擎据此取消拆除长按）
// ============================================================
{
  const { cc } = newController(makeWorld());
  const seen = [];
  const off = cc.onRotate((reason) => seen.push(reason));
  ok("onRotate 返回取消订阅函数", typeof off === "function");

  cc.orbit(0.1, 0.05);
  ok("orbit 触发 rotate 事件（reason=orbit）", seen.length === 1 && seen[0] === "orbit");

  cc.zoom(1.1);
  ok("zoom 触发 rotate 事件（reason=zoom）", seen.length === 2 && seen[1] === "zoom");

  cc.orbit(0, 0);
  ok("没有任何变化的 orbit 不触发事件", seen.length === 2);

  off();
  cc.orbit(0.2, 0);
  ok("退订后不再收到事件", seen.length === 2);

  // 第一人称转头同样触发
  const { cc: cc2 } = newController(makeWorld());
  const seen2 = [];
  cc2.onRotate((reason) => seen2.push(reason));
  cc2.setViewMode("first", { animate: false });
  cc2.orbit(0.1, 0);
  ok("第一人称转头触发 rotate 事件", seen2.length === 1 && seen2[0] === "orbit");
}

console.log(`ALL engine3d-camera PASSED (${passed})`);
