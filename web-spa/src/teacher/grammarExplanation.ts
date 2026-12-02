import {courseLesson} from "./courseCatalog";
import {grammarReaderNote} from "./grammarReaderNotes";
import {FREE_GRAMMAR_TOPICS,topicCourseMaterial} from "./topicCourseMaterials";

/** Only catalog IDs can select a grammar explanation; no URL text enters the prompt. */
export function grammarExplanation(id:string){
 const lesson=courseLesson(id),extra=FREE_GRAMMAR_TOPICS.find(topic=>topic.id===id);
 const material=topicCourseMaterial(id);
 if(!material||(!extra&&lesson?.specialty!=="grammar"))return null;
 const titleEn=extra?.en||lesson?.titleEn||"",titleZh=extra?.zh||lesson?.titleZh||titleEn;
 const level=extra?.level||lesson?.level||"";
 const returnHref="/teacher/course/grammar?"+(extra?"study=":"briefing=")+encodeURIComponent(id);
 const opening="[GRAMMAR OPENING] Explain "+titleEn+" now using a short concrete example. No greeting or diagnostic question; invite the learner to ask about the rule.";
 return {titleEn,titleZh,level,material,returnHref,note:grammarReaderNote(id),opening};
}
export function grammarExplainHref(id:string,scroll:number){
 return "/teacher/live?intent=review&grammar="+encodeURIComponent(id)+"&scroll="+Math.max(0,Math.round(scroll));
}
export function grammarScroll(value:unknown):number|null{
 if(typeof value!=="number"&&typeof value!=="string")return null;
 if(value==="")return null;
 const n=Number(value);
 return Number.isSafeInteger(n)&&n>=0&&n<=1000000?n:null;
}
export function grammarExplanationPolicy(context:NonNullable<ReturnType<typeof grammarExplanation>>){
 return "[GRAMMAR EXPLANATION — user is reading a lesson, not taking a graded course]\n"+
  "Topic: "+context.titleEn+"; CEFR: "+context.level+".\n"+
  "Curated rule: "+context.material.ruleEn+"\n"+
  "Contrast: "+context.material.contrast+"\n"+
  (context.note?"Pattern: "+context.note[0]+". Example: "+context.note[1]+"\n":"")+
  "Explain the rule immediately in the configured teaching language and give a short everyday example. Adapt to the learner's questions; offer additional examples or optional practice when asked. Do not require a diagnostic question, a five-stage lesson, an assessment or completion. Use the available visual reply tool for a concise contrast or sentence pattern when helpful. Do not claim to have shown anything unless the tool succeeds.";
}
