# 小鴨互動劇場 V2｜美術資產來源與新增下一集指南

## 本集（Episode 1：《今天誰買單？ Who’s Paying?》）資產清單

所有執行期素材位於 `web-spa/public/images/duck-theater-v2/`（總大小 **445.5 KiB**，共 11 檔，均附 SHA-256 於 `manifest.json`）：

- **背景**：`bg_dishwash.webp`（92.4 KiB，洗碗區獨立手繪水彩背景；咖啡館共用既有 `bg_cafe.webp`）
- **小鴨專屬 3×2 圖集（320×320/格）**：
  - `duck_reach_cake_f6_320x320.webp`（82.2 KiB：摸肚、偷瞄、震驚、興奮舉手、伸手撲空、委屈低頭）
  - `duck_pockets_wallet_f6_320x320.webp`（79.8 KiB：翻左口袋、翻右口袋、後退攤手、道謝握手、偷掏錢包、被抓包藏回）
  - `duck_dishwash_f6_320x320.webp`（86.8 KiB：圍裙左刷、右刷起泡、舉乾淨盤子鬆口氣、見新碗堆震驚、死魚眼看鏡頭、眨眼吹泡）
- **貓店員 3×2 圖集（220×220/格）**：
  - `cat_waiter_f6_220x220.webp`（52.0 KiB：遞帳單、端蛋糕、秒撤盤、抱臂盯視、悠閒喝咖啡、比手勢加碗）
- **獨立手繪道具（192×192）**：
  - `prop_bill.webp`、`prop_cake.webp`、`prop_wallet.webp`、`prop_dishes_stack.webp`、`prop_player_hand.webp`、`prop_long_bill.webp`

### 來源與處理紀錄
- 角色定裝錨點：`web-spa/public/images/picture-english/duck-sprites/duck_idle_f6_320x320.webp`、`web-spa/public/images/picture-english/duck/{cheer-up,get,calm-down}.webp`、`web-spa/public/images/picture-english/duck-props/{bg_cafe,prop_cat_act_f6_220x220}.webp`。
- 生成方式：原創水彩／墨線風格 3×2 圖集，以 `scripts/game-art/duck-asset-pipeline.py` 執行邊界洪泛去背（`#00FF00`）、綠邊溢色抑制、聯集包圍盒腳底對齊與 WebP 壓縮。無第三方版權素材。

## 如何新增下一集劇本

1. 在 `web-spa/src/teacher/duckTheaterV2/` 新增資料檔（例如 `episodeNext.ts`），依 `TheaterEpisode` 型別定義 `nodes`、`beats`、`choices`、`ending` 與 `phraseComparisons`。
2. 優先沿用 `DUCK_V2_POSE_MAP`、`CAT_V2_POSE_MAP` 與既有道具；若有新動作或場景，依 `koolo-game-art` 流程輸出 3×2 WebP 並註冊至 `assets.ts`。
3. 執行 `validateEpisodeGraph(episode)` 確認所有節點連結正確且全部結局可達，並補上回歸測試。
