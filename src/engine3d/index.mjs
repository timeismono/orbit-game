// ============================================================
// ORBIT 3.0 · engine3d 骨架总装（第 20.0 阶段）
// 模块依赖分层（单向，禁止反向与循环）：
//   L0  engine / voxel / assets
//   L1  terrain / physics / camera / persistence
//   L2  rendering / navigation / character / inventory
//   L3  building / interaction / simulation
//   L4  multiplayer / ui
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

export const SKELETON_MODULES = Object.freeze([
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
  ui.MODULE,
]);
