import {useEffect,useRef,useState} from "react";
import {Link} from "react-router-dom";
import {Arrow} from "../components/Arrow";
import {useTranslation} from "react-i18next";
import {trackUsageEvent} from "../analytics/usage";
import {pickDailyQuote} from "./dailyQuotes";
import {loadQuoteText} from "./quoteCatalog";
import {hasStoredChart} from "./storedChart";
import "./dailyTopicCards.css";

type TodayQuote={id:string;text:string;language:string};
type TodayPersonal={hash:string;text:string;language:string;kind:"bazi"|"numerology";headline:string;color:{name:string;hex:string}};
type ChartOption={hash:string;label:string};

/** One SSG-safe frosted card. The chart engine only enters a lazy chunk after mount. */
export function DailyTopicCards({variant}:{variant:"mobile"|"desktop"}){
 const {t,i18n}=useTranslation("home");
 const language=i18n.language;
 const [quote,setQuote]=useState<TodayQuote|null>(null);
 const [personal,setPersonal]=useState<TodayPersonal|null>(null);
 const [charts,setCharts]=useState<ChartOption[]>([]);
 const [needsChartSelection,setNeedsChartSelection]=useState(false);
 const sectionRef=useRef<HTMLElement>(null);
 useEffect(()=>{
  let active=true,version=0;
  let timer:ReturnType<typeof setTimeout>;
  const refresh=()=>{
   const token=++version,now=new Date(),selected=pickDailyQuote(now);
   const updateQuote=()=>{
    setCharts([]);setPersonal(null);
    setQuote(previous=>previous?.id===selected.id&&previous.language===language&&previous.text?previous:null);
    void loadQuoteText(language,selected.id).then(text=>{
     if(active&&token===version&&text&&pickDailyQuote(new Date()).id===selected.id)setQuote({id:selected.id,text,language});
    });
   };
   setNeedsChartSelection(false);
   if(!hasStoredChart())updateQuote();
   else{
    setQuote(null);setPersonal(null);
    void import("./personalDailyLine").then(async ({personalDailyLine})=>{
     const {readDailyProfiles,chooseDailyProfile,readDailyPreference,dailyProfileName}=await import("../fortune/dailyProfileSelection");
     if(!active||token!==version)return;
     const found=readDailyProfiles(),chosen=chooseDailyProfile(found);
     if(!chosen){setNeedsChartSelection(found.length>0||readDailyProfiles(true).length>0);updateQuote();return;}
     const pref=readDailyPreference();
     const options=found.map((chart,index)=>({hash:chart.hash,
      label:dailyProfileName(chart.hash,chart.hash===pref.selfHash?t("dailyQuote.me"):t("dailyQuote.unnamedChart",{number:index+1}))}));
     const line=await personalDailyLine(language,undefined,chosen.hash);
     if(!active||token!==version)return;
     if(!line){updateQuote();return;}
     setCharts(options);setPersonal({hash:line.hash,text:line.text,language,kind:line.kind,headline:line.card.headline,color:line.card.luckyColor});
    }).catch(()=>{if(active&&token===version)updateQuote()});
   }
   const nextMidnight=new Date(now.getFullYear(),now.getMonth(),now.getDate()+1).getTime();
   clearTimeout(timer);
   timer=setTimeout(refresh,Math.max(1000,nextMidnight-Date.now()+40));
  };
  const onVisibility=()=>{if(document.visibilityState==="visible")refresh()};
  // Do not compute a hidden responsive card or request its quote before it is near view.
  let started=false;
  const start=()=>{
   if(!active||started)return;
   started=true;
   refresh();
   document.addEventListener("visibilitychange",onVisibility);
   window.addEventListener("storage",refresh);
   window.addEventListener("crew-daily-profile-change",refresh);
  };
  const element=sectionRef.current;
  const observer=element&&typeof IntersectionObserver!=="undefined"?new IntersectionObserver(entries=>{
   if(entries.some(entry=>entry.isIntersecting)){observer?.disconnect();start();}
  },{rootMargin:"100px 0px"}):null;
  if(observer&&element)observer.observe(element);else start();
  return()=>{active=false;version++;observer?.disconnect();clearTimeout(timer);document.removeEventListener("visibilitychange",onVisibility);window.removeEventListener("storage",refresh);window.removeEventListener("crew-daily-profile-change",refresh)};
 },[language,t]);
 const isPersonal=personal?.language===language&&Boolean(personal.text);
 const readyQuote=quote?.language===language;
 const text=isPersonal?personal!.text:readyQuote?quote!.text:"";
 const title=isPersonal?t("dailyQuote.personalTitle"):t("dailyQuote.title");
 const fortuneHref=isPersonal?"/fortune?daily=1&chart="+personal!.hash+"&kind="+personal!.kind:"/fortune/reading?mode=bazi&from=daily";
 const selectChart=(value:string)=>{
  if(charts.some(x=>x.hash===value)){
   void import("../fortune/dailyProfileSelection").then(({saveDailyProfileChoice})=>{saveDailyProfileChoice(value)});
  }
 };
 return <section ref={sectionRef} className={"daily-quote daily-quote--"+variant} aria-labelledby={"daily-quote-title-"+variant}>
  <div className={"daily-quote-card"+(isPersonal?" daily-quote-card--personal":"")}>
   <div className="daily-quote-body">
    <div className="daily-quote-heading">
     <h2 id={"daily-quote-title-"+variant}><span aria-hidden="true">✦</span> {title}</h2>
     {isPersonal&&charts.length>0?<select className="daily-quote-chart" aria-label={t("dailyQuote.chooseChart")}
      value={personal!.hash} onChange={event=>selectChart(event.target.value)}>
      {charts.map(chart=><option key={chart.hash} value={chart.hash}>{chart.label}</option>)}
     </select>:null}
    </div>
    {isPersonal&&<strong className="daily-quote-headline">{personal!.headline}</strong>}
    {text?<p className="daily-quote-text">{text}</p>:<span className="daily-quote-placeholder" aria-hidden="true"/>}
    {!isPersonal&&!needsChartSelection&&<p className="daily-quote-benefit">{t("dailyQuote.setupHint")}</p>}
   </div>
   <div className="daily-quote-actions">
    {isPersonal&&<div className="daily-quote-color">
     <span>{t("luckyColor",{ns:"fortuneDaily"})}</span>
     <span className="daily-quote-color-value"><span className="daily-quote-swatch" style={{backgroundColor:personal!.color.hex}} aria-hidden="true"/>{personal!.color.name}</span>
    </div>}
    {isPersonal?
     <Link className="daily-quote-action daily-quote-action--fortune" to={fortuneHref} onClick={()=>trackUsageEvent("home_entry_click","fortune")}>{t("dailyQuote.fortuneFull")} <Arrow size={16}/></Link>
    :needsChartSelection?<Link className="daily-quote-action daily-quote-action--fortune" to="/fortune#daily-profiles">{t("dailyQuote.chooseChart")}</Link>:<Link className="daily-quote-action daily-quote-action--chat" to="/fortune/reading?mode=bazi&from=daily" onClick={()=>trackUsageEvent("home_entry_click","fortune")}>{t("dailyQuote.setupChart")}</Link>}
   </div>
  </div>
 </section>;
}
