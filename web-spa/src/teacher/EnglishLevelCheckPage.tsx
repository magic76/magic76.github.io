import {useEffect,useState} from "react";
import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {SelfStudyQuiz} from "./SelfStudyQuiz";
import {ENGLISH_LEVEL_QUESTIONS,estimateEnglishLevel,type EnglishLevelReport} from "./englishLevelCheck";
import {readEnglishLevelResult,saveEnglishLevelResult} from "./englishLevelResultStore";
import "./learningFlow.css";
import "./englishLevelCheck.css";
const advice={
 A1:{zh:"先練常用單字、簡單現在式與短篇閱讀。",en:"Start with everyday vocabulary, present simple and short readings."},
 A2:{zh:"加強完成式、常見情境片語與段落細節理解。",en:"Build present-perfect grammar, useful expressions and paragraph details."},
 B1:{zh:"多練複合句、文章推論與職場情境理解。",en:"Practise complex sentences, inference and workplace contexts."},
 B2:{zh:"挑戰進階句型、論點辨識和精準詞彙運用。",en:"Challenge advanced structures, argument analysis and precise vocabulary."}
};
export function EnglishLevelCheckPage(){
 const {i18n}=useTranslation("teacher"),locale=i18n.resolvedLanguage||"en",zh=locale.startsWith("zh");
 const [report,setReport]=useState<EnglishLevelReport|null>(null);
 useEffect(()=>{setReport(readEnglishLevelResult())},[]);
 const weak={vocabulary:zh?"詞彙":"Vocabulary",grammar:zh?"文法":"Grammar",reading:zh?"閱讀":"Reading"};
 return <main className="crew-learning-focus crew-level-check">
  <Link className="btn secondary small" to="/learn">{zh?"← 返回學習":"← Back to learning"}</Link>
  <header className="crew-learning-page-heading"><span className="kicker">{zh?"程度檢測":"Level self-check"}</span>
   <h1>{zh?"英文自我程度檢測":"English self-level check"}</h1>
   <p>{zh?"共 30 題：詞彙 10、文法 10、閱讀 10。":"30 questions: 10 vocabulary, 10 grammar and 10 reading."}</p>
   <p><strong>{zh?"提醒：這不是正式 CEFR 認證或標準化分級測驗；結果僅供安排學習順序。":"This is not an official CEFR certification or standardized placement test. Results are rough self-study guidance only."}</strong></p>
  </header>
  <SelfStudyQuiz questions={ENGLISH_LEVEL_QUESTIONS} locale={locale} onComplete={value=>{const saved=estimateEnglishLevel(value);saveEnglishLevelResult(saved);setReport(saved)}} onRestart={()=>{saveEnglishLevelResult(null);setReport(null)}} answerContext={report&&<section className="crew-level-advice" role="status">
   <h2>{zh?"自學建議：":"Suggested study starting point: "}{report.band}</h2>
   <p>{zh?`答對 ${report.correct} / 30 題`:`${report.correct} of 30 correct`}</p>
   <p>{zh?"詞彙":"Vocabulary"} {report.domainCorrect.vocabulary}/10 · {zh?"文法":"Grammar"} {report.domainCorrect.grammar}/10 · {zh?"閱讀":"Reading"} {report.domainCorrect.reading}/10</p>
   <p>{zh?"優先補強：":"First priority: "}{weak[report.weakest]}</p>
   <p>{zh?advice[report.band].zh:advice[report.band].en}</p>
   <p>{zh?"這個分級不等於正式 CEFR 能力證明。":"This estimated band is not proof of CEFR proficiency."}</p>
   <Link to="/teacher/course/grammar">{zh?"查看文法教材":"Browse grammar materials"}</Link>{" · "}<Link to="/teacher/reading-library">{zh?"閱讀理解":"Reading comprehension"}</Link>{" · "}<Link to="/teacher/vocabulary">{zh?"單字":"Vocabulary"}</Link>
  </section>}/>
 </main>;
}
