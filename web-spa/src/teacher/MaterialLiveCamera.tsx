import {useCameraZoom} from "./useCameraZoom";
import {CameraPlaceholder,CameraIcon} from "./CameraParts";
import{useCallback,useEffect,useLayoutEffect,useRef,useState,type Dispatch,type MouseEvent as ReactMouseEvent,type SetStateAction}from"react";
import{useTranslation}from"react-i18next";
import type{ReturnTypeOfLive}from"../live/types";
import{cameraGestureForDuration}from"./cameraOcclusionGesture";
import{applyContinuousFocus,listCamerasByFacing,triggerCameraRefocus}from"./cameraFocus";
import{useCameraHandPointer}from"./useCameraHandPointer";
import{CameraHandPointerOverlay}from"./CameraHandPointerOverlay";
import{fetchAdminDisplayAccess}from"../lib/adminDisplayAccess";
import{startCameraCompanion}from"./cameraCompanion";
import{playCameraGestureCue}from"./cameraGestureSound";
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
 const [still,setStill]=useState(""),[error,setError]=useState(""),[attaching,setAttaching]=useState(false),[gestureFeedback,setGestureFeedback]=useState<"speak"|"look"|"arming"|"ambiguous"|null>(null),[facing,setFacing]=useState<"environment"|"user">("environment"),[rearCameras,setRearCameras]=useState<Array<{deviceId:string;label:string}>>([]),[frontCameras,setFrontCameras]=useState<Array<{deviceId:string;label:string}>>([]),[lensIndex,setLensIndex]=useState(0),[focusIndicator,setFocusIndicator]=useState<{x:number;y:number;ok:boolean|null;label:string}|null>(null),[isAdmin,setIsAdmin]=useState(false),[adminCaptureNotice,setAdminCaptureNotice]=useState("");
 const autoOpened=useRef(false),requestVersion=useRef(0),attachmentBusy=useRef(false),feedbackTimer=useRef<number|null>(null),focusTimer=useRef<number|null>(null),rearmFocusTimer=useRef<number|null>(null),adminNoticeTimer=useRef<number|null>(null),gestureSnapTimer=useRef<number|null>(null),pendingGestureSnapRef=useRef(false),adminCaptureCountRef=useRef(0),isAdminRef=useRef(false),liveRef=useRef(live),gestureActionRef=useRef<(durationMs:number)=>void>(()=>{}),snapRef=useRef<()=>void>(()=>{}),companion=useRef<ReturnType<typeof startCameraCompanion>|null>(null),lastSnapAtRef=useRef(0),handVisibleRef=useRef(false),cameraFrameRef=useRef<HTMLDivElement>(null),handTargetRefs=useRef<Record<string,HTMLButtonElement|null>>({});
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
 const [autoSend,setAutoSend]=useState(false);
 const manual=shared&&(friendMode||!autoSend);
 const immersive=active&&!manual;
 const {zoom,zoomRef,resetZoom,pinchStart,onCameraTouchStart,onCameraTouchMove,onCameraTouchEnd}=useCameraZoom(active,streamRef);
 useLayoutEffect(()=>{
  const video=videoRef.current,stream=streamRef.current;
  if(video&&stream&&video.srcObject!==stream)video.srcObject=stream;
 },[manual]);
 const enableAutoSend=async()=>{
  const version=requestVersion.current;
  try{
   await import("../../../features/teacher/textbook/styles.css");
   const current=liveRef.current;
   if(version===requestVersion.current&&streamRef.current&&!document.hidden&&!attachmentBusy.current&&!current.pendingImage&&!current.visionSending&&(current.state==="listening"||current.state==="speaking")){
    setExpanded(false);setAutoSend(true);
   }
  }catch{setError(t("textbook.camera.errGeneric"))}
 };
 const getHandTarget=useCallback((target:"look"|"speak")=>handTargetRefs.current[target]??null,[]);
 const cancelPendingGestureSnap=useCallback(()=>{
  pendingGestureSnapRef.current=false;
  if(gestureSnapTimer.current!==null){window.clearTimeout(gestureSnapTimer.current);gestureSnapTimer.current=null}
 },[]);
 const armGestureSnap=useCallback(()=>{
  const now=performance.now();
  if(pendingGestureSnapRef.current||now-lastSnapAtRef.current<SNAP_COOLDOWN_MS)return;
  pendingGestureSnapRef.current=true;
  playCameraGestureCue("arm");
  setGestureFeedback("arming");
  if(feedbackTimer.current!==null){window.clearTimeout(feedbackTimer.current);feedbackTimer.current=null}
  if(gestureSnapTimer.current!==null)window.clearTimeout(gestureSnapTimer.current);
  gestureSnapTimer.current=window.setTimeout(()=>{
   gestureSnapTimer.current=null;
   if(!pendingGestureSnapRef.current)return;
   pendingGestureSnapRef.current=false;
   snapRef.current();
  },1500);
 },[]);
 const handPointer=useCameraHandPointer({enabled:immersive&&!paused&&!locked&&connected,videoRef,frameRef:cameraFrameRef,zoomRef,targetRef:getHandTarget,onPoint:()=>companion.current?.point(),onAction:target=>{if(target==="look")armGestureSnap();else gestureActionRef.current(1000)}});
 handVisibleRef.current=Boolean(handPointer.skeleton);
 useEffect(()=>{
  if(!pendingGestureSnapRef.current||handPointer.skeleton)return;
  if(gestureSnapTimer.current!==null){window.clearTimeout(gestureSnapTimer.current);gestureSnapTimer.current=null}
  gestureSnapTimer.current=window.setTimeout(()=>{
   gestureSnapTimer.current=null;
   if(!pendingGestureSnapRef.current)return;
   pendingGestureSnapRef.current=false;
   snapRef.current();
  },120);
 },[handPointer.skeleton]);
 const resetHandPointer=handPointer.reset;
 useEffect(()=>{liveRef.current=live},[live]);
 const closeShared=()=>{stopCamera();onClose?.()};
 const stopCamera=useCallback(()=>{
  requestVersion.current++;
  streamRef.current?.getTracks().forEach(t=>t.stop());streamRef.current=null;
  setRequesting(false);setAttaching(false);setGestureFeedback(null);resetHandPointer();
  resetZoom();setAutoSend(false);setFacing("environment");setLensIndex(0);
  if(feedbackTimer.current!==null){window.clearTimeout(feedbackTimer.current);feedbackTimer.current=null}
  if(focusTimer.current!==null){window.clearTimeout(focusTimer.current);focusTimer.current=null}
  if(rearmFocusTimer.current!==null){window.clearTimeout(rearmFocusTimer.current);rearmFocusTimer.current=null}
  if(adminNoticeTimer.current!==null){window.clearTimeout(adminNoticeTimer.current);adminNoticeTimer.current=null}
  cancelPendingGestureSnap();
  setFocusIndicator(null);setAdminCaptureNotice("");
  if(videoRef.current)videoRef.current.srcObject=null;
  lockedFrame.current=null;setActive(false);setLocked(false);setPaused(false);setStill("");setExpanded(false);
 },[resetZoom,setExpanded,resetHandPointer,cancelPendingGestureSnap]);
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
   resetZoom(track);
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
 },[t,shared,resetZoom]);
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
   playCameraGestureCue("speak");
   setGestureFeedback("speak");
  }else setGestureFeedback("ambiguous");
  if(feedbackTimer.current!==null)window.clearTimeout(feedbackTimer.current);
  feedbackTimer.current=window.setTimeout(()=>{setGestureFeedback(null);feedbackTimer.current=null},2200);
 },[]);
 useEffect(()=>{gestureActionRef.current=handleCameraGesture},[handleCameraGesture]);
 useEffect(()=>{
  const video=videoRef.current;
  if(manual||requesting||!active||paused||locked||!connected||!video)return;
  const controller=startCameraCompanion(video,zoomRef,handVisibleRef,liveRef,lastSnapAtRef,()=>capture(video,true,zoomRef.current),frame=>{
   playCameraGestureCue("shutter");
   notifyAdminCapture("auto",frame.width,frame.height);
   setError("");setGestureFeedback("look");
   if(feedbackTimer.current!==null)window.clearTimeout(feedbackTimer.current);
   feedbackTimer.current=window.setTimeout(()=>{setGestureFeedback(null);feedbackTimer.current=null},1200);
  });
  companion.current=controller;
  return()=>{controller.stop();companion.current=null};
 },[manual,requesting,active,paused,locked,connected,notifyAdminCapture,facing,lensIndex,zoomRef]);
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
  cancelPendingGestureSnap();
  const now=performance.now();
  if(now-lastSnapAtRef.current<SNAP_COOLDOWN_MS)return;
  if(!videoRef.current)return;
  const frame=lockedFrame.current||capture(videoRef.current,true,zoomRef.current);if(!frame){setError(t("textbook.camera.errFrame"));return}
  const ok=live.sendPreparedImage(frame,"請依這張最新教材照片，引導我理解與練習。不要重新打招呼。");
  if(!ok){setError(t("textbook.camera.errStartVoice"));return}
  lastSnapAtRef.current=now;
  companion.current?.manual();
  playCameraGestureCue("shutter");
  notifyAdminCapture("manual",frame.width,frame.height);
  setError("");
  setGestureFeedback("look");
  if(feedbackTimer.current!==null)window.clearTimeout(feedbackTimer.current);
  feedbackTimer.current=window.setTimeout(()=>{setGestureFeedback(null);feedbackTimer.current=null},2200);
 };
 snapRef.current=snap;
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
 if(manual)return <section className={"teacher-shared-camera"+(expanded?" is-expanded":"")} aria-label={t(friendMode?"live.tools.takePhoto":"textbook.camera.lookTogether")}>
  <div className="teacher-shared-preview">
   <button type="button" className="teacher-shared-attach" disabled={!active||attaching||live.visionSending||!connected} onClick={()=>void attach()} aria-label={t("textbook.camera.tapAttach",{defaultValue:t("textbook.camera.lookPage")})} title={t("textbook.camera.tapAttach",{defaultValue:t("textbook.camera.lookPage")})}><video ref={videoRef} muted playsInline autoPlay aria-label={t(friendMode?"live.tools.takePhoto":"textbook.camera.previewAria")}/></button>
   <span className="teacher-shared-status" data-attached={!!live.pendingImage} role="status">{attaching||live.visionSending?t("live.tools.sending"):live.pendingImage?t("textbook.camera.attached",{defaultValue:t("live.tools.latest")+" · "+t("teacher:board.ready")}):active?t("textbook.camera.tapAttach",{defaultValue:t("textbook.camera.lookPage")}):requesting?t("textbook.camera.starting"):t("textbook.camera.off")}</span>
   <div className="teacher-shared-actions">
    {!friendMode&&<button type="button" className="camera-auto-send" disabled={!active||requesting||attaching||live.visionSending||!!live.pendingImage||!connected} onClick={()=>void enableAutoSend()}>{t("textbook.camera.autoSend")}</button>}
    {onGallery&&<button type="button" disabled={attaching||live.visionSending||!connected} onClick={onGallery} aria-label={t("live.tools.fromGallery")} title={t("live.tools.fromGallery")}><CameraIcon name="gallery"/></button>}
    <button type="button" onClick={()=>setExpanded(v=>!v)} aria-pressed={expanded} aria-label={t(expanded?"textbook.camera.restore":"textbook.camera.enlarge")} title={t(expanded?"textbook.camera.restore":"textbook.camera.enlarge")}>{expanded?"−":"⛶"}</button>
    <button type="button" onClick={closeShared} aria-label={t("textbook.camera.close")} title={t("textbook.camera.close")}>×</button>
   </div>
  </div>
  {error&&<p role="alert">{error} {!active&&<button type="button" disabled={requesting||!connected} onClick={()=>void openCamera()}>{t("textbook.camera.open")}</button>}</p>}
 </section>;
 const statusToast=gestureFeedback==="arming"
  ?t("textbook.camera.gestureArming",{defaultValue:"準備拍照，請移開手…"})
  :gestureFeedback?t("textbook.camera.gesture"+gestureFeedback[0].toUpperCase()+gestureFeedback.slice(1))
  :handPointer.status==="loading"?t("textbook.camera.handPointerLoading"):"";
 const view=<section className={"section panel material-live-camera"+(immersive?" is-gesture-mode":"")}>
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
   {!active&&<CameraPlaceholder requesting={requesting} connected={connected} open={()=>void openCamera()}/>}
  </div>
  {active&&!locked&&<div className="material-camera-zoom" role="group" aria-label={t("textbook.camera.switchLens",{defaultValue:"切換鏡頭"})}>
   <button type="button" className="textbook-camera-tool" disabled={requesting} onClick={toggleFacing} aria-label={t("textbook.camera.flipFacing",{defaultValue:"切換前後鏡頭"})} title={t("textbook.camera.flipFacing",{defaultValue:"切換前後鏡頭"})}><CameraIcon name="flip"/></button>
   {facing==="environment"&&rearCameras.length>1&&<button type="button" className="textbook-camera-tool" disabled={requesting} onClick={cycleRearLens} aria-label={t("textbook.camera.switchLens",{defaultValue:"切換後鏡頭"})} title={t("textbook.camera.switchLens",{defaultValue:"切換後鏡頭"})}><CameraIcon name="lens"/></button>}
  </div>}
  <div className="actions material-camera-actions">
  {!active?null:<>
   {shared&&<button type="button" className="btn secondary small textbook-camera-tool" disabled={requesting} aria-label={t("textbook.camera.restore")} onClick={()=>{
    cancelPendingGestureSnap();
    companion.current?.stop();
    companion.current=null;
    setGestureFeedback(null);
    resetZoom(streamRef.current?.getVideoTracks()[0]);
    setAutoSend(false);
   }}>−</button>}
   <button type="button" className="btn secondary small textbook-camera-tool" aria-label={t("textbook.camera.close")} title={t("textbook.camera.close")} onClick={shared?closeShared:stopCamera}>
    <CameraIcon name="close"/>
   </button>
  </>}</div>
  {error&&<p className="vision-error" role="alert">{error}</p>}
 </div>
 </div></section>;
 return shared?<div className="textbook-workspace call-camera-companion" data-call="true"><span className="call-auto-status">{t("textbook.camera.autoSend")}</span>{view}</div>:view;
}
