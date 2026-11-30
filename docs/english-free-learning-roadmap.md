# Koolo 免費英文學習 Roadmap

更新日期：2026-11-29｜範圍：Web、英文學習優先（繁中解說、英文教材；兼容既有 i18n）

## 目標與非目標

讓使用者不登入、不提供 Gemini Key、不使用付費 AI API，也能每天完成 10–30 分鐘的有效英文學習。以免費教材、互動練習、回訪及自然搜尋流量建立未來廣告變現基礎。先服務成人自學者，涵蓋 A1–B2，優先日常、旅行、職場與實用寫作；程度與主題可以擴充。廣告、金流改動、其他語言與原生 Android 實作不屬於本 roadmap；現有即時 AI 老師是可選延伸，不是完成免費練習的必要條件。

## 目前盤點（master 靜態程式碼，非瀏覽器驗收）

- `web-spa/src/pages/LearnHubExtras.tsx`：專題教室顯示文法 24 堂、寫作 12 堂；另有自主練習、聽力、閱讀、收藏複習、推薦課程。
- `web-spa/src/teacher/courseCatalog.ts`、`CoursePage.tsx`：已有情境與專題課程、單元及進度機制；需檢驗哪些內容可完全獨立於 AI、哪些為課程簡報或通話入口。
- `VocabularyPage.tsx`：選擇題、例句、語音、收藏、單字進度已有實作。
- `PhrasebookPage.tsx` 路由及 `LearnHubExtras.tsx`：已有片語、聽力、到期複習入口；需檢驗內容量與實際操作。
- `ReadingLibraryPage.tsx`：現有閱讀素材與朗讀連結，尚未證實有非 AI 閱讀理解測驗。
- `App.tsx`：已有 /learn、/teacher/course/:slug、/teacher/vocabulary、/teacher/phrasebook、/teacher/pronunciation、/teacher/reading-library 等路由。
- 已有入口不代表免費、完整、SEO 可索引或已驗收。以下 checkpoint 預設未完成，先查證、重用，不重複建立。

## 執行規則

1. 以此檔為唯一 roadmap checkpoint；每次先從最新 master 與未合併 PR 查重，再選未完成且依賴已滿足的項目。可獨立的內容與測試可平行，但同一共用元件須協調，避免多份題庫或學習進度。
2. 每次 PR 交付一個可驗收的小增量；PR 中更新對應 checkpoint 的進度、證據及待辦。只有合併後且達到 DoD 才勾選完成；只完成部分時維持未勾選並記錄數量。
3. 原創或授權教材、例句與題庫；人工抽樣核對文法、翻譯、唯一正解、難度與解釋。不可用大量薄內容、同義頁或模板填充追求索引數。數量是規劃上限/階段目標，不是排名承諾。
4. 共用既有學習入口、題庫 schema、學習紀錄、learningDeck、learningSpeech 及設計元件；先讀 AGENTS.md 與 docs/quality-gates.md。避免變更 AI 老師行為、跨平台契約或其他語言。
5. 不必登入、無 Key、無麥克風授權即可完成免費題目。語音使用本機/瀏覽器 TTS 或已授權音檔，失敗時仍可看文字與練習；不承諾所有裝置均有離線語音。若是選用 AI 延伸，須清楚標示且不能隱性呼叫。
6. 隱私：不將答題文字、語音或個資傳入分析事件；不為廣告追蹤加強制登入或干擾練習。此階段不加廣告 SDK。

## EN-00 靜態稽核證據（2026-11-29）

基準 master：`17ad11c53933817cc35299d72ffd530aa9d32d09`。本輪讀取實際 source 與 sitemap；尚未做 guest/no-key/no-mic 真實瀏覽器、network、SEO HTTP/索引驗證，因此 EN-00 保持未完成。

| 模組 | 已證實的現況 | 缺口與下一步 |
| --- | --- | --- |
| 文法、寫作 | `topicCourseMaterials.ts` 有 24 文法、12 寫作，共 36 份原創雙語教材；每份規則、改錯、一道自練與參考答案。 `TopicCourseMaterial.tsx` 不呼叫 AI；`courseProgress.ts:lessonUnlocked` 對 specialty 無條件開放 | `CourseBriefing.tsx` 仍以 AI 上課為主 CTA；教材在 briefing 後段，使用非英文目標會被 CoursePage 導回 /learn。改免費教材優先、可分享深連結；加可確定答案的測驗，不恢復 AI 文字課。EN-01/02/11/13 |
| 情境課程 | `courseCatalog.ts` 已有 travel/business/daily 等 tracks；一般課程循序解鎖，非 specialty 的 briefing 主要是任務、暖身及 AI CTA | 免費情境教材獨立於 AI 課程完成進度；保留現有語音課程解鎖語意。EN-01/12 |
| 單字 | `vocabularyCatalog.ts` 30 個核心詞＋`androidVocabularySeed.ts` 520 個 seed，依原始詞小寫去重後共 536 個；核心有例句、seed 例句預設為空 | 不需再為數量新增 300 詞；補例句和難度覆蓋。**P0 成本缺口：VocabularyPage.tsx mount/難度變更 effect 無條件呼叫 ensureVocabularyContent，後者可能因缺例句、題庫不足或非繁中 gloss 呼叫 CrewAI.call。即使繁中也可能觸發，不可標示已零 AI。** 先移除隱性生成，保留靜態題庫/舊快取並處理非繁中 fallback。EN-01/21 |
| 片語、聽力 | `dailyPhrases.ts` 英文固定 8 句，預設每天輪替 5 句；`PhrasebookPage.tsx` 聽力池為今日片語＋收藏，已有選擇題、重播、翻譯 | 乾淨訪客資料時題庫狹窄；擴充原創情境題庫、題組及學習解析。EN-21/22 |
| 收藏與複習 | `learningDeck.ts` localStorage、到期複習，保存最多 200 筆 | 先確認收藏上限與 300 詞題庫是不同需求；評估進度、錯題與資料保留，不直接更換 key。EN-21/25 |
| 發音 | `learningSpeech.ts` 使用 Web Speech 或既有 native bridge，無直接 CrewAI 呼叫；`PronunciationPage.tsx` 使用 useLiveSession，現有糾音屬 AI | 免費發音只依賴播放及文字對照；跟讀錄音可選，不宣稱 AI 糾音免費或全裝置離線。EN-24 |
| 閱讀 | `readingLibrary.ts` 共 9 篇；`ReadingLibraryPage.tsx` 顯示文章並連到 AI 朗讀糾音 | 加非 AI 理解測驗與解析，保留原文；核對來源及授權。EN-23 |
| SEO | 根目錄 sitemap.xml 含 /teacher/ 及 travel/business/daily/teamwork/tickets/services 的 zh-Hant/en URL；未見 /learn、grammar、writing 或 36 篇 briefing 獨立 URL | 先查 build 產物、canonical、robots、HTTP 與 GSC；不直接將 query URL 塞 sitemap。EN-03 |
| 進行中 PR 查重 | open PR 包含 roadmap、教學文章回頁首、P2 Hooks、移除 AI 課後評估、首頁 banner、付款流程 | 先保持與這些變更不重疊；動程式前重新查 PR changed files 與最新 master。 |

### EN-00 剩餘驗收

- [ ] 用新瀏覽器 profile，無登入/Key、拒絕 mic，逐一開啟 /learn、文法/寫作 briefing、單字、片語/聽力、閱讀、收藏，記錄阻塞與 network（區分靜態資源、分析事件、付費 AI）。
- [ ] 各題庫驗證內容品質、實際可選題目與本機保存；既有詞數不是 536 個都有例句或已驗收。
- [ ] 驗證公開頁 HTTP、原始 HTML、canonical、robots、sitemap 與 GSC 實況；不把 sitemap 檔案內的 URL 當成 Google 已索引。
- [ ] 修正前再次確認未合併 PR 與最新 master，避免覆蓋既有 hooks/文章捲動變更。

下一個程式 PR 建議：EN-01a 去除單字自主練習的隱性 CrewAI 生成（不改 AI 老師、不新增設定依賴）；EN-01b 免費教材入口與 AI 選用流程；再共用測驗及 SEO。

## Checkpoints

### P0：地基、可發現性與免費流程

- [ ] EN-00 現況與缺口清冊：逐項驗證現有英文路由、題庫/教材數量、guest/no-key/no-mic、網路 API 呼叫、公開頁 SEO、既有 PR；記錄可重用、需補強與缺少的能力。
- [ ] EN-01 免費學習動線：在 /learn 統整教材、練習、複習、繼續學習；訪客可直接選英文，不受 AI 登入或課程鎖定阻擋公開教材；避免重複導覽。
  - EN-01b-2 已合併（#1083 / `901b85e3`）：36 堂專題教材優先展示原有免費自學內容，AI 老師移至選用延伸練習；保留 #1068 捲動修正與 #1081 測驗。CI 46234338562 通過；Cloudflare Worker preview 失敗原因及正式站、瀏覽器、Network 驗收尚未確認，整體 EN-01 不勾選。
- [ ] EN-02 共用內容與測驗基礎：穩定 topic ID、slug、level、例句、選項、答案解析、相關主題；共用出題/回饋/重做機制及資料驗證，優先沿用既有結構。
- [ ] EN-03 SEO 基礎：至少 5 個實質英文公開頁完成直接開啟、靜態/預渲染內容、唯一 title/description、canonical、sitemap、內鏈、正確狀態碼；不讓 SPA shell/noindex 或自動跳語系阻擋公開教材；不製造重複 URL。
  - EN-03a 已合併（#1088 / `a7d48e7c`）：10 個易混淆詞主題＋總覽，繁中／英文各 11 頁、共 22 個 canonical URL；React SSG 共用實際教材，獨立 title/description、雙向 hreflang、JSON-LD、生成 sitemap、內容來源 lastmod、公開 Teacher 入口與主題內鏈、不存在 slug 的局部 noindex 404。CI 46237435362 Cloudflare build／產物驗證通過；正式站 HTTP／瀏覽器／GSC 尚待確認；不勾選整體 EN-03。
- [ ] EN-04 量測基線：記錄 GSC 28 天曝光/點擊、可索引頁及實際 PV；匿名事件 learning_start/complete、repeat/review 等先查既有事件再重用，排除管理與 QA 流量；區分免費與 AI 使用。資料尚少時明列未知。

### P1：先做可搜尋、可親自學習的內容（EN-00/01/02 先完成；EN-03 SEO 可平行）

- [ ] EN-10 英文易混淆詞：首批 10 主題（say/tell、speak/talk、borrow/lend、bring/take、look/see/watch、make/do、affect/effect、since/for、much/many、job/work）；每篇至少 4 例句、5 題及逐題解析，擴充到 30，再視搜尋需求到 100。
  - EN-10a 已合併（#1087 / `1e6fcab7`）：10 組、42 個雙語例句及 50 題本地測驗，沿用 SelfStudyQuiz；英文 /learn 有入口，`/teacher/confusing-words` 及各 slug 可直接開啟，非英文學習設定不主動推薦但可直接讀取英文教材，不改設定。CI 46236556664 通過；未完成正式站、瀏覽器、Network、獨立內容驗收或 EN-03 靜態 SEO／canonical／sitemap，不勾選整體 EN-10。
  - EN-10b 候選（`chatgpt/seo-en-10-confusing-words-20261130`）：新增 20 組原創易混淆詞、80 個雙語例句、100 題逐題解析，累計 30 組／122 例句／150 題；保留既有 slug 與題目 ID，沿用免費頁面和中英 SSG；擴充 SEO sitemap／canonical／hreflang 回歸預期。資料靜態檢查通過，exact-head CI、正式站與人工內容驗收待確認。
- [ ] EN-11 文法自學：先稽核既有 24 堂；補 A1–B2 文法文章與互動題，每堂至少 5 題及解析。首批完成既有課堂免費動線；再補至 40，之後視需求到 80 主題（時態、冠詞、介系詞、假設語氣、關係子句等）。
  - EN-11a 已合併（#1086 / `4f6478bd`）：保留 #1081 的 15 題，補上 21 堂各 5 題，共 A1/A2/B1/B2 各 30 題、24 堂／120 題；原創英文三選一、唯一預期正解及繁中／英文解析。共用既有引擎、教材 ID 與 UI，無新增 API、課程進度或路由。資料對應及計分回歸新增；CI 46238137162 通過；Cloudflare Worker preview 仍失敗，瀏覽器、Network 與教材品質驗收未完成，不勾選整體 EN-11。
  - EN-11b 候選（`chatgpt/en-11-grammar-expansion-20261130`）：新增 16 個 Web 免費文法主題（每級 4），共 40 主題、200 題；共用既有教材、題庫及 SelfStudyQuiz；新增教材與 80 題完成靜態資料驗證，原 24 堂老師引導課、Android 契約、課程進度分母保持不變。CI、瀏覽器、Network、內容驗收待確認。
- [ ] EN-12 情境英文：重用旅遊、職場、日常課程；首批 10 個獨立可讀主題，每篇 1 組原創對話、至少 5 個實用表達、3 題及語音播放；擴至 30，之後視需求到 100。
  - EN-12b 候選（`chatgpt/en-12-scenario-expansion-20261130`，2026-11-30）：沿用既有 10 堂，新增旅遊 6／日常 8／職場 6 堂原創六句對話，合計 30 情境／180 句雙語對話／150 組表達／90 道唯一正解與雙語解析。沿用 SelfStudyQuiz 和裝置 TTS、更新已知 SPA noindex routes、保持課程 track 與不登入／無 Key／無 mic 的免費練習；靜態資料／回歸／CI 與實際瀏覽器、Network、內容審核待驗，不勾選整體 EN-12。
  - EN-12a 候選（`chatgpt/seo-english-scenario-study-20261129`）：10 個獨立情境（旅遊 5、日常 2、職場 3），60 句雙語對話、50 個實用表達、30 題理解測驗；沿用既有課程 track 連結、SelfStudyQuiz、裝置語音（整段／逐句／片語、正常／慢速、中文顯示切換）。不呼叫 AI、不啟動錄音、不寫課程進度。已知路徑輸出 noindex SPA shell；SEO 預渲染另案，CI／實際 HTTP／語音、Network、內容驗收未完成，不勾選整體 EN-12。
- [ ] EN-13 寫作與發文：稽核既有 12 堂；首批完成職場 email、會議摘要、英文社群貼文、旅遊訊息等 12 堂的免費文章、範例、改寫前後比較、可確定答案的練習及自我檢查表；不假裝本地規則能評估任意文章。
  - EN-13a 已合併（#1089 / `d20aaf02`）：12 堂既有寫作教材各加一組原創改寫前後對照與雙語解析、3 個主題自評項目、3 道明確答案測驗（共 36 題）；沿用既有自由寫作題目與參考答案，頁面記憶體草稿、手動自評，不送 AI、不評定任意文章、不寫課程成績；離開或重新整理清除草稿。既有 120 文法題庫不變。CI 46245915949 通過；正式站、實際瀏覽器、Network、教材審核待完成，不勾選整體 EN-13。
- [ ] EN-14 文法/單字混合測驗：至少 10 組，每組 10 題，依主題/難度可選、作答後解析、重做錯題；避免只包裝同一題組成大量索引頁。擴充至 30 組。
  - EN-14a 候選（`chatgpt/seo-en-14-mixed-quiz-20261130`）：十組各 5 文法＋5 易混淆單字，共 100 個原有唯一題目 ID；依主題／A1–B2 難度篩選，並列真實文法／詞彙分級；SelfStudyQuiz 共用只重做錯題，原題目與解析不複製。`/teacher/mixed-quiz?set=quantity` 可直接開啟，noindex SPA shell，不做薄 SEO 頁。新增資料、計分、錯題、路由及產物回歸；EN-25 #1125 未合併，合併後核對共用元件及分類。CI、裝置／Network 待驗收，未勾選整體 EN-14。

### P2：讓使用者每天回來（重用 P0/P1 共用資料與進度）

- [ ] EN-20 每日學習：5/10/15 分鐘可選任務，結合一篇教材、單字及錯題；完成後展示進度，跨日及時區測試，不強制登入。
  - EN-20a 候選（`chatgpt/en-20-daily-self-study-20261130`）：`/learn` 英文自學優先每日 5／10／15 分鐘計畫，3 個可執行任務（輪替既有文法教材、單字、弱項／收藏複習），顯示真實既有單字答錯及 deck 到期／訂正狀態，無紀錄時明確回退。每種時長各自保存手動勾選、裝置當地日期跨日重設；不虛報練習分鐘或 AI 成績。EN-25 將接續共用題庫錯題及自動完成紀錄。新增日期、持久化及 UI 邊界回歸；CI、真實瀏覽器、Network 待驗收，未勾選整體 EN-20。
- [ ] EN-21 單字、片語與間隔複習：整合既有 vocabulary/phrasebook/deck；首批稽核並建立 300 個有效英文項目（依現有數量決定新增），支援收藏、到期複習、易錯項、重複去除；資料本地持久化。
  - EN-21a 候選（`chatgpt/en-21-vocabulary-review-20261130`）：稽核 Android seed 520 筆＋核心 30 筆去重為 536 個現有 ID；補 330 個原創例句，360 個單字具例句（Pre-A1 217、A2 118、B1 9、B2 8、C1 8；原 seed 無獨立 A1 band，不重標 Android difficulty），另驗證 100 個既有英文片語。保留原 ID、gloss、topic、difficulty 與 localStorage key。`/teacher/vocabulary?review=due|weak` 可直接複習到期／易錯單字，完成一輪不無限重複；收藏例句共用 SaveStudyItem，避免容量上限時無聲淘汰。靜態檢查 360 個例句與 100 片語；新增資料／複習／持久化回歸，CI、瀏覽器、Network、獨立教材審查未完成，不勾選 EN-21。
- [ ] EN-22 聽力：重用 learningSpeech 與片語聽力，首批 10 組（每組 5 題），可重播、調速或可替代控制、作答後逐字稿和解釋；TTS 不可用時可切換閱讀，不請求 AI。
  - EN-22a 候選（`chatgpt/en-22-listening-20261130`，2026-11-30）：A1–B2 共 10 組原創語篇、50 題唯一正解與繁中／英文解析；既有 `/teacher/phrasebook?view=listening&set=station-notice` 題組深連結，英文先顯示分級聽力、保留既有片語辨識及其他語言。重用 learningSpeech、SelfStudyQuiz，答題後可展開完整逐字稿，正常／慢速重播，語音失敗轉閱讀；不需登入、Key、mic 或 AI。靜態資料檢查 10 組／50 題，新增回歸測試；exact-head CI、裝置、Network 與內容獨立驗收尚待完成，未勾選 EN-22；正式進度持久化由 EN-25 負責。
- [ ] EN-23 閱讀理解：重用閱讀素材庫，新增至少 10 篇 A1–B2 原創/授權短文，每篇 5 題含主旨、細節、推論，附難詞及答案依據；可選語音但不必開啟 AI 糾音。
  - EN-23a 候選（`chatgpt/en-23-reading-20261130`，2026-11-30）：既有閱讀素材庫前置 A1–B2 十篇原創短文，每篇四個難詞、五題（主旨 1／細節 3／推論 1）及繁中、英文答案依據；沿用 SelfStudyQuiz、ReadingPassage、learningSpeech，`/teacher/reading-library?study=reading-lost-key` 深連結。原經典素材與 AI 朗讀入口保留為選用。靜態檢查十篇／50 題，新增回歸；CI、本機 hooks、瀏覽器、Network、內容獨立審核待完成，未勾選 EN-23。
- [ ] EN-24 發音自主練習：音標、最小音對、重音及跟讀；至少 20 組本地播放/對照素材。可選本機錄音需明確授權，不用麥克風亦可完成；不宣稱未實測的自動評分。
  - EN-24a 候選（`chatgpt/en-24-english-pronunciation-20261130`，2026-11-30）：24 組美式 IPA 對照、最小音對、單字重音及原創句子跟讀，沿用裝置語音、正常／慢速、文字發音提示及手動完成進度；不要求錄音、mic、登入、Key 或 AI，不宣稱自動評分或所有裝置離線。保留原 AI 朗讀糾音路由；互動練習頁 noindex。API-only 靜態檢查，待 exact-head CI、Muse 教材／裝置／Network 驗收，未勾選。
- [ ] EN-25 錯題與學習進度：共用紀錄、弱項分類、錯題重做、收藏和完成紀錄；測試重新載入及清除資料，避免覆寫既有進度。
  - EN-25a 候選（`chatgpt/en-25-study-history-20261130`）：共用 SelfStudyQuiz 每次有效作答記錄題目 ID、對錯、分類、完成題組及最佳分數；獨立 versioned localStorage，不覆寫 AI 課程、單字、收藏。`/teacher/phrasebook?view=review` 前置弱項與錯題，答對解除待重做、保留歷史，聽力／閱讀／情境回原教材避免缺少語篇；收藏沿用 SaveStudyItem/learningDeck，確認後僅清除自學紀錄。EN-20 #1124 尚未合併，日任務自動同步待兩支整合；新增持久化、壞資料、清除及回歸測試，CI／瀏覽器／Network 待驗收，未勾選整體 EN-25。

### P3：拓展流量入口與完整學習範圍

- [ ] EN-30 不規則動詞查詢：至少 100 個常用動詞的原形/過去式/過去分詞、例句、搜尋及測驗；有實質解說才建立獨立 SEO 頁。
  - EN-30a 候選（`chatgpt/en-30-irregular-verbs-20261130`，2026-11-30）：100 個不重複常用動詞，提供三態、繁中詞義、原創雙語例句，查詢原形／過去式／過去分詞／中文；十組各 10 題重用 SelfStudyQuiz，裝置語音可選，無登入／Key／mic／AI；`/teacher/irregular-verbs` 為互動 noindex shell，獨立 SEO 解說頁待 GSC／內容審核。API-only 靜態結構檢查，exact-head CI、Browser、Network 待驗；未勾選。
- [ ] EN-31 多益導向自學：首批 100 個職場詞彙、10 組原創練習，涵蓋閱讀與聽力；清楚標註非官方、非真題，不承諾分數，按需求擴展至 50 個主題。
  - EN-31a 候選（`chatgpt/en-31-workplace-english-20261130`，2026-11-30）：100 個不重複職場詞彙及原創雙語例句、10 組 A2–B2 閱讀／聽力原創短文（各五組）、共 50 道唯一答案與雙語解析；選用裝置語音與可揭示逐字稿，純文字也可完成、不登入／Key／mic／AI。強調非官方非真題、不預測分數。互動路由 noindex、回歸與 CI／瀏覽器／Network／內容抽查待驗，未勾選。
- [ ] EN-32 英文自我程度檢測（待產品確認）：可選非 AI 自學測驗，至少 30 題涵蓋詞彙/文法/閱讀，提供粗略 A1–B2 學習建議，非正式 CEFR 認證；不恢復已移除的強制評估入口。
  - EN-32a 候選（`chatgpt/en-32-english-level-check-20261130`，2026-11-30）：30 題原創題庫，詞彙、文法、閱讀各 10；依答對題數及三領域表現給 A1–B2 粗略建議並指出待加強項目，明示非正式 CEFR 認證、非強制；沿用 SelfStudyQuiz 與本地成績、不登入／Key／mic／AI，新增可選回傳成績 callback 不改既有用法。互動頁 noindex，API-only 靜態檢查及 CI／真實瀏覽器／Network／內容審核待驗收，未勾選。
- [ ] EN-33 免費英文遊戲：首批 2 種，如單字拼字及句子重組；題庫共用、可重玩、手機可操作，不新增 AI/文字聊天或改動既有 AI 遊戲。
  - EN-33a 候選（`chatgpt/en-33-free-english-games-20261130`，2026-11-30）：重用既有 confusingWords 題庫做單字拼字、EnglishScenarios 原創對話做點選句子重組；行動裝置可點選/輸入、雙語提示、答錯可看原句、重玩換序、可選本地 TTS 與安全保存至既有 learningDeck（滿 200 筆不覆蓋）。純前端、無登入／Key／mic／AI、無新 analytics 或套件；互動頁 noindex。新增確定答案與導航回歸；API-only hooks/CI/手機/Network 待驗，未勾選。
- [ ] EN-34 搜尋工具：不規則動詞之外，依 GSC 實證擇優做介系詞查詢、常見錯誤、搭配詞/句型工具；首批 3 個有用工具，不做需要付費 AI 的假翻譯/文法檢查。
  - EN-34a 候選（`chatgpt/en-34-english-lookup-tools-20261130`，2026-11-30）：三種編輯式查詢工具各 10 條原創規則／雙語例句／單選練習（共 30 條、30 題），查無資料時明確顯示空狀態，不假裝任意文字翻譯或文法診斷；選用裝置 TTS、learningDeck 收藏（200 筆滿額不覆蓋）、SelfStudyQuiz、自學入口；互動 noindex、無登入／Key／mic／AI／新 analytics。GSC 實證查核：SEO Agent `seo-report/latest.json`（11/18–11/24）全站 132 曝光／3 點擊，僅 9 項可見查詢且無介系詞／常見錯誤／搭配詞需求詞，因此三工具是產品**候選**，尚非 GSC 證實的擇優結果；詳見 `docs/english-free-search-tools-evidence.md`。exact-head CI、正式站、裝置、Network 與語言內容人工抽驗待確認，保持未勾選。
- [ ] EN-35 內容拓展：基於真實 GSC 查詢、完成率與留存，選擇前述系列下一批 10–20 頁；不以 380 頁為硬性 KPI、不自動大量發布薄內容。

### P4：成效驗證與商業化前置（不實裝廣告）

- [ ] EN-40 每 28 天比較自然搜尋點擊、有效索引、免費學習啟動/完成、D7 回訪、PV、每次學習 AI 成本；資料不足不宣稱改善。流量里程碑 1k/10k/100k 月 PV 為規劃觀察點，不是收入保證。
- [ ] EN-41 評估廣告適配：識別合規、內容充足且不打斷練習的候選版位；不在私人聊天或通話加廣告；後續獨立決策 AdSense、同意管理、兒童情境與成本模型。
- [ ] EN-42 英文流程成熟後再評估其他語言；不先複製大量英文模板。

## 每個功能的完成定義（DoD）

- [ ] 目標與既有路由/資料查重；可免費完成且無隱性 AI API 請求（檢查 network），無登入、Key、mic 阻塞。
- [ ] 內容符合目標難度，原創/授權，題目、正解與解析經驗證；有錯誤與空狀態處理。
- [ ] 手機與桌面實測，手機窄寬度無水平溢出，鍵盤操作可用，點文章從頁首閱讀；返回與重載不丟失應保存進度。
- [ ] 公開可索引內容具唯一且可直接讀取的頁面、內鏈及 SEO；純互動狀態不強制索引。保留其他語言既有功能。
- [ ] 合適單元測試/回歸測試及匿名事件驗證；依 AGENTS.md 實際執行 verify:commit、verify:push，必要時 verify。API-only 明列無法執行本機 hooks，必須 exact-head CI 通過才合併；未做裝置驗收明列。
- [ ] 更新此檔對應 ID、PR、commit、上線 URL、驗收證據與剩餘工作；待使用者明確授權合併。

## 執行紀錄與下一步

| 日期 | ID | PR / commit | 狀態 / 證據 |
| --- | --- | --- | --- |
| 2026-11-29 | Roadmap | #1074 / d77d3f26 | 文件已合併；靜態盤點完成，尚未驗證使用者端 |
| 2026-11-29 | EN-01a | #1076 / 7236b967 | 已合併；exact-head CI 46221386803 通過（incremental lint/secrets/選測、typecheck、build、bundle、i18n）；實際瀏覽器網路驗收待確認，未勾選 EN-01 |
| 2026-11-29 | EN-01b-1 | #1077 / e8992522 | 已合併；CI 46221670208 通過，免費學習分區優先。實際瀏覽器／部署待驗證 |
| 2026-11-29 | EN-02a / EN-11 pilot | chatgpt/english-self-study-quiz-20261129 | 共用本地選擇題狀態、資料驗證、逐題解析、分數及重做；既有 Be 動詞、一般現在式、冠詞各 5 題（15 題），雙語解析。只記錄本次自學，不寫 AI 課程進度；持久化／錯題本、其餘 21 堂及共用內容 schema 待後續。#1068/#1066 尚未合併，避開其 CourseBriefing/CoursePage；EN-01b-2 仍待辦。CI 與實際驗收待確認 |

下一個 checkpoint：EN-00（靜態稽核已記錄，瀏覽器/network/SEO 尚待驗證）；接著 EN-01/02/03，再交付 EN-10 首批 10 個易混淆單字主題（可重用現有題庫時優先整合）。文法、職場及旅行內容可在共用架構確立後分工。所有數量、優先級和商業化里程碑均為可調整的初始規劃。
