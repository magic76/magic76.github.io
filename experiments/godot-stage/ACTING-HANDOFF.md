# 小鴨劇場表演交接

從這支 Draft 分支續改。基準為 master 6166c46b（已合併 #2374）。請保留小鴨和小貓的水彩拆件、手臂關節、字幕、語音、題目和播放進度。先驗收購物這一集，再做起床篇。沒有全站替換動畫的需求。

## 購物篇現在能看到什麼

| 對話段落 | 演出 | 待驗收 |
|---|---|---|
| shopping-clothes_line_0 | 小鴨先縮低，張翅量尺寸，拍胸口後伸手 | 0.85 秒看左右翅尖，1.75 秒看手有沒有穿過胸口 |
| shopping-clothes_line_4 | 兩翅輪流伸出，再一起甩開，小貓晚半拍避開 | 1 秒看袖口，收勢要看得出在問價 |
| shopping-clothes_line_5 | 小貓亮出 $40，小鴨先愣住、摸口袋、抽卡，翻出書本圖案，小貓慢眨眼 | 0.54、1.0、2.1 秒截圖。觀眾看不懂借書證或只記住價錢時，優先刪去翻卡笑點 |
| shopping-clothes_good_line | #2374 的 M 號三拍騰空，小貓擋風 | 檢查帽飾與翅尖不出框 |
| shopping-clothes_oops_mixup | #2374 的 S 號卡袖，只有帽飾彈起 | 回放原句時不可再看到 S |

本版沿用連帽衣示意試穿，沒有獨立外套、刷卡機、遞衣或瞳孔縮放。M／S 吊牌只出現在兩個結局。價牌與圖書卡是 Godot 繪製的暫用道具，跟著手掌移動。下方分鏡是創作目標，實作進度以上表為準。

## 接手順序

1. 在 360 × 780、390 × 844 錄製購物篇正常與靜音版本，和 6166c46b 相同秒數比較。使用預設連帽造型，分別答對與答錯。單看畫面應能分辨穿得下和太小。檢查快速重播、暫停、換裝、減少動態、經典圖集備援，尤其檢查價牌文字與掌心、星星與帽沿、肩膀與袖口。進題時道具要收乾淨，鏡頭不要跳。
2. 劇本 ID 來自 web-spa/src/teacher/duckTheaterV2/scenarioToEpisode.ts。StageController.gd 的 FITTING_SHOTS 限定五句。PuppetRig.gd 以局部時間 _age 控制節奏，_draw_checkout 用 grip 放置卡片。不要把演出綁在共用的 shared_talk 姿勢。延長語音時停留在收勢，避免持續循環。原句回放使用獨立 ID。
3. 起床篇尚未接線。先讀 web-spa/src/teacher/duckClassScripts.ts、PictureEnglishDuckShow.tsx 和 experiments/godot-morning。用 lessonId 與全課 beatIndex 雙重限定 wake-up，核對分段索引 0、7、14。先完成 class-1 與 class-5 同鏡位對照，再做其他段。以棉被前景遮住躺平的身體，腳接地後才准移動。保留 class-2、8、18 原題，等回答時保留姿勢並隱藏關鍵字。不要影響其他課程黑板、洗碗或握手。
4. 檢查正式 Web 匯出和 SPA 部署各自的結果，核對 iframe 與 index.pck 的 v18 版本，若 master 已有更新版號先同步。驗收後再把 Draft 轉正式。回滾此 PR 即保留 #2374 兩個結局。

## 驗證指令

在完整 checkout 根目錄使用 Godot 4.8，完整預覽還需對應的 Web export templates。

```sh
godot --headless --path experiments/godot-stage/project --import
godot --headless --path experiments/godot-stage/project --script "$PWD/experiments/godot-stage/tests/stage_runtime.gd"
node --test tests/godot-stage-protocol.test.mjs
node scripts/verify-teacher-contract.cjs
node scripts/verify-teacher-interfaces.cjs
sh experiments/godot-stage/build.sh --preview
npm run verify:commit
npm run verify:push
```

已通過本機動作測試、9 項協定測試、兩項 Teacher 檢查與 Web 資源包匯出。此部分工作區沒有根 package.json、Web 匯出範本或圖形顯示，尚未驗證完整建置和實機畫面。測試檔使用記憶體貼圖，只驗動作與狀態。

## 02　早晨｜眼睛睜開了，拖鞋還空著

### wake-up/class-1

**An alarm rings. You're still lying in bed. What happened?**

| 秒 | 小鴨 | 小貓 | 鏡頭與道具 |
|---:|---|---|---|
| 0.00 | 只露出帽頂，閉眼躲在被裡 | 把鬧鐘移到床邊 | 中景，固定床沿 |
| 0.28 | 鬧鐘震，雙眼瞬間睜大，身體完全不動 | 按停鬧鐘 | 眼部近景 |
| 0.82 | 眼睛左右偷瞄，拉高棉被 | 低頭看床下 | 拉遠，地板上只有空拖鞋 |

### wake-up/class-2　·　停下等回答

**Quick guess: are you awake, or out of bed?**

| 秒 | 小鴨 | 小貓 | 鏡頭與道具 |
|---:|---|---|---|
| 0.00 | 醒著躺平，雙腳仍藏在被內 | 等候 | 維持全景，不顯示答案 |

### wake-up/class-3

**That's wake up: your eyes are open, but you're still in bed.**

| 秒 | 小鴨 | 小貓 | 鏡頭與道具 |
|---:|---|---|---|
| 0.00 | 只眨眼，臉露出棉被 | 指眼睛，不掀被 | 回看醒來的姿勢 |

### wake-up/class-4

**A few minutes later, I throw off the blanket and sit up.**

| 秒 | 小鴨 | 小貓 | 鏡頭與道具 |
|---:|---|---|---|
| 0.00 | 抓緊被角，縮成一團 | 伸手準備接住被子 | 保留床沿與地板 |
| 0.48 | 猛掀被子，坐起又差點倒下 | 被子整張蓋住貓臉 | 保持鏡頭固定 |
| 1.38 | 坐穩，腳還懸著 | 從被子下露出一雙眼 | 停在床沿，未站立 |

### wake-up/class-5

**My feet hit the floor. Now I get up and leave the bed.**

| 秒 | 小鴨 | 小貓 | 鏡頭與道具 |
|---:|---|---|---|
| 0.00 | 雙腳懸空，身體前傾 | 頂著被子不動 | 腳部近景 |
| 0.31 | 雙腳落地，膝蓋壓低 | 目光往下 | 地面接觸定格 150 ms |
| 0.56 | 站直，離床走兩步 | 把棉被摺好 | 拉回與醒來相同全景 |
| 1.58 | 回頭，看見小貓躺下了 | 已經躺好，睜著眼 | 雙人反差，停住 |

### wake-up/class-6

**Wake up first. Get up when you leave the bed.**

| 秒 | 小鴨 | 小貓 | 鏡頭與道具 |
|---:|---|---|---|
| 0.00 | 重現 6:00 睜眼躺平 | 只露出眼睛 | 相同鏡位 |
| 1.38 | 切至 6:10 雙腳著地走開 | 留在床上 | 固定床沿，讓位置差異一眼可見 |

### wake-up/class-8　·　停下等回答

**At six ten, my feet touch the floor. Which phrase fits?**

| 秒 | 小鴨 | 小貓 | 鏡頭與道具 |
|---:|---|---|---|
| 0.00 | 雙腳落地，站在床邊 | 等候 | 停在站立畫面，隱藏關鍵字 |

### wake-up/class-18　·　停下等回答

**Eyes open, still in bed. Which phrase is that?**

| 秒 | 小鴨 | 小貓 | 鏡頭與道具 |
|---:|---|---|---|
| 0.00 | 睜眼，身體仍躺著 | 等候 | 空拖鞋入鏡，隱藏關鍵字 |
