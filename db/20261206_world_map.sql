-- 第一张二维地图。只新增地图表和物体，不删除已有目录、账号或情侣数据。
-- 本文件只在本地库执行。未经授权不要对生产库执行。

CREATE TABLE IF NOT EXISTS world_maps (
  id         TEXT PRIMARY KEY,
  name       TEXT NOT NULL,
  revision   INTEGER NOT NULL,
  cols       INTEGER NOT NULL,
  rows       INTEGER NOT NULL,
  tile       INTEGER NOT NULL,
  cells      TEXT NOT NULL,
  published  INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS world_map_objects (
  id            TEXT PRIMARY KEY,
  map_id        TEXT NOT NULL,
  layer         TEXT NOT NULL,
  kind          TEXT NOT NULL,
  name          TEXT NOT NULL,
  x             INTEGER NOT NULL,
  y             INTEGER NOT NULL,
  w             INTEGER NOT NULL,
  h             INTEGER NOT NULL,
  z             INTEGER NOT NULL,
  blocks        INTEGER NOT NULL DEFAULT 0,
  interact_json TEXT NOT NULL DEFAULT '',
  art_json      TEXT NOT NULL DEFAULT '{}'
);
CREATE INDEX IF NOT EXISTS idx_world_map_objects_map ON world_map_objects(map_id, layer);

INSERT OR IGNORE INTO world_maps (id, name, revision, cols, rows, tile, cells, published, created_at) VALUES (
  'yard-1',
  '屋前庭院',
  1,
  16,
  10,
  48,
  '................' || char(10) ||
  '................' || char(10) ||
  '................' || char(10) ||
  '................' || char(10) ||
  '................' || char(10) ||
  '................' || char(10) ||
  '................' || char(10) ||
  '................' || char(10) ||
  '................' || char(10) ||
  '................',
  1,
  1765015200000
);

INSERT OR IGNORE INTO world_map_objects (id, map_id, layer, kind, name, x, y, w, h, z, blocks, interact_json, art_json) VALUES
  ('vis-house', 'yard-1', 'building', 'house', '共同住宅', 1, 1, 4, 3, 4, 0, '', '{"source":"placeholder","label":"临时","shape":"house","fill":"#f4e3d0","ink":"#7d5b45","roof":"#c9897a"}'),
  ('col-house', 'yard-1', 'collision', 'block', '共同住宅', 1, 1, 4, 3, 0, 1, '', '{}'),
  ('int-house', 'yard-1', 'interaction', 'place', '共同住宅', 1, 1, 4, 3, 0, 0, '{"action":"inspect"}', '{}'),
  ('vis-workshop', 'yard-1', 'building', 'workshop', '建造工坊', 11, 1, 4, 2, 4, 0, '', '{"source":"placeholder","label":"临时","shape":"workshop","fill":"#e7d3b4","ink":"#6d5a49"}'),
  ('col-workshop', 'yard-1', 'collision', 'block', '建造工坊', 11, 1, 4, 2, 0, 1, '', '{}'),
  ('int-workshop', 'yard-1', 'interaction', 'place', '建造工坊', 11, 1, 4, 2, 0, 0, '{"action":"inspect"}', '{}'),
  ('vis-road', 'yard-1', 'road', 'stone', '石板道路', 1, 4, 14, 1, 1, 0, '', '{"source":"placeholder","label":"临时","shape":"stone","fill":"#e7d7bc","ink":"#b89a6a"}'),
  ('vis-road-pond', 'yard-1', 'road', 'stone', '石板道路', 8, 5, 1, 2, 1, 0, '', '{"source":"placeholder","label":"临时","shape":"stone","fill":"#e7d7bc","ink":"#b89a6a"}'),
  ('int-road', 'yard-1', 'interaction', 'place', '石板道路', 1, 4, 14, 1, 0, 0, '{"action":"inspect"}', '{}'),
  ('vis-farm', 'yard-1', 'plant', 'farm', '庭院农田', 1, 6, 4, 2, 2, 0, '', '{"source":"placeholder","label":"临时","shape":"soil","fill":"#c9a27a","ink":"#7a5b3a"}'),
  ('int-farm', 'yard-1', 'interaction', 'place', '庭院农田', 1, 6, 4, 2, 0, 0, '{"action":"inspect"}', '{}'),
  ('vis-garden', 'yard-1', 'plant', 'garden', '花园', 1, 8, 3, 1, 2, 0, '', '{"source":"placeholder","label":"临时","shape":"flower","fill":"#e7b7c4","ink":"#6d8a55"}'),
  ('int-garden', 'yard-1', 'interaction', 'place', '花园', 1, 8, 3, 1, 0, 0, '{"action":"inspect"}', '{}'),
  ('vis-pond', 'yard-1', 'water', 'pond', '池塘', 9, 6, 3, 2, 2, 0, '', '{"source":"placeholder","label":"临时","shape":"pond","fill":"#b7d6e6","ink":"#6d98b0"}'),
  ('col-pond', 'yard-1', 'collision', 'block', '池塘', 9, 6, 3, 2, 0, 1, '', '{}'),
  ('int-pond', 'yard-1', 'interaction', 'place', '池塘', 9, 6, 3, 2, 0, 0, '{"action":"inspect"}', '{}'),
  ('vis-bench', 'yard-1', 'furniture', 'bench', '长椅', 8, 8, 2, 1, 3, 0, '', '{"source":"placeholder","label":"临时","shape":"bench","fill":"#d7b089","ink":"#8a6248"}'),
  ('int-bench', 'yard-1', 'interaction', 'place', '长椅', 8, 8, 2, 1, 0, 0, '{"action":"inspect"}', '{}'),
  ('vis-mail', 'yard-1', 'furniture', 'mailbox', '邮箱', 5, 3, 1, 1, 5, 0, '', '{"source":"placeholder","label":"临时","shape":"mailbox","fill":"#d98b8b","ink":"#6d5a49"}'),
  ('int-mail', 'yard-1', 'interaction', 'place', '邮箱', 5, 3, 1, 1, 0, 0, '{"action":"inspect"}', '{}'),
  ('vis-tree', 'yard-1', 'plant', 'tree', '纪念树', 6, 6, 1, 2, 6, 0, '', '{"source":"placeholder","label":"临时","shape":"tree","fill":"#7f9a68","ink":"#5d734c"}'),
  ('col-tree', 'yard-1', 'collision', 'block', '纪念树', 6, 7, 1, 1, 0, 1, '', '{}'),
  ('int-tree', 'yard-1', 'interaction', 'place', '纪念树', 6, 6, 1, 2, 0, 0, '{"action":"inspect"}', '{}'),
  ('vis-cat', 'yard-1', 'furniture', 'catyard', '猫咪活动区域', 12, 6, 3, 2, 3, 0, '', '{"source":"placeholder","label":"临时","shape":"catyard","fill":"#f0d9c4","ink":"#b08960"}'),
  ('int-cat', 'yard-1', 'interaction', 'place', '猫咪活动区域', 12, 6, 3, 2, 0, 0, '{"action":"inspect"}', '{}'),
  ('slot-a', 'yard-1', 'character', 'person', '空位', 3, 5, 1, 1, 8, 0, '', '{"source":"placeholder","label":"临时","shape":"person","fill":"#f4e3d0","ink":"#7d5b45"}'),
  ('slot-b', 'yard-1', 'character', 'person', '空位', 5, 5, 1, 1, 8, 0, '', '{"source":"placeholder","label":"临时","shape":"person","fill":"#d7e4f2","ink":"#7d5b45"}'),
  ('light-house', 'yard-1', 'light', 'glow', '窗光', 2, 2, 2, 1, 1, 0, '', '{"source":"placeholder","label":"临时","shape":"glow","fill":"rgba(255,214,150,0.45)"}'),
  ('light-yard', 'yard-1', 'light', 'glow', '院灯', 8, 8, 2, 1, 1, 0, '', '{"source":"placeholder","label":"临时","shape":"glow","fill":"rgba(255,236,196,0.4)"}'),
  ('fx-leaf', 'yard-1', 'effect', 'sparkle', '落叶', 7, 5, 1, 1, 1, 0, '', '{"source":"placeholder","label":"临时","shape":"sparkle","fill":"#fff1c9"}'),
  ('fx-pond', 'yard-1', 'effect', 'sparkle', '水光', 10, 6, 1, 1, 1, 0, '', '{"source":"placeholder","label":"临时","shape":"sparkle","fill":"#f7fbff"}');
