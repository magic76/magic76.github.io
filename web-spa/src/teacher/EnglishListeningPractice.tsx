import {useEffect,useRef,useState} from "react";
import {Link,useSearchParams} from "react-router-dom";
import {ENGLISH_LISTENING_SETS,englishListeningSet,type EnglishListeningSet} from "./englishListening";
import {SelfStudyQuiz} from "./SelfStudyQuiz";
import {StudyTeacherFollowUp} from "./StudyTeacherFollowUp";
import {speakLearningText,stopLearningSpeech} from "./learningSpeech";
import {getDeviceCapabilities} from "../lib/deviceCapabilities";
import "./englishListening.css";

function ListeningExercise({set,locale}:{set:EnglishListeningSet;locale:string}){
 const zh=locale.startsWith("zh"),ja=locale.startsWith("ja");
 const [slow,setSlow]=useState(false),[active,setActive]=useState(false),[failed,setFailed]=useState(false),[reading,setReading]=useState(false),[canStop,setCanStop]=useState(false);
 const token=useRef(0),owned=useRef(false);
 useEffect(()=>()=>{token.current++;if(owned.current)stopLearningSpeech()},[]);
 async function play(){
  const current=++token.current;
  setActive(true);setFailed(false);
  owned.current=getDeviceCapabilities().tts==="browser";setCanStop(owned.current);
  try{await speakLearningText(set.transcript,"en",{speed:slow?"slow":"normal"})}
  catch{if(token.current===current){setFailed(true);setReading(true)}}
  finally{if(token.current===current){setActive(false);owned.current=false}}
 }
 function stop(){token.current++;if(owned.current)stopLearningSpeech();owned.current=false;setActive(false)}
 const transcript=<div className="crew-listening-transcript"><p lang="en">{set.transcript}</p>{zh&&<p>{set.translation}</p>}</div>;
 const evidence=<details><summary>{zh?"查看完整逐字稿":ja?"全文スクリプト":"Full transcript"}</summary>{transcript}</details>;
 return <div className="crew-english-listening-exercise">
  <h3>{zh?set.titleZh:set.titleEn}</h3>
  <StudyTeacherFollowUp key={set.id} topic={set.titleEn} locale={locale} compact/>
  <div className="crew-listening-controls">
   <button type="button" className="btn primary small" disabled={active} onClick={()=>void play()}>{active?(zh?"播放中":ja?"再生中":"Playing…"):(zh?"播放／重播":ja?"再生・再再生":"Play / replay")}</button>
   {canStop&&<button type="button" className="btn secondary small" disabled={!active} onClick={stop}>{zh?"停止":ja?"停止":"Stop"}</button>}
   <label><input type="checkbox" checked={slow} disabled={active} onChange={e=>setSlow(e.target.checked)}/>{zh?"慢速":ja?"ゆっくり":"Slow"}</label>
   <button type="button" className="btn secondary small" aria-expanded={reading} onClick={()=>setReading(v=>!v)}>{reading?(zh?"隱藏逐字稿":ja?"スクリプトを隠す":"Hide transcript"):(zh?"改用閱讀":ja?"読んで学ぶ":"Read instead")}</button>
  </div>
  {failed&&<p role="status" className="meta">{zh?"裝置語音無法播放，已顯示逐字稿，可繼續閱讀作答。":ja?"音声を再生できません。スクリプトで続けてください。":"Speech unavailable. Read the transcript and continue."}</p>}
  {reading&&transcript}
  <SelfStudyQuiz key={set.id} questions={set.questions} locale={locale} answerContext={reading?undefined:evidence} teacherTopic={set.titleEn}/>
  <p className="meta">{zh?"使用裝置語音，不需登入、Key 或錄音；逐字稿也可在答題後查看。":ja?"端末の読み上げを使用します。ログイン、キー、録音は不要です。":"Device speech only. No sign-in, key or recording. The transcript is available after answering."}</p>
 </div>;
}
export function EnglishListeningPractice({locale}:{locale:string}){
 const zh=locale.startsWith("zh"),ja=locale.startsWith("ja"),[params,setParams]=useSearchParams();
 const selected=englishListeningSet(params.get("set")||"")||ENGLISH_LISTENING_SETS[0];
 return <section className="crew-learning-quiz crew-english-listening" aria-labelledby="english-listening-heading">
  <h2 id="english-listening-heading">{zh?"分級聽力理解":ja?"レベル別リスニング":"Graded listening comprehension"}</h2>
  <Link className="btn secondary small" to="/teacher/workplace-english?view=listening">{zh?"職場聽力 · 5 組":ja?"職場のリスニング・5セット":"Workplace listening · 5 sets"}</Link>
  <p>{zh?"先聽語篇，再回答五題；可以不限次重播或切換慢速。":ja?"音声を聞いて5問に答えましょう。何度でも再生できます。":"Listen to the passage, then answer five questions. Replay as often as needed."}</p>
  <label>{zh?"選擇題組":ja?"教材を選ぶ":"Choose a set"}<select value={selected.id} onChange={e=>{const next=new URLSearchParams(params);next.set("set",e.target.value);setParams(next,{replace:true})}}>{ENGLISH_LISTENING_SETS.map(set=><option key={set.id} value={set.id}>{set.level} · {zh?set.titleZh:set.titleEn}</option>)}</select></label>
  <ListeningExercise key={selected.id} set={selected} locale={locale}/>
 </section>;
}
