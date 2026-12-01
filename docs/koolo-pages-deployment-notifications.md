# Koolo production deployment Telegram notifications

Native Cloudflare Pages Alerts, project magic76-github-io, production only.
Events: EVENT_DEPLOYMENT_SUCCESS and EVENT_DEPLOYMENT_FAILED.
Generic webhook: https://koolo.app/api/ops/pages-deployment.
Set a dedicated random 64-character lowercase hex secret in the webhook and the Pages production Secret KOOLO_PAGES_ALERT_SECRET; do not reuse any other credentials. Existing CREW_FEEDBACK_TG_BOT_TOKEN and CREW_FEEDBACK_TG_CHAT_ID are used unchanged. Never expose the secret or bot token in logs or source.
Deploy the endpoint before enabling the alert policy; verify unauthorized requests return 403, then verify a real production alert arrives in Telegram. The receiver ignores preview, started, and unrelated events. Delivery failure returns 502 rather than reporting success. Cloudflare retries may produce duplicate messages. No GitHub merge gate, schedule, or new database.
