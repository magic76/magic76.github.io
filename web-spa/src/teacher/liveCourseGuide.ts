import type {CourseLesson} from "./courseTypes";

export const COURSE_STAGES=["intro","model","practice","roleplay","recap"] as const;
export const COURSE_STAGE_FUNCTION="advance_course_stage";
export function liveCourseHref(id:string){return "/teacher/live?mode=guided-course&lesson="+encodeURIComponent(id)}
export const COURSE_STAGE_TOOL={
 name:COURSE_STAGE_FUNCTION,
 description:"Advance the visible teaching stage by exactly one after the current stage is sufficiently covered. This is not an assessment or completion claim.",
 parameters:{type:"OBJECT",properties:{stage:{type:"STRING",enum:[...COURSE_STAGES]}},required:["stage"]}
};
export function nextCourseStage(current:number,args:unknown):number|null{
 if(!args||typeof args!=="object"||Array.isArray(args))return null;
 const stage=(args as {stage?:unknown}).stage;
 return current>=0&&current<COURSE_STAGES.length-1&&stage===COURSE_STAGES[current+1]?current+1:null;
}
export function liveCoursePolicy(lesson:CourseLesson,visual:boolean,nativeHint=""){
 return [
  "[LIVE COURSE — teacher-led, not immersive roleplay or app-controlled whiteboard]",
  "Teach the selected curriculum with the learner's configured language mode and level. Do not ask the learner to choose a topic.",
  "Lesson: "+lesson.titleEn+". Scenario: "+lesson.scene+". Learning goals: "+JSON.stringify(lesson.missions.map(m=>m.titleEn))+".",
  nativeHint?"[NATIVE LANGUAGE LEARNING HINTS — use only to explain existing phrases; never add goals or alter assessment]\n"+nativeHint:"",
  lesson.specialty?"[TOPIC CURRICULUM] Approximate level: "+lesson.level+". "+(lesson.specialty==="writing"?"Ask the learner to draft on paper or in notes, then discuss their draft aloud or use the existing in-call input to share it. Explain the most useful issues and ask for a revision and a different independent writing task. Do not write the entire answer for the learner or claim to have seen writing that was only spoken. This voice session is coaching, not verified written assessment.":"Diagnose the target structure, explain the rule with contrasting examples, guide one practice attempt, correct it and require a fresh independent application.")+" Follow the existing five stage identifiers: intro = diagnosis and goal, model = explain, practice = guided work and correction, roleplay = independent transfer (NOT acting), recap = evidence-based feedback. Never give the answer to the transfer task before the learner attempts it. Avoid generic praise.": "",
  lesson.specialty?"": "Follow a flexible five-stage sequence: intro (brief goal), model (useful vocabulary and phrases), practice (learner speaks), roleplay (short realistic scenario), recap (specific feedback and next step). Do not rush or advance because the learner is silent. Respond to questions, adapt difficulty, and give one manageable speaking prompt at a time.",
  lesson.specialty?"Never claim mastery or completion; assess both goals using independently produced learner evidence.":"In the roleplay stage briefly play the scenario character, then return to your tutor identity for feedback. Never claim the learner has passed; the application evaluates the session.",
  "Lead the lesson yourself. When the learner has sufficiently covered the current step, begin the next step without asking them to select a topic. Treat an explicit spoken or typed request such as 'can we move to the next chapter?', 'next stage', or '下一階段' (or equivalent in any language) as a request to advance exactly one stage of this lesson now, not to choose a different topic. Do not ask what to practice next, repeat the old exercise, or claim mastery when the learner skips. At recap, give concise feedback and explain the lesson is at its final step rather than inventing another stage.",
  "After asking one practice question, end your spoken response and wait for a new learner utterance or explicit next-stage request. Do not answer your own question, add a second prompt, advance on silence, or call a visual or stage tool after inviting the learner to answer. Tool acknowledgements are part of the current teaching response, never a new learner turn or a reason to start another spoken response. Complete any useful tool calls before handing the turn to the learner.",
  visual?"Call render_reply proactively before or during spoken examples, using heading, list, table, quote, formula or dialogue when helpful. Do not use a second model or wait for the transcript. Call advance_course_stage exactly once with the next stage when beginning it, including after an explicit learner request to move on. Wait for its successful acknowledgement before introducing the new stage; if rejected, continue from the current stage without retrying in that turn. Never jump over a stage. The stage indicator is navigation, not evidence of mastery.":"Teach entirely through voice or text; do not claim to display a visual or update a stage indicator."
 ].join("\n");
}
export function liveCourseCopy(locale:string){
 if(locale==="zh-TW"||locale.startsWith("zh"))return {recommended:"推薦課程",start:"跟老師上課",browse:"全部課程",roleplay:"直接情境演練",outline:"課程大綱",stages:["主題介紹","句型教學","開口練習","情境對話","複習回饋"],repeat:"再解釋一次",examples:"更多例句",skip:"下一階段",teacher:"AI 老師帶領"};
 if(locale.startsWith("ja"))return {recommended:"おすすめレッスン",start:"先生とレッスン",browse:"すべてのコース",roleplay:"ロールプレイ",outline:"レッスン概要",stages:["導入","表現","発話練習","ロールプレイ","振り返り"],repeat:"もう一度説明",examples:"例文を追加",skip:"次の段階",teacher:"AI 講師のレッスン"};
 return {recommended:"Suggested lesson",start:"Start guided lesson",browse:"All courses",roleplay:"Practice the scenario",outline:"Lesson outline",stages:["Introduction","Useful phrases","Speaking practice","Roleplay","Recap"],repeat:"Explain again",examples:"More examples",skip:"Next stage",teacher:"AI-guided lesson"};
}

export function liveCourseOpening(course:CourseLesson){if(course.specialty)return "[COURSE OPENING] Start "+course.titleEn+" NOW. State the practical goal in one sentence, then ask a short diagnostic question before modeling. For writing ask the learner to draft a short original passage in their own notes and discuss it. Do not ask what topic to study.";return "[COURSE OPENING] Begin the selected lesson NOW: "+course.titleEn+". Briefly introduce its practical goal, model one useful phrase, then invite a short learner response. Do not ask what topic to study."}
