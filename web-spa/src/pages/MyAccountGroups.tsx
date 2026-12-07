import {useEffect,useState,type ReactNode} from "react";
import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {internationalLearningCopy} from "../i18n/internationalLearningCopy";
import {Arrow} from "../components/Arrow";
import {Icon,type IconName} from "../components/Icon";
import {KooloAdminEntry} from "./KooloAdminEntry";
import {fetchAccountSession,type AccountSession} from "../lib/accountSession";
import {formatVoiceTime} from "../lib/guestTrial";
import {useGuestTrialQuota} from "../lib/useGuestTrialQuota";
import {useClientReady} from "../lib/useClientReady";
import {geminiKey,geminiVerified} from "../lib/runtime";
import "./myAccountGroups.css";

type RowItem={to:string;title:string;icon:IconName};
function AccountRow({to,icon,title,detail,children}:{to:string;icon:IconName;title:string;detail?:string;children?:ReactNode}){
 return <Link className="koolo-account-row" to={to}>
  <Icon name={icon}/><span className="koolo-account-label">{title}{detail&&<small className="koolo-account-detail">{detail}</small>}</span>
  {children&&<span className="koolo-account-value">{children}</span>}<Arrow direction="chevron-right" size={16}/>
 </Link>;
}
// UI rollout only: keep direct account-owned history routes and server authorization unchanged.
const PAID_ACCOUNT_FEATURES_PUBLIC=false;
function PaidAccountRows(){
 const {t}=useTranslation("home");
 const label=(key:string)=>t("sectionHubs.me.groups."+key);
 return <>
  <AccountRow to="/me/voice-credits" icon="mic" title={label("credits")}/>
  <AccountRow to="/me/orders" icon="history" title={label("orders")}/>
 </>;
}
export function MyAccountGroups({items}:{items:RowItem[]}){
 const {t,i18n}=useTranslation(["home","common"]);
 const label=(key:string)=>t("sectionHubs.me.groups."+key);
 const ready=useClientReady();
 const quota=useGuestTrialQuota(!ready);
 const [session,setSession]=useState<AccountSession|null>(null);
 useEffect(()=>{
  let active=true;
  let revision=0;
  const refresh=()=>{
   const current=++revision;
   void fetchAccountSession().then(value=>{if(active&&current===revision)setSession(value)})
    .catch(()=>{if(active&&current===revision)setSession(null)});
  };
  const visible=()=>{if(document.visibilityState==="visible")refresh()};
  refresh();
  document.addEventListener("visibilitychange",visible);
  window.addEventListener("crew:guest-trial-used",refresh);
  return()=>{active=false;document.removeEventListener("visibilitychange",visible);window.removeEventListener("crew:guest-trial-used",refresh)};
 },[]);
 const detail=quota.meteredVoice
  ?quota.remaining!==null?t("common:guestTrial.dailyTime")+" · "+formatVoiceTime(quota.remaining)+" / "+formatVoiceTime(quota.limit??0):t("common:guestTrial.checking")
  :session?.user
  ?session.trial?t("common:guestTrial.memberRemaining",{count:Math.max(0,session.trial.limit-session.trial.used),limit:session.trial.limit}):t("common:auth.signedIn")
  :session?.enabled?t("common:auth.choose"):undefined;
 const keyStatus=ready?geminiVerified()?t("common:auth.byokActive"):geminiKey()?t("common:auth.byokPending"):t("common:auth.byokSetup"):undefined;
 function row(item:RowItem){return <AccountRow key={item.to} {...item}/>}
 return <>
  <div className="koolo-account-list koolo-account-identity">
   <AccountRow to="/account" icon="profile" title={session?.user?.name||t("common:auth.account")} detail={detail}/>
  </div>
  {quota.meteredVoice&&<div className="koolo-account-list"><AccountRow to="/me/voice-credits" icon="mic" title={label("credits")} detail={quota.remaining!==null?t("common:guestTrial.dailyTime")+" · "+formatVoiceTime(quota.remaining):t("common:guestTrial.checking")}/></div>}
  <section className="koolo-account-group"><h2>{label("content")}</h2><div className="koolo-account-list">
   {items.filter(item=>item.to!=="/settings").map(row)}
  </div></section>
  <section className="koolo-account-group"><h2>{label("support")}</h2><div className="koolo-account-list">
   <AccountRow to="/account#settings-gemini" icon="sparkles" title={t("common:auth.byokTitle")} detail={keyStatus}/>
   {items.filter(item=>item.to==="/settings").map(row)}
   <AccountRow to="/purchase-info" icon="book" title={internationalLearningCopy(i18n.resolvedLanguage||i18n.language)?.pricing??(/^zh(?:-|$)/i.test(i18n.resolvedLanguage||i18n.language)?"服務與收費":"Services & pricing")}/>
  </div></section>
  {PAID_ACCOUNT_FEATURES_PUBLIC&&<section className="koolo-account-group"><h2>{label("payments")}</h2><div className="koolo-account-list"><PaidAccountRows/></div></section>}
  <KooloAdminEntry>{!PAID_ACCOUNT_FEATURES_PUBLIC&&(quota.meteredVoice?<AccountRow to="/me/orders" icon="history" title={label("orders")}/>:<PaidAccountRows/>)}</KooloAdminEntry>
 </>;
}
