import type {FortuneMode} from "./types";

const TAIPEI_OFFSET=8*60*60*1000;
const number=(value:unknown)=>Number.isFinite(Number(value))?Number(value):0;
const SIGNS=["Aries 牡羊","Taurus 金牛","Gemini 雙子","Cancer 巨蟹","Leo 獅子","Virgo 處女","Libra 天秤","Scorpio 天蠍","Sagittarius 射手","Capricorn 摩羯","Aquarius 水瓶","Pisces 雙魚"];

function baziFacts(x:any,forecastStart:string){
 const year=Number(forecastStart.slice(0,4));
 const annual=(Array.isArray(x.annualTimeline)?x.annualTimeline:[])
  .filter((v:any)=>Number.isInteger(v?.year)&&v.year>=year&&v.year<year+6).slice(0,6);
 if(annual.length!==6||!Array.isArray(x.luckPillars)||!x.luckPillars.length)return null;
 const weighted:Record<string,number>={};
 for(const e of ["木","火","土","金","水"])weighted[e]=number(x.weightedFiveElements?.[e]);
 return {
  fourPillars:String(x.fourPillars||""),dayMaster:String(x.dayMaster||""),
  dayMasterElement:String(x.dayMasterElement||""),strength:String(x.dayMasterStrength||""),
  weighted,counts:{
   resource:number(x.careerProfile?.resourceCount),output:number(x.careerProfile?.outputCount),
   officer:number(x.careerProfile?.officerCount),directWealth:number(x.wealthProfile?.directWealthCount),
   indirectWealth:number(x.wealthProfile?.indirectWealthCount)
  },
  luck:{ganZhi:String(x.currentLuckPillar?.ganZhi||"")},
  annual:annual.map((v:any)=>({year:v.year,ganZhi:String(v.ganZhi||""),
   themes:Array.isArray(v.themes)?v.themes.slice(0,4):[],
   stemTenGod:String(v.stemTenGod||""),luckPillar:String(v.luckPillar||"")})),
  luckPillars:x.luckPillars.map((v:any)=>({ganZhi:String(v.ganZhi||""),startYear:v.startYear,endYear:v.endYear})),
  relations:Array.isArray(x.natalInteractions)?x.natalInteractions.slice(0,5):[]
 };
}
function tarotFacts(x:any){
 return {
  lifePathNumber:x.lifePathNumber,lifePathDisplay:String(x.lifePathDisplay||""),
  personalityCardNumber:x.personalityCardNumber,personalityCardName:String(x.personalityCardName||""),
  soulCardNumber:x.soulCardNumber,soulCardName:String(x.soulCardName||""),
  attitudeNumber:x.attitudeNumber,personalYearCalendarYear:x.personalYearCalendarYear,
  personalYear:x.personalYear,personalYearCardName:String(x.personalYearCardName||""),
  pinnacles:Array.isArray(x.pinnacles)?x.pinnacles.slice(0,4):[],
  pinnacleTiming:Array.isArray(x.pinnacleTiming)?x.pinnacleTiming.slice(0,4):[],
  challenges:Array.isArray(x.challenges)?x.challenges.slice(0,4):[]
 };
}
function vedicFacts(x:any,forecastStart:string){
 const lagna=Number(x.lagnaSignIndex),planets=Array.isArray(x.planets)?x.planets.slice(0,9):[];
 if(!Number.isInteger(lagna)||lagna<0||lagna>11)return null;
 const houses=Array.from({length:12},(_,i)=>{
  const house=i+1;
  return {house,sign:SIGNS[(lagna+i)%12],
   planets:planets.filter((p:any)=>p&&p.house===house).map((p:any)=>p.name)};
 });
 const dasha=(v:any)=>{
  if(!v||!v.lord)return null;
  return {lord:v.lord,mahadashaLord:v.mahadashaLord,startDate:v.startDate,endDate:v.endDate,
   startAge:v.startAge,endAge:v.endAge,...(Number.isFinite(v.durationYears)?{durationYears:v.durationYears}:{})};
 };
 const end=(Number(forecastStart.slice(0,4))+1)+forecastStart.slice(4)+"-01",start=forecastStart+"-01";
 const periods=Array.isArray(x.mahadashaTimeline)?x.mahadashaTimeline.flatMap((p:any)=>Array.isArray(p?.antardashas)?p.antardashas:[]):[];
 const forecastAntardashas=periods.filter((p:any)=>p?.startDate<end&&p?.endDate>start).map(dasha);
 const forecastTransits=Array.isArray(x.majorTransitTimeline)?x.majorTransitTimeline.filter((p:any)=>p?.date>=start&&p?.date<end).map((p:any)=>({date:p.date,planet:p.planet,fromSign:p.fromSign,toSign:p.toSign,fromHouse:p.fromHouse,toHouse:p.toHouse})):[];
 return {
  ...(periods.length?{forecastAntardashas}:{}),forecastTransits,
  lagnaSign:String(x.lagnaSign||""),lagnaNakshatra:String(x.lagnaNakshatra||""),
  moonSign:String(x.moonSign||""),moonNakshatra:String(x.moonNakshatra||""),
  sunSign:String(x.sunSign||""),
  planets:planets.map((p:any)=>({name:p.name,sign:p.sign,house:p.house,nakshatra:p.nakshatra,pada:p.pada,retrograde:p.retrograde})),
  houses,currentMahadasha:dasha(x.currentMahadasha),currentAntardasha:dasha(x.currentAntardasha),
  importantPeriods:Array.isArray(x.importantPeriods)?x.importantPeriods.slice(0,4).map(dasha):[],
  mahadashaTimeline:Array.isArray(x.mahadashaTimeline)?x.mahadashaTimeline.slice(0,9).map(dasha):[]
 };
}
/** Only derived chart facts are sent. Birth date/time, name and birthplace stay local. */
export function buildPaidBookFacts(mode:FortuneMode,result:any):Record<string,unknown>|null{
 if(!result||typeof result!=="object"||Array.isArray(result))return null;
 const forecastStart=new Date(Date.now()+TAIPEI_OFFSET).toISOString().slice(0,7);
 const facts=mode==="bazi"?baziFacts(result,forecastStart):mode==="tarot"?tarotFacts(result):mode==="vedic"?vedicFacts(result,forecastStart):null;
 if(facts)return {...facts,forecastStart};
 return null;
}
