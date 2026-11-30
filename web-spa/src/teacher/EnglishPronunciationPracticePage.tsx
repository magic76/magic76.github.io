import {useManualStudyMarks,ManualStudyFilter,ManualStudyMark} from "./ManualStudyMarks";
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
 const marks=useManualStudyMarks("en-pronunciation");
 const group=PRONUNCIATION_GROUPS.find(id=>id===marks.view)||"ipa";
 const [speed,setSpeed]=useState<LearningSpeechSpeed>("normal"),[speechError,setSpeechError]=useState(false);
 const done=PRONUNCIATION_DRILLS.filter(item=>marks.isMarked(item.id)).length;
 const request=useRef(0);
 const drills=pronunciationDrills(group).filter(item=>marks.visible(item.id));
 useEffect(()=>()=>{request.current++;stopLearningSpeech()},[]);
 async function play(text:string){
  const id=++request.current;
  setSpeechError(false);
  try{await speakLearningText(text,"en-US",{speed})}catch{if(request.current===id)setSpeechError(true)}
 }
 function stop(){request.current++;stopLearningSpeech()}
 function choose(next:PronunciationGroup){stop();setSpeechError(false);marks.setView(next)}
 return <main className="crew-learning-focus crew-pronunciation-practice">
  <header className="crew-learning-page-heading crew-pronunciation-heading">
   <div className="crew-pronunciation-title-row">
    <Link to="/learn" className="crew-pronunciation-back" aria-label={zh?"返回學習":ja?"学習に戻る":"Back to learning"}><span aria-hidden="true">←</span></Link>
    <h1>{zh?"發音自主練習":ja?"英語の発音練習":"English pronunciation practice"}</h1>
   </div>
   <p>{zh?"聽示範、看音標，再跟讀對照。":ja?"音声を聞き、発音記号を見て、声に出して練習しましょう。":"Listen, read the IPA, then repeat."}</p>
  </header>
  <div className="crew-pronunciation-actions crew-pronunciation-tabs" role="group" aria-label={zh?"練習類別":ja?"練習の種類":"Practice category"}>
   {PRONUNCIATION_GROUPS.map(id=><button key={id} type="button" className="btn secondary small" aria-pressed={id===group} onClick={()=>choose(id)}>{zh?names[id].zh:ja?names[id].ja:names[id].en}</button>)}
  </div>
  <section className="crew-pronunciation-progress">
   <div className="crew-pronunciation-progress-line">
    <label htmlFor="pronunciation-practice-progress">{zh?"學習進度":ja?"学習進捗":"Study progress"} <strong>{done}/{PRONUNCIATION_DRILLS.length}</strong></label>
    <progress id="pronunciation-practice-progress" max={PRONUNCIATION_DRILLS.length} value={done}/>
    <button type="button" className="crew-pronunciation-reset" onClick={()=>{if(window.confirm(zh?"清除全部發音完成標記？":ja?"発音の完了マークをすべて消しますか？":"Clear all pronunciation completion marks?"))marks.clear()}} aria-label={zh?"重置本次進度":ja?"進捗をリセット":"Reset session"}>{zh?"重置":ja?"リセット":"Reset"}</button>
   </div>
   <div className="crew-pronunciation-actions crew-pronunciation-playback" role="group" aria-label={zh?"播放控制":ja?"再生コントロール":"Playback controls"}>
    <button type="button" className="btn secondary small" aria-pressed={speed==="normal"} onClick={()=>setSpeed("normal")}>{zh?"正常":ja?"通常":"Normal"}</button>
    <button type="button" className="btn secondary small" aria-pressed={speed==="slow"} onClick={()=>setSpeed("slow")}>{zh?"慢速":ja?"ゆっくり":"Slow"}</button>
    <button type="button" className="btn secondary small" onClick={stop}>{zh?"停止":ja?"停止":"Stop"}</button>
   </div>
   {speechError&&<p role="status">{zh?"裝置語音無法播放，仍可使用文字提示練習。":ja?"音声を再生できません。文字のヒントで練習できます。":"Device speech unavailable. Continue using the written tips."}</p>}
  </section>
  <ManualStudyFilter marks={marks} locale={locale}/>
  <section aria-label={zh?names[group].zh:ja?names[group].ja:names[group].en} className="crew-pronunciation-grid">
   {drills.map(drill=><article className="crew-pronunciation-card" key={drill.id}>
    <h2>{drill.focus}</h2>
    <div className="crew-pronunciation-examples">
     {[[drill.firstLabel,drill.firstText],[drill.secondLabel,drill.secondText]].map(([label,text],index)=><div key={index}><strong lang="en">{label}</strong><button type="button" className="btn secondary small" aria-label={(zh?"播放 ":ja?"再生 ":"Play ")+label} onClick={()=>void play(text)}>{zh?"播放":ja?"再生":"Play"}</button></div>)}
    </div>
    <p>{zh?drill.tipZh:drill.tipEn}</p>
    <ManualStudyMark marks={marks} id={drill.id} locale={locale}/>
   </article>)}
   {!drills.length&&<p role="status" className="meta">{zh?"此分類沒有符合的教材，切換篩選即可查看其他教材。":ja?"表示する教材がありません。絞り込みを変更してください。":"No matching materials. Change the filter to see other items."}</p>}
  </section>
  <Link to="/teacher/pronunciation" className="btn secondary crew-pronunciation-teacher">{zh?"跟老師練發音":ja?"講師と発音練習":"Practice pronunciation with a teacher"}</Link>
  <details className="crew-pronunciation-notes">
   <summary>{zh?"發音與進度說明":ja?"発音と進捗について":"Pronunciation and progress notes"}</summary>
   <p>{zh?"音標採廣義美式發音；示範口音與播放能力依裝置而異。進度由自己勾選，不是自動發音評分。":ja?"発音記号は一般米語の目安です。音声は端末によって異なります。進捗は自己記録で、自動採点ではありません。":"IPA follows broad General American pronunciation. Playback and accent vary by device. Progress is self-marked; there is no automatic pronunciation score."}</p>
  </details>
 </main>;
}
