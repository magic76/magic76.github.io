import {useManualStudyMarks,ManualStudyFilter,ManualStudyMark} from "./ManualStudyMarks";
import {useState} from "react";
import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {findIrregularVerbs,irregularVerbQuiz} from "./irregularVerbs";
import {SelfStudyQuiz} from "./SelfStudyQuiz";
import {StudyTeacherFollowUp} from "./StudyTeacherFollowUp";
import {speakLearningText} from "./learningSpeech";
import "./learningFlow.css";
import "./irregularVerbs.css";
export function IrregularVerbsPage(){
 const {i18n}=useTranslation("teacher"),locale=i18n.resolvedLanguage||"en",zh=locale.startsWith("zh");
 const [query,setQuery]=useState(""),[set,setSet]=useState(0),[speechError,setSpeechError]=useState(false);
 const marks=useManualStudyMarks("en-irregular-verbs");
 const matched=findIrregularVerbs(query).filter(item=>marks.visible(item.base)),questions=irregularVerbQuiz(set);
 async function pronounce(text:string){setSpeechError(false);try{await speakLearningText(text,"en")}catch{setSpeechError(true)}}
 return <main className="crew-learning-focus crew-irregular-verbs">
  <Link className="btn secondary small" to="/teacher/course/grammar">{zh?"← 返回文法":"← Back to grammar"}</Link>
  <header className="crew-learning-page-heading"><span className="kicker">A1–B2 · {zh?"英文自學":"English self-study"}</span><h1>{zh?"不規則動詞查詢":"Irregular verbs"}</h1>
  <p>{zh?"搜尋 100 個常用動詞的原形、過去式、過去分詞及中英例句。":"Search 100 common irregular verbs with all three forms and bilingual examples."}</p></header>
  <StudyTeacherFollowUp topic="English irregular verbs: base form, past simple and past participle" locale={locale} compact/>
  <section aria-label={zh?"動詞查詢":"Verb lookup"}>
   <label htmlFor="irregular-verb-search">{zh?"搜尋動詞、變化形或中文意思":"Search a verb, form or Chinese meaning"}</label>
   <input id="irregular-verb-search" type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder={zh?"例如 go、went、written、看見":"e.g. go, went, written"} autoComplete="off"/>
   <ManualStudyFilter marks={marks} locale={locale}/>
   <p role="status" className="meta">{zh?`找到 ${matched.length} 個動詞`:`${matched.length} verbs found`}</p>
   <div className="crew-irregular-grid">{matched.map(v=><article className="crew-irregular-card" key={v.base}>
    <h2 lang="en">{v.base} <button type="button" className="btn secondary small" onClick={()=>void pronounce(v.base)} aria-label={(zh?"播放 ":"Play ")+v.base}>▶</button></h2>
    <p lang="en"><strong>{v.base}</strong> → <strong>{v.past}</strong> → <strong>{v.participle}</strong></p>
    <p>{v.meaningZh}</p><p lang="en">{v.exampleEn}</p><p>{v.exampleZh}</p><ManualStudyMark marks={marks} id={v.base} locale={locale}/>
   </article>)}</div>
   {!matched.length&&<p>{zh?"找不到符合的動詞，請調整篩選或搜尋詞。":"No results. Change the filter or search term."}</p>}
   {speechError&&<p role="status">{zh?"裝置語音無法播放，仍可閱讀和作答。":"Device speech is unavailable; reading and quiz remain accessible."}</p>}
  </section>
  <section className="crew-irregular-practice"><h2>{zh?"動詞變化測驗":"Verb forms quiz"}</h2><label htmlFor="irregular-set">{zh?"選擇 10 題組":"Choose a set of 10 questions"}</label>
   <select id="irregular-set" value={set} onChange={e=>setSet(Number(e.target.value))}>{Array.from({length:10},(_,i)=><option key={i} value={i}>{zh?`第 ${i+1} 組`:`Set ${i+1}`} ({i*10+1}–{i*10+10})</option>)}</select>
   <SelfStudyQuiz key={set} questions={questions} locale={locale} teacherTopic="English irregular verb forms"/>
  </section>
 </main>;
}
