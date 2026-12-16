import {validateQuiz,quizResult,type SelfStudyQuestion,type SelfStudyQuizState} from "./selfStudyQuiz";
export const SELF_STUDY_HISTORY_KEY="koolo_english_self_study_history_v1";
export const FOCUS_STORAGE_ID="koolo_focus_practice_v1";
export const STUDY_CATEGORIES=["grammar","words","writing","listening","reading","scenario","other"] as const;
export type StudyCategory=typeof STUDY_CATEGORIES[number];
export type StudyAnswer={question:SelfStudyQuestion;category:StudyCategory;attempts:number;correct:number;wrong:number;lastCorrect:boolean;lastAt:number;reviewStage?:number;nextReviewAt?:number};
export type StudyCompletion={id:string;count:number;best:number;total:number;lastAt:number};
export type StudyHistory={version:1;answers:StudyAnswer[];completions:StudyCompletion[]};
export function emptyStudyHistory():StudyHistory{return {version:1,answers:[],completions:[]}}
function validQuestion(q:unknown):q is SelfStudyQuestion{
 if(!q||typeof q!=="object")return false;
 const v=q as SelfStudyQuestion;
 return typeof v.id==="string"&&typeof v.prompt==="string"&&typeof v.explanationZh==="string"&&typeof v.explanationEn==="string"&&Array.isArray(v.options)&&v.options.every(x=>typeof x==="string")&&validateQuiz([v]);
}
function integer(v:unknown):v is number{return typeof v==="number"&&Number.isSafeInteger(v)&&v>=0}
function validAnswer(a:StudyAnswer){return a&&validQuestion(a.question)&&STUDY_CATEGORIES.includes(a.category)&&integer(a.attempts)&&a.attempts>0&&integer(a.correct)&&integer(a.wrong)&&a.attempts===a.correct+a.wrong&&typeof a.lastCorrect==="boolean"&&(a.lastCorrect?a.correct>0:a.wrong>0)&&integer(a.lastAt)&&(a.reviewStage===undefined||integer(a.reviewStage)&&a.reviewStage<=5)&&(a.nextReviewAt===undefined||integer(a.nextReviewAt))}
function validCompletion(c:StudyCompletion){return c&&typeof c.id==="string"&&c.id.length>0&&integer(c.count)&&c.count>0&&integer(c.total)&&c.total>0&&integer(c.best)&&c.best<=c.total&&integer(c.lastAt)}
export function decodeStudyHistory(raw:string|null):StudyHistory{
 if(raw===null)return emptyStudyHistory();
 const value=JSON.parse(raw) as StudyHistory;
 if(!value||value.version!==1||!Array.isArray(value.answers)||!Array.isArray(value.completions)||!value.answers.every(validAnswer)||!value.completions.every(validCompletion)||new Set(value.answers.map(a=>a.question.id)).size!==value.answers.length||new Set(value.completions.map(c=>c.id)).size!==value.completions.length)throw Error("INVALID_SELF_STUDY_HISTORY");
 return value;
}
export function categoryForQuestion(id:string,source=""):StudyCategory{
 if(id.startsWith("context-vocab-")||id.startsWith("focus-match-"))return "words";
 if(id.startsWith("word-building-"))return "words";
 if(id.startsWith("grammar_"))return "grammar";
 if(id.startsWith("writing_"))return "writing";
 if(id.startsWith("listening-"))return "listening";
 if(id.startsWith("reading-"))return "reading";
 if(source.includes("/teacher/scenarios/"))return "scenario";
 if(source.includes("/teacher/confusing-words/"))return "words";
 return "other";
}
export function contextReviewHref(answer:StudyAnswer):string|null{
 const id=answer.question.id.replace(/-\d+$/,"");
 if(answer.question.id.startsWith("word-building-"))return "/teacher/phrasebook?view=word-building&group="+encodeURIComponent(id.slice("word-building-".length));
 if(answer.category==="listening")return "/teacher/phrasebook?view=listening&set="+encodeURIComponent(id.slice("listening-".length));
 if(answer.category==="reading")return "/teacher/reading-library?study="+encodeURIComponent(id);
 if(answer.category==="scenario")return "/teacher/scenarios/"+encodeURIComponent(id);
 return null;
}
export function recordStudyAnswer(history:StudyHistory,question:SelfStudyQuestion,option:number,source:string,now:number,questions:readonly SelfStudyQuestion[],state:SelfStudyQuizState):StudyHistory{
 if(!validQuestion(question)||!integer(option)||option>=question.options.length||!integer(now))return history;
 const old=history.answers.find(a=>a.question.id===question.id),correct=option===question.correctIndex;
 const inferred=categoryForQuestion(question.id,source);
 const intervals=[1,3,7,14,30];
 const previousStage=old?.reviewStage??0;
 // Early correct retries may clear an immediate mistake, but cannot accelerate later reviews.
 const tracked=!correct||Boolean(old?.wrong);
 const stage=correct?Math.min(5,previousStage+1):0;
 const schedule=tracked?(correct&&old?.lastCorrect&&old.nextReviewAt!==undefined&&old.nextReviewAt>now
  ?{reviewStage:previousStage,nextReviewAt:old.nextReviewAt}
  :{reviewStage:stage,nextReviewAt:correct?now+intervals[Math.max(0,stage-1)]*86400000:now}):{};
 const answer:StudyAnswer={question:{id:question.id,prompt:question.prompt,options:[...question.options],correctIndex:question.correctIndex,explanationZh:question.explanationZh,explanationEn:question.explanationEn},category:inferred==="other"&&old?old.category:inferred,attempts:(old?.attempts||0)+1,correct:(old?.correct||0)+(correct?1:0),wrong:(old?.wrong||0)+(correct?0:1),lastCorrect:correct,lastAt:now,...schedule};
 let completions=history.completions;
 const result=quizResult(state,questions);
 if(result.total>0&&result.answered===result.total){
  const id=questions.map(q=>q.id).sort().join("|"),previous=completions.find(c=>c.id===id);
  const completion={id,count:(previous?.count||0)+1,best:Math.max(previous?.best||0,result.correct),total:result.total,lastAt:now};
  completions=[completion,...completions.filter(c=>c.id!==id)];
 }
 return {version:1,answers:[answer,...history.answers.filter(a=>a.question.id!==question.id)],completions};
}
export function unresolvedStudyAnswers(history:StudyHistory){return history.answers.filter(a=>!a.lastCorrect&&a.wrong>0).sort((a,b)=>b.lastAt-a.lastAt)}
/** Legacy unresolved mistakes are immediately due; previous correct retries remain reviewable. */
export function dueStudyAnswers(history:StudyHistory,now=Date.now()){
 return history.answers.filter(a=>a.wrong>0&&(a.nextReviewAt??(a.lastCorrect?a.lastAt+86400000:a.lastAt))<=now)
  .sort((a,b)=>(a.nextReviewAt??a.lastAt)-(b.nextReviewAt??b.lastAt));
}
export function studyHistorySummary(history:StudyHistory){
 const unresolved=unresolvedStudyAnswers(history);
 return {answered:history.answers.length,attempts:history.answers.reduce((n,a)=>n+a.attempts,0),correct:history.answers.reduce((n,a)=>n+a.correct,0),wrong:unresolved.length,completed:history.completions.reduce((n,c)=>n+c.count,0),byCategory:STUDY_CATEGORIES.map(category=>({category,wrong:unresolved.filter(a=>a.category===category).length}))};
}
type StudyStorage=Pick<Storage,"getItem"|"setItem"|"removeItem">;
export function readStudyHistory(storage:StudyStorage){try{return {history:decodeStudyHistory(storage.getItem(SELF_STUDY_HISTORY_KEY)),available:true}}catch{return {history:emptyStudyHistory(),available:false}}}
export function persistStudyAnswer(storage:StudyStorage,question:SelfStudyQuestion,option:number,source:string,now:number,questions:readonly SelfStudyQuestion[],state:SelfStudyQuizState){
 try{const previous=decodeStudyHistory(storage.getItem(SELF_STUDY_HISTORY_KEY));const next=recordStudyAnswer(previous,question,option,source,now,questions,state);storage.setItem(SELF_STUDY_HISTORY_KEY,JSON.stringify(next));return true}catch{return false}
}
export function clearStudyHistory(storage:StudyStorage){try{storage.removeItem(SELF_STUDY_HISTORY_KEY);storage.removeItem(FOCUS_STORAGE_ID);return true}catch{return false}}
export function currentStudyHistory(){try{return readStudyHistory(localStorage)}catch{return {history:emptyStudyHistory(),available:false}}}
export function saveCurrentStudyAnswer(question:SelfStudyQuestion,option:number,questions:readonly SelfStudyQuestion[],state:SelfStudyQuizState){
 try{return persistStudyAnswer(localStorage,question,option,window.location.pathname,Date.now(),questions,state)}catch{return false}
}
export function clearCurrentStudyHistory(){try{return clearStudyHistory(localStorage)}catch{return false}}
