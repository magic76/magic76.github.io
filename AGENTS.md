# Crew Teacher maintenance rules (Web portion of magic76.github.io)

These rules apply only to Crew Teacher code and related files under `web-spa/src/teacher/`, `web-spa/src/friends/`, `web-spa/src/live/`, `crew-live.js`, `features/teacher/`, and `contracts/crew-teacher/`. They do not change the release behavior for Crew Story, Crew Fortune, or the shared site.

## Koolo Lean Architecture (repository-wide, mandatory)

Read `docs/LEAN_ARCHITECTURE.md` before implementing or reviewing changes in any feature. Apply these principles to human and agent changes, including UX, SEO, learning and maintenance work.

- Performance first: eliminate unnecessary rendering, computation, network requests and startup work; measure before and after.
- Less code first: prefer deleting or replacing proven redundant code and reusing existing modules over adding parallel implementations or override layers.
- Preserve behavior, accessibility, security, data, translations, SEO, public URLs, device compatibility and cross-repo contracts. Never remove tests, content or safety checks to achieve a reduction target.
- Load on demand, keep one source of truth for business logic, and do not mount hidden retired UI. Preserve SSG/hydration and verify legacy/native consumers before removal.
- Track the exact head, production source LOC/bytes, bundle closures, browser metrics and regression evidence. A 100x hotspot improvement and 50% production source reduction are stretch goals, not claims or mandatory per-PR thresholds.
- Use small independent PRs, evidence-based removal candidates, explicit rollback plans, and the existing release authorization and quality gates. Do not lower a budget or weaken a test to pass.

## Repository-wide PR verification and follow-up

- Quality gates: read `docs/quality-gates.md`; run `npm run quality:setup` and `npm run hooks:install` in a fresh local clone. Before committing run `npm run verify:commit`; before pushing run `npm run verify:push` (or `npm run verify` for production-build changes). For API-only edits that cannot execute hooks, state that limitation and require the exact-head CI gate. Never bypass failures, add new lint suppressions, or claim skipped checks passed. Report actual commands and results, including pre-existing failures separately. Update `scripts/quality-plan.mjs` when changing test ownership.

This section applies to all changes in this repository, independent of the Crew Teacher-specific rules below.

### PR lifecycle and merge authorization

- A PR is not delivery. Track implementation, exact-head verification, authorized merge, and production deployment/acceptance separately. Start independent work from current master, avoid overlapping writes, and finish or hand off existing PRs before starting dependent work.
- Standing owner authorization (2026-11-29, approval of low-risk auto-merge rollout): newly requested ordinary same-repo frontend visual changes, copy, standalone self-study educational content and low-risk learning UI features (including reversible device-local completion marks, filtering and navigation), their focused tests, and non-policy documentation may use `auto-merge` without a second merge request when the scope is unambiguous and no separate acceptance is required. Record this standing authorization and the exact scope/head. The owner reaffirmed and expanded this narrow scope on 2026-11-30. Learning changes must not alter assessed course completion, unlocks, scoring, account sync, backend, sensitive storage, voice/Live, quotas, or shared contracts. It is prospective, not blanket approval of existing PRs. CI or repository-policy changes remain explicit per-PR release decisions. Any user-requested hold, review, or acceptance supersedes it. Runtime/Live, dependencies, workflows, repository policy, backend, payments, auth, secrets, permissions, migrations, production configuration and cross-repo contracts remain explicit per-PR release decisions.
- At PR creation, record the intended merge policy in the PR body and apply one of the following labels: `auto-merge` (explicitly authorized by the user or the narrow standing authorization above), `needs-review` (default, waiting for authorization or human acceptance), or `hold` (paused). `needs-fix` is an additional status for blocked CI/conflicts, not merge authorization. Record the actual user authorization, scope, head SHA, and required acceptance in the PR body or a PR comment; never invent authorization. Do not retroactively authorize old PRs solely from their age, title, or author. If labels are unavailable, use an explicit policy marker in the body/comment and notify the user; do not merge on ambiguous metadata.
- On user authorization to merge, update the PR policy immediately (including when CI is pending); remove superseded policy labels only when the user has explicitly resolved the prior hold or review requirement. A hold, draft, required human/Muse acceptance, contradictory labels, unresolved review, or missing authorization always blocks automatic merge. User requests to stop or review first override earlier authorization. Sensitive changes (payments, auth, secrets, migrations, permissions, production configuration, cross-repo contracts) require explicit scope-specific release/acceptance approval; do not treat generic automation approval as permission.
- Verify the current head SHA, base, mergeability, required workflows/checks and actual job/step outcomes against the current quality rules. Pending, cancelled, skipped required checks, missing runs, new test failures, unresolved reviews and unknown status block merge. Existing baseline failures must be identified by actual exact-base comparison; no bypass, stale green checks, or invented local/browser acceptance. Re-read the head and authorization before merging; use a SHA-guarded squash merge. If the head changes, invalidate old verification and reconfirm authorization covers the new scope; materially changed scope requires renewed authorization.
- Prefer GitHub native auto-merge only when repository settings allow it, all required protections enforce these gates on the latest head, the intended merge method is supported, and no additional acceptance or hold is outstanding. If these conditions cannot be verified, the originating development session must independently validate all gates before a SHA-guarded squash merge. Never enable native auto-merge on an unapproved PR.
- For a newly authorized PR, hand off to GitHub native auto-merge before ending the response only after effective master protection, applicable trusted required checks and squash method have been verified. Confirm GitHub accepted the per-PR request; record its exact head and distinguish queued from merged. If protection is absent or unverified, do not enable native auto-merge; report the blocker and use the existing exact-head verified squash procedure. `merge-ci-ready` and `merge-ready` are informational until the documented rollout is accepted; neither is release authorization.
- No hourly PR Manager dependency. The originating development session owns its PR through review, exact-head CI and authorized merge or confirmed event-driven handoff. The separately accepted, opt-in event handoff may process a narrowly eligible exact-head owner command before CI completes, only after the environment/token and pilot are verified (docs/merge-ready-rollout.md). It never grants standing authorization to a new head. If inactive or blocked, report actual state and use the existing SHA-guarded manual path. Native auto-merge still requires verified enforcement. Do not schedule new recurring or per-PR polling tasks.
- Investigate CI failures against the base branch. Correct clearly attributable regressions on the original branch only within the approved scope; mark `needs-fix`, verify the new exact head, then clear it only after resolution. Never force-push, silently resolve semantic conflicts, bypass reviews, or repeatedly re-run without diagnosis. For conflicts or unsafe fixes, report the specific blocker and retain the PR.
- After merging, verify GitHub reports merged and the merge SHA; then verify deployment and the relevant online version/behavior where possible. Record each phase separately; never say deployed or accepted solely because a PR merged. Notify the user of merged/deployed results, newly blocked work, or required decisions; no routine green/pending spam.
- In every handoff or final response, report the PR link, head SHA, checks performed/pending, merge policy, and merge/deployment status. Do not merge without explicit scope-specific or applicable standing owner authorization; CI success alone is not authorization.


### Fast-path verification (P0)

- Crew SPA CI runs on every PR and selects its mode from the exact diff using a classifier from the trusted base. Only ordinary documentation-only Markdown and unchanged-structure English phrase catalog string edits can use fast paths; all other changes, including CI/policy, tests, styles, runtime, security and mixed paths, use full verification. Docs run diff whitespace and pinned secret scanning. Phrase edits retain lint, secrets, typecheck, translation and regression tests; only the primary production build and bundle check are omitted. Master publishing is unchanged. Require positive classifier/fast-path evidence rather than treating arbitrary skipped checks as success.
- Local hook requirements and explicit release/acceptance authorization remain unchanged. Fast path is not merge authorization.

### Native auto-merge rollout (conditional low-risk authorization)

- Repository Auto-merge is enabled. Native per-PR auto-merge is permitted for the narrowly authorized low-risk scope only after branch protection, trusted required-check source and coverage of every applicable gate, squash merge method, approval revocation, and master publishing compatibility have been independently verified. Until then, the originating session uses exact-head verified SHA-guarded squash merges for authorized PRs; never enable auto-merge with unprotected master. Do not require the shadow status before its documented acceptance criteria are met. Do not silently bypass or weaken a required gate.
- The observer is informational and cannot merge. Its separate opt-in event handoff job reuses the same trusted assessment and may squash only after documented pilot acceptance and current exact-head authorization. The observer evaluates explicitly scoped low-risk same-repo UI/docs changes and exact-head owner commands, checks applicable CI, and fails closed on unsupported workflow triggers, unknown external checks, and missing evidence. Do not add it as a required check during the shadow pilot; out-of-scope PRs are still handled under the existing policy.
- A machine-readable owner comment `/merge-ready <40-character head SHA>` is permitted only after actual user authorization and any required acceptance; `/merge-hold <head SHA>` revokes the pilot approval. Never fabricate authorization or assume an old comment covers a new head. See `docs/merge-ready-rollout.md`.

## Crew Teacher-specific maintenance

- Android `magic76/crew-teacher` is the behavioral contract owner: `contracts/crew-teacher/v1.json` on Android `main`.
- Web keeps the same JSON file as a snapshot. Run `node scripts/verify-teacher-contract.cjs --upstream` to check code anchors and agreement with Android `main`. A copy of the contract without matching implementation is not enough.
- If you modify role behavior, natural chat, language selection, memory consent, reconnection, curricula, or Gemini Live control flow, check the Android implementation and update the cross-platform contract plus regression tests as needed.
- Preserve Friend vs Teacher boundaries, language-lock across reconnect, memory opt-out, evidence-based memories, and scenario/roleplay immersion. Do not change these to satisfy snapshot tests.
- Merge the Android canonical contract PR first, then the Web parity PR; the Web CI intentionally verifies against Android `main`.
- There is no cross-repo write token or silent mirroring. The scheduled workflow only detects drift. Never trigger Android Play AAB from a Web change.
- Web release still goes through existing Crew SPA / Cloudflare Pages workflows.

Full matrix and coordination process: https://github.com/magic76/crew-teacher/blob/main/docs/TEACHER_MAINTENANCE.md
Local Web parity background: `docs/APP_PARITY.md`.

## Shared payload and event contracts (P1)

- Read `contracts/crew-teacher/interfaces/v1.json` and `docs/SHARED_CONTRACTS.md` for role IDs, Shorts feed, friend-topic scope and logical Live/game events. Android `main` owns the canonical copy; Web mirrors it.
- Run `node scripts/verify-teacher-interfaces.cjs` alongside the existing behavior verifier. Shared changes need a canonical Android PR then a synchronized Web PR; update the contract and regression tests rather than improvising incompatible payloads.
- The event envelopes are **design-level fixtures**, not a claim that current Gemini Live/WebSocket code emits them. The role and real Shorts-feed checks are enforced today.
- For private cross-repository comparisons, configure the optional read-only `CREW_CONTRACT_READ_TOKEN` secret in the Web repository. An unauthenticated SKIP is not a parity pass.

## Crew Shorts editorial and photo production

For Crew Shorts images, captions, post imports, generator, review and publishing flows, read `.agents/skills/crew-shorts/SKILL.md` before working. It defines the canonical 16-Friend roster, identity verification, human review, and safe Pages publication. Do not infer that editing approved content authorizes paid image generation or automatic publishing.
