import {Arrow} from "../components/Arrow";
import{useCallback,useEffect,useRef,useState,type Dispatch,type MouseEvent as ReactMouseEvent,type SetStateAction,type TouchEvent as ReactTouchEvent}from"react";
import{useTranslation}from"react-i18next";
import type{ReturnTypeOfLive}from"../live/types";
import{cameraGestureForDuration,createCameraSceneStabilizer}from"./cameraOcclusionGesture";
import{applyCameraZoom,applyContinuousFocus,listCamerasByFacing,readCameraZoomCapability,triggerCameraRefocus,type CameraZoomCapability}from"./cameraFocus";
import{useCameraHandPointer}from"./useCameraHandPointer";
import{CameraHandPointerOverlay}from"./CameraHandPointerOverlay";
import{fetchAdminDisplayAccess}from"../lib/adminDisplayAccess";
const AUTO_CAPTURE_STABLE_MS=5000;
const SNAP_COOLDOWN_MS=1500;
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
 const [still,setStill]=useState(""),[error,setError]=useState(""),[attaching,setAttaching]=useState(false),[gestureFeedback,setGestureFeedback]=useState<"speak"|"look"|"ambiguous"|null>(null),[zoom,setZoom]=useState(1),[facing,setFacing]=useState<"environment"|"user">("environment"),[rearCameras,setRearCameras]=useState<Array<{deviceId:string;label:string}>>([]),[frontCameras,setFrontCameras]=useState<Array<{deviceId:string;label:string}>>([]),[lensIndex,setLensIndex]=useState(0),[focusIndicator,setFocusIndicator]=useState<{x:number;y:number;ok:boolean|null;label:string}|null>(null),[isAdmin,setIsAdmin]=useState(false),[adminCaptureNotice,setAdminCaptureNotice]=useState("");
 const autoOpened=useRef(false),requestVersion=useRef(0),attachmentBusy=useRef(false),feedbackTimer=useRef<number|null>(null),focusTimer=useRef<number|null>(null),rearmFocusTimer=useRef<number|null>(null),adminNoticeTimer=useRef<number|null>(null),adminCaptureCountRef=useRef(0),isAdminRef=useRef(false),liveRef=useRef(live),zoomRef=useRef(1),hardwareZoomCapRef=useRef<CameraZoomCapability|null>(null),displayZoomRef=useRef(1),zoomPendingRef=useRef<number|null>(null),zoomApplyingRef=useRef(false),pinchStart=useRef<{distance:number;zoom:number}|null>(null),gestureActionRef=useRef<(durationMs:number)=>void>(()=>{}),autoPhotoRef=useRef<()=>void>(()=>{}),lastSnapAtRef=useRef(0),handVisibleRef=useRef(false),stabilizerResetRef=useRef<()=>void>(()=>{}),cameraFrameRef=useRef<HTMLDivElement>(null),handTargetRefs=useRef<Record<string,HTMLButtonElement|null>>({});
 isAdminRef.current=isAdmin;
 useEffect(()=>{
  if(shared)return;
  let alive=true;
  void fetchAdminDisplayAccess().then(allowed=>{if(alive)setIsAdmin(allowed)});
  return()=>{alive=false};
 },[shared]);
 const notifyAdminCapture=useCallback((kind:"auto"|"manual",width:number,height:number)=>{
  if(!isAdminRef.current)return;
  const count=++adminCaptureCountRef.current;
  const time=new Date().toLocaleTimeString([],{hour12:false,hour:"2-digit",minute:"2-digit",second:"2-digit"});
  setAdminCaptureNotice(`[Admin] ${kind==="auto"?"自動截圖":"手動截圖"} #${count} · ${width}×${height} · ${time}`);
  if(adminNoticeTimer.current!==null)window.clearTimeout(adminNoticeTimer.current);
  adminNoticeTimer.current=window.setTimeout(()=>{setAdminCaptureNotice("");adminNoticeTimer.current=null},3500);
 },[]);
 const {state}=live;
 const connected=state==="listening"||state==="speaking";
 const immersive=active&&!shared;
 const getHandTarget=useCallback((target:"look"|"speak")=>handTargetRefs.current[target]??null,[]);
 const handPointer=useCameraHandPointer({enabled:immersive&&!paused&&!locked&&connected,videoRef,frameRef:cameraFrameRef,zoomRef,targetRef:getHandTarget,onAction:target=>{if(target==="look")snap();else gestureActionRef.current(1000)}});
 handVisibleRef.current=Boolean(handPointer.skeleton);
 const resetHandPointer=handPointer.reset;
 const flushHardwareZoom=useCallback(async()=>{
  if(zoomApplyingRef.current)return;
  zoomApplyingRef.current=true;
  try{
   while(zoomPendingRef.current!==null){
    const next=zoomPendingRef.current;zoomPendingRef.current=null;
    const track=streamRef.current?.getVideoTracks()[0];
    if(!track)break;
    const res=await applyCameraZoom(track,next);
    if(res.applied){
     displayZoomRef.current=res.zoom;
     if(zoomRef.current!==1){zoomRef.current=1;setZoom(1)}
    }
   }
  }finally{zoomApplyingRef.current=false}
 },[]);
 const setZoomLevel=(value:number)=>{
  const hw=hardwareZoomCapRef.current;
  if(hw?.supported){
   const step=Math.max(.05,hw.step);
   const next=Number(Math.max(hw.min,Math.min(hw.max,Math.round(value/step)*step)).toFixed(2));
   displayZoomRef.current=next;
   zoomPendingRef.current=next;
   void flushHardwareZoom();
   return;
  }
  const next=Number(Math.max(1,Math.min(3,Math.round(value*20)/20)).toFixed(2));
  zoomRef.current=next;displayZoomRef.current=next;setZoom(next);
 };
 const onCameraTouchStart=(event:ReactTouchEvent<HTMLDivElement>)=>{if(!active||event.touches.length!==2)return;const[a,b]=Array.from(event.touches);pinchStart.current={distance:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY),zoom:displayZoomRef.current}};
 const onCameraTouchMove=(event:ReactTouchEvent<HTMLDivElement>)=>{const start=pinchStart.current;if(!active||event.touches.length!==2||!start)return;event.preventDefault();const[a,b]=Array.from(event.touches),distance=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);if(start.distance>0)setZoomLevel(start.zoom*distance/start.distance)};
 const onCameraTouchEnd=(event:ReactTouchEvent<HTMLDivElement>)=>{if(event.touches.length<2)pinchStart.current=null};
 useEffect(()=>{liveRef.current=live},[live]);
 const closeShared=()=>{stopCamera();onClose?.()};
 const stopCamera=useCallback(()=>{
  requestVersion.current++;
  streamRef.current?.getTracks().forEach(t=>t.stop());streamRef.current=null;
  setRequesting(false);setAttaching(false);setGestureFeedback(null);resetHandPointer();
  pinchStart.current=null;zoomRef.current=1;displayZoomRef.current=1;hardwareZoomCapRef.current=null;zoomPendingRef.current=null;setZoom(1);setFacing("environment");setLensIndex(0);
  if(feedbackTimer.current!==null){window.clearTimeout(feedbackTimer.current);feedbackTimer.current=null}
  if(focusTimer.current!==null){window.clearTimeout(focusTimer.current);focusTimer.current=null}
  if(rearmFocusTimer.current!==null){window.clearTimeout(rearmFocusTimer.current);rearmFocusTimer.current=null}
  if(adminNoticeTimer.current!==null){window.clearTimeout(adminNoticeTimer.current);adminNoticeTimer.current=null}
  setFocusIndicator(null);setAdminCaptureNotice("");
  if(videoRef.current)videoRef.current.srcObject=null;
  lockedFrame.current=null;setActive(false);setLocked(false);setPaused(false);setStill("");setExpanded(false);
 },[setExpanded,resetHandPointer]);
 useEffect(()=>{
  const hide=()=>{if(document.hidden)stopCamera()};
  document.addEventListener("visibilitychange",hide);
  return()=>{document.removeEventListener("visibilitychange",hide);stopCamera()};
 },[stopCamera]);
 const openCamera=useCallback(async(options?:{deviceId?:string;facingMode?:"environment"|"user"})=>{
  if(!window.isSecureContext){setError(t("textbook.camera.errSecure"));return}
  if(!navigator.mediaDevices?.getUserMedia){setError(t("textbook.camera.errUnsupported"));return}
  const version=++requestVersion.current;
  const nextFacing=options?.facingMode??"environment";
  setRequesting(true);setError("");
  try{
   if(options?.deviceId||options?.facingMode){streamRef.current?.getTracks().forEach(tr=>tr.stop());streamRef.current=null}
   const baseVideo=options?.deviceId
    ?{deviceId:{exact:options.deviceId},width:{ideal:1280},...(shared?{aspectRatio:{ideal:16/9}}:{})}
    :{facingMode:{ideal:nextFacing},width:{ideal:1280},...(shared?{aspectRatio:{ideal:16/9}}:{})};
   let stream:MediaStream;
   try{
    stream=await navigator.mediaDevices.getUserMedia({video:{...baseVideo,zoom:true} as unknown as MediaTrackConstraints,audio:false});
   }catch(zoomErr){
    const name=zoomErr instanceof Error?zoomErr.name:"";
    if(name==="NotAllowedError"||name==="PermissionDeniedError"||name==="NotFoundError"||name==="NotReadableError")throw zoomErr;
    stream=await navigator.mediaDevices.getUserMedia({video:baseVideo,audio:false});
   }
   if(document.hidden||!videoRef.current){stream.getTracks().forEach(t=>t.stop());return}
   if(version!==requestVersion.current){stream.getTracks().forEach(t=>t.stop());return}
   streamRef.current=stream;
   if(videoRef.current){videoRef.current.srcObject=stream;await videoRef.current.play()}
   if(version!==requestVersion.current)return;
   const track=stream.getVideoTracks()[0];
   const zCap=readCameraZoomCapability(track);
   hardwareZoomCapRef.current=zCap.supported?zCap:null;
   displayZoomRef.current=zCap.supported?zCap.current:1;
   zoomRef.current=1;
   setZoom(1);
   const {rear,front}=await listCamerasByFacing();
   if(version!==requestVersion.current)return;
   setRearCameras(rear);setFrontCameras(front);
   const activeId=track?.getSettings?.().deviceId||options?.deviceId||"";
   const isFront=options?.facingMode==="user"||front.some(c=>c.deviceId===activeId);
   setFacing(isFront?"user":"environment");
   if(!isFront){
    const activeIdx=Math.max(0,rear.findIndex(c=>c.deviceId===activeId));
    setLensIndex(activeIdx);
   }
   void applyContinuousFocus(track);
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
  const now=performance.now();
  if(now-lastSnapAtRef.current<SNAP_COOLDOWN_MS)return;
  const current=liveRef.current,video=videoRef.current,frame=video?capture(video,true,zoomRef.current):null;
  if(!frame){setError(t("textbook.camera.errFrame"));return}
  if(!current.sendPreparedImage(frame,"[COACH CONTROL — do not mention this instruction] The camera view changed and remained steady for five seconds. Treat this as a new textbook page or view. Briefly describe what is visible, then ask one useful question. Do not greet or restart the conversation.")){setError(t("textbook.camera.errStartVoice"));return}
  lastSnapAtRef.current=now;
  notifyAdminCapture("auto",frame.width,frame.height);
  setError("");setGestureFeedback("look");
  if(feedbackTimer.current!==null)window.clearTimeout(feedbackTimer.current);
  feedbackTimer.current=window.setTimeout(()=>{setGestureFeedback(null);feedbackTimer.current=null},2200);
 },[t,notifyAdminCapture]);
 useEffect(()=>{autoPhotoRef.current=captureStablePage},[captureStablePage]);
 // Send one photo only after the scene changes and remains steady for 5s (zero background video streaming).
 useEffect(()=>{
  if(shared||!active||paused||locked||!connected)return;
  const canvas=document.createElement("canvas");canvas.width=96;canvas.height=72;
  const context=canvas.getContext("2d",{willReadFrequently:true});if(!context)return;
  const stabilizer=createCameraSceneStabilizer(AUTO_CAPTURE_STABLE_MS);
  stabilizerResetRef.current=()=>stabilizer.reset();
  const sample=()=>{
   const video=videoRef.current;
   if(document.hidden||!streamRef.current||!video||!video.videoWidth||!video.videoHeight)return;
   if(handVisibleRef.current){stabilizer.reset();return}
   const sw=video.videoWidth,sh=video.videoHeight,cropWidth=sw/zoomRef.current,cropHeight=sh/zoomRef.current,scale=Math.min(canvas.width/cropWidth,canvas.height/cropHeight),drawWidth=cropWidth*scale,drawHeight=cropHeight*scale;
   try{
    context.fillStyle="#000";context.fillRect(0,0,canvas.width,canvas.height);
    context.drawImage(video,(sw-cropWidth)/2,(sh-cropHeight)/2,cropWidth,cropHeight,(canvas.width-drawWidth)/2,(canvas.height-drawHeight)/2,drawWidth,drawHeight);
    const data=context.getImageData(0,0,canvas.width,canvas.height).data;
    if(stabilizer.sample(data,canvas.width,canvas.height,performance.now()))autoPhotoRef.current();
   }catch{stabilizer.reset()}
  };
  const timer=window.setInterval(sample,250);
  return()=>{window.clearInterval(timer);stabilizer.reset();stabilizerResetRef.current=()=>{}};
 },[shared,active,paused,locked,connected]);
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
  const now=performance.now();
  if(now-lastSnapAtRef.current<SNAP_COOLDOWN_MS)return;
  if(!videoRef.current)return;
  const frame=lockedFrame.current||capture(videoRef.current,true,zoomRef.current);if(!frame){setError(t("textbook.camera.errFrame"));return}
  const ok=live.sendPreparedImage(frame,"請依這張最新教材照片，引導我理解與練習。不要重新打招呼。");
  if(!ok){setError(t("textbook.camera.errStartVoice"));return}
  lastSnapAtRef.current=now;
  stabilizerResetRef.current();
  notifyAdminCapture("manual",frame.width,frame.height);
  setError("");
  setGestureFeedback("look");
  if(feedbackTimer.current!==null)window.clearTimeout(feedbackTimer.current);
  feedbackTimer.current=window.setTimeout(()=>{setGestureFeedback(null);feedbackTimer.current=null},2200);
 };
 const focusAt=useCallback(async(clientX?:number,clientY?:number)=>{
  const track=streamRef.current?.getVideoTracks()[0],frame=cameraFrameRef.current;
  if(!track||!frame)return;
  const rect=frame.getBoundingClientRect();
  const hasTap=typeof clientX==="number"&&typeof clientY==="number"&&rect.width>0&&rect.height>0;
  const x=hasTap?Math.max(24,Math.min(rect.width-24,clientX-rect.left)):rect.width/2;
  const y=hasTap?Math.max(24,Math.min(rect.height-24,clientY-rect.top)):rect.height/2;
  const point=hasTap?{x:(clientX-rect.left)/rect.width,y:(clientY-rect.top)/rect.height}:{x:.5,y:.5};
  if(focusTimer.current!==null){window.clearTimeout(focusTimer.current);focusTimer.current=null}
  if(rearmFocusTimer.current!==null){window.clearTimeout(rearmFocusTimer.current);rearmFocusTimer.current=null}
  setFocusIndicator({x,y,ok:null,label:t("textbook.camera.focusing",{defaultValue:"對焦中…"})});
  const result=await triggerCameraRefocus(track,point);
  if(streamRef.current?.getVideoTracks()[0]!==track)return;
  const label=result.ok
   ?t("textbook.camera.focused",{defaultValue:result.usedPoint?"已對焦":"已重新對焦"})
   :t("textbook.camera.focusUnsupported",{defaultValue:"對焦失敗"});
  setFocusIndicator({x,y,ok:result.ok,label});
  if(result.ok&&result.mode==="single-shot"){
   rearmFocusTimer.current=window.setTimeout(()=>{rearmFocusTimer.current=null;if(streamRef.current?.getVideoTracks()[0]===track)void applyContinuousFocus(track)},1200);
  }
  focusTimer.current=window.setTimeout(()=>{focusTimer.current=null;setFocusIndicator(null)},1600);
 },[t]);
 const toggleFacing=()=>{
  if(requesting)return;
  if(facing==="environment"){
   const frontId=frontCameras[0]?.deviceId;
   void openCamera(frontId?{deviceId:frontId,facingMode:"user"}:{facingMode:"user"});
  }else{
   const rearId=rearCameras[lensIndex]?.deviceId||rearCameras[0]?.deviceId;
   void openCamera(rearId?{deviceId:rearId,facingMode:"environment"}:{facingMode:"environment"});
  }
 };
 const cycleRearLens=()=>{
  if(requesting||rearCameras.length<2)return;
  const next=(lensIndex+1)%rearCameras.length;
  void openCamera({deviceId:rearCameras[next].deviceId,facingMode:"environment"});
 };
 const onFrameClick=(event:ReactMouseEvent<HTMLDivElement>)=>{
  if(!active||locked)return;
  if(event.target instanceof Element&&event.target.closest("button"))return;
  void focusAt(event.clientX,event.clientY);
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
 const statusToast=gestureFeedback?t("textbook.camera.gesture"+gestureFeedback[0].toUpperCase()+gestureFeedback.slice(1)):handPointer.status==="loading"?t("textbook.camera.handPointerLoading"):"";
 return <section className={"section panel material-live-camera"+(immersive?" is-gesture-mode":"")}>
 <div className="section-head textbook-camera-heading"><h2>{t("textbook.modeCamera")}</h2><small role="status">{active?(locked?t("textbook.camera.locked"):paused?t("textbook.camera.paused"):t("textbook.camera.on")):t("textbook.camera.off")}</small></div>
 <div className="material-camera-layout">
 <div className="material-camera-visual">
  <div ref={cameraFrameRef} className={"material-camera-frame "+(active?"is-active":"is-idle")+(locked?" is-locked":"")} onClick={onFrameClick} onTouchStart={onCameraTouchStart} onTouchMove={onCameraTouchMove} onTouchEnd={onCameraTouchEnd} onTouchCancel={()=>{pinchStart.current=null}}>
   <video ref={videoRef} muted playsInline autoPlay style={{transform:`scale(${zoom})`}} aria-label={t("textbook.camera.previewAria")}/>
   {locked&&still&&<img src={still} alt={t("textbook.camera.lockedAlt")}/>}
   {focusIndicator&&<span className={"camera-focus-ring"+(focusIndicator.ok===true?" is-ok":focusIndicator.ok===false?" is-unsupported":"")} style={{left:focusIndicator.x,top:focusIndicator.y}} role="status" aria-live="polite"><small>{focusIndicator.label}</small></span>}
   {statusToast&&<span className="camera-immersive-toast" role="status" aria-live="polite">{statusToast}</span>}
   {isAdmin&&adminCaptureNotice&&<span className="camera-admin-capture-toast" role="status" aria-live="polite">{adminCaptureNotice}</span>}
   <CameraHandPointerOverlay enabled={immersive&&!paused&&!locked&&connected} point={handPointer.point} skeleton={handPointer.skeleton} target={handPointer.target} pinching={handPointer.pinching} status={handPointer.status} targetsLabel={t("textbook.camera.handTargets")} lookLabel={t("textbook.camera.handLook")} speakLabel={t("textbook.camera.handSpeak")} hint={t("textbook.camera.handPointerLoading")} onAction={target=>{if(target==="look")snap();else gestureActionRef.current(1000)}} onTargetRef={(target,node)=>{handTargetRefs.current[target]=node}}/>
   {!active&&<div className="material-camera-placeholder">
    <span className="material-camera-orbit" aria-hidden="true"><svg viewBox="0 0 64 64" fill="none"><rect x="9" y="20" width="46" height="34" rx="10" stroke="currentColor" strokeWidth="2.5"/><path d="M22 20l4-7h12l4 7" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round"/><circle cx="32" cy="36.5" r="10" stroke="currentColor" strokeWidth="2.5"/><circle cx="32" cy="36.5" r="4" fill="currentColor" opacity=".32"/></svg></span>
    <strong>{t("textbook.camera.placeholderTitle")}</strong><span className="material-camera-placeholder-copy">{t("textbook.camera.placeholderCopy")}</span>
    <button type="button" className="material-camera-activate" onClick={()=>void openCamera()} disabled={requesting||!connected}>{requesting?t("textbook.camera.starting"):t("textbook.camera.open")} <Arrow direction="right"/></button>
    <small>{t("textbook.camera.consent")}</small>
   </div>}
  </div>
  {active&&!locked&&<div className="material-camera-zoom" role="group" aria-label={t("textbook.camera.switchLens",{defaultValue:"切換鏡頭"})}>
   <button type="button" className="textbook-camera-tool" disabled={requesting} onClick={toggleFacing} aria-label={t("textbook.camera.flipFacing",{defaultValue:"切換前後鏡頭"})} title={t("textbook.camera.flipFacing",{defaultValue:"切換前後鏡頭"})}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 7h-3l-1.5-2h-7L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2Z"/><path d="M9 14a3 3 0 0 1 5.2-2l1.3 1.3M15 13a3 3 0 0 1-5.2 2L8.5 13.7"/></svg></button>
   {facing==="environment"&&rearCameras.length>1&&<button type="button" className="textbook-camera-tool" disabled={requesting} onClick={cycleRearLens} aria-label={t("textbook.camera.switchLens",{defaultValue:"切換後鏡頭"})} title={t("textbook.camera.switchLens",{defaultValue:"切換後鏡頭"})}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="9" cy="12" r="4"/><circle cx="16.5" cy="9.5" r="2.5"/><path d="M14.5 16.5h5m-1.8-1.8 1.8 1.8-1.8 1.8"/></svg></button>}
  </div>}
  <div className="actions material-camera-actions">
  {!active?null:<>
   <button type="button" className="btn secondary small textbook-camera-tool" aria-label={t("textbook.camera.close")} title={t("textbook.camera.close")} onClick={stopCamera}>
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m3 3 18 18M10 7h3l2-3h3l2 3h1v10h-3M3 8v9a2 2 0 0 0 2 2h10M9 10a4 4 0 0 0 5 5"/></svg>
   </button>
  </>}</div>
  {error&&<p className="vision-error" role="alert">{error}</p>}
 </div>
 </div></section>;
}
