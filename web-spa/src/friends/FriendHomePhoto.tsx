import {CallPhotoCard} from "./CallPhotoCard";
import {getAssessmentMemberId} from "../lib/accountSession";
import {geminiKey} from "../lib/runtime";
import {isFriendCallActive} from "./friendVoiceStatusKey";
import {useEffect,useRef,useState} from "react";
import {useLocation} from "react-router-dom";
import {useTranslation} from "react-i18next";
import type {ReturnTypeOfLive} from "../live/types";
import {canSendHomePhoto,clearHomePhoto,readHomePhoto,withPhotoNote} from "../pages/homePhotoHandoff";
import {targetSpokenLanguage} from "../teacher/targetLanguages";
import "../pages/homePhotoEntry.css";

export function useFriendHomePhoto(enabled:boolean){
 const location=useLocation(),id=location.state?.homePhotoId;
 const [selection,setSelection]=useState(()=>readHomePhoto(id,enabled,getAssessmentMemberId()));
 const [enteredWithPhoto]=useState(()=>Boolean(selection));
 const [confirmed,setConfirmed]=useState(()=>location.state?.startVoice===true);
 useEffect(()=>{if(enabled)clearHomePhoto(id)},[enabled,id]);
 const [sentNote,setSentNote]=useState("");
 const card=(live:ReturnTypeOfLive)=><CallPhotoCard key={sentNote?"opening":"regular"} live={live} sentNote={sentNote}/>;
 return {card,setSentNote,file:selection?.file,selection,setSelection,enteredWithPhoto,confirmed,confirm:()=>setConfirmed(true)};
}
type Photo=ReturnType<typeof useFriendHomePhoto>;

export function FriendHomePhoto({photo,live,language,teacher=false}:{photo:Photo;live:ReturnTypeOfLive;language:string;teacher?:boolean}){
 const {t}=useTranslation("homePhoto");
 const active=isFriendCallActive(live.state);
 const {file,selection,setSelection,setSentNote,confirmed,confirm}=photo;
 const note=selection?.note;
 const [preview,setPreview]=useState("");
 const [failed,setFailed]=useState(false);
 const sending=useRef(false),input=useRef<HTMLInputElement>(null);
 useEffect(()=>{
  if(!file){setPreview("");return}
  const url=URL.createObjectURL(file);
  setPreview(url);
  return()=>URL.revokeObjectURL(url);
 },[file]);
 const ready=canSendHomePhoto(live);
 const send=live.sendImageFile;
 useEffect(()=>{
  if(!file||!confirmed||!ready||failed||sending.current)return;
  if(note&&note.owner!==getAssessmentMemberId()){setSelection(null);return}
  sending.current=true;
  const prompt=teacher?"You are the selected language teacher. Look at this photo as the first learning turn. In "+targetSpokenLanguage(language)+", help the learner understand what is shown, including any visible text if relevant, and ask one concise question. Follow the existing teaching language policy. Do not give a separate greeting. Do not invent unreadable details.":"Continue this same conversation as Zoe. In "+targetSpokenLanguage(language)+", ask ONE simple question about this photo and wait for the person's answer. If they get stuck, offer a brief example reply in that language. Help them name things in the photo naturally when asked. Do not greet again, restart the conversation or give a long description.";
  void send(file,withPhotoNote(prompt,note?.text),"opening").then(ok=>{
   if(ok&&note)setSentNote(note.text.trim());
   if(ok)setSelection(current=>current===selection?null:current);else setFailed(true)}).catch(()=>setFailed(true)).finally(()=>{sending.current=false});
 },[file,confirmed,ready,failed,send,language,note,selection,setSelection,setSentNote,teacher]);
 if(!file||active&&!failed)return null;
 return <section className="home-photo-preview" aria-label={t("photoEntry.photo")}>
  {preview&&<img src={preview} alt={t("photoEntry.photo")}/>}
  {note&&<p>{note.text}</p>}
  {failed&&<p role="alert">{live.visionError||t("photoEntry.error")}</p>}
  {active?<div className="home-photo-preview-actions"><button type="button" disabled={!ready} onClick={()=>setFailed(false)}>{t("photoEntry.retry")}</button><button type="button" onClick={()=>setSelection(null)}>{t("photoEntry.remove")}</button></div>:<>
   {!confirmed&&<div className="home-photo-preview-actions">
    <input ref={input} type="file" accept="image/*" hidden aria-label={t("photoEntry.reselect")} onChange={event=>{const next=event.currentTarget.files?.[0];event.currentTarget.value="";if(next?.type.startsWith("image/")){setFailed(false);setSelection({file:next})}}}/>
    <button type="button" onClick={()=>input.current?.click()}>{t("photoEntry.reselect")}</button>
    <button type="button" onClick={()=>setSelection(null)}>{t("photoEntry.remove")}</button>
   </div>}
   {!confirmed&&<button className="home-photo-cta" type="button" onClick={()=>{confirm();if(geminiKey()&&!live.resumePending)void live.start()}}>{t(teacher?"photoEntry.teacherStart":"photoEntry.start")}</button>}
  </>}
 </section>;
}
