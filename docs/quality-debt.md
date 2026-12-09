# P2 quality debt inventory and repair, phase 1

## Historical evidence (not current master)
Scheduled regression [46207621399](https://github.com/magic76/magic76.github.io/actions/runs/46207621399), commit c4f8ff2985340c67e74b822e5322aa27d81e2484, 2026-11-29: 1,922 tests; 1,805 pass, 95 fail, 22 skipped; duration 20,279.7 ms. Typecheck and deployment checks skipped after the full test failure. No claim this is the current failure count.

Verified examples: retention fixture had no window.location; guestText count pinned to 25 even after legitimate key addition; SEO/SPA brand tests still expected Crew; Shorts tests assume old dated posts remain in rolling production feed. Other failures (audio behavior, security, route contracts, layout, storage, sandbox) require individual review before replacing assertions. Do not remove tests simply to improve counts.

## First batch
Repair retention fixture against real browser location and add explicit QA/preview exclusion coverage; preserve all original retention assertions. Require locale key parity and interpolation, retain mandatory quota keys, permit legitimate future additions. Match current Koolo SEO and PWA branding; retain manifest and update UI checks. No production behavior changes. Verify strict targeted tests and compare all failure identities against exact PR base.

## Repeatable audit
```sh
npm ci
npm run quality:setup
npm run audit:debt:static
npm run audit:debt:tests
```
Static inventory uses the existing isolated ESLint rules; emits rule/file diagnostics and unused variable/import candidates, plus literal relative runtime import graph SCCs, zero inbound candidates and unresolved imports. Dynamic paths, plugin discovery, HTML/SSG/legacy entrypoints, external packages and type-only relationships are not a complete reachability analysis. Never automatically delete candidates. Cycles require runtime analysis before refactoring. Reports are JSON artifacts with exact head SHA; static findings are report-only. PR audit compares actual full test failure multisets against the PR base, fails on new failure events, and strictly runs repaired tests. Nightly full regression stays unchanged and blocking for actual failures. No new runtime dependencies or paid API calls.

Next batches: classify actual behavioral regressions first, repair obsolete source assertions with behavioral coverage, replace dated feed dependencies with deterministic fixtures, then progressively reduce lint errors, verify dead exports/files, and refactor confirmed problematic import cycles. P2 is not complete until current counts and actual reductions are measured.

## Batch 2 (2026-11-29)
Phase 1 exact-base audit (PR #1070, run 46216499102): 1,937 → 1,941 tests; 98 → 92 failures, zero added failure events; 394 lint errors, 2 warnings, 108 unused candidates, 34 no-inbound candidates and zero detected SCC cycles. This is a prior PR snapshot, not a claim about today's master.

- Resolve dated Shorts classifier regression cases through v2 archive lookup, asserting the real historical record still exists exactly once. Continue checking all current published posts and archival invariants; no changes to content or classifier.
- Restore the four sandbox tests previously prevented from executing by legacy TypeScript compiler API incompatibility. Use Node's erasable-type stripping against the real world source; preserve all physics, atomicity and admin-access assertions.
- Keep private usage journey aggregation/security assertions and update the component wiring check for its now-required rows prop.
- Expose lint rule histogram and React Hooks diagnostic locations in CI logs to prioritize subsequent safety fixes. Retain full static report and exact-base regression comparison, and strictly run both batches.

No production app logic changes, test skips, or lint-rule relaxations. Other failed assertions remain until their original contracts and current behavior are individually verified.

## Batch 3 (2026-11-29): Hooks stability

Batch 2 exact-base CI (PR #1071, run 46218137568): 1,942 → 1,945 tests, 94 → 87 failures, 0 new failure events; strict 37/37 pass. Historical lint snapshot: 394 errors, 2 warnings; 113 exhaustive-deps and 3 rules-of-hooks findings. Other changes on master can alter the baseline.

- Rename three ordinary event handlers (Books preview, fortune reading generation, Werewolf quick line). They do not call React Hooks; preserve their logic, triggers and gating. No lint suppressions.
- Memoize ref-only Live guest-connect/failure callbacks and their role accessor so start's explicit dependencies stay stable across rerenders. Existing session guards and telemetry stay intact. Exercise React-style callback identity in the lifecycle harness.
- Fix memo dependencies in the Desktop transcript, Usage chart and Briefing list, preserve the Free Quota load callback, and capture the menu's opening trigger for focus restoration on cleanup (only if still connected).
- Audit targeted Hooks diagnostics and run strict Live lifecycle, menu and desktop regression suites. Retain the full exact-base comparison and previous strict repaired suites. Remaining Hooks warnings/errors are not mass-autofixed.

## Backend inventory scope baseline (2026-12-09, issue #1557 item 10)

Exact base `6e4e5064e7359f2b851a809a791ac745868b0b7a`. The handoff audit measured the old scope and separately linted all 32 unchanged `server/*.mjs` files (370,407 bytes, 4,319 nonblank lines). The new scope includes these runtime files in lint and production-source; declaration files (`.d.ts`, `.d.mts`, `.d.cts`) are excluded from production-source and remain in their applicable non-production category (the server declaration remains `other-review`).

| Metric | Base (measured in handoff) | New scope (projected; exact-head verification pending) |
| --- | ---: | ---: |
| Lint files | 1,263 | 1,295 |
| Errors | 185 | 188 |
| Warnings | 1 | 1 |
| Unused candidates | 68 | 70 |
| Production-source files | 919 | 951* |
| Production-source bytes | 5,743,202 | 6,113,609* |
| Production-source nonblank lines | 77,017 | 81,336* |
| Other-review files | 370 | 338* |

*Server-only delta; any previously counted declarations outside `server/` also move out of production-source, so final exact-head totals may differ. The server declaration (87 bytes) is not included in the delta. No runtime code was changed. The expected three additional findings are pre-existing, newly visible debt, not new code diagnostics:

- `server/koolo-metered-relay.mjs:186` — `no-undef`: `WebSocketPair` is a Cloudflare Workers runtime global.
- `server/koolo-newebpay-orders.mjs:4` — `no-unused-vars`: unused import `PAID_BOOK_SKU`.
- `server/koolo-newebpay-orders.mjs:4` — `no-unused-vars`: unused import `PAID_BOOK_SKUS`.

Do not fix or suppress these findings in this scope change. Incremental lint still compares diagnostic identities and blocks additions; the static inventory is report-only. The dependency graph remains limited to `web-spa/src/` (658 files at base). JSON reports under `artifacts/quality-debt/` are generated, not tracked; record exact-head measurements in the acceptance results and PR description. The projected baseline above is not a claim of a fresh full-repository audit.
