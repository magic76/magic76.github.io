import type {ReplyBlock} from "./liveReplyLayout";
import {LiveReplyLayout} from "./PassiveTeacherReply";
import {pronunciationFeedbackBlock,pronunciationFindings,type PronunciationFinding} from "./pronunciationFeedback";

type Label=(zh:string,ja:string,en:string)=>string;
export function PronunciationFeedback({blocks,label}:{blocks:ReadonlyArray<ReplyBlock>;label:Label}){
 return <div className="pronunciation-feedback-layout">{blocks.map((block,i)=>{
  const findings=pronunciationFindings(block);
  return findings?<div className="pronunciation-finding-list" key={i}>{findings.map((finding,j)=><Finding key={j} finding={finding} label={label}/>)}</div>:<LiveReplyLayout key={i} blocks={[pronunciationFeedbackBlock(block)]}/>;
 })}</div>;
}
function Finding({finding,label}:{finding:PronunciationFinding;label:Label}){
 const status=finding.status==="ERROR"?label("明確錯誤","明確な誤り","Clear error"):finding.status==="REFINE"?label("發音精修","発音の改善","Refinement"):finding.status==="RETRY"?label("需要修正","要修正","Needs practice"):finding.status==="CORRECT"?label("已確認正確","確認済み","Verified sound"):label("需要再聽一次","再確認","Listen again");
 return <article className="pronunciation-finding" data-assessment={finding.status}>
  <header><strong>{finding.word}</strong><span className="pronunciation-assessment">{status}</span></header>
  <div className="pronunciation-syllables" aria-label={finding.syllables.some(s=>s.stress)?label("音節與主要重音","音節と主強勢","Syllables and primary stress"):label("音節","音節","Syllables")}>{finding.syllables.map((syllable,i)=><span key={i} className={syllable.stress?"pronunciation-stressed":undefined}>{syllable.text}</span>)}</div>
  <p className="pronunciation-ipa">{finding.ipa}</p>
  <p className="pronunciation-guidance">{finding.guidance}</p>
 </article>;
}
