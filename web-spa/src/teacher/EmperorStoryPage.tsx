import {useEffect,useState} from "react";
import {Link,useNavigate} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {useTeacherStore} from "../store/teacherStore";
import {advanceEmperor,emperorChapters,readEmperorProgress,saveEmperorProgress} from "./emperorStory";
import "./emperorStory.css";

export function EmperorStoryPage(){
 const {i18n}=useTranslation("teacher"),zh=(i18n.resolvedLanguage||i18n.language).startsWith("zh");
 const L=(a:string,b:string)=>zh?a:b;
 const navigate=useNavigate(),target=useTeacherStore(s=>s.targetLanguage),setTarget=useTeacherStore(s=>s.setTargetLanguage);
 const [progress,setProgress]=useState(readEmperorProgress),[storageError,setStorageError]=useState(false);
 const index=progress.choices.length,chapter=emperorChapters[index];
 useEffect(()=>{window.scrollTo(0,0)},[index]);
 const previous=index?emperorChapters[index-1].decisions[progress.choices[index-1]].result:null;
 function save(next:typeof progress){
  if(!saveEmperorProgress(next)){setStorageError(true);return false}
  setStorageError(false);setProgress(next);return true;
 }
 function start(){if(save(progress))navigate("/teacher/live?emperor="+index)}
 function choose(choice:number){const current=readEmperorProgress();if(current.choices.join(",")!==progress.choices.join(",")){setProgress(current);return}save(advanceEmperor(current,choice))}
 return <div className="crew-learning-focus emperor-story">
  <Link className="btn secondary small" to="/adventure">{L("返回冒險","Back to adventures")}</Link>
  <header className="emperor-story-header"><span className="kicker">{L("沉浸式人生 · 英文試玩","Immersive life · English pilot")}</span><h1>{L("穿越後，我成了皇帝","I woke up as the emperor")}</h1><p>{L("大晟王朝 · 虛構故事","The fictional Sheng dynasty")}</p><progress max={emperorChapters.length} value={index} aria-label={L("劇情進度","Story progress")}/><small>{index} / {emperorChapters.length}</small></header>
  <p className="meta">{L("進度僅保存在此瀏覽器，不同步帳號；不儲存對話內容。","Story progress stays in this browser, not your account. Dialogue is not stored by the story.")}</p>
  {storageError&&<p role="alert">{L("無法儲存進度，請確認瀏覽器允許本機儲存後重試。","Cannot save progress. Enable browser storage and try again.")}</p>}
  {previous&&<section className="emperor-story-passage emperor-story-result" aria-live="polite"><h2>{L("聖旨已執行","Your decree takes effect")}</h2><p>{zh?previous.zh:previous.en}</p><small>{L("接下來…","What happens next…")}</small></section>}
  {chapter?<article className="emperor-story-passage">
   <h2>{zh?chapter.title.zh:chapter.title.en}</h2><p>{zh?chapter.intro.zh:chapter.intro.en}</p>
   {progress.ready&&<section className="emperor-story-decisions"><h3>{L("尚未確認聖旨","Decree not confirmed")}</h3><p>{L("如果剛才的對話沒有明確確認命令，選擇聖旨即可揭曉劇情結果。","If the conversation did not confirm a clear decree, choose one to reveal what happens next.")}</p>{chapter.decisions.map((d,i)=><button type="button" key={d.line} className="btn primary" onClick={()=>choose(i)}><span lang="en">{d.line}</span>{zh&&<small>{d.meaning}</small>}</button>)}</section>}
   <section className="emperor-story-npc"><small>{L("關鍵對話","Key conversation")}</small><h3>{zh?chapter.npc.zh:chapter.npc.en}</h3>
    <p>{L("用英文向角色提問、討論並下達聖旨。角色確認後，直接查看劇情結果。","Ask questions, discuss and issue your decree in English. Once the character confirms it, see what happens next.")}</p>
    <details><summary>{L("需要提示？","Need a hint?")}</summary><p lang="en">{chapter.question}</p>{zh&&<p>{chapter.translation}</p>}{chapter.decisions.map(d=><p key={d.line}><span lang="en">{d.line}</span>{zh&&<small> — {d.meaning}</small>}</p>)}</details>
    {target!=="英文"?<button className="btn secondary" type="button" onClick={()=>setTarget("英文")}>{L("切換學習語言為英文","Switch learning language to English")}</button>:<button className={"btn "+(progress.ready?"secondary":"primary")} type="button" onClick={start}>{progress.ready?L("再次與角色對話","Talk again"):L("與角色語音對話","Speak with the character")}</button>}
   </section>
   {!progress.ready&&<p className="meta">{L("用英文與角色討論，明確下旨即可推進故事。","Discuss in English and give a clear decree to advance the story.")}</p>}
  </article>:<section className="emperor-story-passage"><h2>{L("第一季・序章完","Season one · Prologue complete")}</h2><p>{L("你已完成三場宮廷對話，但穿越的真相仍未揭開。","You completed three court conversations, but the mystery of your arrival remains.")}</p><button className="btn secondary" type="button" onClick={()=>{if(window.confirm(L("重新開始將清除本機劇情進度，確定嗎？","Restart and clear this story's progress?")))save({choices:[],ready:false})}}>{L("重新開始","Start over")}</button></section>}
 </div>;
}
