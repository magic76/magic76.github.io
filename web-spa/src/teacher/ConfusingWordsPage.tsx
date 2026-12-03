import {useManualStudyMarks,ManualStudyFilter,ManualStudyMark,ManualStudyStatus} from "./ManualStudyMarks";
import {useEffect} from "react";
import {Link,useParams} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {Arrow} from "../components/Arrow";
import {CONFUSING_WORDS_TOPICS,confusingWordsTopic} from "./confusingWords";
import {SelfStudyQuiz} from "./SelfStudyQuiz";
import {StudyTeacherFollowUp} from "./StudyTeacherFollowUp";
import {SaveStudyItem} from "./LearningStudyNav";
import {confusingWordsSeo} from "./confusingWordsSeo";
import "./learningFlow.css";
import "./confusingWords.css";

const root="/teacher/confusing-words";
export function ConfusingWordsPage(){
 const {slug}=useParams(),{i18n}=useTranslation("teacher");
 const locale=i18n.resolvedLanguage||"en",zh=locale.startsWith("zh"),ja=locale.startsWith("ja");
 const topic=slug?confusingWordsTopic(slug):undefined;
 const marks=useManualStudyMarks("en-confusing-words");
 const title=topic?topic.words.map(word=>word[0]).join(" / "):zh?"英文易混淆單字":ja?"間違えやすい英単語":"Commonly confused English words";
 useEffect(()=>{window.scrollTo(0,0)},[slug]);
 useEffect(()=>{document.title=confusingWordsSeo(topic,locale).title},[topic,locale]);
 const back=<Link className="btn secondary small" to={slug?root+"/":"/teacher/vocabulary"}><Arrow direction="left" className="crew-arrow--plain"/> {slug?(zh?"全部單字主題":ja?"すべての単語テーマ":"All word topics"):(zh?"返回單字":ja?"単語に戻る":"Back to words")}</Link>;
 return <div className="crew-learning-focus crew-confusing-words">
  <div>{back}</div>
  <header className="crew-learning-page-heading">
   <span className="kicker">{zh?"英文自主學習":ja?"英語の自主学習":"English self-study"}</span>
   <h1>{title}</h1>
   <p>{topic?(zh?topic.summaryZh:topic.summaryEn):(zh?"分清相似單字的意思和常見搭配，先看例句，再做 5 題互動測驗。":ja?"似ている単語の意味やよく使う組み合わせを例文で学び、5問のクイズに挑戦しましょう。":"Compare similar words and common collocations, study examples, then try five quiz questions.")}</p>
  </header>
  {slug&&!topic?<section className="crew-learning-quiz" role="status"><h2>{zh?"找不到這個主題":ja?"テーマが見つかりません":"Topic not found"}</h2><Link to={root+"/"}>{zh?"瀏覽全部主題":ja?"すべてのテーマを見る":"Browse all topics"}</Link></section>:topic?<article key={topic.slug} className="crew-course-briefing-card crew-confusing-detail">
   <span className="kicker">{topic.level} · {zh?"用法比較":ja?"使い分け":"Usage comparison"}</span>
   <StudyTeacherFollowUp topic={title} locale={locale} compact/>
   {topic.words.map(([word,ruleZh,ruleEn,examples])=><section key={word} className="crew-confusing-word">
    <h2 lang="en">{word}</h2><p>{zh?ruleZh:ruleEn}</p><SaveStudyItem text={word} notes={ruleZh} language="en" category="vocab"/>
    <ul className="crew-confusing-examples">{examples.map(([en,translation])=><li key={en}><strong lang="en">{en}</strong>{zh&&<small lang="zh-Hant">{translation}</small>}</li>)}</ul>
   </section>)}
   <section className="crew-topic-material">
    <SelfStudyQuiz key={topic.slug} questions={topic.questions} locale={locale} teacherTopic={title}/>
   </section>
   <ManualStudyMark marks={marks} id={topic.slug} locale={locale}/>
   <nav className="crew-confusing-related" aria-label={zh?"其他單字主題":ja?"その他の単語テーマ":"Other word topics"}>
    <h2>{zh?"繼續學習":ja?"学習を続ける":"Keep learning"}</h2>
    {CONFUSING_WORDS_TOPICS.filter(item=>item.slug!==topic.slug).map(item=><Link key={item.slug} to={root+"/"+item.slug+"/"}>{item.words.map(word=>word[0]).join(" / ")} <Arrow/></Link>)}
   </nav>
  </article>:<section className="crew-confusing-grid" aria-label={zh?"單字主題":ja?"単語テーマ":"Word topics"}>
   <ManualStudyFilter marks={marks} locale={locale}/>
   {CONFUSING_WORDS_TOPICS.filter(item=>marks.visible(item.slug)).map(item=><Link key={item.slug} className="crew-section-card crew-confusing-card" to={root+"/"+item.slug+"/"}>
    <span className="crew-section-card-copy"><small>{item.level} · {zh?"5 題":ja?"5問":"5 questions"}</small><strong lang="en">{item.words.map(word=>word[0]).join(" / ")}</strong><small>{zh?item.summaryZh:item.summaryEn}</small><ManualStudyStatus marks={marks} id={item.slug} locale={locale}/></span><Arrow/>
   </Link>)}
   {!CONFUSING_WORDS_TOPICS.some(item=>marks.visible(item.slug))&&<p role="status" className="meta">{zh?"此篩選沒有教材。":ja?"表示する教材がありません。":"No matching materials."}</p>}
  </section>}
 </div>;
}
