import {useEffect,useRef,useState} from "react";
import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {useLiveSession} from "../live/useLiveSession";
import {useAndroidCallBack} from "../runtime/androidBack";
import {GuestLiveStarter,type PreparedGuestAccess} from "../live/GuestLiveStarter";
import {geminiKey,preloadLiveResources,type LiveTurn} from "../lib/runtime";
import {fetchAccountSession,invalidateAccountSession,getAssessmentMemberId,type AccountSession} from "../lib/accountSession";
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
import {selectAssessmentTopics,readAssessmentTopicHistory,rememberAssessmentTopics,assessmentTopicPrompts} from "./englishAssessmentTopics.mjs";
import {ASSESSMENT_SECONDS,ASSESSMENT_TOOL,ASSESSMENT_TOOL_NAME,assessmentSecondsLeft,validateAssessmentProposal,verifiedAssessment,assessmentEvidence,hasAssessmentEvidence,assessmentQuoteOptions,assessmentLiveInstruction,assessmentFinalRequestDue,ASSESSMENT_INTERVIEW_SECONDS,ASSESSMENT_BUFFER_SECONDS,assessmentInterviewSecondsLeft,assessmentShouldFinish,assessmentLearnerCaption,assessmentCaptionTurns} from "../live/englishAssessment.mjs";
import {FriendCallBubbleList} from "../friends/FriendCallBubbleList";
import {FriendVoiceMute} from "../friends/FriendVoiceMute";
import "../friends/friendCall.css";
import "./teacherCall.css";
import "./englishAssessment.css";
const POLICY="You are an English speaking interviewer, not a tutor, during a four-minute interview with up to one additional minute for finalization. Never end before the final application instruction just because you have an estimate. The application controls the clock. Follow the timed closing instructions, never speak over a learner, and do not introduce a new question after the final-question signal. Speak ONLY English. Ask exactly one concise open question per actual learner answer, then wait silently for the learner to speak. Never ask a second question, repeat a question, fill a pause, or treat application control messages or tool acknowledgments as learner speech. After the initial greeting, no new spoken interview question is allowed without a new actual learner answer. Ask questions with no translations, corrections, model answers, answer choices, hints or praise about level. Start with an everyday question suited to the quiz clues if available; explore past experiences, future plans, reasons and viewpoints, adapting to actual independent responses. If the learner struggles, simplify in English without supplying an answer. During the four-minute interview, converse naturally without calling any assessment tool. Only after the explicit [APPLICATION ASSESSMENT FINAL] instruction may you call the assessment tool. If an unexpected early tool acknowledgment arrives, do not retry; if you already asked a question, wait silently. The final application instruction requires a tool call before any closing sentence. Use only exact evidence from completed learner answers; after a rejected final tool call, repair the result silently. Never speak during finalization. The app hangs up on acceptance. The tool complete flag never controls call timing. Never speak the assessment or teach during the interview. Never count your own words, copied answers, noise or other languages. Quiz clues are tentative recognition evidence, not speaking ability. Progress from familiar daily topics to past and future narration, reasons, then comparison and justified viewpoints if the learner demonstrates readiness. Do not award B1 without connected independent explanations or B2 without sustained comparison and flexible language. Keep questions short and never reward mere confidence. Evaluate pronunciation and fluency from actual learner audio only; never from text. Use unassessed for any dimension without sufficient evidence. No certified level or acoustic measurement claims.";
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
 const closingLocked=useRef(false),finalSent=useRef(false),lastQuestionSent=useRef(false);
 const finalSentAt=useRef(0),finalAttempts=useRef(0),finalVerified=useRef(false);

 const [remaining,setRemaining]=useState(ASSESSMENT_INTERVIEW_SECONDS),[ending,setEnding]=useState(false);
 const [outcome,setOutcome]=useState<{result:EnglishAssessmentResult|null;saved:boolean;reason?:"insufficient"|"unverified";evidence?:{turns:number;words:number}}|null>(null);
 const proposals=useRef<Proposal[]>([]),deadline=useRef(0),finished=useRef(false),stopping=useRef(false),epoch=useRef(0);
 const lastTurns=useRef<LiveTurn[]>([]);
 const accountId=String(account.user?.id??"");
 const [topicPlan]=useState(()=>{
  try{
   const epoch=getPersonalMemoryEpoch(),enabled=personalMemoryEnabled();
   return {epoch,topics:selectAssessmentTopics(enabled?readAssessmentTopicHistory(localStorage,accountId,epoch):[])};
  }catch{return {epoch:-1,topics:selectAssessmentTopics()}}
 });
 const topicPrompts=assessmentTopicPrompts(topicPlan.topics);
 const topicHistoryRecorded=useRef(false);
 const [placement]=useState(()=>{const answers=loadCoursePlacement("英文",personalMemoryEnabled()&&getAssessmentMemberId()===accountId);return answers?"[Tentative objective quiz observations; not a speaking score] "+JSON.stringify(placementSummary(answers)):""});
 useEffect(()=>{document.body.className="teacher-theme session-page";return()=>{document.body.className=""}},[]);
 const live=useLiveSession({
  pageKey:"teacher",title:t("title"),sessionKind:"teacher",promptRoleId:profileId,promptMode:"english-assessment",
  recoveryCaptionScope:"english-assessment:"+profileId,language:"英文",nativeLanguage:"en",
  system:POLICY+"\n"+placement+voiceIdentityPrompt("teacher",profileId,"英文")+"\n"+topicPrompts.policy,
  languageDirective:POLICY+"\n"+topicPrompts.policy,openingPrompt:topicPrompts.opening,voice:normalizeLiveVoice(voice),protectOpening:true,
  persistHistory:false,teacherReport:false,trackSpeakingLevel:false,learningFeedback:false,
  teacherVisual:{mode:"assessment",policy:"",fallbackPolicy:""},
  tools:[{functionDeclarations:[ASSESSMENT_TOOL]}],
  onToolCall:call=>{
   if(call.name!==ASSESSMENT_TOOL_NAME||finished.current)return {ok:false,error:"assessment-inactive"};
   if(!finalSent.current)return {ok:true,deferred:true,instruction:"Assessment is deferred until the explicit final application instruction. Do not retry the tool. Continue the existing conversation normally; do not repeat a question."};
   const value=validateAssessmentProposal(call.args);
   const evidence=assessmentQuoteOptions(lastTurns.current);
   if(!value)return {ok:false,error:"invalid-assessment",instruction:"Use the required fields and exactly three different verbatim learner excerpts.",evidence};
   if(!verifiedAssessment([value],lastTurns.current))return {ok:false,error:"unverified-evidence",instruction:"Repair now using three distinct exact excerpts from completed learner turns. Do not ask another question or announce a grade.",evidence};
   proposals.current=[value];finalVerified.current=true;
   return {ok:true,verified:true,instruction:"Final assessment accepted. Remain silent; the application is ending the call."};
  },
  onSessionStart:()=>{closingLocked.current=false;epoch.current=getPersonalMemoryEpoch();proposals.current=[];lastTurns.current=[];finalSentAt.current=0;finalAttempts.current=0;finalVerified.current=false;finalSent.current=false;lastQuestionSent.current=false},
  onAssessmentTranscript:turns=>{lastTurns.current=turns}
 });
 const stop=live.stop;
 const stopRef=useRef(stop);stopRef.current=stop;
 const finalize=(turns:LiveTurn[])=>{
  if(finished.current)return;finished.current=true;
  const allTurns=turns.length>=lastTurns.current.length?turns:lastTurns.current;
  const result=verifiedAssessment(proposals.current,allTurns);
  const evidence=assessmentEvidence(allTurns);
  const reason=result?undefined:hasAssessmentEvidence(allTurns)?"unverified":"insufficient";
  const saved=Boolean(result&&saveEnglishAssessment(result,personalMemoryEnabled()&&getPersonalMemoryEpoch()===epoch.current&&getAssessmentMemberId()===accountId));
  proposals.current=[];lastTurns.current=[];setOutcome({result,saved,reason,evidence});setEnding(false);
 };
 const finalizeRef=useRef(finalize);finalizeRef.current=finalize;
 const finish=()=>{
  if(stopping.current||finished.current)return;stopping.current=true;setEnding(true);
  // The verified Live result must be committed before transport teardown or
  // quota settlement. Do not make the report wait on microphone cleanup.
  try{finalizeRef.current(finalVerified.current?lastTurns.current:liveRef.current.turns)}
  finally{void stopRef.current(true).catch(()=>{})}
 };
 const finishRef=useRef(finish);finishRef.current=finish;
 useAndroidCallBack(started&&!outcome?(closing||ending?"ending":"listening"):"idle",finish,t("finish"));
 const ready=live.state==="listening"||live.state==="speaking";
 const liveRef=useRef(live);liveRef.current=live;
 useEffect(()=>{
  if(!ready||topicHistoryRecorded.current)return;
  topicHistoryRecorded.current=true;
  try{
   if(personalMemoryEnabled()&&getPersonalMemoryEpoch()===topicPlan.epoch)
    rememberAssessmentTopics(localStorage,accountId,topicPlan.epoch,topicPlan.topics);
  }catch{/* Topic history is optional. */}
 },[ready,accountId,topicPlan]);
 useEffect(()=>{
  if(ready&&!deadline.current)deadline.current=performance.now()+ASSESSMENT_SECONDS*1000;
  if(!deadline.current||outcome)return;
  const tick=()=>{
   if(stopping.current||finished.current)return;
   const now=performance.now(),left=assessmentSecondsLeft(deadline.current,now),current=liveRef.current;
   setRemaining(assessmentInterviewSecondsLeft(deadline.current,now));
   if(left<=ASSESSMENT_BUFFER_SECONDS){setClosing(true);
    if(current.state!=="listening"&&current.state!=="speaking")closingLocked.current=false;
    else if(!closingLocked.current){closingLocked.current=true;if(!current.muted)current.toggleMute();}
   }
   if(assessmentShouldFinish(left,finalVerified.current)){void finishRef.current();return}
   if(left>ASSESSMENT_BUFFER_SECONDS&&left<=ASSESSMENT_BUFFER_SECONDS+30&&!lastQuestionSent.current&&current.state==="listening"&&!current.hasPendingPlayback()&&current.voicePhase!=="hearing"&&current.voicePhase!=="processing"){
    lastQuestionSent.current=current.sendControl("[APPLICATION FINAL QUESTION] This is not learner speech. The current or next actual learner answer is the last. Do not ask another question; wait silently for the final assessment control.");
   }
   // Start with a completed control turn. If Live does not submit a valid
   // assessment, alternate with its realtime text path on the same socket.
   if(left>0&&(current.state==="listening"||current.state==="speaking")){
    const segmentLeft=current.guestMode?current.guestSecondsLeft:left;
    if(segmentLeft>2&&assessmentFinalRequestDue(left,now,finalSentAt.current,finalAttempts.current,finalVerified.current)){
     const sent=finalAttempts.current%2===0
      ?current.sendText(assessmentLiveInstruction("final",lastTurns.current),false)
      :current.sendControl(assessmentLiveInstruction("final",lastTurns.current));
     if(sent){finalSent.current=true;finalSentAt.current=now;finalAttempts.current++}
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
  // A metered grant also invalidates the shared account cache before this callback.
  try{if(!grant)invalidateAccountSession();const fresh=await fetchAccountSession();if(fresh.user?.id!==account.user?.id){setUnavailable(true);return}}catch{setUnavailable(true);return}
  if(grant&&grant.teacherVisual!=="assessment"){setUnavailable(true);return}
  setStarted(true);await live.start(grant);
 };
 const clock=[Math.floor(remaining/60),remaining%60].map(n=>String(n).padStart(2,"0")).join(":");
 if(outcome)return <main className="session-shell"><EnglishAssessmentSummary result={outcome.result} saved={outcome.saved} reason={outcome.reason} evidence={outcome.evidence} showActions/></main>;
 return <><header className="app-header" inert={closing||ending}><div className="shell inner"><Link className="back-btn" to="/learn/plan" aria-label={t("back")} onClick={e=>{if(started){e.preventDefault();if(!closing)void finish()}}}>‹</Link><strong>{t("title")}</strong><span role="timer" aria-label={t("timeLabel")} style={{fontVariantNumeric:"tabular-nums"}}>{closing?"—":clock}</span></div></header>
 <main className="session-shell teacher-call-page friend-live-page english-assessment-page" inert={closing||ending}>
  <section className="live-stage teacher-live-stage friend-phone-stage">
   <div className="live-identity"><div className="friend-voice-avatar-anchor"><div className="teacher-live-avatar"><TeacherAvatar profile={profile}/></div>{ready&&<FriendVoiceMute volume={live.volume} onVolume={live.setVolume}/>}</div><h1>{profile.name}</h1><p>{t("duration")}</p></div>
   {!started?<div className="english-assessment-entry"><p className="english-assessment-intro">{t("intro")}</p>{unavailable?<p role="alert">{t("unavailable")}</p>:access==="unavailable"?<p role="alert">{t("balanceFailed")}</p>:access==="insufficient"?<><p role="status">{t("insufficientBalance")}</p><Link className="btn secondary" to="/me/voice-credits">{t("balance")}</Link><Link className="btn secondary" to="/learn/plan">{t("back")}</Link></>:byok?<button className="btn primary" onClick={()=>void begin()}>{t("start")}</button>:<GuestLiveStarter role="teacher" allowPaid teacherVisual="assessment" onGrant={begin} preparedAccess={prepared}/>}</div>:<>
    <p className="english-assessment-status" role="status">{ending?t("finishing"):closing?t("verifying"):ready?live.state==="speaking"?t("speaking"):live.voicePhase==="processing"||live.voicePhase==="recovering"?t("waiting"):t("listening"): t("connecting")}</p>
    <FriendCallBubbleList name={profile.name} turns={assessmentCaptionTurns(live.captionTurns)} input={assessmentLearnerCaption(live.input,live.captionTurns)} output={live.output}
     source="en" nativeLanguage="en" speaking={live.state==="speaking"}
     translationRows={[]} historicalTranslations={new Map()} translationEnabled={false} needTranslation={false}
     suggestions={[]} suggestionsEnabled={false} waitingText={t("waiting")}
     youLabel={t("you")} recognizingLabel={t("listening")} recognizedLabel={t("recognized")} translateStatus={()=>""}/>
    <div className="teacher-call-voice-dock english-assessment-controls">
     <button className="btn secondary" disabled={!ready||ending||closing} onClick={live.toggleMute}>{live.muted?t("unmute"):t("mute")}</button>
     <button className="btn primary" disabled={ending||closing} onClick={()=>void finish()}>{t("finish")}</button>
    </div>
   </>}
  </section>
 </main>
 {(closing||ending)&&<div className="english-assessment-finalizing" role="status" aria-live="polite"><span className="english-assessment-spinner" aria-hidden="true"/><strong>{t("verifying")}</strong></div>}
 </>
}
