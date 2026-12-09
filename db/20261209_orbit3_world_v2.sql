-- ORBIT 3.0 第 20.4A 阶段：服务端权威世界模型升级（设计见 stage20.4a/WORLD-SCHEMA.md）。
--
-- 复用既有 orbit3_worlds / orbit3_chunks / orbit3_entities 三张表，不重复创建同义表。
-- 本文件只做「补列 + 加表 + 加索引」，不删除、不改写既有行；既有行（当前生产为空表）
-- 由代码侧按 world_type='couple' / status='active' 的默认值自然兼容。
--
-- ⚠ 迁移纪律（沿用仓库既有约定）：
--   * 本文件**只能执行一次**。ALTER TABLE ... ADD COLUMN 不支持 IF NOT EXISTS，
--     重复执行会报 "duplicate column name"。请勿重复应用。
--   * 生产执行必须先 `wrangler d1 export --remote` 备份，并经产品负责人授权。
--   * 本阶段本地/预发布验证使用同一份文件；生产执行留待授权后另行安排。

-- ------------------------------------------------------------
-- 1) orbit3_worlds：补齐世界类型与归属模型
-- ------------------------------------------------------------
-- world_type: guest(游客试玩) / personal(个人) / couple(情侣共享) / dev(开发测试)
ALTER TABLE orbit3_worlds ADD COLUMN world_type TEXT NOT NULL DEFAULT 'couple';
-- owner_user_id: 个人世界归属者；情侣世界为空
ALTER TABLE orbit3_worlds ADD COLUMN owner_user_id TEXT NOT NULL DEFAULT '';
-- generator_version: 地形生成器版本（与客户端 terrain 生成器对应，种子相同但生成器不同则地图不同）
ALTER TABLE orbit3_worlds ADD COLUMN generator_version TEXT NOT NULL DEFAULT '';
-- schema_version: 存档结构版本（与 format 字段配合；format 指文档格式，schema_version 指内容结构）
ALTER TABLE orbit3_worlds ADD COLUMN schema_version INTEGER NOT NULL DEFAULT 1;
-- status: active(可用) / frozen(冻结) / archived(归档)
ALTER TABLE orbit3_worlds ADD COLUMN status TEXT NOT NULL DEFAULT 'active';

-- 一个情侣最多一个 active 世界；解绑归档后（status 变化）不再占用唯一键，
-- 重新绑定会生成新的 worldId，不会读到上一段关系的数据。
CREATE UNIQUE INDEX IF NOT EXISTS idx_orbit3_worlds_couple_active
  ON orbit3_worlds(couple_id)
  WHERE couple_id IS NOT NULL AND couple_id <> '' AND status = 'active';

-- 一个用户最多一个 active 个人世界
CREATE UNIQUE INDEX IF NOT EXISTS idx_orbit3_worlds_owner_active
  ON orbit3_worlds(owner_user_id)
  WHERE owner_user_id <> '' AND status = 'active';

-- 归属反查索引（按 owner 找个人世界）
CREATE INDEX IF NOT EXISTS idx_orbit3_worlds_owner ON orbit3_worlds(owner_user_id);
-- 归档/冻结世界清理用
CREATE INDEX IF NOT EXISTS idx_orbit3_worlds_status ON orbit3_worlds(status);

-- ------------------------------------------------------------
-- 2) orbit3_operations：操作日志 + 幂等键
-- ------------------------------------------------------------
-- 规格 §10：operationId 在世界内唯一；相同 operationId 重复提交返回已记录结果，
-- 不重复执行；相同 operationId 但内容不同则拒绝。
CREATE TABLE IF NOT EXISTS orbit3_operations (
  world_id                TEXT NOT NULL,
  operation_id            TEXT NOT NULL,
  actor_user_id           TEXT NOT NULL,
  operation_type          TEXT NOT NULL,          -- placeBlock / removeBlock / rotateBlock
  payload                 TEXT NOT NULL DEFAULT '{}',
  expected_target_version INTEGER,               -- 客户端声明的目标版本（可为 NULL）
  resulting_revision      INTEGER,               -- 应用后的 worldRevision
  result                  TEXT NOT NULL DEFAULT '',  -- JSON：applied / rejected
  created_at              INTEGER NOT NULL,
  PRIMARY KEY (world_id, operation_id)
);
-- 按世界 + 时间倒序扫描增量（供增量拉取与审计）
CREATE INDEX IF NOT EXISTS idx_orbit3_operations_world_created
  ON orbit3_operations(world_id, created_at);
-- 幂等命中时的快速查表
CREATE INDEX IF NOT EXISTS idx_orbit3_operations_actor
  ON orbit3_operations(world_id, actor_user_id);

-- ------------------------------------------------------------
-- 3) orbit3_targets：目标粒度版本（targetRevision）
-- ------------------------------------------------------------
-- 规格 §10：远处无关方块变化不得取消当前合法操作；
-- 因此除全局 worldRevision 外，再维护每格的局部版本。
-- 只记录被玩家改动过的格子（稀疏表），cell_key 形如 "x,y,z"。
CREATE TABLE IF NOT EXISTS orbit3_targets (
  world_id   TEXT NOT NULL,
  cell_key   TEXT NOT NULL,
  block_id   INTEGER NOT NULL DEFAULT 0,
  revision   INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (world_id, cell_key)
);

-- ------------------------------------------------------------
-- 4) orbit3_demolition_sessions：服务端拆除会话
-- ------------------------------------------------------------
-- 规格 §09：拆除必须在服务端开出会话、记录最早允许完成时间，
-- 客户端不能靠反复提交完成请求绕过时间闸门。
CREATE TABLE IF NOT EXISTS orbit3_demolition_sessions (
  id               TEXT PRIMARY KEY,
  world_id         TEXT NOT NULL,
  actor_user_id    TEXT NOT NULL,
  cell_key         TEXT NOT NULL,
  block_id         INTEGER NOT NULL,
  required_seconds REAL NOT NULL,
  started_at       INTEGER NOT NULL,
  expires_at       INTEGER NOT NULL,   -- 会话有效期，超时必须重新开始
  status           TEXT NOT NULL DEFAULT 'active',  -- active / completed / cancelled / expired
  created_at       INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_orbit3_demo_world_actor
  ON orbit3_demolition_sessions(world_id, actor_user_id, status);
CREATE INDEX IF NOT EXISTS idx_orbit3_demo_expires
  ON orbit3_demolition_sessions(expires_at);
