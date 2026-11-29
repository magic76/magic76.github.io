# PR verification quick reference

The Crew SPA workflow chooses its validation route from the exact changed files using the trusted base classifier. Do not select a route by naming a branch or applying a label.

| Route | Eligible changes | Verification |
| --- | --- | --- |
| Documentation | Ordinary regular Markdown files under docs only, excluding policy and audit documents | Diff whitespace and pinned Gitleaks |
| English phrase catalog | Literal English string edits in dailyPhrases.ts with unchanged row count and all other source unchanged | Existing incremental quality checks, TypeScript, localization and strict phrase regression |
| Full | All other or mixed changes | Existing applicable tests, production build and bundle checks |

Skipped steps are not successful checks. Confirm the successful classifier and corresponding route-specific step on the exact PR head. A change that cannot be classified safely must receive full verification. Master publishing and human acceptance requirements remain separate. The shadow merge-ready status is informational until branch protections and native auto-merge have been validated.

See [quality gates](quality-gates.md) and [merge readiness rollout](merge-ready-rollout.md) for the authoritative rules. The originating development session owns verification; there is no hourly PR Manager dependency.
