import type {ReplyBlock} from "./liveReplyLayout";

const HEADERS=["Word","Syllables / IPA","Assessment / guidance"];
type Assessment="RETRY"|"CORRECT"|"UNCERTAIN";
export type PronunciationFinding={word:string;syllables:{text:string;stress:boolean}[];ipa:string;status:Assessment;guidance:string};
export const PRONUNCIATION_DISPLAY_POLICY=[
 "For English pronunciation findings, use a render_reply table with columns:3 and these exact first three cells: Word, Syllables / IPA, Assessment / guidance. Each subsequent row is exactly three strings.",
 "Cell 1 is the exact word or short phrase assessed. Cell 2 contains the syllables separated by ·, with the PRIMARY stressed syllable enclosed in square brackets, then an actual newline (not literal backslash-n text) and the target IPA enclosed in slashes. Cell 3 starts with RETRY or UNCERTAIN on its own line, then a concise specific audible observation and actionable guidance in the chosen explanation language.",
 "RETRY is reserved for a clearly audible problem, including an audible linking, stress, timing or intonation refinement even when the words are intelligible. UNCERTAIN means the audio was insufficient and needs a short repeat. Never emit CORRECT rows or praise-only cards: confirm a resolved correction briefly in speech, not a table. Do not manufacture faults or use RETRY for an optional challenge. Never mark a word wrong because of an inaccurate transcript. Do not guess IPA or use IPA to represent what you heard unless confident. Use ordinary blocks for an optional pronunciation drill or non-phonetic explanations.",
 "Example of the table FORMAT ONLY, not a finding about this learner: "+JSON.stringify({kind:"table",columns:3,parts:[...HEADERS,"abilities","a·[bil]·i·ties\n/əˈbɪlətiz/","RETRY\nDescribe the actual audible difference and adjustment here."]})+". Never copy the example as an assessment unless supported by the current audio."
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
  if(lines.length!==2||!syllableLine||!ipa||!/^\/[^/\n]+\/$/u.test(ipa)||!guidance||!(status==="RETRY"||status==="CORRECT"||status==="UNCERTAIN"))return null;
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
 const targets=[...new Set(findings.filter(f=>f.status==="RETRY").map(f=>f.word.trim()).filter(Boolean))].sort((a,b)=>b.length-a.length);
 if(!targets.length)return [{text:passage,marked:false}];
 const escaped=targets.map(word=>word.replace(/[.*+?^$(){}|[\]\\]/g,"\\$&"));
 const regex=new RegExp("(?<![\\p{L}\\p{N}])(?:"+escaped.join("|")+")(?![\\p{L}\\p{N}])","giu");
 const parts:{text:string;marked:boolean}[]=[];
 let end=0;
 for(const match of passage.matchAll(regex)){
  const start=match.index??0;
  if(start>end)parts.push({text:passage.slice(end,start),marked:false});
  parts.push({text:match[0],marked:true});
  end=start+match[0].length;
 }
 if(end<passage.length)parts.push({text:passage.slice(end),marked:false});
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
