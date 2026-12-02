import {useEffect,useState} from "react";
import {Link} from "react-router-dom";
import {DAILY_SELF_STUDY_KEY,DAILY_STUDY_MINUTES,DAILY_STUDY_TASKS,checkDailyTask,dailyMaterial,dailyStudyProgress,localStudyDay,readDailyStudy,restoreDailyStudy,selectDailyMinutes,taskDurations,writeDailyStudy,type DailyStudyState} from "./dailySelfStudy";
import {learningDeck,dueDeckItems} from "./learningDeck";
import {learningLanguageCode} from "./learningLanguages";
import {VOCABULARY_WORDS} from "./vocabularyCatalog";
import {vocabProgressSnapshot} from "./vocabularyProgress";
import "./dailySelfStudy.css";

function load(){
 try{return readDailyStudy(localStorage,localStudyDay())}
 catch{return {state:restoreDailyStudy(null,localStudyDay()),available:false}}
}
function reviewSnapshot(){
 const deck=learningDeck().filter(item=>!item.language||learningLanguageCode(item.language)==="en");
 const corrections=deck.filter(item=>item.category==="correction");
 const due=dueDeckItems(deck);
 const snapshot=vocabProgressSnapshot("en");
 const weak=VOCABULARY_WORDS.flatMap(row=>{const progress=snapshot[row[0]];return progress&&progress.seen>progress.correct&&progress.correctStreak===0?[{word:row[0],progress}]:[]}).sort((a,b)=>b.progress.lastSeenAt-a.progress.lastSeenAt);
 return {due:due.length,corrections:corrections.length,weak:weak.slice(0,3).map(x=>x.word)};
}
export function DailySelfStudyPanel({locale}:{locale:string}){
 const zh=locale.startsWith("zh"),ja=locale.startsWith("ja");
 const [initial]=useState(load),[state,setState]=useState(initial.state),[available,setAvailable]=useState(initial.available),[review,setReview]=useState(reviewSnapshot);
 useEffect(()=>{
  function sync(){
   const next=load();setState(current=>next.available?next.state:restoreDailyStudy(current,localStudyDay()));setAvailable(next.available);setReview(reviewSnapshot());
  }
  function storage(event:StorageEvent){if(event.key===DAILY_SELF_STUDY_KEY||event.key===null)sync()}
  function rollover(){setState(current=>restoreDailyStudy(current,localStudyDay()))}
  window.addEventListener("focus",sync);window.addEventListener("storage",storage);document.addEventListener("visibilitychange",sync);
  const timer=window.setInterval(rollover,30000);
  return()=>{window.removeEventListener("focus",sync);window.removeEventListener("storage",storage);document.removeEventListener("visibilitychange",sync);window.clearInterval(timer)};
 },[]);
 function update(transform:(current:DailyStudyState)=>DailyStudyState){
  const next=transform(restoreDailyStudy(state,localStudyDay()));
  setState(next);
  try{setAvailable(writeDailyStudy(localStorage,next))}catch{setAvailable(false)}
 }
 const material=dailyMaterial(),progress=dailyStudyProgress(state),minutes=taskDurations(state.minutes);
 const reviewHref=review.weak.length?"/teacher/vocabulary":review.due||review.corrections?"/teacher/phrasebook?view=review":"/teacher/course?briefing="+material.id;
 const tasks=[
  {label:zh?"一篇文法教材":ja?"文法教材":"Grammar lesson",note:zh?material.zh:ja?material.ja:material.en,to:"/teacher/course?briefing="+material.id},
  {label:zh?"單字練習":ja?"単語練習":"Vocabulary",note:zh?"完成幾個單字並閱讀例句":ja?"単語と例文を練習":"Practice words and their examples",to:"/teacher/vocabulary"},
  {label:zh?"弱項／複習":ja?"苦手・復習":"Weak areas / review",note:review.weak.length?(zh?"最近答錯：":ja?"最近の間違い：":"Recent mistakes: ")+review.weak.join(", "):review.due||review.corrections?(zh?("待複習 "+review.due+" 項・已收藏訂正 "+review.corrections+" 項"):ja?("復習 "+review.due+"件・訂正 "+review.corrections+"件"):review.due+" due · "+review.corrections+" saved corrections"):(zh?"尚無錯題紀錄，重讀今天教材":ja?"間違いの記録なし。今日の教材を復習":"No recorded mistakes yet. Revisit today's lesson"),to:reviewHref}
 ];
 return <section className="crew-daily-self-study" aria-labelledby="daily-self-study-heading">
  <div className="crew-daily-study-head"><h2 id="daily-self-study-heading">{zh?"今日英文自學":ja?"今日の英語自主学習":"Today's English self-study"}</h2><span className="meta">{state.day}</span></div>
  <div className="actions" role="group" aria-label={zh?"選擇學習時間":ja?"学習時間":"Choose study duration"}>{DAILY_STUDY_MINUTES.map(goal=><button key={goal} type="button" className={"btn small "+(state.minutes===goal?"primary":"secondary")} aria-pressed={state.minutes===goal} onClick={()=>update(current=>selectDailyMinutes(current,goal))}>{goal} {zh?"分鐘":ja?"分":"min"}</button>)}</div>
  <div className="crew-daily-study-head"><strong role="status">{zh?"已完成":ja?"完了":"Completed"} {progress.done}/{progress.total}</strong><span className="meta">{progress.percent}%</span></div>
  <progress max={progress.total} value={progress.done} aria-label={zh?"今日任務進度":ja?"今日の進捗":"Daily task progress"}/>
  <ol>{DAILY_STUDY_TASKS.map((id,i)=><li key={id}><div><Link to={tasks[i].to}><strong>{tasks[i].label}</strong><small>{minutes[i]} {zh?"分鐘":ja?"分":"min"} · {tasks[i].note}</small></Link></div><label><input type="checkbox" checked={state.completed[state.minutes].includes(id)} onChange={e=>{const checked=e.target.checked;update(current=>checkDailyTask(current,id,checked))}}/><span>{zh?"完成":ja?"完了":"Done"}</span></label></li>)}</ol>
  {progress.done===progress.total&&<p role="status">{zh?"今日計畫已完成！":ja?"今日の学習が完了しました！":"Today's plan is complete!"}</p>}
  {!available&&<p role="status" className="meta">{zh?"無法儲存，重載可能遺失今日進度。":ja?"保存できないため、再読み込みで進捗が失われる場合があります。":"Storage unavailable. Reloading may clear today's progress."}</p>}
  <p className="meta">{zh?"時間僅供參考，完成後自行勾選。":ja?"時間は目安です。終了後に自分でチェックしてください。":"Times are suggestions. Mark tasks yourself."}</p>
 </section>;
}
