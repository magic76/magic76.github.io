import {extendedPreviewData} from "./fortune-report-lab-bazi-samples.js?v=20261206-ui";
import {tarotSampleRows} from "./fortune-report-lab-tarot-sample.js?v=20261206-ui";
import {vedicSampleRows} from "./fortune-report-lab-vedic-sample.js?v=20261206-ui";
import {chapterVisuals,demoBookFacts,localizeVedic} from "./fortune-book-visuals.js?v=20261206-ui";
export function createReader({node,text,reportEl,chooser,ELS,COLORS,say}){
var readerIndex=0;
var readerTitles=["封面","你的整體樣貌","命盤特質","性格與優勢","工作與金錢","人際與感情","未來三年","內在世界","成長方向","封底"];
function readerSpread(){return !!(window.matchMedia&&window.matchMedia("(min-width:900px)").matches)}
function readerPages(){return document.querySelectorAll?Array.from(document.querySelectorAll("#bookPages .sheet")):[]}
function readerGo(index,animateTurn){
 var pages=readerPages(),count=pages.length;if(!count)return;
 var extended=String(reportEl.className||"").includes("extended-report");
 var size=readerSpread()?2:1;
 var requested=Math.max(0,Math.min(count-1,index));
 var next=extended?(size===2&&requested>0&&requested<count-1?1+2*Math.floor((requested-1)/2):requested):Math.max(0,Math.min(count-1,Math.floor(index/size)*size));
 if(extended&&(next===0||next===count-1))size=1;
 if(reportEl.dataset)reportEl.dataset.singlePage=extended&&size===1?"true":"false";
 var turn=animateTurn&&extended&&next!==readerIndex?(next>readerIndex?"next":"prev"):"";
 reportEl.dataset.direction=next>readerIndex?"next":"prev";
 readerIndex=next;
 pages.forEach(function(page,i){
  var visible=i>=next&&i<next+size;
  page.className=page.className.replace(/\s+is-active|\s+is-leaving|\s+page-turn-(?:next|prev)/g,"")+(visible?" is-active"+(turn?" page-turn-"+turn:""):"");
  if(page.setAttribute)page.setAttribute("aria-hidden",visible?"false":"true");
 });
 text("pageCounter",(next+1)+(size>1&&next+1<count?"–"+Math.min(count,next+size):"")+" / "+count);
 text("pageTitle",readerTitles[next]||"命書");
 if(!node("previewPageJump").hidden)node("previewPageJump").value=String(next);
 node("prevPage").disabled=next===0;
 node("nextPage").disabled=next+size>=count;
}

var readerFlip=null,flipUnavailable=false;
function flipSpread(index){
 var count=readerPages().length;
 var landscape=readerFlip.getOrientation()==="landscape";
 var first=landscape&&index>0&&index<count-1?1+2*Math.floor((index-1)/2):index;
 return {first:first,last:landscape&&first>0&&first<count-1?Math.min(first+1,count-1):first,count:count};
}
function syncFlip(){
 if(!readerFlip||reportEl.hidden||!reportEl.classList.contains("flip-enhanced"))return;
 var spread=flipSpread(readerFlip.getCurrentPageIndex());
 readerIndex=spread.first;
 text("pageCounter",(spread.first+1)+(spread.last>spread.first?"–"+(spread.last+1):"")+" / "+spread.count);
 text("pageTitle",readerTitles[spread.first]||"命書");
 if(!node("previewPageJump").hidden)node("previewPageJump").value=String(spread.first);
 node("prevPage").disabled=spread.first===0;
 node("nextPage").disabled=spread.last===spread.count-1;
}
function flipLeaves(){
 return readerPages().map(function(page,i){
  var leaf=document.createElement("div"),copy=page.cloneNode(true);
  leaf.className="flip-leaf";
  if(i===0||i===readerPages().length-1)leaf.dataset.density="hard";
  copy.className=copy.className.replace(/\s+is-active|\s+is-leaving/g,"");
  copy.removeAttribute("aria-hidden");
  copy.removeAttribute("id");
  copy.querySelectorAll("[id]").forEach(function(el){el.removeAttribute("id")});
  leaf.appendChild(copy);
  return leaf;
 });
}
function openFlip(){
 var host=node("flipBook");
 if(String(reportEl.className||"").includes("extended-report"))return false;
 if(flipUnavailable||!window.St||typeof window.St.PageFlip!=="function"||
    (window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches))return false;
 try{
  host.hidden=false;
  var leaves=flipLeaves();
  if(readerFlip){
   readerFlip.updateFromHtml(leaves);
   readerFlip.turnToPage(0);
   readerFlip.update();
  }else{
   readerFlip=new window.St.PageFlip(host,{width:450,height:740,size:"stretch",
    minWidth:320,maxWidth:520,minHeight:1,maxHeight:900,autoSize:true,usePortrait:true,
    showCover:true,drawShadow:true,maxShadowOpacity:.48,flippingTime:850,
    // In portrait, flipPrev() uses a point on the visible left edge, not
    // the virtual book corner. The upstream click guard also blocks buttons
    // and native right swipes, so leave it disabled (native taps are allowed).
    mobileScrollSupport:true,useMouseEvents:true,swipeDistance:45,disableFlipByClick:false,showPageCorners:true});
   ["init","flip","changeOrientation","update"].forEach(function(event){readerFlip.on(event,syncFlip)});
   readerFlip.on("changeState",function(e){if(e.data==="read")syncFlip()});
   readerFlip.loadFromHTML(leaves);
  }
  reportEl.classList.add("flip-enhanced");
  syncFlip();
  return true;
 }catch(error){
  console.error("[fortune-reader] PageFlip unavailable",error);
  flipUnavailable=true;
  host.hidden=true;
  reportEl.classList.remove("flip-enhanced");
  return false;
 }
}
function readerStep(delta){
 if(readerFlip&&reportEl.classList.contains("flip-enhanced")){
  var state=readerFlip.getState();
  if(state==="flipping"||state==="user_fold")return;
  var spread=flipSpread(readerFlip.getCurrentPageIndex());
  if(delta>0&&spread.last<spread.count-1)readerFlip.flipNext("bottom");
  else if(delta<0&&spread.first>0)readerFlip.flipPrev("bottom");
  return;
 }
 if(String(reportEl.className||"").includes("extended-report")){
  var count=readerPages().length,desktop=readerSpread();
  var next=readerIndex+delta;
  if(desktop&&delta>0&&readerIndex>0&&readerIndex<count-1)next=readerIndex+2;
  if(desktop&&delta<0&&readerIndex>1&&readerIndex<count-1)next=readerIndex-2;
  // Page turns are local to the reader; keep the document scroll position.
  readerGo(next,true);return;
 }
 readerGo(readerIndex+delta*(readerSpread()?2:1));
}


// Editorial acceptance fixture only. No user chart, API, AI, or D1 write.
var legacyBookPages=null,legacyBookTitles=readerTitles.slice();
function previewEl(tag,cls,value){
 var el=document.createElement(tag);if(cls)el.className=cls;
 if(value!==undefined)el.textContent=value;return el;
}
// Chart data comes from the existing derived facts, or explicitly fictional
// samples. Missing personal data never falls back to demo values.
function chartPanel(title,note){
 var panel=previewEl("figure","book-chart");
 panel.setAttribute("aria-label",title);
 panel.appendChild(previewEl("figcaption","book-chart-title",title));
 if(note)panel.appendChild(previewEl("p","book-chart-note",note));
 return panel;
}
function appendBookChart(page,chart){if(chart)page.appendChild(chart)}
function fiveElementsChart(facts){
 var values=facts?ELS.map(function(e){return facts.weighted?.[e]}):[32,26,18,10,14];
 if(values.some(function(v){return typeof v!=="number"||!Number.isFinite(v)||v<0}))return null;
 var total=values.reduce(function(sum,v){return sum+v},0);
 if(!Number.isFinite(total)||total<=0)return null;
 var panel=chartPanel("五行比例",facts?"依本命盤的五行權重換算；不是吉凶或能力分數。":"虛構示範權重換算；不是吉凶或能力分數。");
 var chart=previewEl("div","element-chart");
 values.forEach(function(v,k){
  var ratio=v/total*100;
  var line=previewEl("div","element-row"),track=previewEl("div","element-bar"),fill=previewEl("span","");
  fill.style.width=ratio+"%";fill.style.setProperty("--bar-color",COLORS[k]);
  track.appendChild(fill);
  line.append(previewEl("b","",ELS[k]),track,previewEl("small","",(Math.round(ratio*10)/10)+"%"));
  chart.appendChild(line);
 });
 panel.appendChild(chart);return panel;
}
function periodChart(title,note,periods,current,detail){
 if(!periods.length)return null;
 var panel=chartPanel(title,note);
 var list=previewEl("ol","book-period-grid");
 periods.forEach(function(period){
  var item=previewEl("li","book-period"+(period===current?" is-current":""));
  item.append(previewEl("strong","",period.label),previewEl("span","",period.range));
  if(period===current)item.appendChild(previewEl("small","book-period-current","基準期"));
  list.appendChild(item);
 });
 panel.appendChild(list);
 if(detail)panel.appendChild(previewEl("p","book-chart-note",detail));
 return panel;
}
function baziLuckChart(facts){
 var year=facts?facts.annual?.[0]?.year:2026;
 var raw=facts?facts.luckPillars:[
  {ganZhi:"丁卯",startYear:1996,endYear:2005},{ganZhi:"戊辰",startYear:2006,endYear:2015},
  {ganZhi:"己巳",startYear:2016,endYear:2025},{ganZhi:"庚午",startYear:2026,endYear:2035},
  {ganZhi:"辛未",startYear:2036,endYear:2045},{ganZhi:"壬申",startYear:2046,endYear:2055}
 ];
 if(!Number.isInteger(year)||!Array.isArray(raw))return null;
 var periods=raw.filter(function(p){return p&&typeof p.ganZhi==="string"&&p.ganZhi.length===2&&Number.isInteger(p.startYear)&&Number.isInteger(p.endYear)&&p.endYear-p.startYear===9}).map(function(p){
  return {label:p.ganZhi,range:p.startYear+"–"+p.endYear,start:p.startYear,end:p.endYear};
 });
 var current=periods.find(function(p){return year>=p.start&&year<=p.end});
 var offset=current?Math.max(0,Math.min(periods.indexOf(current)-3,periods.length-8)):0;
 var visible=periods.slice(offset,offset+8);
 return periodChart("大運時間軸",(facts?"命盤基準年 "+year:"虛構示例 · 基準年 2026")+"；由左至右、由上至下依序閱讀。"+(periods.length>8?" 本圖節錄八期。":""),visible,current,current?"基準年大運："+current.label:"基準年未有對應大運資料");
}
function tarotCoreSampleChart(facts){
 var f=facts||{...demoBookFacts("tarot"),attitudeNumber:3,personalYearCalendarYear:2026};
 var panel=chartPanel("核心數字與牌卡",(facts?"個人命盤":"虛構示範命盤")+"；數字代表象徵主題，不是分數。");
 var grid=previewEl("div","book-tarot-grid");
 [["生命道路數",String(f.lifePathDisplay||f.lifePathNumber)],["人格牌",f.personalityCardNumber+" · "+f.personalityCardName],["靈魂牌",f.soulCardNumber+" · "+f.soulCardName],["態度數",String(f.attitudeNumber)], [f.personalYearCalendarYear+" 個人流年",f.personalYear+" · "+f.personalYearCardName]].forEach(function(pair,index){
  var cell=previewEl("div","book-tarot-cell"+(index===0?" is-core":""));
  cell.append(previewEl("small","",pair[0]),previewEl("strong","",pair[1]));grid.appendChild(cell);
 });
 panel.appendChild(grid);return panel;
}
function vedicDashaSampleChart(facts){
 if(facts){
  var periods=facts.mahadashaTimeline.map(function(p){return {label:localizeVedic(p.lord,true),range:p.startDate+"–"+p.endDate,lord:p.lord}});
  var current=periods.find(function(p){return p.lord===facts.currentMahadasha?.lord});
  return periodChart("Dasha 主運時間軸","個人命盤 · 主運起訖日期",periods,current,current?"主運："+current.label+(facts.currentAntardasha?" · 次運："+localizeVedic(facts.currentAntardasha.lord,true):""):"未提供當前主運");
 }
 var periods=[
  {label:"Mars",range:"1999–2006"},{label:"Rahu",range:"2006–2024"},
  {label:"Jupiter",range:"2024–2040"},{label:"Saturn",range:"2040–2059"},
  {label:"Mercury",range:"2059–2076"},{label:"Ketu",range:"2076–2083"}
 ];
 periods.forEach(function(p){p.label=localizeVedic(p.label,true)});
 return periodChart("Dasha 主運時間軸","虛構示例 · 基準年 2026；由左至右、由上至下依序閱讀。",periods,periods[2],"示例主運：木星 Jupiter · 次運：土星 Saturn");
}
function buildExtendedPage(row,i,total,facts,rows){
 var dark=i===0||i===total-1;
 var mode=rows[0][2]==="TAROT LIFE PATH"?"tarot":rows[0][2]==="VEDIC CHART BOOK"?"vedic":"bazi";
 if(mode==="vedic")row=row.map(function(v,index){return index>=2&&index<=4?localizeVedic(v,index===2):v});
 var page=previewEl("article","sheet"+(dark?" dark":"")+" extended-preview-sheet"+(i===1?" contents-sheet":""));
 var n=String(i+1).padStart(2,"0");
 page.setAttribute("aria-label","第 "+(i+1)+" 頁 "+row[1]);
 var top=previewEl("div",dark?"cover-top":"page-top");
 top.append(previewEl("span","",dark?"KOOLO FORTUNE":n+" / "+row[0]),previewEl("span","",facts?"PERSONAL EDITION":"DEMO EDITION"));page.appendChild(top);
 if(dark){
  var orbit=previewEl("div","orbit");orbit.appendChild(previewEl("b","",mode==="tarot"?"◇":mode==="vedic"?"✺":i===0?"命":"心"));page.appendChild(orbit);
  var title=previewEl("div","cover-title");title.appendChild(previewEl("small","",row[2]));
  if(i!==total-1||row[1]!=="封底")title.appendChild(previewEl("h2","",row[1]));
  title.append(previewEl("p","",row[3]),previewEl("p","",row[4]));
  if(facts&&i===total-1)title.appendChild(previewEl("p","","命理解讀僅供自我探索與娛樂參考，不取代專業建議。"));
  page.appendChild(title);
 }else{
  page.append(previewEl("h2","",row[1]),previewEl("p","section-lead",row[2]));
  if(i===3&&row[5]!=="noChart")appendBookChart(page,fiveElementsChart(facts));
  if(row[1]==="人生階段總覽")appendBookChart(page,baziLuckChart(facts));
  if(row[5]==="tarot-core"&&(!facts||facts.lifePathNumber&&facts.attitudeNumber))appendBookChart(page,tarotCoreSampleChart(facts));
  if(row[5]==="vedic-dasha"&&(!facts||Array.isArray(facts.mahadashaTimeline)))appendBookChart(page,vedicDashaSampleChart(facts));
  if(i===1){
   var list=previewEl("ul","book-contents book-contents-links");
   rows.slice(2).forEach(function(chapter,index){
    var pageIndex=index+2;
    var item=previewEl("li","");
    var link=previewEl("button","book-toc-link");
    link.type="button";link.setAttribute("aria-label","前往第 "+(pageIndex+1)+" 頁 "+chapter[1]);
    link.append(previewEl("span","",chapter[1]),previewEl("span","",String(pageIndex+1).padStart(2,"0")));
    link.addEventListener("click",function(){readerGo(pageIndex)});
    item.appendChild(link);list.appendChild(item);
   });page.appendChild(list);
  }else{
   page.appendChild(chapterVisuals(document,{mode:mode,index:i-2,title:row[1],body:row[3],lead:row[2],group:row[0],facts:facts||demoBookFacts(mode)}));
   var panel=previewEl("div","cream-panel");
   panel.append(previewEl("p","bodycopy",row[3]));if(row[4])panel.append(previewEl("p","bodycopy",row[4]));page.appendChild(panel);
  }
 }
 var footer=previewEl("footer","");footer.append(previewEl("span","",facts?"KOOLO / 專屬命書":"KOOLO / 示範命書"),previewEl("span","",n));page.appendChild(footer);return page;
}
function restoreLegacyBook(customer=false){
 if(!legacyBookPages)return;
 node("bookPages").replaceChildren.apply(node("bookPages"),legacyBookPages);
 legacyBookPages=null;readerTitles=legacyBookTitles.slice();
 node("previewPageJump").hidden=true;
 if(!customer)text("print","列印／儲存為 PDF（10 頁）");
}
function showExtendedPreview(){
 restoreLegacyBook();
 var rows=extendedPreviewData();
 legacyBookPages=readerPages();
 var pages=rows.map(function(row,i){return buildExtendedPage(row,i,rows.length,undefined,rows)});
 node("bookPages").replaceChildren.apply(node("bookPages"),pages);
 readerTitles=rows.map(function(row){return row[1]});
 var jump=node("previewPageJump");jump.replaceChildren();
 rows.forEach(function(row,i){var option=previewEl("option","",String(i+1).padStart(2,"0")+" · "+row[1]);option.value=String(i);jump.appendChild(option)});
 jump.hidden=false;jump.value="0";
 text("print","列印／儲存為 PDF（精簡排版）");
 text("meta","28 頁示範預覽 · 虛構命盤及示例文字 · 未呼叫 AI、不儲存資料");
 chooser.hidden=true;reportEl.hidden=false;reportEl.className="reader-open demo-report extended-report";
 readerIndex=0;readerGo(0);
 if(!openFlip())node("flipBook").hidden=true;
 window.scrollTo(0,0);
}

function showModeSample(mode){
 restoreLegacyBook();
 var rows=mode==="tarot"?tarotSampleRows():vedicSampleRows();
 legacyBookPages=readerPages();
 var pages=rows.map(function(row,i){return buildExtendedPage(row,i,rows.length,undefined,rows)});
 node("bookPages").replaceChildren.apply(node("bookPages"),pages);
 readerTitles=rows.map(function(row){return row[1]});
 var jump=node("previewPageJump");jump.replaceChildren();
 rows.forEach(function(row,i){var option=previewEl("option","",String(i+1).padStart(2,"0")+" · "+row[1]);option.value=String(i);jump.appendChild(option)});
 jump.hidden=false;jump.value="0";
 text("print","列印／儲存為 PDF（免 AI 樣板）");
 text("meta",(mode==="tarot"?"塔羅生命靈數":"印度星盤")+"命書樣板 · "+rows.length+" 頁 · 內建虛構內容 · 未呼叫 Gemini、不付款、不儲存");
 chooser.hidden=true;reportEl.hidden=false;reportEl.className="reader-open demo-report extended-report";
 readerIndex=0;readerGo(0);if(!openFlip())node("flipBook").hidden=true;window.scrollTo(0,0);
}

function jumpExtendedPage(){
 if(!legacyBookPages)return;
 var page=Number(node("previewPageJump").value);
 if(!Number.isInteger(page)||page<0||page>=readerPages().length)return;
 if(readerFlip&&reportEl.classList.contains("flip-enhanced")){
  if(readerFlip.getState()!=="read"){node("previewPageJump").value=String(readerIndex);return}
  readerFlip.turnToPage(page);syncFlip();
 }else{readerGo(page)}
}


 var BOOK28_LABELS=[["命格","命盤總論"],["命格","五行的分布"],["性格","外在性格"],["性格","內在動機"],["性格","天賦與潛能"],["性格","優勢的另一面"],["性格","情緒與壓力"],["事業","工作環境與節奏"],["事業","專業發展方向"],["事業","領導與創業特質"],["財富","正財與穩定累積"],["財富","偏財與機會觀"],["財富","金錢與資源的取捨"],["關係","愛情中的表達方式"],["關係","適合相處的伴侶特質"],["關係","親密關係與衝突"],["關係","家庭、朋友與人際"],["人生","人生階段總覽"],["人生","當前十年大運"],["流年","年度解析 1"],["流年","年度解析 2"],["流年","年度解析 3"],["流年","年度解析 4"],["流年","年度解析 5"],["總結","長期優勢與人生方向"]];
 function personalBookRows(x){
  var f=x.facts,c=x.chapters,year=f.annual?.[0]?.year;
  var rows=[["封面","專屬一生命書","PERSONAL LIFE BOOK",f.fourPillars||"","你的個人命盤"+(f.forecastRange?" · "+f.forecastRange:year?" · "+year+" 年版":"")],
   ["目錄","命書目錄","CONTENTS","",""]];
  BOOK28_LABELS.forEach(function(label,i){
   var page=i+3,title=label[1],lead=label[0],extra="";
   if(page===3&&f.dayMaster&&f.strength)lead=f.dayMaster+"日主 · "+f.strength;
   if(page===4&&f.weighted)lead="五行相對權重";
   if(page===20&&Array.isArray(f.luckPillars)){lead="大運起訖年";extra=f.luckPillars.map(function(p){return p.ganZhi+" "+p.startYear+"–"+p.endYear}).join(" · ")}
   if(page===21&&year&&Array.isArray(f.luckPillars)){var p=f.luckPillars.find(function(p){return year>=p.startYear&&year<=p.endYear});lead=p?p.ganZhi+" · "+p.startYear+"–"+p.endYear:"此年未有對應大運資料"}
   if(page>=22&&page<=26){var y=f.annual?.[page-22+(f.forecastStart?1:0)];if(y){title=y.year+" 年 · 流年解析";lead=y.ganZhi+(y.stemTenGod?" · "+y.stemTenGod:"")+(y.luckPillar?" · 大運 "+y.luckPillar:"")}else if(x.titles?.[i])title=x.titles[i]}
   rows.push([label[0],title,lead,c["p"+String(page).padStart(2,"0")],extra]);
  });
  rows.push(["封底","封底","KOOLO FORTUNE","命盤提供線索，生活給出答案。","專屬一生命書"]);return rows;
 }
 function personalModeRows(x){
  var f=x.facts,mode=f.mode,tarot=mode==="tarot",template=tarot?tarotSampleRows():vedicSampleRows();
  var rows=template.map(function(row,i){
   if(i===0)return [row[0],row[1],row[2],tarot?(f.lifePathDisplay&&f.personalityCardName?"生命道路 "+f.lifePathDisplay+" · 人格牌 "+f.personalityCardName:""):(f.lagnaSign&&f.moonSign&&f.sunSign?"上升 "+f.lagnaSign+" · 月亮 "+f.moonSign+" · 太陽 "+f.sunSign:""),f.forecastRange||"個人命盤"];
   if(i===1)return [row[0],row[1],row[2],"",""];
   if(i===template.length-1)return [row[0],row[1],row[2],"命盤提供線索，生活給出答案。","個人命書"];
   var part=(tarot?"t":"v")+String(i-1).padStart(2,"0");
   return [row[0],x.titles?.[i-2]||row[1],row[0],x.chapters[part],"",row[5]];
  });
  return rows;
 }
 function showPersonalBook(x,customer=false){
  restoreLegacyBook(customer);
  var rows=x.facts.mode==="tarot"||x.facts.mode==="vedic"?personalModeRows(x):personalBookRows(x);legacyBookPages=readerPages();
  var pages=rows.map(function(row,i){return buildExtendedPage(row,i,rows.length,x.facts,rows)});
  node("bookPages").replaceChildren.apply(node("bookPages"),pages);
  readerTitles=rows.map(function(row){return row[1]});
  var jump=node("previewPageJump");jump.replaceChildren();
  rows.forEach(function(row,i){var option=previewEl("option","",String(i+1).padStart(2,"0")+" · "+row[1]);option.value=String(i);jump.appendChild(option)});
  jump.hidden=false;jump.value="0";
  // The purchased SPA owns its icon-only PDF action outside the reader.
  if(!customer)text("print","列印／儲存為 PDF（精簡排版）");
  var u=x.usage||{},m=x.metrics||{},models=Object.keys(m.models||{});
  text("meta",customer?(x.missingChartFacts?"這份舊命書未保存完整圖表資料，正文仍可閱讀。":""):"28 頁專屬命書 · "+(models.join(" / ")||x.model||"")+" · 輸入 "+(u.promptTokens||0)+" / 輸出 "+(u.outputTokens||0)+" tokens"+
   (m.successfulElapsedMs?" · 成功頁生成耗時合計 "+Math.round(m.successfulElapsedMs/1000)+" 秒":"")+"（不含失敗請求的帳單成本）");
  chooser.hidden=true;reportEl.hidden=false;reportEl.className="reader-open extended-report";
  readerIndex=0;readerGo(0);if(!openFlip())node("flipBook").hidden=true;window.scrollTo(0,0);
 }
 function showBook(x){
 if(!x||x.status!=="ready"||!x.facts||!x.chapters){say("報告尚未完成");return}
 if(["bazi-private-lab-book28-v1","tarot-private-lab-book28-v1","vedic-private-lab-book28-v1"].includes(x.version)){showPersonalBook(x);return}
 restoreLegacyBook();
 var f=x.facts,c=x.chapters,legacy=x.version!=="bazi-private-lab-v2";
 // Earlier saved books keep their original Q&A structure and must not be
 // silently rewritten or mislabeled as the new character portrait.
 text("section8Tag",legacy?"A PERSONAL LETTER":"INNER MOTIVATIONS");
 text("section8Subtag",legacy?"YOUR QUESTIONS":"INNER WORLD");
 text("section8Heading",legacy?"寫給你的話":"你的內在動機與壓力反應");
 text("section8Intro",legacy?"寫給正在思考人生的你":"那些在選擇、挫折與轉折時浮現的內心節奏");
 text("section9Tag",legacy?"YOUR NEXT 30 DAYS":"GROWTH & DIRECTION");
 text("section9Subtag",legacy?"A PRACTICAL PLAN":"YOUR PATH");
 text("section9Heading",legacy?"接下來的 30 天，你可以這樣走":"適合你的成長方向與生活節奏");
 text("section9Intro",legacy?"把命理中的反思化成真實行動，從能做到的小事開始。":"發揮既有的優勢，也為習慣與選擇保留新的可能。");
 ["preface","personality","career","relationships","timing","letter","plan"].forEach(function(k){text(k,c[k])});
 text("coverYear",new Date(x.createdAt*1000).getFullYear());text("pillars2",f.fourPillars);text("master2",f.dayMaster+" · "+f.element+" · "+f.strength);
 text("signals","你的核心特質偏向"+f.element+"所象徵的主動與表達。"+
  (f.relations.length?"命盤也呈現出不同想法與生活節奏之間的拉扯。":""));
 var workSignals=[
  {v:f.counts.resource,label:"學習、整理資訊與吸收經驗"},
  {v:f.counts.output,label:"表達、創作與推動想法"},
  {v:f.counts.officer,label:"承擔責任與掌握規則"},
  {v:f.counts.directWealth+f.counts.indirectWealth,label:"安排資源與評估風險"}
 ].sort(function(a,b){return b.v-a.v});
 text("careerFacts","命盤比較突出的工作傾向包括「"+workSignals.slice(0,2).map(function(x){return x.label}).join("」與「")+"」。這是做事習慣的側寫，不代表實際收入。");
 var bars=node("elements");bars.replaceChildren();
 var max=Math.max.apply(Math,ELS.map(function(el){return f.weighted[el]}));
 ELS.forEach(function(el,i){
  var row=document.createElement("div");row.className="element-row";
  var label=document.createElement("b");label.textContent=el;
  var track=document.createElement("div");track.className="element-bar";
  var fill=document.createElement("span");fill.style.width=Math.round(f.weighted[el]/max*100)+"%";fill.style.setProperty("--bar-color",COLORS[i]);track.appendChild(fill);
  var val=document.createElement("small");val.textContent=Number(f.weighted[el]).toFixed(1);
  row.append(label,track,val);bars.appendChild(row);
 });
 var timeline=node("timeline");timeline.replaceChildren();
 f.annual.forEach(function(y){
  var line=document.createElement("article"),year=document.createElement("b"),desc=document.createElement("span");
  year.textContent=String(y.year);desc.textContent=y.themes.join("／")||"這一年的生活重心";line.append(year,desc);timeline.appendChild(line)
 });
 text("meta",x.demo?"示範預覽 · 虛構命盤與範例文字 · 未呼叫 AI、不會儲存資料":
  "你的專屬命書已完成"+(legacy?" · 舊版命書":""));
 chooser.hidden=true;reportEl.hidden=false;
 reportEl.className="reader-open"+(x.demo?" demo-report":"");
 readerIndex=0;
 readerGo(0);
 if(!openFlip())node("flipBook").hidden=true;
 window.scrollTo(0,0)
}

function readerResize(){if(!reportEl.hidden&&!(readerFlip&&reportEl.classList.contains("flip-enhanced")))readerGo(readerIndex)}
return {readerGo,readerStep,readerResize,showBook,showPersonalBook,showExtendedPreview,showModeSample,jumpExtendedPage};
}
