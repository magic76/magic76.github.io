# Koolo NT$99 (previously planned NT$379) — private AI report acceptance lab (NOT public)

## Scope and access

This is a **private report-writing acceptance page**, not a purchase feature. The UI is served by a protected Pages Function at `/fortune/report-lab`, while data fetches and generation use `/api/fortune/report-lab`.
There is **no menu link, public SPA route, public offer button, price change, checkout, paid entitlement, queue, R2 storage or production PDF generator** added by this PR.

Page URL after deployment: `https://koolo.app/fortune/report-lab` (the `/api/fortune/report-lab` endpoint is JSON-only and is not a user-facing page).
- Both the page GET and JSON API GET/POST require an existing valid Koolo `__Host-crew_session` (used to tie the report to a user), the origin allowlist and the **same server-side `verifyAccess` function used by `/api/usage/admin` and `/api/usage/report`**. This accepts an eligible Google-verified `KOOLO_ADMIN_EMAILS` administrator or the existing cryptographically verified Cloudflare Access policy; no separate fortune admin UUID list exists.
- Administrators who can use `/usage` and are also logged into Koolo can use this lab. Cloudflare Access alone **without a Koolo login** is not enough, because report ownership and storage require a signed-in user. Non-admin accounts receive **404** (missing Koolo login receives **401**). The HTML interface itself is not delivered to unauthorized users.
- The route is marked `noindex, nofollow, noarchive`, `no-store`, strict CSP, and has no public navigation link.
- No ECPay callback, purchase report or voice wallet is changed.
- There is no per-account daily report count limit in this administrator-only lab. Gemini provider limits and the existing shared background dispatcher capacity still apply. Abandoned synchronous generations are marked failed after 15 minutes on the next submission.
- Generated text and compact derived chart facts live in **`koolo_fortune_lab_reports`** only. Access is scoped to `user_id`. Birth date, place, raw profile, optional questions, private API key and payment details are **not** submitted. The book is a chart-based personal portrait, not a Q&A service.

## Required Cloudflare setup

1. Apply `migrations/crew-auth/0010_fortune_lab.sql` to the existing **`CREW_AUTH_DB` D1**, not a new DB. You can paste the full SQL into the D1 console: it has no compound triggers.
2. Sign in to Koolo using an account already permitted to use the management dashboard (`/usage`). The report lab reuses `/api/usage/admin`'s `verifyAccess` authorization and the existing `CREW_AUTH_DB`; **do not create or copy a separate administrator UUID list**. If `/usage` uses Cloudflare Access, complete that verification as well, and still sign in to Koolo so the private report can be bound to your account.
3. Cloudflare Pages project -> Settings -> Variables and Secrets -> **Production** (runtime). There is **no separate fortune-lab enabled switch**:
   - **No `KOOLO_FORTUNE_LAB_USER_IDS` is needed.** Existing `KOOLO_ADMIN_EMAILS` and/or Cloudflare Access settings continue to control dashboard administrator access.
   - `KOOLO_FORTUNE_LAB_GEMINI_KEY` = a valid Gemini developer key for the legacy lab only (**Secret**, never `VITE_*` or committed to Git).
   - The internal NT$99 28-page pipeline uses `gemini-4-hydrogen` with `LOW` thinking, including resumed chapters. Already completed chapters and actual per-model usage are retained. No Flash fallback for this pipeline; unsupported models fail visibly and preserve progress. The owner-approved internal book28 pipeline uses only the existing `KOOLO_PAID_GEMINI_KEY` Production Secret for new and resumed chapters, after server-side administrator/session authorization. Missing paid key fails closed without fallback; prior checkpoints remain unchanged. The legacy lab still uses `KOOLO_FORTUNE_LAB_GEMINI_KEY`. Final Hydrogen 429 responses log only fixed quota categories and numeric retry delay when available, never raw provider details or identifiers. `KOOLO_FORTUNE_LAB_MODEL` still configures only the legacy lab pipeline (default `gemini-3.5-flash`). The paid checkout delivery model is unchanged. Each internal book28 advance starts up to three missing chapters under one 90-second report lease. Each Hydrogen chapter has a total 60-second budget including bounded retries and response-body reads. Internal Hydrogen HTTP 503 initial-generation requests use at most two retries, with exponential delays (2s then 4s) plus jitter and honoring Retry-After when it fits the remaining budget; otherwise preserve the 503 and saved chapters. Quality repair remains a single attempt, other models/statuses keep their existing retry policy. The browser request deadline remains 85 seconds; legacy and paid delivery deadlines remain unchanged. Each successful chapter is independently saved by serialized compare-and-swap writes, including when a peer fails. Duplicates among concurrently generated chapters are rejected and remain resumable; no completed chapter is overwritten. `successfulElapsedMs` is the sum of individual successful chapter durations, not end-to-end wall time. The legacy pipeline still advances one chapter at a time.
   - If a legacy explicitly configured `gemini-2.5-flash` is inaccessible and Gemini returns **404**, the lab automatically retries with `gemini-3.5-flash` (then `gemini-3.5-flash-lite` if also 404). The request is inserted only once, and the final report records the model actually used. For default `gemini-3.5-flash`, a 404 falls back to Flash-Lite. Other errors (401/403/429/5xx) are never retried automatically.
   - Existing `CREW_AUTH_DB` binding remains unchanged. To authorize a Google admin login, the existing `0005_verified_admin_email.sql` migration and `KOOLO_ADMIN_EMAILS` configuration must already be in place, just as for `/usage`.
4. Deploy Pages once the runtime variables are saved, including the new `/fortune/report-lab` Pages Function route in `_routes.json`. Open `https://koolo.app/fortune/report-lab` directly; no menu entry is added.

## How to test the 10-page book

1. In the same browser + origin (`koolo.app`), create an ordinary BaZi chart using `/fortune/reading?mode=bazi`.
2. Directly open the private lab URL. Select a saved BaZi chart and press **產生專屬命書（測試）**. No question entry is shown or required. Existing/stale client-supplied `questions` are ignored by the server and never forwarded to the model.
3. Keep the browser tab open for the bounded Gemini request; the V1 acceptance flow is **synchronous**, not a durable Queue job. Failed checks return an error and do not save a ready report.
4. Review 10 designed pages: cover, distinctive personal overview, computed chart and five elements, nuanced personality/strengths/blind spots, work/wealth style, relationships, three-year life rhythms, inner motivations and stress responses, growth directions and life pace, back cover.
5. Press **列印／儲存為 PDF**; choose Save as PDF, A4, enable background graphics, and disable browser headers/footers. Compare with the previously approved 10-page PDF layout.
6. Reload the lab. Use **已產生的測試命書** to open the account-owned saved snapshot. Visit using another signed-in account: no lab access or snapshot.
7. Test mobile widths 360 and 390, and 1280 desktop. Mobile pages may grow vertically to prevent text clipping; print uses fixed A4 pages.

## If generation returns HTML instead of JSON

The browser must **not** call `response.json()` blindly. The private lab now
checks HTTP status, Content-Type and redirects before decoding. A Cloudflare
HTML response is not a local-chart or D1 migration problem.

- **HTTP 200 + HTML:** the POST likely reached static SPA HTML rather than
  `functions/api/fortune/report-lab.js`, or an edge rewrite served a page.
  Check the Production deployment, route, and Cloudflare Rules.
- **HTTP 401/403 or redirect:** verify the existing Koolo login and the same
  Google-verified/Cloudflare Access policy used by `/usage`; a redirect to
  Access login does not produce API JSON.
- **HTTP 5xx + HTML:** inspect Cloudflare Workers & Pages > Pages project >
  Observability > Logs / real-time logs for a Function exception or edge
  timeout. Synchronous Gemini generation is now bounded to 65 seconds and
  returns a JSON `AI_TIMEOUT` (HTTP 504) when the upstream fetch is aborted.
- **HTTP 502 JSON `GEMINI_UPSTREAM_...` / `QUALITY_CHECK_FAILED`:** the
  Pages Function did execute; verify AI model availability and quality guards.
- The private lab JavaScript now has a version query and `no-store` cache
  rule so installed PWAs load diagnostics promptly. Do not paste tokens, full
  requests, birth data or Gemini keys into issue logs.

Changing the SQL or Gemini key cannot fix an edge rewrite that returns HTML.
If the error persists, record only the displayed HTTP status and error
category so the next diagnosis can target the appropriate layer.

## Private lab content experience (portrait v2)

- New reports use the `bazi-private-lab-v2` snapshot version. The content is a **detailed profile of the person**, addressing core temperament, inner drives, strengths/blind spots, relationships, career/resource style, life-cycle themes and personal development. No "ask your question" step and no forecasting individual events such as getting rich tomorrow.
- Copy across the book and print pages is labeled as the **Koolo personal book service**. The book body does not repeatedly introduce its author, technology, or disclaimers; it also does not claim a human consultation or knowledge of real-life facts not provided by the chart.
- Interpretations remain anchored to the existing calculated chart facts, not external guesses about the reader's biography. Legacy `bazi-private-lab-v1` reports remain retrievable without rewriting their stored content; the display labels their older question-based sections correctly.
- No D1 migration or new Cloudflare secret is needed for this copy/flow revision.

## Constraints / open risks before charging customers

- Chart details originate from the **existing client-side BaZi calculator**. The server validates their shape, that day master matches the pillars, counts, current 3-year timeline, and allowed fields — but **does not independently recompute the true BaZi**. Do not reuse this as paid-order proof.
- Gemini writing is generated with a bounded 8192-token limit and server-side key. Output must be valid JSON, contain seven distinct substantive sections, mention the real day master/element and an actual supplied year; failures return **502** and are never published as ready.
- Do not treat the symbolic reading as professional medical, financial or legal advice.
- Synchronous generation may fail if a browser/network request disconnects. For paid customers, use **Queues/Workflows with idempotent retries** and a persisted job lifecycle.
- Browser print-to-PDF is for owner quality assurance only; production should implement server-controlled PDF generation and private R2 storage or equivalent.
- Production purchase still needs verified ECPay callback, D1 product catalog extension, double-charge prevention, billing reconciliation, refunds, permanent paid entitlements, and separation from the test table.
- The private lab is controlled by the existing server-side management authorization; there is no separate enabled switch. Revoke access through the existing admin policy. Report data remains until explicitly removed according to retention policy.

## Testing before merging

```bash
node --test tests/fortune-private-report-lab.test.mjs tests/fortune-paid-reports.test.mjs tests/koolo-ecpay-stage.test.mjs
npm run check:web
npm run build:web
npm run build:cloudflare
npm run test:cloudflare
```

Do not trigger manual GitHub Actions merely for this private acceptance feature; local tests and a controlled Pages deployment suffice.

### Diagnosing non-first-party HTTP 502 JSON

A valid private lab API JSON response includes the server marker `X-Koolo-Fortune-Lab-API: v1` and, on error, a safe `error` code. If the client receives HTTP 502 JSON without the `error` field, it now displays a distinct **Cloudflare/proxy response** message and a safe `CF-Ray` request ID when available; it does not print untrusted upstream response bodies. Use that Ray ID and timestamp in **Cloudflare Pages → Observability → Logs** to identify the platform failure; only the owner with Cloudflare access can inspect these logs. If a marked error is returned, inspect the safe `GEMINI_UPSTREAM_...`, `AI_TIMEOUT` or `QUALITY_CHECK_FAILED` code instead. Never expose API keys, user cookies, birth data or full prompt contents in reports or logs.

## 28-page editorial sample (NT$99 proposal)
The separate `previewExtended` control builds a fictional 28-page sample entirely in the browser, no AI or writes. The original 10-page preview and generator remain unchanged. The sample has a chapter jump and the same native StPageFlip and print flow. It does not compute a real person's full luck cycles or predict five years; those depend on the next versioned chart/AI pipeline. Validate 360/390/1280 px, both page directions, chapter jump, PDF page count and reopening a 10-page report before shipping.


## Compact A4 printing

The 28-page browser reader retains all 25 chapters, a grouped list of contents with reader page ranges, cover and back cover. The PDF excludes the contents page, retains dedicated full-A4 front and back covers and flows substantive sections in sequence at A4 margins with readable typography. Whole sections/charts stay together when they fit; overly long content may continue naturally, not clip. The front and back covers use a zero-margin A4 named page and the complete original artwork, with independent page breaks and no stale reader page number. The 0.2 mm height tolerance avoids rounding-driven overflow; print body page numbers use the actual page counter where supported. The paid purchased-book reader likewise hides its screen-only TOC and prints chapters in document flow. Old 10-page lab print layout remains unchanged. No generation, database, model or billing change.

### P0 charts in the private book reader

- The 28-page BaZi sample shows a five-element percentage chart and a chronological luck-period chart. A generated internal book uses its own validated derived facts; the reference period is the first annual year in the saved facts, not the date the reader opens the book. Missing/invalid personal chart facts omit the chart rather than using sample values. The luck-period chart shows up to eight periods around the reference period; the existing text retains the full list.
- The Tarot sample includes the five core numbers/cards, and the Vedic sample includes a Dasha timeline with the example reference Mahadasha and Antardasha. Both use explicitly fictional sample data and make no AI calls.
- All charts use native HTML/CSS, preserve the cover, reader chapters and compact A4 print layout, and require no new library, storage, AI generation, payment or public feature switch. Purchased ready snapshots currently retain only sections, not the source chart facts; extending that persistent payload is a separate owner-approved scope. No existing ready snapshot is rewritten.

### 塔羅與印度星盤 28 頁閱讀版

`/fortune/report-lab#sample=tarot` 與 `#sample=vedic` 均為 28 個閱讀頁（封面、目錄、25 章、封底）。免 AI 內容是虛構示例；實際付費命書沿用三章並行、逐章 checkpoint 與既有 paid key，不新增資料表或 migration。舊已完成六章命書保持不可變且可閱讀，未完成的命書可續接新章。列印維持自然 A4 流動、封面封底獨立，不保證實體 PDF 等於閱讀頁數。印度星盤未提供行運資料時，月份為年度行動安排而非事件預測。公開開關維持關閉。

### 管理員三種個人 AI 命書

驗收台的出生設定選單從本機目前設定及已儲存預設篩選已計算命盤；塔羅依出生日期、八字依日期時間及性別、印度星盤依日期時間及地理時區匹配。尚未計算者先至既有命理頁計算再重新讀取，不傳原始出生資料、不新增 schema 或 Worker。三種 28 頁書均沿用既有管理員授權、付費 key、Hydrogen 三章並行與逐章保存。每種命書可獨立重開、續製、列印及匯出 CSV（原八字匯出路由不變；另加 mode 參數）。實際個人圖表不得套用虛構樣書資料。

### 印度星盤出生前主運邊界

Vimshottari 第一個主運依出生時月宿的位置計算，可能由出生前開始；當前及首個未結束次運亦可能跨越出生。驗證保留計算器輸出的起訖日期與帶符號年齡，只接受合理範圍內跨出生的週期，後續主運不接受負起始年齡，並提示 AI 不描述出生前經歷。已儲存的命盤可直接重試，不需要重新計算；付款、共用背景工作容量、資料表和憑證不變。

## 排版驗收（不消耗 AI 額度）

管理員驗收台優先展示三種完整免 AI 樣書及既有製作紀錄。調整版型後重新載入樣書（`#sample=bazi`、`#sample=tarot`、`#sample=vedic`）或點選已完成命書即可使用最新閱讀器與 PDF 排版。已完成紀錄及 `#id` 深連結僅讀取原內容，不會自動接續生成；未完成紀錄須從列表明確選擇接續。完整 AI 製作仍消耗原有 Gemini 額度，藍新驗收仍是獨立真實付款流程。無資料庫、權限或付款流程變更。
