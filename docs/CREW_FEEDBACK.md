# Crew Web Feedback (Cloudflare D1, no fallback)

Visitors can submit problem reports, feature suggestions, and general feedback at `/feedback` without signing in. The submission includes the message, optional contact email, category, and origin **pathname** (never query strings, full URLs, chat messages, recordings, keys, or GA identifiers). When signed in, the server records the validated session's account ID in nullable `user_id` and uses the existing Google-verified account email if the visitor leaves contact blank. A supplied contact email takes precedence; GitHub-only accounts without a verified email can enter a contact address. Expired or malformed sessions have no member attribution. Auth D1 failures for a well-formed session cookie return an error rather than misattribute the member; anonymous submissions without such a cookie do not query auth D1. No additional endpoint, binding or table is needed.

## Setup: one binding, zero secrets or external services

1. Cloudflare Dashboard > Workers & Pages > D1 > Create database, name it `crew-feedback`.
2. Cloudflare Dashboard > Workers & Pages > **the existing Crew Pages project** > Settings > Bindings > Add > **D1 database binding**.
3. Variable name **`CREW_FEEDBACK_DB`** (exact spelling); choose the newly created `crew-feedback` database from the dropdown. This is a **binding**, not a text Value or Secret.
4. Redeploy the Pages project so the new binding is active. If using Preview separately, configure its D1 binding as appropriate.

No SQL console step is needed: the API creates the `crew_feedback` and `crew_feedback_limit` tables on the first POST. No GitHub PAT, Turnstile keys, or email fallback. The submit button is always clickable so input errors can be explained. When D1 is missing or unavailable, the API returns a real error and the form keeps the draft; it **never** silently succeeds or redirects to a different service.

## Reading submissions

Open the D1 database > Console and run:

```sql
SELECT id, kind, message, contact, page, created_at, user_id
FROM crew_feedback
ORDER BY id DESC
LIMIT 100;
```

Issue references shown to users are `FB-<D1 id>`. They do not reveal private database details. Only server-side Pages Functions can access D1; there is no public listing endpoint. D1 records contain **no raw IP address**. Separate, hourly SHA-256 network buckets are used only to throttle submissions to **3 per IP/hour**; buckets older than 48 hours are pruned automatically on new submissions.

## Abuse defenses and operational caveats

The API checks exact same-origin requests, the content type and body size, input lengths, a honeypot field, and Cloudflare's `CF-Connecting-IP` header. An **atomic D1 UPSERT** prevents straightforward concurrent submissions from bypassing the 3/hour/IP limit. This is deliberately simpler than a CAPTCHA; it is **not bot-proof**. Configure a Cloudflare WAF rate-limit rule on `POST /api/feedback` for additional protection, especially if traffic grows. Rate limiting may also affect several legitimate visitors behind the same IP (e.g. school/company NAT).

When D1 is not bound or cannot write, the form retains the user's draft and shows an error; it does **not** send via email or silently claim success. D1 Free plan usage and storage quotas apply. Running the D1 schema creation dynamically adds small per-submission query overhead for simpler initial setup.

## Checks

`node --test tests/crew-feedback.test.js`, `npm run check:web`, `npm run check:i18n`, `npm run build:cloudflare`. After deployment, test a normal submission, 4th same-IP hourly submission, missing DB binding, Android WebView, 390px mobile, and SQL console retrieval.

## Private owner inbox (same administrator authorization as /usage)

The owner opens **`https://koolo.app/usage/feedback`** from the private `/usage` dashboard. The existing `/api/usage/report?view=feedback` authorizes D1 reads/updates using either a verified Koolo administrator session (server-side email allowlist) or a Cloudflare Access JWT with independently verified issuer, audience, expiration, signature and owner email, just like the analytics report. The historical Access setup used `www.3sssi.com/usage*`; where edge protection is configured, verify that its path covers `/usage/feedback` on the intended host. The notification URL does not change any authorization or edge policy. Verify anonymous API denial and signed-in owner access on the canonical host before treating rollout as accepted.

The owner can filter kind and review status (待處理 `new`, 處理中 `working`, 已完成 `done`), read 30 submissions per page and update status. Review status lives directly in `crew_feedback.status` (default `new`) and `crew_feedback.reviewed_at` (nullable). The rate-limit table remains independent. GET and POST both require a signed owner JWT; POST additionally verifies Origin and JSON input. Public `/api/feedback` accepts anonymous and signed-in submissions. The private inbox shows the recorded member ID or guest/unrecorded identity (historical submissions are not backfilled).

Private data, including optional email, is served with `Cache-Control: no-store` and is not linked from the public form. Verify: when signed out, both `/usage/feedback` and `/api/usage/report?view=feedback` deny access; when signed in, filtering, paging and status updates work. If the Cloudflare Access UI uses a non-wildcard `/usage` path, extend it to `/usage*` to protect the new page.

## Existing database migration (one-time, before deployment)

Fresh bindings bootstrap the consolidated schema automatically. Existing legacy bindings require [0001_consolidate_review.sql](../migrations/crew-feedback/0001_consolidate_review.sql). This is an explicitly coordinated operation, not a runtime migration.

1. Verify exact-head CI, take a D1 backup / Time Travel bookmark, check schema and count feedback rows, review rows and orphan reviews (must be zero). Pause administrator status edits until rollout completes; public submissions may continue.
2. Apply the migration once to each existing legacy binding (including any independent preview binding before inbox testing). Do not re-run ALTER statements on an already migrated database. Verify row counts and that every old status and timestamp matches the corresponding new columns, and unreviewed feedback is still new with a null timestamp.
3. Deploy the consolidated code; verify the production deployment SHA, authenticated listing/filter/update, anonymous denial and public submission/rate limit. Keep administrator status edits paused apart from controlled acceptance checks until verified.
4. After verification, remove the legacy table with `DROP TABLE crew_feedback_review;`. Do not remove the feedback or rate-limit table. Resume normal status edits.

Rollback: before deploying old code again, recreate the legacy review table if removed (same original schema: feedback_id INTEGER PRIMARY KEY, status TEXT NOT NULL CHECK(status IN ('new','working','done')), updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP) and copy the current status and reviewed_at from feedback rows where reviewed_at IS NOT NULL using an UPSERT on feedback_id. Pause edits until rollback completes; never overwrite newer statuses with the old snapshot. Keep the added columns to avoid rewriting feedback IDs or content. Reconcile the legacy statuses again before a future forward deployment.

## Member attribution migration (0002, before deployment)

After exact-head CI, verify that the existing feedback binding already has the consolidated schema, count existing records, and apply [0002_feedback_member_identity.sql](../migrations/crew-feedback/0002_feedback_member_identity.sql) once to each existing feedback D1 binding. The single nullable column is backward-compatible with the old insert and no backfill is needed. Verify unchanged records and null historical IDs; after the verified deployment, test anonymous submission, a Google member with blank contact, a GitHub-only member, an explicit alternate contact, expired/spoofed sessions, admin-only listing and Telegram exclusion. The existing auth DB is read only; no cross-D1 foreign key or new persistent identifier is introduced. Rollback can leave the nullable column in place and revert code; do not discard feedback data.

## Optional Telegram notifications (owner only)

The submission API sends a **best-effort Telegram Bot message after a successful D1 insert**. The owner notification starts with “🔔 Koolo 收到新回饋” and includes the **full user-submitted feedback text** (up to 1,500 characters, preserving line breaks), the feedback reference, fixed category label, submitted source pathname (if present), and the fixed private inbox URL `https://koolo.app/usage/feedback` regardless of the submission host. The existing server-side owner authorization (Koolo administrator session or valid Cloudflare Access JWT) is unchanged. The **separate contact email field and account ID are never appended** (including verified account emails). However, personally identifying information typed directly into the message **will be forwarded as part of that message**. Do not forward raw IPs, API keys, headers, or other data not intentionally submitted as feedback. Telegram is a third-party service: the public feedback form shows a compact purpose and third-party processing notice, cautions against including sensitive information, and links to the full localized disclosure on `/privacy#feedback-privacy` describing Telegram forwarding, source pathname and account/contact handling. Telegram content is sent as plain text with no Markdown/HTML parsing or link previews. Notification failures do not turn a stored feedback into an error, do not retry automatically, and do not claim delivery to the visitor. Failures log only the feedback reference to server-side Cloudflare logs. No new D1 tables or public endpoints are required.

1. In Telegram, open the verified **@BotFather** and send `/newbot`. Copy the generated Bot Token. **Never paste the Token into a GitHub issue, client bundle, chat, or frontend configuration.**
2. Open the newly created bot's chat and press **Start**, or send `/start`. Bots cannot message users who have not started them.
3. Find your numeric personal `chat.id` with the official Telegram `getUpdates` API after sending a message to the bot (e.g. use a private terminal): `curl -s 'https://api.telegram.org/bot<YOUR_TOKEN>/getUpdates'`. In the response look for `result[].message.chat.id`. Keep the URL containing your Token out of browser histories and screenshots; replace `<YOUR_TOKEN>` locally, not in the repo. If a webhook is already set for the bot, `getUpdates` cannot be used until the webhook is removed.
4. In the **same** Cloudflare Pages project > **Settings > Variables and Secrets > Production**, add:
   - `CREW_FEEDBACK_TG_BOT_TOKEN` — **Secret**: BotFather token.
   - `CREW_FEEDBACK_TG_CHAT_ID` — **Secret**: your numeric personal chat ID (string of digits, potentially negative for groups).
5. Redeploy **Production** so the new secrets are available. Test a legitimate submission at `/feedback`; expect a normal FB receipt and one Telegram message including the complete feedback message, source pathname and link to `/usage/feedback`. Ensure the Access policy covers `/usage*` and that the inbox itself stays private.

If either secret is missing/invalid, or the runtime does not supply `context.waitUntil`, notifications remain disabled and feedback submission still succeeds. Notification HTTP failures are visible only in Cloudflare runtime logs. **Do not add either secret to `VITE_*`, GitHub source, localStorage, or a public /api response.**

Tests: `node --test tests/crew-feedback-telegram.test.js`.
