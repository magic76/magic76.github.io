import {usePhotoPreview} from "../live/CallPhotoPreview";
import {useEffect,useRef,useState,type CSSProperties,type ChangeEvent} from "react";
import {useTranslation} from "react-i18next";
import {Arrow} from "../components/Arrow";
import {DesktopLivePanel} from "../components/DesktopLivePanel";
import {FriendCallCaptions} from "../friends/FriendCallCaptions";
import {FriendCallControls,FriendCallEnd,CallStatus,useCallStage} from "../friends/FriendCallControls";
import {FriendCallMenuPreferences} from "../friends/FriendCallMenuPreferences";
import {useCallTranslationPreference} from "../friends/useCallTranslationPreference";
import {replyHintsLocked,type useSuggestedReplies} from "../live/useSuggestedReplies";
import {friendDock} from "../teacher/TeacherLiveTools";
import {FriendCallMenu,FriendCallMenuTrigger} from "../friends/FriendCallMenu";
import {FriendChatHistory} from "../friends/FriendChatHistory";
import {FriendVoiceMute} from "../friends/FriendVoiceMute";
import {useFriendBodyTheme,useFriendTextViewport,useFriendVoiceTheme} from "../friends/useFriendTextViewport";
import {friendVisualStateKey,friendVoiceStatusKey,isFriendCallActive} from "../friends/friendVoiceStatusKey";
import {LiveComposer,useCallComposerDock} from "../live/LiveComposer";
import {LiveControls,ResumeGate} from "../live/LiveControls";
import {GuestLiveStarter} from "../live/GuestLiveStarter";
import {GuestTrialFinish} from "../live/GuestTrialExperience";
import {useCallSpeechMode} from "../live/useCallSpeechMode";
import type {ReturnTypeOfLive} from "../live/types";
import {geminiKey} from "../lib/runtime";
import {nativeLanguageName,type NativeLanguage} from "../teacher/teacherLocale";
import type {Soul} from "./soulData";
import "../friends/friends.css";
import "../friends/friendCall.css";
import "../friends/friendCallFocus.css";
import "./customFriends.css";

type Props={mirror?:boolean;mirrorReplyLanguage?:NativeLanguage;soul:Soul;en:boolean;live:ReturnTypeOfLive;sp:ReturnType<typeof useCallSpeechMode>;guest:boolean;setGuest:(value:boolean)=>void;replyHints:ReturnType<typeof useSuggestedReplies>;guestAuxiliaryToken?:string;setGuestAuxiliaryToken:(value:string|undefined)=>void;onReturn:()=>void;error:string;canAttach:boolean;onAttach:(event:ChangeEvent<HTMLInputElement>)=>Promise<void>};

/** The standard call presentation, with the original isolated Souls session and credential policy. */
export function CustomFriendCallView({mirror=false,mirrorReplyLanguage,soul,en,live,sp,guest,setGuest,replyHints,guestAuxiliaryToken,setGuestAuxiliaryToken,onReturn,error,canAttach,onAttach}:Props){
 const {enabled:translationEnabled,toggle:toggleTranslation}=useCallTranslationPreference();
 const {t}=useTranslation(["voice","friends"]);
 const [menu,setMenu]=useState(false),[leaving,setLeaving]=useState(false);
 const [textMode,setTextMode]=useState(false),[copyNotice,setCopyNotice]=useState("");
 const voiceSettings=useRef<{muted:boolean;volume:number}|null>(null);
 const closing=useRef(false),stage=useCallStage(live);
 const active=isFriendCallActive(live.state),connected=live.micEnabled&&(live.state==="listening"||live.state==="speaking");
 const interrupted=live.state==="error"&&Boolean(live.captionTurns.length||live.input||live.output);
 const dock=useCallComposerDock(connected);
 // Keep this exact metered Live connection; mute the input frames and local playback only.
 const changeMode=(next:boolean)=>{
  if(!mirror||!connected||next===textMode||live.readingPhase==="reading")return;
  if(next){
   voiceSettings.current={muted:live.muted,volume:live.volume};
   if(!live.muted)live.toggleMute();
   live.setVolume(0,false);
   live.setPlaybackSuppressed(true);
  }else if(voiceSettings.current){
   const previous=voiceSettings.current;voiceSettings.current=null;
   if(live.muted!==previous.muted)live.toggleMute();
   live.setPlaybackSuppressed(false);
   live.setVolume(previous.volume,false);
   dock.close();
  }
  setTextMode(next);
 };
 const {muted,volume,toggleMute,setVolume,setPlaybackSuppressed}=live;
 useEffect(()=>{
  if(!mirror||!textMode||!connected)return;
  if(!muted)toggleMute();
  if(volume!==0)setVolume(0,false);
  setPlaybackSuppressed(true);
 },[mirror,textMode,connected,muted,volume,toggleMute,setVolume,setPlaybackSuppressed]);
 const copyConversation=async()=>{
  const latest=live.captionTurns.at(-1);
  const input=live.input.trim(),output=live.output.trim();
  const rows=[...live.captionTurns];
  const pending={input:input&&input!==latest?.input?.trim()?input:"",output:output&&output!==latest?.output?.trim()?output:""};
  if(pending.input||pending.output)rows.push(pending);
  const text=rows.map(turn=>[turn.input?.trim()?`${en?"You":"你"}：${turn.input}`:"",turn.output?.trim()?`${soul.name}：${turn.output}`:""].filter(Boolean).join("\n")).filter(Boolean).join("\n\n");
  if(!text)return;
  try{await navigator.clipboard.writeText(text);setCopyNotice(en?"Copied conversation":"已複製對話紀錄")}catch{setCopyNotice(en?"Copy failed; try again":"複製失敗，請重試")}
 };
 const photo=usePhotoPreview(connected,!en,setMenu,"custom",{id:soul.id,name:soul.name,avatar:soul.photos[0]?.image||""});
 useFriendBodyTheme(false);useFriendVoiceTheme(!active);useFriendTextViewport(true,stage);
 const needsKey=live.state==="error"&&live.errorKind==="key";
 // The slow hint means the transport is already timing a submitted turn, not asking for more speech.
 const voicePhase=!mirror&&live.connectionHint==="slow"&&live.voicePhase==="pause"?"processing":live.voicePhase;
 const visual=friendVisualStateKey(live.state,voicePhase,needsKey);
 const speechStatus=!mirror&&voicePhase==="processing"&&live.readingPhase==="ready"?"":sp.status(live,t("friends:liveStatus.processing"));
 const status=speechStatus||t(friendVoiceStatusKey(live.state,voicePhase,needsKey,active,live.micEnabled,live.muted),{ns:"friends",name:soul.name});
 const language=en?"英文":"中文",nativeLanguage=en?"en":"zh-TW";
 const end=async(preserve=false)=>{
  if(closing.current)return;
  closing.current=true;setLeaving(true);setMenu(false);
  try{await live.stop(true,preserve)}finally{onReturn()}
 };
 const avatar=soul.photos[0]?.image?<img className="crew-friend-avatar" src={soul.photos[0].image} alt=""/>:<span className="crew-friend-avatar custom-call-initial" aria-hidden="true">{soul.name.slice(0,1)}</span>;
 const captionAvatar=mirror?<span className="mirror-caption-initial" aria-hidden="true">{soul.name.slice(0,1)}</span>:undefined;
 if(leaving)return <main className="session-shell"><p role="status">{t("compact.finishing")}</p></main>;
 return <>
  <header className="app-header"><div className="shell inner">
   <div className="app-brand"><button type="button" className="back-btn" onClick={()=>void end(true)} aria-label={t("friendLive.backAria")}><Arrow direction="left" className="crew-arrow--plain"/></button>
    <div className="app-title"><strong>{soul.name}</strong><small>{mirror?(mirrorReplyLanguage?nativeLanguageName(mirrorReplyLanguage):(en?"Inner Mirror":"自我之鏡")):t("friendLive.brand",{language:en?"English":"中文"})}</small></div>
   </div>
   <div className="friend-call-header-actions">{!active&&<CallStatus live={live} state={visual} label={status}/>}{connected&&!textMode&&<FriendVoiceMute volume={live.volume} onVolume={live.setVolume} compact/>}<FriendCallMenuTrigger active={active} open={menu} label={t("callCaptions.more")} onToggle={()=>setMenu(v=>!v)}/>{active&&<FriendCallEnd live={live} onEnd={end}/>}</div>
  </div></header>
  <main className="session-shell friend-live-page custom-friend-call" data-mirror-text={mirror&&textMode||undefined} style={soul.photos[0]?.image?{"--call-bg-image":`url("${soul.photos[0].image}")`} as CSSProperties:undefined}>
   <div className="desktop-live-workspace friend-desktop-workspace"><section ref={stage} className={"live-stage friend-live-stage"+(active||interrupted?" friend-phone-stage":" friend-precall-stage")} data-state={live.state} aria-label={t("friendLive.stageAria",{name:soul.name})}>
    <div className="live-identity"><div className="friend-voice-avatar-anchor">
     <div className={"friend-live-avatar "+(live.state==="speaking"?"speaking":"")} data-state={visual} data-voice-connected={connected||undefined} data-output-muted={(connected&&live.volume===0)||undefined}>{avatar}</div>
    </div><h1>{soul.name}</h1><p>{soul.description}</p></div>
    {mirror&&connected&&<div className="mirror-live-mode" role="group" aria-label={en?"Conversation mode":"對話模式"}><button type="button" aria-pressed={!textMode} disabled={live.readingPhase==="reading"} onClick={()=>changeMode(false)}>{en?"Voice":"語音"}</button><button type="button" aria-pressed={textMode} disabled={live.readingPhase==="reading"} onClick={()=>changeMode(true)}>{en?"Text":"文字"}</button></div>}
    <ResumeGate live={live}>{!geminiKey()&&!guest?<GuestLiveStarter role="friend" allowPaid precall teacherAuxiliary onGrant={async grant=>{setGuest(true);replyHints.reset();setGuestAuxiliaryToken(grant.auxiliaryToken);await live.start(grant)}}/>:
     guest&&(live.state==="ended"||live.state==="error")?<GuestTrialFinish name={soul.name} expired={live.guestExpired} failed={live.state==="error"} metered={live.guestMetered} paid={live.paidVoice} onRetry={()=>setGuest(false)}/>:
     <div className="friend-shorts-controls">{active?<FriendCallControls live={live} onEnd={end} keyboard={mirror?dock.button:friendDock(live,{name:soul.name},dock,sp.available)} dock={dock} textMode={mirror&&textMode} manualSpeaking={sp.manual} speechMode={sp.switcher(live)} statusLabel={mirror&&textMode?(live.state==="speaking"?(en?"AI is replying…":"AI 回覆中…"):(en?"Text mode · Live connected":"文字模式 · Live 已連線")):status} header interruptLabel={t("friendLive.interrupt")} showVoiceBalance/>:<LiveControls live={live} onEnd={end} prominentInterrupt/>}</div>}</ResumeGate>
    <FriendCallMenu inCall open={menu} onClose={()=>setMenu(false)} title={t("callCaptions.more")} closeLabel={t("callCaptions.closeMenu")}>
     <FriendCallMenuPreferences hintsEnabled={replyHints.enabled} hintsLocked={replyHintsLocked(live.state)} onHintsToggle={replyHints.toggle} translationEnabled={translationEnabled} onTranslationToggle={toggleTranslation} showHints={!mirror} showTranslation={!mirror}/>
     {!textMode&&photo.button}
     {mirror&&<><button type="button" className="mirror-copy-conversation" disabled={!live.captionTurns.length&&!live.input&&!live.output} onClick={()=>void copyConversation()}>{en?"Copy this conversation":"複製本次對話紀錄"}</button>{copyNotice&&<p role="status">{copyNotice}</p>}</>}
     {canAttach&&<label className="custom-call-photo">{en?"Send a photo":"傳送照片給 AI"}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={live.visionSending} onChange={event=>{setMenu(false);void onAttach(event)}}/></label>}
     <FriendChatHistory turns={live.captionTurns} friendName={soul.name} youLabel={t("friendLive.youLabel")} summary={t("friendLive.historySummary")}/>
    </FriendCallMenu>
    {!textMode&&!dock.expanded&&photo.portrait}
    {active||interrupted?<FriendCallCaptions inlineLearning name={soul.name} guestAuxiliary={Boolean(guestAuxiliaryToken)} turns={live.captionTurns} input={live.input} output={live.output} photo={live.captionMedia.photo} recognizingPending={live.captionMedia.recognizingPending} learnerDraft={live.captionMedia.learnerDraft} recognitionInterrupted={interrupted} learningLanguage={language} nativeLanguage={nativeLanguage} speaking={live.state==="speaking"} speakerAvatar={captionAvatar} captionLanguage={mirrorReplyLanguage} compactSpeaker={!mirror} translationEnabled={!mirror&&translationEnabled} completedAssists={replyHints.assists} suggestionsEnabled={!mirror&&replyHints.enabled}/>:null}
    {(active||interrupted)&&<LiveComposer live={live} {...dock.composerProps} collapsed={textMode?false:dock.composerProps.collapsed} onClose={textMode?undefined:dock.composerProps.onClose} blocked={sp.blocked(live)}/>}
    {error&&<p role="alert">{error}</p>}
   </section>{active&&live.micEnabled&&!textMode&&<DesktopLivePanel kind="friend" label={soul.name} language={language} turns={live.captionTurns} input={live.input} output={live.output} state={live.state}/>}</div>
  </main>
 </>;
}
