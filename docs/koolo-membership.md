# Koolo account and retired subscription foundation

Plus/Pro subscription plans have never been sold and are retired from the runtime. The former `/api/membership` returns 410 and the unused diagnostics panel is removed. Google/GitHub login, daily guest/member quotas, account ownership, and `/api/membership/orders` remain unchanged. The word member refers to an authenticated account, not a paid subscription.

Historical migrations remain intact. Migration 0103 retires the empty legacy `koolo_memberships` table and four retired ECPay sandbox tables after an atomic emptiness check; it also removes their obsolete account-link trigger dependencies. Six other empty placeholders were already retired by 0091. Do not rerun historical migrations against a retired schema. See [crew-auth.md](crew-auth.md) for deployment prerequisites.

Future commerce uses one-time purchases in `koolo_billing_orders` (NewebPay only), not subscription tiers. Do not infer voice entitlement from login, plan claims or email equality. See koolo-purchase-readiness.md and koolo-voice-credits.md.

## Koolo administrator allowlist (staged, not activated until configured)
- Apply `migrations/crew-auth/0005_verified_admin_email.sql` to the **same CREW_AUTH_DB** binding used by Pages before relying on this feature.
- Set Pages Production variable `KOOLO_ADMIN_EMAILS` to a comma-separated list of trusted, Google-verified account emails. This variable is read **only on the server**. No default address is hardcoded.
- Google OAuth callback stores a verified email from Google's `userinfo` response after successful OAuth. Existing Google users must sign out and sign in again after migration to populate the lookup; GitHub login alone does not qualify. Missing migration never grants admin access.
- Existing `/api/usage/report` authorizes either its current verified Cloudflare Access JWT **or** a valid Koolo session linked to a Google-verified allowlisted email. Feedback write routes that call `verifyAccess` inherit the same server-side check; do not trust UI visibility.
- **Important:** Cloudflare Zero Trust Access may block `/usage` or `/api/usage/report` at the edge before Workers receive a Koolo cookie. Keep the existing Access policy until the new authorization is verified, then explicitly adjust the Access application paths if removing the extra login is desired. No edge Access settings are changed by this PR.
- Regression checks: without env allowlist -> deny; logged-out -> deny; GitHub-only -> deny; Google identity with different email -> deny; matching Google-verified email with valid unexpired session -> allow; forged cookie/expired session -> deny; original valid Access JWT -> allow. Use the same origin as the logged-in Koolo session.
