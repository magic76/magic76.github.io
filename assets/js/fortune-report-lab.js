import {sampleBook} from "./fortune-report-lab-bazi-samples.js?v=20261206-ui";
import {createReader} from "./fortune-report-lab-reader.js?v=20261206-ui";
/* Koolo private fortune report lab: public JS asset; no secrets or private data in source. */

(function(){
"use strict";
var path="/api/fortune/report-lab",pagePath=location.pathname,chart=document.getElementById("chart"),button=document.getElementById("generate");
var extendedButton=document.getElementById("generateExtended");
 var msg=document.getElementById("message"),chooser=document.getElementById("chooser"),reportEl=document.getElementById("report");
var records=[],profiles=[],submitting=false,pendingRequest=null;
var modeLabels={bazi:"八字",tarot:"塔羅生命靈數",vedic:"印度星盤"};
var PENDING_KEY="koolo_fortune_lab_pending_v1";
function rememberPending(item){
 pendingRequest=item;
 try{
  if(typeof sessionStorage!=="undefined"){
   if(item)sessionStorage.setItem(PENDING_KEY,JSON.stringify(item));
   else sessionStorage.removeItem(PENDING_KEY);
  }
 }catch{/* Storage must not prevent report creation. */}
}
function getPending(chartId){
 var value=pendingRequest;
 try{
  if(typeof sessionStorage!=="undefined"){
   var saved=JSON.parse(sessionStorage.getItem(PENDING_KEY)||"null");
   if(saved)value=saved;
  }
 }catch{/* No session storage access is still safe within one page load. */}
 return value&&value.chartId===chartId&&/^[a-f0-9-]{36}$/i.test(value.requestId)?value:null;
}
var ELS=["木","火","土","金","水"],COLORS=["#648676","#cb846a","#bda36b","#88949f","#60859e"];
var CHAPTER_LABELS=["命盤輪廓","個性與優勢","工作與財運","人際與感情","運勢與時機","內在動機","成長方向"];
function node(id){return document.getElementById(id)}
function say(text){msg.textContent=text}
function failedDescription(report){
 var code=report&&report.progress&&report.progress.lastFailure||"GENERATION_FAILED";
 var meaning=code==="GEMINI_TRUNCATED"?"Gemini 這次沒有完整寫完本章":
  code==="GEMINI_INVALID_JSON"||code==="GEMINI_INVALID_FORMAT"?
  "Gemini 回傳格式不完整":code==="QUALITY_CHECK_FAILED"||code==="GEMINI_EMPTY"?
  "本章內容未通過品質檢查":code.startsWith("GEMINI_UPSTREAM_")||code==="AI_TIMEOUT"?
  "Gemini 服務暫時無法完成這一章":"本章製作暫時失敗";
 var count=Number(report&&report.progress&&report.progress.completed)||0;
 return meaning+"（"+code+"）。"+(count>0?"已保存 "+count+"／"+(report.progress.total||7)+" 章；":"")+
  "已完成的章節仍保存在製作紀錄，按原紀錄可接續，不需要重做整份命書。";
}
function unexpectedApiResponse(response){
 var status=response.status,kind=(response.headers.get("content-type")||"").toLowerCase();
 if(response.type==="opaqueredirect"||(status>=300&&status<400))
  return "命書 API 被重新導向（登入驗證可能已過期）。請重新登入 Koolo／Cloudflare Access，再回到管理後台重試。";
 if(kind.includes("html")){
  if(status===200)return "命書 API 回傳網頁而非資料（HTTP 200）。請檢查 Cloudflare Pages 的 /api/fortune/report-lab Function 是否部署且沒有被重新導向。";
  if(status>=500)return "Cloudflare 回傳 HTML 錯誤頁（HTTP "+status+"）。可能是 AI 生成逾時或 Pages Function 執行錯誤，請查看 Cloudflare 即時日誌。";
  return "命書 API 被 HTML 頁面攔截（HTTP "+status+"），請檢查 Cloudflare Access、路由與登入狀態。";
 }
 return "命書 API 沒有回傳 JSON（HTTP "+status+"，類型 "+(kind||"未提供")+"）。請檢查 Cloudflare Pages Function。";
}
async function api(query,init){
 var options=Object.assign({credentials:"same-origin",cache:"no-store",redirect:"manual"},init||{});
 options.headers=Object.assign({"Accept":"application/json"},init&&init.headers||{});
 var isGeneration=options.method==="POST",controller=isGeneration?new AbortController():null,timer=null;
 if(controller){
  options.signal=controller.signal;
  timer=setTimeout(function(){controller.abort()},85000);
 }
 try{
  var response=await fetch(path+(query||""),options);
  if(response.type==="opaqueredirect"||(response.status>=300&&response.status<400))
   throw Error(unexpectedApiResponse(response));
  if(!(response.headers.get("content-type")||"").toLowerCase().includes("json"))
   throw Error(unexpectedApiResponse(response));
  var obj;
  try{obj=await response.json()}catch{throw Error("命書 API JSON 格式錯誤（HTTP "+response.status+"），請查看 Cloudflare Pages 日誌。")}
  if(!response.ok){
   var apiError=obj&&typeof obj.error==="string"&&/^[A-Z][A-Z0-9_]{1,55}$/.test(obj.error)?obj.error:null;
   if(!apiError){
    // Cloudflare/proxy JSON errors may be 502 with {errors:[...]} rather than
    // the first-party {error:"..."} contract. Do not show untrusted raw text.
    var marker=response.headers.get("x-koolo-fortune-lab-api");
    var ray=response.headers.get("cf-ray")||"";
    var rayLabel=/^[A-Za-z0-9-]{8,80}$/.test(ray)?"；Ray ID "+ray:"";
    var source=marker==="v1"?"命書 API 異常回應":"Cloudflare／代理層回應（非命書 API 格式）";
    throw Error(source+"（HTTP "+response.status+"）"+rayLabel+"。請至 Cloudflare Pages Functions 日誌查同時段錯誤，勿再重設 Key 或 SQL。");
   }
   var failure=Error(apiError+"（HTTP "+response.status+"）");
   failure.code=apiError;
   if(obj&&typeof obj.id==="string"&&/^[a-f0-9-]{36}$/i.test(obj.id))failure.reportId=obj.id;
   if(obj&&typeof obj.status==="string")failure.reportStatus=obj.status;
   throw failure;
  }
  if(!obj||typeof obj!=="object")throw Error("命書 API 回傳資料格式無效");
  return obj;
 }catch(error){
  if(controller&&controller.signal.aborted)throw Error("AI 命書請求超過 85 秒仍未完成。請檢查 Cloudflare 生成記錄，避免直接重複送出。");
  throw error;
 }finally{if(timer!==null)clearTimeout(timer)}
}
function number(x){var n=Number(x);return Number.isInteger(n)?Math.max(0,Math.min(24,n)):0}
function readLocal(key,fallback){
 try{return JSON.parse(localStorage.getItem(key)||"null")??fallback}catch{return fallback}
}
function profileText(p,mode){
 if(!p||!p.birthDate)return "未保存出生設定";
 return [p.birthDate,mode!=="tarot"?p.birthTime:"",mode!=="tarot"?p.gender==="1"?"男":p.gender==="0"?"女":"":"",mode==="vedic"||!mode?p.city:""].filter(Boolean).join(" · ");
}
function profileMatches(p,r){
 var q=r.profile;
 if(!p||!q||!p.birthDate||p.birthDate!==q.birthDate)return false;
 if(r.mode==="tarot")return true;
 if(!p.birthTime||p.birthTime!==q.birthTime)return false;
 if(r.mode==="bazi")return p.gender===q.gender;
 return p.latitude!==""&&p.longitude!==""&&p.latitude!=null&&p.longitude!=null&&q.latitude!==""&&q.longitude!==""&&q.latitude!=null&&q.longitude!=null&&Number(p.latitude)===Number(q.latitude)&&Number(p.longitude)===Number(q.longitude)&&(p.timeZoneId||p.utcOffset)===(q.timeZoneId||q.utcOffset);
}
function getRecords(){
 try{var x=JSON.parse(localStorage.getItem("crew_fortune_readings_v2")||"[]");
  return Array.isArray(x)?x.filter(function(r){return r&&["bazi","tarot","vedic"].includes(r.mode)&&r.result&&typeof r.id==="string"}).slice(0,30):[]
 }catch{return []}
}
function pickFacts(r,extended,forecastStart){
 var x=r.result||{},now=new Date();
 var year=forecastStart?Number(forecastStart.slice(0,4)):new Date(now.getTime()+28800000).getUTCFullYear();
 var annual=(x.annualTimeline||[]).filter(function(v){return v.year>=year&&v.year<=year+(forecastStart?5:extended?4:2)}).sort(function(a,b){return a.year-b.year});
 if(annual.length!==(forecastStart?6:extended?5:3))throw Error("此命盤缺少完整流年計算資料，請重新算一次八字。");
  if(extended&&(!Array.isArray(x.luckPillars)||!x.luckPillars.length))throw Error("此命盤缺少大運資料，請重新算一次八字。");
 var weighted={};ELS.forEach(function(e){weighted[e]=Number(x.weightedFiveElements&&x.weightedFiveElements[e]||0)});
 return {fourPillars:String(x.fourPillars||""),dayMaster:String(x.dayMaster||""),
 dayMasterElement:String(x.dayMasterElement||""),strength:String(x.dayMasterStrength||""),weighted:weighted,
 counts:{resource:number(x.careerProfile&&x.careerProfile.resourceCount),output:number(x.careerProfile&&x.careerProfile.outputCount),
 officer:number(x.careerProfile&&x.careerProfile.officerCount),directWealth:number(x.wealthProfile&&x.wealthProfile.directWealthCount),
 indirectWealth:number(x.wealthProfile&&x.wealthProfile.indirectWealthCount)},
 luck:{ganZhi:String(x.currentLuckPillar&&x.currentLuckPillar.ganZhi||"")},
 annual:annual.map(function(v){return{year:v.year,ganZhi:v.ganZhi,themes:Array.isArray(v.themes)?v.themes.slice(0,4):[],...(extended?{stemTenGod:v.stemTenGod||"",luckPillar:v.luckPillar||""}:{})}}),
  ...(extended?{luckPillars:x.luckPillars.map(function(p){return {ganZhi:p.ganZhi,startYear:p.startYear,endYear:p.endYear}})}:{}),
 relations:Array.isArray(x.natalInteractions)?x.natalInteractions.slice(0,5):[]};
}
function pickBookFacts(r,rolling=false){
 var x=r.result||{},forecastStart=rolling?new Date(Date.now()+28800000).toISOString().slice(0,7):"";
 var timing=forecastStart?{forecastStart}:{};
 if(r.mode==="bazi")return {...pickFacts(r,true,forecastStart),...timing};
 if(r.mode==="tarot")return {
  ...timing,lifePathNumber:x.lifePathNumber,lifePathDisplay:String(x.lifePathDisplay||""),
  personalityCardNumber:x.personalityCardNumber,personalityCardName:String(x.personalityCardName||""),
  soulCardNumber:x.soulCardNumber,soulCardName:String(x.soulCardName||""),attitudeNumber:x.attitudeNumber,
  personalYearCalendarYear:x.personalYearCalendarYear,personalYear:x.personalYear,
  personalYearCardName:String(x.personalYearCardName||""),
  pinnacles:Array.isArray(x.pinnacles)?x.pinnacles.slice(0,4):[],
  pinnacleTiming:Array.isArray(x.pinnacleTiming)?x.pinnacleTiming.slice(0,4):[],
  challenges:Array.isArray(x.challenges)?x.challenges.slice(0,4):[]
 };
 if(r.mode==="vedic"){
  var signs=["Aries 牡羊","Taurus 金牛","Gemini 雙子","Cancer 巨蟹","Leo 獅子","Virgo 處女","Libra 天秤","Scorpio 天蠍","Sagittarius 射手","Capricorn 摩羯","Aquarius 水瓶","Pisces 雙魚"];
  var lagna=Number(x.lagnaSignIndex),planets=Array.isArray(x.planets)?x.planets.slice(0,9):[];
  if(!Number.isInteger(lagna)||lagna<0||lagna>11)throw Error("此印度星盤缺少上升星座資料，請重新計算。");
  var houses=Array.from({length:12},function(_,i){
   var house=i+1;return {house:house,sign:signs[(lagna+i)%12],
    planets:planets.filter(function(p){return p&&p.house===house}).map(function(p){return p.name})};
  });
  function dasha(v){
   if(!v||!v.lord)return null;
   return {lord:v.lord,mahadashaLord:v.mahadashaLord,startDate:v.startDate,endDate:v.endDate,
    startAge:v.startAge,endAge:v.endAge,...(Number.isFinite(v.durationYears)?{durationYears:v.durationYears}:{})};
  }
  var end=(Number(forecastStart.slice(0,4))+1)+forecastStart.slice(4)+"-01",start=forecastStart+"-01";
  var periods=Array.isArray(x.mahadashaTimeline)?x.mahadashaTimeline.flatMap(p=>Array.isArray(p?.antardashas)?p.antardashas:[]):[];
  var forecastAntardashas=periods.filter(p=>p?.startDate<end&&p?.endDate>start).map(dasha);
  var forecastTransits=Array.isArray(x.majorTransitTimeline)?x.majorTransitTimeline.filter(p=>p?.date>=start&&p?.date<end).map(p=>({date:p.date,planet:p.planet,fromSign:p.fromSign,toSign:p.toSign,fromHouse:p.fromHouse,toHouse:p.toHouse})):[];
  return {...timing,...(rolling?{...(periods.length?{forecastAntardashas}:{}),forecastTransits}:{}),lagnaSign:String(x.lagnaSign||""),lagnaNakshatra:String(x.lagnaNakshatra||""),
   moonSign:String(x.moonSign||""),moonNakshatra:String(x.moonNakshatra||""),sunSign:String(x.sunSign||""),
   planets:planets.map(function(p){return {name:p.name,sign:p.sign,house:p.house,nakshatra:p.nakshatra,pada:p.pada,retrograde:p.retrograde}}),
   houses:houses,currentMahadasha:dasha(x.currentMahadasha),currentAntardasha:dasha(x.currentAntardasha),
   importantPeriods:Array.isArray(x.importantPeriods)?x.importantPeriods.slice(0,4).map(dasha):[],
   mahadashaTimeline:Array.isArray(x.mahadashaTimeline)?x.mahadashaTimeline.slice(0,9).map(dasha):[]};
 }
 throw Error("不支援的命盤類型");
}
function updateChartActions(){
 var r=chart&&chart.value!==""?records[Number(chart.value)]:null,isBazi=Boolean(r&&r.mode==="bazi");
 button.disabled=!isBazi||submitting;
 if(extendedButton){
  extendedButton.disabled=!r||submitting;
  if(!submitting)extendedButton.textContent="AI 製作 28 頁"+(r?modeLabels[r.mode]:"專屬")+"命書（不付款）";
 }
 if(chart)chart.disabled=submitting;
 if(node("profileChoice"))node("profileChoice").disabled=submitting;
 var paid=node("paidBookCheckout");if(paid)paid.disabled=!r||submitting;
}
function selectCharts(){
 // All supported chart history remains local; only derived, minimized facts are submitted.
 try{
  var choice=node("profileChoice"),previous=choice?.value||"";
  var current=readLocal("crew_fortune_profile_v2",{}),presets=readLocal("crew_fortune_presets_v1",[]);
  profiles=[];
  if(current?.birthDate)profiles.push({profile:current,label:"目前儲存的設定"});
  if(Array.isArray(presets))presets.forEach(function(p){if(p?.profile?.birthDate)profiles.push({profile:p.profile,label:"已儲存設定 · "+(modeLabels[p.mode]||"")})});
  if(choice){
   choice.replaceChildren();
   var all=document.createElement("option");all.value="";all.textContent="所有本機命盤";choice.appendChild(all);
   profiles.forEach(function(p,i){var option=document.createElement("option");option.value=String(i);option.textContent=p.label+" · "+profileText(p.profile);choice.appendChild(option)});
   choice.value=previous!==""&&profiles[Number(previous)]?previous:"";
  }
  var selected=choice&&choice.value!==""?profiles[Number(choice.value)]?.profile:null;
  var prior=chart.value!==""?records[Number(chart.value)]?.id:null;
  records=getRecords().filter(function(r){return !selected||profileMatches(selected,r)});
  chart.replaceChildren();
  if(records.length===0){
   var empty=document.createElement("option");empty.value="";empty.textContent="這個瀏覽器沒有已保存的命盤";
   chart.appendChild(empty);updateChartActions();
   node("chartStatus").textContent=(selected?"此出生設定沒有對應已計算命盤。":"沒有找到命盤。")+"請先在同一個 Koolo 網域計算八字、塔羅生命靈數或印度星盤，再回來重新讀取。";
   return;
  }
  var labels={bazi:"八字",tarot:"塔羅生命靈數",vedic:"印度星盤"};
  records.forEach(function(r,i){
   var option=document.createElement("option");option.value=String(i);
   var x=r.result||{},summary=r.mode==="bazi"?String(x.fourPillars||""):r.mode==="tarot"?"生命道路 "+String(x.lifePathDisplay||""):String(x.lagnaSign||"")+" · 月亮 "+String(x.moonSign||"");
   option.textContent=labels[r.mode]+" · "+profileText(r.profile,r.mode)+" · "+summary+" · "+String(r.createdAt||"").slice(0,10);
   chart.appendChild(option);
  });
  var index=records.findIndex(function(r){return r.id===prior});
  chart.value=String(index<0?0:index);updateChartActions();
  var missing=Object.keys(modeLabels).filter(function(mode){return !records.some(function(r){return r.mode===mode})});
  node("chartStatus").textContent="已找到 "+records.length+" 份本機命盤。三種命理皆可直接 AI 製作，不需付款，但會耗用 AI 額度。"+(missing.length?"尚缺："+missing.map(function(mode){return modeLabels[mode]}).join("、")+"；先到命理頁以相同出生設定計算，再重新讀取。":"");
 }catch(error){
  records=[];updateChartActions();
  node("chartStatus").textContent="讀取本機命盤失敗，請重新載入頁面或回到命理頁重新計算。";
  console.error("[fortune report lab] chart init failed",error);
 }
}
var historyTimer=null,historyLoading=false;
async function history(){
 if(historyLoading)return;
 historyLoading=true;
 try{
  var result=await api("?list=1"),container=node("history");container.replaceChildren();
  if(historyTimer!==null){clearTimeout(historyTimer);historyTimer=null;}
  if(result.items.some(x=>x.status==="generating"))historyTimer=setTimeout(function(){historyTimer=null;history()},15000);
  if(result.items.length===0){container.textContent="目前尚無測試命書";return}
  result.items.forEach(function(x){
   var btn=document.createElement("button");
   btn.type="button";
   var progress=x.progress&&Number.isInteger(x.progress.completed)?x.progress:null;
   var caption=x.status==="ready"?"預覽既有命書（免 AI）":progress?
    (x.status==="failed"?"繼續製作（耗 AI 額度）":"製作中／接續（耗 AI 額度）")+" · 已完成 "+progress.completed+"／"+progress.total+" 章":
    x.status==="generating"?"製作中":"生成未完成";
   btn.textContent=(modeLabels[x.mode]||"八字")+" · "+new Date(x.createdAt*1000).toLocaleString("zh-TW")+" · "+caption;
   btn.disabled=false;btn.addEventListener("click",function(){return openReport(x.id,x.status!=="ready")});
   container.appendChild(btn)
  })
 }catch(e){node("history").textContent="無法讀取測試紀錄："+e.message}
 finally{historyLoading=false;}
}
function text(id,value){node(id).textContent=String(value==null?"":value)}
// A deliberately fictional, hand-authored book. Preview uses no API, Gemini,
// D1 or local chart. Never treat the fixture as a real person's paid report.
var {readerStep,readerResize,showBook,showExtendedPreview,showModeSample,jumpExtendedPage}=createReader({node,text,reportEl,chooser,ELS,COLORS,say});
async function continueReport(id){
 // Each request writes one legacy chapter or up to three book28 chapters.
 // The server checkpoints each successful chapter; reopening resumes missing ones.
 var deadline=Date.now()+720000,completed=-1,total=7;
 while(Date.now()<deadline){
  var result;
  try{
   result=await api("",{method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({action:"advance",reportId:id})});
  }catch(error){
   // An edge-generated 502 can obscure a completed D1 checkpoint. Re-read
   // the same owner-scoped report ID before exposing a generic proxy error.
   try{
    var latest=await api("?report="+encodeURIComponent(id));
    if(!latest.report||!latest.report.progress)throw error;
    result=latest;
   }catch{throw error}
  }
  if(result.background){say("已加入背景製作，可以離開頁面；下次從製作紀錄查看進度。");history();return;}
  if(result.report&&result.report.status==="failed")
   throw Error(failedDescription(result.report));
  if(result.report&&result.report.status==="ready"){
   rememberPending(null);
   window.history.replaceState(null,"",pagePath+"#id="+encodeURIComponent(id));
   showBook(result.report);return;
  }
  var step=result.report&&result.report.progress;
  if(!step)throw Error("進度暫時無法確認，請從製作紀錄重新開啟，不會重複產生已完成章節。");
  completed=step.completed;total=step.total;
  say("已完成 "+completed+"／"+step.total+" 章。"+
   (step.busy?(total===25?"本批章節正在寫作中…":"上一章正在寫作中…"):
    completed<step.total?(total===25?"正在並行撰寫最多 3 章，完成即保存。":"正在撰寫「"+CHAPTER_LABELS[completed]+"」，每章完成就會保存。"):
    "正在整理完整命書…"));
  await new Promise(function(resolve){setTimeout(resolve,step.busy?2500:400)});
 }
 say("已完成 "+Math.max(0,completed)+"／"+total+" 個章節，可從製作紀錄接續，不需重新開始。");
}
async function waitForReport(id){
 // A duplicate POST must never start a second upstream generation while
 // the previous one is still running. Poll this user's saved report instead.
 var deadline=Date.now()+40000;
 while(Date.now()<deadline){
  await new Promise(function(resolve){setTimeout(resolve,3000)});
  var result=await api("?report="+encodeURIComponent(id));
  if(result.report&&result.report.status==="ready"){
   rememberPending(null);
   window.history.replaceState(null,"",pagePath+"#id="+encodeURIComponent(id));
   showBook(result.report);
   return;
  }
  if(result.report&&result.report.status==="failed"){
   rememberPending(null);
   throw Error(failedDescription(result.report));
  }
 }
 say("命書還在製作中，稍後按「產生專屬命書」可繼續查看進度，不會重複生成。");
}
async function openReport(id,allowResume=false){
 try{
  say("");
  var x=await api("?report="+encodeURIComponent(id));
  if(x.report&&x.report.status==="ready"){
   if(allowResume)rememberPending(null);
   window.history.replaceState(null,"",pagePath+"#id="+encodeURIComponent(id));
   showBook(x.report);
  }else if(!allowResume){
   say("此命書尚未完成。預覽不會呼叫 AI；如要接續，請從製作紀錄選擇繼續製作。");
  }else if(x.report&&x.report.progress){
   say("找到未完成的命書，從已保存的章節接續製作。");
   await continueReport(id);
  }else if(x.report&&x.report.status==="generating"){
   say("命書仍在製作中，正在查看進度…");
   await waitForReport(id);
  }else say("這份舊版命書未完成，請選擇原命盤重新產生。");
 }catch(e){say("開啟失敗："+e.message)}
}
async function generateBook(extended){
 if(submitting)return;
 submitting=true;
 var pending=null;
 try{
  var r=chart.value!==""?records[Number(chart.value)]:null;if(!r)throw Error("請先選擇命盤");
  if(!extended&&r.mode!=="bazi")throw Error("10 頁舊版測試僅適用八字。");
  var facts=extended?pickBookFacts(r):pickFacts(r,false),chartId=(extended?"book28:":"")+String(r.id);
  pending=getPending(chartId)||{chartId:chartId,requestId:crypto.randomUUID()};
  rememberPending(pending);
  button.disabled=true;if(extendedButton)extendedButton.disabled=true;(extended&&extendedButton?extendedButton:button).textContent="正在製作命書…";
  say("正在送出命書製作請求…");
  var x=await api("",{method:"POST",headers:{"Content-Type":"application/json"},
   body:JSON.stringify({requestId:pending.requestId,facts:facts,pipeline:extended?"book28":"chapters",...(extended&&r.mode!=="bazi"?{mode:r.mode}:{})})});
  if(x.report&&x.report.status==="ready"){
   rememberPending(null);
   window.history.replaceState(null,"",pagePath+"#id="+encodeURIComponent(x.report.id));
   showBook(x.report);
  }else if(x.background&&x.report&&x.report.status==="generating"){
   say("已加入背景製作，可以離開頁面；下次從製作紀錄查看進度。");
  }else if(x.report&&x.report.status==="generating"&&x.report.progress){
   say("已開始分章製作，完成一章就會保存一次。");
   await continueReport(x.report.id);
  }else if(x.report&&x.report.status==="generating"){
   say("這份命書已開始製作，正在查詢進度，不會重複生成。");
   await waitForReport(x.report.id);
  }else throw Error("命書回應狀態異常，請稍後再查看已有的命書。");
 }catch(e){
  if(e&&e.code==="DUPLICATE_REQUEST"&&e.reportId){
   // Backward compatibility with older deployments returning 409 for every
   // repeated request, regardless of completion state.
   try{await openReport(e.reportId,true)}catch{say("已找到上一筆命書，請稍後查看製作紀錄。")}
  }else{
   if(e&&["BAD_JSON","BAD_CONTENT_TYPE","INVALID_CHART","DAILY_LIMIT","LOGIN_REQUIRED","AI_NOT_CONFIGURED"].includes(e.code))rememberPending(null);
   var detail=e instanceof Error?e.message:"請求失敗";
   say("製作未完成："+detail+
    (detail.includes("按原紀錄可接續")?"":"。若連線中斷，下一次按鈕會先確認原請求，不會直接重複製作。"));
  }
 }finally{
  submitting=false;updateChartActions();
  button.textContent="產生 10 頁命書（舊版測試）";
  history();
 }
}
 button.addEventListener("click",function(){return generateBook(false)});
 extendedButton?.addEventListener("click",function(){return generateBook(true)});
 node("paidBookCheckout")?.addEventListener("click",function(){
  if(submitting)return;
  try{
   var r=chart.value!==""?records[Number(chart.value)]:null;
   if(!r)throw Error("請先選擇命盤");
   var facts=pickBookFacts(r,true);
   var labels={bazi:"八字",tarot:"塔羅生命靈數",vedic:"印度星盤"};
   if(!window.confirm("建立 "+labels[r.mode]+" 管理員驗收訂單（NT$10 真實付款），先確認這是要製作的命盤。是否繼續？"))return;
   var f=document.createElement("form");
   f.method="POST";f.action="/api/fortune/newebpay/product-checkout";
   [["action","create"],["mode",r.mode],["id",crypto.randomUUID()],["facts",JSON.stringify(facts)],["confirm","yes"]].forEach(function(entry){
    var input=document.createElement("input");input.type="hidden";input.name=entry[0];input.value=entry[1];f.appendChild(input);
   });
   document.body.appendChild(f);submitting=true;updateChartActions();f.submit();
  }catch(e){say(e instanceof Error?e.message:"無法建立訂單")}
 });
 // Initialize chart picker before any optional bindings / network requests.
selectCharts();
chart?.addEventListener("change",updateChartActions);
node("profileChoice")?.addEventListener("change",selectCharts);
node("refreshCharts")?.addEventListener("click",selectCharts);
node("back")?.addEventListener("click",function(){reportEl.hidden=true;chooser.hidden=false;window.history.replaceState(null,"",pagePath);window.scrollTo(0,0)});
node("print")?.addEventListener("click",function(){window.print()});
node("preview")?.addEventListener("click",function(){say("");showBook(sampleBook())});
node("previewExtended")?.addEventListener("click",function(){say("");window.history.replaceState(null,"",pagePath+"#sample=bazi");showExtendedPreview()});
node("previewTarot")?.addEventListener("click",function(){say("");window.history.replaceState(null,"",pagePath+"#sample=tarot");showModeSample("tarot")});
node("previewVedic")?.addEventListener("click",function(){say("");window.history.replaceState(null,"",pagePath+"#sample=vedic");showModeSample("vedic")});
node("previewPageJump")?.addEventListener("change",jumpExtendedPage);
node("prevPage")?.addEventListener("click",function(){readerStep(-1)});
node("nextPage")?.addEventListener("click",function(){readerStep(1)});
// Only the static fallback owns swipe listeners. The enhanced book uses
// StPageFlip's native touch/mouse drag and swipe handlers in both directions.
function bindReaderSwipe(host){
 if(!host)return;
 var swipeStart=null;
 host.addEventListener("touchstart",function(e){
  swipeStart=e.touches&&e.touches.length===1?{x:e.touches[0].clientX,y:e.touches[0].clientY}:null;
 },{passive:true});
 host.addEventListener("touchend",function(e){
  if(!swipeStart||!e.changedTouches||!e.changedTouches[0])return;
  var dx=e.changedTouches[0].clientX-swipeStart.x,dy=e.changedTouches[0].clientY-swipeStart.y;
  swipeStart=null;
  if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.35)readerStep(dx<0?1:-1);
 },{passive:true});
 host.addEventListener("touchcancel",function(){swipeStart=null},{passive:true});
}
bindReaderSwipe(node("bookPages"));
if(window.addEventListener){
 window.addEventListener("keydown",function(e){
  if(reportEl.hidden||e.altKey||e.ctrlKey||e.metaKey)return;
  if(e.target&&/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName||""))return;
  if(e.key==="ArrowRight"||e.key==="ArrowLeft"){
   e.preventDefault();readerStep(e.key==="ArrowRight"?1:-1);
  }
 });
 window.addEventListener("resize",readerResize);
}
void history();
var match=/^#id=([0-9a-f-]{36})$/i.exec(location.hash);
var sample=/^#sample=(bazi|tarot|vedic)$/.exec(location.hash);
if(match)openReport(match[1]);
else if(sample){if(sample[1]==="bazi")showExtendedPreview();else showModeSample(sample[1])}
})();
