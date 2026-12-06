import type {buildBaziWebsiteReading} from "./baziWebsiteReading";
type Reading=ReturnType<typeof buildBaziWebsiteReading>;
export function BaziReadingTopicContent({topic,model,locale}:{topic:Reading["topics"][number];model:Reading;locale:string}){
 const zh=/^zh(?:-|$)/i.test(locale),c=(z:string,e:string)=>zh?z:e,pick=(p:readonly [string,string])=>p[zh?0:1];
 const {cycles,years,current}=model;
 return <div className="fortune-bazi-topic-content">
 {topic.sections.map((s,i)=><section key={i}><h4>{pick(s.title)}</h4><p>{pick(s.body)}</p></section>)}
 {topic.id==="life"&&<div className="fortune-premium-timeline fortune-website-timeline">{cycles.map(x=><div key={x.startYear} data-current={current?.startYear===x.startYear}><span className="fortune-premium-dot"/><div><strong>{x.startYear}–{x.endYear}</strong><small>{x.ganZhi}{current?.startYear===x.startYear?" · "+c("目前階段","Current phase"):""}</small></div></div>)}{!cycles.length&&<p>{c("尚無大運資料","No cycle data")}</p>}</div>}
 {topic.id==="years"&&<div className="fortune-premium-years">{years.map(y=><section key={y.year}><h3>{y.year} · {y.ganZhi}</h3>{y.available&&<small>{pick(y.theme)} · {c("大運","Cycle")} {y.cycle}</small>}<p>{pick(y.body)}</p></section>)}</div>}
 </div>;
}
