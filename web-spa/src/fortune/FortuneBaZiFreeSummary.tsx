import {fortuneUxText} from "./fortuneJourneyI18n";
import "./fortuneBaZiFree.css";
import {FortuneGlossary} from "./FortuneGlossary";
import {useTranslation} from "react-i18next";
import {buildBaziWebsiteReading} from "./baziWebsiteReading";
import {BaziReadingTopicContent} from "./BaziReadingTopicContent";
import {TraditionalNatalChart} from "./TraditionalNatalChart";
import {YearEvidence} from "./result/Common";
import {formatFortuneValue} from "./displayNumber";

const ELEMENTS=["木","火","土","金","水"] as const;
const MEANING:Record<string,[string,string]>={
 木:["成長、探索與規劃","Growth, exploration and planning"],
 火:["表達、熱情與連結","Expression, enthusiasm and connection"],
 土:["穩定、承接與整合","Stability, support and integration"],
 金:["原則、判斷與整理","Principles, decisions and structure"],
 水:["觀察、彈性與思考","Observation, flexibility and reflection"]
};
const num=(v:unknown)=>typeof v==="number"&&Number.isFinite(v)?Math.max(0,v):0;
export function FortuneBaZiFreeSummary({result,identityEntry,identityDetails,estimatedNotice}:{result:any;identityEntry?:React.ReactNode;identityDetails?:React.ReactNode;estimatedNotice?:React.ReactNode}){
 const {t,i18n}=useTranslation("fortune");
 const journeyT=(key:string)=>t("journey."+key,{defaultValue:fortuneUxText(i18n.resolvedLanguage||i18n.language,key)});
 const zh=/^zh(?:-|$)/i.test(i18n.resolvedLanguage||i18n.language);
 const words=(z:string,e:string)=>zh?z:e;
 const locale=i18n.resolvedLanguage||i18n.language;
 const currentYear=new Date().getFullYear();
 const model=buildBaziWebsiteReading(result,currentYear);
 const annualEvidence=(Array.isArray(result?.annualTimeline)?result.annualTimeline:[]).filter((item:any)=>item?.year===currentYear||item?.year===currentYear+1);
 const facts:[string,unknown][]=[
  [words("日主旺衰","Day-master strength"),result?.dayMasterStrength],
  [words("旺衰指數","Strength index"),result?.strengthIndex],
  [words("調和元素","Balancing elements"),Array.isArray(result?.balancingElements)?result.balancingElements.join(" / "):null],
  [words("目前大運","Current cycle"),result?.currentLuckPillar?.ganZhi],
  [words("大運方向","Cycle direction"),result?.luckDirection],
  [words("原局互動","Natal interactions"),Array.isArray(result?.natalInteractions)?result.natalInteractions.join(" · "):null]
 ];
 const visible=result?.visibleFiveElements||{};
 const values=ELEMENTS.map(name=>({name,count:num(visible[name])}));
 const total=values.reduce((sum,item)=>sum+item.count,0);
 const strongest=[...values].sort((a,b)=>b.count-a.count)[0];
 const least=[...values].sort((a,b)=>a.count-b.count)[0];
 return <section className="fortune-bazi-free" id="fortune-reading-report" tabIndex={-1} aria-label={t("reading.reportTitle")}>
  {identityEntry}
  {estimatedNotice}
  <nav className="fortune-bazi-toc" aria-label={journeyT("contents")}>{["personality","career","wealth","love","life","years","evidence"].map(id=><a key={id} href={"#fortune-topic-"+id} onClick={event=>{
   const target=document.getElementById("fortune-topic-"+id);if(!target)return;
   event.preventDefault();if(target instanceof HTMLDetailsElement)target.open=true;
   (target.querySelector("summary")||target).focus({preventScroll:true});
   target.scrollIntoView({block:"start"});
  }}>{journeyT("topics."+id)}</a>)}</nav>
  <div className="fortune-bazi-free-grid">{model.topics.map((topic,i)=><div className="fortune-bazi-topic-slot" key={topic.id}><details className="fortune-bazi-free-topic" id={"fortune-topic-"+topic.id} open={i===0?true:undefined}><summary><strong>{topic.id==="life"||topic.id==="years"?journeyT("topics."+topic.id):topic.title[zh?0:1]}</strong><span className="fortune-bazi-topic-toggle" aria-hidden="true"/></summary><div className="fortune-bazi-topic-body"><BaziReadingTopicContent topic={topic} model={model} locale={locale}/>{topic.id==="life"&&<div className="fortune-bazi-cycle-ages">{model.cycles.filter(x=>Number.isFinite(x.startAge)&&Number.isFinite(x.endAge)).map(x=><span key={x.startYear}>{x.ganZhi} · {x.startAge}–{x.endAge} {words("歲","years old")}</span>)}</div>}{topic.id==="years"&&annualEvidence.length>0&&<div className="fortune-bazi-annual-evidence"><h4>{words("今年與明年流年依據","Current and next year evidence")}</h4>{annualEvidence.map((item:any)=><YearEvidence key={item.year} mode="bazi" item={item}/>)}</div>}</div></details>{i===0&&<>{identityDetails}<div id="fortune-book-light-slot"/></>}</div>)}</div>
  <section id="fortune-topic-evidence" className="fortune-bazi-evidence" tabIndex={-1}>
   <h3>{journeyT("topics.evidence")}</h3>
  <div className="fortune-bazi-chart-reveal"><TraditionalNatalChart mode="bazi" facts={result} locale={locale}/></div>
  <section className="fortune-bazi-elements" aria-label={words("五行分布","Five-element distribution")}>
   <h4>{words("你的五行分布","Your five-element distribution")}</h4>
   <p>{words("依四柱天干與地支表面五行計數；不含藏干、季節權重，也不等於喜用神。","Counts visible stems and branches only; excludes hidden stems and seasonal weighting. Not a favorable-element assessment.")}</p>
   {total>0?<><div className="fortune-bazi-element-bars">{values.map(({name,count})=><div className="fortune-bazi-element-row" key={name}><strong>{name}</strong><div className="fortune-bazi-element-track" role="meter" aria-label={name} aria-valuemin={0} aria-valuemax={total} aria-valuenow={count}><span style={{width:(count/total*100)+"%"}}/></div><span>{count}/{total}</span></div>)}</div><p className="fortune-bazi-element-note">{words("表面五行最多："+strongest.name+"（"+MEANING[strongest.name][0]+"）；最少："+least.name+"。數量少不代表缺陷，也不能單靠此圖判斷吉凶。","Most visible: "+strongest.name+" ("+MEANING[strongest.name][1]+"); fewest: "+least.name+". Lower counts do not imply a deficiency or determine fortune.")}</p></>:<p>{words("暫無可用五行資料。","Element data unavailable.")}</p>}
  </section>
  <details className="fortune-bazi-free-topic fortune-bazi-chart-facts"><summary><strong>{words("命盤細節","Chart details")}</strong><span className="fortune-bazi-topic-toggle" aria-hidden="true"/></summary><div className="fortune-bazi-topic-body"><dl>{facts.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{typeof value==="number"||typeof value==="string"&&value?formatFortuneValue(value):"—"}</dd></div>)}</dl></div></details>
   <FortuneGlossary mode="bazi" result={result} baziBasics/>
  </section>
  <small>{t("reading.disclaimer")}</small>
 </section>;
}
