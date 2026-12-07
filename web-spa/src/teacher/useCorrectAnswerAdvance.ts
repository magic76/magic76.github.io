import {useEffect,useRef} from "react";

/** Brief success feedback, then advance once. Wrong answers never schedule work. */
export const CORRECT_ANSWER_DELAY_MS=500;
export function useCorrectAnswerAdvance(correct:boolean,questionKey:string|number,advance:()=>void){
 const advanceRef=useRef(advance);
 useEffect(()=>{advanceRef.current=advance},[advance]);
 useEffect(()=>{
  if(!correct)return;
  let active=true;
  const timer=setTimeout(()=>{if(active){active=false;advanceRef.current()}},CORRECT_ANSWER_DELAY_MS);
  return ()=>{active=false;clearTimeout(timer)};
 },[correct,questionKey]);
}
