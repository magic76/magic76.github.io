import {geminiKey} from "../lib/runtime";
import {isFriendCallActive} from "./friendVoiceStatusKey";
import {useEffect,useRef,useState} from "react";
import {useLocation} from "react-router-dom";
import {useTranslation} from "react-i18next";
import type {ReturnTypeOfLive} from "../live/types";
import {canSendHomePhoto,clearHomePhoto,readHomePhoto} from "../pages/homePhotoHandoff";
import {targetSpokenLanguage} from "../teacher/targetLanguages";
import "../pages/homePhotoEntry.css";

export function useFriendHomePhoto(enabled:boolean){
 const location=useLocation(),id=location.state?.homePhotoId;
 const [file,setFile]=useState(()=>readHomePhoto(id,enabled));
 const [enteredWithPhoto]=useState(()=>Boolean(file));
 const [confirmed,setConfirmed]=useState(false);
 useEffect(()=>{if(enabled)clearHomePhoto(id)},[enabled,id]);
 return {file,setFile,enteredWithPhoto,confirmed,confirm:()=>setConfirmed(true)};
}
type Photo=ReturnType<typeof useFriendHomePhoto>;

export function FriendHomePhoto({photo,live,language,teacher=false}:{photo:Photo;live:ReturnTypeOfLive;language:string;teacher?:boolean}){
 const {t}=useTranslation("homePhoto");
 const active=isFriendCallActive(live.state);
 const {file,setFile,confirmed,confirm}=photo;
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
  sending.current=true;
  const prompt=teacher?"You are the selected language teacher. Look at this photo as the first learning turn. In "+targetSpokenLanguage(language)+", help the learner understand what is shown, including any visible text if relevant, and ask one concise question. Follow the existing teaching language policy. Do not give a separate greeting. Do not invent unreadable details.":"Continue this same conversation as Zoe. In "+targetSpokenLanguage(language)+", ask ONE simple question about this photo and wait for the person's answer. If they get stuck, offer a brief example reply in that language. Help them name things in the photo naturally when asked. Do not greet again, restart the conversation or give a long description.";
  void send(file,prompt,"opening").then(ok=>{if(ok)setFile(current=>current===file?null:current);else setFailed(true)}).catch(()=>setFailed(true)).finally(()=>{sending.current=false});
 },[file,confirmed,ready,failed,send,language,setFile,teacher]);
 if(!file||active&&!failed)return null;
 return <section className="home-photo-preview" aria-label={t("photoEntry.photo")}>
  {preview&&<img src={preview} alt={t("photoEntry.photo")}/>}
  {failed&&<p role="alert">{live.visionError||t("photoEntry.error")}</p>}
  {active?<div className="home-photo-preview-actions"><button type="button" disabled={!ready} onClick={()=>setFailed(false)}>{t("photoEntry.retry")}</button><button type="button" onClick={()=>setFile(null)}>{t("photoEntry.remove")}</button></div>:<>
   {!confirmed&&<div className="home-photo-preview-actions">
    <input ref={input} type="file" accept="image/*" hidden aria-label={t("photoEntry.reselect")} onChange={event=>{const next=event.currentTarget.files?.[0];event.currentTarget.value="";if(next?.type.startsWith("image/")){setFailed(false);setFile(next)}}}/>
    <button type="button" onClick={()=>input.current?.click()}>{t("photoEntry.reselect")}</button>
    <button type="button" onClick={()=>setFile(null)}>{t("photoEntry.remove")}</button>
   </div>}
   {!confirmed&&<button className="home-photo-cta" type="button" onClick={()=>{confirm();if(geminiKey()&&!live.resumePending)void live.start()}}>{t(teacher?"photoEntry.teacherStart":"photoEntry.start")}</button>}
  </>}
 </section>;
}
