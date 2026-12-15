import {useRef,useState} from "react";
import "./tactileStudy.css";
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
 return <section className="crew-grammar-order crew-tactile-study">
  <div className="crew-self-study-heading"><h3>{zh?"先動手，組出句子":ja?"まず文を組み立てよう":"Build the sentence first"}</h3>{result===null&&<button type="button" className="btn secondary small crew-order-reset" disabled={!selected.length} onClick={()=>setSelected([])}>{zh?"重排":ja?"リセット":"Reset"}</button>}</div>
  {zh&&<p>{item.hintZh}</p>}
  <p className="meta">{zh?"依序點選詞組，組成完整句子。":ja?"語句を順番に選んで文を完成させましょう。":"Tap the chunks in order to build the sentence."}</p>
  <progress className="crew-tactile-progress" max={item.chunks.length} value={selected.length} aria-label={zh?"組句進度":ja?"組み立ての進捗":"Sentence building progress"}/>
  <div className="crew-order-answer" role="group" aria-label={zh?"已選詞組":ja?"選択した語句":"Selected chunks"}>{!selected.length&&<span className="meta">{zh?"依序點選下方詞組":ja?"下の語句を順番に選択":"Tap the chunks below"}</span>}{selected.map((index,position)=><button type="button" key={index} className="btn secondary small crew-tactile-tile crew-tactile-placed" disabled={result!==null} onClick={()=>setSelected(previous=>previous.filter((_,i)=>i!==position))}>{item.chunks[index]}</button>)}</div>
  <div className="crew-order-bank" role="group" aria-label={zh?"可選詞組":ja?"選択できる語句":"Available chunks"}>{shuffledGrammarChunks(item.chunks).map(index=><button key={index} type="button" className="btn secondary small crew-tactile-tile" disabled={result!==null||selected.includes(index)} onClick={()=>setSelected(previous=>previous.includes(index)?previous:[...previous,index])}>{item.chunks[index]}</button>)}</div>
  {result===null?<button type="button" className="btn primary small crew-order-check" disabled={selected.length!==item.chunks.length} onClick={check}>{zh?"確認答案":ja?"答えを確認":"Check answer"}</button>:<div className="crew-learning-answer-feedback crew-tactile-feedback" data-correct={result} role="status"><strong>{result?(zh?"句子完成！":ja?"文が完成！":"Sentence complete!"):(zh?"再看看這個語序":ja?"語順を確認":"Review the word order")}</strong><p lang="en">{item.answer}</p><p>{zh?item.explanationZh:item.explanationEn}</p>{saveFailed&&<p className="meta">{zh?"未能儲存紀錄。":"Could not save history."}</p>}<button type="button" className="btn secondary small" onClick={()=>{submitted.current=false;setSelected([]);setResult(null);setSaveFailed(false)}}>{zh?"再試一次":ja?"もう一度":"Try again"}</button></div>}
 </section>;
}
