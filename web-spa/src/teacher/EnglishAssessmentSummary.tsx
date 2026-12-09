import {useTranslation} from "react-i18next";
import {Link} from "react-router-dom";
import type {EnglishAssessmentResult} from "./englishAssessmentResult";
const zhFocus:Record<string,string>={basic_sentences:"基本句型",tense:"時態運用",vocabulary:"詞彙廣度",clarity:"清楚表達",reasons:"解釋原因",complex_sentences:"複雜句型",interaction:"對話應答"};
const enFocus:Record<string,string>={basic_sentences:"Basic sentences",tense:"Verb tenses",vocabulary:"Vocabulary range",clarity:"Clear expression",reasons:"Giving reasons",complex_sentences:"Complex sentences",interaction:"Conversation skills"};
export function EnglishAssessmentSummary({result,showActions=false,saved=true,reason,evidence,onRetry}:{result:EnglishAssessmentResult|null;showActions?:boolean;saved?:boolean;reason?:"insufficient"|"review_failed";evidence?:{turns:number;words:number};onRetry?:()=>void}){
 const {i18n}=useTranslation(),zh=/^zh(?:-|$)/i.test(i18n.resolvedLanguage||i18n.language);
 const copy=(a:string,b:string)=>zh?a:b;
 return <section className="panel" aria-label={copy("AI 英文程度評估","AI English assessment")} style={{padding:16,display:"grid",gap:8}}>
  <h2>{copy("AI 英文程度評估","AI English assessment")}</h2>
  {result?<><strong style={{fontSize:32}}>{result.level}</strong><p className="meta">{copy("依實際英文對話估計，測驗結果僅供參考；初步程度，非正式 CEFR 認證。","Initial estimate from English conversation; quiz clues are context only, not certified CEFR.")}</p>
  <div style={{display:"grid",gridTemplateColumns:"repeat(3,minmax(0,1fr))",gap:8}}>{[[copy("文法","Grammar"),result.grammar],[copy("詞彙","Vocabulary"),result.vocabulary],[copy("口語互動","Interaction"),result.interaction]].map(([name,level])=><div key={name}><small>{name}</small><p><strong>{level}</strong></p></div>)}</div>
  <p className="meta">{copy("已核對三段不同學生發言；發音與聽力未獨立評估。","Three distinct learner utterances verified. Pronunciation and listening were not independently assessed.")}</p>
  {result.focus.length>0&&<p><b>{copy("建議加強：","Practice next: ")}</b>{result.focus.map(f=>(zh?zhFocus:enFocus)[f]).join(" · ")}</p>}
  {!saved&&<p className="meta">{copy("此結果未儲存至學習檔案。","This result was not saved to your learning profile.")}</p>}</>:<><p role="status">{reason==="review_failed"?copy("這次對話已完成，但 AI 分析暫時未成功。可以使用原本的對話重試分析，不必重新通話。","Your interview is complete, but AI analysis was unsuccessful. Retry the analysis without another call."):copy("目前記錄到的有效英文回答不足，暫時無法評估程度。","Not enough completed English answers were captured to estimate a level.")}</p>{evidence&&<p className="meta">{copy("已取得有效英文回答：","Completed English answers: ")}{evidence.turns} · {copy("英文單詞：","English words: ")}{evidence.words}</p>}{onRetry&&<button type="button" className="btn primary" onClick={onRetry}>{copy("重新分析本次對話","Retry analysis")}</button>}</>}
  {showActions&&<><Link className="btn primary" to="/learn">{copy("返回學習計畫","Return to learning plan")}</Link>{result&&<Link className="btn secondary" to="/teacher/live?intent=continue">{copy("開始口說練習","Start speaking practice")}</Link>}</>}
 </section>
}
