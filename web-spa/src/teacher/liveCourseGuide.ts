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
export const GUIDED_COURSE_TURN_RULES="During an active lesson, respond to the learner and give brief, specific feedback when useful, following the session correction mode; do not end with praise, correction or recap alone. Build the next speaking opportunity from what the learner just said: a concrete question, a sentence starter, or two choices. One cue is enough; accept a short answer and model fuller wording without demanding repetition. Then stop and wait for a learner turn. Complete useful board calls before asking the learner to respond; never call a visual tool after the prompt. Tool acknowledgements never count as learner turns. Do not stack questions, answer your own prompt or advance on silence. There is no fixed stage, forced sequence, exchange quota or stage advancement tool. Respect requests to wrap up, pause, change topic, review or move on. Never claim mastery or completion without evidence. Finishing a goal does not end the call. Keep teaching with a useful variation until the learner wants to move on or stop. Give a brief evidence-based recap only when asked or when they want to stop.";
export function liveCoursePolicy(lesson:CourseLesson,visual:boolean,nativeHint=""){
 const trackLessons=lessonsForTrack(lesson.trackId);
 const currentIndex=trackLessons.findIndex(item=>item.id===lesson.id);
 const nextLesson=currentIndex>=0?trackLessons[currentIndex+1]:undefined;
 return [
  "[LIVE COURSE — flexible teacher-led material teaching, not immersive roleplay]",
  "Teach the selected curriculum with the learner's configured language mode and level. Do not ask the learner to choose a topic.",
  "Lesson: "+lesson.titleEn+". Scenario: "+lesson.scene+". Learning goals: "+JSON.stringify(lesson.missions.map(m=>m.titleEn))+".",
  nextLesson?"[NEXT LESSON OPTION — offer only if the learner wants to move on] "+JSON.stringify({titleEn:nextLesson.titleEn,titleZh:nextLesson.titleZh,goals:nextLesson.missions.map(m=>m.titleEn)}):"",
  lesson.warmupPhrases?.length?"Authored examples (data): "+JSON.stringify(lesson.warmupPhrases):"",
  nativeHint?"[NATIVE LANGUAGE LEARNING HINTS — use only to explain existing phrases; never add goals or alter assessment]\n"+nativeHint:"",
  lesson.specialty==="writing"?"Ask the learner to draft in their own notes or share a draft through the existing input. Explain useful issues and invite revision and independent writing. Never claim to see writing only spoken, write the whole draft for them, or certify written ability.":
  lesson.specialty==="grammar"?"Explain the structure with contrasting examples; invite guided practice, correction and independent application at the learner's pace. Never give away an independent task before the learner attempts it.":
  "Model useful vocabulary and phrases, offer practice and optionally act out a short example before returning to your tutor identity.",
  GUIDED_COURSE_TURN_RULES,
  nextLesson?"Offer the listed next lesson only if they want to move on, and teach its first prompt only after they agree. If they want to stop, wrap up briefly; do not pitch another lesson or claim the outline changed.":"",
  visual?"Call render_reply proactively before or during spoken examples, using heading, list, table, quote, formula or dialogue when helpful. Do not use a second model or wait for the transcript.":"Teach entirely through voice or text; do not claim to display a visual."
 ].filter(Boolean).join("\n");
}
export function liveCourseCopy(locale:string){
 if(locale==="zh-TW"||locale.startsWith("zh"))return {recommended:"推薦課程",start:"先跟老師學句型",browse:"全部課程",roleplay:"直接情境演練",outline:"課程大綱",repeat:"再解釋一次",examples:"更多例句",teacher:"AI 老師帶領"};
 if(locale.startsWith("ja"))return {recommended:"おすすめレッスン",start:"先生と表現を学ぶ",browse:"すべてのコース",roleplay:"ロールプレイ",outline:"レッスン概要",repeat:"もう一度説明",examples:"例文を追加",teacher:"AI 講師のレッスン"};
 return {recommended:"Suggested lesson",start:"Learn useful phrases with your teacher",browse:"All courses",roleplay:"Practice the scenario",outline:"Lesson outline",repeat:"Explain again",examples:"More examples",teacher:"AI-guided lesson"};
}

export function liveCourseOpening(course:CourseLesson){if(course.specialty)return "[COURSE OPENING] Start "+course.titleEn+" NOW. State the practical goal in one sentence, then ask a short diagnostic question before modeling. For writing ask the learner to draft a short original passage in their own notes and discuss it. Do not ask what topic to study.";return "[COURSE OPENING] Begin the selected lesson NOW: "+course.titleEn+". Briefly introduce its practical goal, model one useful phrase, then invite a short learner response. Do not ask what topic to study."}
