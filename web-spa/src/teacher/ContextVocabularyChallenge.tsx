import {useState} from "react";
import {SelfStudyQuiz} from "./SelfStudyQuiz";
import {contextVocabularyQuestions,type ContextLevel} from "./contextVocabulary";
export function ContextVocabularyChallenge({locale}:{locale:string}){
 const zh=locale.startsWith("zh"),ja=locale.startsWith("ja");
 const [level,setLevel]=useState<ContextLevel>("A1");
 const levels:ContextLevel[]=["A1","A2","B1","B2"];
 return <>

  <div className="practice-tabs">{levels.map(item=><button key={item} type="button" aria-pressed={level===item} onClick={()=>setLevel(item)}>{item}</button>)}</div>
  <section className="crew-learning-quiz">
  <p className="meta">{zh?"讀懂句子，選出最適合的單字。":ja?"文を読んで、最適な単語を選びましょう。":"Read the sentence and choose the best word."}</p>
  <SelfStudyQuiz key={level} questions={contextVocabularyQuestions(level)} locale={locale}/>
  </section>
 </>;
}
