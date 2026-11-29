import {useEffect} from "react";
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
 return <section className="crew-course-map"><h2>{zh?"免費文法延伸 · 16 主題":ja?"無料文法・追加16テーマ":"Free grammar extension · 16 topics"}</h2><p className="meta">{zh?"與下方原有 24 堂教材合計 40 主題，免登入、免 AI。":ja?"既存24テーマと合わせて40テーマ。ログイン・AI不要。":"40 self-study topics with the 24 existing lessons below. No login or AI required."}</p>{["A1","A2","B1","B2"].map(level=><details key={level} className="crew-course-unit"><summary>{level} · 4 {zh?"主題":"topics"}</summary><div className="crew-course-lessons">{FREE_GRAMMAR_TOPICS.filter(t=>t.level===level).map(t=><Link className="crew-course-lesson unlocked" key={t.id} to={"/teacher/course/grammar?study="+encodeURIComponent(t.id)}><strong>{zh?t.zh:t.en}</strong><small>{zh?"5 題自學測驗":"5 questions"}</small></Link>)}</div></details>)}</section>;
}
