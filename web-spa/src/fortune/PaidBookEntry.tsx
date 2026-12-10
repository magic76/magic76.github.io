import {fortuneUxText} from "./fortuneJourneyI18n";
import{useEffect,useState}from"react";
import{createPortal}from"react-dom";
import{Link}from"react-router-dom";
import{useTranslation}from"react-i18next";
import type{FortuneMode}from"./types";
import{buildPaidBookFacts}from"./paidBookFacts";
import"./paidBookEntry.css";
import {trackUsageEvent} from "../analytics/usage";
import {useCommerceOffer} from "../analytics/useCommerceOffer";

type Config={enabled:boolean;loggedIn:boolean};
const labels:Record<FortuneMode,[string,string]>={bazi:["八字專屬一生命書","BaZi life book"],tarot:["塔羅生命靈數命書","Tarot life-path book"],vedic:["印度星盤命書","Vedic chart book"]};

export function PaidBookEntry({mode,result}:{mode:FortuneMode;result:any}){
 const{t,i18n}=useTranslation("fortune"),zh=/^zh(?:-|$)/i.test(i18n.resolvedLanguage||i18n.language);
 const journeyT=(key:string)=>t("journey."+key,{defaultValue:fortuneUxText(i18n.resolvedLanguage||i18n.language,key)});
 const copy=(a:string,b:string)=>zh?a:b;
 const[config,setConfig]=useState<Config|null>(null),[error,setError]=useState("");
 useEffect(()=>{
  const controller=new AbortController();
  void fetch("/api/fortune/book-checkout?mode="+encodeURIComponent(mode),{credentials:"same-origin",cache:"no-store",signal:controller.signal})
   .then(async response=>{
    if(!response.ok)throw Error("unavailable");
    const data=await response.json() as Config;
    if(!controller.signal.aborted)setConfig(data);
   }).catch(()=>{if(!controller.signal.aborted)setConfig(null)});
  return()=>controller.abort();
 },[mode]);
 const offer=mode;
 const offerRef=useCommerceOffer(Boolean(config?.enabled),offer);
 const purchase=()=>{
  if(!config?.enabled||!config.loggedIn)return;
  trackUsageEvent("commerce_buy_click",offer);
  setError("");
  const facts=buildPaidBookFacts(mode,result);
  if(!facts){setError(copy("命盤資料不完整，請重新計算後再試。","The chart data is incomplete. Recalculate and try again."));return}
  const form=document.createElement("form");
  form.method="POST";form.action="/api/fortune/book-checkout";form.acceptCharset="UTF-8";
  const fields:[string,string][]=[["mode",mode],["id",crypto.randomUUID()],["facts",JSON.stringify(facts)],["locale",i18n.resolvedLanguage||i18n.language||"zh-TW"]];
  for(const [name,value] of fields){const input=document.createElement("input");input.type="hidden";input.name=name;input.value=value;form.appendChild(input)}
  document.body.appendChild(form);form.submit();
 };
 if(!config?.enabled)return null;
 const [title,english]=labels[mode];
 const lightTarget=mode==="bazi"&&typeof document!=="undefined"?document.getElementById("fortune-book-light-slot"):null;
 return <>{lightTarget&&createPortal(<aside className="fortune-paid-book-light"><div><strong>{journeyT("bookPrice")}</strong><p>{journeyT("bookValue")}</p></div><button className="btn secondary" type="button" onClick={()=>{const target=document.getElementById("fortune-reading-services");target?.focus({preventScroll:true});target?.scrollIntoView({block:"start"})}}>{journeyT(config.loggedIn?"bookAction":"bookLogin")}</button></aside>,lightTarget)}<section ref={offerRef} className="fortune-paid-book-entry" aria-label={copy(title,english)}>
  <div className="fortune-paid-book-entry-copy">
   <div className={"fortune-paid-book-cover "+mode} aria-hidden="true"><small>KOOLO</small><strong>{mode==="tarot"?"◇":mode==="vedic"?"✺":"✦"}</strong></div>
   <div><h3>{copy(title,english)}</h3>
   <p>{copy("25 章個人化解讀 · PDF 命書","25 personalized chapters · PDF book")}</p></div>
  </div>
  {config.loggedIn?
   <button type="button" className="btn" onClick={purchase}>{copy("購買命書 NT$99","Buy book · NT$99")}</button>:
   <Link className="btn secondary" to="/account" onClick={()=>trackUsageEvent("commerce_login_click",offer)}>{copy("登入後購買 NT$99","Sign in to buy · NT$99")}</Link>}
  {error&&<p className="fortune-paid-book-entry-error" role="alert">{error}</p>}
 </section></>;
}
