# Koolo incremental quality gates (P0/P1)

Node 22, Git and Gitleaks CLI v8.24.3 or newer compatible v8 are required.
Install Gitleaks from https://github.com/gitleaks/gitleaks/releases (or `brew install gitleaks`).
Do not paste secret values into logs. Gitleaks output is redacted.

```sh
npm ci
npm run quality:setup
npm run hooks:install
```

The explicit hook setup uses repository-native Git hooks (no Husky/lint-staged dependency). It refuses to replace an existing hook configuration; integrate the commands manually if needed. No changes to production dependency versions or app TypeScript compiler. The isolated ESLint toolchain uses TS 5.9 solely for syntax lint; app typechecking uses its own compiler.

- Stage changes, then `npm run verify:commit`: inspect the index, not unstaged edits; check whitespace/conflict markers, incremental ESLint diagnostics (including React hooks), and staged secrets. No auto-fix or mass format.
- `npm run lint`: incremental check of committed branch vs merge base with origin/master (optional explicit base SHA). `npm run lint:fix -- path` only fixes explicit files; inspect/stage changes.
- `npm run verify:push`: clean committed tree, incremental lint and secret history, typecheck, i18n, local contracts for Live/Teacher/Friend, path-selected regressions. Fetch master first; optional explicit base SHA.
- `npm run verify`: push checks plus production build and bundle check.
- PR CI also runs independent of local hooks and compares exact checked-out head with PR base merge-base. PR CI uses local contract verification, incremental gates and one path-selected regression plan; Cloudflare Pages independently builds and publishes master.

Existing lint findings are counted by file/rule/message/severity, not line number. New occurrences block; identical diagnostics moved within a file can be indistinguishable. New parse errors always block. No new inline rule suppressions are honored. Test failures are compared as a multiset of file/name/nesting/failure type against an actual baseline worktree if selected head tests fail; missing mapped test files fail closed. Existing failures are reported, never described as a clean full suite. P2 will remove baseline debt. Dependency/config changes run full test selection (scripts-only package changes excluded); broad shared UI changes select multiple critical groups. Historical branch-name-specific gates have been removed. Relevant offline tests are owned by the changed-path regression plan; the daily full suite retains all test files. Explicit visual or deployment review uses the existing manual preview workflow. This is an explicit mapping, not a complete import-graph analysis. Keep the mapping updated when adding or deleting tests.

API-only agents cannot trigger local hooks. They must disclose if they cannot run local commands; exact-head CI is still required before merge. Never bypass a failing gate via --no-verify or configuration changes. Browser/device acceptance is separate.

## PR fast-path routing (P0)

The stable `Crew SPA build / build` job now runs on every PR. Before running repository checks it fetches the exact base and head and executes the classifier from the trusted base, defaulting to full if the classifier is not yet present. Unknown or mixed changes use the full existing path. Ordinary regular-file Markdown under `docs/` (excluding release, security and audit policy files) uses diff whitespace and pinned Gitleaks checks, without installing application dependencies or running app tests/build. Only same-count English literal phrase row edits in `dailyPhrases.ts` with the entire remaining source unchanged qualify for phrase fast path; they retain the applicable path-selected tests, typecheck, lint, i18n and secrets plus a strict phrase regression, but omit the primary `build:web` and `check:bundle` steps. Other applicable branch/path workflows still run. Treat skipped steps as not applicable only when exact-head positive classifier and route-specific evidence exists. The SPA workflow is PR-only; master pushes deploy directly through Cloudflare Pages Git integration without a generated SPA commit. Do not use this status as a required auto-merge protection until real fast and full PR runs and branch protections have been verified.

## CI scope cleanup (2026-12-01)

Keep the stable Crew SPA build / build job and exact-head handoff; Cloudflare Pages is the sole active production SPA publisher. Do not add gates keyed to PR branch names. Extend the existing path-selected regression map instead. The Web CI validates its checked-in teacher and interface contracts offline; the existing teacher-cross-repo-parity workflow and explicit upstream commands retain remote Android parity checks. Cloudflare adapter validation runs on relevant changed deployment inputs; manual `/crew-preview full` and `/crew-preview visual` remain available. The legacy Web build remains a local PR/bundle validation step; it does not push generated files. The nightly full regression remains independent.
