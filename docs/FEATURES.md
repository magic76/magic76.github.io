# Koolo 功能、入口與狀態

本表描述 master 的程式入口與分流（整理基線 `a4ab67ea78f7766acdf7188e8f94164e629d39e1`），不是正式環境驗收報告。路由存在不代表開放、可匿名使用或可付款。語系支援、額度、登入、管理員及其他開關看對應實作與正式設定。

## 主要入口

| 導覽 | 路由 | 內容 |
| --- | --- | --- |
| 首頁 | `/` | 產品入口、快捷操作與推薦 |
| 學習 | `/learn` | 老師、單字片語、朗讀糾音、教材及需要語音的遊戲 |
| 探索 | `/explore` | 命理、遊戲、故事、研究情報、即時翻譯 |
| 聊天 | `/chat` | AI 朋友、Shorts、陪伴型遊戲 |
| 我的 | `/me` | 帳號、命理／故事紀錄、AI Key、設定及依資格顯示的功能；學習紀錄集中在 `/learn` |

產品介紹 `/features/`（英文 `/en/features/`）為獨立公開推廣入口，使用獨立品牌行銷版型（無 App 五分頁導覽），保留雙語 SSG、SEO 與社群分享資訊；從首頁底部或分享網址可進入，主打即時語音老師、朗讀糾音、AI 朋友與多 AI 英文辯論（沿用原資格限制），不宣傳即時翻譯或研究情報；其他功能仍可在原入口使用，不變更額度、登入或付款權限。第一版使用繁中與英文，其他介面語系暫用英文介紹文案。

## 功能索引

| 功能 | 程式入口／路由 |
| --- | --- |
| AI 朋友 | `/friend/live`；朋友目錄由 `/chat` 進入 |
| AI 老師 | `/teacher/live`、`/teacher/practice` |
| 日文自學教材 | `/teacher/japanese`，共 60 堂：五十音 10、文法 18、旅遊會話 12、日常表達 8、單字記憶 6、閱讀 6 堂；學習語言設為日文後於學習頁顯示；透過首次學習語言確認、對話偏好或設定切換。教材可離線閱讀（載入後），裝置日語語音可用時播放，AI 練習沿用既有額度與複習／朗讀入口；完成標記不是能力認證。 |
| 朗讀糾音、教材陪讀 | `/teacher/pronunciation`、`/teacher/textbook` |
| 單字、片語、課程、學習報告 | `/teacher/vocabulary`、`/teacher/phrasebook`、`/teacher/course`、`/teacher/reports` |
| 朋友動態 | `/teacher/shorts` |
| 遊戲 | `/games`、`/games?mode=voice`、`/games?mode=friend` |
| 雙 AI 對話 | `/lab/ai-talk` |
| 即時翻譯 | `/explore/translate` |
| 命理、故事、研究 | `/fortune`、`/story`、`/research`；命理首頁以三種免費命盤入口及每日小卡為主；右上「我的命書」直達 `/fortune/purchases`，只列已付費報告；免費測算不新增永久歷史，人生解析沿用當次記憶體資料，舊歷史網址轉往付費清單；每日小卡以既有本機規則計算，不呼叫 Gemini 或 Zoe，舊 `zoe=1` 連結仍可看小卡。每日小卡直接顯示主題、建議、提醒與簡短參考資訊，不再提供完成打卡、連續天數或展開細節；原命盤入口仍保留。正式命盤解說及購買入口不變。 命格分享預覽、PNG 下載與分享沿用同一 1080×1350 收藏卡渲染器；依公開命格配置配色，保留角色原圖、精簡分析與邀請連結，不顯示生成日期或私人出生資料。 命盤與免費解析優先；命格角色以橫向分享入口呈現，完整角色解析可展開。分享卡使用公開角色、既有命理次級規則自動推導天賦、行事風格、反差及免費測算邀請；27 種次級規則支援既有 11 語系，無問卷或人工選擇，缺乏有效次級線索不硬補反差；分享 PNG 以置中天賦、對齊標籤與差異化字重呈現，依實測換行高度分配留白，縮短底部引流資訊並省略象徵說明行（網站既有說明不變）；分享網址仍只含公開角色識別碼；分享預覽優先顯示分享、下載及複製貼文，完整文字及次要分享操作預設收合。分享連結直接承接同類型的免登入免費測算；付費命書與語音解說權限維持不變。 |
| 帳號、設定及購買支援 | `/account`、`/settings`、`/purchase-info`、`/me/orders` |

[crewNavigation.ts](../web-spa/src/pages/crewNavigation.ts) 是遊戲分類來源：需語音的遊戲歸學習（例如二十問、海龜湯、荒謬新聞、荒謬法庭）；陪伴型遊戲歸聊天，分類依是否必須通話而非是否使用 AI。保留原網址。教材內容與可用語言以 [teacher 模組](../web-spa/src/teacher/) 為準。

## 限制／驗收項目

- 管理用途的使用統計、音色、提示詞、回饋管理等入口位於 `/usage`、`/usage/voices`、`/usage/prompts`、`/usage/feedback`；管理員 UI 顯示不是 API 授權，需驗證伺服器限制。
- 付費命書、購買紀錄及語音點數有實作或驗收路由，例如 `/fortune/purchases`、`/me/voice-credits`。公開付款、付費生成及語音扣款是否可用必須分別驗證；不得因文件存在而開放。
- 實驗性／管理員限定功能依現有 gate 和 owner 驗收要求；不得直接移除 gate。新功能需同步更新本表或對應專項文件。

## 已轉址／歷史相容入口

依 [App.tsx](../web-spa/src/App.tsx)：

| 舊路由 | 現行去向 |
| --- | --- |
| `/timeline`、`/timeline/compare`、`/timeline/live` | `/explore` |
| `/timeline/simulate`、`/timeline/observe`、`/timeline/observe/classic` | `/games` |
| `/games/werewolf`、`/games/truth-news` | `/games` |
| `/discover`、`/town`、`/magic` | `/explore` |
| `/play` | `/games` |
| `/briefing` | `/research` |
| `/pricing` | `/purchase-info` |

歷史文件、測試、事件或名稱仍可能存在；不要將相容路由當成新功能，也不要為了清理文件而刪除相容性程式或重新上架已退役入口。
