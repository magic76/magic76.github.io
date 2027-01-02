// Shared server/client declaration: guest tokens lock this exact local-only tool.
export const LEARNING_FEEDBACK_FUNCTION="show_learning_feedback";
export const LEARNING_FEEDBACK_TOOL={
 name:LEARNING_FEEDBACK_FUNCTION,
 description:"Before the normal reply, quietly show at most ONE useful correction or more natural expression for the learner's latest actual sentence in the configured learning language. Copy one complete sentence verbatim from the latest actual learner utterance, never from the conversation topic or your own example. Change only the smallest necessary language error. Preserve the learner's people, places, objects, actions, numbers, time and intended meaning. Never replace a school with a cafe just because the earlier topic was cafes. If the learner says 'I go to school today', never suggest 'I went to a new cafe today'; only suggest 'I went to school today' if past meaning is clear. If tense or meaning is ambiguous, ask naturally or skip the correction. Explain briefly in their native language. Do not correct native-language speech, background speech, names, quoted examples, control instructions or intentional slang. Skip correct sentences unless a clearly useful idiomatic alternative exists. Natural is an optional alternative, not an error. Never infer pronunciation from transcripts. No scores or HTML. No feedback on the opening or AI speech. Follow the session's spoken correction policy; the card itself is silent. Never announce the tool or start a second spoken response after acknowledgement.",
 parameters:{type:"OBJECT",properties:{original:{type:"STRING"},corrected:{type:"STRING"},explanation:{type:"STRING"},type:{type:"STRING",enum:["grammar","wording","natural"]}},required:["original","corrected","explanation","type"]}
};
const FEEDBACK_GROUNDING="\n[LOCAL LEARNING FEEDBACK] Use show_learning_feedback only on a genuine learner utterance in the selected learning language. Do not force a call on every turn. Respect explicit requests for no corrections, including cards. If you cannot confidently ground the correction or infer intended tense, skip it. Never claim you assessed pronunciation through this text-correction tool.";
export const LEARNING_FEEDBACK_POLICY=FEEDBACK_GROUNDING+" For unsolicited corrections in this session, use only the tool, not a spoken recast or explanation. The spoken response must respond to the latest learner statement on its own terms, not the previous topic, and must not verbally repeat or explain the card. If the learner explicitly asks for teaching or a correction, teach normally.";
export const TEACHER_LEARNING_FEEDBACK_POLICY=FEEDBACK_GROUNDING+" In ordinary natural teacher conversation, a clear error requires one brief spoken correction, even without this tool. The card is an optional silent visual supplement to that same correction. Do not withhold spoken feedback because a card is shown or unavailable. Follow the teacher's language mode and continue the learner's actual topic. Never start a second reply or repeat the correction after a tool acknowledgement.";
const normalize=value=>value.normalize("NFKC").toLowerCase().replace(/[\p{P}\p{Z}\s]+/gu,"");
const bounded=(value,max)=>typeof value==="string"&&value.trim().length>0&&value.trim().length<=max?value.trim():"";
export function validateLearningFeedback(args){
 if(!args||typeof args!=="object"||Array.isArray(args))return null;
 const {type}=args,original=bounded(args.original,280),corrected=bounded(args.corrected,280),explanation=bounded(args.explanation,240);
 if(!["grammar","wording","natural"].includes(type)||!original||!corrected||!explanation||!normalize(original)||normalize(original)===normalize(corrected))return null;
 return {original,corrected,explanation,type};
}

// Match a whole learner sentence (or full utterance), not a substring with spaces erased.
const sentenceKey=value=>value.normalize("NFKC").toLowerCase().replace(/[’‘]/g,"'").replace(/[\p{P}\p{Z}\s]+/gu,match=>match.includes("'")?"'":" ").trim();
function matchingSentence(input,original){
 if(typeof input!=="string")return null;
 const candidates=[input.trim(),...input.match(/[^.!?。！？\n]+[.!?。！？]*/gu)||[]];
 return candidates.find(sentence=>sentenceKey(sentence)===sentenceKey(original))?.trim()||null;
}
// Display-only span: keep the exact learner text. A missing/ambiguous original
// gets a correction button without a fabricated highlight; insertions and
// unsegmented writing systems use the whole original sentence as the anchor.
export function feedbackTranscriptMark(transcript,feedback){
 if(typeof transcript!=="string"||!feedback?.original||!feedback?.corrected)return null;
 const original=feedback.original;
 const at=transcript.indexOf(original);
 if(at<0||transcript.indexOf(original,at+1)>=0)return null;
 let from=0,to=original.length;
 if(feedback.type!=="natural"&&/\s/u.test(original)){
  const a=[...original.matchAll(/\S+/gu)],b=[...feedback.corrected.matchAll(/\S+/gu)];
  let prefix=0,suffix=0;
  while(prefix<a.length&&prefix<b.length&&a[prefix][0]===b[prefix][0])prefix++;
  while(suffix<a.length-prefix&&suffix<b.length-prefix&&a[a.length-1-suffix][0]===b[b.length-1-suffix][0])suffix++;
  if(prefix<a.length-suffix){
   from=a[prefix].index;const last=a[a.length-1-suffix];to=last.index+last[0].length;
  }
 }
 return {before:transcript.slice(0,at+from),marked:transcript.slice(at+from,at+to),after:transcript.slice(at+to)};
}

// Conservative English grammar gate, not a semantic model. Unrecognized lexical
// substitutions are suppressed rather than inventing a learner's meaning.
const grammarWords=new Set("a an the am is are was were be been being do does did have has had to of in on at for from by with as than".split(" "));
const irregularGroups=["go goes went gone going","be am is are was were been being","buy buys bought buying","come comes came coming","eat eats ate eaten eating","take takes took taken taking","see sees saw seen seeing","say says said saying","make makes made making","get gets got gotten getting","give gives gave given giving","write writes wrote written writing","read reads reading","run runs ran running","think thinks thought thinking","teach teaches taught teaching","bring brings brought bringing","feel feels felt feeling","find finds found finding","know knows knew known knowing","speak speaks spoke spoken speaking","meet meets met meeting","drink drinks drank drunk drinking","drive drives drove driven driving","leave leaves left leaving","tell tells told telling","sleep sleeps slept sleeping","child children","person people","man men","woman women","foot feet","tooth teeth"];
const irregular=new Map(irregularGroups.flatMap(group=>{const words=group.split(" ");return words.map(word=>[word,words[0]])}));
const englishTokens=value=>value.normalize("NFKC").toLowerCase().replace(/[’‘]/g,"'").match(/[a-z]+(?:'[a-z]+)?|\p{N}+(?:[.,]\p{N}+)?|[\p{L}\p{M}]+/gu)||[];
function forms(word){
 const result=new Set([word,irregular.get(word)||word]);
 if(/^[a-z]{3,}$/.test(word)){
  if(word.endsWith("ies")||word.endsWith("ied"))result.add(word.slice(0,-3)+"y");
  for(const suffix of ["s","es","ed","ing"])if(word.endsWith(suffix)&&word.length-suffix.length>=2){
   const stem=word.slice(0,-suffix.length);result.add(stem);
   if(suffix==="ed"||suffix==="ing"){
    result.add(stem+"e");
    if(/([b-df-hj-np-tv-z])\1$/.test(stem))result.add(stem.slice(0,-1));
   }
  }
 }
 return result;
}
function sameLexeme(a,b){
 if(a===b)return true;
 const af=forms(a),bf=forms(b);
 return [...af].some(form=>bf.has(form));
}
export function preservesEnglishGrammarContent(original,corrected){
 const a=englishTokens(original).filter(word=>!grammarWords.has(word)),b=englishTokens(corrected).filter(word=>!grammarWords.has(word));
 return a.length===b.length&&a.every((word,index)=>sameLexeme(word,b[index]));
}
const isEnglish=language=>/^(en(?:[-_].*)?|english|英文|英語|英语)$/i.test(String(language||"").trim());

// A destination and a beneficiary can both be grammatical, but aren't the same
// meaning. A bare to/for swap with a transfer verb is an explanation, not a repair.
function isTransferUsageContrast(original,corrected){
 const a=englishTokens(original),b=englishTokens(corrected);
 if(a.length!==b.length)return false;
 const diff=a.findIndex((word,i)=>word!==b[i]);
 return diff>0&&diff<a.length-1&&["to","for"].includes(a[diff])&&["to","for"].includes(b[diff])&&
  /^(?:a|an|the|this|that|my|your|his|her|our|their|me|you|him|us|them)$/.test(a[diff+1])&&
  a.slice(diff+1).every((word,i)=>word===b[diff+i+1])&&
  a.slice(0,diff).some(word=>["bring","give","send","hand","deliver"].some(verb=>sameLexeme(word,verb)));
}
function isSingleRewrite(text){
 if(typeof Intl.Segmenter!=="function")return true;
 let count=0;
 for(const _ of new Intl.Segmenter("en",{granularity:"sentence"}).segment(text))if(++count>1)return false;
 return true;
}

export function createLearningFeedbackQueue(){
 let pending=[],seen=new Set();
 return {
  propose(call){
   if(call.id&&seen.has(call.id))return {ok:true};
   const item=validateLearningFeedback(call.args);
   if(!item)return {ok:false,error:"invalid-feedback"};
   if(call.id){if(seen.size>=256)seen.clear();seen.add(call.id)}
   if(pending.length<3&&!pending.some(v=>v.original===item.original&&v.corrected===item.corrected))pending.push(item);
   return {ok:true};
  },
  complete(input,language){
   const candidates=pending;pending=[];
   for(const item of candidates){
    const original=matchingSentence(input,item.original);
    if(!original)continue;
    if(isEnglish(language)&&(!isSingleRewrite(item.corrected)||isTransferUsageContrast(original,item.corrected)||
      item.type==="grammar"&&!preservesEnglishGrammarContent(original,item.corrected)))continue;
    return {...item,original};
   }
   return null;
  },
  clear(){pending=[]}
 };
}
export function appendLearningFeedbackTool(tools=[]){
 const declarations=tools.flatMap(group=>group.functionDeclarations||[]);
 return [...tools.filter(group=>!group.functionDeclarations),{functionDeclarations:[...declarations.filter(tool=>tool.name!==LEARNING_FEEDBACK_FUNCTION),LEARNING_FEEDBACK_TOOL]}];
}

/** Exact transcript spans only: no fabricated highlights, ambiguous duplicates or overlaps. */
export function parseAuxiliaryCorrections(input,raw,language){
 if(typeof input!=="string"||!Array.isArray(raw))return [];
 const accepted=[];
 for(const candidate of raw.slice(0,40).sort((a,b)=>Number(a?.type==="natural")-Number(b?.type==="natural"))){
  const item=validateLearningFeedback(candidate);
  if(!item)continue;
  // Capitalization from ASR/model formatting is not a substantive difference.
  // Resolve only a unique case-insensitive ASCII span, then keep exact source text.
  const fold=isEnglish(language)&&/^[\x20-\x7e]+$/.test(item.original)&&/^[\x20-\x7e]*$/.test(input);
  const haystack=fold?input.toLowerCase():input,needle=fold?item.original.toLowerCase():item.original;
  const start=haystack.indexOf(needle),end=start+item.original.length;
  if(start<0||haystack.indexOf(needle,start+1)>=0)continue;
  item.original=input.slice(start,end);
  // Do not highlight a substring of an unrelated Latin-script word.
  if(/[a-z0-9]/i.test(item.original[0])&&/[a-z0-9]/i.test(input[start-1]||"")||
     /[a-z0-9]/i.test(item.original.at(-1))&&/[a-z0-9]/i.test(input[end]||""))continue;
  if(isEnglish(language)&&(isTransferUsageContrast(item.original,item.corrected)||
    item.type==="grammar"&&!preservesEnglishGrammarContent(item.original,item.corrected)))continue;
  const quantities=value=>value.match(/\p{N}+(?:[.,]\p{N}+)*/gu)||[];
  if(JSON.stringify(quantities(item.original))!==JSON.stringify(quantities(item.corrected)))continue;
  if(isEnglish(language)){
   const negatives=value=>englishTokens(value).filter(word=>word==="not"||word==="never"||word==="no"||word.endsWith("n't")).length;
   if(negatives(item.original)!==negatives(item.corrected))continue;
  }
  if(item.type==="natural"&&accepted.some(other=>other.item.type==="natural"))continue;
  if(accepted.some(other=>start<other.end&&end>other.start))continue;
  accepted.push({start,end,item});
  if(accepted.length===3)break;
 }
 return accepted.sort((a,b)=>a.start-b.start).map(value=>value.item);
}
