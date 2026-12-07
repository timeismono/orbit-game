-- 情侣记录并入同一张地图。只新增目录和记录表，并更新共同种树的既有目录行。
-- 不删除账号、情侣、相册、动态或原来的纪念日。本文件只在本地库执行。

CREATE TABLE IF NOT EXISTS world_life_places (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  object_id TEXT NOT NULL,
  summary TEXT NOT NULL,
  sort_order INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS world_life_kinds (
  id TEXT PRIMARY KEY,
  place_id TEXT NOT NULL,
  name TEXT NOT NULL,
  scope TEXT NOT NULL,
  status TEXT NOT NULL,
  needs_text INTEGER NOT NULL,
  needs_title INTEGER NOT NULL,
  summary TEXT NOT NULL,
  sort_order INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS world_life_prompts (
  id TEXT PRIMARY KEY,
  kind_id TEXT NOT NULL,
  text TEXT NOT NULL,
  sort_order INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS couple_life (
  id TEXT PRIMARY KEY,
  couple_id TEXT NOT NULL,
  author_id TEXT NOT NULL,
  kind_id TEXT NOT NULL,
  place_id TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  status TEXT NOT NULL,
  deliver_at INTEGER NOT NULL,
  prompt_id TEXT NOT NULL,
  album_id TEXT NOT NULL,
  seen_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS couple_life_state (
  couple_id TEXT PRIMARY KEY,
  revision INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_couple_life_couple ON couple_life(couple_id, created_at);
CREATE UNIQUE INDEX IF NOT EXISTS idx_couple_life_checkin ON couple_life(couple_id, title) WHERE kind_id = 'checkin';
CREATE UNIQUE INDEX IF NOT EXISTS idx_couple_life_answer ON couple_life(couple_id, author_id, title) WHERE kind_id = 'answer';

INSERT OR IGNORE INTO world_life_places (id, name, object_id, summary, sort_order) VALUES
  ('memories', '回忆小屋', 'int-wall', '相册、日记、旅行和第一次。时间线同时读原来的动态。', 10),
  ('letters', '秘密邮局', 'int-mail', '情书和悄悄话。草稿只有自己看得到。定时的信要到了时间，对方再打开才会出现。', 20),
  ('field', '纪念公园', 'int-tree', '打卡、相爱天数和纪念日都读原来的空间日期。每天打卡一次。', 30),
  ('wish', '愿望树', '', '愿望、目标和小事。清单现在先放 12 件，可以继续加，不会自动算成已经完成。', 40),
  ('town', '生活广场', 'int-bench', '约会、节日和贺卡。写下节日不会自动改变地图。', 50);

INSERT OR IGNORE INTO world_life_kinds
  (id, place_id, name, scope, status, needs_text, needs_title, summary, sort_order)
VALUES
  ('diary', 'memories', '日记', 'shared', 'open', 1, 1, '两个人都能看。', 10),
  ('travel', 'memories', '旅行记录', 'shared', 'open', 1, 1, '记下一起去过的地方。', 20),
  ('first', 'memories', '第一次', 'shared', 'open', 1, 1, '第一次系列里的一条。', 30),
  ('moment', 'memories', '共同瞬间', 'shared', 'system', 0, 0, '共同种树结束之后写到这里。', 40),
  ('growth', 'memories', '成长记录', 'shared', 'system', 0, 0, '家园真正扩建之后才会出现。', 50),
  ('letter', 'letters', '情书', 'couple', 'open', 1, 0, '可以先存草稿，寄出后对方才看得到。', 60),
  ('whisper', 'letters', '悄悄话', 'couple', 'open', 1, 0, '只给彼此。', 70),
  ('morning', 'letters', '早安', 'couple', 'open', 1, 0, '一句早上的话。', 80),
  ('night', 'letters', '晚安', 'couple', 'open', 1, 0, '一句晚上的话。', 90),
  ('miss', 'letters', '想你了', 'couple', 'open', 1, 0, '一句话就够。', 100),
  ('mood', 'letters', '心情留言', 'couple', 'open', 1, 0, '这是写给对方的心情，不是这台浏览器里的本地草稿。', 110),
  ('checkin', 'field', '每日打卡', 'shared', 'open', 0, 0, '一对一天一条，按北京时间的日期。', 120),
  ('story', 'field', '相遇故事', 'shared', 'open', 1, 1, '故事写在记录里，相识日仍留在原来的空间。', 130),
  ('answer', 'field', '每日一问', 'shared', 'open', 1, 0, '题目由当天的目录决定，每人每天回答一次。', 140),
  ('wish', 'wish', '愿望', 'shared', 'open', 1, 1, '完成后留下感言。有照片才放进相册。', 150),
  ('goal', 'wish', '共同目标', 'shared', 'open', 1, 1, '一件想一起做到的事。', 160),
  ('plan', 'wish', '旅行计划', 'shared', 'open', 1, 1, '还没出发也可以先写下。', 170),
  ('thing', 'wish', '小事', 'shared', 'open', 0, 0, '从清单里选一件。清单不会自动变成已完成。', 180),
  ('capsule', 'wish', '时间胶囊', 'couple', 'open', 1, 1, '到了选定的时间，对方打开记录才看得到。', 190),
  ('date', 'town', '约会', 'shared', 'open', 1, 1, '约定的时间两个人现在就能看到。', 200),
  ('festival', 'town', '节日活动', 'shared', 'open', 1, 1, '写下节日安排不会自动改变地图。', 210),
  ('card', 'town', '贺卡', 'shared', 'open', 1, 1, '一段文字贺卡，不是资源礼物。', 220);

INSERT OR IGNORE INTO world_life_prompts (id, kind_id, text, sort_order) VALUES
  ('thing-1', 'thing', '一起看一次日出', 10),
  ('thing-2', 'thing', '给对方写一封信，再决定要不要寄', 20),
  ('thing-3', 'thing', '做一顿只属于今天的晚饭', 30),
  ('thing-4', 'thing', '在庭院里坐下十分钟', 40),
  ('thing-5', 'thing', '交换一件各自喜欢的小东西', 50),
  ('thing-6', 'thing', '一起走一段没有目的地的路', 60),
  ('thing-7', 'thing', '为对方留一张日常照片', 70),
  ('thing-8', 'thing', '记下第一次一起做的一件小事', 80),
  ('thing-9', 'thing', '下雨天听同一首歌', 90),
  ('thing-10', 'thing', '把一个旧愿望改写成更容易的一步', 100),
  ('thing-11', 'thing', '互相说一件今天感谢的事', 110),
  ('thing-12', 'thing', '留一句明年还想一起做的话', 120),
  ('ask-1', 'answer', '今天最想被对方怎样称呼？', 10),
  ('ask-2', 'answer', '如果今晚只有一小时，想怎么度过？', 20),
  ('ask-3', 'answer', '最近一次想起对方，是因为什么？', 30),
  ('ask-4', 'answer', '想一起去的地方，现在最具体的是哪一处？', 40),
  ('ask-5', 'answer', '哪一件小事会让你觉得被在意？', 50),
  ('ask-6', 'answer', '如果用一种天气形容今天，会是什么？', 60),
  ('ask-7', 'answer', '想对一年前的彼此说哪一句？', 70);

UPDATE world_coop_actions
SET kind = 'pair', pose = 'use', needs_confirm = 1, duration_ms = 12000, invite_ms = 45000,
    map_id = 'yard-1', x0 = 5, y0 = 7, x1 = 7, y1 = 7, face0 = 'e', face1 = 'w',
    memory_text = '一起在树下站了一会儿',
    summary = '两人分站纪念树两侧。确认并结束后，写入同一本回忆。'
WHERE id = 'tree';

UPDATE world_map_objects
SET interact_json = '{"type":"tree","distance":0.8,"hint":1.8,"spot":{"x":5,"y":7},"facing":"e","actions":["memorial","checkin","wish"],"permission":"any","visual":"vis-tree","state":{}}'
WHERE id = 'int-tree';

UPDATE world_map_objects
SET interact_json = '{"type":"bench","distance":0.8,"hint":1.6,"spot":{"x":8,"y":8},"facing":"s","actions":["sit","stand","square"],"permission":"any","visual":"vis-bench","capacity":1,"state":{"occupiedBy":null}}'
WHERE id = 'int-bench';

UPDATE world_places SET summary = '照片、日记、旅行和第一次。相册仍是原来的共享相册。' WHERE id = 'memories';
UPDATE world_places SET summary = '只给彼此的信。邮箱和底部的记录打开的是同一份。' WHERE id = 'letters';
UPDATE world_places SET summary = '打卡、相爱天数和纪念日。天数仍读原来的空间日期。' WHERE id = 'field';
UPDATE world_places SET summary = '愿望、目标和小事。完成以后可以写下感言。' WHERE id = 'wish';
UPDATE world_places SET summary = '约会、节日和贺卡。写下节日不会自动改变地图。' WHERE id = 'town';
