import {useEffect,useRef,useState} from "react";
import {useTranslation} from "react-i18next";
import {useNavigate} from "react-router-dom";
import zoe from "../../../assets/friends/crew_friend_zoe.webp";
import {CUSTOM_SCENARIO_PATH} from "../teacher/customScenario";
import {choices,indices,readPrescription,savePrescription,sentences,type Prescription} from "./prescription";
import {copyFor,scenario} from "./firstSentenceData";
import "./firstSentence.css";

const progressKey="koolo_first_sentence_progress_v1";
function resume():number[]{
 try{
  const draft=JSON.parse(sessionStorage.getItem(progressKey)||"null");
  if(Array.isArray(draft)&&draft.length<4&&draft.every((n,i)=>Number.isInteger(n)&&n>=0&&n<choices[i].length))return draft;
 }catch{/* Invalid or blocked session storage. */}
 const saved=readPrescription();
 return saved?indices(saved):[];
}
function prescription([a,b,c,d]:number[]):Prescription{
 return {v:1,scene:choices[0][a],state:choices[1][b],topic:choices[2][c],style:choices[3][d],
  firstSentence:sentences[a],source:"questionnaire",updatedAt:Date.now()};
}

function Playback({line,label}:{line:string;label:string}){
 const [active,setActive]=useState(-1);
 const stop=useRef(()=>{});
 useEffect(()=>()=>stop.current(),[]);
 const words=line.split(" ");
 function play(){
  stop.current();
  let index=0,live=true,utterance:SpeechSynthesisUtterance|undefined;
  setActive(0);
  const timer=window.setInterval(()=>{
   if(++index>=words.length){clearInterval(timer);setActive(-1)}
   else setActive(index);
  },400);
  stop.current=()=>{
   live=false;
   clearInterval(timer);
   if(utterance){utterance.onboundary=utterance.onend=null;window.speechSynthesis?.cancel()}
  };
  try{
   if(!window.speechSynthesis)return;
   utterance=new SpeechSynthesisUtterance(line);
   utterance.lang="en-US";
   utterance.onboundary=e=>{
    if(!live||e.name!=="word")return;
    index=line.slice(0,e.charIndex).split(" ").length-1;
    setActive(index);
   };
   utterance.onend=()=>{if(live){clearInterval(timer);setActive(-1)}};
   window.speechSynthesis.speak(utterance);
  }catch{/* The timer also works without a speech engine. */}
 }
 return <>
  <p lang="en">{words.map((word,i)=><span key={i} data-active={active===i}>{word}{i<words.length-1?" ":""}</span>)}</p>
  <button onClick={play}>{label}</button>
 </>;
}

export default function FirstSentencePage(){
 const {i18n}=useTranslation("common");
 const zh=(i18n.resolvedLanguage||i18n.language)==="zh-TW";
 const copy=copyFor(zh),navigate=useNavigate();
 const [answers,setAnswers]=useState(resume);
 const step=answers.length,result=step===4?prescription(answers):null;
 const panel=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  panel.current?.focus({preventScroll:true});
  window.scrollTo(0,0);
 },[step]);
 function update(next:number[]){
  const done=next.length===4;
  if(done)savePrescription(prescription(next));
  try{
   if(done)sessionStorage.removeItem(progressKey);
   else sessionStorage.setItem(progressKey,JSON.stringify(next));
  }catch{/* Answering still works in memory. */}
  setAnswers(next);
 }
 const reply=step>0&&<div className="fs-reply"><img src={zoe} width="44" height="44" alt="Zoe"/><p>{copy.replies[step-1][answers[step-1]]}</p></div>;
 return <main className="fs-page" lang={zh?"zh-TW":"en"}>
  <header>
   {step>0?<button aria-label={copy.back} onClick={()=>update(answers.slice(0,-1))}>←</button>:<span/>}
   <div role="progressbar" aria-label={copy.title} aria-valuemin={1} aria-valuemax={4} aria-valuenow={Math.min(step+1,4)}>
    {choices.map((_,i)=><i key={i} data-lit={i<=step}/>)}
   </div>
   <button aria-label={copy.close} onClick={()=>navigate("/",{replace:true})}>×</button>
  </header>
  <div className="fs-panel" key={step} ref={panel} tabIndex={-1}>
   {result?<>
    <section className="fs-plan"><h1>{copy.title}</h1>
     {answers.map((n,i)=><span key={i}>{copy.chips[i][n]}</span>)}
    </section>
    {reply}
    <section className="fs-line">
     <h2>{copy.first}</h2>
     <Playback line={result.firstSentence} label={copy.listen}/>
     <small>{copy.translations[answers[0]]}</small>
    </section>
    <button className="fs-call" onClick={()=>navigate(CUSTOM_SCENARIO_PATH,{state:{customScenario:scenario(result,zh)}})}>{copy.call}</button>
    <button className="fs-again" onClick={()=>update([])}>{copy.again}</button>
   </>:<>
    {reply}
    <div><h1>{copy.questions[step][0]}</h1><p>{copy.questions[step][1]}</p></div>
    {copy.options[step].map(([title,hint],i)=>
     <button className="fs-choice" key={title} onClick={()=>update([...answers,i])}>
      <strong>{title}</strong><small>{hint}</small>
     </button>)}
   </>}
  </div>
 </main>;
}
