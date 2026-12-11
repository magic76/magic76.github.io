import {fetchAccountSession} from "../lib/accountSession";
import {useEffect,useRef,useState} from "react";
import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {GuestVoiceLimitNotice} from "../live/GuestVoiceLimitNotice";
import {formatVoiceTime,resolveGuestVoiceAccess,requiresGuestVoiceVerification,fetchGuestTrialConfig,invalidateGuestTrialConfig,GUEST_DISCUSSION_ENDPOINT,type GuestDiscussionGrant} from "../lib/guestTrial";
import {useGuestTextChallenge} from "../live/guestTextChallenge";
import {guestStartDeadline} from "../live/guestMicRetry";
import {fetchPaidVoiceStatus,requestPaidVoiceGrant} from "../lib/paidVoice";

type Phase="checking"|"ready"|"login"|"exhausted"|"full"|"unavailable";
export function GuestDiscussionStarter({disabled,onBusy,onGrant,sceneRoles,sceneZh=false,startLabel}:{disabled:boolean;onBusy:(value:boolean)=>void;onGrant:(grant:GuestDiscussionGrant,ctx:AudioContext)=>Promise<void>;sceneRoles?:2|3;sceneZh?:boolean;startLabel?:string}){
 const {t}=useTranslation(["common","lesson"]);
 const [phase,setPhase]=useState<Phase>("checking");
 const [unavailableReason,setUnavailableReason]=useState<"service"|"capability"|"balance"|"reserved">("service");
 const [siteKey,setSiteKey]=useState("");
 const [member,setMember]=useState(false);
 const [meteredVoice,setMeteredVoice]=useState(false),[meteredAdmin,setMeteredAdmin]=useState(false);
 const [remaining,setRemaining]=useState<number|null>(null);
 const [limit,setLimit]=useState<number|null>(null);
 const [busy,setBusy]=useState(false);
 const [paidStart,setPaidStart]=useState(false);
 const [notice,setNotice]=useState("");
 const [refresh,setRefresh]=useState(0);
 const alive=useRef(false);
 const pending=useRef<AbortController|null>(null);
 const {host,requested,waitForChallenge}=useGuestTextChallenge(Boolean(siteKey),phase,siteKey);
 useEffect(()=>{
  alive.current=true;
  const controller=new AbortController();
  void (async()=>{
   const config=await fetchGuestTrialConfig();
   if(controller.signal.aborted)return;
   if(!config.enabled||!config.siteKey){setUnavailableReason("service");setPhase("unavailable");return}
   if(config.discussionSeconds!==180||sceneRoles&&(!config.meteredVoice||config.roleSceneMaxRoles!==3)){setUnavailableReason("capability");setPhase("unavailable");return}
   setUnavailableReason("balance");
   // Do not downgrade a member to anonymous after an auth transport error.
   const account=await fetchAccountSession();
   if(controller.signal.aborted)return;
   const access=resolveGuestVoiceAccess(config,account,false);
   setMeteredVoice(config.meteredVoice===true);setMeteredAdmin(config.meteredAdmin===true);setMember(access.member);setRemaining(access.remaining);setLimit(access.limit);
   if(access.phase==="login"){setPhase("login");return}
   const balance=config.meteredAdmin?config.voiceTime:access.member?account.freeVoiceTime:config.voiceTime;
   if(sceneRoles&&access.remaining===0&&(balance?.reservedSeconds??0)>0){setUnavailableReason("reserved");setPhase("unavailable");return}
   const paid=sceneRoles&&access.member&&access.phase==="exhausted"?await fetchPaidVoiceStatus():null;
   if(controller.signal.aborted)return;
   setPaidStart(paid?.canStart===true);
   setSiteKey(requiresGuestVoiceVerification(config,access.member)?config.siteKey:"");setPhase(paid?.canStart===true?"ready":access.phase);
  })().catch(()=>{if(!controller.signal.aborted)setPhase("unavailable")});
  const visibility=()=>{if(document.hidden)pending.current?.abort()};
  const hide=()=>pending.current?.abort();
  document.addEventListener("visibilitychange",visibility);
  window.addEventListener("pagehide",hide);
  return()=>{alive.current=false;controller.abort();pending.current?.abort();document.removeEventListener("visibilitychange",visibility);window.removeEventListener("pagehide",hide)};
 },[refresh,sceneRoles]);
 async function begin(){
  if(disabled||phase!=="ready"||pending.current)return;
  const controller=new AbortController();pending.current=controller;
  setBusy(true);onBusy(true);setNotice("");
  let ctx:AudioContext|undefined,handedOff=false;
  try{
   // Unlock output on the actual Start click; listening doesn't require a mic.
   ctx=new AudioContext();
   await guestStartDeadline(ctx.resume(),10000,"audio");
   if(ctx.state!=="running"||controller.signal.aborted||document.hidden)throw Error("Audio unavailable");
   if(paidStart&&sceneRoles){
    const grant=await requestPaidVoiceGrant({sceneRoles});
    if(controller.signal.aborted||!alive.current||document.hidden)return;
    if(!grant||grant.seconds>180||grant.partnerToken!==grant.token.slice(0,-1)+"1"||sceneRoles===3&&grant.thirdToken!==grant.token.slice(0,-1)+"2")throw Error("Invalid scene grant");
    handedOff=true;await onGrant(grant as GuestDiscussionGrant,ctx);return;
   }
   const challengeToken=siteKey?await waitForChallenge():undefined;
   if(controller.signal.aborted||document.hidden)return;
   let authTicket="";
   if(member){
    const response=await guestStartDeadline(fetch(meteredAdmin?"/api/voice/metered":"/api/auth/guest-ticket",{method:"POST",credentials:"same-origin",cache:"no-store",signal:controller.signal,headers:{"content-type":"application/json"},body:"{}"}),20000,"ticket",undefined,()=>controller.abort());
    if(response.status===401){setPhase("login");return}
    if(!response.ok)throw Error("Ticket unavailable");
    const proof=await response.json();
    if(typeof proof.ticket!=="string"||!proof.ticket)throw Error("Ticket unavailable");
    authTicket=proof.ticket;
   }
   if(controller.signal.aborted||document.hidden)return;
   const result=await guestStartDeadline((async()=>{
    const response=await fetch(GUEST_DISCUSSION_ENDPOINT,{method:"POST",cache:"no-store",signal:controller.signal,headers:{"content-type":"application/json"},body:JSON.stringify({...(challengeToken?{challengeToken}:{}),...(sceneRoles?{sceneRoles}:{}),...(meteredVoice?{meteredVoice:true,...(!sceneRoles?{discussionAuxiliary:true}:{}),...(meteredAdmin?{meteredAdmin:true}:{})}:{}),...(authTicket?{authTicket}:{})})});
    const data=await response.json();return {response,data};
   })(),20000,"discussion",undefined,()=>controller.abort());
   if(controller.signal.aborted||!alive.current||document.hidden)return;
   const {response,data}=result;
   if(!response.ok){
    if(data.code==="ALREADY_USED"){setPhase("exhausted");setRemaining(0)}
    else if(data.code==="DAILY_LIMIT")setPhase("full");
    else if(data.code==="SIGNIN_REQUIRED")setPhase("login");
    else if(!siteKey&&(data.error==="Verification required"||data.code==="VERIFY_REQUIRED")){invalidateGuestTrialConfig();setPhase("checking");setRefresh(count=>count+1)}
    else setNotice(t("lesson:aiTalk.guestStartFail"));
    return;
   }
   if((meteredVoice?(data.meteredVoice!==true||!Number.isInteger(data.seconds)||data.seconds<1||data.seconds>180):data.seconds!==180)||typeof data.model!=="string"||typeof data.token!=="string"||typeof data.partnerToken!=="string"||!data.token||!data.partnerToken||data.token===data.partnerToken||!Number.isFinite(Date.parse(data.expiresAt))||!Number.isFinite(Date.parse(data.issuedAt))||(!meteredVoice&&Date.parse(data.expiresAt)-Date.parse(data.issuedAt)!==190000)||Boolean(data.member)!==member)throw Error("Invalid paired grant");
   if(sceneRoles&&(!data.token.startsWith("koolo-relay-v1.")||data.partnerToken!==data.token.slice(0,-1)+"1"||sceneRoles===3&&data.thirdToken!==data.token.slice(0,-1)+"2"))throw Error("Invalid scene grant");
   invalidateGuestTrialConfig();
   window.dispatchEvent(new Event("crew:guest-trial-used"));
   if(data.auxiliaryToken!==undefined&&(sceneRoles||!meteredVoice||data.auxiliaryToken!==data.token.slice(0,-1)+"2"))throw Error("Invalid discussion auxiliary grant");
   handedOff=true;await onGrant(data as GuestDiscussionGrant,ctx);
  }catch{if(alive.current)setNotice(t("lesson:aiTalk.guestNetwork"))}
  finally{
   if(!handedOff&&ctx&&ctx.state!=="closed")void ctx.close().catch(()=>{});
   pending.current=null;
   if(alive.current){setBusy(false);onBusy(false)}
  }
 }
 return <section className="ai-talk-guest-start" aria-label={t("lesson:aiTalk.guestLabel")}>
  {!sceneRoles&&phase!=="exhausted"&&phase!=="full"&&<><strong>{t("lesson:aiTalk.guestTitle")}</strong>
  {!meteredVoice&&<p>{t("lesson:aiTalk.guestQuota")}</p>}
  {remaining!==null&&<p>{meteredVoice?t("guestTrial.dailyTime")+" · "+formatVoiceTime(remaining)+" / "+formatVoiceTime(limit??0):t(member?"guestTrial.memberRemaining":"guestTrial.remaining",{count:remaining,limit})}</p>}</>}
  {phase==="checking"&&<p role="status">{t("lesson:aiTalk.guestChecking")}</p>}
  {phase==="ready"&&<><button className="btn ai-talk-start" type="button" disabled={disabled||busy} onClick={()=>void begin()}>{busy?t("lesson:aiTalk.guestPreparing"):startLabel??t("lesson:aiTalk.join")}</button>{requested&&<div ref={host} aria-label={t("lesson:aiTalk.guestVerify")}/>}</>}
  {phase==="login"&&<p role="status"><Link to="/account">{t("lesson:aiTalk.guestLogin")}</Link></p>}
  {(phase==="exhausted"||phase==="full")&&<GuestVoiceLimitNotice phase={phase} member={member} dailyQuota limit={meteredVoice?null:limit}/>}
  {phase==="unavailable"&&<p role="status">{sceneRoles?({
   service:sceneZh?"暫時無法取得語音服務設定，請重新檢查。":"Voice service configuration is temporarily unavailable. Check again.",
   capability:sceneZh?"語音服務目前不支援多人演出，請稍後再試。":"The voice service does not currently support multi-role scenes. Try again later.",
   balance:sceneZh?"暫時無法確認通話額度，請重新檢查。":"The voice balance could not be verified. Check again.",
   reserved:sceneZh?"通話額度仍有保留，請重新檢查。":"Voice time is still reserved. Check the balance again."
  }[unavailableReason]):t("lesson:aiTalk.guestUnavailable")}</p>}
  {(phase==="unavailable"||phase==="full"||phase==="exhausted")&&<button className="btn secondary" type="button" disabled={busy} onClick={()=>{invalidateGuestTrialConfig();setPhase("checking");setRefresh(n=>n+1)}}>{t("lesson:aiTalk.guestRefresh")}</button>}
  {notice&&<p role="status">{notice}</p>}
  {(phase==="exhausted"||phase==="full"||phase==="unavailable")&&<Link className="btn secondary" to="/account?returnTo=%2Flab%2Fai-talk#settings-gemini">{t("auth.byokSetup")}</Link>}
 </section>;
}
