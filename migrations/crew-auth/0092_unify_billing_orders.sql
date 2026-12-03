-- Consolidate empty, not-yet-activated production checkout foundations.
-- Run as a single atomic D1 API batch after the updated read-only APIs are deployed.
-- Also submit the complete 0007 report-lock trigger as the last statement in that batch.
-- Do not execute separately or bypass the empty-table guard. Sandbox and live test tables are untouched.
CREATE TABLE koolo_billing_consolidation_guard (n INTEGER NOT NULL CHECK(n=0));
INSERT INTO koolo_billing_consolidation_guard (n) SELECT
 (SELECT COUNT(*) FROM koolo_fortune_reports) +
 (SELECT COUNT(*) FROM koolo_fortune_payment_events) +
 (SELECT COUNT(*) FROM koolo_fortune_orders) +
 (SELECT COUNT(*) FROM koolo_billing_events) +
 (SELECT COUNT(*) FROM koolo_billing_orders) +
 (SELECT COUNT(*) FROM koolo_voice_credit_ledger WHERE source_type='billing_order');
DROP TABLE koolo_fortune_reports;
DROP TABLE koolo_fortune_payment_events;
DROP TABLE koolo_fortune_orders;
DROP TABLE koolo_billing_events;
DROP TABLE koolo_billing_orders;

CREATE TABLE IF NOT EXISTS koolo_billing_orders (
 id TEXT PRIMARY KEY,
 user_id TEXT NOT NULL REFERENCES crew_auth_users(id) ON DELETE CASCADE,
 product_kind TEXT NOT NULL CHECK(product_kind IN ('fortune_report','voice_pack')),
 product_id TEXT NOT NULL CHECK(length(product_id) BETWEEN 1 AND 100),
 credit_seconds INTEGER,
 amount_twd INTEGER NOT NULL CHECK(amount_twd > 0),
 currency TEXT NOT NULL DEFAULT 'TWD' CHECK(currency='TWD'),
 provider TEXT NOT NULL DEFAULT 'ecpay' CHECK(provider IN ('ecpay','newebpay','google_play','apple')),
 provider_payment_id_hash TEXT,
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN (
  'pending','paid','canceled','refunded','chargeback'
 )),
 created_at INTEGER NOT NULL,
 updated_at INTEGER NOT NULL,
 paid_at INTEGER,
 CHECK(
  (product_kind='voice_pack' AND credit_seconds IS NOT NULL AND credit_seconds>0)
  OR (product_kind='fortune_report' AND credit_seconds IS NULL)
 ),
 CHECK(status<>'paid' OR paid_at IS NOT NULL),
 UNIQUE(provider,provider_payment_id_hash)
);
CREATE INDEX IF NOT EXISTS koolo_billing_orders_user_created
 ON koolo_billing_orders(user_id,created_at DESC);

-- Gateway notifications must be signature-checked before insertion. Unique
-- event hashes support exactly-once processing/reconciliation in the next PR.
CREATE TABLE IF NOT EXISTS koolo_billing_events (
 id TEXT PRIMARY KEY,
 order_id TEXT NOT NULL REFERENCES koolo_billing_orders(id) ON DELETE CASCADE,
 provider TEXT NOT NULL CHECK(provider IN ('ecpay','newebpay','google_play','apple')),
 provider_event_hash TEXT NOT NULL,
 event_type TEXT NOT NULL,
 created_at INTEGER NOT NULL,
 UNIQUE(provider,provider_event_hash)
);
CREATE INDEX IF NOT EXISTS koolo_billing_events_order
 ON koolo_billing_events(order_id,created_at);

CREATE TABLE IF NOT EXISTS koolo_fortune_reports(
 id TEXT PRIMARY KEY,
 order_id TEXT NOT NULL UNIQUE REFERENCES koolo_billing_orders(id) ON DELETE CASCADE,
 user_id TEXT NOT NULL REFERENCES crew_auth_users(id) ON DELETE CASCADE,
 mode TEXT NOT NULL CHECK(mode='bazi'),
 title TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'generating' CHECK(status IN ('generating','ready','failed','revoked')),
 version TEXT NOT NULL DEFAULT 'bazi-deep-v1',
 -- Completed snapshot, not a prompt; the authorized owner can read it on another device.
 -- No birth profile, raw prompts, AI keys or payment credentials are required here.
 content_json TEXT CHECK(content_json IS NULL OR length(content_json)<=131072),
 created_at INTEGER NOT NULL,
 updated_at INTEGER NOT NULL,
 CHECK(status<>'ready' OR content_json IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS koolo_fortune_reports_user_created ON koolo_fortune_reports(user_id,created_at DESC);
DROP TABLE koolo_billing_consolidation_guard;
