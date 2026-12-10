import {fortuneUxText} from "./fortuneJourneyI18n";
import {Arrow} from "../components/Arrow";
import {useEffect,useState,type MouseEvent} from "react";
import {readDailyProfiles,DAILY_PROFILE_EVENT,type DailyChart} from "./dailyProfileSelection";
import {useTranslation} from "react-i18next";
import {Link,useSearchParams} from "react-router-dom";
import {ProductDiscoverability} from "../components/ProductDiscoverability";
import "./unifiedHome.css";
import {FortuneDailyCard} from "./FortuneDailyCard";
import {parseFortuneInvite} from "./fortuneInvite";
import {fortuneHomeCopy} from "./fortuneHomeCopy";
import {DailyProfileManager} from "./DailyProfileManager";
import {FortuneInviteLanding} from "./FortuneInviteLanding";

const samplePillars=[
 ["年柱","Year","甲子","木 · 鼠","Wood · Rat"],
 ["月柱","Month","丙寅","火 · 虎","Fire · Tiger"],
 ["日柱 · 日主","Day · Master","戊辰","土 · 龍","Earth · Dragon"],
 ["時柱","Hour","壬戌","水 · 狗","Water · Dog"]
] as const;
const annualGuides=[
 ["2027-bazi-luck","2027 八字流年","2027 BaZi annual cycle"],
 ["2027-personal-year","2027 個人年試算","2027 personal year calculator"],
 ["2027-goat-zodiac","2027 羊年換年日期","2027 Year of the Goat dates"]
] as const;

// Native anchor destinations stay usable even on the legacy HashRouter.
function scrollToHomeSection(event:MouseEvent<HTMLAnchorElement>){
 const target=document.getElementById(event.currentTarget.hash.slice(1));
 if(!target)return;
 event.preventDefault();target.focus({preventScroll:true});target.scrollIntoView({block:"start"});
}
export function FortuneHomePage(){
 const {t,i18n}=useTranslation("fortune");
 const journeyT=(key:string)=>t("journey."+key,{defaultValue:fortuneUxText(i18n.resolvedLanguage||i18n.language,key)});
 const locale=i18n.resolvedLanguage||i18n.language,zh=locale.startsWith("zh"),copy=fortuneHomeCopy(locale);
 const guidePrefix=zh?"":"/en";
 const [searchParams]=useSearchParams();
 const invite=parseFortuneInvite(searchParams);
 const dailyIntent=searchParams.get("daily")==="1";
 const [recent,setRecent]=useState<DailyChart|undefined>(undefined);
 useEffect(()=>{
  const update=()=>setRecent(readDailyProfiles()[0]);
  update();window.addEventListener("focus",update);window.addEventListener("storage",update);window.addEventListener(DAILY_PROFILE_EVENT,update);
  return()=>{window.removeEventListener("focus",update);window.removeEventListener("storage",update);window.removeEventListener(DAILY_PROFILE_EVENT,update)};
 },[]);
 const returnChart=recent?"/fortune/reading?mode="+recent.mode+"&from=profile&chart="+encodeURIComponent(recent.hash):"/fortune/reading?mode=bazi";
 const chartHash=/^[a-f0-9]{64}$/.test(searchParams.get("chart")||"")?searchParams.get("chart")!:undefined;
 const dailySection=<section id="fortune-today" className="fortune-home-section fortune-journey-today">
  <p className="fortune-home-kicker">TODAY · {t("dailyQuote.personalTitle",{ns:"home"})}</p>
  <h2>{copy.todayTitle}</h2><p className="fortune-home-sub">{copy.todaySub}</p>
  <FortuneDailyCard chartHash={chartHash}/>
 </section>;
 return <div className="fortune-journey-home">
  {invite&&<FortuneInviteLanding invite={invite} locale={locale}/>}
  {dailyIntent?dailySection:null}
  {!dailyIntent&&<>
   <section className="hero fortune-journey-hero">
    <p className="fortune-home-eyebrow">KOOLO FORTUNE</p>
    <h1>{t("home.titleLine1")}<br/>{locale==="zh-TW"?<>看懂<span>自己的節奏</span>。</>:locale==="zh-CN"?<>看懂<span>自己的节奏</span>。</>:<span>{t("home.titleLine2")}</span>}</h1>
    <p className="fortune-home-lede">{copy.intro}</p>
    <div className="fortune-home-cta">
     <Link className="fortune-home-primary" to={returnChart}>{journeyT(recent?"openChart":"startChart")}</Link>
     <a className="fortune-home-secondary" href="#fortune-new-reading" onClick={scrollToHomeSection}>{t("home.choose")}</a>
    </div>
    <p className="fortune-home-hint">{zh?(locale==="zh-CN"?"免费测算：":"免費測算："):""}{copy.privacy}</p>
   </section>
   {recent&&dailySection}
   <section id="fortune-sample" className="fortune-sample-card" tabIndex={-1} aria-labelledby="fortune-sample-title">
    <p className="fortune-sample-label">{zh?(locale==="zh-CN"?"示例命盘 · SAMPLE":"範例命盤 · SAMPLE"):"SAMPLE · BaZi"}</p>
    <h2 id="fortune-sample-title">{copy.sampleTitle}</h2>
    <p className="fortune-sample-sub">{copy.sampleDesc}</p>
    <div className="fortune-sample-pillars">
     {samplePillars.map(([label,en,pillar,element,enElement],index)=><div key={pillar} className={"fortune-sample-pillar"+(index===2?" day":"")}><small>{zh?label:en}</small><b>{pillar}</b><span>{zh?element:enElement}</span></div>)}
    </div>
    <div className="fortune-sample-foot"><p>{copy.sampleFoot}</p><a href={guidePrefix+"/fortune/bazi/"}>{copy.read} <span aria-hidden="true">→</span></a></div>
   </section>
   {!recent&&dailySection}
  </>}
  <section className="fortune-home-section fortune-journey-create" id="fortune-new-reading" tabIndex={-1}>
   <p className="fortune-home-kicker">EXPLORE · {t("home.choose")}</p>
   <h2>{copy.explore}</h2><p className="fortune-home-sub">{copy.exploreSub}</p>
   <div className="fortune-home-grid">
    <Link className="fortune-home-mode bazi" to="/fortune/reading?mode=bazi">
     <span className="mode-icon" aria-hidden="true">八</span><div className="fortune-mode-copy"><h3>{t("home.bazi")}</h3><p>{locale==="zh-TW"?"性格、工作、財運與大運，傳統命理最完整的時間地圖。":t("home.baziDesc")}</p><span className="fortune-mode-go">{copy.go} →</span></div>
    </Link>
    <Link className="fortune-home-mode tarot" to="/fortune/reading?mode=tarot">
     <span className="mode-icon" aria-hidden="true">✦</span><div className="fortune-mode-copy"><h3>{t("home.tarot")}</h3><p>{locale==="zh-TW"?"從出生日期算出核心數字，整理核心性格與人生主題。":t("home.tarotDesc")}</p><span className="fortune-mode-go">{copy.go} →</span></div>
    </Link>
    <Link className="fortune-home-mode vedic" to="/fortune/reading?mode=vedic">
     <span className="mode-icon" aria-hidden="true">◎</span><div className="fortune-mode-copy"><h3>{t("home.vedic")}</h3><p>{locale==="zh-TW"?"行星、人生週期與 Dasha，看懂人生的節奏與轉折。":t("home.vedicDesc")}</p><span className="fortune-mode-go">{copy.go} →</span></div>
    </Link>
   </div>
  </section>
  <section className="fortune-home-section fortune-home-year">
   <p className="fortune-home-kicker">2027 · {copy.year}</p><h2>{copy.yearTitle}</h2>
   <div className="fortune-home-year-list">{annualGuides.map(([slug,zhLabel,en])=><a key={slug} href={guidePrefix+"/guides/"+slug+"/"}><span>{zh?zhLabel:en}</span><span aria-hidden="true">→</span></a>)}</div>
  </section>
  <DailyProfileManager/>
  <p><a className="fortune-home-transfer" href="/fortune/migrate">{copy.transfer}</a></p>
  {!recent&&<details className="fortune-journey-other">
   <summary>{t("landing.exploreOther")}</summary>
   <div className="fortune-journey-guides">
    <a href="/fortune/bazi/"><span>{t("home.bazi")} · {t("home.baziDesc")}</span><Arrow className="crew-arrow--plain"/></a>
    <a href="/fortune/numerology/"><span>{t("home.tarot")} · {t("home.tarotDesc")}</span><Arrow className="crew-arrow--plain"/></a>
   </div>
   <div className="fortune-journey-other-links"><Link to="/fortune/live?from=culture">{t("landing.talkCulture")} <Arrow/></Link></div>
   <ProductDiscoverability product="fortune"/>
  </details>}
  <p className="fortune-journey-disclaimer">{copy.disclaimer}</p>
 </div>;
}
