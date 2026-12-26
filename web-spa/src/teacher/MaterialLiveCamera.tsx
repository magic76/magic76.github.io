import "../../../features/teacher/textbook/styles.css";
import {QuickDialog} from "../components/QuickDialog";
import {useCameraZoom} from "./useCameraZoom";
import {createPortal} from "react-dom";
import {CameraPendingThumbnail,CameraPlaceholder,CameraIcon} from "./CameraParts";
import{useCallback,useEffect,useRef,useState,type MouseEvent as ReactMouseEvent}from"react";
import{useTranslation}from"react-i18next";
import type{ReturnTypeOfLive}from"../live/types";
import{cameraGestureForDuration}from"./cameraOcclusionGesture";
import{applyContinuousFocus,listCamerasByFacing,triggerCameraRefocus}from"./cameraFocus";
import{useCameraHandPointer}from"./useCameraHandPointer";
import{CameraHandPointerOverlay}from"./CameraHandPointerOverlay";
import{fetchAdminDisplayAccess}from"../lib/adminDisplayAccess";
import{cameraPrompt}from"./cameraCompanion";
import{playCameraGestureCue}from"./cameraGestureSound";
const SNAP_COOLDOWN_MS=1500;
function capture(video:HTMLVideoElement,fullFrame=false,zoom=1,maxSide=960){
 const sw=video.videoWidth,sh=video.videoHeight,vw=video.clientWidth,vh=video.clientHeight;
 if(!sw||!sh||(!fullFrame&&(!vw||!vh)))return null;
 // Match the cover preview by default; full-screen companion mode preserves the full page.
 const ratio=fullFrame?sw/sh:vw/vh;
 const cropWidth=(fullFrame?sw:Math.min(sw,sh*ratio))/Math.max(1,zoom),cropHeight=(fullFrame?sh:Math.min(sh,sw/ratio))/Math.max(1,zoom);
 const scale=Math.min(1,maxSide/Math.max(cropWidth,cropHeight));
 const canvas=document.createElement("canvas");
 canvas.width=Math.max(1,Math.round(cropWidth*scale));
 canvas.height=Math.max(1,Math.round(cropHeight*scale));
 const ctx=canvas.getContext("2d");if(!ctx)return null;
 ctx.drawImage(video,(sw-cropWidth)/2,(sh-cropHeight)/2,cropWidth,cropHeight,0,0,canvas.width,canvas.height);
 const preview=canvas.toDataURL("image/jpeg",maxSide>960?.84:.66);
 return{canvas,data:preview.split(",")[1],mimeType:"image/jpeg",preview,width:canvas.width,height:canvas.height};
}
// Sample only an explicit shutter capture, after encoding the original JPEG.
function pageSample(canvas:HTMLCanvasElement){
 try{
  const ctx=canvas.getContext("2d");
  if(!ctx)return null;
  ctx.drawImage(canvas,0,0,64,64);
  return ctx.getImageData(0,0,64,64).data;
 }catch{return null} // Restricted canvas readback must never block a photo.
}
type CameraPage={preview:string;zoom:number;at:number;sample:ReturnType<typeof pageSample>};
function sameCameraPage(previous:CameraPage,current:CameraPage){
 if(previous.zoom!==current.zoom||current.at-previous.at>30000)return false;
 if(previous.preview===current.preview)return true;
 const a=previous.sample,b=current.sample;
 if(!a||!b)return false;
 // Tolerate small sensor noise but keep local edits (a different word or fingertip).
 let difference=0,changed=0;
 for(let i=0;i<a.length;i+=4){
  const delta=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));
  if(delta>24&&++changed>4)return false;
  difference+=delta;
 }
 return difference<=4*64*64;
}
export function MaterialLiveCamera(props:{live:ReturnTypeOfLive;shared?:boolean;onClose?:()=>void;onGallery?:()=>void;friendMode?:boolean;stageOnly?:boolean}){
 const {t}=useTranslation("lesson");
 // Preserve the existing camera permission notice acknowledgment on upgrade.
 const key="koolo.camera.autoSend.v1";
 const [accepted,setAccepted]=useState(()=>{try{return localStorage.getItem(key)==="1"}catch{return false}});
 const [dismissed,setDismissed]=useState(false);
 if(!props.stageOnly&&!accepted){
  if(dismissed)return <button type="button" className="btn" onClick={()=>setDismissed(false)}>{t("textbook.camera.open")}</button>;
  return <QuickDialog title={t("textbook.camera.open")} onClose={()=>{setDismissed(true);props.onClose?.()}}>
   <p>{t("textbook.camera.autoNotice")}</p>
   <button className="btn" type="button" onClick={()=>{try{localStorage.setItem(key,"1")}catch{/* Ask again next time. */}setAccepted(true)}}>{t("textbook.camera.open")}</button>
  </QuickDialog>;
 }
 return <CameraSession {...props}/>;
}

function CameraSession({live,shared=false,onClose,onGallery,friendMode=false,stageOnly=false}:Parameters<typeof MaterialLiveCamera>[0]){
 const{t}=useTranslation(["lesson","teacher","voice"]);
 const videoRef=useRef<HTMLVideoElement>(null),streamRef=useRef<MediaStream|null>(null),lockedFrame=useRef<ReturnType<typeof capture>>(null);
 const [active,setActive]=useState(false),[paused,setPaused]=useState(false),[locked,setLocked]=useState(false),[requesting,setRequesting]=useState(false);
 const [still,setStill]=useState(""),[error,setError]=useState(""),[gestureFeedback,setGestureFeedback]=useState<"speak"|"arming"|"ambiguous"|null>(null),[facing,setFacing]=useState<"environment"|"user">("environment"),[rearCameras,setRearCameras]=useState<Array<{deviceId:string;label:string}>>([]),[frontCameras,setFrontCameras]=useState<Array<{deviceId:string;label:string}>>([]),[lensIndex,setLensIndex]=useState(0),[focusIndicator,setFocusIndicator]=useState<{x:number;y:number;ok:boolean|null;label:string}|null>(null),[isAdmin,setIsAdmin]=useState(false),[adminCaptureNotice,setAdminCaptureNotice]=useState("");
 const autoOpened=useRef(false),requestVersion=useRef(0),feedbackTimer=useRef<number|null>(null),focusTimer=useRef<number|null>(null),rearmFocusTimer=useRef<number|null>(null),adminNoticeTimer=useRef<number|null>(null),gestureSnapTimer=useRef<number|null>(null),pendingGestureSnapRef=useRef(false),adminCaptureCountRef=useRef(0),isAdminRef=useRef(false),liveRef=useRef(live),gestureActionRef=useRef<(durationMs:number)=>void>(()=>{}),snapRef=useRef<(trigger:"gesture")=>void>(()=>{}),lastSnapAtRef=useRef(-Infinity),cameraFrameRef=useRef<HTMLDivElement>(null),handTargetRefs=useRef<Record<string,HTMLButtonElement|null>>({});
 isAdminRef.current=isAdmin;
 useEffect(()=>{
  if(shared)return;
  let alive=true;
  void fetchAdminDisplayAccess().then(allowed=>{if(alive)setIsAdmin(allowed)});
  return()=>{alive=false};
 },[shared]);
 const notifyAdminCapture=useCallback((trigger:"gesture"|"button",width:number,height:number)=>{
  if(!isAdminRef.current)return;
  const count=++adminCaptureCountRef.current;
  const time=new Date().toLocaleTimeString([],{hour12:false,hour:"2-digit",minute:"2-digit",second:"2-digit"});
  setAdminCaptureNotice(`[Admin] ${trigger==="gesture"?"手勢拍照":"按鈕拍照"} #${count} · ${width}×${height} · ${time}`);
  if(adminNoticeTimer.current!==null)window.clearTimeout(adminNoticeTimer.current);
  adminNoticeTimer.current=window.setTimeout(()=>{setAdminCaptureNotice("");adminNoticeTimer.current=null},3500);
 },[]);
 const {state}=live;
 const connected=state==="listening"||state==="speaking";
 const recentPage=useRef<CameraPage|null>(null);
 useEffect(()=>{
  const page=recentPage.current;
  if(!connected||(page&&page.preview!==live.pendingImage?.preview&&page.preview!==live.lastImage?.preview))recentPage.current=null;
 },[active,connected,live.pendingImage,live.lastImage]);
 const immersive=active;
 const [continuous,setContinuous]=useState(false);
 const snapshot=!shared&&!continuous;
 const pending=live.pendingImage?.voiceOnly?live.pendingImage:null;
 const [belt,setBelt]=useState<HTMLElement|null>(null);
 useEffect(()=>{
  setBelt((cameraFrameRef.current?.closest(".friend-phone-stage")??cameraFrameRef.current?.closest(".tide"))?.querySelector<HTMLElement>(".friend-phone-buttons.is-modern")??null);
 },[connected,active]);

 const context=friendMode?"friend":shared?"teacher":"lesson";
 const gallery=useRef<HTMLInputElement>(null);
 const {zoom,zoomRef,resetZoom,pinchStart,onCameraTouchStart,onCameraTouchMove,onCameraTouchEnd}=useCameraZoom(active,streamRef);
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
   snapRef.current("gesture");
  },1500);
 },[]);
 const handPointer=useCameraHandPointer({enabled:immersive&&!paused&&!locked&&connected&&!stageOnly&&!snapshot,videoRef,frameRef:cameraFrameRef,zoomRef,targetRef:getHandTarget,onPoint:()=>snapRef.current("gesture"),onAction:target=>{if(target==="look")armGestureSnap();else gestureActionRef.current(1000)}});
 useEffect(()=>{
  if(!pendingGestureSnapRef.current||handPointer.skeleton)return;
  if(gestureSnapTimer.current!==null){window.clearTimeout(gestureSnapTimer.current);gestureSnapTimer.current=null}
  gestureSnapTimer.current=window.setTimeout(()=>{
   gestureSnapTimer.current=null;
   if(!pendingGestureSnapRef.current)return;
   pendingGestureSnapRef.current=false;
   snapRef.current("gesture");
  },120);
 },[handPointer.skeleton]);
 const resetHandPointer=handPointer.reset;
 useEffect(()=>{liveRef.current=live},[live]);
 const closeShared=()=>{stopCamera();onClose?.()};
 const stopCamera=useCallback(()=>{
  requestVersion.current++;
  streamRef.current?.getTracks().forEach(t=>t.stop());streamRef.current=null;
  setRequesting(false);setGestureFeedback(null);resetHandPointer();
  resetZoom();setFacing("environment");setLensIndex(0);
  if(feedbackTimer.current!==null){window.clearTimeout(feedbackTimer.current);feedbackTimer.current=null}
  if(focusTimer.current!==null){window.clearTimeout(focusTimer.current);focusTimer.current=null}
  if(rearmFocusTimer.current!==null){window.clearTimeout(rearmFocusTimer.current);rearmFocusTimer.current=null}
  if(adminNoticeTimer.current!==null){window.clearTimeout(adminNoticeTimer.current);adminNoticeTimer.current=null}
  cancelPendingGestureSnap();
  setFocusIndicator(null);setAdminCaptureNotice("");
  if(videoRef.current)videoRef.current.srcObject=null;
  lockedFrame.current=null;setActive(false);setLocked(false);setPaused(false);setStill("");
 },[resetZoom,resetHandPointer,cancelPendingGestureSnap]);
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
    ?{deviceId:{exact:options.deviceId},width:{ideal:1280}}
    :{facingMode:{ideal:nextFacing},width:{ideal:1280}};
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
   lastSnapAtRef.current=-Infinity;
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
 },[t,resetZoom]);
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
 useEffect(()=>{if(!shared)return;const hide=()=>{if(document.hidden)onClose?.()};document.addEventListener("visibilitychange",hide);return()=>document.removeEventListener("visibilitychange",hide)},[shared,onClose]);
 const snap=(trigger:"gesture"|"button"="button")=>{
  cancelPendingGestureSnap();
  const now=performance.now();
  if(!snapshot&&now-lastSnapAtRef.current<SNAP_COOLDOWN_MS)return;
  if(!videoRef.current||!streamRef.current||document.hidden||!connected||requesting||live.visionSending)return;
  const shot=lockedFrame.current||(stageOnly?capture(videoRef.current,true,zoomRef.current,1600):capture(videoRef.current,true,zoomRef.current));if(!shot){setError(t("textbook.camera.errFrame"));return}
  const {canvas,...frame}=shot;
  const page=friendMode||stageOnly?null:{preview:frame.preview,zoom:zoomRef.current,at:now,sample:pageSample(canvas)};
  const previous=recentPage.current;
  // Pending photos can always be replaced. Only reuse an image actually sent on this connection.
  const reuse=page&&previous&&!live.pendingImage&&live.lastImage?.preview===previous.preview&&sameCameraPage(previous,page);
  // Shutter sends immediately (friend and teacher alike, LY 2026-12-25) so the
  // reply is about this photo now; staging is only the busy-turn fallback.
  const sentNow=!reuse&&!stageOnly&&live.sendPhotoNow(frame,cameraPrompt(context,trigger==="gesture"?"point":"manual"));
  const ok=reuse||sentNow||live.stageCameraImage(frame);
  if(!ok){setError(t("textbook.camera.errStartVoice"));return}
  if(!reuse)recentPage.current=page;
  lastSnapAtRef.current=now;
  if(stageOnly||(sentNow&&shared)){closeShared();return}
  playCameraGestureCue("shutter");
  notifyAdminCapture(trigger,frame.width,frame.height);
  setError("");
  setGestureFeedback(null);
  if(snapshot)stopCamera();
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
 const statusToast=gestureFeedback==="arming"
  ?t("textbook.camera.gestureArming",{defaultValue:"準備拍照，請移開手…"})
  :!belt&&live.pendingImage?.voiceOnly?t("textbook.camera.gestureLook")
  :gestureFeedback?t("textbook.camera.gesture"+gestureFeedback[0].toUpperCase()+gestureFeedback.slice(1))
  :handPointer.status==="loading"?t("textbook.camera.handPointerLoading"):"";
 const shutter=<button ref={node=>{if(belt)handTargetRefs.current.look=node}} type="button" className={"camera-belt-shutter"+(handPointer.target==="look"?" is-hovered":"")} disabled={requesting||live.visionSending||!connected} onClick={()=>active?snap():void openCamera()} aria-label={t(active?"live.tools.takePhoto":pending?"textbook.camera.retake":"textbook.camera.open")}><CameraIcon name="shutter"/></button>;
 const view=<section className={"section panel material-live-camera"+(immersive?" is-gesture-mode":"")}>
 {!shared&&!active&&<div className="reading-snapshot" hidden={!!belt}>
  {!belt&&pending&&<><img src={pending.preview} alt={t("textbook.camera.captured")}/><span role="status">{t("textbook.camera.gestureLook")}</span>
   <button type="button" aria-label={t("teacher:englishAssessment.cancel")} onClick={live.discardStagedImage}>×</button></>}
  {!belt&&<button type="button" disabled={requesting||!connected} onClick={()=>void openCamera()}>{t(requesting?"textbook.camera.starting":pending?"textbook.camera.retake":"live.tools.takePhoto")}</button>}
 </div>}
 <div className="section-head textbook-camera-heading"><h2>{t("textbook.modeCamera")}</h2><small role="status">{active?(locked?t("textbook.camera.locked"):paused?t("textbook.camera.paused"):t("textbook.camera.on")):t("textbook.camera.off")}</small></div>
 <div className="material-camera-layout">
 <div className="material-camera-visual">
  <div ref={cameraFrameRef} className={"material-camera-frame "+(active?"is-active":"is-idle")+(locked?" is-locked":"")} onClick={onFrameClick} onTouchStart={onCameraTouchStart} onTouchMove={onCameraTouchMove} onTouchEnd={onCameraTouchEnd} onTouchCancel={()=>{pinchStart.current=null}}>
   <video ref={videoRef} muted playsInline autoPlay style={{transform:`scale(${zoom})`}} aria-label={t("textbook.camera.previewAria")}/>
   {locked&&still&&<img src={still} alt={t("textbook.camera.lockedAlt")}/>}
   {focusIndicator&&<span className={"camera-focus-ring"+(focusIndicator.ok===true?" is-ok":focusIndicator.ok===false?" is-unsupported":"")} style={{left:focusIndicator.x,top:focusIndicator.y}} role="status" aria-live="polite"><small>{focusIndicator.label}</small></span>}
   {statusToast&&<div className="camera-immersive-toast"><span role="status" aria-live="polite">{statusToast}</span>{!belt&&live.pendingImage?.voiceOnly&&<button type="button" className="camera-discard-photo" onClick={()=>live.discardStagedImage()} aria-label={t("teacher:englishAssessment.cancel")}>×</button>}</div>}
   {isAdmin&&adminCaptureNotice&&<span className="camera-admin-capture-toast" role="status" aria-live="polite">{adminCaptureNotice}</span>}
   <CameraHandPointerOverlay dockShutter={!!belt} enabled={immersive&&!paused&&!locked&&connected&&!stageOnly&&!snapshot} point={handPointer.point} skeleton={handPointer.skeleton} target={handPointer.target} pinching={handPointer.pinching} status={handPointer.status} targetsLabel={t("textbook.camera.handTargets")} lookLabel={t("textbook.camera.handLook")} speakLabel={t("textbook.camera.handSpeak")} hint={t("textbook.camera.handPointerLoading")} onAction={target=>{if(target==="look")snap();else gestureActionRef.current(1000)}} onTargetRef={(target,node)=>{handTargetRefs.current[target]=node}}/>
   {shared&&!active&&!belt&&<CameraPlaceholder requesting={requesting} connected={connected} open={()=>void openCamera()}/>}
  </div>
  {active&&!locked&&<div className="material-camera-zoom" role="group" aria-label={t("textbook.camera.switchLens",{defaultValue:"切換鏡頭"})}>
   <button type="button" className="textbook-camera-tool" disabled={requesting} onClick={toggleFacing} aria-label={t("textbook.camera.flipFacing",{defaultValue:"切換前後鏡頭"})} title={t("textbook.camera.flipFacing",{defaultValue:"切換前後鏡頭"})}><CameraIcon name="flip"/></button>
   {facing==="environment"&&rearCameras.length>1&&<button type="button" className="textbook-camera-tool" disabled={requesting} onClick={cycleRearLens} aria-label={t("textbook.camera.switchLens",{defaultValue:"切換後鏡頭"})} title={t("textbook.camera.switchLens",{defaultValue:"切換後鏡頭"})}><CameraIcon name="lens"/></button>}
  </div>}
  <div className="actions material-camera-actions">
  {!shared&&active&&<button type="button" className="reading-continuous" aria-pressed={continuous} onClick={()=>setContinuous(v=>!v)}>{t("textbook.camera.keepOpen")}</button>}
  {!belt&&(stageOnly||!shared)&&active&&<button type="button" className="btn secondary small textbook-camera-tool" disabled={requesting||live.visionSending||!connected} data-shutter={!shared||undefined} onClick={()=>snap()} aria-label={t("live.tools.takePhoto")}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="6" fill="currentColor"/></svg></button>}
  {!onGallery&&<input hidden ref={gallery} type="file" accept="image/*" onChange={event=>{const file=event.target.files?.[0];event.target.value="";if(file&&connected)void live.sendImageFile(file,cameraPrompt(context,"manual")).then(ok=>{if(ok&&snapshot)stopCamera();else if(!ok)setError(t("textbook.camera.errFrame"))})}}/>}
  <button type="button" className="btn secondary small textbook-camera-tool" disabled={!connected||live.visionSending||!!live.pendingImage} onClick={onGallery??(()=>gallery.current?.click())} aria-label={t("live.tools.fromGallery")}><CameraIcon name="gallery"/></button>
  {(active||shared)&&<>
   <button type="button" className="btn secondary small textbook-camera-tool" aria-label={t("textbook.camera.close")} title={t("textbook.camera.close")} onClick={shared?closeShared:stopCamera}>
    <CameraIcon name="close"/>
   </button>
  </>}</div>
  {error&&<p className="vision-error" role="alert">{error}</p>}
 </div>
 </div>{belt&&createPortal(<>{shutter}{!shared&&pending&&<CameraPendingThumbnail preview={pending.preview} discard={live.discardStagedImage}/>}</>,belt)}</section>;
 return shared?<div className="textbook-workspace call-camera-companion" data-call="true" role="region" aria-label={t(stageOnly?"live.tools.takePhoto":"textbook.camera.previewAria")}>{view}</div>:view;
}
