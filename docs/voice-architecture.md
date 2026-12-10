# Koolo 語音架構與介面契約

狀態：第一階段（型別與防漂移，零執行期變更）。基準 `728a90970043b14a888578957fe11b5e9ca51614`，2026-12-10。這是現況及後續切片路線，不代表已完成引擎遷移。

## 現況：三層與相鄰核心

```text
React 產品層（web-spa/src）
  teacher / friends / story / games / translation
  live/useLiveSession.ts、live/secondLiveProvider.ts、live/liveTextChat.ts
  GuestLiveStarter、計費與授權 adapter、課程及評估 policy
              │ runtime.ts：型別＋ensureLive / global bridge
              ▼
Legacy 介面層 crew-live-ui.js（舊 DOM 頁面自己的 bind/session/保存/呈現）
  React 只借用 prepareImage；不透過 bind 啟動 React 會話
              │                 ↘ React 直接 new CrewLive.Session
              ▼
傳輸與音訊引擎 crew-live.js（UMD，window.CrewLive + Node module.exports）
  WebSocket / setup / recovery / resume / PCM / capture / playback / teardown
              │
              └─ crew.js（相鄰共用 CrewAI 核心：文字模型、key、舊 UI helpers）
```

基準實查：crew-live.js 2809 個以換行分割的行（含末尾空行），LiveSession.prototype 85 個方法，25 個公開方法、60 個底線開頭的內部方法；crew-live-ui.js 456 行（含末尾空行），匯出 6 個方法；crew.js 238 行（含末尾空行），匯出 14 個方法。數量不是日後固定預算，契約以真實檔案為準。

## 所有權及新功能落點

| 層 | 擁有 | 不應擁有 |
|---|---|---|
| React 產品層 | 角色、目標語言、課程、手動發言 UX、朗讀開場與評估政策、訪客與付費授權及結算、記憶、畫面及 transcript 呈現；主/輔助 Live 實例的生命週期 | WebSocket wire-format、PCM 編碼、音訊裝置與播放圖細節 |
| Legacy 介面層 | 尚存的舊 DOM 綁定、舊頁面 session/persistence；暫時提供 prepareImage | 新產品功能、React 生命週期的第二套管理 |
| 引擎 | 傳輸協定與連線/恢復狀態機、麥克風及 PCM、播放/排空、媒體釋放、通用錯誤/事件、可參數化的活動邊界 | 學習評分、課程開場話術、計費規則、角色決策、React 元件、產品 UI |

目前仍有歷史越界：引擎的 `_fastOpening*`、`_hasReadingPassageTool`、`_protectOpening` 含朗讀政策；`useLiveSession.ts` 集中產品生命週期及大量回調。第一階段不搬、不修改這些實作。未來新功能先問：若換一個角色或頁面仍需同樣機制，且只涉及 transport/audio/state，才放引擎；若涉及課程、評分、用戶資格、話術、付費或呈現，放 React 產品層；純格式轉換放小型共用工具，不增加另一個 session owner。legacy 只修相容性。

所有權：每一通 session 只有一個擁有者；React 路徑由 hook／provider 擁有，legacy bind 僅舊頁面擁有。頁面離開、掛斷及取消由擁有者發出 stop；引擎負責幂等的資源清理、跨 session Android media-release barrier、wake lock 與恢復狀態，不另設產品端重複釋放。額度/Turnstile/付款由既有授權與後端合約決定；引擎不能自行發放資格。

## 介面與契約

- `web-spa/src/lib/runtime.ts` 是現階段型別橋接：LiveSession 的 25 個公開方法與 5 個可觀察狀態字段；方法均存在，模式不支援時回 false 或拒絕 Promise，而非方法不存在。Window 的三個全域仍 optional（腳本尚未載入時確實不存在）。start() 成功回 session，setVolume() 回實際百分比，toggleMic()/setMicMuted() 回實際靜音狀態。
- CrewLive 的 Session、models、sanitizeDetail、bytesToBase64 全部宣告；__test 僅測試用。底線開頭原型方法及未公開的 constructor 內部狀態不成為 React 契約。
- CrewLiveUI.prepareImage 接收影像 Blob/File 與可選尺寸、品質；回 JPEG data、mimeType、preview、width、height、bytes、name。bind、last、patchSession、durationText、transcriptText 仍是 legacy-only，逐項列在測試 allowlist，非 React 公開 API。CrewAI 的 14 個實際匯出均具明確型別，未經驗證的儲存 JSON 用 unknown 而非 any。
- ensureCore / ensureLive 的初始化驗證、預載、平行 fetch、保序執行與重試完全維持效能第四輪。既有防禦判斷保留，這輪不改任何運行時分支。使用端的 type-only 非空斷言僅在既有 guard 之後（課程評估、既有 fortune 追問 hasKey 路徑）。
- `tests/voice-engine-contract.test.js` 從 runtime.ts 實際宣告讀取成員，載入三個真實腳本，驗證方法/屬性存在、kind、反向公開成員與有理由的 allowlist、最小 session 建構、診斷回傳與圖片結果。無外部服務、真實 key、麥克風或 quota 操作。新增公開方法或改名必須同步宣告或有意識更新 allowlist。負向控制涵蓋真實腳本方法改名、新公開方法、缺宣告與種類錯誤。納入現有 Live regression group，不能以基準快照複製第二份方法清單代替真實契約。

## 後續切片（未批准實作）

| 階段 | 最小交付 | 驗收與回滾 |
|---|---|---|
| 1 型別／契約 | 本階段；文件與零 runtime 差異 | tsc、契約雙向與變異測試、既有測試零新增敗 |
| 2 session 狀態機及產品政策 | 先固定事件/狀態轉移契約，再把朗讀開場、評估及角色策略逐段上移；保留引擎的 transport lifecycle | 開場保護、斷線、手動朗讀、評估救援、主/輔助 session lifecycle fixture；同一份錄製事件重播比對 |
| 3 傳輸模組化 | 提取 WebSocket adapter、setup/message codec、重連/resume；保留現有 global façade | lifecycle、text-stream、metered relay、工具回調、goAway、取消與錯誤測試；原 wire messages 不漂移 |
| 4 音訊模組化 | 分別切 capture/PCM、playback/worklet、Android 路由/媒體釋放；不一次重寫 | microphone-routing、input-worklet、播放排空、背景與裝置取消；真機錄音/音量/收音及重入 |
| 5 legacy UI 退役 | 先清查所有舊頁消費者，提取 prepareImage 為 TS 工具，遷移後才刪 bind/UI | 圖片方向/尺寸/MIME/錯誤、舊路徑與 TV 相容、React 聊天/故事/教材圖片流程 |

每個切片一個可獨立回滾 PR。先跑 exact-base/head Node22 tsc、npm test（先於 build）、bundle/i18n、Cloudflare、增量 lint、教師合約/介面；不放寬 gates。保留 360×640、390×844、1280×800 UI 截圖；LY 手機真實打一通（訪客授權、BYOK 或實際批准的用法，mic tap、開場、收音、掛斷、回頁、額度依既有規則）後才由 LY 合併。每片保留原對外 global/URL 相容面直到明確驗證所有消費者；若出現差異先 revert 該片，不以額外相容層掩蓋問題。第一階段不做上述搬移、不動後端、Turnstile、額度或載入順序。
