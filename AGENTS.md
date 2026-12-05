# Koolo Web repository and Crew Teacher maintenance rules

Start with [README.md](README.md), [architecture](docs/ARCHITECTURE.md), and [feature navigation](docs/FEATURES.md) for current repository context. Sections marked repository-wide and the repository-wide PR lifecycle apply to the entire repository. The Crew Teacher-specific maintenance rules apply only to Crew Teacher code and related files under `web-spa/src/teacher/`, `web-spa/src/friends/`, `web-spa/src/live/`, `crew-live.js`, `features/teacher/`, and `contracts/crew-teacher/`. They do not change the release behavior for Crew Story, Crew Fortune, or the shared site.

## Koolo Lean Architecture (repository-wide, mandatory)

Read `docs/LEAN_ARCHITECTURE.md` before implementing or reviewing changes in any feature. Apply these principles to human and agent changes, including UX, SEO, learning and maintenance work.

- Performance first: eliminate unnecessary rendering, computation, network requests and startup work; measure before and after.
- Less code first: prefer deleting or replacing proven redundant code and reusing existing modules over adding parallel implementations or override layers.
- Preserve behavior, accessibility, security, data, translations, SEO, public URLs, device compatibility and cross-repo contracts. Never remove tests, content or safety checks to achieve a reduction target.
- Load on demand, keep one source of truth for business logic, and do not mount hidden retired UI. Preserve SSG/hydration and verify legacy/native consumers before removal.
- Track the exact head, production source LOC/bytes, bundle closures, browser metrics and regression evidence. A 100x hotspot improvement and 50% production source reduction are stretch goals, not claims or mandatory per-PR thresholds.
- Use small independent PRs, evidence-based removal candidates, explicit rollback plans, and the existing release authorization and quality gates. Do not lower a budget or weaken a test to pass.

## Database and Worker complexity approval (repository-wide, mandatory)

- Before adding, modifying or removing any database resource, schema, table, column, index, trigger, migration, persistent data model, or bulk/manual data operation, obtain explicit scope-specific approval from the project owner. The same rule applies to new or modified Cloudflare Workers, Worker code, routes, bindings, schedules, configuration and deployment architecture, including deletions and replacements.
- Before implementing or changing these resources, explain the requirement, affected resources, why existing functionality cannot be reused, the simplest viable alternative, expected complexity, operational cost and maintenance impact. If no new resource or schema change is needed, prefer reuse or a simpler implementation. A general feature request does not imply approval for database or Worker changes.
- Wait for the owner's approval of the proposed scope before editing the relevant code/schema or executing the change. An already explicitly approved scope may proceed without repeated confirmation; material scope changes require renewed approval. Normal runtime reads/writes that follow an unchanged approved design and read-only inspection do not require approval per operation.
- Do not add speculative tables, Workers, abstraction layers, background jobs, synchronization or configuration options merely for future flexibility. Keep CI and production verification requirements intact.

## Paid Gemini credential isolation (repository-wide, mandatory)

- All customer-paid Gemini workloads, including purchased fortune books and paid voice time and their AI follow-ups, must use the dedicated server-side `KOOLO_PAID_GEMINI_KEY` Secret from a separate billed Google Cloud project. Free trials continue using the existing guest credential configuration; BYOK continues using the user's own credential. Admin-only existing acceptance labs remain unchanged until explicitly migrated.
- Determine paid access and available entitlement on the server before spending the paid credential. Never choose the paid key based solely on a browser flag, expose the long-lived key to the client, or fall back between paid, guest, and BYOK credentials. For Live sessions issue only appropriately scoped, short-lived ephemeral tokens after authorization. Fail closed if the paid credential is unavailable; preserve paid orders and support retry without duplicate charge or entitlement deduction.
- Keep one paid credential configuration rather than per-product settings. Configure it as a Cloudflare Secret only in the runtime that actually requires it; never use `VITE_*`, source code, logs, or public responses. Do not introduce unused routing code, new database schema, Worker, queue, or scheduler just to prepare for future paid features. Apply the existing database/Worker scope approval rules before any such changes.

## Repository-wide PR verification and follow-up

- Quality gates: read `docs/quality-gates.md`; run `npm run quality:setup` and `npm run hooks:install` in a fresh local clone. Before committing run `npm run verify:commit`; before pushing run `npm run verify:push` (or `npm run verify` for production-build changes). For API-only edits that cannot execute hooks, state that limitation and require the exact-head CI gate. Never bypass failures, add new lint suppressions, or claim skipped checks passed. Report actual commands and results, including pre-existing failures separately. Update `scripts/quality-plan.mjs` when changing test ownership.

This section applies to all changes in this repository, independent of the Crew Teacher-specific rules below.

### Build-first PR lifecycle (2026-11-30)

- One PR per independently reviewable change. Start from master. Ordinary requested development is authorized for automatic squash merge by default, even with no labels. The `auto-merge` label is optional metadata only. No extra owner SHA comment, opt-in label, or repeated authorization for unchanged ordinary scope.
- Explicit user pause, human/Muse acceptance, or requested changes must remain paused. Create such PRs as drafts from the outset or apply `hold`/`needs-review` before making them ready; remove the blocking label only when acceptance is resolved. Payments, authentication, secrets, permissions, migrations, production configuration, CI/repository policy and cross-repo contracts require explicit scope-specific approval and relevant verification; create them as drafts until the blocking label is applied and keep the label until approval. Never rely on an absent `auto-merge` label to pause. Preserve existing explicit acceptance requirements during rollout. A material scope change requires renewed approval where applicable.
- The existing Crew SPA build is the automatic merge decision. Keep its lint, secrets, typecheck, i18n, selected regression and build gates. Do not introduce new regression failures. Existing fast paths remain unchanged. Do not add PR branch-name-specific checks; use the existing changed-path regression map and explicit preview workflows. Other special validation remains available for relevant high-risk work; when it is necessary for acceptance, retain `needs-review` until it passes. Do not make another observer re-evaluate all CI jobs.
- For authorized ordinary PRs, the existing event-driven handoff merges the exact successful head with squash. No forced base synchronization merely because master advanced; conflicts and CI failures remain for the originating agent to fix. Use `needs-fix` as a diagnostic label, not a second gate. Never force-push or bypass a failing build. No PR Manager, SHA approval command or additional status gates.
- The trusted master handoff uses the existing master-only environment token and `KOOLO_EVENT_MERGE=on`; manual dispatch is available for recovery. When the handoff is unavailable, an agent may verify the actual build and perform an authorized exact-head squash. Native Auto Merge can replace this handoff later after publisher-compatible protection is proven; do not run two independent merge systems.
- Verify merged SHA and deployment separately. Report actual CI and deployment status, not an assumed success. In the future, add a staging/release acceptance gate between master and production when traffic warrants it, rather than adding more merge gates.

### Muse CI repair handoff (external scheduled monitor)

- For each ChatGPT-originated PR, generate a unique uppercase identifier `KOOLO_CI_YYYYMMDD_<8 hexadecimal characters>` (ASCII underscores, exactly 8 random hexadecimal characters, date in Taiwan time, Asia/Taipei). Output the full identifier in a user-visible formal reply in the original development conversation **before** opening the PR; do not call the PR creation tool until this reply has been sent. Append it to the PR title as `[<identifier>]`, after the human-readable feature title. **After** creating the PR, output the same full identifier, PR number, and PR link again in a user-visible formal reply, even if CI later fails or tool execution is interrupted. Keep the suffix unchanged across pushes and title edits. Use a new identifier for each PR; do not reuse it in other conversations. Do not use public ChatGPT share links.
- Muse's external schedule monitors open PRs and their current Crew SPA build result. For a failed exact head, Muse extracts the title suffix, searches ChatGPT history for that exact identifier, opens the original conversation, and sends the PR URL, failed CI URL, and head SHA. No GitHub email, new workflow, secrets, or additional repository scheduler are required. Existing Telegram notification behavior stays unchanged.
- On a Muse repair request, recheck the current PR and exact failed head before editing. Skip closed, merged, draft, hold, needs-review, stale or already successful heads. Fix only the original authorized scope, run relevant checks, and push to the same PR. Never weaken CI or bypass merge policy. Do not open a new PR for the same repair. Muse should deduplicate by repository/PR/head SHA and stop after at most three repair requests per PR, escalating unresolved failures to the owner. If Muse cannot reliably determine the prior attempts or uniquely locate the original conversation, escalate instead of guessing.

## Crew Teacher-specific maintenance

- Android `magic76/crew-teacher` is the behavioral contract owner: `contracts/crew-teacher/v1.json` on Android `main`.
- Web keeps the same JSON file as a snapshot. Run `node scripts/verify-teacher-contract.cjs --upstream` to check code anchors and agreement with Android `main`. A copy of the contract without matching implementation is not enough.
- If you modify role behavior, natural chat, language selection, memory consent, reconnection, curricula, or Gemini Live control flow, check the Android implementation and update the cross-platform contract plus regression tests as needed.
- Preserve Friend vs Teacher boundaries, language-lock across reconnect, memory opt-out, evidence-based memories, and scenario/roleplay immersion. Do not change these to satisfy snapshot tests.
- Merge the Android canonical contract PR first, then the Web parity PR; verify upstream parity explicitly for shared contract changes. Ordinary Web CI checks the local versioned snapshot and implementation only; the scheduled cross-repo workflow detects remote drift.
- There is no cross-repo write token or silent mirroring. The scheduled workflow only detects drift. Never trigger Android Play AAB from a Web change.
- Web PR verification uses Crew SPA build; Cloudflare Pages independently builds and deploys master. Never push generated SPA assets from CI.

Full matrix and coordination process: https://github.com/magic76/crew-teacher/blob/main/docs/TEACHER_MAINTENANCE.md
Local Web parity background: `docs/APP_PARITY.md`.

## Shared payload and event contracts (P1)

- Read `contracts/crew-teacher/interfaces/v1.json` and `docs/SHARED_CONTRACTS.md` for role IDs, Shorts feed, friend-topic scope and logical Live/game events. Android `main` owns the canonical copy; Web mirrors it.
- Run `node scripts/verify-teacher-interfaces.cjs` alongside the existing behavior verifier. Shared changes need a canonical Android PR then a synchronized Web PR; update the contract and regression tests rather than improvising incompatible payloads.
- The event envelopes are **design-level fixtures**, not a claim that current Gemini Live/WebSocket code emits them. The role and real Shorts-feed checks are enforced today.
- For private cross-repository comparisons, configure the optional read-only `CREW_CONTRACT_READ_TOKEN` secret in the Web repository. An unauthenticated SKIP is not a parity pass.

## Crew Shorts editorial and photo production

For Crew Shorts images, captions, post imports, generator, review and publishing flows, read `.agents/skills/crew-shorts/SKILL.md` before working. It defines the canonical 16-Friend roster, identity verification, human review, and safe Pages publication. Do not infer that editing approved content authorizes paid image generation or automatic publishing.
