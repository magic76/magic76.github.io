-- Apply atomically before the v2 catalog is served. Existing wallet seconds remain
-- permanent; only new, verified v2 purchases create expiring lots.
CREATE TABLE koolo_voice_credit_batches (
 order_id TEXT PRIMARY KEY REFERENCES koolo_billing_orders(id) ON DELETE CASCADE,
 available_seconds INTEGER NOT NULL CHECK(available_seconds>=0),
 reserved_seconds INTEGER NOT NULL DEFAULT 0 CHECK(reserved_seconds>=0),
 expires_at INTEGER NOT NULL CHECK(expires_at>0)
);
CREATE INDEX koolo_voice_credit_batches_expiry ON koolo_voice_credit_batches(expires_at,order_id);
CREATE TABLE koolo_voice_credit_allocations (
 session_id TEXT NOT NULL REFERENCES koolo_voice_sessions(id) ON DELETE CASCADE,
 order_id TEXT NOT NULL REFERENCES koolo_voice_credit_batches(order_id) ON DELETE CASCADE,
 reserved_seconds INTEGER NOT NULL CHECK(reserved_seconds>0),
 used_seconds INTEGER CHECK(used_seconds BETWEEN 0 AND reserved_seconds),
 PRIMARY KEY(session_id,order_id)
);
-- The existing account-link transaction moves orders and sessions, so no
-- independent user_id is needed on lots or allocations.
CREATE TRIGGER koolo_voice_batch_reserve AFTER INSERT ON koolo_voice_sessions
WHEN NEW.status='reserved'
BEGIN
 INSERT INTO koolo_voice_credit_allocations(session_id,order_id,reserved_seconds)
 SELECT NEW.id,order_id,amount FROM (
  SELECT b.order_id,MAX(0,MIN(b.available_seconds,NEW.reserved_seconds-COALESCE(
   SUM(b.available_seconds) OVER (ORDER BY b.expires_at,b.order_id ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING),0))) AS amount
  FROM koolo_voice_credit_batches b JOIN koolo_billing_orders o ON o.id=b.order_id
  WHERE o.user_id=NEW.user_id AND b.expires_at>CAST(NEW.created_at_ms/1000 AS INTEGER) AND b.available_seconds>0
 ) WHERE amount>0;
 UPDATE koolo_voice_credit_batches
 SET available_seconds=koolo_voice_credit_batches.available_seconds-a.reserved_seconds,
     reserved_seconds=koolo_voice_credit_batches.reserved_seconds+a.reserved_seconds
 FROM koolo_voice_credit_allocations a
 WHERE a.session_id=NEW.id AND a.order_id=koolo_voice_credit_batches.order_id;
END;
CREATE TRIGGER koolo_voice_batch_settle AFTER UPDATE OF status ON koolo_voice_sessions
WHEN OLD.status IN ('reserved','active') AND NEW.status='settled'
BEGIN
 UPDATE koolo_voice_credit_allocations SET used_seconds=d.amount
 FROM (
  SELECT a.order_id,MAX(0,MIN(a.reserved_seconds,NEW.used_seconds-COALESCE(
   SUM(a.reserved_seconds) OVER (ORDER BY b.expires_at,b.order_id ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING),0))) AS amount
  FROM koolo_voice_credit_allocations a JOIN koolo_voice_credit_batches b ON b.order_id=a.order_id
  WHERE a.session_id=NEW.id
 ) d
 WHERE koolo_voice_credit_allocations.session_id=NEW.id AND koolo_voice_credit_allocations.order_id=d.order_id;
 UPDATE koolo_voice_credit_batches
 SET available_seconds=koolo_voice_credit_batches.available_seconds+a.reserved_seconds-a.used_seconds,
     reserved_seconds=koolo_voice_credit_batches.reserved_seconds-a.reserved_seconds
 FROM koolo_voice_credit_allocations a
 WHERE a.session_id=NEW.id AND a.order_id=koolo_voice_credit_batches.order_id;
END;
-- Expiry is an audited system adjustment, never voice consumption or a refund.
-- The suffixes distinguish expiry during a lease from any subsequent release.
CREATE TRIGGER koolo_voice_batch_expire AFTER INSERT ON koolo_voice_credit_ledger
WHEN NEW.event_type='adjustment' AND NEW.source_type='system' AND NEW.source_id LIKE 'voice-expiry:%'
BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM koolo_voice_credit_batches b JOIN koolo_billing_orders o ON o.id=b.order_id
  WHERE o.user_id=NEW.user_id AND b.expires_at<=NEW.created_at AND b.available_seconds=-NEW.delta_available_seconds
   AND b.available_seconds>0 AND NEW.source_id='voice-expiry:'||b.order_id||CASE WHEN b.reserved_seconds>0 THEN ':open' ELSE ':closed' END
 ) THEN RAISE(ABORT,'voice_expiry_mismatch') END;
 UPDATE koolo_voice_wallets SET available_seconds=available_seconds+NEW.delta_available_seconds,
  version=version+1,updated_at=NEW.created_at WHERE user_id=NEW.user_id;
 SELECT CASE WHEN changes()<>1 THEN RAISE(ABORT,'voice_expiry_wallet_missing') END;
 UPDATE koolo_voice_credit_batches SET available_seconds=0
 WHERE NEW.source_id='voice-expiry:'||order_id||CASE WHEN reserved_seconds>0 THEN ':open' ELSE ':closed' END;
END;
-- Negative admin adjustments use valid lots first. Positive grants stay permanent.
CREATE TRIGGER koolo_voice_batch_admin_debit AFTER INSERT ON koolo_voice_credit_ledger
WHEN NEW.event_type='adjustment' AND NEW.source_type='admin' AND NEW.delta_available_seconds<0
BEGIN
 UPDATE koolo_voice_credit_batches SET available_seconds=koolo_voice_credit_batches.available_seconds-d.amount
 FROM (
  SELECT b.order_id,MAX(0,MIN(b.available_seconds,-NEW.delta_available_seconds-COALESCE(
   SUM(b.available_seconds) OVER (ORDER BY b.expires_at,b.order_id ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING),0))) AS amount
  FROM koolo_voice_credit_batches b JOIN koolo_billing_orders o ON o.id=b.order_id
  WHERE o.user_id=NEW.user_id AND b.expires_at>NEW.created_at AND b.available_seconds>0
 ) d WHERE koolo_voice_credit_batches.order_id=d.order_id AND d.amount>0;
END;
