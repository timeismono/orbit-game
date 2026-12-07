-- 第 18.1 阶段：正式情侣世界重构。新增版本化模板 yard-2（24x16 统一世界：
-- 住宅区/田园区/河畔区/高地花园/猫咪乐园/情侣广场/回忆角/自由建造区，
-- 真地形河流、木桥+石桥 deck、台阶/斜坡、瀑布），新情侣默认进入 yard-2，
-- 已有情侣保留 yard-1 并可通过 /api/world/upgrade 预览确认升级、可回退。
-- couple_spaces 新增 home_map（情侣当前正式世界模板，缺省 yard-1）；
-- couple_world_archive 保存升级前存档快照用于一键回退；
-- world_pet_routes 新增 map_id（猫咪路线按世界分开）。
-- 建造目录全部物品补 yard-2 可放置；新增 yard-2 农田与猫咪路线。
-- 本文件只在本地库执行验证。未经授权不要对生产库执行；生产执行前先备份。
-- 依赖顺序：…… -> 20261207_world_life -> 20261207_world_terrain ->
-- 20261207_world_build2 -> 本文件。ALTER TABLE ADD COLUMN 不能重复执行，
-- 整文件按顺序执行一次即可，其余语句均为 INSERT OR IGNORE / 带条件 UPDATE。
-- 回滚方式：代码回退到不读 home_map 的版本即回到全员 yard-1 行为；
-- 数据层回滚 = 对已升级情侣调用回退接口（或 UPDATE couple_spaces
-- SET home_map='yard-1' 并按 couple_world_archive 恢复 couple_builds）；
-- 新增表/列可保留在库里，旧代码不读。

ALTER TABLE couple_spaces ADD COLUMN home_map TEXT NOT NULL DEFAULT 'yard-1';
ALTER TABLE world_pet_routes ADD COLUMN map_id TEXT NOT NULL DEFAULT 'yard-1';

CREATE TABLE IF NOT EXISTS couple_world_archive (
  couple_id TEXT PRIMARY KEY,
  from_map TEXT NOT NULL,
  placed_json TEXT NOT NULL,
  stock_json TEXT NOT NULL,
  terrain_json TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

INSERT OR IGNORE INTO world_maps (id, name, revision, cols, rows, tile, cells, published, created_at, terrain_json) VALUES (
  'yard-2',
  '星轨庭院',
  1,
  24,
  16,
  48,
  '........................' || char(10) ||
  '........................' || char(10) ||
  '........................' || char(10) ||
  '........................' || char(10) ||
  '........................' || char(10) ||
  '........................' || char(10) ||
  '........................' || char(10) ||
  '........................' || char(10) ||
  '........................' || char(10) ||
  '........................' || char(10) ||
  '........................' || char(10) ||
  '........................' || char(10) ||
  '........................' || char(10) ||
  '........................' || char(10) ||
  '........................' || char(10) ||
  '........................',
  1,
  1765113600000,
  '{"version":1,"default":{"t":"grass","z":0,"top":"grass","face":"soil","pass":"walk","link":"none"},"cells":{"0,0":{"z":1},"0,1":{"z":1},"0,2":{"z":1},"0,3":{"z":1},"1,0":{"z":1},"1,1":{"z":1},"1,2":{"z":1},"1,3":{"z":1},"2,0":{"z":1},"2,1":{"z":1},"2,2":{"z":1},"2,3":{"z":1},"3,0":{"z":1},"3,1":{"z":1},"3,2":{"z":1,"t":"road","top":"stone"},"3,3":{"z":1},"4,0":{"z":1},"4,1":{"z":1},"4,2":{"z":1,"t":"road","top":"stone"},"4,3":{"z":1,"link":"stairs"},"5,0":{"z":1},"5,1":{"z":1},"5,2":{"z":1,"t":"road","top":"stone"},"5,3":{"z":1},"6,0":{"z":1},"6,1":{"z":1},"6,2":{"z":1},"6,3":{"z":1},"7,0":{"z":1},"7,1":{"z":1},"7,2":{"z":1},"7,3":{"z":1},"8,0":{"z":1},"8,1":{"z":1},"8,2":{"z":1},"8,3":{"z":1,"link":"ramp"},"9,0":{"z":1},"9,1":{"z":1},"9,2":{"z":1},"9,3":{"z":1},"10,0":{"z":1},"10,1":{"z":1},"10,2":{"z":1},"10,3":{"z":1},"11,1":{"z":1,"t":"water","pass":"water"},"11,2":{"z":1,"t":"water","pass":"water"},"11,3":{"z":1,"t":"water","pass":"water"},"11,4":{"t":"water","pass":"water"},"11,5":{"t":"water","pass":"water"},"11,6":{"t":"water","pass":"water"},"11,7":{"t":"water","pass":"water","link":"deck"},"11,8":{"t":"water","pass":"water"},"11,9":{"t":"water","pass":"water"},"12,9":{"t":"water","pass":"water"},"11,10":{"t":"water","pass":"water"},"12,10":{"t":"water","pass":"water"},"11,11":{"t":"water","pass":"water"},"12,11":{"t":"water","pass":"water"},"11,12":{"t":"water","pass":"water","link":"deck"},"12,12":{"t":"water","pass":"water","link":"deck"},"11,13":{"t":"water","pass":"water"},"12,13":{"t":"water","pass":"water"},"11,14":{"t":"water","pass":"water","link":"deck"},"12,14":{"t":"water","pass":"water"},"11,15":{"t":"water","pass":"water"},"12,15":{"t":"water","pass":"water"},"4,4":{"link":"stairs"},"8,4":{"link":"ramp"},"1,9":{"t":"road","top":"stone"},"2,9":{"t":"road","top":"stone"},"3,9":{"t":"road","top":"stone"},"4,9":{"t":"road","top":"stone"},"5,9":{"t":"road","top":"stone"},"6,9":{"t":"road","top":"stone"},"7,9":{"t":"road","top":"stone"},"8,9":{"t":"road","top":"stone"},"9,9":{"t":"road","top":"stone"},"10,9":{"t":"road","top":"stone"},"5,10":{"t":"road","top":"stone"},"6,10":{"t":"road","top":"stone"},"7,10":{"t":"road","top":"stone"},"8,10":{"t":"road","top":"stone"},"5,11":{"t":"road","top":"stone"},"6,11":{"t":"road","top":"stone"},"7,11":{"t":"road","top":"stone"},"8,11":{"t":"road","top":"stone"},"9,7":{"t":"road","top":"stone"},"10,7":{"t":"road","top":"stone"},"13,7":{"t":"road","top":"stone"},"14,8":{"t":"road","top":"stone"},"14,9":{"t":"road","top":"stone"},"14,10":{"t":"road","top":"stone"},"14,11":{"t":"road","top":"stone"},"13,12":{"t":"road","top":"stone"},"14,12":{"t":"road","top":"stone"},"2,10":{"t":"road","top":"stone"},"2,11":{"t":"road","top":"stone"},"1,12":{"t":"soil","top":"soil"},"2,12":{"t":"soil","top":"soil"},"3,12":{"t":"soil","top":"soil"},"1,13":{"t":"soil","top":"soil"},"5,13":{"t":"soil","top":"soil"},"10,4":{"t":"sand","top":"sand"},"10,5":{"t":"sand","top":"sand"},"10,6":{"t":"sand","top":"sand"},"10,8":{"t":"sand","top":"sand"},"10,10":{"t":"sand","top":"sand"},"10,13":{"t":"sand","top":"sand"},"10,15":{"t":"sand","top":"sand"},"12,4":{"t":"sand","top":"sand"},"12,5":{"t":"sand","top":"sand"},"13,10":{"t":"sand","top":"sand"},"13,13":{"t":"sand","top":"sand"},"13,14":{"t":"sand","top":"sand"},"13,15":{"t":"sand","top":"sand"}}}'
);

-- yard-2 模板物体：八个区域的建筑、互动点、出生位与边缘景观。
-- art_json 沿用 placeholder 记录（引擎侧 ISO_ASSET_MAP 按 shape/kind 映射
-- 正式素材，与 yard-1 同制式）。互动 spot 均为可达格，由
-- test/yard2-template.mjs 以服务端同源规则自检。
INSERT OR IGNORE INTO world_map_objects (id, map_id, layer, kind, name, x, y, w, h, z, blocks, interact_json, art_json) VALUES
  -- 双人住宅区
  ('y2-vis-house', 'yard-2', 'building', 'house', '共同住宅', 0, 6, 4, 3, 4, 0, '', '{"source":"placeholder","label":"临时","shape":"house","fill":"#f4e3d0","ink":"#7d5b45","roof":"#c9897a"}'),
  ('y2-col-house', 'yard-2', 'collision', 'block', '共同住宅', 0, 6, 4, 3, 0, 1, '', '{}'),
  ('y2-int-house', 'yard-2', 'interaction', 'place', '共同住宅', 0, 6, 4, 3, 0, 0, '{"type":"house","distance":0.8,"hint":1.8,"spot":{"x":1,"y":9},"facing":"n","actions":["enter"],"permission":"any","visual":"y2-vis-house","state":{"scene":"house-1","spawn":{"x":3,"y":4}}}', '{}'),
  ('y2-light-house', 'yard-2', 'light', 'glow', '窗光', 2, 7, 2, 1, 1, 0, '', '{"source":"placeholder","label":"临时","shape":"glow","fill":"rgba(255,214,150,0.45)"}'),
  ('y2-vis-mail', 'yard-2', 'furniture', 'mailbox', '邮箱', 5, 8, 1, 1, 5, 0, '', '{"source":"placeholder","label":"临时","shape":"mailbox","fill":"#d98b8b","ink":"#6d5a49"}'),
  ('y2-int-mail', 'yard-2', 'interaction', 'mailbox', '邮箱', 5, 8, 1, 1, 0, 0, '{"type":"mailbox","distance":0.8,"hint":1.6,"spot":{"x":5,"y":9},"facing":"n","actions":["receive","send"],"permission":"any","visual":"y2-vis-mail","state":{}}', '{}'),
  ('y2-vis-lamp', 'yard-2', 'furniture', 'lamp', '路灯', 7, 8, 1, 1, 5, 0, '', '{"source":"placeholder","label":"临时","shape":"lamp","fill":"#f6d98a","ink":"#6d5a49","on":false}'),
  ('y2-int-lamp', 'yard-2', 'interaction', 'lamp', '路灯', 7, 8, 1, 1, 0, 0, '{"type":"lamp","distance":0.8,"hint":1.6,"spot":{"x":7,"y":9},"facing":"n","actions":["lamp"],"permission":"any","visual":"y2-vis-lamp","light":"y2-light-lamp","state":{"on":false}}', '{}'),
  ('y2-light-lamp', 'yard-2', 'light', 'glow', '路灯', 7, 8, 1, 1, 1, 0, '', '{"source":"placeholder","label":"临时","shape":"glow","fill":"rgba(255,214,150,0.55)","on":false}'),
  -- 田园区（农田 + 工具棚 + 温室预留草坪在 (6..9,12..13) 空地）
  ('y2-vis-farm', 'yard-2', 'plant', 'farm', '田园农田', 1, 12, 4, 2, 2, 0, '', '{"source":"placeholder","label":"临时","shape":"soil","fill":"#c9a27a","ink":"#7a5b3a"}'),
  ('y2-int-farm', 'yard-2', 'interaction', 'place', '田园农田', 1, 12, 4, 2, 0, 0, '{"type":"farm","distance":0.8,"hint":1.8,"spot":{"x":2,"y":11},"facing":"s","actions":["soil","plant"],"permission":"any","visual":"y2-vis-farm","state":{"plots":[{"id":"yard2-plot1","name":"第一块","soil":"松过的土","crop":null}]}}', '{}'),
  ('y2-vis-workshop', 'yard-2', 'building', 'workshop', '工具棚', 7, 5, 4, 2, 4, 0, '', '{"source":"placeholder","label":"临时","shape":"workshop","fill":"#e7d3b4","ink":"#6d5a49"}'),
  ('y2-col-workshop', 'yard-2', 'collision', 'block', '工具棚', 7, 5, 4, 2, 0, 1, '', '{}'),
  ('y2-int-workshop', 'yard-2', 'interaction', 'place', '工具棚', 7, 5, 4, 2, 0, 0, '{"type":"workshop","distance":0.8,"hint":1.8,"spot":{"x":8,"y":7},"facing":"n","actions":["build","craft"],"permission":"any","visual":"y2-vis-workshop","state":{}}', '{}'),
  ('y2-vis-planter-farm', 'yard-2', 'plant', 'planter', '花坛', 6, 12, 2, 1, 2, 0, '', '{"source":"placeholder","label":"临时","shape":"planter","fill":"#d7e4c4","ink":"#c9897a"}'),
  -- 高地花园（台地 z=1）
  ('y2-vis-tree', 'yard-2', 'plant', 'tree', '纪念树', 7, 1, 1, 2, 6, 0, '', '{"source":"placeholder","label":"临时","shape":"tree","fill":"#7f9a68","ink":"#5d734c"}'),
  ('y2-col-tree', 'yard-2', 'collision', 'block', '纪念树', 7, 2, 1, 1, 0, 1, '', '{}'),
  ('y2-int-tree', 'yard-2', 'interaction', 'place', '纪念树', 7, 1, 1, 2, 0, 0, '{"type":"tree","distance":0.8,"hint":1.8,"spot":{"x":6,"y":2},"facing":"e","actions":["memorial","checkin"],"permission":"any","visual":"y2-vis-tree","state":{}}', '{}'),
  ('y2-vis-planter-hill', 'yard-2', 'plant', 'planter', '高地花坛', 2, 1, 2, 1, 2, 0, '', '{"source":"placeholder","label":"临时","shape":"planter","fill":"#d7e4c4","ink":"#c9897a"}'),
  ('y2-vis-flower-hill', 'yard-2', 'plant', 'flower', '花丛', 9, 2, 2, 1, 2, 0, '', '{"source":"placeholder","label":"临时","shape":"flower","fill":"#e7b7c4","ink":"#6d8a55"}'),
  ('y2-vis-tree-hill', 'yard-2', 'plant', 'tree', '高地松树', 1, 0, 1, 2, 6, 0, '', '{"source":"placeholder","label":"临时","shape":"tree","fill":"#7f9a68","ink":"#5d734c"}'),
  ('y2-col-tree-hill', 'yard-2', 'collision', 'block', '高地松树', 1, 1, 1, 1, 0, 1, '', '{}'),
  -- 河畔区（瀑布、木桥、石桥、钓鱼平台；桥面通行由地形 deck 格提供）
  ('y2-vis-waterfall', 'yard-2', 'water', 'waterfall', '瀑布', 11, 3, 1, 2, 2, 0, '', '{"source":"placeholder","label":"临时","shape":"waterfall","fill":"#b7d6e6","ink":"#6d98b0"}'),
  ('y2-bridge-wood', 'yard-2', 'furniture', 'bridge', '木桥', 10, 7, 3, 1, 3, 0, '', '{"source":"placeholder","label":"临时","shape":"bridge","fill":"#c4a484","ink":"#7d5b45"}'),
  ('y2-bridge-stone', 'yard-2', 'furniture', 'bridge', '石桥', 10, 12, 4, 1, 3, 0, '', '{"source":"placeholder","label":"临时","shape":"bridge-stone","fill":"#cfc8bd","ink":"#7a7268"}'),
  ('y2-vis-jetty', 'yard-2', 'furniture', 'bridge', '钓鱼平台', 10, 14, 2, 1, 3, 0, '', '{"source":"placeholder","label":"临时","shape":"bridge","fill":"#c4a484","ink":"#7d5b45"}'),
  ('y2-int-fishing', 'yard-2', 'interaction', 'place', '钓鱼平台', 10, 14, 2, 1, 0, 0, '{"action":"inspect"}', '{}'),
  -- 情侣广场
  ('y2-vis-bench', 'yard-2', 'furniture', 'bench', '长椅', 6, 10, 2, 1, 3, 0, '', '{"source":"placeholder","label":"临时","shape":"bench","fill":"#d7b089","ink":"#8a6248"}'),
  ('y2-int-bench', 'yard-2', 'interaction', 'place', '长椅', 6, 10, 2, 1, 0, 0, '{"type":"bench","distance":0.8,"hint":1.6,"spot":{"x":6,"y":10},"facing":"s","actions":["sit","stand"],"permission":"any","visual":"y2-vis-bench","capacity":1,"state":{"occupiedBy":null}}', '{}'),
  ('y2-vis-lamp-plaza', 'yard-2', 'furniture', 'lamp', '广场灯', 8, 11, 1, 1, 5, 0, '', '{"source":"placeholder","label":"临时","shape":"lamp","fill":"#f6d98a","ink":"#6d5a49","on":false}'),
  ('y2-light-plaza', 'yard-2', 'light', 'glow', '广场灯', 8, 11, 1, 1, 1, 0, '', '{"source":"placeholder","label":"临时","shape":"glow","fill":"rgba(255,236,196,0.4)"}'),
  -- 猫咪乐园
  ('y2-vis-catyard', 'yard-2', 'furniture', 'catyard', '猫咪乐园', 18, 11, 3, 2, 3, 0, '', '{"source":"placeholder","label":"临时","shape":"catyard","fill":"#f0d9c4","ink":"#b08960"}'),
  ('y2-int-cat', 'yard-2', 'interaction', 'place', '猫咪乐园', 18, 11, 3, 2, 0, 0, '{"type":"cat","distance":0.8,"hint":1.8,"spot":{"x":19,"y":13},"facing":"n","actions":["pet"],"permission":"any","visual":"y2-vis-catyard","state":{}}', '{}'),
  ('y2-vis-cat', 'yard-2', 'furniture', 'cat', '猫咪', 19, 12, 1, 1, 6, 0, '', '{"source":"placeholder","label":"临时","shape":"cat","fill":"#f3eee6","ink":"#8d7460"}'),
  ('y2-vis-cattree', 'yard-2', 'building', 'cathouse', '猫爬架', 21, 11, 1, 1, 3, 0, '', '{"source":"placeholder","label":"临时","shape":"cathouse","fill":"#f4e3d0","ink":"#c9897a"}'),
  ('y2-col-cattree', 'yard-2', 'collision', 'block', '猫爬架', 21, 11, 1, 1, 0, 1, '', '{}'),
  -- 回忆角
  ('y2-vis-wall', 'yard-2', 'furniture', 'wall', '回忆墙', 19, 1, 2, 1, 4, 0, '', '{"source":"placeholder","label":"临时","shape":"wall","fill":"#f4efe6","ink":"#8d7460"}'),
  ('y2-int-wall', 'yard-2', 'interaction', 'place', '回忆墙', 19, 1, 2, 1, 0, 0, '{"type":"wall","distance":0.8,"hint":1.6,"spot":{"x":19,"y":2},"facing":"n","actions":["photos"],"permission":"any","visual":"y2-vis-wall","state":{}}', '{}'),
  ('y2-vis-bench2', 'yard-2', 'furniture', 'bench', '长椅', 21, 2, 2, 1, 3, 0, '', '{"source":"placeholder","label":"临时","shape":"bench","fill":"#d7b089","ink":"#8a6248"}'),
  ('y2-int-bench2', 'yard-2', 'interaction', 'place', '长椅', 21, 2, 2, 1, 0, 0, '{"type":"bench","distance":0.8,"hint":1.6,"spot":{"x":21,"y":2},"facing":"s","actions":["sit","stand"],"permission":"any","visual":"y2-vis-bench2","capacity":1,"state":{"occupiedBy":null}}', '{}'),
  ('y2-vis-tree-mem', 'yard-2', 'plant', 'tree', '记忆树', 17, 1, 1, 2, 6, 0, '', '{"source":"placeholder","label":"临时","shape":"tree","fill":"#7f9a68","ink":"#5d734c"}'),
  ('y2-col-tree-mem', 'yard-2', 'collision', 'block', '记忆树', 17, 2, 1, 1, 0, 1, '', '{}'),
  -- 出生位（门前主街）
  ('y2-slot-a', 'yard-2', 'character', 'person', '空位', 2, 9, 1, 1, 8, 0, '', '{"source":"placeholder","label":"临时","shape":"person","fill":"#f4e3d0","ink":"#7d5b45"}'),
  ('y2-slot-b', 'yard-2', 'character', 'person', '空位', 3, 9, 1, 1, 8, 0, '', '{"source":"placeholder","label":"临时","shape":"person","fill":"#d7e4f2","ink":"#7d5b45"}'),
  -- 边缘景观：成排树木与岩石围合（树干格带碰撞，地图边缘不可通行）
  ('y2-tree-n1', 'yard-2', 'plant', 'tree', '界树', 13, 0, 1, 2, 6, 0, '', '{"source":"placeholder","label":"临时","shape":"tree","fill":"#7f9a68","ink":"#5d734c"}'),
  ('y2-col-n1', 'yard-2', 'collision', 'block', '界树', 13, 1, 1, 1, 0, 1, '', '{}'),
  ('y2-tree-n2', 'yard-2', 'plant', 'tree', '界树', 16, 0, 1, 2, 6, 0, '', '{"source":"placeholder","label":"临时","shape":"tree","fill":"#7f9a68","ink":"#5d734c"}'),
  ('y2-col-n2', 'yard-2', 'collision', 'block', '界树', 16, 1, 1, 1, 0, 1, '', '{}'),
  ('y2-tree-n3', 'yard-2', 'plant', 'tree', '界树', 20, 0, 1, 2, 6, 0, '', '{"source":"placeholder","label":"临时","shape":"tree","fill":"#7f9a68","ink":"#5d734c"}'),
  ('y2-col-n3', 'yard-2', 'collision', 'block', '界树', 20, 1, 1, 1, 0, 1, '', '{}'),
  ('y2-tree-n4', 'yard-2', 'plant', 'tree', '界树', 23, 0, 1, 2, 6, 0, '', '{"source":"placeholder","label":"临时","shape":"tree","fill":"#7f9a68","ink":"#5d734c"}'),
  ('y2-col-n4', 'yard-2', 'collision', 'block', '界树', 23, 1, 1, 1, 0, 1, '', '{}'),
  ('y2-tree-w1', 'yard-2', 'plant', 'tree', '界树', 0, 5, 1, 2, 6, 0, '', '{"source":"placeholder","label":"临时","shape":"tree","fill":"#7f9a68","ink":"#5d734c"}'),
  ('y2-tree-w2', 'yard-2', 'plant', 'tree', '界树', 0, 10, 1, 2, 6, 0, '', '{"source":"placeholder","label":"临时","shape":"tree","fill":"#7f9a68","ink":"#5d734c"}'),
  ('y2-col-w2', 'yard-2', 'collision', 'block', '界树', 0, 11, 1, 1, 0, 1, '', '{}'),
  ('y2-tree-w3', 'yard-2', 'plant', 'tree', '界树', 0, 14, 1, 2, 6, 0, '', '{"source":"placeholder","label":"临时","shape":"tree","fill":"#7f9a68","ink":"#5d734c"}'),
  ('y2-col-w3', 'yard-2', 'collision', 'block', '界树', 0, 15, 1, 1, 0, 1, '', '{}'),
  ('y2-tree-e1', 'yard-2', 'plant', 'tree', '界树', 23, 5, 1, 2, 6, 0, '', '{"source":"placeholder","label":"临时","shape":"tree","fill":"#7f9a68","ink":"#5d734c"}'),
  ('y2-col-e1', 'yard-2', 'collision', 'block', '界树', 23, 6, 1, 1, 0, 1, '', '{}'),
  ('y2-tree-e2', 'yard-2', 'plant', 'tree', '界树', 23, 9, 1, 2, 6, 0, '', '{"source":"placeholder","label":"临时","shape":"tree","fill":"#7f9a68","ink":"#5d734c"}'),
  ('y2-col-e2', 'yard-2', 'collision', 'block', '界树', 23, 10, 1, 1, 0, 1, '', '{}'),
  ('y2-tree-e3', 'yard-2', 'plant', 'tree', '界树', 23, 14, 1, 2, 6, 0, '', '{"source":"placeholder","label":"临时","shape":"tree","fill":"#7f9a68","ink":"#5d734c"}'),
  ('y2-col-e3', 'yard-2', 'collision', 'block', '界树', 23, 15, 1, 1, 0, 1, '', '{}'),
  ('y2-tree-s1', 'yard-2', 'plant', 'tree', '界树', 2, 14, 1, 2, 6, 0, '', '{"source":"placeholder","label":"临时","shape":"tree","fill":"#7f9a68","ink":"#5d734c"}'),
  ('y2-col-s1', 'yard-2', 'collision', 'block', '界树', 2, 15, 1, 1, 0, 1, '', '{}'),
  ('y2-tree-s2', 'yard-2', 'plant', 'tree', '界树', 7, 14, 1, 2, 6, 0, '', '{"source":"placeholder","label":"临时","shape":"tree","fill":"#7f9a68","ink":"#5d734c"}'),
  ('y2-col-s2', 'yard-2', 'collision', 'block', '界树', 7, 15, 1, 1, 0, 1, '', '{}'),
  ('y2-tree-s3', 'yard-2', 'plant', 'tree', '界树', 17, 14, 1, 2, 6, 0, '', '{"source":"placeholder","label":"临时","shape":"tree","fill":"#7f9a68","ink":"#5d734c"}'),
  ('y2-col-s3', 'yard-2', 'collision', 'block', '界树', 17, 15, 1, 1, 0, 1, '', '{}'),
  ('y2-tree-s4', 'yard-2', 'plant', 'tree', '界树', 21, 14, 1, 2, 6, 0, '', '{"source":"placeholder","label":"临时","shape":"tree","fill":"#7f9a68","ink":"#5d734c"}'),
  ('y2-col-s4', 'yard-2', 'collision', 'block', '界树', 21, 15, 1, 1, 0, 1, '', '{}'),
  ('y2-rock-1', 'yard-2', 'furniture', 'rock', '岩石', 0, 4, 1, 1, 3, 0, '', '{"source":"placeholder","label":"临时","shape":"cliff","fill":"#b8ab98","ink":"#7a6a58"}'),
  ('y2-col-rock-1', 'yard-2', 'collision', 'block', '岩石', 0, 4, 1, 1, 0, 1, '', '{}'),
  ('y2-rock-2', 'yard-2', 'furniture', 'rock', '岩石', 12, 0, 1, 1, 3, 0, '', '{"source":"placeholder","label":"临时","shape":"cliff","fill":"#b8ab98","ink":"#7a6a58"}'),
  ('y2-col-rock-2', 'yard-2', 'collision', 'block', '岩石', 12, 0, 1, 1, 0, 1, '', '{}');

-- yard-2 农田（与 yard-1 同结构：两块已开垦、两块待开垦、一块果树位）。
INSERT OR IGNORE INTO world_farm_plots (id, name, map_id, x, y, kind, cost_json, default_tilled, sort_order) VALUES
  ('yard2-plot1', '第一块菜地', 'yard-2', 1, 12, 'soil', '{}', 1, 60),
  ('yard2-plot2', '第二块菜地', 'yard-2', 2, 12, 'soil', '{}', 1, 70),
  ('yard2-plot3', '第三块菜地', 'yard-2', 3, 12, 'soil', '{"wood":1}', 0, 80),
  ('yard2-plot4', '第四块菜地', 'yard-2', 1, 13, 'soil', '{"wood":1}', 0, 90),
  ('yard2-plottree', '果树位', 'yard-2', 5, 13, 'tree', '{"wood":1,"stone":1}', 0, 100);

-- yard-2 猫咪路线（home = 路线首点 (19,13) 猫咪乐园南侧）。
INSERT OR IGNORE INTO world_pet_routes (id, x0, y0, x1, y1, facing, sort_order, map_id) VALUES
  ('y2-pet-a', 19, 13, 16, 12, 'w', 10, 'yard-2'),
  ('y2-pet-b', 16, 12, 16, 10, 'n', 20, 'yard-2'),
  ('y2-pet-c', 16, 10, 19, 10, 'e', 30, 'yard-2'),
  ('y2-pet-d', 19, 10, 19, 13, 's', 40, 'yard-2');

-- 建造目录：原 yard-1 可放置的物品在 yard-2 同样可放置（住宅升级与
-- 桥/台阶/温室/亭子/猫咪小屋等目录项一致），house-1 专属物品不受影响。
UPDATE world_build_items
SET map_ids = map_ids || ',yard-2'
WHERE map_ids LIKE '%yard-1%' AND map_ids NOT LIKE '%yard-2%';

-- 双人活动点位（yard-2 变体）：基础行绑 yard-1 坐标，yard-2 情侣由
-- coop.js 的 resolveActions 按 home_map 选用 "<id>@yard-2" 变体行，
-- 对外仍以基础 id 呈现。点位取 yard-2 等价地点：长椅=情侣广场长椅、
-- 日落=高地花园西侧、野餐=广场空地、种树=纪念树两侧、钓鱼=钓鱼平台
-- 两岸（玩法仍为未开放的 later，如实保留）、烹饪=工坊门前。
INSERT OR IGNORE INTO world_coop_actions
  (id, name, kind, pose, needs_confirm, duration_ms, invite_ms, map_id, x0, y0, x1, y1, face0, face1, memory_text, summary, sort_order)
VALUES
  ('sit@yard-2', '共同坐下', 'pair', 'sit', 1, 0, 45000, 'yard-2', 6, 10, 7, 10, 's', 's', '一起在长椅上坐下', '两人分坐长椅的两格。', 50),
  ('sunset@yard-2', '共同看日落', 'pair', 'idle', 1, 12000, 45000, 'yard-2', 1, 2, 2, 2, 'w', 'w', '一起看了一会儿西边的天', '走到高地花园西边，朝同一边站着。', 80),
  ('picnic@yard-2', '双人野餐', 'pair', 'sit', 1, 12000, 45000, 'yard-2', 5, 11, 6, 11, 's', 's', '在院子里坐下来野餐', '在广场上相邻坐下。', 90),
  ('tree@yard-2', '共同种树', 'pair', 'use', 1, 12000, 45000, 'yard-2', 6, 2, 8, 2, 'e', 'w', '一起在树下站了一会儿', '两人分站纪念树两侧。确认并结束后，写入同一本回忆。', 100),
  ('fish@yard-2', '共同钓鱼', 'later', 'idle', 1, 0, 45000, 'yard-2', 10, 14, 13, 14, 'e', 'e', '', '接口已经留好。完整过程还没有开放，邀请不会被记成已经完成。', 110),
  ('cook@yard-2', '共同烹饪', 'later', 'use', 1, 0, 45000, 'yard-2', 8, 7, 9, 7, 'n', 'n', '', '接口已经留好。完整过程还没有开放，邀请不会被记成已经完成。', 120);
