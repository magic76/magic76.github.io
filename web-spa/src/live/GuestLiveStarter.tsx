import type {GuestLiveStarterProps,WidgetApi} from "./GuestLiveStarterProps";
export type {PreparedGuestAccess} from "./GuestLiveStarterProps";
import {FreeDirectVoiceEntry} from "./FreeDirectVoiceEntry";
import {TEACHER_VOICE_ROUTE} from "../lib/teacherVoiceSignIn";
import {TeacherVoiceSignIn} from "./TeacherVoiceSignIn";
import {fetchAccountSession,type AccountSession} from "../lib/accountSession";
import {useEffect,useRef,useState} from "react";
import {Link,useLocation,useNavigationType} from "react-router-dom";
import {canRetryGuestMicrophone,isGuestVoiceVerificationExpired,guestStartDeadline,guestStartRequest,prepareGuestRuntime} from "./guestMicRetry";
import {clearGuestChallengeHandoff,offerGuestChallengeToken} from "./guestTextChallenge";
import {useTranslation} from "react-i18next";
import {formatPaidVoiceTime} from "../lib/voiceHistory.mjs";
import {ensureLive,preloadLiveResources} from "../lib/runtime";
import {loadCharacterVoices} from "./characterVoices";
import {trackUsageEvent} from "../analytics/usage";
import {GuestVoiceLimitNotice} from "./GuestVoiceLimitNotice";
import {fetchPaidVoiceStatus,requestPaidVoiceGrant} from "../lib/paidVoice";
import {formatVoiceTime,resolveGuestVoiceAccess,requiresGuestVoiceVerification,fetchGuestTrialConfig,invalidateGuestTrialConfig,guestTrialDiscoveryEnabled,GUEST_TOKEN_ENDPOINT,type GuestTrialGrant} from "../lib/guestTrial";

const turnstile=()=> (window as Window&{turnstile?:WidgetApi}).turnstile;
/** Guest start gate in the normal Teacher/Friend UI. Never persists credentials.
 * teacherAuxiliary is the existing wire flag for either role’s silent language assistant. */
export function GuestLiveStarter({onGrant,role,precall=false,focusStartOnVerified=false,linksInNewTab=false,friendMemory=false,learningFeedback=false,teacherVisual,teacherAuxiliary=false,allowPaid=false,memberOnly=false,preparedAccess,wordGame,startLabel,autoStart,confirmStart=false,onTextFallback,friendName}:GuestLiveStarterProps){
 const {t,i18n}=useTranslation(["common","voice"]);
 const zh=/^zh(?:-|$)/i.test(i18n.resolvedLanguage||i18n.language);
 const copy=(a:string,b:string)=>zh?a:b;
 const location=useLocation(),navigation=useNavigationType();
 const teacherDirect=role==="teacher"&&!precall&&!wordGame&&location.pathname.replace(/\/$/,"")+location.search===TEACHER_VOICE_ROUTE;
 const [autoEntry,setAutoEntry]=useState(()=>navigation==="PUSH"&&(location.state?.startVoice===true||Boolean(autoStart?.intent?.())));
 const keySetupTo="/account?returnTo="+encodeURIComponent(location.pathname+location.search)+"#settings-gemini";
 const linkTarget=linksInNewTab?{target:"_blank",rel:"noopener noreferrer"}:{};
 const [micUnavailable,setMicUnavailable]=useState(false);
 const [micPermissionDenied,setMicPermissionDenied]=useState(false);
 const microphoneHelp=()=>t("guestTrial.micSitePermission");
 const [siteKey,setSiteKey]=useState("");
 const verificationRequired=Boolean(siteKey);
 const [signinRequired,setSigninRequired]=useState(false);
 const [dailyQuota,setDailyQuota]=useState(false);
 const [meteredVoice,setMeteredVoice]=useState(false),[meteredAdmin,setMeteredAdmin]=useState(false);
 const [memberSignedIn,setMemberSignedIn]=useState(false);
 const [paidSeconds,setPaidSeconds]=useState(0),[paidStart,setPaidStart]=useState(false);
 const [phase,setPhase]=useState<"checking"|"ready"|"login"|"exhausted"|"full"|"unavailable"|"starting"|"error">("checking");
 const [startStage,setStartStage]=useState<"microphone"|"runtime"|"ticket"|"token"|"session">("microphone");
 const [challenge,setChallenge]=useState("");
 const [verificationFailed,setVerificationFailed]=useState(false);
 const [verificationAttempt,setVerificationAttempt]=useState(0);
 const [message,setMessage]=useState("");
 const [remaining,setRemaining]=useState<number|null>(null);
 const [resumeUntil,setResumeUntil]=useState(0);
 const [quotaLimit,setQuotaLimit]=useState<number|null>(null);
 const [quotaRefresh,setQuotaRefresh]=useState(0);
 const host=useRef<HTMLDivElement|null>(null);
 const startButton=useRef<HTMLButtonElement|null>(null);
 const widget=useRef<string|null>(null);
 const busy=useRef(false);
 const active=useRef(true);
 useEffect(()=>{
  const now=Date.now(),dayMs=86400000,offsetMs=8*3600000;
  const next=Math.floor((now+offsetMs)/dayMs+1)*dayMs-offsetMs;
  const timer=window.setTimeout(()=>setQuotaRefresh(count=>count+1),next-now+1000);
  return()=>window.clearTimeout(timer);
 },[quotaRefresh]);
 useEffect(()=>{
  active.current=true;
  // Fetch only: no microphone, verification, grant, or socket.
  preloadLiveResources();
  // Prepared access is display-only, for the initial mount. Retry/midnight always refreshes.
  const initial=quotaRefresh===0?preparedAccess:undefined;
  const accountRequest=initial?Promise.resolve(initial.account):allowPaid?fetchAccountSession().catch(()=>undefined):null;
  const paidRequest=initial?Promise.resolve(initial.paid):accountRequest?.then(account=>account?.user?fetchPaidVoiceStatus():null);
  void (initial?Promise.resolve(initial.config):fetchGuestTrialConfig()).then(async originalConfig=>{
   if(!active.current)return;
   const config=memberOnly&&!originalConfig.signinRequired?{...originalConfig,signinRequired:true}:originalConfig;
   if(!config.enabled||!config.siteKey||wordGame&&config.meteredVoice!==true){
    if(guestTrialDiscoveryEnabled()){trackUsageEvent("guest_trial_unavailable",role);trackUsageEvent("guest_trial_diagnostic","guest_config_unavailable")}
    setPhase("unavailable");return;
   }
   setSigninRequired(Boolean(config.signinRequired));setDailyQuota(Boolean(config.dailyQuota));setMeteredVoice(config.meteredVoice===true);setMeteredAdmin(config.meteredAdmin===true);
   let account:AccountSession|undefined;
   if(config.memberMetering||config.signinRequired){
    try{account=await (accountRequest??fetchAccountSession());if(!account)throw Error("Session unavailable")}
    catch{
     if(config.signinRequired||config.meteredVoice){if(active.current){trackUsageEvent("guest_trial_unavailable",role);trackUsageEvent("guest_trial_diagnostic","guest_ticket_request_failed");setPhase("unavailable")}return}
     // Preserve optional anonymous access when metering is not mandatory.
    }
   }
   if(!active.current)return;
   const access=resolveGuestVoiceAccess(config,account,true);
   const paid=allowPaid&&config.meteredVoice&&access.member?await paidRequest:null;
   if(!active.current)return;
   setPaidSeconds(paid?.availableSeconds??0);setPaidStart(access.phase==="exhausted"&&paid?.canStart===true);
   setMemberSignedIn(access.member);setRemaining(access.remaining);setQuotaLimit(access.limit);setResumeUntil(access.resumeUntil);
   if(access.phase==="unavailable"){setPhase("unavailable");return}
   if(access.phase==="login"){trackUsageEvent("guest_trial_diagnostic","guest_login_required");setPhase("login");return}
   if(access.phase==="exhausted"&&paid?.canStart!==true){trackUsageEvent("guest_trial_diagnostic","guest_quota_exhausted");setPhase("exhausted");return}
   // Cache public role settings ahead of session setup; never block readiness.
   void loadCharacterVoices();
   trackUsageEvent("guest_trial_entry_view",role);setSiteKey(requiresGuestVoiceVerification(config,access.member)?config.siteKey:"");setPhase("ready");
  }).catch(()=>{if(active.current){if(guestTrialDiscoveryEnabled()){trackUsageEvent("guest_trial_unavailable",role);trackUsageEvent("guest_trial_diagnostic","guest_config_unavailable")}setPhase("unavailable")}});
  return()=>{active.current=false};
 },[quotaRefresh,allowPaid,memberOnly,preparedAccess,wordGame]);
 useEffect(()=>{
  if(!siteKey||phase!=="ready"||paidStart)return;
  let cancelled=false;
  let timeout:number|undefined;
  const clearWait=()=>{if(timeout!==undefined){window.clearTimeout(timeout);timeout=undefined}};
  let failureReported=false;
  const fail=(detail:"guest_verification_script_error"|"guest_verification_render_error"|"guest_verification_challenge_error"|"guest_verification_timeout")=>{
   if(cancelled||!active.current)return;
   clearWait();
   if(!failureReported){failureReported=true;trackUsageEvent("guest_trial_diagnostic",detail)}
   setVerificationFailed(true);setChallenge("");
  };
  const render=()=>{
   if(cancelled||!host.current||widget.current!==null)return;
   const api=turnstile();if(!api)return;
   try{widget.current=api.render(host.current,{
    sitekey:siteKey,action:"crew-guest-trial",language:(document.documentElement?.lang||"zh-TW").toLowerCase(),
    callback:token=>{
     if(cancelled||!active.current)return;
     clearWait();setVerificationFailed(false);setChallenge(token);
     // Preload code only after human verification. A token is issued only
     // after an explicit Start.
     void ensureLive().catch(()=>{/* begin() surfaces retryable load errors. */});
    },
    "expired-callback":()=>{if(!cancelled&&active.current){setVerificationFailed(true);setChallenge("")}},
    "error-callback":()=>fail("guest_verification_challenge_error")
   })}catch{fail("guest_verification_render_error")}
  };
  let script=document.getElementById("crew-guest-turnstile");
  const created=!script;
  if(!script){
   const el=document.createElement("script");el.id="crew-guest-turnstile";
   el.src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
   el.async=true;el.defer=true;script=el;
  }
  const onScriptError=()=>{if(!cancelled&&active.current){script?.remove();fail("guest_verification_script_error")}};
  script.addEventListener("error",onScriptError);
  timeout=window.setTimeout(()=>{if(!turnstile())script?.remove();fail("guest_verification_timeout")},40_000);
  if(turnstile())render();else script.addEventListener("load",render);
  if(created&&!turnstile())document.head.appendChild(script);
  return()=>{
   cancelled=true;clearWait();script?.removeEventListener("load",render);script?.removeEventListener("error",onScriptError);
   if(widget.current!==null){try{turnstile()?.remove(widget.current)}catch{}widget.current=null}
  };
 },[siteKey,phase,verificationAttempt,paidStart]);
 useEffect(()=>{if(focusStartOnVerified&&phase==="ready"&&(!verificationRequired||challenge))startButton.current?.focus({preventScroll:true})},[focusStartOnVerified,phase,challenge,verificationRequired]);
 async function begin(){
  if(busy.current||(!paidStart&&verificationRequired&&!challenge)||(phase!=="ready"&&!(paidStart&&phase==="error"&&micUnavailable)&&!canRetryGuestMicrophone(phase,micUnavailable,challenge,verificationRequired)))return;
  busy.current=true;setMicPermissionDenied(false);setMicUnavailable(false);setPhase("starting");setMessage("");
  if(wordGame||!paidStart||phase==="error")trackUsageEvent("guest_trial_start_click",role);
  trackUsageEvent("guest_trial_diagnostic","guest_voice_start");
  let tokenRequested=false;
  const timingRole=role==="friend"?"friend":location.pathname.replace(/\/+$/,"")==="/teacher/pronunciation"?"reading":"teacher";
  const clock=()=>{try{return timingRole?performance.now():undefined}catch{return undefined}};
  const clickedAt=clock();
  let stageAt=clickedAt;
  const recordAt=(name:string,from:number|undefined)=>{
   if(from!==undefined)try{
    const key="koolo:voice:"+timingRole+":guest-"+name;
    performance.clearMeasures(key);performance.measure(key,{start:from,end:performance.now()});
   }catch{/* Local timing must not change verification. */}
  };
  const recordStage=(name:string)=>{recordAt(name,stageAt);stageAt=clock()};
  let stage:"microphone"|"runtime"|"ticket"|"token"|"session"="microphone";
  setStartStage(stage);
  try{
   // Free starts and explicit microphone retries retain the user gesture.
   // Paid call entry may start automatically; never issue a grant before microphone and runtime are ready.
   if(!navigator.mediaDevices?.getUserMedia)throw new Error("microphone unavailable");
   const stopMic=(mic:MediaStream)=>mic.getTracks().forEach(track=>track.stop());
   // Keep getUserMedia in the click gesture and overlap runtime loading.
   // Both must succeed before any credential can be issued.
   const microphone=guestStartDeadline(navigator.mediaDevices.getUserMedia({audio:true}),30_000,"microphone",stopMic);
   const runtimeAt=clock();
   const runtime=prepareGuestRuntime(async()=>{
    try{await guestStartDeadline(ensureLive(),45_000,"runtime")}
    finally{recordAt("runtime",runtimeAt)}
   });
   const mic=await microphone;
   stopMic(mic);
   if(!active.current)return;
   recordStage(stage);
   stage="runtime";setStartStage(stage);
   const loaded=await runtime;
   if(!active.current)return;
   if(!loaded.ok)throw loaded.error;
   stageAt=clock();
   if(paidStart){
    // Read the current visibility each time: it can change while awaiting the grant.
    const isPageHidden=():boolean=>document.visibilityState==="hidden";
    if(isPageHidden()){setPhase("ready");return}
    stage="token";setStartStage(stage);tokenRequested=true;
    const data=await requestPaidVoiceGrant({role,sessionRecall:!wordGame&&teacherVisual!=="assessment",friendMemory,learningFeedback,teacherVisual:role==="teacher"?teacherVisual:undefined,auxiliary:teacherAuxiliary,wordGame});
    if(!active.current)return;
    // An unused proof does not reserve or charge purchased time.
    if(isPageHidden()){setPhase("ready");return}
    if(!data){setMessage(t("guestTrial.tempUnavailable"));setPhase("error");return}
    recordStage(stage);
    stage="session";setStartStage(stage);try{await onGrant(data);return;}finally{recordStage(stage);recordAt("start-to-session",clickedAt)}
   }
   let authTicket="";
   if(signinRequired||memberSignedIn){
    stage="ticket";setStartStage(stage);
    const {ticketResponse,proof}=await guestStartRequest(async signal=>{
     const ticketResponse=await fetch(meteredAdmin?"/api/voice/metered":"/api/auth/guest-ticket",{
      method:"POST",credentials:"same-origin",cache:"no-store",signal,
      headers:{"content-type":"application/json"},body:"{}"
     });
     const proof=ticketResponse.ok?await ticketResponse.json() as {ticket?:string}:{};
     return {ticketResponse,proof};
    },stage);
    if(!active.current)return;
    recordStage(stage);
    if(!ticketResponse.ok){
     trackUsageEvent("guest_trial_token_failed",role);
     trackUsageEvent("guest_trial_diagnostic",ticketResponse.status===401?"guest_login_required":"guest_ticket_rejected");
     if(active.current){
      if(ticketResponse.status===401)setPhase("login");
      else{setMessage(t("guestTrial.tempUnavailable"));setPhase("error")}
     }
     return;
    }
    if(typeof proof.ticket!=="string"||!proof.ticket)throw Error("Ticket unavailable");
    authTicket=proof.ticket;
   }
   stage="token";setStartStage(stage);tokenRequested=true;
   const {res,data}=await guestStartRequest(async signal=>{
    const res=await fetch(GUEST_TOKEN_ENDPOINT,{method:"POST",cache:"no-store",signal,
     headers:{"content-type":"application/json"},body:JSON.stringify({...(meteredVoice&&!meteredAdmin&&!wordGame&&teacherVisual!=="assessment"?{role,sessionRecall:true}:{}),...(verificationRequired?{challengeToken:challenge}:{}),...(meteredVoice?{meteredVoice:true,...(meteredAdmin?{meteredAdmin:true}:{})}:{}),...(friendMemory?{role,friendMemory:true}:{}),...(learningFeedback?{role,learningFeedback:true}:{}),...(role==="teacher"&&teacherVisual?{role,teacherVisual}:{}),...(teacherAuxiliary?{role,teacherAuxiliary:true}:{}),...(authTicket?{authTicket}:{}),...(wordGame?{role,wordGame}:{})})});
    if(!res.headers.get("content-type")?.includes("application/json"))throw Error("invalid response");
    const data=await res.json() as GuestTrialGrant&{code?:string;error?:string};
    return {res,data};
   },stage);
   if(!active.current)return;
   recordStage(stage);
   if(!res.ok||!data.token||!data.model||!Number.isInteger(data.seconds)||data.seconds<1||data.seconds>300||meteredVoice&&data.meteredVoice!==true||wordGame&&data.wordGame!==wordGame){
    trackUsageEvent("guest_trial_token_failed",role);
    trackUsageEvent("guest_trial_diagnostic",isGuestVoiceVerificationExpired(res.status,data)?"guest_verification_expired":data.code==="SIGNIN_REQUIRED"?"guest_login_required":data.code==="ALREADY_USED"?"guest_quota_exhausted":data.code==="DAILY_LIMIT"?"guest_capacity_limited":"guest_token_rejected");
    if(active.current){
     if(isGuestVoiceVerificationExpired(res.status,data)){setChallenge("");if(!verificationRequired){invalidateGuestTrialConfig();setPhase("checking");setQuotaRefresh(count=>count+1)}else setPhase("ready")}
     else if(data.code==="SIGNIN_REQUIRED")setPhase("login");
     else if(data.code==="ALREADY_USED"){if(paidSeconds>0){setChallenge("");invalidateGuestTrialConfig();setPhase("checking");setQuotaRefresh(count=>count+1)}else setPhase("exhausted")}
     else if(data.code==="DAILY_LIMIT")setPhase("full");
     else{setMessage(t("guestTrial.tempUnavailable"));setPhase("error")}
    }
    return;
   }
   if(active.current){invalidateGuestTrialConfig();stage="session";setStartStage(stage);trackUsageEvent("guest_trial_token_issued",role);window.dispatchEvent(new Event("crew:guest-trial-used"));await onGrant(paidSeconds>0?{...data,paidContinuation:true}:data);recordStage(stage);recordAt("start-to-session",clickedAt)}
  }catch(error){
   if(!active.current)return;
   // Diagnostic metadata only; never log the challenge, token, or raw errors.
   console.warn("[Koolo guest voice startup]",{stage,standalone:window.matchMedia?.("(display-mode: standalone)").matches===true});
   const micTimeout=stage==="microphone"&&error instanceof Error&&error.name==="MicrophoneTimeoutError";
   const denied=stage==="microphone"&&error instanceof DOMException&&error.name==="NotAllowedError";
   const blocked=denied||(stage==="microphone"&&error instanceof DOMException&&error.name==="SecurityError");
   const noMicrophone=stage==="microphone"&&((error instanceof DOMException&&error.name==="NotFoundError")
    ||(error instanceof Error&&error.name==="Error"&&error.message==="microphone unavailable"));
   const micBusy=stage==="microphone"&&error instanceof DOMException&&["NotReadableError","AbortError","TrackStartError"].includes(error.name);
   const micFailed=blocked||noMicrophone||micTimeout||micBusy;
   if(!tokenRequested&&denied)trackUsageEvent("guest_trial_mic_denied",role);
   else if(stage!=="session")trackUsageEvent(tokenRequested?"guest_trial_token_failed":"guest_trial_setup_failed",role);
   // A grant has already been issued in the session stage; do not relabel it a token failure.
   trackUsageEvent("guest_trial_diagnostic",stage==="microphone"?"guest_mic_failed":stage==="runtime"?"guest_runtime_failed":stage==="ticket"?"guest_ticket_request_failed":stage==="token"?"guest_token_request_failed":"guest_session_failed");
   if(micFailed)setMicUnavailable(true);
   if(denied){
    setMicPermissionDenied(true);
    if(active.current){setMessage(t("guestTrial.micDenied"));setPhase("error")}
   }else if(active.current){
    if(blocked||micTimeout)setMicPermissionDenied(true);
    setMessage(micTimeout||micBusy?t("guestTrial.micHelpGeneric"):micFailed?t(noMicrophone?"guestTrial.micNotFound":"guestTrial.micDenied"):t("guestTrial.serviceUnavailable"));
    setPhase("error");
   }
  }finally{busy.current=false}
 }
 // The caller has already explicitly selected Start. Keep verification and paid
 // authorization unchanged; a free grant still goes through begin() exactly once.
 useEffect(()=>{
  if(phase!=="ready"||wordGame||!autoStart||paidStart||confirmStart)return;
  if(teacherDirect&&!autoEntry)return;
  if(verificationRequired&&!challenge)return;
  const startExplicit=()=>{
   if(document.visibilityState==="hidden"||busy.current)return;
   const start=autoStart();
   if(autoEntry)setAutoEntry(false);
   if(start)void begin();
  };
  startExplicit();
  document.addEventListener("visibilitychange",startExplicit);
  return()=>document.removeEventListener("visibilitychange",startExplicit);
 });
 // Only the dedicated paid-enabled call entry can reach paidStart, after the server
 // confirms the member's free time is exhausted and purchased time is available.
 // Do not start in a hidden tab; errors remain explicit retries rather than loops.
 useEffect(()=>{
  if(phase!=="ready"||!paidStart||wordGame||confirmStart)return;
  const startPaid=()=>{if(document.visibilityState!=="hidden")void begin()};
  startPaid();
  document.addEventListener("visibilitychange",startPaid);
  return()=>document.removeEventListener("visibilitychange",startPaid);
 });
 if(allowPaid&&(phase==="checking"||paidStart&&(!confirmStart||phase==="starting")&&(!wordGame||phase==="starting")&&(phase==="ready"||phase==="starting")))return <p className="guest-call-connecting" role="status" aria-live="polite">{t("guestTrial.connecting")}</p>;
 if(!precall&&!wordGame&&memberSignedIn&&!paidStart&&(phase==="starting"||phase==="ready"&&!verificationFailed&&!confirmStart))return <FreeDirectVoiceEntry starting={phase==="starting"} auto={!!autoStart&&autoEntry&&!confirmStart} verify={verificationRequired} proof={challenge} host={host} button={startButton} label={startLabel} start={begin}/>;
 return <div className="notice guest-live-entry" role="region" aria-label={phase==="full"?t("guestTrial.limit"):phase==="exhausted"?t("guestTrial.usedUpTitle"):t(meteredVoice?"guestTrial.title":"guestTrial.homeTitle")}>
  {precall&&!paidStart&&verificationRequired&&(phase==="checking"||phase==="ready"||phase==="starting")&&<p className="friend-precall-steps">{t("voice:friendLive.preCallSteps")}</p>}
  <div style={{display:"grid",gap:10,width:"100%"}}>
   {phase!=="exhausted"&&phase!=="full"&&<><strong>{paidStart?copy("購買時間","Purchased time"):t(meteredVoice?"guestTrial.title":"guestTrial.homeTitle")}</strong>
    {!paidStart&&remaining!==null&&!(resumeUntil>Date.now())&&<p role="status">{meteredVoice?t("guestTrial.dailyTime")+" · "+formatVoiceTime(remaining)+" / "+formatVoiceTime(quotaLimit??0):t(memberSignedIn?"guestTrial.memberRemaining":"guestTrial.remaining",{count:remaining,limit:quotaLimit})}</p>}</>}
   {phase==="checking"&&<p role="status">{t("guestTrial.checking")}</p>}
   {paidSeconds>0&&(phase==="ready"||paidStart&&phase==="starting")&&<p role="status">{copy("餘額","Balance")} · {formatPaidVoiceTime(paidSeconds,i18n.resolvedLanguage||i18n.language)}{!paidStart&&copy("；免費用完後自動接續","; continues after free time")}</p>}
   {phase==="ready"&&<>{!paidStart&&verificationRequired&&<><div ref={host} aria-label="Turnstile verification"/>
    <p className={"friend-precall-verification"+(challenge?" is-verified":"")} role="status" aria-live="polite">{t(challenge?"voice:friendLive.preCallVerified":"voice:friendLive.preCallWaiting")}</p></>}
    <p style={{fontSize:13,lineHeight:1.5,margin:0}}>{t("guestTrial.microphoneNotice")}</p>
    {location.pathname.replace(/\/$/,"")==="/teacher/pronunciation"&&!precall&&verificationRequired&&!challenge&&<p className="crew-verification-hint" role="status">{t("quickWins.verifyFirst")}</p>}
    {paidStart&&!wordGame&&!confirmStart?<p role="status" aria-live="polite">{copy("正在使用購買時間連線…","Connecting with purchased time…")}</p>:autoStart&&!confirmStart&&autoEntry?<p role="status">{t(verificationRequired&&!challenge?"guestTrial.checking":"guestTrial.connecting")}</p>:<button ref={startButton} type="button" className="btn" disabled={!paidStart&&verificationRequired&&!challenge} onClick={()=>void begin()}>{startLabel??(precall?t("voice:friendLive.preCallStart"):t("guestTrial.start"))}</button>}</>}
   {phase==="starting"&&<p role="status">{t(startStage==="microphone"?"guestTrial.startingMic":startStage==="runtime"?"loading":startStage==="ticket"||startStage==="token"?"guestTrial.checking":"guestTrial.connecting")}</p>}
   {phase==="login"&&<><p role="status">{t("guestTrial.signInToTry")}</p>
    <TeacherVoiceSignIn inTeacherCall={role==="teacher"} linkTarget={linkTarget} onSignedIn={()=>{setPhase("checking");setQuotaRefresh(count=>count+1)}}/></>}
   {(phase==="exhausted"||phase==="full")&&<>
    <GuestVoiceLimitNotice phase={phase} member={memberSignedIn} dailyQuota={dailyQuota} limit={meteredVoice?null:quotaLimit} linkTarget={linkTarget}/>
    <Link className="btn secondary" to={keySetupTo} {...linkTarget}>{t("auth.byokSetup")}</Link></>}
   {(phase==="error"||phase==="unavailable")&&<p role={phase==="error"&&micPermissionDenied?"alert":"status"}>{message||t("guestTrial.unavailable")}</p>}
   {phase==="ready"&&verificationFailed&&!challenge&&<p role="status">{t("guestTrial.tempUnavailable")}</p>}
   {(phase==="unavailable"||(phase==="ready"&&verificationFailed&&!challenge))&&<button className="btn secondary" type="button" onClick={()=>{
    if(phase==="ready"){setChallenge("");setVerificationFailed(false);setVerificationAttempt(count=>count+1);return}
    invalidateGuestTrialConfig();setChallenge("");setVerificationFailed(false);setPhase("checking");setQuotaRefresh(count=>count+1);
   }}>{t("guestTrial.retry")}</button>}
   {phase==="error"&&<button className="btn secondary" type="button" onClick={()=>{
    if(canRetryGuestMicrophone(phase,micUnavailable,challenge,verificationRequired)||paidStart&&micUnavailable){void begin();return}
    if(paidStart){invalidateGuestTrialConfig();setPhase("checking");setQuotaRefresh(count=>count+1);return}
    clearGuestChallengeHandoff();setChallenge("");setMicPermissionDenied(false);setMicUnavailable(false);setPhase("ready");
   }}>{t(micUnavailable?"guestTrial.retryMic":"guestTrial.retry")}</button>}
   {phase==="error"&&micPermissionDenied&&<p style={{fontSize:13,lineHeight:1.6,margin:0,overflowWrap:"anywhere"}}>{microphoneHelp()}</p>}
   {role==="friend"&&phase==="error"&&micUnavailable&&onTextFallback&&<button type="button" className="btn secondary friend-precall-text-fallback" onClick={()=>{if(challenge)offerGuestChallengeToken(challenge);onTextFallback()}}>{t("guestTrial.chatByText",{name:friendName||t("guestTrial.aiFriend")})}</button>}
  </div>
 </div>;
}
