# Koolo test infrastructure audit

Status: **in progress** (2026-11-19). This document records verified findings only; a full inventory, measured baseline, CI workflow dependency graph, and complete test run are **not yet available**.

## Verified sources
- `package.json`: `npm test` invokes `node --test tests/*.test.js tests/*.test.mjs`; separate commands exist for `check:web`, `check:i18n`, `build:cloudflare`, `test:cloudflare`, and `check:bundle`.
- `tests/crew-usage.test.js`: the Souls anonymous-funnel test executes the actual Pages Functions handler using a mocked Analytics Engine, asserts permitted event/detail combinations, checks rejection of private event data, and also greps the frontend production-host allowlist.
- `functions/api/usage/event.ts`: allows `www.3sssi.com`, `3sssi.com`, `koolo.app`; rejects unknown hostnames and cross-origin requests.
- `web-spa/src/analytics/usage.ts`: its production gate includes the same three hostnames.

## Confirmed failure mechanism

The Souls test previously asserted that the frontend source contained the exact two-element hostname array `["www.3sssi.com","3sssi.com"]`. After adding `koolo.app`, that source-grep assertion no longer matched, despite both the frontend and server now supporting the new production hostname. This is a stale implementation-specific assertion, not evidence that Souls event ingestion broke.

**First repair:** retain the functional allowlist and privacy checks, accept the current production hostnames, and explicitly reject unapproved hostnames. No production code or UI is changed. The security contract remains blocking; this test should not be skipped solely because a PR touches another area.

## Provisional risk classification

| Check | Proposed tier | Reason |
| --- | --- | --- |
| TypeScript typecheck, production build | P0 | Shipping correctness |
| Cloudflare API authentication, origin, privacy, event contracts | P0 | Security and data-integrity invariants |
| Chat and Live connection lifecycle | P0 | Core user journeys |
| Feature-local deterministic tests | P1 | Changed-area gating, with dependency expansion |
| Expensive cross-feature and browser regression | P2 | Scheduled and manually runnable |
| Exact JSX/component-name/source-fragment assertions | P3 review | Replace with behavior, integration, or stable structural checks before removal |

## Required follow-up before adopting selective PR testing

1. Enumerate every `.github/workflows/` file and every test file, read the assertions, and count cases and source-grep/AST/behavior classifications.
2. Collect baseline timings from actual CI jobs and local executions, including master versus PR results.
3. Implement conservative changed-file impact mapping, covering renames, deletions, shared modules, dependency lockfiles, test infrastructure and workflow edits; unknown changes run the full suite.
4. Keep a stable always-required aggregate status and ensure branch protection references that check before replacing the existing required checks.
5. Parallelize independent build, typecheck and test jobs; collect results even when one fails.
6. Re-run the entire suite and document measured before/after timings and the exact count of replaced brittle assertions.

**Evidence limitations:** no full suite execution or timing measurements have been performed in this audit phase. Do not interpret this document as a completed repository-wide review.

## Follow-up PR: independent full regression

The existing `.github/workflows/crew-spa.yml` has a single `build` job. Typecheck, the always-on usage analytics test, and the Web build are sequential steps: a failure in analytics prevents the build and bundle checks from running. Several feature-specific checks use `contains(github.event.pull_request.head.ref, ...)` and therefore select tests based on branch naming, not changed paths; this must not be treated as reliable impact analysis.

The first incremental CI architecture change introduces `.github/workflows/koolo-full-regression.yml`, scheduled nightly at 19:17 UTC and available via `workflow_dispatch`. It runs the entire existing Node test suite, TypeScript and locale checks, and Cloudflare build/deployment/bundle checks in three independent parallel jobs. This preserves the existing PR-required `build` check without modifying branch protection or silently changing its meaning.

This is **not yet** changed-area PR selection or an optimized PR fast lane. Do not mark those tasks complete until path/dependency analysis and required-check migration are validated. Full regression durations and test counts must be recorded from actual Actions runs after this workflow is enabled.

## 2026-11-29 regression repair evidence (PR #1114)

The current **19:38 Taipei** full regression from run [46258164550](https://github.com/magic76/magic76.github.io/actions/runs/46258164550), based on master `5a436bca`, reported **89 failed, 1,907 passed, 28 skipped (2,024 tests)**. Earlier morning failures on `c4f8ff29` are not a valid comparator.

This repair branch distinguishes **actual safety/routing defects** (oversized TeacherBoardPage, non-application English BaZi CTA, potential native-search WebSocket tool leakage) from **stale source-shape assertions** (extracted teacher prompts, stored-language friend IDs, updated marketing SEO titles, route-loaded feedback catalogs, activity-based home resume, story interrupt and Fortune follow-up). Tests must retain behavioral invariants; tests are not deleted or skipped, and the TypeScript/first-load/contrast/particle budgets stay unchanged.

The particle renderer still emits **1,500 primary cores** on desktop. Six glints use two additional narrow `fillRect` calls each, so full context calls total 1,512. The revised test checks the 1,500 primary rectangles separately and does not raise the rendering budget.

**Verification remains pending on the exact PR head until CI jobs complete.** This documentation change intentionally triggers the existing `Koolo full regression` pull-request workflow so that all 2,024 tests, TypeScript/i18n checks and Cloudflare bundle/deployment contracts run against this proposed fix before any merge.

## 2026-12-01 — Primary section lazy-loading regression (#1216)

The four top-level destination pages now have independent route entrypoints (Chat, Learn, Explore, Me), with a shared lightweight frame. `tests/section-split.test.mjs` checks their import isolation, My's catalog-free lesson completion summary against the complete source ID list and representative progress states, adjacent-route warmup targets, and SSG route CSS manifest coverage. Existing behavioral test fixtures were migrated to their owning pages rather than preserved as a heavyweight compatibility module. The original source `CrewSectionPage.tsx` is retired.

This change intentionally invokes the repository's existing **Koolo full regression** PR workflow. Confirm any test failures against the current master baseline instead of silently lowering assertions; production build and first-load/route gzip measurements are reported separately from unit-test counts.

<!-- temporary master-baseline verification; removed in the final PR tree -->
