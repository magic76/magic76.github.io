import {useTeacherStore,type LearnerSpeakingLevel,type SpeakingPace} from "../store/teacherStore";
import {personalMemoryEnabled,studentMemories,saveStudentMemory,updateStudentMemory} from "./studentMemory";
import {LEARNING_GOALS,type LearningGoal} from "./learningPreferencePilotCopy";

export type PilotPreferences={level:LearnerSpeakingLevel;goal:LearningGoal|null;correction:"natural"|"practice"|null;pace:SpeakingPace};
export function canSavePilotGoal(){try{return personalMemoryEnabled()}catch{return false}}
/** The draft is applied only after explicit confirmation. Use the live teacher's existing local settings. */
export function readPilotPreferences():PilotPreferences{
 const s=useTeacherStore.getState();
 const active=canSavePilotGoal()?studentMemories(s.targetLanguage).find(item=>item.active&&item.type==="goal"&&Object.values(LEARNING_GOALS).some(value=>value===item.detail)):undefined;
 const goal=(Object.keys(LEARNING_GOALS) as LearningGoal[]).find(key=>LEARNING_GOALS[key]===active?.detail)??null;
 return {level:s.learnerSpeakingLevel,goal,correction:s.conversationMode==="scenario"?null:s.conversationMode,pace:s.speakingPace};
}
export function applyPilotPreferences(draft:PilotPreferences){
 const s=useTeacherStore.getState();
 // Never enable memory on behalf of the learner. Only replace a known preset goal, not other self-authored or inferred goals.
 if(draft.goal&&canSavePilotGoal()){
  const goal=LEARNING_GOALS[draft.goal];
  const current=studentMemories(s.targetLanguage).find(item=>item.active&&item.type==="goal"&&Object.values(LEARNING_GOALS).some(value=>value===item.detail));
  if(current?.detail!==goal){
   if(current)updateStudentMemory(s.targetLanguage,current.id,{detail:goal});
   else saveStudentMemory(s.targetLanguage,"goal",goal);
  }
 }
 s.setLearnerSpeakingLevel(draft.level);
 if(draft.correction)s.setConversationMode(draft.correction);
 s.setSpeakingPace(draft.pace);
}
