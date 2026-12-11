import {useRef,useState,type PointerEvent,type ReactNode} from "react";
import {useTranslation} from "react-i18next";

/** The main button still owns tap/keyboard actions; only a real drag changes mode. */
export function SpeechModeSlider({manual,onChange,label,children}:{manual:boolean;onChange:(manual:boolean)=>boolean;label:string;children:ReactNode}){
 const {t}=useTranslation("voice");
 const [offset,setOffset]=useState<number|null>(null);
 const gesture=useRef<{id:number;start:number;dragged:boolean}|null>(null),suppressClick=useRef(false);
 const other=manual?"controls.speechAutomatic":"controls.speechManual";
 const choose=(next:boolean)=>{if(next!==manual&&onChange(next)){try{navigator.vibrate?.(12)}catch{/* optional device feedback */}}};
 const down=(event:PointerEvent<HTMLDivElement>)=>{
  if(!event.isPrimary||event.button!==0||!(event.target instanceof Element))return;
  suppressClick.current=false;
  const target=event.target.closest<HTMLButtonElement>("[data-primary-action]");
  if(!target||target.disabled)return;
  gesture.current={id:event.pointerId,start:event.clientX,dragged:false};
  target.setPointerCapture(event.pointerId);
 };
 const move=(event:PointerEvent<HTMLDivElement>)=>{
  const g=gesture.current;if(!g||g.id!==event.pointerId)return;
  const delta=event.clientX-g.start;
  if(!g.dragged&&Math.abs(delta)<8)return;
  g.dragged=true;suppressClick.current=true;
  const max=event.currentTarget.clientWidth/2;
  setOffset(Math.max(0,Math.min(1,(manual?-delta:delta)/Math.max(1,max))));
 };
 const finish=(event:PointerEvent<HTMLDivElement>,cancel=false)=>{
  const g=gesture.current;if(!g||g.id!==event.pointerId)return;
  gesture.current=null;setOffset(null);
  if(cancel||!g.dragged)return;
  const delta=event.clientX-g.start;
  const threshold=event.currentTarget.clientWidth*.22;
  if(manual&&delta<=-threshold)choose(false);
  else if(!manual&&delta>=threshold)choose(true);
 };
 return <div className="teacher-speech-slider" role="group" aria-label={t("controls.speechMode")} data-manual={manual} data-dragging={offset!==null} data-near-target={offset!==null&&offset>.65}
  onPointerDown={down} onPointerMove={move} onPointerUp={event=>finish(event)} onPointerCancel={event=>finish(event,true)} onLostPointerCapture={event=>finish(event,true)}
  onClickCapture={event=>{if(suppressClick.current&&event.detail!==0){suppressClick.current=false;event.preventDefault();event.stopPropagation()}}}
  onKeyDown={event=>{if(event.key==="ArrowLeft"||event.key==="ArrowRight"){event.preventDefault();choose(event.key==="ArrowRight")}}}>
  <svg className="teacher-speech-rail" viewBox="0 0 144 66" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d={manual?"M36 11 C62 11 82 1 108 1 C127 1 143 14 143 33 C143 52 127 65 108 65 C82 65 62 55 36 55 C23 55 13 45 13 33 C13 21 23 11 36 11 Z":"M36 1 C62 1 82 11 108 11 C121 11 131 21 131 33 C131 45 121 55 108 55 C82 55 62 65 36 65 C17 65 1 52 1 33 C1 14 17 1 36 1 Z"}/></svg>
  <button type="button" className="teacher-speech-other" onClick={()=>choose(!manual)} aria-label={t(other)} title={t(other)}>
   <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">{manual?<path d="M3 10v4M7 6v12M12 3v18M17 6v12M21 10v4"/>:<><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8"/></>}</svg>
  </button>
  <div className="teacher-speech-main" style={offset===null?undefined:{left:`${manual?75-50*offset:25+50*offset}%`}}>{children}</div>
  <span className="teacher-speech-label" aria-hidden="true">{offset!==null&&offset>=.44?t(other):label}</span>
 </div>;
}
