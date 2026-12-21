import {PhotoNotes} from "./PhotoNotes";
import {deletePhoto,isPhotoNoteId,saveShot,type Shot} from "./photoNoteMedia";
import {useRouteNamespace} from "../i18n/useRouteNamespace";
import {useEffect,useRef,useState} from "react";
import {useTranslation} from "react-i18next";
import {Link} from "react-router-dom";
import {Icon} from "../components/Icon";
import {getAssessmentMemberId} from "../lib/accountSession";
import {listenOnce,recognitionConstructor,syncSpeechLocale} from "../teacher/syncTeachingSpeech";
import {useAssessmentAccount} from "../teacher/useAssessmentAccount";
import {readNotes,changeNote,type VoiceNote} from "./voiceNoteStore";
import "./voiceNotes.css";

type Props={shot:Shot|null;changeShot:(value:Shot|null)=>void;native:string;target:string;nativeName:string;targetName:string};
export default function VoiceNotes(props:Props){
 const {t}=useTranslation("common");
 const {account,loading}=useAssessmentAccount();
 const stringsReady=useRouteNamespace("lesson");
 if(loading||!stringsReady)return <p role="status">{t("loading")}</p>;
 const owner=account?.user?.id;
 if(!owner)return <Link className="btn" to="/account">{t("guestTrial.signInAction")}</Link>;
 return <Notebook key={owner} owner={owner} {...props}/>;
}

function Notebook({owner,shot,changeShot,native,target,nativeName,targetName}:Props&{owner:string}){
 const {t,i18n}=useTranslation("teacher");
 const input=useRef<HTMLInputElement>(null),editor=useRef<HTMLTextAreaElement>(null);
 const nativeTag=syncSpeechLocale(native),targetTag=syncSpeechLocale(target);
 const [spoken,setSpoken]=useState(nativeTag);
 const [notes,setNotes]=useState<VoiceNote[]|null>(()=>{try{return readNotes(owner)}catch{return null}});
 const [draft,setDraft]=useState(""),[editing,setEditing]=useState<VoiceNote|null>(null);
 const [status,setStatus]=useState(""),[active,setActive]=useState(false),[saving,setSaving]=useState(false);
 const [preview,setPreview]=useState(""),[revision,reloadPhotos]=useState(0);
 const pending=shot?.owner===owner?shot:null;
 const savingRef=useRef(false);
 const recorder=useRef<ReturnType<typeof listenOnce>|null>(null);
 const supported=typeof window!=="undefined"&&Boolean(recognitionConstructor());
 useEffect(()=>{
  function hide(){
   if(document.hidden&&recorder.current){
    recorder.current.abort();recorder.current=null;setActive(false);setStatus("failed");
   }
  }
  document.addEventListener("visibilitychange",hide);
  return ()=>{document.removeEventListener("visibilitychange",hide);recorder.current?.abort()};
 },[]);
 useEffect(()=>{
  if(!pending){setPreview("");return}
  const url=URL.createObjectURL(pending.file);
  setPreview(url);
  return ()=>URL.revokeObjectURL(url);
 },[pending]);
 function reset(){setDraft("");setEditing(null);changeShot(null);setStatus("")}
 function update(note:VoiceNote,remove=false){
  if(getAssessmentMemberId()!==owner)return;
  try{
   setNotes(changeNote(owner,note,remove));
   if(!remove){reset();setStatus("saved")}else setStatus("");
  }catch{setStatus("storage")}
 }
 async function save(text:string){
  if(savingRef.current||getAssessmentMemberId()!==owner||(!text.trim()&&!pending&&!editing))return;
  if(!pending){
   if(!text.trim()){
    if(!editing||!isPhotoNoteId(owner,editing.id))return;
    try{setNotes(changeNote(owner,editing,true));reset();setStatus("saved")}catch{setStatus("storage")}
    return;
   }
   const note=editing??{id:crypto.randomUUID(),createdAt:Date.now(),spoken,target:targetTag};
   setDraft(text);setEditing({...note,text});update({...note,text});
   return;
  }
  savingRef.current=true;setSaving(true);setStatus("");
  let id:string|undefined;
  try{
   id=await saveShot(pending);
   if(getAssessmentMemberId()!==owner)return;
   if(text.trim())setNotes(changeNote(owner,{id,text,createdAt:pending.time,spoken,target:targetTag}));
   reloadPhotos(n=>n+1);reset();setStatus("saved");
  }catch{
   if(id&&getAssessmentMemberId()===owner)await deletePhoto(owner,id).catch(()=>{});
   setStatus("storage");
  }finally{savingRef.current=false;setSaving(false)}
 }
 function edit(note:VoiceNote){
  setEditing(note);setDraft(note.text);setStatus("");
  editor.current?.focus();
 }
 async function removePhoto(id:string){
  if(savingRef.current||getAssessmentMemberId()!==owner||!window.confirm(t("lesson:voiceNotes.confirm")))return;
  savingRef.current=true;setSaving(true);setStatus("");
  let note:VoiceNote|undefined,removed=false;
  try{
   note=readNotes(owner).find(row=>row.id===id);
   if(note){setNotes(changeNote(owner,note,true));removed=true}
   await deletePhoto(owner,id);reloadPhotos(n=>n+1);
  }catch{
   if(removed&&note&&getAssessmentMemberId()===owner){
    try{setNotes(changeNote(owner,note))}catch{/* Keep the failure visible. */}
   }
   setStatus("storage");
  }finally{savingRef.current=false;setSaving(false)}
 }
 function dictate(){
  if(savingRef.current||getAssessmentMemberId()!==owner)return;
  if(recorder.current){recorder.current.stop();return}
  setStatus("");setActive(true);
  const join=(text:string)=>text.trim().startsWith(draft.trim())?text.trim():[draft.trim(),text.trim()].filter(Boolean).join(" ");
  function finish(){recorder.current=null;setActive(false)}
  function fail(reason:string){
   finish();setStatus(["not-allowed","service-not-allowed","audio-capture"].includes(reason)?"permission":"failed");
  }
  try{
   recorder.current=listenOnce(spoken,{
    partial:text=>{if(text.trim())setDraft(join(text))},
    done:text=>{finish();const combined=join(text);if(pending)setDraft(combined);else void save(combined)},
    error:fail
   });
  }catch{fail("failed")}
 }
 const locked=active||saving||Boolean(pending||draft||editing);
 return <div className="voice-notes">
  <small>{t("lesson:voiceNotes.local")}</small>
  <div className="voice-notes-actions note-capture">
   {nativeTag!==targetTag&&<label className="note-language">
    <small>{t("lesson:voiceNotes.language")}</small>
    <select value={editing?.spoken??spoken} disabled={active||saving||!!editing} onChange={event=>setSpoken(event.target.value)}>
     <option value={nativeTag}>{nativeName}</option><option value={targetTag}>{targetName}</option>
    </select>
   </label>}
   <input hidden type="file" ref={input} accept="image/*" capture="environment" onChange={event=>{
    const file=event.currentTarget.files?.[0];event.currentTarget.value="";
    if(file&&getAssessmentMemberId()===owner)changeShot({file,owner,time:Date.now(),token:crypto.randomUUID()});
   }}/>
   <button type="button" className="btn secondary" disabled={active||saving||!!editing} onClick={()=>input.current?.click()}>{t("lesson:voiceNotes.photo")}</button>
   {supported&&!editing&&<button type="button" className="btn" disabled={saving} onClick={dictate} aria-pressed={active}><Icon name="mic"/>{t(active?"phrasebook.recordStop":"lesson:voiceNotes.start")}</button>}
  </div>
  {pending&&preview&&<div className="voice-notes-actions note-photo-draft">
   <img src={preview} alt={t("lesson:voiceNotes.photo")}/>
   <button type="button" className="btn secondary" disabled={active||saving} onClick={()=>changeShot(null)}>{t("englishAssessment.cancel")} · {t("lesson:voiceNotes.photo")}</button>
  </div>}
  <textarea ref={editor} rows={3} readOnly={active||saving} value={draft} aria-label={t("lesson:voiceNotes.title")} placeholder={t(pending?"lesson:voiceNotes.photoHint":"lesson:voiceNotes.hint")} onChange={event=>{setDraft(event.target.value);setStatus("")}}/>
  {!active&&locked&&<div className="voice-notes-actions">
   <button type="button" className="btn" disabled={saving||(!pending&&!draft.trim()&&!(editing&&isPhotoNoteId(owner,editing.id)))} onClick={()=>void save(draft)}>{t("lesson:voiceNotes.save")}</button>
   <button type="button" className="btn secondary" disabled={saving} onClick={reset}>{t("englishAssessment.cancel")}</button>
  </div>}
  <span role="status">{saving?t("common:loading"):status?t("lesson:voiceNotes."+status):!supported?t("lesson:voiceNotes.unsupported"):null}</span>
  {notes===null&&<button type="button" className="btn secondary" onClick={()=>{try{setNotes(readNotes(owner));setStatus("")}catch{setStatus("storage")}}}>{t("lesson:voiceNotes.reload")}</button>}
  <PhotoNotes key={revision} owner={owner} notes={notes??[]} locked={locked} onRemove={removePhoto}
   onEdit={id=>edit(notes?.find(row=>row.id===id)??{id,text:"",createdAt:Number(id.split(":")[2]),spoken,target:targetTag})}/>
  {notes?.filter(note=>!isPhotoNoteId(owner,note.id)).map(note=><article key={note.id}>
   <small>{new Date(note.createdAt).toLocaleString(i18n.language)} · {note.spoken} → {note.target}</small>
   <p>{note.text}</p>
   <div className="voice-notes-actions">
    <button type="button" className="btn secondary small" disabled={locked} onClick={()=>edit(note)}>{t("lesson:voiceNotes.edit")}</button>
    <button type="button" className="btn secondary small" disabled={saving||active||editing?.id===note.id} onClick={()=>{if(window.confirm(t("lesson:voiceNotes.confirm")))update(note,true)}}>{t("phrasebook.delete")}</button>
   </div>
  </article>)}
 </div>;
}
