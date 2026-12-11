import {useState} from "react";
import {useTranslation} from "react-i18next";
import {useTeacherStore,type TeachingMode,type LearnerSpeakingLevel} from "../store/teacherStore";
import {ConversationSummary,LanguageModePicker,LivePacePicker,liveSettingLocked} from "../components/ConversationPreferences";
import {teacherLanguageTransition} from "./teacherLanguage";
import {teacherLanguageLiveHint} from "./teacherLanguageUx";
import {nativeLanguageName} from "./teacherLocale";
import {friendSpokenLanguage} from "../friends/friendLanguage";
import {useCallTranslationPreference} from "../friends/useCallTranslationPreference";
import {FriendCallMenuPreferences} from "../friends/FriendCallMenuPreferences";
import {replyHintsLocked,type useSuggestedReplies} from "../live/useSuggestedReplies";
import type {useLiveSession} from "../live/useLiveSession";
export const useTeacherCallDisplay=()=>useCallTranslationPreference();
export function TeacherConversationSummary({roleplay,onOpen}:{roleplay:boolean;onOpen:()=>void}){
 const s=useTeacherStore();
 return <ConversationSummary role="teacher" language={s.targetLanguage} mode={roleplay?"immersion":s.teachingMode} pace={s.speakingPace} onOpen={onOpen}/>;
}
export function TeacherConversationSettings({live,roleplay,level,hints,display}:{live:ReturnType<typeof useLiveSession>;roleplay:boolean;level:LearnerSpeakingLevel;hints:ReturnType<typeof useSuggestedReplies>;display:ReturnType<typeof useTeacherCallDisplay>}){
 const {t,i18n}=useTranslation(["teacher","friends","settings"]);
 const s=useTeacherStore(),[note,setNote]=useState<"changed"|"saved"|"failed"|"">("");
 const locked=liveSettingLocked(live),mode=roleplay?"immersion":s.teachingMode;
 const change=(chosen:TeachingMode)=>{
  if(roleplay||locked||chosen===s.teachingMode)return;
  const connected=["listening","speaking"].includes(live.state);
  if(connected&&!live.sendControl(teacherLanguageTransition(s.targetLanguage,s.nativeLanguage,chosen,level))){setNote("failed");return;}
  s.setTeachingMode(chosen);
  setNote(connected?"changed":"saved");
 };
 const locale=i18n.resolvedLanguage||i18n.language;
 const hint=roleplay?t("teacher:tutor.roleplayLanguageLocked",{defaultValue:"Scenario practice uses full immersion."}):teacherLanguageLiveHint(mode,level,nativeLanguageName(s.nativeLanguage),locale==="zh-TW"?s.targetLanguage:friendSpokenLanguage(s.targetLanguage),locale==="en",locale);
 return <>
  <LanguageModePicker role="teacher" mode={mode} onChange={change} disabled={roleplay||locked} hint={hint} note={note?t(note==="failed"?"teacher:tutor.modeChangeFailed":note==="changed"?"friends:chatModeChanged":"friends:chatModeSavedNext",{defaultValue:note==="failed"?"Could not switch. Please try again.":"Preference saved."}):undefined}/>
  <LivePacePicker role="teacher" live={live}/><FriendCallMenuPreferences hintsEnabled={hints.enabled} hintsLocked={replyHintsLocked(live.state)} onHintsToggle={hints.toggle} translationEnabled={display.enabled} onTranslationToggle={display.toggle}/>
 </>;
}

/** Ordinary teacher modes share one explicit-activity socket. */
export function useTeacherSpeechMode(available:boolean){
 const {t}=useTranslation(["voice","lesson"]);
 const [selected,setSelected]=useState(true),manual=available&&selected;
 const change=(live:ReturnType<typeof useLiveSession>,next:boolean)=>{if(!available||next===selected||!live.setAutomaticSpeaking(!next))return false;setSelected(next);return true};
 const transport={manualSpeaking:available,automaticSpeaking:available?!manual:undefined};
 const switcher=(live:ReturnType<typeof useLiveSession>)=>available&&live.micEnabled&&(live.state==="listening"||live.state==="speaking")?(next:boolean)=>change(live,next):undefined;
 const picker=(locked:boolean,live:ReturnType<typeof useLiveSession>)=>available?<div className="friend-language-switch teacher-speech-mode" role="group" aria-label={t("controls.speechMode")}>
  <span className="friend-language-switch-title">{t("controls.speechMode")}</span>
  <div className="friend-language-options teacher-speech-mode-options">
   {([false,true] as const).map(value=><button type="button" key={String(value)} className={selected===value?"selected":""} aria-pressed={selected===value} disabled={locked&&!switcher(live)} onClick={()=>{if(locked)change(live,value);else setSelected(value)}}>{t(value?"controls.speechManual":"controls.speechAutomatic")}</button>)}
  </div>
  {locked&&!switcher(live)&&<small className="teacher-speech-mode-hint">{t("lesson:live.tools.switchLater")}</small>}
 </div>:null;
 const status=(live:ReturnType<typeof useLiveSession>)=>manual&&live.micEnabled&&(live.state==="listening"||live.state==="speaking")&&!live.openingProtected
  ?t(live.readingPhase==="reading"?"controls.manualFinish":live.readingPhase==="reviewing"||live.state==="speaking"?"controls.manualWaiting":"controls.manualStart"):"";
 const blocked=(live:ReturnType<typeof useLiveSession>)=>available&&(live.openingProtected||live.readingPhase!=="ready"||live.state==="speaking");
 return {available,manual,picker,status,blocked,transport,switcher};
}
