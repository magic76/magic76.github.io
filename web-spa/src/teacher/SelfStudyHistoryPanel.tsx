import {useState} from "react";
import {useLocation} from "react-router-dom";
import {Link} from "react-router-dom";
import {SelfStudyQuiz} from "./SelfStudyQuiz";
import {SaveStudyItem} from "./LearningStudyNav";
import {currentStudyHistory,clearCurrentStudyHistory,contextReviewHref,studyHistorySummary,unresolvedStudyAnswers,dueStudyAnswers,type StudyAnswer,type StudyCategory} from "./selfStudyHistory";
import "./selfStudyHistory.css";

const labels:Record<StudyCategory,[string,string,string]>={grammar:["文法","文法","Grammar"],words:["易混淆單字","英単語","Word usage"],writing:["寫作","作文","Writing"],listening:["聽力","リスニング","Listening"],reading:["閱讀","読解","Reading"],scenario:["情境","会話","Scenarios"],other:["其他","その他","Other"]};
export function SelfStudyHistoryPanel({locale}:{locale:string}){
 const location=useLocation();
 const zh=locale.startsWith("zh"),ja=locale.startsWith("ja"),label=(key:StudyCategory)=>labels[key][zh?0:ja?1:2];
 const [snapshot,setSnapshot]=useState(currentStudyHistory),[filter,setFilter]=useState<StudyCategory|"all">("all"),[retry,setRetry]=useState<StudyAnswer|null>(()=>{const id=new URLSearchParams(location.search).get("studyQuestion");return id?snapshot.history.answers.find(answer=>answer.question.id===id)??null:null}),[confirmClear,setConfirmClear]=useState(false);
 function refresh(){setSnapshot(currentStudyHistory())}
 const [dueRound,setDueRound]=useState<StudyAnswer[]|null>(null);
 const due=dueStudyAnswers(snapshot.history);
 const summary=studyHistorySummary(snapshot.history),mistakes=unresolvedStudyAnswers(snapshot.history).filter(item=>filter==="all"||item.category===filter);
 return <section className="crew-self-study-history crew-learning-quiz" aria-labelledby="self-study-history-heading">
  <h2 id="self-study-history-heading">{zh?"英文自學進度與錯題":ja?"英語自主学習の進捗と間違い":"English self-study progress & mistakes"}</h2>
  {!snapshot.available&&<p role="alert" className="meta">{zh?"學習紀錄無法讀取，未覆寫原資料。":ja?"学習記録を読み込めません。元のデータは変更していません。":"Study history unavailable. Existing data has not been overwritten."}</p>}
  <div className="crew-study-history-stats"><div><strong>{summary.answered}</strong><small>{zh?"已練習題目":ja?"練習した問題":"Questions studied"}</small></div><div><strong>{summary.wrong}</strong><small>{zh?"待重做":ja?"復習待ち":"To retry"}</small></div><div><strong>{summary.completed}</strong><small>{zh?"完成題組次數":ja?"完了したセット数":"Sets completed"}</small></div></div>
  <div className="actions"><button type="button" className="btn primary small" disabled={!due.length||Boolean(dueRound)} onClick={()=>{setRetry(null);setDueRound(due.slice(0,10))}}>{zh?"到期複習":ja?"復習対象":"Due review"} ({due.length})</button></div>
  {dueRound&&<div className="crew-study-retry"><SelfStudyQuiz key={dueRound.map(a=>a.question.id).join("|")} questions={dueRound.map(a=>a.question)} locale={locale} onHistoryChange={refresh}/><button type="button" className="btn secondary small" onClick={()=>{setDueRound(null);refresh()}}>{zh?"結束複習":ja?"復習を終了":"Finish review"}</button></div>}
  <label>{zh?"弱項分類":ja?"苦手分野":"Weak areas"} <select value={filter} onChange={e=>{setFilter(e.target.value as StudyCategory|"all");setRetry(null)}}><option value="all">{zh?"全部":ja?"すべて":"All"} ({summary.wrong})</option>{summary.byCategory.map(item=><option key={item.category} value={item.category}>{label(item.category)} ({item.wrong})</option>)}</select></label>
  {!dueRound&&retry&&<div className="crew-study-retry"><SelfStudyQuiz key={retry.question.id} questions={[retry.question]} locale={locale} onHistoryChange={refresh}/><button type="button" className="btn secondary small" onClick={()=>{setRetry(null);refresh()}}>{zh?"返回錯題列表":ja?"一覧へ戻る":"Back to mistakes"}</button></div>}
  {!dueRound&&!retry&&<div className="crew-study-mistake-list">{mistakes.length?mistakes.map(item=>{
   const href=contextReviewHref(item);
   return <article key={item.question.id}><small>{label(item.category)} · {zh?"累計答錯":ja?"誤答回数":"Incorrect attempts"} {item.wrong}</small><p lang="en">{item.question.prompt}</p><div className="actions">{href?<Link className="btn secondary small" to={href}>{zh?"回原教材重做":ja?"元の教材で復習":"Retry original lesson"}</Link>:<button type="button" className="btn secondary small" onClick={()=>setRetry(item)}>{zh?"重做":ja?"再挑戦":"Retry"}</button>}<SaveStudyItem key={item.question.id} text={item.question.prompt+" → "+item.question.options[item.question.correctIndex]} notes={zh?item.question.explanationZh:item.question.explanationEn} language="en" category="correction"/></div></article>
  }):<p className="meta">{zh?"目前沒有待重做錯題。完成教材測驗後會在這裡記錄。":ja?"復習待ちの問題はありません。":"No outstanding mistakes. Complete lesson quizzes to build your history."}</p>}</div>}
  <details><summary>{zh?"最近完成題組":ja?"最近の完了セット":"Recently completed sets"}</summary><ul>{snapshot.history.completions.slice(0,10).map(item=><li key={item.id}><span>{new Date(item.lastAt).toLocaleDateString(locale)} · {item.best}/{item.total}</span> <small>{zh?"最佳成績":ja?"最高点":"Best score"} · {item.count} {zh?"次":ja?"回":"attempts"}</small></li>)}</ul></details>
  <div className="actions"><button type="button" className="btn secondary small" onClick={refresh}>{zh?"重新整理紀錄":ja?"記録を更新":"Refresh history"}</button><button type="button" className="btn secondary small" onClick={()=>setConfirmClear(v=>!v)}>{zh?"清除自學紀錄":ja?"自主学習記録を消去":"Clear self-study history"}</button></div>
  {confirmClear&&<div className="notice"><p>{zh?"只清除本裝置的自學測驗紀錄，不影響收藏、單字或 AI 課程進度。":ja?"自主学習クイズの記録のみ消去します。":"Only quiz history on this device is cleared, not saved items, vocabulary or AI course progress."}</p><button type="button" className="btn secondary small" onClick={()=>{if(clearCurrentStudyHistory()){setRetry(null);setDueRound(null);setConfirmClear(false);refresh()}else setSnapshot(currentStudyHistory())}}>{zh?"確認清除":ja?"消去する":"Confirm clear"}</button><button type="button" className="btn secondary small" onClick={()=>setConfirmClear(false)}>{zh?"取消":ja?"キャンセル":"Cancel"}</button></div>}
  <p className="meta">{zh?"紀錄只存在此裝置，不同步、不登入；重新答對會移出待重做列表，並依 1、3、7、14、30 天間隔安排複習。":ja?"記録はこの端末のみ。正解すると間違い一覧から外れ、間隔を空けて復習します。":"History stays on this device. A correct retry clears the outstanding mistake and schedules spaced reviews."}</p>
 </section>;
}
