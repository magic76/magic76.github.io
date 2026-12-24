import {useState} from "react";
import {useTranslation} from "react-i18next";
import type {ReturnTypeOfLive} from "../live/types";
import {LiveControls} from "../live/LiveControls";
import {LiveComposer,useCallComposerDock} from "../live/LiveComposer";
import {FriendCallControls,FriendCallEnd} from "../friends/FriendCallControls";
import {FriendCallCaptions} from "../friends/FriendCallCaptions";
import {FriendCallMenu,FriendCallMenuTrigger} from "../friends/FriendCallMenu";
import {FriendVoiceMute} from "../friends/FriendVoiceMute";
import {FriendCallMenuPreferences} from "../friends/FriendCallMenuPreferences";
import {LanguageModePicker,LivePacePicker,liveSettingLocked} from "../components/ConversationPreferences";
import {useTeacherStore,type TeachingMode} from "../store/teacherStore";
import {teacherLanguageTransition} from "./teacherLanguage";
import {accentOptions,accentLabel,type RegionalPreference} from "./teacherAccent";
import {TeacherAvatar} from "./TeacherAvatar";
import {teacherCallStatusKey,teacherPresenceState} from "./teacherCallStatus";
import type {TeacherProfile} from "./teacherProfiles";
import {Arrow} from "../components/Arrow";
import "../friends/friendCall.css";
import "./teacherCall.css";

export function textbookCallActive(state:ReturnTypeOfLive["state"]){
 return ["requesting-mic","connecting","listening","speaking","ending","reporting"].includes(state);
}
type Props={live:ReturnTypeOfLive;profile:TeacherProfile;language:string;level:string;region:RegionalPreference;onRegion:(preference:RegionalPreference)=>void;translationEnabled:boolean;onTranslationToggle:()=>void;onEnd:()=>void|Promise<unknown>};

export function TextbookCallHeader({live,profile,language,level,region,onRegion,translationEnabled,onTranslationToggle,onEnd,immersive}:Props&{immersive:boolean}){
 const {t,i18n}=useTranslation(["lesson","teacher","voice","settings"]);
 const s=useTeacherStore(),[open,setOpen]=useState(false),[note,setNote]=useState("");
 const active=textbookCallActive(live.state),connected=live.state==="listening"||live.state==="speaking";
 const change=(mode:TeachingMode)=>{
  if(liveSettingLocked(live)||mode===s.teachingMode)return;
  if(connected&&!live.sendControl(teacherLanguageTransition(language,s.nativeLanguage,mode,s.learnerSpeakingLevel))){
   setNote(t("teacher:tutor.modeChangeFailed"));return;
  }
  s.setTeachingMode(mode);setNote(t(connected?"friends:chatModeChanged":"friends:chatModeSavedNext"));
 };
 return <header className="textbook-tutor-header">
  <button type="button" className="btn secondary small textbook-back" aria-label={t("teacher:briefing.back")} onClick={()=>void onEnd()}><Arrow direction="left"/></button>
  <div className="textbook-tutor-avatar"><TeacherAvatar profile={profile} decorative/></div>
  <div className="textbook-tutor-copy"><h1>{profile.name}</h1><small>{t("friends:languages."+language,{defaultValue:language})} · {level}</small></div>
  <div className="textbook-header-status"><strong>{t("textbook.kicker")}</strong>{immersive&&<span className="textbook-presence" data-state={teacherPresenceState(live)} role="status"><i/>{t(teacherCallStatusKey(live),{name:profile.name})}</span>}</div>
  {connected&&<FriendVoiceMute volume={live.volume} onVolume={live.setVolume} compact/>}
  <FriendCallMenuTrigger active open={open} label={t("voice:callCaptions.more")} onToggle={()=>setOpen(v=>!v)}/>
  {active&&<FriendCallEnd live={live} onEnd={onEnd}/>}
  <FriendCallMenu inCall open={open} onClose={()=>setOpen(false)} title={t("voice:callCaptions.more")} closeLabel={t("voice:callCaptions.closeMenu")}>
   <div className="friend-call-settings">
    <LanguageModePicker role="teacher" mode={s.teachingMode} onChange={change} disabled={liveSettingLocked(live)} note={note}/>
    <LivePacePicker role="teacher" live={live}/>
    <label className="textbook-accent-setting"><span>{t("teacher:tutor.accent")}</span><select className="field" disabled={active} value={region.region} onChange={e=>onRegion({...region,region:e.target.value as RegionalPreference["region"]})}>{accentOptions(language).map(a=><option key={a.value} value={a.value}>{accentLabel(language,a.value,i18n.resolvedLanguage||i18n.language,t("settings:group.automatic"),t("teacher:tutor.customAccent"))}</option>)}</select></label>
    {region.region==="custom"&&<label className="textbook-accent-setting"><span>{t("teacher:tutor.customAccent")}</span><input className="field" disabled={active} maxLength={180} value={region.custom} onChange={e=>onRegion({...region,custom:e.target.value})}/></label>}
    {active&&<small>{t("live.tools.nextNote")}</small>}
    <FriendCallMenuPreferences showHints={false} hintsEnabled={false} hintsLocked onHintsToggle={()=>{}} translationEnabled={translationEnabled} onTranslationToggle={onTranslationToggle}/>
   </div>
  </FriendCallMenu>
 </header>;
}

export function TextbookCallPanel({live,profile,language,translationEnabled,onEnd,guestAuxiliary=false,manualSpeaking=false,speechMode,statusLabel,blocked=false}:Pick<Props,"live"|"profile"|"language"|"translationEnabled"|"onEnd">&{guestAuxiliary?:boolean;manualSpeaking?:boolean;speechMode?:(manual:boolean)=>boolean;statusLabel?:string;blocked?:boolean}){
 const {t}=useTranslation(["lesson","teacher","voice"]),native=useTeacherStore(s=>s.nativeLanguage);
 const active=textbookCallActive(live.state);
 const voiceConnected=live.micEnabled&&(live.state==="listening"||live.state==="speaking")||!!live.rejoining;
 const composerDock=useCallComposerDock(voiceConnected);
 const showCaptions=active||live.state==="error"&&Boolean(live.captionTurns.length||live.input||live.output);
 return <>
  {showCaptions&&<div className="textbook-call-captions" role="log" aria-label={t("textbook.camera.transcriptAria")}><FriendCallCaptions guestAuxiliary={guestAuxiliary} name={profile.name} turns={live.captionTurns} input={live.input} output={live.output} learningLanguage={language} nativeLanguage={native} speaking={live.state==="speaking"} compactSpeaker translationEnabled={translationEnabled} recognitionInterrupted={live.state==="error"} waitingText={t("voice:callCaptions.waitingForTeacher")}/></div>}
  <div className="textbook-call-dock">{active?<FriendCallControls live={live} onEnd={onEnd} dock={composerDock} manualSpeaking={manualSpeaking} speechMode={speechMode} statusLabel={statusLabel} header/>:<LiveControls live={live} onEnd={onEnd}/>}</div>
  {showCaptions&&<LiveComposer live={live} blocked={blocked} {...composerDock.composerProps}/>}
 </>;
}
