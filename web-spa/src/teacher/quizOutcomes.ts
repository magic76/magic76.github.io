import type {ShowSceneBeat} from "./useDuckShowCanvas";

export type QuizOutcomeVisual = {
 action:string; prop:string; anchor?:string; from?:string; to?:string;
 actor?:"duck"|"cat"; caption?:string;
};
export type QuizConsequence = {id:string;en:string;translation:string;visual?:QuizOutcomeVisual};
type AuthoredChoice={label:string;reply:string;correct:boolean;visual:QuizOutcomeVisual};
export type AuthoredQuiz={question:string;choices:readonly AuthoredChoice[];translations:Record<string,readonly string[]>};
const batches=[
 ["get","put","keep","try","bring-vs-take","turn-on","pick-up","put-on","in-on-at"],
 ["into-vs-out-of","over-vs-under","behind-vs-in-front-of","between","through","go-out","get-out","come-back","sit-down"],
 ["wake-up","put-off","look-after","give-up","run-out-of","work-out","pay-for","run","play"],
 ["want","think","feel","ask","find","turn","make-vs-do","job-vs-work","borrow-vs-lend"],
 ["about","before-vs-after","by-with","to-for","a-vs-the","ed-vs-ing","hard-vs-hardly","say-vs-tell","house-vs-home"],
 ["see-watch-look","listen-vs-hear","will-vs-going-to","win-vs-beat","miss","right","fine","light","get-over"],
] as const;
const batchFiles=import.meta.glob<{default:Record<string,AuthoredQuiz>}>("./quizOutcomes/batch*.json");
const batchCache=new Map<number,Promise<Record<string,AuthoredQuiz>>>();
const lessonCache=new Map<string,Promise<AuthoredQuiz|null>>();
const empty=Promise.resolve(null);
export function loadQuizOutcome(id:string):Promise<AuthoredQuiz|null>{
 const index=batches.findIndex(group=>(group as readonly string[]).includes(id));
 const loader=batchFiles["./quizOutcomes/batch"+(index+1)+".json"];
 if(index<0||!loader)return empty;
 const cached=lessonCache.get(id);if(cached)return cached;
 let batch=batchCache.get(index);
 if(!batch){batch=loader().then(module=>module.default).catch(()=>({}));batchCache.set(index,batch)}
 const lesson=batch.then(data=>data[id]??null);
 lessonCache.set(id,lesson);return lesson;
}
/** Replace only the final transfer question, leaving earlier drills and story beats intact. */
export function applyQuizOutcome(beats:ShowSceneBeat[],quiz:AuthoredQuiz|null,locale:string):ShowSceneBeat[]{
 if(!quiz)return beats;
 let index=-1;for(let i=beats.length-1;i>=0;i--)if(beats[i].cue==="answer"){index=i;break;}
 if(index<0)return beats;
 const lines=quiz.translations[locale]??quiz.translations[locale.split("-")[0]]??(locale.startsWith("zh")?quiz.translations["zh-TW"]:[]);
 const original=beats[index],pauseMs=original.pauseMs??10000;
 const replacement:ShowSceneBeat={
  ...original,subtitleEn:quiz.question,subtitleZh:lines[0]??"",speechText:quiz.question,
  holdMs:Math.max(2200,quiz.question.split(/\s+/).length*440)+pauseMs,pauseMs,
  answerChoices:quiz.choices.map((choice,i)=>({label:choice.label,correct:choice.correct,consequence:{
   id:original.id+"-outcome-"+i,en:choice.reply,translation:lines[i+1]??"",visual:choice.visual
  }}))
 };
 return beats.map((beat,i)=>i===index?replacement:beat);
}
