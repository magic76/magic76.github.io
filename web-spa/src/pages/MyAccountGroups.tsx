import {lazy,Suspense,useEffect,useState,type ReactNode} from "react";
import {QuickDialog} from "../components/QuickDialog";
import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {internationalLearningCopy} from "../i18n/internationalLearningCopy";
import {Arrow} from "../components/Arrow";
import {Icon,type IconName} from "../components/Icon";
import {KooloAdminEntry} from "./KooloAdminEntry";
import {fetchAccountSession,type AccountSession} from "../lib/accountSession";
import {formatPaidVoiceTime} from "../lib/voiceHistory.mjs";
import {useClientReady} from "../lib/useClientReady";
import {geminiKey,geminiVerified} from "../lib/runtime";
import "./myAccountGroups.css";

const GeminiConnectionPanel=lazy(()=>import("./GeminiConnectionPanel").then(m=>({default:m.GeminiConnectionPanel})));
const VoiceBalancePreview=lazy(()=>import("./VoiceBalancePreview").then(m=>({default:m.VoiceBalancePreview})));

function AccountRow({to,icon,title,detail,children,onOpen}:{to:string;icon:IconName;title:string;detail?:string;children?:ReactNode;onOpen?:()=>void}){
 const content=<><Icon name={icon}/><span className="koolo-account-label">{title}{detail&&<small className="koolo-account-detail">{detail}</small>}</span>
  {children&&<span className="koolo-account-value">{children}</span>}<Arrow direction="chevron-right" size={16}/></>;
 if(onOpen)return <button type="button" className="koolo-account-row" aria-haspopup="dialog" onClick={onOpen}>{content}</button>;
 return <Link className="koolo-account-row" to={to}>{content}</Link>;
}
// UI rollout only: keep direct account-owned history routes and server authorization unchanged.
const PAID_ACCOUNT_FEATURES_PUBLIC=false;
export function MyAccountGroups(){
 const {t,i18n}=useTranslation(["home","common"]);
 const label=(key:string)=>t("sectionHubs.me.groups."+key);
 const ready=useClientReady();
 const [session,setSession]=useState<AccountSession|null>(null),[sessionFailed,setSessionFailed]=useState(false);
 const [dialog,setDialog]=useState<"credits"|"key"|null>(null),[walletRevision,setWalletRevision]=useState(0);
 const [balance,setBalance]=useState<{owner:string;seconds:number|null;nextExpiry?:number}|null>(null);
 useEffect(()=>{
  let active=true;
  let revision=0;
  let controller:AbortController|undefined;
  const refresh=()=>{
   controller?.abort();setSessionFailed(false);
   const current=++revision,request=new AbortController();
   controller=request;
   const valid=()=>active&&current===revision&&!request.signal.aborted;
   void fetchAccountSession().then(async value=>{
    if(!valid())return;
    setSession(value);
    const owner=value.user?.id;
    if(!owner){setBalance(null);return}
    setBalance(previous=>previous?.owner===owner?previous:null);
    try{
     const response=await fetch("/api/voice/credits",{credentials:"same-origin",cache:"no-store",signal:request.signal});
     if(!response.ok)throw Error("Wallet unavailable");
     const data=await response.json() as {unit?:string;availableSeconds?:number;expiringBatches?:{expiresAt:number;availableSeconds:number}[]};
     const seconds=data.availableSeconds;
     if(data.unit!=="seconds"||typeof seconds!=="number"||!Number.isSafeInteger(seconds)||seconds<0)throw Error("Invalid wallet");
     const nextExpiry=data.expiringBatches?.[0]?.expiresAt;
     if(valid())setBalance({owner,seconds,...(typeof nextExpiry==="number"&&Number.isSafeInteger(nextExpiry)&&nextExpiry>0?{nextExpiry}:{})});
    }catch{if(valid())setBalance({owner,seconds:null})}
   }).catch(()=>{if(valid()){setSession(null);setBalance(null);setSessionFailed(true)}});
  };
  const visible=()=>{if(document.visibilityState==="visible")refresh()};
  refresh();
  document.addEventListener("visibilitychange",visible);
  window.addEventListener("crew:guest-trial-used",refresh);
  return()=>{active=false;controller?.abort();document.removeEventListener("visibilitychange",visible);window.removeEventListener("crew:guest-trial-used",refresh)};
 },[walletRevision]);
 const accountTitle=session?.user?.name||(session?.enabled&&!session.user?t("common:auth.choose"):t("common:auth.account"));
 const detail=session?.user?t("common:auth.signedIn"):undefined;
 const ownBalance=session?.user&&balance?.owner===session.user.id?balance:null;
 const creditDetail=!session?(sessionFailed?label("unavailable"):undefined):!session.user?label("signIn"):!ownBalance?label("loading"):ownBalance.seconds===null?label("unavailable"):undefined;
 const creditSeconds=ownBalance?.seconds??null;
 const keyStatus=ready?geminiVerified()?t("common:auth.byokActive"):geminiKey()?t("common:auth.byokPending"):t("common:auth.byokSetup"):undefined;
 return <>
  <div className="koolo-account-list koolo-account-identity">
   <AccountRow to="/account" icon="profile" title={accountTitle} detail={detail}/>
   <AccountRow to="/me/voice-credits" icon="mic" title={label("credits")} onOpen={()=>{setSession(null);setBalance(null);setSessionFailed(false);setDialog("credits");setWalletRevision(n=>n+1)}}>{creditSeconds!==null?formatPaidVoiceTime(creditSeconds,i18n.resolvedLanguage||i18n.language):creditDetail}</AccountRow>
  </div>
  <section className="koolo-account-group"><h2>{label("support")}</h2><div className="koolo-account-list">
   <AccountRow to="/account#settings-gemini" icon="sparkles" title={t("common:auth.byokTitle")} detail={keyStatus} onOpen={()=>setDialog("key")}/>
   <AccountRow to="/settings" icon="settings" title={t("common:nav.settings")}/>
   <AccountRow to="/purchase-info" icon="book" title={internationalLearningCopy(i18n.resolvedLanguage||i18n.language)?.pricing??(/^zh(?:-|$)/i.test(i18n.resolvedLanguage||i18n.language)?"服務與收費":"Services & pricing")}/>
   <AccountRow to="/feedback?from=%2Fme" icon="chat" title={t("common:contact.feedback")}/>
   <a className="koolo-account-row" href="mailto:cs@koolo.app"><Icon name="mail"/><span className="koolo-account-label">{t("common:contact.label")}<small className="koolo-account-detail">cs@koolo.app</small></span><Arrow direction="chevron-right" size={16}/></a>
  </div></section>
  {PAID_ACCOUNT_FEATURES_PUBLIC&&<section className="koolo-account-group"><h2>{label("payments")}</h2><div className="koolo-account-list"><AccountRow to="/me/orders" icon="history" title={label("orders")}/></div></section>}
  <KooloAdminEntry>{!PAID_ACCOUNT_FEATURES_PUBLIC&&<AccountRow to="/me/orders" icon="history" title={label("orders")}/>}</KooloAdminEntry>
  {dialog&&<QuickDialog title={dialog==="credits"?label("credits"):t("common:auth.byokTitle")} onClose={()=>setDialog(null)}>
   <Suspense fallback={<p role="status">{label("loading")}</p>}>
    {dialog==="credits"?<VoiceBalancePreview session={session} paidSeconds={creditSeconds} paidDetail={creditDetail} nextExpiry={ownBalance?.nextExpiry}/>:<div className="crew-key-dialog-content"><GeminiConnectionPanel section="key"/></div>}
   </Suspense>
  </QuickDialog>}
 </>;
}
