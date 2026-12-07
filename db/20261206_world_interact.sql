-- 交互对象和室内场景。只更新或新增，不删除账号、情侣或已有地图。
-- 本文件只在本地库执行。未经授权不要对生产库执行。
-- 若在 20261207_world_life.sql 之后再次执行本文件，纪念树动作会被写回旧目录。必须紧接着再执行 life 迁移。

UPDATE world_map_objects SET interact_json = '{"type":"house","distance":0.8,"hint":1.8,"spot":{"x":2,"y":4},"facing":"n","actions":["enter"],"permission":"any","visual":"vis-house","state":{"scene":"house-1","spawn":{"x":3,"y":4}}}' WHERE id = 'int-house';
UPDATE world_map_objects SET interact_json = '{"type":"workshop","distance":0.8,"hint":1.8,"spot":{"x":12,"y":3},"facing":"n","actions":["build"],"permission":"any","visual":"vis-workshop","state":{}}' WHERE id = 'int-workshop';
UPDATE world_map_objects SET interact_json = '{"type":"bench","distance":0.8,"hint":1.6,"spot":{"x":8,"y":8},"facing":"s","actions":["sit","stand"],"permission":"any","visual":"vis-bench","capacity":1,"state":{"occupiedBy":null}}' WHERE id = 'int-bench';
UPDATE world_map_objects SET interact_json = '{"type":"mailbox","distance":0.8,"hint":1.6,"spot":{"x":5,"y":4},"facing":"n","actions":["receive","send"],"permission":"any","visual":"vis-mail","state":{}}' WHERE id = 'int-mail';
UPDATE world_map_objects SET interact_json = '{"type":"tree","distance":0.8,"hint":1.8,"spot":{"x":5,"y":7},"facing":"e","actions":["memorial","checkin"],"permission":"any","visual":"vis-tree","state":{}}' WHERE id = 'int-tree';
UPDATE world_map_objects SET interact_json = '{"type":"farm","distance":0.8,"hint":1.8,"spot":{"x":2,"y":5},"facing":"s","actions":["soil","plant"],"permission":"any","visual":"vis-farm","state":{"plots":[{"id":"plot-1","name":"第一块","soil":"松过的土","crop":null}]}}' WHERE id = 'int-farm';
UPDATE world_map_objects SET interact_json = '{"type":"cat","distance":0.8,"hint":1.8,"spot":{"x":13,"y":8},"facing":"n","actions":["pet"],"permission":"any","visual":"vis-cat","state":{}}' WHERE id = 'int-cat';

INSERT OR IGNORE INTO world_map_objects (id, map_id, layer, kind, name, x, y, w, h, z, blocks, interact_json, art_json) VALUES
  ('vis-lamp', 'yard-1', 'furniture', 'lamp', '路灯', 10, 3, 1, 1, 5, 0, '', '{"source":"placeholder","label":"临时","shape":"lamp","fill":"#f6d98a","ink":"#6d5a49","on":false}'),
  ('int-lamp', 'yard-1', 'interaction', 'lamp', '路灯', 10, 3, 1, 1, 0, 0, '{"type":"lamp","distance":0.8,"hint":1.6,"spot":{"x":10,"y":4},"facing":"n","actions":["lamp"],"permission":"any","visual":"vis-lamp","light":"light-lamp","state":{"on":false}}', '{}'),
  ('light-lamp', 'yard-1', 'light', 'glow', '路灯', 10, 3, 1, 1, 1, 0, '', '{"source":"placeholder","label":"临时","shape":"glow","fill":"rgba(255,214,150,0.55)","on":false}'),
  ('vis-wall', 'yard-1', 'furniture', 'wall', '回忆墙', 7, 3, 2, 1, 4, 0, '', '{"source":"placeholder","label":"临时","shape":"wall","fill":"#f4efe6","ink":"#8d7460"}'),
  ('int-wall', 'yard-1', 'interaction', 'wall', '回忆墙', 7, 3, 2, 1, 0, 0, '{"type":"wall","distance":0.8,"hint":1.6,"spot":{"x":7,"y":4},"facing":"n","actions":["photos"],"permission":"any","visual":"vis-wall","state":{}}', '{}'),
  ('vis-cat', 'yard-1', 'furniture', 'cat', '猫咪', 13, 6, 1, 1, 6, 0, '', '{"source":"placeholder","label":"临时","shape":"cat","fill":"#f3eee6","ink":"#8d7460"}');

INSERT OR IGNORE INTO world_maps (id, name, revision, cols, rows, tile, cells, published, created_at) VALUES (
  'house-1',
  '共同住宅',
  1,
  8,
  6,
  48,
  ',,,,,,,,' || char(10) ||
  ',,,,,,,,' || char(10) ||
  ',,,,,,,,' || char(10) ||
  ',,,,,,,,' || char(10) ||
  ',,,,,,,,' || char(10) ||
  ',,,,,,,,',
  1,
  1765022400000
);

INSERT OR IGNORE INTO world_map_objects (id, map_id, layer, kind, name, x, y, w, h, z, blocks, interact_json, art_json) VALUES
  ('col-house-n', 'house-1', 'collision', 'block', '墙', 0, 0, 8, 1, 0, 1, '', '{}'),
  ('col-house-w', 'house-1', 'collision', 'block', '墙', 0, 1, 1, 4, 0, 1, '', '{}'),
  ('col-house-e', 'house-1', 'collision', 'block', '墙', 7, 1, 1, 4, 0, 1, '', '{}'),
  ('col-house-sw', 'house-1', 'collision', 'block', '墙', 0, 5, 3, 1, 0, 1, '', '{}'),
  ('col-house-se', 'house-1', 'collision', 'block', '墙', 4, 5, 4, 1, 0, 1, '', '{}'),
  ('vis-door', 'house-1', 'furniture', 'door', '门口', 3, 4, 1, 1, 3, 0, '', '{"source":"placeholder","label":"临时","shape":"marker","fill":"#f4e3d0","ink":"#7d5b45"}'),
  ('int-door', 'house-1', 'interaction', 'house', '门口', 3, 4, 1, 1, 0, 0, '{"type":"house","distance":0.8,"hint":1.6,"spot":{"x":3,"y":4},"facing":"s","actions":["leave"],"permission":"any","visual":"vis-door","state":{"scene":"yard-1","spawn":{"x":2,"y":4}}}', '{}'),
  ('vis-rug', 'house-1', 'furniture', 'rug', '地毯', 3, 2, 2, 1, 2, 0, '', '{"source":"placeholder","label":"临时","shape":"marker","fill":"#e7c9d4","ink":"#8d6248"}');
