import {useCallback,useEffect,useRef,useState} from "react";
import {useLiveSession} from "../live/useLiveSession";
import {GuestLiveStarter} from "../live/GuestLiveStarter";
import {normalizeLiveVoice} from "../live/voiceIdentity";
import {geminiKey,type LiveTurn} from "../lib/runtime";
import {useTeacherStore} from "../store/teacherStore";
import {teacherLanguageReminder} from "./teacherLanguage";
import {buildPacePrompt} from "./teacherAccent";
import {emperorBeatPolicy,emperorContext,type EmperorProgress} from "./emperorStory";
import {sessionDurationDetail,trackUsageEvent} from "../analytics/usage";

export function EmperorVoiceBeat({progress,zh,onFinish}:{progress:EmperorProgress;zh:boolean;onFinish:(turn:LiveTurn|null)=>void}){
 const s=useTeacherStore(),context=emperorContext(progress)!;
 const L=(a:string,b:string)=>zh?a:b;
 const [requested,setRequested]=useState(false),[granted,setGranted]=useState(false),[exchange,setExchange]=useState<LiveTurn|null>(null);
 const closing=useRef(false),mounted=useRef(false),usage=useRef(false);
 const directive=teacherLanguageReminder("英文",s.nativeLanguage,"immersion",s.learnerSpeakingLevel)+"\n"+buildPacePrompt(s.speakingPace);
 const live=useLiveSession({
  pageKey:"teacher",title:"Emperor story",system:emperorBeatPolicy(context,s.learnerSpeakingLevel),
  openingPrompt:directive+"\nSay this question exactly once, then wait: "+context.chapter.question,
  languageDirective:directive,voice:normalizeLiveVoice(s.voice),language:"英文",nativeLanguage:s.nativeLanguage,
  promptMode:"roleplay",roleplay:true,persistHistory:false,teacherReport:false,trackSpeakingLevel:false,
  manualSpeaking:true,automaticSpeaking:false,protectOpening:true,rememberPlaybackVolume:true,
  // No personal-memory, report, checkpoint or visual tools; the local observer
  // is already authorized for completed exchanges on free, paid and BYOK calls.
  onObservedExchange:turn=>setExchange(previous=>previous||turn),
  onSessionFinished:item=>{if(item&&item.durationMs>0)trackUsageEvent("teacher_session_end",sessionDurationDetail(item.durationMs))}
 });
 const {state,stop,hasPendingPlayback}=live;
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false}},[]);
 useEffect(()=>{if((state==="listening"||state==="speaking")&&!usage.current){usage.current=true;trackUsageEvent("teacher_conversation_start")}},[state]);
 const finish=useCallback(async(turn:LiveTurn|null)=>{
  if(closing.current)return;
  closing.current=true;
  try{await stop(true)}finally{if(mounted.current)onFinish(turn)}
 },[stop,onFinish]);
 // Wait for the completed NPC acknowledgement to play, then close the real
 // session before advancing. An expired/failed transport can still deliver
 // its already verified exchange. Never use partial captions as a decision.
 useEffect(()=>{
  if(!exchange)return;
  let timer:number|undefined;
  const deadline=Date.now()+15000;
  const check=()=>{
   if(closing.current)return;
   if(state==="ended"||state==="error"||(state==="listening"&&!hasPendingPlayback())||Date.now()>=deadline){void finish(exchange);return}
   timer=window.setTimeout(check,150);
  };
  timer=window.setTimeout(check,150);
  return()=>window.clearTimeout(timer);
 },[exchange,state,hasPendingPlayback,finish]);
 const key=Boolean(geminiKey());
 const recording=live.readingPhase==="reading";
 const canAnswer=live.micEnabled&&state==="listening"&&!live.openingProtected&&!live.muted&&(recording||live.readingPhase==="ready")&&!exchange;
 if(!requested)return <button type="button" className="btn primary emperor-beat-main" onClick={()=>{setRequested(true);if(key)void live.start()}}>{L("聽角色說話・回答一句","Listen and answer once")}</button>;
 if(!key&&!granted)return <><GuestLiveStarter role="teacher" allowPaid startLabel={L("開始這段對話","Start this exchange")} onGrant={async grant=>{setGranted(true);await live.start(grant)}}/><button type="button" className="btn secondary" onClick={()=>void finish(null)}>{L("取消","Cancel")}</button></>;
 const terminal=state==="error"||state==="ended";
 const status=exchange?L("正在接續劇情…","Continuing the story…"):terminal?L("語音未完成，請重新試一次。","The exchange did not finish. Please try again."):live.openingProtected||state==="speaking"?L("角色正在說話…","The character is speaking…"):recording?L("說完後按一下送出","Tap again when you finish"):canAnswer?L("用一句英文回答即可","One English sentence is enough"):state==="listening"?L("正在理解你的回答…","Understanding your answer…"):L("正在準備語音…","Preparing voice…");
 return <div className="emperor-beat">
  <p role="status" className="emperor-beat-status">{status}</p>
  {live.input&&<p className="emperor-beat-answer" lang="en">{live.input}</p>}
  {exchange?<button type="button" className="btn primary" onClick={()=>void finish(exchange)}>{L("查看劇情結果","See what happens next")}</button>:terminal?<button type="button" className="btn primary" onClick={()=>void finish(null)}>{L("重新試一次","Try again")}</button>:<button type="button" className="btn primary emperor-beat-main" disabled={!canAnswer} onClick={()=>recording?live.finishReading():live.beginReading()}>{recording?L("送出這一句","Send my answer"):L("按下說一句英文","Tap to speak English")}</button>}
  {!exchange&&!terminal&&<button type="button" className="btn secondary" onClick={()=>void finish(null)}>{L("取消這段語音","Cancel voice")}</button>}
 </div>;
}
