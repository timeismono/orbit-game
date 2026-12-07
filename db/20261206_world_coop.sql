-- 双人互动目录。只新增，不删除已有数据。仅本地使用。

CREATE TABLE IF NOT EXISTS world_coop_actions (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  kind TEXT NOT NULL,
  pose TEXT NOT NULL,
  needs_confirm INTEGER NOT NULL,
  duration_ms INTEGER NOT NULL,
  invite_ms INTEGER NOT NULL,
  map_id TEXT NOT NULL,
  x0 INTEGER NOT NULL,
  y0 INTEGER NOT NULL,
  x1 INTEGER NOT NULL,
  y1 INTEGER NOT NULL,
  face0 TEXT NOT NULL,
  face1 TEXT NOT NULL,
  memory_text TEXT NOT NULL,
  summary TEXT NOT NULL,
  sort_order INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS world_gifts (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  resource_id TEXT NOT NULL,
  qty INTEGER NOT NULL,
  memory_text TEXT NOT NULL,
  sort_order INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS couple_coop (
  couple_id TEXT PRIMARY KEY,
  revision INTEGER NOT NULL,
  session_json TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS couple_album (
  id TEXT PRIMARY KEY,
  couple_id TEXT NOT NULL,
  author_id TEXT NOT NULL,
  caption TEXT NOT NULL,
  mime TEXT NOT NULL,
  image_text TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

INSERT OR IGNORE INTO world_coop_actions
  (id, name, kind, pose, needs_confirm, duration_ms, invite_ms, map_id, x0, y0, x1, y1, face0, face1, memory_text, summary, sort_order)
VALUES
  ('hold', '牵手', 'pair', 'hand', 1, 0, 45000, '', -1, -1, -1, -1, 'e', 'w', '牵着手站了一会儿', '站到相邻的格子上。任何一边都可以松开。', 10),
  ('hug', '拥抱', 'pair', 'hug', 1, 12000, 45000, '', -1, -1, -1, -1, 'e', 'w', '拥抱了一下', '面对面靠近，停一小会儿。', 20),
  ('wave', '挥手', 'solo', 'wave', 0, 0, 45000, '', -1, -1, -1, -1, 's', 's', '', '只挥自己的手。对方不在时，不会让对方的角色跟着挥。', 30),
  ('follow', '跟随', 'follow', 'idle', 1, 0, 45000, '', -1, -1, -1, -1, 's', 's', '跟着走了一段', '对方同意后，由你跟在旁边。对方不会被拖着走。', 40),
  ('sit', '共同坐下', 'pair', 'sit', 1, 0, 45000, 'yard-1', 8, 8, 9, 8, 's', 's', '一起在长椅上坐下', '两人分坐长椅的两格。', 50),
  ('photo', '双人合影', 'photo', 'photo', 1, 60000, 45000, '', -1, -1, -1, -1, 's', 's', '保存了一张庭院合影', '站好之后捕获当前画面，确认才放进共享相册。', 60),
  ('gift', '赠送礼物', 'gift', 'idle', 1, 0, 45000, '', -1, -1, -1, -1, 's', 's', '', '从共同的袋子里拿出一份，对方收下后才扣掉。', 70),
  ('sunset', '共同看日落', 'pair', 'idle', 1, 12000, 45000, 'yard-1', 2, 5, 3, 5, 'w', 'w', '一起看了一会儿西边的天', '走到院子西边，朝同一边站着。', 80),
  ('picnic', '双人野餐', 'pair', 'sit', 1, 12000, 45000, 'yard-1', 4, 9, 5, 9, 's', 's', '在院子里坐下来野餐', '在空地上相邻坐下。', 90),
  ('tree', '共同种树', 'later', 'idle', 1, 0, 45000, 'yard-1', 5, 7, 7, 7, 'e', 'w', '', '接口已经留好。完整过程还没有开放，邀请不会被记成已经完成。', 100),
  ('fish', '共同钓鱼', 'later', 'idle', 1, 0, 45000, 'yard-1', 8, 6, 8, 7, 'e', 'e', '', '接口已经留好。完整过程还没有开放，邀请不会被记成已经完成。', 110),
  ('cook', '共同烹饪', 'later', 'use', 1, 0, 45000, 'yard-1', 11, 3, 12, 3, 'n', 'n', '', '接口已经留好。完整过程还没有开放，邀请不会被记成已经完成。', 120);

INSERT OR IGNORE INTO world_gifts (id, name, resource_id, qty, memory_text, sort_order) VALUES
  ('gift-wood', '一截木枝', 'wood', 1, '把一截木枝递到了对方面前', 10),
  ('gift-stone', '一颗石子', 'stone', 1, '把一颗石子递到了对方面前', 20),
  ('gift-note', '一句今晚见', '', 0, '留下一句今晚见', 30);
