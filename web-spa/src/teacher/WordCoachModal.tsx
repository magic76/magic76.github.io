import {lazy,Suspense,useEffect} from "react";
import {lookupWordPhones} from "../analytics/wordCoach.mjs";
import {VOCABULARY_IPA} from "./vocabularyIpa";
import "./wordPronunciationCoach.css";

const WordPronunciationCoach=lazy(()=>import("./WordPronunciationCoach").then(m=>({default:m.WordPronunciationCoach})));

export type WordCoachTarget={
 word:string;
 ipa?:string;
 meaning?:string;
};

/** Universal bottom-sheet / centered modal for learning and practicing any English word from any page. */
export function WordCoachModal({target,onClose}:{target:WordCoachTarget|null;onClose:()=>void}){
 useEffect(()=>{
  if(!target)return;
  const onKey=(e:KeyboardEvent)=>{if(e.key==="Escape")onClose()};
  window.addEventListener("keydown",onKey);
  return()=>window.removeEventListener("keydown",onKey);
 },[target,onClose]);

 if(!target)return null;

 return <div className="wc-backdrop" role="dialog" aria-modal="true" aria-label={target.word} onClick={e=>{if(e.target===e.currentTarget)onClose()}}>
  <div className="wc-sheet">
   <Suspense fallback={<p role="status" style={{padding:24,textAlign:"center"}}>…</p>}>
    <WordPronunciationCoach word={target.word} ipa={target.ipa} meaning={target.meaning} onClose={onClose}/>
   </Suspense>
  </div>
 </div>;
}

/** Splits English text so any word in the pronunciation dictionary can be tapped to open WordCoachModal. */
export function TappableEnglishText({text,highlight,onPickWord}:{text:string;highlight?:string;onPickWord:(word:string)=>void}){
 const parts=text.split(/([A-Za-z]+)/);
 const hl=highlight?.toLowerCase();
 return <>{parts.map((part,i)=>{
  if(!/^[A-Za-z]+$/.test(part))return part;
  const clean=part.toLowerCase();
  const content=hl&&clean===hl?<mark>{part}</mark>:part;
  if(!lookupWordPhones(clean,VOCABULARY_IPA))return <span key={i}>{content}</span>;
  return <button key={i} type="button" className="wc-tappable" onPointerDown={e=>e.stopPropagation()} onClick={e=>{e.stopPropagation();onPickWord(clean)}}>{content}</button>;
 })}</>;
}
