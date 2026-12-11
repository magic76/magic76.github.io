import {useState} from "react";
import {useNavigate} from "react-router-dom";
import {useTranslation} from "react-i18next";
import type {useLiveSession} from "../live/useLiveSession";
export function useTeacherLiveEntryOptions({live,sessionActive,course,endingCourse}:{live:ReturnType<typeof useLiveSession>;sessionActive:boolean;course:boolean;endingCourse:boolean}){
 const navigate=useNavigate();
 const {t}=useTranslation(["lesson","teacher"]);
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

 </>;
 return teacherOptions;
}
