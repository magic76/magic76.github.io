# 小鴨互動劇場 V2｜美術資產來源與新增下一集指南

## 本集（Episode 1：《今天誰買單？ Who’s Paying?》）資產清單

所有執行期素材位於 `web-spa/public/images/duck-theater-v2/`（總大小 **815.8 KiB**，共 14 檔，均附 SHA-256 於 `manifest.json`）：

- **背景**：`bg_dishwash.webp`（92.4 KiB，洗碗區獨立手繪水彩背景；咖啡館共用既有 `bg_cafe.webp`）
- **小鴨專屬 3×2 圖集（320×320/格）**：
  - `duck_reach_cake_f6_320x320.webp`（82.2 KiB：摸肚、偷瞄、震驚、興奮舉手、伸手撲空、委屈低頭）
  - `duck_pockets_wallet_f6_320x320.webp`（79.8 KiB：翻左口袋、翻右口袋、後退攤手、道謝握手、偷掏錢包、被抓包藏回）
  - `duck_dishwash_f6_320x320.webp`（86.8 KiB：圍裙左刷、右刷起泡、舉乾淨盤子鬆口氣、見新碗堆震驚、死魚眼看鏡頭、眨眼吹泡）
- **貓店員 3×2 圖集（220×220/格）**：
  - `cat_waiter_f6_220x220.webp`（52.0 KiB：遞帳單、端蛋糕、秒撤盤、抱臂盯視、悠閒喝咖啡、比手勢加碗）
- **獨立手繪道具（192×192）**：
  - `prop_bill.webp`、`prop_cake.webp`、`prop_wallet.webp`、`prop_dishes_stack.webp`、`prop_player_hand.webp`、`prop_long_bill.webp`

### 演出新增的 32 格

| 圖集 | 排列 | 用途 |
| --- | --- | --- |
| `duck_acting.webp` | 4×3，每格 256 px | 看帳單、握拳、指向店員、比二、想吃、預備撲空、伸長、垂頭、找口袋、露出皮夾、被發現、假笑 |
| `waiter_acting.webp` | 4×3，每格 256 px | 前兩排為貓點頭、招呼、放下、竊笑、瞇眼、發現、質問、端杯。第三排為小鴨刷洗、舉盤及回頭 |
| `handshake.webp` | 4×2，每格 320 px | 小鴨與玩家的手同格繪製。接觸後上下握兩次，再放開收手 |

這三張透明圖集使用本集定裝圖、手部及貓店員圖集作為參考生成。以 ImageMagick 等比縮至整數格，整理透明度後編成 WebP。開場只在劇場內載入該集使用的圖集。一般情境沿用共用圖集。原有的獨立錢包、玩家手及整疊碗盤保留在清單，這一集無須載入。

### 來源與處理紀錄
- 角色定裝錨點：`web-spa/public/images/picture-english/duck-sprites/duck_idle_f6_320x320.webp`、`web-spa/public/images/picture-english/duck/{cheer-up,get,calm-down}.webp`、`web-spa/public/images/picture-english/duck-props/{bg_cafe,prop_cat_act_f6_220x220}.webp`。
- 初版素材生成方式：原創水彩／墨線風格 3×2 圖集，以 `scripts/game-art/duck-asset-pipeline.py` 執行邊界洪泛去背（`#00FF00`）、綠邊溢色抑制、聯集包圍盒腳底對齊與 WebP 壓縮。無第三方版權素材。

## 如何新增下一集劇本

1. 在 `web-spa/src/teacher/duckTheaterV2/` 新增資料檔（例如 `episodeNext.ts`），依 `TheaterEpisode` 型別定義 `nodes`、`beats`、`choices`、`ending` 與 `phraseComparisons`。
2. 在同一段台詞內，先設定基本姿勢，再用由早到晚的 `cues` 改變角色與取景。`ms` 是相對該段開頭的毫秒，時間到就執行，最後姿勢會延續。只有重複刷洗等動作使用 `duckLoopPoses`。開啟減少動態效果時會使用基本姿勢，請選能單獨交代情節的畫格。
3. 優先沿用 `DUCK_V2_POSE_MAP`、`CAT_V2_POSE_MAP` 與既有道具；若有新動作或場景，依 `koolo-game-art` 流程輸出 3×2 WebP 並註冊至 `assets.ts`。
4. 執行 `validateEpisodeGraph(episode)` 確認所有節點連結正確且全部結局可達，並補上回歸測試。
