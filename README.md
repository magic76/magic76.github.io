# Koolo Web

正式網站：[koolo.app](https://koolo.app/) ｜ Repository: `magic76/magic76.github.io` ｜ 主分支：`master`

Koolo 是以即時 AI 語音互動為核心的語言學習與探索網站。提供 AI 朋友、語言老師、朗讀糾音、教材、語音及非必要語音遊戲、即時翻譯、命理與其他探索體驗。產品品牌為 Koolo；既有 Crew 名稱、路徑、事件、資料與跨平台契約仍有相容性用途，不因品牌名稱而任意更名。

## 學習體驗改版交接

識別碼 `KOOLO_CI_20261230_5E5E2088`。分支 `chatgpt/learn-flow-20261230-5e5e2088`，起點 `e9226997`，功能提交 `bacd9e43`。接手請沿用此分支與 Draft PR。先看 PR 最新的 **Crew SPA build** 與下列驗收項目，驗收完成前保持 Draft。轉為 Ready 後，專案會依現有規則自動合併。

### 已實作與驗收路徑

| 操作 | 預期結果 | 主要程式（相對於 `web-spa/src/`） |
| --- | --- | --- |
| 從首頁或空白便利貼點拿鐵示範 | 英文進咖啡店劇場，其他目標語言顯示對應例句。光圈仍直接拍照 | `pages/PhotoMoment.tsx`、`pages/VoicePortalPage.tsx` |
| 登入後從首頁點個人照片 | 只顯示本人最近一張本機照片。關閉預覽、切換帳號或登出時回到示範。點照片只開預覽，由使用者決定是否上課 | `pages/useHomePhotoMoment.ts`、`pages/LearnCollectionWall.tsx` |
| 在 /learn 試答英文小技巧 | 選錯可看例句再試。答對顯示用法比較，可手動接老師口說。預習不記完課，完整課程保留原進度 | `teacher/PictureEnglishEntryCard.tsx`、`pages/learnHub.css` |
| 將一張單字滑到「還不熟」，回到學習頁 | 「接著練」依本機資料顯示單字、到期收藏或本人有留言的照片，沒有資料時隱藏。切換學習語言不混入英文題目 | `pages/LearnSectionPage.tsx`、`teacher/practiceResume.ts` |
| 刷完單字或片語，按跟老師練習 | 口說帶入第一個不熟的詞句，全答對時取首張。開始前須確認，私人備註不進通話 | `teacher/SwipeVocabularyChallenge.tsx`、`teacher/learningReview.ts` |
| 來回切換首頁、便利貼、學習、我的 | 一般頁共用底部導覽，沉浸式練習隱藏。檢查窄螢幕、鍵盤焦點及減少動態效果 | `components/AppChrome.tsx`、`components/mobileNavigation.css` |

### 接手 TODO

1. 確認最新提交的 CI。首次本機檢查曾把無關 Button 的測試從 131 擴至 141。已將新增測試改按檔案選取，保留原斷言，`npm run test:quality` 24 項通過。遇到其他失敗先比對 master 基線。
2. 實機檢查 Android Chrome／PWA、iOS Safari、真實會員切換、麥克風權限與 Live 練習。已測 320、390、1366 px 的 Chromium 模擬，帳號、相片、麥克風與 Live 皆用測試資料，沒有驗證真實服務。
3. 優先處理手機版 /learn 首次載入位移。390 px 本機五次冷載入的 CLS 中位數約 0.26，仍高於 0.05 目標。回查語言選擇、今日題目及劇場載入的預留高度。另追蹤從 /learn 進入單字練習時既有的 React Suspense 警告，基線也能重現。
4. 目前透過既有收藏、留言及本機複習紀錄接續，尚未自動從照片或通話擷取新單字或跨裝置同步。若另做推薦，先確認同意與資料範圍。這次沒有新增資料庫或 Worker。
5. 驗收通過後再轉 Ready。確認合併 SHA、Cloudflare Pages 部署與正式站操作。若需回退，還原本 PR 的 squash commit 即可，無資料遷移。

### 重跑檢查

使用 Node 22 和 Gitleaks v8，依下方開發說明安裝依賴並取得 `origin/master`。先跑聚焦測試，再於乾淨的提交執行完整驗證。建置產物請勿提交。

```sh
npm run test:quality
node --test tests/learn-say-study-practice.test.js tests/picture-english-mvp.test.js tests/english-vocabulary-review.test.js tests/home-orb-photo.test.js tests/learn-collection-wall.test.mjs tests/bottom-nav-frost.test.js
npm run verify
```

## 開發前先讀

- [AGENTS.md](AGENTS.md)：全 Repo 強制規則、資料庫與 Worker 變更授權、金流安全、PR/CI 與跨平台契約。
- [系統架構](docs/ARCHITECTURE.md)：程式入口、語音、後端、資料及部署關係。
- [功能與入口](docs/FEATURES.md)：主要導覽、功能狀態判讀、歷史相容網址。
- [Lean Architecture](docs/LEAN_ARCHITECTURE.md)：效能、精簡與驗收原則。
- [Quality gates](docs/quality-gates.md)：本機檢查、CI fast path、合併與部署驗證。

## 本機開發

依 [quality gates](docs/quality-gates.md) 安裝 Node 22、Git、相容的 Gitleaks v8。套件入口在 Repo 根目錄，而不是 `web-spa/`。

```sh
npm ci
npm run quality:setup
npm run hooks:install
npm run dev:web
```

提交前先 stage 檔案並執行 `npm run verify:commit`；推送前執行 `npm run verify:push`，涉及正式建置則執行 `npm run verify`。API-only 無法執行本機 hooks 時需如實記錄，並以 exact-head CI 為必要驗證。不得將跳過的測試記為通過。

## 維運入口

| 主題 | 參考文件 |
| --- | --- |
| Cloudflare Pages、Worker、Secrets 與 Binding | [CLOUDFLARE_KEYS.md](docs/CLOUDFLARE_KEYS.md) |
| 免費每日額度與訪客 Live | [free-daily-quotas.md](docs/free-daily-quotas.md)、[crew-guest-trial-v2.md](docs/crew-guest-trial-v2.md) |
| 帳號與登入 | [crew-auth.md](docs/crew-auth.md) |
| 統計、匿名埋點與隱私 | [CREW_USAGE.md](docs/CREW_USAGE.md) |
| 金流與購買驗收 | [koolo-purchase-readiness.md](docs/koolo-purchase-readiness.md)、[NewebPay 驗收](docs/koolo-newebpay-live-test.md) |
| 多語系與 SEO | [i18n.md](docs/i18n.md)、[seo.md](docs/seo.md) |
| Android 行為與介面契約 | [APP_PARITY.md](docs/APP_PARITY.md)、[SHARED_CONTRACTS.md](docs/SHARED_CONTRACTS.md) |

Koolo Web 獨立維護 [本地行為契約](contracts/crew-teacher/v1.json) 與介面契約；執行 `node scripts/verify-teacher-contract.cjs` 及 `node scripts/verify-teacher-interfaces.cjs` 即可離線驗證。Android 契約為歷史參考，不再要求同步或跨 Repo 認證。

Cloudflare Pages 是正式 SPA 發布端；PR CI 成功不代表已合併或已部署。Worker 有獨立部署流程。不可提交生成的 SPA 產物、金鑰、使用者資料或付款資訊。

## 文件維護

修改功能、契約或部署時，在同一 PR 同步更新受影響的文件。路由、額度、模型與功能開關以實際程式碼及已驗證的正式設定為準，不另造第二套規格。歷史方案與驗收紀錄不是現行部署指令；不確定的正式狀態標記未驗證，不猜測或啟用功能。
