import {useEffect,useRef,useState} from "react";
import {Link} from "react-router-dom";
import {trackUsageEvent} from "../analytics/usage";
import {getDeviceCapabilities} from "../lib/deviceCapabilities";
import {FOCUS_STORAGE_ID,currentStudyHistory,saveCurrentStudyAnswer} from "./selfStudyHistory";
import {speakLearningText,stopLearningSpeech} from "./learningSpeech";
import {shuffledGrammarChunks} from "./grammarOrder";
import {FOCUS_LENGTH,focusCatalog,decodeFocusRun,openFocusRun,answerFocusRun,advanceFocusRun,type FocusItem,type FocusRun} from "./focusPractice";
import {loadEnglishAssessment} from "./englishAssessmentResult";
import {personalMemoryEnabled} from "./studentMemory";
import "./focusPractice.css";

const labels={
 zh:{match:"配對單字與意思",matchHint:"先選單字，再選意思",listen:"先聽，再回答",order:"組出完整句子",choice:"選出正確答案",play:"播放／重播",stop:"停止",reading:"查看文字",hide:"隱藏文字",playing:"播放中…",failed:"無法播放，請閱讀文字後繼續。",check:"確認答案",next:"下一題",done:"完成練習",correct:"答對了",wrong:"正確答案",finish:"今日練習完成！",resume:"這次的錯題可以馬上重做，也能接著複習收藏。",retry:"重做這題",review:"到收藏複習",save:"未能儲存進度或紀錄，本次仍可繼續。",speak:"想再練習？跟讀一句",reset:"重排",level:"練習難度",progress:"練習進度",completed:"答對",hint:"依序點選詞組"},
 ja:{match:"単語と意味を結びつけよう",matchHint:"単語を選び、意味を選んでください",listen:"聞いて答えよう",order:"文を組み立てよう",choice:"正解を選ぼう",play:"再生・再再生",stop:"停止",reading:"文章を表示",hide:"文章を隠す",playing:"再生中…",failed:"再生できません。文章を読んで続けましょう。",check:"答えを確認",next:"次へ",done:"練習を完了",correct:"正解",wrong:"正しい答え",finish:"今日の練習完了！",resume:"間違えた問題をもう一度解き、保存した表現も復習できます。",retry:"この問題をもう一度解く",review:"保存した表現を復習",save:"進捗または記録を保存できませんでした。練習は続けられます。",speak:"もう一文音読する",reset:"リセット",level:"練習レベル",progress:"練習の進捗",completed:"正解",hint:"語句を順番に選択"},
 en:{match:"Match words and meanings",matchHint:"Choose a word, then its meaning",listen:"Listen and answer",order:"Build the sentence",choice:"Choose the answer",play:"Play / replay",stop:"Stop",reading:"Show transcript",hide:"Hide transcript",playing:"Playing…",failed:"Audio unavailable. Read the passage and continue.",check:"Check answer",next:"Next",done:"Finish practice",correct:"Correct",wrong:"Correct answer",finish:"Today's practice is complete!",resume:"Retry the questions you missed or review your saved phrases.",retry:"Retry this question",review:"Review saved phrases",save:"Progress or history could not be saved. You can still practice.",speak:"Want more practice? Read a sentence aloud",reset:"Reset",level:"Practice difficulty",progress:"Practice progress",completed:"Correct",hint:"Tap the chunks in order"}
};
type Copy=typeof labels.en;
function Listening({text,copy}:{text:string;copy:Copy}){
 const [active,setActive]=useState(false),[reading,setReading]=useState(false),[failed,setFailed]=useState(false),[canStop,setCanStop]=useState(false);
 const token=useRef(0),owned=useRef(false);
 useEffect(()=>()=>{token.current++;if(owned.current)stopLearningSpeech()},[]);
 async function play(){
  const current=++token.current;
  setActive(true);setFailed(false);
  owned.current=getDeviceCapabilities().tts==="browser";setCanStop(owned.current);
  try{await speakLearningText(text,"en")}
  catch{if(token.current===current){setReading(true);setFailed(true)}}
  finally{if(token.current===current){setActive(false);owned.current=false}}
 }
 function stop(){token.current++;if(owned.current)stopLearningSpeech();owned.current=false;setActive(false)}
 return <div className="crew-focus-listening">
  <button type="button" className="btn secondary" disabled={active} onClick={()=>void play()}>{active?copy.playing:copy.play}</button>
  {canStop&&active&&<button type="button" className="btn secondary" onClick={stop}>{copy.stop}</button>}
  <button type="button" className="btn secondary" aria-expanded={reading} onClick={()=>setReading(value=>!value)}>{reading?copy.hide:copy.reading}</button>
  {failed&&<p role="status">{copy.failed}</p>}{reading&&<p lang="en">{text}</p>}
 </div>;
}
function MatchExercise({pairs,copy,zh,submit}:{pairs:NonNullable<FocusItem["pairs"]>;copy:Copy;zh:boolean;submit:(answer:number)=>void}){
 const [active,setActive]=useState<number|null>(null),[matches,setMatches]=useState<Record<number,number>>({});
 const count=Object.keys(matches).length;
 function pair(index:number){
  if(active===null||Object.hasOwn(matches,active)||Object.values(matches).includes(index))return;
  setMatches(previous=>({...previous,[active]:index}));setActive(null);
 }
 return <><p>{copy.matchHint}</p><div className="crew-focus-matching">
  <div>{pairs.map((item,index)=><button type="button" key={item.word} lang="en" className="btn secondary" aria-pressed={active===index} disabled={Object.hasOwn(matches,index)} onClick={()=>setActive(index)}>{item.word}{Object.hasOwn(matches,index)?" ✓":""}</button>)}</div>
  <div>{[...pairs].reverse().map((item,position)=>{const index=pairs.length-1-position;return <button type="button" key={item.word} className="btn secondary" disabled={active===null||Object.values(matches).includes(index)} onClick={()=>pair(index)}>{zh?item.meaningZh:item.meaningEn}{Object.values(matches).includes(index)?" ✓":""}</button>})}</div>
 </div><div className="crew-focus-chunks"><button type="button" className="btn secondary" disabled={!count&&active===null} onClick={()=>{setMatches({});setActive(null)}}>{copy.reset}</button><button type="button" className="btn primary" disabled={count!==pairs.length} onClick={()=>submit(pairs.every((_,index)=>matches[index]===index)?0:1)}>{copy.check}</button></div></>;
}
function FocusQuestion({item,answer,submit,copy,zh}:{item:FocusItem;answer:number|undefined;submit:(value:number)=>void;copy:Copy;zh:boolean}){
 const [selected,setSelected]=useState<number[]>([]);
 const question=item.question,revealed=answer!==undefined,order=item.order;
 return <>
  <h3>{copy[item.kind==="listening"?"listen":item.kind]}</h3>
  {item.transcript&&<Listening text={item.transcript} copy={copy}/>}
  {item.pairs?(!revealed&&<MatchExercise pairs={item.pairs} copy={copy} zh={zh} submit={submit}/>):order?<><p>{zh?order.hintZh:copy.hint}</p>
   <div className="crew-focus-chunks" role="group" aria-label={copy.hint}>{selected.map((index,position)=><button type="button" key={index} lang="en" className="btn secondary" disabled={revealed} onClick={()=>setSelected(previous=>previous.filter((_,i)=>i!==position))}>{order.chunks[index]}</button>)}</div>
   {!revealed&&<><div className="crew-focus-chunks">{shuffledGrammarChunks(order.chunks).map(index=><button type="button" key={index} lang="en" className="btn secondary" disabled={selected.includes(index)} onClick={()=>setSelected(previous=>previous.includes(index)?previous:[...previous,index])}>{order.chunks[index]}</button>)}</div>
    <div className="crew-focus-chunks"><button type="button" className="btn secondary" disabled={!selected.length} onClick={()=>setSelected([])}>{copy.reset}</button><button type="button" className="btn primary" disabled={selected.length!==order.chunks.length} onClick={()=>submit(selected.map(index=>order.chunks[index]).join(" ")===order.answer?0:1)}>{copy.check}</button></div></>}
  </>:<><p lang="en" className="crew-focus-prompt">{question.prompt}</p><div className="crew-focus-options">{question.options.map((option,index)=><button type="button" key={option} lang="en" className="btn secondary" data-result={revealed?(index===question.correctIndex?"correct":answer===index?"wrong":undefined):undefined} disabled={revealed} onClick={()=>submit(index)}>{option}{revealed&&index===question.correctIndex?" ✓":revealed&&answer===index?" ✕":""}</button>)}</div></>}
  {revealed&&<div className="crew-focus-feedback" role="status"><strong>{answer===question.correctIndex?copy.correct:copy.wrong} · <span lang="en">{item.pairs?`${answer===question.correctIndex?item.pairs.length:0} / ${item.pairs.length}`:question.options[question.correctIndex]}</span></strong>{item.pairs&&item.pairs.map(pair=><p key={pair.word}><strong lang="en">{pair.word}</strong> — {zh?pair.meaningZh:pair.meaningEn}</p>)}<p>{zh?question.explanationZh:question.explanationEn}</p></div>}
 </>;
}
function initialRun(){
 const {history,available}=currentStudyHistory();
 const level=loadEnglishAssessment(personalMemoryEnabled())?.level;
 try{return {run:openFocusRun(decodeFocusRun(localStorage.getItem(FOCUS_STORAGE_ID)),history,Date.now(),level),available}}
 catch{return {run:openFocusRun(null,history,Date.now(),level),available:false}}
}
export function FocusPractice({locale}:{locale:string}){
 const zh=locale.startsWith("zh"),copy=zh?labels.zh:locale.startsWith("ja")?labels.ja:labels.en;
 const [initial]=useState(initialRun);
 const [run,setRun]=useState(initial.run),current=useRef(run);
 const [saveFailed,setSaveFailed]=useState(!initial.available);
 const [catalog]=useState(()=>new Map(focusCatalog().map(item=>[item.question.id,item])));
 const items=run.ids.map(id=>catalog.get(id)!);
 const item=items[run.index],complete=run.index===FOCUS_LENGTH;
 const score=run.answers.filter((answer,index)=>answer===items[index].question.correctIndex).length;
 function update(next:FocusRun){
  current.current=next;setRun(next);
  try{localStorage.setItem(FOCUS_STORAGE_ID,JSON.stringify(next))}catch{setSaveFailed(true)}
 }
 useEffect(()=>{
  try{localStorage.setItem(FOCUS_STORAGE_ID,JSON.stringify(initial.run))}catch{setSaveFailed(true)}
 },[initial]);
 function submit(option:number){
  const before=current.current,next=answerFocusRun(before,option,item);
  if(next===before)return;
  update(next);
  if(before.index===0)trackUsageEvent("self_study_started","learn");
  const answers=Object.fromEntries(next.answers.map((answer,index)=>[next.ids[index],answer]));
  if(!saveCurrentStudyAnswer(item.question,option,items.map(value=>value.question),{index:before.index,answers}))setSaveFailed(true);
 }
 function advance(){
  const before=current.current,next=advanceFocusRun(before);
  if(next===before)return;
  update(next);
  if(next.index===FOCUS_LENGTH)trackUsageEvent("self_study_completed","learn");
 }
 const wrongItems=items.filter((value,index)=>run.answers[index]!==value.question.correctIndex);
 const phrase=items.find(value=>value.order)?.order?.answer;
 return <section className="crew-focus-practice">
  <div className="crew-focus-progress"><span>{copy.level} · {run.level}</span><strong>{run.answers.length} / {FOCUS_LENGTH}</strong></div>
  <progress max={FOCUS_LENGTH} value={run.answers.length} aria-label={copy.progress}/>
  {saveFailed&&<p role="status" className="meta">{copy.save}</p>}
  {complete?<div className="crew-focus-finish"><h3>{copy.finish}</h3><strong>{copy.completed} {score} / {FOCUS_LENGTH}</strong><p>{copy.resume}</p>{wrongItems.length>0&&<ul className="crew-focus-mistakes">{wrongItems.map(value=><li key={value.question.id}><Link className="btn secondary small" to={"/teacher/phrasebook?view=review&studyQuestion="+encodeURIComponent(value.question.id)}>{copy.retry} · <span lang="en">{value.question.prompt}</span></Link></li>)}</ul>}<Link className="btn secondary small" to="/teacher/phrasebook?view=review&due=1">{copy.review}</Link>{phrase&&<Link className="btn secondary" to="/teacher/pronunciation" state={{phrase,language:"en"}}>{copy.speak}</Link>}</div>:
   <><FocusQuestion key={item.question.id} item={item} answer={run.answers[run.index]} submit={submit} copy={copy} zh={zh}/>{run.answers[run.index]!==undefined&&<button type="button" className="btn primary crew-focus-next" onClick={advance}>{run.index+1===FOCUS_LENGTH?copy.done:copy.next}</button>}</>}
 </section>;
}
