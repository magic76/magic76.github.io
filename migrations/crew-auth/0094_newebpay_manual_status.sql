-- Manual reconciliation only; preserve provider payment fields.
ALTER TABLE koolo_newebpay_live_test_orders ADD COLUMN manual_status TEXT CHECK(manual_status IN ('cancelled','refunded'));
ALTER TABLE koolo_newebpay_live_test_orders ADD COLUMN manual_status_at INTEGER CHECK((manual_status IS NULL AND manual_status_at IS NULL) OR (manual_status IS NOT NULL AND manual_status_at IS NOT NULL AND manual_status_at > 0));
