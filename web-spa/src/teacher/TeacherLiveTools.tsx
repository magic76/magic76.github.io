import {useEffect,useRef,useState} from "react";
import {flushSync} from "react-dom";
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
function TeacherImageTools({live,profile,onSelected}:Pick<Props,"live"|"profile">&{onSelected?:()=>void}){
 const {t}=useTranslation("lesson");
 const [camera,setCamera]=useState(false);
 const galleryFile=useRef<HTMLInputElement>(null);
 return <div className="vision-box"><div className="vision-head"><strong>{t("live.tools.showImage",{name:profile.name})}</strong><span>{t("live.tools.imageExamples")}</span></div>{camera?<TeacherStillCamera live={live} onClose={()=>setCamera(false)} onSelected={()=>{setCamera(false);onSelected?.()}}/>:<div className="vision-actions"><button className="vision-btn" disabled={live.state!=="listening"||live.visionSending} onClick={()=>setCamera(true)}>{live.visionSending?t("live.tools.sending"):t("live.tools.takePhoto")}</button><button className="vision-btn" disabled={live.state!=="listening"||live.visionSending} onClick={()=>galleryFile.current?.click()}>{t("live.tools.fromGallery")}</button></div>}<input ref={galleryFile} type="file" accept="image/*" hidden onChange={e=>{const f=e.target.files?.[0];e.currentTarget.value="";if(f)void live.sendImageFile(f,"",true).then(ok=>{if(ok)onSelected?.()})}}/>{live.lastImage&&<div className="vision-latest"><img src={live.lastImage.preview} alt={t("live.tools.latestAlt")}/><span><b>{t("live.tools.sentTo",{name:profile.name})}</b><small>{t("live.tools.latest")}{live.lastImage.width&&live.lastImage.height?" · "+live.lastImage.width+"×"+live.lastImage.height:""}</small></span></div>}{live.visionError&&<p className="vision-error">{live.visionError}</p>}</div>;
}

/** No extra session or credentials: open the existing image tools on demand. */
function TeacherImageDock({live,profile,composer}:Pick<Props,"live"|"profile">&{composer:ReturnType<typeof useCallComposerDock>}){
 const {t}=useTranslation(["lesson","voice"]);
 const [open,setOpen]=useState(false);
 const label=t("voice:textChat.ui.message")+" / "+t("live.tools.showImage",{name:profile.name});
 const connected=live.state==="listening"||live.state==="speaking";
 return <><button ref={composer.buttonRef} type="button" className="friend-phone-button teacher-image-dock-button" aria-label={label} title={label} aria-haspopup="dialog" aria-expanded={open} disabled={!connected} onClick={()=>setOpen(true)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button>{open&&<QuickDialog title={label} onClose={()=>setOpen(false)}><div className="teacher-image-dock-content"><button type="button" className="btn secondary teacher-image-text-action" onClick={()=>{flushSync(()=>setOpen(false));composer.open()}}>{t("voice:textChat.ui.message")}</button><TeacherImageTools live={live} profile={profile} onSelected={()=>setOpen(false)}/></div></QuickDialog>}</>;
}

/** A single input slot keeps the microphone and automatic interrupt on one row. */
export function inputDock(live:Props["live"],profile:Props["profile"],composer:ReturnType<typeof useCallComposerDock>){
 if(!composer.button||!live.micEnabled||!(live.state==="listening"||live.state==="speaking"))return undefined;
 return live.guestMode?composer.button:<TeacherImageDock live={live} profile={profile} composer={composer}/>;
}

/** Still capture stays in the call document; no external camera activity or video-frame uploads. */
function TeacherStillCamera({live,onClose,onSelected}:{live:Props["live"];onClose:()=>void;onSelected:()=>void}){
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
 return <div className="teacher-still-camera"><video ref={videoRef} muted playsInline autoPlay aria-label={t("textbook.camera.previewAria")}/>{!ready&&!error&&<p role="status">{t("textbook.camera.starting")}</p>}<div className="vision-actions"><button type="button" className="vision-btn" disabled={!ready||taking||live.visionSending||live.state!=="listening"} onClick={()=>void take()}>{t(taking?"live.tools.sending":"live.tools.takePhoto")}</button><button type="button" className="vision-btn" onClick={onClose}>{t("textbook.camera.close")}</button></div>{error&&<p className="vision-error" role="alert">{error}</p>}</div>;
}
