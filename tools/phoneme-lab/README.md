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
