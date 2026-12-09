-- ORBIT 3.0 第 20.1 阶段：新 3D 世界数据结构（设计见 docs/DB-PLAN-3.0.md §7）。
-- 隔离原则：orbit3_ 前缀；与旧世界存档表零外键耦合，只以 couple_id 归属；
-- 文档带格式版本 orbit3d-world/v1；写入带 revision 乐观锁。
-- 本文件在 20.1 阶段仅应用于本地 D1 验证；生产执行须随发布另行授权。

CREATE TABLE IF NOT EXISTS orbit3_worlds (
  id          TEXT PRIMARY KEY,
  couple_id   TEXT,
  format      TEXT NOT NULL DEFAULT 'orbit3d-world/v1',
  seed        INTEGER NOT NULL DEFAULT 0,
  revision    INTEGER NOT NULL DEFAULT 1,
  created_at  INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_orbit3_worlds_couple ON orbit3_worlds(couple_id);

CREATE TABLE IF NOT EXISTS orbit3_chunks (
  world_id    TEXT NOT NULL,
  cx          INTEGER NOT NULL,
  cy          INTEGER NOT NULL,
  cz          INTEGER NOT NULL,
  data        TEXT NOT NULL DEFAULT '',
  revision    INTEGER NOT NULL DEFAULT 1,
  updated_at  INTEGER NOT NULL,
  PRIMARY KEY (world_id, cx, cy, cz)
);

CREATE TABLE IF NOT EXISTS orbit3_entities (
  world_id    TEXT NOT NULL,
  entity_id   TEXT NOT NULL,
  kind        TEXT NOT NULL,
  state_json  TEXT NOT NULL DEFAULT '{}',
  updated_at  INTEGER NOT NULL,
  PRIMARY KEY (world_id, entity_id)
);
