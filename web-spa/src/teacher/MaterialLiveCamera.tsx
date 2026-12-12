import {Arrow} from "../components/Arrow";
import{useCallback,useEffect,useRef,useState,type Dispatch,type SetStateAction}from"react";
import{useTranslation}from"react-i18next";
import type{ReturnTypeOfLive}from"../live/types";
const FRAME_INTERVAL_MS=3500;
function capture(video:HTMLVideoElement){
 const sw=video.videoWidth,sh=video.videoHeight,vw=video.clientWidth,vh=video.clientHeight;
 if(!sw||!sh||!vw||!vh)return null;
 // Match the centered object-fit: cover preview, not the uncropped sensor frame.
 const ratio=vw/vh;
 const cropWidth=Math.min(sw,sh*ratio),cropHeight=Math.min(sh,sw/ratio);
 const scale=Math.min(1,960/Math.max(cropWidth,cropHeight));
 const canvas=document.createElement("canvas");
 canvas.width=Math.max(1,Math.round(cropWidth*scale));
 canvas.height=Math.max(1,Math.round(cropHeight*scale));
 const ctx=canvas.getContext("2d");if(!ctx)return null;
 ctx.drawImage(video,(sw-cropWidth)/2,(sh-cropHeight)/2,cropWidth,cropHeight,0,0,canvas.width,canvas.height);
 const preview=canvas.toDataURL("image/jpeg",.66);
 return{data:preview.split(",")[1],mimeType:"image/jpeg",preview,width:canvas.width,height:canvas.height};
}
// Encode off the synchronous toDataURL path; keep at most one local frame.
async function captureShared(video:HTMLVideoElement){
 const w=video.videoWidth,h=video.videoHeight;if(!w||!h)return null;
 const scale=Math.min(1,1280/Math.max(w,h)),canvas=document.createElement("canvas");
 canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
 const ctx=canvas.getContext("2d");if(!ctx)return null;ctx.drawImage(video,0,0,canvas.width,canvas.height);
 for(const quality of [.72,.5]){
  const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,"image/jpeg",quality));
  if(!blob||blob.size>149000)continue;
  const url=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=reject;reader.readAsDataURL(blob)});
  return {data:url.split(",")[1],mimeType:"image/jpeg"};
 }
 return null;
}
export function MaterialLiveCamera({live,expanded,setExpanded,shared=false,onClose}:{live:ReturnTypeOfLive;expanded:boolean;setExpanded:Dispatch<SetStateAction<boolean>>;shared?:boolean;onClose?:()=>void}){
 const{t}=useTranslation(["lesson","teacher","voice"]);
 const videoRef=useRef<HTMLVideoElement>(null),streamRef=useRef<MediaStream|null>(null),lockedFrame=useRef<ReturnType<typeof capture>>(null);
 const [active,setActive]=useState(false),[paused,setPaused]=useState(false),[locked,setLocked]=useState(false),[requesting,setRequesting]=useState(false);
 const [still,setStill]=useState(""),[error,setError]=useState("");
 const autoOpened=useRef(false),requestVersion=useRef(0);
 const connected=live.state==="listening"||live.state==="speaking";
 const closeShared=()=>{stopCamera();onClose?.()};
 useEffect(()=>{
  if(!expanded)return;
  const onKeyDown=(event:KeyboardEvent)=>{if(event.key==="Escape")setExpanded(false)};
  window.addEventListener("keydown",onKeyDown);
  return()=>window.removeEventListener("keydown",onKeyDown);
 },[expanded,setExpanded]);
 const stopCamera=useCallback(()=>{
  requestVersion.current++;
  streamRef.current?.getTracks().forEach(t=>t.stop());streamRef.current=null;
  setRequesting(false);
  if(videoRef.current)videoRef.current.srcObject=null;
  lockedFrame.current=null;setActive(false);setLocked(false);setPaused(false);setStill("");setExpanded(false);
 },[setExpanded]);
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
   const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"},width:{ideal:1280}},audio:false});
   if(document.hidden||!videoRef.current){stream.getTracks().forEach(t=>t.stop());return}
   if(version!==requestVersion.current){stream.getTracks().forEach(t=>t.stop());return}
   streamRef.current=stream;
   if(videoRef.current){videoRef.current.srcObject=stream;await videoRef.current.play()}
   if(version!==requestVersion.current)return;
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
 },[t]);
 // The camera source card is an explicit request to start the call and camera.
 // Wait for the microphone/Live handshake before requesting the second permission.
 // A denied or manually closed camera is never automatically reopened.
 useEffect(()=>{if(!connected||autoOpened.current||document.hidden)return;autoOpened.current=true;void openCamera()},[connected,openCamera]);
 // A video frame is observational data only: never inject a new chat turn or restart tutor speech.
 useEffect(()=>{
  if(shared||!active||paused||locked||!(live.state==="listening"||live.state==="speaking"))return;
  const send=()=>{if(document.hidden||!streamRef.current||!videoRef.current)return;
   const frame=capture(videoRef.current);if(frame)live.sendVideoFrame(frame)};
  const timer=window.setInterval(send,FRAME_INTERVAL_MS);
  return()=>window.clearInterval(timer);
 },[shared,active,paused,locked,live.state,live.sendVideoFrame]);
 // No idle uploads: refresh a bounded local JPEG and attach it inside the next learner activity.
 useEffect(()=>{
  if(!shared||!active||paused||!connected)return;
  let current=true,busy=false;
  const refresh=async()=>{if(busy||document.hidden||!streamRef.current||!videoRef.current)return;busy=true;try{const frame=await captureShared(videoRef.current);if(current&&!document.hidden&&streamRef.current)live.setSharedCameraFrame(frame)}catch{if(current)live.setSharedCameraFrame(null)}finally{busy=false}};
  void refresh();const timer=window.setInterval(()=>void refresh(),1000);
  return()=>{current=false;window.clearInterval(timer);live.setSharedCameraFrame(null)};
 },[shared,active,paused,connected,live.setSharedCameraFrame]);
 useEffect(()=>{if(!shared)return;const hide=()=>{if(document.hidden)onClose?.()};document.addEventListener("visibilitychange",hide);return()=>document.removeEventListener("visibilitychange",hide)},[shared,onClose]);
 const snap=()=>{
  if(!videoRef.current)return;
  const frame=lockedFrame.current||capture(videoRef.current);if(!frame){setError(t("textbook.camera.errFrame"));return}
  const ok=live.sendPreparedImage(frame,"請依這張最新教材照片，引導我理解與練習。不要重新打招呼。");
  if(!ok){setError(t("textbook.camera.errStartVoice"));return}
  setError("");lockedFrame.current=frame;setStill(frame.preview);setLocked(true);setPaused(false);
 };
 if(shared)return <section className={"teacher-shared-camera"+(expanded?" is-expanded":"")} aria-label={t("textbook.camera.lookTogether")}><div className="teacher-shared-preview"><video ref={videoRef} muted playsInline autoPlay aria-label={t("textbook.camera.previewAria")}/><span className="teacher-shared-status" role="status">{active?(paused?t("textbook.camera.paused"):t("textbook.camera.on")):requesting?t("textbook.camera.starting"):t("textbook.camera.off")}</span><div className="teacher-shared-actions"><button type="button" disabled={!active} onClick={()=>{live.setSharedCameraFrame(null);setPaused(v=>!v)}} aria-label={t(paused?"textbook.camera.resumeSync":"textbook.camera.pauseSync")} title={t(paused?"textbook.camera.resumeSync":"textbook.camera.pauseSync")}>{paused?"▶":"Ⅱ"}</button><button type="button" onClick={()=>setExpanded(v=>!v)} aria-label={t(expanded?"textbook.camera.restore":"textbook.camera.enlarge")} title={t(expanded?"textbook.camera.restore":"textbook.camera.enlarge")}>{expanded?"−":"⛶"}</button><button type="button" onClick={closeShared} aria-label={t("textbook.camera.close")} title={t("textbook.camera.close")}>×</button></div></div>{error&&<p role="alert">{error} <button type="button" disabled={requesting||!connected} onClick={()=>void openCamera()}>{t("textbook.camera.open")}</button></p>}</section>;
 return <section className={"section panel material-live-camera "+(expanded?"expanded":"")}>
 <div className="section-head textbook-camera-heading"><h2>{t("textbook.modeCamera")}</h2><small role="status">{active?(locked?t("textbook.camera.locked"):paused?t("textbook.camera.paused"):t("textbook.camera.on")):t("textbook.camera.off")}</small></div>
 <div className="material-camera-layout">
 <div className="material-camera-visual">
  <div className={"material-camera-frame "+(active?"is-active":"is-idle")+(locked?" is-locked":"")} role={active?"button":undefined} tabIndex={active?0:undefined} aria-label={active?(expanded?t("textbook.camera.restoreView"):t("textbook.camera.enlargeView")):undefined} onClick={()=>{if(active)setExpanded(v=>!v)}} onKeyDown={e=>{if(active&&(e.key==="Enter"||e.key===" ")){e.preventDefault();setExpanded(v=>!v)}}}>
   <video ref={videoRef} muted playsInline autoPlay aria-label={t("textbook.camera.previewAria")}/>
   {locked&&still&&<img src={still} alt={t("textbook.camera.lockedAlt")}/>}
   {!active&&<div className="material-camera-placeholder">
    <span className="material-camera-orbit" aria-hidden="true"><svg viewBox="0 0 64 64" fill="none"><rect x="9" y="20" width="46" height="34" rx="10" stroke="currentColor" strokeWidth="2.5"/><path d="M22 20l4-7h12l4 7" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round"/><circle cx="32" cy="36.5" r="10" stroke="currentColor" strokeWidth="2.5"/><circle cx="32" cy="36.5" r="4" fill="currentColor" opacity=".32"/></svg></span>
    <strong>{t("textbook.camera.placeholderTitle")}</strong><span className="material-camera-placeholder-copy">{t("textbook.camera.placeholderCopy")}</span>
    <button type="button" className="material-camera-activate" onClick={()=>void openCamera()} disabled={requesting||!connected}>{requesting?t("textbook.camera.starting"):t("textbook.camera.open")} <Arrow direction="right"/></button>
    <small>{t("textbook.camera.consent")}</small>
   </div>}
  </div>
  <div className="actions material-camera-actions">
  {!active?null:<>
   <button className="btn small textbook-look-page" onClick={()=>{if(locked){lockedFrame.current=null;setLocked(false);setStill("");setError("");return}snap();}} disabled={!locked&&live.state!=="listening"&&live.state!=="speaking"}>{t(locked?"textbook.camera.unlock":"textbook.camera.lookPage")}</button>
   <button type="button" className="btn secondary small textbook-camera-tool" aria-pressed={expanded} aria-label={t(expanded?"textbook.camera.restore":"textbook.camera.enlarge")} title={t(expanded?"textbook.camera.restore":"textbook.camera.enlarge")} onClick={()=>setExpanded(v=>!v)}>
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={expanded?"M9 3v6H3m18 0h-6V3M3 15h6v6m6 0v-6h6":"M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6"}/></svg>
   </button>
   {locked?<button type="button" className="btn secondary small textbook-camera-tool" aria-label={t("textbook.camera.lookPage")} title={t("textbook.camera.lookPage")} onClick={snap} disabled={!connected}>
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2 6m2-12v6h-6"/></svg>
   </button>:<button type="button" className="btn secondary small textbook-camera-tool" aria-pressed={paused} aria-label={t(paused?"textbook.camera.resumeSync":"textbook.camera.pauseSync")} title={t(paused?"textbook.camera.resumeSync":"textbook.camera.pauseSync")} onClick={()=>setPaused(v=>!v)}>
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paused?<path d="m8 5 12 7-12 7z"/>:<><path d="M9 5v14M15 5v14"/></>}</svg>
   </button>}
   <button type="button" className="btn secondary small textbook-camera-tool" aria-label={t("textbook.camera.close")} title={t("textbook.camera.close")} onClick={stopCamera}>
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m3 3 18 18M10 7h3l2-3h3l2 3h1v10h-3M3 8v9a2 2 0 0 0 2 2h10M9 10a4 4 0 0 0 5 5"/></svg>
   </button>
  </>}</div>
  {error&&<p className="vision-error" role="alert">{error}</p>}
 </div>
 </div></section>;
}
