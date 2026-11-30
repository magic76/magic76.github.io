import {SaveStudyItem} from "./LearningStudyNav";
import {useTeacherStore} from "../store/teacherStore";
import {useClientReady} from "../lib/useClientReady";
import type {CourseLesson} from "./courseTypes";
import {topicCourseMaterial} from "./topicCourseMaterials";
import {topicCourseQuiz} from "./topicCourseQuizzes";
import {SelfStudyQuiz} from "./SelfStudyQuiz";
import {writingPractice} from "./writingPractice";
import {WritingPracticePanel} from "./WritingPracticePanel";
export function TopicCourseMaterial({lesson,locale}:{lesson:CourseLesson;locale:string}){
 const target=useTeacherStore(s=>s.targetLanguage),ready=useClientReady();
 const material=topicCourseMaterial(lesson.id),zh=locale.startsWith("zh"),ja=locale.startsWith("ja");
 const questions=topicCourseQuiz(lesson.id);
 const writing=writingPractice(lesson.id);
 if(!material)return null;
 return <article id="teaching-material" className="crew-topic-material" aria-labelledby="topic-material-heading">
  <span className="kicker">{lesson.level} · {zh?"自學教材":ja?"自習教材":"Study material"}</span>
  <h2 id="topic-material-heading">{zh?"教學文件":ja?"解説教材":"Teaching material"}</h2>
  <section><h3>{zh?"觀念與規則":ja?"ポイントとルール":"Concept & rule"}</h3><p>{zh?material.ruleZh:material.ruleEn}</p></section>
  <section><h3>{zh?"常見問題與改寫":ja?"よくある間違いと書き換え":"Common mistakes & revision"}</h3><p className="crew-topic-example" lang="en">{material.contrast}</p></section>
  <section><h3>{zh?"自己練習":ja?"自分で練習":"Try it yourself"}</h3><p>{zh?material.exerciseZh:material.exerciseEn}</p>
   {writing&&<WritingPracticePanel key={lesson.id} practice={writing} locale={locale}/>}
   <details><summary>{zh?"查看參考答案":ja?"解答例を見る":"Show sample answer"}</summary><p className="crew-topic-example" lang="en">{material.answer}</p>{ready&&target==="英文"&&<SaveStudyItem key={lesson.id} text={material.answer} notes={zh?lesson.titleZh:lesson.titleEn} language="en" category="phrase" label={zh?"收藏參考答案":ja?"解答例を保存":"Save sample answer"}/>}</details>
  </section>
  {questions.length>0&&<SelfStudyQuiz key={lesson.id} questions={questions} locale={locale} teacherTopic={lesson.titleEn}/>}
  {writing&&<SelfStudyQuiz key={lesson.id+"-writing"} questions={writing.questions} locale={locale} teacherTopic={lesson.titleEn}/> }
  <p className="meta">{zh?"參考答案並非唯一正解。閱讀教材不會消耗 AI 額度，也不會自動判定課程完成。":ja?"解答例は唯一の正解ではありません。教材の閲覧ではAI利用枠を消費せず、コース完了にもなりません。":"Sample answers are not the only valid answers. Reading uses no AI quota and does not award course completion."}</p>
 </article>;
}
