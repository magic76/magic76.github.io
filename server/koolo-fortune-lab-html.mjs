import {SCROLLBAR_POLICY_CSS} from "./koolo-scrollbar-css.mjs";
export const bookReaderCss=`#report{margin-top:12px;width:100%;max-width:100%;min-width:0}
#report>.actions{margin-bottom:20px}
#meta{color:#657386;font-size:.84rem}
#report .book-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px;justify-items:center}
#report .sheet{background:#fcfaf5;width:100%;aspect-ratio:210/297;min-width:0;max-width:510px;padding:8%;position:relative;overflow:hidden;display:flex;flex-direction:column;color:#273342;box-shadow:0 12px 40px #25324224;border:1px solid #e8ddc9}
#report .sheet .page-top{display:flex;justify-content:space-between;gap:10px;color:#987843;font-size:.64rem;letter-spacing:.15em;border-bottom:1px solid #dacbb0;padding-bottom:12px;margin-bottom:30px}
#report .sheet h2{font-size:clamp(1rem,2.2vw,1.6rem);font-weight:600;line-height:1.4;margin:0 0 14px}
#report .sheet h3{font-size:1rem}
#report .bodycopy{font-size:clamp(.68rem,1vw,.94rem);white-space:pre-line;line-height:1.9;overflow-wrap:anywhere}
#report .section-lead{font-size:.8rem;line-height:1.8;color:#82765e}
#report .sheet footer{margin-top:auto;border-top:1px solid #ddd0b9;padding-top:12px;display:flex;justify-content:space-between;color:#897554;font-size:.65rem}
#report .sheet.dark{background:#14263d;color:#f3e5c6;border:1px solid #957f51}
#report .sheet.dark:before{content:"";position:absolute;inset:17px;border:1px solid #ab926250;pointer-events:none}
#report .sheet.dark footer{border-color:#a58e624d;color:#d3b47c}
#report .cover-top{font-size:.67rem;letter-spacing:.19em;display:flex;justify-content:space-between}
#report .orbit{margin:auto auto 25px;border:1px solid #bfa06f;border-radius:50%;width:54%;aspect-ratio:1;display:grid;place-items:center;position:relative;color:#e7cc94}
#report .orbit:before{content:"";position:absolute;inset:16px;border:1px solid #bfa06f95;border-radius:50%}
#report .orbit:after{content:"";position:absolute;inset:33px;border:1px solid #bfa06f55;border-radius:50%}
#report .orbit b{font-family:serif;font-size:clamp(35px,5vw,65px);z-index:1;font-weight:400}
#report .cover-title{text-align:center;margin-bottom:auto}
#report .cover-title h2{font-family:serif;font-weight:500;font-size:clamp(2rem,3.5vw,3.4rem);letter-spacing:.18em;color:#f7e7be}
#report .cover-title small{color:#dbbd88;letter-spacing:.23em}
#report .cover-title p{font-size:.77rem;color:#e0cdab}
#report .fact-panel,#report .cream-panel{border:1px solid #e5ddcf;border-radius:12px;padding:16px;background:#fffefb;margin:17px 0}
#report .fact-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;font-size:.8rem}
#report .fact-grid small{display:block;color:#8f7e62;margin-bottom:6px}
#report .element-chart{display:grid;gap:13px;margin:22px 0}
#report .element-row{display:grid;grid-template-columns:32px 1fr 36px;gap:10px;align-items:center;font-size:.83rem}
#report .element-bar{height:11px;border-radius:20px;background:#eee9e0;overflow:hidden}
#report .element-bar span{height:100%;display:block;border-radius:20px;background:var(--bar-color)}
#report .element-row b{font-weight:600}
#report .element-row small{text-align:right;font-size:.7rem;color:#796b55}
#report .book-chart{margin:10px 0 13px;padding:11px 12px;border:1px solid #e5ddcf;border-radius:10px;background:#fffdf8;break-inside:avoid;min-width:0;color:#273342}
#report .book-chart-title{font-family:serif;font-size:.98rem;font-weight:700;color:#283b46;margin-bottom:5px}
#report .book-chart-note{font-size:.68rem;line-height:1.45;color:#655e54;margin:4px 0;overflow-wrap:anywhere}
#report .book-chart .element-chart{gap:6px;margin:8px 0 3px}
#report .book-chart .element-row{grid-template-columns:24px minmax(0,1fr) 52px;gap:6px;font-size:.75rem}
#report .book-chart .element-bar{height:8px}
#report .book-chart .element-row small{font-variant-numeric:tabular-nums;white-space:nowrap}
#report .book-period-grid,#report .book-tarot-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px;margin:7px 0 3px;padding:0;list-style:none}
#report .book-period,#report .book-tarot-cell{min-width:0;display:grid;gap:2px;padding:6px 8px;border:1px solid #e0d8ca;border-radius:6px;background:#f7f3eb;overflow-wrap:anywhere}
#report .book-period strong,#report .book-tarot-cell strong{font-size:.8rem;font-weight:700;color:#344b54}
#report .book-period span,#report .book-tarot-cell small,#report .book-period-current{font-size:.67rem;line-height:1.35;color:#655e54;font-variant-numeric:tabular-nums}
#report .book-period.is-current,#report .book-tarot-cell.is-core{border-color:#887044;background:#eae1cc}
#report .book-period-current{font-weight:700;color:#5b4829}
#report .book-tarot-cell.is-core{grid-column:1/-1;text-align:center;padding:7px}
#report .book-tarot-cell.is-core strong{font-family:serif;font-size:1.45rem;line-height:1.1;color:#694c24}
@media print{#report .book-chart{break-inside:avoid;page-break-inside:avoid;print-color-adjust:exact;-webkit-print-color-adjust:exact;margin:2mm 0;padding:2mm 3mm}#report .book-chart-title{font-size:11pt}#report .book-chart-note,#report .book-period span,#report .book-tarot-cell small,#report .book-period-current{font-size:8pt}#report .book-period strong,#report .book-tarot-cell strong{font-size:10pt}#report .book-period-grid{grid-template-columns:repeat(4,minmax(0,1fr))}#report .book-tarot-grid{grid-template-columns:repeat(4,minmax(0,1fr))}}
#report .element-note{background:#eae3d5;color:#635743;border-radius:8px;padding:13px;margin-top:16px;font-size:.72rem;line-height:1.8}
#report .timeline{display:grid;gap:8px;margin:10px 0 20px}
#report .timeline article{background:#fff;border:1px solid #ece1d2;padding:10px 13px;border-radius:10px;display:flex;gap:16px;align-items:center}
#report .timeline b{color:#b58e4c;font-family:serif}
#report .timeline span{font-size:.73rem;color:#655e54}
#report .letterframe{background:#fffdf9;border:1px solid #e5d8c4;border-radius:10px;padding:21px;margin:12px 0;flex:1}
#report .letterframe .bodycopy{font-family:serif;font-size:clamp(.74rem,1.05vw,.97rem)}
#report .closing{font-family:serif;text-align:center;margin:auto;font-size:1.4rem;line-height:2;color:#e6cc9d}
#report .closefoot{font-size:.72rem;color:#ddcaad;text-align:center;line-height:1.8;margin-bottom:12px}
@media(max-width:780px){#report .book-grid{grid-template-columns:1fr}#report .sheet{max-width:560px;aspect-ratio:auto;min-height:690px;overflow:visible}#report .sheet h2{font-size:1.45rem}#report .bodycopy{font-size:.9rem}#report .letterframe .bodycopy{font-size:.9rem}}
@media(max-width:400px){#report .sheet{padding:7%}#report .sheet h2{font-size:1.22rem}#report .bodycopy{font-size:.76rem;line-height:1.75}#report .letterframe{padding:12px}#report .letterframe .bodycopy{font-size:.76rem}#report .page-top{margin-bottom:18px!important}#report .fact-panel{padding:10px}#report .sheet .page-top{font-size:.56rem}}

#report .reader-nav{width:100%;min-width:0;max-width:100%;position:sticky;bottom:max(10px,env(safe-area-inset-bottom));z-index:8;display:flex;align-items:center;justify-content:space-between;gap:12px;margin:14px auto 18px;padding:9px 11px;border:1px solid #d9cdb8;border-radius:15px;background:#fdf9f0f2;box-shadow:0 8px 28px #14263d24;backdrop-filter:blur(12px)}
#report .reader-nav button{min-width:88px;min-height:45px;padding:9px 13px;border:0;border-radius:10px;background:#1a334d;color:white;font-weight:700;touch-action:manipulation}
#report .reader-nav button:disabled{opacity:.35;cursor:default}
#report .reader-nav .page-indicator{text-align:center;display:grid;gap:3px;min-width:0;flex:1 1 auto;overflow-wrap:anywhere;font-size:.91rem;font-weight:700;color:#26384c}
#report .reader-nav .page-indicator small{font-size:.72rem;color:#817458;font-weight:500}

#report.reader-open .book-grid{position:relative;isolation:isolate;width:100%;min-width:0;max-width:100%;display:grid;grid-template-columns:minmax(0,1fr);gap:0;margin:0 auto;perspective:1400px;overflow:hidden;overflow:clip;touch-action:pan-y pinch-zoom;overscroll-behavior-x:contain}
#report.reader-open .sheet{display:none;width:100%;max-width:100%;min-width:0;overflow-wrap:anywhere}
#report.reader-open .sheet .page-top,#report.reader-open .cover-top{min-width:0;overflow-wrap:anywhere}
#report.reader-open .sheet .page-top > *,#report.reader-open .cover-top > *{min-width:0;max-width:100%}
#report.reader-open .sheet.is-active{display:flex}
#report.reader-open.demo-report .sheet:after{content:"版型與內容示範 · 非正式個人命書";position:absolute;bottom:20px;right:9%;font-size:.62rem;letter-spacing:.05em;color:#a58053}
#report.reader-open.demo-report .sheet.dark:after{color:#dbbd88}
@media(min-width:900px){
 #report.reader-open .book-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:4px}
 #report.reader-open .book-grid::after{content:"";position:absolute;top:0;bottom:0;left:50%;width:14px;transform:translateX(-50%);pointer-events:none;background:linear-gradient(90deg,#182b3d25,transparent 48%,#182b3d1c);z-index:2}
 #report.reader-open .sheet.is-active{max-width:100%}
 #report.reader-open .sheet.is-leaving{width:calc((100% - 4px)/2)}
 #report.reader-open .sheet.is-active:first-child{border-radius:5px 0 0 5px}
}
@media(max-width:899px){
 #report.reader-open .sheet{aspect-ratio:210/297;min-height:0;overflow:hidden;max-width:100%}
 #report.reader-open .sheet .page-top{margin-bottom:13px}
 #report.reader-open .sheet h2{font-size:clamp(1.2rem,4.8vw,1.55rem);margin-bottom:10px}
 #report.reader-open .bodycopy{font-size:clamp(.77rem,3.4vw,.94rem);line-height:1.78}
 #report.reader-open .letterframe .bodycopy{font-size:clamp(.77rem,3.4vw,.94rem)}
 #report.reader-open .fact-panel,#report.reader-open .cream-panel{margin:10px 0}
}
@media(max-width:380px){
 #report .reader-nav{gap:5px;padding:7px 8px}
 #report .reader-nav button{min-width:73px;padding:9px 7px;font-size:.82rem}
 #report.reader-open .sheet{aspect-ratio:auto;min-height:460px;overflow:visible;max-width:100%;width:100%}
 #report.reader-open .sheet .bodycopy{font-size:.79rem;line-height:1.66}
}


#flipBook[hidden]{display:none!important}
#report.reader-open.flip-enhanced #bookPages{display:none}
 #flipBook.stf__parent{position:relative;display:block;box-sizing:border-box;transform:translateZ(0);touch-action:pan-y pinch-zoom;margin:0 auto;max-width:100%;min-width:0!important;overflow:hidden;overflow:clip}
#flipBook .stf__wrapper{position:relative;width:100%;box-sizing:border-box}
#flipBook .stf__block{position:absolute;width:100%;height:100%;box-sizing:border-box;perspective:2000px}
#flipBook .stf__item{display:none;position:absolute;transform-style:preserve-3d}
#flipBook .stf__outerShadow,#flipBook .stf__innerShadow,#flipBook .stf__hardShadow,#flipBook .stf__hardInnerShadow{position:absolute;left:0;top:0;pointer-events:none}
#flipBook .flip-leaf{background:#fcfaf5;overflow:hidden;box-shadow:inset 0 0 18px #1b263016}
#flipBook .flip-leaf .sheet{display:flex;width:100%;height:100%;max-width:100%;min-width:0;min-height:0;aspect-ratio:auto;padding:clamp(16px,4.5vw,32px);overflow:auto;overscroll-behavior:contain;touch-action:pan-y pinch-zoom;box-shadow:none}
#flipBook .flip-leaf .sheet .page-top{margin-bottom:14px}
#flipBook .flip-leaf .sheet .bodycopy{font-size:clamp(.78rem,2.9vw,.95rem);line-height:1.72}
#flipBook .flip-leaf .sheet .fact-panel,#flipBook .flip-leaf .sheet .cream-panel{margin:10px 0}
#flipBook .flip-leaf .sheet footer{flex-shrink:0}
#flipBook .flip-leaf .sheet>*{flex-shrink:0}
#flipBook .flip-leaf .sheet .orbit{flex-shrink:1}
#flipBook .flip-leaf .sheet.dark{background:#14263d}
#previewPageJump[hidden]{display:none!important}
#previewPageJump{margin:0 0 12px;min-height:44px}
#report .extended-preview-sheet .cream-panel p,#report .extended-preview-sheet .fact-panel p{margin:0 0 12px}
#report .extended-preview-sheet .cream-panel p:last-child,#report .extended-preview-sheet .fact-panel p:last-child{margin-bottom:0}
#report.reader-open.extended-report .sheet:after{content:none}
@media print{#previewPageJump{display:none!important}}
@page{size:A4;margin:0}
@media print{

 #report>.actions,#report .reader-nav,#flipBook{display:none!important}

 #report{margin:0}
 #report .book-grid,#report.reader-open .book-grid,#report.reader-open.flip-enhanced #bookPages{display:block!important;max-width:none!important;overflow:visible!important;perspective:none!important}
 #report .sheet,#report.reader-open .sheet,#report.reader-open .sheet.is-active{display:flex!important;position:relative!important;inset:auto!important;transform:none!important;animation:none!important;filter:none!important;width:210mm!important;height:297mm!important;max-width:none!important;aspect-ratio:auto;box-shadow:none;border:0;break-after:page;page-break-after:always;break-inside:avoid;padding:19mm;overflow:hidden}
 #report .sheet:last-child{page-break-after:auto;break-after:auto}
 #report .sheet h2{font-size:21pt}#report .bodycopy{font-size:10.5pt;line-height:1.9}#report .letterframe .bodycopy{font-size:11pt}
 #report .sheet .page-top{font-size:8pt}#report .orbit b{font-size:50pt}
 #report .cover-title h2{font-size:38pt}
}

#report .book-contents{list-style:none;padding:0;margin:12px 0;font-size:clamp(.78rem,2.7vw,.95rem);line-height:1.6}
#report .book-contents li{display:flex;justify-content:space-between;align-items:baseline;gap:12px;padding:6px 0;border-bottom:1px solid #e5ddcf}
#report .book-contents li:last-child{border:0}
#report .book-contents li span:last-child{font-variant-numeric:tabular-nums;color:#82765e;white-space:nowrap}
@page book-cover{size:A4;margin:0;@bottom-left{content:none}@bottom-right{content:none}}
@page compact-book{size:A4;margin:15mm 16mm 18mm;@bottom-left{content:"KOOLO / 專屬命書";font-size:8pt;color:#897554}@bottom-right{content:counter(page);font-size:8pt;color:#897554}}
@media print{
 #report.reader-open.extended-report #bookPages{page:compact-book;isolation:auto;overflow:visible!important}
 #report.reader-open.extended-report #bookPages::after{content:none}
 #report.reader-open.extended-report #bookPages .sheet{display:block!important;width:auto!important;height:auto!important;min-height:0!important;max-width:none!important;aspect-ratio:auto!important;overflow:visible!important;padding:0 0 5mm;margin:0 0 5mm;border:0;border-bottom:1px solid #ddd0b9;border-radius:0;break-after:auto;page-break-after:auto;break-inside:avoid;page-break-inside:avoid;background:#fff;color:#273342}
 #report.reader-open.extended-report #bookPages .sheet.contents-sheet{display:none!important}
 #report.reader-open.extended-report #bookPages .sheet .page-top,#report.reader-open.extended-report #bookPages .sheet footer{display:none}
 #report.reader-open.extended-report #bookPages .sheet h2{font-size:15pt;line-height:1.35;margin:0 0 2mm;break-after:avoid}
 #report.reader-open.extended-report #bookPages .sheet .section-lead{font-size:9pt;line-height:1.5;margin:0 0 2mm;break-after:avoid}
 #report.reader-open.extended-report #bookPages .sheet .bodycopy{font-size:11pt;line-height:1.7}
 #report.reader-open.extended-report #bookPages .sheet .cream-panel{margin:0;padding:3mm 4mm;border-radius:2mm}
 #report.reader-open.extended-report #bookPages .sheet .element-chart{gap:2mm;margin:3mm 0;break-inside:avoid}
 #report.reader-open.extended-report #bookPages .sheet.dark{page:book-cover;display:flex!important;width:210mm!important;height:296.8mm!important;min-height:0!important;max-height:none!important;padding:19mm;margin:0;border:0;border-radius:0;background:#14263d;color:#f3e5c6;overflow:hidden!important;break-inside:avoid}
 #report.reader-open.extended-report #bookPages .sheet.dark:first-child{break-after:page;page-break-after:always}
 #report.reader-open.extended-report #bookPages .sheet.dark:last-child{break-before:page;page-break-before:always;break-after:auto;page-break-after:auto}
 #report.reader-open.extended-report #bookPages .sheet.dark .cover-title h2{font-size:32pt;color:#f7e7be}
 #report.reader-open.extended-report #bookPages .sheet.dark .orbit{width:54%;max-width:90mm;flex-shrink:0}
 #report.reader-open.extended-report #bookPages .sheet.dark .cover-title{margin-bottom:auto}
 #report.reader-open.extended-report #bookPages .sheet.dark footer{display:flex}
 #report.reader-open.extended-report #bookPages .sheet.dark footer span:last-child{display:none}
}

@media screen{
 #report.reader-open .book-grid{overflow:visible;align-items:start}
 #report.reader-open #bookPages .sheet{height:auto;min-height:0;aspect-ratio:auto;overflow:visible;max-width:100%;padding:clamp(20px,4vw,34px)}
 #report.reader-open #bookPages .sheet>*{flex-shrink:0;min-width:0}
 #report.reader-open #bookPages .sheet .orbit{flex-shrink:1}
 #report.reader-open #bookPages .sheet .page-top{font-size:.78rem;color:#705a38;margin-bottom:16px}
 #report.reader-open .section-lead{font-size:.9rem;color:#5e5545;line-height:1.65}
 #report.reader-open #bookPages .sheet .bodycopy,#report.reader-open #bookPages .sheet .letterframe .bodycopy{font-size:16px;line-height:1.9}
 #report.reader-open #bookPages .sheet footer{margin-top:20px}
 #report.reader-open.extended-report .reader-nav{top:0;bottom:auto}
 #report.reader-open #bookPages .sheet.dark{min-height:min(140vw,calc(100dvh - 130px));aspect-ratio:210/297}
 #report.reader-open #bookPages .sheet.dark .cover-title{margin-bottom:auto}
 #report.reader-open #bookPages .sheet.dark footer{margin-top:auto}
 #report.reader-open.extended-report #bookPages .sheet:not(.dark){min-height:min(140vw,calc(100dvh - 130px))}
 #report.reader-open.extended-report .book-grid{max-width:560px}
 @media(min-width:900px){
  #report.reader-open.extended-report .book-grid{max-width:min(100%,calc((100dvh - 135px) * 1.414 + 4px))}
  #report.reader-open.extended-report #bookPages .sheet{padding:clamp(20px,2.4vw,30px);max-width:100%;min-height:calc((100dvh - 135px))}
  #report.reader-open.extended-report[data-single-page="true"] .book-grid{grid-template-columns:minmax(0,1fr);max-width:min(100%,calc((100dvh - 135px) * .707))}
  #report.reader-open.extended-report[data-single-page="true"] .book-grid::after{content:none}
 }
 #report.reader-open.extended-report .book-grid::after{content:none}
}
#report .book-contents-links{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:3px 10px}
#report .book-contents-links li{display:block;padding:0}
#report .book-toc-link{width:100%;display:flex;justify-content:space-between;align-items:center;text-align:left;gap:6px;min-height:44px;padding:4px 2px;background:none;border:0;color:#26384c;font-size:.82rem;line-height:1.5;overflow-wrap:anywhere}
#report .book-toc-link:focus-visible{outline:2px solid #957f51}
@media(max-width:340px){#report .book-contents-links{grid-template-columns:1fr}}
#report .book-chapter-visuals{min-width:0;display:grid;gap:9px;margin:8px 0 12px}
#report .book-chapter-banner{display:flex;align-items:center;gap:11px;background:#f0e7d5;border:1px solid #d9c8a9;border-radius:10px;padding:10px;color:#26384c}
#report .book-chapter-mark{font-size:1.8rem;color:#795f33;min-width:34px;text-align:center;flex-shrink:0}
#report .book-chapter-detail{min-width:0}
#report .book-chapter-chips{display:flex;flex-wrap:wrap;gap:5px}
#report .book-chapter-chips span{background:#fffdf8;border:1px solid #d5c5a6;padding:2px 7px;border-radius:20px;font-size:.73rem;color:#59492e;overflow-wrap:anywhere}
#report .book-chapter-keypoint{font-size:.83rem;line-height:1.55;margin:5px 0 0!important;color:#34434d}
#report .book-visual{margin:0;padding:10px;border:1px solid #ded3be;border-radius:10px;background:#fffdf8;color:#26384c;min-width:0;break-inside:avoid}
#report .book-visual-title{font-size:1rem;font-weight:700;margin-bottom:8px}
#report .book-visual-note{font-size:.72rem;color:#625746;line-height:1.55;margin:8px 0 0!important}
#report .book-card-spread{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
#report .book-symbol-card{border:1px solid #b99b61;background:#192e45;color:#f4e6c7;border-radius:9px;display:grid;justify-items:center;text-align:center;gap:5px;padding:8px 3px;min-width:0;overflow-wrap:anywhere}
#report .book-symbol-card b{font-size:1.5rem;color:#f4e6c7}#report .book-symbol-card strong{color:#f4e6c7;font-size:.87rem}#report .book-symbol-card small{font-size:.67rem;color:#e2c994}#report .book-card-glyph{font-size:1.4rem;color:#e2c994}
#report .book-month-progress{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:2px;text-align:center;font-size:.65rem;color:#5e5545}
#report .book-month-progress span{padding:5px 0;background:#eee9df;border-radius:3px;min-width:0}
#report .book-month-progress .is-current{background:#7b5e32;color:#fff;font-weight:700}
#report .book-house-wheel{display:block;width:min(100%,300px);height:auto;margin:0 auto}
#report .book-house-wheel.is-mini{width:min(100%,140px)}
#report .book-planet-table{width:100%;table-layout:fixed;border-collapse:collapse;font-size:.75rem;text-align:left}
#report .book-planet-table th,#report .book-planet-table td{padding:5px 3px;border-bottom:1px solid #e2d8c5;overflow-wrap:anywhere;vertical-align:top;color:#26384c}
#report .book-planet-table th:nth-child(3),#report .book-planet-table th:nth-child(4){width:20%}
#report .book-en{display:block;font-size:.66rem;color:#685d4c;font-weight:400}
@media print{
 #report .book-chapter-visuals,#report .book-chapter-banner,#report .book-visual,#report .book-house-wheel{break-inside:avoid;print-color-adjust:exact;-webkit-print-color-adjust:exact}
 #report .book-planet-table tr{break-inside:avoid}
 #report .book-house-wheel{max-width:58mm}#report .book-house-wheel.is-mini{max-width:28mm}
 #report .book-chapter-keypoint{font-size:9pt}
}

@media print{
 #report.reader-open:not(.extended-report) #bookPages .sheet:not(.dark){display:block!important;height:auto!important;min-height:0!important;overflow:visible!important;break-inside:auto}
 #report.reader-open #bookPages .sheet:not(.dark) .cream-panel{break-inside:auto;overflow:visible}
}

#report button,#report select{font:inherit}#report button{cursor:pointer}#report #previewPageJump{display:block;width:100%;border:1px solid #bac3ca;border-radius:10px;background:white;color:#293647;padding:12px}#report #previewPageJump[hidden]{display:none!important}#report,#report *{box-sizing:border-box}#report .sheet p{line-height:1.75}#report .sheet .bodycopy{line-height:1.9}
`;
export function reportLabHtml(nonce){return ("<!doctype html>\n<html lang=\"zh-Hant\"><head>\n<meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">\n<meta name=\"robots\" content=\"noindex,nofollow,noarchive\">\n<title>Koolo 專屬命書台</title>\n<style nonce=\"__NONCE__\">\n:root{font-family:system-ui,-apple-system,\"Noto Sans TC\",sans-serif;color:#253143;background:#f3f0e9}\n*{box-sizing:border-box}\nhtml,body{max-width:100%;overflow-x:hidden;overflow-x:clip;overscroll-behavior-x:none}\nbody{margin:0}\nbutton,select{font:inherit}\nbutton{cursor:pointer}\na{color:inherit}\nheader.toolbar{background:#132439;color:#f1e9d9;padding:17px max(16px,calc((100vw - 1080px)/2));display:flex;justify-content:space-between;align-items:center;gap:12px}\n.toolbar strong{font-size:.94rem;letter-spacing:.025em}\n.toolbar small{color:#d7be8f}\nmain{width:100%;min-width:0;max-width:1120px;margin:auto;padding:22px 16px 90px}\n.card{border:1px solid #ddd8cb;background:#fffdf8;border-radius:16px;padding:22px;margin-bottom:18px;box-shadow:0 4px 20px #1a263018}\nsection#chooser{max-width:750px;margin:auto}\nh1{font-size:1.7rem;letter-spacing:.02em;margin:6px 0 10px}\np{line-height:1.75}\n.muted{color:#697487;font-size:.9rem}\n.kicker{font-size:.75rem;letter-spacing:.18em;color:#ad8952;font-weight:700}\nlabel{display:block;margin-top:16px;font-size:.92rem;font-weight:700}\nlabel small{display:block;color:#778392;font-size:.78rem;font-weight:400;margin-top:4px}\nselect{display:block;width:100%;border:1px solid #bac3ca;border-radius:10px;background:white;color:#293647;padding:12px;margin-top:8px;min-height:48px}\n\n.actions{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:18px}\n.primary,.secondary{min-height:44px;padding:10px 18px;border-radius:10px;border:0;font-weight:700}\n.primary{background:#1a334d;color:#fff}\n.primary:disabled{opacity:.55;cursor:wait}\n.secondary{background:#eee6d7;color:#21374e;text-decoration:none;display:inline-flex;align-items:center;justify-content:center}\n.warning{font-size:.84rem;border-left:3px solid #c1a46f;padding-left:12px;color:#765f37}\n#message{white-space:pre-wrap;color:#8c4634;font-weight:650;line-height:1.7}\n#past button{display:inline-flex;text-align:left;align-items:center;min-height:44px;margin:6px 8px 6px 0;border:1px solid #d1c8b7;background:#f9f5ed;color:#2b3d4c;border-radius:9px;padding:8px 12px}\n@media(max-width:400px){main{padding:14px 9px 70px}.card{padding:16px}}\n@media print{html,body{background:#fff!important;margin:0;padding:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}.toolbar,#chooser,#message{display:none!important}main{margin:0;padding:0;max-width:none}}\n"+bookReaderCss+SCROLLBAR_POLICY_CSS+"</style></head><body>\n<header class=\"toolbar\"><strong>KOOLO FORTUNE <small>· 只供本人驗收</small></strong><span style=\"font-size:.75rem;color:#d7be8f\">PRIVATE REPORT LAB / NT$99</span></header>\n<main>\n<section id=\"chooser\" class=\"card\">\n<span class=\"kicker\">PRIVATE ACCEPTANCE · VERSION 1</span>\n<h1>專屬命書驗收台</h1>\n<p class=\"muted\">選擇本機出生設定及八字、塔羅生命靈數或印度星盤命盤，即可使用 AI 製作 28 頁命書；25 章正文逐章保存。AI 製作不需要付款，但會使用付費 Gemini 額度；下方獨立藍新驗收才會真實付款。</p>\n<h2>樣板預覽（免 AI）</h2>\n<p class=\"muted\">調整封面、命盤、內頁或 PDF 排版時，請直接使用下方完整樣書或已完成的命書，不需重新生成。</p>\n<div class=\"actions\"><button class=\"primary\" id=\"previewExtended\" type=\"button\">預覽八字 28 頁命書（免 AI）</button><button class=\"secondary\" id=\"previewTarot\" type=\"button\">預覽塔羅生命靈數命書（免 AI）</button><button class=\"secondary\" id=\"previewVedic\" type=\"button\">預覽印度星盤命書（免 AI）</button><button class=\"secondary\" id=\"preview\" type=\"button\">預覽舊版八字命書（免 AI）</button></div>\n<p id=\"message\" role=\"status\" aria-live=\"polite\"></p>\n<div id=\"past\"><h2>已產生的測試命書</h2><p class=\"muted\">已完成命書直接套用最新版排版，重新開啟及匯出 PDF 均不耗 AI 額度。未完成命書的接續製作才會使用 AI。</p><p><a href=\"/api/fortune/report-lab?export=book28\" download>批次匯出八字命書 CSV</a> · <a href=\"/api/fortune/report-lab?export=book28&amp;mode=tarot\" download>塔羅 CSV</a> · <a href=\"/api/fortune/report-lab?export=book28&amp;mode=vedic\" download>印度星盤 CSV</a></p>\n<p class=\"muted\">每份 25 個正文頁，含命盤摘要、原文、現行 Prompt 與模型用量。僅匯出本帳號已完成的測試命書；跨 AI 評估請使用虛構測試命盤，命盤摘要仍可能含個人線索。</p><div id=\"history\" class=\"muted\">載入中…</div></div>\n<h2>AI 製作（耗用 Gemini 額度）</h2>\n<label for=\"profileChoice\">我的出生設定／已儲存設定</label>\n<select id=\"profileChoice\"><option value=\"\">所有本機命盤</option></select>\n<label for=\"chart\">選擇已計算的命盤（八字、塔羅生命靈數、印度星盤）</label>\n<select id=\"chart\" aria-describedby=\"chartStatus\"><option value=\"\">正在讀取同一個瀏覽器內已計算的三種命盤</option></select>\n<p id=\"chartStatus\" class=\"muted\" role=\"status\" aria-live=\"polite\">正在啟動本機命盤讀取…若持續不變，表示頁面程式未載入。請點下方「重新載入頁面」。</p>\n<div class=\"actions\"><button class=\"secondary\" id=\"refreshCharts\" type=\"button\">重新讀取命盤</button><a class=\"secondary\" href=\"/fortune/report-lab\">重新載入頁面</a><a class=\"secondary\" href=\"/fortune/reading?mode=bazi\">先去算八字</a><a class=\"secondary\" href=\"/fortune/reading?mode=tarot\">先去算塔羅生命靈數</a><a class=\"secondary\" href=\"/fortune/reading?mode=vedic\">先去算印度星盤</a></div>\n<noscript><p role=\"alert\">此頁需要 JavaScript 才能讀取本機命盤，請允許腳本執行。</p></noscript>\n<p class=\"muted\">只送出對應命理的衍生命盤摘要：八字的四柱、五行統計、十神、大運與流年；塔羅的生命靈數、牌卡與人生週期；印度星盤的九曜、十二宮位與主運、次運。不傳姓名、生日、出生時間、地址或 Gemini Key。</p>\n<p class=\"muted\">同一出生設定可逐一選擇三種命盤，比較 AI 的性格、事業、關係及人生階段解讀。尚未計算的命盤須先到命理頁完成計算。</p>\n<div class=\"actions\"><button class=\"primary\" id=\"generateExtended\" disabled>AI 製作 28 頁專屬命書（不付款）</button><button class=\"secondary\" id=\"generate\" disabled>產生 10 頁命書（舊版測試）</button><span class=\"muted\">同一份未完成請求可恢復</span></div>\n<p class=\"warning\">僅管理員可使用本驗收台。免 AI 樣板完全使用內建虛構內容，不付款、不呼叫 Gemini、不儲存資料；NT$10 真實付款驗收會使用付費專用 Key，付款成功後才製作並保存命書。正式用戶 NT$99 入口由 KOOLO_FORTUNE_BOOKS_PUBLIC_ENABLED 控制，預設關閉。</p>\n<section class=\"card\"><h2>藍新命書付款驗收</h2><p class=\"warning\">僅管理員可用，會真實扣款 NT$10。這不是正式商品售價；支援八字、塔羅生命靈數與印度星盤，付款成功後使用 KOOLO_PAID_GEMINI_KEY 製作命書。</p><button id=\"paidBookCheckout\" type=\"button\">建立 NT$10 命書驗收訂單</button> <a href=\"/api/fortune/newebpay/product-checkout\">查看驗收訂單與退款登記</a></section>\n\n</section>\n<section id=\"report\" hidden>\n<div class=\"actions\"><button class=\"secondary\" id=\"back\">返回測試台</button><button class=\"primary\" id=\"print\">列印／儲存為 PDF（10 頁）</button><span id=\"meta\"></span></div>\n<nav id=\"readerNav\" class=\"reader-nav\" aria-label=\"命書翻頁\"><button id=\"prevPage\" type=\"button\" aria-label=\"上一頁\">‹ 上一頁</button><span class=\"page-indicator\"><span id=\"pageCounter\" aria-live=\"polite\">1 / 10</span><small id=\"pageTitle\">封面</small></span><button id=\"nextPage\" type=\"button\" aria-label=\"下一頁\">下一頁 ›</button></nav>\n<select id=\"previewPageJump\" hidden aria-label=\"跳至命書章節\"></select>\n<div id=\"flipBook\" hidden aria-label=\"專屬命書翻閱\"></div>\n<div class=\"book-grid\" id=\"bookPages\">\n<article class=\"sheet dark\" aria-label=\"第 1 頁封面\">\n <div class=\"cover-top\"><span>KOOLO FORTUNE</span><span>PERSONAL EDITION · <span id=\"coverYear\">2026</span></span></div>\n <div class=\"orbit\"><b>命</b></div>\n <div class=\"cover-title\"><small>PERSONAL DESTINY BOOK</small><h2>專屬命書</h2><p>為你而寫的生命觀察與自我探索</p></div>\n <footer><span>Koolo 專屬命書</span><span>01</span></footer>\n</article>\n<article class=\"sheet\" aria-label=\"第 2 頁命書開場\">\n <div class=\"page-top\"><span>02 / PERSONAL PORTRAIT</span><span>YOUR CHART</span></div>\n <h2>從命盤，看見更立體的你</h2><p class=\"section-lead\">從整體氣質到細微反應，逐頁認識你不同面向的特質。</p>\n <div class=\"cream-panel\"><p class=\"bodycopy\" id=\"preface\"></p></div>\n <div class=\"fact-panel\"><h3>這份命書的起點</h3><div class=\"fact-grid\"><div><small>出生時的八字組合</small><strong id=\"pillars2\"></strong></div><div><small>核心五行</small><strong id=\"master2\"></strong></div></div></div>\n <footer><span>KOOLO / PERSONAL DESTINY BOOK</span><span>02</span></footer>\n</article>\n<article class=\"sheet\" aria-label=\"第 3 頁五行\">\n <div class=\"page-top\"><span>03 / YOUR CHART AT A GLANCE</span><span>FIVE ELEMENTS</span></div>\n <h2>你的命盤，一頁看懂</h2><p class=\"section-lead\">從五行的消長與交會，讀出你在思考、行動與相處中的獨特節奏。</p>\n <div class=\"fact-panel\"><h3>五行傾向 · 加權比較</h3><div class=\"element-chart\" id=\"elements\"></div><p class=\"muted\" style=\"font-size:.7rem\">五行彼此呼應，呈現特質與能量分布的不同面貌。</p></div>\n <h3>這張命盤有哪些關鍵線索？</h3>\n <div class=\"fact-panel\"><p id=\"signals\" class=\"bodycopy\"></p></div>\n <div class=\"element-note\">五行分布呈現不同特質的起伏，也讓你從另一個角度整理自己的優勢與選擇。</div>\n <footer><span>KOOLO / PERSONAL DESTINY BOOK</span><span>03</span></footer>\n</article>\n<article class=\"sheet\" aria-label=\"第 4 頁性格\">\n <div class=\"page-top\"><span>04 / TEMPERAMENT & GIFTS</span><span>INNER PATTERNS</span></div>\n <h2>性格底色、優勢與盲點</h2><p class=\"section-lead\">從日主、五行與結構互動，探索你在不同情境下的選擇。</p>\n <div class=\"cream-panel\"><h3>命盤中的性格觀察</h3><p class=\"bodycopy\" id=\"personality\"></p></div>\n <div class=\"element-note\">那些容易被忽略的慣性，往往也藏著值得善用的個人優勢。</div>\n <footer><span>KOOLO / PERSONAL DESTINY BOOK</span><span>04</span></footer>\n</article>\n<article class=\"sheet\" aria-label=\"第 5 頁事業財富\">\n <div class=\"page-top\"><span>05 / CAREER & MATERIAL LIFE</span><span>PATH & RESOURCES</span></div>\n <h2>你的工作方式與金錢態度</h2><p class=\"section-lead\">從能力發揮、工作節奏到資源運用，認識更適合你的行事方式。</p>\n <div class=\"cream-panel\"><h3>職涯與財富</h3><p class=\"bodycopy\" id=\"career\"></p></div>\n <div class=\"fact-panel\"><h3>從命盤看你的工作傾向</h3><p class=\"bodycopy\" id=\"careerFacts\"></p></div>\n <footer><span>KOOLO / PERSONAL DESTINY BOOK</span><span>05</span></footer>\n</article>\n<article class=\"sheet\" aria-label=\"第 6 頁關係\">\n <div class=\"page-top\"><span>06 / RELATIONSHIPS</span><span>CONNECTIONS</span></div>\n <h2>你的關係模式與相處習慣</h2><p class=\"section-lead\">從表達、信任與界線之間，讀懂你與他人相處時的細微模式。</p>\n <div class=\"cream-panel\"><h3>關係模式與相處習慣</h3><p class=\"bodycopy\" id=\"relationships\"></p></div>\n <div class=\"element-note\">親近與獨立之間的平衡，形成你與重要的人建立連結的方式。</div>\n <footer><span>KOOLO / PERSONAL DESTINY BOOK</span><span>06</span></footer>\n</article>\n<article class=\"sheet\" aria-label=\"第 7 頁流年\">\n <div class=\"page-top\"><span>07 / THE YEARS AHEAD</span><span>TIME & CYCLES</span></div>\n <h2>人生節奏與接下來三年</h2>\n <div class=\"timeline\" id=\"timeline\"></div>\n <div class=\"cream-panel\"><h3>這三年的解讀</h3><p class=\"bodycopy\" id=\"timing\"></p></div>\n <footer><span>KOOLO / PERSONAL DESTINY BOOK</span><span>07</span></footer>\n</article>\n<article class=\"sheet\" aria-label=\"第 8 頁內在動機\">\n <div class=\"page-top\"><span>08 / <span id=\"section8Tag\">INNER MOTIVATIONS</span></span><span id=\"section8Subtag\">INNER WORLD</span></div>\n <h2 id=\"section8Heading\" style=\"text-align:center\">你的內在動機與壓力反應</h2><p id=\"section8Intro\" class=\"section-lead\" style=\"text-align:center\">那些在選擇、挫折與轉折時浮現的內心節奏</p>\n <div class=\"letterframe\"><p class=\"bodycopy\" id=\"letter\"></p></div>\n <footer><span>KOOLO / INNER WORLD</span><span>08</span></footer>\n</article>\n<article class=\"sheet\" aria-label=\"第 9 頁成長方向\">\n <div class=\"page-top\"><span>09 / <span id=\"section9Tag\">GROWTH & DIRECTION</span></span><span id=\"section9Subtag\">YOUR PATH</span></div>\n <h2 id=\"section9Heading\">適合你的成長方向與生活節奏</h2><p id=\"section9Intro\" class=\"section-lead\">發揮既有的優勢，也為習慣與選擇保留新的可能。</p>\n <div class=\"cream-panel\"><p class=\"bodycopy\" id=\"plan\"></p></div>\n <div class=\"element-note\">適合你的道路，往往來自你擅長的做事方式與長期重視的生活節奏。</div>\n <footer><span>KOOLO / PERSONAL DESTINY BOOK</span><span>09</span></footer>\n</article>\n<article class=\"sheet dark\" aria-label=\"第 10 頁封底\">\n <div class=\"cover-top\"><span>KOOLO FORTUNE</span><span>A BOOK TO RETURN TO</span></div>\n <div class=\"orbit\"><b>心</b></div>\n <p class=\"closing\">這是一本可以再回來翻閱的書</p>\n <p class=\"closefoot\">命盤提供線索 · 生活給出答案<br>每一段經歷，都讓你更靠近自己想成為的模樣。</p>\n <footer><span>Koolo 專屬命書</span><span>10</span></footer>\n</article>\n</div></section></main>\n<script src=\"/assets/vendor/page-flip-2.0.7/page-flip.browser.js\" defer></script>\n<script type=\"module\" src=\"/assets/js/fortune-report-lab.js?v=20261206-ui\"></script></body></html>").replaceAll('__NONCE__',nonce)}
