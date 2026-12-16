import {useState} from "react";
import livingRoom from "./images/living-room.webp";
import "./pictureLesson.css";

export function PictureLesson({compact}:{compact:boolean}){
 const [expanded,setExpanded]=useState(true);
 return <section className="picture-lesson" hidden={compact} aria-label="Picture speaking practice">
  <button type="button" onClick={()=>setExpanded(!expanded)} aria-expanded={expanded}>看圖說英文 · Picture speaking <span aria-hidden="true">{expanded?"−":"+"}</span></button>
  {expanded&&<img src={livingRoom} alt="A living room with a cup and book on a coffee table, an orange cat beneath it, a sofa, window and floor lamp"/>}
 </section>;
}
