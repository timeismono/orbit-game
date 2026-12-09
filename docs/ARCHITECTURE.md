# 技术架构

线上可改的入口是 Worker `orbit-auth`。它绑定现有 D1 `waimai-db`。不要用旧的发布目录或 `waimai-web/functions/api/[[path]].js` 来推断现在的页面。不要对整个站点执行 Pages 部署。

## ORBIT 3.0 架构（第 20.0 阶段起，现行；本节以下 2.5D 内容均为历史）

2026-12-07 第 20.0 阶段起，项目方向重置为原创实时 3D 体素沙盒 + 情侣生活
模拟，Canvas 2.5D 等距世界方案废弃。旧实现完整保存在 Git 标签
`orbit-2.5d-final`。生产现状（2026-12-07 晚）：3.0 骨架已按用户
授权部署（4a796bf5，后续 d7c229e4 移除首页两个入口按钮），/world
线上为「3.0 开发中」占位页；**第 20.1 阶段的真实 3D 引擎仅在
本地完成，未部署**，部署须另行授权。

现行代码布局（`orbit-3.0` 分支）：

- **保留的业务层**（与 2.5D 时代同一批服务端模块，行为不变）：`index.js`
  （路由/鉴权代理）、`session.js`、`local-auth.js`、`couple.js`、`profile.js`、
  `admin.js`、`life.js`/`life-rules.mjs`（生活记录）、`build.js`/`build-rules.mjs`、
  `farm.js`/`farm-rules.mjs`、`pet.js`/`pet-rules.mjs`、`coop.js`/`coop-rules.mjs`
  （四个经营领域系统）、`world.js`（情侣概要 + 旧存档只读面 + 已冻结的升级
  预览）、`room.js`（CoupleRoom DO 基础设施）、`terrain-rules.mjs`（旧世界
  地形存档的只读校验层，已与渲染解耦）。页面：home/home-mobile/couple/
  profile/admin/page 不变；宠物图集 `pet-atlas.png` 保留。
- **3D 引擎** `src/engine3d/`（第 20.1 阶段落地）：渲染后端为
  **Three.js 0.187.0**（自托管于 `engine3d/vendor/three/`，禁止
  CDN；经 `tools/build-engine.mjs` 以 esbuild 打包为 dist/game.js
  与 dist/inspect.js，由 Worker 以 Text 规则下发）。模块映射、
  横竖屏实现与构建命令见 docs/ENGINE3D.md；体素格式见
  docs/VOXEL-FORMAT.md；模型接入规范见 docs/MODEL-SPEC.md。
  路由：`/world`（游戏页）、`/world/inspect`（GLB 检验工具）、
  `/world/engine3d.js`、`/world/engine3d-inspect.js`。building /
  inventory / multiplayer / simulation 仍为骨架（后续阶段）。
- **已删除**：map-engine 引擎、render-iso 投影、world.html 旧世界页、
  src/assets 全部 2.5D 素材、stage17/stage18 证据目录、19 个旧渲染测试。
  清单与依据见 docs/CLEANUP-200-ANALYSIS.md；接口处置见 docs/COMPAT-3.0.md；
  数据规划见 docs/DB-PLAN-3.0.md。

下文各节（走路/交互/画面/实时等）描述的是 2.5D 时代的线上现状（生产
04542fb0），作为历史与回滚参照保留，不再是开发依据。

## 这一阶段的边界

`GET /api/world` 读取当前登录者的有效情侣关系，再读取 `world_places`。客户端不能指定别人的空间编号。响应里没有邮箱、密码和邀请码。

- 未登录：`state` 为 `guest`，没有家园。
- 已登录但未绑定：`solo` 或 `inviting`，没有家园。
- 已绑定：返回家园名称、双方昵称和头像、天数、最近一条 `couple_events.detail`。
- 纪念日存在时，天数从该日期的北京时间零点算起，标签是「相爱天数」。否则从空间创建时间算起，标签是「相伴天数」。
- 最近记录只取当前 `couple_id` 的事件。没有记录时为空，页面写「还没有共同记录」。

`world_places` 仍是地点目录。地图本身在 `world_maps` 和 `world_map_objects`。草地由地图格子展开，房屋、道路、水面、植物、家具、角色、碰撞、交互、光影和特效是单独的物体。每个物体有编号、图层、种类、坐标、尺寸、绘制顺序，以及碰撞和交互配置。

画面用浏览器 Canvas 绘制，不引入游戏引擎。`src/map-engine.mjs` 负责排序、视野裁剪、绘制，以及本地角色的走路。正式图片以后把物体的 `art.source` 换成 `image` 并提供地址，现有的 `placeholder` 形状就会被替换。碰撞层和交互层不画出来。植物、建筑、家具和角色按脚底的前后关系叠放。

## 走路

寻路在浏览器里完成，只移动 `slot-a`。`buildGrid` 把带碰撞的物体收成格子。`findPath` 用四方向 A* 找路，再把能一眼看清、并且整个人都不会压到障碍的拐角收直。目标在地图外、落在障碍上，或被围住时，命令失败，人留在原地。

移动中再次点地面会改去新目标。停下按钮会取消当前路线。速度来自角色 `art.speed`，默认每秒 2.4 格；达到 `art.runAt`（默认 4）时姿势改为奔跑。朝向按这一步的横向或纵向分成东南西北。站立、行走、奔跑会切换。目标格上有一个标记。人在走的时候，画面会在视野小于整张地图时平滑跟过去；用户拖动或缩放后，跟拍先暂停，下一次走路再恢复。

手机上，手指移动超过约 12 像素才算拖动，鼠标约 5 像素。第二根手指或捏合缩放不会触发走路。

角色动作素材的替换口在 `art.frames`。键是 `idle-s`、`walk-e`、`run-n` 这样的「状态-朝向」，值是一组 `https` 图片地址。没有这些帧时，继续画临时的人。两个角色位都不记录性别。

`intent()` 仍返回当前这一步，供本地读取。已经匹配的两个人，实际同步走下面的实时房间。

## 交互

交互对象来自地图物体的 `interact`。同一套记录包含编号、类型、坐标、碰撞矩形、站立点、距离、动作、状态、权限和事件。动作目录在 `ACTIONS` 里，物体只填写自己允许的动作编号。

点中带类型的物体后，角色寻路到 `spot`。走到距离内才打开面板。面板是同一个组件，按动作列出按钮。执行前会再检查距离、占用和是否还坐在别处。停下、改点地面，都会取消还没完成的靠近；坐着时点地面会先起来。

`GET /api/world/map` 默认仍是 `yard-1`。`?id=house-1` 读取室内。进入和离开会换成对应地图，并把当前角色带到门口。纪念信息直接读 `GET /api/world`。土壤状态来自农田自己的 `state.plots`。路灯开关和座位占用留在这次打开的页面里，刷新后回到地图上的初始值。

收取信件、寄出信件、打卡、查看照片、看看愿望和看看约定返回 `mode: "life"` 和地点编号，只打开记录，这次点击本身不写入。仍标记为待开发的动作会返回 `PENDING`，不改对象状态。

## 路由

Worker 内部：

- `GET /world`、`GET /world.html`：庭院画面。
- `GET /world/engine.js`：地图引擎。
- `GET /api/world/map`：当前发布的地图和全部物体。未登录也可以读取这张模板地图。
- `GET /world/home`、`/memories`、`/letters`、`/garden`、`/dates`、`/first`、`/future`：302 到 `/world`。这些地址以前并不存在，跳转是为了旧卡片的标识不会再长成七套页面。
- `GET /api/world`：上面的摘要和目录。
- `GET /api/world/live`：已匹配用户的 WebSocket。Worker 先用当前会话查出有效关系，再把这条连接交给对应的 `CoupleRoom`。没有升级头时返回 426，未登录返回 401，未匹配返回 403。
- `GET /api/world/build`、`POST /api/world/build`：读取或修改这一对的建造布局。
- `GET /api/world/farm`、`POST /api/world/farm`：读取或进行这一对的农事。
- `GET /api/world/pet`、`POST /api/world/pet`：读取或陪伴这一对共同的猫。
- `GET /world/pet-atlas.png`：蓝铃的二维动画图集。

`wrangler.toml` 已写入 `tiantianhuzhu.top/world*`、`www` 的对应路由，以及 `/api/world*`。2026-12-07 08:05（北京时间）这些路由已经随 Worker `a8be90e8-c874-4b05-b921-6dbf6f964c62` 发布。线上首页是星轨空间，庭院在 `/world`。没有匹配查询参数的路由不会接到带 `?` 的地址。

## 保留的系统

会话仍使用 `wm_sid`。匹配、个人资料和后台接口没有改行为。后台模块列表指向统一的小世界入口，并写明匹配后可以一起种田、布置、养猫、互动和写信。脸部照片仍未开放。后台不读取情侣记录正文。

## 建造

`GET /api/world/build` 和 `POST /api/world/build` 只认当前登录会话里的有效关系。未登录返回 401，未匹配返回 403。请求里的情侣编号、费用、数量和余额会被拒绝。

目录在 `world_build_items`、`world_build_surfaces` 和 `world_build_stages`。每一对的星尘、仓库、地板、墙纸、阶段和已放下的物品在 `couple_builds` 的一行里。保存时带上当前版本号，版本对不上就返回 409，不写库，也不扣星尘。放下优先消耗仓库；没有存货才扣目录里的费用。收回增加仓库数量，不退回星尘。

位置必须是整数格子，转向后的占地必须留在对应地图内，不能压到碰撞格，也不能压到已经放下的物品。床不能放到庭院。服务端用地图表里的碰撞重新计算，不采用客户端的判断结果。成功后通知这一对的实时房间，另一边再读取同一份布局。

客户端的预览使用同一套占地和碰撞规则，只决定半透明物体画在哪里。确认之前不改数据库。

## 农场

`GET /api/world/farm` 和 `POST /api/world/farm` 只认当前登录会话里的有效关系。未登录返回 401，未匹配返回 403。请求里的情侣编号、数量、价格、余额和种下时间会被拒绝。

资源、地块、作物、配方和拾取规则在 `world_resources`、`world_farm_plots`、`world_farm_crops`、`world_recipes`、`world_farm_rules`。数量和田地状态放在 `couple_builds` 的同一行，和建造共用 `revision`。农事更新只改星尘、仓库、资源和田地，不改已经放下的家具。建造更新也不清掉田地。

空的资源记录只会补一次初始材料。补的是一份完整数量，不是每次打开页面加一点。花光之后记录里仍留着初始化标记，所以不会再发一份。

成长用 `Date.now()` 减 `plantedAt`。浇过水就加上目录里的加速时间。到最后一阶段之后保持可收获。没有枯萎。客户端只显示服务端给出的剩余时间，收获时服务端再算一次。

保存条件是 `revision` 匹配且恰好更新一行。两个人同时收获或购买时，后到的请求返回 409，不发第二份。拾取有冷却，错过不惩罚，也不会把离线的好几天叠成多次。

收支写进 `couple_resource_log`，只在保存成功之后追加。第一次收获某种作物时，在田地记录里留一条成长记录，并写一条 `couple_events`。成功后沿用建造的房间通知，另一边重新读取，不直接采用对方报文里的数量。

## 宠物

`GET /api/world/pet` 和 `POST /api/world/pet` 只认当前登录会话里的有效关系。未登录返回 401，未匹配返回 403。请求里的情侣编号、亲密度、饱腹感和跟随对象会被拒绝。

目录在 `world_pet_profile`、`world_pet_actions`、`world_pet_styles`、`world_pet_routes` 和 `world_pet_stages`。每一对只保存 `couple_pets` 的一行：名字、出生时刻、亲密度、饱腹感、当前姿势、跟随、抱起、装扮和回忆。它和建造、农场分开版本号，所以摸猫不会和播种抢同一行。

打开页面只计算给画面看的安心程度，不把这个数写回去，也不增加亲密度。相伴天数用当前时间减去出生时刻。冷却中的抚摸、喂食、陪玩和合影可以再播放一段姿势，但版本号和亲密度保持不变。保存条件是 `revision` 匹配且恰好更新一行。两个人同时抚摸时，后到的请求返回 409，亲密度只加一次。

饱腹感随时间缓缓靠近平常的安心，不会降到离开。离线时按同一张时刻表休息或闲逛。没有强制喂食。

闲逛的格子由服务端时间和路线目录决定。两个浏览器用同一段起点、终点和时间，再在本地沿现有寻路网格插值。跟随和抱起只共享“自己或对方”这个关系，画面位置跟着各自看到的人。姿势序号按图集片段表计算。打开庭院不再请求 `/world/pet-atlas.png`。该地址仍提供原来的 PNG，画面上的猫用同一套笔触绘制。

改名会同步 `couple_spaces.cat_name`。合影、改名和阶段变化追加 `couple_events`，种类是 `pet`。成功或需要重播动画时通知实时房间。房间只广播版本号和可选的短姿势，另一边再读取，不采用报文里的亲密度。

动画图集是 10 乘 10、每格 128 像素的透明图，顺序与 `clipBook()` 一致。角色层的 `pet-bell` 仍按当前姿势和朝向推进帧序号，并加载这张图集，好让两端对齐。画出来的猫用与庭院相同的笔触。模板里如果还有一张静态猫图，客户端会把它滤掉。

## 互动

`GET /api/world/coop` 和 `POST /api/world/coop` 只认当前登录会话里的有效关系。未登录返回 401，未匹配返回 403。请求里的情侣编号、亲密度、星尘、数量、余额、资源和在线状态会被拒绝。

动作和礼物在 `world_coop_actions`、`world_gifts`。每一对只保存 `couple_coop` 的一行：版本号和当前这一次邀请。它和建造、农场、宠物分开版本号。合影图片在 `couple_album`，每人空间最多留 12 张，多出来的删掉最早的。

一次互动经过邀请、接受、拒绝、执行和结束。需要双方的动作，对方必须正在实时房间里，并且由被邀请的人接受。发起的人不能接受自己的邀请。对方不在时返回离线，不建立会话，也不给离线角色写一个主动姿势。

共同钓鱼和共同烹饪的种类是 `later`。邀请返回未开放，不增加版本号，也不写共同记录。共同种树是需要确认的双人动作，站在纪念树两侧。结束后除了原来的互动动态，再往同一本记录里写一条回忆。

站位由服务端按地图碰撞计算。牵手、拥抱和合影站在发起者旁边的空格，两格不能相同。合影两人都朝南。坐下、日落和野餐使用目录里的固定格子，人如果不在那张地图上，邀请或接受会被拒绝，不会把人从屋里拉走。跟随不指定目的地，只有发起跟随的人自己寻路，对方不被拖动。

礼物在接受时才从 `couple_builds.resources_json` 扣数量，并沿用建造的版本号。扣失败就返回 409，不写互动会话。数量为 0 的一句今晚见只写共同记录。袋子还没初始化时不会因此补发初始材料。

合影只在进行中的合影会话里保存。图片必须是不超过约 90KB 的 JPEG 或 PNG。`GET /api/world/coop/photo` 只把这张图交给同一对的成员。

保存成功后，房间收到 `{ type: "coop", revision }`。浏览器再读取，不采用报文里的图片或数量。挥手不建立会话，只让自己的角色摆出挥手，再由原来的位置同步传给在线的对方。

## 记录

`GET /api/world/life` 和 `POST /api/world/life` 只认当前登录会话里的有效关系。未登录返回 401，未匹配返回 403。请求里的情侣编号、用户编号、日期、星尘、数量、余额和在线状态会被拒绝。作者由服务端决定，响应里只给 `mine`，不返回账号编号。

目录在 `world_life_places`、`world_life_kinds` 和 `world_life_prompts`。每一对的新内容在 `couple_life`，版本号在 `couple_life_state`，和建造、农场、宠物、互动分开。打卡按北京时间的日期，一对一天一行。每日一问的题目由当天和目录决定，每人每天一条。后到的重复写入返回已有记录或 409。

`self` 和草稿只有作者能读。`couple` 在寄出后双方能读；`deliver_at` 仍在将来时，对方读不到正文。`shared` 写下后双方立即能读。相册字节仍在 `couple_album`，记录里只存相册编号。完成愿望时，图片要经过和合影相同的 JPEG/PNG 与大小检查；没有图片就只保存感言。

纪念日和相识日仍写在 `couple_spaces`。相爱天数沿用原来的算法。装饰开关写在 `couple_settings.payload.lifeDecor`，不另建日期。到了月和日才在响应里标成当天生效。

保存成功后，房间收到 `{ type: "life", revision, mailbox }`。`mailbox` 只在已经可以阅读的情书上为真，报文里没有正文和图片。定时信件没有定时任务，对方下次打开记录、回到页面或重新读取时才会看到。

家园扩建只有在布局确实更新成功后，才追加一条成长记录。原来的“更新了家园布置”仍会写入。设置保存不会因为记录系统多写一条动态。

管理接口的情侣列表仍只查询名称、状态、建立时间和昵称。公开内容仍读 `community_posts`。这两处都不读取 `couple_life`。

## 画面

`draw()` 先按北京时间算出季节、昼夜和天气，再画天空和视野内的物体。裁剪仍用 `cullObjects`。水面波纹、树叶、花草、炊烟和雨雪只在可见画面里计算；低画质或减少动态时粒子数为 0。页面隐藏时不再请求下一帧，回到前台再继续。这些计算不写数据库，也不改格子和寻路。

氛围渲染（18.2）：时段感由「方向渐变染色（清晨顶部暖染/黄昏左上暖阳/夜晚自上而下深蓝渐变）+ 局部光源（窗光、灯晕呼吸、萤火虫）+ 清晨雾层」组合而成，整屏单色覆盖只留极低底色；地表为连续值噪声色调 + 世界空间连续采样纹理 + 纯视觉装饰层，水面按离岸距离分深浅并带流向水纹与贴岸倒影，全部为绘制层，不写库、不改格子与寻路。

天气由当天的年月日决定。节日彩带来自引擎里的月日表，或记录接口已经返回的 `decor.active`。一条节日笔记不会把 `decor.active` 设为真。

（17.6 已改版，见文末「第 17 阶段架构补充」：底部按钮栏取消，改为全屏画布 + 液态玻璃侧栏与底部动态坞；田地、猫咪为左侧栏常驻入口，id 不变。）画质和动态写入 `localStorage` 的 `orbit-world-look-v1`，只留在这台设备。

## 实时

`CoupleRoom` 在 `src/room.js`。每个房间只接待服务端认定的那一对。连接时再次核对成员，昵称和表情来自数据库。客户端报文只接受 `type: "state"`，以及地图、坐标、朝向、姿势、递增序号和事件编号。带有情侣编号、数量、余额或物品的报文会被拒绝。

地图只允许 `yard-1` 和 `house-1`，坐标必须落在该地图内。序号不前进或事件编号重复时丢弃。同一账号新开一个页面会替换旧连接。断开后向另一方发送离线，并立刻保存快照。快照里的人默认不在线，只有当前还有连接时才标成在线。

浏览器里，自己的 `slot-a` 仍由本地寻路驱动。已匹配时，原来的 `slot-b` 不再当作对方站在旁边。对方是单独的 `remote-partner`，只在收到服务端消息后出现。同一张场景里按大约 8 倍时间常数插值；第一次出现、换场景或偏差超过约 3 格时直接落到新坐标。对方在另一张场景时不画出来，页面写「对方在另一处」。离线时保持站立或坐下，并写「离线」。挥手、拥抱、牵手和合影在断开后回到站立，不会留在对方已经离开的动作上。

玩家姿势除了站立、行走、跑步、坐下和使用，还可以是挥手、拥抱、牵手和合影。互动服务通过房间内部的 `/who` 读取谁还连着，通过 `/coop` 只广播版本号。这两条不是公开页面路由。

刷新后，如果自己还没有主动移动，就按快照回到上次的场景和坐标。之后的重连不再把正在走的人拉回去。连接断开后按 0.6 秒起、最多 8 秒重试。未匹配的人不建立这条连接。

首页的风景、本地纪念日预览、心情、愿望和信件草稿保持原样。它们不是共同世界的数据。

## 数据库迁移与回滚

世界相关 SQL 都在 `db/`，按文件名顺序执行。语句是 `CREATE TABLE IF NOT EXISTS`、`INSERT OR IGNORE` 和少量 `UPDATE`。这些文件里没有 `DROP`，也没有删除用户或情侣行。

生产库在第十二阶段验收时还没有这些世界表，也没有 Durable Object。正式发布前先导出整库：

`npx wrangler d1 export waimai-db --remote --output backup-日期.sql`

这份导出是回滚数据的依据。代码回滚是重新发布上一版 Worker。不要对 `users`、`sessions`、`couple_spaces`、`couple_members`、`couple_invites`、`couple_settings`、`couple_events` 执行 `DROP`。世界目录和情侣存档是新增表，旧页面不读取它们；回退代码后可以留在库里。若必须把库恢复到发布前，用上面的导出恢复，而不是写一份删除脚本。

`20261206_world_interact.sql` 里的纪念树动作比 `20261207_world_life.sql` 少一项。如果在 life 迁移之后再次执行 interact，纪念树会被写回旧目录。执行完必须紧接着再跑 life 迁移。目录更新没有自动反向语句，所以导出备份不能省。

实时房间要带上 `wrangler.toml` 里的 Durable Object 迁移 `v1`，类名 `CoupleRoom`。不要在配置里写入 `LOCAL_AUTH`。

## 权限边界

未登录访问农场、建造、宠物、互动、记录和情侣资料返回 401。未匹配返回 403。`GET /api/profile` 只接受保存，游客得到 405，读当前用户走 `GET /api/auth/me`。管理列表在未登录时返回 401，普通成员返回 403。情侣列表不查询信件、相册和记录正文。

房间内部的 `/life`、`/coop`、`/pet`、`/build`、`/who` 只由 Worker 通过 Durable Object 调用，没有公开路由转发。WebSocket 必须带登录会话，并且成员的 `couple_id` 与房间一致。

## 第 17 阶段架构补充（17.2–17.7）

- **渲染**：`src/render-iso.mjs` 是等距投影的单一原型（TILE_W=96、TILE_H=48、LEVEL_H=24），核心函数内联进 map-engine（注明来源、需同步）。iso 为默认视图，flat 为回退；深度按 depthKey 排序，桥分支撑/桥面/近侧栏杆三层绘制。素材在 `src/assets/`（WebP + manifest.json），index.js 按 pet-atlas 先例在 `/world/assets/<file>` 下发，未知文件 404。角色/猫按 facing+pose 多帧选帧（isoFrameFor）。
- **地形**：`src/terrain-rules.mjs` 为纯函数单一事实来源（parseTerrain/canStep/findTerrainPath/screenToWorldH/deckHeightAt），引擎内联同版，world.js 只做规范化透传。地形存 world_maps.terrain_json（稀疏）；情侣编辑存 couple_builds.terrain_json；有效地形 = effectiveTerrainData(基础 + 编辑 + 已放置桥/台阶)，校验、寻路、渲染共用。
- **建造**：build doc 新增 terrain 稀疏字段与 terrain op；服务端验证含连通性对比语义、BUILDING_SUNK、BRIDGE_SPAN、STAIRS_FLAT（见 build-rules.mjs）。星尘日收入由 build-rules 的 applyDustAward 单一裁决（收获/制作/打卡，北京时间日界）。build.js/farm.js/life.js 对 build2 新列全部 try/catch 降级，旧库行为不变。
- **HUD（17.6）**：world.html 画布全屏；左上家园芯片（statusBar）、右上天气/画质/设置、左右玻璃侧栏、底部动态坞；建造为底部滑动资产栏。backdrop-filter 只用于小面积组件。画质三档（low/mid/full）带粒子与 DPR 上限分级，document.hidden 停绘。
- **移动健壮性（17.7）**：syncPlacements 作废 mover 前把未完成步行目标存入 resumeGoal，ensureMover 重建后按新网格重新寻路续行；loadScene 清除。修复了布局刷新（对方编辑/农场同步）打断行走的缺陷。
- **同步**：位置走房间 state 报文（不变）；建造/农场写库后由业务模块 notify 房间 `/build` 广播 revision，对方 refreshBuild 按 revision 重拉。地形修改同路。快照锚定：未主动移动前按快照恢复场景与坐标（placeSelf 的 selfMoved 守卫）。


## 第 18.1 阶段架构补充（双模板与升级机制）

- **版本化模板**：世界模板按 mapId 版本化并存——yard-1（16×10，存量）与 yard-2（24×16，18.1 新增）在同一套 world_maps/world_objects/互动点目录里共存，语义同源（terrain-rules 的 parseTerrain/canStep/findTerrainPath 是两图共用的唯一通行语义）。情侣当前模板记在 `couple_spaces.home_map`（默认 'yard-1'）。新绑定情侣由 couple.js 在绑定后置 'yard-2'；world.js 的 `homeMapOf`、room.js 的新玩家默认图与出生点、boot 的初始图选择（`?map` > home_map > 默认）与快照锚定（异图室外锚点让位于 home_map，house-1 锚定不变）都按它取图。
- **按图推导，不写死坐标**：build.js 的 packs（关键点/农田/出生点）从目标图自身的物体与农田行推导；build-rules 的连通性关键点按 mapId 取对应 pack。coop 目录支持 `<id>@<mapId>` 变体行，`resolveActions` 优先 home_map 变体并对外呈现规范 id。pet 路线表加 `map_id` 列，按图取路线，宠物时刻带 mapId，引擎只在本图显示。
- **升级机制**：`migrateWorldDoc(doc, fromMap, toMap, ctx)` 是 build-rules.mjs 的纯函数，只产出计划不写库：已放置物在目标图同坐标复判（合法平移、非法退仓并给原因、目录已无此物按退仓处理、他图物品原样透传）；地形编辑逐格复判（与目标模板水面/deck/台阶/斜坡连接/守卫格/阻挡冲突的格放弃并列出 key）；最后对迁移后文档做全图连通性复检，任一关键点失联则整份计划失败。world.js 的 POST /api/world/upgrade 按「存档（couple_world_archive，INSERT OR REPLACE）→ revision 守卫更新 doc → 切 home_map」顺序写入，任一步失败都不留半成品；GET 返回预览（报告只含物品名与原因、地形保留计数与放弃格 key，不含坐标）；回退从存档恢复 doc 与 home_map 并删除存档。revision 乐观锁与 UNTRUSTED 纪律沿用建造既有规则，房间经 /build 广播通知刷新。
- **引擎**：出生槽位按 id 后缀 `-slot-a`/`-slot-b` 识别（不再写死 yard-1 的 vis id）；标签绘制统一走 `nameVisible()` 门控（建造模式/选中/2.3 格内）；地面纹理哈希选变体；focusStart 聚焦镜头只对 yard-2 启用（新图默认体验），yard-1 维持 fit 全图（老情侣零变化）。world.html 家园面板新增 #upgradeBox（预览摘要、确认、回退），既有测试锚点与 id 全部保留。

## 第 20.2C 阶段架构补充（资产版本/LOD/宠物行为）

- **资产版本化解耦**：角色外观由 AssetRegistry 的版本字段
  驱动（V2 为现行、V1 归档），账号、情侣关系、世界存档与
  角色逻辑 ID 完全不感知资产版本；切换/回退只改注册表。
- **LOD 作为渲染层职责**：等级决策是纯函数（距离×画质），
  模型替换不触碰物理与动画状态机状态（快照恢复），业务
  层无感。LOD 文件走同一 `/assets3d/*` 分发与 Worker
  白名单（MODEL_FILES 12 条 = V2 九件 + V1 三件）。
- **站点 CSP 与 GLB 贴图解码耦合**：`connect-src` 必须含
  `blob:`，否则 GLTFLoader 无法解码内嵌贴图（两处 CSP
  已同步修改）；这是资产管线对基础设施的硬依赖，记入
  MODEL-SPEC 20.2C 补充。
- **宠物行为仍是纯本地系统**：gohome/wait 只读场景注入的
  homePoint，不写服务器状态；本地同伴标注不变。
