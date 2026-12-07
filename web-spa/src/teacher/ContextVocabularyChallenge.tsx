import {useState} from "react";
import {SelfStudyQuiz} from "./SelfStudyQuiz";
import {contextVocabularyQuestions,type ContextLevel} from "./contextVocabulary";
export function ContextVocabularyChallenge({locale}:{locale:string}){
 const zh=locale.startsWith("zh"),ja=locale.startsWith("ja");
 const [level,setLevel]=useState<ContextLevel>("A1");
 const levels:ContextLevel[]=["A1","A2","B1","B2"];
 return <section className="crew-learning-quiz">
  <h1>{zh?"情境單字挑戰":ja?"文脈で英単語":"Vocabulary in context"}</h1>
  <p>{zh?"讀懂句子，選出最適合的單字。":ja?"文を読んで、最適な単語を選びましょう。":"Read the sentence and choose the best word."}</p>
  <div className="actions">{levels.map(item=><button key={item} type="button" className={"btn small "+(level===item?"primary":"secondary")} aria-pressed={level===item} onClick={()=>setLevel(item)}>{item}</button>)}</div>
  <SelfStudyQuiz key={level} questions={contextVocabularyQuestions(level)} locale={locale}/>
 </section>;
}
