-- Keep real consumption separate from administrator test allowance.
ALTER TABLE crew_guest_voice_usage ADD COLUMN free_admin_offset_seconds INTEGER NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS koolo_free_voice_admin_adjustments (
 id TEXT PRIMARY KEY,
 write_id TEXT NOT NULL UNIQUE,
 user_id TEXT NOT NULL REFERENCES crew_auth_users(id) ON DELETE CASCADE,
 actor_user_id TEXT NOT NULL,
 quota_day TEXT NOT NULL,
 before_seconds INTEGER NOT NULL CHECK(before_seconds BETWEEN 0 AND 300),
 after_seconds INTEGER NOT NULL CHECK(after_seconds BETWEEN 0 AND 300),
 actual_used_seconds INTEGER NOT NULL CHECK(actual_used_seconds>=0),
 created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS koolo_free_voice_admin_adjustments_user_time ON koolo_free_voice_admin_adjustments(user_id,created_at DESC);
