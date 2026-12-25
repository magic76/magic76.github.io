import {useRef,useState} from "react";
import {useTranslation} from "react-i18next";
import {SuccessCheck} from "../components/SuccessCheck";
import {motion} from "./WallPhotoPreview";
import type {PagePhoto} from "./photoNoteMedia";
import type {VoiceNote} from "./voiceNoteStore";
import "./wallReview.css";

/** 213 swipe-card review: right = remembered (mark studied), left = again later. */
export function WallReview({photos,notes,onMark,onClose}:{photos:PagePhoto[];notes:VoiceNote[];onMark:(photo:PagePhoto)=>void;onClose:()=>void}){
 const {t}=useTranslation("photoNoteClass");
 const [index,setIndex]=useState(0),[done,setDone]=useState(false);
 const drag=useRef<{id:number;x:number;dx:number}|null>(null);
 const card=useRef<HTMLDivElement>(null);
 const photo=photos[index],note=photo?notes.find(item=>item.id===photo.id):undefined;
 function advance(remembered:boolean){
  if(photo&&remembered)onMark(photo);
  if(index+1>=photos.length)setDone(true);else setIndex(index+1);
 }
 function release(){
  const state=drag.current;drag.current=null;
  const node=card.current;if(!state||!node)return;
  if(Math.abs(state.dx)>80){
   const direction=state.dx>0?1:-1;
   if(motion()&&node.animate){
    const exit=node.animate([{transform:`translateX(${state.dx}px) rotate(${state.dx/14}deg)`,opacity:1},{transform:`translateX(${direction*360}px) rotate(${direction*18}deg)`,opacity:0}],{duration:260,easing:"ease-in",fill:"forwards"});
    exit.onfinish=()=>advance(direction>0);
   }else advance(direction>0);
  }else{
   node.style.transform="";
   node.querySelectorAll<HTMLElement>(".wall-review-stamp").forEach(stamp=>{stamp.style.opacity="0"});
  }
 }
 return <div className="wall-review" role="dialog" aria-modal="true" aria-label={t("wallReview")}>
  <button type="button" className="wall-review-close" aria-label="×" onClick={onClose}>×</button>
  {done||!photo?<div className="wall-review-done"><SuccessCheck label={t("wallReviewDone")}/><p>{t("wallReviewDone")}</p>
   <button type="button" className="btn" onClick={onClose}>{t("wallDone")}</button></div>
  :<>
   <p className="wall-review-count">{index+1} / {photos.length}</p>
   <div className="wall-review-stack">
    {photos.slice(index,index+3).map((item,offset)=>{
     const itemNote=notes.find(entry=>entry.id===item.id);
     return <div key={item.id} ref={offset===0?card:undefined} className="wall-review-card"
      style={{zIndex:10-offset,transform:`translateY(${offset*8}px) scale(${1-offset*.045})`,opacity:offset>1?.7:1}}
      onPointerDown={offset===0?event=>{drag.current={id:event.pointerId,x:event.clientX,dx:0};event.currentTarget.setPointerCapture(event.pointerId)}:undefined}
      onPointerMove={offset===0?event=>{
       const state=drag.current;if(!state||state.id!==event.pointerId)return;
       state.dx=event.clientX-state.x;
       const node=card.current;if(!node)return;
       node.style.transform=`translateX(${state.dx}px) rotate(${state.dx/14}deg)`;
       const like=node.querySelector<HTMLElement>(".is-remembered"),skip=node.querySelector<HTMLElement>(".is-again");
       if(like)like.style.opacity=String(Math.max(0,Math.min(1,state.dx/70)));
       if(skip)skip.style.opacity=String(Math.max(0,Math.min(1,-state.dx/70)));
      }:undefined}
      onPointerUp={offset===0?release:undefined} onPointerCancel={offset===0?release:undefined}>
      <span className="wall-review-stamp is-remembered">{t("wallRemembered")}</span>
      <span className="wall-review-stamp is-again">{t("wallAgainLater")}</span>
      {item.preview&&<img src={item.preview} alt="" draggable={false}/>}
      <p>{itemNote?.text||" "}</p>
     </div>;
    })}
   </div>
   <div className="wall-review-actions">
    <button type="button" onClick={()=>advance(false)}>{t("wallAgainLater")}</button>
    <button type="button" className="is-primary" onClick={()=>advance(true)}>{t("wallRemembered")}</button>
   </div>
  </>}
 </div>;
}
