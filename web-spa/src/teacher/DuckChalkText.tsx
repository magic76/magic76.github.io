import "./duckChalk.css";
import type {ReactElement} from "react";
import {chalkSpans} from "./duckChalk";

/** Keep the full sentence readable; only the syllabus phrases receive chalk ink. */
export function DuckChalkText({text,phrases,quiz=false}:{text:string;phrases:string[];quiz?:boolean}){
  if(quiz)return text; // A highlighted correct option would give away the answer.
  const spans=chalkSpans(text,phrases).sort((a,b)=>a.start-b.start);
  if(!spans.length)return text;
  const parts:(string|ReactElement)[]=[];
  let offset=0;
  for(const {start,end,color} of spans){
    if(start>offset)parts.push(text.slice(offset,start));
    const tone=color==="#82f3da"?"mint":color==="#ffb9d4"?"rose":"gold";
    parts.push(<mark key={start} className="duck-chalk-highlight" data-tone={tone}>{text.slice(start,end)}</mark>);
    offset=end;
  }
  if(offset<text.length)parts.push(text.slice(offset));
  return <>{parts}</>;
}
