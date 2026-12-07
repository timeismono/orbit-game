-- 共同宠物目录。只新增，不删除已有数据。仅本地使用。

CREATE TABLE IF NOT EXISTS world_pet_profile (
  id TEXT PRIMARY KEY,
  default_name TEXT NOT NULL,
  cozy INTEGER NOT NULL,
  slot_ms INTEGER NOT NULL,
  bond_cap INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS world_pet_actions (
  id TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  bond INTEGER NOT NULL,
  fullness INTEGER NOT NULL,
  pose TEXT NOT NULL,
  pose_ms INTEGER NOT NULL,
  cooldown_ms INTEGER NOT NULL,
  sort_order INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS world_pet_styles (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  name TEXT NOT NULL,
  min_bond INTEGER NOT NULL,
  art_json TEXT NOT NULL,
  sort_order INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS world_pet_routes (
  id TEXT PRIMARY KEY,
  x0 INTEGER NOT NULL,
  y0 INTEGER NOT NULL,
  x1 INTEGER NOT NULL,
  y1 INTEGER NOT NULL,
  facing TEXT NOT NULL,
  sort_order INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS world_pet_stages (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  min_bond INTEGER NOT NULL,
  line TEXT NOT NULL,
  memory_text TEXT NOT NULL,
  sort_order INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS couple_pets (
  couple_id TEXT PRIMARY KEY,
  revision INTEGER NOT NULL,
  name TEXT NOT NULL,
  born_at INTEGER NOT NULL,
  bond INTEGER NOT NULL,
  fullness INTEGER NOT NULL,
  pose TEXT NOT NULL,
  pose_at INTEGER NOT NULL,
  pose_until INTEGER NOT NULL,
  facing TEXT NOT NULL,
  follow_id TEXT NOT NULL,
  held_by TEXT NOT NULL,
  outfit_id TEXT NOT NULL,
  toy_id TEXT NOT NULL,
  nest_id TEXT NOT NULL,
  cooldowns_json TEXT NOT NULL,
  memories_json TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);

INSERT OR IGNORE INTO world_pet_profile (id, default_name, cozy, slot_ms, bond_cap) VALUES
  ('bell', '蓝铃', 78, 12000, 40);

INSERT OR IGNORE INTO world_pet_actions (id, label, bond, fullness, pose, pose_ms, cooldown_ms, sort_order) VALUES
  ('pet', '抚摸', 1, 0, 'pet', 4200, 480000, 10),
  ('feed', '喂食', 1, 92, 'eat', 5200, 1200000, 20),
  ('play', '陪玩', 1, 0, 'play', 6400, 720000, 30),
  ('call', '呼唤', 0, 0, 'walk', 1800, 2000, 40),
  ('hold', '抱起', 0, 0, 'hold', 120000, 2000, 50),
  ('drop', '放下', 0, 0, 'idle', 1200, 1000, 60),
  ('photo', '合影', 1, 0, 'pet', 5000, 1800000, 70);

INSERT OR IGNORE INTO world_pet_styles (id, kind, name, min_bond, art_json, sort_order) VALUES
  ('outfit-plain', 'outfit', '原来的领巾', 0, '{"mark":""}', 10),
  ('outfit-flower', 'outfit', '耳边小花', 4, '{"mark":"flower"}', 20),
  ('outfit-ribbon', 'outfit', '额外的小蝴蝶结', 8, '{"mark":"ribbon"}', 30),
  ('toy-none', 'toy', '不拿玩具', 0, '{"mark":""}', 10),
  ('toy-ball', 'toy', '小铃球', 2, '{"mark":"ball"}', 20),
  ('toy-feather', 'toy', '羽毛', 6, '{"mark":"feather"}', 30),
  ('nest-plain', 'nest', '普通猫窝', 0, '{"tint":""}', 10),
  ('nest-soft', 'nest', '软垫猫窝', 3, '{"tint":"#f6d7c3"}', 20),
  ('nest-night', 'nest', '夜里的猫窝', 10, '{"tint":"#d9c7e6"}', 30);

INSERT OR IGNORE INTO world_pet_routes (id, x0, y0, x1, y1, facing, sort_order) VALUES
  ('yard-a', 13, 8, 8, 8, 'w', 10),
  ('yard-b', 8, 8, 4, 8, 'w', 20),
  ('yard-c', 4, 8, 4, 4, 'n', 30),
  ('yard-d', 4, 4, 8, 4, 'e', 40),
  ('yard-e', 8, 4, 13, 4, 'e', 50),
  ('yard-f', 13, 4, 13, 8, 's', 60);

UPDATE world_places SET summary = '两个人共同的猫咪在庭院里活动。' WHERE id = 'cats';

INSERT OR IGNORE INTO world_pet_stages (id, name, min_bond, line, memory_text, sort_order) VALUES
  ('meet', '新朋友', 0, '刚刚住进庭院', '', 10),
  ('known', '认得你们', 3, '会朝你们走过来', '蓝铃开始认得你们了', 20),
  ('home', '家里的猫', 8, '喜欢在窝边睡觉', '蓝铃把这里当成自己的家', 30),
  ('family', '家人', 16, '会在你们身边休息', '蓝铃和你们成了一家人', 40);
