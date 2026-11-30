import {useEffect} from "react";
import {Arrow} from "../components/Arrow";
import {Link} from "react-router-dom";
import {FREE_GRAMMAR_TOPICS,topicCourseMaterial} from "./topicCourseMaterials";
import {topicCourseQuiz} from "./topicCourseQuizzes";
import {SelfStudyQuiz} from "./SelfStudyQuiz";
export function FreeGrammarPanel({locale,selectedId}:{locale:string;selectedId?:string}){
 const zh=locale.startsWith("zh"),ja=locale.startsWith("ja");
 const topic=FREE_GRAMMAR_TOPICS.find(t=>t.id===selectedId);
 useEffect(()=>{if(selectedId)window.scrollTo({top:0,left:0,behavior:"instant"})},[selectedId]);
 if(selectedId){
  if(!topic)return <section className="crew-topic-material"><p>{zh?"找不到教材":ja?"教材が見つかりません":"Material not found"}</p><Link to="/teacher/course/grammar">{zh?"返回文法":ja?"文法へ戻る":"Back to grammar"}</Link></section>;
  const material=topicCourseMaterial(topic.id),questions=topicCourseQuiz(topic.id);
  if(!material)return null;
  return <div className="crew-learning-focus crew-course-focus"><Link to="/teacher/course/grammar">{zh?"返回文法":ja?"文法へ戻る":"Back to grammar"}</Link><article className="crew-topic-material"><span className="kicker">{topic.level}</span><h1>{zh?topic.zh:topic.en}</h1><h2>{zh?"觀念與規則":ja?"ポイントとルール":"Concept & rule"}</h2><p>{zh?material.ruleZh:material.ruleEn}</p><h2>{zh?"常見錯誤":ja?"よくある間違い":"Common mistakes"}</h2><p className="crew-topic-example" lang="en">{material.contrast}</p><h2>{zh?"自己練習":ja?"自分で練習":"Try it yourself"}</h2><p>{zh?material.exerciseZh:material.exerciseEn}</p><details><summary>{zh?"查看參考答案":ja?"解答例を見る":"Show sample answer"}</summary><p lang="en">{material.answer}</p></details><SelfStudyQuiz key={topic.id} questions={questions} locale={locale}/></article></div>;
 }
 const levels=[
  ["A1",zh?"入門":ja?"入門":"Beginner"],
  ["A2",zh?"基礎":ja?"初級":"Elementary"],
  ["B1",zh?"中級":ja?"中級":"Intermediate"],
  ["B2",zh?"中高級":ja?"中上級":"Upper intermediate"],
 ];
 return <section className="crew-course-map crew-grammar-extension">
  <div className="crew-course-map-heading"><div>
   <h2>{zh?"延伸文法練習":ja?"文法の追加練習":"Extra grammar practice"} · {FREE_GRAMMAR_TOPICS.length} {zh?"主題":ja?"テーマ":"topics"}</h2>
   <p>{zh?"依程度自由選擇主題，閱讀觀念、範例與練習題。":ja?"レベルを選び、解説・例文・練習問題で復習できます。":"Choose your level and review rules, examples and practice questions."}</p>
  </div></div>
  {levels.map(([level,label])=>{
   const topics=FREE_GRAMMAR_TOPICS.filter(t=>t.level===level);
   return <details key={level} className="crew-course-unit">
    <summary>
     <span className="crew-course-unit-number">{level}</span>
     <span className="crew-course-unit-title"><strong>{label} · {topics.length} {zh?"主題":ja?"テーマ":"topics"}</strong></span>
     <Arrow direction="down" className="crew-course-unit-chevron crew-arrow--plain"/>
    </summary>
    <div className="crew-course-lessons">
     {topics.map((t,index)=><Link className="crew-course-lesson unlocked" key={t.id} to={"/teacher/course/grammar?study="+encodeURIComponent(t.id)}>
      <span className="crew-course-lesson-index">{index+1}</span>
      <span className="crew-course-lesson-copy"><strong>{zh?t.zh:t.en}</strong><small>{zh?"教材與 5 題練習":ja?"解説と練習5問":"Material & 5 questions"}</small></span>
      <span className="crew-course-lesson-action" aria-hidden="true"><Arrow/></span>
     </Link>)}
    </div>
   </details>;
  })}
 </section>;
}
