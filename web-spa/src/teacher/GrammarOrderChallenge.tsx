import {useRef,useState} from "react";
import {grammarOrderItem,shuffledGrammarChunks} from "./grammarOrder";
import {answerQuiz,createQuizState,type SelfStudyQuestion} from "./selfStudyQuiz";
import {saveCurrentStudyAnswer} from "./selfStudyHistory";
export function GrammarOrderChallenge({lessonId,locale}:{lessonId:string;locale:string}){
 const item=grammarOrderItem(lessonId);
 return item?<OrderExercise key={lessonId} item={item} locale={locale}/>:null;
}
function OrderExercise({item,locale}:{item:NonNullable<ReturnType<typeof grammarOrderItem>>;locale:string}){
 const zh=locale.startsWith("zh"),ja=locale.startsWith("ja");
 const [selected,setSelected]=useState<number[]>([]),[result,setResult]=useState<boolean|null>(null),[saveFailed,setSaveFailed]=useState(false);
 const submitted=useRef(false);
 const sentence=selected.map(index=>item.chunks[index]).join(" ");
 function check(){
  if(submitted.current||selected.length!==item.chunks.length)return;
  submitted.current=true;
  const correct=sentence===item.answer;
  const alternative=correct?shuffledGrammarChunks(item.chunks).map(index=>item.chunks[index]).join(" "):sentence;
  const q:SelfStudyQuestion={id:item.id,prompt:zh?item.hintZh:"Arrange the words into the intended sentence.",options:[item.answer,alternative],correctIndex:0,explanationZh:item.explanationZh,explanationEn:item.explanationEn};
  // Keep a stable prompt independent of the interface language.
  q.prompt="Put the words in the correct order: "+shuffledGrammarChunks(item.chunks).map(index=>item.chunks[index]).join(" / ");
  const choice=correct?0:1,state=answerQuiz(createQuizState(),[q],q.id,choice);
  setSaveFailed(!saveCurrentStudyAnswer(q,choice,[q],state));setResult(correct);
 }
 return <section className="crew-learning-quiz">
  <h3>{zh?"句型排序挑戰":ja?"語順チャレンジ":"Sentence order challenge"}</h3>
  {zh&&<p>{item.hintZh}</p>}
  <p className="meta">{zh?"依序點選詞組，組成完整句子。":ja?"語句を順番に選んで文を完成させましょう。":"Tap the chunks in order to build the sentence."}</p>
  <div className="actions" aria-label={zh?"已選詞組":"Selected chunks"}>{selected.map((index,position)=><button type="button" key={index} className="btn secondary small" disabled={result!==null} onClick={()=>setSelected(previous=>previous.filter((_,i)=>i!==position))}>{item.chunks[index]}</button>)}</div>
  <div className="actions" aria-label={zh?"可選詞組":"Available chunks"}>{shuffledGrammarChunks(item.chunks).map(index=><button key={index} type="button" className="btn secondary small" disabled={result!==null||selected.includes(index)} onClick={()=>setSelected(previous=>previous.includes(index)?previous:[...previous,index])}>{item.chunks[index]}</button>)}</div>
  {result===null?<button type="button" className="btn primary small" disabled={selected.length!==item.chunks.length} onClick={check}>{zh?"確認答案":ja?"答えを確認":"Check answer"}</button>:<div className="crew-learning-answer-feedback" role="status"><strong>{result?(zh?"答對了":"Correct"):(zh?"參考語序":"Correct order")}</strong><p lang="en">{item.answer}</p><p>{zh?item.explanationZh:item.explanationEn}</p>{saveFailed&&<p className="meta">{zh?"未能儲存紀錄。":"Could not save history."}</p>}<button type="button" className="btn secondary small" onClick={()=>{submitted.current=false;setSelected([]);setResult(null);setSaveFailed(false)}}>{zh?"再試一次":ja?"もう一度":"Try again"}</button></div>}
 </section>;
}
