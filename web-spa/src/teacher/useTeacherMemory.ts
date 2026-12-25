import {getAssessmentMemberId} from "../lib/accountSession";
import {useMemo,useRef} from "react";
import {coursePlacementContext,isEnglishPlacement} from "./coursePlacementContext";
import {loadEnglishAssessment} from "./englishAssessmentResult";
import type {useInlineTeacherBoard} from "./InlineTeacherBoard";
import {createTeacherLiveMemory,FRIEND_MEMORY_TOOL,FRIEND_MEMORY_TOOLS,getPersonalMemoryEpoch,personalMemoryEnabled,teacherTopicContext,TEACHER_TOPIC_POLICY} from "./studentMemory";
import {prescriptionMemoryContext} from "../pages/prescriptionMemory";

type Board=Pick<ReturnType<typeof useInlineTeacherBoard>,"tools"|"onToolCall">;

/** Compose local topic memory with the existing whiteboard without changing its gate. */
export function useTeacherMemory(teacherId:string,language:string,eligible:boolean,board:Board,checkpoint:{current:boolean}){
 const memory=useMemo(()=>createTeacherLiveMemory(teacherId,language),[teacherId,language]);
 const profileSession=useRef<{memory:typeof memory;epoch:number}|null>(null);
 const enabled=eligible&&personalMemoryEnabled();
 const assessmentOwner=getAssessmentMemberId();
 const assessmentContext=()=>{const r=isEnglishPlacement(language)?loadEnglishAssessment(personalMemoryEnabled()):null;return r?"\n[PRIOR ENGLISH INTERVIEW — provisional learning guidance, not a certified score] "+JSON.stringify(r)+". Adapt practice to observed ability; prioritize focus skills, use pronunciation and fluency only as provisional audio observations if present, and listening only as conversational comprehension. Missing dimensions are unassessed; do not invent scores or claim independent listening or acoustic measurements.\n":""};
 const canSaveProfile=()=>personalMemoryEnabled()&&profileSession.current?.memory===memory&&profileSession.current.epoch===getPersonalMemoryEpoch();
 return {
  enabled,canSaveProfile,
  needsFinal:(turns:Parameters<typeof memory.complete>[0])=>!checkpoint.current||turns.filter(t=>Boolean(t.input?.trim())).length>1,
  config:{
   tools:enabled?[...(board.tools||[]),...FRIEND_MEMORY_TOOLS]:board.tools,
   guestFriendMemory:enabled,guestMemoryTools:enabled?FRIEND_MEMORY_TOOLS:undefined,
   checkpointEpoch:()=>enabled&&personalMemoryEnabled()?String(getPersonalMemoryEpoch()):null,
   // The speaking prescription is one shared profile: every teacher entry
   // (home, learn, photo note, course, material, questionnaire) carries it,
   // even where topic-memory capture is ineligible. Consent gates it inside.
   topicMemoryContext:()=>personalMemoryEnabled()?(enabled?teacherTopicContext(teacherId,language)+TEACHER_TOPIC_POLICY+(assessmentOwner&&getAssessmentMemberId()===assessmentOwner?coursePlacementContext(language,true)+assessmentContext():""):"")+prescriptionMemoryContext("teacher"):"",
   onMemorySessionStart:()=>{
    memory.reset();checkpoint.current=false;
    profileSession.current={memory,epoch:getPersonalMemoryEpoch()};
   },
   onGuestMemoryTurn:(turns:Parameters<typeof memory.complete>[0])=>{if(enabled)memory.complete(turns)},
   onToolCall:(call:Parameters<typeof memory.onCall>[0])=>call.name===FRIEND_MEMORY_TOOL
    ?enabled?memory.onCall(call):{ok:false,error:"memory-disabled"}
    :board.onToolCall(call)
  }
 };
}
