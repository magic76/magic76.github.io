import {SaveStudyItem} from "./LearningStudyNav";
import {useTeacherStore} from "../store/teacherStore";
import {useClientReady} from "../lib/useClientReady";
import {createPortal} from "react-dom";
import {useNavigate} from "react-router-dom";
import {grammarExplainHref} from "./grammarExplanation";
import type {CourseLesson} from "./courseTypes";
import {topicCourseMaterial} from "./topicCourseMaterials";
import {topicCourseQuiz} from "./topicCourseQuizzes";
import {SelfStudyQuiz} from "./SelfStudyQuiz";
import {writingPractice} from "./writingPractice";
import {WritingPracticePanel} from "./WritingPracticePanel";
export function TopicCourseMaterial({lesson,locale}:{lesson:Pick<CourseLesson,"id"|"level"|"titleEn"|"titleZh"|"specialty">;locale:string}){
 const navigate=useNavigate();
 const target=useTeacherStore(s=>s.targetLanguage),ready=useClientReady();
 const material=topicCourseMaterial(lesson.id),zh=locale.startsWith("zh"),ja=locale.startsWith("ja");
 const questions=topicCourseQuiz(lesson.id);
 const writing=writingPractice(lesson.id),grammar=lesson.specialty==="grammar";
 if(!material)return null;
 return <article id="teaching-material" className={"crew-topic-material"+(grammar?" crew-grammar-reader":"")} aria-labelledby="topic-material-heading">
  {!grammar&&<span className="kicker">{lesson.level} · {zh?"自學教材":ja?"自習教材":"Study material"}</span>}
  <h2 id="topic-material-heading">{grammar?(zh?"文法重點":ja?"文法のポイント":"Grammar essentials"):(zh?"教學文件":ja?"解説教材":"Teaching material")}</h2>
  <section><h3>{zh?"觀念與規則":ja?"ポイントとルール":"Concept & rule"}</h3>{grammar?<ul className="crew-grammar-rules">{(zh?material.ruleZh:material.ruleEn).split(zh?/[；。]/:/;\s*/).map(rule=>rule.trim()).filter(Boolean).map((rule,index)=><li key={index}>{rule}</li>)}</ul>:<p>{zh?material.ruleZh:material.ruleEn}</p>}</section>
  <section><h3>{zh?"常見問題與改寫":ja?"よくある間違いと書き換え":"Common mistakes & revision"}</h3>{grammar?<div className="crew-grammar-contrasts">{material.contrast.split(" / ").map((pair,index)=>{const [wrong,correct]=pair.split(" → ");return correct?<div key={index} className="crew-grammar-pair"><p lang="en"><span className="crew-grammar-wrong" aria-label={zh?"錯誤":ja?"誤り":"Incorrect"}>✕</span> {wrong}</p><p lang="en"><span className="crew-grammar-correct" aria-label={zh?"正確":ja?"正解":"Correct"}>✓</span> {correct}</p></div>:<p key={index} className="crew-topic-example" lang="en">{pair}</p>})}</div>:<p className="crew-topic-example" lang="en">{material.contrast}</p>}</section>
  <section><h3>{zh?"自己練習":ja?"自分で練習":"Try it yourself"}</h3><p>{zh?material.exerciseZh:material.exerciseEn}</p>
   {writing&&<WritingPracticePanel key={lesson.id} practice={writing} locale={locale}/>}
   <details><summary>{zh?"查看參考答案":ja?"解答例を見る":"Show sample answer"}</summary><p className="crew-topic-example" lang="en">{material.answer}</p>{ready&&target==="英文"&&<SaveStudyItem key={lesson.id} text={material.answer} notes={zh?lesson.titleZh:lesson.titleEn} language="en" category="phrase" label={zh?"收藏參考答案":ja?"解答例を保存":"Save sample answer"}/>}</details>
  </section>
  {questions.length>0&&<SelfStudyQuiz key={lesson.id} questions={questions} locale={locale} teacherTopic={lesson.titleEn}/>}
  {writing&&<SelfStudyQuiz key={lesson.id+"-writing"} questions={writing.questions} locale={locale} teacherTopic={lesson.titleEn}/> }
  {grammar&&ready&&target==="英文"&&createPortal(<div className="crew-grammar-teacher-dock"><button type="button" className="btn primary" onClick={()=>navigate(grammarExplainHref(lesson.id,window.scrollY))}>{zh?"問 AI 老師":ja?"AI 講師に質問":"Ask AI teacher"}</button></div>,document.body)}
  <p className="meta">{zh?"參考答案並非唯一正解。":ja?"解答例は唯一の正解ではありません。":"Sample answers are not the only valid answers."}</p>
 </article>;
}
