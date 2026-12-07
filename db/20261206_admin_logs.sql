-- 星轨后台的操作记录。只新增表，不改动已有账号、关系或邀请。
CREATE TABLE IF NOT EXISTS orbit_admin_logs (
  id         TEXT PRIMARY KEY,
  actor_id   TEXT NOT NULL,
  action     TEXT NOT NULL,
  target     TEXT NOT NULL,
  reason     TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_orbit_admin_logs_time ON orbit_admin_logs(created_at);
