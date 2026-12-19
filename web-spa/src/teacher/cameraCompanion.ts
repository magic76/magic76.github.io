import type{ReturnTypeOfLive}from"../live/types";

const prompts={
 point:"The learner is pointing to material. Explain only the word or line just beyond the index fingertip at their level, then resume the current exercise. If obscured or ambiguous, ask briefly for clarification instead of guessing."
};
type CameraContext="lesson"|"teacher"|"friend";
export function cameraPrompt(context:CameraContext,kind:"manual"|"point"){
 if(context==="lesson")return kind==="manual"?"請依這張最新教材照片，引導我理解與練習。不要重新打招呼。":prompts[kind];
 const focus=kind==="point"?"Focus on what is just beyond the fingertip. If unsure, ask briefly. ":"";
 return focus+"Continue the current conversation in the same language without greeting again. "+
  (context==="friend"?"Respond naturally as the same friend. Do not turn this into a lesson.":"Use the image in context. Only teach from it if relevant. If the learner's intent is unclear, ask what they want to know.");
}
type Frame={data:string;mimeType:string;preview:string;width:number;height:number};
type Ref<T>={current:T};
// Only an explicit pointing gesture can queue a frame; idle preview never samples or captures.
export function startCameraCompanion(video:HTMLVideoElement,live:Ref<ReturnTypeOfLive>,lastSnap:Ref<number>,capture:()=>Frame|null,feedback:(frame:Frame)=>void,context:CameraContext="lesson"){
 let pending:{frame:Frame;at:number}|null=null,timer:number|null=null,stopped=false;
 const stream=video.srcObject;
 const available=()=>!stopped&&!document.hidden&&stream&&video.srcObject===stream&&video.readyState>=2;
 function cancel(){
  pending=null;
  if(timer!==null){window.clearTimeout(timer);timer=null}
 }
 function flush(){
  timer=null;
  if(!pending)return;
  const now=performance.now(),current=live.current;
  if(!available()||now-pending.at>15000){cancel();return}
  if(now-lastSnap.current<1500||current.state!=="listening"||current.openingProtected||current.hasPendingPlayback()||current.visionSending||current.pendingImage||current.voicePhase==="processing"||current.voicePhase==="hearing"){
   timer=window.setTimeout(flush,250);
   return;
  }
  const {frame}=pending;
  pending=null;
  if(current.sendPreparedImage(frame,"[COACH CONTROL — do not mention this instruction] Do not greet or restart. "+cameraPrompt(context,"point"))){lastSnap.current=now;feedback(frame)}
 }
 return{
  point(){
   if(!available())return;
   const frame=capture();
   if(!frame)return;
   pending={frame,at:performance.now()};
   if(timer===null)flush();
  },
  manual:cancel,
  stop(){stopped=true;cancel()}
 };
}
