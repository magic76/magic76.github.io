import {lazy,Suspense,useCallback,useEffect,useRef,useState} from "react";
import {CANVAS_TOOL,CANVAS_TOOLS,CANVAS_POLICY,EMPTY_SCENE,compileCanvasCommand,CAFE_SCENE,CAFE_TOOLS,CAFE_POLICY,compileCafeCommand,cafeSummary,type CanvasFrame} from "./friendCanvasProtocol.mjs";
import {createCanvasPlayback,createCanvasReview,type CanvasReviewJob} from "./friendCanvasPlayback.mjs";
import type {friendLiveMemoryConfig} from "./friendMemory";
import type {LiveToolDiagnostic} from "../lib/runtime";

const FriendCanvasView=lazy(()=>import("./FriendCanvasView").then(module=>({default:module.FriendCanvasView})));
const emptyFrame:CanvasFrame={scene:EMPTY_SCENE,duration:0,animations:[]};
const testPrompt=(sequence:boolean,theater:boolean)=>theater ? (sequence ? "\n[CAFE TEST] Call update_friend_canvas now with action react and mood shocked; preserve the order. Then respond naturally." : "\n[CAFE TEST] Call update_friend_canvas now with action set_order, one latte and one cake, mood happy. Then respond naturally.") : "\n[CANVAS LAB TEST] Call update_friend_canvas now. "+(sequence?"Use action sequence with 3 steps to act out a build failing, succeeding, then failing again. Use stable IDs and animate at least one character. Send all steps in one tool call.":"Actually draw a small house, a cat and a sun with action replace.")+" Then respond naturally.";

export function useFriendCanvas(enabled:boolean,base:ReturnType<typeof friendLiveMemoryConfig>,english:boolean){
 const theater=enabled&&new URLSearchParams(window.location.search).get("theater")==="1";
 const initialScene=theater?CAFE_SCENE:EMPTY_SCENE;
 const scene=useRef(initialScene);
 const openingTaken=useRef(false);
 const playback=useRef<ReturnType<typeof createCanvasPlayback>|null>(null);
 const [visible,setVisible]=useState<CanvasFrame>(()=>({...emptyFrame,scene:initialScene}));
 const [updates,setUpdates]=useState(0);
 const [received,setReceived]=useState(0);
 const [rejected,setRejected]=useState(0);
 const [connection,setConnection]=useState<"pending"|"ready"|"unavailable">("pending");
 const [model,setModel]=useState("");
 const [lastRejection,setLastRejection]=useState("");
 const [request,setRequest]=useState<"idle"|"sent"|"failed">("idle");
 const review=useRef<ReturnType<typeof createCanvasReview>|null>(null);
 review.current??=createCanvasReview();
 const [reviewJob,setReviewJob]=useState<CanvasReviewJob|null>(null);
 const [reviewStatus,setReviewStatus]=useState("");
 const cancelReview=useCallback(()=>{
  review.current?.cancel();
  setReviewJob(null);
  setReviewStatus("");
 },[]);
 const completeTurn=useCallback(()=>{
  const job=review.current?.completeTurn()??null;
  setReviewJob(job);
 },[]);

 const cancel=useCallback(()=>{
  cancelReview();
  playback.current?.cancel();
  if(scene.current.nodes.some(node=>node.motion!=="none")){
   scene.current={...scene.current,nodes:scene.current.nodes.map(node=>node.motion==="none"?node:{...node,motion:"none"})};
  }
  const current=scene.current;
  setVisible(frame=>frame.animations.length||frame.scene!==current?{scene:current,duration:0,animations:[]}:frame);
 },[cancelReview]);
 const reset=useCallback(()=>{
  cancelReview();
  playback.current?.cancel();
  scene.current=initialScene;
  setVisible({...emptyFrame,scene:initialScene});
  setConnection("pending");
  setModel("");
  setRequest("idle");
 },[cancelReview,initialScene]);
 useEffect(()=>{
  if(!enabled)return;
  window.addEventListener("crew-friend-call-interrupt",cancel);
  return()=>{
   window.removeEventListener("crew-friend-call-interrupt",cancel);
   playback.current?.cancel();
   review.current?.cancel();
  };
 },[enabled,cancel]);

 if(!enabled)return {config:base,policy:"",view:null};
 const config={
  ...base,tools:[{functionDeclarations:[...(base.tools??[]).flatMap(group=>group.functionDeclarations),...(theater?CAFE_TOOLS:CANVAS_TOOLS).flatMap(group=>group.functionDeclarations)]}],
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
   const frames=theater?compileCafeCommand(scene.current,call.args,issue=>{hint=issue}):compileCanvasCommand(scene.current,call.args,issue=>{hint=issue});
   if(!frames){
    setRejected(n=>n+1);
    setLastRejection(hint);
    return {ok:false,error:"invalid-canvas-command",hint,existingIds:scene.current.nodes.map(node=>node.id)};
   }
   playback.current??=createCanvasPlayback(frame=>{
    scene.current=frame.scene;
    setVisible(frame);
   });
   const finalFrame=frames.at(-1);
   if(finalFrame&&!theater){
    setReviewJob(null);
    review.current?.queue(scene.current,finalFrame.scene,Date.now()+frames.reduce((ms,frame)=>ms+frame.duration,0)+100);
   }
   playback.current.play(frames);
   setUpdates(n=>n+1);
   return {ok:true,frames:frames.length,objects:finalFrame?.scene.nodes.length??0,...(theater&&finalFrame?cafeSummary(finalFrame.scene):{})};
  }
 };
 return {config,theater,policy:theater?CAFE_POLICY:CANVAS_POLICY,cancel,reset,completeTurn,takeOpening:()=>{
  if(openingTaken.current)return false;
  openingTaken.current=true;return true;
 },view:(send:(prompt:string)=>boolean,ready:boolean,sendReview:(image:unknown,prompt:string)=>boolean,reviewReady:boolean,prefill:(value:string)=>boolean)=>
  <Suspense fallback={null}>
   <FriendCanvasView theater={theater} scene={visible.scene} animations={visible.animations} updates={updates} english={english} received={received} rejected={rejected}
    connection={connection} model={model} lastRejection={lastRejection} request={request} canTest={ready&&connection==="ready"}
    reviewJob={reviewJob} reviewReady={reviewReady&&connection==="ready"} reviewStatus={reviewStatus}
    canInspire={ready&&connection==="ready"} onInspiration={prefill}
    onReview={(job,image)=>{
     if(!review.current?.isCurrent(job))return;
     const sent=!!image&&sendReview(image,"[CANVAS SELF-REVIEW "+job.round+"/2] This is a screenshot of YOUR current rendered canvas, not a new user photo or request. Compare it with the most recent drawing request. If a meaningful visual error exists, use update_friend_canvas with stable IDs to correct only that error. Do not redraw for its own sake. Do not restart the conversation, narrate the review or ask a new question. If already correct, make no tool call. This is an internal review; preserve the selected conversation language.");
     if(review.current.finish(job,sent)){
      setReviewJob(null);
      setReviewStatus((english?"Review ":"回看 ")+job.round+"/2 · "+(sent?(english?"sent":"已送出"):(english?"stopped":"已停止")));
     }
    }}
    onTest={()=>{cancelReview();setRequest(send(testPrompt(false,theater))?"sent":"failed")}} onSequenceTest={()=>{cancelReview();setRequest(send(testPrompt(true,theater))?"sent":"failed")}}/>
  </Suspense>};
}
