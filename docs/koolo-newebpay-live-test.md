# 藍新正式金流驗證台（僅管理員）

- 入口 https://koolo.app/admin/payment-test?provider=newebpay ；沿用既有 Koolo session 與 /usage 管理員驗證。`/admin/payment-test` 預設也是藍新；舊綠界 POST 不會轉成藍新交易。
- Cloudflare Pages Production runtime：NEWEBPAY_MERCHANT_ID（Text）、NEWEBPAY_HASH_KEY（Secret）、NEWEBPAY_HASH_IV（Secret）、NEWEBPAY_ENV=production（Text）、NEWEBPAY_ENABLED（Text，僅 true 允許建立訂單）。不得放入 GitHub 或 VITE_。
- 合併及部署前，經授權在既有 CREW_AUTH_DB 執行 migrations/crew-auth/0090_newebpay_live_test.sql。未執行前驗證台須禁止建立訂單。此表獨立，不能開通命書、會員或語音權益。
- 先檢查金鑰基本格式、DB、商店及支付工具審核。金鑰格式正確不等於可收款。確認商店合約、允許的驗證付款人及金額，才可發起真實 NT$10 測試。每日滾動24小時最多三筆藍新驗證訂單；重送同一表單不重新簽發。
- MPG 付款頁由藍新提供，明確點選付款後才前往 core.newebpay.com。API 固定啟用信用卡、Apple Pay、Google Pay（ANDROIDPAY）、Samsung Pay（SAMSUNGPAY），停用尚未啟用的 LINE Pay；實際顯示由商店資格和付款裝置決定。保留既有 LINE Pay 訂單的有效通知驗證。支付方式寫在程式中，不新增環境變數。
- NotifyURL: https://koolo.app/api/fortune/newebpay/live-test-notify；驗章解密後核對商店、訂單、固定金額、支付類別與交易號。D1 原子更新及唯一交易號避免重複入帳。關閉新訂單開關後仍須接受既有交易的有效通知。
- ReturnURL: https://koolo.app/api/fortune/newebpay/live-test-return；僅導回管理員頁，絕不確認付款。兩個 URL 不得混用；API 指定即可，不用在商店後台再填。WAF 不得阻擋合法 provider POST。
- 單筆查詢 API 1.3：驗證 CheckValue/CheckCode、比對訂單和交易號，狀態只做對帳提示，不能寫 paid_at（CheckCode 未涵蓋所有狀態欄位）。無有效通知時先等10分鐘，查詢間隔10分鐘。付款完成但查詢或通知不一致時人工確認，不得重複付款。
- 退款與取消授權先在藍新後台人工執行並核對結果，再於已驗章付款的本人驗證訂單選擇「已取消授權」或「已全額退款」、勾選確認並儲存；錯誤登記可清除。人工狀態與台灣時間登記時間獨立保存，不影響原始付款通知、查詢或權益。本站無退款 API；僅支援固定 NT$10 驗證單全額退款。部署前必須經授權執行 `migrations/crew-auth/0094_newebpay_manual_status.sql`，保留既有資料。
- 參考：https://www.newebpay.com/website/Page/content/download_api ，舊版官方 NDNF 1.1.8 第4章。官方下載列表現列 NDNF 1.2.6 / MPG 2.3，本次尚無法讀取最新版全文；本實作的 2.3 版本號、欄位及通知 ACK 等需核對最新手冊或測試區互通後才能核准正式部署。不得以 offline 測試取代真實驗收。
- 回退：關閉 NEWEBPAY_ENABLED，先確認所有未結訂單；保留通知端點和金鑰處理晚到通知，禁止直接刪除交易資料。
