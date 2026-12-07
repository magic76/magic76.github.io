import {useEffect,useRef,useState} from "react";
import {stopLearningSpeech} from "./learningSpeech";

/** A lesson owns one playback at a time; stale completions cannot clear a newer item. */
export function useLessonPlayback(speak:(text:string,slow:boolean)=>Promise<void>){
 const [activeId,setActiveId]=useState<string|null>(null),[error,setError]=useState(false);
 const active=useRef<string|null>(null),generation=useRef(0);
 useEffect(()=>()=>{generation.current++;if(active.current!==null)stopLearningSpeech();active.current=null},[]);
 async function toggle(id:string,text:string,slow=false){
  const token=++generation.current;
  if(active.current===id){
   active.current=null;stopLearningSpeech();setActiveId(null);return;
  }
  active.current=id;setActiveId(id);setError(false);
  try{await speak(text,slow)}catch{if(generation.current===token)setError(true)}
  finally{if(generation.current===token){active.current=null;setActiveId(null)}}
 }
 return {activeId,error,toggle};
}
