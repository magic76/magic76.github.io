import {StudyRegionHelp} from "./StudyRegionHelp";
import {SaveStudyItem} from "./LearningStudyNav";
import {useTeacherStore} from "../store/teacherStore";
import {useClientReady} from "../lib/useClientReady";
import {useNavigate} from "react-router-dom";
import {grammarExplainHref} from "./grammarExplanation";
import {grammarReaderNote} from "./grammarReaderNotes";
import type {CourseLesson} from "./courseTypes";
import {topicCourseMaterial} from "./topicCourseMaterials";
import {topicCourseQuiz} from "./topicCourseQuizzes";
import {GrammarOrderChallenge} from "./GrammarOrderChallenge";
import {SelfStudyQuiz} from "./SelfStudyQuiz";
import {StudyTeacherFollowUp} from "./StudyTeacherFollowUp";
import {writingPractice} from "./writingPractice";
import {WritingPracticePanel} from "./WritingPracticePanel";
export function TopicCourseMaterial({lesson,locale}:{lesson:Pick<CourseLesson,"id"|"level"|"titleEn"|"titleZh"|"specialty">;locale:string}){
 const navigate=useNavigate();
 const target=useTeacherStore(s=>s.targetLanguage),ready=useClientReady();
 const material=topicCourseMaterial(lesson.id),zh=locale.startsWith("zh"),ja=locale.startsWith("ja");
 const questions=topicCourseQuiz(lesson.id);
 const writing=writingPractice(lesson.id),grammar=lesson.specialty==="grammar";
 const note=grammar?grammarReaderNote(lesson.id):null;
 const revision=["grammar_b2_hedging","grammar_b2_reduced-relative","grammar_a2_adverbs"].includes(lesson.id);
 if(!material)return null;
 return <article id="teaching-material" className={"crew-topic-material"+(grammar?" crew-grammar-reader":"")} aria-labelledby="topic-material-heading">
  <StudyRegionHelp/>
  {!grammar&&<span className="kicker">{lesson.level} · {zh?"自學教材":ja?"自習教材":"Study material"}</span>}
  {!grammar&&<StudyTeacherFollowUp topic={lesson.titleEn} locale={locale} compact/>}
  <h2 id="topic-material-heading">{grammar?(zh?"文法重點":ja?"文法のポイント":"Grammar essentials"):(zh?"教學文件":ja?"解説教材":"Teaching material")}</h2>
  {grammar&&<GrammarOrderChallenge lessonId={lesson.id} locale={locale}/>}
  <section><h3>{zh?"觀念與規則":ja?"ポイントとルール":"Concept & rule"}</h3>{grammar?<ul className="crew-grammar-rules">{(zh?material.ruleZh:material.ruleEn).split(zh?/[；。]/:/;\s*/).map(rule=>rule.trim()).filter(Boolean).map((rule,index)=><li key={index}>{rule}</li>)}</ul>:<p>{zh?material.ruleZh:material.ruleEn}</p>}</section>
  {note&&<section className="crew-grammar-reference"><h3>{zh?"核心句型":ja?"基本文型":"Key pattern"}</h3><p className="crew-grammar-pattern" lang="en">{note[0]}</p><h3>{zh?"實用例句":ja?"例文":"Example"}</h3><p className="crew-grammar-example" lang="en">{note[1]}</p>{zh&&<p className="crew-grammar-translation" lang="zh-Hant">{note[2]}</p>}</section>}
  <section><h3>{grammar?(revision?(zh?"句型比較":ja?"表現の比較":"Compare forms"):(zh?"常見錯誤":ja?"よくある間違い":"Common mistakes")):(zh?"常見問題與改寫":ja?"よくある間違いと書き換え":"Common mistakes & revision")}</h3>{grammar?<div className="crew-grammar-contrasts">{material.contrast.split(" / ").map((pair,index)=>{const [wrong,correct]=pair.split(" → ");return correct?<div key={index} className="crew-grammar-pair"><p lang="en"><span className={revision?"crew-grammar-before":"crew-grammar-wrong"} aria-label={revision?(zh?"改寫前":ja?"書き換え前":"Before"):(zh?"錯誤":ja?"誤り":"Incorrect")}>{revision?"1.":"✕"}</span> {wrong}</p><p lang="en"><span className={revision?"crew-grammar-after":"crew-grammar-correct"} aria-label={revision?(zh?"改寫後":ja?"書き換え後":"After"):(zh?"正確":ja?"正解":"Correct")}>{revision?"2.":"✓"}</span> {correct}</p></div>:<p key={index} className="crew-topic-example" lang="en">{pair}</p>})}</div>:<p className="crew-topic-example" lang="en">{material.contrast}</p>}</section>
  <section><h3>{zh?"自己練習":ja?"自分で練習":"Try it yourself"}</h3><p>{zh?material.exerciseZh:material.exerciseEn}</p>
   {writing&&<WritingPracticePanel key={lesson.id} practice={writing} locale={locale}/>}
   <details><summary>{zh?"查看參考答案":ja?"解答例を見る":"Show sample answer"}</summary><p className="crew-topic-example" lang="en">{material.answer}</p>{ready&&target==="英文"&&<SaveStudyItem key={lesson.id} text={material.answer} notes={zh?lesson.titleZh:lesson.titleEn} language="en" category="phrase" label={zh?"收藏參考答案":ja?"解答例を保存":"Save sample answer"}/>}</details>
   <p className="meta crew-sample-answer-note">{zh?"參考答案並非唯一正解。":ja?"解答例は唯一の正解ではありません。":"Sample answers are not the only valid answers."}</p>
  </section>
  {questions.length>0&&<SelfStudyQuiz key={lesson.id} questions={questions} locale={locale} teacherTopic={lesson.titleEn}/>}
  {writing&&<SelfStudyQuiz key={lesson.id+"-writing"} questions={writing.questions} locale={locale} teacherTopic={lesson.titleEn}/> }
  {grammar&&ready&&target==="英文"&&<div className="crew-grammar-teacher-action"><button type="button" className="btn secondary small" onClick={()=>navigate(grammarExplainHref(lesson.id,window.scrollY))}>{zh?"問 AI 老師":ja?"AI 講師に質問":"Ask AI teacher"}</button></div>}
 </article>;
}
