# Koolo membership foundation (no payment activation)

This first PR is a **read-only** membership foundation. It does not enable paid access, charge users, or grant a plan based on client claims.

## Deployment
1. For a fresh database, apply `migrations/crew-auth/0003_membership.sql` and `migrations/crew-auth/0004_subscription_lifecycle.sql` to `CREW_AUTH_DB`, then apply `0091_retire_unused_membership.sql` once using the atomic D1 API batch described below. Do not rerun historical migrations against a retired schema.
2. Deploy Pages; `GET /api/membership` reads the existing secure session cookie.
3. Logged-out requests return 401, unavailable D1/schema returns 503. New users without a membership row are Free.
4. Plus/Pro is active only with a server-recorded eligible status and unexpired period. No public mutation endpoint exists.

## Data model
- `koolo_memberships` is the current effective entitlement projection and remains required by the API.
- Six empty placeholder tables from 0003/0004 are retired by 0091: `koolo_account_link_challenges`, `koolo_entitlement_events`, `koolo_purchases`, `koolo_subscriptions`, `koolo_usage_ledger`, `koolo_voice_sessions`. Introduce future subscription, accounting and explicit account-link storage only together with tested runtime writes. Never merge identities on email equality.
- Production migration: verify the exact deployed code has no references to the retired tables, back up the schema, verify every target has zero rows and no inbound foreign keys, then submit all statements in `0091_retire_unused_membership.sql` as one atomic D1 API batch. A CHECK guard rejects a populated table and rolls back all drops. Do not execute statements individually. After success verify the six tables are absent and `koolo_memberships` is present. Run `node --test tests/koolo-db-retirement.test.mjs`.
- Run `node --test tests/koolo-membership.test.mjs` for read-only entitlement regression tests.

## Follow-up gates before enabling payments
- Google Play Billing native bridge and purchase token validation using Android Publisher API on the server.
- Bind a purchase to an authenticated Koolo account, acknowledge after verification, and handle refunds, renewals, revocations and RTDN idempotently.
- Implement authoritative, server-controlled voice metering and concurrency limits; **do not** interpret the existing 5-minute trial issuance count as actual voice duration.
- Implement account linking explicitly: Google and GitHub identities are separate even with the same email.
- Do not enable any Plus/Pro voice allowance until Gemini cost ceilings and purchase lifecycle tests pass.
- Protect all entitlement mutations with provider verification or audited administrator actions. Never accept client-supplied plan/status.

## Owner-only test center (/usage)
Use `GET /api/membership` with the current browser's Koolo session cookie. Logged-out requests must return 401; an authenticated account without a paid entitlement must return 200 and plan `free`. Missing D1/schema must return 503, not a paid plan or exhausted allowance. Do not add client-side plan mutations.

## Koolo administrator allowlist (staged, not activated until configured)
- Apply `migrations/crew-auth/0005_verified_admin_email.sql` to the **same CREW_AUTH_DB** binding used by Pages before relying on this feature.
- Set Pages Production variable `KOOLO_ADMIN_EMAILS` to a comma-separated list of trusted, Google-verified account emails. This variable is read **only on the server**. No default address is hardcoded.
- Google OAuth callback stores a verified email from Google's `userinfo` response after successful OAuth. Existing Google users must sign out and sign in again after migration to populate the lookup; GitHub login alone does not qualify. Missing migration never grants admin access.
- Existing `/api/usage/report` authorizes either its current verified Cloudflare Access JWT **or** a valid Koolo session linked to a Google-verified allowlisted email. Feedback write routes that call `verifyAccess` inherit the same server-side check; do not trust UI visibility.
- **Important:** Cloudflare Zero Trust Access may block `/usage` or `/api/usage/report` at the edge before Workers receive a Koolo cookie. Keep the existing Access policy until the new authorization is verified, then explicitly adjust the Access application paths if removing the extra login is desired. No edge Access settings are changed by this PR.
- Regression checks: without env allowlist -> deny; logged-out -> deny; GitHub-only -> deny; Google identity with different email -> deny; matching Google-verified email with valid unexpired session -> allow; forged cookie/expired session -> deny; original valid Access JWT -> allow. Use the same origin as the logged-in Koolo session.
