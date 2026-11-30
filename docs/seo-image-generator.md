# SEO 圖片產生與審查

圖片設定存於 `config/seo-images.json`。修改設定以 PR 審查並合併至 `master` 後，在 GitHub Actions 選擇 **Generate SEO images (manual)**，以 `master` 執行。預設不呼叫付費 API。工作流程僅接受由 `master` 手動啟動，執行 master 上已審查的程式與設定；它會產生圖片、驗證結果，只把 `social/seo-generated/` 的變更推至新分支並建立一個標示 `needs-review` 的 PR。沒有變更時不開 PR。檢視圖片、文字、路徑和 exact-head CI 後，再依專案合併規則處理。此流程不直接修改 master，也不授權合併。

設定範例（同一 manifest 可含多筆；請勿放入 API Key）：

```json
{
  "version": 1,
  "gemini": {"max_images": 2, "max_cost_usd": 0.10, "cost_per_image_usd": 0.04},
  "images": [{
    "theme": "warm conversation",
    "character": null,
    "feature": "Voice practice",
    "locale": "zh-TW",
    "palette": {"background": "#102d29", "accent": "#85ddbd"},
    "title": "每天自在練英語",
    "output": "social/seo-generated/voice-zh.jpg",
    "format": "og",
    "background": "solid"
  }]
}
```

`format` 可用 `og`（1200 × 630）或 `discover`（16:9）；`background` 可用 `solid` 或 `gemini`。`character` 可設為 `null`，或指向 `web-spa/public/` 下可使用的本地角色圖片。使用 `en` 或其他需要的語系設定對應標題；新增語系時需先確認字型及實際輸出。要選用 Gemini 的項目須在設定中指定 `background: "gemini"`，並於手動觸發時啟用 `gemini`。

圖片和快取只放在 `social/seo-generated/`；不可指向 V1 圖片或既有 SEO 路由。此工具不更改索引或部署策略。圖片採用正式 `web-spa/public/brand/koolo-wordmark-koo-v2.svg`，標題由程式繪製，不讓模型自行描繪文字或 Logo。檢查不同語系的實際字體和縮圖效果後再使用。

本機執行（Python 3.12、Noto Sans CJK、Pillow 11.3.0 和 CairoSVG 2.8.2）：

```sh
python scripts/seo-image-generator.py --manifest config/seo-images.json
python scripts/seo-image-generator.py --manifest config/seo-images.json --check
python -m unittest discover -s tests -p 'test_seo_image_generator.py'
```

`--check` 只驗證，不產生或修改檔案；生成器依內容 hash 辨識已完成項目。來源設計或依賴變更後，執行產生器並檢查產物與 cache 差異。CI 會驗證設定並執行單元測試；產物 PR 會額外執行 `--check`。設定 PR 可先合併，之後再觸發產生流程。

## 可選付費背景

手動啟動 workflow 時勾選 `gemini` 才允許呼叫 Gemini 圖片 API；預設關閉。僅在需要此功能時，將 `GEMINI_API_KEY` 設為 repository 的 GitHub Actions Secret，絕不放入 manifest、程式碼、圖片或 log。沒有 Secret 時選用 Gemini 會失敗；免費模式不需要 Secret。

每次執行的 manifest 必須明確設定 `gemini.max_images`、`gemini.max_cost_usd`、`gemini.cost_per_image_usd`，並受程式硬上限約束。模型為 `gemini-2.5-flash-image`，不自動重試。成本是依設定的單張估價做預算檢查，**不是雲端帳單硬上限**；價格或設定不準確時應另以供應商用量與預算控管確認。失敗時先檢查原因再手動決定是否重跑；重跑可能產生額外費用。

建立圖片 PR 需要設定 GitHub Actions Secret `SEO_IMAGE_PR_TOKEN`：使用只授權本 repository、具 Contents 與 Pull requests 寫入權限的 fine-grained token 或 GitHub App token。使用此 token 是為了讓圖片 PR 觸發一般 PR CI；預設 `GITHUB_TOKEN` 建立的 PR 不會觸發其他 PR workflow。Token 本身可寫入其授權範圍；需依現有 master branch protection 防止未審查的直接推送。此流程只推送自動產生的分支。

既有 `scripts/social-og.mjs` 為英文點陣 PNG 舊版流程；新工具共用 `generate-social-images.py` 的字型載入，不覆蓋舊產物。#1147 的 `seo-image-v2.mjs` 著重 V2 registry 與 JPEG 驗證，仍待獨立 PR 合併；此工具不依賴尚未合併的程式。
