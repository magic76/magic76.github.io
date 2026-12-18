-- Only short-lived LINE PWA authorization attempts. Never store provider tokens.
CREATE TABLE koolo_line_pwa_handoffs (
  state_hash TEXT PRIMARY KEY NOT NULL,
  proof_hash TEXT NOT NULL UNIQUE,
  verifier TEXT,
  expires_at INTEGER NOT NULL,
  confirmation_hash TEXT,
  line_subject TEXT,
  display_name TEXT,
  tries INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX koolo_line_pwa_handoffs_expiry ON koolo_line_pwa_handoffs(expires_at);
