-- 第 17.5 阶段：完整沙盘建造编辑器。只新增列与目录数据，不删除、不改写
-- 任何已有账号与情侣存档。couple_builds 新增 terrain_json（情侣地形编辑层）
-- 与星尘日收入计数三列（dust_day/dust_harvest/dust_craft/dust_checkin，
-- farm 收获/制作与 life 打卡共用，服务端日期判定，跨日重置）。
-- 住宅阶段 2/3 由 planned 改为 open，并补齐 summary 文案。
-- world_build_items 新增桥梁/台阶/温室/亭子/猫咪小屋五件可建造物。
-- 本文件只在本地库执行验证。未经授权不要对生产库执行。
-- 注意：ALTER TABLE ADD COLUMN 不能重复执行；整文件按顺序执行一次即可，
-- 其余语句均为 INSERT OR IGNORE / UPDATE，可安全补缺口。
-- 生产库执行前必须先备份（wrangler d1 export）。

ALTER TABLE couple_builds ADD COLUMN terrain_json TEXT NOT NULL DEFAULT '{}';
ALTER TABLE couple_builds ADD COLUMN dust_day TEXT NOT NULL DEFAULT '';
ALTER TABLE couple_builds ADD COLUMN dust_harvest INTEGER NOT NULL DEFAULT 0;
ALTER TABLE couple_builds ADD COLUMN dust_craft INTEGER NOT NULL DEFAULT 0;
ALTER TABLE couple_builds ADD COLUMN dust_checkin INTEGER NOT NULL DEFAULT 0;

-- 住宅四阶段全部开放（外观与可摆放数量随阶段提升，地图仍是这一套）。
UPDATE world_build_stages
SET status = 'open', summary = '双层别苑，带阳台和前院花园。'
WHERE id = 2 AND status = 'planned';

UPDATE world_build_stages
SET status = 'open', summary = '带圆塔和喷泉庭院的专属庄园。'
WHERE id = 3 AND status = 'planned';

-- 新增可建造物。art 的 shape 与引擎素材映射同名（bridge/stairs/greenhouse/
-- pavilion/cathouse 均已有正式素材）。桥梁与台阶不挡路（blocks = 0）：
-- 桥面按 deck 通行、台阶格按 stairs 连接，均由 build-rules 地形校验裁决。
INSERT OR IGNORE INTO world_build_items
  (id, name, kind, map_ids, w, h, rotations, blocks, cost, unlock_stage, art_json, sort_order) VALUES
  ('bridge-wood', '木桥', 'bridge', 'yard-1', 3, 1, '0,90,180,270', 0, 30, 0, '{"source":"placeholder","label":"临时","shape":"bridge","fill":"#c4a484","ink":"#7d5b45"}', 130),
  ('stairs-wood', '木台阶', 'stairs', 'yard-1', 1, 1, '0,90,180,270', 0, 10, 0, '{"source":"placeholder","label":"临时","shape":"stairs","fill":"#c4a484","ink":"#7d5b45"}', 140),
  ('greenhouse', '温室', 'greenhouse', 'yard-1', 2, 2, '0,90,180,270', 1, 60, 1, '{"source":"placeholder","label":"临时","shape":"greenhouse","fill":"#d7e4f2","ink":"#8aa394"}', 150),
  ('pavilion', '亭子', 'pavilion', 'yard-1', 2, 2, '0,90,180,270', 1, 80, 2, '{"source":"placeholder","label":"临时","shape":"pavilion","fill":"#e7d3b8","ink":"#7d5b45"}', 160),
  ('cathouse', '猫咪小屋', 'cathouse', 'yard-1,house-1', 1, 1, '0,90,180,270', 1, 12, 0, '{"source":"placeholder","label":"临时","shape":"cathouse","fill":"#f4e3d0","ink":"#c9897a"}', 170);
