import test from "node:test";
import assert from "node:assert/strict";
import {readFortuneLabDependencies} from "./fortune-lab-source-helper.mjs";
const {bookChapterOverview,chapterVisuals}=new Function(readFortuneLabDependencies()+";return {bookChapterOverview,chapterVisuals}")();
const make=()=>({className:"",textContent:"",children:[],setAttribute(k,v){this[k]=v},appendChild(e){this.children.push(e)},append(...e){this.children.push(...e)}});
const doc={createElement:make,createElementNS:make};
const rows=panel=>panel.children[1].children[1].children.map(row=>row.children.map(cell=>cell.textContent));

test("overview uses saved BaZi years, not the current calendar",()=>{
 const panel=bookChapterOverview(doc,"bazi","當前十年大運",{annual:[{year:2024,ganZhi:"甲辰",stemTenGod:"正財"},{year:2025,ganZhi:"乙巳"}]});
 assert.deepEqual(rows(panel),[["2024","甲辰","正財"],["2025","乙巳","未提供"]]);
 assert.equal(bookChapterOverview(doc,"bazi","當前十年大運",{}),null);
 const summary=chapterVisuals(doc,{mode:"bazi",index:0,title:"命盤總論",body:"甲木日主。重視節奏。",facts:{}});
 assert.equal(summary.children[0]["aria-label"],"本章重點");
 assert.equal(summary.children[0].children[1].children[1].textContent,"甲木日主。");
});

test("Tarot overview uses the saved year, personal month formula and pinnacle timing",()=>{
 const calendar=bookChapterOverview(doc,"tarot","個人流年",{personalYearCalendarYear:2025,personalYear:5});
 assert.equal(calendar.children[0].textContent,"2025 年流月一覽");
 assert.deepEqual(rows(calendar).flat(),["1月 · 6","2月 · 7","3月 · 8","4月 · 9","5月 · 1","6月 · 2","7月 · 3","8月 · 4","9月 · 5","10月 · 6","11月 · 7","12月 · 8"]);
 assert.equal(bookChapterOverview(doc,"tarot","個人流年",{personalYear:5}),null);
 assert.deepEqual(rows(bookChapterOverview(doc,"tarot","人生階段",{pinnacles:[7,4],pinnacleTiming:["0–32歲","33–41歲"]})),[["1","0–32歲","7"],["2","33–41歲","4"]]);
});

test("Vedic overview lists only saved periods and does not invent transits",()=>{
 const panel=bookChapterOverview(doc,"vedic","後續大運與轉換",{importantPeriods:[{lord:"Saturn",startDate:"2027-01-01",endDate:"2029-01-01"}]});
 assert.deepEqual(rows(panel),[["土星","2027-01-01","2029-01-01"]]);
 assert.equal(bookChapterOverview(doc,"vedic","後續大運與轉換",{}),null);
});

test("rolling Tarot marks show the actual year and months rather than life path or month index",()=>{
 const facts={lifePathNumber:9,personalYear:5,personalYearCalendarYear:2026,forecastRange:"2026-12 ～ 2027-11",forecastMonths:Array.from({length:12},(_,i)=>({year:i===0?2026:2027,month:i===0?12:i,label:i===0?"2026年12月":"2027年"+i+"月",personalYear:i===0?5:6,personalMonth:i===0?8:(6+i-1)%9+1}))};
 const annual=chapterVisuals(doc,{mode:"tarot",index:5,title:"個人流年",body:"跨年解析。",facts});
 assert.equal(annual.children[0].children[0].textContent,"5");
 assert.ok(annual.children[0].children[1].children[0].children.some(c=>c.textContent==="2026年 · 5 / 2027年 · 6"));
 const overview=bookChapterOverview(doc,"tarot","個人流年",facts);
 assert.equal(rows(overview).flat()[0],"2026年12月 · 8");
 assert.equal(rows(overview).flat()[11],"2027年11月 · 8");
 const monthly=chapterVisuals(doc,{mode:"tarot",index:13,title:"2027年1月流月解析",body:"流月數 7。",facts});
 assert.equal(monthly.children[0].children[0].textContent,"7");
 const strip=monthly.children[1];
 assert.equal(strip.children[0].textContent,"12");
 assert.equal(strip.children[1].textContent,"1");
 assert.equal(strip.children[1]["aria-current"],"step");
 assert.equal(strip["aria-label"],"流月進度：2027年1月");
});
