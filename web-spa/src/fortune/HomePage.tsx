import {fortuneUxText} from "./fortuneJourneyI18n";
import {Arrow} from "../components/Arrow";
import {useEffect,useState,type MouseEvent,type FormEvent} from "react";
import {readDailyProfiles,DAILY_PROFILE_EVENT,type DailyChart} from "./dailyProfileSelection";
import {useTranslation} from "react-i18next";
import {Link,useNavigate,useSearchParams} from "react-router-dom";
import {ProductDiscoverability} from "../components/ProductDiscoverability";
import "./unifiedHome.css";
import {FortuneDailyCard} from "./FortuneDailyCard";
import {parseFortuneInvite} from "./fortuneInvite";
import {fortuneHomeCopy,validHomeBirthDate} from "./fortuneHomeCopy";
import {FortuneInviteLanding} from "./FortuneInviteLanding";

// Native anchor destinations stay usable even on the legacy HashRouter.
function scrollToHomeSection(event:MouseEvent<HTMLAnchorElement>){
 const target=document.getElementById(event.currentTarget.hash.slice(1));
 if(!target)return;
 event.preventDefault();target.focus({preventScroll:true});target.scrollIntoView({block:"start"});
}
export function FortuneHomePage(){
 const {t,i18n}=useTranslation("fortune");
 const journeyT=(key:string)=>t("journey."+key,{defaultValue:fortuneUxText(i18n.resolvedLanguage||i18n.language,key)});
 const locale=i18n.resolvedLanguage||i18n.language,copy=fortuneHomeCopy(locale);
 const nav=useNavigate();
 const [birthDate,setBirthDate]=useState("");
 function start(event:FormEvent<HTMLFormElement>){event.preventDefault();if(validHomeBirthDate(birthDate))nav("/fortune/reading?mode=bazi&birthDate="+encodeURIComponent(birthDate));}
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
    <h1>{t("homeV2.title")}<br/><span>{t("homeV2.subtitle")}</span></h1>
    <p className="fortune-home-lede">{copy.intro}</p>
    {recent?<div className="fortune-home-return">
     <p>{t("home."+recent.mode)} · <time dateTime={recent.profile.birthDate}>{recent.profile.birthDate}</time></p>
     <div className="fortune-home-cta"><Link className="fortune-home-primary" to={returnChart}>{journeyT("openChart")}</Link><a className="fortune-home-secondary" href="#fortune-new-reading" onClick={scrollToHomeSection}>{t("home.choose")}</a></div>
    </div>:<form className="fortune-home-mini" onSubmit={start}>
     <label htmlFor="fortune-home-birthday">{t("homeV2.birthday")}</label>
     <div className="fortune-home-mini-row"><input id="fortune-home-birthday" type="date" required value={birthDate} onChange={event=>setBirthDate(event.target.value)}/><button type="submit" className="fortune-home-primary" disabled={!validHomeBirthDate(birthDate)}>{t("homeV2.start")}</button></div>
    </form>}
    <ul className="fortune-home-trust">{["free","noLogin","noTime","fast"].map(key=><li key={key}>{t("homeV2."+key)}</li>)}</ul>
    <p className="fortune-home-hint">{copy.privacy}</p>
   </section>
   <section className="fortune-home-section fortune-identity-examples" aria-labelledby="fortune-examples-title">
    <h2 id="fortune-examples-title">{t("homeV2.examples")}</h2>
    <div className="fortune-example-grid">{["illuminator","anchor","explorer"].map((role,index)=><article className={"fortune-example-card "+role} key={role}><small>{t("homeV2.example")}</small><span aria-hidden="true">{["✦","◆","≈"][index]}</span><h3>{t("homeV2.roles."+role+".title")}</h3><p>{t("homeV2.roles."+role+".core")}</p></article>)}</div>
    <Link className="fortune-example-cta" to="/fortune/reading?mode=bazi">{t("homeV2.exampleCta")} <Arrow/></Link>
   </section>
  </>}
  <section className="fortune-home-section fortune-journey-create" id="fortune-new-reading" tabIndex={-1}>
   <p className="fortune-home-kicker">EXPLORE · {t("home.choose")}</p>
   <h2>{copy.explore}</h2><p className="fortune-home-sub">{copy.exploreSub}</p>
   <div className="fortune-home-grid">
    <Link className="fortune-home-mode bazi" to="/fortune/reading?mode=bazi">
     <img className="fortune-mode-banner" src="/fortune/banners/banner-bazi.webp" alt={t("homeV2.banner.bazi")} loading="lazy" width={1536} height={864}/><div className="fortune-mode-copy"><h3>{t("home.bazi")}</h3><p>{t("homeV2.modeDesc.bazi",{defaultValue:t("home.baziDesc")})}</p><span className="fortune-mode-go">{copy.go} →</span></div>
    </Link>
    <Link className="fortune-home-mode tarot" to="/fortune/reading?mode=tarot">
     <img className="fortune-mode-banner" src="/fortune/banners/banner-tarot.webp" alt={t("homeV2.banner.tarot")} loading="lazy" width={1536} height={864}/><div className="fortune-mode-copy"><h3>{t("home.tarot")}</h3><p>{t("homeV2.modeDesc.tarot",{defaultValue:t("home.tarotDesc")})}</p><span className="fortune-mode-go">{copy.go} →</span></div>
    </Link>
    <Link className="fortune-home-mode vedic" to="/fortune/reading?mode=vedic">
     <img className="fortune-mode-banner" src="/fortune/banners/banner-vedic.webp" alt={t("homeV2.banner.vedic")} loading="lazy" width={1536} height={864}/><div className="fortune-mode-copy"><h3>{t("home.vedic")}</h3><p>{t("homeV2.modeDesc.vedic",{defaultValue:t("home.vedicDesc")})}</p><span className="fortune-mode-go">{copy.go} →</span></div>
    </Link>
   </div>
  </section>
  <section className="fortune-home-section fortune-home-faq">
   <h2>{t("homeV2.faq")}</h2>
   <dl><dt>{t("homeV2.timeQuestion")}</dt><dd>{t("homeV2.timeAnswer")}</dd><dt>{t("homeV2.payQuestion")}</dt><dd>{t("homeV2.payAnswer")}</dd></dl>
   <nav className="fortune-home-guide-links" aria-label={t("homeV2.guides")}><a href="/fortune/bazi/">{t("home.bazi")} <Arrow/></a><a href="/fortune/numerology/">{t("home.tarot")} <Arrow/></a><Link to="/fortune/purchases">{t("home.historyButton")} <Arrow/></Link></nav>
  </section>
  <ProductDiscoverability product="fortune"/>
  <p className="fortune-journey-disclaimer">{copy.disclaimer}</p>
 </div>;
}
