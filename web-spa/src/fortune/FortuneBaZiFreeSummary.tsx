import "./fortuneBaZiFree.css";
import {useTranslation} from "react-i18next";
import {buildBaziWebsiteReading} from "./baziWebsiteReading";
import {BaziReadingTopicContent} from "./BaziReadingTopicContent";

const ELEMENTS=["木","火","土","金","水"] as const;
const MEANING:Record<string,[string,string]>={
 木:["成長、探索與規劃","Growth, exploration and planning"],
 火:["表達、熱情與連結","Expression, enthusiasm and connection"],
 土:["穩定、承接與整合","Stability, support and integration"],
 金:["原則、判斷與整理","Principles, decisions and structure"],
 水:["觀察、彈性與思考","Observation, flexibility and reflection"]
};
const num=(v:unknown)=>typeof v==="number"&&Number.isFinite(v)?Math.max(0,v):0;
export function FortuneBaZiFreeSummary({result,identityEntry}:{result:any;identityEntry?:React.ReactNode}){
 const {t,i18n}=useTranslation("fortune");
 const zh=/^zh(?:-|$)/i.test(i18n.resolvedLanguage||i18n.language);
 const words=(z:string,e:string)=>zh?z:e;
 const locale=i18n.resolvedLanguage||i18n.language;
 const model=buildBaziWebsiteReading(result,new Date().getFullYear());
 const visible=result?.visibleFiveElements||{};
 const values=ELEMENTS.map(name=>({name,count:num(visible[name])}));
 const total=values.reduce((sum,item)=>sum+item.count,0);
 const strongest=[...values].sort((a,b)=>b.count-a.count)[0];
 const least=[...values].sort((a,b)=>a.count-b.count)[0];
 return <section className="fortune-bazi-free" id="fortune-reading-report" tabIndex={-1} aria-label={t("reading.reportTitle")}>
  <header><h3>{t("reading.reportTitle")}</h3></header>
  <div className="fortune-bazi-pillars" aria-label={words("四柱","Four pillars")}>{[result?.yearPillar,result?.monthPillar,result?.dayPillar,result?.timePillar].map((value:string,i:number)=><div key={i}><small>{[words("年","Year"),words("月","Month"),words("日","Day"),words("時","Hour")][i]}</small><strong>{value||"—"}</strong></div>)}</div>
  <section className="fortune-bazi-elements" aria-label={words("五行分布","Five-element distribution")}>
   <h4>{words("你的五行分布","Your five-element distribution")}</h4>
   <p>{words("依四柱天干與地支表面五行計數；不含藏干、季節權重，也不等於喜用神。","Counts visible stems and branches only; excludes hidden stems and seasonal weighting. Not a favorable-element assessment.")}</p>
   {total>0?<><div className="fortune-bazi-element-bars">{values.map(({name,count})=><div className="fortune-bazi-element-row" key={name}><strong>{name}</strong><div className="fortune-bazi-element-track" role="meter" aria-label={name} aria-valuemin={0} aria-valuemax={total} aria-valuenow={count}><span style={{width:(count/total*100)+"%"}}/></div><span>{count}/{total}</span></div>)}</div><p className="fortune-bazi-element-note">{words("表面五行最多："+strongest.name+"（"+MEANING[strongest.name][0]+"）；最少："+least.name+"。數量少不代表缺陷，也不能單靠此圖判斷吉凶。","Most visible: "+strongest.name+" ("+MEANING[strongest.name][1]+"); fewest: "+least.name+". Lower counts do not imply a deficiency or determine fortune.")}</p></>:<p>{words("暫無可用五行資料。","Element data unavailable.")}</p>}
  </section>
  {identityEntry}
  <div className="fortune-bazi-free-grid">{model.topics.map((topic,i)=><details className="fortune-bazi-free-topic" key={topic.id} open={i===0?true:undefined}><summary><strong>{topic.title[zh?0:1]}</strong><span className="fortune-bazi-topic-toggle" aria-hidden="true"/></summary><div className="fortune-bazi-topic-body"><BaziReadingTopicContent topic={topic} model={model} locale={locale}/></div></details>)}</div>
  <small>{t("reading.disclaimer")}</small>
 </section>;
}
