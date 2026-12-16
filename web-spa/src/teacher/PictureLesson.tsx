import {useEffect,useState} from "react";
import "./pictureLesson.css";

import {pictureLesson} from "./pictureLessonData";

export function PictureLesson({compact}:{compact:boolean}){
 const [focus,setFocus]=useState(-1);
 useEffect(()=>{const onFocus=(event:Event)=>{const value=(event as CustomEvent<unknown>).detail;if(typeof value==="number"&&Number.isInteger(value)&&value>=0&&value<pictureLesson.regions.length)setFocus(value)};window.addEventListener("koolo:picture-focus",onFocus);return()=>window.removeEventListener("koolo:picture-focus",onFocus)},[]);
 const [expanded,setExpanded]=useState(true);
 const region=pictureLesson.regions[focus];
 return <section className="picture-lesson" hidden={compact} aria-label="Picture speaking practice">
  <button type="button" onClick={()=>setExpanded(!expanded)} aria-expanded={expanded}>看圖說英文 · Picture speaking <span aria-hidden="true">{expanded?"−":"+"}</span></button>
  {expanded&&<svg viewBox="0 0 600 360" role="img" aria-label="A room with a window, lamp, book and cup on a table, and a cat under the table">
   <rect width="600" height="360" fill="#f0e9f8"/><rect y="285" width="600" height="75" fill="#d2b5a0"/>
   <rect x="110" y="35" width="110" height="100" rx="4" fill="#b9dcf2" stroke="#fff" strokeWidth="8"/><path d="M165 38v94M113 85h104" stroke="#fff" strokeWidth="5"/>
   <path d="M322 185v-60m-30 0h60l-15-35h-30z" fill="#efd58d" stroke="#8c769e" strokeWidth="5"/>
   <path d="M125 218h380v20H125zM155 238v80m320-80v80" fill="#bc8f6c" stroke="#8e684d" strokeWidth="8"/>
   <path d="M340 194h75v23h-75z" fill="#8573c3" stroke="#fff" strokeWidth="2"/><path d="M428 182h32v32h-32zM460 188q20 0 10 19h-10" fill="#e89987" stroke="#fff" strokeWidth="3"/>
   <path d="M190 282q-5-32 24-33l8-18 13 18 15-17 8 20q30 14 21 42h-89z" fill="#d68e61"/><circle cx="226" cy="270" r="3"/><circle cx="253" cy="270" r="3"/><path d="M278 285q30 5 23-25" fill="none" stroke="#d68e61" strokeWidth="9"/>
   {region&&<rect x={region.x} y={region.y} width={region.w} height={region.h} rx="12" fill="none" stroke="#7950cf" strokeWidth="6" strokeDasharray="10 5"/>}
  </svg>}
 </section>;
}
