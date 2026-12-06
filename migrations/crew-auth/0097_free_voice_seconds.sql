-- Additive, one-time migration. Apply atomically after checking column absence.
-- Old grant counters and legacy recovery windows remain unchanged.
ALTER TABLE crew_guest_voice_usage ADD COLUMN free_used_seconds INTEGER NOT NULL DEFAULT 0 CHECK(free_used_seconds>=0);
ALTER TABLE crew_guest_voice_usage ADD COLUMN free_reserved_seconds INTEGER NOT NULL DEFAULT 0 CHECK(free_reserved_seconds>=0);
ALTER TABLE crew_guest_voice_windows ADD COLUMN quota_day TEXT;
ALTER TABLE crew_guest_voice_windows ADD COLUMN meter_reserved_seconds INTEGER NOT NULL DEFAULT 0 CHECK(meter_reserved_seconds BETWEEN 0 AND 300);
ALTER TABLE crew_guest_voice_windows ADD COLUMN meter_started_ms INTEGER;
ALTER TABLE crew_guest_voice_windows ADD COLUMN meter_settlement_id TEXT;
ALTER TABLE crew_guest_voice_windows ADD COLUMN meter_used_seconds INTEGER CHECK(meter_used_seconds BETWEEN 0 AND meter_reserved_seconds);
