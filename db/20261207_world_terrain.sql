-- 第 17.4 阶段：多层立体地形数据。只新增一列与新数据，不删除、不改写任何
-- 已有账号、情侣存档与 yard-1/house-1 的对象坐标。
-- 本文件只在本地库执行验证。未经授权不要对生产库执行。
-- 注意：ALTER TABLE ADD COLUMN 不能重复执行；整文件按顺序执行一次即可，
-- 其余语句均为 INSERT OR IGNORE / 带条件的 UPDATE，可安全补缺口。

ALTER TABLE world_maps ADD COLUMN terrain_json TEXT NOT NULL DEFAULT '';

-- yard-1：写入与现状等价的全平地地形（version 1、default grass z0 walk），
-- 已有非空 terrain_json 时不覆盖。
UPDATE world_maps
SET terrain_json = '{"version":1,"default":{"t":"grass","z":0,"top":"grass","face":"soil","pass":"walk","link":"none"},"cells":{}}'
WHERE id = 'yard-1' AND terrain_json = '';

-- 示范地图 demo-1（18x12）：北侧高地（z=1）+ 住宅、悬崖立面、台阶与斜坡
-- 连接低地、河流自高地瀑布落下、木桥跨河、低地花园、双人活动庭院、
-- 种植区与猫咪休息区。地形规则见 src/terrain-rules.mjs。
INSERT OR IGNORE INTO world_maps (id, name, revision, cols, rows, tile, cells, published, created_at, terrain_json) VALUES (
  'demo-1',
  '立体庭院示范',
  1,
  18,
  12,
  48,
  '..................' || char(10) ||
  '..................' || char(10) ||
  '..................' || char(10) ||
  '..................' || char(10) ||
  '..................' || char(10) ||
  '..................' || char(10) ||
  '..................' || char(10) ||
  '..................' || char(10) ||
  '..................' || char(10) ||
  '..................' || char(10) ||
  '..................' || char(10) ||
  '..................',
  1,
  1765113600000,
  '{"version":1,"default":{"t":"grass","z":0,"top":"grass","face":"soil","pass":"walk","link":"none"},"cells":{"0,0":{"z":1},"1,0":{"z":1},"2,0":{"z":1},"3,0":{"z":1},"4,0":{"z":1},"5,0":{"z":1},"6,0":{"z":1},"7,0":{"z":1},"8,0":{"z":1},"9,0":{"z":1},"10,0":{"z":1},"11,0":{"z":1},"12,0":{"z":1},"13,0":{"z":1},"14,0":{"z":1},"15,0":{"z":1},"16,0":{"z":1},"17,0":{"z":1},"0,1":{"z":1},"1,1":{"z":1},"2,1":{"z":1},"3,1":{"z":1},"4,1":{"z":1},"5,1":{"z":1},"6,1":{"z":1},"7,1":{"z":1},"8,1":{"z":1},"9,1":{"z":1},"10,1":{"z":1},"11,1":{"z":1},"12,1":{"z":1},"13,1":{"z":1},"14,1":{"z":1},"15,1":{"z":1},"16,1":{"z":1},"17,1":{"z":1},"0,2":{"z":1},"1,2":{"z":1},"2,2":{"z":1},"3,2":{"z":1},"4,2":{"z":1},"5,2":{"z":1},"6,2":{"z":1},"7,2":{"z":1},"8,2":{"z":1},"9,2":{"z":1},"10,2":{"z":1},"11,2":{"z":1},"12,2":{"z":1},"13,2":{"z":1},"14,2":{"z":1},"15,2":{"z":1},"16,2":{"z":1},"17,2":{"z":1},"0,3":{"z":1},"1,3":{"z":1},"2,3":{"z":1},"3,3":{"z":1},"4,3":{"z":1,"link":"stairs"},"5,3":{"z":1},"6,3":{"z":1},"7,3":{"z":1},"8,3":{"z":1},"9,3":{"z":1,"t":"water","pass":"water"},"10,3":{"z":1},"11,3":{"z":1},"12,3":{"z":1},"13,3":{"z":1,"link":"ramp"},"14,3":{"z":1},"15,3":{"z":1},"16,3":{"z":1},"17,3":{"z":1},"9,4":{"t":"water","pass":"water"},"9,5":{"t":"water","pass":"water"},"9,6":{"t":"water","pass":"water"},"9,7":{"t":"water","pass":"water","link":"deck"},"9,8":{"t":"water","pass":"water"},"9,9":{"t":"water","pass":"water"},"9,10":{"t":"water","pass":"water"},"9,11":{"t":"water","pass":"water"},"8,7":{"link":"deck"},"10,7":{"link":"deck"},"4,4":{"link":"stairs"},"13,4":{"link":"ramp"},"3,5":{"t":"road","top":"stone"},"3,6":{"t":"road","top":"stone"},"4,5":{"t":"road","top":"stone"},"4,6":{"t":"road","top":"stone"},"5,5":{"t":"road","top":"stone"},"5,6":{"t":"road","top":"stone"},"6,5":{"t":"road","top":"stone"},"6,6":{"t":"road","top":"stone"},"7,5":{"t":"road","top":"stone"},"7,6":{"t":"road","top":"stone"},"6,7":{"t":"road","top":"stone"},"7,7":{"t":"road","top":"stone"},"11,7":{"t":"road","top":"stone"},"12,8":{"t":"soil","top":"soil"},"12,9":{"t":"soil","top":"soil"},"13,8":{"t":"soil","top":"soil"},"13,9":{"t":"soil","top":"soil"},"14,8":{"t":"soil","top":"soil"},"14,9":{"t":"soil","top":"soil"},"15,8":{"t":"soil","top":"soil"},"15,9":{"t":"soil","top":"soil"}}}'
);

INSERT OR IGNORE INTO world_map_objects (id, map_id, layer, kind, name, x, y, w, h, z, blocks, interact_json, art_json) VALUES
  ('demo-house', 'demo-1', 'building', 'house', '高地住宅', 1, 0, 4, 3, 4, 0, '', '{"source":"placeholder","label":"临时","shape":"house","fill":"#f4e3d0","ink":"#7d5b45","roof":"#c9897a"}'),
  ('demo-col-house', 'demo-1', 'collision', 'block', '高地住宅', 1, 0, 4, 3, 0, 1, '', '{}'),
  ('demo-tree-house', 'demo-1', 'plant', 'tree', '高地松树', 6, 1, 1, 2, 6, 0, '', '{"source":"placeholder","label":"临时","shape":"tree","fill":"#7f9a68","ink":"#5d734c"}'),
  ('demo-col-tree-house', 'demo-1', 'collision', 'block', '高地松树', 6, 2, 1, 1, 0, 1, '', '{}'),
  ('demo-waterfall', 'demo-1', 'water', 'waterfall', '瀑布', 9, 3, 1, 2, 2, 0, '', '{"source":"placeholder","label":"临时","shape":"waterfall","fill":"#b7d6e6","ink":"#6d98b0"}'),
  ('demo-bridge-wood', 'demo-1', 'furniture', 'bridge', '木桥', 8, 7, 3, 1, 3, 0, '', '{"source":"placeholder","label":"临时","shape":"bridge","fill":"#c4a484","ink":"#7d5b45"}'),
  ('demo-stairs', 'demo-1', 'furniture', 'stairs', '木台阶', 4, 3, 1, 2, 3, 0, '', '{"source":"placeholder","label":"临时","shape":"stairs","fill":"#c4a484","ink":"#7d5b45"}'),
  ('demo-slope', 'demo-1', 'furniture', 'slope', '草坡', 13, 3, 1, 2, 3, 0, '', '{"source":"placeholder","label":"临时","shape":"slope","fill":"#a8bf8a","ink":"#7a8a5f"}'),
  ('demo-garden-bed', 'demo-1', 'plant', 'planter', '低地花坛', 1, 7, 2, 1, 2, 0, '', '{"source":"placeholder","label":"临时","shape":"planter","fill":"#d7e4c4","ink":"#c9897a"}'),
  ('demo-garden-bed2', 'demo-1', 'plant', 'flower', '花丛', 1, 9, 2, 1, 2, 0, '', '{"source":"placeholder","label":"临时","shape":"flower","fill":"#e7b7c4","ink":"#6d8a55"}'),
  ('demo-bench', 'demo-1', 'furniture', 'bench', '长椅', 3, 8, 2, 1, 3, 0, '', '{"source":"placeholder","label":"临时","shape":"bench","fill":"#d7b089","ink":"#8a6248"}'),
  ('demo-tree-garden', 'demo-1', 'plant', 'tree', '花园果树', 5, 8, 1, 2, 6, 0, '', '{"source":"placeholder","label":"临时","shape":"tree","fill":"#7f9a68","ink":"#5d734c"}'),
  ('demo-col-tree-garden', 'demo-1', 'collision', 'block', '花园果树', 5, 9, 1, 1, 0, 1, '', '{}'),
  ('demo-lamp', 'demo-1', 'furniture', 'lamp', '庭院灯', 2, 6, 1, 1, 5, 0, '', '{"source":"placeholder","label":"临时","shape":"lamp","fill":"#f6d98a","ink":"#6d5a49"}'),
  ('demo-farm', 'demo-1', 'plant', 'farm', '种植区', 12, 8, 4, 2, 2, 0, '', '{"source":"placeholder","label":"临时","shape":"soil","fill":"#c9a27a","ink":"#7a5b3a"}'),
  ('demo-tree-cat', 'demo-1', 'plant', 'tree', '猫咪树荫', 15, 4, 1, 2, 6, 0, '', '{"source":"placeholder","label":"临时","shape":"tree","fill":"#7f9a68","ink":"#5d734c"}'),
  ('demo-col-tree-cat', 'demo-1', 'collision', 'block', '猫咪树荫', 15, 5, 1, 1, 0, 1, '', '{}'),
  ('demo-catnest', 'demo-1', 'furniture', 'nest', '猫窝', 16, 5, 1, 1, 3, 0, '', '{"source":"placeholder","label":"临时","shape":"nest","fill":"#f6d98a","ink":"#8d6248"}');
