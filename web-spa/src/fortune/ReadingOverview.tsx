import{useEffect,useState}from"react";
import{useTranslation}from"react-i18next";
import type{FortuneMode}from"./types";
import type{CurrentPhase}from"./currentPhase";
import{buildLocalReport}from"./report";
import type{FortuneChapter,FortuneChapterId}from"./report";
import{formatFortuneValue,formatFortuneProse}from"./displayNumber";
import{formatVedicTerm}from"./fortuneTerminology";
import{useRouteNamespace}from"../i18n/useRouteNamespace";
import{FortuneGlossary}from"./FortuneGlossary";
import{TraditionalNatalChart}from"./TraditionalNatalChart";

const primary:FortuneChapterId[]=["personality","career","wealth","relationships","family","currentCycle","keyYears","advice"];
type Metric={label:string;value:string};
function metricsFor(mode:FortuneMode,r:any):Metric[]{
 const raw:Metric[]=mode==="bazi"?
  [{label:"dayMaster",value:[r?.dayMaster,r?.dayMasterElement].filter(Boolean).join(" · ")},{label:"fourPillars",value:String(r?.fourPillars||"")},{label:"currentLuck",value:String(r?.currentLuckPillar?.ganZhi||"")}]:
  mode==="tarot"?
  [{label:"lifePath",value:String(r?.lifePathDisplay||"")},{label:"coreCard",value:String(r?.personalityCardName||"")},{label:"personalYear",value:r?.personalYear==null?"":String(r.personalYear)}]:
  [{label:"ascendant",value:String(r?.lagnaSign||"")},{label:"moon",value:String(r?.moonSign||"")},{label:"mainCycle",value:String(r?.currentMahadasha?.lord||"")}];
 return raw.filter(item=>item.value.trim().length>0);
}
function TopicSection({chapter,expanded,onToggle}:{chapter:FortuneChapter;expanded:boolean;onToggle:()=>void}){
 const{t,i18n}=useTranslation("fortune"),contentId="fortune-topic-content-"+chapter.id;
 return <article className="fortune-reading-chapter" id={"fortune-topic-"+chapter.id} data-expanded={expanded}>
  <button type="button" className="fortune-reading-chapter-trigger" aria-expanded={expanded} aria-controls={contentId} onClick={onToggle}>
   <span className="fortune-reading-chapter-label"><strong>{t("reading.topic."+chapter.id)}</strong><small>{t("reading.tapDetails")}</small></span>
   <span className="fortune-reading-toggle" aria-hidden="true">{expanded?"−":"+"}</span>
  </button>
  <div className="fortune-reading-chapter-content" id={contentId} hidden={!expanded}>
   <p>{formatFortuneProse(formatVedicTerm(chapter.text,i18n.resolvedLanguage||i18n.language))}</p>
   {chapter.evidence.length>0&&<details className="fortune-source-details"><summary>{t("reading.evidence")}</summary><ul>{chapter.evidence.map((x,i)=><li key={i}>{formatVedicTerm(x,i18n.resolvedLanguage||i18n.language)}</li>)}</ul></details>}
  </div>
 </article>;
}

// Use existing localized symbolic meanings; these are chart indicators, not scores.
function LocalChartDetails({mode,result:r,translate,locale}:{mode:FortuneMode;result:any;translate: (key:string)=>string;locale:string}){
 const display=(value:unknown)=>formatVedicTerm(value,locale);
 const zh=/^zh(?:-|$)/i.test(locale);
 const label=(a:string,b:string)=>zh?a:b;
 const numberTheme=(n:unknown)=>[1,2,3,4,5,6,7,8,9,11,22,33].includes(Number(n))?translate("glossary.numbers."+n):"";
 const planetTheme=(n:unknown)=>["Sun","Moon","Mars","Mercury","Jupiter","Venus","Saturn","Rahu","Ketu"].includes(String(n))?translate("glossary.planets."+n):"";
 if(mode==="vedic")return <div className="fortune-local-chart">
  <h4>{label("十二宮與行星分布","Twelve houses and planetary placements")}</h4>
  <div className="fortune-local-house-grid">{(r.houses||[]).map((h:any)=><div key={h.house}><strong>{h.house} · {display(h.sign)}</strong><small>{translate("glossary.houses."+h.house)}</small><span>{(r.planets||[]).filter((p:any)=>Number(p.house)===Number(h.house)).map((p:any)=>display(p.name)).join(" · ")||"—"}</span></div>)}</div>
  <details className="fortune-reading-more"><summary>{label("九大行星的象徵主題","Nine planetary themes")}</summary><div className="fortune-local-house-grid">{(r.planets||[]).map((p:any)=><div key={p.name}><strong>{display(p.name)}</strong><small>{planetTheme(p.name)}</small><span>{display(p.sign)} · {p.house}</span></div>)}</div></details>
  <details className="fortune-reading-more"><summary>{label("人生大運時間軸","Life-period timeline")}</summary><div className="fortune-local-cycle-list">{(r.mahadashaTimeline||[]).map((v:any,i:number)=><div key={i} data-current={v.startDate===r.currentMahadasha?.startDate}><strong>{display(v.lord)} · {planetTheme(v.lord)}</strong><small>{v.startDate} – {v.endDate}</small></div>)}</div></details>
 </div>;
 if(mode==="tarot")return <div className="fortune-local-chart">
  <h4>{label("你的核心數字與出生牌","Core numbers and birth cards")}</h4>
  <div className="fortune-local-house-grid">{(r.birthCards||[]).map((v:any,i:number)=><div key={i}><strong>{v.number} · {v.name}</strong><small>{v.keywords}</small></div>)}{[[label("生命道路","Life path"),r.lifePathDisplay],[label("態度數","Attitude"),r.attitudeNumber]].map(([name,n])=><div key={name}><strong>{name} · {n}</strong><small>{numberTheme(n)}</small></div>)}</div>
  <details className="fortune-reading-more"><summary>{label("四大人生階段與挑戰","Four life phases and challenges")}</summary><div className="fortune-local-cycle-list">{(r.pinnacles||[]).map((n:any,i:number)=><div key={i}><strong>{i+1} · {n} · {numberTheme(n)}</strong><small>{r.pinnacleTiming?.[i]} · {label("挑戰","Challenge")} {r.challenges?.[i]??"—"} {numberTheme(r.challenges?.[i])}</small></div>)}</div></details>
  <details className="fortune-reading-more"><summary>{label("個人流年與流月","Personal years and months")}</summary><div className="fortune-local-house-grid">{(r.personalYearTimeline||[]).map((v:any)=><div key={v.year}><strong>{v.year} · {v.personalYear}</strong><small>{numberTheme(v.personalYear)}</small><span>{v.cardName}</span></div>)}</div><div className="fortune-local-house-grid">{(r.personalMonthTimeline||[]).map((v:any)=><div key={v.month}><strong>{v.month} / {r.personalYearCalendarYear} · {v.personalMonth}</strong><small>{numberTheme(v.personalMonth)}</small></div>)}</div></details>
 </div>;
 return null;
}

export function FortuneReadingOverview({mode,result,phase,identityEntry}:{mode:FortuneMode;result:any;phase?:CurrentPhase;identityEntry?:React.ReactNode}){
 const{t,i18n}=useTranslation("fortune");
 const{t:reportT}=useTranslation("fortuneReport");
 const reportReady=useRouteNamespace("fortuneReport");
 const[active,setActive]=useState<FortuneChapterId|null>("personality");
 useEffect(()=>setActive("personality"),[mode,result]);
 const chapters=buildLocalReport(mode,result,reportReady&&i18n.resolvedLanguage!=="zh-TW"?(key,options)=>String(reportT(key,options)):undefined,phase);
 if(!chapters.length)return null;
 const main=primary.map(id=>chapters.find(x=>x.id===id)).filter((c):c is FortuneChapter=>Boolean(c));
 const more=chapters.filter(x=>!primary.includes(x.id));
 const facts=metricsFor(mode,result);
 const fiveElements=mode==="bazi"?Object.entries(result?.weightedFiveElements||{})
  .filter(([,v])=>Number.isFinite(Number(v))&&Number(v)>=0)
  .map(([label,value])=>({label,value:Number(value)})):[];
 const maxElement=Math.max(0,...fiveElements.map(x=>x.value));
 return <section className="fortune-reading-overview" id="fortune-reading-report" tabIndex={-1} aria-label={t("reading.reportTitle")}>
  {mode==="vedic"&&<TraditionalNatalChart mode="vedic" facts={result} locale={i18n.resolvedLanguage||i18n.language}/>}
  {reportReady&&<LocalChartDetails mode={mode} result={result} locale={i18n.resolvedLanguage||i18n.language} translate={key=>String(reportT(key))}/>}
  {identityEntry}
  <div className="fortune-reading-focus-head"><div><h4>{t("reading.exploreTitle")}</h4></div></div>
  <div className="fortune-reading-chapters">{main.map(chapter=><TopicSection key={chapter.id} chapter={chapter} expanded={active===chapter.id} onToggle={()=>setActive(active===chapter.id?null:chapter.id)}/>)}</div>
  {more.length>0&&<details className="fortune-reading-more"><summary>{t("reading.moreTopics")}</summary>
    <div className="fortune-reading-chapters">{more.map(chapter=><TopicSection key={chapter.id} chapter={chapter} expanded={active===chapter.id} onToggle={()=>setActive(active===chapter.id?null:chapter.id)}/>)}</div>
   </details>}
  <details className="fortune-reading-more fortune-reading-data"><summary>{t("reading.chartBasis")}</summary>
  {facts.length>0&&<div className="fortune-reading-metrics" aria-label={t("reading.chartBasis")}>{facts.map(metric=><div key={metric.label} className="fortune-reading-metric"><small>{t("reading.metric."+metric.label)}</small><strong>{metric.value}</strong></div>)}</div>}
  {fiveElements.length>0&&maxElement>0&&<div className="fortune-reading-elements">
   <div className="fortune-reading-elements-heading"><div><h4>{t("reading.fiveElements")}</h4><p>{t("reading.fiveDesc")}</p></div><span>{t("reading.baziData")}</span></div>
   <div className="fortune-reading-element-list">{fiveElements.map(item=><div className="fortune-reading-element" key={item.label}>
    <span className="fortune-reading-element-name">{item.label}</span><div className="fortune-reading-element-track"><span style={{width:(item.value/maxElement*100)+"%"}}/></div>
    <strong>{formatFortuneValue(item.value,true)}</strong>
   </div>)}</div>
  </div>}
  <FortuneGlossary mode={mode} result={result}/></details><small className="fortune-reading-disclaimer">{t("reading.disclaimer")}</small>
 </section>;
}
