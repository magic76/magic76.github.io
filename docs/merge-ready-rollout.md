# Native auto-merge rollout: conditional low-risk policy

## Current state

The repository owner enabled Allow auto-merge and squash merges. That setting does not protect master or enable native auto-merge on a particular PR. The existing AGENTS.md rules, quality gates, and master push/publishing workflow remain authoritative. This PR does not change any of them, enable native auto-merge on a PR, create production resources, or merge anything.

## Owner setup and current blocker (2026-11-29)

The owner approved the low-risk rollout. API inspection reports master `protected: false`, no required status checks and no repository rulesets; the installation gets HTTP 403 on the branch-protection endpoint and cannot write repository protection settings. PR #1109 has no per-PR auto-merge request. Native automation remains disabled until protections are actually validated.

The existing master publishers (`crew-spa.yml`, `crew-shorts-pages.yml`, `crew-briefing-daily.yml`, `crew-shorts-daily-generate.yml`) directly push generated commits. Do not turn on a blanket require-PR or non-bypass status policy without a tested publisher migration or tightly scoped trusted publishing bypass. Do not grant a blanket administrator/agent bypass as a substitute.

The intended required baseline is the always-running Crew SPA build / build check from GitHub Actions, with full and fast-path behavior confirmed. This alone does not cover every conditional workflow or protect against edits to the gate. Before native activation, verify trusted enforcement of all applicable checks for eligible PRs and review freshness, the squash method, and a safe cancellation path. Keep the shadow observer informational until the acceptance criteria below are met. The owner must configure repository settings with appropriate administration access, then the agent must re-read the effective protection and verify a pilot PR. While blocked, newly authorized low-risk work may be merged by the originating agent after exact-head verification using the existing SHA-guarded method; no extra confirmation is needed for qualifying new tasks under AGENTS.md. Existing PRs are not retroactively authorized by this document.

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

## Stage 2: separate CI evidence from release approval (2026-11-30)

The observer additionally emits **merge-ci-ready** for an open same-repository master PR, irrespective of auto-merge labels or owner approval. This is an informational CI evidence status, not a merge authorization. The existing **merge-ready** status retains its narrow authorization and acceptance checks. Neither status is a required check yet. Explicitly recognize the Shorts PR validate job and its intentionally skipped push-only publish job; other unexpected skipped jobs still fail closed. Shared open PR head SHAs cannot receive a successful CI evidence verdict.

Owner setup sequence (do not activate protection prematurely):

1. Keep Allow auto-merge and Allow squash merging enabled in Settings > General > Pull Requests. The connector currently cannot select the native merge method explicitly; before pilot verify the actual method is SQUASH, or make squash the only allowed merge method after confirming compatibility with other workflows.
2. After this PR is reviewed and merged, observe both statuses on a manual PR and a narrowly authorized test PR. Verify actual base/head, workflow inventory, missing/skipped checks, shared heads, scope changes and status revocation. A CI-green manual PR must not require auto-merge authorization to obtain CI evidence.
3. Before activating a master ruleset, migrate the four direct-push publishers to a separately reviewed publishing architecture or a narrowly scoped dedicated publisher identity with verified bypass. Do not allow the general Actions/agent identity to bypass branch protection. Test publication and rollback first.
4. In Settings > Rules > Rulesets, configure master protection with PR required, strict up-to-date trusted checks, and no general bypass only after publisher compatibility and real CI evidence are proven. Do not select either informational context as required until its source, freshness, review/revocation behavior and all-path coverage are proven. Do not replace existing safeguards.
5. Verify the effective rules and native per-PR squash handoff on one authorized low-risk PR; ensure the master push deployment actually runs. If any check cannot be verified, keep native auto-merge off and retain the existing manual/exact-head path. No polling task is introduced.

The observer still has known rollout blockers (base advancement, event delivery, commit-status freshness, external checks and authorization revocation races). Separating the contexts does not resolve them or make native auto-merge safe today.
