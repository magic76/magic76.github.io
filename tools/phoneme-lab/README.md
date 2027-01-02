# Koolo 發音對照實驗室

本機研究工具，與正式網站、使用者帳號及通話分開。用同一段 16 kHz 單聲道 PCM 比較自架 OpenPronounce 和瀏覽器 ONNX。只測英文單字開頭。兩個引擎都不會收到聊天室上下文。B 的音素辨識完成後才用題目做對齊。C 的 worker 只拿到 PCM 和模型選項。

## 先試瀏覽器版

在儲存庫根目錄使用 Node 22 和 Python 3.12，安裝現有依賴。模型和樣本只會下載到使用者家目錄的 .cache/koolo-phonemes，下載時核對 SHA-256。第一次執行需要網路。

```sh
npm ci
cd tools/phoneme-lab
python3 prepare.py compact samples
python3 server.py
```

在桌面 Chrome 開啟 [本機實驗室](http://127.0.0.1:8765/)，選 think，依序錄 think 和 sink，或用「重跑公開語料」一鍵測試十個字。C 使用既有 onnxruntime-web 的單執行緒 WASM，在 Web Worker 內執行。選 C 時錄音只留在瀏覽器。另執行 `python3 prepare.py large` 可測原版大模型。精簡版和完整版分別約 123、318 MB，不包含瀏覽器執行所需的額外記憶體。切換模型時會釋放舊 worker。

## 加入 B 和人工標註的句首測試

停止服務後，在相同目錄執行。以下為 Linux CPU 環境，在 macOS 使用預設 PyPI 的 torch wheel，省略 --index-url 和其後網址。首次載入可能需要數十秒。

```sh
python3 -m venv ~/.venvs/koolo-phonemes
source ~/.venvs/koolo-phonemes/bin/activate
python -m pip install torch==2.8.0 --index-url https://download.pytorch.org/whl/cpu
python -m pip install -r requirements.txt
python prepare.py B compact large samples
# 下兩行只在需要 200 句實驗時執行
python -m pip install pyarrow==27.0.0
python corpus.py
python server.py
```

B 使用約 379 MB 的英文精簡模型及投影權重，以 CPU 為測試基準。B 或混合模式會把 PCM 送到本機回環位址，服務不記錄請求內容且離線推論，不會呼叫 Gemini、TTS 或外部轉錄。服務僅供單人本機使用，請勿對外轉發。錄音不寫入報告。切換至單一引擎可獨立測試。重跑時請將首次載入與後續耗時分開看，JSON 的 ms 包含送入本機服務或 worker 至取回結果的時間，排除錄音與解碼。

## 判讀與限制

- 單字測試採用 [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:En-us-think.ogg) 的十個公開發音，檔名為 En-us-加單字和 .ogg，各檔作者和授權見對應 File 頁面。每段音訊各配對正確和相反目標，共二十次判斷。這是對比詞測試，沒有模擬或證明特定地區口音。
- 只對已知的五組詞做首音比較。CTC 合併連續重複音、略過 blank。首音峰值小於 0.8、韻尾不合、落在兩個音以外或 B 對齊失敗時均保留判斷。0.8 是實驗門檻，峰值沒有校準為答對機率。B 另保留原本的整字錯誤標記。C 沒有 OpenPronounce 的整字評分器。
- 額外診斷取 [SpeechOcean762](https://huggingface.co/datasets/mispeech/speechocean762) test split，Junbo Zhang 等人，Interspeech 2021。固定抽樣 18 句有明確首音替換和 182 句首音滿分對照，保留前兩秒，每次僅比較第一個非特殊音素。標註資料不提供給模型。句首有雜音、停頓或漏音都可能影響對齊。任一高信心異音算偵測到偏差，需對照 actual 才能確認是否猜中哪個替音。此診斷與單字的嚴格韻尾檢查分開。資料曾用於 B 與精簡版的訓練或校準，測試切分無法代表台灣使用者。不可將結果視為整句準確度。
- 樣本和模型均不隨 repo 發布。[OpenPronounce](https://github.com/OpenPronounce/OpenPronounce) 與[精簡模型](https://huggingface.co/OpenPronounce/wav2vec2-base-phones-en) 標示 AGPL，另有商用條款。[大型 ONNX 模型卡](https://huggingface.co/onnx-community/wav2vec2-lv-60-espeak-cv-ft-ONNX) 標示 Apache-2.0。正式整合或散布前需確認授權、真人資料與裝置效能。此工具不做通關判斷。
- 離線回歸測試在根目錄執行 `node --test tests/phoneme-lab.test.mjs`。移除工具時停止本機服務即可，資料快取及獨立虛擬環境可另外清除。
單字組中 C 只對每段音訊推論一次，第二個目標重用同一份預測，ms 為 null。

## 依音素檢查校準資料

針對之前匯出的標註結果執行 `node tools/phoneme-lab/calibrate.mjs report.json`。工具列出不同門檻及每個目標音的正確樣本、替音樣本、誤判、偵測與不確定次數。先前 200 筆資料中，多數音素的替音數量過少，不能據此選擇正式門檻或推論台灣使用者的準確率。

## CTC 逐音對齊研究（C 版，僅管理員）

C 的既有 ONNX 推論不變；同一次 logits 同時跑原本的 greedy 音素序列規則和新的 CTC 對比對齊。對五組最小對比詞，分別計算兩個候選的 CTC forward log likelihood，並用 Viterbi 路徑展示目標音素的約略時間、最高/平均 posterior 及 GOP-style（與逐幀最佳非特殊音素的平均 log posterior 差）。對齊的最大機率路徑不等於實際念對；另以自由 greedy 序列的 CTC 機率與已知其他單字作反證。不相容序列、弱證據、差距太小均保留不確定。前後靜音只在約 20 ms 帧計算中排除，保留 200 ms 緩衝以免截斷輕微子音；不修改原始錄音或 greedy 的輸入，不多跑模型。

實驗門檻：候選機率差至少 log(3)，與自由解碼的對數機率差最多 5，勝出首音峰值至少 0.55，其餘每音至少 0.25。這些不是校準過的答對機率、不是 OpenPronounce 完整訓練評分器，也不會覆蓋原始 0.8 規則或課程通關。兩個結果並列，JSON 增加可選 alignment 及 alignmentMs，保留舊 decision、phones、confidence、ms。模型輸入及音訊不對外傳送。

### 同一 PCM 的離線對照（2027-01-02）

先依上方 prepare.py 下載兩個 C 模型與十段公開單字錄音；B 需另下載 B、裝備 pinned Python 依賴。從根目錄：

```sh
node tools/phoneme-lab/compare-alignment.mjs ~/.cache/koolo-phonemes compact
node tools/phoneme-lab/compare-alignment.mjs ~/.cache/koolo-phonemes large
python tools/phoneme-lab/compare-b.py
```

FFmpeg 解碼成相同的 16 kHz mono PCM16，B/C 每段 PCM SHA 相符。C 在 Node WASM 單執行緒跑一次推論後比較舊規則與新版；B 運行 pinned OpenPronounce 1.1.0 的訓練評分器與逐詞報告，關閉額外的 TTS/DTW、轉錄及 pitch contour，依可靠性與 errors 判讀，**B 的整字旗標不等同 C 的最小對比首音判斷**。下表是本次十段公開語料、每段分別配正確和相反目標的診斷，不是獨立統計樣本或台灣口音測試：

| 引擎 | 正確目標確認／誤判／不確定（10） | 錯誤目標抓到／誤接受／不確定（10） |
| --- | --- | --- |
| C compact 舊 | 6 / 0 / 4 | 6 / 0 / 4 |
| C compact 對齊 | 7 / 1 / 2 | 7 / 1 / 2 |
| C large 舊 | 9 / 0 / 1 | 9 / 0 / 1 |
| C large 對齊 | 9 / 0 / 1 | 9 / 0 / 1 |
| B OpenPronounce 訓練評分 | 9 / 0 / 1 | 3 / 6 / 1 |

另將每段音檔和其他四組對比詞配對（40 個不相關目標／模型）。初版 compact 對齊在 2/40 仍給出候選結論；加入自由解碼確切為其他已知詞時不強制對齊的保護後，兩個 C 模型都為 0/40，這是同組資料上的回測、不是獨立驗證。Compact 仍將一段原本正確的 thick 判為 s 方向，不能宣稱新演算法更準。此環境的 benchmark 中位推論約 compact 667 ms、large 2960 ms，額外對齊約 1.6 / 3.2 ms；B 排除冷啟動的每次完整評估約 416 ms。不同執行環境不可直接等同手機，S25 的新路徑仍需實測。下一步應使用具備真人標註且未參與調整的台灣學習者錄音，再決定是否採用。

## 同錄音跨模型比對（管理員）

/usage/phonemes 保留當前一段音檔於頁面記憶體，可明確下載原始錄音及送入模型前的 16 kHz mono PCM16 WAV。後者可直接重新匯入，避免 AudioContext 再次量化。每次辨音結果包含相同音檔 ID、來源及 little-endian PCM SHA-256。按「用同一音檔比較兩個模型」會依序釋放與載入另一個模型，只補上缺少的結果；不自動下載第二個模型、不將音檔傳到網路。新錄音會替換目前音檔，請先下載需要的音檔。可清除當前音檔；離開頁面亦會釋放。結果 JSON 不包含音訊。

另附兩段小型可直接播放的公開對照 WAV（本節例外於上文不附語料的規則）：[think](https://commons.wikimedia.org/wiki/File:En-us-think.ogg)、[sink](https://commons.wikimedia.org/wiki/File:En-us-sink.ogg)，作者 Dvortygirl，[CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)；原檔依 prepare.py 的固定 SHA-256 核對，以 FFmpeg 轉碼為 16 kHz mono PCM16 WAV，無其他修改。兩段均測目標 think，因此 sink 是反例。這只代表同一位美式發音者的兩段單字，不是多口音準確率驗證。

OpenPronounce B 需要本地 CPU/Python 模型，不加入正式站的新服務或上傳功能。用管理員主動提供的「比對 WAV」，在本地如下重跑，三個模型輸出須核對 pcmSha256 相同。不得將未有真人驗證的錄音標為正確或錯誤的 ground truth。

```sh
node tools/phoneme-lab/compare-alignment.mjs ~/.cache/koolo-phonemes compact recording-pcm16.wav think
node tools/phoneme-lab/compare-alignment.mjs ~/.cache/koolo-phonemes large recording-pcm16.wav think
python tools/phoneme-lab/compare-b.py --wav recording-pcm16.wav --target think
```

## A/B/C 收音與句中音素實驗

管理員實驗室保留原本 A（單字原音）及既有所有通過門檻。B 從完全相同的 16 kHz PCM 計算 20 ms 音量窗，尋找前後穩定且比強語音明顯低的 100 ms 背景候選；只有候選區落在保護語音區外才估計噪音。前後保留至少 250 ms 的緩衝（只在音檔有足夠邊界空間時裁切）。背景候選非已校準 SPL / VAD，可能無法估計。32 ms Hann 頻域分析、50% overlap-add、最多約 6 dB 的保守噪音頻域衰減；數位靜音只做必要的前後裁切，不因低分貝刪除語音內的擦音。若候選不可靠、爆音或過短，保留音訊，不假稱已降噪。結果分別保留原始與實際模型輸入 PCM SHA-256、處理原因與裁切時間；原始及 B WAV 均可下載。本機運算，沒有上傳或新服務。

另外可要求瀏覽器停用 noiseSuppression/autoGainControl/echoCancellation 並記錄實際 getSettings 回報；不保証硬體或 OS 未處理。對同一段原音先跑 A，再點 A/B，兩者使用相同模型。C 為不同錄音：念完整固定短句 Say [word] again，支援現有五組對比詞；對齊 Say 與幾個常見 again 發音，以及中間的目標及對比詞。對兩個完整候選各選最佳的相同後綴集合，與自由音素序列比較；完整短句不匹配或前後音素證據不足時保留不確定。只輸出中間單字的對齊證據，不把句首 /s/ 當目標音，亦不使用舊單字判定。C 與 A/B 是不同音檔，不是同音檔因果對照。固定短句仍可能受語速、口音與語音模型限制。

參考：[Silero VAD](https://github.com/snakers4/silero-vad/blob/master/src/silero_vad/utils_vad.py) 的前後保護、[WebRTC APM](https://webrtc.googlesource.com/src/+/f981cb3d2e2b053669c2827332574907128592f3/modules/audio_processing/g3doc/audio_processing_module.md) 的分離收音處理；摩擦音研究使用固定 Say ___ again 短句，見 [Jongman 等](https://www.isca-archive.org/icslp_2000/jongman00b_icslp.html)。本實驗並未引入 Silero/WebRTC 新模型，不是已驗證的發音通關系統。

管理員頁面的預設發音刷題使用 15 組（30 個）單字，每題只練指定開頭音，直接念單字即可。完整 A/B 診斷仍列出嚴格音素序列，C 比較仍限原本五組固定短句。刷題以保守的局部首音證據及部分韻尾定位為依據，不要求其他音完全吻合；證據不足時提供帶有不確定性的發音提示和嘴型動作，不把不確定當成錯誤或分數。新增詞組沒有額外真人音源校準；除兩個既有公開錄音外，示範採用裝置語音合成。

刷題的局部首音確認另用既有首音與相對證據門檻，要求首個自由辨識音及目標對齊首音一致；其他音對齊不完整時仍可確認這個首音。已知其他單字、過長多音節輸入、無語音、前後矛盾或弱證據不強判。其他音的可能差異獨立提示，不影響此題；匯出中新增 focus（實際教學回饋），原 decision / alignment 保留研究用途及原門檻。
