import {lazy,Suspense,useCallback,useEffect,useRef,useState} from "react";
import {createPortal} from "react-dom";

import {CameraPendingThumbnail} from "./CameraParts";
import {TeacherCameraTip} from "./TeacherCameraTip";
import type {useCallComposerDock} from "../live/LiveComposer";

import {useTranslation} from "react-i18next";
import {useLiveSession} from "../live/useLiveSession";
import {useTeacherStore} from "../store/teacherStore";
import {getTeacherProfile} from "./teacherProfiles";
import {TeacherPinyinSetting} from "./TeacherPinyinSetting";
import {cameraPrompt} from "./cameraCompanion";

const MaterialLiveCamera=lazy(()=>import("./MaterialLiveCamera").then(m=>({default:m.MaterialLiveCamera})));

type Props={
 live:ReturnType<typeof useLiveSession>;
 store:ReturnType<typeof useTeacherStore.getState>;
 profile:ReturnType<typeof getTeacherProfile>;
 sessionActive:boolean;
 includePace?:boolean;
};

/** Optional teacher settings, separate from Live turn management. */
export function TeacherLiveTools({live,store:s,profile,sessionActive,includePace=false}:Props){
 const {t,i18n}=useTranslation(["lesson","teacher"]);
 return <details className="live-more"><summary>{t("live.tools.more")}</summary><div className="live-more-body">
   {includePace&&<div className={"live-config "+(sessionActive?"locked":"")}><div className="live-setup-grid">
    <label><span className="label">{t("tutor.paceLabel")}</span><select className="field" disabled={sessionActive} value={s.speakingPace} onChange={e=>s.setSpeakingPace(e.target.value as any)}><option value="slow">{t("tutor.shortSpeed.slow")}</option><option value="normal">{t("tutor.shortSpeed.normal")}</option><option value="fast">{t("tutor.shortSpeed.fast")}</option></select></label>
   </div>{sessionActive&&<p className="live-config-note">{t("live.tools.nextNote")}</p>}</div>}
   <TeacherPinyinSetting targetLanguage={s.targetLanguage} value={s.pronunciationAidMode} onChange={s.setPronunciationAidMode} english={i18n.language==="en"} />
   {!sessionActive&&<TeacherImageTools live={live} profile={profile}/> }
  </div></details>;
}

/** The existing image sender is shared by the pre-call settings and the connected dock. */
function TeacherImageTools({live,profile}:Pick<Props,"live">&{profile:Pick<Props["profile"],"name">}){
 const {t}=useTranslation("lesson");
 const [camera,setCamera]=useState(false);
 const galleryFile=useRef<HTMLInputElement>(null);
 return <div className="vision-box"><div className="vision-head"><strong>{t("live.tools.showImage",{name:profile.name})}</strong><span>{t("live.tools.imageExamples")}</span></div>{camera?<Suspense fallback={null}><MaterialLiveCamera live={live} shared stageOnly onClose={()=>setCamera(false)} onGallery={()=>galleryFile.current?.click()}/></Suspense>:<div className="vision-actions"><button className="vision-btn" disabled={live.state!=="listening"||live.visionSending} onClick={()=>setCamera(true)}>{live.visionSending?t("live.tools.sending"):t("live.tools.takePhoto")}</button><button className="vision-btn" disabled={live.state!=="listening"||live.visionSending} onClick={()=>galleryFile.current?.click()}>{t("live.tools.fromGallery")}</button></div>}<input ref={galleryFile} type="file" accept="image/*" hidden onChange={e=>{const f=e.target.files?.[0];e.currentTarget.value="";if(f)void live.sendImageFile(f,"",true)}}/>{live.lastImage&&<div className="vision-latest"><img src={live.lastImage.preview} alt={t("live.tools.latestAlt")}/><span><b>{t("live.tools.sentTo",{name:profile.name})}</b><small>{t("live.tools.latest")}{live.lastImage.width&&live.lastImage.height?" · "+live.lastImage.width+"×"+live.lastImage.height:""}</small></span></div>}{live.visionError&&<p className="vision-error">{live.visionError}</p>}</div>;
}

// The current voice transport already supports images for personal-key and metered calls.
function supportsLiveCamera(live:Pick<Props["live"],"guestMode"|"guestMetered"|"paidVoice">){
 return !live.guestMode||live.guestMetered||live.paidVoice;
}

/** No extra session or credentials: open the existing image tools on demand. */
export function TeacherImageDock({live,composer,showCameraTip,friendMode=false,autoOpen=false}:Pick<Props,"live">&{profile:Pick<Props["profile"],"name">;composer:ReturnType<typeof useCallComposerDock>;showCameraTip:boolean;friendMode?:boolean;autoOpen?:boolean}){
 const {t}=useTranslation("lesson");
 const [sharing,setSharing]=useState(false);
 const autoOpened=useRef(false);
 const galleryFile=useRef<HTMLInputElement>(null);
 const closeShared=useCallback(()=>{setSharing(false)},[]);
 const canShare=supportsLiveCamera(live);
 const stage=sharing?composer.buttonRef.current?.closest(".friend-phone-stage")??composer.buttonRef.current?.closest(".tide")??document.querySelector(".tide"):null;
 const label=t(sharing?"textbook.camera.close":!canShare?"live.tools.takePhoto":"textbook.camera.lookTogether");
 const connected=live.state==="listening"||live.state==="speaking";
 useEffect(()=>{
  if(autoOpen&&connected&&!autoOpened.current){autoOpened.current=true;setSharing(true)}
 },[autoOpen,connected]);
 return <><button ref={composer.buttonRef} type="button" className="friend-phone-button teacher-image-dock-button" aria-label={label} title={label} aria-expanded={sharing} aria-pressed={sharing} disabled={!connected} onClick={()=>setSharing(v=>!v)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true"><path d="M4 7h4l2-3h4l2 3h4a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z"/><circle cx="12" cy="13" r="4"/></svg></button>{live.pendingImage?.voiceOnly&&<CameraPendingThumbnail preview={live.pendingImage.preview} discard={live.discardStagedImage}/>} {showCameraTip&&canShare&&<TeacherCameraTip eligible={connected&&live.state==="listening"&&live.readingPhase==="ready"&&!live.openingProtected&&!live.muted&&!sharing&&!composer.expanded&&!live.visionSending&&!live.pendingImage&&!live.input&&!live.turns.some(turn=>Boolean(turn.input))}/>}<input ref={galleryFile} type="file" accept="image/*" hidden onChange={e=>{const f=e.target.files?.[0];e.currentTarget.value="";if(f&&connected){void live.sendImageFile(f,cameraPrompt(friendMode?"friend":"teacher","manual")).then(ok=>{if(!ok)void live.sendImageFile(f,"",true)})}}}/>{stage&&createPortal(<Suspense fallback={<span role="status">{t("textbook.camera.starting")}</span>}><MaterialLiveCamera live={live} shared stageOnly={!canShare} onClose={closeShared} onGallery={()=>galleryFile.current?.click()} friendMode={friendMode}/></Suspense>,stage)}</>;
}

/** Ordinary friend calls share the photo dock without changing teacher access policy. */
export function friendDock(live:Props["live"],profile:Pick<Props["profile"],"name">,composer:ReturnType<typeof useCallComposerDock>,available:boolean){
 if(!composer.button||!live.micEnabled||!(live.state==="listening"||live.state==="speaking"))return undefined;
 return available?<TeacherImageDock live={live} profile={profile} composer={composer} showCameraTip={false} friendMode/>:composer.button;
}

/** A single input slot keeps the microphone and automatic interrupt on one row. */
export function inputDock(live:Props["live"],profile:Props["profile"],composer:ReturnType<typeof useCallComposerDock>,ordinary=false,params?:URLSearchParams){
 if(!composer.button||!live.micEnabled||!(live.state==="listening"||live.state==="speaking"))return undefined;
 const autoOpen=params?.get("camera")==="1";
 const showCameraTip=!autoOpen&&ordinary&&!["grammar","material","scene","qa"].some(key=>params?.has(key));
 return supportsLiveCamera(live)?<TeacherImageDock live={live} profile={profile} composer={composer} showCameraTip={showCameraTip} autoOpen={autoOpen}/>:composer.button;
}
