-- Apply once after 0001 to existing feedback bindings; old code may continue inserting.
-- Historical feedback remains unattributed. No cross-database foreign key.
ALTER TABLE crew_feedback ADD COLUMN user_id TEXT;
