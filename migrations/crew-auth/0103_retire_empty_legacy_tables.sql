-- Retire empty, already retired subscription and ECPay sandbox tables.
-- Prerequisite: 0102 is applied and its trigger is verified. Execute in one atomic D1 batch.
-- Refuse nonempty tables before any DROP; preserve historical migrations.
CREATE TABLE koolo_schema_retirement_guard (n INTEGER NOT NULL CHECK(n=0));
INSERT INTO koolo_schema_retirement_guard (n) SELECT
 (SELECT COUNT(*) FROM koolo_memberships) +
 (SELECT COUNT(*) FROM koolo_ecpay_stage_query_limits) +
 (SELECT COUNT(*) FROM koolo_fortune_stage_orders) +
 (SELECT COUNT(*) FROM koolo_fortune_stage_book_orders) +
 (SELECT COUNT(*) FROM koolo_fortune_stage_book_lifecycle);
DROP TRIGGER IF EXISTS koolo_account_link_apply;
CREATE TRIGGER koolo_account_link_apply AFTER UPDATE OF status ON koolo_account_link_requests
WHEN NEW.status='merging'
BEGIN
 SELECT CASE WHEN OLD.status<>'verified' OR NEW.expires_at<=unixepoch()
  OR NEW.target_provider_id IS NULL OR NEW.target_user_id=NEW.source_user_id
  OR NOT EXISTS(SELECT 1 FROM crew_auth_sessions WHERE token_hash=NEW.source_session_hash AND user_id=NEW.source_user_id AND expires_at>unixepoch())
  OR (SELECT COUNT(*) FROM crew_auth_identities WHERE user_id=NEW.source_user_id)<>1
  OR EXISTS(SELECT 1 FROM crew_auth_identities WHERE user_id=NEW.source_user_id AND provider=NEW.provider)
  OR (NEW.target_user_id IS NULL AND EXISTS(SELECT 1 FROM crew_auth_identities WHERE provider=NEW.provider AND provider_id=NEW.target_provider_id))
  OR (NEW.target_user_id IS NOT NULL AND (
   NOT EXISTS(SELECT 1 FROM crew_auth_identities WHERE provider=NEW.provider AND provider_id=NEW.target_provider_id AND user_id=NEW.target_user_id)
   OR (SELECT COUNT(*) FROM crew_auth_identities WHERE user_id=NEW.target_user_id)<>1
  )) THEN RAISE(ABORT,'link_identity_changed') END;
 SELECT CASE WHEN NEW.target_user_id IS NOT NULL AND (
  EXISTS(SELECT 1 FROM koolo_voice_wallets WHERE user_id IN (NEW.source_user_id,NEW.target_user_id) AND reserved_seconds<>0)
  OR EXISTS(SELECT 1 FROM koolo_voice_sessions WHERE user_id IN (NEW.source_user_id,NEW.target_user_id) AND status<>'settled')
  OR EXISTS(SELECT 1 FROM crew_guest_voice_usage WHERE visitor_hash IN ('metered:member:'||NEW.source_user_id,'metered:member:'||NEW.target_user_id,'member:'||NEW.source_user_id,'member:'||NEW.target_user_id) AND free_reserved_seconds<>0)
  OR EXISTS(SELECT 1 FROM crew_guest_voice_windows WHERE identity IN ('metered:member:'||NEW.source_user_id,'metered:member:'||NEW.target_user_id,'member:'||NEW.source_user_id,'member:'||NEW.target_user_id) AND quota_day IS NOT NULL AND ready<>2)
  OR EXISTS(SELECT 1 FROM crew_guest_ticket_claims WHERE user_id IN (NEW.source_user_id,NEW.target_user_id) AND claimed_at>unixepoch()-120)
  OR EXISTS(SELECT 1 FROM koolo_billing_orders WHERE user_id IN (NEW.source_user_id,NEW.target_user_id) AND status='pending' AND created_at>unixepoch()-900)
  OR EXISTS(SELECT 1 FROM koolo_fortune_reports r JOIN koolo_billing_orders o ON o.id=r.order_id AND o.user_id=r.user_id WHERE r.user_id IN (NEW.source_user_id,NEW.target_user_id) AND r.status='generating' AND o.status='paid')
  OR EXISTS(SELECT 1 FROM koolo_fortune_lab_reports WHERE user_id IN (NEW.source_user_id,NEW.target_user_id) AND status='generating')
 ) THEN RAISE(ABORT,'link_busy') END;
 -- Preserve the actual login provider and revoke other sessions.
 INSERT INTO crew_auth_session_providers(token_hash,provider)
 SELECT NEW.source_session_hash,provider FROM crew_auth_identities WHERE user_id=NEW.source_user_id
 ON CONFLICT(token_hash) DO NOTHING;
 DELETE FROM crew_auth_sessions WHERE user_id IN (NEW.source_user_id,NEW.target_user_id) AND token_hash<>NEW.source_session_hash;
 INSERT INTO koolo_voice_wallets(user_id,available_seconds,reserved_seconds,version,updated_at)
 SELECT NEW.source_user_id,available_seconds,0,version+1,unixepoch() FROM koolo_voice_wallets WHERE user_id=NEW.target_user_id
 ON CONFLICT(user_id) DO UPDATE SET available_seconds=koolo_voice_wallets.available_seconds+excluded.available_seconds,
 version=MAX(koolo_voice_wallets.version+1,excluded.version),updated_at=excluded.updated_at;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM koolo_voice_wallets WHERE user_id=NEW.source_user_id AND available_seconds>9007199254740991)
 THEN RAISE(ABORT,'link_wallet_overflow') END;
 UPDATE koolo_voice_sessions SET user_id=NEW.source_user_id WHERE user_id=NEW.target_user_id;
 UPDATE koolo_voice_credit_ledger SET user_id=NEW.source_user_id WHERE user_id=NEW.target_user_id;
 UPDATE koolo_voice_admin_adjustments SET user_id=NEW.source_user_id WHERE user_id=NEW.target_user_id;
 UPDATE koolo_free_voice_admin_adjustments SET user_id=NEW.source_user_id WHERE user_id=NEW.target_user_id;
 DELETE FROM koolo_voice_wallets WHERE user_id=NEW.target_user_id;
 UPDATE koolo_billing_orders SET user_id=NEW.source_user_id WHERE user_id=NEW.target_user_id;
 UPDATE koolo_fortune_reports SET user_id=NEW.source_user_id WHERE user_id=NEW.target_user_id;
 UPDATE koolo_fortune_lab_reports SET user_id=NEW.source_user_id WHERE user_id=NEW.target_user_id;
 UPDATE koolo_ecpay_live_test_orders SET user_id=NEW.source_user_id WHERE user_id=NEW.target_user_id;
 UPDATE koolo_newebpay_live_test_orders SET user_id=NEW.source_user_id WHERE user_id=NEW.target_user_id;
 UPDATE crew_guest_ticket_claims SET user_id=NEW.source_user_id WHERE user_id=NEW.target_user_id;
 INSERT INTO crew_guest_usage(user_id,used,updated_at)
 SELECT NEW.source_user_id,used,updated_at FROM crew_guest_usage WHERE user_id=NEW.target_user_id
 ON CONFLICT(user_id) DO UPDATE SET
 used=CASE WHEN date(crew_guest_usage.updated_at,'unixepoch','+8 hours')=date(excluded.updated_at,'unixepoch','+8 hours')
 THEN crew_guest_usage.used+excluded.used WHEN excluded.updated_at>crew_guest_usage.updated_at THEN excluded.used ELSE crew_guest_usage.used END,
 updated_at=MAX(crew_guest_usage.updated_at,excluded.updated_at);
 DELETE FROM crew_guest_usage WHERE user_id=NEW.target_user_id;
 INSERT INTO crew_guest_voice_usage(visitor_hash,day,used,free_used_seconds,free_reserved_seconds,free_admin_offset_seconds)
 SELECT CASE WHEN visitor_hash='metered:member:'||NEW.target_user_id THEN 'metered:member:'||NEW.source_user_id ELSE 'member:'||NEW.source_user_id END,
 day,used,free_used_seconds,0,free_admin_offset_seconds FROM crew_guest_voice_usage
 WHERE visitor_hash IN ('metered:member:'||NEW.target_user_id,'member:'||NEW.target_user_id)
 ON CONFLICT(visitor_hash,day) DO UPDATE SET used=crew_guest_voice_usage.used+excluded.used,
 free_admin_offset_seconds=MIN(300,MAX(-2700,crew_guest_voice_usage.free_used_seconds+crew_guest_voice_usage.free_admin_offset_seconds+excluded.free_used_seconds+excluded.free_admin_offset_seconds))-crew_guest_voice_usage.free_used_seconds-excluded.free_used_seconds,
 free_used_seconds=crew_guest_voice_usage.free_used_seconds+excluded.free_used_seconds;
 DELETE FROM crew_guest_voice_usage WHERE visitor_hash IN ('metered:member:'||NEW.target_user_id,'member:'||NEW.target_user_id);
 DELETE FROM crew_guest_voice_windows WHERE identity IN ('metered:member:'||NEW.target_user_id,'member:'||NEW.target_user_id);
 INSERT INTO crew_guest_text_usage(visitor_hash,day,used,last_at)
 SELECT 'member:'||NEW.source_user_id,day,used,last_at FROM crew_guest_text_usage WHERE visitor_hash='member:'||NEW.target_user_id
 ON CONFLICT(visitor_hash,day) DO UPDATE SET used=crew_guest_text_usage.used+excluded.used,last_at=MAX(crew_guest_text_usage.last_at,excluded.last_at);
 DELETE FROM crew_guest_text_usage WHERE visitor_hash='member:'||NEW.target_user_id;
 DELETE FROM crew_guest_text_sessions WHERE NEW.target_user_id IS NOT NULL AND visitor_hash IN ('member:'||NEW.source_user_id,'member:'||NEW.target_user_id);
 UPDATE crew_auth_identities SET user_id=NEW.source_user_id WHERE user_id=NEW.target_user_id;
 INSERT INTO crew_auth_identities(provider,provider_id,user_id,created_at)
 SELECT NEW.provider,NEW.target_provider_id,NEW.source_user_id,unixepoch() WHERE NEW.target_user_id IS NULL;
 DELETE FROM crew_auth_users WHERE id=NEW.target_user_id;
 UPDATE koolo_account_link_requests SET status='confirmed',confirmed_at=unixepoch() WHERE id=NEW.id;
END;

DROP TABLE koolo_fortune_stage_book_lifecycle;
DROP TABLE koolo_fortune_stage_book_orders;
DROP TABLE koolo_fortune_stage_orders;
DROP TABLE koolo_ecpay_stage_query_limits;
DROP TABLE koolo_memberships;
DROP TABLE koolo_schema_retirement_guard;
