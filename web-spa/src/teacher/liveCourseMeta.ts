import type {CourseLesson} from "./courseTypes";

export function liveCourseHref(id:string){return "/teacher/live?mode=guided-course&lesson="+encodeURIComponent(id)}
export function liveCourseCopy(locale:string){
 if(locale==="zh-TW"||locale.startsWith("zh"))return {recommended:"推薦課程",start:"先跟老師學句型",browse:"全部課程",roleplay:"直接情境演練",outline:"課程大綱",repeat:"再解釋一次",examples:"更多例句",teacher:"AI 老師帶領"};
 if(locale.startsWith("ja"))return {recommended:"おすすめレッスン",start:"先生と表現を学ぶ",browse:"すべてのコース",roleplay:"ロールプレイ",outline:"レッスン概要",repeat:"もう一度説明",examples:"例文を追加",teacher:"AI 講師のレッスン"};
 return {recommended:"Suggested lesson",start:"Learn useful phrases with your teacher",browse:"All courses",roleplay:"Practice the scenario",outline:"Lesson outline",repeat:"Explain again",examples:"More examples",teacher:"AI-guided lesson"};
}
export function liveCourseOpening(course:CourseLesson){if(course.specialty)return "[COURSE OPENING] Start "+course.titleEn+" NOW. State the practical goal in one sentence, then ask a short diagnostic question before modeling. For writing ask the learner to draft a short original passage in their own notes and discuss it. Do not ask what topic to study.";return "[COURSE OPENING] Begin the selected lesson NOW: "+course.titleEn+". Briefly introduce its practical goal, model one useful phrase, then invite a short learner response. Do not ask what topic to study."}
