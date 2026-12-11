import {use,useState} from "react";

type StoryApi=typeof import("./emperorStory");
let pending:Promise<StoryApi>|undefined;
function loadStory(){
 return pending??=import("./emperorStory").catch(error=>{pending=undefined;throw error});
}
/** Ordinary calls never load the story or touch story storage. */
export function useEmperorScene(chapter:string|null,target:string,eligible:boolean,zh:boolean){
 const api=chapter!==null&&target==="英文"&&eligible?use(loadStory()):null;
 const [scene]=useState(()=>{
  if(!api)return null;
  const progress=api.readEmperorProgress();
  if(chapter!==String(progress.choices.length))return null;
  const context=api.emperorContext(progress);
  if(!context)return null;
  return {
   npc:zh?context.chapter.npc.zh:context.chapter.npc.en,
   scope:progress.choices,
   url:api.EMPEROR_STORY_URL,
   opening:context.chapter.question+" — Deliver this question in character in English, then wait for the emperor’s reply.",
   policy:(level:string)=>api.emperorPolicy(context,level),
   mark:(turns:Parameters<StoryApi["markEmperorExchange"]>[1])=>api.markEmperorExchange(progress,turns)
  };
 });
 return scene;
}
