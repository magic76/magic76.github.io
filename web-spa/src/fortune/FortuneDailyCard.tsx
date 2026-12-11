import {Arrow} from "../components/Arrow";
import {useEffect,useMemo,useState} from "react";
import {Link,useLocation,useSearchParams} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {ensureFortuneServices} from "../lib/runtime";
import {useClientReady} from "../lib/useClientReady";
import {useRouteNamespace} from "../i18n/useRouteNamespace";
import {buildDailyCard,dailyProfileHash,localDateKey,type DailyKind} from "./dailyCard";
import {DAILY_COPY_REVISION,readCachedDaily,readDailyKindChoice,resolveDailyKind,saveDailyKind,saveCachedDaily} from "./dailyStore";
import {rememberDailyView} from "../pages/dailyReturn";

import {readDailyProfiles,chooseDailyProfile,dailyProfileName,DAILY_PROFILE_EVENT} from "./dailyProfileSelection";
import type {FortuneProfile} from "./types";
import "./dailyCard.css";
import {fortuneHomeCopy} from "./fortuneHomeCopy";

function openDailyProfiles(){
 const manager=document.getElementById("daily-profiles");
 if(manager instanceof HTMLDetailsElement)manager.open=true;
}
function getProfile(chartHash?:string):Partial<FortuneProfile>|null{
 try{const charts=readDailyProfiles();return chooseDailyProfile(charts,chartHash)?.profile||null;}
 catch{return null;}
}
function useLocalDay(){
 const [date,setDate]=useState(()=>localDateKey());
 useEffect(()=>{
  const check=()=>{if(document.visibilityState==="visible")setDate(localDateKey());};
  const interval=window.setInterval(check,60000);
  document.addEventListener("visibilitychange",check);
  window.addEventListener("focus",check);
  return ()=>{window.clearInterval(interval);document.removeEventListener("visibilitychange",check);window.removeEventListener("focus",check);};
 },[]);
 return date;
}
export function FortuneDailyCard({chartHash}:{chartHash?:string}={}){
 const {t,i18n}=useTranslation("fortuneDaily");
 const {pathname}=useLocation();
 const onBooks=pathname==="/fortune/purchases"||pathname==="/fortune/purchases/";
 const ready=useRouteNamespace("fortuneDaily");
 // Keep the SSG and first hydration pass identical, regardless of saved profile.
 const clientReady=useClientReady();
 const date=useLocalDay();
 const [searchParams,setSearchParams]=useSearchParams();
 const [profile,setProfile]=useState<Partial<FortuneProfile>|null>(()=>getProfile(chartHash));
 const [selected,setSelected]=useState<DailyKind>(()=>{
  if(typeof window!=="undefined"){
   const kind=new URLSearchParams(window.location.search).get("kind");
   if(kind==="numerology"||kind==="bazi")return kind;
  }
  const chart=chooseDailyProfile(readDailyProfiles(),chartHash);
  return resolveDailyKind(chart?.mode||"tarot",chart?.profile.birthTime,readDailyKindChoice());
 });
 const [engineReady,setEngineReady]=useState(false);
 const [loadFailure,setLoadFailure]=useState(false);
 const [refresh,setRefresh]=useState(0);
 const profileHash=useMemo(()=>profile?dailyProfileHash(profile):"",[profile]);
 const kind:DailyKind=selected==="bazi"&&profile?.birthTime?"bazi":"numerology";
 const locale=i18n.resolvedLanguage||i18n.language,zh=locale.startsWith("zh");
 useEffect(()=>{
  const update=()=>{const next=chooseDailyProfile(readDailyProfiles(),chartHash);setProfile(next?.profile||null);const kind=searchParams.get("kind");setSelected(kind==="bazi"||kind==="numerology"?kind:resolveDailyKind(next?.mode||"tarot",next?.profile.birthTime,readDailyKindChoice()));setRefresh(x=>x+1);};
  update();
  window.addEventListener("focus",update);
  window.addEventListener("storage",update);
  window.addEventListener(DAILY_PROFILE_EVENT,update);
  return()=>{window.removeEventListener("focus",update);window.removeEventListener("storage",update);window.removeEventListener(DAILY_PROFILE_EVENT,update);};
 },[chartHash,searchParams]);
 useEffect(()=>{
  if(!profile?.birthDate)return;
  if((kind!=="bazi"&&!/^zh/i.test(locale))||(kind==="bazi"&&!profile?.birthTime))return;
  let cancelled=false;
  setEngineReady(Boolean((window as Window & {Solar?:unknown}).Solar&&(kind!=="bazi"||window.CrewFortuneBaZi)));
  void ensureFortuneServices().then(()=>{if(!cancelled){setEngineReady(true);setLoadFailure(false);}}).catch(()=>{if(!cancelled){setEngineReady(Boolean((window as Window & {Solar?:unknown}).Solar));setLoadFailure(true);}});
  return ()=>{cancelled=true;};
 },[kind,profileHash,locale,refresh,profile?.birthDate,profile?.birthTime]);
 const card=useMemo(()=>{
  if(!clientReady||!ready||!profile?.birthDate)return null;
  const cached=readCachedDaily(date,kind,profileHash);
  // Cache is a stable card, but strings must always match the active language.
  if(cached?.card&&cached.card.kind===kind&&cached.card.date===date&&
     cached.locale===locale&&cached.copyRevision===DAILY_COPY_REVISION&&cached.card.artSrc&&(!/^zh/i.test(locale)||!!cached.card.almanac))return cached.card;
  const result=buildDailyCard({kind,profile,localDate:date,lang:locale});
  if("status" in result)return result;
  saveCachedDaily(result,profileHash,undefined,locale);
  return result;
 },[clientReady,ready,profileHash,profile,kind,date,locale,engineReady,refresh]);
 useEffect(()=>{if(card&&!("status" in card))rememberDailyView(date);},[card,date]);
 if(!clientReady||!ready)return <section className="fortune-daily panel" aria-busy="true"><p>{t("loading")}</p></section>;
 if(!profile?.birthDate&&!chartHash&&readDailyProfiles(true).length===0){
  const copy=fortuneHomeCopy(locale);
  return <section className="fortune-daily panel" aria-label={t("today")}>
   <div className="fortune-home-today-top"><time dateTime={date}>{new Intl.DateTimeFormat(locale,{month:"long",day:"numeric",weekday:"long"}).format(new Date(date+"T12:00:00"))}</time><small>{copy.general}</small></div>
   <p className="fortune-home-today-line">{copy.todayText}</p>
   <div className="fortune-home-chips">
    <span className="fortune-home-chip good">{zh?"宜":t("doLabel")} · {copy.good}</span>
    <span className="fortune-home-chip avoid">{zh?"忌":t("avoidLabel")} · {copy.avoid}</span>
    <span className="fortune-home-chip">{t("luckyColor")} · {copy.color}</span>
   </div>
  </section>;
 }
 if(!profile?.birthDate)return <section className="fortune-daily panel">
  <span className="kicker">Koolo FORTUNE · {t("today")}</span><h2>{t("emptyTitle")}</h2>
  <p>{t("emptyDescription")}</p>{readDailyProfiles(true).length>0?(onBooks?<a className="btn" href="#daily-profiles" onClick={openDailyProfiles}>{t("profiles.title")} <Arrow/></a>:<Link className="btn" to="/fortune/purchases#daily-profiles">{t("profiles.title")} <Arrow/></Link>):<Link className="btn" to="/fortune/reading?mode=tarot">{t("addBirthday")} <Arrow/></Link>}
 </section>;
 function changeKind(next:DailyKind){
  if(next==="bazi"&&!profile?.birthTime)return;
  setSelected(saveDailyKind(next));
  // Keep the visible tab in the URL, so refreshing a home deep link preserves a manual switch.
  const updated=new URLSearchParams(searchParams);updated.set("kind",next);
  setSearchParams(updated,{replace:true});
 }
 const full=card&&!("status" in card)?card:null;
 const unavailable=card&&"status" in card?card:null;
 return <section className="fortune-daily panel" aria-label={t("today")} data-daily-kind={kind}>
  <div className="fortune-daily-top">
   <div className="fortune-daily-identity">
    <span className="kicker">✦ {t("today")}</span>
    <small><time dateTime={date}>{date}</time> · {dailyProfileName(profileHash,t(kind))}</small>
   </div>
   {onBooks?<a href="#daily-profiles" className="text-button fortune-daily-manage" onClick={openDailyProfiles}>{t("profiles.title")}</a>:<Link className="text-button fortune-daily-manage" to="/fortune/purchases#daily-profiles">{t("profiles.title")}</Link>}
  </div>
  <div className="fortune-daily-kind" role="group" aria-label={t("selectKind")}>
   <button type="button" className={kind==="numerology"?"active":""} aria-pressed={kind==="numerology"} onClick={()=>changeKind("numerology")}>{t("numerology")}</button>
   <button type="button" className={kind==="bazi"?"active":""} aria-pressed={kind==="bazi"} disabled={!profile.birthTime} title={!profile.birthTime?t("timeRequired"):undefined} onClick={()=>changeKind("bazi")}>{t("bazi")}</button>
  </div>
  {!profile.birthTime&&<small className="fortune-daily-help">{t("timeRequired")}</small>}
  {full?<>
   <div className="fortune-daily-summary">
    <h2>{full.headline}</h2>
    <p>{full.theme}</p>
    <div className="fortune-home-chips">
     <p className="fortune-home-chip good"><strong>{zh?"宜":t("doLabel")}</strong> · {full.do[0]}</p>
     <p className="fortune-home-chip avoid"><strong>{zh?"忌":t("avoidLabel")}</strong> · {full.avoid}</p>
     <p className="fortune-home-chip"><strong>{t("luckyColor")}</strong> · {full.luckyColor.name} · {full.luckyColor.element}</p>
    </div>
    <p className="fortune-daily-note">{t("disclaimer")}</p>
    {loadFailure&&<p role="alert" className="fortune-daily-help">{t("loadFailed")}</p>}
   </div>
  </>:<p role="status" className="fortune-daily-help">{unavailable?t(unavailable.reason==="birthTime"?"timeRequired":unavailable.reason==="birthDate"?"addBirthday":"loadFailed"):t("loading")}</p>}
 </section>;
}
