-- Schema previously initialized by application requests. Apply before deploying readers.
CREATE TABLE IF NOT EXISTS crew_guest_text_sessions (token_hash TEXT PRIMARY KEY,visitor_hash TEXT NOT NULL,expires_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS crew_guest_voice_windows (identity TEXT PRIMARY KEY,window_id TEXT NOT NULL,deadline INTEGER NOT NULL,ready INTEGER NOT NULL DEFAULT 0,reissues INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS crew_character_voice_config (id INTEGER PRIMARY KEY CHECK(id=1),voices TEXT NOT NULL,updated_at INTEGER NOT NULL);
