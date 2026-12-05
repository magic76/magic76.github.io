# Koolo Lean Architecture

## Goals and non-negotiable constraints

Aim for up to 100x measured improvement in isolated hotspots and 50% less hand-written production source relative to a fixed baseline. These are stretch goals, not achieved results or per-PR quotas. Preserve every existing supported capability, user data, public URL, SEO, locale, accessibility, quota, authentication, security and Android/PWA/TV contract. Never trade correctness for speed or count minification, deleted tests, translations or educational content as source reduction.

## Measurement protocol (PERF-00)

Run from a clean checkout at an exact commit:
```sh
node scripts/lean-baseline.mjs
npm run quality:setup
npm run audit:debt:static
npm run audit:debt:tests
npm run build:web
npm run check:bundle
npm run build:cloudflare
```
Keep JSON output, git SHA, environment, build output and timings for base and candidate. Inventory categories are disjoint; review the path classification before interpreting production counts. Physical nonblank LOC and bytes are proxies, not semantic complexity. Generated outputs, tests, locale data and assets are reported separately. No-inbound or coverage findings are candidates only: inspect dynamic URLs, HTML scripts, native bridges, SSG, worker bindings and public assets first.

Measure cold/warm homepage, /learn, /friend/live, /teacher/live on equivalent desktop/mobile conditions, at least five runs per variant. Record LCP, INP where real interaction is measured, CLS, transferred JS/CSS, request count, DOM count, long tasks, route-ready latency, and click-to-mic/connect/first audio separately. Never mix network/model latency with local CPU measurements. Preserve cache state, network/CPU throttling, viewport, locale, build SHA and error counts; compare median and tail. Target LCP <=1.5s, INP <=100ms, CLS <=0.05, no extra hidden UI mounts; targets must be measured, not assumed. Do not lower existing budgets.

## Roadmap

This roadmap is a planning/baseline record, not a live release checklist. Some route and lazy-loading work is visible in current code; do not interpret every historical Pending label as missing functionality or mark targets achieved without exact-head measurements. See [ARCHITECTURE.md](ARCHITECTURE.md) for current code entry points. Update individual statuses when the required evidence is available.

| ID | Priority | Scope | Status |
| --- | --- | --- | --- |
| PERF-00 | P0 | Source inventory, browser/build benchmark and debt baseline | Inventory implemented; measurement pending |
| PERF-01 | P0 | Retire hidden legacy home after dependency and behavior verification | Pending |
| PERF-02 | P0 | Share desktop/mobile home logic without changing UI or hydration | Pending |
| PERF-03 | P0 | Route-scoped CSS, preserve SSG and cascade | Pending |
| PERF-04 | P0 | Route/locale-scoped i18n with fallback and hydration parity | Pending |
| PERF-05 | P0 | Proven unused source, exports, styles and dependencies | Pending |
| PERF-06 | P1 | Request deduplication and caching | Pending |
| PERF-07 | P1 | Shared learning engines | Pending |
| PERF-08 | P1 | Shared Live lifecycle, preserve role policies and Android contract | Pending |
| PERF-09 | P1 | Remove unnecessary runtime loading waterfalls | Pending |
| PERF-10 | P1 | Consolidate UI primitives and CSS overrides | Pending |
| PERF-11 | P2 | Legacy runtime consolidation | Pending |
| PERF-12 | P2 | Deployment simplification with URL/TV compatibility | Pending |
| PERF-13 | P0 | Incremental performance and source regression gate after baseline | Pending |

## PR acceptance

One independently reviewable change per PR. Include base/head SHA, reason for removal, dependency/consumer evidence, before/after source and performance metrics, relevant functional and browser tests, regression comparison and rollback. If measurements cannot be executed, explicitly mark them pending. Do not delete or weaken behavior tests, hide failures, or relax bundle budgets. Retired implementation-specific tests may be replaced only with equivalent or stronger behavior assertions. Follow AGENTS.md merge authorization; no implicit approval. Never remove compatibility paths or change runtime behavior without validating the relevant contract.
