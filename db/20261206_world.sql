-- 小世界的地点目录。只新增一张表和目录数据，不删除、不清空已有账号、情侣或历史表。
-- 这些地点属于未来的同一张地图，本阶段不能走进去，也没有格子、寻路或摆件。
-- 本文件只在本地库执行。未经授权不要对生产库执行。

CREATE TABLE IF NOT EXISTS world_places (
  id          TEXT PRIMARY KEY,
  legacy_key  TEXT NOT NULL UNIQUE,
  legacy_name TEXT NOT NULL DEFAULT '',
  name        TEXT NOT NULL,
  summary     TEXT NOT NULL,
  sort_order  INTEGER NOT NULL,
  status      TEXT NOT NULL,
  created_at  INTEGER NOT NULL
);

INSERT OR IGNORE INTO world_places (id, legacy_key, legacy_name, name, summary, sort_order, status, created_at) VALUES
  ('home', 'home', '双人家园', '共同住宅', '两个人一起住的房子。原来的双人家园并入这里。', 1, 'planned', 1765011600000),
  ('memories', 'memories', '记忆森林', '回忆小屋', '照片、日记和纪念日会收在这间小屋。原来的记忆森林并入这里。', 2, 'planned', 1765011600000),
  ('letters', 'letters', '深海密语', '秘密邮局', '只给彼此的信会从这里寄出。原来的深海密语并入这里。', 3, 'planned', 1765011600000),
  ('garden', 'garden', '星光花园', '庭院农场', '一起种植的田地。原来的星光花园并入这里。', 4, 'planned', 1765011600000),
  ('town', 'dates', '心动小镇', '生活广场', '约会、节日和贺卡会出现在广场上。原来的心动小镇并入这里。', 5, 'planned', 1765011600000),
  ('field', 'first', '心动原野', '纪念公园', '记住相遇和日常的那块草地。原来的心动原野并入这里。', 6, 'planned', 1765011600000),
  ('wish', 'future', '未来之约', '愿望树', '想一起完成的事挂在同一棵树上。原来的未来之约并入这里。', 7, 'planned', 1765011600000),
  ('workshop', 'workshop', '', '建造工坊', '以后用来摆放两人一起做的东西。', 8, 'planned', 1765011600000),
  ('cats', 'cats', '', '猫咪庭院', '留给以后的猫咪。现在没有猫咪，也不会假装已经领养。', 9, 'planned', 1765011600000),
  ('dock', 'dock', '', '湖畔码头', '同一张地图边缘的水面。现在不能乘船。', 10, 'planned', 1765011600000);
