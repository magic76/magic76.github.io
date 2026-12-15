import {useCallback,useEffect,useRef,useState} from "react";
import {createPortal} from "react-dom";
import {geminiKey} from "../lib/runtime";
import {MaterialLiveCamera} from "./MaterialLiveCamera";
import {TeacherCameraTip} from "./TeacherCameraTip";
import type {useCallComposerDock} from "../live/LiveComposer";
import {QuickDialog} from "../components/QuickDialog";
import {useTranslation} from "react-i18next";
import {useLiveSession} from "../live/useLiveSession";
import {useTeacherStore} from "../store/teacherStore";
import {getTeacherProfile} from "./teacherProfiles";
import {TeacherAvatar} from "./TeacherAvatar";
import {TeacherPinyinSetting} from "./TeacherPinyinSetting";

type Props={
 live:ReturnType<typeof useLiveSession>;
 store:ReturnType<typeof useTeacherStore.getState>;
 profile:ReturnType<typeof getTeacherProfile>;
 sessionActive:boolean;
 includePace?:boolean;
 onPickTeacher:()=>void;
};

/** Optional teacher settings, separate from Live turn management. */
export function TeacherLiveTools({live,store:s,profile,sessionActive,includePace=false,onPickTeacher}:Props){
 const {t,i18n}=useTranslation(["lesson","teacher"]);
 return <details className="live-more"><summary>{t("live.tools.more")}</summary><div className="live-more-body">
   <button className="teacher-current-row live-teacher-row" disabled={sessionActive} onClick={onPickTeacher}><span className="teacher-current-avatar"><TeacherAvatar profile={profile} decorative/></span><span><span className="label">{t("textbook.camera.teacher")}</span><strong>{profile.name} · {profile.title}</strong><small>{sessionActive?t("live.tools.switchLater"):t("live.tools.switchNow")}</small></span></button>
   {includePace&&<div className={"live-config "+(sessionActive?"locked":"")}><div className="live-setup-grid">
    <label><span className="label">{t("tutor.paceLabel")}</span><select className="field" disabled={sessionActive} value={s.speakingPace} onChange={e=>s.setSpeakingPace(e.target.value as any)}><option value="slow">{t("tutor.shortSpeed.slow")}</option><option value="normal">{t("tutor.shortSpeed.normal")}</option><option value="fast">{t("tutor.shortSpeed.fast")}</option></select></label>
   </div>{sessionActive&&<p className="live-config-note">{t("live.tools.nextNote")}</p>}</div>}
   <TeacherPinyinSetting targetLanguage={s.targetLanguage} value={s.pronunciationAidMode} onChange={s.setPronunciationAidMode} english={i18n.language==="en"} />
   {!sessionActive&&<TeacherImageTools live={live} profile={profile}/> }
  </div></details>;
}

/** The existing image sender is shared by the pre-call settings and the connected dock. */
function TeacherImageTools({live,profile,onSelected,compact=false}:Pick<Props,"live">&{profile:Pick<Props["profile"],"name">;onSelected?:()=>void;compact?:boolean}){
 const {t}=useTranslation("lesson");
 const [camera,setCamera]=useState(compact);
 const galleryFile=useRef<HTMLInputElement>(null);
 return <div className="vision-box">{!compact&&<div className="vision-head"><strong>{t("live.tools.showImage",{name:profile.name})}</strong><span>{t("live.tools.imageExamples")}</span></div>}{camera?<TeacherStillCamera live={live} onClose={()=>setCamera(false)} onSelected={()=>{setCamera(false);onSelected?.()}} compact={compact} onGallery={()=>galleryFile.current?.click()}/>:<div className="vision-actions"><button className="vision-btn" disabled={live.state!=="listening"||live.visionSending} onClick={()=>setCamera(true)}>{live.visionSending?t("live.tools.sending"):t("live.tools.takePhoto")}</button><button className="vision-btn" disabled={live.state!=="listening"||live.visionSending} onClick={()=>galleryFile.current?.click()}>{t("live.tools.fromGallery")}</button></div>}<input ref={galleryFile} type="file" accept="image/*" hidden onChange={e=>{const f=e.target.files?.[0];e.currentTarget.value="";if(f)void live.sendImageFile(f,"",true).then(ok=>{if(ok)onSelected?.()})}}/>{!compact&&live.lastImage&&<div className="vision-latest"><img src={live.lastImage.preview} alt={t("live.tools.latestAlt")}/><span><b>{t("live.tools.sentTo",{name:profile.name})}</b><small>{t("live.tools.latest")}{live.lastImage.width&&live.lastImage.height?" · "+live.lastImage.width+"×"+live.lastImage.height:""}</small></span></div>}{live.visionError&&<p className="vision-error">{live.visionError}</p>}</div>;
}

/** No extra session or credentials: open the existing image tools on demand. */
export function TeacherImageDock({live,profile,composer,showCameraTip,friendMode=false}:Pick<Props,"live">&{profile:Pick<Props["profile"],"name">;composer:ReturnType<typeof useCallComposerDock>;showCameraTip:boolean;friendMode?:boolean}){
 const {t}=useTranslation("lesson");
 const [open,setOpen]=useState(false),[sharing,setSharing]=useState(false),[expanded,setExpanded]=useState(false);
 const galleryFile=useRef<HTMLInputElement>(null);
 const closeShared=useCallback(()=>{setSharing(false);setExpanded(false)},[]);
 const canShare=!live.guestMode&&!live.paidVoice&&!!geminiKey();
 const stage=sharing&&canShare?composer.buttonRef.current?.closest(".friend-phone-stage"):null;
 const label=t(canShare?(sharing?"textbook.camera.close":friendMode?"live.tools.takePhoto":"textbook.camera.lookTogether"):"live.tools.takePhoto");
 const connected=live.state==="listening"||live.state==="speaking";
 return <><button ref={composer.buttonRef} type="button" className="friend-phone-button teacher-image-dock-button" aria-label={label} title={label} aria-haspopup={canShare?undefined:"dialog"} aria-expanded={canShare?sharing:open} aria-pressed={canShare?sharing:undefined} disabled={!connected} onClick={()=>{if(canShare){if(sharing)closeShared();else setSharing(true)}else setOpen(true)}}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true"><path d="M4 7h4l2-3h4l2 3h4a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z"/><circle cx="12" cy="13" r="4"/></svg></button>{showCameraTip&&canShare&&<TeacherCameraTip eligible={connected&&live.state==="listening"&&live.readingPhase==="ready"&&!live.openingProtected&&!live.muted&&!open&&!sharing&&!composer.expanded&&!live.visionSending&&!live.pendingImage&&!live.input&&!live.turns.some(turn=>Boolean(turn.input))}/>}{open&&!canShare&&<QuickDialog title={label} onClose={()=>setOpen(false)}><div className="teacher-image-dock-content"><TeacherImageTools live={live} profile={profile} compact onSelected={()=>setOpen(false)}/></div></QuickDialog>}{canShare&&<input ref={galleryFile} type="file" accept="image/*" hidden onChange={e=>{const f=e.target.files?.[0];e.currentTarget.value="";if(f&&connected)void live.sendImageFile(f,"",true)}}/>}{stage&&createPortal(<MaterialLiveCamera live={live} expanded={expanded} setExpanded={setExpanded} shared onClose={closeShared} onGallery={()=>galleryFile.current?.click()} friendMode={friendMode}/>,stage)}</>;
}

/** Ordinary friend calls share the photo dock without changing teacher access policy. */
export function friendDock(live:Props["live"],profile:Pick<Props["profile"],"name">,composer:ReturnType<typeof useCallComposerDock>,available:boolean){
 if(!composer.button||!live.micEnabled||!(live.state==="listening"||live.state==="speaking"))return undefined;
 return available?<TeacherImageDock live={live} profile={profile} composer={composer} showCameraTip={false} friendMode/>:composer.button;
}

/** A single input slot keeps the microphone and automatic interrupt on one row. */
export function inputDock(live:Props["live"],profile:Props["profile"],composer:ReturnType<typeof useCallComposerDock>,ordinary=false,params?:URLSearchParams){
 if(!composer.button||!live.micEnabled||!(live.state==="listening"||live.state==="speaking"))return undefined;
 const showCameraTip=ordinary&&!["grammar","material","scene","qa"].some(key=>params?.has(key));
 return live.guestMode?composer.button:<TeacherImageDock live={live} profile={profile} composer={composer} showCameraTip={showCameraTip}/>;
}

/** Still capture stays in the call document; no external camera activity or video-frame uploads. */
function TeacherStillCamera({live,onClose,onSelected,compact,onGallery}:{live:Props["live"];onClose:()=>void;onSelected:()=>void;compact:boolean;onGallery:()=>void}){
 const {t}=useTranslation("lesson");
 const videoRef=useRef<HTMLVideoElement>(null),alive=useRef(false);
 const [ready,setReady]=useState(false),[taking,setTaking]=useState(false),[error,setError]=useState("");
 useEffect(()=>{
  alive.current=true;let active=true,stream:MediaStream|undefined;
  const video=videoRef.current;
  const release=()=>{stream?.getTracks().forEach(track=>track.stop());stream=undefined;if(video)video.srcObject=null};
  const hide=()=>{if(document.hidden){active=false;release();setReady(false)}};
  async function open(){
   try{
    if(!window.isSecureContext){setError(t("textbook.camera.errSecure"));return}
    if(!navigator.mediaDevices?.getUserMedia){setError(t("textbook.camera.errUnsupported"));return}
    const next=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"},width:{ideal:1280}},audio:false});
    if(!active||document.hidden||!video){next.getTracks().forEach(track=>track.stop());return}
    stream=next;video.srcObject=stream;await video.play();if(active)setReady(true);
   }catch(e){release();if(active)setError(t(e instanceof Error&&e.name==="NotAllowedError"?"textbook.camera.errDenied":"textbook.camera.errGeneric"))}
  }
  document.addEventListener("visibilitychange",hide);void open();
  return()=>{alive.current=false;active=false;document.removeEventListener("visibilitychange",hide);release()};
 },[t]);
 const take=async()=>{
  const video=videoRef.current;if(!video?.videoWidth||!video.videoHeight||taking||live.state!=="listening"||live.visionSending)return;
  setTaking(true);setError("");
  try{
   const scale=Math.min(1,1600/Math.max(video.videoWidth,video.videoHeight)),canvas=document.createElement("canvas");
   canvas.width=Math.max(1,Math.round(video.videoWidth*scale));canvas.height=Math.max(1,Math.round(video.videoHeight*scale));
   const ctx=canvas.getContext("2d");if(!ctx)throw Error("camera canvas");ctx.drawImage(video,0,0,canvas.width,canvas.height);
   const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,"image/jpeg",.84));
   if(!alive.current||document.hidden)return;
   if(!blob)throw Error("camera frame");
   if(await live.sendImageFile(new File([blob],"photo.jpg",{type:"image/jpeg"}),"",true)){if(alive.current)onSelected()}
   else if(alive.current)setError(t("textbook.camera.errStartVoice"));
  }catch{if(alive.current)setError(t("textbook.camera.errFrame"))}
  finally{if(alive.current)setTaking(false)}
 };
 return <div className="teacher-still-camera"><video ref={videoRef} muted playsInline autoPlay aria-label={t("textbook.camera.previewAria")}/>{!ready&&!error&&<p role="status">{t("textbook.camera.starting")}</p>}<div className={"vision-actions"+(compact?" teacher-camera-actions":"")}>{compact&&<button type="button" className="vision-btn teacher-camera-gallery" aria-label={t("live.tools.fromGallery")} title={t("live.tools.fromGallery")} disabled={taking||live.visionSending||live.state!=="listening"} onClick={onGallery}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m3 17 5-5 4 4 4-5 5 6"/></svg></button>}<button type="button" className={compact?"vision-btn teacher-camera-shutter":"vision-btn"} disabled={!ready||taking||live.visionSending||live.state!=="listening"} onClick={()=>void take()} aria-label={t(taking?"live.tools.sending":"live.tools.takePhoto")} title={t("live.tools.takePhoto")}>{compact?<span aria-hidden="true"/>:t(taking?"live.tools.sending":"live.tools.takePhoto")}</button>{!compact&&<button type="button" className="vision-btn" onClick={onClose}>{t("textbook.camera.close")}</button>}</div>{error&&<p className="vision-error" role="alert">{error}</p>}</div>;
}
