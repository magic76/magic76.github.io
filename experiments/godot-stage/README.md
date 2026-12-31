# Koolo Universal Stage · Godot Web 引擎底座（Phase 1）

單一共用 Godot 4.8 Web 舞台引擎，同時服務 **小鴨英文技巧（`mode="tips"`）** 與 **互動／情境劇場（`mode="theater"`）**。
與 `experiments/godot-morning/` 不同，本專案**不將課程背景或角色圖集打包進 `.pck`**，而是於執行期按需從同源 `/images/...` 動態載入 WebP 圖資並做 LRU 貼圖快取。

## 架構分工

- **React（主站）**：保留旁白語音（Piper / SpeechSynthesis）、字幕、選擇題、進度條、劇本狀態機與存檔。透過 [useGodotStage.ts](../../web-spa/src/teacher/useGodotStage.ts) 掛載 iframe，並在 Godot 就緒後暫停 Canvas 2D 迴圈；若逾時或 WebGL2/WASM 失敗則自動留在 Canvas 2D。
- **Godot（舞台）**：由 `StageController.gd` 接收 `window.applyStageDirective(json)` 結構化指令，透過 `AssetCache.gd` 動態下載並解碼 WebP（`Image.load_webp_from_buffer`），繪製背景、小鴨／貓咪圖集（套用 `Hood.gdshader` 支援星星連帽與經典雨衣切換）、鏡頭運鏡與反應特效。

## 本機建置與預覽

需安裝 Godot 4.8 stable、對應版本 Web 單執行緒 release 匯出範本與 Python 3：

```sh
cd experiments/godot-stage
sh build.sh --preview
```

`--preview` 會將匯出產物複製到 `web-spa/godot-stage-preview/`（位於 `public` 之外並已 gitignore）並寫入 `ready.txt`（內容 `koolo-stage-v1`）。
接著回到 repo 根目錄啟動 `npm run dev:web`，於 `localhost` 開啟英文小技巧播放頁並在網址加上 `?duckStage=godot`（或 `&duckStage=godot`；可加 `&coat=classic` 比較原版雨衣）。

## 驗收與上線門檻

1. `.pck` 不包含課程圖資，僅含腳本、場景與 `Hood.gdshader`。
2. 正式上線前須改用 2D-only 自訂精簡 Web 匯出範本（關閉 3D、Physics3D、XR），壓縮後引擎總體積門檻 **≤ 6 MB**、手機穩定 **≥ 30 FPS**。
3. 移除 `ready.txt` 或封鎖 WASM 後重新整理，頁面應無痛維持原 Canvas 2D 舞台。
