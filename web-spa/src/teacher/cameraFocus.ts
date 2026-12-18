export type CameraFocusPoint={x:number;y:number};
export type CameraFocusResult={ok:boolean;supported:boolean;mode:"continuous"|"single-shot"|"manual"|"unsupported";usedPoint:boolean;reason?:string};
export type CameraZoomCapability={supported:boolean;min:number;max:number;step:number;current:number};
export type CameraZoomResult={applied:boolean;zoom:number;hardware:boolean};

type RangeCap={min?:number;max?:number;step?:number};
type ExtendedCapabilities=MediaTrackCapabilities&{focusMode?:string[];focusDistance?:RangeCap;pointsOfInterest?:unknown;zoom?:RangeCap};
type ExtendedSettings=MediaTrackSettings&{focusMode?:string;focusDistance?:number;zoom?:number};
type ExtendedConstraintSet=MediaTrackConstraintSet&{focusMode?:string;focusDistance?:number;pointsOfInterest?:CameraFocusPoint[];zoom?:number};

function readCapabilities(track:MediaStreamTrack|null|undefined):ExtendedCapabilities|null{
 if(!track||typeof track.getCapabilities!=="function")return null;
 try{return track.getCapabilities() as ExtendedCapabilities}catch{return null}
}

function readSettings(track:MediaStreamTrack|null|undefined):ExtendedSettings|null{
 if(!track||typeof track.getSettings!=="function")return null;
 try{return track.getSettings() as ExtendedSettings}catch{return null}
}

function readFocusModes(caps:ExtendedCapabilities|null):string[]{
 return Array.isArray(caps?.focusMode)?caps.focusMode.filter((m):m is string=>typeof m==="string"):[];
}

async function tryApply(track:MediaStreamTrack,constraint:ExtendedConstraintSet):Promise<{ok:boolean;error?:string}>{
 if(typeof track.applyConstraints!=="function")return{ok:false,error:"no-applyConstraints"};
 try{
  await track.applyConstraints({advanced:[constraint]} as MediaTrackConstraints);
  return{ok:true};
 }catch(err){
  try{
   await track.applyConstraints(constraint as MediaTrackConstraints);
   return{ok:true};
  }catch(err2){
   const e=err2 instanceof Error?err2:err instanceof Error?err:null;
   return{ok:false,error:e?`${e.name}${e.message?": "+e.message:""}`:"applyConstraints-failed"};
  }
 }
}

function normalizePoint(point?:CameraFocusPoint|null):CameraFocusPoint|null{
 if(!point||!Number.isFinite(point.x)||!Number.isFinite(point.y))return null;
 return{x:Math.max(0,Math.min(1,point.x)),y:Math.max(0,Math.min(1,point.y))};
}

/** Compact hardware capability readout for real-device verification. */
export function describeCameraCapabilities(track:MediaStreamTrack|null|undefined,lensIndex?:number,lensTotal?:number):string{
 const caps=readCapabilities(track),settings=readSettings(track);
 const modes=readFocusModes(caps);
 const af=modes.length?modes.join(","):"none";
 const curAf=settings?.focusMode?`(${settings.focusMode})`:"";
 const z=caps?.zoom&&typeof caps.zoom.min==="number"&&typeof caps.zoom.max==="number"?`${caps.zoom.min.toFixed(1)}-${caps.zoom.max.toFixed(1)}x`:"digital";
 const lens=typeof lensIndex==="number"&&typeof lensTotal==="number"&&lensTotal>1?`鏡頭${lensIndex+1}/${lensTotal} · `:"";
 return `${lens}AF:${af}${curAf} · Zoom:${z}`;
}

/** List rear and front video cameras separately for multi-lens Android phones. */
export async function listCamerasByFacing():Promise<{rear:Array<{deviceId:string;label:string}>;front:Array<{deviceId:string;label:string}>}>{
 if(!navigator.mediaDevices?.enumerateDevices)return{rear:[],front:[]};
 try{
  const devices=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==="videoinput"&&Boolean(d.deviceId));
  const front=devices.filter(d=>/front|user|前|selfie/i.test(d.label)).map((d,i)=>({deviceId:d.deviceId,label:d.label||`Front ${i+1}`}));
  const rear=devices.filter(d=>!/front|user|前|selfie/i.test(d.label)).map((d,i)=>({deviceId:d.deviceId,label:d.label||`Rear ${i+1}`}));
  return{rear:rear.length?rear:devices.map((d,i)=>({deviceId:d.deviceId,label:d.label||`Camera ${i+1}`})),front};
 }catch{return{rear:[],front:[]}}
}

/** Read hardware optical/ISP zoom capability from the active video track. */
export function readCameraZoomCapability(track:MediaStreamTrack|null|undefined):CameraZoomCapability{
 const caps=readCapabilities(track),settings=readSettings(track);
 const z=caps?.zoom;
 if(z&&typeof z.min==="number"&&typeof z.max==="number"&&Number.isFinite(z.min)&&Number.isFinite(z.max)&&z.max>z.min){
  const step=typeof z.step==="number"&&z.step>0&&Number.isFinite(z.step)?z.step:.1;
  const current=typeof settings?.zoom==="number"&&Number.isFinite(settings.zoom)?Math.max(z.min,Math.min(z.max,settings.zoom)):z.min;
  return{supported:true,min:z.min,max:z.max,step,current};
 }
 return{supported:false,min:1,max:3,step:.1,current:1};
}

/** Apply native camera zoom via MediaStreamTrack constraints when supported. */
export async function applyCameraZoom(track:MediaStreamTrack|null|undefined,targetZoom:number):Promise<CameraZoomResult>{
 const cap=readCameraZoomCapability(track);
 if(!track||!cap.supported)return{applied:false,zoom:1,hardware:false};
 const clamped=Math.max(cap.min,Math.min(cap.max,Math.round(targetZoom/cap.step)*cap.step));
 const rounded=Number(clamped.toFixed(2));
 const res=await tryApply(track,{zoom:rounded});
 return{applied:res.ok,zoom:rounded,hardware:true};
}

/** Enable continuous autofocus on rear cameras when supported by the browser track. */
export async function applyContinuousFocus(track:MediaStreamTrack|null|undefined):Promise<CameraFocusResult>{
 if(!track)return{ok:false,supported:false,mode:"unsupported",usedPoint:false,reason:"no-track"};
 const caps=readCapabilities(track),modes=readFocusModes(caps);
 if(modes.includes("continuous")){
  const res=await tryApply(track,{focusMode:"continuous"});
  return{ok:res.ok,supported:true,mode:"continuous",usedPoint:false,reason:res.error};
 }
 if(modes.includes("single-shot")){
  const res=await tryApply(track,{focusMode:"single-shot"});
  return{ok:res.ok,supported:true,mode:"single-shot",usedPoint:false,reason:res.error};
 }
 // Some Android WebViews omit focusMode from getCapabilities() yet still accept continuous.
 const fallback=await tryApply(track,{focusMode:"continuous"});
 if(fallback.ok)return{ok:true,supported:true,mode:"continuous",usedPoint:false};
 return{ok:false,supported:false,mode:"unsupported",usedPoint:false,reason:fallback.error||"focusMode-unavailable"};
}

/** Trigger an explicit focus lock (optionally at a normalized point) with Android Camera2 fallbacks. */
export async function triggerCameraRefocus(track:MediaStreamTrack|null|undefined,point?:CameraFocusPoint|null):Promise<CameraFocusResult>{
 if(!track)return{ok:false,supported:false,mode:"unsupported",usedPoint:false,reason:"no-track"};
 const caps=readCapabilities(track),modes=readFocusModes(caps);
 const normalized=normalizePoint(point);
 let lastError:string|undefined;

 if(normalized&&(modes.includes("single-shot")||modes.length===0)){
  const res=await tryApply(track,{focusMode:"single-shot",pointsOfInterest:[normalized]});
  if(res.ok)return{ok:true,supported:true,mode:"single-shot",usedPoint:true};
  lastError=res.error;
 }
 if(modes.includes("single-shot")||modes.length===0){
  const res=await tryApply(track,{focusMode:"single-shot"});
  if(res.ok)return{ok:true,supported:true,mode:"single-shot",usedPoint:false};
  lastError=res.error;
 }
 // Android Camera2 HAL often omits single-shot; nudging manual -> continuous forces lens re-hunt.
 if(modes.includes("manual")&&modes.includes("continuous")){
  const dist=caps?.focusDistance,curDist=readSettings(track)?.focusDistance;
  const nudge:ExtendedConstraintSet={focusMode:"manual"};
  if(dist&&typeof dist.min==="number"&&typeof dist.max==="number"&&dist.max>dist.min){
   const span=dist.max-dist.min;
   const target=typeof curDist==="number"&&curDist>dist.min+span*.5?dist.min+span*.15:dist.min+span*.85;
   nudge.focusDistance=Number(target.toFixed(2));
  }
  const manualRes=await tryApply(track,nudge);
  if(manualRes.ok){
   await new Promise(resolve=>setTimeout(resolve,260));
   const contRes=await tryApply(track,{focusMode:"continuous"});
   if(contRes.ok)return{ok:true,supported:true,mode:"continuous",usedPoint:false};
   lastError=contRes.error;
  }else lastError=manualRes.error;
 }
 if(normalized&&modes.includes("continuous")){
  const res=await tryApply(track,{focusMode:"continuous",pointsOfInterest:[normalized]});
  if(res.ok)return{ok:true,supported:true,mode:"continuous",usedPoint:true};
  lastError=res.error;
 }
 if(modes.includes("continuous")||modes.length===0){
  const res=await tryApply(track,{focusMode:"continuous"});
  if(res.ok)return{ok:true,supported:true,mode:"continuous",usedPoint:false};
  lastError=res.error;
 }
 return{ok:false,supported:modes.length>0,mode:"unsupported",usedPoint:false,reason:lastError||"focusMode-unavailable"};
}
