-- 第 18.2 阶段美术重构配套目录项：只新增建造目录行，不改任何已有数据、
-- 规则与存档结构。本文件只在本地库执行；生产执行需用户单独授权并先备份
-- （生产未执行前，线上目录里没有这四件，属预期的代码/数据分期）。

INSERT OR IGNORE INTO world_build_items
  (id, name, kind, map_ids, w, h, rotations, blocks, cost, unlock_stage, art_json, sort_order) VALUES
  ('kitchen-set', '厨房柜台', 'kitchen', 'house-1', 2, 1, '0,90,180,270', 1, 24, 0, '{"source":"placeholder","label":"临时","shape":"kitchen","fill":"#e7d3b8","ink":"#7d5b45"}', 180),
  ('oak-tree', '橡树', 'oak', 'yard-1,yard-2', 1, 1, '0,90,180,270', 1, 18, 0, '{"source":"placeholder","label":"临时","shape":"oak","fill":"#7ea36a","ink":"#5d734c"}', 190),
  ('bush-flower', '花灌木', 'bush', 'yard-1,yard-2', 1, 1, '0,90,180,270', 1, 10, 0, '{"source":"placeholder","label":"临时","shape":"bush","fill":"#a8bf8a","ink":"#6d8a55"}', 200),
  ('rock-garden', '景观石', 'rock', 'yard-1,yard-2', 1, 1, '0,90,180,270', 1, 12, 0, '{"source":"placeholder","label":"临时","shape":"rock","fill":"#b9beb4","ink":"#6d7268"}', 210);
