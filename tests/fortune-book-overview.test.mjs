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
