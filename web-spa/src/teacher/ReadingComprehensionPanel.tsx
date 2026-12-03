import {useManualStudyMarks,ManualStudyFilter,ManualStudyMark,ManualStudyStatus} from "./ManualStudyMarks";
import {useEffect,useRef,useState} from "react";
import {Link,useSearchParams} from "react-router-dom";
import {ENGLISH_READING,englishReading,type ReadingComprehension} from "./englishReading";
import {SelfStudyQuiz} from "./SelfStudyQuiz";
import {StudyTeacherFollowUp} from "./StudyTeacherFollowUp";
import {SaveStudyItem} from "./LearningStudyNav";
import {speakLearningText,stopLearningSpeech} from "./learningSpeech";
import {getDeviceCapabilities} from "../lib/deviceCapabilities";
import "./readingComprehension.css";

function ReadingExercise({passage,locale}:{passage:ReadingComprehension;locale:string}){
 const zh=locale.startsWith("zh"),ja=locale.startsWith("ja");
 const [playing,setPlaying]=useState(false),[failed,setFailed]=useState(false),[slow,setSlow]=useState(false),[canStop,setCanStop]=useState(false);
 const run=useRef(0),owned=useRef(false);
 useEffect(()=>()=>{run.current++;if(owned.current)stopLearningSpeech()},[]);
 async function listen(){
  const token=++run.current;setPlaying(true);setFailed(false);
  owned.current=getDeviceCapabilities().tts==="browser";setCanStop(owned.current);
  try{await speakLearningText(passage.text,"en",{speed:slow?"slow":"normal"})}
  catch{if(run.current===token)setFailed(true)}
  finally{if(run.current===token){setPlaying(false);owned.current=false}}
 }
 function stop(){run.current++;if(owned.current)stopLearningSpeech();owned.current=false;setPlaying(false)}
 return <article className="crew-reading-exercise crew-topic-material">
  <span className="kicker">{passage.level} · {passage.source}</span>
  <h3>{zh?passage.titleZh:passage.title}</h3>{zh&&<p lang="en" className="meta">{passage.title}</p>}
  <StudyTeacherFollowUp topic={passage.title} locale={locale} compact/>
  <div className="crew-reading-controls">
   <button type="button" className="btn secondary small" disabled={playing} onClick={()=>void listen()}>{playing?(zh?"播放中":ja?"再生中":"Playing…"):(zh?"播放／重播":ja?"再生・再再生":"Play / replay")}</button>
   {canStop&&<button type="button" className="btn secondary small" disabled={!playing} onClick={stop}>{zh?"停止":ja?"停止":"Stop"}</button>}
   <label><input type="checkbox" checked={slow} disabled={playing} onChange={e=>setSlow(e.target.checked)}/>{zh?"慢速":ja?"ゆっくり":"Slow"}</label>
  </div>
  {failed&&<p role="status" className="meta">{zh?"語音無法播放，仍可閱讀與答題。":ja?"音声を再生できません。読解は続けられます。":"Speech unavailable. Continue reading and answering."}</p>}
  <p className="crew-reading-passage" lang="en">{passage.text}</p>
  {zh&&<details><summary>難詞與片語</summary><dl>{passage.vocabulary.map(([word,meaning])=><div key={word}><dt lang="en">{word}</dt><dd>{meaning} <SaveStudyItem text={word} translation={meaning} language="en" category="vocab"/></dd></div>)}</dl></details>}
  <p className="meta">{zh?"五題包含主旨、細節與推論，作答後查看答案依據。":ja?"主旨・詳細・推論の5問。回答後に解説を確認できます。":"Five questions on main idea, details and inference, with evidence after each answer."}</p>
  <SelfStudyQuiz key={passage.id} questions={passage.questions} locale={locale} teacherTopic={passage.title}/>
 </article>;
}
export function ReadingComprehensionPanel({locale}:{locale:string}){
 const zh=locale.startsWith("zh"),ja=locale.startsWith("ja"),[params,setParams]=useSearchParams();
 const id=params.get("study"),passage=id?englishReading(id):undefined;
 const marks=useManualStudyMarks("en-reading");
 useEffect(()=>{if(id)window.scrollTo(0,0)},[id]);
 return <section className="crew-learning-focus crew-reading-comprehension" aria-labelledby="reading-comprehension-heading">
  <h2 id="reading-comprehension-heading">{zh?"英文閱讀理解":ja?"英語読解・自主学習":"English reading comprehension"}</h2>
  {!passage&&<Link className="btn secondary small" to="/teacher/workplace-english?view=reading">{zh?"職場閱讀 · 5 組":ja?"職場の読解・5セット":"Workplace reading · 5 sets"}</Link>}
  {id&&!passage&&<p role="status">{zh?"找不到這篇教材，請選擇其他文章。":ja?"教材が見つかりません。別の文章を選んでください。":"Passage not found. Choose another."}</p>}
  {passage?<><button type="button" className="btn secondary small" onClick={()=>{const next=new URLSearchParams(params);next.delete("study");setParams(next)}}>{zh?"返回全部閱讀":ja?"教材一覧へ":"All passages"}</button><ManualStudyMark marks={marks} id={passage.id} locale={locale}/><ReadingExercise key={passage.id} passage={passage} locale={locale}/></>:<><ManualStudyFilter marks={marks} locale={locale}/><div className="crew-reading-grid">{ENGLISH_READING.filter(item=>marks.visible(item.id)).map(item=><Link className="crew-section-card" key={item.id} to={"/teacher/reading-library?study="+item.id}><span className="crew-section-card-copy"><small>{item.level} · {zh?"5 題":ja?"5問":"5 questions"}</small><strong>{zh?item.titleZh:item.title}</strong>{zh&&<small lang="en">{item.title}</small>}<ManualStudyStatus marks={marks} id={item.id} locale={locale}/></span></Link>)}{!ENGLISH_READING.some(item=>marks.visible(item.id))&&<p role="status" className="meta">{zh?"此篩選沒有教材。":ja?"表示する教材がありません。":"No matching materials."}</p>}</div></>}
 </section>;
}
