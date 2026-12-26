import {trackUsageEvent} from "../analytics/usage";
import {lazy,Suspense,useRef,useState,type ReactNode} from "react";
import {answerQuiz,advanceQuiz,createQuizState,quizResult,validateQuiz,incorrectQuizQuestions,type SelfStudyQuestion} from "./selfStudyQuiz";
import {saveCurrentStudyAnswer} from "./selfStudyHistory";
import {useCorrectAnswerAdvance} from "./useCorrectAnswerAdvance";
import {StudyTeacherFollowUp} from "./StudyTeacherFollowUp";
import type {DuckAction} from "../components/KooloDuckBuddy";

const KooloDuckBuddy=lazy(()=>import("../components/KooloDuckBuddy").then(m=>({default:m.KooloDuckBuddy})));

export function SelfStudyQuiz({questions,locale,answerContext,onHistoryChange,onComplete,onRestart,teacherTopic}:{questions:readonly SelfStudyQuestion[];locale:string;answerContext?:ReactNode;onHistoryChange?:()=>void;onComplete?:(result:ReturnType<typeof quizResult>)=>void;onRestart?:()=>void;teacherTopic?:string}){
 const zh=locale.startsWith("zh"),ja=locale.startsWith("ja");
 const [retryQuestions,setRetryQuestions]=useState<readonly SelfStudyQuestion[]|null>(null);
 const [state,setState]=useState(createQuizState),currentState=useRef(state);
 const [historyFailed,setHistoryFailed]=useState(false);
 const [duckMood,setDuckMood]=useState<{action:DuckAction;nonce:number;note?:string}>({action:"idle",nonce:0});
 const nudgeDuck=(action:DuckAction,note?:string)=>setDuckMood(cur=>({action,nonce:cur.nonce+1,note}));
 const valid=validateQuiz(questions);
 const question=valid?questions[state.index]:undefined,result=quizResult(state,questions);
 const correct=Boolean(question&&state.answers[question.id]===question.correctIndex);
 useCorrectAnswerAdvance(correct,question?.id||"",()=>{if(question)advance(question.id)});
 if(!valid)return null;
 function update(next:typeof state){currentState.current=next;setState(next)}
 function advance(id:string){
  const before=currentState.current,next=advanceQuiz(before,questions,id);
  if(next===before)return;
  update(next);
  if(next.index===questions.length){
   const finalRes=quizResult(next,questions);
   nudgeDuck(finalRes.incorrect.length===0?"celebrate":"aha",finalRes.incorrect.length===0?(zh?"全對！太穩了！":ja?"全問正解！お見事！":"Perfect score!"):(zh?`答對 ${finalRes.correct}/${finalRes.total}，錯題可以點下面重練！`:ja?`${finalRes.correct}/${finalRes.total} 正解！間違えた問題だけ復習できます。`:`Got ${finalRes.correct}/${finalRes.total}! Retry mistakes below.`));
   trackUsageEvent("self_study_completed");onComplete?.(finalRes);
  }else{
   nudgeDuck("point");
  }
 }
 const restart=()=>{update(createQuizState());nudgeDuck("walk",zh?"再挑戰一輪！":ja?"もう一度チャレンジ！":"Let's try again!");onRestart?.()};
 function submit(id:string,index:number){
  const before=currentState.current,next=answerQuiz(before,questions,id,index);
  if(next===before)return;
  if(before.index===0)trackUsageEvent("self_study_started");
  update(next);
  const item=questions[before.index];
  if(item){
   const isRight=index===item.correctIndex;
   nudgeDuck(isRight?"celebrate":"think",isRight?(zh?"漂亮！這題答對了。":ja?"ナイス！正解です。":"Nice! Spot on."):(zh?"沒關係，看一眼解析就記住了！":ja?"大丈夫、解説を見れば覚えます！":"No worries — check the explanation below!"));
   setHistoryFailed(!saveCurrentStudyAnswer(item,index,questions,next));onHistoryChange?.();
  }
 }
 const duckDefaultText=zh?"選一個最自然的答案，我在旁邊陪你練！":ja?"いちばん自然な答えを選んでみて！":"Pick the best answer — I'm cheering you on!";
 if(retryQuestions)return <section><SelfStudyQuiz key={retryQuestions.map(q=>q.id).join("|")} questions={retryQuestions} locale={locale} answerContext={answerContext} onHistoryChange={onHistoryChange} teacherTopic={teacherTopic}/><button type="button" className="btn secondary small" onClick={()=>setRetryQuestions(null)}>{zh?"返回原題組結果":ja?"元の結果へ戻る":"Back to original results"}</button></section>;
 return <section className="crew-self-study-quiz" aria-label={zh?"互動測驗":ja?"理解度クイズ":"Interactive quiz"}>
  <div className="crew-self-study-heading"><h3>{zh?"互動測驗":ja?"理解度クイズ":"Interactive quiz"}</h3>{question&&<span className="meta">{state.index+1} / {questions.length}</span>}</div>
  <Suspense fallback={null}><KooloDuckBuddy action={duckMood.action} actionNonce={duckMood.nonce} message={duckMood.note||duckDefaultText} locale={locale} onPoke={()=>nudgeDuck("aha",duckDefaultText)}/></Suspense>
  {historyFailed&&<p role="status" className="meta">{zh?"此題未能保存紀錄，仍可繼續練習。":ja?"記録を保存できませんでした。練習は続けられます。":"Could not save this answer. You can continue practicing."}</p>}
  {!question?<div className="crew-learning-answer-feedback">
   <strong role="status">{zh?"答對":ja?"正解":"Correct"} {result.correct} / {result.total}</strong>
   {answerContext}
   {teacherTopic&&<StudyTeacherFollowUp topic={teacherTopic} locale={locale} mistake={questions.find(item=>result.incorrect.includes(item.id))}/>}
   {result.incorrect.length>0&&<button type="button" className="btn secondary small" onClick={()=>setRetryQuestions(incorrectQuizQuestions(state,questions))}>{zh?"只重做錯題":ja?"間違えた問題だけ復習":"Retry mistakes"} ({result.incorrect.length})</button>}
   <button type="button" className="btn secondary small" onClick={restart}>{zh?"重新練習":ja?"もう一度練習":"Try again"}</button>
  </div>:<>
   <progress max={questions.length} value={result.answered} aria-label={zh?"答題進度":ja?"回答の進捗":"Quiz progress"}/>
   <p lang="en" className="crew-topic-example">{question.prompt}</p>
   <div className="crew-listening-choices" role="group" aria-label={zh?"選擇答案":ja?"答えを選ぶ":"Choose an answer"}>
    {question.options.map((option,index)=>{
     const picked=state.answers[question.id];
     const revealed=picked!==undefined;
     const correct=revealed&&index===question.correctIndex,wrong=revealed&&index===picked&&!correct;
     return <button type="button" key={option} lang="en" className={"quiz-choice"+(correct?" correct":wrong?" wrong":"")} disabled={revealed}
      onClick={()=>submit(question.id,index)}><span className="crew-self-study-letter" aria-hidden="true">{String.fromCharCode(65+index)}</span><span className="crew-self-study-option">{option}</span><span className="crew-self-study-indicator" aria-hidden="true">{correct?"✓":wrong?"✕":"○"}</span></button>;
    })}
   </div>
   {state.answers[question.id]!==undefined&&<div className="crew-learning-answer-feedback">
    <div role="status">
     <strong>{state.answers[question.id]===question.correctIndex?(zh?"答對了":ja?"正解です":"Correct"):(zh?"正確答案":ja?"正しい答え":"Correct answer")} · <span lang="en">{question.options[question.correctIndex]}</span></strong>
     <p>{zh?question.explanationZh:question.explanationEn}</p>
    </div>
    {answerContext}
    {!correct&&<button type="button" className="btn primary crew-learning-full-cta" onClick={()=>advance(question.id)}>{state.index+1===questions.length?(zh?"查看結果":ja?"結果を見る":"See result"):(zh?"下一題":ja?"次の問題":"Next")}</button>}
   </div>}
  </>}
 </section>;
}
