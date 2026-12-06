import type {FortuneReading} from "./types";

// Only the active calculation is retained in memory for chapter navigation and Live.
// A reload or a new calculation cannot reopen a saved free report.
let current:FortuneReading|null=null;
export function setCurrentFortuneReading(reading:FortuneReading|null){current=reading}
export function readCurrentFortuneReading(id:string|null){return id&&current?.id===id?current:null}
export function premiumHref(id?:string,chapter?:string){
 const q=new URLSearchParams();if(id)q.set("history",id);if(id&&chapter)q.set("chapter",chapter);
 return "/fortune/premium"+(q.size?"?"+q.toString():"");
}
