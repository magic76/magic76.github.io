import {useEffect,useRef,useState} from "react";
import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {PRONUNCIATION_DRILLS,PRONUNCIATION_GROUPS,pronunciationDrills,type PronunciationGroup} from "./englishPronunciationPractice";
import {speakLearningText,stopLearningSpeech,type LearningSpeechSpeed} from "./learningSpeech";
import "./learningFlow.css";
import "./englishPronunciationPractice.css";

const names:Record<PronunciationGroup,{zh:string;ja:string;en:string}>={
 ipa:{zh:"音標",ja:"発音記号",en:"IPA sounds"},
 pair:{zh:"最小音對",ja:"最小対",en:"Minimal pairs"},
 stress:{zh:"單字重音",ja:"単語の強勢",en:"Word stress"},
 shadow:{zh:"句子跟讀",ja:"シャドーイング",en:"Shadowing"}
};
export function EnglishPronunciationPracticePage(){
 const {i18n}=useTranslation("teacher"),locale=i18n.resolvedLanguage||"en",zh=locale.startsWith("zh"),ja=locale.startsWith("ja");
 const [group,setGroup]=useState<PronunciationGroup>("ipa"),[speed,setSpeed]=useState<LearningSpeechSpeed>("normal");
 const [done,setDone]=useState<Set<string>>(()=>new Set()),[speechError,setSpeechError]=useState(false);
 const request=useRef(0);
 const drills=pronunciationDrills(group);
 useEffect(()=>()=>{request.current++;stopLearningSpeech()},[]);
 async function play(text:string){
  const id=++request.current;
  setSpeechError(false);
  try{await speakLearningText(text,"en-US",{speed})}catch{if(request.current===id)setSpeechError(true)}
 }
 function stop(){request.current++;stopLearningSpeech()}
 function choose(next:PronunciationGroup){stop();setSpeechError(false);setGroup(next)}
 function toggle(id:string){setDone(previous=>{const next=new Set(previous);if(next.has(id))next.delete(id);else next.add(id);return next})}
 return <main className="crew-learning-focus crew-pronunciation-practice">
  <Link to="/learn" className="btn secondary small">{zh?"← 返回學習":ja?"← 学習に戻る":"← Back to learning"}</Link>
  <header className="crew-learning-page-heading">
   <span className="kicker">{zh?"英文自主學習":ja?"英語の自主学習":"English self-study"} · 24</span>
   <h1>{zh?"發音自主練習":ja?"英語の発音練習":"English pronunciation practice"}</h1>
   <p>{zh?"先看音標與提示，聽示範，再自行跟讀與對照。完全不需要麥克風、登入或 AI；不提供自動發音評分。":ja?"発音記号とヒントを読み、音声を聞いて声に出して練習します。マイク・ログイン・AIは不要で、自動採点はありません。":"Read the IPA and tips, listen, then repeat and compare yourself. No microphone, sign-in or AI required. There is no automatic pronunciation score."}</p>
   <p>{zh?"音標採廣義美式發音；示範使用裝置語音，實際口音及離線能力依裝置而異。若無法播放，仍可閱讀並完成練習。":ja?"発音記号は一般米語の目安です。音声やオフライン対応は端末によって異なります。音声なしでも練習できます。":"IPA uses broad General American pronunciation. Device voices and offline availability vary; all exercises can also be completed without audio."}</p>
  </header>
  <div className="crew-pronunciation-actions" role="group" aria-label={zh?"練習類別":ja?"練習の種類":"Practice category"}>
   {PRONUNCIATION_GROUPS.map(id=><button key={id} type="button" className="btn secondary small" aria-pressed={id===group} onClick={()=>choose(id)}>{zh?names[id].zh:ja?names[id].ja:names[id].en}</button>)}
  </div>
  <section className="crew-pronunciation-progress">
   <label htmlFor="pronunciation-practice-progress">{zh?"本次自行練習進度（非評分）":ja?"今回の練習進捗（採点ではありません）":"This session's self-marked progress (not a score)"} · {done.size}/{PRONUNCIATION_DRILLS.length}</label>
   <progress id="pronunciation-practice-progress" max={PRONUNCIATION_DRILLS.length} value={done.size}/>
   <div className="crew-pronunciation-actions">
    <button type="button" className="btn secondary small" aria-pressed={speed==="normal"} onClick={()=>setSpeed("normal")}>{zh?"正常速度":ja?"通常速度":"Normal speed"}</button>
    <button type="button" className="btn secondary small" aria-pressed={speed==="slow"} onClick={()=>setSpeed("slow")}>{zh?"慢速":ja?"ゆっくり":"Slow speed"}</button>
    <button type="button" className="btn secondary small" onClick={stop}>{zh?"停止":ja?"停止":"Stop"}</button>
    <button type="button" className="btn secondary small" onClick={()=>setDone(new Set())}>{zh?"重置本次進度":ja?"進捗をリセット":"Reset session"}</button>
   </div>
   {speechError&&<p role="status">{zh?"裝置語音無法播放，仍可使用文字提示練習。":ja?"音声を再生できません。文字のヒントで練習できます。":"Device speech unavailable. Continue using the written tips."}</p>}
  </section>
  <section aria-label={zh?names[group].zh:ja?names[group].ja:names[group].en} className="crew-pronunciation-grid">
   {drills.map(drill=><article className="crew-pronunciation-card" key={drill.id}>
    <h2>{drill.focus}</h2>
    <div className="crew-pronunciation-examples">
     {[[drill.firstLabel,drill.firstText],[drill.secondLabel,drill.secondText]].map(([label,text],index)=><div key={index}><strong lang="en">{label}</strong><button type="button" className="btn secondary small" aria-label={(zh?"播放 ":ja?"再生 ":"Play ")+label} onClick={()=>void play(text)}>{zh?"播放":ja?"再生":"Play"}</button></div>)}
    </div>
    <p>{zh?drill.tipZh:drill.tipEn}</p>
    <label className="crew-pronunciation-done"><input type="checkbox" checked={done.has(drill.id)} onChange={()=>toggle(drill.id)}/>{zh?"我已完成對照或跟讀":ja?"比較・音読を完了":"I finished comparing or repeating"}</label>
   </article>)}
  </section>
  <Link to="/teacher/pronunciation" className="inline-link">{zh?"需要 AI 老師朗讀糾音？前往原有課程":ja?"AI講師による発音指導へ":"Optional AI-guided pronunciation lesson"}</Link>
 </main>;
}
