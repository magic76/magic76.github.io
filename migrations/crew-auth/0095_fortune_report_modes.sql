-- Expand the report mode constraint without deleting or rewriting existing reports.
-- Execute as one atomic D1 batch. The copy preserves every existing column and row.
CREATE TABLE koolo_fortune_reports_next (
 id TEXT PRIMARY KEY,
 order_id TEXT NOT NULL UNIQUE REFERENCES koolo_billing_orders(id) ON DELETE CASCADE,
 user_id TEXT NOT NULL REFERENCES crew_auth_users(id) ON DELETE CASCADE,
 mode TEXT NOT NULL CHECK(mode IN ('bazi','tarot','vedic')),
 title TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'generating' CHECK(status IN ('generating','ready','failed','revoked')),
 version TEXT NOT NULL DEFAULT 'bazi-deep-v1',
 content_json TEXT CHECK(content_json IS NULL OR length(content_json)<=131072),
 created_at INTEGER NOT NULL,
 updated_at INTEGER NOT NULL,
 CHECK(status<>'ready' OR content_json IS NOT NULL)
);
INSERT INTO koolo_fortune_reports_next
 (id,order_id,user_id,mode,title,status,version,content_json,created_at,updated_at)
 SELECT id,order_id,user_id,mode,title,status,version,content_json,created_at,updated_at
 FROM koolo_fortune_reports;
CREATE TABLE koolo_fortune_reports_migration_guard (row_delta INTEGER NOT NULL CHECK(row_delta=0));
INSERT INTO koolo_fortune_reports_migration_guard SELECT (SELECT COUNT(*) FROM koolo_fortune_reports) - (SELECT COUNT(*) FROM koolo_fortune_reports_next);
DROP TABLE koolo_fortune_reports;
ALTER TABLE koolo_fortune_reports_next RENAME TO koolo_fortune_reports;
CREATE INDEX koolo_fortune_reports_user_created ON koolo_fortune_reports(user_id,created_at DESC);
CREATE TRIGGER koolo_fortune_reports_lock_ready
BEFORE UPDATE ON koolo_fortune_reports
WHEN OLD.status='ready' AND (
 NEW.content_json IS NOT OLD.content_json OR NEW.title IS NOT OLD.title OR
 NEW.version IS NOT OLD.version OR NEW.order_id IS NOT OLD.order_id OR
 NEW.user_id IS NOT OLD.user_id OR NEW.mode IS NOT OLD.mode
)
BEGIN
 SELECT RAISE(ABORT,'ready_report_immutable');
END;

DROP TABLE koolo_fortune_reports_migration_guard;
