import {useEffect,useState} from "react";
import {useNavigate} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {HOME_PHOTO_ROUTE,stageHomePhoto} from "./homePhotoHandoff";
import {deletePhoto,photoFile,readPhotos,saveShot,type PagePhoto,type Shot} from "./photoNoteMedia";

export function PhotoNotes({owner,shot,clear,locked}:{owner:string;shot:Shot|null;clear:(value:null)=>void;locked:boolean}){
 const {t,i18n}=useTranslation("lesson"),navigate=useNavigate();
 const [photos,setPhotos]=useState<PagePhoto[]>([]),[page,setPage]=useState(0),[revision,reload]=useState(0);
 const [status,setStatus]=useState(""),[expanded,expand]=useState("");
 useEffect(()=>{
  let active=true;
  if(shot&&shot.owner===owner){
   setStatus("common:loading");
   void saveShot(shot).then(()=>{if(active){setPhotos([]);setStatus("voiceNotes.saved");setPage(0);clear(null)}})
    .catch(()=>{if(active)setStatus("voiceNotes.storage")});
  }else{
   void readPhotos(owner,page).then(rows=>{
    if(!active)return;
    setPhotos(rows);
    if(!rows.length&&page)setPage(page-1);
   }).catch(()=>{if(active)setStatus("voiceNotes.reload")});
  }
  return()=>{active=false};
 },[owner,shot,clear,page,revision]);
 async function remove(id:string){
  if(!window.confirm(t("voiceNotes.confirm")))return;
  try{await deletePhoto(owner,id);setStatus("");reload(n=>n+1)}catch{setStatus("voiceNotes.storage")}
 }
 function study(photo:PagePhoto){
  try{
   const homePhotoId=stageHomePhoto(photoFile(owner,photo));
   navigate(HOME_PHOTO_ROUTE,{state:{homePhotoId,portalMode:"free"}});
  }catch{setStatus("voiceNotes.reload")}
 }
 const disabled=locked||Boolean(shot);
 return <>
  {status&&<div role="status">{status==="voiceNotes.storage"||status==="voiceNotes.reload"
   ?<button type="button" className="btn secondary" onClick={()=>{setStatus("");reload(n=>n+1)}}>{t(status)}</button>:t(status)}</div>}
  {photos.slice(0,4).map(photo=><article key={photo.id} className="photo-note">
   <button type="button" aria-expanded={expanded===photo.id} onClick={()=>expand(expanded===photo.id?"":photo.id)}>
    <img src={photo.preview} alt={t("voiceNotes.photo")}/>
   </button>
   <div><small>{new Date(Number(photo.id.split(":")[2])).toLocaleString(i18n.language)}</small>
    <div className="voice-notes-actions">
     <button type="button" className="btn small" disabled={disabled} onClick={()=>study(photo)}>{t("voiceNotes.study")}</button>
     <button type="button" className="btn secondary small" disabled={disabled} onClick={()=>void remove(photo.id)}>{t("teacher:phrasebook.delete")}</button>
    </div>
   </div>
  </article>)}
  {(page>0||photos.length>4)&&<div className="voice-notes-actions">
   <button type="button" disabled={!page||disabled} onClick={()=>setPage(page-1)}>{t("textbook.prev")}</button>
   <button type="button" disabled={photos.length<=4||disabled} onClick={()=>setPage(page+1)}>{t("textbook.next")}</button>
  </div>}
 </>;
}
