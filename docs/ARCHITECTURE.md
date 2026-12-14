# Koolo Web architecture

本文件為程式碼導覽，不取代 [AGENTS.md](../AGENTS.md) 或專項契約。以 master 的實際程式碼為準；部署、Secret 與管理員功能是否開放須另行驗證。整理基線：`a4ab67ea78f7766acdf7188e8f94164e629d39e1`。

## 系統關係

```text
Browser / PWA
  React + TypeScript + Vite; locale-aware routing / SSG hydration
  ├─ Home / Learn / Chat / Me（Explore 舊落地頁）
  ├─ Live UI → shared Live session → Gemini Live
  │    └─ supported auxiliary session → translations / suggested replies
  ├─ Pages Functions /api/* → server modules → existing D1 / Analytics Engine
  └─ Guest Trial Worker → Turnstile + quota + ephemeral credentials
       └─ Gemini Live (no owner credential exposed to browser)
```

| 路徑 | 職責 |
| --- | --- |
| [package.json](../package.json)、[vite.web.config.ts](../vite.web.config.ts) | 根目錄套件、建置與驗證 |
| [web-spa/src/main.tsx](../web-spa/src/main.tsx)、[App.tsx](../web-spa/src/App.tsx) | 入口、語系、路由、lazy imports、SSG hydration 與 PWA |
| [web-spa/src/pages/](../web-spa/src/pages/) | 四大導覽與共用頁面；[crewNavigation.ts](../web-spa/src/pages/crewNavigation.ts) 定義分流 |
| [web-spa/src/live/](../web-spa/src/live/) | 共用語音流程、音色、字幕、建議回覆、訪客開始與錯誤處理 |
| [web-spa/src/teacher/](../web-spa/src/teacher/)、[friends/](../web-spa/src/friends/) | 教師／朋友角色與各自的對話策略 |
| [web-spa/src/games/](../web-spa/src/games/)、[story/](../web-spa/src/story/)、[fortune/](../web-spa/src/fortune/) | 各產品領域的 UI 與行為 |
| [functions/](../functions/)、[server/](../server/) | Pages API、OAuth、額度、付費報告、訂單及錢包邏輯 |
| [workers/guest-trial/](../workers/guest-trial/) | 訪客語音／文字服務的獨立 Worker |
| [migrations/](../migrations/)、[contracts/](../contracts/) | 既有資料庫 schema 與跨平台契約 |
| [tests/](../tests/)、[scripts/](../scripts/) | 回歸、契約、品質、SSG/SEO 與部署驗證 |

## 語音與憑證

- 共用 React 語音會話使用既有 500ms ticker 每 5 秒抽樣一次引擎 health snapshot，依 socket 狀態、發送積壓、可用時的瀏覽器 RTT 估計及待回覆時間顯示連線提示。正常不顯示，連續兩次品質不佳才警告、連續三次正常後短暫提示恢復；偵測到斷線時直接提示，初次連線不誤報。RTT 並非 Gemini 實測，慢回應不歸咎於網路；不另開連線、不發送探測請求、不改重連或額度。僅記錄本機粗略狀態轉換，不含對話、音訊或憑證。
- 以語音互動為主要體驗。不要將仍存在的文字輸入輔助元件或歷史文字路由視為獨立文字聊天產品。
- [useLiveSession.ts](../web-spa/src/live/useLiveSession.ts) 是共用會話入口。角色與教材策略位於各領域，避免另外建立一套 Live lifecycle。獨立老師、朋友、朗讀與教材通話退出時以 replace 取代已結束的通話歷史項目；保留課程結果及原有返回目的地、權限與重試流程，結束期間不再顯示一般通話開始按鈕。
- AI 朋友、教師等支援場景的輔助即時會話由 [useAuxiliaryLiveSession.ts](../web-spa/src/live/useAuxiliaryLiveSession.ts) 與 [secondLiveProvider.ts](../web-spa/src/live/secondLiveProvider.ts) 管理；僅在相應 active、非 text 狀態且有適當憑證時啟動。朋友與一般教師共用靜默翻譯及建議回覆的輔助通道；BYOK 朋友及非專屬教材／複習、非命理的老師通話也由同一輔助通道非同步嚴格分析已完成的文字字幕，保留多個有原文依據的修正並點擊查看，不由文字推斷發音；免費及付費短期授權的工具清單不變，仍沿用既有主要通道糾錯；訪客、會員、付費語音沿用既有雙通道授權，個人通話秒數只計一次、免費共享憑證容量依通道數保留。其他場景的模型、資格、時序與回退條件看實際實作。
- 三種憑證隔離：BYOK 使用使用者自身 Key；免費試用使用 Guest Worker 的短期憑證；顧客已付費 AI workload 必須使用伺服器專用 `KOOLO_PAID_GEMINI_KEY`，由伺服器驗證資格後才可使用，不允許跨類別 fallback。付費規範見 AGENTS.md；實際付費語音是否啟用不能由規範推知。

## 身分、資料與費用

OAuth、Session、會員識別與共用 D1 使用 [server/crew-auth.mjs](../server/crew-auth.mjs)。免費額度看 [server/free-quota.mjs](../server/free-quota.mjs)、[guest token API](../functions/api/guest/token.js) 與 [免費額度文件](free-daily-quotas.md)，區分個人額度、全站容量及實際語音時長。既有付費命書產生與進度邏輯看 [server/koolo-paid-book.mjs](../server/koolo-paid-book.mjs)；購買功能是否對外開放必須以正式設定和伺服器授權查證。

使用統計由 [analytics/usage.ts](../web-spa/src/analytics/usage.ts) 與 [usage API](../functions/api/usage/) 負責；有效語音指標與其他產品互動不同，Cloudflare、GA4 與第一方統計也不是同一母體。參考 [CREW_USAGE.md](CREW_USAGE.md)。不要把統計事件、瀏覽器指紋、帳號與實際人數混用。

資料庫、Worker、配置、排程或批次資料操作需符合 AGENTS.md 的範圍授權要求。優先重用現有模組，不新增平行實作。

## Android APK 返回

新版 Android shell 在系統返回時發出可取消的 `koolo:android-back` 事件。僅既有 `CrewAndroidShell/1` 平台在 React 接線：先交給可見 modal 的既有 cancel/Escape，再交給通話原掛斷或評估完成操作，最後以 Router 返回歷史或首頁；主要導覽直接回首頁，首頁不消費事件，交給 Android 的雙返回退出。舊 APK 不發出事件，瀏覽器/PWA 不掛監聽。沒有新權限、資料、網路請求或額度行為；未知且沒有 Escape 行為的自訂 modal 保留於原頁，避免誤離開。驗收須搭配 Android shell PR #230 實機返回手勢、鍵盤、modal、通話與首頁連按，不能以 Web build 代替。

## 效能、語系與發布

路由與對應語系 namespace 由 App.tsx 懶載入，[routePrefetch.ts](../web-spa/src/runtime/routePrefetch.ts) 管理預載；預載不得掛載隱藏 UI。保留正式網址、語系前綴、SSG/hydration、PWA 及既有 TV/legacy 相容性。

PR 的 Crew SPA build 與 master 的 Cloudflare Pages Git deployment 分離；Worker 獨立發布。以 [quality-gates.md](quality-gates.md) 為準，不推 generated SPA，不因文件描述觸發額外部署。Secret 與 Binding 見 [CLOUDFLARE_KEYS.md](CLOUDFLARE_KEYS.md)。跨 Repo Android 契約變更須走 canonical-first 流程：[APP_PARITY.md](APP_PARITY.md)。

共用語音控制外觀：`web-spa/src/live/callDock.css` 讓 `FriendCallControls`（朋友、老師、朗讀、教材與使用該元件的遊戲）、`LiveControls`（一般與嵌入式通話、翻譯、命理等）及 Story 播放控制共用圓角、主操作／掛斷／靜音配色。無雙模式滑塊仍使用相同視覺，緊湊版保留原有布局及特殊功能。這是視覺共用，不改語音傳輸政策。

- 管理員通話照片預覽共用 `web-spa/src/live/CallPhotoPreview.tsx`，沿用既有管理員顯示資格；一般老師（不含教材講解）、一般朋友（不含 Shorts 與創意畫布）與自訂角色均使用自身靜態照片，無照片或載入失敗顯示首字，不再載入嘴型／影片／半寫實程式。一般老師通話前不顯示中央大照片，沿用標題小頭像按需展開左上方靜態照片，照片本體支援非被動觸控拖曳、滑鼠／觸控筆指標捕捉及方向鍵移動（無四角定位按鈕）；僅在開啟期間監聽尺寸，受標題列、可視範圍與通話控制區限制，每次新通話預設收起、不儲存位置；保留既有選角與試聽。共享音訊的 RMS envelope 仍供既有功能使用，不改音訊播放、麥克風、權限或角色資料。
