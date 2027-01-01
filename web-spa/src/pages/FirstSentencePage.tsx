import {useEffect,useRef,useState} from "react";
import {SuccessCheck} from "../components/SuccessCheck";
import {useTranslation} from "react-i18next";
import {useNavigate} from "react-router-dom";
import zoe from "../../../assets/friends/crew_friend_zoe.webp";
import {CUSTOM_SCENARIO_PATH} from "../teacher/customScenario";
import {choices,indices,lifeChoices,readPrescription,remindChoices,savePrescription,sentences,type Life,type Prescription,type Remind} from "./prescription";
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

export function FirstSentenceFlow({presetScene=null,embedded=false,onFirstAnswer,onComplete}:{presetScene?:number|null;embedded?:boolean;onFirstAnswer?:()=>void;onComplete?:()=>void}){
 const {i18n}=useTranslation("common");
 const zh=(i18n.resolvedLanguage||i18n.language)==="zh-TW";
 const copy=copyFor(zh),navigate=useNavigate();
 const [answers,setAnswers]=useState(()=>presetScene!==null&&presetScene>=0&&presetScene<choices[0].length?[presetScene]:resume());
 const started=useRef(false);
 const Heading=embedded?"h2":"h1";
 const [life,setLife]=useState<Life|undefined>(()=>readPrescription()?.life);
 const [remind,setRemind]=useState<Remind|undefined>(()=>readPrescription()?.remind);
 const [skipped,setSkipped]=useState<string[]>([]);
 const [extraReply,setExtraReply]=useState("");
 const step=answers.length,result=step===4?prescription(answers):null;
 const panel=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  if(embedded)return;
  panel.current?.focus({preventScroll:true});
  window.scrollTo(0,0);
 },[step,embedded]);
 function update(next:number[]){
  if(!started.current&&next.length>answers.length){started.current=true;onFirstAnswer?.()}
  const done=next.length===4;
  if(done){savePrescription({...prescription(next),...(life?{life}:{}),...(remind?{remind}:{})});onComplete?.()}
  try{
   if(done)sessionStorage.removeItem(progressKey);
   else sessionStorage.setItem(progressKey,JSON.stringify(next));
  }catch{/* Answering still works in memory. */}
  setAnswers(next);
 }
 function answerExtra(field:"life"|"remind",index:number){
  if(!result)return;
  const next=field==="life"?{...result,life:lifeChoices[index]}:{...result,remind:remindChoices[index]};
  if(field==="life"){setLife(lifeChoices[index]);setExtraReply(copy.lifeReplies[index])}
  else{setRemind(remindChoices[index]);setExtraReply(copy.remindReplies[index])}
  savePrescription({...next,...(field!=="life"&&life?{life}:{}),...(field!=="remind"&&remind?{remind}:{}),updatedAt:Date.now()});
 }
 const extraBlock=result&&<>
  {extraReply&&<div className="fs-reply"><img src={zoe} width="44" height="44" alt="Zoe"/><p>{extraReply}</p></div>}
  {!life&&!skipped.includes("life")&&<section className="fs-extra">
   <h2>{copy.lifeQ[0]}</h2><p>{copy.lifeQ[1]}</p>
   <div className="fs-extra-options">{copy.lifeOptions.map(([title,hint],i)=>
    <button key={title} onClick={()=>answerExtra("life",i)}><strong>{title}</strong><small>{hint}</small></button>)}</div>
   <button className="fs-skip" onClick={()=>setSkipped(v=>[...v,"life"])}>{copy.skip}</button>
  </section>}
  {!remind&&!skipped.includes("remind")&&<section className="fs-extra">
   <h2>{copy.remindQ[0]}</h2><p>{copy.remindQ[1]}</p>
   <div className="fs-extra-options">{copy.remindOptions.map(([title,hint],i)=>
    <button key={title} onClick={()=>answerExtra("remind",i)}><strong>{title}</strong><small>{hint}</small></button>)}</div>
   <button className="fs-skip" onClick={()=>setSkipped(v=>[...v,"remind"])}>{copy.skip}</button>
  </section>}
 </>;
 const reply=step>0&&<div className="fs-reply"><img src={zoe} width="44" height="44" alt="Zoe"/><p>{copy.replies[step-1][answers[step-1]]}</p></div>;
 const content=<>
  <header>
   {step>0?<button aria-label={copy.back} onClick={()=>update(answers.slice(0,-1))}>←</button>:<span/>}
   <div role="progressbar" aria-label={copy.title} aria-valuemin={1} aria-valuemax={4} aria-valuenow={Math.min(step+1,4)}>
    {choices.map((_,i)=><i key={i} data-lit={i<=step}/>)}
   </div>
   {embedded?<span/>:<button aria-label={copy.close} onClick={()=>navigate("/",{replace:true})}>×</button>}
  </header>
  <div className="fs-panel" key={step} ref={panel} tabIndex={-1}>
   {result?<>
    <section className="fs-plan">{embedded&&<span className="fs-stamp"><SuccessCheck label={copy.title}/></span>}<Heading>{copy.title}</Heading>
     {answers.map((n,i)=><span key={i}>{copy.chips[i][n]}</span>)}
     {life&&<span>{copy.lifeChips[lifeChoices.indexOf(life)]}</span>}
     {remind&&<span>{copy.remindChips[remindChoices.indexOf(remind)]}</span>}
    </section>
    {reply}
    <section className="fs-line">
     <h2>{copy.first}</h2>
     <Playback line={result.firstSentence} label={copy.listen}/>
     <small>{copy.translations[answers[0]]}</small>
    </section>
    <button className="fs-call" onClick={()=>navigate(CUSTOM_SCENARIO_PATH,{state:{customScenario:scenario({...result,...(life?{life}:{}),...(remind?{remind}:{})},zh)}})}>{copy.call}</button>
    {extraBlock}
    <button className="fs-again" onClick={()=>update([])}>{copy.again}</button>
   </>:<>
    {reply}
    <div><Heading>{copy.questions[step][0]}</Heading><p>{copy.questions[step][1]}</p></div>
    {copy.options[step].map(([title,hint],i)=>
     <button className="fs-choice" key={title} onClick={()=>update([...answers,i])}>
      <strong>{title}</strong><small>{hint}</small>
     </button>)}
   </>}
  </div>
 </>;
 return embedded?<div className="fs-page fs-embedded" lang={zh?"zh-TW":"en"}>{content}</div>
  :<main className="fs-page" lang={zh?"zh-TW":"en"}>{content}</main>;
}

export default function FirstSentencePage(){
 return <FirstSentenceFlow/>;
}
