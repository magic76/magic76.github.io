import {Arrow} from "../components/Arrow";
import {useEffect,useState} from "react";
import {useTranslation} from "react-i18next";
import {Link} from "react-router-dom";
import {ProductDiscoverability} from "../components/ProductDiscoverability";
import "./unifiedHome.css";
import {FortuneDailyCard} from "./FortuneDailyCard";
import {useSearchParams} from "react-router-dom";
import {parseFortuneInvite} from "./fortuneInvite";
import {fortuneCopy} from "./fortuneJourneyI18n";
import {readDailyProfiles,DAILY_PROFILE_EVENT} from "./dailyProfileSelection";
import {DailyProfileManager} from "./DailyProfileManager";
import {FortuneInviteLanding} from "./FortuneInviteLanding";

// Keep covers bounded even before the lazy route stylesheet arrives.
const MODE_COVER_GUARD={maxWidth:"100%",maxHeight:"var(--fortune-mode-cover-max-height, 80px)",objectFit:"cover"} as const;

/**
 * One Web entrance for fresh charts and friend narration.
 * We reuse the original Fortune reading/calculation; there is no
 * parallel Teacher-side Web calculator. Android's embedded host stays separate.
 */
export function FortuneHomePage(){
 const {t,i18n}=useTranslation("fortune");
 const [searchParams]=useSearchParams();
 const invite=parseFortuneInvite(searchParams);
 const [hasDaily,setHasDaily]=useState(false);
 const dailyIntent=searchParams.get("daily")==="1";
 const chartHash=/^[a-f0-9]{64}$/.test(searchParams.get("chart")||"")?searchParams.get("chart")!:undefined;
 useEffect(()=>{const refresh=()=>setHasDaily(readDailyProfiles().length>0);refresh();window.addEventListener(DAILY_PROFILE_EVENT,refresh);window.addEventListener("storage",refresh);return()=>{window.removeEventListener(DAILY_PROFILE_EVENT,refresh);window.removeEventListener("storage",refresh);};},[]);
 const dailySection=hasDaily?<section id="fortune-today" className="section fortune-journey-today">
  <FortuneDailyCard chartHash={chartHash}/>
 </section>:null;
 return <>
  {invite&&<FortuneInviteLanding invite={invite} locale={i18n.resolvedLanguage||i18n.language}/>}
  {dailyIntent?dailySection:null}
  {!dailyIntent&&<section className="hero fortune-journey-hero">
   <h1>{t("landing.title")}</h1>
  </section>}
  <section className="section fortune-journey-create" id="fortune-new-reading">
   <div className="section-head">
    <h2>{t("landing.createTitle")}</h2>
    <small className="fortune-journey-free">{fortuneCopy(i18n.resolvedLanguage||i18n.language).freeNoLogin}</small>
   </div>
   <div className="fortune-home-grid">
    <Link className="fortune-home-mode bazi" to="/fortune/reading?mode=bazi">
     <span className="fortune-mode-cover fortune-mode-cover-bazi" aria-hidden="true"><span className="fortune-mode-fallback-icon">八</span><img className="fortune-mode-cover-image" src="/fortune/modes/fortune-bazi-cover.webp" alt="" width={128} height={72} style={MODE_COVER_GUARD} loading="lazy" decoding="async" onError={event=>{event.currentTarget.hidden=true}}/></span>
     <span className="fortune-mode-copy"><strong>{t("home.bazi")}</strong><span className="fortune-mode-description">{t("home.baziDesc")}</span></span>
    </Link>
    <Link className="fortune-home-mode tarot" to="/fortune/reading?mode=tarot">
     <span className="fortune-mode-cover fortune-mode-cover-tarot" aria-hidden="true">
      <span className="fortune-mode-fallback-icon">✦</span>
      <img className="fortune-mode-cover-image" src="/fortune/modes/fortune-tarot-cover.webp" alt="" width={128} height={72} style={MODE_COVER_GUARD} loading="lazy" decoding="async" onError={event=>{event.currentTarget.hidden=true}}/>
     </span>
     <span className="fortune-mode-copy"><strong>{t("home.tarot")}</strong><span className="fortune-mode-description">{t("home.tarotDesc")}</span></span>
    </Link>
    <Link className="fortune-home-mode vedic" to="/fortune/reading?mode=vedic">
     <span className="fortune-mode-cover fortune-mode-cover-vedic" aria-hidden="true">
      <span className="fortune-mode-fallback-icon">◎</span>
      <img className="fortune-mode-cover-image" src="/fortune/modes/fortune-vedic-cover.webp" alt="" width={128} height={72} style={MODE_COVER_GUARD} loading="lazy" decoding="async" onError={event=>{event.currentTarget.hidden=true}}/>
     </span>
     <span className="fortune-mode-copy"><strong>{t("home.vedic")}</strong><span className="fortune-mode-description">{t("home.vedicDesc")}</span></span>
    </Link>
   </div>

  </section>
  {!dailyIntent?dailySection:null}
  {!hasDaily&&<details className="fortune-journey-daily">
   <summary>{t("dailyQuote.personalTitle",{ns:"home"})}</summary>
   <FortuneDailyCard/>
  </details>}
  <DailyProfileManager/>
  <p><a className="text-button" href="/fortune/migrate">{i18n.language.startsWith("zh")?"搬移舊網站命盤資料":"Transfer saved chart data"}</a></p>
  <details className="fortune-journey-other">
   <summary>{t("landing.exploreOther")}</summary>
   <div className="fortune-journey-guides">
    <a href="/fortune/bazi/"><span>{t("home.bazi")} · {t("home.baziDesc")}</span><Arrow className="crew-arrow--plain"/></a>
    <a href="/fortune/numerology/"><span>{t("home.tarot")} · {t("home.tarotDesc")}</span><Arrow className="crew-arrow--plain"/></a>
    {(i18n.language==="zh-TW"||i18n.language==="en")&&[
     ["2027-bazi-luck","2027 八字流年","2027 BaZi annual cycle"],
     ["2027-personal-year","2027 個人年試算","2027 personal year calculator"],
     ["2027-goat-zodiac","2027 羊年換年日期","2027 Year of the Goat dates"]
    ].map(([slug,zh,en])=><a key={slug} href={(i18n.language==="en"?"/en":"")+"/guides/"+slug+"/"}><span>{i18n.language==="en"?en:zh}</span><Arrow className="crew-arrow--plain"/></a>)}
   </div>
   <div className="fortune-journey-other-links">
    <Link to="/fortune/live?from=culture">{t("landing.talkCulture")} <Arrow/></Link>
   </div>
   <ProductDiscoverability product="fortune"/>
  </details>
  <p className="fortune-journey-disclaimer">{t("landing.disclaimer")}</p>
 </>;
}
