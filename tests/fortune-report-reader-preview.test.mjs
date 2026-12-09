import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {reportLabHtml,bookReaderCss} from "../server/koolo-fortune-lab-html.mjs";
import {labPartPrompt,normalizeLabFacts,paidModeParts,paidModePageTitle} from "../server/koolo-fortune-lab-core.mjs";

import {readFortuneLabSource,readFortuneLabDependencies} from "./fortune-lab-source-helper.mjs";
const source=readFortuneLabSource();
const html=reportLabHtml("nonce-for-test");

test("page-turn reader has 10 print-safe pages, controls, and a no-AI preview entry",()=>{
 assert.match(html,/id="preview"[^>]*>預覽舊版八字命書（免 AI）/);
 assert.match(html,/id="previewExtended"[^>]*>預覽八字 28 頁命書（免 AI）/);
 assert.match(html,/id="previewTarot"[^>]*>預覽塔羅生命靈數命書（免 AI）/);
 assert.match(html,/id="previewVedic"[^>]*>預覽印度星盤命書（免 AI）/);
 assert.match(html,/id="readerNav"/);
 assert.match(html,/id="prevPage"/);
 assert.match(html,/id="nextPage"/);
 assert.match(html,/#report\.reader-open \.sheet\.is-active/);
 assert.match(html,/@media print\{/);
 assert.match(html,/\.sheet\.is-active\{display:flex!important;position:relative!important/);
 assert.equal((html.match(/<article class="sheet(?: dark)?"/g)||[]).length,10);
 assert.doesNotMatch(html,/留給自己的一題|建議：每週做一件/);
 assert.match(html,/v=20261206-ui/);
 assert.match(html,/touch-action:pan-y pinch-zoom/);
 assert.match(html,/overscroll-behavior-x:none/);
 assert.match(html,/overflow-x:clip/);
 assert.match(html,/#report\.reader-open \.sheet\{display:none;width:100%;max-width:100%;min-width:0/);
 assert.doesNotMatch(html,/paper-turn-left|paper-settle|rotateY\(-155deg\)/);
 assert.match(html,/id="flipBook" hidden/);
 assert.match(html,/\/assets\/vendor\/page-flip-2\.0\.7\/page-flip\.browser\.js/);
 assert.match(html,/#report\.reader-open\.flip-enhanced #bookPages\{display:none\}/);
 assert.match(source,/new window\.St\.PageFlip\(host/);
 assert.match(source,/readerFlip\.loadFromHTML\(leaves\)/);
 assert.match(source,/showCover:true,drawShadow:true/);
 assert.match(source,/flippingTime:850/);
 assert.match(source,/readerFlip\.flipNext\("bottom"\)/);
 assert.match(source,/readerFlip\.flipPrev\("bottom"\)/);
 assert.doesNotMatch(source,/readerFlip\.turnToPage\(spread.first-1\)/);
 assert.match(source,/useMouseEvents:true,swipeDistance:45/);
 assert.match(source,/disableFlipByClick:false,showPageCorners:true/);
 assert.match(source,/bindReaderSwipe\(node\("bookPages"\)\)/);
 assert.doesNotMatch(source,/bindReaderSwipe\(node\("flipBook"\)\)/);
 assert.match(source,/copy\.querySelectorAll\("\[id\]"\)/);
 assert.match(source,/prefers-reduced-motion: reduce/);
 assert.match(readFileSync("scripts/prepare-cloudflare.mjs","utf8"),/page-flip-2\.0\.7/);
 assert.equal(JSON.parse(readFileSync("package.json","utf8")).dependencies["page-flip"],"2.0.7");
 assert.doesNotMatch(html,/page-turn-in|rotateY\(-3deg\)/);
});


test("admin-only no-AI book samples cover BaZi, tarot and Vedic with complete 28-page readers",()=>{
 assert.match(html,/僅管理員可使用本驗收台/);
 assert.match(html,/KOOLO_FORTUNE_BOOKS_PUBLIC_ENABLED/);
 assert.match(html,/NT\$10 真實付款驗收/);
 assert.match(source,/function showModeSample\(mode\)/);
 assert.match(source,/showModeSample\("tarot"\)/);
 assert.match(source,/showModeSample\("vedic"\)/);
 assert.match(source,/塔羅生命靈數命書/);
 assert.match(source,/印度星盤命書/);
 assert.match(source,/人格牌 7 戰車/);
 assert.match(source,/Mahadasha/);
 assert.match(source,/示範內容 · 未呼叫 AI/);
 assert.match(source,/function buildExtendedPage\(row,i,total,facts,rows\)/);
 assert.match(source,/row\[5\]!=="noChart"/);
 assert.match(source,/列印／儲存為 PDF（免 AI 樣板）/);
 assert.match(source,/previewTarot/);
 assert.match(source,/previewVedic/);
});

test("mock preview instantly renders 10 pages without POST, Gemini, D1 writes or stored chart",async()=>{
 const listeners=new Map();
 let desktop=false,postCount=0,nonListReads=0,printed=0;
 const make=(id="")=>({id,value:"",textContent:"",className:"",disabled:false,hidden:false,
  dataset:{},children:[],listeners:{},style:{setProperty(){}},
  addEventListener(type,fn){this.listeners[type]=fn},
  appendChild(item){this.children.push(item)},
  replaceChildren(...items){this.children=items},
  append(...items){this.children.push(...items)},
  setAttribute(key,value){this[key]=value}
 });
 const els=new Map();
 const pages=Array.from({length:10},(_,i)=>make("sheet-"+i));
 pages.forEach((p,i)=>{p.className=i===0||i===9?"sheet dark":"sheet"});
 const document={
  getElementById(id){if(!els.has(id))els.set(id,make(id));return els.get(id)},
  createElement(){return make()},
  querySelectorAll(selector){assert.equal(selector,"#bookPages .sheet");return pages}
 };
 const window={
  matchMedia:()=>({matches:desktop}),
  addEventListener(name,fn){listeners.set(name,fn)},
  scrollTo(){},print(){printed++},
  history:{replaceState(){}}
 };
 const fetch=async(path,options={})=>{
  if(options.method==="POST")postCount++;
  if(!path.includes("?list=1"))nonListReads++;
  return new Response(JSON.stringify({items:[]}),{status:200,headers:{"content-type":"application/json"}});
 };
 new Function("document","localStorage","location","window","fetch","crypto","console",source)(
  document,{getItem(){return null}},
  {pathname:"/fortune/report-lab",hash:""},window,fetch,
  {randomUUID:()=>"11111111-2222-4333-8444-555555555555"},{error(){}}
 );
 els.get("preview").listeners.click();
 assert.equal(postCount,0,"preview must not call Gemini or create a D1 report");
 assert.equal(nonListReads,0,"preview must not load any private report");
 assert.equal(els.get("report").hidden,false);
 assert.match(els.get("meta").textContent,/示範預覽.*未呼叫 AI/);
 assert.match(els.get("preface").textContent,/你給人的第一印象/);
 assert.match(els.get("career").textContent,/你比較容易在/);
 assert.ok(els.get("letter").textContent.length>=150);
 assert.equal(els.get("pageCounter").textContent,"1 / 10");
 assert.equal(pages.filter(p=>p.className.includes("is-active")).length,1);
 assert.equal(pages[0].className.includes("is-active"),true);
 assert.equal(els.get("prevPage").disabled,true);
 els.get("nextPage").listeners.click();
 assert.equal(els.get("pageCounter").textContent,"2 / 10");
 assert.equal(pages[1].className.includes("is-active"),true);
 assert.equal(pages[0].className.includes("is-active"),false);
 assert.equal(els.get("prevPage").disabled,false);
 const finger=els.get("bookPages").listeners;
 finger.touchstart({touches:[{clientX:240,clientY:220}]});
 finger.touchend({changedTouches:[{clientX:120,clientY:229}]});
 assert.equal(els.get("pageCounter").textContent,"3 / 10","left swipe turns forward");
 finger.touchstart({touches:[{clientX:110,clientY:220}]});
 finger.touchend({changedTouches:[{clientX:240,clientY:222}]});
 assert.equal(els.get("pageCounter").textContent,"2 / 10","right swipe turns backward");
 finger.touchstart({touches:[{clientX:130,clientY:80}]});
 finger.touchend({changedTouches:[{clientX:170,clientY:260}]});
 assert.equal(els.get("pageCounter").textContent,"2 / 10","vertical swipe must not turn pages");
 finger.touchstart({touches:[{clientX:240,clientY:180}]});
 finger.touchcancel();
 finger.touchend({changedTouches:[{clientX:30,clientY:180}]});
 assert.equal(els.get("pageCounter").textContent,"2 / 10","canceled touch must not flip");
 assert.equal(els.get("report").dataset.direction,"prev");
 let prevented=false;
 listeners.get("keydown")({key:"ArrowRight",preventDefault(){prevented=true},target:{tagName:"BODY"}});
 assert.equal(prevented,true);
 assert.equal(els.get("pageCounter").textContent,"3 / 10");
 assert.equal(els.get("report").dataset.direction,"next");
 desktop=true;listeners.get("resize")();
 assert.equal(els.get("pageCounter").textContent,"3–4 / 10");
 assert.equal(pages.filter(p=>p.className.includes("is-active")).length,2);
 els.get("nextPage").listeners.click();
 assert.equal(els.get("pageCounter").textContent,"5–6 / 10");
 assert.equal(pages[4].className.includes("is-active"),true);
 els.get("prevPage").listeners.click();
 assert.equal(els.get("pageCounter").textContent,"3–4 / 10");
 assert.equal(pages[2].className.includes("is-active"),true);
 els.get("print").listeners.click();assert.equal(printed,1);
 assert.equal(postCount,0);
 for(const name of ["preface","personality","career","relationships","timing","letter","plan"]){
  assert.doesNotMatch(els.get(name).textContent,/[？?]/,"example "+name+" should not ask the reader questions");
 }
});


test("StPageFlip adapter delegates real page turns and preserves canonical report pages",()=>{
 const events=new Map(),calls=[];
 let index=0,orientation="portrait",state="read",instances=0;
 const make=(cls="")=>({className:cls,dataset:{},children:[],hidden:false,
  cloneNode(){return make(this.className)},removeAttribute(){},querySelectorAll(){return []},
  appendChild(child){this.children.push(child)}});
 const originals=Array.from({length:10},(_,i)=>make(i===0||i===9?"sheet dark":"sheet"));
 const nodes=new Map(),flags=new Set();
 const reportEl={hidden:false,classList:{add:x=>flags.add(x),remove:x=>flags.delete(x),contains:x=>flags.has(x)}};
 const node=id=>{if(!nodes.has(id))nodes.set(id,make());return nodes.get(id)};
 const text=(id,value)=>{node(id).textContent=value};
 class PageFlip{
  constructor(host,settings){instances++;assert.equal(settings.flippingTime,850);assert.equal(settings.showCover,true);assert.equal(settings.mobileScrollSupport,true);assert.equal(settings.useMouseEvents,true);assert.equal(settings.showPageCorners,true);assert.equal(settings.disableFlipByClick,false)}
  on(name,fn){events.set(name,fn)}
  loadFromHTML(items){calls.push(["load",items]);events.get("init")()}
  updateFromHtml(items){calls.push(["update",items]);events.get("update")()}
  update(){}
  turnToPage(page){calls.push(["jump",page]);index=orientation==="landscape"&&page>0&&page<9?1+2*Math.floor((page-1)/2):page;events.get("flip")()}
  getCurrentPageIndex(){return index}
  getOrientation(){return orientation}
  getState(){return state}
  flipNext(){calls.push(["next"]);index+=orientation==="portrait"?1:index===0?1:2;events.get("flip")()}
  flipPrev(){calls.push(["prev"]);index-=orientation==="portrait"?1:index===1?1:2;events.get("flip")()}
 }
 const window={St:{PageFlip},matchMedia:()=>({matches:false})};
 const document={createElement:()=>make()};
 const section=source.slice(source.indexOf("var readerFlip=null"),source.indexOf("function showBook(x)"));
 const adapter=new Function("window","document","reportEl","node","text","readerPages","readerTitles","readerGo","readerSpread",
  readFortuneLabDependencies()+"\nvar readerIndex=0;"+section+";return {openFlip,readerStep,syncFlip}")(window,document,reportEl,node,text,()=>originals,Array(10).fill("頁"),()=>calls.push(["fallback"]),()=>false);
 assert.equal(adapter.openFlip(),true);
 assert.equal(instances,1);
 assert.equal(calls[0][1].length,10);
 assert.equal(calls[0][1][0].dataset.density,"hard");
 assert.equal(calls[0][1][9].dataset.density,"hard");
 assert.equal(calls[0][1][1].dataset.density,undefined);
 assert.notEqual(calls[0][1][0].children[0],originals[0]);
 assert.equal(node("pageCounter").textContent,"1 / 10");
 adapter.readerStep(1);assert.equal(node("pageCounter").textContent,"2 / 10");
 state="flipping";adapter.readerStep(1);adapter.readerStep(-1);assert.equal(index,1);
 state="user_fold";adapter.readerStep(-1);assert.equal(index,1);
 state="read";adapter.readerStep(-1);assert.equal(node("pageCounter").textContent,"1 / 10");assert.equal(calls.at(-1)[0],"prev");
 orientation="landscape";adapter.readerStep(1);assert.equal(node("pageCounter").textContent,"2–3 / 10");
 adapter.readerStep(1);assert.equal(node("pageCounter").textContent,"4–5 / 10");
 adapter.readerStep(-1);assert.equal(node("pageCounter").textContent,"2–3 / 10");
 adapter.readerStep(-1);assert.equal(node("pageCounter").textContent,"1 / 10");
 const callCount=calls.length;adapter.readerStep(-1);assert.equal(calls.length,callCount);
 index=9;adapter.syncFlip();assert.equal(node("nextPage").disabled,true);
 adapter.readerStep(1);assert.equal(index,9);
 adapter.readerStep(-1);assert.equal(node("pageCounter").textContent,"8–9 / 10");
 assert.equal(adapter.openFlip(),true);assert.equal(instances,1);assert.equal(node("pageCounter").textContent,"1 / 10");
 assert.equal(calls.filter(x=>x[0]==="update").length,1);
 window.matchMedia=()=>({matches:true});flags.clear();
 assert.equal(adapter.openFlip(),false);adapter.readerStep(1);assert.equal(calls.at(-1)[0],"fallback");
});


test("real StPageFlip 2.0.7 portrait previous works via button, right swipe and slow drag",()=>{
 // Run the pinned production browser bundle, not a stub of flipPrev. The
 // synthetic DOM supplies layout geometry and events without a browser.
 const vendor=readFileSync("node_modules/page-flip/dist/js/page-flip.browser.js","utf8");
 const config=source.match(/new window\.St\.PageFlip\(host,(\{[\s\S]*?\})\);/);
 assert.ok(config,"extract actual reader settings");
 const settings=new Function("return ("+config[1]+");")();
 runVendorRegression(vendor,settings,assert);
});
function runVendorRegression(vendor,settings,assert){
 const width=372,height=width*settings.height/settings.width;
 const raf=[],timers=[],windowEvents=new Map();
 let clock=0;
 class Element{
  constructor(cls=""){this.children=[];this.dataset={};this.style={};this.parentElement=null;this.tagName="DIV";this.events=new Map();const names=new Set(cls.split(" "));this.classList={add:(...x)=>x.forEach(k=>names.add(k)),remove:(...x)=>x.forEach(k=>names.delete(k)),contains:k=>names.has(k)}}
  get offsetWidth(){return width}
  get offsetHeight(){return Math.ceil(height)}
  appendChild(el){this.children.push(el);el.parentElement=this;return el}
  insertAdjacentHTML(where,html){for(const m of html.matchAll(/class="([^"]+)"/g))this.appendChild(new Element(m[1]))}
  querySelector(sel){for(const child of this.children){if(child.classList.contains(sel.slice(1)))return child;const found=child.querySelector(sel);if(found)return found}return null}
  cloneNode(){const copy=new Element();copy.dataset={...this.dataset};return copy}
  remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(x=>x!==this)}
  addEventListener(name,fn){this.events.set(name,fn)}
  removeEventListener(name){this.events.delete(name)}
  getBoundingClientRect(){return {left:0,top:0}}
 }
 const window={navigator:{userAgent:"Chromium"},addEventListener:(n,f)=>windowEvents.set(n,f),removeEventListener:n=>windowEvents.delete(n)};
 const St=new Function("window","requestAnimationFrame","setTimeout","document","Date","exports","module","define",vendor+"\nreturn this.St;").call({},window,fn=>raf.push(fn),fn=>timers.push(fn),undefined,{now:()=>clock},undefined,undefined,undefined);
 function setup(opts){
  const host=new Element(),book=new St.PageFlip(host,opts),pages=Array.from({length:10},()=>new Element());
  pages[0].dataset.density=pages[9].dataset.density="hard";
  book.loadFromHTML(pages);while(timers.length)timers.shift()();
  return {book,block:host.querySelector(".stf__block")};
 }
 function finish(book){book.getRender().finishAnimation();assert.equal(book.getState(),"read")}
 const broken=setup({...settings,disableFlipByClick:true}).book;
 broken.turnToPage(3);broken.flipPrev("bottom");
 assert.equal(broken.getState(),"read","reproduce upstream corner guard");
 assert.equal(broken.getCurrentPageIndex(),3);
 const {book,block}=setup(settings);
 assert.equal(book.getOrientation(),"portrait");
 book.turnToPage(3);
 book.flipPrev("bottom");assert.equal(book.getState(),"flipping");finish(book);assert.equal(book.getCurrentPageIndex(),2);
 book.flipNext("bottom");assert.equal(book.getState(),"flipping");finish(book);assert.equal(book.getCurrentPageIndex(),3);
 const touch=(x,y)=>({target:block,changedTouches:[{clientX:x,clientY:y}],cancelable:true,preventDefault(){}});
 block.events.get("touchstart")(touch(15,90));clock+=100;windowEvents.get("touchend")(touch(200,94));
 assert.equal(book.getState(),"flipping","right swipe starts real reverse curl");finish(book);assert.equal(book.getCurrentPageIndex(),2);
 while(timers.length)timers.shift()();
 // Advance past native swipeTimeout: this case must be a real slow drag,
 // not another fast swipe that invokes flipPrev automatically.
 block.events.get("touchstart")(touch(12,90));clock+=300;while(timers.length)timers.shift()();
 windowEvents.get("touchmove")(touch(30,95));
 assert.equal(book.getState(),"user_fold");assert.ok(book.getFlipController().getCalculation());
 windowEvents.get("touchmove")(touch(290,95));
 clock+=300;windowEvents.get("touchend")(touch(290,95));
 finish(book);assert.equal(book.getCurrentPageIndex(),1);
 book.flipPrev("bottom");finish(book);assert.equal(book.getCurrentPageIndex(),0);
 book.flipPrev("bottom");assert.equal(book.getState(),"read");assert.equal(book.getCurrentPageIndex(),0);
}

test("new Gemini prompt asks for character analysis, fewer terms, and no questions",()=>{
 const year=new Date(Date.now()+28800000).getUTCFullYear();
 const f=normalizeLabFacts({
  fourPillars:"甲子 乙丑 丙寅 丁卯",dayMaster:"丙",dayMasterElement:"火",strength:"中和",
  weighted:{"木":4,"火":3,"土":2,"金":1,"水":2},
  counts:{resource:3,output:1,officer:2,directWealth:1,indirectWealth:2},
  luck:{ganZhi:"庚午"},
  annual:[0,1,2].map((n)=>({year:year+n,ganZhi:["丙午","丁未","戊申"][n],themes:["學習"]})),
  relations:["子午 六沖"]
 });
 assert.ok(f);
 for(const part of ["preface","personality","career","relationships","timing","letter","plan"]){
  const p=labPartPrompt(f,part);
  assert.match(p,/日常白話/);
  assert.match(p,/直接以「你」描述/);
  assert.match(p,/不要羅列四柱、十神、五行權重/);
  assert.match(p,/不可寫讀者提問、反問句、問號/);
  assert.match(p,/不虛構|不要虛構/);
  assert.ok(p.length<1450);
 }
});

test("28-page editorial preview has distinct topics, five successive years and safe legacy restoration",()=>{
 const section=source.slice(source.indexOf("var legacyBookPages=null"),source.indexOf("function showBook(x)"));
 const make=()=>({className:"",textContent:"",children:[],hidden:true,style:{setProperty(){}},setAttribute(k,v){this[k]=v},listeners:{},addEventListener(k,v){this.listeners[k]=v},appendChild(e){this.children.push(e)},append(...e){this.children.push(...e)},replaceChildren(...e){this.children=e}});
 const nodes=new Map(),node=id=>{if(!nodes.has(id))nodes.set(id,make());return nodes.get(id)};
 const old=Array.from({length:10},make);node("bookPages").replaceChildren(...old);
 const reportEl=make(),chooser=make(),window={scrollTo(){}};
 const adapter=new Function("readerTitles","readerPages","node","document","ELS","COLORS","text","reportEl","chooser","window","readerGo","openFlip","readerFlip",
 readFortuneLabDependencies()+"\nvar readerIndex=0;"+section+";return {extendedPreviewData,showExtendedPreview,showModeSample,restoreLegacyBook,personalBookRows,personalModeRows,showPersonalBook,fiveElementsChart,baziLuckChart}")(
 Array(10).fill("舊"),()=>node("bookPages").children,node,{createElement:make,createElementNS:make},["木","火","土","金","水"],Array(5).fill("#aaa"),(id,v)=>{node(id).textContent=v},reportEl,chooser,window,()=>{},()=>false,null);
 const data=adapter.extendedPreviewData();
 assert.equal(data.length,28);assert.equal(new Set(data.map(x=>x[1])).size,28);
 assert.equal(data.filter(x=>x[0]==="流年").length,5);
 const years=data.filter(x=>x[0]==="流年").map(x=>Number(x[1].slice(0,4)));
 assert.equal(years[4]-years[0],4);
 adapter.showExtendedPreview();assert.equal(node("bookPages").children.length,28);
 assert.equal(node("previewPageJump").children.length,28);assert.equal(node("previewPageJump").hidden,false);
 assert.match(node("meta").textContent,/虛構命盤/);assert.match(node("print").textContent,/精簡排版/);
 const chartAt=index=>node("bookPages").children[index].children.find(el=>el.className==="book-chart");
 const elements=chartAt(3);
 assert.equal(elements.children[0].textContent,"五行比例");
 assert.deepEqual(elements.children[2].children.map(row=>row.children[2].textContent),["32%","26%","18%","10%","14%"]);
 const luck=chartAt(19);
 assert.equal(luck.children[0].textContent,"大運時間軸");
 assert.equal(luck.children[2].children.filter(row=>row.className.includes("is-current")).length,1);
 assert.equal(luck.children[2].children.find(row=>row.className.includes("is-current")).children[0].textContent,"庚午");
 assert.equal(chartAt(0),undefined);
 assert.equal(chartAt(27),undefined);
 const contents=node("bookPages").children[1];assert.match(contents.className,/contents-sheet/);
 const list=contents.children.find(el=>el.className==="book-contents book-contents-links");
 assert.ok(list);assert.equal(list.children.length,26);
 assert.deepEqual(list.children.map(li=>li.children[0].children[0].textContent),data.slice(2).map(row=>row[1]));
 assert.ok(list.children.every(li=>typeof li.children[0].listeners.click==="function"));
 adapter.restoreLegacyBook();assert.equal(node("bookPages").children.length,10);
 assert.equal(node("bookPages").children[0],old[0]);assert.equal(node("previewPageJump").hidden,true);
 adapter.showExtendedPreview();adapter.showExtendedPreview();assert.equal(node("bookPages").children.length,28);
 adapter.restoreLegacyBook();assert.equal(node("bookPages").children[0],old[0]);
 const f={fourPillars:"甲子 乙丑 丙寅 丁卯",dayMaster:"丙",strength:"中和",weighted:{木:4,火:3,土:2,金:1,水:2},
  annual:Array.from({length:5},(_,i)=>({year:2026+i,ganZhi:"丙午",stemTenGod:"正印",luckPillar:"庚午"})),
  luckPillars:[{ganZhi:"庚午",startYear:2024,endYear:2033}]};
 const x={facts:f,chapters:Object.fromEntries(Array.from({length:25},(_,i)=>["p"+String(i+3).padStart(2,"0"),"個人專屬正文 "+i])),usage:{promptTokens:100,outputTokens:200}};
 const rows=adapter.personalBookRows(x);assert.equal(rows.length,28);assert.match(rows[0][3],/甲子/);assert.match(rows[19][4],/2024–2033/);
 assert.equal(rows[21][1],"2026 年 · 流年解析");assert.equal(rows[25][1],"2030 年 · 流年解析");
 adapter.showPersonalBook(x);assert.equal(node("bookPages").children.length,28);assert.match(node("meta").textContent,/輸入 100 \/ 輸出 200/);
 assert.doesNotMatch(node("meta").textContent,/虛構|示範/);assert.doesNotMatch(reportEl.className,/demo-report/);
 const actual=chartAt(3);
 assert.deepEqual(actual.children[2].children.map(row=>row.children[2].textContent),["33.3%","25%","16.7%","8.3%","16.7%"]);
 assert.equal(chartAt(19).children[2].children[0].children[1].textContent,"2024–2033");
 assert.equal(chartAt(19).children[2].children[0].className,"book-period is-current");
 assert.equal(adapter.fiveElementsChart({weighted:{木:0,火:0,土:0,金:0,水:0}}),null);
 assert.equal(adapter.fiveElementsChart({}),null);
 assert.equal(adapter.baziLuckChart({annual:[],luckPillars:[]}),null);
 adapter.showModeSample("tarot");assert.equal(node("bookPages").children.length,28);assert.deepEqual(node("bookPages").children.slice(2,-1).map(page=>page.children[1].textContent),paidModeParts("tarot").map(part=>paidModePageTitle("tarot",part)));
 {const bodies=node("bookPages").children.slice(2,-1).map(page=>page.children.find(el=>el.className==="cream-panel").children.map(el=>el.textContent).join(""));assert.equal(new Set(bodies).size,25);assert.ok(bodies.every(body=>body.length>=150&&body.length<=280));}assert.equal(node("previewPageJump").children.length,28);assert.match(node("meta").textContent,/28 頁/);
 assert.equal(chartAt(2).children[0].textContent,"核心數字與牌卡");
 assert.deepEqual(chartAt(2).children[2].children.map(cell=>cell.children[1].textContent),["7","7 · 戰車","2 · 女祭司","3","5 · 教皇"]);
 assert.equal(chartAt(3),undefined);
 adapter.showModeSample("vedic");assert.equal(node("bookPages").children.length,28);assert.deepEqual(node("bookPages").children.slice(2,-1).map(page=>page.children[1].textContent),paidModeParts("vedic").map(part=>paidModePageTitle("vedic",part)));
 {const bodies=node("bookPages").children.slice(2,-1).map(page=>page.children.find(el=>el.className==="cream-panel").children.map(el=>el.textContent).join(""));assert.equal(new Set(bodies).size,25);assert.ok(bodies.every(body=>body.length>=150&&body.length<=280));}assert.equal(node("previewPageJump").children.length,28);assert.match(node("meta").textContent,/28 頁/);
 assert.equal(chartAt(6).children[0].textContent,"Dasha 主運時間軸");
 assert.equal(chartAt(6).children[2].children.find(row=>row.className.includes("is-current")).children[0].textContent,"木星 Jupiter");
 assert.match(chartAt(6).children[3].textContent,/次運：土星 Saturn/);
 assert.equal(chartAt(3),undefined);
 const personalTarot={facts:{mode:"tarot",lifePathNumber:9,lifePathDisplay:"9",personalityCardNumber:9,personalityCardName:"隱者",soulCardNumber:9,soulCardName:"隱者",attitudeNumber:4,personalYear:2,personalYearCardName:"女祭司",personalYearCalendarYear:2027},chapters:Object.fromEntries(paidModeParts("tarot").map(part=>[part,"個人 AI 內容 "+part]))};
 const realRows=adapter.personalModeRows(personalTarot);
 assert.equal(realRows.length,28);assert.match(realRows[0][3],/生命道路 9/);assert.equal(realRows[2][3],"個人 AI 內容 t01");
 assert.doesNotMatch(JSON.stringify(realRows),/虛構|戰車|2026/);
 adapter.showPersonalBook(personalTarot);assert.equal(node("bookPages").children.length,28);
 assert.deepEqual(chartAt(2).children[2].children.map(cell=>cell.children[1].textContent),["9","9 · 隱者","9 · 隱者","4","2 · 女祭司"]);
 assert.doesNotMatch(reportEl.className,/demo-report/);
 adapter.restoreLegacyBook();assert.equal(node("bookPages").children[0],old[0]);
 const previous={facts:{mode:"bazi"},chapters:x.chapters,titles:rows.slice(2,-1).map(r=>r[1]),missingChartFacts:true};
 adapter.showPersonalBook(previous,true);assert.equal(node("bookPages").children.length,28);assert.match(node("meta").textContent,/未保存完整圖表/);assert.doesNotMatch(node("meta").textContent,/tokens|輸入/);assert.equal(chartAt(3),undefined);assert.equal(chartAt(19),undefined);assert.equal(node("bookPages").children[21].children[1].textContent,rows[21][1]);
 assert.deepEqual(node("bookPages").children.slice(2,-1).map(p=>p.children.find(e=>e.className==="cream-panel").children[0].textContent),Object.values(x.chapters));
 adapter.showPersonalBook({...personalTarot,facts:{mode:"tarot"},missingChartFacts:true},true);assert.equal(chartAt(2),undefined);assert.doesNotMatch(JSON.stringify(node("bookPages").children),/戰車|女祭司|undefined|AI 生成驗收/);
 adapter.restoreLegacyBook();assert.equal(node("bookPages").children[0],old[0]);
});

test("extended book prints natural A4 flow without TOC, false reader page numbers or hidden content",()=>{
 assert.match(html,/@page compact-book\{size:A4;margin:15mm 16mm 18mm/);
 assert.match(html,/\.book-chart\{[^}]*break-inside:avoid/);
 assert.match(html,/#report \.book-period-grid,#report \.book-tarot-grid\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
 assert.match(html,/#report\.reader-open\.extended-report #bookPages\{page:compact-book/);
 assert.match(html,/\.sheet\{display:block!important;width:auto!important;height:auto!important;min-height:0!important;max-width:none!important;aspect-ratio:auto!important;overflow:visible!important;[^}]*break-after:auto;page-break-after:auto;break-inside:avoid/);
 assert.match(html,/\.sheet\.contents-sheet\{display:none!important\}/);
 assert.match(html,/\.sheet footer\{display:none\}/);
 assert.match(html,/@page book-cover\{size:A4;margin:0/);
 assert.match(html,/\.sheet\.dark\{page:book-cover;display:flex!important;width:210mm!important;height:296\.8mm!important/);
 assert.match(html,/\.sheet\.dark:first-child\{[^}]*break-after:page/);
 assert.match(html,/\.sheet\.dark:last-child\{break-before:page;page-break-before:always;break-after:auto/);
 assert.doesNotMatch(html,/\.sheet\.dark:last-child[^}]*\.orbit[^}]*display:none/);
 assert.match(html,/content:counter\(page\)/);
 const purchased=readFileSync("web-spa/src/fortune/purchasedReports.css","utf8"),page=readFileSync("web-spa/src/fortune/PurchasedReportsPage.tsx","utf8");
 assert.ok(html.includes(bookReaderCss),"lab must use shared print styles");
 assert.match(page,/<style>\{bookReaderCss\}<\/style>/);
 assert.match(page,/reader\.showPersonalBook\(\{facts,chapters,titles:report\.sections\.map\(s=>s\.title\),missingChartFacts:!report\.visualFacts\},true\)/);
 assert.match(purchased,/body:has\(#report\.reader-open\.extended-report\) \*:not\(#report\):not\(#report \*\):not\(:has\(#report\)\)/);
 assert.doesNotMatch(purchased,/\.fortune-purchases-document\.is-book28/);
});

test("extended reading uses natural height and unclipped screen flow at 390px",()=>{
 assert.match(html,/@media screen\{[\s\S]*?#report\.reader-open #bookPages \.sheet\{height:auto;min-height:0;aspect-ratio:auto;overflow:visible/);
 assert.match(html,/#report\.reader-open #bookPages \.sheet>\*\{flex-shrink:0;min-width:0\}/);
 assert.match(html,/#report\.reader-open\.extended-report\[data-single-page="true"\] \.book-grid\{grid-template-columns:minmax\(0,1fr\)/);
 assert.match(source,/includes\("extended-report"\)\)return false/);
  assert.match(html,/#flipBook \.flip-leaf \.sheet\{[^}]*height:100%;[^}]*overflow:auto/);
  assert.doesNotMatch(html,/#report\.reader-open \.sheet\{height:auto;min-height:0;aspect-ratio:auto;overflow:visible/);
});
test("sample visuals derive only from existing chart positions and render tarot cards and 12 houses",()=>{
 const make=()=>({className:"",textContent:"",children:[],setAttribute(k,v){this[k]=v},appendChild(e){this.children.push(e)},append(...e){this.children.push(...e)}});
 const doc={createElement:make,createElementNS:make};
 const visual=new Function(readFortuneLabDependencies()+";return {demoBookFacts,chapterVisuals,houseWheel,tarotSpread,vedicPlanetChart,monthProgress,localizeVedic,baziNatalChart,vedicNatalChart,natalTenGod}")();
 const f=visual.demoBookFacts("tarot"),v=visual.demoBookFacts("vedic");
 const spread=visual.tarotSpread(doc,f);
 assert.equal(spread.children[1].children.length,3);
 assert.deepEqual(spread.children[1].children.map(c=>c.children[2].textContent),["7","2","5"]);
 assert.equal(visual.tarotSpread(doc,null),null);
 const chart=visual.vedicPlanetChart(doc,v);
 assert.equal(chart.children[1].class,"book-vedic-natal");
 assert.equal(chart.children[1].children.filter(el=>el["data-sign"]).length,12);
 assert.equal(chart.children[2].children[1].children.length,9);
 assert.ok(chart.children[2].children[1].children.every(row=>row.children[3].textContent==="未提供"));
 assert.equal(visual.houseWheel(doc,v.planets,12).children.filter(el=>el.fill==="#b89b61").length,1);
 assert.equal(visual.monthProgress(doc,12).children.length,12);
 assert.equal(visual.monthProgress(doc,12).children[11]["aria-current"],"step");
 assert.match(visual.localizeVedic("Rahu Gemini 第三宮"),/羅睺 雙子 第三宮/);
});

test("purchased reader initializes and navigates all three modes without a lab print element",()=>{
 // Derive the strict node set from the actual purchased React reader, not
 // a forgiving fake DOM that silently manufactures removed lab controls.
 const page=readFileSync("web-spa/src/fortune/PurchasedReportsPage.tsx","utf8");
 const purchased=page.slice(page.indexOf("function PurchasedBookReader"),page.indexOf("function PaidChapterVisuals"));
 const ids=[...purchased.matchAll(/id="([^"]+)"/g)].map(m=>m[1]);
 assert.ok(!ids.includes("print"),"PDF action belongs to the parent toolbar");
 const readerSource=readFileSync("assets/js/fortune-report-lab-reader.js","utf8").replace(/^import .*;\n/gm,"").replace(/^export /gm,"");
 const make=()=>({className:"",textContent:"",children:[],hidden:false,disabled:false,dataset:{},style:{setProperty(){}},listeners:{},
  setAttribute(k,v){this[k]=v},addEventListener(k,v){this.listeners[k]=v},appendChild(e){this.children.push(e)},append(...e){this.children.push(...e)},replaceChildren(...e){this.children=e}});
 for(const mode of ["bazi","tarot","vedic"]){
  const nodes=new Map(ids.map(id=>[id,make()]));
  const node=id=>{assert.ok(nodes.has(id),"Missing book reader control "+id);return nodes.get(id)};
  const reportEl=node("report");reportEl.className="reader-open extended-report";
  const document={createElement:make,createElementNS:make,querySelectorAll(selector){assert.equal(selector,"#bookPages .sheet");return node("bookPages").children}};
  let desktop=false;
  const scrollCalls=[];
  const window={matchMedia:()=>({matches:desktop}),scrollTo(...args){scrollCalls.push(args)}};
  const factory=new Function("document","window",readFortuneLabDependencies()+"\n"+readerSource+"\nreturn {createReader,demoBookFacts};")(document,window);
  const {createReader,demoBookFacts}=factory;
  const facts=mode==="bazi"?{mode,fourPillars:"甲子 乙丑 丙寅 丁卯",dayMaster:"丙",strength:"中和",weighted:{木:4,火:3,土:2,金:1,水:2},annual:[{year:2026,ganZhi:"丙午"}],luckPillars:[{ganZhi:"庚午",startYear:2024,endYear:2033}]}:
   {...demoBookFacts(mode),mode,...(mode==="tarot"?{lifePathDisplay:"7",attitudeNumber:3,personalYearCalendarYear:2026}:{lagnaSign:"Aries",moonSign:"Libra",sunSign:"Taurus",mahadashaTimeline:[{lord:"Jupiter",startDate:"2020-01-01",endDate:"2036-01-01"}],currentMahadasha:{lord:"Jupiter"}})};
  const prefix=mode==="bazi"?"p":mode==="tarot"?"t":"v",offset=mode==="bazi"?3:1;
  const chapters=Object.fromEntries(Array.from({length:25},(_,i)=>[prefix+String(i+offset).padStart(2,"0"),"個人專屬正文 "+i]));
  const reader=createReader({node,text:(id,value)=>{node(id).textContent=value},reportEl,chooser:make(),ELS:["木","火","土","金","水"],COLORS:Array(5).fill("#aaa"),say:()=>{}});
  for(const missingChartFacts of [false,true]){
   desktop=false;scrollCalls.length=0;
   reader.showPersonalBook({facts:missingChartFacts?{mode}:facts,chapters,missingChartFacts},true);
   assert.deepEqual(scrollCalls,[[0,0]],"initial opening still positions the reader");
   scrollCalls.length=0;
   assert.equal(node("bookPages").children.length,28,mode);
   assert.equal(node("previewPageJump").children.length,28);
   assert.equal(node("pageCounter").textContent,"1 / 28");
   assert.equal(node("prevPage").disabled,true);assert.equal(node("nextPage").disabled,false);
   assert.equal(node("meta").textContent,missingChartFacts?"這份舊命書未保存完整圖表資料，正文仍可閱讀。":"");
   const sheets=node("bookPages").children;
   const turning=()=>sheets.flatMap((sheet,i)=>/page-turn-(next|prev)/.test(sheet.className)?[[i,sheet.className.match(/page-turn-(next|prev)/)[1]]]:[]);
   assert.deepEqual(turning(),[],"initial render has no turn animation");
   reader.readerStep(1);assert.equal(node("pageCounter").textContent,"2 / 28");
   assert.deepEqual(turning(),[[1,"next"]]);
   reader.readerStep(1);assert.deepEqual(turning(),[[2,"next"]],"rapid turns only animate incoming sheets");
   reader.readerStep(-1);assert.deepEqual(turning(),[[1,"prev"]]);
   node("previewPageJump").value="27";reader.jumpExtendedPage();assert.equal(node("pageCounter").textContent,"28 / 28");
   assert.equal(node("nextPage").disabled,true);assert.equal(node("prevPage").disabled,false);
   assert.deepEqual(turning(),[],"direct jumps do not animate");
   reader.readerStep(-1);assert.equal(node("pageCounter").textContent,"27 / 28");
   const toc=node("bookPages").children[1].children.find(el=>el.className==="book-contents book-contents-links");
   toc.children[0].children[0].listeners.click();
   assert.equal(node("pageCounter").textContent,"3 / 28");
   desktop=true;reader.readerResize();
   assert.equal(node("pageCounter").textContent,"2–3 / 28");
   assert.deepEqual(turning(),[],"resize does not animate");
   reader.readerStep(1);assert.equal(node("pageCounter").textContent,"4–5 / 28");
   assert.deepEqual(turning(),[[3,"next"],[4,"next"]]);
   reader.readerStep(-1);assert.equal(node("pageCounter").textContent,"2–3 / 28");
   assert.deepEqual(turning(),[[1,"prev"],[2,"prev"]]);
   assert.deepEqual(scrollCalls,[],"page turns, TOC and chapter jumps must not scroll the document");
  }
 }
});


test("traditional natal charts are grounded in the same four pillars and fixed D1 sign positions",()=>{
 const make=()=>({children:[],textContent:"",setAttribute(k,v){this[k]=v},appendChild(e){this.children.push(e)},append(...e){this.children.push(...e)}});
 const doc={createElement:make,createElementNS:make};
 const visual=new Function(readFortuneLabDependencies()+";return {traditionalNatalChart,natalTenGod,chapterVisuals}")();
 const w={};
 new Function("window",readFileSync("features/fortune/bazi/calculator.js","utf8"))(w);
 const stems=[..."甲乙丙丁戊己庚辛壬癸"];
 for(const day of stems)for(const other of stems)assert.equal(visual.natalTenGod(day,other),w.CrewFortuneBaZi.tenGod(day,other),day+other);
 const bazi={fourPillars:"甲子 乙丑 丙寅 丁卯",dayMaster:"丙"};
 const chart=visual.traditionalNatalChart(doc,"bazi",bazi);
 assert.equal(chart.class,"book-bazi-natal");
 assert.deepEqual(chart.children.filter(e=>e.y==="84").map(e=>e.textContent),["甲","乙","丙","丁"]);
 assert.deepEqual(chart.children.filter(e=>e.y==="125").map(e=>e.textContent),["子","丑","寅","卯"]);
 // The row label shares the text baseline with the four actual pillar cells.
 const hiddenRow=chart.children.filter(e=>e.y==="158");
 assert.deepEqual(hiddenRow.map(e=>[e.x,e.textContent]),[["32","藏干"],["101","癸"],["175","己 癸 辛"],["249","甲 丙 戊"],["323","乙"]]);
 assert.ok(chart.children.some(e=>e.textContent==="日主"));
 const rowValues=y=>chart.children.filter(e=>e.y===String(y)&&Number(e.x)>64).map(e=>e.textContent);
 assert.deepEqual(rowValues(238),["胎","養","長生","沐浴"]);
 assert.deepEqual(rowValues(264),["沐浴","衰","長生","病"]);
 assert.deepEqual(rowValues(290),["海中金","海中金","爐中火","爐中火"]);
 assert.deepEqual(rowValues(316),["戌亥","戌亥","戌亥","戌亥"]);
 assert.deepEqual(chart.children.filter(e=>e.y==="84").map(e=>e.fill),["#38734a","#38734a","#b63b31","#b63b31"]);
 assert.deepEqual(chart.children.filter(e=>e.y==="125").map(e=>e.fill),["#315c98","#895a35","#38734a","#38734a"]);
 assert.equal(chart.viewBox,"0 0 360 325");
 const enChart=visual.traditionalNatalChart(doc,"bazi",bazi,"en");
 assert.ok(enChart.children.some(e=>e.textContent==="Life stage"));
 assert.equal(visual.traditionalNatalChart(doc,"bazi",{fourPillars:"甲丑 乙丑 丙寅 丁卯"}),null);
 for(let n=0;n<60;n++){
  const pillar=stems[n%10]+"子丑寅卯辰巳午未申酉戌亥"[n%12];
  const single=visual.traditionalNatalChart(doc,"bazi",{fourPillars:Array(4).fill(pillar).join(" ")});
  assert.ok(single,pillar);
  assert.equal(single.children.filter(e=>e.y==="290"&&Number(e.x)>64).length,4);
  assert.equal(single.children.filter(e=>e.y==="316"&&Number(e.x)>64).length,4);
 }
 assert.equal(visual.traditionalNatalChart(doc,"bazi",{...bazi,dayMaster:"甲"}),null);
 assert.equal(visual.traditionalNatalChart(doc,"bazi",{}),null);
 assert.ok(visual.chapterVisuals(doc,{mode:"bazi",index:0,title:"命盤總論",body:"正文",facts:bazi}).children.some(e=>e.class==="book-bazi-natal"));
 const signs=["Aries","Taurus","Gemini","Cancer","Leo","Virgo","Libra","Scorpio","Sagittarius","Capricorn","Aquarius","Pisces"];
 const placements=["Sun","Moon","Mercury","Venus","Mars","Jupiter","Saturn","Rahu","Ketu"];
 for(let lagna=0;lagna<12;lagna++){
  const houses=Array.from({length:12},(_,i)=>({house:i+1,sign:signs[(lagna+i)%12]}));
  const planets=placements.map((name,i)=>({name,house:i+1,sign:houses[i].sign,retrograde:i===2}));
  const facts={houses,planets,lagnaSign:signs[lagna]};
  const d1=visual.traditionalNatalChart(doc,"vedic",facts,"en");
  const cells=d1.children.filter(e=>e["data-sign"]);
  assert.equal(cells.length,12);
  assert.deepEqual(cells.map(c=>[c.x,c.y]),[["90","0"],["180","0"],["270","0"],["270","90"],["270","180"],["270","270"],["180","270"],["90","270"],["0","270"],["0","180"],["0","90"],["0","0"]]);
  assert.equal(cells.find(c=>c["data-house"]==="1")["data-sign"],signs[lagna]);
  assert.equal(d1.children.filter(e=>e.textContent==="Asc (Lagna)").length,1);
  const sun=d1.children.find(e=>e.textContent==="Su");
  const asc=cells.find(c=>c["data-house"]==="1");
  assert.equal(Number(sun.x),Number(asc.x)+45);
  assert.equal(Number(sun.y),Number(asc.y)+44);
  assert.ok(d1.children.some(e=>e.textContent==="Me℞"));
  assert.equal(visual.traditionalNatalChart(doc,"vedic",{...facts,planets:[{...planets[0],sign:"invalid"},...planets.slice(1)]}),null);
 }
 assert.equal(visual.traditionalNatalChart(doc,"vedic",{}),null);
 assert.equal(visual.traditionalNatalChart(doc,"tarot",bazi),null);
 const freeBaZi=readFileSync("web-spa/src/fortune/FortuneBaZiFreeSummary.tsx","utf8");
 const freeVedic=readFileSync("web-spa/src/fortune/ReadingOverview.tsx","utf8");
 assert.match(freeBaZi,/<TraditionalNatalChart mode="bazi" facts=\{result\}/);
 assert.match(freeVedic,/mode==="vedic"&&<TraditionalNatalChart mode="vedic" facts=\{result\}/);
});

test("saved book preview is read-only even if a previously ready record becomes unfinished",async()=>{
 const start=source.indexOf("async function openReport(id,");
 const end=source.indexOf("async function generateBook",start);
 let status="ready",reads=0,resumes=0,waits=0,shown=0,cleared=0,message="";
 const openReport=new Function("api","say","rememberPending","window","pagePath","showBook","continueReport","waitForReport",
  source.slice(start,end)+";return openReport;")(
  async query=>{assert.equal(query,"?report=example");reads++;return {report:{status,progress:{completed:1,total:25}}}},
  value=>{message=value},()=>{cleared++},{history:{replaceState(){}}},"/fortune/report-lab",
  ()=>{shown++},async()=>{resumes++},async()=>{waits++});
 await openReport("example");
 assert.equal(shown,1);
 assert.equal(cleared,0);
 status="failed";
 await openReport("example",false);
 assert.match(message,/預覽不會呼叫 AI/);
 assert.equal(resumes,0);
 assert.equal(waits,0);
 await openReport("example",true);
 assert.equal(resumes,1);
 assert.equal(reads,3);
 assert.ok(html.indexOf('id="previewExtended"')<html.indexOf('id="generateExtended"'));
 assert.ok(html.indexOf('id="history"')<html.indexOf('id="generateExtended"'));
});
