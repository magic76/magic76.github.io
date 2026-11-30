import {useManualStudyMarks,ManualStudyFilter,ManualStudyMark,ManualStudyStatus} from "./ManualStudyMarks";
import {useEffect,useState} from "react";
import {Link,useSearchParams} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {Arrow} from "../components/Arrow";
import {MIXED_QUIZ_SETS,filterMixedQuizSets,mixedQuizSet} from "./mixedQuizSets";
import {SelfStudyQuiz} from "./SelfStudyQuiz";
import {validateQuiz} from "./selfStudyQuiz";
import "./learningFlow.css";
import "./mixedQuiz.css";

export function MixedQuizPage(){
 const {i18n}=useTranslation("teacher"),locale=i18n.resolvedLanguage||"en",zh=locale.startsWith("zh"),ja=locale.startsWith("ja");
 const [params,setParams]=useSearchParams(),[level,setLevel]=useState("all"),[theme,setTheme]=useState("all");
 const id=params.get("set"),selected=id?mixedQuizSet(id):undefined;
 const labels={daily:zh?"生活":ja?"日常":"Everyday",time:zh?"時間與計畫":ja?"時間・計画":"Time and plans",work:zh?"職場":ja?"仕事":"Work"};
 const marks=useManualStudyMarks("en-mixed-quiz");
 const available=filterMixedQuizSets(level,theme).filter(item=>marks.visible(item.id));
 useEffect(()=>{window.scrollTo(0,0)},[id]);
 function choose(value:string|null){const next=new URLSearchParams(params);if(value)next.set("set",value);else next.delete("set");setParams(next)}
 return <div className="crew-learning-focus crew-mixed-quiz">
  <Link className="btn secondary small" to="/learn"><Arrow direction="left" className="crew-arrow--plain"/> {zh?"返回學習":ja?"学習に戻る":"Back to learning"}</Link>
  <header className="crew-learning-page-heading"><span className="kicker">{zh?"英文自主學習":ja?"英語自主学習":"English self-study"}</span><h1>{zh?"文法與單字綜合測驗":ja?"文法・単語ミックスクイズ":"Mixed grammar & vocabulary quizzes"}</h1><p>{zh?"每組 5 題文法、5 題單字用法；答題後解析，錯題可單獨重做。":ja?"文法5問と語彙5問。解説と間違えた問題の復習ができます。":"Five grammar and five word-usage questions per set, with explanations and mistake-only retries."}</p></header>
  {selected&&validateQuiz(selected.questions)&&selected.questions.length===10?<article className="crew-learning-quiz crew-topic-material"><button type="button" className="btn secondary small" onClick={()=>choose(null)}>{zh?"返回題組":ja?"セット一覧":"All sets"}</button><h2>{zh?selected.titleZh:selected.titleEn}</h2><p className="meta">{zh?"文法":ja?"文法":"Grammar"} {selected.grammarLevel} · {zh?"單字":ja?"単語":"Words"} {selected.wordLevel}</p><SelfStudyQuiz key={selected.id} questions={selected.questions} locale={locale} teacherTopic={selected.titleEn}/><ManualStudyMark marks={marks} id={selected.id} locale={locale}/></article>:<>
   {id&&<p role="status">{zh?"題組不存在或資料暫不可用。":ja?"セットを読み込めません。":"Set unavailable."}</p>}
   <div className="crew-mixed-filters"><label>{zh?"難度":ja?"レベル":"Level"}<select value={level} onChange={e=>setLevel(e.target.value)}>{["all","A1","A2","B1","B2"].map(value=><option key={value} value={value}>{value==="all"?(zh?"全部":ja?"すべて":"All"):value}</option>)}</select></label><label>{zh?"主題":ja?"テーマ":"Theme"}<select value={theme} onChange={e=>setTheme(e.target.value)}><option value="all">{zh?"全部":ja?"すべて":"All"}</option>{Object.entries(labels).map(([key,label])=><option value={key} key={key}>{label}</option>)}</select></label></div>
   <ManualStudyFilter marks={marks} locale={locale}/>
   <p className="meta">{available.length} / {MIXED_QUIZ_SETS.length} {zh?"組":ja?"セット":"sets"}</p>
   <div className="crew-mixed-grid">{available.map(set=><Link className="crew-section-card" key={set.id} to={"/teacher/mixed-quiz?set="+set.id}><span className="crew-section-card-copy"><small>{set.level} · {labels[set.theme]} · {zh?"10 題":ja?"10問":"10 questions"}</small><strong>{zh?set.titleZh:set.titleEn}</strong><small>{zh?"文法":ja?"文法":"Grammar"} {set.grammarLevel} · {zh?"單字":ja?"単語":"Words"} {set.wordLevel}</small><ManualStudyStatus marks={marks} id={set.id} locale={locale}/></span><Arrow/></Link>)}</div>
   {!available.length&&<p role="status">{zh?"此難度與主題沒有題組，請調整篩選。":ja?"条件に合うセットがありません。":"No matching sets. Adjust the filters."}</p>}
  </>}
 </div>;
}
