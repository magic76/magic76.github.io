-- Retire unused membership placeholders only. Apply once, after 0003 and 0004.
-- REQUIRED: execute every statement in a single atomic D1 API batch (not separately).
-- A nonempty table aborts the entire batch before any DROP; never bypass the guard.
CREATE TABLE koolo_schema_retirement_guard (n INTEGER NOT NULL CHECK(n=0));
INSERT INTO koolo_schema_retirement_guard (n) SELECT
 (SELECT COUNT(*) FROM koolo_account_link_challenges) +
 (SELECT COUNT(*) FROM koolo_entitlement_events) +
 (SELECT COUNT(*) FROM koolo_purchases) +
 (SELECT COUNT(*) FROM koolo_subscriptions) +
 (SELECT COUNT(*) FROM koolo_usage_ledger) +
 (SELECT COUNT(*) FROM koolo_voice_sessions);
DROP TABLE koolo_account_link_challenges;
DROP TABLE koolo_entitlement_events;
DROP TABLE koolo_purchases;
DROP TABLE koolo_subscriptions;
DROP TABLE koolo_usage_ledger;
DROP TABLE koolo_voice_sessions;
DROP TABLE koolo_schema_retirement_guard;
