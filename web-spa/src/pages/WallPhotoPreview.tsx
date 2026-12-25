import {useLayoutEffect,useRef,useState} from "react";
import {useTranslation} from "react-i18next";
import {haptics} from "../lib/haptics";
import type {PagePhoto} from "./photoNoteMedia";

export const motion=()=>!matchMedia("(prefers-reduced-motion: reduce)").matches;
type Props={
 photo:PagePhoto;text?:string;studied:boolean;source:()=>HTMLElement|undefined;
 previous?:PagePhoto;next?:PagePhoto;select:(id:string)=>void;onStudy:()=>void;onClose:()=>void;
};
type Drag={id:number;x:number;y:number;axis?:"x"|"y";last:number;time:number;speed:number};

export function PhotoPreview({photo,text,studied,source,previous,next,select,onStudy,onClose}:Props){
 const {t}=useTranslation(["photoNoteClass","common","lesson"]);
 const dialog=useRef<HTMLDialogElement>(null),card=useRef<HTMLDivElement>(null);
 const drag=useRef<Drag|null>(null),closing=useRef(false),frame=useRef(0);
 const [favorite,setFavorite]=useState(()=>{try{return (JSON.parse(localStorage.getItem("koolo_wall_favorites")||"[]") as string[]).includes(photo.id)}catch{return false}});
 const [burst,setBurst]=useState(0);
 function toggleFavorite(){
  const next=!favorite;setFavorite(next);if(next)setBurst(value=>value+1);
  try{const list=new Set(JSON.parse(localStorage.getItem("koolo_wall_favorites")||"[]") as string[]);
   if(next)list.add(photo.id);else list.delete(photo.id);
   localStorage.setItem("koolo_wall_favorites",JSON.stringify([...list]))}catch{/* favorite is optional */}
 }
 const initial=useRef(source);
 function origin(node:HTMLElement,from?:HTMLElement){
  if(!from?.isConnected)return {opacity:0};
  const box=from.getBoundingClientRect();
  return {transform:`translate(${box.left+box.width/2-innerWidth/2}px,${box.top+box.height/2-innerHeight/2}px) scale(${box.width/node.offsetWidth})`,opacity:.35};
 }
 useLayoutEffect(()=>{
  const node=dialog.current!,panel=card.current!;
  node.showModal();
  if(motion()){
   panel.animate?.([origin(panel,initial.current()),{transform:"none",opacity:1}],{duration:440,easing:"cubic-bezier(.3,1.22,.45,1)"});
   node.animate?.([{backgroundColor:"transparent"},{backgroundColor:"#231b29a6"}],{duration:220});
  }
  function cancelMulti(event:PointerEvent){
   if(!event.isPrimary&&drag.current){drag.current=null;reset()}
  }
  window.addEventListener("pointerdown",cancelMulti,true);
  return ()=>{window.removeEventListener("pointerdown",cancelMulti,true);cancelAnimationFrame(frame.current);node.close()};
 },[]);
 function reset(){
  cancelAnimationFrame(frame.current);
  card.current!.style.transform="";
  dialog.current!.style.backgroundColor="";
 }
 function close(){
  const node=card.current;
  if(!node||closing.current)return;
  closing.current=true;
  drag.current=null;
  cancelAnimationFrame(frame.current);
  const finish=()=>{haptics.tap();onClose()};
  if(!motion()||!node.animate){finish();return}
  const options={duration:210,easing:"ease-in",fill:"forwards" as const};
  dialog.current!.animate([{backgroundColor:"transparent"}],options);
  const exit=node.animate([origin(node,source())],options);
  exit.onfinish=finish;
 }
 function paint(horizontal:boolean,d:number){
  const progress=Math.min(1,Math.max(0,d)/350);
  card.current!.style.transform=horizontal?`translateX(${d}px)`:`translateY(${d}px) scale(${1-progress*.16})`;
  if(!horizontal)dialog.current!.style.backgroundColor=`rgb(35 27 41 / ${.65*(1-progress)})`;
 }
 function rebound(horizontal:boolean,d:number,speed:number){
  // Damped spring with the release velocity in pixels per second.
  const start=performance.now();
  function step(now:number){
   const t=Math.max(0,now-start)/1000;
   if(t>=.48){reset();return}
   paint(horizontal,Math.exp(-14*t)*(d*Math.cos(16*t)+(speed*1000+14*d)/16*Math.sin(16*t)));
   frame.current=requestAnimationFrame(step);
  }
  frame.current=requestAnimationFrame(step);
 }
 function move(event:React.PointerEvent){
  const start=drag.current;
  if(!start||start.id!==event.pointerId)return;
  const x=event.clientX-start.x,y=event.clientY-start.y;
  if(!start.axis){
   if(Math.max(Math.abs(x),Math.abs(y))<8)return;
   start.axis=Math.abs(x)>Math.abs(y)?"x":"y";
   card.current!.getAnimations().forEach(a=>a.cancel());
   dialog.current!.getAnimations().forEach(a=>a.cancel());
  }
  const horizontal=start.axis==="x",raw=horizontal?x:y;
  const resisted=horizontal?!(raw<0?next:previous):raw<0;
  const d=resisted?raw*.3:raw;
  const dt=event.timeStamp-start.time;
  if(dt>0&&(d!==start.last||dt>70)){
   start.speed=(d-start.last)/dt;
   start.last=d;start.time=event.timeStamp;
  }
  if(motion())paint(horizontal,d);
  return {horizontal,d,resisted};
 }
 function release(event:React.PointerEvent){
  const start=drag.current;
  if(!start||start.id!==event.pointerId)return;
  const up=event.type==="pointerup",result=up?move(event):undefined;
  drag.current=null;
  if(!result){reset();return}
  const {horizontal,d,resisted}=result,v=Math.max(-3,Math.min(3,start.speed));
  if(!horizontal&&(d>110||v>.65)){close();return}
  const target=d<0?next:previous;
  if(horizontal&&!resisted&&target&&(Math.abs(d)>80||Math.sign(d)*v>.65)){
   reset();
   select(target.id);
   if(motion())card.current!.animate?.([{transform:`translateX(${-Math.sign(d)*Math.max(0,innerWidth-Math.abs(d))}px)`},{transform:"none"}],{duration:230,easing:"cubic-bezier(.22,.85,.4,1)"});
  }else if(motion())rebound(horizontal,d,v);
 }
 return <dialog ref={dialog} className="learn-photo-preview" aria-label={t("photoPreview")}
  onCancel={event=>{event.preventDefault();close()}} onClick={event=>{if(event.target===event.currentTarget)close()}}>
  <div ref={card}>
   <button type="button" className="learn-preview-close" aria-label={t("common:language.close")} onClick={close}>×</button>
   <span className="learn-preview-heart-wrap">
    <button type="button" className={"learn-preview-heart"+(favorite?" is-on":"")} aria-label={t("wallFavorite")} aria-pressed={favorite} onClick={toggleFavorite}>♥</button>
    {burst>0&&favorite&&Array.from({length:8},(_,i)=><span key={burst+"-"+i} className="learn-preview-spark" style={{"--r":`${i*45}deg`} as React.CSSProperties}/>)}
   </span>
   <img src={photo.preview} alt={t("photoPreview")} draggable={false}
    onPointerDown={event=>{
     if(!event.isPrimary||event.button!==0||closing.current||window.visualViewport&&window.visualViewport.scale>1)return;
     reset();
     event.currentTarget.setPointerCapture(event.pointerId);
     drag.current={id:event.pointerId,x:event.clientX,y:event.clientY,last:0,time:event.timeStamp,speed:0};
    }}
    onPointerMove={move} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}/>
   {text&&<p key={photo.id}>{text}</p>}
   <button className="btn" type="button" onClick={()=>{if(!closing.current){haptics.success();onStudy()}}}>{t(studied?"wallAgain":"wallStudy")}</button>
  </div>
 </dialog>;
}
