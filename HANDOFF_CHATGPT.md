> **Temporary handoff file inside PR #1506.** Delete `HANDOFF_CHATGPT.md` before merging PR #1506.

# Koolo Web Review & Fixes — ChatGPT Handoff

> Repository: `magic76/magic76.github.io` ｜ Base branch: `master` ｜ Handoff date: `2026-12-08`
> Before editing or opening PRs, follow [AGENTS.md](https://github.com/magic76/magic76.github.io/blob/master/AGENTS.md) (including `[KOOLO_CI_YYYYMMDD_<8HEX>]` for any **new** ChatGPT-originated PR).

---

## 1. Current PR Status

| PR | Branch | State | Scope | CI / Action Needed |
| --- | --- | --- | --- | --- |
| **#1504** | `fix/review-frontend-hardening` (`327cfd64`) | **Merged** (`47c27b877`) | Safe `localStorage`/`sessionStorage` guards (`teacherStore.ts`, `crew.js`), `discover()` `x-goog-api-key` header, `FriendLiveConversation` lazy context + `useMemo`, `useLiveSession` active-only 500ms ticker, remove unused `TutorPage` | `Crew SPA build` **passed** and auto-squashed into `master`. Verify Cloudflare Pages production deployment separately; manually test live mic call + BYOK key `discover()`. |
| **#1505** | `fix/review-backend-hardening` (`187227c7`) | **Open (Draft + `needs-review`)** | Lazy-expiry recovery for paid/free voice (`koolo-voice-sessions.mjs`, `free-voice-meter.mjs`, `koolo-paid-voice-grant.mjs`, `koolo-free-voice-grant.mjs`), NewebPay 900s stale `pending` auto-cancel & FK-safe `SELECT` (`koolo-newebpay-orders.mjs`, `koolo-paid-book.mjs`), `cf-webhook-auth` check (`functions/api/ops/pages-deployment.js`), IP-only daily caps (`text-chat.mjs`, `koolo-free-voice-grant.mjs`), `_headers` baseline security headers. Zero DB schema/Worker additions; `KOOLO_PAID_GEMINI_KEY` isolation preserved. | `Crew SPA build` **passed**, `handoff` **passed**, **BLOCKED by `Workers Builds: crew-guest-trial` failure** (build `c0d11ef9-afa0-4ee8-8b50-0c17d778f9cb`). Inspect Cloudflare build log, fix if code-related, configure `CF_PAGES_WEBHOOK_SECRET` (>=16 chars) in Pages env + `cf-webhook-auth` in Cloudflare Notifications, then mark Ready & remove `needs-review`. |
| **#1506** | `fix/review-scripts-hygiene` (`795a869b`) | **Open (Draft + `needs-review`)** | `--require-auth` flag on `scripts/verify-teacher-contract.cjs` & `scripts/verify-teacher-interfaces.cjs`, case-insensitive + `/do not merge/i` guards in `scripts/merge-ready.cjs`, 78 high-value tests mapped in `scripts/quality-plan.mjs`, `package.json` `engines.node: "22.x"`, `.gitignore` `dist/` & `artifacts/`, delete stray `未命名绘图.drawio`, plus updated unit tests. | Wait for `Crew SPA build` CI result, verify clean diff, then approve/remove `needs-review` & Ready for review. |

---

## 2. Deferred Work: `.github/workflows/` (Blocked by PAT missing `workflow` scope)

The local branch `fix/review-ci-hygiene` (`fca00c062`) originally combined PR #1506 plus 4 `.github/workflows/` improvements that could not be pushed from the local environment because the PAT lacked GitHub's `workflow` scope.

If ChatGPT (or the owner via SSH / `workflow`-scoped token) creates a follow-up PR (PR 3b) for `.github/workflows/`, apply these 4 changes + the corresponding workflow assertions in `tests/quality-gates.test.mjs` and `tests/teacher-contract-parity.test.js`:

1. **`.github/workflows/crew-shorts-pages.yml`**: change top-level `permissions:` from `contents: write` to `contents: read`, and add `permissions: { contents: write }` strictly on the `publish` job so `validate` (running PR code) is least-privilege.
2. **`.github/workflows/lean-home-browser.yml`**: delete this orphaned branch-name-gated workflow (`if: startsWith(github.head_ref, 'chatgpt/perf-01-legacy-home-mount')`), which violates `AGENTS.md`.
3. **`.github/workflows/merge-ready-shadow.yml`**: align line 99 blocking check with `crew-spa.yml` (`l.name.toLowerCase()` + `/do not merge/i.test(pr.title || '')`).
4. **`.github/workflows/teacher-cross-repo-parity.yml`**: pass `--require-auth` to `verify-teacher-contract.cjs --upstream --require-auth` and `verify-teacher-interfaces.cjs --upstream --require-auth` (ensure `CREW_CONTRACT_READ_TOKEN` secret is configured so scheduled runs fail closed instead of silently skipping).

---

## 3. Remaining Review Findings Not Yet Fixed (Backlog)

These were intentionally deferred during the first pass:

- **Frontend / Performance**:
  - `web-spa/src/pages/HomePage.tsx`: Android WebView / TV (`layout === "legacy"`) still mounts desktop, mobile, and `display:none !important` + `inert` legacy layouts simultaneously (`tests/lean-home-legacy-mount.test.js` & `scripts/lean-home-browser.mjs` enforce keeping this until real Android/TV PERF-01 verification).
  - `web-spa/src/lib/runtime.ts:99-140`: `lunar-javascript@1.7.7` and `astronomy-engine@2.1.19` loaded from jsDelivr lack `integrity` (SRI) and `crossOrigin`.
  - `web-spa/src/main.tsx` + `HomePage.tsx`: 229KB uncompressed initial CSS (`uxReadability.css` + `uxPass2.css` override layers + `parity.css` loaded globally).
  - `crew-live-input-worklet.js`: per-chunk `Array.push`/`splice` and `Float32Array` allocations on audio thread.
  - `web-spa/src/live/useLiveSession.ts` (815 lines) & `crew-live.js` (2,782 lines) monoliths + duplicate prefetching (`routePrefetch.ts` vs `primaryRouteWarmup.ts`) + unreachable `web-spa/src/timeline/*`.
  - `crew-app/` (20MB stale frozen build checked into `master`) and 17 legacy root HTML redirect stubs.
- **Backend / Hardening**:
  - Consolidate duplicated session-cookie auth helpers across 8 files (`server/` + `functions/api/usage/`).
  - `workers/guest-trial/video-tts.mjs`: default-enabled check (`!== '0'`) contradicts docstring (`=== '1'`), `/api/video/tts/result` is unauthenticated, and runtime DDL in `pollVideoTtsQueue`.
  - `functions/api/feedback.js`: runtime DDL on every POST.
  - `functions/api/books.js`: constant-time comparison + rate limit for `BOOKS_INVITE_CODE`.
  - `migrations/crew-auth/`: duplicate numeric prefixes (`0003_*`, `0014_*`) — do not rename without checking applied migration history.

---

## 4. Verification Status & Manual Checks Needed

- **Verified**:
  - `fix/review-frontend-hardening` (#1504): `Crew SPA build` **passed** on GitHub Actions; browser idle check on `/friend/live?id=zoe` confirmed 0 `localStorage.getItem` calls and 0 DOM mutations over 7.3s.
  - `fix/review-backend-hardening` (#1505): `Crew SPA build` **passed** on GitHub Actions; `npm run lint -- master` 0 new diagnostics; `quality.mjs test-changed master` 521/521 events passed across 65 test files.
  - `fix/review-scripts-hygiene` (#1506): `npm run lint -- origin/master` 0 new diagnostics; `quality.mjs test-changed origin/master` 2,457 passed events (3 pre-existing `esbuild` baseline failures); `npm run test:quality` 11/11 passed; teacher contracts passed.
- **Not yet verified (needs owner / preview / ChatGPT)**:
  1. Why `Workers Builds: crew-guest-trial` failed on #1505 (`c0d11ef9-afa0-4ee8-8b50-0c17d778f9cb`).
  2. Live microphone WebSocket call + BYOK Gemini Key `discover()` in browser (#1504).
  3. Restricted storage / private-browsing WebView smoke test (#1504).
  4. Cloudflare Pages Preview/Production checks for #1505: `_headers` (`nosniff`, `Referrer-Policy`, `X-Frame-Options: SAMEORIGIN`), `/api/ops/pages-deployment` auth (`401`/`503` vs valid `cf-webhook-auth`), NewebPay >900s abandoned checkout retry, and voice disconnect recovery.

---

## 5. Copy-Paste Prompt for ChatGPT

```text
請接手 magic76/magic76.github.io 的專案 Review 收尾（務必遵守 AGENTS.md 規範，開任何新 PR 須依規定產生 [KOOLO_CI_YYYYMMDD_XXXXXXXX] 並先回覆後開 PR）：

目前進度：
1. PR #1504（fix/review-frontend-hardening）已通過 Crew SPA build 並合併進 master（47c27b877）。
2. PR #1505（fix/review-backend-hardening @ 187227c7，Draft + needs-review）：
   - 內容：付費/免費語音逾期自動結算、NewebPay 過期 pending 訂單 900s 自動取消與 503 FK 修正、/api/ops/pages-deployment 強制驗證 cf-webhook-auth、訪客 IP-only 二層日上限、_headers 全站安全標頭（無新增 DB schema 或 Worker）。
   - 目前卡點：Crew SPA build 已過，但「Workers Builds: crew-guest-trial」失敗（build id: c0d11ef9-afa0-4ee8-8b50-0c17d778f9cb）。請先幫我根據我貼上的 Cloudflare build log 排查與修復 #1505，並提醒我設好 CF_PAGES_WEBHOOK_SECRET 後再合併。
3. PR #1506（fix/review-scripts-hygiene @ 795a869b，Draft + needs-review）：
   - 已拆出不含 .github/workflows/ 的 scripts/package.json/.gitignore/雜檔清理與測試，請追蹤其 Crew SPA build CI 結果並協助審核合併。
4. 尚未送出的 .github/workflows/ 4 項修正（原本地分支因缺少 workflow 權限無法推送），請於 PR #1506 後再另開小 PR 補上：
   - .github/workflows/crew-shorts-pages.yml：頂層改 contents: read，僅 publish job 設 contents: write。
   - 刪除 .github/workflows/lean-home-browser.yml。
   - .github/workflows/merge-ready-shadow.yml：標籤改不分大小寫並檢查 /do not merge/i 標題。
   - .github/workflows/teacher-cross-repo-parity.yml：兩支腳本加上 --upstream --require-auth（需確認 CREW_CONTRACT_READ_TOKEN 已設定）。
```
