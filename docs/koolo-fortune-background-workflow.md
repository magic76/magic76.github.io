# Fortune book background delivery (Workers Free)

Existing paid orders and owner-authorized private book28 records are the queue. No migration, R2, additional queue, payment callback or database. Legacy 10-page lab reports remain resumable as before. Three Taipei-day lanes share one Workflow class, with maximum admissions 17/17/16, one book per lane at a time. The scheduled Worker ensures deterministic daily instance IDs every five minutes. A skewed UUID distribution can queue work until the next day below 50 admissions; this conservative cap avoids a quota table. New work is picked up within approximately one five-minute idle interval when a lane has capacity. Existing requests older than activation require explicit authenticated resume. Verified payment must still be paid at every checkpoint; refunds retain existing safeguards. Two automatic retries per book for transient or quality-check errors, bounded lease waits. Opted-in book28 chapter calls can rewrite rejected prose once within their existing provider deadline; strict validation and saved chapter checkpoints remain unchanged. No AI text or chart facts in Workflow step results and no public Worker endpoint.

## Rollout: stay disabled until acceptance

1. Deploy via Wrangler >=4.127.0 from workers/fortune-background. Timestamp 0 keeps cron inert.
2. Set existing paid key in the new Worker with `npx wrangler secret put KOOLO_PAID_GEMINI_KEY`. Never read or expose the existing Pages Secret. The worker binds the existing crew_usage Analytics Engine dataset, without a new dataset.
3. Verify exact-head CI and run isolated fictional-data Workflow smoke. Confirm Free CPU (10 ms/step), retry/replay, refund and owner isolation, concurrency, actual browser-close delivery. Do not use real paid orders.
4. Set the same positive Unix activation timestamp in Worker and Pages production, Worker first. Confirm cron and D1 progress; no public purchase flag change.
5. Roll back: set Worker timestamp to 0 and terminate running lanes, then remove/zero Pages timestamp and redeploy. Existing checkpoints remain resumable.

Free plan hard limits apply. Maximum 50 admissions, not a promise of 50 completions. A lane with fatal runtime failure is not restarted with a fresh daily quota; remaining jobs can resume next Taipei day or via operator recovery. Existing chapter/model pipelines and daily admin quota remain unchanged.
