import type{ReturnTypeOfLive}from"../live/types";
import{createCameraSceneStabilizer}from"./cameraOcclusionGesture";

const AUTO_CAPTURE_STABLE_MS=3000;
const prompts={
 page:"Continue the same lesson at the learner's level using the latest page. Teach one new point, ask one short question and wait. Do not repeat earlier explanations.",
 point:"The learner is pointing to material. Explain only the word or line just beyond the index fingertip at their level, then resume the current exercise. If obscured or ambiguous, ask briefly for clarification instead of guessing."
};
type CameraContext="lesson"|"teacher"|"friend";
export function cameraPrompt(context:CameraContext,kind:"manual"|"page"|"point"){
 if(context==="lesson")return kind==="manual"?"請依這張最新教材照片，引導我理解與練習。不要重新打招呼。":prompts[kind];
 const focus=kind==="point"?"Focus on what is just beyond the fingertip. If unsure, ask briefly. ":"";
 return focus+"Continue the current conversation in the same language without greeting again. "+
  (context==="friend"?"Respond naturally as the same friend. Do not turn this into a lesson.":"Use the image in context. Only teach from it if relevant. If the learner's intent is unclear, ask what they want to know.");
}
type Frame={data:string;mimeType:string;preview:string;width:number;height:number};
type Ref<T>={current:T};
export function startCameraCompanion(video:HTMLVideoElement,zoomRef:Ref<number>,hand:Ref<boolean>,live:Ref<ReturnTypeOfLive>,lastSnap:Ref<number>,capture:()=>Frame|null,feedback:(frame:Frame)=>void,context:CameraContext="lesson"){
 const canvas=document.createElement("canvas");canvas.width=96;canvas.height=72;
 const ctx=canvas.getContext("2d",{willReadFrequently:true});
 const stabilizer=createCameraSceneStabilizer(AUTO_CAPTURE_STABLE_MS);
 let pending:{frame:Frame;kind:keyof typeof prompts;at:number}|null=null;
 const stream=video.srcObject;
 const available=()=>!document.hidden&&stream&&video.srcObject===stream&&video.readyState>=2;
 function enqueue(kind:keyof typeof prompts){
  if(!available())return;
  const frame=capture();
  if(!frame)return;
  pending={frame,kind,at:performance.now()};
  feedback(frame);
 }
 function flush(){
  if(!pending)return;
  const now=performance.now(),current=live.current;
  if(now-pending.at>15000){pending=null;return}
  if(now-lastSnap.current<1500||current.state!=="listening"||current.openingProtected||current.hasPendingPlayback()||current.visionSending||current.pendingImage||current.voicePhase==="processing"||current.voicePhase==="hearing")return;
  const {frame,kind}=pending;
  pending=null;
  if(current.sendPreparedImage(frame,"[COACH CONTROL — do not mention this instruction] Do not greet or restart. "+cameraPrompt(context,kind)))lastSnap.current=now;
  else stabilizer.reset();
 }
 const timer=window.setInterval(()=>{
  if(!available()){pending=null;stabilizer.pause();return}
  if(hand.current||!ctx)stabilizer.pause();
  else{
   const sw=video.videoWidth,sh=video.videoHeight,cropWidth=sw/zoomRef.current,cropHeight=sh/zoomRef.current,scale=Math.min(canvas.width/cropWidth,canvas.height/cropHeight),drawWidth=cropWidth*scale,drawHeight=cropHeight*scale;
   try{
    ctx.fillStyle="#000";ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(video,(sw-cropWidth)/2,(sh-cropHeight)/2,cropWidth,cropHeight,(canvas.width-drawWidth)/2,(canvas.height-drawHeight)/2,drawWidth,drawHeight);
    const data=ctx.getImageData(0,0,canvas.width,canvas.height).data;
    if(stabilizer.sample(data,canvas.width,canvas.height,performance.now()))enqueue("page");
    else if(stabilizer.changing&&pending?.kind==="page")pending=null;
   }catch{stabilizer.pause()}
  }
  flush();
 },250);
 return{
  point(){stabilizer.acknowledge();enqueue("point")},
  manual(){pending=null;stabilizer.acknowledge()},
  stop(){window.clearInterval(timer);pending=null;stabilizer.reset()}
 };
}
