import test from "node:test";
import assert from "node:assert/strict";
import {forecastMonthAt,forecastMonths,forecastRange,paidModePageTitle,vedicForecastMonths,normalizeTarotBookFacts} from "../server/koolo-fortune-lab-core.mjs";

test("Taipei month boundary and rolling numerology cross the year with recalculated numbers",()=>{
 assert.equal(forecastMonthAt(Date.parse("2026-12-31T15:59:59Z")),"2026-12");
 assert.equal(forecastMonthAt(Date.parse("2026-12-31T16:00:00Z")),"2027-01");
 const f=normalizeTarotBookFacts({forecastStart:"2026-12",lifePathNumber:9,lifePathDisplay:"9",personalityCardNumber:9,personalityCardName:"隱者",soulCardNumber:9,soulCardName:"隱者",attitudeNumber:4,personalYearCalendarYear:2026,personalYear:5,personalYearCardName:"教皇",pinnacles:[4,11,6,3],pinnacleTiming:["0–27歲","28–36歲","37–45歲","46歲後"],challenges:[1,1,0,2]});
 assert.ok(f);
 const months=forecastMonths(f);
 assert.equal(months.length,12);
 assert.deepEqual(months.slice(0,2).map(m=>[m.label,m.personalYear,m.personalMonth,m.personalYearCardName]),[["2026年12月",5,8,"教皇"],["2027年1月",6,7,"戀人"]]);
 assert.equal(months.at(-1).key,"2027-11");
 assert.equal(paidModePageTitle("tarot","t13",f),"2026年12月流月解析");
 assert.equal(paidModePageTitle("tarot","t13"),"1 月流月解析");
 assert.equal(forecastRange(f),"2026-12 ～ 2027-11");
 assert.deepEqual(normalizeTarotBookFacts(f),f);
});
test("Vedic quarters retain actual year-month and overlapping calculated periods",()=>{
 const f={mode:"vedic",forecastStart:"2026-12",currentAntardasha:{lord:"Mercury",startDate:"2026-01-01",endDate:"2027-01-15"},importantPeriods:[{lord:"Ketu",startDate:"2027-01-15",endDate:"2027-10-01"}],mahadashaTimeline:[{lord:"Saturn",startDate:"2020-01-01",endDate:"2027-02-01"},{lord:"Mercury",startDate:"2027-02-01",endDate:"2044-02-01"}]};
 const m=vedicForecastMonths(f,"v21");
 assert.deepEqual(m.map(x=>x.label),["2026年12月","2027年1月","2027年2月"]);
 assert.deepEqual(m[1].antardashas.map(p=>p.lord),["Mercury","Ketu"]);
 assert.deepEqual(m[2].mahadashas.map(p=>p.lord),["Mercury"]);
 assert.equal(paidModePageTitle("vedic","v21",f),"2026年12月～2027年2月重點");
 assert.equal(paidModePageTitle("vedic","v24",f),"2027年9月～2027年11月重點");
 assert.deepEqual(vedicForecastMonths(f,"v24")[2].antardashas,[]);
 const full={...f,forecastAntardashas:[{lord:"Venus",startDate:"2027-11-01",endDate:"2028-03-01"}],forecastTransits:[{planet:"Jupiter",date:"2027-01-20"}]};
 assert.deepEqual(vedicForecastMonths(full,"v24")[2].antardashas.map(p=>p.lord),["Venus"]);
 assert.deepEqual(vedicForecastMonths(full,"v21")[1].majorTransits,[{planet:"Jupiter",date:"2027-01-20"}]);
});
