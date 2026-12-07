-- 星轨空间双人关系。只新增表，不删除、不清空已有数据。
-- 本地验收通过后，于 2026-12-06 发布到生产库。

CREATE TABLE IF NOT EXISTS couple_spaces (
  id           TEXT PRIMARY KEY,
  status       TEXT NOT NULL,
  name         TEXT NOT NULL DEFAULT '',
  welcome      TEXT NOT NULL DEFAULT '',
  theme        TEXT NOT NULL DEFAULT 'moon',
  met_on       TEXT NOT NULL DEFAULT '',
  anniversary  TEXT NOT NULL DEFAULT '',
  home_note    TEXT NOT NULL DEFAULT '',
  cat_name     TEXT NOT NULL DEFAULT '',
  created_at   INTEGER NOT NULL,
  updated_at   INTEGER NOT NULL,
  dissolved_at INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS couple_members (
  id          TEXT PRIMARY KEY,
  couple_id   TEXT NOT NULL,
  user_id     TEXT NOT NULL,
  nick_name   TEXT NOT NULL DEFAULT '',
  avatar_url  TEXT NOT NULL DEFAULT '',
  status      TEXT NOT NULL,
  joined_at   INTEGER NOT NULL,
  left_at     INTEGER NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_couple_members_one_active
  ON couple_members(user_id) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS idx_couple_members_space
  ON couple_members(couple_id, status);

CREATE TABLE IF NOT EXISTS couple_invites (
  id         TEXT PRIMARY KEY,
  code       TEXT NOT NULL UNIQUE,
  issuer_id  TEXT NOT NULL,
  status     TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  used_by    TEXT NOT NULL DEFAULT '',
  used_at    INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  revoked_at INTEGER NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_couple_invites_one_active
  ON couple_invites(issuer_id) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS idx_couple_invites_issuer
  ON couple_invites(issuer_id, created_at);

CREATE TABLE IF NOT EXISTS couple_settings (
  couple_id  TEXT PRIMARY KEY,
  payload    TEXT NOT NULL DEFAULT '{}',
  updated_at INTEGER NOT NULL,
  updated_by TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS couple_events (
  id         TEXT PRIMARY KEY,
  couple_id  TEXT NOT NULL DEFAULT '',
  actor_id   TEXT NOT NULL,
  kind       TEXT NOT NULL,
  detail     TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_couple_events_space
  ON couple_events(couple_id, created_at);
CREATE INDEX IF NOT EXISTS idx_couple_events_actor
  ON couple_events(actor_id, created_at);
