# Fortune book background delivery (Workers Free)

Existing paid orders and owner-authorized private book28 records remain the durable queue. No migration, additional table, R2 or Queue. Replace persistent daily lanes with independent short-lived Workflow instances: each claims one eligible report, advances its existing checkpointed chapters, then exits. Each Taipei day has 50 deterministic slot IDs; cron creates up to three unused slots when there are eligible jobs. Duplicate dispatch is idempotent. A slot may find no work due to concurrency; the cap is conservative. Unused capacity never rolls into the next day. Cloudflare Workflow concurrency remains 3 active executions.

An internal backgroundRun claim in existing progress JSON is acquired with D1 CAS, and the generating functions check the matching run ID before spending the provider key. Existing batch leases are unchanged. A crashed claim can be reclaimed after ten minutes without checkpoint activity and an expired batch lease. Explicit owner resume of failed reports removes the old run claim; automatic retries within the same workflow retain it. A retry uses a new slot, not a new report. Existing authorization, per-owner quota, paid order status, content validation and chapter checkpoints remain intact. No chart facts or generated content in Workflow step results.

Two automatic retries per book for transient or quality-check errors; opted-in chapter calls may rewrite a rejected page once within the existing provider deadline. Permanent errors stop. No new public endpoints. Old 10-page lab reports unchanged. Admin history refreshes every 15 seconds while a record is generating.

## Rollout and deployment

- Exact-head CI first; deploy the same merged source to the existing Worker, preserving paid Secret, D1, Analytics Engine, cron, workflow name and current activation timestamp. Pages deploys independently.
- Before retiring legacy daily lanes, inspect their steps and stop only when they are idle or their current batch has completed; existing D1 checkpoints are retained. New slot IDs cannot collide with the old ones. Account for admissions already consumed during the cutover day. Do not restart a legacy instance to apply new code; it is pinned to its original version.
- New independent instances use the new Workflow version. Verify an explicitly authorized existing report resumes and completes after closing the browser. Do not auto-requeue historical failed reports. Free CPU/step quotas still apply.
- Rollback: disable background dispatch using the existing activation switch, terminate active instances after their batch settles, then zero Pages activation and redeploy. No schema rollback or data deletion.

## Paid book immediate dispatch and owner recovery

- Set the production Pages service binding `FORTUNE_BACKGROUND` to the existing `koolo-fortune-background` Worker. Keep preview unbound, Workers.dev disabled, no public route, and the existing cron enabled.
- Only a newly verified paid notification requests immediate admission; duplicate/invalid receipts do not. The private service uses the same capped dispatcher as cron. Missing binding, timeout or admission failure leaves the durable paid row for cron.
- The owner bookshelf exposes a recheck after two minutes without progress and an expired batch lease; active claims cannot be taken over until ten minutes without a checkpoint. Requeue preserves chapters and uses a status/timestamp/content CAS to throttle duplicate requests. No new order, charge or provider call from Pages.
- Deploy the Worker and Pages from the merged source, preserving current rollout timestamp and secrets. Verify binding and actual admission on an authorized paid order, then verify the fallback with the binding absent. No direct public dispatch route.
