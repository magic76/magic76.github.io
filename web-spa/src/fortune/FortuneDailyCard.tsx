import {Arrow} from "../components/Arrow";
import {useEffect,useMemo,useState} from "react";
import {Link,useSearchParams} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {ensureFortuneServices} from "../lib/runtime";
import {useClientReady} from "../lib/useClientReady";
import {useRouteNamespace} from "../i18n/useRouteNamespace";
import {buildDailyCard,dailyProfileHash,localDateKey,type DailyKind} from "./dailyCard";
import {DAILY_COPY_REVISION,readCachedDaily,readDailyKindChoice,resolveDailyKind,saveDailyKind,saveCachedDaily,readDailyCompletionStreak,isDailyCompleted,completeDailyExploration,recentDailyExplorations} from "./dailyStore";
import {FortuneReturnTomorrow} from "./FortuneReturnTomorrow";
import {rememberDailyView} from "../pages/dailyReturn";

import {readDailyProfiles,chooseDailyProfile,dailyProfileLabel,DAILY_PROFILE_EVENT} from "./dailyProfileSelection";
import type {FortuneProfile} from "./types";
import "./dailyCard.css";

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
 const [streak,setStreak]=useState(()=>readDailyCompletionStreak());
 const [refresh,setRefresh]=useState(0);
 const [completed,setCompleted]=useState(false);
 const profileHash=useMemo(()=>profile?dailyProfileHash(profile):"",[profile]);
 const kind:DailyKind=selected==="bazi"&&profile?.birthTime?"bazi":"numerology";
 const locale=i18n.resolvedLanguage||i18n.language;
 useEffect(()=>{
  const update=()=>{const next=chooseDailyProfile(readDailyProfiles(),chartHash);setProfile(next?.profile||null);const kind=searchParams.get("kind");setSelected(kind==="bazi"||kind==="numerology"?kind:resolveDailyKind(next?.mode||"tarot",next?.profile.birthTime,readDailyKindChoice()));setRefresh(x=>x+1);};
  update();
  window.addEventListener("focus",update);
  window.addEventListener("storage",update);
  window.addEventListener(DAILY_PROFILE_EVENT,update);
  return()=>{window.removeEventListener("focus",update);window.removeEventListener("storage",update);window.removeEventListener(DAILY_PROFILE_EVENT,update);};
 },[chartHash,searchParams]);
 useEffect(()=>{
  if((kind!=="bazi"&&!/^zh/i.test(locale))||(kind==="bazi"&&!profile?.birthTime))return;
  let cancelled=false;
  setEngineReady(Boolean((window as Window & {Solar?:unknown}).Solar&&(kind!=="bazi"||window.CrewFortuneBaZi)));
  void ensureFortuneServices().then(()=>{if(!cancelled){setEngineReady(true);setLoadFailure(false);}}).catch(()=>{if(!cancelled){setEngineReady(Boolean((window as Window & {Solar?:unknown}).Solar));setLoadFailure(true);}});
  return ()=>{cancelled=true;};
 },[kind,profileHash,locale,refresh]);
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
 useEffect(()=>{
  setCompleted(Boolean(profileHash&&isDailyCompleted(date,kind,profileHash)));
  setStreak(readDailyCompletionStreak());
 },[date,kind,profileHash]);
 if(!clientReady||!ready)return <section className="fortune-daily panel" aria-busy="true"><p>{t("loading")}</p></section>;
 if(!profile?.birthDate)return <section className="fortune-daily panel">
  <span className="kicker">Koolo FORTUNE · {t("today")}</span><h2>{t("emptyTitle")}</h2>
  <p>{t("emptyDescription")}</p>{readDailyProfiles(true).length>0?<a className="btn" href="#daily-profiles" onClick={openDailyProfiles}>{t("profiles.title")} <Arrow/></a>:<Link className="btn" to="/fortune/reading?mode=tarot">{t("addBirthday")} <Arrow/></Link>}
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
 const days=profileHash?recentDailyExplorations(date,kind,profileHash):[];
 function finishToday(){
  if(!full||completed)return;
  setStreak(completeDailyExploration(date,kind,profileHash));
  setCompleted(true);
 }
 return <section className="fortune-daily panel" aria-label={t("today")} data-daily-kind={kind}>
  <div className="fortune-daily-top">
   <div className="fortune-daily-identity">
    <span className="kicker">✦ {t("today")}</span>
    <small><time dateTime={date}>{date}</time> · {dailyProfileLabel({hash:profileHash,profile,mode:kind==="bazi"?"bazi":"tarot"},locale,t(kind))}</small>
   </div>
   <a href="#daily-profiles" className="text-button fortune-daily-manage" onClick={openDailyProfiles}>{t("profiles.title")}</a>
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
    <p><strong>{t("doLabel")}</strong> · {full.do[0]}</p>
    <p className="fortune-daily-help"><strong>{t("avoidLabel")}</strong> · {full.avoid}</p>
    <button type="button" className="fortune-daily-reveal" disabled={completed} onClick={finishToday}>{completed?"✓ "+t("completed"):t("markComplete")}</button>
   </div>
   <details className="fortune-daily-details">
    <summary>{t("moreDetails")}</summary>
     <div className="fortune-daily-advice"><div><strong>{t("doLabel")}</strong><ul>{full.do.map((x,i)=><li key={i}>{x}</li>)}</ul></div><div><strong>{t("avoidLabel")}</strong><p>{full.avoid}</p></div></div>
     <div className="fortune-daily-color"><span className="fortune-daily-swatch" style={{backgroundColor:full.luckyColor.hex}} aria-hidden="true"/><div><small>{t("luckyColor")}</small><strong>{full.luckyColor.name} · {full.luckyColor.element}</strong></div></div>
     <details className="fortune-daily-basis"><summary>{t("basisLabel")}</summary><ul>{full.basis.map((x,i)=><li key={i}>{x}</li>)}</ul></details>
     {/^zh/i.test(locale)&&full.almanac&&<div className="fortune-daily-almanac"><strong>{t("almanacLabel")}</strong><p>宜：{full.almanac.yi.join("、")||"—"}</p><p>忌：{full.almanac.ji.join("、")||"—"}</p>{full.almanac.chong&&<p>沖：{full.almanac.chong}</p>}</div>}
     <p className="fortune-daily-note">{t("disclaimer")}</p>
    {loadFailure&&<p role="alert" className="fortune-daily-help">{t("loadFailed")}</p>}
    {streak.streak>0&&<p className="fortune-daily-streak">✦ {t("streak",{count:streak.streak})}</p>}
    <div className="fortune-daily-week"><span>{t("recentDays")}</span>
     <div className="fortune-daily-week-dots">{days.map(item=><span key={item.date} title={item.date} className={item.completed?"done":""} aria-label={item.date+" · "+t(item.completed?"completed":"notCompleted")}>{item.completed?"✦":"·"}</span>)}</div>
    </div>
    <FortuneReturnTomorrow card={full}/>
    <div className="fortune-daily-actions">
     <Link className="btn small" to={full.deepLink}>{t("fullReading")} <Arrow/></Link>
    </div>
   </details>
  </>:<p role="status" className="fortune-daily-help">{unavailable?t(unavailable.reason==="birthTime"?"timeRequired":unavailable.reason==="birthDate"?"addBirthday":"loadFailed"):t("loading")}</p>}
 </section>;
}
