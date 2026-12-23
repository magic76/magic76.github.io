import {useLayoutEffect,useEffect,type RefObject,useRef,useState} from "react";
import {useNavigate} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {useRouteNamespace} from "../i18n/useRouteNamespace";
import {fetchAccountSession,getAssessmentMemberId} from "../lib/accountSession";
import {useAssessmentAccount} from "../teacher/useAssessmentAccount";
import {Icon} from "../components/Icon";
import {listenOnce,recognitionConstructor,syncSpeechLocale} from "../teacher/syncTeachingSpeech";
import {normalizeCustomScenario,CUSTOM_SCENARIO_PATH} from "../teacher/customScenario";
import {HOME_PHOTO_ROUTE,stageHomePhoto} from "./homePhotoHandoff";
import {deletePhoto,photoFile,readPhotos,saveShot,type PagePhoto} from "./photoNoteMedia";
import {changeNote,type VoiceNote} from "./voiceNoteStore";
import {requestPhotoCamera} from "./photoCamera";
import "./photoNoteClass.css";

type Draft={file:File|null;text:string;time:number;token:string};
type Saved={owner:string;id:string;text:string;createdAt:number;photo:boolean};
const pendingKey="koolo_photo_class_pending_v1";
const draftKey="koolo_photo_class_draft_v1";
const prompts=["what","say","buy","place"] as const;
function toDataUrl(file:File){return new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(reader.error);reader.readAsDataURL(file)})}
function fromDataUrl(value:string,name:string){const [head,data]=value.split(",");const type=/^data:(.*?);base64$/.exec(head)?.[1]||"image/jpeg";const bytes=Uint8Array.from(atob(data),char=>char.charCodeAt(0));return new File([bytes],name,{type})}
export function PhotoNoteClass({target,native,hideEntry=false,orb,takeCamera,openRequest=0,motionEnabled=true,onSaved}:{target:string;native:string;hideEntry?:boolean;orb?:RefObject<HTMLButtonElement|null>;takeCamera?:()=>Promise<MediaStream|null>|undefined;openRequest?:number;motionEnabled?:boolean;onSaved?:()=>void}){
 const {t,i18n}=useTranslation(["photoNoteClass","common"]),navigate=useNavigate();
 const stringsReady=useRouteNamespace("photoNoteClass");
 const {account}=useAssessmentAccount(),memberId=account?.user?.id||null;
 const [step,setStep]=useState<"idle"|"orb"|1|2|3>("idle"),[draft,setDraft]=useState<Draft>({file:null,text:"",time:Date.now(),token:crypto.randomUUID()});
 const [preview,setPreview]=useState(""),[saved,setSaved]=useState<Saved|null>(null),[savedPhoto,setSavedPhoto]=useState<PagePhoto|null>(null),[error,setError]=useState(""),[recording,setRecording]=useState(false),[busy,setBusy]=useState(false);
 const camera=useRef<HTMLInputElement>(null),album=useRef<HTMLInputElement>(null),video=useRef<HTMLVideoElement>(null),stream=useRef<MediaStream|null>(null),recorder=useRef<ReturnType<typeof listenOnce>|null>(null),restored=useRef(false);
 const [cameraError,setCameraError]=useState(false),[canSwitch,setCanSwitch]=useState(false),[facing,setFacing]=useState<"environment"|"user">("environment"),[flash,setFlash]=useState(false);
 const lastOpenRequest=useRef(0);
 const dialog=useRef<HTMLDialogElement>(null),frame=useRef<HTMLDivElement>(null);
 const [playing,setPlaying]=useState(false);
 const open=step!=="idle"&&stringsReady;
 const capturing=open&&(step==="orb"||step===1);
 useEffect(()=>{
  if(openRequest>lastOpenRequest.current){
   lastOpenRequest.current=openRequest;
   setCameraError(false);setPlaying(false);setFacing("environment");
   setStep(orb?.current&&motionEnabled&&!matchMedia("(prefers-reduced-motion: reduce)").matches?"orb":1);
  }
 },[openRequest,orb,motionEnabled]);
 useLayoutEffect(()=>{
  const node=dialog.current;
  if(!node||!open)return;
  node.showModal();
  return()=>node.close();
 },[open]);
 useLayoutEffect(()=>{dialog.current?.scrollTo(0,0)},[step]);
 // Invert the final box before paint. Animate the clip dimensions instead of
 // scaling the video on two axes, so object-fit keeps its natural proportions.
 useLayoutEffect(()=>{
  const stage=frame.current,first=orb?.current?.getBoundingClientRect();
  if(step!=="orb"||!open||!stage||!first)return;
  const last=stage.getBoundingClientRect();
  const start={left:first.left-last.left+"px",top:first.top-last.top+"px",width:first.width+"px",height:first.height+"px",borderRadius:"50%"};
  const end={left:"0px",top:"0px",width:last.width+"px",height:last.height+"px",borderRadius:"28px"};
  const morph=stage.animate([start,end],{duration:850,delay:0,fill:"backwards",easing:"cubic-bezier(.34,.12,.22,1)"});
  if(!playing)morph.pause();
  morph.onfinish=()=>setStep(1);
  return()=>{morph.onfinish=null;morph.cancel()};
 },[step,open,orb,playing]);
 useEffect(()=>{if(!draft.file){setPreview("");return}const url=URL.createObjectURL(draft.file);setPreview(url);return()=>URL.revokeObjectURL(url)},[draft.file]);
 useEffect(()=>{
  if(!capturing)return;
  let alive=true;
  const player=video.current;
  const stop=()=>{stream.current?.getTracks().forEach(track=>track.stop());stream.current=null;if(player)player.srcObject=null};
  // A stalled permission or decoder must never expand an empty viewfinder.
  let frameId:number|undefined;
  const fail=()=>{
   if(!alive)return;
   alive=false;stop();setCameraError(true);setStep(1);
  };
  const timeout=window.setTimeout(fail,10000);
  const ready=()=>{if(alive){clearTimeout(timeout);setPlaying(true)}};
  setPlaying(false);setCanSwitch(false);
  setCameraError(false);
  void(async()=>{try{
   const pressed=facing==="environment"?takeCamera?.():undefined;
   const next=await (pressed??requestPhotoCamera(facing));
   if(!next)throw Error("Camera unavailable");
   if(!alive){next.getTracks().forEach(track=>track.stop());return}
   stream.current=next;
   if(!player)throw Error("Preview unavailable");
   player.srcObject=next;
   await player.play();
   if(!alive)return;
   if(typeof player.requestVideoFrameCallback==="function")frameId=player.requestVideoFrameCallback(ready);
   else ready();
   if(!alive||!navigator.mediaDevices.enumerateDevices)return;
   const devices=await navigator.mediaDevices.enumerateDevices().catch(()=>[]);if(alive)setCanSwitch(devices.filter(device=>device.kind==="videoinput").length>1);
  }catch{fail()}})();
  return()=>{
   alive=false;clearTimeout(timeout);
   if(frameId!==undefined)player?.cancelVideoFrameCallback(frameId);
   stop();
  };
 },[capturing,facing,takeCamera]);
 function captureFrame(){const source=video.current;if(!source||source.readyState<2)throw Error("Camera not ready");const scale=Math.min(1,1280/source.videoWidth);const canvas=document.createElement("canvas");canvas.width=Math.round(source.videoWidth*scale);canvas.height=Math.round(source.videoHeight*scale);const context=canvas.getContext("2d");if(!context)throw Error("Canvas unavailable");context.drawImage(source,0,0,canvas.width,canvas.height);canvas.toBlob(blob=>{if(video.current!==source)return;if(!blob){setCameraError(true);return}choose(new File([blob],"photo-note.jpg",{type:"image/jpeg"}))},"image/jpeg",.84);setFlash(true);window.setTimeout(()=>setFlash(false),140);navigator.vibrate?.(12)}
 useEffect(()=>{if(restored.current)return;restored.current=true;try{const raw=sessionStorage.getItem(draftKey);if(!raw)return;const value=JSON.parse(raw) as {photo?:string;text?:string;time?:number;token?:string;step?:number};void(async()=>{let file:File|null=null;if(value.photo)file=fromDataUrl(value.photo,"photo-note.jpg");if(liveRef.current){setDraft({file,text:value.text||"",time:value.time||Date.now(),token:value.token||crypto.randomUUID()});setStep(value.step===3?3:2)}})();}catch{sessionStorage.removeItem(draftKey)}},[]);
 const liveRef=useRef(true);useEffect(()=>{liveRef.current=true;return()=>{liveRef.current=false;recorder.current?.abort()}},[]);
 useEffect(()=>{
  const refresh=()=>{void fetchAccountSession({fresh:true}).catch(()=>{})};
  window.addEventListener("focus",refresh);return()=>window.removeEventListener("focus",refresh);
 },[]);
 useEffect(()=>{
  let active=true;const owner=memberId;
  setSaved(null);setSavedPhoto(null);
  if(!owner||getAssessmentMemberId()!==owner)return;
  try{
   const row=JSON.parse(localStorage.getItem(pendingKey)||"null") as Saved|null;
   if(!row||row.owner!==owner)return;
   setSaved(row);
   if(row.photo)void readPhotos(owner,0).then(rows=>{if(active&&getAssessmentMemberId()===owner)setSavedPhoto(rows.find(photo=>photo.id===row.id)||null)}).catch(()=>{});
  }catch{/* Ignore invalid local pointer; records remain in Voice Notes. */}
  return()=>{active=false};
 },[memberId]);
 async function persistSession(){try{sessionStorage.setItem(draftKey,JSON.stringify({photo:draft.file?await toDataUrl(draft.file):"",text:draft.text,time:draft.time,token:draft.token,step}));return true}catch{setError("session");return false}}
 function updateText(text:string){setDraft(value=>({...value,text,time:!value.file&&!value.text.trim()?Date.now():value.time}));setError("")}
 function choose(file?:File){if(!file)return;setDraft(value=>({...value,file,time:Date.now(),token:crypto.randomUUID()}));setError("");setStep(2)}
 function dictate(){if(recorder.current){recorder.current.stop();return}if(!recognitionConstructor()){setError("unsupported");return}const prefix=draft.text.trim();const join=(text:string)=>[prefix,text.trim()].filter(Boolean).join(" ");setRecording(true);setError("");try{recorder.current=listenOnce(syncSpeechLocale(native),{partial:text=>updateText(join(text)),done:text=>{recorder.current=null;setRecording(false);updateText(join(text))},error:reason=>{recorder.current=null;setRecording(false);setError(reason==="not-allowed"||reason==="service-not-allowed"?"permission":"failed")}})}catch{setRecording(false);setError("failed")}}
 function close(){
  if(busy)return;
  recorder.current?.abort();recorder.current=null;setRecording(false);setStep("idle");
  setDraft({file:null,text:"",time:Date.now(),token:crypto.randomUUID()});setError("");
  try{sessionStorage.removeItem(draftKey)}catch{/* Storage may be disabled. */}
 }
 async function save(andStudy:boolean){
  if(busy||(!draft.file&&!draft.text.trim()))return;
  setBusy(true);setError("");
  // The camera stays available while the shared session lookup is pending;
  // saving waits for server-confirmed identity rather than guessing guest.
  if(!getAssessmentMemberId())await fetchAccountSession().catch(()=>{});
  const owner=getAssessmentMemberId();
  if(!liveRef.current)return;
  if(!owner){try{if(await persistSession()&&liveRef.current)navigate("/account")}finally{setBusy(false)}return}
  let id="";
  try{
   const createdAt=draft.time;
   if(draft.file){id=await saveShot({owner,file:draft.file,time:draft.time,token:draft.token});if(getAssessmentMemberId()!==owner)throw Error("Account changed");if(draft.text.trim())changeNote(owner,{id,text:draft.text.trim(),createdAt,spoken:syncSpeechLocale(native),target:syncSpeechLocale(target)})}
   else {const note:VoiceNote={id:crypto.randomUUID(),text:draft.text.trim(),createdAt,spoken:syncSpeechLocale(native),target:syncSpeechLocale(target)};changeNote(owner,note);id=note.id}
   const record:Saved={owner,id,text:draft.text.trim(),createdAt,photo:Boolean(draft.file)};
   if(andStudy&&draft.file){const key="koolo_learn_photo_studied_v1:"+encodeURIComponent(owner);let marks:Record<string,number>={};try{const current=JSON.parse(localStorage.getItem(key)||"{}");if(current&&typeof current==="object"&&!Array.isArray(current))marks=current}catch{/* Start with an empty owner-scoped map if local marks are invalid. */}localStorage.setItem(key,JSON.stringify({...marks,[id]:Date.now()}))}
   if(!andStudy){localStorage.setItem(pendingKey,JSON.stringify(record));setSaved(record);setSavedPhoto(null);if(draft.file)void readPhotos(owner,0).then(rows=>{if(liveRef.current&&getAssessmentMemberId()===owner)setSavedPhoto(rows.find(photo=>photo.id===id)||null)}).catch(()=>{})}
   sessionStorage.removeItem(draftKey);setDraft({file:null,text:"",time:Date.now(),token:crypto.randomUUID()});setStep("idle");onSaved?.();
   if(andStudy){if(draft.file){const homePhotoId=stageHomePhoto(draft.file,draft.text.trim()?{owner,text:draft.text.trim()}:undefined);navigate(HOME_PHOTO_ROUTE,{state:{homePhotoId,portalMode:"free",startVoice:true}})}else navigate(CUSTOM_SCENARIO_PATH,{state:{customScenario:normalizeCustomScenario(draft.text),startVoice:true}})}
  }catch{if(draft.file&&id)await deletePhoto(owner,id).catch(()=>{});setError("storage")}finally{setBusy(false)}
 }
 function studySaved(){if(!saved||getAssessmentMemberId()!==saved.owner)return;if(saved.photo&&savedPhoto?.id!==saved.id)return;if(saved.photo&&savedPhoto){try{const file=photoFile(saved.owner,savedPhoto);const homePhotoId=stageHomePhoto(file,saved.text?{owner:saved.owner,text:saved.text}:undefined);navigate(HOME_PHOTO_ROUTE,{state:{homePhotoId,portalMode:"free",startVoice:true}})}catch{setError("storage")}}else navigate(CUSTOM_SCENARIO_PATH,{state:{customScenario:normalizeCustomScenario(saved.text),startVoice:true}})}
 const ownSaved=saved?.owner===memberId?saved:null,ownPhoto=ownSaved&&savedPhoto?.id===ownSaved.id?savedPhoto:null;
 const canContinue=Boolean(draft.file||draft.text.trim()),suggestions=prompts.map(key=>t(`prompts.${key}`));
 if(!stringsReady)return null;
 return <section className="photo-note-class-entry">
  {!hideEntry&&ownSaved&&<article className="photo-note-class-saved"><div className="photo-note-class-saved-polaroid">{ownPhoto&&<img src={ownPhoto.preview} alt=""/>}<p>{ownSaved.text||t("photoOnly")}</p><small>{new Date(ownSaved.createdAt).toLocaleDateString(i18n.language)}</small></div><div className="photo-note-class-saved-text"><strong>{ownSaved.text||t("photoOnly")}</strong><small>{new Date(ownSaved.createdAt).toLocaleDateString(i18n.language)}</small></div><button type="button" className="btn" disabled={ownSaved.photo&&!ownPhoto} onClick={studySaved}>{t("continue")}</button></article>}
  {open&&<dialog ref={dialog} className="capture-flow" data-motion={motionEnabled?"on":"off"} data-playing={playing} data-orb={step==="orb"} aria-label={t("title")} onCancel={event=>{event.preventDefault();close()}}>
   <button type="button" className="photo-note-home-close" disabled={busy} aria-label={t("common:language.close")} onClick={close}>×</button>
   <div className="photo-note-class" data-step={step==="orb"?1:step}>
    {capturing?<><button type="button" className="photo-note-home-skip" onClick={()=>setStep(2)}>{t("skipPhoto")}</button>
     <div className="photo-note-class-camera-stage" ref={frame}>
      <video ref={video} className="photo-note-class-live" autoPlay muted playsInline aria-label={t("livePreview")}/>
      {step==="orb"&&!playing&&<button type="button" className="capture-cancel" aria-label={t("common:language.close")} onClick={close}/>}
      {cameraError&&<div className="photo-note-class-fallback"><p>{t("cameraFallback")}</p><div><button type="button" className="btn secondary" onClick={()=>camera.current?.click()}>{t("phoneCamera")}</button><button type="button" className="btn secondary" onClick={()=>album.current?.click()}>{t("album")}</button></div></div>}
      {flash&&<span className="photo-note-class-flash" aria-hidden="true"/>}
     </div>
      {!cameraError&&<div className="photo-note-class-camera-controls"><button type="button" className="photo-note-class-album" aria-label={t("album")} onClick={()=>album.current?.click()}><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="m5 17 4.5-4.5 3 3L16 12l3 3"/></svg></button><button type="button" className="photo-note-class-shutter" disabled={!playing} aria-label={t("shutter")} onClick={()=>{try{captureFrame()}catch{setCameraError(true)}}}/>{canSwitch&&<button type="button" className="photo-note-class-switch" aria-label={t("switchCamera")} onClick={()=>setFacing(value=>value==="environment"?"user":"environment")}><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 9a8 8 0 0 1 14-3l2 2"/><path d="M20 4v4h-4"/><path d="M20 15a8 8 0 0 1-14 3l-2-2"/><path d="M4 20v-4h4"/></svg></button>}</div>}
      <input hidden ref={camera} type="file" accept="image/*" capture="environment" onChange={event=>{choose(event.currentTarget.files?.[0]);event.currentTarget.value=""}}/><input hidden ref={album} type="file" accept="image/*" onChange={event=>{choose(event.currentTarget.files?.[0]);event.currentTarget.value=""}}/>
    </>:step===2?<>
     {preview&&<div className="photo-note-class-polaroid photo-note-class-text-polaroid"><img src={preview} alt={t("photoPreview")}/><p>{draft.text||" "}</p><small>{new Date(draft.time).toLocaleDateString(i18n.language)}</small></div>}
     <label className="photo-note-class-label">{t("noteLabel")}<textarea rows={2} value={draft.text} onChange={event=>updateText(event.target.value)} placeholder={t("placeholder")}/></label>
     <button type="button" className="btn secondary photo-note-class-dictate" aria-pressed={recording} onClick={dictate}><Icon name="mic"/>{t(recording?"stop":"speak")}</button>
     <div className="photo-note-class-prompts" aria-label={t("promptsLabel")}>{suggestions.map((prompt,index)=><button type="button" key={prompts[index]} data-selected={draft.text===prompt} onClick={()=>updateText(prompt)}>{prompt}</button>)}</div>
     <p role="status" className="photo-note-class-error">{error?t(`errors.${error}`):""}</p>
     <button type="button" className="btn photo-note-class-next" disabled={!canContinue||recording} onClick={()=>setStep(3)}>{t("next")}</button>
     <button type="button" className="btn secondary photo-note-class-next" disabled={recording} onClick={()=>{setDraft(value=>({...value,file:null}));setStep(1)}}>{t("retake")}</button>
    </>:<>
     <button type="button" className="photo-note-home-skip" disabled={busy} onClick={()=>setStep(2)}>{t("backEdit")}</button>
     <article className="photo-note-class-review"><div className="photo-note-class-polaroid photo-note-class-review-polaroid">{preview&&<img src={preview} alt={t("photoPreview")}/>}<p>{draft.text||t("photoOnly")}</p><small>{new Date(draft.time).toLocaleDateString(i18n.language)}</small></div><span className="photo-note-class-stamp">{t("pending")}</span></article>
     <div className="photo-note-class-actions"><button type="button" className="btn photo-note-class-next" disabled={busy} onClick={()=>void save(true)}>{busy?t("common:loading"):t("saveAndStudy")}</button><button type="button" className="btn secondary photo-note-class-next" disabled={busy} onClick={()=>void save(false)}>{t("saveOnly")}</button><p role="status">{error?t(`errors.${error}`):""}</p></div>
    </>}
   </div>
  </dialog>}
 </section>;
}
