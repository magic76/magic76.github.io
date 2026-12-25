# Koolo 視覺檢查清單

來源：2026-12-25 用 google-gemini/demolab 的 `gemini-frontend-design` skill 準則 review Koolo 後整理（只取準則結論，未執行該 repo 任何程式）。四批修正已上線：#2160 字級＋主按鈕、#2161 語言門非阻擋＋便利貼 CTA＋圖片 import＋圓角、#2162 桌機首頁、#2163 語意色 token。

之後改版面或新頁面，交辦規格和驗收截圖照這份逐項檢查：

## 版面
- 開場格式先選對：工具型產品直接給工具，不要行銷 hero 擋在前面。
- 一個區塊最多一個主 CTA；不要卡片套卡片。
- 桌機不是手機欄置中：≥1024px 要用寬度（兩欄或對齊的內容寬），導覽單行、logo 不弱於右側按鈕。
- 空狀態要有下一步按鈕，不能是死路（便利貼登入 CTA 是範例）。
- 首次造訪不要用 modal 擋內容；提示用非阻擋橫幅，預設值先生效。

## 字級與顏色（token，不要寫死）
- 字級只用 `--koolo-text-sm/body/lg`（13/15/17）；標題 20/24 或 clamp。首屏不出現 <13px。
- 主按鈕只用 `--koolo-primary`；圓角 `--koolo-radius`（20）／`--koolo-radius-sm`（12），膠囊 999 與圓形頭像除外。
- 中性色用 `--koolo-ink/muted/line/cream/plum`；新的相近灰紫、米白、邊框色先想能不能用既有 token。
- 次要文字對比至少 AA（4.5:1）。
- 裝飾性 eyebrow/kicker/chip/badge 不加；功能性篩選 chip 才留，樣式統一。

## 動效
- transition 140–240ms，永遠不用 `transition:all`。
- 尊重 `prefers-reduced-motion`。

## 驗收
- 本機實際專案 code 截圖：手機 390×844＋桌機 1440×900，量測 viewport 寫實測值，桌機截圖不能證明手機版。
- 圖片一律 import，不要寫死 `/assets/...` 路徑（本機 dev 會假破圖，截圖判定失真）。
- `<Icon>` 使用處 CSS 要補 `fill:none;stroke:currentColor;stroke-width:1.8~1.9;stroke-linecap/linejoin:round`，漏了會全黑。
- 寫死字級/圓角/路徑的測試斷言，改 token 時同步更新，不要讓 CI 才抓到。
