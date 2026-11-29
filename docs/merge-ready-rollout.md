# Native auto-merge rollout: P0 shadow observer

## Current state

The repository owner enabled Allow auto-merge and squash merges. That setting does not protect master or enable native auto-merge on a particular PR. The existing AGENTS.md rules, quality gates, and master push/publishing workflow remain authoritative. This PR does not change any of them, enable native auto-merge on a PR, create production resources, or merge anything.

## Shadow behavior

- `Merge readiness shadow` runs from trusted master on PR events, owner approval/hold comments, existing PR workflow completion, or manual dispatch. It reads GitHub metadata and workflow files; it does not check out or execute PR head code. Its token has read access plus commit-status write only; it has no contents-write or PR-merge permission.
- It publishes the informational commit status `merge-ready` to the exact evaluated head, with an Actions run link. It is not a required check in this phase. Failed or pending shadow status does not alter existing release policy.
- A pilot candidate must be an open, same-repository PR targeting master, with `auto-merge` and no conflicting policy labels, no outstanding review, and a current owner-authored `/merge-ready <40-character head SHA>` comment. Record that command only after actual user authorization and all necessary acceptance. `/merge-hold <head SHA>` revokes it. Earlier natural-language authorization remains valid for the originating development session, but is not automatically converted into a machine command.
- The pilot is intentionally narrow: ordinary frontend UI, associated tests, and documentation. Renames, worker/backend, payment/auth, Live/voice, contracts, build/CI changes, unknown paths and sensitive names remain on the existing manually verified release path. A path allowlist is not proof of semantic safety: the person issuing approval still reviews scope.
- The observer mirrors the existing PR workflow path filters, including the always-triggered SPA workflow and the separate Shorts, quality debt, full regression and native lab workflows. It checks the trusted workflow inventory and fails closed on unsupported triggers or drift. It requires exact head/base/PR association, latest run/attempt success, actual essential SPA steps, and no unexplained external status or check. A missing applicable run is not a pass. Existing branch-specific steps remain enforced by the existing workflows.
- The dedicated read-only `Merge readiness policy tests` workflow runs regression tests against the PR head. The quality-plan mapping also selects those tests for changes to the policy and workflows. No runtime dependencies or production app code are changed.

## Acceptance before enforcement

1. Merge this implementation via the current, authorized process after reviewing its exact-head CI. Do not require `merge-ready` or enable native auto-merge yet.
2. In Actions, run **Merge readiness shadow** using a low-risk authorized test PR. Issue the exact-head command only after verifying the user authorized that PR. Confirm the published context belongs to the correct commit and verify the following behavior:
   - authorized current head and all applicable checks successful -> shadow success;
   - absent authorization, hold, draft, unresolved review, failed/skipped required step, missing run or unknown external failure -> no success;
   - new head invalidates the previous command; ordinary documentation-only change completes the SPA workflow through its lightweight validation path;
   - PR with multiple applicable workflows cannot pass on only one green run;
   - shared infrastructure preview failure is not silently treated as success.
3. Check real API evidence: the workflow run must expose the PR association and base SHA, job/attempt and checks. Some event payloads/commit status APIs may omit details; if so, improve the observer before rollout, do not weaken the gate by assuming a pass.
4. Verify status refresh on owner command edits/deletions, label changes, draft/review changes, base updates and CI reruns, including simultaneous events. P0 does not guarantee atomic revocation, review-submission refresh or per-PR isolation when multiple PRs share a commit SHA; a commit status may be stale. Resolve these limitations or use a trusted required-workflow/check architecture and a safer merge strategy before enabling native auto-merge. No label alone authorizes a merge.
5. Design the required-check policy for *all* paths, including sensitive/manual PRs and Markdown-only PRs. A blanket required shadow check would block out-of-scope releases. Preserve the master-generated crew-app publishing commits and avoid making path-filtered jobs permanently pending. Confirm trusted check source and strict branch protection/review settings, and that the selected native merge method is squash. Only the owner can activate repository rules if the connector lacks access.
6. After the above are proven, activate a single low-risk pilot PR. Preserve a documented way to disable pending native auto-merge before revoking authorization or changing scope; a delayed status update alone is insufficient. Use exact-head verified, authorized squash merges in the originating development session until the pilot is successful; no hourly PR Manager dependency.

P0 is an implementation and observation phase, not a claim that autonomous merging is production-ready. No Cloudflare preview configuration is changed.
