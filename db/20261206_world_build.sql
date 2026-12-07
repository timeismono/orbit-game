-- 情侣建造目录和家园布局。只新增表，不删除已有数据。仅本地使用，未发布生产库。

CREATE TABLE IF NOT EXISTS world_build_items (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  kind TEXT NOT NULL,
  map_ids TEXT NOT NULL,
  w INTEGER NOT NULL,
  h INTEGER NOT NULL,
  rotations TEXT NOT NULL,
  blocks INTEGER NOT NULL,
  cost INTEGER NOT NULL,
  unlock_stage INTEGER NOT NULL,
  art_json TEXT NOT NULL,
  sort_order INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS world_build_surfaces (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  name TEXT NOT NULL,
  cost INTEGER NOT NULL,
  unlock_stage INTEGER NOT NULL,
  art_json TEXT NOT NULL,
  sort_order INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS world_build_stages (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  summary TEXT NOT NULL,
  cost INTEGER NOT NULL,
  place_limit INTEGER NOT NULL,
  status TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS couple_builds (
  couple_id TEXT PRIMARY KEY,
  revision INTEGER NOT NULL,
  stage INTEGER NOT NULL,
  dust INTEGER NOT NULL,
  floor_id TEXT NOT NULL,
  wall_id TEXT NOT NULL,
  stock_json TEXT NOT NULL,
  placed_json TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);

INSERT OR IGNORE INTO world_build_stages (id, name, summary, cost, place_limit, status) VALUES
  (0, '初始小屋', '现在的屋前庭院和共同住宅。', 0, 16, 'open'),
  (1, '花园住宅', '提高可摆放数量。地图仍是这一套。', 200, 28, 'open'),
  (2, '双人别苑', '更大的院子还在准备。', 600, 40, 'planned'),
  (3, '专属庄园', '专属庄园还在准备。', 1200, 64, 'planned');

INSERT OR IGNORE INTO world_build_items
  (id, name, kind, map_ids, w, h, rotations, blocks, cost, unlock_stage, art_json, sort_order) VALUES
  ('road-stone', '石板路', 'road', 'yard-1', 1, 1, '0,90,180,270', 0, 4, 0, '{"source":"placeholder","label":"临时","shape":"stone","fill":"#d9d0c5","ink":"#8d7b6a"}', 10),
  ('fence-wood', '木围栏', 'fence', 'yard-1', 1, 1, '0,90,180,270', 1, 6, 0, '{"source":"placeholder","label":"临时","shape":"fence","fill":"#c4a484","ink":"#7d5b45"}', 20),
  ('bed-flower', '花坛', 'planter', 'yard-1', 1, 1, '0,90,180,270', 1, 8, 0, '{"source":"placeholder","label":"临时","shape":"planter","fill":"#d7e4c4","ink":"#c9897a"}', 30),
  ('lamp-yard', '庭院灯', 'lamp', 'yard-1', 1, 1, '0,90,180,270', 1, 10, 0, '{"source":"placeholder","label":"临时","shape":"lamp","fill":"#f6d98a","ink":"#8d6248"}', 40),
  ('bench-wood', '木长椅', 'bench', 'yard-1', 2, 1, '0,90,180,270', 1, 14, 0, '{"source":"placeholder","label":"临时","shape":"bench","fill":"#e7d3b8","ink":"#7d5b45"}', 50),
  ('table-small', '小木桌', 'table', 'yard-1,house-1', 1, 1, '0,90,180,270', 1, 12, 0, '{"source":"placeholder","label":"临时","shape":"table","fill":"#e7d3b8","ink":"#6d5648"}', 60),
  ('chair-wood', '木椅', 'chair', 'yard-1,house-1', 1, 1, '0,90,180,270', 1, 8, 0, '{"source":"placeholder","label":"临时","shape":"chair","fill":"#f4e3d0","ink":"#7d5b45"}', 70),
  ('bed-soft', '双人床', 'bed', 'house-1', 2, 2, '0,90,180,270', 1, 20, 0, '{"source":"placeholder","label":"临时","shape":"bed","fill":"#f7f1ea","ink":"#c9897a"}', 80),
  ('sofa-soft', '沙发', 'sofa', 'house-1', 2, 1, '0,90,180,270', 1, 16, 0, '{"source":"placeholder","label":"临时","shape":"sofa","fill":"#e7c9d4","ink":"#8d6248"}', 90),
  ('shelf-book', '书架', 'shelf', 'house-1', 1, 1, '0,90,180,270', 1, 12, 0, '{"source":"placeholder","label":"临时","shape":"shelf","fill":"#c4a484","ink":"#5c4636"}', 100),
  ('nest-cat', '猫窝', 'nest', 'yard-1,house-1', 1, 1, '0,90,180,270', 1, 8, 0, '{"source":"placeholder","label":"临时","shape":"nest","fill":"#f6d98a","ink":"#8d6248"}', 110),
  ('shed-small', '杂物棚', 'shed', 'yard-1', 2, 2, '0,90,180,270', 1, 28, 0, '{"source":"placeholder","label":"临时","shape":"shed","fill":"#d7e4f2","ink":"#7d5b45"}', 120);

INSERT OR IGNORE INTO world_build_surfaces (id, kind, name, cost, unlock_stage, art_json, sort_order) VALUES
  ('floor-wood', 'floor', '原木地板', 0, 0, '{"fill":"#e7d3b8","ink":"#c4a484"}', 10),
  ('floor-brick', 'floor', '青砖地板', 10, 0, '{"fill":"#d5ddd4","ink":"#8aa394"}', 20),
  ('floor-cloth', 'floor', '浅色地布', 12, 0, '{"fill":"#f3e4ea","ink":"#d7b7c3"}', 30),
  ('wall-plain', 'wall', '素色墙纸', 0, 0, '{"fill":"#f7f1ea","ink":"#e6d5c2"}', 40),
  ('wall-warm', 'wall', '暖色墙纸', 10, 0, '{"fill":"#f6d9c8","ink":"#e0b49a"}', 50),
  ('wall-night', 'wall', '夜色墙纸', 12, 0, '{"fill":"#d5dde8","ink":"#9aafc4"}', 60);
