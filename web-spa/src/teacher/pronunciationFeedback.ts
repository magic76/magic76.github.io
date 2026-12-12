import type {ReplyBlock} from "./liveReplyLayout";

const HEADERS=["Word","Syllables / IPA","Assessment / guidance"];
type Assessment="ERROR"|"REFINE"|"UNCERTAIN"|"RETRY"|"CORRECT";
export type PronunciationFinding={word:string;syllables:{text:string;stress:boolean}[];ipa:string;status:Assessment;guidance:string};
export const PRONUNCIATION_DISPLAY_POLICY=[
 "For English pronunciation findings, use a render_reply table with columns:3 and these exact first three cells: Word, Syllables / IPA, Assessment / guidance. Each subsequent row is exactly three strings.",
 "Cell 1 is the exact word or short phrase assessed. Cell 2 contains the syllables separated by ·, with the PRIMARY stressed syllable enclosed in square brackets, then an actual newline (not literal backslash-n text) and the target IPA enclosed in slashes. Cell 3 starts with ERROR, REFINE or UNCERTAIN on its own line, then a concise specific audible observation and actionable guidance in the chosen explanation language.",
 "ERROR is a clearly audible incorrect target sound, missing or added required sound, phonemic contrast or incorrect stress. REFINE is a specific audible improvement in articulation, linking, timing, rhythm or intonation relative to the selected accent, even when the words are intelligible. UNCERTAIN means the audio was insufficient and needs a short repeat; never treat it as an error. Never emit CORRECT rows or praise-only cards: confirm a resolved correction briefly in speech, not a table. Do not manufacture faults or use ERROR or REFINE for an optional challenge. Do not use the legacy RETRY label for new findings. Never mark a word wrong because of an inaccurate transcript. A substantial unresolved mismatch in an attempted span needs a focused repeat, not a guessed phonetic diagnosis. For a phrase whose sounds or IPA cannot be established, use a short ordinary diagnostic note instead of fabricating notation. Do not guess IPA or use IPA to represent what you heard unless confident. Use ordinary blocks for an optional pronunciation drill or non-phonetic explanations.",
 "Example of the table FORMAT ONLY, not a finding about this learner: "+JSON.stringify({kind:"table",columns:3,parts:[...HEADERS,"abilities","a·[bil]·i·ties\n/əˈbɪlətiz/","ERROR\nDescribe the actual audible difference and adjustment here."]})+". Never copy the example as an assessment unless supported by the current audio."
].join("\n");

/** Live may return a literal backslash-n inside an already decoded JSON cell.
 * Normalize only the pronunciation table fields, not learner text or quotes. */
function pronunciationCell(value:string){
 return value.replace(/\\r\\n|\\n|\\r|\r\n?/g,"\n").trim();
}
/** Normalize the visual fallback too, without changing source blocks or reading quotes. */
export function pronunciationFeedbackBlock(block:ReplyBlock):ReplyBlock{
 return block.kind==="table"?{...block,parts:block.parts.map(pronunciationCell)}:block;
}
export function pronunciationFindings(block:ReplyBlock):PronunciationFinding[]|null{
 if(block.kind!=="table"||block.columns!==3||!HEADERS.every((h,i)=>block.parts[i]===h)||block.parts.length<6)return null;
 const findings:PronunciationFinding[]=[];
 for(let i=3;i<block.parts.length;i+=3){
  const [word,notation,assessment]=block.parts.slice(i,i+3);
  if(!word||!notation||!assessment||word.length>100)return null;
  const lines=pronunciationCell(notation).split("\n").filter(line=>line.trim()),[syllableLine,ipa]=lines.map(s=>s.trim());
  const [statusLine,...guidanceLines]=pronunciationCell(assessment).split("\n");
  const status=statusLine.trim();
  const guidance=guidanceLines.join("\n").trim();
  if(lines.length!==2||!syllableLine||!ipa||!/^\/[^/\n]+\/$/u.test(ipa)||!guidance||!(status==="ERROR"||status==="REFINE"||status==="RETRY"||status==="CORRECT"||status==="UNCERTAIN"))return null;
  const syllables=syllableLine.split("·").map(s=>s.trim()).map(s=>({text:s.replace(/^\[|\]$/g,""),stress:/^\[[^\[\]]+\]$/u.test(s)}));
  if(!syllables.length||syllables.some(s=>!s.text||/[\[\]]/.test(s.text))||syllables.filter(s=>s.stress).length>1)return null;
  // Missing stress markup is not evidence of a stress error. Display without emphasis.
  findings.push({word,syllables,ipa,status,guidance});
 }
 return findings;
}

/** Exact whole-word/phrase matches only. Never infer an error from ASR or
 * mark an unrelated substring. Keep original text and punctuation unchanged. */
export function markedReadingParts(passage:string,findings:ReadonlyArray<PronunciationFinding>){
 // Apply precise matches only. Clear errors win over overlapping refinements.
 const marks=new Uint8Array(passage.length);
 for(const f of findings){
  const rank=f.status==="ERROR"||f.status==="RETRY"?2:f.status==="REFINE"?1:0;
  const word=f.word.trim();if(!rank||!word)continue;
  const escaped=word.replace(/[.*+?^$\u007b\u007d()|[\]\\]/g,"\\$&");
  const regex=new RegExp("(?<![\\p{L}\\p{N}])"+escaped+"(?![\\p{L}\\p{N}])","giu");
  for(const match of passage.matchAll(regex)){
   const from=match.index??0,to=from+match[0].length;
   for(let i=from;i<to;i++)marks[i]=Math.max(marks[i],rank);
  }
 }
 const parts:{text:string;marked:boolean;assessment?:"ERROR"|"REFINE"}[]=[];
 for(let start=0;start<passage.length;){
  const rank=marks[start];
  let end=start+1;
  while(end<passage.length&&marks[end]===rank)end++;
  parts.push({text:passage.slice(start,end),marked:rank!==0,...(rank?{assessment:rank===2?"ERROR" as const:"REFINE" as const}:{})});
  start=end;
 }
 return parts;
}

/** Conservative script mismatch hint, not a language detector or an acoustic score.
 * Latin-script languages cannot be reliably distinguished with this check. */
export function unexpectedReadingScript(text:string,codes:readonly string[]){
 if(!codes.length)return false;
 const languages=new Set(codes.map(code=>code.split("-")[0]));
 const scripts:[RegExp,string[]][]=[
  [/\p{Script=Hangul}/gu,["ko"]],
  [/[\p{Script=Hiragana}\p{Script=Katakana}]/gu,["ja"]],
  [/\p{Script=Han}/gu,["zh","ja","ko"]],
  [/\p{Script=Thai}/gu,["th"]],
  [/\p{Script=Cyrillic}/gu,["ru","uk","bg","sr","mk","be","kk"]],
  [/\p{Script=Arabic}/gu,["ar","fa","ur"]]
 ];
 const letters=(text.match(/\p{L}/gu)||[]).length;
 const unexpected=scripts.reduce((sum,[script,allowed])=>sum+(allowed.some(code=>languages.has(code))?0:(text.match(script)||[]).length),0);
 return unexpected>=2&&letters>0&&unexpected/letters>=.5;
}


/** Conservative English ASR alignment hint, not an acoustic assessment.
 * Only suggest a substantial internal replacement bounded by matched words.
 * Never flag unread prefixes/suffixes or a single missing/extra word. */
export function readingRecognitionGap(passage:string,transcript:string):string|null{
 if(!passage||!transcript||/[?？]/.test(transcript)||/^\s*(?:what|how|why|could|can|would|please|tell me|explain|next passage)\b/i.test(transcript))return null;
 const tokens=(value:string)=>Array.from(value.matchAll(/[a-z]+(?:['’][a-z]+)*/gi),m=>({word:m[0].toLowerCase().replace(/’/g,"'"),index:m.index??0,length:m[0].length}));
 const a=tokens(passage),b=tokens(transcript);
 if(a.length>320||b.length>320||b.length<10||a.length<10)return null;
 const n=a.length,m=b.length,dp=Array.from({length:n+1},()=>new Uint16Array(m+1));
 for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--)dp[i][j]=a[i].word===b[j].word?1+dp[i+1][j+1]:Math.max(dp[i+1][j],dp[i][j+1]);
 if(dp[0][0]<7||dp[0][0]*2<m)return null;
 const pairs:{a:number;b:number}[]=[];
 for(let i=0,j=0;i<n&&j<m;){
  if(a[i].word===b[j].word){pairs.push({a:i++,b:j++});}
  else if(dp[i+1][j]>=dp[i][j+1])i++;
  else j++;
 }
 if(pairs[0].b>1||m-1-pairs[pairs.length-1].b>1)return null;
 // Require a strong exact anchor, not merely scattered common words.
 if(!pairs.some((p,i)=>i>=3&&p.a-pairs[i-3].a===3&&p.b-pairs[i-3].b===3))return null;
 let best:{start:number;end:number;size:number}|null=null;
 for(let i=1;i<pairs.length;i++){
  const prev=pairs[i-1],next=pairs[i],size=next.a-prev.a-1,heard=next.b-prev.b-1;
  if(size<3||heard<3||size>12)continue;
  if(!best||size>best.size)best={start:prev.a+1,end:next.a-1,size};
 }
 if(!best)return null;
 const phrase=passage.slice(a[best.start].index,a[best.end].index+a[best.end].length);
 return phrase.length<=160?phrase:null;
}

// Natural conversation: reuse the reading table wire format, but only a single
// supported, transcript-anchored finding from a completed actual voice turn.
export const CONVERSATION_PRONUNCIATION_POLICY="\n[QUIET CONVERSATION PRONUNCIATION] Keep the spoken reply on the learner's meaning. If actual learner audio reveals one important, clearly audible English pronunciation issue or refinement, quietly include one three-column render_reply table with exact headers Word, Syllables / IPA, Assessment / guidance. Use the exact spoken word or short phrase, target syllables separated by · with primary stress in brackets, a newline then target IPA in slashes; the third cell starts ERROR or REFINE, newline, then a concise audible observation and practical advice in the explanation language. This table is a silent learner note, not part of your spoken answer. Do not infer pronunciation from ASR, typed text, quoted speech, or uncertain audio; skip it instead. No scores, unsolicited spoken correction or repetition requests. Use at most one such finding per turn, and skip when the learner opts out. A direct question about pronunciation is answered normally with the ordinary pronunciation/explanation blocks. Never restart speech after a tool acknowledgement. Do not use this table during app-controlled guided lessons.";
export function isConversationPronunciationTable(block:ReplyBlock){return block.kind==="table"&&HEADERS.every((header,index)=>block.parts[index]===header)}
export function conversationPronunciationFinding(block:ReplyBlock,input:string,hadVoiceInput:boolean){
 if(!hadVoiceInput||!input.trim())return null;
 const findings=pronunciationFindings(block);
 if(!findings||findings.length!==1)return null;
 const finding=findings[0];
 if(finding.status!=="ERROR"&&finding.status!=="REFINE")return null;
 return markedReadingParts(input,[finding]).filter(part=>part.marked).length===1?finding:null;
}
