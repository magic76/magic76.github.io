-- Audit record for administrator voice wallet changes. Apply before exposing the panel.
CREATE TABLE IF NOT EXISTS koolo_voice_admin_adjustments (
 id TEXT PRIMARY KEY,
 ledger_id TEXT NOT NULL UNIQUE,
 user_id TEXT NOT NULL REFERENCES crew_auth_users(id) ON DELETE CASCADE,
 actor_user_id TEXT NOT NULL,
 reason TEXT NOT NULL CHECK(length(reason) BETWEEN 1 AND 300),
 delta_seconds INTEGER NOT NULL CHECK(delta_seconds<>0),
 before_seconds INTEGER NOT NULL CHECK(before_seconds>=0),
 after_seconds INTEGER NOT NULL CHECK(after_seconds>=0 AND after_seconds=before_seconds+delta_seconds),
 expected_version INTEGER NOT NULL CHECK(expected_version>=0),
 created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS koolo_voice_admin_adjustments_user_time ON koolo_voice_admin_adjustments(user_id,created_at DESC);
