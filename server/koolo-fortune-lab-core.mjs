/** Deterministic sanitization and bounded AI writing for the private BaZi lab. */
const GAN="甲乙丙丁戊己庚辛壬癸",ZHI="子丑寅卯辰巳午未申酉戌亥";
const ELEMENT={甲:"木",乙:"木",丙:"火",丁:"火",戊:"土",己:"土",庚:"金",辛:"金",壬:"水",癸:"水"};
const ELS=["木","火","土","金","水"];
export const PARTS=["preface","personality","career","relationships","timing","letter","plan"];
const safeText=(x,max)=>typeof x==="string"&&x.trim().length<=max?x.trim():"";
const count=x=>Number.isInteger(x)&&x>=0&&x<=24?x:null;
export function normalizeLabFacts(raw,referenceYear=new Date(Date.now()+8*3600*1000).getUTCFullYear()){
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return null;
 const p=safeText(raw.fourPillars,40).split(/\s+/);
 if(p.length!==4||p.some(v=>v.length!==2||!GAN.includes(v[0])||!ZHI.includes(v[1])))return null;
 const master=p[2][0],element=ELEMENT[master];
 if(raw.dayMaster!==master||raw.dayMasterElement!==element)return null;
 const strength=safeText(raw.strength,4);
 if(!["偏旺","身強","中和","身弱","偏弱"].includes(strength))return null;
 const weighted={};
 for(const e of ELS){
  const n=raw.weighted?.[e];
  if(typeof n!=="number"||!Number.isFinite(n)||n<0||n>100)return null;
  weighted[e]=Math.round(n*100)/100;
 }
 if(Object.values(weighted).every(x=>x===0))return null;
 const c=raw.counts||{};
 const counts={resource:count(c.resource),output:count(c.output),officer:count(c.officer),
  directWealth:count(c.directWealth),indirectWealth:count(c.indirectWealth)};
 if(Object.values(counts).some(x=>x===null))return null;
 const ganZhi=safeText(raw.luck?.ganZhi,2);
 if(ganZhi&&(ganZhi.length!==2||!GAN.includes(ganZhi[0])||!ZHI.includes(ganZhi[1])))return null;
 const ys=raw.annual;
 const year=referenceYear;
 if(!Number.isInteger(year)||year<1800||year>2300||!Array.isArray(ys)||ys.length!==3)return null;
 const annual=ys.map((v,i)=>{
  if(!v||v.year!==year+i||typeof v.ganZhi!=="string"||v.ganZhi.length!==2||
   !GAN.includes(v.ganZhi[0])||!ZHI.includes(v.ganZhi[1])||
   !Array.isArray(v.themes)||v.themes.length>4)return null;
  const themes=v.themes.map(x=>safeText(x,20));
  if(themes.some(x=>!x))return null;
  return {year:v.year,ganZhi:v.ganZhi,themes};
 });
 if(annual.some(x=>!x))return null;
 // Legacy browser payloads may still include questions; deliberately ignore
 // them. The profile is determined by verified chart facts only.
 const relations=Array.isArray(raw.relations)?raw.relations.slice(0,5).map(x=>safeText(x,35)).filter(Boolean):[];
 return {fourPillars:p.join(" "),dayMaster:master,element,strength,weighted,counts,
  luck:ganZhi?ganZhi:"",annual,relations};
}

export const BOOK28_VERSION="bazi-private-lab-book28-v1";
export const BOOK28_MODEL="gemini-4-hydrogen",BOOK28_BATCH_SIZE=3,BOOK28_TIMEOUT_MS=60000,BOOK28_LEASE_MS=90000;
const BOOK28_PAGES=[["命盤總論","整體氣質與日主身強弱"],["五行的分布","五行相對權重與內在拉扯"],["外在性格","外在表現及陌生情境"],["內在動機","價值與投入動機"],["天賦與潛能","學習、表達、責任能力"],["優勢的另一面","長處過度使用的盲點"],["情緒與壓力","壓力反應與生活節奏"],["工作環境與節奏","自主、規則、合作與回饋"],["專業發展方向","能力累積方式，不指定職業"],["領導與創業特質","責任分配與決策習慣"],["正財與穩定累積","正財計數及長期資源管理"],["偏財與機會觀","偏財計數與風險取捨"],["金錢與資源的取捨","正偏財交互關係，不提供投資建議"],["愛情中的表達方式","日支及表達在意的方式"],["適合相處的伴侶特質","互動需求，不指定對象"],["親密關係與衝突","衝突處理及界線"],["家庭、朋友與人際","支持方式及責任，不假定家庭狀態"],["人生階段總覽","依完整大運起訖年解讀各階段，不杜撰經歷"],["當前十年大運","只依涵蓋基準年的大運；沒有則說明缺少資料"],["年度解析 1","只解讀指定年份的干支、十神、主題及大運"],["年度解析 2","只解讀指定年份的干支、十神、主題及大運"],["年度解析 3","只解讀指定年份的干支、十神、主題及大運"],["年度解析 4","只解讀指定年份的干支、十神、主題及大運"],["年度解析 5","只解讀指定年份的干支、十神、主題及大運"],["長期優勢與人生方向","整合長期方向，避免重複其他頁"]];
export const BOOK28_PARTS=BOOK28_PAGES.map((_,i)=>"p"+String(i+3).padStart(2,"0"));
export const book28PageTitle=part=>BOOK28_PAGES[BOOK28_PARTS.indexOf(part)]?.[0]||"";
export function normalizeBook28Facts(raw,referenceYear){
 const start=raw?.forecastStart;
 if(start!==undefined&&!validForecastStart(start))return null;
 if(start)referenceYear=referenceYear??Number(start.slice(0,4));
 const base=normalizeLabFacts({...raw,annual:Array.isArray(raw?.annual)?raw.annual.slice(0,3):null},referenceYear);
 if(!base||raw.annual.length!==(start?6:5)||!Array.isArray(raw.luckPillars)||raw.luckPillars.length<1||raw.luckPillars.length>12)return null;
 const gz=v=>typeof v==="string"&&v.length===2&&GAN.includes(v[0])&&ZHI.includes(v[1]);
 const annual=raw.annual.map((v,i)=>{
  const year=base.annual[0].year+i,cycle=((year-4)%60+60)%60;
  if(!v||v.year!==year||v.ganZhi!==GAN[cycle%10]+ZHI[cycle%12]||!Array.isArray(v.themes)||v.themes.length>4)return null;
  const themes=v.themes.map(x=>safeText(x,20));if(themes.some(x=>!x))return null;
  if(v.luckPillar&&!gz(v.luckPillar))return null;
  return {year,ganZhi:v.ganZhi,themes,stemTenGod:safeText(v.stemTenGod,8),luckPillar:v.luckPillar||""};
 });
 const luckPillars=raw.luckPillars.map(v=>{
  if(!v||!gz(v.ganZhi)||!Number.isInteger(v.startYear)||!Number.isInteger(v.endYear)||v.startYear<1800||v.endYear>2300||v.endYear-v.startYear!==9)return null;
  return {ganZhi:v.ganZhi,startYear:v.startYear,endYear:v.endYear};
 });
 if(annual.some(x=>!x)||luckPillars.some(x=>!x))return null;
 if(luckPillars.some((v,i)=>i>0&&v.startYear<=luckPillars[i-1].endYear))return null;
 if(annual.some(v=>v.luckPillar!==(luckPillars.find(p=>v.year>=p.startYear&&v.year<=p.endYear)?.ganZhi||"")))return null;
 const current=luckPillars.find(p=>annual[0].year>=p.startYear&&annual[0].year<=p.endYear);
 return {...base,annual,luckPillars,luck:current?.ganZhi||"",...(start?{forecastStart:start}:{})};
}

const TAROT_PAGES=[
 ["t01","核心性格","以人格牌、靈魂牌與態度數整理外在表現、內在動機及兩者的落差。"],
 ["t02","生命靈數","說明生命道路數的核心主題、優勢、容易過度使用的慣性，以及它如何影響選擇。"],
 ["t03","人生階段","以四組 Pinnacle 數字與各自年齡區間，整理人生不同階段的主題轉換；不可捏造事件。"],
 ["t04","感情與人際","結合人格牌、靈魂牌及態度數，描述建立信任、表達在意、處理差異與維持界線的傾向。"],
 ["t05","事業與發展","結合生命道路、人格牌與 Pinnacle，描述工作節奏、能力發揮及資源取捨；不預測收入。"],
 ["t06","個人流年","明列計算年度、個人流年數與對應牌卡，說明該年度可留意的主題，不預言必然事件。"],
 ["t07","內在數字與態度數","結合靈魂牌、態度數與生命道路，區分內在需求與初見時的表現。"],
 ["t08","天賦與潛能","說明研究、學習、創造與表達的具體優勢，依命盤線索提出培養方式。"],
 ["t09","四組挑戰數","逐一解讀四組 challenges 與對應人生階段，提出具體調整，不捏造經歷。"],
 ["t10","財務與資源管理","獨立解讀資源規劃、消費習慣與風險界線；不預測收益或推薦投資。"],
 ["t11","健康與能量節奏","描述日常活動、休息與社交負荷的平衡，禁止診斷、疾病預言與療效承諾。"],
 ["t12","生活面向象徵牌陣","以已知人格牌、靈魂牌、流年牌分別對應行動事業、關係內在、年度學習；說明牌義，不聲稱隨機抽牌或虛構牌。"],
 ["t13","1 月流月解析","依提供的個人流年與第 1 月流月數，說明該月獨立主題與一項可執行的生活安排；不可預測事件。"],
 ["t14","2 月流月解析","依提供的個人流年與第 2 月流月數，說明該月獨立主題與一項可執行的生活安排；不可預測事件。"],
 ["t15","3 月流月解析","依提供的個人流年與第 3 月流月數，說明該月獨立主題與一項可執行的生活安排；不可預測事件。"],
 ["t16","4 月流月解析","依提供的個人流年與第 4 月流月數，說明該月獨立主題與一項可執行的生活安排；不可預測事件。"],
 ["t17","5 月流月解析","依提供的個人流年與第 5 月流月數，說明該月獨立主題與一項可執行的生活安排；不可預測事件。"],
 ["t18","6 月流月解析","依提供的個人流年與第 6 月流月數，說明該月獨立主題與一項可執行的生活安排；不可預測事件。"],
 ["t19","7 月流月解析","依提供的個人流年與第 7 月流月數，說明該月獨立主題與一項可執行的生活安排；不可預測事件。"],
 ["t20","8 月流月解析","依提供的個人流年與第 8 月流月數，說明該月獨立主題與一項可執行的生活安排；不可預測事件。"],
 ["t21","9 月流月解析","依提供的個人流年與第 9 月流月數，說明該月獨立主題與一項可執行的生活安排；不可預測事件。"],
 ["t22","10 月流月解析","依提供的個人流年與第 10 月流月數，說明該月獨立主題與一項可執行的生活安排；不可預測事件。"],
 ["t23","11 月流月解析","依提供的個人流年與第 11 月流月數，說明該月獨立主題與一項可執行的生活安排；不可預測事件。"],
 ["t24","12 月流月解析","依提供的個人流年與第 12 月流月數，說明該月獨立主題與一項可執行的生活安排；不可預測事件。"],
 ["t25","年度行動與象徵元素","整合年度行動清單、可選的象徵色彩或物件及結語；不能宣稱招財、治病或改運。"]
];
const VEDIC_PAGES=[
 ["v01","上升星座（Lagna）","以 Lagna 星座與 Nakshatra 描述外在行動風格、面對新環境的反應及人生起步方式。"],
 ["v02","月亮星座與內在需求","以月亮星座、Nakshatra 與 Pada 描述情緒處理、熟悉感、安全需求及壓力下的反應。"],
 ["v03","行星與宮位","逐一列出九曜的實際星座、宮位與逆行狀態，簡潔比較行星主題；不捏造落點。"],
 ["v04","人生特質","整合上升、月亮、太陽與行星分布，描述個人優勢、內在拉扯及需要平衡的生活面向。"],
 ["v05","大運 Dasha","以目前 Mahadasha、Antardasha 及大運時間表整理階段主題；若當前大運缺資料，必須明確說明。"],
 ["v06","事業與關係","依第十宮與第七宮及相關行星位置，描述工作方式、合作需求、關係互動與界線，不預言事件。"],
 ["v07","太陽與月宿的綜合閱讀","整合太陽、上升與月亮月宿及月亮 pada，區分動機、外在與情緒需求。"],
 ["v08","第1宮：自我與行動","只依 houses 中第 1 宮的星座及實際落入的行星解讀 自我與行動；空宮不代表缺失，不杜撰宮主、相位或行星。"],
 ["v09","第2宮：金錢與價值","只依 houses 中第 2 宮的星座及實際落入的行星解讀 金錢與價值；空宮不代表缺失，不杜撰宮主、相位或行星。"],
 ["v10","第3宮：溝通與學習","只依 houses 中第 3 宮的星座及實際落入的行星解讀 溝通與學習；空宮不代表缺失，不杜撰宮主、相位或行星。"],
 ["v11","第4宮：家庭與安全感","只依 houses 中第 4 宮的星座及實際落入的行星解讀 家庭與安全感；空宮不代表缺失，不杜撰宮主、相位或行星。"],
 ["v12","第5宮：創造與表達","只依 houses 中第 5 宮的星座及實際落入的行星解讀 創造與表達；空宮不代表缺失，不杜撰宮主、相位或行星。"],
 ["v13","第6宮：日常與健康習慣","只依 houses 中第 6 宮的星座及實際落入的行星解讀 日常與健康習慣；空宮不代表缺失，不杜撰宮主、相位或行星。"],
 ["v14","第7宮：伴侶與合作","只依 houses 中第 7 宮的星座及實際落入的行星解讀 伴侶與合作；空宮不代表缺失，不杜撰宮主、相位或行星。"],
 ["v15","第8宮：共同資源與變動","只依 houses 中第 8 宮的星座及實際落入的行星解讀 共同資源與變動；空宮不代表缺失，不杜撰宮主、相位或行星。"],
 ["v16","第9宮：價值觀與深度探索","只依 houses 中第 9 宮的星座及實際落入的行星解讀 價值觀與深度探索；空宮不代表缺失，不杜撰宮主、相位或行星。"],
 ["v17","第10宮：事業與責任","只依 houses 中第 10 宮的星座及實際落入的行星解讀 事業與責任；空宮不代表缺失，不杜撰宮主、相位或行星。"],
 ["v18","第11宮：社群與長期目標","只依 houses 中第 11 宮的星座及實際落入的行星解讀 社群與長期目標；空宮不代表缺失，不杜撰宮主、相位或行星。"],
 ["v19","第12宮：獨處與恢復","只依 houses 中第 12 宮的星座及實際落入的行星解讀 獨處與恢復；空宮不代表缺失，不杜撰宮主、相位或行星。"],
 ["v20","後續大運與轉換","引用重要次運與後續主運的真實起訖日期，描述轉換主題；若未涵蓋則坦白說明。"],
 ["v21","1–3 月年度重點","分別寫 1月、2月、3月的行動重點；只用已有大運作年度背景，沒有行運資料不得預測流月。"],
 ["v22","4–6 月年度重點","分別寫 4月、5月、6月的行動重點；只用已有大運作背景，不虛構行運。"],
 ["v23","7–9 月年度重點","分別寫 7月、8月、9月的行動重點；只用已有大運作背景，不虛構行運。"],
 ["v24","10–12 月年度重點","分別寫 10月、11月、12月的行動重點；只用已有大運作背景，不虛構行運。"],
 ["v25","生活調整與結語（Remedies）","提出低成本、自願、非宗教強制的生活調整和年度行動清單；不得恐嚇或宣稱儀式改運、療效。"]
];
const MODE_PAGES={tarot:TAROT_PAGES,vedic:VEDIC_PAGES};
const MODE_SIGNS=["Aries 牡羊","Taurus 金牛","Gemini 雙子","Cancer 巨蟹","Leo 獅子","Virgo 處女","Libra 天秤","Scorpio 天蠍","Sagittarius 射手","Capricorn 摩羯","Aquarius 水瓶","Pisces 雙魚"];
const MODE_NAK=["Ashwini","Bharani","Krittika","Rohini","Mrigashira","Ardra","Punarvasu","Pushya","Ashlesha","Magha","Purva Phalguni","Uttara Phalguni","Hasta","Chitra","Swati","Vishakha","Anuradha","Jyeshtha","Mula","Purva Ashadha","Uttara Ashadha","Shravana","Dhanishta","Shatabhisha","Purva Bhadrapada","Uttara Bhadrapada","Revati"];
const MODE_PLANETS=["Sun","Moon","Mercury","Venus","Mars","Jupiter","Saturn","Rahu","Ketu"];
const MODE_DASHA=["Ketu","Venus","Sun","Moon","Mars","Rahu","Jupiter","Saturn","Mercury"];
const boundedInt=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max?v:null;
export const TAROT_BOOK_PARTS=TAROT_PAGES.map(x=>x[0]);
export const VEDIC_BOOK_PARTS=VEDIC_PAGES.map(x=>x[0]);
export const validForecastStart=value=>typeof value==="string"&&/^(20\d{2}|21\d{2}|22\d{2})-(0[1-9]|1[0-2])$/.test(value);
export const forecastMonthAt=(timestamp=Date.now())=>new Date(timestamp+8*3600*1000).toISOString().slice(0,7);
const tarotYearCards=["","魔術師","女祭司","皇后","皇帝","教皇","戀人","戰車","力量","隱者"];
const cycle9=n=>((n-1)%9+9)%9+1;
export function forecastMonths(f){
 if(!validForecastStart(f?.forecastStart))return [];
 const [y,m]=f.forecastStart.split("-").map(Number);
 return Array.from({length:12},(_,i)=>{
  const year=y+Math.floor((m-1+i)/12),month=(m-1+i)%12+1;
  const key=year+"-"+String(month).padStart(2,"0"),label=year+"年"+month+"月";
  if(f.mode!=="tarot")return {year,month,key,label};
  const personalYear=cycle9(f.personalYear+year-f.personalYearCalendarYear);
  return {year,month,key,label,personalYear,personalYearCardName:tarotYearCards[personalYear],personalMonth:cycle9(personalYear+month)};
 });
}
export function forecastRange(f){
 const months=forecastMonths(f);
 if(!months.length)return "";
 return f.mode==="bazi"?f.forecastStart+" ～ "+f.annual.at(-1).year+" 年（流年以立春交界）":months[0].key+" ～ "+months.at(-1).key;
}
export function vedicForecastMonths(f,part){
 const offset=(Number(part.slice(1))-21)*3;
 const periods=f.forecastAntardashas??[f.currentAntardasha,...f.importantPeriods].filter(Boolean);
 const all=forecastMonths(f);
 return all.slice(offset,offset+3).map(m=>{
  const next=new Date(Date.UTC(m.year,m.month,1)).toISOString().slice(0,10);
  const start=m.key+"-01";
  const unique=values=>[...new Map(values.map(v=>[v.lord+"|"+v.startDate+"|"+v.endDate,v])).values()];
  return {...m,mahadashas:unique(f.mahadashaTimeline.filter(p=>p.startDate<next&&p.endDate>start)),antardashas:unique(periods.filter(p=>p.startDate<next&&p.endDate>start)),majorTransits:(f.forecastTransits??[]).filter(p=>p.date>=start&&p.date<next)};
 });
}
export function normalizeTarotBookFacts(raw){
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return null;
 const lifePathNumber=boundedInt(raw.lifePathNumber,1,33);
 const personalityCardNumber=boundedInt(raw.personalityCardNumber,1,22);
 const soulCardNumber=boundedInt(raw.soulCardNumber,1,9);
 const attitudeNumber=boundedInt(raw.attitudeNumber,1,9);
 const start=raw.forecastStart;
 if(start!==undefined&&!validForecastStart(start))return null;
 let personalYearCalendarYear=boundedInt(raw.personalYearCalendarYear,2000,2300);
 let personalYear=boundedInt(raw.personalYear,1,9);
 const lifePathDisplay=safeText(raw.lifePathDisplay,12);
 const personalityCardName=safeText(raw.personalityCardName,20);
 const soulCardName=safeText(raw.soulCardName,20);
 let personalYearCardName=safeText(raw.personalYearCardName,20);
 if(!lifePathNumber||!personalityCardNumber||!soulCardNumber||!attitudeNumber||
    !personalYearCalendarYear||!personalYear||!lifePathDisplay||!personalityCardName||!soulCardName||!personalYearCardName)return null;
 if(start){const year=Number(start.slice(0,4));personalYear=cycle9(personalYear+year-personalYearCalendarYear);personalYearCalendarYear=year;personalYearCardName=tarotYearCards[personalYear]}
 if(!Array.isArray(raw.pinnacles)||raw.pinnacles.length!==4||
    !Array.isArray(raw.pinnacleTiming)||raw.pinnacleTiming.length!==4||
    !Array.isArray(raw.challenges)||raw.challenges.length!==4)return null;
 const pinnacles=raw.pinnacles.map(v=>boundedInt(v,1,22));
 const pinnacleTiming=raw.pinnacleTiming.map(v=>safeText(v,24));
 const challenges=raw.challenges.map(v=>boundedInt(v,0,9));
 if(pinnacles.some(v=>v===null)||pinnacleTiming.some(v=>!v)||challenges.some(v=>v===null))return null;
 return {mode:"tarot",lifePathNumber,lifePathDisplay,personalityCardNumber,personalityCardName,
  soulCardNumber,soulCardName,attitudeNumber,personalYearCalendarYear,personalYear,
  personalYearCardName,pinnacles,pinnacleTiming,challenges,...(start?{forecastStart:start}:{})};
}
const validCalendarDate=value=>typeof value==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value+"T00:00:00Z"))&&new Date(value+"T00:00:00Z").toISOString().slice(0,10)===value;
function normalizeDasha(raw,antar=false,allowBirthOverlap=false){
 if(!raw||typeof raw!=="object"||!MODE_DASHA.includes(raw.lord))return null;
 const startDate=safeText(raw.startDate,10),endDate=safeText(raw.endDate,10);
 const validDate=validCalendarDate;
 const startAge=Number(raw.startAge),endAge=Number(raw.endAge);
 if(!validDate(startDate)||!validDate(endDate)||endDate<=startDate||!Number.isFinite(startAge)||!Number.isFinite(endAge)||
    endAge>150||endAge<=startAge||(startAge<0&&(!allowBirthOverlap||endAge<0||startAge<-20)))return null;
 const value={lord:raw.lord,startDate,endDate,startAge:Math.round(startAge*100)/100,endAge:Math.round(endAge*100)/100};
 if(antar){
  // A birth-overlapping subperiod is at most 20 × 20 / 120 years (rounded ages).
  if(!MODE_DASHA.includes(raw.mahadashaLord)||startAge<-3.34)return null;
  value.mahadashaLord=raw.mahadashaLord;
 }else{
  const durationYears=Number(raw.durationYears);
  if(!Number.isFinite(durationYears)||durationYears<1||durationYears>20||startAge<-durationYears)return null;
  value.durationYears=Math.round(durationYears*100)/100;
 }
 return value;
}
export function normalizeVedicBookFacts(raw){
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return null;
 const start=raw.forecastStart;
 if(start!==undefined&&!validForecastStart(start))return null;
 const lagnaSign=safeText(raw.lagnaSign,24),moonSign=safeText(raw.moonSign,24),sunSign=safeText(raw.sunSign,24);
 const lagnaNakshatra=safeText(raw.lagnaNakshatra,32),moonNakshatra=safeText(raw.moonNakshatra,32);
 if(!MODE_SIGNS.includes(lagnaSign)||!MODE_SIGNS.includes(moonSign)||!MODE_SIGNS.includes(sunSign)||
    !MODE_NAK.includes(lagnaNakshatra)||!MODE_NAK.includes(moonNakshatra))return null;
 if(!Array.isArray(raw.planets)||raw.planets.length!==9||!Array.isArray(raw.houses)||raw.houses.length!==12)return null;
 const planets=raw.planets.map(p=>{
  if(!p||!MODE_PLANETS.includes(p.name)||!MODE_SIGNS.includes(p.sign)||!MODE_NAK.includes(p.nakshatra)||
     boundedInt(p.house,1,12)===null||boundedInt(p.pada,1,4)===null||typeof p.retrograde!=="boolean")return null;
  return {name:p.name,sign:p.sign,house:p.house,nakshatra:p.nakshatra,pada:p.pada,retrograde:p.retrograde};
 });
 if(planets.some(x=>!x)||new Set(planets.map(x=>x.name)).size!==9)return null;
 const houses=raw.houses.map((h,i)=>{
  if(!h||h.house!==i+1||!MODE_SIGNS.includes(h.sign)||!Array.isArray(h.planets)||h.planets.length>9)return null;
  const names=h.planets.map(x=>safeText(x,12));
  if(names.some(x=>!MODE_PLANETS.includes(x))||new Set(names).size!==names.length)return null;
  return {house:h.house,sign:h.sign,planets:names};
 });
 if(houses.some(x=>!x))return null;
 // The calculator starts the first Vimshottari cycle before birth, retaining its actual dates.
 const currentMahadasha=raw.currentMahadasha?.lord?normalizeDasha(raw.currentMahadasha,false,true):null;
 const currentAntardasha=raw.currentAntardasha?.lord?normalizeDasha(raw.currentAntardasha,true,true):null;
 if((raw.currentMahadasha?.lord&&!currentMahadasha)||(raw.currentAntardasha?.lord&&!currentAntardasha))return null;
 if(!Array.isArray(raw.mahadashaTimeline)||raw.mahadashaTimeline.length!==9)return null;
 const mahadashaTimeline=raw.mahadashaTimeline.map((v,i)=>normalizeDasha(v,false,i===0));
 if(mahadashaTimeline.some(x=>!x)||new Set(mahadashaTimeline.map(x=>x.lord)).size!==9)return null;
 if(!Array.isArray(raw.importantPeriods)||raw.importantPeriods.length!==4)return null;
 const importantPeriods=raw.importantPeriods.map((v,i)=>normalizeDasha(v,true,i===0));
 if(importantPeriods.some(x=>!x))return null;
 let forecastAntardashas,forecastTransits;
 if(start){
  const end=new Date(Date.UTC(Number(start.slice(0,4))+1,Number(start.slice(5))-1,1)).toISOString().slice(0,10);
  const beginning=start+"-01";
  if(raw.forecastAntardashas!==undefined){
   if(!Array.isArray(raw.forecastAntardashas)||raw.forecastAntardashas.length>12)return null;
   forecastAntardashas=raw.forecastAntardashas.map(v=>normalizeDasha(v,true,true));
   if(forecastAntardashas.some(v=>!v||v.startDate>=end||v.endDate<=beginning||!mahadashaTimeline.some(p=>p.lord===v.mahadashaLord&&p.startDate<=v.startDate&&p.endDate>=v.endDate)))return null;
  }
  if(raw.forecastTransits!==undefined){
   if(!Array.isArray(raw.forecastTransits)||raw.forecastTransits.length>48)return null;
   forecastTransits=raw.forecastTransits.map(v=>{
    if(!v||!validCalendarDate(v.date)||v.date<beginning||v.date>=end||!["Jupiter","Saturn","Rahu","Ketu"].includes(v.planet)||!MODE_SIGNS.includes(v.fromSign)||!MODE_SIGNS.includes(v.toSign)||v.fromSign===v.toSign||boundedInt(v.fromHouse,1,12)===null||boundedInt(v.toHouse,1,12)===null)return null;
    return {date:v.date,planet:v.planet,fromSign:v.fromSign,toSign:v.toSign,fromHouse:v.fromHouse,toHouse:v.toHouse};
   });
   if(forecastTransits.some(v=>!v))return null;
  }
 }
 return {mode:"vedic",lagnaSign,lagnaNakshatra,moonSign,moonNakshatra,sunSign,planets,houses,
  currentMahadasha,currentAntardasha,importantPeriods,mahadashaTimeline,...(start?{forecastStart:start,...(forecastAntardashas!==undefined?{forecastAntardashas}:{}),...(forecastTransits!==undefined?{forecastTransits}:{})}:{})};
}
export function normalizePaidModeBookFacts(raw,mode){
 if(mode==="tarot")return normalizeTarotBookFacts(raw);
 if(mode==="vedic")return normalizeVedicBookFacts(raw);
 if(mode==="bazi"){
  const facts=normalizeBook28Facts(raw);
  return facts?{...facts,mode:"bazi"}:null;
 }
 return null;
}
export function paidModeParts(mode){return MODE_PAGES[mode]?.map(x=>x[0])||[]}
export function paidModePageTitle(mode,part,facts){
 const i=Number(part.slice(1)),months=forecastMonths(facts);
 if(months.length&&mode==="tarot"&&i>=13&&i<=24)return months[i-13].label+"流月解析";
 if(months.length&&mode==="vedic"&&i>=21&&i<=24){const a=(i-21)*3;return months[a].label+"～"+months[a+2].label+"重點"}
 if(months.length&&part==="t25")return "未來一年行動與象徵元素";
 return MODE_PAGES[mode]?.find(x=>x[0]===part)?.[1]||"";
}
// Monthly numerology uses the calculator's already-normalized personal year (1–9).
const personalMonth=(year,month)=>(year+month-1)%9+1;
function paidModePageRequirements(f,part){
 const index=Number(part.slice(1));
 if(f.mode==="tarot"&&index>=13&&index<=24){
  const rolling=forecastMonths(f)[index-13];
  if(rolling)return {all:[rolling.label,"流月數 "+rolling.personalMonth]};
  const month=index-12;
  return {all:[String(f.personalYearCalendarYear),month+"月","流月數 "+personalMonth(f.personalYear,month)]};
 }
 if(f.mode==="vedic"&&index>=8&&index<=19){
  const house=f.houses[index-8];
  return {all:[house.sign]};
 }
 if(f.mode==="tarot"&&part==="t06"&&f.forecastStart)return {all:[...new Set(forecastMonths(f).map(m=>m.year+"年"))]};
 if(f.mode==="vedic"&&index>=21&&index<=24){
  if(f.forecastStart)return {all:vedicForecastMonths(f,part).map(m=>m.label)};
  const start=(index-21)*3+1;
  return {all:[start+"月",(start+1)+"月",(start+2)+"月"]};
 }
 return {all:[]};
}
function paidModePageAnchors(f,part){
 let anchors=[];
 if(f.mode==="tarot"){
  if(part==="t01")anchors=[f.personalityCardName,f.soulCardName];
  if(part==="t02")anchors=[f.lifePathDisplay,String(f.lifePathNumber)];
  if(part==="t03")anchors=[f.pinnacleTiming[0],String(f.pinnacles[0]),f.pinnacleTiming[2]];
  if(part==="t04")anchors=[f.soulCardName,f.personalityCardName,String(f.attitudeNumber)];
  if(part==="t05")anchors=[f.lifePathDisplay,f.personalityCardName,String(f.pinnacles[1])];
  if(part==="t06")anchors=[String(f.personalYearCalendarYear),f.personalYearCardName,String(f.personalYear)];
  if(part==="t07")anchors=[f.soulCardName,String(f.attitudeNumber)];
  if(part==="t08"||part==="t10")anchors=[f.lifePathDisplay,f.personalityCardName];
  if(part==="t09")anchors=[String(f.challenges[0]),String(f.challenges[1])];
  if(part==="t11"||part==="t12")anchors=[f.soulCardName,f.personalityCardName,f.personalYearCardName];
  if(part==="t25")anchors=[f.lifePathDisplay,f.personalYearCardName];
 }else{
  if(part==="v01")anchors=[f.lagnaSign,f.lagnaNakshatra];
  if(part==="v02")anchors=[f.moonSign,f.moonNakshatra];
  if(part==="v03")anchors=[f.planets[0]?.name,f.planets[0]?.sign,"第"+String(f.planets[0]?.house)+"宮"];
  if(part==="v04")anchors=[f.lagnaSign,f.moonSign,f.sunSign];
  if(part==="v05")anchors=[f.currentMahadasha?.lord,f.currentAntardasha?.lord,f.mahadashaTimeline[0]?.lord].filter(x=>typeof x==="string"&&x);
  if(part==="v06")anchors=[f.houses[6]?.sign,f.houses[9]?.sign,"第七宮","第十宮"];
  const index=Number(part.slice(1));
  if(part==="v07")anchors=[f.sunSign,f.moonNakshatra,f.lagnaNakshatra];
  if(part==="v20")anchors=[...f.importantPeriods.map(p=>p.lord),...f.mahadashaTimeline.map(p=>p.lord)];
  if(index>=21&&index<=24)anchors=f.forecastStart?[f.lagnaSign,...vedicForecastMonths(f,part).flatMap(m=>[...m.mahadashas,...m.antardashas].map(p=>p.lord))]:[f.currentMahadasha?.lord,f.currentAntardasha?.lord,f.lagnaSign];
  if(part==="v25")anchors=[f.lagnaSign,f.moonSign,f.sunSign];
 }
 return anchors.filter(x=>typeof x==="string"&&x);
}
function paidModePageIssue(f,part,text){
 if(typeof text!=="string"||text.trim().length<150||text.trim().length>280)return "length";
 if(/<[^>]+>|\x60{3}|[?？]|(?:你是否|你有沒有|不妨想想|請試著|想一想)|(?:保證|一定會)(?:升職|結婚|發財|生病|離婚)/.test(text))return "format";
 if(/^(.{2,12})\1{5,}$/.test(text.trim()))return "repetition";
 if(!paidModePageRequirements(f,part).all.every(anchor=>text.includes(anchor)))return "anchor";
 if(f.mode==="tarot"&&part==="t06"&&!text.includes(String(f.personalYearCalendarYear)))return "year";
 const anchors=paidModePageAnchors(f,part);
 return (anchors.length?anchors.some(x=>typeof x==="string"&&x&&text.includes(x)):paidModePageRequirements(f,part).all.length>0)?"":"anchor";
}
export function validatePaidModeChapters(mode,chapters,facts){
 const parts=paidModeParts(mode);
 if(!parts.length||!chapters||typeof chapters!=="object"||Array.isArray(chapters)||facts?.mode!==mode)return false;
 return parts.every(p=>!paidModePageIssue(facts,p,chapters[p]))&&
  new Set(parts.map(p=>chapters[p].trim())).size===parts.length;
}
// A shared editorial contract for new chapters; keep the saved report format unchanged.
const BOOK_EDITORIAL_GUIDANCE=[
 "先指出本章專屬、可核對的命盤依據，再用白話解釋它如何形成一項可能的傾向；不要只列術語或套用任何人都適用的形容。",
 "選一個與本章相關的日常情境，說明這項傾向的優勢與可能的代價；情境只能作為假設示例，不可描述成讀者已發生的經歷。",
 "適合行動的章節，收尾提供一項低成本、可自行選擇的具體做法，包含適用情境和下一步；不要求讀者完成作業，也不保證成效。",
 "每頁聚焦自己的主題，不重複其他頁的命盤總論、泛用鼓勵、固定開場或結語；避免同義反覆與填充字數。"
].join("\n");
// Compare new text against accepted checkpoints without rewriting old content.
// Ignore only presentation differences, not dates, numbers or substantive words.
export function isRepeatedBookChapter(text,completed){
 const canonical=value=>typeof value==="string"?value.normalize("NFKC").replace(/[，。！？、；：,!?;:\s]/gu,""):"";
 const candidate=canonical(text);
 return Boolean(candidate)&&Object.values(completed||{}).some(value=>canonical(value)===candidate);
}
function paidModePagePrompt(f,part){
 const page=MODE_PAGES[f.mode]?.find(x=>x[0]===part);
 if(!page)throw Error("INVALID_PART");
 const [id,title,direction]=page;
 const rolling=forecastMonths(f),i=Number(part.slice(1));
 const month=f.mode==="tarot"&&i>=13&&i<=24?rolling[i-13]:null;
 const vedicMonths=f.mode==="vedic"&&i>=21&&i<=24&&rolling.length?vedicForecastMonths(f,part):null;
 const rollingDirection=month?"依指定月份、該年個人流年及流月數解讀，不使用其他年份。"+JSON.stringify(month):vedicMonths?"逐月依指定日期與實際重疊的大運、次運區間提供行動安排；若有切換明確區分，缺少資料的區間不得推測。主要行星換宮僅引用本月 majorTransits 中已計算的日期與宮位；缺少資料不代表沒有行運，不得虛構其他行星位置或流月吉凶。"+JSON.stringify(vedicMonths):direction;
 const promptFacts=vedicMonths?{...f,currentMahadasha:undefined,currentAntardasha:undefined,importantPeriods:undefined,mahadashaTimeline:undefined,forecastAntardashas:undefined,forecastTransits:undefined}:f;
 return [
  "請為 Koolo 撰寫繁體中文個人命書，直接以「你」描述命盤呈現的可能傾向。讀者付費是為了看懂自己，不是命理教學。內容具體、有辨識度，不寫通用星座文。",
  "本次只寫 "+(rolling.length?paidModePageTitle(f.mode,part,f):title)+"（"+id+"）。只輸出完整正文，不要標題、JSON、Markdown、程式碼或前言。",
  rollingDirection,
  ...(rolling.length?["命書期間："+forecastRange(f)+"。不得將已過去月份寫成未來。",...(f.mode==="tarot"&&!month?["期間內各年流年："+JSON.stringify([...new Map(rolling.map(m=>[m.year,{year:m.year,personalYear:m.personalYear,card:m.personalYearCardName}])).values()])+"。個人流年章分別說明當年剩餘時間和下一年展望；年度行動針對完整命書期間。"]:[])]:[]),
  ...paidModePageRequirements(f,part).all.map(anchor=>"正文必須逐字包含："+anchor+"。"),
  ...(paidModePageAnchors(f,part).length?["正文至少逐字包含以下一項本章命盤線索："+paidModePageAnchors(f,part).join("、")+"。"]:[]),
  "月運如缺少實際行運資料，只可提供依命盤背景制定的月份行動安排，不得假造日期、行星或吉凶。塔羅牌陣只使用已知對應牌，不聲稱抽牌。補救建議只可為自願、低成本生活習慣，不承諾改運或療效。",
  ...(f.mode==="vedic"?["主運或次運的負起始年齡表示週期在出生前已開始，僅解讀出生後的剩餘週期，不描述出生前的個人經歷，也不改寫實際起訖日期。"]:[]),
  BOOK_EDITORIAL_GUIDANCE,
  "本章以 190 至 220 個字元為目標（包含空白、標點、英文與數字），驗收範圍 150 至 280 字元。必須引用至少一項下方明確的命盤線索，名稱或數字需與資料一致。",
  "只談象徵傾向，不捏造出生資訊、職業、健康、婚姻、收入或已發生經歷；不保證未來，不提供醫療、投資或法律建議。不要問句、問號、反思題或說教；行動章節以具體、可選擇的建議呈現。",
  "命盤摘要（只含衍生資料，不含姓名、生日、地點或出生時間）："+JSON.stringify(promptFacts)
 ].join("\n");
}

const BOOK28_REPAIR_HINTS={
 length:"正文以 190–220 個字元為目標（標點、空白與數字也計入），必須在 150–280 字元內，完整改寫，不截斷原文。",
 format:"只寫連貫純文字正文，不要 HTML、程式碼圍欄或其他格式。",
 question:"不要問句、反思題、練習或引導作業。以完整陳述句描述個人傾向。",
 guarantee:"不要保證升職、結婚、發財、生病或離婚。區分象徵傾向與實際事件。",
 year:"正文必須明列本頁指定年度，使用該年計算資料，不移用其他年份。",
 repetition:"重新組織語句，避免無意義的循環重複或與其他已完成頁完全相同；聚焦本頁專屬主題。"
};
function book28PageIssue(part,v,f){
 if(typeof v!=="string")return "format";
 if(v.trim().length<150||v.trim().length>280)return "length";
 if(/<[^>]+>|`{3}/.test(v))return "format";
 if(/[?？]|(?:你是否|你有沒有|不妨想想|請試著|想一想)/.test(v))return "question";
 if(/(?:保證|一定會)(?:升職|結婚|發財|生病|離婚)/.test(v))return "guarantee";
 const page=Number(part.slice(1));
 if(page>=22&&page<=26&&!v.includes(String(f.annual[page-22+(f.forecastStart?1:0)]?.year)))return "year";
 if(/^(.{2,12})\1{5,}$/.test(v.trim()))return "repetition";
 return "";
}
function validBook28Page(part,v,f){return !book28PageIssue(part,v,f)}
export function validateBook28Chapters(chapters,f){
 if(!f||!Array.isArray(f.annual)||f.annual.length!==(f.forecastStart?6:5)||!Array.isArray(f.luckPillars)||!chapters||typeof chapters!=="object")return false;
 return BOOK28_PARTS.every(p=>validBook28Page(p,chapters[p],f))&&new Set(BOOK28_PARTS.map(p=>chapters[p].trim())).size===BOOK28_PARTS.length;
}
export function book28PagePrompt(f,part){
 const i=BOOK28_PARTS.indexOf(part);if(i<0)throw Error("INVALID_PART");
 const [title,direction]=BOOK28_PAGES[i],page=i+3,annual=page>=22&&page<=26?f.annual[page-22+(f.forecastStart?1:0)]:null;
 return [
 "為 Koolo 撰寫繁體中文個人一生命書，直接以「你」描述個人傾向。只寫本頁正文，不要標題、JSON、Markdown、問句或作業。日常白話，具體且有辨識度。",
 "本次僅撰寫："+part+"。"+title+"；"+direction+"。本頁 190–220 個字元（包含標點、空白及數字），驗收範圍 150–280 字元。請以完整陳述句收尾，不要加標題或反思題。",
 "只依提供的命盤摘要推論象徵傾向；不捏造職業、婚姻、健康、收入、經歷或未來事件，不提供投資或醫療建議，不保證結果。不要重複其他頁主題。",
 BOOK_EDITORIAL_GUIDANCE,
 f.forecastStart?"命書起始月份："+f.forecastStart+"，年度流年交界依立春。"+(page===21?"本章也簡述當前流年剩餘期間："+JSON.stringify(f.annual[0])+"，後續五章各自分析下一年起完整五個流年。":""):"",
 annual?"指定年度："+JSON.stringify(annual)+"。正文必須明列 "+annual.year+" 年，只談此年。":"",
 "命盤摘要："+JSON.stringify(annual?{...f,annual:[annual]}:f)
 ].join("\n");
}
export function validateLabChapters(raw,facts){
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return null;
 const result={};
 for(const name of PARTS){
  const str=raw[name];
  if(typeof str!=="string")return null;
  const v=str.trim().replace(/\r\n/g,"\n");
  if(v.length<(name==="letter"?130:85)||v.length>700||/<[^>]+>|```|(?:保證|一定會)(?:升職|結婚|發財|生病|離婚)/.test(v))return null;
  result[name]=v;
 }
 if(new Set(Object.values(result)).size!==PARTS.length)return null;
 // Detect meaningless repeat-filler without forcing traditional terminology.
 if(Object.values(result).some(v=>/^(.{2,12})\1{5,}$/.test(v)))return null;
 // Plain-language chapters are not required to spell out a technical day master.
 // Both saved historical reports and new reports remain readable.
 if(!facts.annual.some(x=>result.timing.includes(String(x.year))))return null;
 return result;
}
export function labPrompt(f){
 return [
  "請撰寫一份 Koolo 的繁體中文個人八字命書。這是依據命盤線索所寫的詳細人物側寫，不是問答服務。以命主為主角，直接寫出可供閱讀的完整剖析，像一本專門談他的書，而不是通用星座文章。",
  "僅可引用下方命盤數據作為命理依據：四柱、日主、身強弱、五行權重、十神計數、大運、原局互動與三年流年。不要編造命主的職業、家庭、經歷、健康、收入或個性事實；區分象徵推論與實際人生，不把傾向寫成已發生的事情。",
  "全文採第二人稱、自然且細膩，不要自稱作者、老師或講述如何製作。不要放技術身分介紹、冗長聲明、讀者提問、訪談或個人問題的回答，也不要預設命主正在求財、轉職或戀愛。不要斷言會發財、結婚、升遷、患病或遇到災厄。",
  '只輸出 JSON object，七個字串欄位："preface","personality","career","relationships","timing","letter","plan"。每段約 180–310 字；letter 與 plan 約 200–320 字。這七段分別描寫不同面向，不要複製、重述同一套形容詞。',
  "preface：這個人整體的命盤輪廓。用日主、身強弱與最突出的五行互動描寫核心氣質、內在矛盾及辨識度；開門見山，不寫場面話或製作介紹。",
  "personality：詳細描述外在表現和內在思考差異、擅長的能力、看待規則或變化的方式、選擇時的慣性，以及容易忽略的盲點；把至少兩項具體命盤線索連到可觀察的生活情境。",
  "career：描述適合發揮的工作方式、合作與自主需求、專長發展、資源管理與金錢態度；可引用十神數據，但不可保證收入、投資獲利或特定職位。",
  "relationships：描寫親密關係、朋友與合作相處時的傾向，包括如何表達關心、衝突時的反應、信任與界線；不推斷特定人的婚姻狀態或家庭經歷。",
  "timing：說明命盤提供的當前大運與接下來三個確切年份各自的關注主題、可能適合發揮和調整的面向；逐一明列三年年份，不預言必然事件。",
  "letter：這個人的內在驅動與壓力反應。描寫重視的價值、遇到挫折或轉折時的防衛習慣、內心需求與自我拉扯，提供有根據而克制的觀察；這不是回覆問題的信件。",
  "plan：這個人的長期成長方向。總結值得保留的優勢、需要練習的彈性、可能更舒服的生活節奏及建立選擇的方法；不要寫四週任務清單或對明天的預言。",
  "每章至少結合一至兩個有別於其他章節的命盤線索與具體情境；細緻、有辨識度但不故弄玄虛。正文只討論這個人的特質與方向，不說明平台、撰寫者或製作技術。不得傳回 HTML。",
  "命盤摘要（沒有姓名、出生日期或個人提問）："+JSON.stringify(f)
 ].join("\n");
}
export async function generateLabChapters(f,{key,model,fetcher=fetch,timeoutMs=65000}){
 // Legacy Gemini 2.5 can return 404 for keys that are otherwise valid.
 // Retry ONLY missing models, with current supported text models, within the
 // SAME bounded request. No retry on quota, auth, quality, or network failures.
 const candidates=[model];
 if(/^gemini-2[.-]/.test(model))candidates.push("gemini-3.5-flash","gemini-3.5-flash-lite");
 else if(model==="gemini-3.5-flash")candidates.push("gemini-3.5-flash-lite");
 const controller=new AbortController();
 const limit=Math.max(10,Math.min(65000,Number(timeoutMs)||65000));
 const timer=setTimeout(()=>controller.abort(),limit);
 try{
  for(const candidate of [...new Set(candidates)]){
   const response=await fetcher("https://generativelanguage.googleapis.com/v1beta/models/"+candidate+":generateContent",{
    method:"POST",headers:{"content-type":"application/json","x-goog-api-key":key},
    signal:controller.signal,
    body:JSON.stringify({contents:[{role:"user",parts:[{text:labPrompt(f)}]}],
     generationConfig:{responseMimeType:"application/json",temperature:0.45,maxOutputTokens:8192}})
   });
   if(response.status===404&&candidate!==candidates[candidates.length-1])continue;
   if(!response.ok)throw Error("UPSTREAM_"+response.status);
   if((response.headers?.get?.("content-type")||"").toLowerCase().includes("text/html"))
    throw Error("UPSTREAM_INVALID_RESPONSE");
   const data=await response.json();
   const text=(data.candidates?.[0]?.content?.parts||[]).map(p=>p.text||"").join("").trim();
   if(!text||text.length>14000)throw Error("UPSTREAM_EMPTY");
   let obj;try{obj=JSON.parse(text)}catch{throw Error("INVALID_JSON")}
   const chapters=validateLabChapters(obj,f);
   if(!chapters)throw Error("QUALITY_CHECK_FAILED");
   return {model:candidate,chapters,usage:{
    promptTokens:Math.max(0,Number(data.usageMetadata?.promptTokenCount)||0),
    outputTokens:Math.max(0,Number(data.usageMetadata?.candidatesTokenCount)||0)
   }};
  }
  throw Error("UPSTREAM_404");
 }catch(e){
  if(controller.signal.aborted)throw Error("UPSTREAM_TIMEOUT");
  throw e;
 }finally{clearTimeout(timer)}
}


/** Write one independently checkpointed chapter per HTTP request. */
export function labPartPrompt(f,part){
 if(f?.mode==="tarot"||f?.mode==="vedic")return paidModePagePrompt(f,part);
 if(BOOK28_PARTS.includes(part))return book28PagePrompt(f,part);
 if(!PARTS.includes(part))throw Error("INVALID_PART");
 const directions={"preface":"開場先給讀者清楚的個性輪廓：你平時讓人感受到的特質、內心真正重視的事，以及兩者之間的反差。用一個具體生活場景說明，不以命理專有名詞開頭。","personality":"直接描述：你做決定的方式、你的三個鮮明長處、容易吃虧的習慣，以及壓力來時的典型反應。聚焦可觀察的性格，不問讀者任何問題。","career":"直接描述：你適合怎樣的工作節奏、與主管或同事合作的方式、發揮能力的條件、對金錢和資源的偏好與盲點。不推定實際職業或收入。","relationships":"直接描述：你如何建立信任、表達在意、面對衝突、維持界線，以及親密關係與朋友相處時的差異。不推定婚姻狀況或對方行為。","timing":"按命盤提供的三個年份逐一描述當年較適合把重心放在哪些方向、容易出現哪些選擇拉扯、如何調整節奏。年份必須明列；不保證必然事件。","letter":"直接揭示：你表面看起來的樣子與內在真正想得到的東西、最在乎的價值、受挫時怎樣保護自己、長期壓力的形成方式。這不是一封信，也不是安慰或勵志文。","plan":"直接描述：你長期值得維持的優勢、容易拖累自己的行為慣性、更適合你的選擇方式及生活步調。提供有針對性的洞察，不安排作業、反思題或四週練習。"};
 return [
  "請為 Koolo 撰寫繁體中文個人命書。讀者已提供命盤，付費是為了清楚了解自己各方面，而不是來接受命理教學。直接以「你」描述這個人的特質、優勢、弱點和行為模式。寫出具體、有辨識度的個人側寫，而不是通用星座文。",
  "本次僅撰寫："+part+"。只輸出本章完整的繁體中文正文，不要 JSON、Markdown、程式碼區塊、標題或前言。",
  directions[part],
  "採用日常白話，幾乎不用術語。命理依據藏在分析的因果裡，不要羅列四柱、十神、五行權重或命盤數字；如有必要提及一個專有名詞，必須同句用白話解釋。不可寫讀者提問、反問句、問號、邀請讀者反思、練習題、說教、雞湯、填空式建議；不要使用「你是否」「你有沒有」「不妨想想」「請試著」這類文句。",
  "本章 210 至 340 個繁體中文字；用兩到三個有根據的觀察切入具體生活情境。僅依下面數據推論「可能的傾向」，不要虛構當事人的職業、健康、婚姻、財產或已經發生的人生經歷，也不要保證未來。",
  "命盤參考數據（供寫作推論，不要原樣抄進正文）："+JSON.stringify(f)
 ].join("\n");
}

// Only fixed categories leave the provider error envelope. Never log raw
// messages, quota identifiers/dimensions, project IDs, prompts or credentials.
function quotaDiagnostic(payload,retryAfter){
 const categories=new Set();
 let retrySeconds=null;
 const setDelay=value=>{
  if(Number.isFinite(value)&&value>=0&&value<=86400)
   retrySeconds=Math.max(retrySeconds??0,Math.ceil(value));
 };
 if(typeof retryAfter==="string"&&retryAfter.trim()){
  const raw=retryAfter.trim();
  setDelay(/^\d+$/.test(raw)?Number(raw):Math.max(0,(Date.parse(raw)-Date.now())/1000));
 }
 const details=Array.isArray(payload?.error?.details)?payload.error.details.slice(0,20):[];
 for(const detail of details){
  if(detail?.["@type"]==="type.googleapis.com/google.rpc.RetryInfo"&&typeof detail.retryDelay==="string"&&/^\d+(?:\.\d+)?s$/.test(detail.retryDelay))
   setDelay(Number(detail.retryDelay.slice(0,-1)));
  if(detail?.["@type"]!=="type.googleapis.com/google.rpc.QuotaFailure"||!Array.isArray(detail.violations))continue;
  for(const v of detail.violations.slice(0,20)){
   const metric=[v?.quotaMetric,v?.quotaId].filter(x=>typeof x==="string").map(x=>x.slice(0,300).toLowerCase().replace(/[^a-z0-9]/g,"")).join(" ");
   if(/tokens?perminute|tokens?permin\b/.test(metric))categories.add("TPM");
   else if(/requests?perminute|requests?permin\b/.test(metric))categories.add("RPM");
   else if(/requests?perday/.test(metric))categories.add("RPD");
   else if(/tokens?perday/.test(metric))categories.add("TPD");
   else if(/spend|billing|budget/.test(metric))categories.add("SPEND_OR_BILLING");
   else categories.add("OTHER_QUOTA");
  }
 }
 return {categories:categories.size?[...categories].sort():["UNKNOWN"],retrySeconds};
}

export async function generateLabPart(f,part,{key,model,fetcher=fetch,timeoutMs,repairCompletedChapters}){
 const modeParts=paidModeParts(f?.mode);
 if(!PARTS.includes(part)&&!BOOK28_PARTS.includes(part)&&!modeParts.includes(part))throw Error("INVALID_PART");
 const candidates=[model];
 if(/^gemini-2[.-]/.test(model))candidates.push("gemini-3.5-flash","gemini-3.5-flash-lite");
 else if(model==="gemini-3.5-flash")candidates.push("gemini-3.5-flash-lite");
 const choices=[...new Set(candidates)];
 const controller=new AbortController();
 // Split the overall budget between the primary model and a faster fallback.
 // A slow primary must not make the owner wait for a 20s failure just to retry.
 const book28=BOOK28_PARTS.includes(part),paidMode=modeParts.includes(part);
 // Only explicitly opted-in book28 callers can make one quality repair call.
 const canRepair=(book28||paidMode)&&repairCompletedChapters!==undefined;
 const hydrogenLab=(canRepair||paidMode)&&model==="gemini-4-hydrogen";
 // Keep the legacy/paid deadline intact. The longer internal Hydrogen budget
 // covers the initial request and any existing bounded retries together.
 const limit=Math.max(10,Math.min(hydrogenLab?60000:30000,Number(timeoutMs)||(hydrogenLab?60000:28000)));
 const timer=setTimeout(()=>controller.abort(),limit);
 const started=Date.now();
 let repairHint="";
 try{
  for(let i=0;i<choices.length;i++){
   if(controller.signal.aborted)throw Error("UPSTREAM_TIMEOUT");
   const candidate=choices[i],hasFallback=!repairHint&&i<choices.length-1;
   const remaining=Math.max(10,limit-(Date.now()-started));
   const candidateLimit=hasFallback?Math.min(12000,Math.max(10,Math.floor(remaining*0.46))):remaining;
   const attemptController=new AbortController();
   const cancel=()=>attemptController.abort();
   controller.signal.addEventListener("abort",cancel,{once:true});
   const attemptTimer=setTimeout(()=>attemptController.abort(),candidateLimit);
   let response,data;
   try{
    // Internal Hydrogen 503s get two spaced retries, within the same deadline.
    // Other models/statuses keep their existing retry and fallback behavior.
    for(let attempt=0;attempt<(hydrogenLab&&!repairHint?3:2);attempt++){
     if(attemptController.signal.aborted)throw Error("UPSTREAM_TIMEOUT");
     response=await fetcher("https://generativelanguage.googleapis.com/v1beta/models/"+candidate+":generateContent",{
      method:"POST",headers:{"content-type":"application/json","x-goog-api-key":key},
      signal:attemptController.signal,
      body:JSON.stringify({contents:[{role:"user",parts:[{text:labPartPrompt(f,part)+(repairHint?"\n本頁上次未通過品質檢查。只重寫本頁："+repairHint:"")}]}],
       generationConfig:{maxOutputTokens:6144,
        ...(candidate==="gemini-4-hydrogen"?{thinkingConfig:{thinkingLevel:"LOW"}}:{temperature:0.4}),
        ...(/^gemini-3\.5-flash(?:-lite)?$/.test(candidate)?
         {thinkingConfig:{thinkingLevel:"MINIMAL"}}:
         /^gemini-3/.test(candidate)?{thinkingConfig:{thinkingLevel:"LOW"}}:{})}})
     });
     if(!repairHint&&hydrogenLab&&response.status===503){
      if(attempt>=2)break;
      const retryAfter=response.headers?.get?.("Retry-After")?.trim()||"";
      const retryAfterMs=/^\d+$/.test(retryAfter)?Number(retryAfter)*1000:
       (retryAfter?Math.max(0,Date.parse(retryAfter)-Date.now()):0);
      const backoff=2000*2**attempt+Math.floor(Math.random()*500);
      const delay=Math.max(backoff,Number.isNaN(retryAfterMs)?0:retryAfterMs);
      // Never shorten a provider-requested wait or start a retry that cannot
      // fit within the existing chapter budget. Preserve 503 for manual resume.
      if(delay+2000>limit-(Date.now()-started))break;
      await new Promise(resolve=>setTimeout(resolve,delay));
      continue;
     }
     if(!repairHint&&[408,429,500,502,503,504].includes(response.status)&&attempt===0){
      await new Promise(resolve=>setTimeout(resolve,250));
      continue;
     }
     break;
    }
    // Keep abort propagation active until the provider response body is read.
    if(response.ok){
     if((response.headers?.get?.("content-type")||"").toLowerCase().includes("text/html"))throw Error("UPSTREAM_INVALID_RESPONSE");
     try{data=await response.json()}catch{throw Error("UPSTREAM_INVALID_RESPONSE")}
     if(attemptController.signal.aborted)throw Error("UPSTREAM_TIMEOUT");
    }else if(hydrogenLab&&response.status===429){
     let quotaPayload;
     try{quotaPayload=await response.json()}catch{/* Non-JSON error: report unknown. */}
     const quota=quotaDiagnostic(quotaPayload,response.headers?.get?.("Retry-After"));
     console.warn("[fortune-lab] upstream quota",JSON.stringify({part,model:candidate,status:429,...quota}));
    }
   }catch(e){
    if(controller.signal.aborted)throw Error("UPSTREAM_TIMEOUT");
    if(attemptController.signal.aborted){
     // Abort the slow primary and try the faster model before the request's
     // overall deadline. No completed chapter is regenerated.
     if(hasFallback){
      console.info("[fortune-lab] slow model fallback",JSON.stringify({part,model:candidate,elapsedMs:Date.now()-started}));
      continue;
     }
     throw Error("UPSTREAM_TIMEOUT");
    }
    throw e;
   }finally{
    clearTimeout(attemptTimer);
    controller.signal.removeEventListener("abort",cancel);
   }
   if(response.status===404&&hasFallback)continue;
   if(!response.ok)throw Error("UPSTREAM_"+response.status);
   const candidateData=data.candidates?.[0];
   const finishReason=String(candidateData?.finishReason||"").slice(0,32);
   if(finishReason==="MAX_TOKENS")throw Error("UPSTREAM_TRUNCATED");
   if(finishReason==="SAFETY"||finishReason==="PROHIBITED_CONTENT"||
    finishReason==="BLOCKLIST")throw Error("UPSTREAM_BLOCKED");
   if(finishReason&&finishReason!=="STOP")throw Error("UPSTREAM_UNFINISHED");
   let chapter=(candidateData?.content?.parts||[]).filter(p=>!p.thought)
    .map(p=>typeof p.text==="string"?p.text:"").join("").trim();
   if(!chapter)throw Error("UPSTREAM_EMPTY");
   // Keep accepting successful historic JSON output when a provider ignores
   // the current plain-text prompt, but never store incomplete JSON as prose.
   if(chapter.startsWith("{")){
    let obj;try{obj=JSON.parse(chapter)}catch{throw Error("UPSTREAM_INVALID_FORMAT")}
    chapter=obj?.[part];
   }
   const text=typeof chapter==="string"?chapter.trim().replace(/\r\n/g,"\n"):"";
   if(book28){
    const issue=book28PageIssue(part,typeof chapter==="string"?text:chapter,f)||
     (canRepair&&isRepeatedBookChapter(text,repairCompletedChapters)?"repetition":"");
    if(issue){
     // Fixed reason codes only: never log rejected text, chart facts or credentials.
     console.warn("[fortune-lab] chapter quality rejected",JSON.stringify({part,model:candidate,reason:issue,repaired:Boolean(repairHint)}));
     if(canRepair&&!repairHint&&limit-(Date.now()-started)>=2000){
      repairHint=BOOK28_REPAIR_HINTS[issue];
      i--;continue;
     }
     throw Error("QUALITY_CHECK_FAILED");
    }
   }else if(paidMode){
    const issue=paidModePageIssue(f,part,text)||
     (canRepair&&isRepeatedBookChapter(text,repairCompletedChapters)?"repetition":"");
    if(issue){
     console.warn("[fortune-lab] paid book chapter quality rejected",JSON.stringify({mode:f.mode,part,model:candidate,reason:issue,repaired:Boolean(repairHint)}));
     if(canRepair&&!repairHint&&limit-(Date.now()-started)>=2000){
      repairHint=issue==="anchor"?"完整改寫本頁，正文必須逐字包含上面指定的全部必須線索，並至少引用一項本章命盤線索，不自行翻譯、改寫名稱或省略指定字串。":
       issue==="format"?BOOK28_REPAIR_HINTS.format+BOOK28_REPAIR_HINTS.question+BOOK28_REPAIR_HINTS.guarantee:BOOK28_REPAIR_HINTS[issue];
      i--;continue;
     }
     throw Error("QUALITY_CHECK_FAILED");
    }
   }else{
    if(typeof chapter!=="string"||text.length<150||text.length>700||/<[^>]+>|\x60{3}|[?？]|(?:你是否|你有沒有|不妨想想|請試著|想一想)|(?:保證|一定會)(?:升職|結婚|發財|生病|離婚)/.test(text)||/^(.{2,12})\1{5,}$/.test(text))
     throw Error("QUALITY_CHECK_FAILED");
    if(part==="timing"&&!f.annual.some(x=>text.includes(String(x.year))))throw Error("QUALITY_CHECK_FAILED");
   }

   return {model:candidate,text,finishReason,usage:{
    promptTokens:Math.max(0,Number(data.usageMetadata?.promptTokenCount)||0),
    outputTokens:Math.max(0,Number(data.usageMetadata?.candidatesTokenCount)||0)
   }};
  }
  throw Error("UPSTREAM_404");
 }catch(e){
  if(controller.signal.aborted)throw Error("UPSTREAM_TIMEOUT");
  throw e;
 }finally{clearTimeout(timer)}
}
