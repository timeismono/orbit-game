// ============================================================
// ORBIT 3.0 · engine3d 总装
// 模块依赖分层（单向，禁止反向与循环）：
//   L0  engine / voxel / assets
//   L1  terrain / physics / camera / persistence
//   L2  rendering / navigation / character / inventory
//   L3  building / interaction / simulation
//   L4  multiplayer / ui
// 20.1 状态：engine/rendering/voxel/terrain/physics/navigation/
// camera/character/interaction/persistence/assets/ui 为真实实现；
// building/inventory/multiplayer/simulation 仍为 20.0 骨架
// （对应系统在后续阶段开放，MODULE.stage 如实标注）。
// 注意：本 barrel 供 Node 侧测试与服务端引用；浏览器 bundle
// 入口在 client/（game.mjs / inspect.mjs），按需引模块，不经此
// barrel（避免把 three 依赖图整体拉进服务端测试路径）。
// ============================================================
import * as engine from "./engine/index.mjs";
import * as rendering from "./rendering/index.mjs";
import * as voxel from "./voxel/index.mjs";
import * as terrain from "./terrain/index.mjs";
import * as physics from "./physics/index.mjs";
import * as navigation from "./navigation/index.mjs";
import * as camera from "./camera/index.mjs";
import * as character from "./character/index.mjs";
import * as building from "./building/index.mjs";
import * as interaction from "./interaction/index.mjs";
import * as inventory from "./inventory/index.mjs";
import * as multiplayer from "./multiplayer/index.mjs";
import * as persistence from "./persistence/index.mjs";
import * as simulation from "./simulation/index.mjs";
import * as assets from "./assets/index.mjs";
import * as ui from "./ui/index.mjs";

export { engine, rendering, voxel, terrain, physics, navigation, camera, character, building, interaction, inventory, multiplayer, persistence, simulation, assets, ui };

export const MODULES = Object.freeze([
  engine.MODULE,
  rendering.MODULE,
  voxel.MODULE,
  terrain.MODULE,
  physics.MODULE,
  navigation.MODULE,
  camera.MODULE,
  character.MODULE,
  building.MODULE,
  interaction.MODULE,
  inventory.MODULE,
  multiplayer.MODULE,
  persistence.MODULE,
  simulation.MODULE,
  assets.MODULE,
  ui.MODULE
]);

/** 20.0 兼容别名。 */
export const SKELETON_MODULES = MODULES;
