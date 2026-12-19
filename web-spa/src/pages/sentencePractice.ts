// Public, hand-written English scenarios for the Traditional Chinese homepage.
export const sentencePractice = [
 {title:"怎麼把會議改到週五？", topic:"工作英文 · 改約會議", prompt:"我們可以把會議改到週五嗎？",
  options:["We moved the meeting to Friday.","Could we move the meeting to Friday?"], answer:1,
  why:"Could we…? 是有禮貌地提議；We moved… 則是在通知對方已經改好了。"},
 {title:"咖啡可以換燕麥奶嗎？", topic:"生活英文 · 咖啡店點餐", prompt:"我的拿鐵可以換成燕麥奶嗎？",
  options:["Could I get my latte with oat milk?","My latte comes with oat milk."], answer:0,
  why:"Could I get…? 是在提出請求；comes with 則是在描述原本就附的東西。"},
 {title:"聽不清楚，怎麼請對方再說一次？", topic:"生活英文 · 請對方重說", prompt:"不好意思，可以再說一次嗎？",
  options:["Sorry, let me say that again.","Sorry, could you say that again?"], answer:1,
  why:"Could you…? 是請對方做一件事；let me 則是說你自己要做。"},
] as const;
export type SentencePractice = typeof sentencePractice[number];

// Local progress only; this identifier names a browser storage slot.
const practiceStorageSlot="koolo.sentence-practice.v1";
export type SentencePracticeState={next:number;pending:{index:number;day:number}|null};
const fresh:SentencePracticeState={next:0,pending:null};
export function practiceDay(now:Date){
 return Math.floor(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())/86400000);
}
export function readSentencePractice(storage:Pick<Storage,"getItem">):SentencePracticeState{
 try{
  const value=JSON.parse(storage.getItem(practiceStorageSlot)||"null");
  const validIndex=(index:unknown)=>typeof index==="number"&&Number.isInteger(index)&&index>=0&&index<sentencePractice.length;
  if(!value||!validIndex(value.next))return fresh;
  const pending=value.pending;
  return {next:value.next,pending:pending&&validIndex(pending.index)&&Number.isInteger(pending.day)&&pending.day>0?{index:pending.index,day:pending.day}:null};
 }catch{return fresh}
}
export function saveSentencePractice(storage:Pick<Storage,"setItem">,state:SentencePracticeState){
 try{storage.setItem(practiceStorageSlot,JSON.stringify(state))}catch{/* Still usable without local storage. */}
}
export function selectSentencePractice(state:SentencePracticeState,day:number){
 if(!state.pending)return {index:state.next,kind:"new" as const};
 return {index:state.pending.index,kind:day>state.pending.day?"review" as const:"repeat" as const};
}
export function finishSentencePractice(state:SentencePracticeState,index:number,kind:"new"|"repeat"|"review",day:number):SentencePracticeState{
 if(kind==="repeat")return state;
 if(kind==="review")return {next:(index+1)%sentencePractice.length,pending:null};
 return {next:index,pending:{index,day}};
}
