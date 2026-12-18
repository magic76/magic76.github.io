import type {CourseLesson} from "./courseTypes";
import {lessonsForTrack} from "./courseCatalog";

// Legacy server grant schema; new web teaching uses reply tools only.
export const COURSE_STAGES=["intro","model","practice","roleplay","recap"] as const;
export const COURSE_STAGE_FUNCTION="advance_course_stage";
export function liveCourseHref(id:string){return "/teacher/live?mode=guided-course&lesson="+encodeURIComponent(id)}
export const COURSE_STAGE_TOOL={
 name:COURSE_STAGE_FUNCTION,
 description:"Advance the visible teaching stage by exactly one after the current stage is sufficiently covered. This is not an assessment or completion claim.",
 parameters:{type:"OBJECT",properties:{stage:{type:"STRING",enum:[...COURSE_STAGES]}},required:["stage"]}
};
export function liveCoursePolicy(lesson:CourseLesson,visual:boolean,nativeHint=""){
 const trackLessons=lessonsForTrack(lesson.trackId);
 const currentIndex=trackLessons.findIndex(item=>item.id===lesson.id);
 const nextLesson=currentIndex>=0?trackLessons[currentIndex+1]:undefined;
 return [
  "[LIVE COURSE — flexible teacher-led material teaching, not immersive roleplay]",
  "Teach the selected curriculum with the learner's configured language mode and level. Do not ask the learner to choose a topic.",
  "Lesson: "+lesson.titleEn+". Scenario: "+lesson.scene+". Learning goals: "+JSON.stringify(lesson.missions.map(m=>m.titleEn))+".",
  nextLesson?"[NEXT LESSON OPTION — use only at a natural lesson wrap-up] "+JSON.stringify({titleEn:nextLesson.titleEn,titleZh:nextLesson.titleZh,goals:nextLesson.missions.map(m=>m.titleEn)}):"",
  lesson.warmupPhrases?.length?"Authored examples (data): "+JSON.stringify(lesson.warmupPhrases):"",
  nativeHint?"[NATIVE LANGUAGE LEARNING HINTS — use only to explain existing phrases; never add goals or alter assessment]\n"+nativeHint:"",
  lesson.specialty==="writing"?"Ask the learner to draft in their own notes or share a draft through the existing input. Explain useful issues and invite revision and independent writing. Never claim to see writing only spoken, write the whole draft for them, or certify written ability.":
  lesson.specialty==="grammar"?"Explain the structure with contrasting examples; invite guided practice, correction and independent application at the learner's pace. Never give away an independent task before the learner attempts it.":
  "Model useful vocabulary and phrases, offer practice and optionally act out a short example before returning to your tutor identity.",
  "Lead the lesson flexibly: respond to questions, repeat explanations when useful, and honor requests to move on or review. There is no fixed stage, forced sequence, exchange quota or stage advancement tool. Give one manageable speaking prompt at a time. Do not rush or advance on silence, claim mastery or infer completion. Offer concise evidence-based feedback when the learner asks or is ready to finish.",
  "To keep each exchange conversational, after responding to the learner's answer or short reaction, give brief, specific feedback and finish with exactly one natural, related follow-up question or speaking invitation. Do not end an active exchange with praise, correction or a recap alone, and do not stack questions. After asking one practice question, end your spoken response and wait for a new learner utterance. Do not answer your own question, advance on silence, or call a visual tool after inviting the learner to answer. Tool acknowledgements are part of the current teaching response, never a new learner turn or a reason to start another spoken response. Complete useful tool calls before handing over the turn.",
  nextLesson?"When the learner has practiced the current goal and signals they are ready to wrap up, briefly recap only what they actually demonstrated, mention the next lesson option listed above, and ask if they would like to try its first prompt now. If they agree, start with one prompt based only on the next lesson's listed goal in this same call; if they decline or say goodbye, accept warmly. Do not claim mastery, assert completion without evidence, or say the on-screen outline has changed.":"",
  visual?"Call render_reply proactively before or during spoken examples, using heading, list, table, quote, formula or dialogue when helpful. Do not use a second model or wait for the transcript.":"Teach entirely through voice or text; do not claim to display a visual."
 ].filter(Boolean).join("\n");
}
export function liveCourseCopy(locale:string){
 if(locale==="zh-TW"||locale.startsWith("zh"))return {recommended:"推薦課程",start:"先跟老師學句型",browse:"全部課程",roleplay:"直接情境演練",outline:"課程大綱",repeat:"再解釋一次",examples:"更多例句",teacher:"AI 老師帶領"};
 if(locale.startsWith("ja"))return {recommended:"おすすめレッスン",start:"先生と表現を学ぶ",browse:"すべてのコース",roleplay:"ロールプレイ",outline:"レッスン概要",repeat:"もう一度説明",examples:"例文を追加",teacher:"AI 講師のレッスン"};
 return {recommended:"Suggested lesson",start:"Learn useful phrases with your teacher",browse:"All courses",roleplay:"Practice the scenario",outline:"Lesson outline",repeat:"Explain again",examples:"More examples",teacher:"AI-guided lesson"};
}

export function liveCourseOpening(course:CourseLesson){if(course.specialty)return "[COURSE OPENING] Start "+course.titleEn+" NOW. State the practical goal in one sentence, then ask a short diagnostic question before modeling. For writing ask the learner to draft a short original passage in their own notes and discuss it. Do not ask what topic to study.";return "[COURSE OPENING] Begin the selected lesson NOW: "+course.titleEn+". Briefly introduce its practical goal, model one useful phrase, then invite a short learner response. Do not ask what topic to study."}
