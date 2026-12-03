import {useRef,useState} from "react";
import {CANVAS_TOOL,CANVAS_TOOLS,CANVAS_POLICY,EMPTY_SCENE,applyCanvasPatch,type CanvasScene} from "./friendCanvasProtocol.mjs";
import {FriendCanvasView} from "./FriendCanvasView";
import type {friendLiveMemoryConfig} from "./friendMemory";

export function useFriendCanvas(enabled:boolean,base:ReturnType<typeof friendLiveMemoryConfig>,english:boolean){
 const scene=useRef<CanvasScene>(EMPTY_SCENE);
 const [visible,setVisible]=useState<CanvasScene>(EMPTY_SCENE);
 const [updates,setUpdates]=useState(0);
 if(!enabled)return {config:base,policy:"",view:null};
 const config={
  ...base,tools:[...(base.tools??[]),...CANVAS_TOOLS],
  onMemorySessionStart:()=>{base.onMemorySessionStart();scene.current=EMPTY_SCENE;setVisible(EMPTY_SCENE);setUpdates(0)},
  onToolCall:(call:Parameters<typeof base.onToolCall>[0])=>{
   if(call.name!==CANVAS_TOOL)return base.onToolCall(call);
   const next=applyCanvasPatch(scene.current,call.args);
   if(!next)return {ok:false,error:"invalid-canvas-patch"};
   scene.current=next;setVisible(next);setUpdates(n=>n+1);
   return {ok:true,objects:next.nodes.length};
  }
 };
 return {config,policy:CANVAS_POLICY,view:<FriendCanvasView scene={visible} updates={updates} english={english}/>};
}
