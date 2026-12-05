# Koolo Web

正式網站：[koolo.app](https://koolo.app/) ｜ Repository: `magic76/magic76.github.io` ｜ 主分支：`master`

Koolo 是以即時 AI 語音互動為核心的語言學習與探索網站。提供 AI 朋友、語言老師、朗讀糾音、教材、語音及非必要語音遊戲、即時翻譯、命理與其他探索體驗。產品品牌為 Koolo；既有 Crew 名稱、路徑、事件、資料與跨平台契約仍有相容性用途，不因品牌名稱而任意更名。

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

Android Crew Teacher 行為契約的權威來源為 [magic76/crew-teacher](https://github.com/magic76/crew-teacher/blob/main/docs/TEACHER_MAINTENANCE.md)，Web 保存 [行為快照](contracts/crew-teacher/v1.json)。執行 `node scripts/verify-teacher-contract.cjs --upstream` 及 `node scripts/verify-teacher-interfaces.cjs`；排程另行檢查跨 Repo 漂移。Web 專屬 UX 不等同於共享契約。

Cloudflare Pages 是正式 SPA 發布端；PR CI 成功不代表已合併或已部署。Worker 有獨立部署流程。不可提交生成的 SPA 產物、金鑰、使用者資料或付款資訊。

## 文件維護

修改功能、契約或部署時，在同一 PR 同步更新受影響的文件。路由、額度、模型與功能開關以實際程式碼及已驗證的正式設定為準，不另造第二套規格。歷史方案與驗收紀錄不是現行部署指令；不確定的正式狀態標記未驗證，不猜測或啟用功能。
