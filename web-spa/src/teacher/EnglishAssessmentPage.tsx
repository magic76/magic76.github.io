import {useEffect,useRef,useState} from "react";
import {Link} from "react-router-dom";
import {I18nextProvider,useTranslation} from "react-i18next";
import type {i18n as I18n} from "i18next";
import {loadUiLocale} from "../i18n";
import {useLiveSession} from "../live/useLiveSession";
import {GuestLiveStarter} from "../live/GuestLiveStarter";
import {geminiKey,type LiveTurn} from "../lib/runtime";
import type {GuestTrialGrant} from "../lib/guestTrial";
import {useTeacherStore} from "../store/teacherStore";
import {getTeacherProfile} from "./teacherProfiles";
import {TeacherAvatar} from "./TeacherAvatar";
import {normalizeLiveVoice,voiceIdentityPrompt} from "../live/voiceIdentity";
import {loadCoursePlacement,placementSummary} from "./coursePlacement";
import {getPersonalMemoryEpoch,personalMemoryEnabled} from "./studentMemory";
import {saveEnglishAssessment,type EnglishAssessmentResult} from "./englishAssessmentResult";
import {EnglishAssessmentSummary} from "./EnglishAssessmentSummary";
import {ASSESSMENT_SECONDS,ASSESSMENT_TOOL,ASSESSMENT_TOOL_NAME,assessmentSecondsLeft,validateAssessmentProposal,verifiedAssessment} from "../live/englishAssessment.mjs";
import {FriendCallBubbleList} from "../friends/FriendCallBubbleList";
import "../friends/friendCall.css";
import "./teacherCall.css";
import "./englishAssessment.css";
const POLICY="You are an English speaking interviewer, not a tutor, during a maximum three-minute assessment. Speak ONLY English. Ask one concise open question at a time, with no translations, corrections, model answers, answer choices, hints or praise about level. Start with an everyday question suited to the quiz clues if available; explore past experiences, future plans, reasons and viewpoints, adapting to actual independent responses. If the learner struggles, simplify in English without supplying an answer. Use the assessment tool silently after enough independent answers and update with later evidence; never speak the assessment or teach during the interview. Never count your own words, copied answers, noise or other languages. Quiz clues are tentative recognition evidence, not speaking ability. No certified level or pronunciation claims.";
const OPENING="Begin the English assessment now. Give a brief English introduction and ask one open everyday question. Never supply a sample answer.";
type Proposal=NonNullable<ReturnType<typeof validateAssessmentProposal>>;
export default function EnglishAssessmentPage(){
 const {i18n}=useTranslation();
 const profileId=useTeacherStore(s=>s.teacherProfile),voice=useTeacherStore(s=>s.voice);
 const profile=getTeacherProfile(profileId);
 const [english,setEnglish]=useState<I18n|null>(null);
 const [started,setStarted]=useState(false),[unavailable,setUnavailable]=useState(false);
 const [remaining,setRemaining]=useState(ASSESSMENT_SECONDS),[ending,setEnding]=useState(false);
 const [outcome,setOutcome]=useState<{result:EnglishAssessmentResult|null;saved:boolean}|null>(null);
 const proposals=useRef<Proposal[]>([]),deadline=useRef(0),finished=useRef(false),stopping=useRef(false),epoch=useRef(0);
 const lastTurns=useRef<LiveTurn[]>([]);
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
   if(!value)return {ok:false,error:"invalid-assessment"};
   proposals.current=[...proposals.current,value].slice(-12);
   return {ok:true};
  },
  onSessionStart:()=>{epoch.current=getPersonalMemoryEpoch();proposals.current=[];lastTurns.current=[]},
  onObservedExchange:turn=>{lastTurns.current=[...lastTurns.current,turn]}
 });
 const stop=live.stop;
 const stopRef=useRef(stop);stopRef.current=stop;
 const finalize=(turns:LiveTurn[])=>{
  if(finished.current)return;finished.current=true;
  const result=verifiedAssessment(proposals.current,turns);
  const saved=Boolean(result&&saveEnglishAssessment(result,personalMemoryEnabled()&&getPersonalMemoryEpoch()===epoch.current));
  proposals.current=[];lastTurns.current=[];setOutcome({result,saved});setEnding(false);
 };
 const finalizeRef=useRef(finalize);finalizeRef.current=finalize;
 const finish=async()=>{
  if(stopping.current||finished.current)return;stopping.current=true;setEnding(true);
  try{const item=await stopRef.current();finalizeRef.current(item?.turns?.length?item.turns:lastTurns.current)}
  catch{finalizeRef.current(lastTurns.current)}
 };
 const finishRef=useRef(finish);finishRef.current=finish;
 const ready=live.state==="listening"||live.state==="speaking";
 useEffect(()=>{
  if(ready&&!deadline.current)deadline.current=performance.now()+ASSESSMENT_SECONDS*1000;
  if(!deadline.current||outcome)return;
  const tick=()=>{const left=assessmentSecondsLeft(deadline.current,performance.now());setRemaining(left);if(left===0||left<=90&&proposals.current.at(-1)?.complete&&verifiedAssessment(proposals.current,lastTurns.current))void finishRef.current()};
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
  if(started||finished.current)return;
  if(grant&&grant.teacherVisual!=="assessment"){setUnavailable(true);return}
  setStarted(true);await live.start(grant);
 };
 const clock=[Math.floor(remaining/60),remaining%60].map(n=>String(n).padStart(2,"0")).join(":");
 if(outcome)return <main className="session-shell"><EnglishAssessmentSummary result={outcome.result} saved={outcome.saved} showActions/></main>;
 return <><header className="app-header" lang="en"><div className="shell inner"><Link className="back-btn" to="/learn" aria-label="Back to learning" onClick={e=>{if(started){e.preventDefault();void finish()}}}>‹</Link><strong>English assessment</strong><span role="timer" aria-label="Assessment time remaining" style={{fontVariantNumeric:"tabular-nums"}}>{clock}</span></div></header>
 <main className="session-shell teacher-call-page friend-live-page english-assessment-page" lang="en">
  <section className="live-stage teacher-live-stage friend-phone-stage">
   <div className="live-identity"><div className="teacher-live-avatar"><TeacherAvatar profile={profile}/></div><h1>{profile.name}</h1><p>English only · Up to 3 minutes</p></div>
   {!started?<div className="english-assessment-entry"><p className="english-assessment-intro">Answer independently in English. No translations, hints or suggested replies. Your initial result appears after the call.</p>{unavailable?<p role="alert">Assessment is currently unavailable. Please return and try again.</p>:geminiKey()?<button className="btn primary" onClick={()=>void begin()}>Start assessment</button>:english?<I18nextProvider i18n={english}><GuestLiveStarter role="teacher" allowPaid teacherVisual="assessment" onGrant={begin}/></I18nextProvider>:<p role="status">Loading assessment…</p>}</div>:<>
    <p className="english-assessment-status" role="status">{ending?"Finishing assessment…":ready?live.state==="speaking"?"Interviewer is speaking":"Listening": "Connecting…"}</p>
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
