import React,{useEffect,useRef,useState} from "react";
import {useNavigate} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {useRouteNamespace} from "../i18n/useRouteNamespace";
import {getAssessmentMemberId} from "../lib/accountSession";
import {QuickDialog} from "../components/QuickDialog";
import {Icon} from "../components/Icon";
import {listenOnce,recognitionConstructor,syncSpeechLocale} from "../teacher/syncTeachingSpeech";
import {normalizeCustomScenario,CUSTOM_SCENARIO_PATH} from "../teacher/customScenario";
import {HOME_PHOTO_ROUTE,stageHomePhoto} from "./homePhotoHandoff";
import {deletePhoto,photoFile,readPhotos,saveShot,type PagePhoto} from "./photoNoteMedia";
import {changeNote,type VoiceNote} from "./voiceNoteStore";
import {sharedCamera,moveOrbVideoTo,orbVideoElement} from "./cameraStream";
import "./photoNoteClass.css";

type Draft={file:File|null;text:string;time:number;token:string};
type Saved={owner:string;id:string;text:string;createdAt:number;photo:boolean};
const pendingKey="koolo_photo_class_pending_v1";
const draftKey="koolo_photo_class_draft_v1";
const prompts=["what","say","buy","place"] as const;
function toDataUrl(file:File){return new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(reader.error);reader.readAsDataURL(file)})}
function fromDataUrl(value:string,name:string){const [head,data]=value.split(",");const type=/^data:(.*?);base64$/.exec(head)?.[1]||"image/jpeg";const bytes=Uint8Array.from(atob(data),char=>char.charCodeAt(0));return new File([bytes],name,{type})}
function HomeShell({homeMode,title,closeLabel,onClose,children}:{homeMode:boolean;title:string;closeLabel:string;onClose:()=>void;children:React.ReactNode}){
 if(!homeMode)return <QuickDialog title={title} onClose={onClose}>{children}</QuickDialog>;
 return <div className="photo-note-home-page" role="dialog" aria-modal="true" aria-label={title}><button type="button" className="photo-note-home-close" aria-label={closeLabel} onClick={onClose}>×</button>{children}</div>;
}
export function PhotoNoteClass({target,native,hideEntry=false,homeMode=false,openRequest=0,motionEnabled=true,onSaved}:{target:string;native:string;hideEntry?:boolean;homeMode?:boolean;openRequest?:number;motionEnabled?:boolean;onSaved?:()=>void}){
 const {t,i18n}=useTranslation(["photoNoteClass","common"]),navigate=useNavigate();
 const stringsReady=useRouteNamespace("photoNoteClass");
 const [open,setOpen]=useState(false),[step,setStep]=useState<1|2|3>(1),[draft,setDraft]=useState<Draft>({file:null,text:"",time:Date.now(),token:crypto.randomUUID()});
 const [preview,setPreview]=useState(""),[saved,setSaved]=useState<Saved|null>(null),[savedPhoto,setSavedPhoto]=useState<PagePhoto|null>(null),[error,setError]=useState(""),[recording,setRecording]=useState(false),[busy,setBusy]=useState(false);
 const camera=useRef<HTMLInputElement>(null),album=useRef<HTMLInputElement>(null),video=useRef<HTMLVideoElement>(null),stream=useRef<MediaStream|null>(null),recorder=useRef<ReturnType<typeof listenOnce>|null>(null),restored=useRef(false);
 const [cameraError,setCameraError]=useState(false),[canSwitch,setCanSwitch]=useState(false),[facing,setFacing]=useState<"environment"|"user">("environment"),[flash,setFlash]=useState(false);
 const lastOpenRequest=useRef(0);
 useEffect(()=>{if(openRequest>lastOpenRequest.current){lastOpenRequest.current=openRequest;setFacing("environment");setOpen(true)}},[openRequest]);
 useEffect(()=>{if(!draft.file){setPreview("");return}const url=URL.createObjectURL(draft.file);setPreview(url);return()=>URL.revokeObjectURL(url)},[draft.file]);
 useEffect(()=>{
  if(!open||step!==1)return;
  let alive=true;
  const shared=homeMode&&facing==="environment"?sharedCamera():null;
  const stop=()=>{if(stream.current&&stream.current!==shared){stream.current.getTracks().forEach(track=>track.stop());if(video.current)video.current.srcObject=null}stream.current=null};
  setCameraError(false);
  void(async()=>{try{
   if(!navigator.mediaDevices?.getUserMedia)throw Error("unsupported");
   const next=shared||await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:facing},width:{ideal:1280},height:{ideal:960}},audio:false});
   if(!alive){if(next!==shared)next.getTracks().forEach(track=>track.stop());return}
   stream.current=next;if(video.current){video.current.srcObject=next;await video.current.play()}
   const devices=await navigator.mediaDevices.enumerateDevices();if(alive)setCanSwitch(devices.filter(device=>device.kind==="videoinput").length>1);
  }catch{if(alive){stop();setCameraError(true)}}})();
  return()=>{alive=false;stop()};
 },[open,step,facing,homeMode]);
 function captureFrame(){const source=video.current;if(!source||source.readyState<2)throw Error("Camera not ready");const scale=Math.min(1,1280/source.videoWidth);const canvas=document.createElement("canvas");canvas.width=Math.round(source.videoWidth*scale);canvas.height=Math.round(source.videoHeight*scale);const context=canvas.getContext("2d");if(!context)throw Error("Canvas unavailable");context.drawImage(source,0,0,canvas.width,canvas.height);canvas.toBlob(blob=>{if(blob)choose(new File([blob],"photo-note.jpg",{type:"image/jpeg"}))},"image/jpeg",.84);setFlash(true);window.setTimeout(()=>setFlash(false),140);navigator.vibrate?.(12)}
 useEffect(()=>{if(restored.current)return;restored.current=true;try{const raw=sessionStorage.getItem(draftKey);if(!raw)return;const value=JSON.parse(raw) as {photo?:string;text?:string;time?:number;token?:string;step?:number};void(async()=>{let file:File|null=null;if(value.photo)file=fromDataUrl(value.photo,"photo-note.jpg");if(liveRef.current){setDraft({file,text:value.text||"",time:value.time||Date.now(),token:value.token||crypto.randomUUID()});setStep(value.step===3?3:value.step===2?2:1);setOpen(true)}})();}catch{sessionStorage.removeItem(draftKey)}},[]);
 const liveRef=useRef(true);useEffect(()=>{liveRef.current=true;return()=>{liveRef.current=false;recorder.current?.abort()}},[]);
 useEffect(()=>{let active=true;const owner=getAssessmentMemberId();if(!owner)return;try{const row=JSON.parse(localStorage.getItem(pendingKey)||"null") as Saved|null;if(!row||row.owner!==owner)return;setSaved(row);if(row.photo)void readPhotos(owner,0).then(rows=>{if(active)setSavedPhoto(rows.find(photo=>photo.id===row.id)||null)}).catch(()=>{})}catch{/* Ignore invalid local pointer; records remain in Voice Notes. */}return()=>{active=false}},[]);
 async function persistSession(){try{sessionStorage.setItem(draftKey,JSON.stringify({photo:draft.file?await toDataUrl(draft.file):"",text:draft.text,time:draft.time,token:draft.token,step}));return true}catch{setError("session");return false}}
 function updateText(text:string){setDraft(value=>({...value,text,time:!value.file&&!value.text.trim()?Date.now():value.time}));setError("")}
 function choose(file?:File){if(!file)return;setDraft(value=>({...value,file,time:Date.now(),token:crypto.randomUUID()}));setError("");if(homeMode)setStep(2)}
 function dictate(){if(recorder.current){recorder.current.stop();return}if(!recognitionConstructor()){setError("unsupported");return}const prefix=draft.text.trim();const join=(text:string)=>[prefix,text.trim()].filter(Boolean).join(" ");setRecording(true);setError("");try{recorder.current=listenOnce(syncSpeechLocale(native),{partial:text=>updateText(join(text)),done:text=>{recorder.current=null;setRecording(false);updateText(join(text))},error:reason=>{recorder.current=null;setRecording(false);setError(reason==="not-allowed"||reason==="service-not-allowed"?"permission":"failed")}})}catch{setRecording(false);setError("failed")}}
 function close(){recorder.current?.abort();recorder.current=null;setRecording(false);setOpen(false);if(homeMode)window.dispatchEvent(new Event("koolo-home-camera-close"))}
 async function save(andStudy:boolean){
  if(busy)return;const owner=getAssessmentMemberId();if(!owner){if(await persistSession())navigate("/account");return}if(!draft.file&&!draft.text.trim())return;
  setBusy(true);setError("");let id="";
  try{
   const createdAt=draft.time;
   if(draft.file){id=await saveShot({owner,file:draft.file,time:draft.time,token:draft.token});if(getAssessmentMemberId()!==owner)throw Error("Account changed");if(draft.text.trim())changeNote(owner,{id,text:draft.text.trim(),createdAt,spoken:syncSpeechLocale(native),target:syncSpeechLocale(target)})}
   else {const note:VoiceNote={id:crypto.randomUUID(),text:draft.text.trim(),createdAt,spoken:syncSpeechLocale(native),target:syncSpeechLocale(target)};changeNote(owner,note);id=note.id}
   const record:Saved={owner,id,text:draft.text.trim(),createdAt,photo:Boolean(draft.file)};
   if(andStudy&&draft.file){const key="koolo_learn_photo_studied_v1:"+encodeURIComponent(owner);let marks:Record<string,number>={};try{const current=JSON.parse(localStorage.getItem(key)||"{}");if(current&&typeof current==="object"&&!Array.isArray(current))marks=current}catch{/* Start with an empty owner-scoped map if local marks are invalid. */}localStorage.setItem(key,JSON.stringify({...marks,[id]:Date.now()}))}
   if(!andStudy){localStorage.setItem(pendingKey,JSON.stringify(record));setSaved(record);setSavedPhoto(null);if(draft.file)void readPhotos(owner,0).then(rows=>setSavedPhoto(rows.find(photo=>photo.id===id)||null)).catch(()=>{})}
   sessionStorage.removeItem(draftKey);setDraft({file:null,text:"",time:Date.now(),token:crypto.randomUUID()});setStep(1);setOpen(false);onSaved?.();
   if(andStudy){if(draft.file){const homePhotoId=stageHomePhoto(draft.file,draft.text.trim()?{owner,text:draft.text.trim()}:undefined);navigate(HOME_PHOTO_ROUTE,{state:{homePhotoId,portalMode:"free",startVoice:true}})}else navigate(CUSTOM_SCENARIO_PATH,{state:{customScenario:normalizeCustomScenario(draft.text),startVoice:true}})}
  }catch{if(draft.file&&id)await deletePhoto(owner,id).catch(()=>{});setError("storage")}finally{setBusy(false)}
 }
 function studySaved(){if(!saved||getAssessmentMemberId()!==saved.owner)return;if(saved.photo&&!savedPhoto)return;if(saved.photo&&savedPhoto){try{const file=photoFile(saved.owner,savedPhoto);const homePhotoId=stageHomePhoto(file,saved.text?{owner:saved.owner,text:saved.text}:undefined);navigate(HOME_PHOTO_ROUTE,{state:{homePhotoId,portalMode:"free",startVoice:true}})}catch{setError("storage")}}else navigate(CUSTOM_SCENARIO_PATH,{state:{customScenario:normalizeCustomScenario(saved.text),startVoice:true}})}
 const canContinue=Boolean(draft.file||draft.text.trim()),suggestions=prompts.map(key=>t(`prompts.${key}`));
 if(!stringsReady)return <p role="status">{t("common:loading")}</p>;
 return <section className={"photo-note-class-entry"+(homeMode?" photo-note-class-home":"")} data-motion={motionEnabled?"on":"off"}>
  {!hideEntry&&!homeMode&&<button type="button" className="photo-note-class-open" onClick={()=>{setFacing("environment");setOpen(true)}}><span className="photo-note-class-camera"><Icon name="image"/></span><span><strong>{t("entry")}</strong><small>{t("hint")}</small></span></button>}
  {!hideEntry&&saved&&<article className="photo-note-class-saved"><div className="photo-note-class-saved-polaroid">{savedPhoto&&<img src={savedPhoto.preview} alt=""/>}<p>{saved.text||t("photoOnly")}</p><small>{new Date(saved.createdAt).toLocaleDateString(i18n.language)}</small></div><div className="photo-note-class-saved-text"><strong>{saved.text||t("photoOnly")}</strong><small>{new Date(saved.createdAt).toLocaleDateString(i18n.language)}</small></div><button type="button" className="btn" disabled={saved.photo&&!savedPhoto} onClick={studySaved}>{t("continue")}</button></article>}
  {open&&<HomeShell homeMode={homeMode} title={t("title")} closeLabel={t("common:language.close")} onClose={close}>
   <div className="photo-note-class" data-step={step}>
    {!homeMode&&<div className="photo-note-class-progress" aria-label={t("stepLabel",{current:step,total:2})}><span className={step===1?"active":"done"}/><span className={step===2?"active":""}/><small>{t(step===1?"stepPhoto":"stepReview")}</small>{step===2&&<button type="button" className="photo-note-class-top-back" disabled={busy} onClick={()=>setStep(1)}>{t("backEdit")}</button>}</div>}
    {step===1?<>{homeMode&&<button type="button" className="photo-note-home-skip" onClick={()=>setStep(2)}>{t("skipPhoto")}</button>}
     <div className="photo-note-class-camera-stage" ref={node=>{if(node&&homeMode){const moved=moveOrbVideoTo(node);if(moved){moved.className="photo-note-class-live is-playing";video.current=moved}}}}>
      {!cameraError&&(!homeMode||!orbVideoElement())&&<video ref={video} className="photo-note-class-live" autoPlay muted playsInline aria-label={t("livePreview")} onPlaying={event=>event.currentTarget.classList.add("is-playing")}/>}
      {cameraError&&<div className="photo-note-class-fallback"><p>{t("cameraFallback")}</p><div><button type="button" className="btn secondary" onClick={()=>camera.current?.click()}>{t("phoneCamera")}</button><button type="button" className="btn secondary" onClick={()=>album.current?.click()}>{t("album")}</button></div></div>}
      {preview&&<div className="photo-note-class-polaroid"><img src={preview} alt={t("photoPreview")}/><p>{draft.text||" "}</p></div>}
      {flash&&<span className="photo-note-class-flash" aria-hidden="true"/>}
      {!cameraError&&<div className="photo-note-class-camera-controls"><button type="button" className="photo-note-class-album" aria-label={t("album")} onClick={()=>album.current?.click()}><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="m5 17 4.5-4.5 3 3L16 12l3 3"/></svg></button><button type="button" className="photo-note-class-shutter" aria-label={t("shutter")} onClick={()=>{try{captureFrame()}catch{setCameraError(true)}}}/>{canSwitch&&<button type="button" className="photo-note-class-switch" aria-label={t("switchCamera")} onClick={()=>setFacing(value=>value==="environment"?"user":"environment")}><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 9a8 8 0 0 1 14-3l2 2"/><path d="M20 4v4h-4"/><path d="M20 15a8 8 0 0 1-14 3l-2-2"/><path d="M4 20v-4h4"/></svg></button>}</div>}
      {preview&&<button className="btn secondary photo-note-class-retake" type="button" onClick={()=>setDraft(value=>({...value,file:null}))}>{t("retake")}</button>}
      <input hidden ref={camera} type="file" accept="image/*" capture="environment" onChange={event=>{choose(event.currentTarget.files?.[0]);event.currentTarget.value=""}}/><input hidden ref={album} type="file" accept="image/*" onChange={event=>{choose(event.currentTarget.files?.[0]);event.currentTarget.value=""}}/>
     </div>
     {!homeMode&&<><label className="photo-note-class-label">{t("noteLabel")}<textarea rows={3} value={draft.text} onChange={event=>updateText(event.target.value)} placeholder={t("placeholder")}/></label>
     <button type="button" className="btn secondary photo-note-class-dictate" aria-pressed={recording} onClick={dictate}><Icon name="mic"/>{t(recording?"stop":"speak")}</button>
     <div className="photo-note-class-prompts" aria-label={t("promptsLabel")}>{suggestions.map((prompt,index)=><button type="button" key={prompts[index]} onClick={()=>updateText(prompt)}>{prompt}</button>)}</div>
     <p role="status" className="photo-note-class-error">{error?t(`errors.${error}`):!recognitionConstructor()?t("errors.unsupported"):""}</p>
     <button type="button" className="btn photo-note-class-next" disabled={!canContinue||recording} onClick={()=>setStep(2)}>{t("next")}</button></>}
    </>:step===2&&homeMode?<>
     {preview&&<div className="photo-note-class-polaroid photo-note-class-text-polaroid"><img src={preview} alt={t("photoPreview")}/><p>{draft.text||" "}</p><small>{new Date(draft.time).toLocaleDateString(i18n.language)}</small></div>}
     <label className="photo-note-class-label">{t("noteLabel")}<textarea rows={2} value={draft.text} onChange={event=>updateText(event.target.value)} placeholder={t("placeholder")}/></label>
     <button type="button" className="btn secondary photo-note-class-dictate" aria-pressed={recording} onClick={dictate}><Icon name="mic"/>{t(recording?"stop":"speak")}</button>
     <div className="photo-note-class-prompts" aria-label={t("promptsLabel")}>{suggestions.map((prompt,index)=><button type="button" key={prompts[index]} data-selected={draft.text===prompt} onClick={()=>updateText(prompt)}>{prompt}</button>)}</div>
     <p role="status" className="photo-note-class-error">{error?t(`errors.${error}`):""}</p>
     <button type="button" className="btn photo-note-class-next" disabled={!canContinue||recording} onClick={()=>setStep(3)}>{t("next")}</button>
     <button type="button" className="btn secondary photo-note-class-next" onClick={()=>{setDraft(value=>({...value,file:null}));setStep(1)}}>{t("retake")}</button>
    </>:<>
     <article className="photo-note-class-review"><div className="photo-note-class-polaroid photo-note-class-review-polaroid">{preview&&<img src={preview} alt={t("photoPreview")}/>}<p>{draft.text||t("photoOnly")}</p><small>{new Date(draft.time).toLocaleDateString(i18n.language)}</small></div><span className="photo-note-class-stamp">{t("pending")}</span></article>
     <div className="photo-note-class-actions"><button type="button" className="btn photo-note-class-next" disabled={busy} onClick={()=>void save(true)}>{busy?t("common:loading"):t("saveAndStudy")}</button><button type="button" className="btn secondary photo-note-class-next" disabled={busy} onClick={()=>void save(false)}>{t("saveOnly")}</button><p role="status">{error?t(`errors.${error}`):""}</p></div>
    </>}
   </div>
  </HomeShell>}
 </section>;
}
