import {useEffect,useId,useRef,useState} from "react";
import {Icon} from "../components/Icon";
import type {SentencePractice} from "./sentencePractice";
import "./sentencePracticeDialog.css";

type Props={exercise:SentencePractice;review:boolean;onClose:()=>void;onComplete:()=>void};
export default function SentencePracticeDialog({exercise,review,onClose,onComplete}:Props){
 const title=useId(),dialog=useRef<HTMLDialogElement>(null),heading=useRef<HTMLHeadingElement>(null);
 const [choice,setChoice]=useState<number|null>(null),[answered,setAnswered]=useState(false),[done,setDone]=useState(false);
 const [voiceMessage,setVoiceMessage]=useState(""),speaking=useRef(false);
 const correct=exercise.options[exercise.answer];
 useEffect(()=>{
  const node=dialog.current;
  if(node&&!node.open&&typeof node.showModal==="function")node.showModal();
  if(node&&!node.open)node.setAttribute("open","");
  return()=>{
   if(node?.open&&typeof node.close==="function")node.close();
   if(speaking.current)window.speechSynthesis?.cancel();
  };
 },[]);
 useEffect(()=>{heading.current?.focus({preventScroll:true})},[done]);
 function listen(){
  if(!("speechSynthesis" in window)||!("SpeechSynthesisUtterance" in window)){
   setVoiceMessage("這個瀏覽器無法播放示範，仍可看句子練習。");return;
  }
  const utterance=new SpeechSynthesisUtterance(correct);
  utterance.lang="en-US";utterance.rate=.9;
  utterance.onend=()=>{speaking.current=false};
  utterance.onerror=()=>{speaking.current=false;setVoiceMessage("示範暫時無法播放，仍可看句子練習。")};
  if(speaking.current)window.speechSynthesis.cancel();
  setVoiceMessage("");speaking.current=true;window.speechSynthesis.speak(utterance);
 }
 function advance(){
  if(done){onClose();return}
  if(!answered){setAnswered(true);return}
  onComplete();setDone(true);
 }
 return <dialog ref={dialog} className="sp-dialog" aria-modal="true" aria-labelledby={title} onCancel={event=>{event.preventDefault();onClose()}}>
  <div className="sp-frame">
   <header className="sp-top"><button type="button" className="sp-close" aria-label="回首頁" onClick={onClose}>×</button>
    <progress max={2} value={done?2:1} aria-label="練習進度"/><span>{done?2:1} / 2</span></header>
   <div className="sp-body">
    <p className="sp-topic">{exercise.topic}</p>
    <h2 id={title} ref={heading} tabIndex={-1}>{done?(review?"複習完成":"這句，今天就能用。"):review?"不看答案，先想一句":"哪一句比較適合？"}</h2>
    <div className="sp-prompt"><small>{done?"你練過的句子":review?"上次的情境":"你想跟對方說"}</small><p>{done?correct:`「${exercise.prompt}」`}</p></div>
    {!done&&!review&&<div className="sp-choices" role="group" aria-label="英文選項">
     {exercise.options.map((option,index)=><button key={option} type="button" aria-pressed={choice===index} disabled={answered} data-correct={answered&&exercise.answer===index?"true":undefined} onClick={()=>setChoice(index)}><span>{index===0?"A":"B"}</span>{option}{answered&&exercise.answer===index&&<b aria-label="正確">✓</b>}</button>)}
    </div>}
    {!done&&answered&&<div className="sp-feedback">
     <div role="status"><strong>{review?correct:choice===exercise.answer?"✓ 答對了":"再看一下兩句的差別"}</strong><p>{exercise.why}</p></div>
     <button className="sp-audio" type="button" onClick={listen}><Icon name="volume"/>聽一遍</button><small role="status">{voiceMessage}</small>
    </div>}
    {done&&<p className="sp-summary">{review?"複習完了，下一句已經準備好了。":"下次回來，可以先不看答案再試一次。"}</p>}
   </div>
   <footer className="sp-bottom"><button type="button" disabled={!review&&choice===null} onClick={advance}>{done?"回首頁":answered?review?"完成複習":"繼續":review?"揭曉答案":"確認"}</button></footer>
  </div>
 </dialog>;
}
