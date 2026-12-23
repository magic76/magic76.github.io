import {useEffect,useRef,useState} from "react";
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
import "./photoNoteClass.css";

type Draft={file:File|null;text:string;time:number;token:string};
type Saved={owner:string;id:string;text:string;createdAt:number;photo:boolean};
const pendingKey="koolo_photo_class_pending_v1";
const draftKey="koolo_photo_class_draft_v1";
const prompts=["what","say","tell","buy","place","price"] as const;
function toDataUrl(file:File){return new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(reader.error);reader.readAsDataURL(file)})}
function fromDataUrl(value:string,name:string){const [head,data]=value.split(",");const type=/^data:(.*?);base64$/.exec(head)?.[1]||"image/jpeg";const bytes=Uint8Array.from(atob(data),char=>char.charCodeAt(0));return new File([bytes],name,{type})}
export function PhotoNoteClass({target,native}:{target:string;native:string}){
 const {t,i18n}=useTranslation(["photoNoteClass","common"]),navigate=useNavigate();
 const stringsReady=useRouteNamespace("photoNoteClass");
 const [open,setOpen]=useState(false),[step,setStep]=useState<1|2>(1),[draft,setDraft]=useState<Draft>({file:null,text:"",time:Date.now(),token:crypto.randomUUID()});
 const [preview,setPreview]=useState(""),[saved,setSaved]=useState<Saved|null>(null),[savedPhoto,setSavedPhoto]=useState<PagePhoto|null>(null),[error,setError]=useState(""),[recording,setRecording]=useState(false),[busy,setBusy]=useState(false);
 const camera=useRef<HTMLInputElement>(null),album=useRef<HTMLInputElement>(null),recorder=useRef<ReturnType<typeof listenOnce>|null>(null),restored=useRef(false);
 useEffect(()=>{if(!draft.file){setPreview("");return}const url=URL.createObjectURL(draft.file);setPreview(url);return()=>URL.revokeObjectURL(url)},[draft.file]);
 useEffect(()=>{if(restored.current)return;restored.current=true;try{const raw=sessionStorage.getItem(draftKey);if(!raw)return;const value=JSON.parse(raw) as {photo?:string;text?:string;time?:number;token?:string;step?:number};void(async()=>{let file:File|null=null;if(value.photo)file=fromDataUrl(value.photo,"photo-note.jpg");if(liveRef.current){setDraft({file,text:value.text||"",time:value.time||Date.now(),token:value.token||crypto.randomUUID()});setStep(value.step===2?2:1);setOpen(true)}})();}catch{sessionStorage.removeItem(draftKey)}},[]);
 const liveRef=useRef(true);useEffect(()=>{liveRef.current=true;return()=>{liveRef.current=false;recorder.current?.abort()}},[]);
 useEffect(()=>{let active=true;const owner=getAssessmentMemberId();if(!owner)return;try{const row=JSON.parse(localStorage.getItem(pendingKey)||"null") as Saved|null;if(!row||row.owner!==owner)return;setSaved(row);if(row.photo)void readPhotos(owner,0).then(rows=>{if(active)setSavedPhoto(rows.find(photo=>photo.id===row.id)||null)}).catch(()=>{})}catch{/* Ignore invalid local pointer; records remain in Voice Notes. */}return()=>{active=false}},[]);
 async function persistSession(){try{sessionStorage.setItem(draftKey,JSON.stringify({photo:draft.file?await toDataUrl(draft.file):"",text:draft.text,time:draft.time,token:draft.token,step}));return true}catch{setError("session");return false}}
 function updateText(text:string){setDraft(value=>({...value,text,time:!value.file&&!value.text.trim()?Date.now():value.time}));setError("")}
 function choose(file?:File){if(!file)return;setDraft(value=>({...value,file,time:Date.now(),token:crypto.randomUUID()}));setError("")}
 function dictate(){if(recorder.current){recorder.current.stop();return}if(!recognitionConstructor()){setError("unsupported");return}const prefix=draft.text.trim();const join=(text:string)=>[prefix,text.trim()].filter(Boolean).join(" ");setRecording(true);setError("");try{recorder.current=listenOnce(syncSpeechLocale(native),{partial:text=>updateText(join(text)),done:text=>{recorder.current=null;setRecording(false);updateText(join(text))},error:reason=>{recorder.current=null;setRecording(false);setError(reason==="not-allowed"||reason==="service-not-allowed"?"permission":"failed")}})}catch{setRecording(false);setError("failed")}}
 function close(){recorder.current?.abort();recorder.current=null;setRecording(false);setOpen(false)}
 async function save(andStudy:boolean){
  if(busy)return;const owner=getAssessmentMemberId();if(!owner){if(await persistSession())navigate("/account");return}if(!draft.file&&!draft.text.trim())return;
  setBusy(true);setError("");let id="";
  try{
   const createdAt=draft.time;
   if(draft.file){id=await saveShot({owner,file:draft.file,time:draft.time,token:draft.token});if(getAssessmentMemberId()!==owner)throw Error("Account changed");if(draft.text.trim())changeNote(owner,{id,text:draft.text.trim(),createdAt,spoken:syncSpeechLocale(native),target:syncSpeechLocale(target)})}
   else {const note:VoiceNote={id:crypto.randomUUID(),text:draft.text.trim(),createdAt,spoken:syncSpeechLocale(native),target:syncSpeechLocale(target)};changeNote(owner,note);id=note.id}
   const record:Saved={owner,id,text:draft.text.trim(),createdAt,photo:Boolean(draft.file)};
   if(!andStudy){localStorage.setItem(pendingKey,JSON.stringify(record));setSaved(record);setSavedPhoto(null);if(draft.file)void readPhotos(owner,0).then(rows=>setSavedPhoto(rows.find(photo=>photo.id===id)||null)).catch(()=>{})}
   sessionStorage.removeItem(draftKey);setDraft({file:null,text:"",time:Date.now(),token:crypto.randomUUID()});setStep(1);setOpen(false);
   if(andStudy){if(draft.file){const homePhotoId=stageHomePhoto(draft.file,draft.text.trim()?{owner,text:draft.text.trim()}:undefined);navigate(HOME_PHOTO_ROUTE,{state:{homePhotoId,portalMode:"free"}})}else navigate(CUSTOM_SCENARIO_PATH,{state:{customScenario:normalizeCustomScenario(draft.text)}})}
  }catch{if(draft.file&&id)await deletePhoto(owner,id).catch(()=>{});setError("storage")}finally{setBusy(false)}
 }
 function studySaved(){if(!saved||getAssessmentMemberId()!==saved.owner)return;if(saved.photo&&!savedPhoto)return;if(saved.photo&&savedPhoto){try{const file=photoFile(saved.owner,savedPhoto);const homePhotoId=stageHomePhoto(file,saved.text?{owner:saved.owner,text:saved.text}:undefined);navigate(HOME_PHOTO_ROUTE,{state:{homePhotoId,portalMode:"free"}})}catch{setError("storage")}}else navigate(CUSTOM_SCENARIO_PATH,{state:{customScenario:normalizeCustomScenario(saved.text)}})}
 const canContinue=Boolean(draft.file||draft.text.trim()),suggestions=prompts.map(key=>t(`prompts.${key}`));
 if(!stringsReady)return <p role="status">{t("common:loading")}</p>;
 return <section className="photo-note-class-entry">
  <button type="button" className="photo-note-class-open" onClick={()=>setOpen(true)}><span className="photo-note-class-camera"><Icon name="image"/></span><span><strong>{t("entry")}</strong><small>{t("hint")}</small></span></button>
  {saved&&<article className="photo-note-class-saved"><div className="photo-note-class-saved-image">{savedPhoto&&<img src={savedPhoto.preview} alt=""/>}<span>{new Date(saved.createdAt).toLocaleDateString(i18n.language)}</span></div><p>{saved.text||t("photoOnly")}</p><button type="button" className="btn" disabled={saved.photo&&!savedPhoto} onClick={studySaved}>{t("continue")}</button></article>}
  {open&&<QuickDialog title={t("title")} onClose={close}>
   <div className="photo-note-class" data-step={step}>
    <div className="photo-note-class-progress" aria-label={t("stepLabel",{current:step,total:2})}><span className={step===1?"active":"done"}/><span className={step===2?"active":""}/><small>{t(step===1?"stepPhoto":"stepReview")}</small>{step===2&&<button type="button" className="photo-note-class-top-back" disabled={busy} onClick={()=>setStep(1)}>{t("backEdit")}</button>}</div>
    {step===1?<>
     <div className="photo-note-class-photo">{preview?<><img src={preview} alt={t("photoPreview")}/><button className="btn secondary" type="button" onClick={()=>camera.current?.click()}>{t("retake")}</button></>:<><button type="button" className="photo-note-class-capture" onClick={()=>camera.current?.click()}><Icon name="image"/><span>{t("takePhoto")}</span></button><button className="btn secondary" type="button" onClick={()=>album.current?.click()}>{t("album")}</button></>}
      <input hidden ref={camera} type="file" accept="image/*" capture="environment" onChange={event=>{choose(event.currentTarget.files?.[0]);event.currentTarget.value=""}}/><input hidden ref={album} type="file" accept="image/*" onChange={event=>{choose(event.currentTarget.files?.[0]);event.currentTarget.value=""}}/>
     </div>
     <label className="photo-note-class-label">{t("noteLabel")}<textarea rows={3} value={draft.text} onChange={event=>updateText(event.target.value)} placeholder={t("placeholder")}/></label>
     <button type="button" className="btn secondary photo-note-class-dictate" aria-pressed={recording} onClick={dictate}><Icon name="mic"/>{t(recording?"stop":"speak")}</button>
     <div className="photo-note-class-prompts" aria-label={t("promptsLabel")}>{suggestions.map((prompt,index)=><button type="button" key={prompts[index]} onClick={()=>updateText(prompt)}>{prompt}</button>)}</div>
     <p role="status" className="photo-note-class-error">{error?t(`errors.${error}`):!recognitionConstructor()?t("errors.unsupported"):""}</p>
     <button type="button" className="btn photo-note-class-next" disabled={!canContinue||recording} onClick={()=>setStep(2)}>{t("next")}</button>
    </>:<>
     <article className="photo-note-class-review">{preview&&<img src={preview} alt={t("photoPreview")}/>}<div><p>{draft.text||t("photoOnly")}</p><small>{new Date(draft.time).toLocaleDateString(i18n.language)}</small></div></article>
     <div className="photo-note-class-actions"><button type="button" className="btn photo-note-class-next" disabled={busy} onClick={()=>void save(true)}>{busy?t("common:loading"):t("saveAndStudy")}</button><button type="button" className="btn secondary photo-note-class-next" disabled={busy} onClick={()=>void save(false)}>{t("saveOnly")}</button><p role="status">{error?t(`errors.${error}`):""}</p></div>
    </>}
   </div>
  </QuickDialog>}
 </section>;
}
