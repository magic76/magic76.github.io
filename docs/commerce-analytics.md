# 商業化事件（2026-12-07）
- 瀏覽器：commerce_offer_view（實際 viewport 可見至少 25%）、commerce_buy_click、commerce_login_click；商品使用固定 enum，管理員驗收使用 _admin 後綴。commerce_free_exhausted 記錄已驗證的免費秒數歸零，每瀏覽器台灣日去重。
- 語音驗收：voice_paid_purchase_click、voice_paid_order_created、voice_paid_checkout_ready、voice_paid_payment_success、voice_paid_credit_granted。付款成功與入帳分開，僅由後端已提交帳務寫入，重複通知不重複記錄。checkout_ready 不聲稱實際抵達藍新。
- 現有命書事件保留；舊 entry_view 為 API 載入，不用於新版曝光指標。付費分頁依商品及正式／驗收篩選，期間彙總獨立於最近 500 筆明細。各階段為同期間事件，不是同一批訪客轉換率。Analytics Engine 為近似分析，不是營收帳本。
- 不新增資料表、不改付款權限、價格、授權或扣款，不記錄姓名、命盤、金鑰等資料。沒有回填歷史曝光。公開語音商品後續開放時須在相同可信帳務邊界加入對應 public 事件。

- D1 帳務統計使用已付款、尚未退款／拒付且有付款交易識別的訂單，固定商品清單，依正式／驗收分開；重購以本期購買帳號截至目前同商品至少兩筆已付款訂單計算。錢包結算與首次扣秒由 ledger 計算，因額度可合併使用，無法按個別訂單或正式／驗收歸因，故獨立顯示所有來源合計。
