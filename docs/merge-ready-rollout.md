# Build-first merging

The release policy is in AGENTS.md. Existing Crew SPA build CI is the automatic merge decision. Existing lint, selected regressions, typecheck, build, fast paths and publishing are unchanged. Separate specialized checks remain available; keep high-risk or separately accepted changes under review until applicable validation passes.

## Current operation

- The existing workflow file now runs one trusted-master handoff on completed successful PR builds or late label/ready events. It checks the current PR, explicit hold/review, latest exact-head associated SPA build, and sends one SHA-guarded squash request. A newer master commit by itself is not a blocker; actual conflicts are.
- No `merge-ready` or `merge-ci-ready` statuses are produced. No owner SHA command is required. Old informational statuses may remain visible on old commits. No extra policy-test workflow: the focused handoff tests are selected by the existing quality plan.
- Ordinary same-repository PRs are eligible even without labels. `auto-merge` is optional metadata. Create high-risk or acceptance-gated PRs as drafts from the outset, apply `hold` or `needs-review` before marking ready, and keep the blocking label until approval. Preserve existing acceptance requirements during rollout.
- Reuse the repository variable `KOOLO_EVENT_MERGE=on` and master-only `koolo-merge` environment secret `KOOLO_MERGE_TOKEN` (short-expiry repository-scoped Contents read/write PAT). The existing `pilot:<number>` mode still works. Never use the token from PR code or log it. GitHub's built-in token is not a merge fallback because downstream events can be suppressed.
- To pause automation, delete the variable and cancel queued/running jobs. To pause one PR, add `hold` and cancel any active handoff. A last-instant concurrent label/review change is not atomically locked by the merge REST API; the exact head is guarded. There is deliberately no strict base freshness gate. Manual dispatch can retry a specific PR, without bypassing its build or authorization.
- Native Auto Merge remains deferred: master is unprotected and existing generated publishers push directly. Do not enable blanket protection or bypass it. The existing staging mechanism remains available; no publisher changes in this PR. Replace the event handoff only when native protection works with publishing.

## Future release gate

At higher traffic, add a staging environment and production acceptance after merge. Keep the build-first merge workflow simple. Merge success and deployment success are distinct.
