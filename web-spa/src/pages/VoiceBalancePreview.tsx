import {useEffect,useState} from "react";
import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import type {AccountSession} from "../lib/accountSession";
import {fetchGuestTrialConfig,resolveGuestVoiceAccess,type GuestTrialConfig} from "../lib/guestTrial";
import {formatPaidVoiceTime} from "../lib/voiceHistory.mjs";

/** Read-only, on-demand detail; never request a grant or show guessed seconds. */
export function VoiceBalancePreview({session,paidSeconds,paidDetail,nextExpiry}:{session:AccountSession|null;paidSeconds:number|null;paidDetail?:string;nextExpiry?:number}){
 const {t,i18n}=useTranslation(["home","common"]);
 const label=(key:string)=>t("sectionHubs.me.groups."+key);
 const locale=i18n.resolvedLanguage||i18n.language;
 const zh=/^zh(?:-|$)/i.test(locale);
 const [config,setConfig]=useState<GuestTrialConfig|null>(null);
 useEffect(()=>{let active=true;void fetchGuestTrialConfig().then(value=>{if(active)setConfig(value)}).catch(()=>{if(active)setConfig({enabled:false})});return()=>{active=false}},[]);
 const access=session&&config?.enabled&&config.meteredVoice?resolveGuestVoiceAccess(config,session,false):null;
 const remaining=access?.remaining;
 return <div className="crew-voice-balance-preview">
  <div><span>{label("credits")}</span><strong>{paidSeconds!==null?formatPaidVoiceTime(paidSeconds,locale):paidDetail??label("loading")}</strong></div>
  {nextExpiry!==undefined&&<small>{zh?"最近到期":"Next expiry"}：{new Intl.DateTimeFormat(locale,{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Taipei"}).format(new Date(nextExpiry*1000))} (UTC+8){nextExpiry*1000-Date.now()<=7*86400000?(zh?" · 即將到期":" · Expiring soon"):""}</small>}
  {typeof remaining==="number"&&<div><span>{t("common:guestTrial.dailyTime")}</span><strong>{formatPaidVoiceTime(remaining,locale)}</strong><small>{t("common:guestTrial.dailyReset")}</small></div>}
  {!session||session.user?<Link className="btn primary" to="/me/voice-credits">{/^zh(?:-|$)/i.test(locale)?locale==="zh-CN"?"购买语音时间与额度记录":"購買語音時間與額度紀錄":"Buy voice time & credit history"}</Link>:<Link className="btn primary" to="/account">{label("signIn")}</Link>}
 </div>;
}
