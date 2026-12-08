import type {VocabularyWord} from "./vocabularyCatalog";

export const SPEED_SECONDS=60;
export type SpeedQuestion={word:VocabularyWord;options:string[]};
export type SpeedRound={queue:VocabularyWord[];missed:VocabularyWord[];correct:number;answered:number;streak:number;bestStreak:number;retryAfter:Record<string,number>};

function shuffle<T>(items:readonly T[],random:()=>number):T[]{
 const result=[...items];
 for(let i=result.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[result[i],result[j]]=[result[j],result[i]];}
 return result;
}
export function startSpeedRound(pool:VocabularyWord[],score:number,random:()=>number=Math.random):SpeedRound{
 const unique=[...new Map(pool.filter(w=>w[0]&&w[1].trim()).map(w=>[w[0],w])).values()];
 const nearby=shuffle(unique,random).sort((a,b)=>Math.abs(a[5]-score)-Math.abs(b[5]-score));
 return {queue:shuffle(nearby.slice(0,Math.max(24,Math.ceil(nearby.length/5))),random),missed:[],correct:0,answered:0,streak:0,bestStreak:0,retryAfter:{}};
}
export function speedQuestion(round:SpeedRound,pool:VocabularyWord[],random:()=>number=Math.random):SpeedQuestion|undefined{
 const word=round.queue[0];
 if(!word)return;
 const unique=new Map<string,VocabularyWord>();
 for(const candidate of pool){
  const meaning=candidate[1].trim();
  if(meaning&&meaning!==word[1].trim()&&!unique.has(meaning))unique.set(meaning,candidate);
 }
 const nearby=shuffle([...unique.values()],random).sort((a,b)=>Math.abs(a[5]-word[5])-Math.abs(b[5]-word[5]));
 const wrong=shuffle(nearby.slice(0,24),random).slice(0,3).map(w=>w[1].trim());
 if(wrong.length<3)return;
 return {word,options:shuffle([word[1].trim(),...wrong],random)};
}
export function scoreSpeedAnswer(round:SpeedRound,choice:string):SpeedRound{
 const word=round.queue[0];if(!word)return round;
 const correct=choice===word[1].trim(),answered=round.answered+1,streak=correct?round.streak+1:0;
 const queue=round.queue.slice(1),retryAfter={...round.retryAfter};
 let missed=round.missed;
 if(!correct){
  if(!missed.some(w=>w[0]===word[0]))missed=[...missed,word];
  retryAfter[word[0]]=answered+2;
  queue.splice(Math.min(2,queue.length),0,word);
 }else delete retryAfter[word[0]];
 // Do not immediately repeat a missed word when other eligible cards are available.
 const eligible=queue.findIndex(w=>(retryAfter[w[0]]??0)<=answered);
 if(eligible>0)queue.unshift(...queue.splice(eligible,1));
 return {queue,missed,correct:round.correct+Number(correct),answered,streak,bestStreak:Math.max(round.bestStreak,streak),retryAfter};
}
export function speedSecondsLeft(deadline:number,now:number){return Math.max(0,Math.ceil((deadline-now)/1000));}
