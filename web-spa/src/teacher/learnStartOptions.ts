export type LearnMode="scenario"|"reading"|"study";
export type LearnContinuation={href:string;title:string;mode:"scenario"|"study"};
type Entry={href:string;titleKey:string;actionKey:string;detailKey:string;phrase?:string;language?:"en"|"ja";title?:string};

/** A real, unfinished English plan recommendation only. No viewed marks or guessed completion. */
export function unfinishedPracticeBriefing(lesson:{id:string;trackId:string;specialty?:string},title:string,row:unknown):LearnContinuation|null{
 if(!row||typeof row!=="object"||!("exchanges" in row)||typeof row.exchanges!=="number"||!Number.isSafeInteger(row.exchanges)||row.exchanges<=0||!("practiced" in row)||row.practiced!==false)return null;
 if(!title.trim()||!(/^[a-z0-9_-]+$/).test(lesson.id)||!(/^[a-z0-9_-]+$/).test(lesson.trackId))return null;
 return {href:"/teacher/course/"+lesson.trackId+"?briefing="+encodeURIComponent(lesson.id),title,mode:lesson.specialty?"study":"scenario"};
}

export function learnStartOption(target:string,mode:LearnMode,continuation:LearnContinuation|null):Entry{
 if(target==="英文"&&continuation?.mode===mode)return {href:continuation.href,title:continuation.title,titleKey:"",actionKey:"continue",detailKey:"continueHint"};
 if(mode==="reading"){
  const common={href:"/teacher/pronunciation",titleKey:"readTitle",actionKey:"readAction",detailKey:"readHint"};
  if(target==="英文")return {...common,phrase:"Could I have a small latte, please?",language:"en"};
  if(target==="日文")return {...common,phrase:"これを一つお願いします。",language:"ja"};
  return common;
 }
 if(mode==="scenario"){
  if(target==="英文")return {href:"/teacher/course/travel?briefing=travel_u1_l1",titleKey:"coffee",actionKey:"scenarioAction",detailKey:"scenarioHint"};
  if(target==="日文")return {href:"/teacher/japanese/ramen",titleKey:"ramen",actionKey:"scenarioAction",detailKey:"materialHint"};
  if(target==="中文")return {href:"/teacher/chinese/travel",titleKey:"travelChinese",actionKey:"scenarioAction",detailKey:"materialHint"};
  return {href:"/teacher/live?intent=continue",titleKey:"freeTitle",actionKey:"freeAction",detailKey:"freeHint"};
 }
 if(target==="英文")return {href:"/teacher/course/grammar?briefing=grammar_a1_be",titleKey:"grammarStudy",actionKey:"startLesson",detailKey:"grammarStudyHint"};
 if(target==="日文")return {href:"/teacher/japanese/hira-1",titleKey:"kana",actionKey:"startLesson",detailKey:"kanaStudyHint"};
 if(target==="中文")return {href:"/teacher/chinese/pinyin",titleKey:"pinyin",actionKey:"studyAction",detailKey:"materialHint"};
 return {href:"/teacher/textbook",titleKey:"ownMaterial",actionKey:"studyAction",detailKey:"ownMaterialHint"};
}
