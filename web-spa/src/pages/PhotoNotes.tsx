import {useEffect,useState} from "react";
import {useNavigate} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {HOME_PHOTO_ROUTE,stageHomePhoto} from "./homePhotoHandoff";
import {photoFile,readPhotos,type PagePhoto} from "./photoNoteMedia";
import type {VoiceNote} from "./voiceNoteStore";

type Props={owner:string;notes:VoiceNote[];locked:boolean;onEdit:(id:string)=>void;onRemove:(id:string)=>Promise<void>};
export function PhotoNotes({owner,notes,locked,onEdit,onRemove}:Props){
 const {t,i18n}=useTranslation("lesson"),navigate=useNavigate();
 const [photos,setPhotos]=useState<PagePhoto[]>([]),[page,setPage]=useState(0),[retry,reload]=useState(0);
 const [status,setStatus]=useState(""),[expanded,expand]=useState("");
 useEffect(()=>{
  let active=true;
  void readPhotos(owner,page).then(rows=>{
   if(!active)return;
   setPhotos(rows);
   if(!rows.length&&page)setPage(page-1);
  }).catch(()=>{if(active)setStatus("voiceNotes.reload")});
  return()=>{active=false};
 },[owner,page,retry]);
 function study(photo:PagePhoto,caption:string|undefined){
  try{
   const homePhotoId=stageHomePhoto(photoFile(owner,photo),caption?{owner,text:caption}:undefined);
   navigate(HOME_PHOTO_ROUTE,{state:{homePhotoId,portalMode:"free"}});
  }catch{setStatus("voiceNotes.reload")}
 }
 const disabled=locked;
 return <>
  {status&&<div role="status"><button type="button" className="btn secondary" onClick={()=>{setStatus("");reload(n=>n+1)}}>{t(status)}</button></div>}
  {photos.slice(0,4).map(photo=>{const caption=notes.find(note=>note.id===photo.id)?.text;return <article key={photo.id} className="photo-note">
   <button type="button" aria-expanded={expanded===photo.id} onClick={()=>expand(expanded===photo.id?"":photo.id)}>
    <img src={photo.preview} alt={t("voiceNotes.photo")}/>
   </button>
   <div><small>{new Date(Number(photo.id.split(":")[2])).toLocaleString(i18n.language)}</small>
    {caption&&<p>{caption}</p>}
    <div className="voice-notes-actions">
     <button type="button" className="btn secondary small" disabled={disabled} onClick={()=>onEdit(photo.id)}>{t("voiceNotes.edit")}</button>
     <button type="button" className="btn small" disabled={disabled} onClick={()=>study(photo,caption)}>{t("voiceNotes.study")}</button>
     <button type="button" className="btn secondary small" disabled={disabled} onClick={()=>void onRemove(photo.id)}>{t("teacher:phrasebook.delete")}</button>
    </div>
   </div>
  </article>})}
  {(page>0||photos.length>4)&&<div className="voice-notes-actions">
   <button type="button" disabled={!page||disabled} onClick={()=>setPage(page-1)}>{t("textbook.prev")}</button>
   <button type="button" disabled={photos.length<=4||disabled} onClick={()=>setPage(page+1)}>{t("textbook.next")}</button>
  </div>}
 </>;
}
