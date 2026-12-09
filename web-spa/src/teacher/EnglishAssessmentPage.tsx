import {useEffect,useRef,useState} from "react";
import {Link} from "react-router-dom";
import {I18nextProvider,useTranslation} from "react-i18next";
import type {i18n as I18n} from "i18next";
import {loadUiLocale} from "../i18n";
import {useLiveSession} from "../live/useLiveSession";
import {GuestLiveStarter} from "../live/GuestLiveStarter";
import {geminiKey,type LiveTurn} from "../lib/runtime";
import {fetchAccountSession,invalidateAccountSession,type AccountSession} from "../lib/accountSession";
import {fetchPaidVoiceStatus} from "../lib/paidVoice";
import {useAssessmentAccount} from "./useAssessmentAccount";
import type {GuestTrialGrant} from "../lib/guestTrial";
import {useTeacherStore} from "../store/teacherStore";
import {getTeacherProfile} from "./teacherProfiles";
import {TeacherAvatar} from "./TeacherAvatar";
import {normalizeLiveVoice,voiceIdentityPrompt} from "../live/voiceIdentity";
import {loadCoursePlacement,placementSummary} from "./coursePlacement";
import {getPersonalMemoryEpoch,personalMemoryEnabled} from "./studentMemory";
import {saveEnglishAssessment,type EnglishAssessmentResult} from "./englishAssessmentResult";
import {EnglishAssessmentSummary} from "./EnglishAssessmentSummary";
import {ASSESSMENT_SECONDS,ASSESSMENT_TOOL,ASSESSMENT_TOOL_NAME,assessmentSecondsLeft,assessmentClosingAction,validateAssessmentProposal,verifiedAssessment,assessmentEvidence,hasAssessmentEvidence,assessmentQuoteOptions,assessmentLiveInstruction,assessmentFinalRequestDue} from "../live/englishAssessment.mjs";
import {FriendCallBubbleList} from "../friends/FriendCallBubbleList";
import "../friends/friendCall.css";
import "./teacherCall.css";
import "./englishAssessment.css";
const POLICY="You are an English speaking interviewer, not a tutor, during a five-minute assessment. Never end the interview early just because you have an estimate. The application controls the clock. Follow the timed closing instructions, never speak over a learner, and do not introduce a new question after the final-question signal. Speak ONLY English. Ask one concise open question at a time, with no translations, corrections, model answers, answer choices, hints or praise about level. Start with an everyday question suited to the quiz clues if available; explore past experiences, future plans, reasons and viewpoints, adapting to actual independent responses. If the learner struggles, simplify in English without supplying an answer. Use the assessment tool silently after enough independent answers and update with later evidence. Application checkpoint and final instructions require a tool call before any spoken response. Use only exact evidence from completed learner answers; after a rejected final tool call, repair the result before saying goodbye. The tool complete flag never controls call timing. Never speak the assessment or teach during the interview. Never count your own words, copied answers, noise or other languages. Quiz clues are tentative recognition evidence, not speaking ability. No certified level or pronunciation claims.";
const OPENING="Begin the English assessment now. Give a brief English introduction and ask one open everyday question. Never supply a sample answer.";
type Proposal=NonNullable<ReturnType<typeof validateAssessmentProposal>>;
export default function EnglishAssessmentPage(){
 const {loading,account,failed}=useAssessmentAccount();
 if(loading)return <main className="session-shell" lang="en"><p role="status">Checking membership…</p></main>;
 if(!account?.user)return <main className="session-shell" lang="en"><section className="panel"><h1>English assessment</h1><p>{failed?"Unable to verify your membership. Please try again.":"Sign in to access your personalized English assessment."}</p><Link className="btn primary" to="/account?returnTo=%2Fteacher%2Flive%3Fintent%3Dassessment">Sign in</Link><Link className="btn secondary" to="/learn">Back to learning</Link></section></main>;
 return <MemberEnglishAssessment key={account.user.id} account={account}/>;
}
function MemberEnglishAssessment({account}:{account:AccountSession}){
 const {i18n}=useTranslation();
 const profileId=useTeacherStore(s=>s.teacherProfile),voice=useTeacherStore(s=>s.voice);
 const profile=getTeacherProfile(profileId);
 const [english,setEnglish]=useState<I18n|null>(null);
 const [started,setStarted]=useState(false),[unavailable,setUnavailable]=useState(false);
 const [access,setAccess]=useState<"checking"|"ready"|"insufficient"|"unavailable">("checking");
 const [closing,setClosing]=useState(false);
 const wrapSent=useRef(false),finalSent=useRef(false),graceUntil=useRef(0),activeSpeech=useRef(false),lastSpeechAt=useRef(0);
 const checkpointSentAt=useRef(0),checkpointAttempts=useRef(0),finalSentAt=useRef(0),finalAttempts=useRef(0),finalVerified=useRef(false);
 const [finalizing,setFinalizing]=useState(false);
 const byok=Boolean(geminiKey());
 useEffect(()=>{let active=true;
  if(byok){setAccess("ready");return}
  const free=account.freeVoiceTime;
  if(!free||free.status!=="ready"||free.reservedSeconds!==0){setAccess("unavailable");return}
  if(free.availableSeconds>=ASSESSMENT_SECONDS){setAccess("ready");return}
  void fetchPaidVoiceStatus().then(paid=>{if(active)setAccess(free.availableSeconds+(paid?.availableSeconds??0)>=ASSESSMENT_SECONDS?"ready":"insufficient")});
  return()=>{active=false};
 },[account,byok]);
 const [remaining,setRemaining]=useState(ASSESSMENT_SECONDS),[ending,setEnding]=useState(false);
 const [outcome,setOutcome]=useState<{result:EnglishAssessmentResult|null;saved:boolean;reason?:"insufficient"|"unverified";evidence?:{turns:number;words:number}}|null>(null);
 const proposals=useRef<Proposal[]>([]),deadline=useRef(0),finished=useRef(false),stopping=useRef(false),epoch=useRef(0);
 const lastTurns=useRef<LiveTurn[]>([]),verifiedCheckpoint=useRef<Proposal|null>(null);
 const [placement]=useState(()=>{const answers=loadCoursePlacement("英文",personalMemoryEnabled());return answers?"[Tentative objective quiz observations; not a speaking score] "+JSON.stringify(placementSummary(answers)):""});
 useEffect(()=>{let active=true;
  void loadUiLocale("en").then(()=>{if(active)setEnglish(i18n.cloneInstance({lng:"en",fallbackLng:"en"}))}).catch(()=>{if(active)setUnavailable(true)});
  return()=>{active=false};
 },[i18n]);
 useEffect(()=>{document.body.className="teacher-theme session-page";return()=>{document.body.className=""}},[]);
 const live=useLiveSession({
  pageKey:"teacher",title:"English assessment",sessionKind:"teacher",promptRoleId:profileId,promptMode:"english-assessment",
  recoveryCaptionScope:"english-assessment:"+profileId,language:"英文",nativeLanguage:"en",
  system:POLICY+"\n"+placement+voiceIdentityPrompt("teacher",profileId,"英文")+"\n"+POLICY,
  languageDirective:POLICY,openingPrompt:OPENING,voice:normalizeLiveVoice(voice),protectOpening:true,
  persistHistory:false,teacherReport:false,trackSpeakingLevel:false,learningFeedback:false,
  teacherVisual:{mode:"assessment",policy:"",fallbackPolicy:""},
  tools:[{functionDeclarations:[ASSESSMENT_TOOL]}],
  onToolCall:call=>{
   if(call.name!==ASSESSMENT_TOOL_NAME||finished.current)return {ok:false,error:"assessment-inactive"};
   const value=validateAssessmentProposal(call.args);
   const evidence=assessmentQuoteOptions(lastTurns.current);
   if(!value)return {ok:false,error:"invalid-assessment",instruction:"Use the required fields and exactly three different verbatim learner excerpts.",evidence};
   // Tool calls can arrive before the current spoken exchange is committed.
   // Keep a provisional proposal and re-validate it when the turn completes.
   const verified=verifiedAssessment([value],lastTurns.current);
   if(verified){
    verifiedCheckpoint.current=value;
    proposals.current=[...proposals.current.filter(p=>verifiedAssessment([p],lastTurns.current)),value].slice(-6);
    if(finalSent.current)finalVerified.current=true;
    return {ok:true,verified:true};
   }
   // During finalization only completed turns count; give exact repair anchors.
   if(finalSent.current)return {ok:false,error:"unverified-evidence",instruction:"Repair now using three distinct exact excerpts from completed learner turns. Do not ask another question or announce a grade.",evidence};
   proposals.current=[...proposals.current,value].slice(-12);
   return {ok:true,verified:false,pending:true};
  },
  onSessionStart:()=>{epoch.current=getPersonalMemoryEpoch();proposals.current=[];lastTurns.current=[];verifiedCheckpoint.current=null;checkpointSentAt.current=0;checkpointAttempts.current=0;finalSentAt.current=0;finalAttempts.current=0;finalVerified.current=false},
  onInputSpeech:()=>{lastSpeechAt.current=performance.now()},
  onObservedExchange:turn=>{lastTurns.current=[...lastTurns.current,turn];lastSpeechAt.current=0;
   // Keep at least one verified checkpoint even if subsequent proposals fail.
   const valid=proposals.current.filter(p=>verifiedAssessment([p],lastTurns.current));
   if(valid.length){verifiedCheckpoint.current=valid.at(-1)??verifiedCheckpoint.current;proposals.current=[...valid,...proposals.current.filter(p=>!valid.includes(p)).slice(-5)].slice(-12)}
  }
 });
 const stop=live.stop;
 const stopRef=useRef(stop);stopRef.current=stop;
 const finalize=(turns:LiveTurn[])=>{
  if(finished.current)return;finished.current=true;
  const result=verifiedAssessment(proposals.current,turns)??(verifiedCheckpoint.current?verifiedAssessment([verifiedCheckpoint.current],turns):null);
  const evidence=assessmentEvidence(turns);
  const reason=result?undefined:hasAssessmentEvidence(turns)?"unverified":"insufficient";
  const saved=Boolean(result&&saveEnglishAssessment(result,personalMemoryEnabled()&&getPersonalMemoryEpoch()===epoch.current));
  proposals.current=[];lastTurns.current=[];verifiedCheckpoint.current=null;setOutcome({result,saved,reason,evidence});setEnding(false);
 };
 const finalizeRef=useRef(finalize);finalizeRef.current=finalize;
 const finish=async()=>{
  if(stopping.current||finished.current)return;stopping.current=true;setEnding(true);
  try{const item=await stopRef.current();finalizeRef.current(item?.turns?.length?item.turns:lastTurns.current)}
  catch{finalizeRef.current(lastTurns.current)}
 };
 const finishRef=useRef(finish);finishRef.current=finish;
 const ready=live.state==="listening"||live.state==="speaking";
 const liveRef=useRef(live);liveRef.current=live;
 activeSpeech.current=live.state==="speaking"||live.voicePhase==="hearing"||live.voicePhase==="processing"||performance.now()-lastSpeechAt.current<1200&&lastSpeechAt.current>0;
 useEffect(()=>{
  if(ready&&!deadline.current)deadline.current=performance.now()+ASSESSMENT_SECONDS*1000;
  if(!deadline.current||outcome)return;
  const tick=()=>{
   if(stopping.current||finished.current)return;
   const now=performance.now(),left=assessmentSecondsLeft(deadline.current,now),current=liveRef.current;
   const busy=activeSpeech.current||lastSpeechAt.current>0&&now-lastSpeechAt.current<1200;
   setRemaining(left);
   if(left<=30)setClosing(true);
   // Reserve time for a verified checkpoint, then explicitly request the final
   // assessment on the SAME Live connection. Never use a model flag to hang up.
   // Avoid sending new guidance over learner speech or ongoing AI playback.
   if(left>0&&current.state==="listening"&&!busy){
    const action=assessmentClosingAction(left,wrapSent.current,finalSent.current);
    const segmentLeft=current.guestMode?current.guestSecondsLeft:left;
    const canSend=segmentLeft>2;
    if(canSend&&assessmentFinalRequestDue(left,now,finalSentAt.current,finalAttempts.current,finalVerified.current)){
     if(current.sendControl(assessmentLiveInstruction("final",lastTurns.current))){
      finalSent.current=true;wrapSent.current=true;finalSentAt.current=now;finalAttempts.current++;setFinalizing(true);
     }
    }else if(canSend&&action==="wrap"){
     if(current.sendControl("[ASSESSMENT WRAP-UP] Thirty seconds remain. Do not start a new topic. Allow the learner to finish their final answer. Do not say goodbye or ask a new question; await the application's final assessment instruction."))wrapSent.current=true;
    }else if(canSend&&left>30&&left<=120&&hasAssessmentEvidence(lastTurns.current)&&!verifiedCheckpoint.current&&!verifiedAssessment(proposals.current,lastTurns.current)&&checkpointAttempts.current<3&&(checkpointAttempts.current===0||now-checkpointSentAt.current>=5000)){
     if(current.sendControl(assessmentLiveInstruction("checkpoint",lastTurns.current))){checkpointSentAt.current=now;checkpointAttempts.current++}
    }
   }
   if(left!==0)return;
   // A small grace period is available only when the current metered segment
   // has enough time left (or BYOK). Never extend the server's hard deadline.
   if(!graceUntil.current&&busy&&(!current.guestMode||current.guestSecondsLeft>16))graceUntil.current=now+15000;
   if(!busy||!graceUntil.current||now>=graceUntil.current||current.guestMode&&current.guestSecondsLeft<=1)void finishRef.current();
  };
  const leave=()=>{if(document.visibilityState==="hidden")void finishRef.current()};
  tick();const timer=window.setInterval(tick,200),hardStop=window.setTimeout(()=>void finishRef.current(),Math.max(0,deadline.current+15000-performance.now()));
  document.addEventListener("visibilitychange",leave);
  return()=>{window.clearInterval(timer);window.clearTimeout(hardStop);document.removeEventListener("visibilitychange",leave)};
 },[ready,outcome]);
 useEffect(()=>{
  if(!started||stopping.current||finished.current)return;
  if(live.state==="ended"||live.state==="error")finalizeRef.current(live.turns.length?live.turns:lastTurns.current);
 },[started,live.state,live.turns]);
 const begin=async(grant?:GuestTrialGrant)=>{
  if(started||finished.current||access!=="ready")return;
  if(!grant){try{invalidateAccountSession();const fresh=await fetchAccountSession();if(fresh.user?.id!==account.user?.id){setUnavailable(true);return}}catch{setUnavailable(true);return}}
  if(grant&&grant.teacherVisual!=="assessment"){setUnavailable(true);return}
  setStarted(true);await live.start(grant);
 };
 const clock=[Math.floor(remaining/60),remaining%60].map(n=>String(n).padStart(2,"0")).join(":");
 if(outcome)return <main className="session-shell"><EnglishAssessmentSummary result={outcome.result} saved={outcome.saved} reason={outcome.reason} evidence={outcome.evidence} showActions/></main>;
 return <><header className="app-header" lang="en"><div className="shell inner"><Link className="back-btn" to="/learn" aria-label="Back to learning" onClick={e=>{if(started){e.preventDefault();void finish()}}}>‹</Link><strong>English assessment</strong><span role="timer" aria-label="Assessment time remaining" style={{fontVariantNumeric:"tabular-nums"}}>{clock}</span></div></header>
 <main className="session-shell teacher-call-page friend-live-page english-assessment-page" lang="en">
  <section className="live-stage teacher-live-stage friend-phone-stage">
   <div className="live-identity"><div className="teacher-live-avatar"><TeacherAvatar profile={profile}/></div><h1>{profile.name}</h1><p>English only · 5 minutes</p></div>
   {!started?<div className="english-assessment-entry"><p className="english-assessment-intro">Answer independently in English. No translations, hints or suggested replies. Your initial result appears after the call. Please allow five minutes of voice time. The last 30 seconds are reserved for finishing your answer and verifying your assessment.</p>{unavailable?<p role="alert">Assessment is currently unavailable. Please return and try again.</p>:access==="checking"?<p role="status">Checking voice balance…</p>:access==="unavailable"?<p role="alert">Unable to verify voice balance. Please try again.</p>:access==="insufficient"?<><p role="status">You need at least 5 minutes of available voice time to start.</p><Link className="btn secondary" to="/me/voice-credits">Voice balance</Link><Link className="btn secondary" to="/learn">Back to learning</Link></>:byok?<button className="btn primary" onClick={()=>void begin()}>Start assessment</button>:english?<I18nextProvider i18n={english}><GuestLiveStarter role="teacher" allowPaid teacherVisual="assessment" onGrant={begin}/></I18nextProvider>:<p role="status">Loading assessment…</p>}</div>:<>
    <p className="english-assessment-status" role="status">{ending?"Finishing assessment…":finalizing?"Verifying your English assessment · Please wait":closing?"Finishing the interview · Please complete your last answer":ready?live.state==="speaking"?"Interviewer is speaking":"Listening": "Connecting…"}</p>
    <FriendCallBubbleList name={profile.name} turns={live.captionTurns} input={live.input} output={live.output}
     source="en" nativeLanguage="en" speaking={live.state==="speaking"}
     translationRows={[]} historicalTranslations={new Map()} translationEnabled={false} needTranslation={false}
     suggestions={[]} suggestionsEnabled={false} waitingText="Waiting for your interviewer…"
     youLabel="You" recognizingLabel="Listening" recognizedLabel="Recognized" translateStatus={()=>""}/>
    <div className="teacher-call-voice-dock english-assessment-controls">
     <button className="btn secondary" disabled={!ready||ending} onClick={live.toggleMute}>{live.muted?"Unmute microphone":"Mute microphone"}</button>
     <button className="btn primary" disabled={ending} onClick={()=>void finish()}>Finish assessment</button>
    </div>
   </>}
  </section>
 </main></>
}
