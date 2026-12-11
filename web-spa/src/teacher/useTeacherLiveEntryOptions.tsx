import {useState} from "react";
import {useNavigate} from "react-router-dom";
import {useTranslation} from "react-i18next";
import type {useLiveSession} from "../live/useLiveSession";
import {useTeacherStore,type LearnerSpeakingLevel} from "../store/teacherStore";
import type {getTeacherProfile} from "./teacherProfiles";
import {teacherLanguageLiveHint} from "./teacherLanguageUx";
import {nativeLanguageName} from "./teacherLocale";
import {friendSpokenLanguage} from "../friends/friendLanguage";
import {teacherProfileDisplay} from "./teacherProfileLocale";

export function useTeacherLiveEntryOptions({live,sessionActive,course,endingCourse,fortuneKind,mission,profile,isRoleplay,effectiveLevel,compact=false}:{live:ReturnType<typeof useLiveSession>;sessionActive:boolean;course:boolean;endingCourse:boolean;fortuneKind:boolean;mission:boolean;profile:ReturnType<typeof getTeacherProfile>;isRoleplay:boolean;effectiveLevel:LearnerSpeakingLevel;compact?:boolean}){
 const s=useTeacherStore(),navigate=useNavigate();
 const {t,i18n:locale}=useTranslation(["lesson","teacher"]),english=locale.language==="en",zh=locale.language==="zh-TW";
 const [changingTeacher,setChangingTeacher]=useState(false),[switchError,setTeacherSwitchError]=useState("");
 const changeTeacher=async()=>{
  if(changingTeacher)return;
  if(sessionActive){
   const confirmation=course
    ?t("live.changeConfirmCourse")
    :t("live.changeConfirm");
   if(!window.confirm(confirmation))return;
  }
  setChangingTeacher(true);setTeacherSwitchError("");
  try{
   await live.stop(true);
   navigate("/learn",{state:{openTeacherPicker:true}});
  }catch{
   setChangingTeacher(false);
   setTeacherSwitchError(t("live.endSessionFailed"));
  }
 };
 const teacherOptions=<>
 <div className="teacher-live-entry-actions">
 <button type="button" className="teacher-live-change-action" onClick={()=>void changeTeacher()} disabled={changingTeacher||endingCourse}>{changingTeacher?t("live.switching"):t("live.changeTeacher")}</button>
    </div>
 {switchError&&<p className="teacher-switch-error" role="alert">{switchError}</p>}
   {!compact&&<><p>{fortuneKind?t("live.fortuneDesc"):mission?t("live.missionDesc"):teacherProfileDisplay(profile,locale.resolvedLanguage||"en").description}</p>
   {!isRoleplay&&<p className="teacher-native-help teacher-live-language-hint" role="note">{teacherLanguageLiveHint(
    s.teachingMode,effectiveLevel,nativeLanguageName(s.nativeLanguage),
    zh?s.targetLanguage:friendSpokenLanguage(s.targetLanguage),english,locale.resolvedLanguage||"en")}</p>}</>}
 </>;
 return teacherOptions;
}
