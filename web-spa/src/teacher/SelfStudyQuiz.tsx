import {useState,type ReactNode} from "react";
import {answerQuiz,advanceQuiz,createQuizState,quizResult,validateQuiz,incorrectQuizQuestions,type SelfStudyQuestion} from "./selfStudyQuiz";

export function SelfStudyQuiz({questions,locale,answerContext}:{questions:readonly SelfStudyQuestion[];locale:string;answerContext?:ReactNode}){
 const zh=locale.startsWith("zh"),ja=locale.startsWith("ja");
 const [retryQuestions,setRetryQuestions]=useState<readonly SelfStudyQuestion[]|null>(null);
 const [state,setState]=useState(createQuizState);
 if(!validateQuiz(questions))return null;
 const question=questions[state.index],result=quizResult(state,questions);
 const restart=()=>setState(createQuizState());
 if(retryQuestions)return <section><SelfStudyQuiz key={retryQuestions.map(q=>q.id).join("|")} questions={retryQuestions} locale={locale} answerContext={answerContext}/><button type="button" className="btn secondary small" onClick={()=>setRetryQuestions(null)}>{zh?"返回原題組結果":ja?"元の結果へ戻る":"Back to original results"}</button></section>;
 return <section aria-label={zh?"互動測驗":ja?"理解度クイズ":"Interactive quiz"}>
  <h3>{zh?"互動測驗":ja?"理解度クイズ":"Interactive quiz"}</h3>
  {!question?<div className="crew-learning-answer-feedback">
   <strong role="status">{zh?"答對":ja?"正解":"Correct"} {result.correct} / {result.total}</strong>
   {answerContext}
   <p>{zh?"本次自學結果，不計入 AI 課程評分。":ja?"自主学習の結果です。AIコースの評価には反映されません。":"Self-study result only; not an AI course grade."}</p>
   {result.incorrect.length>0&&<button type="button" className="btn secondary small" onClick={()=>setRetryQuestions(incorrectQuizQuestions(state,questions))}>{zh?"只重做錯題":ja?"間違えた問題だけ復習":"Retry mistakes"} ({result.incorrect.length})</button>}
   <button type="button" className="btn secondary small" onClick={restart}>{zh?"重新練習":ja?"もう一度練習":"Try again"}</button>
  </div>:<>
   <p className="meta">{state.index+1} / {questions.length}</p>
   <progress max={questions.length} value={result.answered} aria-label={zh?"答題進度":ja?"回答の進捗":"Quiz progress"}/>
   <p lang="en" className="crew-topic-example">{question.prompt}</p>
   <div className="crew-listening-choices" role="group" aria-label={zh?"選擇答案":ja?"答えを選ぶ":"Choose an answer"}>
    {question.options.map((option,index)=>{
     const picked=state.answers[question.id];
     const revealed=picked!==undefined;
     const correct=revealed&&index===question.correctIndex,wrong=revealed&&index===picked&&!correct;
     return <button type="button" key={option} lang="en" className={"quiz-choice"+(correct?" correct":wrong?" wrong":"")} disabled={revealed}
      onClick={()=>setState(current=>answerQuiz(current,questions,question.id,index))}>{option}{correct?" ✓":wrong?" ✕":""}</button>;
    })}
   </div>
   {state.answers[question.id]!==undefined&&<div className="crew-learning-answer-feedback">
    <div role="status">
     <strong>{state.answers[question.id]===question.correctIndex?(zh?"答對了":ja?"正解です":"Correct"):(zh?"正確答案":ja?"正しい答え":"Correct answer")} · <span lang="en">{question.options[question.correctIndex]}</span></strong>
     <p>{zh?question.explanationZh:question.explanationEn}</p>
    </div>
    {answerContext}
    <button type="button" className="btn secondary small" onClick={()=>setState(current=>advanceQuiz(current,questions,question.id))}>{state.index+1===questions.length?(zh?"查看結果":ja?"結果を見る":"See result"):(zh?"下一題":ja?"次の問題":"Next")}</button>
   </div>}
  </>}
 </section>;
}
