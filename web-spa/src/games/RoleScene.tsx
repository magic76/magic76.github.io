import {useCallback,useEffect,useRef,useState,type ReactNode} from "react";
import {GuestDiscussionStarter} from "../labs/GuestDiscussionStarter";
import type {GuestDiscussionGrant} from "../lib/guestTrial";
import {openMeteredGuestSocket} from "../lib/meteredGuestVoice";
import {formatCallClock,paidRemainingTime} from "../live/paidVoiceContinuation.mjs";
import {TalkSession,LIMIT_MS} from "../labs/talkSession.mjs";
import {RECORD_MS} from "../labs/guidedTalk.mjs";
import {captureLearner,type LearnerCapture} from "../labs/learnerCapture";
import {geminiKey} from "../lib/runtime";
import {useTeacherStore} from "../store/teacherStore";
import {resolveCharacterVoice} from "../live/characterVoices";
import {resolveAdminLiveModel,EXPERIMENTAL_LIVE_MODEL} from "../live/adminLiveModel";
import {TARGET_LANGUAGES} from "../teacher/targetLanguages";
import {trackUsageEvent} from "../analytics/usage";
import type {RoleSceneSpec} from "./roleScenePlans";
import {FriendAvatar} from "../friends/FriendAvatar";
import {getCrewFriend} from "../friends/friendProfiles";
import {drawSceneAccents} from "./sceneAccents.mjs";
import {ShareCardActions} from "../components/ShareCardActions";
import {buildNonsenseShareCard} from "./nonsenseShareCard";
import "./roleScene.css";

const castFriends=(game:"crazy-court"|"nonsense")=>(game==="nonsense"?["zoe","noah"]:["noah","max","zoe"]).map(getCrewFriend);
const sceneLanguages=TARGET_LANGUAGES.map(item=>({...item,spoken:item.code==="zh"?"Traditional Chinese (Taiwan)":item.spoken}));
const initialSceneLanguage=(language:string)=>sceneLanguages.find(item=>item.spoken===language)?.code??"en";

type Status="finished"|"idle"|"connecting"|"talking"|"waiting"|"recording"|"interrupting"|"ending";
type Recording={controller:AbortController;handle?:LearnerCapture;timer?:number};
type Run={ctx:AudioContext;live?:TalkSession;next:number;sources:Set<AudioBufferSourceNode>;recording?:Recording;drain?:number};
type Line={speaker:string;text:string;cut?:boolean};
type SceneTime={deadline:number;serverDeadline:number;paidOutside:number|null};
function SceneClock({clock,zh}:{clock:SceneTime;zh:boolean}){
 const [now,setNow]=useState(()=>performance.now());
 useEffect(()=>{const id=window.setInterval(()=>setNow(performance.now()),250);return()=>window.clearInterval(id)},[]);
 const left=Math.max(0,Math.ceil((clock.deadline-now)/1000));
 const paid=paidRemainingTime(clock.paidOutside,Math.max(0,Math.ceil((clock.serverDeadline-now)/1000)));
 return <div className="role-scene-clock" role="timer"><span>{zh?"本場剩餘":"Scene left"} {formatCallClock(left)}</span>{paid!==null&&<span>{zh?"餘額":"Balance"} {formatCallClock(paid)}</span>}</div>;
}

function cancelRecording(r:Run){
 const recording=r.recording;r.recording=undefined;
 if(recording){window.clearTimeout(recording.timer);recording.controller.abort()}
}
function cutPlayback(r:Run){
 for(const source of r.sources){try{source.stop()}catch{/* ended */}source.disconnect()}
 r.sources.clear();r.next=r.ctx.currentTime;
}
function release(r:Run){
 window.clearTimeout(r.drain);cancelRecording(r);cutPlayback(r);
 if(r.ctx.state!=="closed")void r.ctx.close().catch(()=>{});
}

export function RoleScene({title,language,roles,scene,zh,game,setup,startDisabled=false,nextScene}:RoleSceneSpec&{zh:boolean;game:"crazy-court"|"nonsense";setup:ReactNode;startDisabled?:boolean;nextScene?:()=>RoleSceneSpec}){
 const cast=castFriends(game);
 const [status,setStatus]=useState<Status>("idle");
 const [completed,setCompleted]=useState(false);
 const [languageCode,setLanguageCode]=useState(()=>initialSceneLanguage(language));
 const spokenLanguage=sceneLanguages.find(item=>item.code===languageCode)?.spoken??"English";
 const [speaker,setSpeaker]=useState(-1);
 const [partial,setPartial]=useState("");
 const [lines,setLines]=useState<Line[]>([]);
 const [answer,setAnswer]=useState("");
 const [notice,setNotice]=useState("");
 const [captureReady,setCaptureReady]=useState(false);
 const [sceneBusy,setSceneBusy]=useState(false);
 const [clock,setClock]=useState<SceneTime|null>(null);
 const [settling,setSettling]=useState(false);
 const [settlementUnconfirmed,setSettlementUnconfirmed]=useState(false);
 const settlement=useRef<Run|null>(null);
 const sceneRoles=game==="nonsense"?2:3;
 const [hasKey,setHasKey]=useState(()=>Boolean(geminiKey()));
 const run=useRef<Run|null>(null),transcript=useRef<HTMLDivElement>(null);
 const L=(a:string,b:string)=>zh?a:b;
 const stop=useCallback(()=>{
  const r=run.current;run.current=null;
  if(r){r.live?.stop();release(r)}
  if(r)setStatus("finished");setSpeaker(-1);setPartial("");setCaptureReady(false);setClock(null);
 },[]);
 useEffect(()=>{
  const pageHide=()=>{if(run.current){stop();setNotice(zh?"已離開畫面，演出已停止。":"You left the page; the scene was stopped.")}};
  const hide=()=>{if(document.hidden)pageHide()};
  const refresh=()=>setHasKey(Boolean(geminiKey()));
  document.addEventListener("visibilitychange",hide);window.addEventListener("pagehide",pageHide);
  window.addEventListener("focus",refresh);
  return()=>{
   document.removeEventListener("visibilitychange",hide);window.removeEventListener("pagehide",pageHide);window.removeEventListener("focus",refresh);
   settlement.current=null;
   const r=run.current;run.current=null;if(r){r.live?.stop();release(r)}
  };
 },[stop,zh]);
 useEffect(()=>{const el=transcript.current;if(el)el.scrollTop=el.scrollHeight},[lines,partial]);
 async function start(spec:RoleSceneSpec={title,language,roles,scene},grant?:GuestDiscussionGrant,providedCtx?:AudioContext){
  const key=grant?.token||geminiKey();
  setSceneBusy(false);
  if(run.current||settlement.current||!key||document.hidden||startDisabled){if(providedCtx&&providedCtx.state!=="closed")void providedCtx.close().catch(()=>{});return;}
  setCompleted(false);setStatus("connecting");setNotice("");setLines([]);setAnswer("");setPartial("");setSpeaker(-1);setClock(null);setSettlementUnconfirmed(false);
  let r:Run|undefined;
  try{
   const ctx=providedCtx??new AudioContext();const current:Run={ctx,next:ctx.currentTime,sources:new Set()};r=current;run.current=current;
   await ctx.resume();
   if(run.current!==current)return;
   if(ctx.state!=="running"||document.hidden)throw Error("Audio unavailable");
   const append=(name:string,text:string,cut=false)=>{if(run.current===current&&text.trim())setLines(old=>[...old,{speaker:name,text,cut}])};
   const model=grant?.model||(await resolveAdminLiveModel()||useTeacherStore.getState().liveModel);
   const accents=drawSceneAccents(languageCode,spec.roles.length);
   const selectedRoles=await Promise.all(spec.roles.map(async(role,index)=>({...role,voice:await resolveCharacterVoice((game==="nonsense"?"news:":"court:")+index,cast[index]?.voice??role.voice,model),personality:[role.personality,accents[index]].filter(Boolean).join(" ")}))) as typeof spec.roles;
    if(run.current!==current)return;
    if(document.hidden)throw Error("Audio unavailable");
    const limitMs=grant?Math.min(LIMIT_MS,grant.seconds*1000):LIMIT_MS;
    let localDeadline=0;
    const finishSettlement=(confirmed:boolean)=>queueMicrotask(()=>{
     // The socket adapter invalidates shared quota caches before this microtask.
     if(settlement.current!==current)return;
     settlement.current=null;setSettling(false);setSettlementUnconfirmed(!confirmed);
    });
    const live=new TalkSession({key,model,topic:spokenLanguage,roles:selectedRoles,scene:spec.scene,limitMs},{
    now:()=>Date.now(),timer:(fn,ms)=>window.setTimeout(fn,ms),clear:id=>window.clearTimeout(id),
    socket:(credential,socketModel,index)=>{
     if(grant){
      const token=[grant.token,grant.partnerToken,grant.thirdToken][index];if(!token)throw Error("Missing scene grant");
      if(index!==0)return openMeteredGuestSocket(token) as unknown as WebSocket;
      let confirmed=false;
      const socket=openMeteredGuestSocket(token,event=>{
       if(event.type==="settled"){confirmed=true;finishSettlement(true)}
       if(run.current!==current)return;
       if(event.type==="active"&&Number.isFinite(event.deadlineMs)&&Number.isFinite(event.serverNowMs)){
        const serverDeadline=performance.now()+Math.max(0,event.deadlineMs-event.serverNowMs);
        const outside=event.paidAvailableSeconds;
        setClock({deadline:Math.min(localDeadline,serverDeadline),serverDeadline,paidOutside:grant.source==="paid"&&typeof outside==="number"&&Number.isSafeInteger(outside)&&outside>=0?outside:null});
       }else if(event.type==="closing"||event.type==="settled"||event.type==="error")setClock(null);
      });
      settlement.current=current;setSettling(true);
      // TalkSession clears its property callbacks on stop; this listener
      // survives until the physical relay closes, even after manual hangup.
      socket.addEventListener("close",()=>finishSettlement(confirmed),{once:true});
      return socket as unknown as WebSocket;
     }
     const ws=new WebSocket("wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage."+(socketModel===EXPERIMENTAL_LIVE_MODEL?"v1beta":"v1alpha")+".GenerativeService.BidiGenerateContent?key="+encodeURIComponent(credential));
     ws.binaryType="arraybuffer";return ws;
    },
    state:(value,index)=>{if(run.current===current){setStatus(value);setSpeaker(index);setPartial("")}},
    connection:()=>{},
    transcript:(_index,text)=>{if(run.current===current)setPartial(text)},
    play:samples=>{
     if(run.current!==current||ctx.state!=="running")throw Error("Playback stopped");
     const buffer=ctx.createBuffer(1,samples.length,24000),output=buffer.getChannelData(0);
     for(let i=0;i<samples.length;i++)output[i]=samples[i]/32768;
     const source=ctx.createBufferSource();source.buffer=buffer;source.connect(ctx.destination);
     const time=Math.max(ctx.currentTime+.025,current.next);
     if(time-ctx.currentTime>30){source.disconnect();throw Error("Playback queue limit")}
     current.sources.add(source);source.onended=()=>{current.sources.delete(source);source.disconnect()};
     source.start(time);current.next=time+buffer.duration;
    },
    cutPlayback:()=>cutPlayback(current),
    playbackDelay:()=>Math.max(0,(current.next-ctx.currentTime)*1000)+100,
    interruptedTranscript:(index,text)=>append(spec.roles[index].name,text,true),
    learner:text=>append(L("你","You"),text),
    cancelCapture:()=>{cancelRecording(current);if(run.current===current)setCaptureReady(false)},
    turn:(index,text)=>{append(spec.roles[index].name,text);if(run.current===current)setPartial("")},
    finished:(reason,drain)=>{
     if(run.current!==current)return;
     const complete=reason==="Scene complete";
     setNotice(complete?L("本場演出結束","Scene complete"):L("演出已結束或連線中斷，可重新開始。","Scene ended or disconnected. You can restart."));
     if(complete){setCompleted(true);trackUsageEvent("game_completed",game)}
     setSpeaker(-1);setPartial("");setClock(null);
     const finish=()=>{if(run.current===current){run.current=null;release(current);setStatus("finished")}};
     if(drain){setStatus("ending");current.drain=window.setTimeout(finish,Math.min(31000,Math.max(0,(current.next-ctx.currentTime)*1000)+100))}
     else finish();
    }
   });
   current.live=live;trackUsageEvent("game_started",game);
   localDeadline=performance.now()+limitMs;
   if(!grant)setClock({deadline:localDeadline,serverDeadline:localDeadline,paidOutside:null});
   live.start();
  }catch{
   if(r&&run.current!==r)return;
   if(r){run.current=null;r.live?.stop();release(r)}
   setClock(null);setStatus("finished");setNotice(L("無法啟動音訊或連線，請檢查瀏覽器、網路或通話額度。","Audio or connection unavailable. Check your browser, network or voice balance."));
  }
 }
 function finishRecording(){
  const r=run.current,recording=r?.recording;
  if(!r||!recording?.handle)return;
  r.recording=undefined;window.clearTimeout(recording.timer);setCaptureReady(false);
  try{
   const pcm=recording.handle.finish();
   if(!pcm||!r.live?.submitAudio(pcm)){setNotice(L("未收到足夠語音，可再試或先聽。","No usable speech detected. Try again or keep listening."));r.live?.cancelLearner()}
  }catch{r.live?.cancelLearner()}finally{recording.controller.abort()}
 }
 async function record(){
  const r=run.current;
  if(!r?.live||r.recording||!r.live.holdLearner())return;
  const recording:Recording={controller:new AbortController()};r.recording=recording;setCaptureReady(false);
  try{
   const handle=await captureLearner(r.ctx,recording.controller.signal);
   if(run.current!==r||r.recording!==recording){handle.stop();return}
   recording.handle=handle;setCaptureReady(true);recording.timer=window.setTimeout(finishRecording,RECORD_MS-1000);
  }catch{
   if(run.current!==r||r.recording!==recording)return;
   cancelRecording(r);r.live.cancelLearner();setNotice(L("麥克風無法使用，仍可用文字插話。","Microphone unavailable. You can still join by text."));
  }
 }
 const canJoin=status==="talking"||status==="waiting";
 const backToSetup=()=>{stop();setCompleted(false);setStatus("idle");setLines([]);setNotice("");setAnswer("")};
 const playNext=()=>{if(run.current||settlement.current||sceneBusy||startDisabled||!nextScene)return;const spec=nextScene();if(hasKey)void start(spec);else backToSetup()};
 const startLabel=game==="nonsense"?L("開始直播","Go live"):L("開庭","Open court");
 return <section className={"role-scene"+(game==="nonsense"?" role-scene-news":"")+(status!=="idle"?" role-scene--stage":"")} aria-label={L("多角色 AI 演出","Multi-role AI scene")}>
  {status==="idle"&&game==="nonsense"&&<p className="role-scene-news-label">{L("虛構新聞 · 即興娛樂","FICTIONAL NEWS · IMPROV")}</p>}
  {status==="idle"?<div className="role-scene-setup"><fieldset disabled={sceneBusy} style={{border:0,padding:0,margin:0,display:"grid",gap:12,minWidth:0}}>{setup}</fieldset></div>:<div className="role-scene-heading"><h2>{title}</h2>{game==="nonsense"&&<span className="role-scene-fiction">{L("虛構","Fiction")}</span>}{clock&&status!=="connecting"&&status!=="finished"&&status!=="ending"&&<SceneClock clock={clock} zh={zh}/>}</div>}
  {status==="idle"&&<p>{L("旁聽或隨時插話 · 單場最多 3 分鐘","Listen or join in · Up to 3 minutes")}</p>}
  {status!=="idle"&&<>
  <div className="role-scene-cast" role="group" aria-label={L("演出角色","Cast")}>{roles.map((role,index)=>{
   const speaking=speaker===index&&(status==="talking"||status==="waiting");
   return <div key={role.name} className={"role-scene-actor role-scene-actor--"+index+(speaking?" is-speaking":"")}>
    <FriendAvatar friend={cast[index]} className="role-scene-avatar" decorative/>
    <div className="role-scene-actor-name"><strong>{cast[index].name}</strong><small>{role.name}</small></div>
    {speaking&&<span className="role-scene-speaking" aria-label={L("發言中","Speaking")}><span/><span/><span/></span>}
   </div>;
  })}</div>
  <div ref={transcript} className="role-scene-lines" role="log" tabIndex={0} aria-live="polite">
   {lines.map((line,i)=><p key={i}><strong>{line.speaker}</strong> {line.text}{line.cut?" …":""}</p>)}
   {partial&&speaker>=0&&<p><strong>{roles[speaker].name}</strong> {partial}</p>}
   {!lines.length&&!partial&&<p>{status==="connecting"?L("正在連線各角色…","Connecting the cast…"):status==="finished"?L("本場沒有字幕","No transcript for this scene"):L("等待發言…","Waiting for dialogue…")}</p>}
  </div>
  </>}
  {status==="finished"&&completed&&game==="nonsense"&&lines[0]?.speaker===roles[0].name&&<ShareCardActions surface="nonsense" title={L("荒謬新聞","Absurd News")} filename="koolo-absurd-news.png" build={()=>buildNonsenseShareCard(title,lines[0].text,zh)}/>}
  {notice&&<p className="role-scene-notice" role="status">{notice}</p>}
  {status==="idle"&&<label className="role-scene-language">{L("演出語言","Scene language")}
   <select value={languageCode} disabled={status!=="idle"||sceneBusy} onChange={e=>{const chosen=sceneLanguages.find(item=>item.code===e.target.value);if(chosen)setLanguageCode(chosen.code)}}>
    {sceneLanguages.map(item=><option key={item.code} value={item.code}>{item.code==="zh"?L("繁體中文","Traditional Chinese"):L(item.value,item.spoken)}</option>)}
   </select>
  </label>}
  {status==="idle"?<>
   {hasKey?<button className="role-scene-primary" type="button" disabled={!hasKey||startDisabled} onClick={()=>void start()}>{startLabel}</button>:<GuestDiscussionStarter sceneRoles={sceneRoles} sceneZh={zh} startLabel={startLabel} disabled={startDisabled} onBusy={setSceneBusy} onGrant={(grant,ctx)=>start(undefined,grant,ctx)}/>}
  </>:status==="finished"?<><div className="role-scene-controls">{hasKey&&<button type="button" className="role-scene-primary" disabled={sceneBusy||settling||startDisabled} onClick={()=>void start()}>{L("再演一次","Play again")}</button>}{nextScene&&<button type="button" className="role-scene-primary" disabled={sceneBusy||settling||startDisabled} onClick={playNext}>{L("下一則新聞","Next news story")}</button>}<button type="button" disabled={sceneBusy||settling} onClick={backToSetup}>{L("返回設定","Change setup")}</button></div>{settling?<p className="role-scene-notice" role="status">{L("正在更新通話額度…","Updating voice balance…")}</p>:<>{settlementUnconfirmed&&<p className="role-scene-notice" role="status">{L("上場通話額度結算尚未確認，請重新檢查。","Previous call settlement is unconfirmed. Check the balance again.")}</p>}{!hasKey&&<GuestDiscussionStarter sceneRoles={sceneRoles} sceneZh={zh} startLabel={L("再演一次","Play again")} disabled={startDisabled} onBusy={setSceneBusy} onGrant={(grant,ctx)=>start(undefined,grant,ctx)}/>}</>}</>:<>
   <form className="role-scene-input" onSubmit={e=>{e.preventDefault();if(run.current?.live?.submitInterruptionText(answer)){setAnswer("");setNotice("")}}}>
    <input value={answer} maxLength={500} disabled={!canJoin} onChange={e=>setAnswer(e.target.value)} placeholder={L("想說什麼？","Join the conversation")} aria-label={L("文字插話","Text interruption")}/>
    <button type="submit" disabled={!canJoin||!answer.trim()}>{L("送出","Send")}</button>
   </form>
   <div className="role-scene-controls">
    {status==="recording"?<><button type="button" disabled={!captureReady} onClick={finishRecording}>{L("說完了","Done speaking")}</button><button type="button" onClick={()=>run.current?.live?.cancelLearner()}>{L("取消","Cancel")}</button></>:<button type="button" disabled={!canJoin} onClick={()=>void record()}>{L("🎙 語音插話","🎙 Speak")}</button>}
    <button type="button" onClick={()=>{stop();setNotice(L("演出已結束","Scene stopped"))}}>{status==="connecting"?L("取消連線","Cancel connection"):L("結束","End")}</button>
   </div>
  </>}
 </section>;
}
