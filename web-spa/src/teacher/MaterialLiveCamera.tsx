import {Arrow} from "../components/Arrow";
import{useCallback,useEffect,useRef,useState,type Dispatch,type SetStateAction,type TouchEvent as ReactTouchEvent}from"react";
import{useTranslation}from"react-i18next";
import type{ReturnTypeOfLive}from"../live/types";
import{readLensInfo,applyHardwareZoom,refocusLens,type LensInfo}from"./cameraLensControls";
import{createCameraOcclusionDetector,createCameraSceneStabilizer,createOcclusionGestureTracker,cameraGestureForDuration}from"./cameraOcclusionGesture";
import{useCameraHandPointer}from"./useCameraHandPointer";
import{CameraHandPointerOverlay}from"./CameraHandPointerOverlay";
const ICON={viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:2,strokeLinecap:"round",strokeLinejoin:"round","aria-hidden":true} as const;
const FRAME_INTERVAL_MS=3500;
function capture(video:HTMLVideoElement,fullFrame=false,zoom=1){
 const sw=video.videoWidth,sh=video.videoHeight,vw=video.clientWidth,vh=video.clientHeight;
 if(!sw||!sh||(!fullFrame&&(!vw||!vh)))return null;
 // Match the cover preview by default; full-screen companion mode preserves the full page.
 const ratio=fullFrame?sw/sh:vw/vh;
 const cropWidth=(fullFrame?sw:Math.min(sw,sh*ratio))/Math.max(1,zoom),cropHeight=(fullFrame?sh:Math.min(sh,sw/ratio))/Math.max(1,zoom);
 const scale=Math.min(1,960/Math.max(cropWidth,cropHeight));
 const canvas=document.createElement("canvas");
 canvas.width=Math.max(1,Math.round(cropWidth*scale));
 canvas.height=Math.max(1,Math.round(cropHeight*scale));
 const ctx=canvas.getContext("2d");if(!ctx)return null;
 ctx.drawImage(video,(sw-cropWidth)/2,(sh-cropHeight)/2,cropWidth,cropHeight,0,0,canvas.width,canvas.height);
 const preview=canvas.toDataURL("image/jpeg",.66);
 return{data:preview.split(",")[1],mimeType:"image/jpeg",preview,width:canvas.width,height:canvas.height};
}
// Capture only on an explicit attachment gesture, not on a timer.
async function captureAttachment(video:HTMLVideoElement){
 const w=video.videoWidth,h=video.videoHeight;if(!w||!h)return null;
 // The shared preview is always 16:9, with a centered cover crop.
 const ratio=16/9,cropWidth=Math.min(w,h*ratio),cropHeight=Math.min(h,w/ratio);
 const scale=Math.min(1,1600/Math.max(cropWidth,cropHeight)),canvas=document.createElement("canvas");
 canvas.width=Math.max(1,Math.round(cropWidth*scale));canvas.height=Math.max(1,Math.round(cropHeight*scale));
 const ctx=canvas.getContext("2d");if(!ctx)return null;
 ctx.drawImage(video,(w-cropWidth)/2,(h-cropHeight)/2,cropWidth,cropHeight,0,0,canvas.width,canvas.height);
 return await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,"image/jpeg",.84));
}
export function MaterialLiveCamera({live,expanded,setExpanded,shared=false,onClose,onGallery,friendMode=false}:{live:ReturnTypeOfLive;expanded:boolean;setExpanded:Dispatch<SetStateAction<boolean>>;shared?:boolean;onClose?:()=>void;onGallery?:()=>void;friendMode?:boolean}){
 const{t}=useTranslation(["lesson","teacher","voice"]);
 const videoRef=useRef<HTMLVideoElement>(null),streamRef=useRef<MediaStream|null>(null),lockedFrame=useRef<ReturnType<typeof capture>>(null);
 const [active,setActive]=useState(false),[paused,setPaused]=useState(false),[locked,setLocked]=useState(false),[requesting,setRequesting]=useState(false);
 const [still,setStill]=useState(""),[hintVisible,setHintVisible]=useState(false),[lens,setLens]=useState<LensInfo>({hardwareZoom:false,maxZoom:3,focusModes:[]}),[focusRing,setFocusRing]=useState<{x:number;y:number;id:number}|null>(null),[error,setError]=useState(""),[attaching,setAttaching]=useState(false),[gestureEnabled,setGestureEnabled]=useState(false),[gestureFeedback,setGestureFeedback]=useState<"speak"|"look"|"ambiguous"|null>(null),[zoom,setZoom]=useState(1),[handPointerEnabled,setHandPointerEnabled]=useState(false);
 const autoOpened=useRef(false),requestVersion=useRef(0),attachmentBusy=useRef(false),occludedRef=useRef(false),feedbackTimer=useRef<number|null>(null),liveRef=useRef(live),zoomRef=useRef(1),pinchStart=useRef<{distance:number;zoom:number}|null>(null),gestureActionRef=useRef<(durationMs:number)=>void>(()=>{}),autoPhotoRef=useRef<()=>void>(()=>{}),cameraFrameRef=useRef<HTMLDivElement>(null),handTargetRefs=useRef<Record<string,HTMLButtonElement|null>>({}),hardwareZoomRef=useRef(false),focusTimer=useRef<number|null>(null),pinchUsed=useRef(false);
 const {state,sendVideoFrame}=live;
 const connected=state==="listening"||state==="speaking";
 const getHandTarget=useCallback((target:"look"|"speak")=>handTargetRefs.current[target]??null,[]);
 const handPointer=useCameraHandPointer({enabled:handPointerEnabled&&gestureEnabled&&active&&!paused&&!locked&&connected,videoRef,frameRef:cameraFrameRef,zoomRef,targetRef:getHandTarget,onAction:target=>{if(target==="look")snap();else gestureActionRef.current(1000)}});
 const resetHandPointer=handPointer.reset;
 const digitalZoom=()=>hardwareZoomRef.current?1:zoomRef.current;
 const setZoomLevel=(value:number)=>{const next=Math.max(1,Math.min(lens.maxZoom,Math.round(value*4)/4));zoomRef.current=next;setZoom(next);if(hardwareZoomRef.current)void applyHardwareZoom(streamRef.current,next).then(ok=>{if(!ok&&hardwareZoomRef.current){hardwareZoomRef.current=false;setLens(l=>({...l,hardwareZoom:false}))}})};
 const onCameraTouchStart=(event:ReactTouchEvent<HTMLDivElement>)=>{if(!active)return;if(event.touches.length!==2){pinchUsed.current=false;return}pinchUsed.current=true;const[a,b]=Array.from(event.touches);pinchStart.current={distance:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY),zoom:zoomRef.current}};
 const onCameraTouchMove=(event:ReactTouchEvent<HTMLDivElement>)=>{const start=pinchStart.current;if(!active||event.touches.length!==2||!start)return;event.preventDefault();const[a,b]=Array.from(event.touches),distance=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);if(start.distance>0)setZoomLevel(start.zoom*distance/start.distance)};
 const onCameraTouchEnd=(event:ReactTouchEvent<HTMLDivElement>)=>{if(event.touches.length<2)pinchStart.current=null};
 useEffect(()=>{liveRef.current=live},[live]);
 useEffect(()=>{if(!gestureEnabled){setHintVisible(false);return}setHintVisible(true);const timer=window.setTimeout(()=>setHintVisible(false),5000);return()=>window.clearTimeout(timer)},[gestureEnabled]);
 const tapRefocus=(event:{clientX:number;clientY:number;currentTarget:HTMLElement})=>{
  if(pinchUsed.current){pinchUsed.current=false;return}
  if(!active||locked||!lens.focusModes.includes("single-shot"))return;
  const rect=event.currentTarget.getBoundingClientRect();
  setFocusRing({x:event.clientX-rect.left,y:event.clientY-rect.top,id:Date.now()});
  if(focusTimer.current!==null)window.clearTimeout(focusTimer.current);
  focusTimer.current=window.setTimeout(()=>{setFocusRing(null);focusTimer.current=null},900);
  void refocusLens(streamRef.current,lens.focusModes);
 };
 const closeShared=()=>{stopCamera();onClose?.()};
 useEffect(()=>{
  if(!expanded&&!gestureEnabled)return;
  const onKeyDown=(event:KeyboardEvent)=>{if(event.key!=="Escape")return;if(gestureEnabled){setGestureEnabled(false);setGestureFeedback(null)}if(expanded)setExpanded(false)};
  window.addEventListener("keydown",onKeyDown);
  return()=>window.removeEventListener("keydown",onKeyDown);
 },[expanded,gestureEnabled,setExpanded]);
 const stopCamera=useCallback(()=>{
  requestVersion.current++;
  streamRef.current?.getTracks().forEach(t=>t.stop());streamRef.current=null;
  setRequesting(false);setAttaching(false);setGestureEnabled(false);setGestureFeedback(null);setHandPointerEnabled(false);resetHandPointer();occludedRef.current=false;
  pinchStart.current=null;zoomRef.current=1;setZoom(1);hardwareZoomRef.current=false;setLens({hardwareZoom:false,maxZoom:3,focusModes:[]});setFocusRing(null);
  if(feedbackTimer.current!==null){window.clearTimeout(feedbackTimer.current);feedbackTimer.current=null}
  if(videoRef.current)videoRef.current.srcObject=null;
  lockedFrame.current=null;setActive(false);setLocked(false);setPaused(false);setStill("");setExpanded(false);
 },[setExpanded,resetHandPointer]);
 useEffect(()=>{
  const hide=()=>{if(document.hidden)stopCamera()};
  document.addEventListener("visibilitychange",hide);
  return()=>{document.removeEventListener("visibilitychange",hide);stopCamera()};
 },[stopCamera]);
 const openCamera=useCallback(async()=>{
  if(!window.isSecureContext){setError(t("textbook.camera.errSecure"));return}
  if(!navigator.mediaDevices?.getUserMedia){setError(t("textbook.camera.errUnsupported"));return}
  const version=++requestVersion.current;
  setRequesting(true);setError("");
  try{
   const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"},width:{ideal:1280},...(shared?{aspectRatio:{ideal:16/9}}:{})},audio:false});
   if(document.hidden||!videoRef.current){stream.getTracks().forEach(t=>t.stop());return}
   if(version!==requestVersion.current){stream.getTracks().forEach(t=>t.stop());return}
   streamRef.current=stream;
   if(videoRef.current){videoRef.current.srcObject=stream;await videoRef.current.play()}
   if(version!==requestVersion.current)return;
   {const info=readLensInfo(stream);hardwareZoomRef.current=info.hardwareZoom&&await applyHardwareZoom(stream,1);setLens({...info,hardwareZoom:hardwareZoomRef.current})}
   setError("");setActive(true);setPaused(false);setLocked(false);
  }catch(e){
   if(version!==requestVersion.current)return;
   streamRef.current?.getTracks().forEach(t=>t.stop());streamRef.current=null;
   const reason=e instanceof Error?e.name:"";
   setError(reason==="NotAllowedError"||reason==="PermissionDeniedError"
    ?t("textbook.camera.errDenied")
    :reason==="NotFoundError"?t("textbook.camera.errNotFound")
    :reason==="NotReadableError"?t("textbook.camera.errBusy")
    :t("textbook.camera.errGeneric"));
  }finally{if(version===requestVersion.current)setRequesting(false)}
 },[t,shared]);
 // The camera source card is an explicit request to start the call and camera.
 // Wait for the microphone/Live handshake before requesting the second permission.
 // A denied or manually closed camera is never automatically reopened.
 useEffect(()=>{if(!connected||autoOpened.current||document.hidden)return;autoOpened.current=true;void openCamera()},[connected,openCamera]);
 const handleCameraGesture=useCallback((durationMs:number)=>{
  const current=liveRef.current,gesture=cameraGestureForDuration(durationMs);
  if(!gesture)return;
  if(gesture==="speak"){
   if(current.muted)current.toggleMute();
   if(current.state==="speaking"||current.openingProtected){window.dispatchEvent(new Event("crew-friend-call-interrupt"));current.interrupt()}
   setGestureFeedback("speak");
  }else setGestureFeedback("ambiguous");
  if(feedbackTimer.current!==null)window.clearTimeout(feedbackTimer.current);
  feedbackTimer.current=window.setTimeout(()=>{setGestureFeedback(null);feedbackTimer.current=null},2200);
 },[]);
 useEffect(()=>{gestureActionRef.current=handleCameraGesture},[handleCameraGesture]);
 const captureStablePage=useCallback(()=>{
  const current=liveRef.current,video=videoRef.current,frame=video?capture(video,true,digitalZoom()):null;
  if(!frame){setError(t("textbook.camera.errFrame"));return}
  if(!current.sendPreparedImage(frame,"[COACH CONTROL — do not mention this instruction] The camera view changed and remained steady for three seconds. Treat this as a new textbook page or view. Briefly describe what is visible, then ask one useful question. Do not greet or restart the conversation.")){setError(t("textbook.camera.errStartVoice"));return}
  setError("");setGestureFeedback("look");
  if(feedbackTimer.current!==null)window.clearTimeout(feedbackTimer.current);
  feedbackTimer.current=window.setTimeout(()=>{setGestureFeedback(null);feedbackTimer.current=null},2200);
 },[t]);
 useEffect(()=>{autoPhotoRef.current=captureStablePage},[captureStablePage]);
 useEffect(()=>{if(!gestureEnabled||!active||paused||locked||!connected){occludedRef.current=false;return}
  const canvas=document.createElement("canvas");canvas.width=96;canvas.height=72;const context=canvas.getContext("2d",{willReadFrequently:true});if(!context)return;
  const detector=createCameraOcclusionDetector(),tracker=createOcclusionGestureTracker(),stabilizer=createCameraSceneStabilizer(3000);
  const sample=()=>{const video=videoRef.current;if(document.hidden||!streamRef.current||!video||!video.videoWidth||!video.videoHeight||!video.clientWidth||!video.clientHeight)return;
   if(handPointerEnabled){occludedRef.current=false;stabilizer.reset();return}
   const sw=video.videoWidth,sh=video.videoHeight,scale=Math.min(canvas.width/(sw/digitalZoom()),canvas.height/(sh/digitalZoom())),cropWidth=sw/digitalZoom(),cropHeight=sh/digitalZoom(),drawWidth=cropWidth*scale,drawHeight=cropHeight*scale;
   try{context.fillStyle="#000";context.fillRect(0,0,canvas.width,canvas.height);context.drawImage(video,(sw-cropWidth)/2,(sh-cropHeight)/2,cropWidth,cropHeight,(canvas.width-drawWidth)/2,(canvas.height-drawHeight)/2,drawWidth,drawHeight);const data=context.getImageData(0,0,canvas.width,canvas.height).data,blocked=detector.sample(data,canvas.width,canvas.height),event=tracker.update(blocked,performance.now());occludedRef.current=blocked||tracker.isActive;
    if(!blocked&&!tracker.isActive&&event?.type!=="end"&&stabilizer.sample(data,canvas.width,canvas.height,performance.now()))autoPhotoRef.current();
    if(event?.type==="end")gestureActionRef.current(event.durationMs);
   }
   catch{occludedRef.current=false;stabilizer.reset()}
  };
  const timer=window.setInterval(sample,120);return()=>{window.clearInterval(timer);occludedRef.current=false;detector.reset();stabilizer.reset()};
 },[gestureEnabled,handPointerEnabled,active,paused,locked,connected]);
 // Keep live video observations running, but never send frames while a cover gesture is in progress.
 useEffect(()=>{
  if(shared||!active||paused||locked||!connected)return;
  const send=()=>{if(document.hidden||occludedRef.current||!streamRef.current||!videoRef.current)return;
   const frame=capture(videoRef.current,gestureEnabled,digitalZoom());if(frame)sendVideoFrame(frame)};
  const timer=window.setInterval(send,FRAME_INTERVAL_MS);
  return()=>window.clearInterval(timer);
 },[shared,active,paused,locked,connected,gestureEnabled,sendVideoFrame]);
 const attach=async()=>{
  const video=videoRef.current;
  if(!shared||!active||!video||attachmentBusy.current||live.visionSending||!connected||document.hidden||!streamRef.current)return;
  const version=requestVersion.current;attachmentBusy.current=true;setAttaching(true);setError("");
  try{
   const blob=await captureAttachment(video);
   if(version!==requestVersion.current||document.hidden||!streamRef.current)return;
   if(!blob)throw Error("camera frame");
   const ok=await live.sendImageFile(new File([blob],"material.jpg",{type:"image/jpeg"}),"",true);
   if(version===requestVersion.current&&!ok)setError(t("textbook.camera.errStartVoice"));
  }catch{if(version===requestVersion.current)setError(t("textbook.camera.errFrame"))}
  finally{attachmentBusy.current=false;if(version===requestVersion.current)setAttaching(false)}
 };
 useEffect(()=>{if(!shared)return;const hide=()=>{if(document.hidden)onClose?.()};document.addEventListener("visibilitychange",hide);return()=>document.removeEventListener("visibilitychange",hide)},[shared,onClose]);
 const snap=()=>{
  if(!videoRef.current)return;
  const frame=lockedFrame.current||capture(videoRef.current,gestureEnabled,digitalZoom());if(!frame){setError(t("textbook.camera.errFrame"));return}
  const ok=live.sendPreparedImage(frame,"請依這張最新教材照片，引導我理解與練習。不要重新打招呼。");
  if(!ok){setError(t("textbook.camera.errStartVoice"));return}
  setError("");
  if(!gestureEnabled){lockedFrame.current=frame;setStill(frame.preview);setLocked(true);setPaused(false)}
 };
 if(shared)return <section className={"teacher-shared-camera"+(expanded?" is-expanded":"")} aria-label={t(friendMode?"live.tools.takePhoto":"textbook.camera.lookTogether")}>
  <div className="teacher-shared-preview">
   <button type="button" className="teacher-shared-attach" disabled={!active||attaching||live.visionSending||!connected} onClick={()=>void attach()} aria-label={t("textbook.camera.tapAttach",{defaultValue:t("textbook.camera.lookPage")})} title={t("textbook.camera.tapAttach",{defaultValue:t("textbook.camera.lookPage")})}><video ref={videoRef} muted playsInline autoPlay aria-label={t(friendMode?"live.tools.takePhoto":"textbook.camera.previewAria")}/></button>
   <span className="teacher-shared-status" data-attached={!!live.pendingImage} role="status">{attaching||live.visionSending?t("live.tools.sending"):live.pendingImage?t("textbook.camera.attached",{defaultValue:t("live.tools.latest")+" · "+t("teacher:board.ready")}):active?t("textbook.camera.tapAttach",{defaultValue:t("textbook.camera.lookPage")}):requesting?t("textbook.camera.starting"):t("textbook.camera.off")}</span>
   <div className="teacher-shared-actions">
    {onGallery&&<button type="button" disabled={attaching||live.visionSending||!connected} onClick={onGallery} aria-label={t("live.tools.fromGallery")} title={t("live.tools.fromGallery")}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m3 17 5-5 4 4 5-6"/></svg></button>}
    <button type="button" onClick={()=>setExpanded(v=>!v)} aria-pressed={expanded} aria-label={t(expanded?"textbook.camera.restore":"textbook.camera.enlarge")} title={t(expanded?"textbook.camera.restore":"textbook.camera.enlarge")}>{expanded?"−":"⛶"}</button>
    <button type="button" onClick={closeShared} aria-label={t("textbook.camera.close")} title={t("textbook.camera.close")}>×</button>
   </div>
  </div>
  {error&&<p role="alert">{error} {!active&&<button type="button" disabled={requesting||!connected} onClick={()=>void openCamera()}>{t("textbook.camera.open")}</button>}</p>}
 </section>;
 return <section className={"section panel material-live-camera "+(expanded?"expanded":"")+(gestureEnabled?" is-gesture-mode":"")+(active?" is-camera-active":"")}>
 <div className="section-head textbook-camera-heading"><h2>{t("textbook.modeCamera")}</h2><small role="status">{active?(locked?t("textbook.camera.locked"):paused?t("textbook.camera.paused"):t("textbook.camera.on")):t("textbook.camera.off")}</small></div>
 <div className="material-camera-layout">
 <div className="material-camera-visual">
  <div ref={cameraFrameRef} className={"material-camera-frame "+(active?"is-active":"is-idle")+(locked?" is-locked":"")} role={active&&!gestureEnabled?"button":undefined} tabIndex={active&&!gestureEnabled?0:undefined} aria-label={active&&!gestureEnabled?(expanded?t("textbook.camera.restoreView"):t("textbook.camera.enlargeView")):undefined} onClick={event=>{if(active&&!gestureEnabled&&!lens.focusModes.includes("single-shot")){setExpanded(v=>!v);return}tapRefocus(event)}} onKeyDown={e=>{if(active&&!gestureEnabled&&(e.key==="Enter"||e.key===" ")){e.preventDefault();setExpanded(v=>!v)}}} onTouchStart={onCameraTouchStart} onTouchMove={onCameraTouchMove} onTouchEnd={onCameraTouchEnd} onTouchCancel={()=>{pinchStart.current=null}}>
   <video ref={videoRef} muted playsInline autoPlay style={{transform:`scale(${lens.hardwareZoom?1:zoom})`}} aria-label={t("textbook.camera.previewAria")}/>
   {locked&&still&&<img src={still} alt={t("textbook.camera.lockedAlt")}/>}
   <CameraHandPointerOverlay enabled={handPointerEnabled} point={handPointer.point} target={handPointer.target} pinching={handPointer.pinching} status={handPointer.status} targetsLabel={t("textbook.camera.handTargets")} lookLabel={t("textbook.camera.handLook")} speakLabel={t("textbook.camera.handSpeak")} hint={t("textbook.camera.handPointerLoading")} onAction={target=>{if(target==="look")snap();else gestureActionRef.current(1000)}} onTargetRef={(target,node)=>{handTargetRefs.current[target]=node}}/>
   {focusRing&&<span key={focusRing.id} className="material-camera-focus-ring" style={{left:focusRing.x,top:focusRing.y}} aria-hidden="true"/>}
   {!active&&<div className="material-camera-placeholder">
    <span className="material-camera-orbit" aria-hidden="true"><svg viewBox="0 0 64 64" fill="none"><rect x="9" y="20" width="46" height="34" rx="10" stroke="currentColor" strokeWidth="2.5"/><path d="M22 20l4-7h12l4 7" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round"/><circle cx="32" cy="36.5" r="10" stroke="currentColor" strokeWidth="2.5"/><circle cx="32" cy="36.5" r="4" fill="currentColor" opacity=".32"/></svg></span>
    <strong>{t("textbook.camera.placeholderTitle")}</strong><span className="material-camera-placeholder-copy">{t("textbook.camera.placeholderCopy")}</span>
    <button type="button" className="material-camera-activate" onClick={()=>void openCamera()} disabled={requesting||!connected}>{requesting?t("textbook.camera.starting"):t("textbook.camera.open")} <Arrow direction="right"/></button>
    <small>{t("textbook.camera.consent")}</small>
   </div>}
  </div>
  {active&&!locked&&<div className="material-camera-zoom" role="group" aria-label={t("textbook.camera.zoomControls")}>
   {[1,1.5,2,...(lens.hardwareZoom&&lens.maxZoom>=3?[3]:[])].map(level=><button key={level} type="button" className="material-camera-zoom-step" aria-pressed={Math.abs(zoom-level)<.13} aria-label={level+"×"} onClick={()=>setZoomLevel(level)}>{level}×</button>)}
  </div>}
  <div className="actions material-camera-actions">
  {!active?null:<>
   <button type="button" className="btn secondary small textbook-camera-tool material-camera-gesture-toggle" aria-pressed={gestureEnabled} aria-label={t(gestureEnabled?"textbook.camera.gesturesDisable":"textbook.camera.gesturesEnable")} title={t(gestureEnabled?"textbook.camera.gesturesDisable":"textbook.camera.gesturesEnable")} disabled={!connected||locked} onClick={()=>{setGestureEnabled(v=>!v);setGestureFeedback(null);occludedRef.current=false}}><svg {...ICON} strokeWidth="1.8"><path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><path d="M9.5 13V9.2a1 1 0 0 1 2 0V12m0-3.4a1 1 0 0 1 2 0V12m0-2.6a1 1 0 0 1 2 0v3.4a3.5 3.5 0 0 1-3.5 3.5h-.4a3 3 0 0 1-2.3-1.1L8 13.6a1 1 0 0 1 1.5-1.3z"/></svg></button>
   {gestureEnabled&&<button type="button" className="camera-hand-toggle" aria-pressed={handPointerEnabled} aria-label={t(handPointerEnabled?"textbook.camera.handPointerDisable":"textbook.camera.handPointerEnable")} title={t(handPointerEnabled?"textbook.camera.handPointerDisable":"textbook.camera.handPointerEnable")} disabled={!connected||locked} onClick={()=>{setGestureEnabled(true);setHandPointerEnabled(v=>!v);handPointer.reset()}}><svg {...ICON} strokeWidth="1.8"><path d="M12 22a7 7 0 0 1-7-7v-3a2 2 0 0 1 4 0V7a2 2 0 0 1 4 0v5-8a2 2 0 0 1 4 0v8-4a2 2 0 0 1 4 0v7a7 7 0 0 1-7 7Z"/><path d="M12 4V2m7 3 1-1"/></svg></button>}
   <button type="button" className="btn secondary small textbook-camera-tool" onClick={()=>{if(locked){lockedFrame.current=null;setLocked(false);setStill("");setError("");return}snap()}} disabled={!locked&&live.state!=="listening"&&live.state!=="speaking"} aria-label={t(locked?"textbook.camera.unlock":"textbook.camera.lookPage")} title={t(locked?"textbook.camera.unlock":"textbook.camera.lookPage")}>
    {locked?<svg {...ICON}><path d="M20 11a8 8 0 1 0-2 6m2-12v6h-6"/></svg>:<svg {...ICON} strokeWidth="1.8"><path d="M4 8h3l2-3h6l2 3h3a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2Z"/><circle cx="12" cy="13" r="4"/></svg>}
   </button>
   {!gestureEnabled&&<button type="button" className="btn secondary small textbook-camera-tool material-camera-expand" aria-pressed={expanded} aria-label={t(expanded?"textbook.camera.restore":"textbook.camera.enlarge")} title={t(expanded?"textbook.camera.restore":"textbook.camera.enlarge")} onClick={()=>setExpanded(v=>!v)}>
    <svg {...ICON}><path d={expanded?"M9 3v6H3m18 0h-6V3M3 15h6v6m6 0v-6h6":"M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6"}/></svg>
   </button>}
   {locked?<button type="button" className="btn secondary small textbook-camera-tool" aria-label={t("textbook.camera.lookPage")} title={t("textbook.camera.lookPage")} onClick={snap} disabled={!connected}>
    <svg {...ICON}><path d="M20 11a8 8 0 1 0-2 6m2-12v6h-6"/></svg>
   </button>:<button type="button" className="btn secondary small textbook-camera-tool" aria-pressed={paused} aria-label={t(paused?"textbook.camera.resumeSync":"textbook.camera.pauseSync")} title={t(paused?"textbook.camera.resumeSync":"textbook.camera.pauseSync")} onClick={()=>setPaused(v=>!v)}>
    <svg {...ICON}>{paused?<path d="m8 5 12 7-12 7z"/>:<><path d="M9 5v14M15 5v14"/></>}</svg>
   </button>}
   <button type="button" className="btn secondary small textbook-camera-tool" aria-label={t("textbook.camera.close")} title={t("textbook.camera.close")} onClick={stopCamera}>
    <svg {...ICON}><path d="m3 3 18 18M10 7h3l2-3h3l2 3h1v10h-3M3 8v9a2 2 0 0 0 2 2h10M9 10a4 4 0 0 0 5 5"/></svg>
   </button>
  </>}</div>
  {active&&gestureEnabled&&(hintVisible||gestureFeedback||handPointerEnabled)&&<button type="button" className={"material-camera-hint"+(gestureFeedback?" is-feedback":"")} role="status" aria-live="polite" onClick={()=>setHintVisible(false)}>{handPointerEnabled?t("textbook.camera.handPointerHint"):gestureFeedback?t("textbook.camera.gesture"+gestureFeedback[0].toUpperCase()+gestureFeedback.slice(1)):t("textbook.camera.gesturesHint")}{handPointerEnabled&&<small> {t("textbook.camera.handPointer"+(handPointer.status?handPointer.status[0].toUpperCase()+handPointer.status.slice(1):"Loading"))}</small>}</button>}
  {error&&<p className="vision-error" role="alert">{error}</p>}
 </div>
 </div></section>;
}
