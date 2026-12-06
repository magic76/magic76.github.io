# Koolo production deployment Telegram notifications

Native Cloudflare Pages Alerts, project magic76-github-io, production only.
Events: EVENT_DEPLOYMENT_SUCCESS and EVENT_DEPLOYMENT_FAILED.
Generic webhook: https://koolo.app/api/ops/pages-deployment.
Leave the webhook Secret field blank. No new Pages environment variable is needed. Existing CREW_FEEDBACK_TG_BOT_TOKEN and CREW_FEEDBACK_TG_CHAT_ID are used unchanged.

Deploy the endpoint before enabling the alert policy, then verify a real production alert arrives in Telegram. The receiver ignores preview, started, and unrelated events. Delivery failure returns 502 rather than reporting success. Cloudflare retries may produce duplicate messages.

This is deliberately a public, unauthenticated notification endpoint: callers can forge matching events, flood the fixed owner chat, consume free request capacity, or disrupt Telegram delivery. Event filters are not authentication. The endpoint does not expose credentials or accept arbitrary destinations or unrestricted message text. Disable the notification service or block the route if abused. No optional authentication mode, GitHub merge gate, schedule, or new database.

Telegram link format: GitHub Build failure, timeout, action-required, and merged PR notifications include only associated PR links (none if no PR association is supplied); Pages terminal deployment notifications include only the Cloudflare deployment record URL, not the public site URL. Successful PR builds do not send a separate Telegram message; the merged PR notification confirms the merge, and the Pages notification independently confirms deployment. CI and merge gates are unchanged.

If the Pages alert itself supplies `data.commit_message`, the receiver uses its first line only when it matches the bounded Koolo squash-merge PR subject format and contains no link-like or control characters. Both terminal statuses retain the commit and deployment record. Absent or unsuitable metadata falls back to the original message. This is optional alert metadata, not a verified PR lookup: Cloudflare has not documented its availability in the webhook, and the existing public endpoint is unauthenticated. No additional API calls, secrets, database, storage, or scheduling.

## Production acceptance

After a normal squash merge, compare the merge notification and the real production Pages terminal notification using the merge commit SHA. If the native alert includes the PR subject, confirm that the title, CI identifier, and PR number match; otherwise record the SHA-only fallback. The deployment notification should contain only the deployment record link. Do not send a synthetic success alert or add infrastructure for this check.

For a single-commit acceptance PR, set the commit subject to the exact PR title (including the CI identifier): GitHub may use the commit subject rather than the PR title when squashing. Verify the deployed subject before interpreting a missing notification title as missing webhook metadata.
