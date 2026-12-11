// ============================================================
// ORBIT 3.0 · engine3d/config/tuning —— 集中调参表（20.3B）
// ------------------------------------------------------------
// 20.3B 的硬性要求：所有可调参数集中在此，业务代码不得再写
// 魔法数。本模块是纯数据（不 import 任何 three / 运行时），
// 因此可以在 Node 里直接单测，也能被 Worker、引擎、客户端
// 各层共同引用。
//
// 约定：
//   1. 距离单位 = 体素格（1 格 = 1 项目单位）。
//   2. 时间单位 = 秒。
//   3. 角度单位 = 弧度。
//   4. 修改参数只改本文件，不需要改业务代码。
// ============================================================

/** 拆除耗时表：键为方块 def.id，值 = 长按完成拆除所需秒数。 */
const DEMOLITION_SECONDS = Object.freeze({
  grass: 0.45,
  dirt: 0.55,
  sand: 0.55,
  farmland_dry: 0.55,
  farmland_wet: 0.55,
  snow: 0.45,
  plank: 0.75,
  stone: 1.05,
  stone_path: 1.05,
  stone_brick: 1.4,
  moss_rock: 1.4,
  bedrock: Infinity
});

export const TUNING = Object.freeze({
  /** 调参表版本（写进 debugSnapshot，便于线上定位口径）。 */
  version: "20.3B",

  // ------------------------------------------------------------
  // 一、距离与范围（第四节要求：集中配置、不许分散硬编码）
  // ------------------------------------------------------------
  range: Object.freeze({
    /** 基础放置距离（格）——角色到目标方块中心的最大距离。 */
    place: 5,
    /** 基础拆除距离（格）。 */
    remove: 4,
    /** 普通交互距离（格）。 */
    interact: 2,
    /** 水平距离与垂直高度的权重比：实际距离 = hypot(水平, 垂直×权重)。 */
    verticalWeight: 1,
    /** 拆除时禁止穿墙：射线被遮挡即判定不可拆。 */
    requireLineOfSightForRemove: true,
    /** 放置是否也要求视线通畅（默认允许搭桥，允许遮挡放置更自由）。 */
    requireLineOfSightForPlace: false,
    /** 超出范围时的提示文案。 */
    messages: Object.freeze({
      placeTooFar: "距离太远，走近一点再放置",
      removeTooFar: "距离太远，走近一点再拆除",
      interactTooFar: "距离太远，走近一点再交互",
      occluded: "目标被挡住了",
      /** 20.3B-01：状态互斥导致操作被拒（交互模式 / 面板遮挡）。 */
      modeBlocked: "当前处于交互模式，先退出再操作",
      /** 20.3B-01：世界版本/存档同步中。 */
      syncing: "世界状态正在同步，请稍后重试",
      /** 20.3B-01：目标在长按期间被别的操作改动了。 */
      targetModified: "目标已被改动，请重新选择"
    })
  }),

  // ------------------------------------------------------------
  // 二、拆除进度（第六节）
  // ------------------------------------------------------------
  demolition: Object.freeze({
    /** 各方块拆除耗时（秒），见 DEMOLITION_SECONDS。 */
    seconds: DEMOLITION_SECONDS,
    /** 未登记方块的兜底耗时。 */
    defaultSeconds: 1.05,
    /** 无限耗时 = 不可破坏。 */
    unbreakable: Infinity,
    /** 达到该比例即触发完成（留一点尾段手感）。 */
    completeRatio: 1,
    // ---------------------------------------------------------
    // 20.3B-01：长按手势参数（与 camera.dragThresholdPx 解耦）
    // ---------------------------------------------------------
    /** 鼠标长按起算阈值（毫秒）：按住超过该时长才进入拆除进度。 */
    holdMs: 220,
    /** 触屏长按起算阈值（毫秒）：120ms 起算进度（拆除会话在
     *  pointerdown 已提前建立，与阈值+进度并行；点按误触靠
     *  cancel 端点清理）。拆除进度耗时本身不变。 */
    holdMsTouch: 120,
    /**
     * 长按期间的「手指抖动容差」（CSS 像素）。
     * 位移 <= 该值 → 视作轻微抖动，**不**取消拆除进度；
     * 位移 > 该值 → 视作玩家主动旋转镜头 → 取消拆除并升级为镜头手势。
     * 注意：该值必须 >= camera.dragThresholdPx，否则轻微抖动会先被
     * 「拖动升级」逻辑截走，导致长按拆除被无故取消。
     */
    holdMoveTolerancePx: 12,
    /** 拆除进度期间是否持续校验目标仍然可见（被新方块挡住即取消）。 */
    requireSightDuringProgress: true,
    /** 取消条件开关。 */
    cancelOnRelease: true,
    cancelOnTargetChange: true,
    cancelOnOutOfRange: true,
    cancelOnModeExit: true,
    cancelOnVersionChange: true,
    /** 玩家主动旋转镜头 → 取消（20.3B-01）。 */
    cancelOnCameraMove: true,
    /** 双指缩放 → 取消（20.3B-01）。 */
    cancelOnPinch: true,
    /** 打开面板（UI_MODAL）→ 取消（20.3B-01）。 */
    cancelOnModalOpen: true,
    /** 目标被其它操作修改/移除 → 取消（20.3B-01）。 */
    cancelOnTargetModified: true,
    /** 目标不再满足合法视线 → 取消（20.3B-01）。 */
    cancelOnLostSight: true,
    /** 反馈效果开关。 */
    showProgressRing: true,
    showCracks: true,
    spawnDebris: true,
    debrisCount: 6,
    playSound: true,
    haptics: true,
    /** 音效音量（0–1）。 */
    volume: 0.25,
    /** 破坏动画时长（秒）：方块消失动画。 */
    breakAnimSeconds: 0.18,
    /** 拆除完成后是否触发级联移除（保留旧行为）。 */
    cascadeRemoval: true,
    /** 级联移除上限。 */
    cascadeLimit: 512
  }),

  // ------------------------------------------------------------
  // 三、放置规则（第五节、第八节）
  // ------------------------------------------------------------
  placement: Object.freeze({
    /** 允许依附的方向：六个面全支持（六面放置）。 */
    attachDirs: 6,
    /** 是否允许悬空放置（依附任一邻面即可，不要求正下方支撑）。 */
    allowUnsupportedNeighbor: true,
    /** 放置是否禁止与角色/猫咪 AABB 重叠。 */
    blockActorOverlap: true,
    /** 预览合法色（淡绿）。 */
  }),

  // ------------------------------------------------------------
  // 四、跳跃与自动跨越（第二节、第十节）
  // ------------------------------------------------------------
  motion: Object.freeze({
    /** 重力加速度（单位/秒²，负值向下）。 */
    gravity: -24,
    /** 终端下落速度。 */
    terminalVelocity: -32,
    /** 起跳初速度。 */
    jumpVelocity: 8.2,
    /** 土狼时间：离开地面后仍可起跳的宽限期（毫秒）。 */
    coyoteMs: 120,
    /** 跳跃缓冲：落地前提前按跳的保留时长（毫秒）。 */
    jumpBufferMs: 140,
    /** 起跳相位判定阈值（垂直速度）。 */
    riseExitSpeed: 1.2,
    /** 滞空进入阈值（垂直速度绝对值小于该值视为顶点）。 */
    apexSpeed: 0.8,
    /** 落地判定阈值（下落速度小于该值视为轻落地）。 */
    landImpactSpeed: 3.2,
    /** 空中水平控制系数（相对地面）。 */
    airAccel: 7,
    /** 地面水平加速度。 */
    groundAccel: 20,
    /** 空中转向能力（弧度/秒）。 */
    airTurnRate: 8,
    /** 步行速度。 */
    walkSpeed: 3.2,
    /** 奔跑速度。 */
    runSpeed: 5.6,
    /** 转向速度（弧度/秒）。 */
    turnRate: 8,
    /** 站上台阶的最大落差（格）。 */
    stepHeight: 1.02,
    /** 一个方块的高度（格）——自动跨越几何解算用。 */
    blockHeight: 1,
    /** 自动跨越（自动跳）参数。 */
    autoStep: Object.freeze({
      /** 持续朝障碍移动多久才触发（毫秒）。 */
      confirmMs: 220,
      /** 两次自动跨越之间的冷却（毫秒）。 */
      cooldownMs: 520,
      /** 允许自动跨越的最大高度（格）。 */
      maxHeight: 1,
      /** 起跳必须处于有效落地状态。 */
      requireGrounded: true,
      /** 需要预留的头顶空间（格）。 */
      headroom: 2,
      /** 落点搜索半径（格）。 */
      landingRadius: 1,
      /** 触发距离下限（格）——太近时不再起跳，避免贴脸硬顶。 */
      triggerMin: 0.45,
      /** 触发距离上限（格）。 */
      triggerMax: 3.2,
      /** 触发距离容差（格）。 */
      triggerTolerance: 0.15,
      /** 起跳点相对障碍边缘的下沉偏置（格）。 */
      descendBias: 0.025,
      /** 移动方向与朝向障碍方向的最小点积。 */
      facingMinDot: 0.5,
      /** 判定「确实在移动」的最小速度。 */
      minSpeed: 0.05,
      /** 障碍探测的步进长度（格）。 */
      probeStep: 0.25
    }),
    /** 动画混合时长（秒）。 */
    blendSeconds: 0.22,
    /** 动画混合时长钳制。 */
    blendMinSeconds: 0.15,
    blendMaxSeconds: 0.3,
    /** 动画 timeScale 与实际速度的同步强度（1 = 完全同步）。 */
    timeScaleLerp: 8,
    /** 空中/下落时动画 timeScale 的下限。 */
    timeScaleMin: 0.55,
    /** 空中/下落时动画 timeScale 的上限。 */
    timeScaleMax: 1.7,
    /** 落地时角色下沉比例（相对身高）。 */
    landSinkRatio: 0.06,
    /** 落地时角色下沉量的最小比例（相对身高）。 */
    landSinkMinRatio: 0.25
  }),

  // ------------------------------------------------------------
  // 五、相机与输入（第三节、第十节）
  // ------------------------------------------------------------
  camera: Object.freeze({
    /** 点按判定：最大时长（毫秒）。 */
    tapMaxMs: 260,
    /** 点按判定：最大位移（像素）。 */
    tapMaxPx: 9,
    /** 拖动判定：超过该位移即视为拖动（像素），拖动不得触发放置。 */
    dragThresholdPx: 10,
    /** 镜头旋转灵敏度（弧度/像素）。 */
    orbitSensitivity: 0.0052,
    /** 滚轮缩放步进。 */
    zoomOutFactor: 1.12,
    zoomInFactor: 0.9,
    /** 触摸缩放灵敏度（比例/像素）。 */
    pinchSensitivity: 0.005,
    /** 镜头避障：最小相机距离。 */
    collisionMinDistance: 1.4,
    /** 镜头避障：命中后额外退距。 */
    collisionBackoff: 0.35,
    /** 镜头防入地：离地最小高度。 */
    groundClearance: 0.45,
    groundMinY: 0.6,
    /** 跟随模式参数。 */
    follow: Object.freeze({
      minDistance: 3.5,
      maxDistance: 16,
      defaultDistance: 8.5,
      minPitch: 0.12,
      maxPitch: 1.35,
      defaultPitch: 0.62,
      defaultYaw: -0.47,
      targetHeight: 1.55
    }),
    /** 第一人称参数。 */
    firstPerson: Object.freeze({
      /** 摄像机相对角色脚底的高度（格）。 */
      eyeHeight: 1.62,
      /** 准星射线最大距离（格）。 */
      reach: 5,
      /** 摄像机水平半径（用于穿墙检测）。 */
      radius: 0.3,
      /** 走路晃动幅度（米），刻意压低以减少眩晕。 */
      bobAmplitude: 0.018,
      /** 走路晃动频率（弧度/秒）。 */
      bobFrequency: 6.5,
      /** 视角切换过渡时长（毫秒）。 */
      transitionMs: 280
    }),
    /** 视角偏好本地存储键。 */
    viewModeStorageKey: "orbit3d:view-mode",
    /** 默认视角模式。 */
    defaultViewMode: "third"
  }),

  // ------------------------------------------------------------
  // 六、操作状态机（第九节）
  // ------------------------------------------------------------
  modes: Object.freeze({
    NORMAL: "normal",
    BUILD: "build",
    DEMOLISH: "demolish",
    INTERACT: "interact",
    UI_MODAL: "ui-modal",
    /** 各状态下角色是否可移动。 */
    movable: Object.freeze({
      normal: true,
      build: true,
      demolish: true,
      interact: false,
      "ui-modal": false
    }),
    /** 各状态下是否接受建造输入。 */
    acceptsBuildInput: Object.freeze({
      normal: false,
      build: true,
      demolish: true,
      interact: false,
      "ui-modal": false
    })
  }),

  // ------------------------------------------------------------
  // 七、基岩层与虚空保护（第十二节）
  // ------------------------------------------------------------
  bedrock: Object.freeze({
    /** 基岩层厚度（格），覆盖有效地图区块最底层。 */
    layerThickness: 1,
    /** 不可破坏。 */
    breakable: false,
    /** 不可被玩家放置/替换。 */
    placeable: false,
    /** 不掉落材料。 */
    dropItems: false,
    /** 不进入背包。 */
    inventory: false,
    /** 不提供制作配方。 */
    craftable: false,
    /** 禁止在基岩下方建造。 */
    forbidBuildingBelow: true,
    /** 存档补齐基岩时，若最低层已有玩家建造内容则跳过该格。 */
    preserveExistingOnMigration: true
  }),

  /** 虚空保护：角色跌出世界时的恢复策略。 */
  voidGuard: Object.freeze({
    /** 低于该高度即触发恢复。 */
    killPlaneY: -12,
    /** 恢复时向上搜索的最大高度（格）。 */
    searchUpTo: 64,
    /** 搜索不到合法落点时的回退：回出生点。 */
    fallbackToSpawn: true
  }),

  // ------------------------------------------------------------
  // 八、预览与反馈（第七节）
  // ------------------------------------------------------------
  preview: Object.freeze({
    /** 合法放置：淡绿半透明。 */
    validColor: 0x8fe6a8,
    /** 非法放置：淡红半透明。 */
    invalidColor: 0xe08a8a,
    /** 透明度。 */
    opacity: 0.45,
    /** 目标描边颜色（柔和）。 */
    outlineColor: 0xf3f7e8,
    outlineOpacity: 0.55,
    /** 描边线宽（像素）。 */
    outlineWidth: 2,
    /** 预览网格尺寸略大于 1 格，避免与目标块重合闪烁。 */
    scale: 1.02
  }),

  // ------------------------------------------------------------
  // 九、实时多人网络（20.4B）
  //    ⚠️ 网络参数**不再放在本文件**。
  //    唯一来源 = src/engine3d/multiplayer/protocol.mjs 的 NET_CONFIG
  //    （客户端与服务端共享同一份，避免两端分叉）。
  //    保留本注释以免后来者再往这里加第二份。
  // ------------------------------------------------------------
});

/**
 * 按方块 def.id 取拆除耗时（秒）；Infinity 表示不可破坏。
 * @param {string} blockDefId 方块定义 id，如 "grass"
 */
export function demolitionSecondsFor(blockDefId) {
  const s = DEMOLITION_SECONDS[blockDefId];
  if (s === undefined) return TUNING.demolition.defaultSeconds;
  return s;
}

export default TUNING;
