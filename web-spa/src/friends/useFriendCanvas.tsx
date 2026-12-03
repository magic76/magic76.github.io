import {useRef,useState} from "react";
import {CANVAS_TOOL,CANVAS_TOOLS,CANVAS_POLICY,EMPTY_SCENE,applyCanvasPatch,type CanvasScene} from "./friendCanvasProtocol.mjs";
import {FriendCanvasView} from "./FriendCanvasView";
import type {friendLiveMemoryConfig} from "./friendMemory";
import type {LiveToolDiagnostic} from "../lib/runtime";

export function useFriendCanvas(enabled:boolean,base:ReturnType<typeof friendLiveMemoryConfig>,english:boolean){
 const scene=useRef<CanvasScene>(EMPTY_SCENE);
 const [visible,setVisible]=useState<CanvasScene>(EMPTY_SCENE);
 const [updates,setUpdates]=useState(0);
 const [received,setReceived]=useState(0);
 const [rejected,setRejected]=useState(0);
 const [connection,setConnection]=useState<"pending"|"ready"|"unavailable">("pending");
 const [model,setModel]=useState("");
 const [request,setRequest]=useState<"idle"|"sent"|"failed">("idle");
 if(!enabled)return {config:base,policy:"",view:null};
 const config={
  ...base,tools:[{functionDeclarations:[...(base.tools??[]).flatMap(group=>group.functionDeclarations),...CANVAS_TOOLS.flatMap(group=>group.functionDeclarations)]}],
  onMemorySessionStart:()=>{
   base.onMemorySessionStart();scene.current=EMPTY_SCENE;setVisible(EMPTY_SCENE);
   setUpdates(0);setReceived(0);setRejected(0);setConnection("pending");setModel("");setRequest("idle");
  },
  onToolDiagnostics:(event:LiveToolDiagnostic)=>{
   if(event.event!=="setup-ack")return;
   setModel(event.model);
   setConnection(event.tools.includes(CANVAS_TOOL)?"ready":"unavailable");
  },
  onToolsUnavailable:()=>setConnection("unavailable"),
  onToolCall:(call:Parameters<typeof base.onToolCall>[0])=>{
   if(call.name!==CANVAS_TOOL)return base.onToolCall(call);
   setReceived(n=>n+1);setRequest("idle");
   const next=applyCanvasPatch(scene.current,call.args);
   if(!next){setRejected(n=>n+1);return {ok:false,error:"invalid-canvas-patch",hint:"Use action replace with valid nodes, numeric x 0–320, y 0–180, size 12–120, and allowed kinds."}}
   scene.current=next;setVisible(next);setUpdates(n=>n+1);
   return {ok:true,objects:next.nodes.length};
  }
 };
 return {config,policy:CANVAS_POLICY,view:(send:()=>boolean,ready:boolean)=>
  <FriendCanvasView scene={visible} updates={updates} english={english} received={received} rejected={rejected}
   connection={connection} model={model} request={request} canTest={ready&&connection==="ready"}
   onTest={()=>setRequest(send()?"sent":"failed")}/>};
}
