# Koolo Voice Credits — read-only foundation (not activated)

## What this change DOES
- Existing Google/GitHub Koolo accounts stay the identity source; every wallet belongs to one `crew_auth_users.id`.
- Store future **paid voice time as integer seconds**, not TWD / stored cash value.
- Allow a per-account wallet with separate **available** and **reserved** seconds, an append-only-by-contract movement ledger, and idempotency keys.
- A single production order table `koolo_billing_orders` handles `voice_pack` and `fortune_report`; `0092_unify_billing_orders.sql` retires the empty duplicate fortune order/event tables. No checkout or write API is enabled. Sandbox and administrator-only validation orders remain separate.
- Private `GET /api/voice/credits` returns `availableSeconds`, `reservedSeconds`, `totalSeconds`, and at most 30 account-only events; it always returns `topupsEnabled:false`, `paidVoiceEnabled:false`.
- An admin-only entry to `/me/voice-credits` shows balances, previous movement history and a clear "not available" notice.

## What this change DOES NOT do
- No new checkout, top-up, grant/adjust, reservation, metering, deduct, refund, or account-link **write** endpoint; no payment secrets or card data.
- No changed Gemini Live connection, microphone handling, or guest/member daily quota. Subscription tiers and platform-specific payment are out of scope.
- No change to existing local fortune reading, report read permissions or paid-report schema.
- There are no paid credits to spend yet. A zero balance does **not** block the existing free voice trial.

## Database setup (manual production gate)
1. Open **Cloudflare D1** for the existing Koolo auth DB bound to Pages as `CREW_AUTH_DB` — not a new database.
2. For initial schema only, execute `migrations/crew-auth/0008_voice_credit_wallet.sql` before the unified billing migration 0092. Do not rerun old migrations after consolidation. The script uses `CREATE TABLE/INDEX IF NOT EXISTS` and **contains no `CREATE TRIGGER`**, avoiding the earlier Console `incomplete input: SQLITE_ERROR` problem. It can be retried after partial success.
3. Verify tables:
   ```sql
   SELECT name FROM sqlite_master
   WHERE type='table' AND name IN (
      'koolo_voice_wallets',
      'koolo_voice_credit_ledger',
      'koolo_billing_orders',
      'koolo_billing_events'
   ) ORDER BY name;
   ```
   Expect four rows. No production D1 migration is executed automatically by merging.
4. Deploy Pages with `/api/voice/*` included in `_routes.json`. Anonymous `GET /api/voice/credits` => HTTP 401. Logged in, after migration => HTTP 200 and an empty wallet/ledger (zero seconds); missing D1 schema/binding => HTTP 503, **not** zero.

## Data invariants
- `koolo_voice_wallets.available_seconds` and `reserved_seconds` are nonnegative; projection row optional (new members have no row).
- `koolo_voice_credit_ledger` defines topup `(+available,0)`, reserve `(-available,+reserved)`, consume `(0,-reserved)`, release `(+available,-reserved)`, refund `(-available,0)` and admin adjustment `(+/-available,0)`.
- The tuple `(user_id,source_type,source_id,event_type)` is unique for idempotency. A verified order may cause **one** topup grant; the same notification must never credit twice.
- Never let a client submit deltas. Source IDs, owner and the actual paid/consumed state are server-verified. The unused legacy period counter `koolo_usage_ledger` is retired by 0091; it was never a wallet balance.
- The materialized wallet balance + immutable ledger must be updated in a **single, contention-safe D1 transaction**, and settlement/concurrency must be implemented and tested **before any write endpoint is exposed**.
- Voice calls must reserve seconds before connection, periodically account for consumption, release unused time after hang-up/expiry, prevent double spending across devices/tabs, and handle failures/timeout. If measured seconds are disputed, retain source audit events.
- No expiry rule has been set yet. Decide expiry/refund/chargeback policy and ledger guards with legal review before selling minutes.
- When enabling purchases, server must validate NewebPay signatures, currency/amount/product, paid state, merchant order and account binding. Only the server may mark an order paid, and notification retry must be idempotent.

## Privacy, access & deployment tests
- `GET /api/voice/credits` validates origin, expired session, trusted server-side session-user ID, and account-owned `WHERE user_id=?` queries. Unknown origins -> 404; logged out -> 401; unavailable table/DB -> 503.
- Response uses `Cache-Control: private, no-store` and `Vary: Cookie`. The ledger API returns **no provider payment reference, full order, billing ID, raw identity, key or card data**.
- `/me/voice-credits` and `/api/voice/*` are `noindex, nofollow`.
- Tests: `node --test tests/koolo-voice-credits.test.mjs`, `npm run check:web`, `npm run build:web`. CI should not be manually rerun just for the new read-only tables.

## Administrator voice payment acceptance core (not exposed)

The internal NewebPay order core recognizes a distinct acceptance SKU `voice-5min-admin-test-v1`, NT$10 / 300 seconds. This is not the approved public NT$99 / 3000-second product. Only a fixed server-side SKU, a merchant-bound checkout marker, and an explicitly allowlisted, signed, exact-amount receipt can settle this test order. In one D1 batch the order becomes paid, the payment event is recorded, a unique billing-order topup ledger row is inserted, and the owner's wallet is credited. A duplicate notification cannot repeat the wallet increment. Failure rolls the transaction back. The existing book notify route remains unchanged and cannot accept this SKU.

This PR intentionally does not expose a checkout or notification route, enable voice packs, or charge money. Before an administrator can pay, implement and verify a trusted paid-voice transport with server-side deadline enforcement, owner authorization and safe closure; then expose a dedicated administrator-only checkout and signed callback, with refund reconciliation and actual end-to-end acceptance. No migration or new resource is needed for the grant itself; it uses the existing billing orders/events and voice wallet/ledger. Public checkout remains disabled. Existing report purchases and free/BYOK usage are unchanged. Regression: `node --test tests/koolo-newebpay-orders.test.mjs` (SQLite-backed signed receipts, duplicate, invalid SKU/amount/signature, missing marker, repeated purchase, rollback).

## Future billing enablement sequence
1. Establish stable wallet/session accounting and D1 atomic reservation/settlement; add read+write contract tests simulating simultaneous calls, crash recovery, duplicate notifications, refunds and malicious requests.
2. Implement a single product catalog and order initiation with explicit prices, verified NewebPay checkout/callback, source idempotency and a unified purchase ledger. Use the single billing order table; never create two independently paid orders for one checkout.
3. Keep NewebPay as the only payment provider. Keep Google/GitHub accounts separate unless explicit verified linking is introduced.
4. Use the dedicated KOOLO_PAID_GEMINI_KEY for paid voice, isolated from free and BYOK. Use actual Gemini costs and merchant fees to set sustainable packs; only then enable paid voice requests and a user-facing purchase button.

## Administrator continuation rehearsal (not paid voice)

On /me/voice-credits, the existing administrator display check exposes a lazy-loaded rehearsal. This UI hint is not an authorization grant; the rehearsal uses only the user's own Gemini key, the existing shared Live lifecycle, and in-memory simulated seconds. It does not call paid or guest token endpoints, write D1, charge a customer or persist the rehearsal transcript. No new database or Worker resource is required.

- Default segment: 600 seconds; admin can test 5–600 seconds and reset a mock balance (1–86400 seconds).
- With auto-continue disabled, start with 25 simulated seconds and a 20-second segment; speak a test code; wait for expiry, confirm 20 used and 5 remaining. Wait before continuing (no simulated deduction), continue and ask the AI to recall the code. Confirm a new session, retained visible captions and 5-second cap. Test early hangup, failed connection and closing the lab. This is not a server metering or cross-device acceptance test.
- The rehearsal uses up to five bounded recent turns, not a generated summary or a paid report. It never claims production authorization, server-side billing, forced token expiry, auxiliary WS handling or native resumption support. Those require separate approved scope, exact-head CI and production acceptance before paid voice is exposed.
- Regression: node --test tests/voice-segment.test.mjs. Manual microphone/device tests remain necessary.

### Automatic continuation rehearsal

Default on; toggle off to test manual continuation. Normal expiry with positive simulated credit starts another fresh session only after the previous stop completes. User hangup, errors, zero balance or approximately five minutes without user transcript activity (deferred during AI speech) when the independent, default-on auto-end switch is enabled stop the chain. No automatic retry after a failed new segment; existing Live transport recovery remains unchanged. A browser inactivity heuristic is not server-side silence or billing enforcement. Set 5 seconds and 55 seconds of simulated credit to exercise ten automatic continuations (11 segments); keep interacting, inspect total connected time and settlement rows, test stopping during reconnect, and ensure zero balance ends the chain. The pure regression also simulates 144 segments over 24 hours excluding reconnect gaps; it does not prove a 24-hour live connection or durable memory. Context still uses five recent turns, and the visible transcript renders the last 50. Paid production billing, longer-horizon summary, true audio-idle detection and auxiliary sockets remain outside this rehearsal.

The independent auto-end switch defaults on (300 seconds), can be turned off without disabling auto-continuation or balance enforcement, and starts a fresh idle window when re-enabled. Manual rehearsal: set a segment shorter than five minutes, stay silent across the boundary, and verify auto-end; repeat with auto-end disabled and confirm expiry still rolls over until credit is exhausted. AI speech defers the idle hangup but does not reset the inactivity window. Automatic opening replies must not keep an unattended call alive. This is not a raw-audio silence detector.

## P0 internal session accounting (not exposed)

Approved initial catalog: `voice-50min-v1`, NT$99, 3000 seconds. One-time purchase, no subscription or automatic renewal. Other packs remain unlaunched; expiry and refund policy still require review. No checkout or top-up endpoint is added by this PR.

`0096_voice_call_sessions.sql` adds one session table and one partial unique index in the existing auth D1. Apply only after schema/CI approval and confirmation of the migration sequence; no new DB, Worker, cron or live deployment change. Server-only `koolo-voice-sessions.mjs` reserves up to 600 seconds (or the remaining balance), locks one open segment per account, then records activation on trusted transport readiness. The connection reservation has a 30-second deadline; active duration is bounded by the reserved seconds. Settlement is atomic with wallet projection and immutable consume/release ledger movements, guarded by a fresh operation ID and existing ledger idempotency. Trusted closure charges completed seconds (no minute rounding); failed connection releases all reserved time. Expired active segments consume the reserved allowance; expired unstarted segments release it. Duplicate settlement never charges again. D1 batch failure rolls back the entire transition. No voice/text content or API keys stored.

**Important safety gate:** no public authorization/activation/settlement endpoint is introduced. The caller must be a trusted server transport that can observe readiness, stop both sockets, and enforce deadline before expiry recovery. A direct browser Gemini socket or an unverified browser hangup cannot attest usage. Ephemeral token expiration alone must not be assumed to stop an already-open connection. Do not issue paid credentials, recover expired leases or activate paid checkout until actual upstream cutoff, reliable connection/closure evidence, dedicated credential isolation, and failure recovery are implemented and verified. The open row remains locked until trusted settlement (no background reaper). No changes to guest/BYOK or admin rehearsal. Next PR: real transport integration/security proof before payment activation; verified blue-green migration and D1 acceptance required. Rollback prior to activation: revert code; leave any applied empty table in place until separately approved removal.

Regression: `node --test tests/koolo-voice-sessions.test.mjs tests/koolo-voice-credits.test.mjs`. Includes SQLite-backed concurrent requests, duplicate settlement, ownership, insufficient balance, partial second accounting, deadline and forced ledger failure rollback. SQLite regression is not real D1 or Gemini transport acceptance.


## Administrator purchase entry preview

On /me/voice-credits, the ready account wallet and existing admin display hint gate the NT$10 / five-minute preview card. The public pack (NT$99 / 50 minutes) is shown only inside that preview. The payment action is disabled; no checkout or mutation route is added. The UI hint grants no server authority. Existing free/BYOK, wallet reads and public availability flags are unchanged. Actual paid authorization, checkout and end-to-end settlement remain separate activation gates.


## Real administrator metered relay acceptance

The administrator-only real call entry in /me/voice-credits loads the server's actual free-member and paid balances, lets the owner choose a source and a bounded 5–300/600-second segment, and reuses CrewLive's microphone, audio output and transcript via its existing socket dependency injection. No BYOK, simulated credit, persistent client credential, periodic balance polling or frontend duration-based settlement. Free admission uses an admin-authorized short-lived HMAC assertion with a separate signing domain from ordinary guest tickets, claimed once using the existing nonce table; the existing guest Worker holds the guest credential, honors its pause, rate limiter and global credential cap. Paid admission uses the existing same-origin Pages admin and account checks, existing paid wallet and dedicated Pages KOOLO_PAID_GEMINI_KEY only. No new secret, D1 migration, Worker resource or cron.

The relay reserves time before opening a scoped upstream credential. The browser never receives the provider credential. Only a trusted upstream setup acknowledgement activates accounting. The server stops forwarding at the deadline, on manual hangup or disconnect; closure confirmation precedes settlement, and a disconnect during activation waits for the authoritative result. An uncertain upstream close or failed settlement keeps the reservation locked. The client receives server deadline/settlement events, locally counts down, and refreshes once on terminal state. It does not report elapsed seconds. Free-member balance uses the approved 300-second Taipei day; the 180-second anonymous policy remains covered by the accounting regression, not publicly activated. The existing public paths and BYOK are unchanged; the old admin simulated lab remains separate.

This is single-socket, real-D1 acceptance only. It does not activate checkout, issue real payment credit, switch the general teacher/friend/translation/game paths, allow simultaneous main/auxiliary sockets, automate free-to-paid rollover, or activate the public minute policy. The current direct-token path still uses legacy counts. The metered relay uses separate admin routes and source selection for acceptance; production rollout must prevent concurrent use across sources and bypass through the legacy grant route. Before rollout, verify actual Worker/Pages upgrades and closure (including background tab/abrupt disconnect), credential isolation, global cap, retries and recovery of orphaned reservations, client/native parity, dual-socket lifecycle, free-to-paid automatic continuation and refund policy. Never charge a real payment until paid relay and recovery are verified. Worker and Pages are separate deployment targets; confirm both exact deployed versions and anonymous/non-admin denial. A failed or unconfirmed closure may require operator reconciliation; do not clear it based on browser claims. Rollback: revert the code and deploy both targets; retain already-applied 0096/0097 data. Offline regression: node --test tests/koolo-metered-relay.test.mjs tests/free-voice-meter.test.mjs tests/koolo-voice-sessions.test.mjs. Mock sockets do not establish real provider closure or a deployed production connection.

## 2026-12-07 public three-pack rollout (supersedes the historical 50-minute proposal)

- Approved catalog: `voice-30min-v1` NT$99 / 1800 seconds, `voice-70min-v1` NT$169 / 4200 seconds, `voice-120min-v1` NT$249 / 7200 seconds. The 50-minute SKU remains historical for reporting; the NT$10 admin acceptance is separate. All three public packs use the same time wallet and features, no subscription or automatic renewal. The purchase cards display minutes and total TWD price with equal styling; no pack labels, recommendation, per-minute price or savings comparison. Existing balance and free/BYOK policy do not change.
- Pages production runtime `KOOLO_VOICE_PUBLIC_ENABLED=true` explicitly enables new public checkout; absent or false is fail-closed. Also requires ready production NewebPay, paid Gemini secret, guest ticket signer, existing D1 schema and metering. No new DB, schema or Worker. No secret changes in this PR.
- Public signed callbacks `/api/voice/public-newebpay-notify` and `/api/voice/public-newebpay-return` are isolated from administrator and fortune callbacks. GET never creates orders; POST requires current session, same origin, fixed catalog and confirmation. The provider callback validates amount, SKU, signature and checkout marker, grants seconds atomically once; return never grants. Outstanding paid orders still settle if new sales are disabled. Paid access remains available to owners of a settled public pack if new sales are disabled.
- Before setting the production flag: verify exact-head CI, D1 schema, provider settlement, separate paid key, actual cost and refund/support terms; confirm a real general-member purchase (owner pays), credit delivery and paid relay with free exhaustion, dual/triple roles, replay denial and balance settlement. Do not claim deployment or verified purchase from CI alone. Disable only new sales if rollout needs rollback; preserve wallets/orders, allow signed callbacks and existing customers.

## Administrator member credit adjustments

Apply `0098_admin_voice_adjustments.sql` to the existing auth D1 before enabling operational use. In /usage#voice-credits use a signed-in Koolo Google account on KOOLO_ADMIN_EMAILS (Cloudflare Access-only analytics access does not grant wallet writes). Search by exact verified Google email or user ID; GitHub-only accounts require ID. Changes are 1–1440 whole minutes per operation, with a required reason. The D1 batch records actor account, before/after available balance, request ID, ledger event and wallet version atomically. Stale versions and insufficient balance reject; retries with the same request ID cannot double-credit. Reservations are never modified. Positive admin adjustments are recognized by the paid grant even when new sales are disabled; ordinary admission and free exhaustion still apply. No order or revenue event is created. The member already sees adjustment entries. Verify unauthorized access, real D1 migration and actual user balance/paid relay in production before use.

## V2 voice packs — 30-day validity (release gated)

The public v2 catalog keeps the three prices and durations. Verified payment creates one order-owned lot expiring exactly 30 × 24 hours after server-confirmed paid_at. Old SKU notifications still settle under the original non-expiring terms; old wallet seconds and admin grants are not backfilled or deleted. Checkout only sells v2; no recurring charge. A new purchase is allowed as soon as the earlier checkout has settled. The public wallet excludes expired unreserved seconds immediately and lists each expiry timestamp; reminders are in-app on the existing wallet views, not email or cron.

Apply 0104_voice_credit_expiry.sql to the existing auth D1 atomically before deploying code. It creates two tables and four triggers; no new DB, Worker, binding, or schedule. The wallet remains the total accounting projection. A reservation allocates valid lots earliest-expiring first, permanent remainder last. An already-reserved call may finish its existing bounded lease across expiry; unused expired seconds are removed on settlement. Expiration is a uniquely keyed system adjustment, applied inside the reservation/settlement/administrative adjustment transaction. Reads exclude expired availability even before the ledger adjustment is materialized. Account merge moves ownership through the existing order and session foreign keys. Negative admin adjustment consumes valid lots first; refund/chargeback reconciliation must be reviewed against the original order before release. Do not remove lot records or downgrade to an expiry-unaware writer once a v2 payment has been accepted.

Release gate: this is a payment/migration change. Keep the PR held for owner acceptance, verify the legal applicability of expiring paid AI voice time and refund terms, ensure no in-flight sessions/checkout, take a D1 Time Travel bookmark, inspect the exact production migration list, apply in a single transaction and validate foreign keys and trigger behavior. Verify exact-head CI, signed payment and duplicate callback, multiple purchases, legacy balance, cross-expiry reservation/settlement, account link, and production cutoff in the real environment before exposing v2 checkout. Rollback before first v2 sale: revert code; additive tables may remain. After sale, pause new sales and preserve v2 accounting until a compatible corrective release is verified; do not revert to code that ignores expiration. No production D1 or payment action is taken by this PR.

### Public voice checkout handoff

The signed-in wallet displays the fixed pack price, duration, 30-day validity, one-time payment and purchase/refund information before the explicit Buy action. It posts the selected SKU, locale and confirmation directly to the existing public checkout endpoint. Only after server authorization and atomic order creation does the response automatically POST the signed MPG form to the fixed NewebPay gateway using a response-specific CSP nonce. A manual same-order submit remains available if automatic navigation fails; history restoration does not automatically submit again. The legacy GET confirmation URL remains read-only and compatible. Duplicate pending orders remain rejected; payment notification, credit settlement, admin acceptance and fortune checkout are unchanged.
