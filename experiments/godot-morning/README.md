# Koolo 早晨篇 · Godot Web 實驗

用同一個房間演出 wake up 與 get up。這個獨立專案沒有加入 Vite、SPA 路由、預載或正式站部署。房間背景為新生成的 WebP，小鴨沿用英文小技巧的莓紫色雨衣與灰雨靴。由 Godot 按場景切換原有眨眼、驚訝、揮手三張圖集，床上分開控制頭部和雨衣的角度。學習步驟由 Morning.gd 控制，網頁只負責按鍵、例句、系統朗讀和效能讀數。無登入、資料寫入或外部語音 API。

## 本機重現

安裝 Godot 4.8 stable、同版本 Web 單執行緒 release 匯出範本及 Python 3。在本目錄執行：

```sh
sh build.sh
python3 -m http.server 8080 --bind 127.0.0.1 --directory output
```

建置會將 web-spa/public/images/picture-english/duck-sprites 的三張 3 × 2 WebP 原檔複製到 project/duck，以 .bin 副檔名保留壓縮資料。Morning.gd 以 320 × 320 的格子讀取圖集。首次用編輯器預覽前須先跑一次建置。

開啟 http://127.0.0.1:8080/ 。Godot 編輯器只預覽舞台，可按空白鍵推進。完整操作請用網頁。若要測手機連線，將 output 置於支援 application/wasm 的測試用 HTTPS 靜態伺服器，確認實際傳輸壓縮方式。不要將匯出產物提交到主站。

## 驗收

1. 載入後先看 06:59 的小鴨，點「叫醒小鴨」。鬧鐘晃動，小鴨瞥一眼鬧鐘、短暫閉眼再醒來，停在床上。動畫進行期間重複點擊不能跳過下一段。
2. 確認七點的例句與動作一致，點「讓小鴨起床」。小鴨坐起、跳到地毯、揮手後回到半瞇眼表情，時間變成 07:10。重播後應恢復睡覺，不重新下載引擎。
3. 檢查喇叭和「中」。朗讀使用裝置提供的英文語音，語音不可用時仍可閱讀。開啟「減少動態效果」後重新載入，按鍵應直接切換三個姿勢。
4. 點右上角展開讀數。首幀採用頁面起始至 Godot frame_post_draw 回呼的時間，含載入及初始化。FPS 為每秒的 Godot _process 次數，非螢幕硬體刷新率。檔案大小以 gzip 等級 6 個別壓縮，未計 HTML、worklets 和 HTTP 標頭。單檔試玩版包含 base64 和解壓成本，不適用於下載基準。
5. 正式評估前，請在相同網路和手機上分別測冷啟動與快取啟動各五次，另記跳躍時的幀率、耗電、記憶體。門檻為引擎壓縮後 6 MB 以內、手機穩定 30 FPS。此版使用完整標準 Web 範本，容量超標，尚未進行整合。

移除本目錄即可回退。Godot 引擎及第三方授權見 [Godot License](https://godotengine.org/license/) 與 [第三方清單](https://github.com/godotengine/godot/blob/4.8-stable/COPYRIGHT.txt)。
