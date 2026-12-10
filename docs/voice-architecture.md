# Koolo 語音架構與介面契約

狀態：第一階段已合併；第二階段 2a 候選（事件契約＋朗讀純政策切片，待驗收）。基準 `728a90970043b14a888578957fe11b5e9ca51614`，2026-12-10。這是現況及後續切片路線，不代表已完成引擎遷移。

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

## 2a：事件與狀態轉移契約（基準 e7fc72cde3a373ebb5b1836ef49fc0e5f2cdb90a）

事件同步送至 session 擁有者；React 仍依現有 generation/active guard 過濾過期事件。回呼可能重複（例如 connecting、speaking=false），不得假設恰好一次；終止回呼與狀態通知不是同一事件。以下是公開觀察面，不是新的 reducer 或第二套狀態機。

| 事件／欄位 | 參數與觸發時機 |
|---|---|
| onState | string；requesting-mic（語音取得媒體）、connecting（含候選重連）、ready（setup 成功或 mic upgrade）、error/stopped（失敗或結束）。text-only 跳過 requesting-mic。 |
| ready / running / model / micMuted / textOnly | ready/running/micMuted/textOnly 為 boolean，model 為 string（初始空字串、候選時更新）；ready=false 不等同 running=false；shutdown 完成才清 running。 |
| onStatus | string；即時狀態提示，非機器可解析的狀態碼。 |
| onSpeaking | boolean；實際 PCM 播放開始／停止、interrupt、開場釋放與 turn 收尾均可能觸發。 |
| onOpeningProtectionChange | boolean；開場/下一篇保護設置或解除；解除先清旗標及計時器，再通知。 |
| onOpeningProgress | idle/article-waiting/voice-preparing/slow/article-slow/audio-timeout/article-timeout/spoken/skipped/retrying；文章到達可進 voice-preparing；等待可 slow → retry，收到 PCM 可 spoken；25 秒 fast 開場絕對期限；跳過不製造音訊或評估證據。 |
| onPassageRequestChange | pending → ready/failed；只有實際接受下一篇工具結果後釋放才 ready。 |
| onReadingPhase | ready → reading → reviewing → ready；begin/finish 失敗不發假事件；實際有效 review 且播放排空後才回 ready，重連亦可 reset ready。 |
| onInputTranscript / onOutputTranscript / onTranscriptTurn | string 增量／清空、turn 與已保存 turns 陣列；輸入／輸出可能為空。 |
| onTurnComplete | 含 input/output/model/hadAudio/hasValidOutput 等的 turn；服務端完成不等同播放排空，不得提前宣告可收音。 |
| onTerminal | {state,error,status}；正常 stop 或終止清理後送出；部分 error/stopped 狀態通知在清理前，不能從 onState 推定媒體已釋放。 |
| onRecovered / onResumed / onResumptionHandle | {model,resumed}、{model,resumeCount}、string；候選 setup/啟用成功後才 recovered；resume 成功才 onResumed；handle 來自服務端。 |
| onMicHealth / onMicMuted / onVolumeChange / onOutputLevel | 健康快照、boolean、0–300 百分比、0–1 envelope；觀察媒體，不授權、不判定評估。 |
| onToolCall / onToolDiagnostics / onPromptSetup | 既有同步 tool 回應與診斷資料，原 wire 回覆順序不變。 |
| onTurnWatchdog / onListeningPhase / onLocalUtteranceEnd | checking/no-transcript、speaking/waiting、無參數；救援行為屬 2b，本片不改。 |
| onError / onGenerationComplete / onVoiceExchange | Error、string、無參數；錯誤、文字生成完成、合格語音交換，各自獨立。 |

主要合法路徑：未啟動 → requesting-mic（語音）/ connecting（文字）→ connecting → ready → stopped；恢復時 ready → connecting → ready，失敗可 error；使用者取消可以從 connecting/requesting-mic 直接 stopped。onTerminal 到達時 ready/running 為 false。手動朗讀與開場階段是獨立觀察維度，不以單一狀態取代。

`tests/voice-event-replay.test.js` 直接從 Git object 讀取固定 base 的 crew-live.js，再在隔離 VM 重播當前檔案：五種情境（開場、斷線、手動朗讀、主、輔 session）；fake WebSocket、假時鐘、假媒體、無真實憑證；比較 callback 參數、時序、每筆 ready/running/model/micMuted、wire 與清理紀錄。CI checkout 使用 shallow clone（fetch-depth:1）：測試先執行 `git show <base>:crew-live.js`；若指定 base object 不在本機，執行 `git fetch --depth=1 origin <base>` 後重試 `git show`。仍取不到時直接讓測試失敗；不得 skip、複製引擎或改用固定事件快照。本機若 shallow 亦依此取得指定 commit。不儲存第二份引擎或硬編碼 callback 快照；覆蓋性斷言防止空 trace 等價。

### 2a 純政策切片與機制邊界

`web-spa/src/live/readingOpeningPolicy.ts` 是 React 朗讀入口擁有的純決策：是否保護開場、是否等待文章、工具門控及 quote 接受條件、是否已有文章、25 秒上限、文章／語音階段的慢與重試時限、timeout 分類與提示、retry/下一篇話術。PronunciationPage 明確提供 policy，useLiveSession 只轉交 typed option；沒有新全域、session owner 或載入腳本。無 policy 的既有 classic Session 維持原行為；這是保留既有 standalone contract，而非新相容 adapter。第一階段 25 個公開方法及 5 狀態字段不變。

未抽離的部分：_protectOpening / _releaseOpeningProtection 涉及同一 attempt 的旗標、pre-setup PCM 清空、timer 釋放、onPassageRequestChange 與 onOpeningProtectionChange 的先後；_fastOpening* 的 timer 生命週期及 PCM 到達時的清理同理。beginReading/finishReading/requestNextPassage/retry/skip 先同步驗證 attempt 及播放狀態，才送既有 wire 或變更 readingPending／openingProtected／watchdog，再通知 UI。這些目前不能單獨上移而不跨越原子邊界；保留引擎持有，未新增相容層或將整個 session 傳給 policy。下一片若要移出，需先固定更細的原子活動操作；不得順帶搬 _armReplyTimeout/_armTurnWatchdog 的評估救援（2b）。非 React 舊使用面仍需要原先產品預設，等階段 5 清查後再移除。這是部分政策上移，不是完整朗讀引擎遷移。

重播以 base 原始 classic engine 對 head 真實 engine＋React policy；同一 fake transport/time 步驟，包含 wire 與 callback/state 序列，另以修改 voiceStage.retryMs 的負向驗證確認新 policy 不是未被呼叫的死碼。
