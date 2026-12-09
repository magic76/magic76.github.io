// Shared fixed tool declaration: no extra socket or client-defined guest tool.
export const ASSESSMENT_SECONDS=300;
export const ASSESSMENT_TOOL_NAME="record_english_assessment";
const levels=["A1","A2","B1","B2"];
export const ASSESSMENT_FOCUS=["basic_sentences","tense","vocabulary","clarity","reasons","complex_sentences","interaction"];
export const ASSESSMENT_TOOL={name:ASSESSMENT_TOOL_NAME,description:"Silently estimate English communication after at least three independent learner answers and 20 English words. Use the whole interview and objective quiz clues only as starting context. A1 basic familiar phrases; A2 short everyday exchanges; B1 connected accounts and reasons; B2 clear detailed explanations and viewpoints. Copy three distinct verbatim excerpts from different actual learner answers. Do not count teacher examples, repetitions, native-language answers or noise. Never claim certified CEFR, pronunciation or independent listening scores. Choose at most two focus skills. Update silently after later answers if evidence changes. The app controls timing and never ends early based on your estimate. Keep asking one short English question until the application sends a closing instruction; then finish the learner's answer and close without another question. No spoken grade or coaching.",parameters:{type:"OBJECT",properties:{level:{type:"STRING",enum:levels},grammar:{type:"STRING",enum:levels},vocabulary:{type:"STRING",enum:levels},interaction:{type:"STRING",enum:levels},quotes:{type:"ARRAY",items:{type:"STRING"}},focus:{type:"ARRAY",items:{type:"STRING",enum:ASSESSMENT_FOCUS}},complete:{type:"BOOLEAN",description:"True only if the interview has enough varied independent evidence to finish early."}},required:["level","grammar","vocabulary","interaction","quotes","focus"]}};
const words=text=>String(text||"").match(/[A-Za-z]+(?:['’][A-Za-z]+)?/g)||[];
const normalized=text=>words(text).join(" ").toLowerCase();
const english=text=>typeof text==="string"&&!/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(text)&&words(text).length>=3;
export function validateAssessmentProposal(value){
 if(!value||typeof value!=="object"||Array.isArray(value))return null;
 const {level,grammar,vocabulary,interaction,quotes,focus,complete}=value;
 if(![level,grammar,vocabulary,interaction].every(x=>levels.includes(x))||!Array.isArray(quotes)||quotes.length!==3||!quotes.every(q=>english(q)&&q.length<=300)||new Set(quotes.map(normalized)).size!==3||!Array.isArray(focus)||focus.length>2||!focus.every(x=>ASSESSMENT_FOCUS.includes(x)))return null;
 return {level,grammar,vocabulary,interaction,quotes:[...quotes],focus:[...new Set(focus)],complete:complete===true};
}
export function verifiedAssessment(proposals,turns){
 const inputs=(turns||[]).filter(t=>english(t?.input)&&typeof t.output==="string"&&t.output.trim());
 if(inputs.length<3||inputs.reduce((n,t)=>n+words(t.input).length,0)<20)return null;
 for(const proposal of [...proposals].reverse()){
  const p=validateAssessmentProposal(proposal);if(!p)continue;
  const matches=p.quotes.map(quote=>inputs.map((turn,i)=>(" "+normalized(turn.input)+" ").includes(" "+normalized(quote)+" ")?i:-1).filter(i=>i>=0));
  if(!matches[0].some(a=>matches[1].some(b=>b!==a&&matches[2].some(c=>c!==a&&c!==b))))continue;
  const {quotes,complete,...result}=p;return {...result,evidenceTurns:3};
 }
 return null;
}
export function assessmentSecondsLeft(deadline,now){return Math.max(0,Math.min(ASSESSMENT_SECONDS,Math.ceil((deadline-now)/1000)))}

// Final signal supersedes wrap-up even when the previous boundary was busy.
export function assessmentClosingAction(left,wrapSent,finalSent){return left<=0||finalSent?null:left<=15?"final":left<=30&&!wrapSent?"wrap":null}
