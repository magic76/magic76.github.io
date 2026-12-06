-- P0: server-owned paid voice session accounting. Do not apply until approved.
-- No triggers, no new database; one unsettled reservation per account.
CREATE TABLE IF NOT EXISTS koolo_voice_sessions (
 id TEXT PRIMARY KEY NOT NULL,
 user_id TEXT NOT NULL REFERENCES koolo_voice_wallets(user_id) ON DELETE CASCADE,
 reserved_seconds INTEGER NOT NULL CHECK(reserved_seconds BETWEEN 1 AND 600),
 status TEXT NOT NULL CHECK(status IN ('reserved','active','settled')),
 created_at_ms INTEGER NOT NULL CHECK(created_at_ms>=0),
 started_at_ms INTEGER,
 deadline_ms INTEGER NOT NULL CHECK(deadline_ms>=created_at_ms),
 settled_at_ms INTEGER,
 used_seconds INTEGER CHECK(used_seconds BETWEEN 0 AND reserved_seconds),
 settlement_id TEXT UNIQUE,
 settlement_reason TEXT CHECK(settlement_reason IN ('closed','expired','connect_failed')),
 CHECK(started_at_ms IS NULL OR started_at_ms>=created_at_ms),
 CHECK((status='reserved' AND started_at_ms IS NULL AND settled_at_ms IS NULL AND used_seconds IS NULL AND settlement_id IS NULL AND settlement_reason IS NULL)
 OR (status='active' AND started_at_ms IS NOT NULL AND settled_at_ms IS NULL AND used_seconds IS NULL AND settlement_id IS NULL AND settlement_reason IS NULL)
 OR (status='settled' AND settled_at_ms IS NOT NULL AND used_seconds IS NOT NULL AND settlement_id IS NOT NULL AND settlement_reason IS NOT NULL)),
 CHECK(settled_at_ms IS NULL OR settled_at_ms>=COALESCE(started_at_ms,created_at_ms))
);
CREATE UNIQUE INDEX IF NOT EXISTS koolo_voice_sessions_one_open
 ON koolo_voice_sessions(user_id) WHERE status IN ('reserved','active');
