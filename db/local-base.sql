-- 本地验收用的账号表。不要对生产库执行。
CREATE TABLE IF NOT EXISTS users (
  id                  TEXT PRIMARY KEY,
  email               TEXT NOT NULL UNIQUE,
  nick_name           TEXT NOT NULL,
  emoji               TEXT NOT NULL DEFAULT '🌙',
  avatar_url          TEXT NOT NULL DEFAULT '',
  phone               TEXT NOT NULL DEFAULT '',
  campus_card         TEXT NOT NULL DEFAULT '',
  student_no          TEXT NOT NULL DEFAULT '',
  class_name          TEXT NOT NULL DEFAULT '',
  role                TEXT NOT NULL DEFAULT 'user',
  status              TEXT NOT NULL DEFAULT 'active',
  default_address_id  TEXT NOT NULL DEFAULT '',
  password_hash       TEXT NOT NULL,
  password_salt       TEXT NOT NULL,
  pbkdf2_iterations   INTEGER NOT NULL DEFAULT 100000,
  created_at          INTEGER NOT NULL,
  updated_at          INTEGER NOT NULL,
  last_login_at       INTEGER NOT NULL DEFAULT 0,
  is_demo             INTEGER NOT NULL DEFAULT 0,
  is_super            INTEGER NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_student_no ON users(student_no) WHERE student_no <> '';

CREATE TABLE IF NOT EXISTS sessions (
  id            TEXT PRIMARY KEY,
  user_id       TEXT NOT NULL,
  token_hash    TEXT NOT NULL UNIQUE,
  user_agent    TEXT NOT NULL DEFAULT '',
  created_at    INTEGER NOT NULL,
  last_seen_at  INTEGER NOT NULL,
  expires_at    INTEGER NOT NULL,
  revoked_at    INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id, expires_at);

CREATE TABLE IF NOT EXISTS password_resets (
  id           TEXT PRIMARY KEY,
  user_id      TEXT NOT NULL,
  email        TEXT NOT NULL,
  token_hash   TEXT NOT NULL,
  expires_at   INTEGER NOT NULL,
  used_at      INTEGER NOT NULL DEFAULT 0,
  created_at   INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS auth_attempts (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  scope       TEXT NOT NULL,
  created_at  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_auth_attempts_scope ON auth_attempts(scope, created_at);
