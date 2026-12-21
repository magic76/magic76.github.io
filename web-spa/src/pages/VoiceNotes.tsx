import {PhotoNotes} from "./PhotoNotes";
import type {Shot} from "./photoNoteMedia";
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
 const input=useRef<HTMLInputElement>(null);
 const nativeTag=syncSpeechLocale(native),targetTag=syncSpeechLocale(target);
 const [spoken,setSpoken]=useState(nativeTag);
 const [notes,setNotes]=useState<VoiceNote[]|null>(()=>{try{return readNotes(owner)}catch{return null}});
 const [draft,setDraft]=useState(""),[editing,setEditing]=useState<VoiceNote|null>(null);
 const [status,setStatus]=useState(""),[active,setActive]=useState(false);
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
 function reset(){setDraft("");setEditing(null);setStatus("")}
 function update(note:VoiceNote,remove=false){
  if(getAssessmentMemberId()!==owner)return;
  try{
   setNotes(changeNote(owner,note,remove));
   if(!remove){reset();setStatus("saved")}else setStatus("");
  }catch{setStatus("storage")}
 }
 function save(text:string){
  if(!text.trim())return;
  const note=editing??{id:crypto.randomUUID(),createdAt:Date.now(),spoken,target:targetTag};
  setDraft(text);setEditing({...note,text});update({...note,text});
 }
 function dictate(){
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
    done:text=>{finish();save(join(text))},
    error:fail
   });
  }catch{fail("failed")}
 }
 const locked=active||Boolean(draft||editing);
 return <div className="voice-notes">
  <small>{t("lesson:voiceNotes.local")}</small>
  <div className="voice-notes-actions note-capture">
   {nativeTag!==targetTag&&<select aria-label={t("lesson:voiceNotes.language")} value={editing?.spoken??spoken} disabled={locked} onChange={event=>setSpoken(event.target.value)}>
    <option value={nativeTag}>{nativeName}</option><option value={targetTag}>{targetName}</option>
   </select>}
   <input hidden type="file" ref={input} accept="image/*" capture="environment" onChange={event=>{
    const file=event.currentTarget.files?.[0];event.currentTarget.value="";
    if(file&&getAssessmentMemberId()===owner)changeShot({file,owner,time:Date.now(),token:crypto.randomUUID()});
   }}/>
   <button type="button" className="btn secondary" disabled={locked||!!shot} onClick={()=>input.current?.click()}>{t("lesson:voiceNotes.photo")}</button>
   {supported&&!editing&&<button type="button" className="btn" onClick={dictate} aria-pressed={active}><Icon name="mic"/>{t(active?"phrasebook.recordStop":"lesson:voiceNotes.start")}</button>}
  </div>
  <textarea rows={3} readOnly={active} value={draft} aria-label={t("lesson:voiceNotes.title")} placeholder={t("lesson:voiceNotes.hint")} onChange={event=>{setDraft(event.target.value);setStatus("")}}/>
  {!active&&locked&&<div className="voice-notes-actions">
   <button type="button" className="btn" disabled={!draft.trim()} onClick={()=>save(draft)}>{t("lesson:voiceNotes.save")}</button>
   <button type="button" className="btn secondary" onClick={reset}>{t("englishAssessment.cancel")}</button>
  </div>}
  <span role="status">{status?t("lesson:voiceNotes."+status):!supported?t("lesson:voiceNotes.unsupported"):null}</span>
  {notes===null&&<button type="button" className="btn secondary" onClick={()=>{try{setNotes(readNotes(owner));setStatus("")}catch{setStatus("storage")}}}>{t("lesson:voiceNotes.reload")}</button>}
  <PhotoNotes owner={owner} shot={shot} clear={changeShot} locked={locked}/>
  {notes?.map(note=><article key={note.id}>
   <small>{new Date(note.createdAt).toLocaleString(i18n.language)} · {note.spoken} → {note.target}</small>
   <p>{note.text}</p>
   <div className="voice-notes-actions">
    <button type="button" className="btn secondary small" disabled={locked} onClick={event=>{setEditing(note);setDraft(note.text);setStatus("");event.currentTarget.closest(".voice-notes")?.querySelector("textarea")?.focus()}}>{t("lesson:voiceNotes.edit")}</button>
    <button type="button" className="btn secondary small" disabled={active||editing?.id===note.id} onClick={()=>{if(window.confirm(t("lesson:voiceNotes.confirm")))update(note,true)}}>{t("phrasebook.delete")}</button>
   </div>
  </article>)}
 </div>;
}
