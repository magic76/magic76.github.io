import {learningStorageKey,type LearningLanguageCode} from "./learningLanguages";

// The arc starts tangent to the drag. More momentum means a shorter flight.
export function swipeFrames(x:number,y:number,direction:number,width:number,slope:number){
 const distance=Math.max(width*.7,width-direction*x);
 return Array.from({length:25},(_,i)=>{
  const t=i/24,angle=t*Math.PI;
  const dx=distance*((1-Math.cos(angle))*.5+.22*Math.sin(angle)*(1-t));
  const dy=slope*dx*(1-t)-Math.min(240,width*.54)*Math.sin(angle)*Math.min(1,t*3)**2;
  return {transform:`translate3d(${x+direction*dx}px,${y+dy}px,0) rotate(${x*.045+direction*115*t}deg)`,opacity:Math.min(1,(1-t)*3)};
 });
}

// A single in-memory undo. Never overwrite newer practice in another tab.
export function saveRating(language:LearningLanguageCode,write:()=>void){
 const keys=["crew_teacher_vocab_progress_v1","crew_teacher_vocab_today_v1","crew_teacher_placement_v2","crew_vocab_score"].map(k=>learningStorageKey(k,language));
 if(language==="en")keys.push("crew_vocab_today");
 const read=()=>keys.map(key=>localStorage.getItem(key));
 const before=read();
 const restore=()=>before.forEach((value,i)=>value===null?localStorage.removeItem(keys[i]):localStorage.setItem(keys[i],value));
 try{write()}catch(error){restore();throw error}
 const after=read();
 return ()=>{
  if(read().some((value,i)=>value!==after[i]))return false;
  restore();
  return true;
 };
}
