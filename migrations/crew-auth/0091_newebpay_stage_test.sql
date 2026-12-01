-- Isolated admin-only NewebPay sandbox verification. No product entitlements.
CREATE TABLE IF NOT EXISTS koolo_newebpay_stage_test_orders (
 id TEXT PRIMARY KEY,
 user_id TEXT NOT NULL REFERENCES crew_auth_users(id),
 merchant_order_no TEXT NOT NULL UNIQUE CHECK(length(merchant_order_no)<=30),
 merchant_id TEXT NOT NULL,
 amount_twd INTEGER NOT NULL DEFAULT 10 CHECK(amount_twd=10),
 created_at INTEGER NOT NULL,
 paid_at INTEGER,
 trade_no TEXT UNIQUE,
 payment_type TEXT,
 query_at INTEGER,
 query_result TEXT,
 CHECK((paid_at IS NULL AND trade_no IS NULL AND payment_type IS NULL) OR
 (paid_at IS NOT NULL AND trade_no IS NOT NULL AND payment_type IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS koolo_newebpay_stage_test_user ON koolo_newebpay_stage_test_orders(user_id,created_at DESC);
CREATE INDEX IF NOT EXISTS koolo_newebpay_stage_test_created ON koolo_newebpay_stage_test_orders(created_at);
