import {lazy,Suspense,useCallback,useEffect,useState} from "react";
import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import type {LiveTurn} from "../lib/runtime";
import {advanceEmperor,emperorChapters,emperorHasExchange,finishEmperorExchange,readEmperorProgress,saveEmperorProgress} from "./emperorStory";
import "./emperorStory.css";

const EmperorVoiceBeat=lazy(()=>import("./EmperorVoiceBeat").then(m=>({default:m.EmperorVoiceBeat})));
export function EmperorStoryPage(){
 const {i18n}=useTranslation("teacher"),zh=(i18n.resolvedLanguage||i18n.language).startsWith("zh");
 const L=(a:string,b:string)=>zh?a:b;
 const [progress,setProgress]=useState(readEmperorProgress),[storageError,setStorageError]=useState(false),[attempt,setAttempt]=useState(0),[retry,setRetry]=useState(false);
 const index=progress.choices.length,chapter=emperorChapters[index];
 useEffect(()=>{window.scrollTo(0,0)},[index]);
 const previous=index?emperorChapters[index-1].decisions[progress.choices[index-1]].result:null;
 function save(next:typeof progress){
  if(!saveEmperorProgress(next)){setStorageError(true);return false}
  setStorageError(false);setProgress(next);return true;
 }
 const finish=useCallback((turn:LiveTurn|null)=>{
  setAttempt(n=>n+1);
  if(!turn||!emperorHasExchange([turn])){setRetry(Boolean(turn));return}
  const saved=finishEmperorExchange(progress,[turn]);
  const current=readEmperorProgress();setProgress(current);setStorageError(!saved&&current.choices.join(",")===progress.choices.join(","));setRetry(false);
 },[progress]);
 function choose(choice:number){const current=readEmperorProgress();if(current.choices.join(",")!==progress.choices.join(",")){setProgress(current);return}save(advanceEmperor(current,choice))}
 return <div className="crew-learning-focus emperor-story">
  <Link className="btn secondary small" to="/adventure">{L("返回冒險","Back to adventures")}</Link>
  <header className="emperor-story-header"><span className="kicker">{L("沉浸式人生 · 英文試玩","Immersive life · English pilot")}</span><h1>{L("穿越後，我成了皇帝","I woke up as the emperor")}</h1><p>{L("大晟王朝 · 虛構故事","The fictional Sheng dynasty")}</p><progress max={emperorChapters.length} value={index} aria-label={L("劇情進度","Story progress")}/><small>{index} / {emperorChapters.length}</small></header>
  <p className="meta">{L("進度僅保存在此瀏覽器，不同步帳號；不儲存對話內容。","Story progress stays in this browser, not your account. Dialogue is not stored by the story.")}</p>
  {storageError&&<p role="alert">{L("無法儲存進度，請確認瀏覽器允許本機儲存後重試。","Cannot save progress. Enable browser storage and try again.")}</p>}
  {previous&&<section className="emperor-story-passage emperor-story-result" aria-live="polite"><h2>{L("聖旨已執行","Your decree takes effect")}</h2><p>{zh?previous.zh:previous.en}</p><small>{L("接下來…","What happens next…")}</small></section>}
  {chapter?<article className="emperor-story-passage">
   <h2>{zh?chapter.title.zh:chapter.title.en}</h2>{(zh?chapter.intro.zh:chapter.intro.en).split("\n\n").map(paragraph=><p key={paragraph}>{paragraph}</p>)}
   {progress.ready&&<section className="emperor-story-decisions"><h3>{L("尚未確認聖旨","Decree not confirmed")}</h3><p>{L("剛才的回答未對應明確聖旨。選擇你的決定即可繼續，不必再說一次。","Your reply did not match a clear decree. Choose your decision to continue without speaking again.")}</p>{chapter.decisions.map((d,i)=><button type="button" key={d.line} className="btn primary" onClick={()=>choose(i)}><span lang="en">{d.line}</span>{zh&&<small>{d.meaning}</small>}</button>)}</section>}
   {!progress.ready&&<section className="emperor-story-npc"><small>{L("關鍵時刻","Key moment")}</small><h3>{zh?chapter.npc.zh:chapter.npc.en}</h3>
    <p className="emperor-question" lang="en">{chapter.question}</p>
    <details><summary>{L("翻譯與回答提示","Translation and answer hints")}</summary>{zh&&<p>{chapter.translation}</p>}{chapter.decisions.map(d=><p key={d.line}><span lang="en">{d.line}</span>{zh&&<small> — {d.meaning}</small>}</p>)}</details>
    {retry&&<p role="status" className="meta">{L("剛才未辨識到英文回答，請再試一次。","No English answer was recognized. Please try again.")}</p>}
    <Suspense fallback={<p role="status">{L("準備互動…","Preparing the interaction…")}</p>}><EmperorVoiceBeat key={index+":"+attempt} progress={progress} zh={zh} onFinish={finish}/></Suspense>
   </section>}
  </article>:<section className="emperor-story-passage"><h2>{L("第一季・序章完","Season one · Prologue complete")}</h2><p>{L("你已完成三場宮廷對話，但穿越的真相仍未揭開。","You completed three court conversations, but the mystery of your arrival remains.")}</p><button className="btn secondary" type="button" onClick={()=>{if(window.confirm(L("重新開始將清除本機劇情進度，確定嗎？","Restart and clear this story's progress?")))save({choices:[],ready:false})}}>{L("重新開始","Start over")}</button></section>}
 </div>;
}
