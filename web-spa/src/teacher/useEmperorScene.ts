import {createElement,use,useEffect,useState} from "react";
import type {useLiveSession} from "../live/useLiveSession";

type StoryApi=typeof import("./emperorStory");
let pending:Promise<StoryApi>|undefined;
function loadStory(){
 return pending??=import("./emperorStory").catch(error=>{pending=undefined;throw error});
}
type SceneLive=Pick<ReturnType<typeof useLiveSession>,"turns"|"state">;
type PanelProps={api:StoryApi;progress:ReturnType<StoryApi["readEmperorProgress"]>;live:SceneLive;zh:boolean;onEnd:()=>void|Promise<void>};
function EmperorScenePanel({api,progress,live,zh,onEnd}:PanelProps){
 const {turns,state}=live;
 useEffect(()=>{api.markEmperorExchange(progress,turns)},[api,progress,turns]);
 if(!api.emperorHasExchange(turns))return null;
 const choice=api.emperorConfirmedChoice(progress,turns);
 const chapter=api.emperorChapters[progress.choices.length];
 const ready=choice!==null&&!!chapter;
 const disabled=state==="speaking"||state==="ending"||state==="reporting"||state==="connecting"||state==="requesting-mic";
 return createElement("div",{className:"emperor-scene-progress",role:"group","aria-label":zh?"劇情推進":"Story progression"},
  createElement("p",{role:"status"},choice!==null&&chapter?(zh?"聖旨已確認："+chapter.decisions[choice].meaning:"Decree confirmed: "+chapter.decisions[choice].line):(zh?"可以繼續與角色討論，或結束對話確認聖旨。":"Keep discussing, or end the conversation to confirm your decree.")),
  createElement("button",{type:"button",className:"btn "+(ready?"primary":"secondary"),disabled,onClick:()=>void onEnd()},ready?(zh?"查看劇情結果":"See what happens next"):(zh?"返回劇情・確認聖旨":"Return and confirm decree"))
 );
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
   finish:(turns:SceneLive["turns"])=>api.finishEmperorExchange(progress,turns),
   panel:(live:SceneLive,onEnd:()=>void|Promise<void>)=>createElement(EmperorScenePanel,{api,progress,live,zh,onEnd})
  };
 });
 return scene;
}
