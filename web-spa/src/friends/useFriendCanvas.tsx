import {lazy,Suspense,useCallback,useEffect,useRef,useState} from "react";
import {CANVAS_TOOL,CANVAS_TOOLS,CANVAS_POLICY,EMPTY_SCENE,compileCanvasCommand,type CanvasFrame} from "./friendCanvasProtocol.mjs";
import {createCanvasPlayback} from "./friendCanvasPlayback.mjs";
import type {friendLiveMemoryConfig} from "./friendMemory";
import type {LiveToolDiagnostic} from "../lib/runtime";

const FriendCanvasView=lazy(()=>import("./FriendCanvasView").then(module=>({default:module.FriendCanvasView})));
const emptyFrame:CanvasFrame={scene:EMPTY_SCENE,duration:0,animations:[]};

export function useFriendCanvas(enabled:boolean,base:ReturnType<typeof friendLiveMemoryConfig>,english:boolean){
 const scene=useRef(EMPTY_SCENE);
 const playback=useRef<ReturnType<typeof createCanvasPlayback>|null>(null);
 const [visible,setVisible]=useState(emptyFrame);
 const [updates,setUpdates]=useState(0);
 const [received,setReceived]=useState(0);
 const [rejected,setRejected]=useState(0);
 const [connection,setConnection]=useState<"pending"|"ready"|"unavailable">("pending");
 const [model,setModel]=useState("");
 const [lastRejection,setLastRejection]=useState("");
 const [request,setRequest]=useState<"idle"|"sent"|"failed">("idle");

 const cancel=useCallback(()=>{
  playback.current?.cancel();
  if(scene.current.nodes.some(node=>node.motion!=="none")){
   scene.current={...scene.current,nodes:scene.current.nodes.map(node=>node.motion==="none"?node:{...node,motion:"none"})};
  }
  const current=scene.current;
  setVisible(frame=>frame.animations.length||frame.scene!==current?{scene:current,duration:0,animations:[]}:frame);
 },[]);
 const reset=useCallback(()=>{
  playback.current?.cancel();
  scene.current=EMPTY_SCENE;
  setVisible(emptyFrame);
  setConnection("pending");
  setModel("");
  setRequest("idle");
 },[]);
 useEffect(()=>{
  if(!enabled)return;
  window.addEventListener("crew-friend-call-interrupt",cancel);
  return()=>{
   window.removeEventListener("crew-friend-call-interrupt",cancel);
   playback.current?.cancel();
  };
 },[enabled,cancel]);

 if(!enabled)return {config:base,policy:"",view:null};
 const config={
  ...base,tools:[{functionDeclarations:[...(base.tools??[]).flatMap(group=>group.functionDeclarations),...CANVAS_TOOLS.flatMap(group=>group.functionDeclarations)]}],
  onMemorySessionStart:()=>{
   base.onMemorySessionStart();
   reset();
   setLastRejection("");
   setUpdates(0);setReceived(0);setRejected(0);
  },
  onToolDiagnostics:(event:LiveToolDiagnostic)=>{
   if(event.event!=="setup-ack")return;
   reset();
   setModel(event.model);
   setConnection(event.tools.includes(CANVAS_TOOL)?"ready":"unavailable");
  },
  onToolsUnavailable:()=>setConnection("unavailable"),
  onToolCall:(call:Parameters<typeof base.onToolCall>[0])=>{
   if(call.name!==CANVAS_TOOL)return base.onToolCall(call);
   setReceived(n=>n+1);setRequest("idle");
   let hint="Check the action and its allowed fields.";
   const frames=compileCanvasCommand(scene.current,call.args,issue=>{hint=issue});
   if(!frames){
    setRejected(n=>n+1);
    setLastRejection(hint);
    return {ok:false,error:"invalid-canvas-command",hint,existingIds:scene.current.nodes.map(node=>node.id)};
   }
   playback.current??=createCanvasPlayback(frame=>{
    scene.current=frame.scene;
    setVisible(frame);
   });
   playback.current.play(frames);
   setUpdates(n=>n+1);
   return {ok:true,frames:frames.length,objects:frames.at(-1)?.scene.nodes.length??0};
  }
 };
 return {config,policy:CANVAS_POLICY,cancel,reset,view:(send:(sequence:boolean)=>boolean,ready:boolean)=>
  <Suspense fallback={null}>
   <FriendCanvasView scene={visible.scene} animations={visible.animations} updates={updates} english={english} received={received} rejected={rejected}
    connection={connection} model={model} lastRejection={lastRejection} request={request} canTest={ready&&connection==="ready"}
    onTest={()=>setRequest(send(false)?"sent":"failed")} onSequenceTest={()=>setRequest(send(true)?"sent":"failed")}/>
  </Suspense>};
}
