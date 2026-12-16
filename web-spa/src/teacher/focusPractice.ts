import {TOPIC_COURSE_QUIZZES} from "./topicCourseQuizzes";
import {ENGLISH_LISTENING_SETS} from "./englishListening";
import {CONFUSING_WORDS_TOPICS} from "./confusingWords";
import {grammarOrderItem,shuffledGrammarChunks} from "./grammarOrder";
import {dueStudyAnswers,type StudyHistory} from "./selfStudyHistory";
import {type SelfStudyQuestion} from "./selfStudyQuiz";

const LEVELS=["A1","A2","B1","B2"] as const;
type Level=typeof LEVELS[number];
type Order=NonNullable<ReturnType<typeof grammarOrderItem>>;
export type FocusPair={word:string;meaningZh:string;meaningEn:string};
export type FocusItem={kind:"choice"|"listening"|"order"|"match";level:Level;question:SelfStudyQuestion;transcript?:string;order?:Order;pairs?:FocusPair[]};
export const FOCUS_LENGTH=6;
export type FocusRun={day:string;level:Level;ids:string[];index:number;answers:number[]};
export function focusDay(now=Date.now()){return new Date(now+8*3600000).toISOString().slice(0,10)}
export function focusCatalog():FocusItem[]{
 const items:FocusItem[]=[];
 for(const [lesson,questions] of Object.entries(TOPIC_COURSE_QUIZZES)){
  const level=LEVELS.find(value=>lesson.startsWith("grammar_"+value.toLowerCase()+"_"));
  if(!level)continue;
  for(const question of questions)items.push({kind:"choice",level,question});
  const order=grammarOrderItem(lesson);
  if(order){
   const shuffled=shuffledGrammarChunks(order.chunks).map(index=>order.chunks[index]);
   items.push({kind:"order",level,order,question:{id:order.id,prompt:"Put the words in the correct order: "+shuffled.join(" / "),options:[order.answer,shuffled.join(" ")],correctIndex:0,explanationZh:order.explanationZh,explanationEn:order.explanationEn}});
  }
 }
 for(const set of ENGLISH_LISTENING_SETS)for(const question of set.questions)items.push({kind:"listening",level:set.level,question,transcript:set.transcript});
 for(const topic of CONFUSING_WORDS_TOPICS){
  // Two meanings make a complete, unambiguous matching round; reuse authored definitions.
  if(topic.words.length!==2)continue;
  const pairs=topic.words.map(([word,meaningZh,meaningEn])=>({word,meaningZh,meaningEn}));
  const mapping=(order:readonly number[])=>pairs.map((pair,index)=>pair.word+" → "+pairs[order[index]].meaningEn).join(" | ");
  items.push({kind:"match",level:topic.level,pairs,question:{id:"focus-match-"+topic.slug,prompt:"Match the meanings: "+pairs.map(pair=>pair.word).join(" / "),options:[mapping([0,1]),mapping([1,0])],correctIndex:0,explanationZh:topic.summaryZh,explanationEn:topic.summaryEn}});
 }
 return items;
}
export function nextFocusLevel(previous:FocusRun|null):Level{
 if(!previous)return "A1";
 if(previous.index!==FOCUS_LENGTH)return previous.level;
 const items=new Map(focusCatalog().map(item=>[item.question.id,item]));
 const correct=previous.answers.filter((answer,index)=>items.get(previous.ids[index])?.question.correctIndex===answer).length;
 const level=LEVELS.indexOf(previous.level);
 return LEVELS[Math.max(0,Math.min(LEVELS.length-1,level+(correct>=5?1:correct<=3?-1:0)))];
}
/** Due items first within each interaction kind; otherwise use unseen/least recent
 * content at the practice level. Listening reviews always retain their passage. */
export function buildFocusRun(history:StudyHistory,level:Level,now=Date.now()):FocusRun{
 const catalog=focusCatalog(),due=dueStudyAnswers(history,now);
 const dueRank=new Map(due.map((answer,index)=>[answer.question.id,index]));
 const seen=new Map(history.answers.map(answer=>[answer.question.id,answer]));
 const ids:string[]=[];
 const pattern=["choice","listening","order","match","listening","choice"] as const;
 for(const kind of pattern){
  const candidates=catalog.filter(item=>item.kind===kind&&!ids.includes(item.question.id));
  const review=candidates.filter(item=>dueRank.has(item.question.id)).sort((a,b)=>dueRank.get(a.question.id)!-dueRank.get(b.question.id)!);
  const fresh=candidates.filter(item=>item.level===level).sort((a,b)=>{
   const x=seen.get(a.question.id),y=seen.get(b.question.id);
   return (x?.lastAt??-1)-(y?.lastAt??-1);
  });
  const item=review[0]||fresh[0]||candidates[0];
  if(item)ids.push(item.question.id);
 }
 return {day:focusDay(now),level,ids,index:0,answers:[]};
}
export function decodeFocusRun(raw:string|null):FocusRun|null{
 if(!raw)return null;
 try{
  const run=JSON.parse(raw) as FocusRun;
  if(!run||typeof run.day!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(run.day)||!LEVELS.includes(run.level)||!Array.isArray(run.ids)||run.ids.length!==FOCUS_LENGTH||new Set(run.ids).size!==FOCUS_LENGTH||!Array.isArray(run.answers)||run.answers.length>FOCUS_LENGTH||!Number.isInteger(run.index)||run.index<0||run.index>FOCUS_LENGTH||!(run.index===run.answers.length||run.index===run.answers.length-1))return null;
  const catalog=new Map(focusCatalog().map(item=>[item.question.id,item]));
  if(!run.ids.every(id=>typeof id==="string"&&catalog.has(id)))return null;
  if(!run.answers.every((answer,index)=>Number.isInteger(answer)&&answer>=0&&answer<catalog.get(run.ids[index])!.question.options.length))return null;
  return run;
 }catch{return null}
}
export function openFocusRun(previous:FocusRun|null,history:StudyHistory,now=Date.now()){
 return previous&&(previous.index<FOCUS_LENGTH||previous.day===focusDay(now))?previous:buildFocusRun(history,nextFocusLevel(previous),now);
}
export function answerFocusRun(run:FocusRun,option:number,item:FocusItem):FocusRun{
 if(run.index!==run.answers.length||run.ids[run.index]!==item.question.id||!Number.isInteger(option)||option<0||option>=item.question.options.length)return run;
 return {...run,answers:[...run.answers,option]};
}
export function advanceFocusRun(run:FocusRun,now=Date.now()):FocusRun{
 if(run.index>=FOCUS_LENGTH||run.answers.length!==run.index+1)return run;
 const index=run.index+1;
 return {...run,index,day:index===FOCUS_LENGTH?focusDay(now):run.day};
}
