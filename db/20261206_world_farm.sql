-- 农场目录、资源和流水。只新增，不删除已有数据。仅本地使用。

CREATE TABLE IF NOT EXISTS world_resources (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  kind TEXT NOT NULL,
  price INTEGER NOT NULL DEFAULT 0,
  starter INTEGER NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS world_farm_plots (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  map_id TEXT NOT NULL,
  x INTEGER NOT NULL,
  y INTEGER NOT NULL,
  kind TEXT NOT NULL,
  cost_json TEXT NOT NULL,
  default_tilled INTEGER NOT NULL,
  sort_order INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS world_farm_crops (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  kind TEXT NOT NULL,
  seed_id TEXT NOT NULL,
  plot_kind TEXT NOT NULL,
  stages_json TEXT NOT NULL,
  yield_id TEXT NOT NULL,
  yield_qty INTEGER NOT NULL,
  water_bonus_ms INTEGER NOT NULL,
  memory_text TEXT NOT NULL,
  art_json TEXT NOT NULL,
  sort_order INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS world_recipes (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  station TEXT NOT NULL,
  inputs_json TEXT NOT NULL,
  output_type TEXT NOT NULL,
  output_id TEXT NOT NULL,
  output_qty INTEGER NOT NULL,
  sort_order INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS world_farm_rules (
  id TEXT PRIMARY KEY,
  cooldown_ms INTEGER NOT NULL,
  grants_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS couple_resource_log (
  id TEXT PRIMARY KEY,
  couple_id TEXT NOT NULL,
  actor_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  resource_id TEXT NOT NULL,
  amount INTEGER NOT NULL,
  reason TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_couple_resource_log_space ON couple_resource_log(couple_id, created_at);

ALTER TABLE couple_builds ADD COLUMN resources_json TEXT NOT NULL DEFAULT '{}';
ALTER TABLE couple_builds ADD COLUMN farm_json TEXT NOT NULL DEFAULT '{}';

INSERT OR IGNORE INTO world_resources (id, name, kind, price, starter, sort_order) VALUES
  ('dust', '星尘', 'currency', 0, 0, 10),
  ('wood', '木材', 'wood', 0, 6, 20),
  ('stone', '石材', 'stone', 0, 4, 30),
  ('seed-lettuce', '生菜种子', 'seed', 4, 2, 40),
  ('seed-flower', '月花种子', 'seed', 8, 1, 50),
  ('seed-tree', '青梅树苗', 'seed', 16, 0, 60),
  ('crop-lettuce', '生菜', 'crop', 0, 0, 70),
  ('flower-moon', '月花', 'flower', 0, 0, 80),
  ('fruit-plum', '青梅', 'crop', 0, 0, 90),
  ('material', '建造材料', 'material', 0, 0, 100);

INSERT OR IGNORE INTO world_farm_plots (id, name, map_id, x, y, kind, cost_json, default_tilled, sort_order) VALUES
  ('plot1', '第一块菜地', 'yard-1', 1, 6, 'soil', '{}', 1, 10),
  ('plot2', '第二块菜地', 'yard-1', 2, 6, 'soil', '{}', 1, 20),
  ('plot3', '第三块菜地', 'yard-1', 3, 6, 'soil', '{"wood":1}', 0, 30),
  ('plot4', '第四块菜地', 'yard-1', 1, 7, 'soil', '{"wood":1}', 0, 40),
  ('plottree', '果树位', 'yard-1', 4, 8, 'tree', '{"wood":1,"stone":1}', 0, 50);

INSERT OR IGNORE INTO world_farm_crops
  (id, name, kind, seed_id, plot_kind, stages_json, yield_id, yield_qty, water_bonus_ms, memory_text, art_json, sort_order) VALUES
  ('lettuce', '生菜', 'crop', 'seed-lettuce', 'soil',
   '[{"id":"sprout","label":"发芽","ms":900000},{"id":"grow","label":"长叶","ms":900000},{"id":"fill","label":"包心","ms":900000}]',
   'crop-lettuce', 2, 405000, '第一次一起收起了生菜',
   '{"wild":"soil","empty":"soil","sprout":"sprout","grow":"sprout","fill":"sprout","ready":"flower"}', 10),
  ('moonflower', '月花', 'flower', 'seed-flower', 'soil',
   '[{"id":"sprout","label":"冒芽","ms":3600000},{"id":"grow","label":"长茎","ms":3600000},{"id":"bud","label":"含苞","ms":3600000}]',
   'flower-moon', 1, 1620000, '月花开过了',
   '{"wild":"soil","empty":"soil","sprout":"sprout","grow":"sprout","bud":"flower","ready":"flower"}', 20),
  ('plum', '青梅', 'tree', 'seed-tree', 'tree',
   '[{"id":"sprout","label":"树苗","ms":14400000},{"id":"grow","label":"抽枝","ms":14400000},{"id":"fruit","label":"挂果","ms":14400000}]',
   'fruit-plum', 2, 6480000, '果树结了第一批青梅',
   '{"wild":"soil","empty":"soil","sprout":"sprout","grow":"tree","fruit":"tree","ready":"tree"}', 30);

INSERT OR IGNORE INTO world_recipes (id, name, station, inputs_json, output_type, output_id, output_qty, sort_order) VALUES
  ('plank', '木板', 'workbench', '{"wood":2}', 'resource', 'material', 1, 10),
  ('brick', '石砖', 'workbench', '{"stone":2}', 'resource', 'material', 1, 20),
  ('craft-chair', '木椅', 'workbench', '{"material":2}', 'stock', 'chair-wood', 1, 30),
  ('craft-planter', '花坛', 'workbench', '{"flower-moon":1,"material":1}', 'stock', 'bed-flower', 1, 40);

INSERT OR IGNORE INTO world_farm_rules (id, cooldown_ms, grants_json) VALUES
  ('gather', 28800000, '{"wood":1,"stone":1}');

UPDATE world_map_objects
SET interact_json = '{"type":"workshop","distance":0.8,"hint":1.8,"spot":{"x":12,"y":3},"facing":"n","actions":["build","craft"],"permission":"any","visual":"vis-workshop","state":{}}'
WHERE id = 'int-workshop';
