/** Native Live display contract. Data only, no HTTP or transcript postprocessing. */
export const RENDER_REPLY_FUNCTION="render_reply";
export const REPLY_KINDS=["paragraph","heading","list","table","quote","steps","dialogue","formula","sentence_parts","pronunciation","word_tree","correction","timeline","quiz","fill_blank"] as const;
export type ReplyKind=typeof REPLY_KINDS[number];
export type ReplyBlock={kind:ReplyKind;parts:string[];columns?:number};
export type LiveRenderedReply={id:number;turn:number|null;blocks:ReplyBlock[];standaloneBefore?:number;answer?:string};
export const LIVE_RENDER_POLICY="\n"+[
 "[REPLY DISPLAY — spoken and visual answers belong to the same response]",
 "For substantive explanations, comparisons, examples, procedures, or demonstrations, CALL render_reply once early, preferably before speaking, or during the explanation if already speaking. It is your own visual answer, not a separate teacher or extra lesson. Use it proactively without waiting for a request to display a board.",
 "Choose any combination of paragraph, heading, list, table, quote, steps, dialogue, formula, sentence_parts, pronunciation, word_tree, timeline, quiz, fill_blank to convey the actual content you are about to explain. Use concise examples that match your speech. Include at least one structured visual block (table, list, steps, dialogue, formula, quote, sentence_parts, pronunciation, word_tree, correction, timeline, quiz, or fill_blank); never call render_reply with only plain paragraph or heading text that merely repeats your speech. Ordinary greetings and casual conversation need no tool. Honor voice-only requests.",
 "Use sentence_parts for labelled grammatical chunks, pronunciation for syllables/IPA and stress notes (never infer learner pronunciation from text), word_tree for morphemes and derivations, and timeline for ordered time/event pairs. Use tables or pairs for usage contrasts. Never grade here; use show_learning_feedback for learner corrections. For explicit practice use at most one quiz (question followed by 2–4 distinct choices) or fill_blank (one prompt containing ___). Ask the question aloud, do not reveal its answer in speech or blocks, then wait for the learner to answer by voice or UI. When a learner submits an exercise answer, give concise feedback once, not another copy of the question. Do not use exercises for ordinary explanations.",
 "The display is a silent side effect of your one spoken answer: keep speaking naturally without waiting for its acknowledgement. Once you have spoken your answer or asked your question, stop and listen for new learner input. Never restart, paraphrase, repeat, or add another spoken answer when a display acknowledgement arrives. Invoke render_reply as a native function call; never pronounce or transcribe its function name, arguments, JSON, or parentheses. Do not describe the tool or announce that you displayed something. If the tool is rejected or unavailable, continue the same spoken answer normally. Never retry the tool in the same reply.",
 "In an app-controlled guided lesson, use the existing guided material and focus tool instead; do not call render_reply."
].join("\n");
export const RENDER_REPLY_DECLARATION={
 name:RENDER_REPLY_FUNCTION,
 description:"Display your own structured answer before or during speech. Call proactively for explanations, comparisons, examples, procedures, formulas and dialogue. Combine any blocks; quiz or fill_blank only for explicit practice, at most one exercise per reply. Ordinary chat needs no call. Continue speaking the same content.",
 parameters:{type:"OBJECT",properties:{blocks:{type:"ARRAY",items:{type:"OBJECT",properties:{
  kind:{type:"STRING",enum:[...REPLY_KINDS]},
  parts:{type:"ARRAY",items:{type:"STRING"},description:"One string for paragraph/heading/quote/formula; list/steps items; row-major cells for table/dialogue; alternating chunk/role, syllable/note, morpheme/meaning, wrong/right, or time/event for sentence_parts/pronunciation/word_tree/correction/timeline; quiz: question then 2–4 options; fill_blank: one prompt with ___."},
  columns:{type:"INTEGER",description:"For table only, 2 or 3 columns."}
 },required:["kind","parts"]}}},required:["blocks"]}
};
export function parseLiveReply(args:unknown):ReplyBlock[]|null{
 if(!args||typeof args!=="object"||Array.isArray(args))return null;
 try{if(JSON.stringify(args).length>16000)return null}catch{return null}
 const raw=(args as {blocks?:unknown}).blocks;
 if(!Array.isArray(raw)||!raw.length||raw.length>16)return null;
 const blocks:ReplyBlock[]=[];
 let total=0,exercises=0;
 for(const item of raw){
  if(!item||typeof item!=="object"||Array.isArray(item))return null;
  const b=item as {kind?:ReplyKind;parts?:unknown;columns?:unknown};
  if(!b.kind||!REPLY_KINDS.includes(b.kind)||!Array.isArray(b.parts)||!b.parts.length||b.parts.length>30)return null;
  const n=b.parts.length;
  let columns:number|undefined;
  if(b.kind==="table"||b.kind==="dialogue"){
   const c=b.kind==="dialogue"?2:b.columns??2;
   if((c!==2&&c!==3)||n<c||n%c!==0)return null;
   columns=c;
  }else if(["sentence_parts","pronunciation","word_tree","correction","timeline"].includes(b.kind)){
   if(n<2||n%2!==0||n>16||b.kind==="timeline"&&n<4)return null;
  }else if(b.kind==="quiz"){
   if(n<3||n>5||++exercises>1)return null;
  }else if(b.kind==="fill_blank"){
   if(n!==1||++exercises>1)return null;
  }else if(b.kind!=="list"&&b.kind!=="steps"&&n!==1)return null;
  const parts:string[]=[];
  for(const v of b.parts){
   if(typeof v!=="string"||!v.trim()||v.length>700||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/u.test(v))return null;
   total+=v.length;if(total>6000)return null;parts.push(v.trim());
  }
  if(b.kind==="quiz"&&new Set(parts.slice(1).map(p=>p.toLowerCase())).size!==n-1)return null;
  if(b.kind==="fill_blank"&&!parts[0].includes("___"))return null;
  if(b.kind==="correction"&&parts.some((p,i)=>i%2===0&&p===parts[i+1]))return null;
  blocks.push({kind:b.kind,parts,...(columns?{columns}:{})});
 }
 if(!blocks.some(b=>b.kind!=="paragraph"&&b.kind!=="heading"))return null;
 return blocks;
}
export function directReplyAt(entries:ReadonlyArray<LiveRenderedReply>,key:number|"stream"){
 return entries.find(e=>e.standaloneBefore===undefined&&e.turn===(key==="stream"?null:key));
}
export function appendDirectReply(entries:ReadonlyArray<LiveRenderedReply>,id:number,blocks:ReplyBlock[]){
 if(directReplyAt(entries,"stream"))return null;
 return [...entries,{id,turn:null,blocks}].slice(-80);
}
export function sealDirectReply(entries:ReadonlyArray<LiveRenderedReply>,turn:number){
 return entries.map(e=>e.turn===null&&e.standaloneBefore===undefined?{...e,turn}:e);
}
export function discardDirectReply(entries:ReadonlyArray<LiveRenderedReply>){
 return entries.filter(e=>e.turn!==null||e.standaloneBefore!==undefined);
}

/** Live can emit a completion for the tool exchange before the spoken answer.
 * Retain the pending display until the real reply is assigned a caption index.
 * Never attach a new answer to an unrelated historical turn. */
export type DirectReplyWait={anchor:number|null};
export function resolveDirectReplyCompletion(
 entries:ReadonlyArray<LiveRenderedReply>,
 turn:{output?:string;hasValidOutput?:boolean},
 captionIndex:number|null,
 waiting:DirectReplyWait|null
):{action:"none"|"defer"|"seal";wait:DirectReplyWait|null;index:number|null}{
 if(!directReplyAt(entries,"stream"))return {action:"none",wait:null,index:null};
 const spoken=Boolean(turn.output?.trim()||turn.hasValidOutput);
 const anchor=captionIndex??waiting?.anchor??null;
 if(spoken&&anchor!==null)return {action:"seal",wait:null,index:anchor};
 return {action:"defer",wait:{anchor},index:null};
}
/** A delivered layout is history even if Live never emits a caption for it.
 * Freeze it at the next caption slot rather than attach it to an unknown turn. */
export function archiveDirectReply(entries:ReadonlyArray<LiveRenderedReply>,before:number){
 return entries.map(e=>e.turn===null&&e.standaloneBefore===undefined?{...e,standaloneBefore:Math.max(0,before)}:e);
}
export function closeDeferredReply(entries:ReadonlyArray<LiveRenderedReply>,waiting:DirectReplyWait,before=0){
 return waiting.anchor!==null?sealDirectReply(entries,waiting.anchor):archiveDirectReply(entries,before);
}

/** Only the newest completed reply can accept one UI answer. History is read-only. */
export function liveExerciseMessage(entries:ReadonlyArray<LiveRenderedReply>,id:number,latestTurn:number|null,value:string):string|null{
 const entry=entries[entries.length-1];
 if(!entry||entry.id!==id||entry.standaloneBefore!==undefined||entry.turn===null||entry.turn!==latestTurn||entry.answer!==undefined)return null;
 const exercise=entry.blocks.find(b=>b.kind==="quiz"||b.kind==="fill_blank");
 const answer=value.trim();
 if(!exercise||!answer||answer.length>700)return null;
 if(exercise.kind==="quiz"&&!exercise.parts.slice(1).includes(answer))return null;
 if(exercise.kind==="fill_blank"&&answer.length>240)return null;
 return "[LEARNER EXERCISE ANSWER] "+JSON.stringify({kind:exercise.kind,question:exercise.parts[0],answer})+". Give brief feedback once, then wait.";
}
