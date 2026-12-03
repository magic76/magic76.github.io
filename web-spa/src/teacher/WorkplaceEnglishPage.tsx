import {useEffect,useRef,useState} from "react";
import {Link,useSearchParams} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {searchWorkplaceWords} from "./workplaceWords";
import {WORKPLACE_PRACTICE_SETS} from "./workplacePractice";
import {SelfStudyQuiz} from "./SelfStudyQuiz";
import {StudyTeacherFollowUp} from "./StudyTeacherFollowUp";
import {speakLearningText,stopLearningSpeech} from "./learningSpeech";
import {getDeviceCapabilities} from "../lib/deviceCapabilities";
import "./learningFlow.css";
import "./workplaceEnglish.css";
export function WorkplaceEnglishPage(){
 const {i18n}=useTranslation("teacher"),locale=i18n.resolvedLanguage||"en",zh=locale.startsWith("zh"),ja=locale.startsWith("ja");
 const [params]=useSearchParams();
 const view=params.get("view");
 const mode=view==="reading"||view==="listening"?view:null;
 const sets=mode?WORKPLACE_PRACTICE_SETS.filter(item=>item.mode===mode):WORKPLACE_PRACTICE_SETS;
 const [query,setQuery]=useState(""),[setSlug,setSetSlug]=useState(sets[0].slug),[showText,setShowText]=useState(false),[speechError,setSpeechError]=useState(false);
 const active=sets.find(item=>item.slug===setSlug)||sets[0],matched=mode?[]:searchWorkplaceWords(query);
 const [slow,setSlow]=useState(false),[playing,setPlaying]=useState(false),[canStop,setCanStop]=useState(false);
 const run=useRef(0),owned=useRef(false);
 useEffect(()=>()=>{run.current++;if(owned.current)stopLearningSpeech();owned.current=false},[]);
 async function play(){
  const token=++run.current;setPlaying(true);setSpeechError(false);
  owned.current=getDeviceCapabilities().tts==="browser";setCanStop(owned.current);
  try{await speakLearningText(active.passage,"en",{speed:slow?"slow":"normal"})}
  catch{if(run.current===token){setSpeechError(true);setShowText(true)}}
  finally{if(run.current===token){setPlaying(false);owned.current=false}}
 }
 function stop(){run.current++;if(owned.current)stopLearningSpeech();owned.current=false;setPlaying(false)}
 return <main className="crew-learning-focus crew-workplace-english">
  <Link className="btn secondary small" to={view==="vocabulary"?"/teacher/vocabulary":view==="reading"?"/teacher/reading-library":view==="listening"?"/teacher/phrasebook?view=listening":"/teacher/scenarios"}>{zh?"← 返回教材":"← Back to materials"}</Link>
  <header className="crew-learning-page-heading"><span className="kicker">{zh?"職場英文":"Workplace English"}</span><h1>{zh?"職場英文":"Workplace English practice"}</h1>
   <p><strong>{zh?"原創非官方練習，非多益官方教材、非真題，不推估官方考試分數。":"Original, unofficial TOEIC-oriented practice. Not official materials, not past exam questions and not a score prediction."}</strong></p>
   <p>{zh?"100 個職場詞彙與 10 組閱讀／聽力情境。":"100 work-related words and 10 reading/listening practice sets."}</p>
  </header>
  {!mode&&<section><h2>{zh?"職場詞彙查詢":"Workplace vocabulary"}</h2><label htmlFor="workplace-word-search">{zh?"輸入英文或中文搜尋":"Search in English or Chinese"}</label>
   <input id="workplace-word-search" type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder={zh?"例如 invoice、報銷":"e.g. invoice, budget"}/>
   <p className="meta" role="status">{zh?`共 ${matched.length} 個符合詞彙`:`${matched.length} matching words`}</p>
   <div className="crew-workplace-word-grid">{matched.map(w=><article className="crew-workplace-word-card" key={w.term}>
    <h3 lang="en">{w.term}</h3><p>{w.meaningZh}</p><p lang="en">{w.exampleEn}</p><p>{w.exampleZh}</p>
   </article>)}</div>
   {!matched.length&&<p>{zh?"沒有符合結果，請換個關鍵字。":"No matching terms. Try another keyword."}</p>}
  </section>}
  {view!=="vocabulary"&&<section className="crew-workplace-practice"><h2>{zh?"原創情境練習":"Original practice sets"}</h2>
   <label htmlFor="workplace-practice-set">{zh?"選擇題組":"Choose a practice set"}</label>
   <select id="workplace-practice-set" value={active.slug} onChange={e=>{stop();setSetSlug(e.target.value);setShowText(false);setSpeechError(false)}}>
    {sets.map(item=><option key={item.slug} value={item.slug}>{item.level} · {zh?item.titleZh:item.titleEn} · {item.mode==="listening"?(zh?"聽力":"Listening"):(zh?"閱讀":"Reading")}</option>)}
   </select>
   <p>{active.mode==="listening"?(zh?"可選擇播放，或直接開啟逐字稿作答。":"Play device speech or open the transcript to read."):(zh?"閱讀以下原創通知／郵件後作答。":"Read the original memo or email, then answer.")}</p>
   <StudyTeacherFollowUp key={active.slug} topic={active.titleEn} locale={locale} compact/>
   <div className="crew-workplace-controls"><button type="button" className="btn secondary small" disabled={playing} onClick={()=>void play()}>{playing?(zh?"播放中":ja?"再生中":"Playing…"):(zh?"播放／重播":ja?"再生・再再生":"Play / replay")}</button>
    {canStop&&<button type="button" className="btn secondary small" disabled={!playing} onClick={stop}>{zh?"停止":ja?"停止":"Stop"}</button>}
    <label><input type="checkbox" checked={slow} disabled={playing} onChange={e=>setSlow(e.target.checked)}/>{zh?"慢速":ja?"ゆっくり":"Slow"}</label>
    {active.mode==="listening"&&<button type="button" className="btn secondary small" onClick={()=>setShowText(v=>!v)} aria-expanded={showText}>{showText?(zh?"隱藏逐字稿":"Hide transcript"):(zh?"顯示逐字稿":"Show transcript")}</button>}</div>
   {(active.mode==="reading"||showText)&&<div className="crew-workplace-passage"><p lang="en">{active.passage}</p><p>{active.translationZh}</p></div>}
   {speechError&&<p role="status">{zh?"無法播放裝置語音，已顯示逐字稿，仍可完成所有題目。":"Device speech unavailable. Transcript is shown; the quiz is still fully usable."}</p>}
   <SelfStudyQuiz key={active.slug} questions={active.questions} locale={locale} teacherTopic={active.titleEn}/>
  </section>}
 </main>;
}
