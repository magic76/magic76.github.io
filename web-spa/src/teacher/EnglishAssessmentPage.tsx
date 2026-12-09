import {useEffect,useRef,useState} from "react";
import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {useLiveSession} from "../live/useLiveSession";
import {GuestLiveStarter,type PreparedGuestAccess} from "../live/GuestLiveStarter";
import {geminiKey,preloadLiveResources,type LiveTurn} from "../lib/runtime";
import {fetchAccountSession,invalidateAccountSession,type AccountSession} from "../lib/accountSession";
import {fetchPaidVoiceStatus} from "../lib/paidVoice";
import {fetchGuestTrialConfig,type GuestTrialGrant} from "../lib/guestTrial";
import {useTeacherStore} from "../store/teacherStore";
import {getTeacherProfile} from "./teacherProfiles";
import {TeacherAvatar} from "./TeacherAvatar";
import {normalizeLiveVoice,voiceIdentityPrompt} from "../live/voiceIdentity";
import {loadCoursePlacement,placementSummary} from "./coursePlacement";
import {getPersonalMemoryEpoch,personalMemoryEnabled} from "./studentMemory";
import {saveEnglishAssessment,type EnglishAssessmentResult} from "./englishAssessmentResult";
import {EnglishAssessmentSummary} from "./EnglishAssessmentSummary";
import {ASSESSMENT_SECONDS,ASSESSMENT_TOOL,ASSESSMENT_TOOL_NAME,assessmentSecondsLeft,validateAssessmentProposal,verifiedAssessment,assessmentEvidence,hasAssessmentEvidence,assessmentQuoteOptions,assessmentLiveInstruction,assessmentFinalRequestDue,ASSESSMENT_INTERVIEW_SECONDS,ASSESSMENT_BUFFER_SECONDS,assessmentInterviewSecondsLeft,assessmentShouldFinish,assessmentComprehensionOptions} from "../live/englishAssessment.mjs";
import {FriendCallBubbleList} from "../friends/FriendCallBubbleList";
import "../friends/friendCall.css";
import "./teacherCall.css";
import "./englishAssessment.css";
const POLICY="You are an English speaking interviewer, not a tutor, during a four-minute interview with up to one additional minute for finalization. Never end before the final application instruction just because you have an estimate. The application controls the clock. Follow the timed closing instructions, never speak over a learner, and do not introduce a new question after the final-question signal. Speak ONLY English. Ask exactly one concise open question per actual learner answer, then wait silently for the learner to speak. Never ask a second question, repeat a question, fill a pause, or treat application control messages or tool acknowledgments as learner speech. After the initial greeting, no new spoken interview question is allowed without a new actual learner answer. Ask questions with no translations, corrections, model answers, answer choices, hints or praise about level. Start with an everyday question suited to the quiz clues if available; explore past experiences, future plans, reasons and viewpoints, adapting to actual independent responses. If the learner struggles, simplify in English without supplying an answer. During the normal reply to the third independent learner answer (once there are at least 20 English words), call the assessment tool silently before asking the next question. Update the estimate in later normal learner-response turns as evidence grows. After a tool response, speak only if you still owe the one response to the actual learner answer; if you already asked a question, wait silently. The final application instruction requires a tool call before any closing sentence. Use only exact evidence from completed learner answers; after a rejected final tool call, repair the result before saying goodbye. The tool complete flag never controls call timing. Never speak the assessment or teach during the interview. Never count your own words, copied answers, noise or other languages. Quiz clues are tentative recognition evidence, not speaking ability. Use two of the first three interview questions for short spoken comprehension tasks (e.g. state a simple everyday detail and ask about it in the same utterance); ask one question at a time, no hints or supplied answers. Accept brief or numeric answers for comprehension without penalizing answer length. Evaluate pronunciation and fluency from actual learner audio only; never from text. Assess listening as conversational understanding, not an independent listening test since captions may be visible. Use unassessed for any dimension without sufficient evidence. No certified level or acoustic measurement claims.";
const OPENING="Begin the English assessment now. Give one brief English introduction and ask one open everyday question, then wait silently until the learner answers. Never supply a sample answer.";
type Proposal=NonNullable<ReturnType<typeof validateAssessmentProposal>>;
export default function EnglishAssessmentPage(){
 const {t}=useTranslation("teacher",{keyPrefix:"englishAssessment"});
 const byok=Boolean(geminiKey());
 const [preparation,setPreparation]=useState<{account:AccountSession|null;failed:boolean;prepared?:PreparedGuestAccess}|null>(null);
 useEffect(()=>{let active=true;
  preloadLiveResources();
  const accountRequest=fetchAccountSession();
  const configRequest=byok?Promise.resolve(null):fetchGuestTrialConfig();
  const paidRequest=accountRequest.then(account=>!byok&&account.user?fetchPaidVoiceStatus():null);
  void Promise.all([accountRequest,configRequest,paidRequest]).then(([account,config,paid])=>{
   if(active)setPreparation({account,failed:false,prepared:config&&account.user?{account,config,paid}:undefined});
  }).catch(()=>{if(active)setPreparation({account:null,failed:true})});
  return()=>{active=false};
 },[byok]);
 if(!preparation)return <main className="session-shell"><p role="status">{t("checkingMember")}</p></main>;
 const {account,failed,prepared}=preparation;
 if(!account?.user)return <main className="session-shell"><section className="panel"><h1>{t("title")}</h1><p>{failed?t("memberFailed"):t("signInRequired")}</p><Link className="btn primary" to="/account?returnTo=%2Fteacher%2Flive%3Fintent%3Dassessment">{t("signIn")}</Link><Link className="btn secondary" to="/learn/plan">{t("back")}</Link></section></main>;
 return <MemberEnglishAssessment key={account.user.id} account={account} prepared={prepared} byok={byok}/>;
}
function MemberEnglishAssessment({account,prepared,byok}:{account:AccountSession;prepared?:PreparedGuestAccess;byok:boolean}){
 const {t}=useTranslation("teacher",{keyPrefix:"englishAssessment"});
 const profileId=useTeacherStore(s=>s.teacherProfile),voice=useTeacherStore(s=>s.voice);
 const profile=getTeacherProfile(profileId);
 const [started,setStarted]=useState(false),[unavailable,setUnavailable]=useState(false);
 const free=account.freeVoiceTime,paid=prepared?.paid;
 const access=byok?"ready":!free||free.status!=="ready"||free.reservedSeconds!==0?"unavailable":free.availableSeconds+(paid?.availableSeconds??0)>=ASSESSMENT_SECONDS?"ready":"insufficient";
 const [closing,setClosing]=useState(false);
 const finalSent=useRef(false),finalTurnComplete=useRef(false),activeSpeech=useRef(false),lastSpeechAt=useRef(0);
 const finalSentAt=useRef(0),finalAttempts=useRef(0),finalVerified=useRef(false);
 const [finalizing,setFinalizing]=useState(false);

 const [remaining,setRemaining]=useState(ASSESSMENT_INTERVIEW_SECONDS),[ending,setEnding]=useState(false);
 const [outcome,setOutcome]=useState<{result:EnglishAssessmentResult|null;saved:boolean;reason?:"insufficient"|"unverified";evidence?:{turns:number;words:number}}|null>(null);
 const proposals=useRef<Proposal[]>([]),deadline=useRef(0),finished=useRef(false),stopping=useRef(false),epoch=useRef(0);
 const lastTurns=useRef<LiveTurn[]>([]),verifiedCheckpoint=useRef<Proposal|null>(null);
 const [placement]=useState(()=>{const answers=loadCoursePlacement("英文",personalMemoryEnabled());return answers?"[Tentative objective quiz observations; not a speaking score] "+JSON.stringify(placementSummary(answers)):""});
 useEffect(()=>{document.body.className="teacher-theme session-page";return()=>{document.body.className=""}},[]);
 const live=useLiveSession({
  pageKey:"teacher",title:t("title"),sessionKind:"teacher",promptRoleId:profileId,promptMode:"english-assessment",
  recoveryCaptionScope:"english-assessment:"+profileId,language:"英文",nativeLanguage:"en",
  system:POLICY+"\n"+placement+voiceIdentityPrompt("teacher",profileId,"英文")+"\n"+POLICY,
  languageDirective:POLICY,openingPrompt:OPENING,voice:normalizeLiveVoice(voice),protectOpening:true,
  persistHistory:false,teacherReport:false,trackSpeakingLevel:false,learningFeedback:false,
  teacherVisual:{mode:"assessment",policy:"",fallbackPolicy:""},
  tools:[{functionDeclarations:[ASSESSMENT_TOOL]}],
  onToolCall:call=>{
   if(call.name!==ASSESSMENT_TOOL_NAME||finished.current)return {ok:false,error:"assessment-inactive"};
   const value=validateAssessmentProposal(call.args);
   const evidence=assessmentQuoteOptions(lastTurns.current),listeningEvidence=assessmentComprehensionOptions(lastTurns.current);
   if(!value)return finalSent.current?{ok:false,error:"invalid-assessment",instruction:"Use the required fields and exactly three different verbatim learner excerpts.",evidence,listeningEvidence}:{ok:true,verified:false,instruction:"Checkpoint not recorded. Do not retry the tool in this learner-response turn. If you owe a spoken answer, give it now, then listen."};
   // Tool calls can arrive before the current spoken exchange is committed.
   // Keep a provisional proposal and re-validate it when the turn completes.
   const verified=verifiedAssessment([value],lastTurns.current);
   if(verified){
    verifiedCheckpoint.current=value;
    proposals.current=[...proposals.current.filter(p=>verifiedAssessment([p],lastTurns.current)),value].slice(-6);
    if(finalSent.current){finalVerified.current=true;return {ok:true,verified:true,instruction:"Final assessment accepted. Say at most one brief goodbye if you have not already said goodbye, then wait silently."}}
    return {ok:true,verified:true,instruction:"Continue only the existing learner-response turn. If a question has already been spoken, wait silently for the learner; do not ask again."};
   }
   // During finalization only completed turns count; give exact repair anchors.
   if(finalSent.current)return {ok:false,error:"unverified-evidence",instruction:"Repair now using three distinct exact excerpts from completed learner turns. Do not ask another question or announce a grade.",evidence,listeningEvidence};
   proposals.current=[...proposals.current,value].slice(-12);
   return {ok:true,verified:false,pending:true,instruction:"Do not start another spoken turn. Finish only the existing learner-response turn, if needed, then wait for a real learner answer."};
  },
  onSessionStart:()=>{epoch.current=getPersonalMemoryEpoch();proposals.current=[];lastTurns.current=[];verifiedCheckpoint.current=null;finalSentAt.current=0;finalAttempts.current=0;finalVerified.current=false;finalSent.current=false;finalTurnComplete.current=false},
  canRecoverAssessmentReply:()=>!finalSent.current&&!stopping.current&&!finished.current&&(!deadline.current||assessmentInterviewSecondsLeft(deadline.current,performance.now())>0),
  onInputSpeech:()=>{lastSpeechAt.current=performance.now()},
  onAssessmentTranscript:turns=>{lastTurns.current=turns;lastSpeechAt.current=0;
   // Keep at least one verified checkpoint even if subsequent proposals fail.
   const valid=proposals.current.filter(p=>verifiedAssessment([p],lastTurns.current));
   if(valid.length){verifiedCheckpoint.current=valid.at(-1)??verifiedCheckpoint.current;proposals.current=[...valid,...proposals.current.filter(p=>!valid.includes(p)).slice(-5)].slice(-12)}
  },
  onVisualTurnComplete:()=>{if(finalSent.current&&finalVerified.current)finalTurnComplete.current=true}
 });
 const stop=live.stop;
 const stopRef=useRef(stop);stopRef.current=stop;
 const finalize=(turns:LiveTurn[])=>{
  if(finished.current)return;finished.current=true;
  const allTurns=turns.length>=lastTurns.current.length?turns:lastTurns.current;
  const result=verifiedAssessment(proposals.current,allTurns)??(verifiedCheckpoint.current?verifiedAssessment([verifiedCheckpoint.current],allTurns):null);
  const evidence=assessmentEvidence(allTurns);
  const reason=result?undefined:hasAssessmentEvidence(allTurns)?"unverified":"insufficient";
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
   setRemaining(assessmentInterviewSecondsLeft(deadline.current,now));
   if(left<=ASSESSMENT_BUFFER_SECONDS)setClosing(true);
   const playbackBusy=current.hasPendingPlayback();
   if(assessmentShouldFinish(left,finalVerified.current,finalTurnComplete.current,busy||playbackBusy)){void finishRef.current();return}
   // At four minutes stop the interview at the first safe turn boundary.
   // No synthetic checkpoint or wrap-up during the four-minute interview.
   if(left>0&&current.state==="listening"&&!busy&&!current.openingProtected&&!playbackBusy){
    const segmentLeft=current.guestMode?current.guestSecondsLeft:left;
    if(segmentLeft>2&&assessmentFinalRequestDue(left,now,finalSentAt.current,finalAttempts.current,finalVerified.current)){
     if(current.sendControl(assessmentLiveInstruction("final",lastTurns.current))){
      finalSent.current=true;finalTurnComplete.current=false;finalSentAt.current=now;finalAttempts.current++;setFinalizing(true);
     }
    }
   }
  };
  const leave=()=>{if(document.visibilityState==="hidden")void finishRef.current()};
  tick();const timer=window.setInterval(tick,200),hardStop=window.setTimeout(()=>void finishRef.current(),Math.max(0,deadline.current-performance.now()));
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
 return <><header className="app-header"><div className="shell inner"><Link className="back-btn" to="/learn/plan" aria-label={t("back")} onClick={e=>{if(started){e.preventDefault();void finish()}}}>‹</Link><strong>{t("title")}</strong><span role="timer" aria-label={t("timeLabel")} style={{fontVariantNumeric:"tabular-nums"}}>{closing?"—":clock}</span></div></header>
 <main className="session-shell teacher-call-page friend-live-page english-assessment-page">
  <section className="live-stage teacher-live-stage friend-phone-stage">
   <div className="live-identity"><div className="teacher-live-avatar"><TeacherAvatar profile={profile}/></div><h1>{profile.name}</h1><p>{t("duration")}</p></div>
   {!started?<div className="english-assessment-entry"><p className="english-assessment-intro">{t("intro")}</p>{unavailable?<p role="alert">{t("unavailable")}</p>:access==="unavailable"?<p role="alert">{t("balanceFailed")}</p>:access==="insufficient"?<><p role="status">{t("insufficientBalance")}</p><Link className="btn secondary" to="/me/voice-credits">{t("balance")}</Link><Link className="btn secondary" to="/learn/plan">{t("back")}</Link></>:byok?<button className="btn primary" onClick={()=>void begin()}>{t("start")}</button>:<GuestLiveStarter role="teacher" allowPaid teacherVisual="assessment" onGrant={begin} preparedAccess={prepared}/>}</div>:<>
    <p className="english-assessment-status" role="status">{ending?t("finishing"):finalizing?t("verifying"):closing?t("closing"):ready?live.state==="speaking"?t("speaking"):live.voicePhase==="processing"||live.voicePhase==="recovering"?t("waiting"):t("listening"): t("connecting")}</p>
    <FriendCallBubbleList name={profile.name} turns={live.captionTurns} input={live.input} output={live.output}
     source="en" nativeLanguage="en" speaking={live.state==="speaking"}
     translationRows={[]} historicalTranslations={new Map()} translationEnabled={false} needTranslation={false}
     suggestions={[]} suggestionsEnabled={false} waitingText={t("waiting")}
     youLabel={t("you")} recognizingLabel={t("listening")} recognizedLabel={t("recognized")} translateStatus={()=>""}/>
    <div className="teacher-call-voice-dock english-assessment-controls">
     <button className="btn secondary" disabled={!ready||ending} onClick={live.toggleMute}>{live.muted?t("unmute"):t("mute")}</button>
     <button className="btn primary" disabled={ending} onClick={()=>void finish()}>{t("finish")}</button>
    </div>
   </>}
  </section>
 </main></>
}
