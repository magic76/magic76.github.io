# 管理員一般通話：免費轉付費驗收

- 僅已登入並由既有 verifyAccess 驗證的管理員，在老師及朋友一般通話 UI 使用。一般用戶購買／付費通話維持關閉；朗讀、其他遊戲、雙人討論等入口未改。
- 免費仍走現有 Guest Worker、180/300 秒、台灣午夜重置。付費僅走 Pages `/api/voice/paid-grant` 及 `/api/voice/paid-relay`，使用既有 KOOLO_PAID_GEMINI_KEY。POST 與 WS 均核對 session、權限、來源、免費已結算耗盡、付費可用餘額；短期簽章 proof 綁定帳號與固定工具範圍，既有 nonce 表一次性兌換。未兌換不預留。兩個邏輯通道共用一個已批准的 D1 paid session，仍由可信 relay 控制 600 秒內的上限與結算。無新增資源、欄位、Secret、排程。
- 前端只有收到 server closing=limit 及 settled（免費0秒／付費尚有餘額）才可進行下一次授權，既有付費餘額提示先告知使用者。主動掛斷、頁面離開、普通網路錯誤、未確認結算均不自動啟動下一段。使用新的 provider WS 而非假造 sessionResumption；保留顯示中的字幕與已確認對話、短期上下文、角色、語言、音量、靜音。連線需短暫重建，不保證音訊零間隙；不重播過往 learner turn。
- 付費來源從正常入口開始或免費自然到期後自動接續，直到購買額度耗盡；免費額度仍優先，不會因免費平台容量滿而直接扣付費。BYOK 不走付費授權。
- 驗收：使用已購入的 300 秒，登入管理員且不設定 BYOK。免費 0 秒時從老師頁開始付費通話，實際 20 秒掛斷；核對 paid session、consume/release ledger、免費餘額及兩通道只扣一次。另於免費仍有時間時驗證自然到期後 UI 保持 connecting 並接續，對話不清空、輔助 token 換新、手動掛斷不自動啟動。API-only 無本機 hooks；CI 及正式真實通話須分別驗收。回滾停用本入口，不動既有錢包、訂單及已結算資料。
