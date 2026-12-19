# Crew Web Google / GitHub sign-in (Phase 3 foundation)

> Cloudflare Secrets 與 Binding 完整對照：[CLOUDFLARE_KEYS.md](CLOUDFLARE_KEYS.md)。此文件僅記錄變數用途，不存任何 Secret 值。


## Scope
- Public site: https://www.3sssi.com/account. Sign in or sign out, using only Google or GitHub.
- Auth APIs run only on the production hostname via Cloudflare Pages Functions. Disabled gracefully when configuration is missing; no user secret is ever bundled into frontend code.
- Authorization code + PKCE (S256), random state stored in a Secure HttpOnly SameSite=Lax host-only cookie for up to 10 minutes.
- A second Secure HttpOnly host-only session cookie contains a 256-bit opaque token. D1 stores only its SHA-256 hash and expiry (30 days). Logout removes its DB session and clears cookie.
- Google scopes: openid email profile; GitHub asks for public identity only, no repository permissions.
- Access tokens are used only in the callback to fetch the provider identity, then discarded (not stored).
- Provider account uniqueness is provider + provider UID. Never auto-link two providers by email alone.
- Existing browser-local Gemini keys, histories and memory are unaffected, and are **not** automatically uploaded or synchronized.
- This first step does **not** yet meter trials by user; trial entitlement and authoritative per-user limits require a separate integration with the guest Worker.

## Cloudflare Pages configuration
1. Create a D1 database, e.g. `crew-auth`.
2. **Required before the first successful sign-in:** apply [migrations/crew-auth/0001.sql](../../migrations/crew-auth/0001.sql) in Cloudflare D1 → crew-auth → Console, or with Wrangler execute. Merely creating the database does not create the required three tables. The migration uses `CREATE TABLE IF NOT EXISTS` and can be safely rerun.
3. Cloudflare Pages project `magic76-github-io` → Settings → Bindings → Add D1 → variable **CREW_AUTH_DB** → select `crew-auth` (Production). Redeploy Pages after attaching.
4. Configure OAuth applications:
   - Google Cloud Console → Auth Platform → OAuth Client (Web application). Authorized redirect URI **https://www.3sssi.com/api/auth/google/callback**. Set consent screen up for your audience (testing status may restrict login to test users).
   - GitHub → Settings → Developer settings → OAuth Apps → New OAuth App. Homepage **https://www.3sssi.com**, Authorization callback URL **https://www.3sssi.com/api/auth/github/callback**.
5. Pages Production environment variables / secrets:
   - Google: `CREW_AUTH_GOOGLE_CLIENT_ID` (Text) + `CREW_AUTH_GOOGLE_CLIENT_SECRET` (Secret).
   - GitHub: `CREW_AUTH_GITHUB_CLIENT_ID` (Text) + `CREW_AUTH_GITHUB_CLIENT_SECRET` (Secret).
   - **Compatible with the initial setup guide:** `GOOGLE_OAUTH_CLIENT_ID` / `GOOGLE_OAUTH_CLIENT_SECRET` and `GITHUB_OAUTH_CLIENT_ID` / `GITHUB_OAUTH_CLIENT_SECRET` are also accepted. If both name pairs exist for a provider, the `CREW_AUTH_*` pair wins. No credential needs to be moved or re-entered.
   - `AUTH_SESSION_SECRET` from the initial guide is not required by this implementation: a 256-bit random opaque session token is generated per login and only its SHA-256 hash is stored in D1.
   Configure both providers for two sign-in choices. Do not prefix secrets with `VITE_`, do not commit them, and keep OAuth callback endpoints under `www.3sssi.com` only.
6. Redeploy Cloudflare Pages. No `crew-guest-trial` Worker deployment is needed for this login-only phase.

## Smoke tests
- GET /api/auth/session (when configured) returns {enabled:true,providers:{google:true,github:true},user:null}.
- Visit /account → sign in with each provider. After return, GET /api/auth/session returns the provider and user display name, never OAuth tokens.
- POST /api/auth/logout with same-origin browser Origin clears the session. Session GET then returns user:null.
- Browser devtools: both OAuth flow and session cookies must have Secure, HttpOnly, SameSite=Lax and __Host- prefix. OAuth state cookie is cleared on callback.
- Verify an invalid/missing state, a bad code, a preview hostname, a forged logout Origin, and an unavailable D1 fail closed. No browser-local content should change on login/logout.
- Distinct provider identities remain separate even when Google and GitHub return an identical email.

## Operational notes
- Removing sessions: `DELETE FROM crew_auth_sessions WHERE expires_at < unixepoch();` can be run periodically.
- Signing in with a new provider creates a new account identity unless the user explicitly links it from /account. No automatic email matching.
- This is not Cloudflare Access for administrators; the private /usage dashboard retains its separate Access policy.
- The login-only `CREW_AUTH_DB` binding belongs to **Pages**. Member quota mode additionally requires the **same D1 database** bound on `crew-guest-trial` Worker.

## Cloudflare Workers OAuth redirect compatibility (2026-10-28)

Cloudflare Workers/Pages Functions support only `fetch` redirect modes `follow` and `manual`, not `error`. The former `redirect:"error"` in both token exchange and profile requests threw a runtime `TypeError` before contacting Google/GitHub and surfaced as `auth_stage=token&auth_reason=token_transport` even with valid credentials. Both now use `redirect:"manual"`; token exchanges explicitly reject any 3xx response, so credentials are never auto-forwarded to another origin. This fix requires a Pages production deployment, but **no OAuth credential changes**. Source: https://developers.cloudflare.com/workers/runtime-apis/request/

## Phase 3 — optional signed-in 5-minute guest-trial quota (staged, not enabled)

The phase-3 code allows **3 five-minute** ephemeral tokens **per account per Taipei calendar day (UTC+08:00, resetting at 00:00 Taipei time)**, guarded by a one-use, 90-second HMAC assertion from Pages. It must not be confused with the anonymous trial quota or a provider-wide budget. Unlinked Google and GitHub identities remain distinct accounts.

### Cloudflare preparation (no change to public guest access until explicitly enabled)

1. Confirm OAuth Google/GitHub login works with `GET /api/auth/session`. Execute `migrations/crew-auth/0002_guest_trials.sql` once against the **existing** `crew-auth` D1 database. The migration is idempotent and does not delete sessions.
2. Generate a cryptographically random secret of 32+ characters (e.g. `openssl rand -hex 32`). Set **the identical** `CREW_GUEST_TICKET_SECRET` encrypted secret in **Pages Production** and **crew-guest-trial Worker**. Never commit the actual secret or put it in a `VITE_` variable.
3. Bind the existing **crew-auth** database to the Worker under the **exact same binding name `CREW_AUTH_DB`**. Pages already has its own binding. The optional anonymous trial `GUEST_DB` is a *different* database/binding and must not be substituted. PR #439 configures this Worker binding in `workers/guest-trial/wrangler.toml` with the existing `crew-auth` database ID; check Cloudflare Workers Builds uses that config on deployment. Do not place secrets in this TOML.
4. Deploy **Pages first** so `POST /api/auth/guest-ticket` exists, then deploy the separately built `crew-guest-trial` Worker. Both components retain `seconds:300`, a 310-second ephemeral token expiry and 30-second new-connection window. No account enforcement is activated by deploying code alone.
5. To **meter signed-in members but preserve anonymous trials**, set Worker text variable `GUEST_ACCOUNT_METER_ENABLED=1`, leave `GUEST_REQUIRE_SIGNIN=0` (or absent), and redeploy Worker. GET Worker config reports `memberMetering:true` without `signinRequired:true`. A signed-in browser receives a Pages HMAC proof; Worker reserves one D1 member grant and validates one-use nonce. An unsigned browser continues the existing anonymous Turnstile + limiter/D1 flow.
6. Verify logged-in users see `trial.used:0, trial.limit:3` before starting, then `trial.used:1` afterwards via `GET /api/auth/session`; `/account` shows today's usage out of 3. The third successful token issuance is allowed; the fourth on the **same Taipei day** returns 429 `ALREADY_USED`; after midnight Taipei the same account can use three more grants. Replaying any individual signed ticket always returns 429. Confirm unsigned visitors can still start under anonymous rules and cannot spoof a member ticket. Validate that a failed Gemini mint refunds only that day's account quota. Existing usage rows are preserved and interpreted by their last updated timestamp; **no D1 reset or new migration** is needed. Each successfully issued token counts, even if the Live session ends early.
7. Later, and **only as a separate deliberate rollout**, set `GUEST_REQUIRE_SIGNIN=1` to require a member ticket for everyone. It also implicitly enables member metering, even if `GUEST_ACCOUNT_METER_ENABLED` is absent.
8. Rollback: set both `GUEST_ACCOUNT_METER_ENABLED=0` and `GUEST_REQUIRE_SIGNIN=0` and redeploy Worker. The anonymous flow resumes; do not remove D1 tables or signing secrets. Per-account trials already recorded are preserved.

**Rollout:** Both Pages (`server/crew-auth.mjs`) and standalone `crew-guest-trial` Worker (`functions/api/guest/token.js`) must be deployed for the daily limit to match the display. The anonymous one-use fingerprint window and shared Worker limiter are unchanged. If an account remains open across midnight, the client refreshes its allowance automatically.

**Limitations:** Anonymous visitors are intentionally not tied to member accounts, and signed-out users can use the existing anonymous allowance while mandatory sign-in is off. This is staged analytics and **not** full quota enforcement across all browsers/identities. Neither Cloudflare Pages nor the Worker should be described as deployed merely because GitHub Actions CI passed.

## Verified account linking (0100)
From /account, sign in to the account you want to keep, select the other provider, authorize it and review the displayed provider account name before confirming. The same authenticated session is required throughout; a one-time hashed OAuth state expires in ten minutes. A new identity is attached without creating a new user; an existing distinct account is absorbed atomically. The current user ID remains authoritative. Both provider IDs then sign into that account. Other sessions are revoked. Google-allowlisted admins must still use a Google login; GitHub sessions cannot inherit administrator access. Never merge by matching emails or user names.
The merge preserves paid order and report IDs, report content, payment events, wallet seconds, credit ledger event values and daily usage; the transferred records change owner only. Active/reserved calls, recent ticket claims, recent pending checkouts, generating paid reports, generating lab reports or conflicting unique data block the merge without partial writes. Older pending payment orders retain their original IDs and can settle to the surviving account. The merge request remains as an audit record. Local browser memory, Gemini keys and local learning history are not uploaded or merged across devices. No unlink or automatic merge; support must inspect conflicts, never bypass guards. Production migration and live OAuth/checkout acceptance are separate from CI.

## Retired empty legacy tables (0103)

Apply `migrations/crew-auth/0103_retire_empty_legacy_tables.sql` only after exact-head CI and confirming the deployed account-link trigger matches 0102. If the deployed trigger still matches an earlier migration, complete and verify the separately approved 0102 rollout first; do not silently replace an unexpected trigger.

The five targets are `koolo_memberships`, `koolo_ecpay_stage_query_limits`, `koolo_fortune_stage_orders`, `koolo_fortune_stage_book_orders`, and `koolo_fortune_stage_book_lifecycle`. Back up the D1 database (Time Travel bookmark), verify all five counts are zero and no other live views/triggers depend on them. Execute the migration as one atomic D1 batch, not individual requests. Its CHECK guard aborts on nonempty data; do not bypass it. The child lifecycle table is dropped before its parent. The actual live ECPay test table, NewebPay orders, paid reports, wallets, ledgers, admin ACL, and session provider markers remain untouched.

After application, verify all five tables are absent, the replacement trigger has no retired references, foreign keys are valid, and account linking, paid order ownership, session revocation, free and paid quota merge behavior pass acceptance. Do not merge or release based solely on a build. For rollback, restore only the five empty legacy schemas (0003 membership definition only, 0009, 0013 and both 0014 files) and then the 0102 trigger in a single atomic batch; do not replay unrelated historical migrations or roll back live billing/usage data. An unexpected nonempty table or schema drift requires investigation, not a destructive cleanup.

### Account page OAuth feedback

The account page waits for the session lookup before showing callback failures. A failed or cancelled verification with an existing session says the current account remains signed in; an unauthenticated session keeps its original failure/cancellation notice. Callback failure parameters are consumed with history replacement, without removing account-link status or unrelated parameters. Link-specific statuses remain in the existing link panel; logout errors have separate copy. No server-side OAuth, cookie, session or account-link behavior changes.

### Android APK sign-in handoff (v1)
The native shell intercepts only canonical Koolo Google/GitHub/LINE sign-in links before the first OAuth request. It creates an independent random S256 verifier and opens the existing provider start route in the external browser with `app_client` (release/dev package allowlist) and `app_challenge`. The original provider PKCE/state and browser cookie remain unchanged for normal web login. App callbacks do not issue or replace a browser session; after provider verification the user taps the browser return link, which contains a 120-second one-time grant and the app challenge, not a session or provider token. The APK verifies the pending provider/challenge, then POSTs the code and verifier directly over HTTPS to the same provider callback route with `X-Koolo-App-Exchange: 1`. Browser forms/cross-origin POSTs cannot redeem it.
The server stores only a hash of a server-derived short-lived session token using the existing session schema and domain-separated HMAC with the existing provider secret. The atomic token-hash rotation consumes the grant and issues the ordinary 30-day session cookie with the original provider marker; the native client installs only that fresh cookie into its own WebView, flushes it, and opens the account page. No copying external browser cookies, no new D1 resources/migration/Worker/secret, no change to normal account linking or other sessions. Provider verification/cancellation retains existing security checks. Browsers may require an explicit return tap; the return page supplies a direct scheme fallback.
Release order: verify both exact PR heads; deploy Web first, then ship APK. Test on Samsung Internet and Chrome, release and debug APK: signed-in and signed-out browser, Google/GitHub/LINE success/cancel, wrong/expired/replayed grant, App kill/reopen and sign-out. Ordinary web/PWA OAuth stays unchanged. Rollback the native release before reverting the server extension; existing successful sessions remain normal.

## LINE Login for Koolo and Fortune Web (0105, disabled by default)

- LINE Developers Console: create a LINE Login Channel for **Web app** and register `https://koolo.app/api/auth/line/callback` and `https://fortune.koolo.app/api/auth/line/callback` in the same channel. Each host keeps a separate host-only browser session, but the same LINE identity resolves to the same Koolo account. Test with channel-role accounts before publishing. No email scope is requested.
- In the existing Cloudflare Pages project, set `CREW_AUTH_LINE_CLIENT_ID` and keep `CREW_AUTH_LINE_CLIENT_SECRET` in an encrypted secret. Leave `CREW_AUTH_LINE_ENABLED` unset or `0` until production acceptance is separately approved. No credentials in source, chat, client bundles, browser storage, or logs. No Worker changes; native Android uses the same Koolo main-host LINE callback and the existing app grant exchange once the updated APK is installed.
- Before any production migration, confirm 0104 and the deployed 0103 account-link trigger, capture a D1 Time Travel bookmark, and validate 0105 as one atomic batch on a disposable copy. Verify identity, marker, verified Google email, and link-request row counts/keys are preserved and run a foreign-key check. 0105 adds LINE to existing checks; it never links or merges accounts by itself.
- Web callbacks authenticate the LINE subject via the provider ID-token verification endpoint and check state, PKCE, nonce, audience and expiry. New identities are separate unless explicitly linked. A fresh LINE identity can be attached to a Google/GitHub-linked account from its authenticated account page; merging two already distinct accounts retains existing guardrails. Only a Google-authenticated session grants Google-verified administrator access.
- After approved activation, verify first and repeat LINE sign-in on both hosts (same account ID and existing Fortune library), linking from an existing account, denial/cancellation, Google/GitHub regression, logout, and the absence of LINE-derived admin privileges. If activation must be paused, turn off the LINE flag without deleting identities or reversing the database in place; users with only LINE will be unable to sign in during the pause. Apple is a separate rollout.
