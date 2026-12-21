import {useLocation} from "react-router-dom";
import {getAssessmentMemberId} from "../lib/accountSession";
import {homeNoteOpening,readHomeNote} from "../pages/homeNotePractice";
import {roomOpening} from "./Room";
import {pictureLessonFor,picturePolicyFor} from "./pictureLessonData";
import {fortuneSpeakingOpening,type FortuneSpeakingKind,type FortuneSpeakingContext} from "./fortuneSpeaking";
import {liveCourseOpening} from "./liveCourseGuide";
import {conversationOpening,type ConversationIntent} from "./conversationIntent";
import {DEFAULT_TEACHER_OPENING,LEAN_TEACHER_OPENING,LEAN_TEACHER_CONTINUE,REVIEW_TEACHER_OPENING,teacherResumeOpening,teacherRoleplayOpening} from "./teacherOpeningPrompts";
import type {CourseLesson} from "./courseTypes";

type OpeningContext={
 language:string;
 lean?:boolean;
 fortuneKind:FortuneSpeakingKind|null;
 fortuneContext:FortuneSpeakingContext|null;
 news:{opening:string}|null;
 material:{opening:string}|null;
 isReview:boolean;
 previous:{turns?:readonly {input?:string;output?:string}[]}|null;
 isGuidedCourse:boolean;
 course:CourseLesson|null;
 isRoleplay:boolean;
 mission:{title:string}|null;
 scene:string;
 intent:ConversationIntent|null;
};

/** Select the existing teacher mode and opening without mounting the call or loading course catalogs. */
export function teacherOpening({language,lean,fortuneKind,fortuneContext,news,material,isReview,previous,isGuidedCourse,course,isRoleplay,mission,scene,intent}:OpeningContext){
 const room=(scene==="Bedroom"||!!pictureLessonFor(scene))&&language==="英文"&&!mission&&!material&&!news&&!fortuneKind&&!isReview&&!intent;
 const opening=room?(scene==="Bedroom"?roomOpening:picturePolicyFor(scene)):fortuneKind
  ?fortuneSpeakingOpening(fortuneKind,fortuneContext)
  :news
  ?news.opening
  :material
  ?material.opening
  :isReview
  ?REVIEW_TEACHER_OPENING
  :previous?.turns?.length
  ?teacherResumeOpening(previous.turns)
  :isGuidedCourse&&course
   ?liveCourseOpening(course)
  :isRoleplay
   ?teacherRoleplayOpening(mission?.title||scene||"selected")
   :intent==="continue"
    ?(lean?LEAN_TEACHER_CONTINUE:conversationOpening(intent,"teacher"))
    :(lean?LEAN_TEACHER_OPENING:DEFAULT_TEACHER_OPENING);
 return {room,opening};
}

// A notebook topic is supplied only after the learner explicitly chooses to practice it.
export function useTeacherOpening(context:OpeningContext){
 const location=useLocation();
 const normal=teacherOpening(context);
 const {intent,course,mission,fortuneKind,material,news,scene,previous}=context;
 if(intent!=="continue"||course||mission||fortuneKind||material||news||scene||previous||
    new URLSearchParams(location.search).get("from")!=="home-note")return normal;
 const note=readHomeNote(location.state?.homeNoteId,getAssessmentMemberId());
 return note?{room:false,opening:homeNoteOpening(note)}:normal;
}
