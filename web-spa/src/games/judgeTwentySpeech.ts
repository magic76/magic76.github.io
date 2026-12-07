import {correctGuess,normalizeGuess,twentyQuestions,type TwentyItem} from "./playPuzzles";

export const TWENTY_ACTION_NAME="record_twenty_action";
export const TWENTY_ACTION_TOOL={
 name:TWENTY_ACTION_NAME,
 description:"Record exactly one real learner game action before speaking its answer. Never call for greetings, ordinary chat, system cues, your own speech, or already recorded screen hints/guesses. Copy the learner's question or literal guessed noun phrase. For questions, select a matching verified fact ID if available; otherwise give yes/no only for a common indisputable fact about the secret, else unknown. For explicit guesses the game engine decides correctness. Use the CURRENT round number. Speak the returned result, not your proposed answer.",
 parameters:{type:"OBJECT",properties:{
  round:{type:"INTEGER"},kind:{type:"STRING",enum:["question","guess"]},
  text:{type:"STRING"},factId:{type:"STRING"},answer:{type:"STRING",enum:["yes","no","unknown"]}
 },required:["round","kind","text"]}
};

export type TwentyAction={kind:"question"|"guess";text:string;answer:"yes"|"no"|"unknown";correct:boolean};
export type TwentyActionHandler=(action:TwentyAction,source:"voice"|"screen")=>Record<string,unknown>;

export function twentyFacts(item:TwentyItem){
 return [
  ...twentyQuestions.map(q=>({id:q.id,question:q.label,answer:item.traits.includes(q.id)})),
  ...(item.facts||[]).map((f,i)=>({id:"fact-"+i,question:f.question,answer:f.answer}))
 ];
}

/** The Live model interprets language. Known facts and guesses are authoritative locally. */
export function validateTwentyAction(item:TwentyItem,round:number,transcript:string,args:unknown):TwentyAction|null{
 if(!args||typeof args!=="object"||Array.isArray(args))return null;
 const row=args as Record<string,unknown>;
 if(row.round!==round||typeof row.text!=="string")return null;
 const text=row.text.trim();
 const heard=normalizeGuess(transcript),submitted=normalizeGuess(text);
 if(!heard||!submitted||text.length>300||!heard.includes(submitted))return null;
 if(row.kind==="guess"){
  if(text.length>80)return null;
  return {kind:"guess",text,answer:"unknown",correct:correctGuess(item,text)};
 }
 if(row.kind!=="question")return null;
 const facts=twentyFacts(item);
 const exact=facts.find(f=>[f.question.en,f.question.zh].some(q=>normalizeGuess(q)===submitted));
 const fact=exact||facts.find(f=>f.id===row.factId);
 const answer=fact?(fact.answer?"yes":"no"):row.answer==="yes"||row.answer==="no"?row.answer:"unknown";
 return {kind:"question",text,answer,correct:false};
}

/** One synchronous result per learner turn, even if the model repeats a call. */
export function createTwentyTurnGate(){
 let transcript="",source:"voice"|"screen"="voice",result:Record<string,unknown>|null=null;
 const calls=new Map<string,Record<string,unknown>>();
 return {
  observe(text:string){transcript=text},
  canSubmit(){return !transcript.trim()&&!result},
  markScreen(){source="screen"},
  complete(){transcript="";source="voice";result=null},
  reset(){transcript="";source="voice";result=null;calls.clear()},
  handle(id:string|undefined,apply:(text:string,source:"voice"|"screen")=>Record<string,unknown>){
   if(id&&calls.has(id))return calls.get(id)!;
   if(result)return result;
   if(!transcript.trim())return {ok:false,error:"no-learner-input",attemptUsed:false};
   result=apply(transcript,source);
   if(id){calls.set(id,result);if(calls.size>64)calls.delete(calls.keys().next().value!)}
   return result;
  }
 };
}
