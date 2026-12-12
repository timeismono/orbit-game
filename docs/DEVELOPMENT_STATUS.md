# 开发进度

记录时间：2026-12-07 08:05（北京时间）；18.1 节更新于 2026-12-07（本地完成，未发布）

## 当前阶段

第十二阶段已经在本地完成，并在 2026-12-07 08:05（北京时间）发布到生产以便试玩。Worker 版本 `a8be90e8-c874-4b05-b921-6dbf6f964c62`。发布前已导出 D1 备份。世界目录按依赖顺序写入生产库，没有删除用户表或情侣表。账号仍是 19 个。

## 已完成

- 交互对象共用一种结构：编号、类型、坐标、碰撞范围、站立点、距离、允许动作、状态、权限和事件。
- 点中物体后，角色走到合法位置，面向它，再打开同一个面板。停下或改点地面会取消还没完成的靠近。
- 共同住宅可以进入室内，再从门口回到庭院。室内是地图 `house-1`。
- 长椅可以坐下和起身。座位同时只能有一个人；坐着时不能直接改去另一个物体。
- 纪念树读取当前登录关系。未登录或未匹配时说明原因。已匹配时显示空间名称、天数和最近一条真实记录。
- 农田展示地图里记下的空地。路灯可以在这次画面里打开或关上，并说明还没有写入共享空间。
- 邮箱、纪念树、回忆墙、愿望和长椅上的约定会打开同一本记录。点开的当时还没有寄出或打卡。种植和工作台已经接到两个人共用的农田。猫咪庭院接到了两个人共同的猫。
- 选中的物体有一圈柔和的光。走到附近时，物体上方出现简短提示。
- 每一对有效关系有自己的实时房间。房间按服务端查出的 `couple_id` 建立，地址里不能指定别人的空间。
- 已匹配的人打开 `/world` 后，用同一条登录会话连接 `GET /api/world/live`。本地走路立即开始。对方的位置、朝向、姿势和所在场景由服务端转发，画面上再做插值。
- 走动坐标留在房间内存里。大约每 1.5 秒、以及换场景、换姿势或断开时，才把一份快照放进房间存储。D1 不记录每一帧。
- 一个人先进入时，另一位显示为不在线，不会被画成正在走路。断开后可以重连，刷新后按最后一份快照回到原来的位置。
- 服务端忽略客户端带来的情侣编号、数量和余额。过期序号和重复事件会被丢掉。
- 建造目录、地板墙纸和扩建阶段都在数据库里。现在能放下的有石板路、木围栏、花坛、庭院灯、木长椅、小木桌、木椅、双人床、沙发、书架、猫窝和杂物棚。
- 建造模式里可以拖动半透明预览、吸附格子、转向、确认或取消。已放下的可以挪走或收回仓库。围栏会挡住走路，道路不会。
- 屋里可以换地板和墙纸，并摆床、沙发、书架、桌椅和猫窝。这些属于这一对的布局，不改所有人共用的地图模板。
- 星尘和仓库按情侣空间保存。放下时优先用仓库里的存货，没有存货才扣星尘。收回只回到仓库，不会再次变成星尘。双方用同一份版本号保存，后到的修改不会盖掉先放下的东西，也不会扣两次。
- 扩建接口列出初始小屋、花园住宅、双人别苑和专属庄园。初始小屋正在使用。花园住宅要花 200 星尘，只提高可摆放数量。后两个阶段仍返回未开放。
- 农田有四块菜地和一处果树位。生菜、月花和青梅的阶段、产量、浇水加速都在作物目录里。初始给少量木材、石材和种子。星尘仍从 60 开始，收获不会再发星尘。
- 可以开垦、播种、浇一次水、收获，也可以按冷却拾取少量木料和石子。工作台能把材料做成木板、石砖，以及可以直接摆放的木椅和花坛。
- 成长按服务端时间计算。页面关闭后继续长，成熟后保持可收。没有枯萎，也不需要打卡。
- 两个人同时收获或购买时只有一次成功。刷新、重复拾取和未成熟时的收获都不会增加资源。第一次收获某种作物会留下成长记录。
- 蓝铃的姿势序号按原来的 100 帧图集编排。打开庭院不再下载 `/world/pet-atlas.png`。庭院里的猫用同一套笔触，按站立、行走、睡觉、进食、洗脸、玩耍、抚摸和抱起循环，会沿寻路闲逛、跟随或被抱起。
- 每一对只有 `couple_pets` 一行。名字、亲密度、姿势、跟随、抱起、猫窝、玩具和装扮双方共用。改名同时写入空间里的猫咪名字。合影、改名和阶段变化进入共同记录。
- 打开页面不增加亲密度。冷却内可以再看一次动画，数值不变。两个人同时抚摸只有一次成功。饱腹感会回到平常的安心。离线时猫留在家里，没有离开，也不要求按时喂食。
- 装扮按亲密度解锁，画在原来的帧上。合影是标着临时的绘本记录，写两个人的昵称和猫的名字。
- 点对方角色会打开液态玻璃菜单。动作名称、说明和是否可点都来自目录。牵手、拥抱、跟随、共同坐下、双人合影、赠送礼物、共同看日落和双人野餐走同一套邀请、接受、拒绝、执行和结束。
- 需要双方的动作必须对方正在实时房间里，并由被邀请的人接受。对方不在时直接拒绝，不会让离线角色做出主动动作。挥手不建立会话，只挥自己的手。
- 服务端分配两个不同的空格。每个人只移动自己。牵手和跟随可以随时结束。跟随只让发起的人走，不拖动对方。
- 合影先捕获当前画面，确认后才写入共享相册，最多 12 张。另一对情侣读不到。礼物从共同袋子扣一份，同时接受只有一次成功。一句今晚见不扣材料。
- 共同种树要双方在线并确认，结束后写入同一本回忆。共同钓鱼和共同烹饪仍显示为以后一起，邀请返回未开放，不写共同记录。

## 验证

`node test/interact.mjs`：ALL INTERACT PASSED。覆盖坐下、占用、起身、距离不够、邮箱打开记录、未匹配不能写信、路灯开关、打卡打开纪念公园、真实纪念信息、空地块，以及坐着时不能改去别处。

`node test/map-engine.mjs`：ALL MAP ENGINE PASSED。走路和绕行仍可用。

`node test/world-flow.mjs`：ALL WORLD FLOW PASSED。九类交互对象都在，室内地图可单独读取，不存在的地图返回 404。匹配和首页入口没有被改坏。

Edge 无头浏览器：ALL INTERACT UI PASSED。坐下冲突、信件和打卡待开发、游客看不到编造的纪念日、空地、路灯、抚摸、照片、建造、中途取消、进入并离开房屋、拖动不触发交互，都按预期发生。页面没有脚本错误。

`node test/live-two.mjs`：ALL LIVE TWO PASSED。两个独立的 Edge 会话完成匹配后进入同一个世界。一方走到远处时，另一方看到这个人靠近目标。两边同时移动后，各自停在自己的目标附近。关掉一方后，另一方仍在世界里，并且看到对方离线、不再走。重新打开后位置恢复，在线状态也恢复。另一对情侣的会话里看不到这一对的人。未匹配的人打不开这条连接。页面没有脚本错误。

`node test/build-rules.mjs`：ALL BUILD RULES PASSED。覆盖转向、碰撞、重叠、扣费、仓库复用、旧版本冲突、伪造余额、扩建条件和地板重复更换。画面预览和服务端使用同一套判断。

`node test/build-flow.mjs`：ALL BUILD FLOW PASSED。未登录和未匹配不能布置。两人同时提交时只有一份成功，星尘只扣一次。另一对情侣看不到这些摆件。床可以放进屋里，不能放在庭院。地板和墙纸会保存。花园住宅因为星尘不够而拒绝，阶段没有被改掉。

Edge 无头浏览器，390 像素宽：ALL BUILD UI PASSED。进入建造、半透明预览、拖动吸附、取消、确认扣费、刷新后路还在、围栏挡住走路、拾起并收回仓库、仓库在刷新后还在、进屋里换地板并放下床，刷新后仍在。页面没有脚本错误。

`node test/farm-rules.mjs`：ALL FARM RULES PASSED。覆盖播种消耗、未成熟不产出、浇水只生效一次、成熟后只收获一份、过期版本冲突、伪造数量和价格、开垦、制作和拾取冷却。

`node test/farm-flow.mjs`：ALL FARM FLOW PASSED。未登录和未匹配不能种田。刷新不增加资源。两个人同时收获未成熟的作物不会得到产出。把种下时间改到服务端可计算的过去之后，同时收获只有一次成功，作物只增加一份。同时购买也只扣一次星尘。另一对情侣看不到这些资源。工作台做出的木椅可以摆进庭院，并且不扣星尘、不清掉作物。

Edge 无头浏览器，390 像素宽：ALL FARM UI PASSED。打开田地面板、种下一棵生菜、拾取一次、立刻再拾取被挡住、刷新后种子和木材数量不变、作物仍在生长、对方读到同一块田。页面没有脚本错误。

`node test/pet-rules.mjs`：ALL PET RULES PASSED。覆盖确定性闲逛、抱起超时后回到庭院、安心程度靠向平常、抚摸只加一次、冷却内不再加、过期版本冲突、伪造亲密度、合影只记一次、别人抱着时不能再抱。帧序号与 100 张图的顺序一致。

`node test/pet-flow.mjs`：ALL PET FLOW PASSED。未登录和未匹配不能养猫。刷新不增加亲密度。伪造亲密度被拒绝。两个人同时抚摸只有一次成功，立刻再摸一次数值不变。改名后双方和空间设置看到同一个名字。合影只进入一次共同记录。一方抱着时另一方会看到，并且不能同时抱起。呼唤后的跟随关系双方一致。另一对情侣从自己的蓝铃开始，看不到前一对的名字和合影。

Edge 无头浏览器，390 像素宽：ALL PET UI PASSED。图集加载后，连续采样的帧序号发生变化。点中庭院里的猫会打开照顾面板。抚摸后亲密度加一，再摸一次不加。对方读到相同的名字和亲密度。页面没有脚本错误。本阶段改过点击和页面之后又跑过一次，仍然通过。农场面板同样再跑过一次，ALL FARM UI PASSED。

`node test/coop-rules.mjs`：ALL COOP RULES PASSED。覆盖离线拒绝、未开放活动、发起者不能接受、接受后两格不同、拒绝、双方都能结束、过期邀请可以换、礼物库存、伪造字段、版本冲突、挥手不带动对方、跟随没有目的地、合影必须先开始、旁边没有空格，以及长椅的两格。

`node test/coop-flow.mjs`：ALL COOP FLOW PASSED。未登录和未匹配不能互动。目录里的 12 个动作都在。对方没有连上实时房间时，牵手、拥抱、坐下、合影、日落、野餐、礼物和种树都返回离线，木材数量不变。钓鱼和烹饪返回未开放，共同记录没有增加。伪造字段被拒绝。挥手不建立会话。另一对情侣看不到这次会话。没有进行中的合影时不能保存图片。

Edge 无头浏览器，390 像素宽，两个真实登录会话：ALL COOP UI PASSED。两边都在线后，点对方角色打开玻璃菜单，样式里有模糊。拥抱邀请被接受，两个人站在不同格子并同时做出拥抱，然后结束。挥手只出现在挥手的人身上。牵手、长椅两格、日落、野餐和跟随都经过确认。跟随期间对方自己的位置不变。钓鱼仍返回未开放。礼物同时接受只有一次成功，木材从 6 变成 5。合影确认后能读到 JPEG，再保存一次失败，游客和其他情侣读不到。关掉一方后，留下的人看到对方离线，拥抱姿势不再留在对方身上。页面没有脚本错误。

## 第九阶段修改的文件

- `src/coop-rules.mjs`
- `src/coop.js`
- `src/index.js`
- `src/room.js`
- `src/map-engine.mjs`
- `src/world.html`
- `src/admin.html`
- `db/20261206_world_coop.sql`
- `test/coop-rules.mjs`
- `test/coop-flow.mjs`
- `test/coop-ui.mjs`
- `docs/PROJECT_BLUEPRINT.md`
- `docs/ARCHITECTURE.md`
- `docs/DECISIONS.md`
- `docs/DEVELOPMENT_STATUS.md`

## 第十阶段修改的文件

- `src/life-rules.mjs`
- `src/life.js`
- `db/20261207_world_life.sql`
- `test/life-rules.mjs`
- `test/life-flow.mjs`
- `test/life-ui.mjs`
- `src/coop.js`
- `src/build.js`
- `src/index.js`
- `src/room.js`
- `src/map-engine.mjs`
- `src/world.html`
- `src/admin.js`
- `src/admin.html`
- `test/interact.mjs`
- `test/coop-flow.mjs`

## 验证

`node test/life-rules.mjs`：ALL LIFE RULES PASSED。草稿、已寄出的信、未到时间的信、共享愿望、伪造身份和日期、重复打卡、每日一问、管理员空视图、时间胶囊、种树和扩建都不生成假照片。

`node test/life-flow.mjs`：ALL LIFE FLOW PASSED。未登录 401，未匹配 403。五个地点都能读到。日记双方可见、另一对不可见。草稿在寄出前对方看不到，寄出后是同一封。定时信要到时间才出现。愿望可以只留感言，附上的 JPEG 进入原来的相册。并行打卡只有一条。管理员接口读不到信的正文。

Edge 无头浏览器，390×844，两个真实登录：ALL LIFE UI PASSED。底部记录可以写草稿并让对方看不到；寄出后另一页收到信箱提醒和同一封信；走到邮箱再打开，仍是这封信。共同种树确认结束后出现回忆。页面没有脚本错误。

同时复跑了地图、交互、建造、农场、宠物和互动的规则与接口测试，以及农场和宠物的手机页面。结果通过。没有发布生产环境。

## 第十一阶段修改的文件

- `src/map-engine.mjs`
- `src/world.html`
- `test/ambience.mjs`
- `test/visual-ui.mjs`
- `test/farm-ui.mjs`
- `test/pet-ui.mjs`
- `docs/PROJECT_BLUEPRINT.md`
- `docs/ARCHITECTURE.md`
- `docs/DECISIONS.md`
- `docs/DEVELOPMENT_STATUS.md`

## 验证

`node test/ambience.mjs`：ALL AMBIENCE PASSED。正午亮、夜里暗、春夏秋冬按月份、同一天的天气不带路径或阻挡、非节日日期没有彩带、低画质和减少动态的粒子数为 0。

`node test/visual-ui.mjs`：ALL VISUAL UI PASSED。在 320×700、390×844、430×900 和横屏 844×390 里，底部只有四个按钮，田地和猫咪收在面板里，状态栏有玻璃模糊，地图比旧的上下留白更高，页面不横向溢出。双指缩放不开始走路，地面指令仍然会走。低画质和减少动态会留在这台浏览器，刷新后还在。

地图、交互、世界、建造、农场、宠物、互动和记录的规则与接口测试都通过。农场接口有一次在本地数据库写入时出现瞬时的连接失败，单独重跑后 ALL FARM FLOW PASSED。Edge 无头浏览器：建造、田地、猫咪、记录和互动的手机页面通过。记录页有一次没在时限内看到信箱提醒，单独重跑后 ALL LIFE UI PASSED。没有发布生产环境。

## 第十二阶段修改的文件

- `src/map-engine.mjs`
- `db/20261206_world_interact.sql`
- `test/accept-probe.mjs`
- `docs/PROJECT_BLUEPRINT.md`
- `docs/ARCHITECTURE.md`
- `docs/DECISIONS.md`
- `docs/DEVELOPMENT_STATUS.md`

## 验证

`node test/accept-probe.mjs`：ALL ACCEPT PROBE PASSED。注册、退出、再登录、不能接受自己的邀请码、绑定后刷新仍在、草稿对方不可见、未匹配不能读记录、伪造星尘被拒绝且余额不变、游客打不开农场和记录、管理列表对游客返回 401、普通成员列出用户返回 403。390×844 的地图高 724。点房屋内格被挡住，点地面会走。断网后画布还在，恢复后再打开地图仍可用。打开庭院的请求里没有猫咪图集。

规则、情侣、世界、建造、农场、宠物、互动、记录和画面测试都通过。农场接口有一次在本地数据库写入时连接失败，紧接着重跑 ALL FARM FLOW PASSED。建造页面有一次没在时限内进入室内，宠物页面有一次抚摸没加上，各自紧接着重跑后 ALL BUILD UI PASSED、ALL PET UI PASSED。`node test/live-two.mjs`：ALL LIVE TWO PASSED。没有发布生产环境。

## 遗留

- 2026-12-07 08:05（北京时间）已发布试玩。首页、`/world` 和世界目录在生产环境。备份在本机 `C:\Temp\orbit-probe\backup-20261207.sql`。回滚代码可重新发布上一版 Worker。不要删除用户表或情侣表。
- 画面是程序绘制的绘本笔触，不是扫描画。人物还没有脸部照片。蓝铃的姿势序号仍按 100 帧图集编排，庭院不再下载这张约 1.6MB 的图，但文件仍由 `/world/pet-atlas.png` 提供。猫咪合影仍是绘本文字。双人合影保存的是庭院画面，不是两个人的脸。雨雪不改变走路。写一条节日记录不会改地图。
- 地图模板上的路灯和长椅刷新后回到初始状态。新放下的灯、椅子和围栏会保存。田地、猫咪、互动和记录按情侣空间保存。
- 两个人的脸部照片还没有业务接口。共同钓鱼和共同烹饪只有邀请接口，没有可玩的过程。小事清单目前是 12 条，不是自动完成的 100 件。定时信件没有后台任务。
- 这台浏览器里的心情和首页草稿仍不上传。初始星尘是 60。花园住宅要 200，所以现在还扩不了。双人别苑和专属庄园的接口在，阶段本身还没有开放。
- 生菜约 45 分钟，月花约 3 小时，青梅约 12 小时。这些时长在作物目录里，不在页面里。
- 本轮没有用真实丢包或真机内存做实验室测量，也没有用管理员口令登录后台。未登录时管理接口返回 401，页面外壳可以打开。
- 本地测试账号已清掉，剩余 0。目录数量与上一阶段相同。共同种树仍是需要双方确认的动作。

## 第十七点二阶段（2.5D 渲染正式集成，本地完成，未发布）

记录时间：2026-12-07。只改渲染层，业务规则、数据库、路由均未动；未部署生产。

- 资产：从 stage17/iso-standalone.html 提取全部 22 张内嵌 WebP 为 `src/assets/*.webp` 独立资源，另从美术批次补转仓库、桌椅、邮箱 3 张，共 25 张；`src/assets/manifest.json` 记录每件的占地、锚点（bottom-center）、图层、朝向（south，单朝向）、碰撞建议与动画状态。提取脚本 `stage17/extract_assets.py`。
- 服务：wrangler.toml 的 Data 规则只增加 `**/assets/*.webp` 一条 glob，路由未扩大；`src/index.js` 按 petAtlas 写法 import 并在既有 `/world/assets/<file>` 下发，未知文件名 404（本地实测 200/image/webp/404 均正确）。
- 引擎：`src/render-iso.mjs` 的投影函数内联进 `src/map-engine.mjs`（注明来源、需同步），新增导出 project/unproject/depthKey/anchorFor/applyCam/screenToWorld/resolveViewMode/isoAssetFor/isoIsDeck/ISO_ASSET_MAP；既有导出签名全部保留。createMap 新增 viewMode（URL `view` > localStorage `orbit-world-view` > 默认 iso），对外 API 增加 `viewMode()`/`setViewMode()`，world.html 探索面板新增 `viewToggle` 按钮（原有测试锚点原文与 id 未动）。
- iso 模式：地面逐格菱形三草纹轮换不描边；物体按 shape/kind 映射表用图（住宅、工坊、花坛、庭院灯、长椅、围栏、桌椅、猫窝、杂物棚、邮箱、三类树、石板路逐格贴图、池塘逐格水面），无映射回退原 painter（床、沙发、书架、室内墙面等不消失）；角色 slot-a/对方分别用男孩/女孩 idle/walk 正面帧按 mover 姿势切换，宠物猫用坐姿帧；深度按 depthKey 排序，脚底锚点 + 小物体 AO 垫影；点击/触摸经相机逆变换 + unproject 回世界坐标再走原 hitTest/寻路；拖拽平移、滚轮与双指缩放、相机跟随均已按投影公式分支实现；调试网格仅建造模式或 `?grid=1` 显示。桥面 deck 能力已就绪（isoIsDeck + 按桥面线反推脚底高度），但 yard-1 模板暂无桥数据，未硬加。
- paintObject 与 person 帧的图片地址放行同源相对路径（`/` 开头），https 行为不变。
- 验证：规则测试 9/9（map-engine、build-rules、farm-rules、pet-rules、coop-rules、life-rules、interact、ambience、stage17-iso）与新增 `test/stage17-integration.mjs`（37 项）全部通过；接口流程 6/6（couple/world/build/pet/coop/life）全部通过。farm-flow、accept-probe 与 UI 测试写死用户本机 Windows 路径，本机仍不可跑（已知，非代码问题）。
- 真实运行截图（本地 wrangler dev、游客视角、无页面错误）：`stage17/integration-world.png`（iso 默认视图）；`stage17/integration-world-flat.png`（`?view=flat` 回退视图）。浏览器实测 iso 点击寻路：角色由 (3,5) 走到 (11.25,5)，逆变换与寻路一致。
- 已知遗留：角色只有正面帧，移动不翻转、无四方向；猫只有坐姿帧（睡觉等姿势仍用坐姿图）；桥能力就绪但 yard-1 无桥；室内 house-1 的床/沙发/书架在 iso 下仍走原 painter 回退；名称标签沿用原 drawName 位置，个别与建筑图重叠。

## 第十七点三阶段（美术体系全面升级，本地完成，未发布）

记录时间：2026-12-07。只改渲染层与资产，业务规则、数据库、SQL、路由均未动；未部署生产。

- 资产（src/assets 由 25 张扩至 109 张，manifest.json 更新为 version 2 / stage 17.3，条目与文件一一对应）：男孩、女孩各新增 31 张——walk 四方向（front/back/left/right）各 4 帧循环、run_front 4 帧、idle back/left/right、动作单帧 sit/wave/hug/hold/watering/fishing/build/jump；小猫新增 walk 4 帧与 sleep/eat/play/pet 单帧（eat 复用 drink 帧、play 复用 pounce 帧）。地形拆分件 8 张：terrain_top_grass_a/b/c（纯顶部纹理）、terrain_edge_grass、terrain_face_soil、terrain_corner_out/in、terrain_edge_water。家具变体 3 张：prop_bench_side_01、prop_fence_wood_y_01、prop_chair_wood_01。建筑补项 3 张：building_greenhouse_01、building_pavilion_01、building_cathouse_01（batch1 已有精细版，验证质量后直接入资产，未重做；其余 5 栋现有建筑同为精细微缩风，按「已达标不重做」保留）。index.js 的资产 import 与 WORLD_ASSETS 表按文件重生成（109 项），下发路径不变。
- 引擎（src/map-engine.mjs）：新增导出 isoFrameFor（角色/宠物多帧选帧）与 ISO_ROT_VARIANTS。人物按 mover 的 facing 与 pose 状态选帧：walk 四方向 4 帧约 8fps 循环、run 正面用 run 帧组且其余方向 walk 加速约 12fps、sit/wave/hug/hand(hold)/photo 等动作单帧、idle 用方向静止帧并在绘制层做绕脚底的轻微纵向呼吸伸缩；右向帧为左向镜像素材文件，绘制不翻转。猫按 pet pose 映射：sleep/eat/play/pet 单帧、walk 4 帧循环、wash/hold 等回退坐姿帧。isoAssetFor 保持 17.2 语义（集成测试断言不变），isoObjectBox 对 character 层优先走 isoFrameFor。
- 地面：逐格 6 变体轮换（旧 3 种块图低透明叠纹 + 新 3 种纯顶部纹理），顶部纹理按格子基向量仿射贴进菱形（方向与格子一致）并按格哈希镜像；与水相邻的草格按朝向叠加 terrain_edge_water 过渡纹理。地图外围裙边：草格朝向非草格的前缘（南西/南东两边）挂 terrain_face_soil 立面（仿射贴图 + 暗色收尾），整块地有土层厚度；转角用同一立面纹理收尾（近似，corner 件已入资产但引擎暂未单独贴角件）；草格邻水时裙边即土岸。
- 家具朝向：建造放置物 rot 为 90/270 时，bench 用 prop_bench_side_01、fence 用 prop_fence_wood_y_01，缺变体的物品（lamp/mailbox/table 等）保持原图。
- 光影：建筑绘制前在脚底右下加一层按占地放大的柔和接触阴影（日光自左上）；小物体与角色/猫的 AO 垫影沿用 17.2；夜间庭院灯/住宅暖光沿用 17.2 的包围盒光晕，未重写 LOOK 体系（截图时段为白天，夜间光晕未在图内验证，代码路径未改动）。
- 验证：规则测试 9/9（map-engine、build-rules、farm-rules、pet-rules、coop-rules、life-rules、interact、ambience、stage17-iso）+ stage17-integration（37 项）+ 新增 test/stage17-anim.mjs（42 项：四方向选帧/帧循环/run 映射/动作单帧/猫 pose 映射/旋转变体/新建筑映射）全部通过；接口流程 6/6（couple/world/build/pet/coop/life）全部通过（首轮因本地注册限流 429，按 HANDOFF 做法清本地 auth_attempts 后全过）。新资产下发实测 /world/assets/char_boy_walk_front_0.webp 返回 200。farm-flow、accept-probe 与 UI 测试写死用户本机 Windows 路径，仍不可跑（已知，非代码问题）。
- 真实运行截图（本地 wrangler dev、Playwright Chromium、游客视角、无页面错误）：stage17/stage17.3-world.png（iso 全景：新地面纹理、外围土层裙边、建筑接触阴影均入画）；stage17/stage17.3-walk.png（点击地面后角色行进中：状态栏「正在走过去」、目标圈与角色位移可见）。
- 已知遗留与偏差：男孩 walk_left 原始条第 3/4 帧生成时方向翻转，已与 walk_right 对应镜像帧互换文件名修正（方向语义正确，步态相位为近似对齐）；女孩 walk_front 两帧偏四分之三侧脸、hug 帧手臂后方有小块白色残留、build 的锤子偏斧形；猫 walk 帧 0 与帧 2 姿势接近、头部比例偏大；idle_left/right 为四分之三视角（pilot 原图如此）。watering/fishing/build 帧已入资产与选帧映射，但当前业务 pose 状态尚无这三个状态名，属预置能力。温室/亭子/猫屋已入资产与引擎映射表（shape greenhouse/pavilion/cathouse），但建造目录与地图模板暂无对应条目，游戏内尚不可见。terrain_edge_grass 与 corner 两件已入资产，引擎地面暂未单独使用（裙边用 face 纹理实现）。桥、室内矢量回退等 17.2 遗留不变。

## 第十七点四阶段（多层立体地形及通行系统，本地完成，未发布）

记录时间：2026-12-07。新增地形数据层与通行规则；yard-1/house-1 对象坐标与全部情侣存档未动，地形缺省即全平地 z=0，与 17.4 之前行为等价；未部署生产，新 SQL 只在本地库执行。

- 数据模型：每格地形单元 {t: grass|water|road|soil|sand, z: 0..3 整数层, top: 顶部材质 id, face: 立面材质 id, pass: walk|block|water, link: none|stairs|ramp|deck, deckPeak 缺省 0.85}；地图级存 world_maps.terrain_json（{version:1, default:{...}, cells:{"x,y":{仅非默认格}}}，稀疏存储、缺省回退 default）。
- 规则模块 src/terrain-rules.mjs（纯函数、无 DOM，服务端与客户端同源）：parseTerrain（heightAt/cellAt/isWater/isDeck/deckHeightAt/effectiveHeightAt）、normalizeTerrain（world.js 透传前规范化校验）、buildTerrainGrid、canStep（同高可走；高差 1 需任一格 link 为 stairs/ramp；deck 格按桥面高度判定且可跨水；水面非 deck 不可步入；高差 >=2 永远拦截；有效高度差 <=0.51 视为同层、<=1.51 需连接件）、findTerrainPath（A*，签名与 findPath 一致）、screenToWorldH（逐高度层投影回查、菱形包含判定、高层优先）。新增 test/terrain-rules.mjs 27 项全过。
- 数据 db/20261207_world_terrain.sql（只加列 + 新数据，文件头注明生产执行需单独授权）：ALTER TABLE world_maps ADD COLUMN terrain_json；yard-1 写等价平地 terrain_json，house-1 不写（空即全默认）；新增示范地图 demo-1（18x12，INSERT OR IGNORE）含：北侧 z=1 台地（4 排）与高地住宅（shape house）+松树、高地南缘悬崖立面、纵贯河流（water 格、水面低于两岸）与高地边缘瀑布（waterfall 物体 + 水格落差）、木桥（deck 格 3 格跨河 + bridge 物体）、木台阶（link=stairs 两格 + stairs 物体）、斜坡（link=ramp 两格 + slope 物体）、低地花园（花坛/花丛/长椅/果树/庭院灯）、双人活动庭院（石板路 top=stone 一片空地）、种植区（soil 格 4x2 + farm 物体）、猫咪休息区（猫窝 + 柳树荫）。本地库已执行验证（demo-1 物体 18 件、地形稀疏格 105）。
- 服务端 src/world.js：/api/world/map 的 SELECT 带 terrain_json（旧库无列时自动退回旧查询），响应 map.terrain = normalizeTerrain(terrain_json)；只透传+规范化，不做规则判断。
- 引擎 src/map-engine.mjs：terrain-rules 核心函数内联（注明来源，terrain-rules.mjs 仍为单一事实来源）；既有导出与 findPath/buildGrid 原样保留，新增导出 parseTerrain/buildTerrainGrid/canStep/findTerrainPath/screenToWorldH 等。createMover 新增可选 config.findPath 覆盖（缺省 findPath）；iso 模式主角与宠物寻路走 findTerrainPath（地形+物体联合），flat 保持 findPath；setViewMode/loadScene 重置 mover。渲染：格子顶部菱形按 z*LEVEL_H 抬升；内部高差在南/东共享边挂 terrain_face_soil 立面（仿射贴图，高差 >=2 叠深色悬崖调）；地形水格画在本地形层 -0.35 的水面 + 波光动画（sin 相位 alpha 与偏移，减少动态时静态）；top 材质选纹理（stone 逐格石板、soil 棕土、其余沿用 17.3 六变体草纹）；岸线过渡纹理泡沫 alpha 脉动。高度感知命中：iso 点击/触摸改用 screenToWorldH（点高地不再错落低地），flat 保持原路径。角色渲染高度 = 脚下格有效高度（deck 用 deckHeightAt 拱形插值），按物体 id 做 0.45/帧平滑过渡；静态物体按南缘格地形高度抬升；无地形 deck 时回退 17.2 的 isoDeckZ 物体桥面高度。桥分层绘制：桥图按 deckLine（base 0.655/dip 0.14）拆远侧栏杆+桥面、支撑桥拱两层在正常深度序绘制，近侧护栏带（0.16 图高）在全部角色画完后、仅当桥附近有角色时补画。瀑布：资产图 + 向下滚动半透明虚线水纹 + 落点泡沫脉动（减少动态时静态）。boot 支持 ?map=<id> 指定初始地图（缺省不变），world.html 未改。
- 资产：楼梯 prop_stairs_wood_01、瀑布 terrain_waterfall_01、斜坡 terrain_slope_01、悬崖 terrain_cliff_01 四张从美术批次原图走既有管线（512px WebP q88）入 src/assets，manifest 与 index.js 资产表扩至 113 项；引擎 ISO_ASSET_MAP 新增 stairs/slope/waterfall/cliff 映射。石桥素材本轮生成失败（媒体工具报错且要求不重试），demo-1 按简报「二选一」只放木桥一座，石桥列为遗留。
- 验证：规则/单元 12 套全过（原 9 套 + stage17-integration 扩至 43 项，新增高度命中用例：台地格 (2,1)@z1 的屏幕点平面命中错落 (1,0)、高度命中返回 (2,1,z=1) + stage17-anim 42 项 + terrain-rules 27 项）；接口流程 6/6（本地库已执行新 SQL 的状态下）；map-engine 无 three 子串；world.html 锚点未动；LOCAL_AUTH 未进 toml。
- 真实运行截图（本地 wrangler dev、Playwright Chromium、游客视角、无页面错误）：stage17/stage17.4-demo.png（demo-1 全景：高地住宅与土层立面、木台阶、瀑布、河流、木桥、石板庭院、种植区、猫窝均入画）；stage17/stage17.4-bridge.png（经 view.moveTo 以地形寻路驱动角色走上桥面：人物站在拱形桥面上、近侧护栏遮住脚部，分层绘制生效）。
- 已知遗留：石桥未做（见上）；terrain_edge_grass 与 corner 件仍未被引擎单独使用（立面用 face 纹理实现）；demo-1 为示范地图，未挂任何互动/业务入口（无 interact 物体），仅经 ?map=demo-1 或 loadScene 打开；生产库 terrain_json 列与 demo-1 数据未写入（需单独授权随部署执行）。

## 第十七点五阶段（完整沙盘建造编辑器，本地完成，未发布）

记录时间：2026-12-07。在既有建造系统（couple_builds 文档、revision 乐观锁、星尘、仓库 stock、placed 数组）上扩展，不另起炉灶；未部署生产，新 SQL 只在本地库执行；生产库未动。

- 数据 db/20261207_world_build2.sql（新文件，旧 SQL 未动）：couple_builds 新增 terrain_json（情侣地形编辑层）与星尘日收入计数四列（dust_day/dust_harvest/dust_craft/dust_checkin）；住宅阶段 2/3 由 planned 改 open 并补 summary；world_build_items 新增 bridge-wood（木桥 3×1，kind bridge，30 尘）、stairs-wood（木台阶 1×1，kind stairs，10 尘）、greenhouse（温室 2×2，60 尘，stage≥1）、pavilion（亭子 2×2，80 尘，stage≥2）、cathouse（猫咪小屋 1×1，12 尘）五件，art shape 走引擎既有映射。build.js/farm.js/life.js 对新列全部 try/catch 降级：未执行本 SQL 的库（含当前生产库）按旧列集读写，行为与 17.4 一致。
- 地形编辑（build-rules.mjs）：doc 新增 terrain 字段 { [mapId]: { "x,y": {z?, t?, link?} } }（稀疏，旧存档缺省为空，cloneDoc 深拷贝）。新 op terrain：{x, y, dz:±1} 或 {x, y, set:{z?, t?, link?|clear}}，z 钳制 0..2，每次 2 星尘（常量 TERRAIN_EDIT_COST）；无变化时按 unchanged 返回不扣费。effectiveTerrainData(base, edits, placed, catalog, mapId) 为单一语义来源：地图基础地形 + 情侣编辑 + 已放置桥（占格 link=deck 可步行）/台阶（占格 link=stairs）叠加，引擎内联同版。
- 服务端验证（build-rules 纯函数，build.js catalog 提供 ctx.terrain 校验包：基础地形 + 关键点，关键点从地图互动 spot、角色出生位、农田格推导，仅 yard-1/house-1 开放编辑）：地形格被已放置物占格或模板建筑挡格覆盖 → BUILDING_SUNK；入口/出生格改高低 → TERRAIN_TRAP；连通性用对比语义（操作前 flood 可达集 vs 操作后）：操作前可达的关键点（住宅入口/农田/出生点/互动点）与已放置物站立格/占格不得变得不可达 → TERRAIN_TRAP（操作前就不可达的区域不误伤本侧编辑）；桥梁放置：占格须全为水面或 deck、两端外侧一格须为可步行陆地且与桥面端高差 ≤1 → BRIDGE_SPAN；台阶放置：本格或邻格须有恰为 1 的高差 → STAIRS_FLAT；place/move 增加地形检查（家具不能进水/不可放置格）；收回桥/台阶同样验连通（防把对岸隔开）；失败 op 一律不扣费，revision 乐观锁与 UNTRUSTED 纪律不变。
- 双人同步：查证为既有机制、无需改 room.js——build.js 与 farm.js 每次成功写库后 notify() POST 房间 /build 广播 {type:"build", revision}，room 向全部连接广播，引擎 socket 处理调用 refreshBuild：revision 相同忽略，否则重拉 build+farm；本地有未确认 draft 时 setBuild 保留 draft 并给出提示。coop-flow 回归通过。
- 客户端编辑器（map-engine.mjs + world.html）：截图验收时发现 #sheet 的 backdrop-filter/transform 会成为 fixed 定位的包含块、把面板顶出画面，且开 sheet 会把画布压矮——已将 #buildbar 元素移出 #sheet（id 与原文不变，仍在 .dock 内），建造模式改为不开 sheet（进出建造都走 hideSheet，画布保持全高），面板按视口 fixed 定位。面板按 Cozyrama 参考布局定型——左侧竖向物件面板（星尘与扩建入口、Search 搜索框按名过滤、分类选项卡 全部/地形/道路/桥梁/台阶/建筑/家具/植物/照明/装饰、真实素材缩略图网格，按钮文字与原版一致保留测试锚点，img alt 为空不污染 accessible name）、右侧竖排工具列（确认 id=buildConfirm/旋转/取消/收回/撤销）、底部中央操作提示胶囊（显示 draft 判定消息）。地形分类是工具组：提升/降低/台阶/斜坡/取消连接，点选后以 1×1 幽灵格跟随（点按地图移动、拖拽移动），confirmOp 生成 terrain op 走既有确认流。预览合法性走客户端同源规则（placementIssue + 有效地形 + 桥/台阶预判 + 地形工具的连通性对比预判），合法绿 tint、非法红 tint（iso 与 flat 两条绘制路径都补了绿 tint，原先只有红）。建造模式半透明菱形网格沿用 17.2 机制（build.mode 时显示）。撤销：boot 维护 op 历史栈（深 50），撤销 = 逆操作当新 op 提交（place→按新 id 回收、recycle→原位放回、move→移回、surface→换回、地形→set 绝对恢复编辑前有效格），服务端照常验证、revision 递增；expand 不可撤销。家具 move/rotate/recycle 在 iso 下沿用同一绘制，move 合法性新增地形检查（服务端 + 客户端同源）。
- 住宅四阶段：引擎住宅绘制按当前情侣 doc.stage 选图（0 初始小屋/1 花园住宅/2 双人别苑/3 专属庄园，游客与无 doc 时 stage 0）；新生成 building_house_villa_01（双层木别苑带阳台与前院花园）与 building_house_manor_01（石基圆塔庄园带喷泉庭院）两张资产，走抠图管线（本机 rembg/onnx 被内存限额杀，改用连通域黑底抠图 + 边缘去黑，脚本 stage17/process_stage175_assets.py）入 src/assets（384px WebP）+ manifest（115 项）+ index.js 资产表。
- 星尘经济（服务端规则 + 落库）：收入三路——farm 收获成熟作物 +2/份（每日上限 10）、工作台制作 +1（每日上限 5）、life 每日打卡 +1（每日 1 次）。计数存 couple_builds 的 dust_day（北京时间，与 life dayKey 同口径）+ 三个计数列，build-rules 的 applyDustAward 为单一裁决函数（跨日自动重置），farm-rules 收获/制作接入并写资源流水（收入 星尘 · 收获/制作），life.js 在打卡行真正插入后发放（planLife 的 ALREADY 与唯一约束保证每日一次，计数为第二层防线；走 revision 守卫更新 + 冲突重试 1 次 + 房间广播）。伪造字段拒绝：farm BANNED 新增 dustDay/dustHarvest/dustCraft/dustCheckin/lastDustDay，build/life 沿用既有 UNTRUSTED/FORGED 名单（含 dust）。满额日收入 ≈ 16（收获 10 + 制作 5 + 打卡 1），正常经营约 15/日：初始 60 尘起，花园住宅 200 尘约两三周可达，双人别苑 600、专属庄园 1200 为长线目标。
- 验证：新增 test/build-terrain.mjs 50 项全过（地形 op 合法/非法矩阵、困死环拒绝、压建筑、桥跨水合法/两端悬空拒绝、台阶高差、撤销逆 op、费用与 revision、UNTRUSTED、星尘收入上限/跨日/伪造、farm 集成进账）；规则/单元共 13 套全过（原 12 套 + build-terrain）；接口流程 6/6（couple/world/build/pet/coop/life，build-flow 中「专属庄园 planned」断言已按本阶段开放改为 open）；另有 17.5 端到端脚本对本地服务实测 14 项全过（目录五件新物、四阶段 open、地形 op 落库与持久化、门口/住宅本体拒绝、台阶落差放置、陆地架桥拒绝、双人旧 revision 409、打卡 +1 且重复打卡不再给）。farm-flow 的 API 断言全过，仅其自带的时间旅行 setup 写死 Windows 路径与 wrangler 命令，本机不可跑（已知环境问题，非回归）。map-engine 无 three 子串；world.html 既有锚点原文/id 未动（样式区追加面板 CSS，buildbar 元素移出 #sheet 但 id/内容不变）；LOCAL_AUTH 未进 toml。build-ui.mjs 与 farm-flow 的时间旅行 setup 同样写死 Windows Playwright 路径，本机不可跑，UI 行为改由本阶段的 Playwright 脚本（默认 chromium headless shell）实测覆盖。
- 真实运行截图（本地 wrangler dev、Playwright Chromium、已登录测试情侣的真实建造流）：stage17/stage17.5-editor.png（建造模式：左侧分类面板带缩略图 + 网格底板 + 绿色合法预览）；stage17/stage17.5-terrain.png（地形编辑后：抬高地形 + 木台阶 + 木桥跨水）。
- 已知遗留：flat 回退视图下住宅外观不随阶段换图（仅 iso 生效）；地形工具的 t（地表类型）切换未开放 UI（服务端 set 已支持 grass/soil/sand/road，面板未放按钮）；撤销栈为会话内内存栈，刷新页面即清空；桥/台阶的客户端预判不含连通性试算（服务端最终裁决，失败有中文提示）；生产库执行 build2 SQL 与部署需另行授权（含部署前备份）。

## 第十七点六阶段（游戏 HUD 与手机端沉浸式交互重构，本地完成，未发布）

记录时间：2026-12-07。用户本阶段明确授权改变 world.html 的 DOM 结构并同步更新页面断言类测试；业务入口与功能全保留，业务模块（build/farm/pet/coop/life 的 rules 与接口）零改动，room.js 零改动，无新 SQL，未部署，生产库未动。

- HUD 新结构（src/world.html + 引擎 boot 接线）：取消网页式整条顶部横条与底部按钮栏，画布改为全屏（#map absolute inset 0，打开面板不再压矮画布）。HUD 全部为悬浮液态玻璃小组件，backdrop-filter 只出现在家园芯片、右上小簇、左右侧栏、底部坞、设置面板与互动菜单等小面积元素上。左上家园芯片（沿用 id=statusBar）：双方头像（/api/world 的 home.me/partner 的 emoji，缺省用昵称首字兜底）、家园名称、在线状态（既有 #presence）、相伴天数（home.daysLabel + days），数据来自既有 /api/world 的 fillHomeChip 填充，不新造接口；窄屏（≤620px）时首页链接收进设置面板、天气芯片换行到右上簇第二行防重叠。右上簇：天气芯片 #weatherChip（季节·天气·时段·节日，由 paintLook 按 lookState 写入，30 秒定时刷新）、画质切换 #qualityToggle、设置入口 #exploreToggle。左侧竖排玻璃栏：建造/田地/猫咪/记录（buildToggle/farmToggle/petToggle/lifeToggle 原 id 保留，改为描边 SVG 图标 + 短标签 .btn-label，引擎所有改文字处改走 setBtnLabel 只写标签跨度）。右侧竖排：视角 #viewToggle、相机复位 #resetView、跟随开关 #followToggle（新增，见下）、互动 #playToggle。底部动态坞：探索模式为状态胶囊 #dockBar（#inspector 提示 + #stopMove 停下）；互动/农场/宠物/记录面板仍在 #sheet 内按既有 showSheet 语义切换；建造模式隐藏状态胶囊（.stage.building）只留建造坞。设置面板（exploreBox）保留原文静默行、legacyNote、lookLine 与地点 chips，工具行保留放大/缩小/动态切换并新增首页链接。
- 建造模式 HUD：17.5 左侧大面板退役，renderBuild 改为底部建造坞——头部行（星尘、扩建入口、Search 小输入，按名过滤资产栏子项）、分类行（全部/地形/道路/桥梁/台阶/建筑/家具/植物/照明/装饰，沿用 BUILD_CATS 与 BUILD_CAT_OF）、横向滑动资产栏 .build-rail（真实 WebP 缩略图 thumbButton 不变，地形工具在「地形」分类下入栏）、工具行（提示文案 + 旋转/收回/撤销/取消/确认，确认仍为 id=buildConfirm，disabled 逻辑与 op 流不变）。建造网格、绿/红预览、撤销栈（深 50）行为不变。
- 手机交互核查（逐项）：点地面移动——既有（探针实测通过）；点建筑/物体打开互动——既有（approach + inspector/互动面板路径未动）；点伴侣打开互动菜单——既有（onPartner → coopbox，探针以双端在线实测通过）；单指拖动平移——既有（阈值触摸 12px/鼠标 5px 未动）；双指缩放——既有逻辑，但 actorState 原先只报平面相机，iso 下 zoom 不可观测，本阶段改为报告当前模式的有效相机（iso 报 isoCam），探针实测捏合后 zoom 变化且不触发走路；镜头自动跟随——既有（手动拖动 userHold 暂停、下一次移动指令恢复），本阶段新补显式跟随开关 followToggle（引擎新增 setFollowEnabled/followEnabled，关闭时 follow() 直接返回，开启时清 userHold 立即恢复）；横竖屏自适应——既有 resize/ResizeObserver 机制上新补：画布全屏后旋转即全屏重排，HUD 全部用 env(safe-area-inset-*) 带 0px 回退定位，横屏矮高（≤500px）时侧栏按钮缩小，底部坞带 safe-area 内边距避开手势区。
- 环境与动画：时段四档——新增导出 phaseOf（清晨 5:00–10:00 / 正午 10:00–16:00 / 黄昏 16:00–19:30 / 夜晚 其余），paintNight 泛化为 paintPhase（清晨淡暖橙 0.08、黄昏暖橙 0.10、夜晚沿用原深蓝 (1-light)*0.38），lookState 新增 phase/particle 字段，时段只影响绘制不影响走路（ambience 语义不变，既有断言全过）。夜晚灯光增强：平面与 iso 两条路径的庭院灯光点新增金色径向渐变光晕（亮灯半径 0.85/暗灯 0.6 倍灯体）。新动画：植物摆动（iso 下 plant 层贴图物体绕底部锚点 ±0.022rad 正弦旋转，静止/低画质关闭；平面模式草叶摆动为既有）、烟囱炊烟（paintSmoke，住宅/工坊顶部 4 团（中档 2 团）粒子上升消散，低画质与减少动态关闭；平面与 iso 两路均接入）。既有保留：水面波光、瀑布流动、角色呼吸（17.3）、天气粒子。画质三档：quality 存量值 low/mid/full（full 即高档，兼容旧存档与 readLook 断言），粒子规模 full 1 / mid 0.5 / low 0（仅水波，paintAir 与 airCount 同步按 particle 字段缩放，无该字段时按 1 处理，既有 airCount 断言不变）；DPR 上限 full ≤2 / mid ≤1.5 / low =1（resize 按 lookPref.quality 取 cap，setLook 改画质后立即 resize 生效）；document.hidden 暂停绘制为既有（frame/kick + visibilitychange 未动）。
- 引擎新增小 API（均为增量，不改既有签名）：phaseOf 导出、view.setFollowEnabled/followEnabled、view.worldToClient（双模式世界坐标→客户区坐标，供探针与后续交互测试定位）、lookState.phase/particle、actorState 有效相机。
- 断言变更清单（test/visual-ui.mjs，用户授权范围内，仅页面结构类；*-flow 业务断言零改动）：(1) measure 的 nav 来源 `.dock nav button` → 左右侧栏 `.rail-left/.rail-right .rail-btn` 的 .btn-label 文本（底栏已取消，入口迁至侧栏）；(2) "dock is four"（底栏恰为 探索，互动，建造，记录）→ "left rail holds the entries"（左栏 = 建造，田地，猫咪，记录）+ 新增 "right rail holds view and play"（右栏 4 键含互动与相机）——原断言的「四大入口齐全」语义保留且覆盖更全（农场/宠物由面板内提升为常驻入口）；(3) "field and cat stay in the sheet"（farmToggle/petToggle 在收起面板内高度 <2）→ "farm and pet panels stay shut"（farmbox/petbox 面板初始高度 <2 且侧栏按钮高度 ≥44）——原语义是面板默认收起，新结构按钮常驻侧栏、面板仍默认收起，等价点落在面板上；(4) "field opens from the sheet" → "field entry is tappable in the rail"（仍在点击 playToggle 后量 farmToggle 包围盒 ≥44，语义为入口可见可点）；(5) 新增 "mid quality halves particles" 与 "high quality opens all particles" 两条（17.6 三档画质的新行为断言）。其余断言（map is tall、glass status、no sideways scroll、look is visual、quiet line stays、safe areas stay、pinch、walk、low quality is quiet、device look survives reload、drawing pauses、no page errors、actor was present）原文未动且语义不变；其中 "map is tall" 因画布全屏变为恒真（高度=视口高），保留作回归护栏。world-flow.mjs 的页面原文断言（同一张地图上的地点/尚未开放/无「寻路」）未改：静默行原文保留在设置面板内，继续通过。
- 验证：规则/单元 13 套全过（ambience、map-engine、stage17-iso、stage17-anim、stage17-integration 43 项、terrain-rules 27 项、build-terrain、build-rules、farm-rules、pet-rules、coop-rules、life-rules、interact）；接口流程 7/7（world-flow + couple/build/farm/pet/coop/life 六套，farm-flow 需本机 npx 垫片与路径符号链接才可跑通其自带的 Windows 时间旅行 setup，与 17.5 记录的环境问题相同，API 断言全过）；新增 test/stage17.6-probe.mjs 17 项全过（HUD 结构与数据填充、点地面移动、点伴侣出互动菜单、捏合缩放不走路、建造资产栏缩略图与工具齐全、注入时间夜晚时段）。visual-ui.mjs 本身写死 Windows Playwright 路径与 msedge 通道，本机不可直接跑（同 17.5），其断言已按上表更新，本地等价覆盖由 probe 提供。map-engine 无 three 子串；LOCAL_AUTH 未进 toml；情侣存档零影响（仅用新注册测试账号验证）。
- 真实运行截图（本地 wrangler dev、Playwright Chromium、已登录测试情侣）：stage17/stage17.6-hud.png（390×844 竖屏探索：新 HUD 全貌）、stage17/stage17.6-build.png（390×844 建造模式：底部资产栏 + 分类 + 工具行）、stage17/stage17.6-wide.png（844×390 横屏）、stage17/stage17.6-night.png（390×844 夜晚：addInitScript 注入固定 Date.now=2026-12-07 22:40 +08:00 实现，窗光与灯晕、炊烟可见，天气芯片显示「夜晚」）。
- 已知遗留：visual-ui.mjs 与 build-ui.mjs 等 Windows 向 UI 测试仍需在用户 Windows 环境跑最终确认（断言已同步新结构）；跟随开关为会话内状态（不持久化，刷新后默认开启，与既有 userHold 语义一致）；天气芯片在 ≤380px 宽度下隐藏（信息仍在设置面板 lookLine 中）；石桥素材仍缺（17.4 遗留不变）；生产部署与生产库 SQL（terrain/build2）仍待单独授权。

## 第十七点七阶段（2.5D 世界全面验收，本地完成，未发布）

记录时间：2026-12-07。本阶段是验收阶段：全部结论基于真实源码在本机实跑（本地 wrangler dev + 本地 D1 + Playwright Chromium），不引用 17.2–17.6 的开发报告下结论。未部署、未碰生产库。

### 环境说明（本机适配，非产品问题）

- UI 类测试写死 Windows 路径（file:///d:/ai/grok/winter-qa 的 playwright + msedge 通道）：本机用垫片模块映射到 playwright-core + Chromium headless shell（忽略 msedge 通道）后全部可跑；farm-flow 的 Windows wrangler 时间旅行 setup 用 npx 垫片（翻译 wrangler@4 与 C:\Temp 路径到本机等价物）跑通。最终仍建议在用户 Windows 环境复跑一次 UI 套件确认。
- 验收中途运行环境重启过一次，/tmp 本地状态被清空；已按 TAKEOVER 顺序重新初始化本地 D1（local-base → … → world_life → admin_logs → terrain → build2），服务与数据均恢复后继续。生产环境与此无关。

### 验收中修复的两个真实缺陷（已提交，全量回归通过）

1. **横屏侧栏按钮触控高度不足**（src/world.html）：横屏矮高（≤500px）时 .rail-btn min-height 为 42px，低于产品自身 44px 触控标准，visual-ui「landscape farm and pet panels stay shut」实测 farmH=42 失败。改为 44px（提交 142a6c7）。
2. **行走被布局刷新无故打断**（src/map-engine.mjs）：syncPlacements 重建网格时 `mover = null`，把行走中的目标一并丢弃；对方编辑建造、农场同步、作物计时刷新都会触发，角色走到一半无故停下（联机验收第 2 项实测复现：moveTo 返回完整路径，角色走出 0.16 格即停）。修复：作废 mover 前把未完成目标存入 resumeGoal，ensureMover 重建后按新网格重新寻路续行；loadScene 时清除（提交 142a6c7）。修复后联机验收全过，单元与 UI 回归全清。

### 测试适配（如实记录，非产品缺陷）

- test/build-ui.mjs、coop-ui.mjs、pet-ui.mjs 的点击坐标原本用平面专用 `tileToClient`，在 iso 默认视图下落点错误（点猫、点伴侣、建造拖拽三处实测失败）。先以模式感知坐标 `worldToClient` 独立复刻同一用户操作，三项产品行为全部正确（点猫开照料、点伴侣开菜单、拖拽吸附、拾起已放置物），确认是旧测试坐标假设过期后，才把三处测试改为 worldToClient（提交 4032c99）。
- test/coop-ui.mjs 点伴侣前增加「等对方停稳」：原测试在对方行走途中按其瞬时位置点击，点到的是身后地面（触发走路不开菜单）——iso 下行走时序与平面不同而暴露。产品行为经停稳后点击验证正确。
- test/build-ui.mjs 首跑有 1 项「inside the house」时限失败，立即重跑 ALL BUILD UI PASSED，与第十二阶段记录过的偶发时限问题同类。

### 一、视觉验收（截图 stage17/stage17.7-*.png，逐张目检）

- 已消除（通过）：基础矩形建筑（住宅/工坊为精细素材图）、火柴人人物（Q 版精灵帧）、纯色池塘（水面纹理+岸线，河流有泡沫动画）、缺少遮挡的物体（深度排序实测：树冠压角色、住宅压地形、桥三层绘制）、户外廉价占位素材（yard-1/demo-1 物体全部映射真实素材，manifest 115 项）。
- 已具备（通过）：高质量建筑与统一素材风格、立体地形（demo-1 高地/悬崖立面/土层裙边、情侣自建抬升格）、河流桥梁台阶（河、木桥、木台阶、斜坡、瀑布均入镜）、沉浸式建造界面（底部资产栏+真实缩略图+分类+网格）、完整角色动画（行走时 pose.frame 实测 0.27→4.47 推进、画布局部两帧像素不同、猫帧 52→54 变化，另有 stage17-anim 42 项帧映射断言）。
- **未完全消除（如实记录）**：① 地面棋盘格——草格明暗两色按格交替，远景仍明显呈棋盘格纹理（stage17.7-yard.png、stage17.7-demo.png 可见），格内有纹理但交替规律占主导，判定未通过，待大尺度纹理变化弱化；② 物体名称标签在小缩放下互相重叠并压住建筑（17.2 遗留仍在）；③ 室内 house-1 的床/沙发/书架在 iso 下仍走矢量 painter 回退，户外已无占位、室内未清。
- 自然光影：接触阴影与夜间灯晕路径在（17.6 夜晚截图已验），正午画面光影偏柔和，判定通过但不算强项。
- 历史问题逐项复核：石桥素材仍缺（src/assets 无石桥文件，demo-1 只有木桥）；terrain_edge_grass 与 terrain_corner_in/out 素材仍未被引擎引用（map-engine 引用计数 0，立面仍用 face 纹理实现）；女孩 walk_front 两帧略带侧脸、拥抱帧手臂后小块白边、猫 walk 帧头部偏大——三项素材均未重做，现状与 17.3 记录一致；flat 视图住宅外观仍不随阶段换图（阶段选图只在 iso 路径，HOUSE_STAGE_IDS 仅 iso 使用）。
- 附带观察：B 端截图中家园芯片在线文案显示「对方不在线」，但同一时刻位置同步正常（netState online 为真）——presence 文案更新滞后于实际同步状态，属显示层小问题，未在本阶段修。

### 二、功能验收（逐项实跑结果）

- 规则/单元 13/13：map-engine、interact、ambience、build-rules、farm-rules、pet-rules、coop-rules、life-rules、terrain-rules（27）、build-terrain（50）、stage17-iso、stage17-anim（42）、stage17-integration（43）——全部 ALL PASSED。
- 接口流程 7/7：couple-flow、world-flow、build-flow、pet-flow、coop-flow、life-flow、farm-flow——全部 ALL PASSED（farm-flow 含其 Windows 时间旅行 setup，经垫片跑通）。
- UI/浏览器 8/8：build-ui、farm-ui、pet-ui、coop-ui、life-ui、live-two、visual-ui、accept-probe——全部 ALL PASSED；stage17.6-probe 17 项 ALL PASSED；新增 stage17.7-accept（联机七项）与 stage17.7-visual（视觉+设备）ALL PASSED。
- 红线自检：map-engine 无 three 子串（grep 计数 0）；world.html 既有锚点原文/id 全在；LOCAL_AUTH 未进 toml；业务模块 rules 与接口零改动（本阶段只改 world.html 一行 CSS 与 map-engine 的 mover 保留逻辑）。

### 三、真实联机验收（test/stage17.7-accept.mjs，双账号双会话实测）

1. 移动同步：通过。A 停下后 B 端 remote 与 A 位置差 ≤0.35 格，滞后 ≤22ms（本机回环）。
2. 跨高度同步：通过（在情侣真实世界 yard-1 内验证：A 抬升 (13,7) 并设台阶连接、走上高台，B 端位置一致且该格 z=1）。demo-1 联机不适用：登录用户被存档位置锚定、进不去 demo-1（见 DECISIONS 17.7 条），demo-1 地形完整性由游客态单独核查通过（高地 z=1、台阶 link、桥面 deck、水面）。
3. 建筑编辑同步：通过。A 经 API 放置石板路，B 不刷新即见，revision 一致（1）。
4. 地形修改同步：通过。A 抬升一格，B 端 terrainCellAt 同格 z=1、revision 一致（4）。
5. 刷新恢复：通过。双方刷新后位置（6,5）、放置物、地形 z=1 全部恢复。
6. 断线恢复：通过。B 断开后 A 端显示离线；B 重连后状态重新同步，放置物恰好 1 件、星尘与 revision 无变化（50/4 前后一致），无重复扣费。
7. 情侣隔离：通过。第二对情侣看不到第一对的放置物与地形编辑（placed=0、目标格 z=0），自家存档为空。

### 四、设备验收（test/stage17.7-visual.mjs 设备矩阵）

| 视口 | 截图 | 点按移动 | 拖动 | 捏合缩放 | 打开建造 | 页面错误 |
| --- | --- | --- | --- | --- | --- | --- |
| 320×700 | stage17.7-dev-320x700.png | 通过 | 通过 | 通过（0.30→0.71） | 通过 | 无 |
| 390×844 | stage17.7-dev-390x844.png | 通过 | 通过 | 通过（0.30→0.72） | 通过 | 无 |
| 430×900 | stage17.7-dev-430x900.png | 通过 | 通过 | 通过（0.33→0.79） | 通过 | 无 |
| 844×390 | stage17.7-dev-844x390.png | 通过 | 通过 | 通过（0.45→1.08） | 通过 | 无 |

高处命中：通过——先走到高台附近、镜头停稳后，点抬升格 (15,9) 的投影点（z=0 投影上移 LEVEL_H*zoom），命中高台格并经台阶走上去（stage17.7-elevated.png）。注：镜头跟随缓动期间投影点会漂移，远处直接点算出的坐标可偏一格；另外抬升格若位于模板互动区（如猫咪活动区域 (12..14,6..7)）范围内，点按会先命中互动点走接近格——均为命中优先级与时序的实测事实，非缺陷。320 宽下庭院受左右侧栏挤压、名称标签出界截断（目检观察，交互不受影响）。

### 已完成 / 未完成 / 仅临时演示（三清单）

- 已完成：2.5D 等距渲染与正式素材体系（115 项）、多帧角色/猫动画、多层地形与通行（台阶/斜坡/桥面/高度命中）、沙盘建造编辑器（地形/桥/台阶/四阶段住宅/撤销/服务端全套验证）、星尘收入三渠道、17.6 沉浸式 HUD 与手机交互、四时段环境与画质三档、双人实时同步（位置/建造/地形/宠物/互动/记录）、本机全套测试绿灯。
- 未完成：石桥素材；terrain_edge/corner 素材未接入引擎；女孩 walk_front 侧脸、拥抱帧白边、猫头比例三处素材瑕疵未重做；flat 视图住宅阶段外观；地面棋盘格弱化；名称标签按缩放分级显示；可玩的共同钓鱼/烹饪（仍只有邀请接口）；小事清单仍 12 条（目标 100）；定时信件无后台任务；脸部照片无业务接口；模板路灯/长椅状态刷新不保存（17 前遗留）；生产部署与生产库 terrain/build2 SQL 未执行（待用户授权）。
- 仅临时演示：demo-1 示范地图（无互动/业务入口，登录用户被存档位置锚定进不去，游客可看）；本地库 yard-1 的 (12..14,3) 三格水面是 17.5 截图时为本地庭院临时设的桥基底（仅本地库，生产 SQL 里 yard-1 是等价平地）；17.6 夜晚截图用注入固定时间实现；stage17/iso-standalone.html 是 17.1 的独立预览存档，不进生产。

### 交接包

`handoff/ORBIT-handoff-20261207.zip`：含 src/（含 assets）、test/、db/ 全部 SQL、docs/、stage17/ 验收截图与素材脚本、wrangler.toml、TAKEOVER 记录。打包后已做 unzip -l 全量清单自检与敏感模式 grep 扫描（password/secret/token/cookie/session/.env），结果见 17.7 验收报告；包内不含真实账号密码、会话 Cookie、API 密钥、生产库备份与 wrangler 登录凭证。仓库根另有一份早期误提交的测试残片文件（字面名 C:\Temp\orbit-probe\farm-ripe.sql，内容是 farm-flow 时间旅行用的成熟时间 UPDATE），已从交接包排除，仓库内保留原样未动。



## 第十八点一阶段（正式情侣世界重构 yard-2，本地完成，未发布）

### 做了什么

- **新正式模板 yard-2（24×16，tile 48）**：一张统一世界含八区——双人住宅区、田园区、河畔区、高地花园、猫咪乐园、情侣广场、回忆角、自由建造区。河流是 terrain 真水格（22 格：高地泉池→瀑布→河道→下游），木桥/石桥为 deck 桥面格（可通行），台阶+斜坡连接 z=1 高地，边缘以树/岩石环围合。尺寸评估：24×16=384 格，寻路 A* 最坏数百节点、单帧可忽略；渲染走视野裁剪，390px 下约 11 格可视宽，负载与 yard-1 同级；手机横向滑动距离适中，再大则小地图缺位时寻路点击与镜头跟随成本明显上升，故定 24×16。
- **石桥素材**：按既有管线生成拱形石桥并抠图入库 `src/assets/prop_bridge_stone_01.webp`（manifest 第 116 项，占地 4×1，deckLine 语义与木桥同），引擎 ISO_ASSET_MAP 新增 `bridge-stone`。
- **草地棋盘格弱化**：地面纹理改哈希选取变体（替代 (x*7+y*13)%6 的系统性明暗交替），ISO 草地填充亮度带收窄；格线仍可辨但不再形成强棋盘。名称标签门控：仅建造模式、选中、或 2.3 格内显示（flat/iso 两路），解决 17.7 标签重叠遗留。进入 yard-2 时镜头 focusStart 聚焦本人（390px 约 11 格宽），不缩全图；该行为只对 yard-2 生效，yard-1 老情侣零变化。
- **新情侣默认 yard-2**：`couple_spaces.home_map` 新列（默认 'yard-1'）；绑定成功后置 'yard-2'；world.js/boot/room.js/快照锚定全部按 home_map 取模板，存档位置锚定兼容双模板。室内 house-1 不变，出门回到本情侣 home 模板的门前点。
- **老情侣升级机制**：GET/POST `/api/world/upgrade`（预览/确认/回退）。纯函数 `migrateWorldDoc`（build-rules.mjs）逐件裁决：同坐标合法→平移保留；非法→退回仓库并列明原因；地形编辑逐格裁决（与新模板水面/deck/台阶/斜坡/守卫格冲突→列明放弃）；迁移后做全图连通性复检，不通则整单拒绝、零写入。确认写入顺序：先存档到 `couple_world_archive` → revision 乐观锁更新 build doc → 切 home_map；回退从存档原样恢复并删除存档。客户端提交 coupleId/余额/数量一律 UNTRUSTED 拒绝；revision 不符 409。
- **业务按模板参数化**：build 的 packs 按各图自身物体/农田推导（不再写死 yard-1 坐标）；coop 点位类目录支持 `<id>@<mapId>` 变体行，解析优先本情侣 home_map 变体（yard-2 已补 sit/sunset/picnic/tree/fish/cook 六行，fish/cook 仍为未开放）；猫咪路线按 `world_pet_routes.map_id` 取本图路线。
- **拓扑修正（迁移校验实测发现）**：初版住宅 (1,6) 时住宅与工坊间 y5 走廊只剩 3 格，一把椅子+一格抬地即可封死高地——migrateWorldDoc 连通性复检正确拒绝。住宅西移贴边 (0,6)，门前点 (1,9)、出生位 (2,9)/(3,9)，咽喉回归用例已进模板测试。

### 验收（全部本地实跑）

- `test/yard2-template.mjs`：44 项全过——关键点全可达（含放置物阻挡下）、桥跨水合法、台阶落差 Δ=1、五区连通、无孤岛、边缘围合不挡路、迁移裁决冒烟、咽喉组合回归。
- `test/stage18.1-accept.mjs`：48 项全过——新情侣绑定直入 yard-2；老情侣（yard-1 有 2 椅+2 地形编辑、星尘 40）预览裁决与实际逐项一致；注入非法地形使确认失败（MIGRATION_BLOCKED、零写入、无存档残留）；过期 revision 409；确认后星尘分文不差；回退后 placed/stock/terrain/星尘与升级前 JSON 完全一致；第三对情侣隔离 + 伪造 coupleId 被拒；浏览器全流程（进世界→过木桥→上台阶→进出住宅→自由区建造→对方可见→刷新恢复）+ 320×700/430×900/844×390 加载，截图存 `stage18/`（01–06 序列 + 三尺寸）。
- 全量回归：规则 13/13、接口流程 7/7、UI 8/8、stage17.6-probe、stage17.7-accept、stage17.7-visual 全过。

### 测试适配（如实记录，均为页面/坐标类，断言内容未改弱）

1. build-ui：进住宅按当前图分支（yard-2 用 y2-int-house）。
2. life-ui：邮箱按当前图分支（y2-int-mail）。（该文件行尾由 CRLF 统一为 LF，内容不变。）
3. pet-ui：yard-2 先走近猫区再点猫（聚焦镜头下猫在屏外）。
4. coop-ui：B 站位 (8,5)→(9,9)（yard-2 工坊占地）；坐椅期望格按 yard-2 长椅 (6,10)/(7,10) 更新。
5. live-two：A 并发目标 (2,8)→(2,10)（yard-2 住宅占地）；两处 settle 等待 12s→20s 并注明原因（跨图行程+上报延迟实测约 10s，断言内容不变，属时序校准）。
6. stage17.7-accept：5 处写死 mapId "yard-1" 改为运行时读页面 homeMap。
7. stage17.7-visual：行走帧采样目标 (11,5)→(13,7)（yard-2 该格为河道）；遮挡构图改站住宅门前 (1,9)；高台段 mapId 改读 homeMap、接近点 yard-2 用东岸 (13,8)；高台段在发 API 地形 op 前先等房间 WS open（build 广播不补发，17.7 accept 的 netReady 等待同理）。

### 已实现 / 未实现 / 仅演示（三清单，18.1）

- 已实现：yard-2 统一世界八区与真地形河流/双桥/瀑布/台阶斜坡；石桥素材；新情侣默认 yard-2；老情侣可预览/确认/回退的升级；全部既有业务在 yard-2 可用（同步/寻路/住宅进出/建造/地形/农田/猫咪/打卡/记录/纪念树/星尘仓库）；标签门控；草地棋盘弱化；yard-2 聚焦镜头。
- 未实现：可玩钓鱼（钓鱼平台仅互动点/景观，fish 动作仍未开放）、可玩烹饪（cook 仍未开放）；秋千无素材，广场以长椅替代，未冒充；建造物木桥（3×1）受 BRIDGE_SPAN 全水面规则所限，除泉池列外无法跨 yard-2 河道——模板木桥/石桥才是正式过河点；flat 视图住宅阶段外观不随阶段切换；室内家具 iso 矢量回退；terrain edge/corner 素材仍未接入引擎。
- 仅演示：demo-1 仍为游客演示（登录用户被存档锚定，18.1 未改）；生产环境仍是 17 阶段前基线——代码态（本仓库）与生产态（线上 Worker a8be90e8、生产库仅执行到 life.sql）不一致，terrain/build2/yard2 三份 SQL 与全部 17.2–18.1 代码均未部署，待用户单独授权。

### 遗留

- build 广播不补发：页面若在 WS 加入前错过一次 build 广播，地形/布局不会自动重同步（需下一次事件或刷新）。17.7 起即如此，18.1 未改；建议后续在快照中带 build revision 做对账。
- life-ui 邮箱通知检查在开发服务器长时间高负载退化时可能超时（8s 窗口）；新启服务器与 17.7 基线均通过，属环境时序敏感。
- 升级入口在世界页家园面板（#upgradeBox），文案如实；回退入口仅在已升级且存档存在时出现。

## 第 18.2 阶段：游戏级场景美术重构（本地完成，未部署）

边界：不加新功能、只升画面品质；业务规则与存档结构零改动，建筑 footprint/互动点坐标未动；**本阶段未部署、未碰生产**，生产仍为 18.1 的 Worker 版本 fcd89b22。新增目录 SQL `db/20261207_world_art182.sql` 只执行了本地库，生产库没有（待未来与代码一并经授权部署，属预期的本地/生产差距）。

### 地表（第一优先级，棋盘格最终处理）

- 草地改走「连续值噪声 + 六纹理分区」：填充色沿值噪声（双线性插值，尺度≈3 格）在深绿→亮绿间连续过渡；六张全幅草纹（a/b 既有、c 换新、d/e/f 新增）按明暗排序、由同一噪声通道按色调选纹理，明暗处处一致；纹理用**世界空间连续采样**（整幅纹理按 4×4 格切分、每格采样对应子矩形），跨格连续流动。17.7/18.1 的逐格哈希选纹与旧 c 号点阵纹理（格纹感主犯）退役。远景截图（stage18.2-after-day）已看不出格状规律。
- 地表装饰层（纯视觉）：草簇/小花/碎石/落叶四种贴花按格哈希确定性分布（双端一致、刷新不跳动），只落在可步行草地格，避让被占用格与近水岸线格，零碰撞零规则；密度随画质分级（全 34% / 中 22% / 低 13%）；草簇/小花非静态时随风轻摆。
- 河岸过渡从草格分支抽成共用函数，草/土/沙三类地表与水相邻时统一叠加 edge_water 纹理与泡沫脉动，不再硬切。
- 立面丰富化：土层纹理空间内加两道沉积层理色带（内部立面与外裙边一致）；`terrain_edge_grass` 以「草唇」条带形式接入——沿立面上沿贴一段、fringe 垂过土面，两面在转角自然交叠。`terrain_corner_in/out` 经评估**未接入**：两件是整块 3D 立体渲染（约 2 层侧落差、自带顶面与阴影），与逐格仿射贴图的立面管线在比例/光影上不合，强行接入会在每个 Δz=1 转角出现贴图错位；草唇交叠已覆盖转角衔接需求。
- 雪天草地格叠加白色落雪层（alpha 0.26）。

### 水体

- 深浅分层：每帧按离岸距离 BFS（封顶 2 格）分浅/中/深三色；流向水纹沿「向更深一格」方向缓慢漂移（周期 2.6s、低透明，避免闪烁）；波光与岸边泡沫保留。
- 轻微倒影：北岸一格内的高大物体（树/建筑）在贴岸水面留纵向压扁镜像（翻转 + alpha 0.15 + 轻微横摆），裁剪在水格内；低画质或缩放 <0.7 时关闭。
- 雨天水面涟漪：水格上扩散的小椭圆环（相位按格哈希错开，上限 22 个），低画质关闭。
- 石桥 `prop_bridge_stone_01` 质量复核通过（与新风格同系），未重做；桥三层遮挡经河畔截图复核正确。

### 建筑、植被与室内

- 四个住宅阶段图（starter/garden/villa/manor）风格复核通过：本就是同系木质 + 陶土暖顶语言（高阶带花箱），未重绘；窗光/灯晕沿用既有光源体系。
- 新增素材（生成 + 既有抠图管线，全部 WebP、manifest 登记、index.js 资产表下发）：橡树、灌木、景观石（经 art182 目录成为可建造物，kind 通用、无规则改动）；室内床/沙发/书架/厨房柜台四件真实素材图，消除 house-1 的 iso 矢量回退（桌/椅 17 阶段已有素材）；厨房柜台同时成为可建造家具。
- 季节变体：橡树/灌木在 manifest 登记 `seasonVariants`（spring/summer 指向本体图）+ `seasonNote`；**秋/冬变体图未生成**（本阶段取舍），引擎无变体时回退本体图——只登记了已生成的，不冒充四季全套。
- 接触阴影与深度遮挡沿用既有体系，河畔/室内截图复核（树冠压人、屋檐压墙、家具落地阴影）无回归。

### 氛围与细节动画

- `paintPhase` 去整屏纯色覆盖：清晨 = 低底色 + 顶部暖染渐变 + 薄雾层（4 团径向雾缓慢漂移，低画质关）；黄昏 = 低底色 + 左上暖阳径向光；夜晚 = 自上而下深蓝渐变（顶部 (1−light)×0.34、底部减半）+ 萤火虫（14 只，闪烁游走，低画质/无粒子关）+ 既有窗光灯晕。整屏单色仅留 0.05 级底色微调。
- 灯光呼吸：灯晕半径 ±7%、窗光亮度 ±12% 缓变（减少动态时恒定）。
- 雪天积雪：建筑/植被顶部叠加径向渐变白盖（屋顶/树冠），与地面落雪呼应。
- 蝴蝶：最多 2 只沿花坛/花丛物体做利萨茹低飞 + 翅膀轻扇；低画质/减少动态关闭。炊烟、树叶摇曳、角色呼吸保留。

### 素材体积账

- 基线（18.1，HEAD）：`src/assets` 共 6,008,748 B，其中 WebP 116 个 / 5,956,046 B。
- 18.2 后：共 6,395,274 B，WebP 130 个。**净增 +386,526 B（约 +377 KiB）**。
- 新增 14 个文件共 616,710 B：terrain_top_grass_d 136,922 / _e 102,232 / _f 108,764；decor_tuft_01 15,806 / decor_flower_01 14,180 / decor_pebble_01 10,140 / decor_leaf_01 14,444；prop_bed_01 20,790 / prop_sofa_01 22,326 / prop_shelf_01 22,538 / prop_kitchen_01 25,862；plant_tree_oak_01 42,898 / plant_bush_01 51,146 / prop_rock_01 22,566。同时 terrain_top_grass_c 换新由 350,442 B 降至 120,258 B（−230,184 B），抵掉大半增量。
- 首屏增量（估算）：世界页素材全部走既有 `loadIsoImage` 按需懒加载；首屏（yard-2 出生视图）新增实际拉取 ≈ 草纹 d/e/f（347,918 B）+ 装饰四件（54,570 B）− c 图节省（230,184 B）≈ **+172 KB**；室内四件与橡树/灌木/景观石仅在进屋/摆放到可见时才加载。

### 验收（全部本地实跑）

- 截图：`stage18/stage18.2-before-*.png`（开工前基线，基线引擎 + 旧素材）与 `stage18/stage18.2-after-*.png`（day/dawn/dusk/night/rain/snow/river/interior 共 8 张）同场景对照，逐张目检通过。方法：本地 wrangler dev + 测试情侣（orbit-182-*@example.com），`Date.now` 注入切换时段/天气（天气由日期推导：2026-12-09 晴、12-07 雨、12-12 雪）。
- 回归：规则 13/13（stage17-integration 因 bed 已有正式素材映射，旧「未映射回退」断言改用至今无素材的 marker，并补 7 条新映射正例，断言总数 43→50，未改弱）；接口流程 6/7 + farm-flow 部分（见下）；UI 8/8；stage17.6-probe、stage17.7-accept、stage17.7-visual、stage18.1-accept、yard2-template 全过；map-engine 无 `three` 子串；普通模式无建造网格（截图自证）。
- 帧率（本机软件渲染 headless 实测）：基线 32.3 FPS → 18.2 为 30.3 FPS（同为 390×844@2x 全图场景；真实设备 GPU 绘制下差距可忽略）。

### 如实记录的环境限制与抖动

- farm-flow 的 `d1()` 辅助函数写死了 Windows 路径与 `npx wrangler@4`，在本 Linux VM 上无法执行（npx 为残缺 shim、miniflare 本地库文件名与路径绑定，垫片尝试未通）；其在该辅助被调用前的全部业务断言通过，farm-rules 规则套件全绿。此为既有测试基建限制，与 18.2 改动无关（失败点在测试子进程的路径处理，不涉及引擎/规则代码）。
- pet-ui「点猫开照料」、life-ui「信箱通知」、stage18.1-accept「上台阶超时」均为时序型断言，在本 VM 高负载/多套件连跑时偶发超时；单独运行均通过，且 pet-ui 同一断言在基线引擎上同样偶发失败——属 VM 软件渲染环境的既有抖动（17.7/18.1 文档已记同类现象），非 18.2 确定性回归。

### 已实现 / 未实现（18.2）

- 已实现：地表噪声化 + 世界空间连续纹理 + 装饰层 + 岸线共用过渡 + 立面层理与草唇；水体深浅/流向/倒影/雨涟漪；室内四件素材化 + 厨房柜台入目录；橡树/灌木/景观石入目录可建造；氛围组合管线（雾/暖阳/夜渐变/萤火虫/灯光呼吸）；雪盖与落雪；蝴蝶与装饰随风。
- 未实现（如实）：植被秋/冬变体图未生成（仅登记春/夏与回退说明）；terrain_corner_in/out 未接入（评估结论见上）；倒影仅覆盖北岸相邻一格、非全景镜像；生产环境未部署本阶段任何内容（代码、素材与 art182 SQL 均在本地，待用户单独授权）。

## 第 18.2.1 阶段：游戏级视觉品质专项重构（本地完成，未部署）

边界：yard-2 功能骨架冻结（模板坐标/footprint/互动点/地形拓扑/农田格/出生点/house-1 布局未动，无新 SQL、无模板数据变更）；业务、存档、服务端规则、联网零改动；**本阶段未部署、未碰生产**，生产仍为 18.1 的 fcd89b22。18.2 的 art182 SQL 仍只在本地（未来部署须一并带上）。

### 悬浮地图与围合层（§1）

- 引擎侧非交互环境围合层：`apronSpec/apronCellAt` 按最近边缘格外推伪格（北 18 / 南 14 / 西 12 / 东 12 格），北侧逐圈抬升成高地（封顶 z=3）+ 河道向南蜿蜒汇入椭圆小湖、北侧源头泉池外延；纯绘制层，不进 DB、不入 state.objects、无碰撞/寻路/命中。
- 环境精灵（`buildEnvSprites`，确定性哈希分布）：北/西/东林带（距离越远树越大）、南侧灌木草坡与湖岸草簇、图内植被群落簇（噪声场选点，乔木+灌木+花簇成簇而非孤植）、高地边缘灌木、河岸草簇。围合精灵烘焙进地面分块（见 §8），图内群落保留逐帧轻摆。
- 默认竖屏进入视角场景覆盖率：画布像素每 6px 抽样，与冬日天空渐变逐行期望色比对（通道差 <16 记背景），实测 **89.8%**（目标 ≥85%；方法与数值见 stage18/stage18.2.1-evidence.log）。画布外底色与 `paintSky` 底部改为场景衔接绿 `#9db98a`，页面底色同步改绿色渐变，仅作极小余量兜底。
- 远景幕布：等距菱形四角天然填不满矩形画布，`paintSky` 在户外场景加两层远山/林线剪影带 + 底部近景草甸带（屏幕空间静态波形，夜间自动压暗），顶部两角的空白从此是分层远景。
- 关键缺陷修正一：分块画布早期版本整块满铺基底色，相邻块边距区的满铺色盖掉先画块的纹理地面，形成规则平板绿带与三角碎片（围合截图中地面碎片化散布的根源）；改为仅在本块自有格菱形下垫底（向外扩 ~3%/6% 封接缝），边距区保持透明后地面恢复连续。
- 关键缺陷修正二：切场景时存在一条绕过 loadScene 尾部重建的时序，环境精灵表未按新场景对齐，院子的围合林带被烘进 house-1 地块（室内四周出现森林）；已在 drawIso 绘制前加场景归属校验（envSceneId 与 layout.id 不一致即重建），室内恢复干净。

### 镜头（§2）

- 双模式：探索（默认）/ 全景（`#panoramaToggle` 临时全览，退出恢复进入前镜头与跟随态）；人物平滑跟随沿用，平移/缩放平滑沿用。
- 捏合缩放重写为锚定式：捏合开始时捕获锚点（双指中点对应的世界点）与起始距离/缩放，过程中锚点世界点始终压在移动的中点下（缩放中心保持）；平面视图保留增量 `zoomAt`。
- 快速回人物：镜头组「回位」改走 `focusHome()`（yard-2 回出生点并恢复默认缩放，其它地图仅回中，不改 yard-1 存档语义）；镜头边界改按围合层扩展边界夹取（5% 过冲，旧值 15–20%），边缘不露大面积空白。

### 地面伪影（§3）

- 逐层排查结论：深色小方块 = 装饰层碎石贴花过密过大（占比下调、尺寸 0.30→0.20、簇分布改噪声门控）；白菱形边框 = 分块纹理未就绪时的接缝露底（块基底垫色 + 纹理就绪后整块重烘焙）；细网格 = 建造网格层（本就仅建造模式）与岸线硬边（岸线改静态哈希透明度叠加 + 湿边带，水纹/泡沫移至帧循环 FX 层）。普通模式 12 张验收截图逐张目检无网格、无黑块、无调试边框。

### 比例规范（§4）

- `docs/ART_SPEC.md` 落档：投影常量（TILE_W 96 / TILE_H 48 / LEVEL_H 24）、锚点（底边中心）、光源（左上）、默认镜头（≈10.6 格宽）与各类素材登记尺寸区间，数值均为引擎常量与实测值。
- 猫比例修正：猫帧绘制宽 0.9→0.36 格（仅绘制缩放，碰撞与业务坐标未动）。实测（源图 alpha 包围盒，世界像素）：男孩 idle_front 内容高 79.2；猫 sit 31.8（比 0.401）、walk 33.2（比 0.419），落入目标 0.35–0.5。人物在默认镜头下 ≈29.2 CSS px（@2x 约 58 设备 px），清晰可辨。

### 植被群落与季节（§5）

- 群落化与变体：见 §1 环境精灵；同种以缩放区间（0.85–1.3）+ 镜像 + 已有变体图出外观差。
- 季节变体真正生成：橡树/松树/果树/柳树/灌木共 10 张秋（暖色叶）/冬（脱饱和 + 顶部积雪）变体图（由本体图程序化调色生成，与本体同画风同尺寸），登记 manifest `seasonVariants` 并入资产表，引擎在 `isoObjectBox` 绘制时按 LOOK 季节换图（导出映射不变，集成测试不受影响）；秋/冬证据截图 stage18.2.1-season-autumn/winter.png。
- 未做（如实）：倒木与芦苇/蕨类专用素材未生成，河岸植被以既有草簇贴花代偿；远景元素未做逐精灵去饱和滤镜，以尺度 + 氛围雾区分层次。

### 水体融合（§6）

- 岸线不规则化：岸线叠加改按格哈希的静态透明度（0.6–0.9）+ 向水内收的湿边带；浅水区水底石块（离岸 0 层、哈希疏落）；桥影：deck 下方真实水格沿光源反方向偏移 (0.35, 0.5) 格的暗色菱形；瀑布底部新增水雾径向团 + 扩散泡沫圈。水深 BFS 按地形版本备忘，避免每帧重算。

### 移动端 UI（§7）

- 推翻 17.6 双侧栏：底部中央五入口 **生活 / 建造 / 互动 / 手账 / 背包**（映射：生活 = 田地+猫咪抽屉；建造 = build；互动 = coop/play；手账 = life 记录；背包 = 家园面板（地点/仓库库存/设置工具））；左上双头像关系芯片；右上星尘 + 设置等紧凑芯片；右侧中部仅镜头组（视图/全景/回位/跟随）；功能面板统一为可收起底部抽屉；底部说明条改自动消隐的提示丸（3.4s）；首次进入引导卡（localStorage `orbit-guide-v1`，只出一次）；名称标签改深色小气泡（取消白矩形大标签，18.1 门控保留）。功能入口一个未丢（visual-ui/stage17.6-probe 等价断言已逐项核对）。
- 等价断言更新（仅选择器/文案等价替换，业务断言未改弱）：visual-ui 与 stage17.6-probe 的侧栏断言改 Tab 栏/镜头组等价断言；farm-ui（2 处）/pet-ui（1 处）入口点击由 #playToggle 改 #livingToggle；life 通知文案「记录 · 新信」随按钮更名为「手账 · 新信」（引擎 WS 处理同步）。

### 性能（§8）

- 静态地形分块预渲染：8×8 格离屏块缓存（键含地形版本/天气/季节/缩放档），围合精灵与地面一并烘焙；缩放自适应烘焙分辨率 + 像素预算 LRU（36M px，当前帧集合不淘汰），解决早期版本缓存抖动（稳态前帧时曾达 400ms 级）。装饰分布全部预计算，帧循环只贴图 + 动态层；单帧绘制对象约 1059→476。
- 实测（本机软件渲染 headless，390×844@2x，滚动 60 帧均值）：进入稳态（出生点静止）≈19–23ms/帧，行走 ≈40.7ms/帧，全景 ≈37.7ms/帧（后两者为暖机后同口径）；首屏预热期因分块烘焙帧时可达 50ms 级、约 2–4s 收敛。18.2 同口径基线 30.3 FPS（≈33ms/帧）。首屏网络（进入世界至可交互后再 2.5s，本地未压缩口径）：45 个请求 / 3,227,742 B，其中图片 2,749,260 B（出生视图懒加载的植被/建筑素材）、引擎脚本 315,929 B、文档 20,270 B、接口 142,283 B。performance.memory 在 headless shell 下只返回钳制占位值，不可用。**真机数据本环境没有，标注「真机待用户验收」**，不以软件渲染数据冒充。
- farm-flow 跨平台修复（仅测试基建，断言未动）：`d1()` 的 wrangler 解析改为 ORBIT_WRANGLER 环境变量 → 本地 wrangler4 安装 → PATH → npx 兜底；状态目录 ORBIT_STATE_DIR → 平台默认（win32 C:\Temp\orbit-state，其它 /tmp/orbit-state）；临时 SQL 改 os.tmpdir。本 VM 上 `ALL FARM FLOW PASSED`。

### 验收（§9）

- 全量回归全绿：规则/节点 11 套、接口流程 7 套（含修好的 farm-flow）、UI 8 套 + stage17-anim、stage17.6-probe、stage17.7-accept、stage17.7-visual、stage18.1-accept、live-two、accept-probe；map-engine 无 `three` 子串。coop-ui/life-ui 各有一次实时投递断言在 VM 被已终止测试的残留浏览器进程抢占 CPU 时失败，干净环境单独重跑均全过（与 17.7/18.1 记录的同类环境抖动一致，几何/状态探针复核功能本身无恙）。
- 12 张真实运行截图 `stage18/stage18.2.1-01..12.png`（本地服务、真实登录绑定情侣、yard-2、注入固定日期）+ 秋/冬季节证据 2 张，逐张目检通过；操作证据（移动/上台阶/跨桥分段走位/拖拽缩放/进屋/双人同步/全景进出）见 stage18/stage18.2.1-evidence.log；与 18.2 同场景对照 2 组（默认进入 vs stage18.2-after-day、河畔 vs stage18.2-after-river）。
- 素材账：WebP 140 个，共 6,737,479 B（18.2 为 130 个 / 6,395,274 B；净增 +342,205 B，全部为 10 张季节变体图，逐项体积见 manifest）。
- 环境事故记录：验收中途运行环境重启一次，/tmp 本地状态与 /d: 测试垫片被清；已按 TAKEOVER 顺序重初始化本地 D1（local-base → … → yard2 → art182）并重建垫片后继续，生产与此无关。
- 未实现/遗留（如实）：可玩钓鱼/烹饪仍为邀请制（17 阶段既定）；角色帧旧瑕（女孩 walk_front 微侧脸、拥抱帧白边、猫 walk 头略大）未重绘（本阶段明令不重画角色）；倒木/芦苇专用素材未生成（见 §5）；生产未部署本阶段任何内容。

## 第 18.2.1 阶段第二轮：按正式设计参考包校准深化（本地完成，未部署）

用户 2026-12-07 提供正式设计参考包（ORBIT-18.2.1-视觉参考包：README/Muse-START/render-spec/acceptance/design-tokens/preview.html/两张参考图），要求逐项对照找差距补齐、按 A→G 留证。本轮为校准深化而非推倒重来：yard-2 功能骨架冻结（模板坐标/footprint/互动点/地形/农田/出生点零改动，yard2-template 全过守住）；业务/存档/服务端规则零改动；生产未触碰（仍 04542fb0）。逐项验收表落成 docs/ACCEPTANCE-1821.md（A/B/C/D 全条目 PASS + 证据路径）。

### 差距清单与处置

- 猫/人高比超限（第一轮实测 sit 0.401 / walk 0.419，tokens 带 0.25–0.4）：人物 iw 0.9→1.1、猫 iw 0.36→0.35（仅绘制缩放，isoAssetFor/isoFrameFor/isoFrameOf 三处）。复测（可见像素）：sit 0.319 / walk 0.334 / play 0.334 / pet 0.333 / eat 0.286 / sleep 0.251，达标。
- 人/门高比不达标（第一轮未测）：实测住宅门叶可见高 ≈106 img px（视觉定位 + 放大裁剪复核门楣/门槛），绘制比 1.15 世界 px/img px → 门洞 ≈121.9 世界 px；人物 79.2 时比值 0.650（带 0.75–0.95 外）。iw 1.1 后人物 96.8 → 0.794 达标。测算全文入 docs/ART_SPEC.md（旧比例表同步更新）。
- 色板对齐（在既有连续采样/深浅体系内调色，无棋盘回归）：水深三档 #79b4d6/#5ea3cc/#478cbc → #87CDBF/#5FB3A6/#357D80（两端即 token waterShallow/waterDeep），LOOK.water 同步 #87cdbf；草地填充 #6fae50→#80bd5d 改为 #5f7c44→#8cab60（向 grassShade/grassBase/grassLight 色带靠拢），分块底色 #639a49→#6f8f4e，纹理之上新增 13% 的 token 基色 #829D54 色调和层；石板路基色 #cfc4ae→#d6c09c、土路 #bd9264→#d3ac7c 改为 #c7a677→#d8bc92（向 path #D5B890 靠拢，数据层地形类型不变）。截图像素复核：草地均值距 grassBase 16→13；水体均值 G 通道由低于 B 转为高于 B（蓝→青绿），距 waterShallow 65→54。
- HUD token 对齐（src/world.html）：.glass 改 token 奶油玻璃 rgba(255,249,233,0.91) + blur 12px + 阴影 0 6px 20px rgba(22,39,19,0.15)；底栏按钮 52→56px（内容高 66px，实测 border-box 68 含 2×1px 边框）；抽屉 max-height 42vh→45dvh；动效 .42/.45s→240ms；边距 8→12px（状态栏/系统簇/镜头簇/dock）；文字色 #5c4636→token ink #3D4636；触控 <44 的 7 处控件全部提到 44（hud-btn/stopMove/guideClose/build-head/build-search/build-toolsrow/build-cats）。布局层级与 preview.html 一致（顶部双人状态 + 紧凑星尘/设置、底部五入口、抽屉、hint/toast/marker 式反馈），数据与功能全为真实系统，未抄占位数据/emoji；农场/猫咪仍从「生活」进入。
- A 分层排查留证：引擎新增地面分层开关 layerFlags{texture,decor,path,shore} + view.setLayerFlags/layerFlags/frameTimes（默认全开、全开时渲染不变，仅诊断用）。同机位五图 stage18.2.1r-layer-*.png + PIL 差异：关纹理 6.6% / 关装饰 4.4% / 关路径 7.6% / 关岸线 5.5% 像素变化；关路径目检路面干净回退草地、无黑块透底；普通模式零网格（网格仅建造模式，stage18.2.1r-buildgrid.png）。
- B 深化：立面新增石砌层理（纹理空间横向灰缝 + 逐行错位竖缝 + 石色轻染，alpha 克制，呼应参考图台地石墙）；河岸新增 isoBankDecor 装饰层——近水草/沙格靠水侧点缀水草簇/石块簇（确定性哈希、约四成留白、占用格不落、纯视觉）；路径连续成网维持既有 yard-2 路网（石板广场 + 土路农田，渲染色已向沙土系靠拢）。
- C 局部精修：出生点周边（住宅台地/双桥/瀑布/农田/猫区）以新比例、新色板、河岸层、石砌层理统一呈现，见 after-house/after-river 目检；存量升级机制仍 /api/world/upgrade（stage18.1-accept 守住）。
- D 素材补缺：新增 plant_reed_01（芦苇/香蒲，54,434 B，供河岸层）与 plant_fern_01（蕨，55,780 B，入地表装饰池），走既有黑底抠图管线（stage18/process_stage1821r_assets.py），manifest 登记 140→142。分组核查：草纹 6 变体、植被 8 类型、建筑 10、角色全帧组 + 猫 10 帧达标；高差件/路径件为单图变体 + 程序化层理补足，未达每类 3–5 图变体的理想值，如实记录于验收表。季节口径写明：春/夏 = 基图，秋/冬 = PIL 程序化调色变体（5 类植物）；花坛/芦苇/蕨无季节变体。
- E/F/G 复证：preview.html 本地 Playwright 实测四视口零错误（补上参考包 prototype-check 的 BLOCKED 项）：五入口与正式 HUD 一致、场景点击 marker 反馈、拖拽相机变量、抽屉开关均有效（stage18.2.1r-preview-*.png）。镜头六项由 visual-ui + stage17.7-accept 复证（默认局部/全景显式/回位/拖拽点击阈值/双指锚点/命中含地形高度/刷新保持）。分块缓存键核查含 地图id|groundRev|天气|季节|缩放档（覆盖版本/revision/季节/画质四维 + 天气维）。性能（本机软件渲染口径）：拖拽平移帧时 P50 40.0ms / P95 52.4ms（frameTimes 60 帧；第一轮同口径行走 ≈40.7ms/帧）；首屏 47 响应 / 3,228,332 B（第一轮同口径 45 / 3,227,742 B，+2 响应即新素材，体积基本持平）；JS 堆 11MB（本轮 performance.memory 可读）。真机数据仍无，标注待用户真机验收。

### 验收

- 全量回归 33 套全绿：规则 11（map-engine/build-rules/farm-rules/pet-rules/coop-rules/life-rules/interact/ambience/terrain-rules/build-terrain/yard2-template）、流程/UI 14（build-flow/couple-flow/world-flow/coop-flow/live-two/farm-flow 完整实跑/pet-flow/life-flow/build-ui/farm-ui/pet-ui/life-ui/coop-ui/visual-ui）、阶段验收 8（stage17-integration 50 项/stage17-iso/stage17-anim/stage17.6-probe/stage17.7-accept/stage17.7-visual/stage18.1-accept/accept-probe）。map-engine 无 three 子串。
- 断言等值更新 1 处（逐条报备）：test/coop-flow.mjs「page has the glass menu」的字面量 backdrop-filter:blur(18px) → blur(12px)，随 HUD token 对齐（#coopbox 同步改 12px）；语义不变，业务断言未动。其余测试零改动。
- 环境注：回归中途本地限流计数饱和（register:ip 40/时、couple-invite:ip 30/时，本地 D1 auth_attempts 计数行），清理计数行（等价于等窗口过期，未动业务数据）后全过；life-ui 实时投递断言曾在 VM 负载抖动时失败一次，单独重跑全过（同 17.7/18.1 同类记录）。
- 截图证据：前后对比 stage18.2.1r-after-{entry,river,house}.png（before = 第一轮 -01/-06）、分层 5 张、四视口 12 张、preview 4 张、建造网格/互动气泡各 1 张；覆盖率复测 88.0%（≥85% 达标，第一轮 89.8%）；证据日志 stage18/stage18.2.1r-evidence.log（含 PIL 分层差异与色板采样原始数值）。
- 素材账：WebP 142 个，共 6,624 KB（第一轮 140 个；净增芦苇 + 蕨 110,214 B，逐项见 manifest）。
- 提交：29cb9a8 引擎（比例/色板/分层/石砌/河岸）、aaeb27a HUD token、e5ba15f 新素材 + manifest + ART_SPEC，及本轮文档/测试/证据提交。
- 未实现/遗留（如实）：可玩钓鱼/烹饪仍邀请制；高差/路径件图变体未达 3–5（程序化补足）；真机帧时待用户验收；生产未部署本轮任何内容（仍 04542fb0），部署需用户明确授权。
- 交接包 v2 敏感扫描明细（补记）：`handoff/ORBIT-handoff-20261207-v2.zip`，299 文件 / 30,245,059 B（构成同 17.7：根文件 + src/stage17/test/db/docs，另加 stage18 的脚本与日志、截图 PNG 不入包留在仓库）。文件名扫描无 secret/credential/pem/key/cookie/.env（.sql 仅 db/ 结构迁移，与 v1 同）；内容扫描无真实邮箱（qq/gmail/学校域）、无 Cookie/令牌/生产备份内容，docs 中仅提及生产版本号 04542fb0（与 v1 记录口径同）。唯一密码字面量为本地测试夹具 `Orbit-s182-Key9`（orbit-*@example.com 本地 D1 专用测试账号，v1 包内 stage17/stage182-shots.mjs 已含同一字面量），无任何真实账号凭证。

## 第 20.0 阶段：ORBIT 3.0 旧架构清理与项目重置（本地完成，未部署）

记录时间：2026-12-07。用户正式废弃第 17–18 阶段 Canvas 2.5D 等距世界方案，
新方向为原创实时 3D 体素沙盒建造与情侣生活模拟。本阶段只做清理与骨架，
不开发 3D 功能；生产环境零触碰（仍 04542fb0），未连接生产数据库。

- 归档与分支：工作区 24 张未提交的第二轮验收截图按用户决策丢弃
  （`git checkout -- stage17 stage18`）；在 fc91a26 打附注标签
  `orbit-2.5d-final`；交接包 v2（299 文件，unzip -t 全 OK）保持未跟踪的
  磁盘归档；新分支 `orbit-3.0` 自标签点建立，后续提交全在此分支。
- 依赖分析先行：docs/CLEANUP-200-ANALYSIS.md 以 index.js import 图逐文件
  分 A/B/C/D 类，删除逐项回指。两处关键拆分：
  (1) terrain-rules.mjs 被服务端建造校验共用，实为领域规则——仅摘除其
  末尾的屏幕命中测试（screenToWorldH/pointInDiamond）与 render-iso import，
  其余格坐标领域逻辑逐字保留并重新定位为旧存档只读校验层；
  (2) world.js 按接口拆分：GET /api/world 是首页在消费的情侣概要（保留），
  POST /api/world/upgrade 是两个已废弃模板间的一次性存档迁移写路径——
  写实现整段删除，POST 返回 410 WORLD_FROZEN，预览与 migrateWorldDoc
  裁决函数保留作归档核查。
- 删除（296 文件，-16,714 行）：map-engine.mjs（7,209 行）、render-iso.mjs、
  world.html、src/assets 整目录（143 文件：140 webp 共 6,782,526 B +
  manifest.json 等）、stage17/ 与 stage18/ 证据工具目录（约 92.6MB，含
  iso 预览 HTML 与各轮截图；经标签与交接包可恢复——本阶段最大体积清理，
  属判断性处置）、误入仓的 `C:\Temp\orbit-probe\farm-ripe.sql`、19 个仅测
  旧渲染的测试。删后全仓 grep 证明运行代码中旧引擎符号零残留（仅文档
  历史记述与一句已修正的过期注释除外）。
- 明确保留：pet-atlas.png（1,599,050 B）与其路由——宠物领域猫咪图集，
  被保留模块 pet.js 的 API 引用，不属于世界渲染素材。仓库外
  ~/workspace/orbit-assets 原创美术包与吉祥物 GLB 未动。
- 保留业务零改动：账号/鉴权、邀请码绑定、资料、管理后台、生活记录
  （相册/日记/情书/纪念日/愿望）与建造/农场/宠物/协作四个领域系统的
  服务端实现逐字未改（仅 build-rules.mjs 一处过期注释修正）。
- 新骨架：src/engine3d/ 16 模块（engine/rendering/voxel/terrain/physics/
  navigation/camera/character/building/interaction/inventory/multiplayer/
  persistence/simulation/assets/ui），只有接口签名、职责与单向依赖声明，
  调用即抛 NOT_IMPLEMENTED；零新外部依赖（渲染后端选型列为待决策项）。
  唯一真实实现是 ui 的 /world 占位页（标注开发中、无假按钮）。index.js
  摘除引擎与素材装配（32,850 → 13,708 B）后接入该占位页；wrangler.toml
  仅摘除失效的资源规则两项，路由/绑定/DO 迁移未动；干跑构建通过
  （产物 2.6MB，原 8.9MB）。
- 数据库：docs/DB-PLAN-3.0.md 完成 38 表逐表分类（含 couple_builds
  「存档+钱包」双重角色说明）与 orbit3_ 前缀新结构设计（仅设计未建表）；
  兼容方案见 docs/COMPAT-3.0.md。本阶段未执行任何 DDL/DML。
- 回归（同口径清理前基线 vs 清理后）：保留的 7 套纯规则测试 + 7 套 API
  流程测试 + engine3d 冒烟测试全过；管理后台另行手动冒烟（匿名 401、
  非管理员 403、管理员四端点 200）。测试适配共 6 个文件，已逐条报备：
  test/build-rules.mjs 摘除 2 条对已删客户端镜像的一致性断言；
  test/terrain-rules.mjs 摘除第 7 节高度感知命中断言组（3 条）；
  world/life/pet/coop 四套流程各含 2 条旧页面/引擎文本断言（分析阶段
  误判为纯业务流，回归时发现并更正，见 CLEANUP-200-ANALYSIS §7），
  改写为占位页/下线断言，断言数不变。除此之外保留测试断言逐字未动；
  核心业务模块源码与标签版零 diff（git diff 实测）。
- 提交（orbit-3.0）：07c7d87 分析 → 861179f 拆分与冻结 → d3e208e 骨架 →
  c0b407a 删除与接线 → 6274045 文档 → 流程测试适配与记述更正提交。下一步等第 20.1 阶段任务。

## 第 20.1 阶段：实时 3D 世界引擎与横屏游戏框架（本地完成，未部署）

2026-12-07 完成，分支 orbit-3.0，生产与生产数据库零触碰。

- 引擎：Three.js 0.187.0 自托管（vendor/three，含 three.core.js
  与 5 个 addons），esbuild 打包 dist/game.js（696KB）与
  dist/inspect.js（670KB），Worker Text 规则下发；路由 /world
  （游戏页）、/world/inspect（GLB 检验工具）、/world/engine3d.js、
  /world/engine3d-inspect.js。构建命令：node tools/build-engine.mjs。
- 体素世界：32×32×16、7 种注册体素、区块 16³ 合并网格+隐藏面
  剔除（全世界 ≤8 Mesh）；种子确定性测试世界含平原/三级台地/
  河流/木桥/建造预留区/石头边界；存档格式 orbit3d-world/v1
  （种子+编辑增量，revision 乐观锁，localStorage 适配层）；
  orbit3_ 三表迁移 db/20261207_orbit3_world.sql 仅本地建表验证。
- 玩法基础：占位几何角色（明确 placeholder）移动/跑/跳/重力/
  台阶/AABB 碰撞/水域规则 W1/点击寻路（A*+平滑）；动画状态机
  接口（idle/walk/run/jump，GLB 片段按名匹配，无片段走程序化
  占位动效）；镜头三模式（跟随默认/俯视/自由，射线避障）。
- 横屏框架：仅 /world；点击手势触发全屏+方向锁定尝试，失败
  降级旋转引导（竖屏暂停本人输入），resize 实时适配，退出
  全量释放回网站。HUD 接真实 /api/world（对方在线状态如实
  标注未接入），建造等未开放功能明确标注，无假成功。
- 资产系统：AssetRegistry 集中登记（全字段规格见
  docs/MODEL-SPEC.md）；占位资产可一键替换，E2E 已用标准
  测试 GLB 走通「检验工具→注册表替换→控制不受影响」全链。
- 验收：单元/规则/流程回归全绿（纯逻辑 10 套 + API 流程 7 套）；
  Playwright 真实 WebGL 验收 44/44（stage20.1/e2e-log.txt、
  截图 12 张、TEST-REPORT.md、PERF.md；软件渲染口径，FPS
  10–14 为 SwiftShader 数据，真机待用户验收）。
- 阶段内修复的真实缺陷：overlay/dbg-panel 的 display 样式覆盖
  hidden 导致引导层关不掉；世界边界外通行（已按固体处理）；
  FPS 统计口径粉饰（改真实帧间隔）。
- 文档：docs/VOXEL-FORMAT.md、docs/MODEL-SPEC.md、
  docs/ENGINE3D.md 新增；ARCHITECTURE/HANDOFF/COMPAT 已更新。
- 下一步：等第 20.2 阶段任务（建造玩法等）；20.1 部署与否
  由用户另行决定（部署需新的临时 API 令牌，旧令牌已吊销）。

## 第 20.2A 阶段：软陶风体素地形与世界美术底座（本地完成，未部署）

2026-12-07 完成，分支 orbit-3.0，生产与生产数据库零触碰。
生产仍为 20.1 版 dbd0e89d；部署须用户另行授权。

- 材质系统：用户软陶材质包 V2 入库 src/engine3d/assets/terrain-v2/
  （70 文件 1,519,505B：terrain-materials.json + atlas 四张 +
  tiles 源图 + 规范）。运行时同源加载 albedo/normal/roughness
  三张（655,394B；height 不加载），albedo=sRGB、其余
  NoColorSpace、flipY 与 JSON 约定一致、法线强度 0.7、金属度
  0、MeshStandardMaterial，全世界共享一份 GPU 纹理；加载失败
  如实降级 flat 占位色（状态 fallback-flat 经 Debug 暴露，
  E2E 拦截实测）。Worker 新增 /world/terrain/*.png 白名单路由
  + wrangler Data 规则，禁止 CDN。
- 方块与形态：ID 0–6 不变（旧存档零改动，有断言）；追加
  7 snow、8 farmland_dry、9 farmland_wet、10 stone_path(slab)、
  11 stone_brick、12 moss_rock（独立类型，不覆盖普通 rock）、
  13 grass_slope(wedge)、14 stone_steps(steps)。形态注册表
  cube/slab/wedge/steps；后三者为 previewOnly 非实体原型，
  无碰撞适配、不可通行，仅验收场景水环展示台陈列。
- 圆润 mesher（本阶段核心）：仅暴露外轮廓圆角（顶边 rim 弧 +
  竖直边弧 + 球面角片，半径 0.05U，分段随画质 1/2/3），内部
  相邻面完整平面无缝（顶面覆盖与接缝顶点测试断言）；草/雪
  唇边（厚 0.15–0.24U、凸出 ≤0.035U，直边段+凸角扫掠+内凹
  端帽+同唇续接），纯视觉与逻辑分离；顶点 AO（邻接遮蔽四
  档）；世界空间连续低频色调（±6.5%）破除重复；跨 Chunk
  邻接读取与跨界标脏联动重建原本已有，本阶段补齐边缘几何
  的跨界连续性验证。
- 水体与光影：水深色差（浅 #66bdb8→深 #175c7d）+ 近岸泡沫
  过渡 + 程序化流动纹理缓慢偏移 + Phong 柔和高光，无实时
  反射；W1 规则不变。暖色方向光 + 半球补光 + ACESFilmic
  （曝光 1.12）+ 天空色/远景雾。装饰：种子确定性草簇/小花/
  碎石，3 个 InstancedMesh，密度随画质 0.45/0.75/1。
- 验收场景：terrain/showcase.mjs（worldId dev-showcase-v1、
  种子 20261208、独立存档键）：平原/三级台地/岩壁（苔藓岩
  点缀）/弯曲河流+沙岸+木桥/雪区雪丘/农田干湿/L 形转角台/
  展示池台（池心深 2 使水深色差可见）/建筑与植被预留地；
  ?scene=showcase 进入，出生点 (6,14)。
- 验收：新增 test/engine3d-materials.mjs（30 项）；既有
  engine3d-skeleton（27）/engine3d-world（37，断言按新拓扑
  更新）与业务回归（规则 7 套 + 流程 7 套）全绿；Playwright
  WebGL 验收 20/20（stage20.2a/，截图 11 张含高低画质对比
  与降级对照，PERF.md/TEST-REPORT.md）。性能（软件渲染）：
  中画质 DrawCall 15、全图约 1.9 万三角、FPS 4–6
  （SwiftShader 口径，真机未验收）、单区块重建 55–85ms、
  JS 堆 16.3MB。
- 阶段内修复的真实缺陷：①草唇在同唇邻居接缝处被错误封口
  （端帽凸入接缝上空），改为直边续接并加回归断言；②init
  期 resize 竞态：图集异步加载放大了 camera 未建的窗口，
  OrientationManager 的 resize 回调触发 TypeError，engine
  .resize 加守卫并单独复现验证。
- 已知问题：水体软件渲染下偏乳白（色差在数据层成立，视觉
  温和）；圆角半径未按方块类型区分；法线强度 0.7 未做真机
  对比调优；FPS 真机未验收。
- 提交（orbit-3.0）：5d70f1e 材质包+方块+mesher → bc6aea5
  渲染/场景/下发/测试 → ae49026 草唇续接修复 →（本节文档与
  验收产物提交）。下一步：等用户验收与 20.2B 任务；部署
  20.2A 须另行授权与新临时令牌。

（注：20.2A 其后已于 2026-12-07 经用户授权部署上线，
生产版本 3c4c037d；20.2A 节内「未部署」为写作时状态。）

## 第 20.2B 阶段：正式角色资产、动画系统与场景资产框架（本地完成，未部署）

2026-12-07 完成，分支 orbit-3.0，生产与生产数据库零触碰。
生产仍为 20.2A 版 3c4c037d；部署须用户另行授权。

- 阶段 A 遗留修复：/world 落地页文案对齐 20.2B 现状；草皮
  侧边叠层修复（被覆盖方块侧面改 dirt_layers，多层崖壁仅
  顶层带草侧+草唇，UV 断言+截图 09 双证）；方块底部/转角
  接缝审计（底面扇弧对齐、顶面单侧 rim 角 [T,D] 边界、形态
  方块压顶抑制 rim；流形审计 12 构型闭合，L 形内角 ≤0.05
  细缝为已知限制并以边界断言锁定）；法线强度三档
  0.4/0.7/1.0（默认 0.7，设置面板切换+三档对比图）；水体
  向青绿微调（**未做真机验收**）。
- 正式模型接入（检验报告 stage20.2b/MODEL-REPORT.md）：
  男孩蓝羽 char-boy（源 mascot.glb 检验确认归属；头发烘焙
  0.5 Decimate 渲染对比无可见差异，18.5MB→11.0MB，
  256k 三角面）；女孩 char-girl（源 blend 与 12-05 吉祥物
  逐字节相同，复用其 17 骨绑骨+5 程序化动作，6.2MB）；
  猫蓝铃 pet-cat（无骨骼无动作；毛发为 Hair Curves，
  GLB 不承载已如实标注待补；7.7MB/382k 三角面/80 对象）。
  三者均脚底原点、glTF +Z 朝向、注册表 scale 对齐身高
  （人 1.75 / 猫坐高 0.45）。蓝羽 .blend 为 Blender 5.0.3
  格式本机打不开（已知限制，以 GLB 成品为准）。
- 动画状态机：10 状态契约（Idle/Walk/Run/Jump/Fall/Land/
  Sit/Wave/Happy/Interact），片段名正则映射（clipmap.mjs）；
  模式 clips/procedural/static 严格区分（程序化动效仅占位
  模型；猫 static 不冒充）；速度同步播放、转向角速度上限
  8 rad/s、crossfade 0.22s、Jump/Fall 按 vy、Land 按落地
  事件。实际支持：男孩/女孩各 5（Idle/Walk/Run/Jump/Wave），
  缺失 Fall/Land/Sit/Happy/Interact 列入待补清单（含命名
  规范）；猫全部缺失。
- 猫咪伙伴（本地）：PetBrain FSM（rest/wander/follow/
  approach/stay）+ 独立小碰撞体、寻路避障、点击接近+气泡
  反馈；女孩为本地同伴（停留/面向/回应挥手）。**均不联网**，
  UI/文档如实标注。
- 家园测试地图（dev-home-v1，独立存档）：八区（住宅/花园/
  河流木桥/农田/森林/猫咪活动区/建造预留/自然高地），
  草地边缘+河流+高地自然过渡（无石墙圈），住宅为体素
  prototype 占位并标注；与 showcase 分工（地形材质测试
  vs 生活场景构图）在 ENGINE3D 文档写明。
- 注册表九大分类（CHARACTER/PET/TERRAIN/VEGETATION/
  BUILDING/FURNITURE/DECORATION/RESOURCE/INTERACTIVE）+
  validateRegistry 校验；GLB 共享缓存一份、加载失败降级
  占位并标注（E2E 拦截实测）；树木装饰并入 InstancedMesh。
- 镜头：默认俯角 0.62 rad（≈35.5°）；默认偏航修正
  π·0.85→−0.47（原值在家园出生点正对屋顶被避障缩距）；
  防入地钳制补强；「恢复默认镜头」实测可用。调试面板扩充
  实体/动画/法线/猫行为等行。
- 验收：新增 test/engine3d-stage202b.mjs（48）+
  engine3d-seams.mjs（18）；既有引擎测试（27/37/30）与
  业务回归共 19/19 套件全绿；Playwright WebGL 验收
  **34/34**（stage20.2b/，截图 15 张，PERF.md/
  TEST-REPORT.md/MODEL-REPORT.md）。性能（软件渲染）：
  跟随视角 DrawCall 54、三角面 452,000（正式模型占 81 万
  中的大头）、FPS 1（SwiftShader 口径，真机未验收）、
  JS 堆 77.6MB。
- 已知问题：L 形内角 ≤0.05 细缝；猫模型 382k 三角面/
  80 对象未合并精简（不擅动用户模型，建议见 PERF.md）；
  缺失动作与猫毛发待用户补做（清单在 MODEL-REPORT）；
  水体调色与 FPS 均待真机验收。
- 提交（orbit-3.0）：7a7f38d GLB+注册表 → e68c728 引擎
  功能+阶段 A → 5079f07 测试 →（文档/验收/交接包 v5
  提交）。下一步：等用户验收；部署须另行授权与新临时令牌。

（部署注记，2026-12-08）20.2B 已于 2026-12-08 经用户授权
部署上线：生产 Worker `orbit-auth` 新版本
`5c878ffa-396c-4fbd-aa55-e8ad4c7897b9`（2026-12-08 08:09 CST，
100% 流量），回滚目标为 20.2A 版 `3c4c037d`。本次**无数据库
变更**（3451c73..b67b11d 无 SQL/迁移/建表逻辑）；部署前生产
D1 备份 `~/workspace/orbit-backups/prod-pre-deploy-20261208-202b.sql`
（6,662,494B，98 张表）。部署前本地全量回归 19/19 套件复跑
全绿（本地 D1 按 HANDOFF 顺序重建迁移链）。线上验证全过：
/world 200 且入口文案为 20.2B 现状；/world/engine3d.js 200
且与本地 dist 逐字节一致；地形图集三张 200；三份 GLB 经新
加的 zone 路由 `/assets3d*`（apex+www，部署时补加，wrangler.toml
已同步）200 且字节数/MD5 与本地一致（11,005,268 / 6,153,032 /
7,730,204）；/world/inspect 200；/api/world 游客态正常；
首页由 Worker 源站返回（36,351B 与本地 home.html 一致）；
/login 200。新版本绑定 DB/ROOMS 与兼容日期 2026-10-01、
DO 迁移标记 v1 均保持。首次上传因 dist 引擎包须按 Text 规则
装配（非 JS 模块）被校验拒绝一次，修正装配类型后成功，
生产未受影响。

## 第 20.2C 阶段：全新角色资产替换、动画重构、移动端性能优化（本地完成，未部署）

- 用户提供三件约 200 万面新源模型（男孩 M01/女孩 M02/猫 M03，
  分包 ZIP 经 restore_glb.py 恢复，SHA-256 与清单一致）；
  Blender 独立复核面数与用户预检完全一致，三件均无骨骼/
  无动画。原始 GLB 只读归档在仓库外
  `~/workspace/orbit-model-v2/originals/`，永不作运行资产。
- 优化副本管线产出九件运行 GLB（三档 LOD）：人类 LOD0
  31,000/29,999 面（预算 20–35k 内），猫 10,364（预算
  5–12k 内）；女孩 LOD2 10,961 超指导值为已登记例外。
  法线烘焙三件均失败后回退沿用原始法线（UV 保留），如实
  记录；男孩另备 45k 候选 B 待用户裁决。
- 三件新建骨骼（人类 17 骨、猫 21 骨）与程序化骨骼动画：
  人类 Idle/Walk/Run/Jump/Wave、猫 Idle/Walk/Run；模型
  自带动画为无，缺失清单逐项登记（MODEL-REPORT-V2 §5）。
- 引擎：注册表资产版本管理（V2 默认、V1 归档不首屏）、
  LOD 动态切换（距离×画质、防闪烁、动画状态快照恢复）、
  PetBrain 新增 gohome/wait 与家园猫屋接入、家园补猫屋/
  长椅/果树林。E2E 发现并修复站点 CSP 阻断带贴图 GLB
  的真实缺陷（connect-src 增 blob:）与猫屋寻路不可达
  （改 3 格进深无顶结构）。
- 验收：20 套件全绿（新增 stage202c 99 项）+ 流程套件
  195 项全过 + 浏览器 E2E 34/34；帧内三角形 452k→60k、
  DrawCalls 54→16（软件渲染口径，真机未验收）。生产未
  部署，仍为 20.2B（5c878ffa）。

## 第 20.2C 阶段 rev2 修订：男孩/女孩换用户自制低模（本地完成，未部署）

- 用户确认以自制低面模型（男孩 48,166 面 / 女孩 48,366 面，
  经 GitHub 仓库提交 7f2b89a 上传，原件只读存档于仓库外
  orbit-model-lowpoly/，哈希见 MODEL-REPORT-V2 §7）替换
  20.2C 的高模减面版。LOD0 采用原件 48k 原始拓扑不减面，
  登记为「用户自制正式资产例外」（超 35k 建议上限）；
  LOD1/LOD2（24k/12k）由 LOD0 派生。原待裁决两项（男孩
  31k vs 45k、女孩 LOD2 例外）作废。
- 加工：归一化（×1.5715 / ×1.6411 至身高 1.75，脚底原点，
  scale=1）；17 骨契约沿用、骨位按新网格实测重定；Bone
  Heat 再次静默失效（100% 顶点无权重），改用门控距离
  平滑权重（v12，含臂/腿族排斥等门控，变形验证通过）；
  五片段程序化骨骼动画在新骨骼上重建并逐帧抽查。
- 引擎：减面版六件改名 v2dec 转归档（archived 条目 +
  Worker 路由保留）；注册表 version 2.1.0；猫不变。
  LOD0 三角色合计面数 106,896，在用 GLB 总体积约
  13.5MB。
- 验收：逻辑 13 套件全绿（stage202c 106 项）+ 流程 7
  套件 195 项全过 + 浏览器 E2E 35/35（rev2 变体，归档
  资产零请求）；截图 14 张存 stage20.2c/rev2/。面部近景
  对比确认新版无减面噪点。已知问题：男孩 Wave 峰值接触
  区窄幅拉伸、女孩 Wave 峰值斜挎包扇形拉伸（详见
  MODEL-REPORT-V2 §7.7）。生产未部署，仍为 20.2B
  （5c878ffa）。

（部署注记，2026-12-08）20.2C（含 rev2）已于 2026-12-08
经用户授权部署上线：生产 Worker `orbit-auth` 新版本
`3469b443-c77b-4df9-8807-549ac8896027`（2026-12-08 16:31
CST，100% 流量），回滚目标为 20.2B 版 `5c878ffa`。本次
**无数据库变更**（4f2530e..5c0c044 无 SQL/迁移/建表
逻辑）；部署前生产 D1 备份
`~/workspace/orbit-backups/prod-pre-deploy-20261208-202c.sql`
（6,665,198B，98 张表）。部署前本地全量回归复跑全绿
（逻辑 13 套件 + 流程 7 套件 195 项），引擎重建产物与已
提交 dist 逐字节一致。线上验证全过：/world 200 且响应头
CSP 含 `connect-src 'self' blob:`（本次随行的 CSP 修复
已生效）；/world/engine3d.js 200 且 MD5 与本地 dist 一致；
地形图集三张 200（266,986 / 336,588 / 51,820B）；V2
LOD0 三件 GLB 经 `/assets3d*` 路由 200 且 MD5 与本地一致
（boy 3,260,988 / girl 3,006,852 / cat 865,864B），LOD
变体抽查 boy-lod1、cat-lod2 亦 200 且 MD5 一致，www 子域
GLB 抽查 200；/world/inspect 200（inspect.js 669,873B）；
/api/world 游客态正常；首页由 Worker 源站返回（36,351B
与本地 home.html MD5 一致）；/login 200。新版本绑定
DB/ROOMS、兼容日期 2026-10-01、DO 迁移标记 v1 均保持。
遗留提示：/world 入口页标题文案仍写「第 20.2B 阶段」、
猫咪描述仍为旧版「无骨骼动画」表述，与本地源码一致
（20.2C 阶段未刷新入口文案），属文案陈旧而非部署错误，
待后续阶段修订。首次上传因模块 part 的 filename 须为
完整相对路径（非 basename）被校验 10021 拒绝一次，修正
后成功，生产未受影响。

（文案修订部署注记，2026-12-08）上述入口文案陈旧已于
2026-12-08 经用户批准单独修订并重新部署：`src/engine3d/
ui/index.mjs` 三处——入口副标题改为「第 20.2C 阶段：新
一代正式角色、骨骼动画与家园测试地图」；stage-note 中
猫咪描述改为蓝铃已带骨骼动画（待机/行走/奔跑）、在家
园闲逛/跟随/回猫屋（本地行为如实标注）；设置面板猫咪
说明同步更新。仅改文案，功能代码未动；回归：引擎 7 套
件（28/37/30/18/49/106 项）+ rules 6 套件全绿，入口页
渲染断言新文案命中、旧文案消失。生产 Worker 新版本
`4af36f5c-2832-425e-9e41-418b4e682eec`（2026-12-08
17:03 CST，100% 流量），回滚目标为 20.2C 版 `3469b443`。
本次无数据库变更；部署前备份
`~/workspace/orbit-backups/prod-pre-deploy-20261208-202c2.sql`
（6,665,198B，98 张表）。线上验证全过：/world 200 且新
标题与猫咪新描述已生效、「整体位移」旧表述消失，CSP
仍含 blob:；引擎 JS MD5 与本地 dist 一致；char-boy-v2
LOD0 GLB 200 且 MD5 一致；/api/world 游客态正常；首页
MD5 与本地 home.html 一致；/login 200。

## 第 20.3A 阶段：三维体素自由建造系统（已部署上线）

- 时间：2026-12-08 19:30 CST。基线 `orbit-3.0` 提交 `948d52c`（20.2C-4）；
  分支 `feature/20.3a-free-build`（本地 Git 仓库：基线提交 `f62fc3c` + 阶段提交 `de06f5a`）；
  工作副本 `D:\ai\orbit-game-20.3a`。**已部署上线**（2026-12-08 19:48 CST 首次、20:04 CST 热修，
  当前生产版本 `106ff4f6-c2b1-4cf7-81fd-820b474983cc`），详见文末部署记录。
- 目标：把 20.0 阶段遗留的建造骨架（全抛 `NOT_IMPLEMENTED`）替换为真实可用的
  三维体素自由建造系统，且不改角色/材质/地形/资产，不删任何既有功能。
- 实现分层（建造数据与渲染逻辑分离）：
  - `src/engine3d/building/protocol.mjs` —— 标准化命令协议
    （`BUILD_PROTOCOL_VERSION="orbit3d-build/v1"`，opId 幂等、worldVersion/baseVersion
    乐观锁、expectedBlockId、`validateBuildCommand` 返回
    PROTOCOL/INVALID/OUT_OF_BOUNDS/OCCUPIED/EMPTY/BLOCK_NOT_ALLOWED/NO_SUPPORT/VERSION_CONFLICT，
    `CommandLedger` 上限 4096 条，`serializeCommand`/`deserializeCommand`/`commandHash`）
  - `src/engine3d/building/rules.mjs` —— 领域规则（10 种可建造方块白名单、
    `SUPPORT_DIRS`=正下方+四水平不含正上方、六面吸附 `targetCellFromHit`、
    `canPlace` 含角色/猫 AABB 占位检查、`cascadeRemoval` 上限 512）
  - `src/engine3d/building/session.mjs` —— 会话（revision、ledger、动作记录式 undo/redo、
    `onCommand` 标准化出口、`applyRemote` 幂等入口）
  - `src/engine3d/building/picker.mjs` —— 忽略集合版 DDA 射线拾取
    （连续涂抹时跳过刚放下的方块，避免"越叠越高的塔"）
  - `src/engine3d/building/preview.mjs` —— 幽灵预览（半透明盒+描边+命中面高亮+朝向锥+
    建造网格，建造模式才显示网格）—— **唯一 three 依赖文件**；
    protocol/rules/session/picker 全部零 three，可 Node 直测、可服务端复用
- 引擎接入：`engine/index.mjs` 新增建造模式/工具/方块/旋转/撤销重做/连续涂抹/
  预览更新/手势开始结束；建造模式下 `handleTap` 不再驱动寻路；主循环每帧
  `refreshDirtyChunks` 只重建脏区块并累计 `chunkRebuilds`；存档 600ms 节流。
  `client/input.mjs` 手势分流（命中方块→涂抹不转镜头；未命中→orbit；双指优先缩放）。
  `client/game.mjs` + `ui/index.mjs` 新增 `#buildPanel`（放置/拆除/旋转/旋转90°/撤销/重做）、
  快捷栏点选方块、`#buildHint`。
- 顺带修复的真实 UI 缺陷：快捷栏行内文字节点会压住右下角"建造"操作键（真人点按会被挡）；
  窄屏/横屏下快捷栏与操作键簇重叠 —— 已用响应式断点（1100px/470px/700px）修复。
- 验收：`test/engine3d-build-rules.mjs` 55 项全过；
  `test/engine3d-build-e2e.mjs`（Playwright 真实鼠标/触摸输入）**47 项全过**
  （四面墙 8/8、二层 8/8、屋顶 9/9、拖动连续放置、真实点击拆除、
  侧视点击拆柱底、级联塌落、旋转、撤销重做、空中无支撑拒绝、
  建造后寻路绕开新建筑、刷新后建造状态恢复、增量区块重建、
  手机横屏 844×390 无遮挡、触摸点按放置、双指捏合缩放、桌面与移动端无未捕获异常）。
  既有单测回归全绿：skeleton 31 / world 37 / materials 30 / seams 18 / stage202b 49 / stage202c 99；
  14 套业务 flow 本地 0 fail（本地 D1 已按文档顺序补三份增量 SQL，**生产未补**）。
- 性能（**SwiftShader 软件渲染口径，真机未验收**）：fps 152 / frameMs 1 /
  DrawCalls 17 / 三角面 41,051 / geometries 25 / textures 58 / chunks 4 / 堆 54.6MB；
  单次放置只重建 1 个区块；`dist/game.js` 763,833 → 793,390 B（+29,557 B）。
- 交付文档：`stage20.3a/ARCHITECTURE-203A.md`、`CHANGELOG-203A.md`、`PERF-203A.md`、
  `ISSUES-203A.md`、`TEST-REPORT.md` + 三张截图。
- 未解决：旋转只写朝向不改几何（可建造方块目前都是立方体，如实标注）；
  资源经济与方块目录未入库；双人联网未实现（协议层已就绪）；服务端持久化未接入；
  真机性能未验收。详见 `stage20.3a/ISSUES-203A.md`。

## 第 20.3A 阶段补充：已部署上线（2026-12-08 19:48 / 20:04 CST）

- 用户指令「部署」（2026-12-08 19:35 CST）。**先更正此前写错的一处结论**：20.2C 其实
  早已上线——线上版本 `4af36f5c-2832-425e-9e41-418b4e682eec`（2026-12-08 17:03 CST，
  message "ORBIT 3.0 stage 20.2C entry-copy revision"；前一版 `3469b443` 16:31 CST
  "20.2C deploy"）。此前文档写"生产仍是 20.2B"是依据过期记录写错的，本节起以实测为准。
- 上线范围 = 20.3A 建造系统（含 20.2C 全部改动）。**无数据库变更**：生产 D1 的三份增量
  SQL（`20261207_world_terrain.sql` / `20261207_world_build2.sql` /
  `20261207_world_yard2.sql`）此前已执行过（world_maps.terrain_json、
  couple_builds.terrain_json/resources_json/farm_json/dust_* 等列均在，couple_world_archive
  表存在），重跑会报 duplicate column，故本次未执行任何 SQL。
- 部署前对账（线上包 vs 本地基线 `f62fc3c` = orbit-3.0 @ 948d52c "20.2C-4"）：
  - 线上 17:03 那次改了世界页文案，本地仍是旧的"第 20.2B 阶段""猫咪模型无骨骼动画"；
    但本地代码已支持猫骨骼动画（`src/engine3d/assets/registry.mjs:124`
    animations:["Idle","Walk","Run"]）→ **以线上文案为准**，阶段号更新为 20.3A。
  - 女孩登记尺寸：线上 `{x:1.45,y:1.75,z:0.78}`，本地 `{x:1.42,y:1.75,z:0.79}`；
    实测 GLB 包围盒 1.421×1.754×0.791 → 本地值=实测真值；grep 证实 registry 的 `size`
    字段运行时未被消费（只有 inspect.mjs 直读 GLB）→ 纯元数据、零运行时影响。
    按线上值对齐以保证零行为差异，并在 note 里附实测值。
  - 其余差异是 esbuild 版本不同的压缩产物差异（线上 768,837 B vs 基线重建 763,833 B，
    字符串字面量集合比对仅上述 2 条不同 → 语义等价）。
- 备份：`wrangler d1 export waimai-db --remote --output
  C:\Temp\orbit-backups\backup-pre-deploy-20.3a-20261208.sql`（6,665,774 B，仓库外路径）。
- 路由安全核对：zone `tiantianhuzhu.top` 现有 32 条 workers 路由，与 wrangler.toml 的
  32 条 pattern 完全一致 → deploy 不会删路由。
- 部署（四次，全部 100% 流量；回滚目标 = 部署前线上版本
  `4af36f5c-2832-425e-9e41-418b4e682eec` = 20.2C）：
  1. `"ORBIT 3.0 stage 20.3A deploy"` → 42,263.44 KiB（gzip 25,460.50 KiB），
     **`3d7e9a8e-6f9e-40ea-ad53-cda805ccf0a6`**（19:48 CST）＝20.3A 首发。
  2. `"…hotfix: enter-world click race fix"` → 42,263.83 KiB（gzip 25,460.40 KiB），
     **`106ff4f6-c2b1-4cf7-81fd-820b474983cc`**（20:04 CST）＝点击竞态热修。
  3. `"…hotfix2: CSP beacon + favicon.ico"` → **`232b488f-551c-4874-8372-fb2f0db2fc85`**
     （20:07 CST）＝CSP 放行 Cloudflare Web Analytics beacon + 新增 `/favicon.ico` 占位路由。
  4. `"…hotfix3: data-uri favicon on all pages"` → **`ad90ece8-b391-48b2-a574-a1fccf5befb3`**
     （20:08 CST，**当前生产版本**）＝全部 HTML 页面加 `<link rel="icon" href="data:,">`。
- **生产实测发现并修复的缺陷**：弱网下首次点「进入世界」被静默吞掉。旧实现是"等
  /api/world 返回后才 addEventListener"，线上实测按钮 1724 ms 就绪、接口 1938 ms 才返回 →
  首点丢失，必须再点一次（自动化验收因此超时崩溃）。修复：模块级立即发起 fetchCouple、
  元素存在即挂监听（不等 DOMContentLoaded）、进入时 await 状态、按钮置灰防重复进入、
  失败回退落落页可重试；并在 e2e 增加"弱网下首次点击不丢（/api/world 延迟 2.5s）"回归项。
  修复后本地 e2e 48/0，重新构建（game.js 794,001 B）并再次部署。
- 线上核验（全部通过）：首页 200（含 `id="lifeGate"` 与「星轨」）；/world 200（16,700 B，
  含 `id="buildPanel"`、`id="btnBuild"`、含 "20.3A" 文案与新猫文案）；/assets3d/char-boy-v2.glb
  200；/world/engine3d.js 200 且 794,001 B 与本次构建字节一致；/world/inspect 200；
  未登录 GET /api/world → 200 `{"ok":true,"state":"guest"}`；/api/couple/me 401；
  /api/orbit-admin/users 401；错密码登录 401（非 500）；CSP 含 `connect-src 'self' blob:`
  （20.2C 修复在线）。生产库 users=19、couple_spaces=0 行、world_maps 4 行 → 本次部署未写任何数据。
- **控制台噪声清零（生产实测发现的两处）**：
  - Cloudflare Web Analytics 的 beacon（Cloudflare 自动注入 HTML）此前被本站 CSP
    `script-src 'self' 'unsafe-inline'` 拦掉 → 统计其实一直没跑，且每次打开页面都报 CSP 错误。
    已在 `src/index.js` 的两处 CSP（SECURITY 默认值 + HOME_CSP）加上
    `https://static.cloudflareinsights.com`。
  - `/favicon.ico`：zone 的 32 条 workers 路由里没有它，未匹配路径会落到「页面已迁移」兜底页
    → 404。Worker 侧新增了 `/favicon.ico` 占位路由（1×1 透明 PNG，workers.dev 生效），
    但 zone 路由不经过 Worker，故给全部 HTML 页面加 `<link rel="icon" href="data:,">`，
    浏览器不再请求 `/favicon.ico` → 404 与控制台报错消失。**品牌图标尚未设计，当前是占位**。
- **生产端到端验收**：同一套 Playwright 用例直接打 `https://tiantianhuzhu.top` → **48 通过 / 0 失败**，
  含新增的「弱网下首次点击『进入世界』不丢（/api/world 延迟 2.5s）」；桌面端与移动端均
  **零控制台错误**（本地同套用例也是 48/0）。报告见 `stage20.3a/PRODUCTION-TEST-REPORT.md`。
- 提交（分支 `feature/20.3a-free-build`）：`f62fc3c` 基线 → `de06f5a` 20.3A 代码 →
  `0b0d89b` 交付文档 → `64ec02d` 部署前对账 → `96088ec` 点击竞态热修 →
  `ccb32f4` CSP beacon + favicon 路由 → `51aaa89` data: 占位图标（= 当前生产版本）。

- **仓库与生产的模型资产口径差异（如实记录，需要用户裁决）**：本分支
  `feature/20.3a-free-build` = 远端 `orbit-3.0`（含 20.2C-rev2 的"用户自制低模"LOD0 48k，
  资产注册表 version 2.1.0，`char-boy-v2.glb` = 3,260,988 B，旧高模减面版改名
  `char-*-v2dec.glb` 归档）+ 20.3A 建造系统。而**生产当前跑的是 2.0.0 资产**
  （`char-boy-v2.glb` = 3,153,916 B）：20.3A 首发部署是拿本地 948d52c 基线整目录上传的，
  把线上 20.2C-rev2 的 2.1.0 资产一并替换成了基线里的 2.0.0 资产（生产 e2e 48/0、
  角色渲染正常、无 fallback，故未暴露）。本分支保留远端的 2.1.0 资产，功能与验收一致
  （本分支单测 build-rules/skeleton 31/world 37/stage202c 106 全绿、e2e 48/0）。
  **若要让生产与本分支一致（恢复 48k 低模资产），需再部署一次并复跑生产验收**；
  用户已明确"男孩就用现在部署的"，故部署动作待用户裁决后再执行。

## 第 20.3A 阶段补充：rev3 —— 用户自制角色模型复核 + 打包瘦身（2026-12-08 21:30）

- **触发**：用户再次提供男孩/女孩模型原件
  （`D:\CloudMusic\桌面\游戏资产\新男孩人物\20261208134800_52831831.glb`
  7,258,300 B、`新女孩人物\20261208133851_7488692e.glb` 6,614,992 B），
  标注"这是男孩女孩的新模型"。
- **来源复核结论**：两份原件的 SHA-256 与仓库 2.1.0 源**逐字节一致**
  （男孩 `283527557027bfa4bda52d377be2a38a9bdf10242d36bcdd102df982b1d0b483`、
  女孩 `3287f2e80ab958210bc12629cc770ed6163e7b9b3c80f54476bc86eb13fea374`）。
  两份原件本身**无骨骼、无动画**（skins 0 / animations 0），贴图为 4096×4096 三张，
  归一化前男孩高 1.114、女孩高 1.066 —— 直接替换会让角色失去骨骼动画、
  高度与脚底原点也不符合契约。故判定：**仓库在用的 2.1.0 资产
  （已绑骨 17 骨 + 5 片段、三档 LOD、贴图 2048/1024/512）就是这组模型**，
  本次不做替换，只补来源复核与打包瘦身。
- **独立复核**：① GLB 测绘（`tools/model-build/inspect-glb.mjs`）：
  `char-boy-v2.glb` 43,628 顶点 / 48,166 面 / 1 skin / 17 joints /
  5 片段（Idle·Jump·Run·Walk·Wave）/ 包围盒 0.994×1.750×0.826、脚底 y=0；
  `char-girl-v2.glb` 39,713 顶点 / 48,366 面 / 同骨架 / 1.453×1.750×0.779；
  ② Blender Workbench 渲染比对：贴图方向、比例、配色与用户原件一致，无破面。
- **独立重建对照**：用 `tools/model-build/`（本次补录；20.2C 的 Blender
  流水线脚本曾随工作区丢失）从用户原件重建 `char-boy-v3.glb`（3,250,680 B）/
  `char-girl-v3.glb`（2,997,200 B）+ 两档 LOD，流程为归一化 → kdtree 最近邻
  权重搬运（donor = 在用 2.1.0 资产）→ Decimate 三档 → 贴图分档。
  蒙皮误差：休息姿态 mean 11.7 mm（男）/ 12.1 mm（女）、p95 21.5 / 18.0 mm，
  Idle·Walk·Run·Jump·Wave 各动作各帧 mean 仍 ~11–13 mm，Wave 中点最大
  156–159 mm（手臂末端），unweighted 顶点 0。结论：与在用资产等价但权重
  存在搬运误差 → **放弃替换**，改用仓库既有的 2.1.0 资产。
- **打包瘦身（本次唯一的生产可见变更之外的结构性改动）**：
  `src/index.js` 原本 import 18 件 GLB（V1 三件 + V2 九件 + v2dec 六件）。
  实测**未被 import 的文件不会进入上传包**，故改为只 import 在用九件
  （男孩/女孩/猫的 V2 三档 LOD），归档文件（V1 三件、`char-*-v2dec*.glb`
  六件）保留在 `src/assets3d/` 仓库内但不再 import、不再随 Worker 下发。
  `wrangler deploy --dry-run` 实测：Total Upload 由
  **53,591.47 KiB（gzip 34,158.28 KiB）→ 41,692.97 KiB（gzip 25,373.02 KiB）
  → 去掉 V1 三件后 ~17,388 KiB**，生产包体积从 ~42 MB 降到 ~17 MB，
  为后续新增角色/道具留出余量（此前已逼近上传上限）。
  注册表里 V1 与 v2dec 的归档条目保留，note 改写为"文件保留在仓库、
  不再随 Worker 下发"。
- **测试**：`stage20.2c/e2e.mjs` 里过时的 `assetVersion === "2.0.0"`
  断言同步为 2.1.0（男/女）与 2.0.0（猫）；其余断言不变。
- **验收**：单元 build-rules 55 / skeleton 31 / world 37 / stage202b 49 /
  stage202c 106 / materials 30 / seams 18 **全绿**；本地 e2e **48/0**
  （实体快照 `assetVersion: 2.1.0`、`animMode: clips`、`placeholder: false`、
  `fallback: false`；fps 167 / drawCalls 17 / 三角面 46,589 / 堆 58.4 MB）。

### rev3 部署上线（用户 2026-12-08 21:49 授权，21:53 完成）

- **上线范围**：把用户自制男孩/女孩模型（资产版本 2.1.0）正式推到生产，
  同时完成 Worker 打包瘦身。**不执行任何 SQL**（三份增量 SQL 早已在生产执行过，
  重跑会报 duplicate column）；生产库 users=19 / couple_spaces=0 / world_maps=4
  部署前后一致，未写入任何数据。
- **部署前备份**：`wrangler d1 export waimai-db --remote --output
  C:\Temp\orbit-backups\backup-pre-deploy-rev3-20261208.sql` → 6,666,002 B
  （仓库外路径）。
- **部署**：`wrangler deploy --message "ORBIT 3.0 stage 20.3A rev3: user-authored
  boy/girl models (2.1.0) + bundle trim to 9 models"` → **Total Upload
  17,384.21 KiB / gzip 12,537.18 KiB**，上传 7.45 s，**Current Version ID
  `8c05f110-4622-433a-852b-0f8002f4c21f`**（2026-12-08 21:53 CST，100% 流量）。
  对比 20.3A 版 42,263.44 KiB / gzip 25,460.50 KiB → **包体降约 59%**。
  **回滚目标 = 部署前线上 `ad90ece8-b391-48b2-a574-a1fccf5befb3`（20.3A hotfix3）**。
- **生产核验（全部通过）**：
  - `/assets3d/char-boy-v2.glb` = **3,260,988 B**、`char-girl-v2.glb` =
    **3,006,852 B**（= 用户原件对应资产，2.1.0）；六档 LOD 与猫三档全部 200；
    归档 `char-boy-v1.glb` → 405（已不在白名单，符合预期）。
  - `/world/engine3d.js` = **799,653 B**，与本地构建逐字节一致。
  - 首页 200（`id="lifeGate"`、「星轨」）、`/world` 200（16,731 B，含
    `id="buildPanel"` / `id="btnBuild"` / 20.3A 文案）、`/world/inspect` 200。
  - 未登录 `GET /api/world` → 200 `state: guest`；`/api/couple/me` → 401；
    `/api/orbit-admin/users` → 401；错密码登录 → 401（非 500）。
  - CSP = `default-src 'self'; script-src 'self' 'unsafe-inline'
    https://static.cloudflareinsights.com; … connect-src 'self' blob:; …`。
  - 已知残留（非本次引入）：zone 不经过 Worker，`/favicon.ico` 仍 404，
    但所有 HTML 页已用 `<link rel="icon" href="data:,">`，浏览器不再请求它。
- **生产端到端验收**：同一套 Playwright 打 `https://tiantianhuzhu.top`
  → **48 通过 / 0 失败**，桌面与移动端零控制台错误；用例中的实体快照
  `assetId: "char-boy"`、`assetVersion: "2.1.0"`、`animMode: "clips"`、
  `placeholder: false`、`fallback: false` → **生产跑的就是用户这组模型，
  骨骼动画正常**。报告 `stage20.3a/PRODUCTION-TEST-REPORT.md`，
  截图 `stage20.3a/PRODUCTION-20.3a-{final,house,mobile-landscape}.png`。
- **提交链（分支 `feature/20.3a-free-build`）**：`f62fc3c` 基线 → `de06f5a`
  20.3A 代码 → `0b0d89b` 文档 → `64ec02d` 部署前对账 → `96088ec` 点击竞态热修 →
  `ccb32f4` CSP beacon + favicon → `51aaa89` data: 图标 → `8ee14d1` 部署收尾文档 →
  `8d2dbe6` 生产截图 → `a98d1f2` 合并到远端 orbit-3.0 → **`6410314` rev3**
  （模型复核 + 打包瘦身 + 文档 + 工具补录）→ 部署收尾提交。

---

## 第 20.3B 阶段补充：建造系统修复与操作体验重构（2026-12-09，**已部署生产**）

### 阶段内容

用户 15 条规格全项落地：跳跃五相位（起跳/上升/滞空/下降/落地）、镜头与建造解耦、
统一距离限制（放置 5 / 拆除 4 / 交互 2，集中配置于 `src/engine3d/config/tuning.mjs`）、
六面依附放置、长按进度拆除、放置预览生命周期、玩家操作状态机
（NORMAL/BUILD/DEMOLISH/INTERACT/UI_MODAL）、自动跳优化、第一/第三人称切换、
不可破坏基岩层 + 虚空保护、服务端 3D 权威校验地基。
完整交付见 `stage20.3b/REPORT-203B.md`（11 项交付物）。

### 部署记录

- **生产版本**：`cccf348a-1d9c-4dff-9afa-9cedfd69b83c`（2026-12-09 07:57 CST，100% 流量）。
  **回滚目标 = `8c05f110-4622-433a-852b-0f8002f4c21f`（20.3A rev3）**。
- 分三次发布：`7b7e6bda`（主发布）→ `217cb1ac`（世界页阶段文案 20.3A→20.3B）→
  `cccf348a`（补加 zone 路由 `/api/orbit3*`）。
- **上传包** 17,525.29 KiB / gzip 12,577.18 KiB（20.3A rev3 为 17,384 / 12,537 KiB）。
- **零 D1 迁移**：生产已存在 `orbit3_worlds` / `orbit3_chunks` / `orbit3_entities`；
  部署前备份 `C:\Temp\orbit-backups\backup-pre-deploy-20.3b-20261209.sql`（6,664,301 B）。
- 部署前基线：users 19 / couple_spaces 0 / couple_builds 0 / world_maps 4 /
  orbit3_worlds 0 / orbit3_chunks 0 / orbit3_entities 0。

### 验收结果

- 本地单测 **769 条断言全绿**（build-rules 120 / demolition 69 / jump 82 / camera 70 /
  input 61 / bedrock 44 / world 40 / skeleton 31 / materials 30 / seams 18 /
  stage202b 49 / stage202c 106 / orbit3-rules 49）。
- **生产核验 29/29 通过**：`/world` 200 且含 btnDemolish / btnViewMode / crosshair /
  hudOpMode 与「第 20.3B 阶段」；`/world/engine3d.js` = **862,422 B** 与本地构建逐字节一致；
  `char-boy-v2.glb` 3,260,988 B / `char-girl-v2.glb` 3,006,852 B；归档件 405；
  `/api/world` guest 200；`/api/couple/me`、`/api/orbit-admin/users`、
  错密码登录、`/api/orbit3/*` 全部 401；CSP 含 cloudflareinsights 与 `connect-src 'self' blob:`。
- **生产端到端**：20.3B 套件 **36 通过 / 0 失败**，20.3A 回归套件 **51 通过 / 0 失败**。
  生产实体快照：男孩/女孩 `assetVersion 2.1.0` + `animMode: clips` + `placeholder/fallback false`，
  猫 `pet-cat 2.0.0`；`jumpPhase: land`，跳跃峰值 男孩 1.336 / 女孩 1.351 / 猫 0.987。
- 生产性能采样（SwiftShader 软渲染口径）：建造后 fps 103 / drawCalls 11 /
  triangles 46,535 / heap 56.3 MB；手机横屏 fps 130 / triangles 76,831 / heap 29.8 MB。
- 生产库部署前后行数完全一致 → **未写入任何数据**。
- 报告与证据：`stage20.3b/PRODUCTION-TEST-REPORT.md`、
  `stage20.3b/PRODUCTION-E2E-REPORT-203B.md`、
  `stage20.3b/PRODUCTION-REGRESSION-REPORT-203A.md`、
  `stage20.3b/PRODUCTION-20.3b-{final,house,mobile-landscape}.png`。

### 部署期发现并当场修复的两处生产专属问题

1. `/api/orbit3/*` 在 zone 上 **404**（缺 `wrangler.toml` 路由）→ 补两条路由后重发。
2. 世界页阶段文案仍写「第 20.3A 阶段」→ 改 `src/engine3d/ui/index.mjs` 后重发。

### 提交链（分支 `feature/20.3b-build-fixes`，PR #2）

`e2fc834` 15 条规格全项落地 → `18d5a2f` 桌面悬停预览 + 截图脚本 → `bd9e293` 报告补例 →
`9f499b6` 刷新 e2e 报告 → `e32b2f4` 报告定稿 → 部署收尾提交（本次）。

### 第 20.3B-01 阶段补充：方块拆除系统专项修复（未部署生产）

玩家反馈「方块有时能拆、有时不能拆」。本阶段直接查源码、复现、修复，并给出本地回归结果。

**核心根因（视线判定自身的假阳性）**：`isOccluded()` 的遮挡射线起点在**角色脚底**；
角色站在 1 格高方块/台阶上时，射线立刻钻进**自己脚下的支撑方块** → 身边所有地面方块被判
`OCCLUDED`「目标被挡住了」→ **长按拆除永远点不动**。叠加"拖动阈值 10px 与长按取消共用同一阈值"，
形成「站在高处 / 地面上 / 手指轻微抖动」三类最常见场景下拆除必失败或随机失败。

**修复要点**

| # | 修复 | 落点 |
|---|---|---|
| 1 | 视线判定：眼高起点 + 忽略角色同一竖直列 + 终点取最近可见点 + 起始格不参与命中 | `building/rules.mjs`、`src/orbit3-rules.mjs`（逐行同算法） |
| 2 | 拆除目标锁定（cell/blockId/revision），`tick()` 内不做射线检测 | `building/demolition.mjs` |
| 3 | 进度 100% 后只提交一次（`removeLocked`，校验 id 一致） | `building/session.mjs`、`engine/index.mjs` |
| 4 | 移动端手势解耦（长按容差 12px、右键永远转镜头、归属指针保护） | `client/input.mjs`、`camera/index.mjs` |
| 5 | 装饰幽灵修复（支撑块被挖后草/树悬空且不重建） | `rendering/index.mjs`、`voxel/index.mjs` |
| 6 | 失败提示分流 + 开发调试面板（仅 `?debug=1`） | `engine/index.mjs`、`engine/demolition-debug.mjs`、`client/game.mjs` |
| 7 | 服务端错误码 24 个中文文案 + 拆除闸门时间字段 | `src/orbit3-rules.mjs`、`src/orbit3-api.mjs` |

**验收**：单元测试 16 文件 **1014 条断言全绿**；e2e 新套件 `test/engine3d-203b01-e2e.mjs`
**25/0**（含 **100 次合法拆除重复测试** + 非法拆除 + 第一/三人称 + PC/移动端）；
回归 `engine3d-build-e2e` **51/0**、`engine3d-203b-e2e` **36/0**；全程无 console.error。

**状态**：分支 `feature/20.3b01-demolition-fix`（基于 `feature/20.3b-build-fixes`），
**未部署生产**。报告 `stage20.3b-01/REPORT-203B01.md`。

### 第 20.3B-02 阶段补充：【独立试玩】六项 Bug 修复（未部署生产）

在生产环境游客测试世界独立试玩发现的六个可复现问题，全部定位到源码根因并修复。

**六个根因**

| # | 现象 | 根因 |
|---|---|---|
| 1 | 拆除→交互→建造→点方块报"不在拆除模式" | **模式与工具是两份状态**：`engine.modes.mode` 与 `build.tool` 各写各的，路径切换后模式已被改写而工具仍是 `remove` → 状态分叉 |
| 2 | 右侧按钮与工具栏不同步、建造与拆除同时高亮 | **UI 自行维护高亮**：引擎先发 `op-state`(tool=remove) 再发 `op-mode`(mode=demolish)，`op-mode` 把工具栏高亮改回"放置" |
| 3 | 844×390 建造工具栏与右侧按钮重叠、遮挡角色 | `#hotbar`/`#buildPanel` 居中 + 右侧四键横排 276px；390×844 实测 `#hudActions×#joyBase` 重叠 3168 px² |
| 4 | 390px 高视口 document 滚动高度 496px | `#landing` 的 `display:flex` 盖过 UA 的 `[hidden]{display:none}` → 落落页隐藏后仍占文档流 |
| 5 | 偶发拆不掉 | `pickBuildTarget` 固定 `hitLiquid:true` → 水面永远先被命中，水后的方块点不到；且口径写在三个调用点，规则层管不住 |
| 6 | PCFSoftShadowMap 兼容性警告 | three r186+ 移除该常量，`rendering/index.mjs:95` 仍用旧值 |

**修复要点**

| # | 修复 | 落点 |
|---|---|---|
| 1 | **唯一操作状态源**：`op-state` 事件 + `_applyOperation({mode,tool,reason})` 唯一写入口 + `_normalizeToolForMode()`（demolish→remove；build 且 tool=remove→place） | `engine/index.mjs` |
| 2 | HUD 只读状态：`setOperationState()` 统一驱动高亮；`setOpMode()` 只改徽标与右侧动作按钮；快捷栏点击不再自行 toggle | `client/hud.mjs`、`client/game.mjs` |
| 3 | 紧凑横屏 HUD：≤480px 高右侧四键改竖排，快捷栏与建造面板锚定摇杆与操作键之间的空白带；`body.in-game` 全屏不滚动；补全竖屏媒体查询（置于紧凑横屏块之后） | `ui/index.mjs` |
| 4 | 拾取用途下沉规则层：`PICK_PURPOSE` + `hitLiquidForPurpose()` —— REMOVE 用途强制不把水当命中面，调用方绕不过 | `building/rules.mjs`、`building/picker.mjs` |
| 5 | 输入层订阅操作模式：模式切换即结束长按并作废手势（不再发"迟到的拆除请求"）；第一/三人称统一走 `_aimNdc()` | `client/input.mjs` |
| 6 | `THREE.PCFSoftShadowMap` → `THREE.PCFShadowMap`（官方回退目标，视觉等价） | `rendering/index.mjs` |

**验收**：单元测试 18 文件 **1301 条断言全绿**；e2e 新套件 `test/engine3d-203b02-e2e.mjs`
**34/0**（50 轮模式切换、5 种视口布局、第一·三人称放置拆除、移动端点按/长按/拖动）；
回归 `engine3d-build-e2e` **51/0**、`engine3d-203b-e2e` **36/0**、`engine3d-203b01-e2e` **25/0**、
`engine3d-203b-shots` **9/0**。全程无 console.error。

**未改动**：距离限制（放置 5 / 拆除 4 / 交互 2）、基岩保护、碰撞与视线判定原样保留；
存档格式仍 `orbit3d-world/v1`，无新增 D1 迁移。

**状态**：分支 `feature/20.3b02-playtest-fixes`（基于 `feature/20.3b01-demolition-fix`），
**已部署生产**。生产版本 `9557630f-322b-4caa-9a68-d1babc887db8`（2026-12-09 10:19:47 CST，100% 流量），
回滚目标 `cccf348a`（20.3B）；上传包 17,557.44 KiB / gzip 12,585.27 KiB；**零 D1 迁移**，
部署前后生产库行数完全一致（未写数据）；备份
`C:\Temp\orbit-backups\backup-pre-deploy-20.3b02-20261209.sql`（6,666,497 B）。

**生产验收**：**生产核验 24/24**（engine3d.js 881,759 B 与本地逐字节一致）；
**生产 e2e 34/0 + 51/0 + 36/0 + 25/0 = 146 项全绿**；六个 bug 在生产逐条确认通过
（B2/B3/B6 模式与工具、B16/B17/B18 布局与滚动、B10/B11 长按拆除、B15 three 警告）。
报告 `stage20.3b-02/REPORT-203B02.md` 与 `stage20.3b-02/PRODUCTION-TEST-REPORT.md`。
**未做真机测试**（全部为模拟视口）。

### 第 20.4A 阶段补充：服务端权威世界与情侣共享世界（**已部署生产**）

把「本地单人三维世界」升级为**服务端权威、可持久化、双方共享**的情侣世界，并修掉审计发现的越权洞、
并发覆盖与幂等缺口。四个子阶段各有独立实现与验收记录。

**审计发现（本阶段修掉的真问题）**

| # | 问题 | 根因 | 后果 |
|---|---|---|---|
| 1 | **跨情侣世界可读可写** | `orbit3-api.mjs` 原写法 `if (world.coupleId && world.coupleId !== coupleId) return NOT_MEMBER;` 在 `couple_id` 为 NULL 时**短路跳过校验**，且 `worldId` 完全由客户端指定 | 任意情侣成员可读写任何无主世界 |
| 2 | **世界归属可被改写（实测发生劫持）** | `ensureOrbit3World` 用 `ON CONFLICT(id) DO UPDATE SET couple_id=COALESCE(...)` | 情侣B 的一次进入把情侣A 的世界归属改成了 B |
| 3 | 未登录建造返回 400 而非 401 | 请求体校验先于鉴权 | 语义错误 |
| 4 | 请求体顶层从不反伪造 | 只逐条校验 `commands` | 顶层可夹带 `userId` 等字段 |
| 5 | **世界级乐观锁会取消远处无关的合法操作** | `UPDATE orbit3_worlds SET revision=revision+1 WHERE revision=?` | 别人在远处放一块 → 当前合法拆除被取消 |
| 6 | 无幂等 | 服务端无 operationId 记录 | 重试会重复执行、重复掉落 |
| 7 | 规则三套并存 | 客户端 `building/rules.mjs`、客户端 `building/protocol.mjs`、服务端 `orbit3-rules.mjs` | 客户端与服务端结论可能不一致 |

**修复要点**

| # | 修复 | 落点 |
|---|---|---|
| 1 | **归属一律服务端推导**：worldId = `couple-<coupleSpaceId>`；客户端传 `userId`/`coupleId` 一律 UNTRUSTED；跨情侣 → 403 NOT_MEMBER | `src/orbit3-world.mjs`、`src/orbit3-api.mjs` |
| 2 | `ensureOrbit3World` 改 `ON CONFLICT(id) DO NOTHING` + 回读校验归属；删掉「按 couple_id 反查任意世界行」 | `src/orbit3-store.mjs` |
| 3 | **鉴权前置**：未登录一律 401 AUTH | `src/orbit3-api.mjs` |
| 4 | 顶层与每条命令**都过** `validateBatchEnvelope` | `src/orbit3-protocol.mjs` |
| 5 | **两级 CAS**：逐格 `targetRevision`（`orbit3_targets`）+ 逐区块 `revision`；`worldRevision` 退化为全局单调游标 | `src/orbit3-store.mjs`、`src/orbit3-world.mjs` |
| 6 | **幂等**：`orbit3_operations` 主键 `(world_id, operation_id)`；重复提交返回既有结果；同 id 不同内容 → 拒绝；保留 7 天 | `src/orbit3-world.mjs` |
| 7 | **共享规则核心**：客户端 `building/rules.mjs`（734 → 179 行薄封装）与服务端 `orbit3-rules.mjs` 共用 `orbit3-rules-core.mjs` | `src/orbit3-rules-core.mjs` |
| 8 | **传输层契约**：`src/orbit3-protocol.mjs` 供客户端与服务端共同 import（WorldCommand 形状 / 反伪造字段 / 错误码全集 / 批次上限 64 条 64 KB） | `src/orbit3-protocol.mjs` |
| 9 | **服务端长按拆除会话**：`/demolition/start` → 有限期会话 + 服务器时钟的 `requiredSeconds` → `/demolition/complete` 复检 → 才正式拆除 | `src/orbit3-api.mjs`、`src/orbit3-world.mjs` |
| 10 | **角色位置校验**：速度约束 + 位置连续性 + 5s 上报间隔上限；无位置 → `ACTOR_POSITION_UNKNOWN`；超速 → `TELEPORT` | `src/orbit3-world.mjs` |
| 11 | **客户端数据边界**：`WorldRepository` / `LocalWorldProvider` / `RemoteWorldProvider`；建造拆除改「先提交 → 等权威确认 → 才落地」；HUD 增世界状态位 | `src/engine3d/world/`、`engine/index.mjs`、`client/hud.mjs`、`ui/index.mjs` |
| 12 | **开发性能面板**：P95 帧时、区块重建耗时与次数、网络往返、待确认命令数、最近失败原因 | `engine/debug.mjs`、`engine/index.mjs`、`world/remote-provider.mjs` |

**新增表 / 列（迁移 `db/20261209_orbit3_world_v2.sql`，只可执行一次，无 DELETE/DROP；**生产已执行**）**

- `orbit3_worlds` 补 5 列：`world_type` / `owner_user_id` / `generator_version` / `schema_version` / `status`；
  4 个索引（含唯一部分索引 `idx_orbit3_worlds_couple_active`）。
- 新表：`orbit3_operations`（幂等账本）、`orbit3_targets`（逐格 targetRevision）、
  `orbit3_demolition_sessions`（拆除会话）。

**验收**：单元测试 **1723 条断言全绿（22 个文件）**（新增 `orbit3-rules-parity` 121 / `orbit3-rules` 125 /
`orbit3-protocol` 87 / `orbit3-world` 116 / `engine3d-204a-provider` 72）；
并发压测（真实 HTTP，独立测试库）**同目标冲突 100 组 → 恰好一方落地 100 组**、
**独立目标并发 100 组 → 双方都成功 100 组**、**幂等 50 组 → duplicate 50/50**；
**双账号验收 24 条 pass=24 / fail=0 / blocked=0**（真实 HTTP + 真实浏览器：
未登录 401、跨情侣读/写 403、双方同世界、双方独立世界、
A1 放置 → A2 重新进入可见 → A2 拆除 → A1 重新进入可见、同格并发只有一方落地、
无关目标并发双方都成功、远处无关修改不取消当前拆除、重复请求不重复执行、
提前提交拆除被拒、超距被拒、基岩不可破坏、超时重试状态一致、
持久化失败不返回虚假成功、解绑后失去访问权限、游客存档不污染正式世界、服务重启后建筑仍在）；
回归 e2e **146/0**（20.3A 51 + 20.3B 36 + 20.3B-01 25 + 20.3B-02 34）。

**性能**（本地软渲染口径，见 `stage20.4a/PERFORMANCE-REPORT-204A.md`）：情侣模式 fps 190 /
drawCalls 11 / 三角面 76,770 / 区块 4 / 堆 48.2 MB / P95 帧时 1.9 ms；
放置往返平均 632 ms；`GET /api/orbit3/world` 载荷 22,195 B；**无每帧写 D1**（位置上报 2 s 一次）。
生产实测（游客模式，844×390）：fps 159~210 / P95 1.3~1.9 ms / 区块 4 / 零 console error。

**残留信任边界（如实声明）**：① 角色位置仍由客户端上报，服务端无移动模拟；
② 生产登录由上游 `waimai-web.pages.dev` 代理，「生产会话能否被 Worker 校验」仓库内无法自证；
生产 `couple_spaces` 现为 0 行 → **情侣世界的生产双账号验收尚未执行**（本次部署未创建任何生产测试数据）；
③ 极端争用下逐区块 CAS 重试 5 次仍可能 409；
④ **未做真机验收**（全部为 Playwright 模拟）；⑤ 未实现实时双屏同步（留待 20.4B）。

**状态**：**已部署生产** —— 版本 `795131ee-e155-4379-83e8-61183a64b4c4`
（2026-12-09 15:26 CST，100% 流量），**回滚目标 `9557630f-322b-4caa-9a68-d1babc887db8`（20.3B-02）**；
生产核验 **19/19**、浏览器核验 **7/7**、回归 e2e **146/0**；
生产 D1 迁移已执行（`orbit3_worlds` 7→12 列 + 3 张新表，**未写入任何一行数据**）。
分支 `feature/20.4a-authoritative-world`（自 `feature/20.3b02-playtest-fixes` @ `281c7e1` 切出），PR #5。
**PR #1~#5 已于 2026-12-09 16:25 CST 全部合并**（级联反序 #5→#1），`orbit-3.0` 已并入默认分支 `master`。
生产备份 `C:\Temp\orbit-backups\backup-pre-deploy-20.4a-20261209.sql`（6,667,400 B）。
报告 `stage20.4a/REPORT-204A.md` 及同目录 8 份配套文档 + `PRODUCTION-TEST-REPORT-204A.md`。

---

## 第 20.4B 阶段补充：双人实时联网与共同建造（**已部署生产**）

- **分支**：`feature/20.4b-realtime-multiplayer`（自 `origin/master` @ `d99148b` 切出，
  即 20.3A~20.4A 全链路合并后的默认分支）。
- **生产状态**：**已上线**（2026-12-11 08:3x CST，100% 流量），版本
  **`29781bfd-b561-47c3-9edb-9abfebd09ecd`**，**回滚目标 `795131ee-e155-4379-83e8-61183a64b4c4`（20.4A）**。
  上传包 17,867.33 KiB / gzip 12,656.11 KiB；绑定新增 `WORLD_ROOMS (WorldRoom)`。
  **20.4B 没有新增 D1 迁移**（生产 D1 本次未执行任何迁移、未写入任何行）；
  DO 类 `WorldRoom` 由 `[[migrations]] tag = "v2"` 追加注册，**追加式、不可回退**
  （旧代码不引用该类，回滚 Worker 版本可安全共存）。
  生产核验 **10/10**：静态产物与本地构建逐字节一致（`game.js` 1,008,526 B）、
  未认证 WS 握手一律 401 且**无 101 升级**、游客模式 **0 次 WebSocket** 且本地建造正常、
  生产数据 11 项计数零写入；生产备份
  `C:\Temp\orbit-backups\backup-pre-deploy-20.4b-20261211.sql`（6,850,951 B）。
  详见 `stage20.4b/PRODUCTION-TEST-REPORT-204B.md`。
- **本阶段做了什么**：让**真实情侣双方**（不同浏览器、各自独立登录）进入同一个三维世界后
  **互相看见对方的角色**、看到对方的移动/奔跑/跳跃/建造，并且**双方同时建造同一世界**；
  断线可恢复；跨情侣严格隔离。**游客模式完全不联网**，**没有用本地 NPC 冒充在线玩家**。
- **关键实现**：
  1. **新建三维 `WorldRoom`（Durable Object）**，不复用 2.5D 的 `CoupleRoom`
     （旧房间只有 `mapId/x/y/facing/pose` 的 2D 语义，承载不了 worldRevision / 区块增量 /
     三维速度与动画序列；2.5D farm/coop/life 业务仍在依赖它）。**鉴权在 WebSocket 升级之前**：
     `currentAuth` → 情侣关系 active → **worldId 由服务端推导** `couple-<coupleSpaceId>`
     → 才交给 DO 升级。
  2. **协议唯一来源** `src/engine3d/multiplayer/protocol.mjs`：版本 `orbit3-realtime/v1`、
     27 种消息类型、统一信封 + 逐消息负载校验、反伪造字段白名单、`NET_CONFIG`（网络参数唯一来源）、
     `NET_CODES` 全中文文案。服务端与客户端**共同 import**。
  3. **客户端网络层** `net-client.mjs` / `remote-player.mjs`：连接状态机、
     **有上限指数退避 + 随机抖动**、心跳测 RTT、超大消息本地拒绝、非法帧明确拒绝；
     远端玩家**丢弃过期乱序状态**、插值 120 ms、外推上限 200 ms、权威纠正、动画状态同步、
     **断线后不会无限行走**。
  4. **权威建造链路唯一**：`world.command` 与 HTTP `POST /api/orbit3/build` **都**调用 20.4A 的
     `world.executeBatch`（幂等 + 逐格 `targetRevision` CAS + 逐区块 CAS），
     **没有另写一套绕过校验的 WS 建造接口**。
  5. **增量口径修正**：`orbit3_chunks.revision` 是**区块局部计数器**，判全局新旧必须用操作账本
     `orbit3_operations.resulting_revision`；`GET /api/orbit3/world/deltas` 返回
     `{operations, deltas(别名), chunks, resyncRequired, resyncReason, since, until}`，
     **账本缺口 → `resyncRequired` → 整包重拉**（不猜、不跳过）。
  6. **快照锚点**：快照落地前的增量进**缓冲**、不提前落地；快照写完后 `commitSnapshot()`
     按 worldRevision 升序放行 → 杜绝「读快照期间恰好发生建造」造成的永久不一致。
- **本阶段修掉的缺陷**：
  - **「HTTP 建造不广播给房间」的真实架构缺口** → 对方永远看不到实时方块变化（违反规格 §11）。
    已修：HTTP 成功后由 Worker 侧通知房间 DO 的内部通道 `POST /broadcast-delta`
    （DO 无对外路由 + 校验 worldId 一致；**广播失败绝不影响已成功的建造**）。
  - `player.state` 广播**不带发送者身份** → 客户端把**自己**当伙伴、纠正误差 26.56 m。
    → 服务端补 `playerId`/`userId`，客户端按 playerId 双向匹配（跨前缀互认 `p_<userId>`）。
  - HUD 伙伴距离**永远停在建档那一刻** → 改为每 500 ms 节流刷新。
  - `session.connect(); session.join();` 在 socket 未 open 时 **join 被丢弃** → 房间永远停在
    `syncing`。→ join 改为排队 + `onOpen` 补发，**每次重连都重新 join**。
  - `test/support/fake-d1.mjs` 的 SQL 条件求值**不认识 `<` / `<=` / `!=` / `IS NULL`** →
    兜底 `return true` 让条件恒成立 → `maybePruneOperations` **把整张操作账本删光**
    （D1 账本那一路的幂等其实从未被验证）。→ 已补齐全部运算符。
  - 4 个业务 flow 的"失败"实为 `POST /api/couple/invites` 的 **IP 级限流**被打满导致 429
    → 清限流额度后 **7 个 flow 全部 PASS**。
- **验收**：单元测试 45 个文件、**2384 条断言**（含 `orbit3-204b-protocol` 166、
  `world-room.test` 177、`engine3d-204b-net` 404、`engine3d-204b-delta` 142、
  `engine3d-204b-memory` 63、`orbit3-deltas` 29、**`orbit3-204b-broadcast` 15**）；
  双客户端真实浏览器录像 `stage20.4b/videos/204b-dual-a1.webm` / `-a2.webm` **8/8 全绿**；
  **双客户端 e2e `test/engine3d-204b-e2e.mjs` 最终轮 pass=70 / fail=0 / blocked=0**（8790 隔离实例，
  2026-12-11 01:06 CST），规格 §20 三十条**全部通过**（`stage20.4b/logs/e2e-204b-1796922200049.json`）：
  同目标并发 100 组（单方落地 100）、独立目标 100 组（双方都成功 100）、50 轮断线重连、
  弱网四档 RTT 104/141/343/580 ms（重放 4/4 duplicate、数据未损坏）、
  **≥30 分钟持续运行 30 分钟/871 轮零异常**、服务端重启后同一世界同一 revision、
  回归 **26 个套件全部通过**（7 业务 flow + 12 单测 + 4 套回归 e2e 146 项）。
  报告 `stage20.4b/E2E-REPORT-204B.md`。
- **性能**（本地软渲染、双浏览器同机分摊 CPU）：A1 fps 69 / **P95 帧时 1.7 ms** /
  drawCalls 6 / 三角面 40,606 / 堆 32.5 MB；A2 fps 69 / P95 1.7 ms / drawCalls 13 /
  三角面 112,862；**WS RTT 15–18 ms**；上行 **11.1 Hz（静止 2 Hz）**；插值缓冲 1–2 帧。
  对照 20.4A 单客户端 P95 1.9 ms → **帧时未劣化**（fps 190→69 是同机双实例分摊 CPU，非渲染回归）。
- **残留信任边界（如实声明）**：① 玩家位置仍是**客户端上报**（服务端按速度/连续性/边界做反传送约束，
  但不是可信证据；**房间层暂不跑服务端物理** → 未做方块重叠判定）；
  ② 共享猫**行为决策（AI）尚未共享**（仅唯一实体 + 权威状态同步骨架，`behaviorShared:false`）；
  ③ 生产登录由上游代理，仓库内无法自证生产会话兼容性；生产 `couple_spaces` 0 行 →
  **生产双账号验收尚未执行**；④ **未做真机验收**（MOBILE-TEST-REPORT 列 M1–M20 待测清单）；
  ⑤ 单次命令落库仍非原子（target-CAS → chunk-CAS → 游标自增分三步），留待 20.4B 后续。


## 增量 mesher 移植补充：建造卡顿优化合入 20.4B 线（本地验收，未部署、未推送）

- **背景**：本地并行线（20.3A+20.3B+卡顿优化，共同祖先 20.2C）
  与线上 20.4B 线分叉；用户 2026-12-11 裁决以线上为准，本地
  20.3A/B 归档不合（tag `archive/local-20.3ab-perf-20261211`，
  本地分支保留），只移植增量 mesher 优化。
- **移植**：分支 `perf/mesher-incremental-on-20.4b`（基线
  `feature/20.4b-realtime-multiplayer` @ `7d7eb05`），cherry-pick
  本地线 `39072b4`，4 文件 7 处冲突按线上语义优先解决：
  mesher 取 emitCell 分发（orientationAt 有 typeof 守卫，线上无
  此 API 恒为 0，不引入本地 orientations）；voxel 保留 20.4B
  区块 LRU、只加 meshDirtyCells 变更记录；rendering 保留线上
  装饰支撑判定与 releaseChunk（同步删逐格缓存，防回收后复活
  过期切片）；engine 的 lastMeshRefresh 并入线上 buildSnapshot。
  远端落地路径 applyChunkBytes 逐格走 world.set，变更记录完整；
  变更未知/溢出/选项变化回退全量重建。
- **效果**（同脚本同场景 Node 中位数，本机口径）：单格放置
  16.04→0.65ms（~25×）、单格拆除 16.08→0.60ms、跨 chunk
  32.1→0.73ms、chunk 角点 48.6→1.65ms、清空整区 243 格
  12.4→2.3ms、整区恢复 15.5→3.9ms、家园单格 11.1→0.4ms；
  全量构建不变。详见 `stage20.4b-perf/PERF.md`。
- **验收**：专项 `engine3d-mesher-incremental` 25/25（增量组装
  与全量逐字节一致，含 applyChunkBytes 用例）；逻辑套件 37 套
  全绿（移植中修复 releaseChunk mock 容错、delta 标脏期望更新
  为对角半径 1）；服务端套件与 7 flow 全绿；浏览器 E2E 中
  203b01 25/25、204b-layout 3/3、204b-correction 通过、
  204a-e2e 23/24（唯一 FAIL 为内置回归段注册限流，flow 单独
  跑全绿）；build/203b/203b02 的长按拆除等帧率敏感失败经
  基线对照（未移植原版同套件 47/5 逐条相同）证明为本机
  SwiftShader 环境问题，非移植回归。dist 已重建。详见
  `stage20.4b-perf/TEST-REPORT.md`，截图同目录。
- **未做**：部署与推送 GitHub（等用户决定）；真机帧率/触控
  验收；GPU 上传整表拷贝优化（约 0.4MB/次）未处理。

## 增量 mesher 优化部署上线（2026-12-11 21:42 CST）

- **授权与推送**：用户 2026-12-11 21:40 批准「推送分支并部署
  上线」。分支 `perf/mesher-incremental-on-20.4b` 已推送 GitHub
  （远程 HEAD 与本地一致核实）；master 与其他远程分支未动。
- **部署前核查**：本地 HEAD `07a6ef7`；diff 基线 `7d7eb05`
  无 SQL/迁移、无生产数据库结构变更（纯引擎网格层+dist+
  证据+文档+测试）；生产版本复核仍为 `29781bfd`（20.4B）、
  远程基线未推进；专项与相关逻辑套件复跑全绿，dist 重建
  无差异（game.js MD5 `4115ee18…`）。
- **备份**：部署前新鲜 D1 导出
  `orbit-backups/prod-pre-deploy-20261211-204b-perf.sql`
  （6,852,844 B，101 表，头尾完整；含真实数据，不入仓）。
- **部署方式**：Cloudflare REST API 先上传新版本再 100%
  部署。56 个模块未打包直传（.html 与 engine3d/dist/*.js 为
  Text、.png/.glb 为 Data、其余 ES module，part 名为 src/
  相对全路径）；绑定 DB→waimai-db、ROOMS→CoupleRoom、
  WORLD_ROOMS→WorldRoom 与 compatibility_date 2026-10-01
  保持；DO 类已存在故未带 migrations。注：20.4B 线此前经
  wrangler 打包部署，本次为 API 模块直传，运行时等价。
- **新版本**：`cb97f6c6-f159-4524-8ec4-982004119def`
  （deployment `4a3ba4fe`，2026-12-11 21:42 CST，100% 流量）；
  **回滚目标** `29781bfd-b561-47c3-9edb-9abfebd09ecd`。
- **线上验证**（逐项实测）：/world 200、入口文案为线上
  20.3B-02 口径、CSP 含 `connect-src 'self' blob:`；
  /world/engine3d.js 与 engine3d-inspect.js 与本地 dist
  MD5 逐字节一致；三地形图集与 boy/girl/cat LOD0 GLB 200
  且 MD5 一致；/world/inspect 200；/api/world 游客态正常；
  /api/orbit3/world 游客 401 AUTH（预期）；首页 200 且与
  本地 home.html MD5 一致；/login 200；www /world 200；
  绑定与 compatibility 保持；zone 路由 34 条全在（含
  apex+www 的 /assets3d*、/api/orbit3*，无 /* 兜底、
  无 /api/admin*）。无头浏览器直连生产在本 VM 因出口隧道
  失败未做，建造 UI 以本地 E2E + 引擎 JS 逐字节一致为据。
- **已知/未做**：临时 Cloudflare 令牌仍有效，建议撤销；
  真机帧率/触控待用户验收；204b 双浏览器 E2E 段未跑完
  （软件渲染过慢，见 stage20.4b-perf/TEST-REPORT.md）。

## 乐观放置+乐观拆除部署上线（2026-12-12 10:48 CST）

- **授权与推送**：用户 2026-12-12 10:38 批准推送与生产部署。
  分支 `perf/mesher-incremental-on-20.4b` 已推送 GitHub
  （`6bba393..8b0b82b`，远程 HEAD 与本地一致核实）；
  master 与 `feature/20.4b-realtime-multiplayer` 未动。
- **部署前核查**：本地 HEAD `8b0b82b`、工作区干净（既有未跟踪
  交接包 zip 除外）；diff `6bba393..HEAD` 纯客户端
  （engine3d 源码+dist+测试/证据文档），无服务端代码、
  无 SQL/迁移、无生产库结构变更，拆除进度耗时常量未动
  （仅触屏长按起算 `holdMsTouch` 260→120ms）；生产版本
  复核为 `cb97f6c6` 100% 流量、远程基线未分叉、临时令牌
  有效；专项 `engine3d-optimistic` 84/84、
  `engine3d-mesher-incremental` 25/25 及输入/拆除/delta/
  net/build-rules/world 等相关逻辑套件子集全绿，dist 重建
  无差异（game.js MD5 `28a7f94b…`）。
- **备份**：部署前新鲜 D1 导出
  `orbit-backups/prod-pre-deploy-20261212-optimistic.sql`
  （6,862,726 B，101 表，头尾完整；含真实数据，不入仓）。
- **部署方式**：Cloudflare REST API 先上传新版本再 100%
  部署。56 个模块未打包直传（.html 与 engine3d/dist/*.js 为
  Text、.png/.glb 为 Data、其余 ES module，part 名为 src/
  相对全路径）；绑定 DB→waimai-db、ROOMS→CoupleRoom、
  WORLD_ROOMS→WorldRoom 与 compatibility_date 2026-10-01
  保持，workers_dev 开启，LOCAL_AUTH 未进生产；DO 类已存在
  故未带 migrations。
- **新版本**：`eb7a9d6f-79e7-43c9-b653-ad2c0595cfce`
  （deployment `79968e85`，2026-12-12 10:48 CST，100% 流量）；
  **回滚目标** `cb97f6c6-f159-4524-8ec4-982004119def`。
- **线上验证**（逐项实测）：apex+www /world 200、CSP 含
  `connect-src 'self' blob:`；/world/engine3d.js（乐观版）
  与 engine3d-inspect.js 与本地 dist MD5 逐字节一致；
  三地形图集与 boy/girl/cat LOD0 GLB 200 且 MD5 一致；
  /world/inspect 200；/api/world 游客态正常；
  /api/orbit3/world 游客 401 AUTH（预期）；首页 200 且与
  本地 home.html MD5 一致；/login 200；绑定与
  compatibility 保持；zone 路由 34 条全在（含 apex+www 的
  /assets3d*、/api/orbit3*，无 /* 兜底、无 /api/admin*）。
  无头浏览器直连生产在本 VM 仍因出口隧道失败
  （ERR_TUNNEL_CONNECTION_FAILED）未做，建造手感以本地
  E2E + 引擎 JS 逐字节一致为据，真机验收待用户。
- **已知/未做**：临时 Cloudflare 令牌仍有效，建议撤销；
  服务端限流 40 操作/10s 未改（持续快速放置约 4 块/秒
  上限，超限回滚并提示「操作太频繁」）；真机放置/拆除
  手感待用户验收。
