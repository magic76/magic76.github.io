import {lazy,Suspense,useCallback,useEffect,useState} from "react";
import {useNavigate} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {getAssessmentMemberId} from "../lib/accountSession";
import {useRouteNamespace} from "../i18n/useRouteNamespace";
import {HOME_PHOTO_ROUTE,stageHomePhoto} from "./homePhotoHandoff";
import {deletePhoto,photoFile,readPhotos,type PagePhoto} from "./photoNoteMedia";
import {changeNote,readNotes,type VoiceNote} from "./voiceNoteStore";
import "./learnCollectionWall.css";

const marksKey=(owner:string)=>"koolo_learn_photo_studied_v1:"+encodeURIComponent(owner);
const PhotoNoteClass=lazy(()=>import("./PhotoNoteClass").then(module=>({default:module.PhotoNoteClass})));
type Marks=Record<string,number>;
export function LearnCollectionWall({target,native,onViewAll}:{target:string;native:string;onViewAll:()=>void}){
 const {t,i18n}=useTranslation(["photoNoteClass","teacher","lesson"]),ready=useRouteNamespace("photoNoteClass"),navigate=useNavigate();
 const [owner,setOwner]=useState<string|null>(null),[photos,setPhotos]=useState<PagePhoto[]>([]),[notes,setNotes]=useState<VoiceNote[]>([]),[marks,setMarks]=useState<Marks>({}),[more,setMore]=useState(false),[openRequest,setOpenRequest]=useState(0),[error,setError]=useState("");
 const refresh=useCallback(async()=>{
  const current=getAssessmentMemberId();setOwner(current);if(!current){setPhotos([]);setNotes([]);setMarks({});setMore(false);return}
  try{const [recent,next]=await Promise.all([readPhotos(current,0),readPhotos(current,1)]);if(getAssessmentMemberId()!==current)return;setPhotos(recent.slice(0,5));setMore(next.length>1);setNotes(readNotes(current));let saved:Marks={};try{const value=JSON.parse(localStorage.getItem(marksKey(current))||"{}");if(value&&typeof value==="object"&&!Array.isArray(value))saved=value}catch{/* Corrupt local marks never affect saved notes. */}setMarks(saved);setError("")}
  catch{setError("load")}
 },[]);
 useEffect(()=>{void refresh();const handle=()=>void refresh();window.addEventListener("focus",handle);return()=>window.removeEventListener("focus",handle)},[refresh]);
 function study(photo:PagePhoto,note?:VoiceNote){
  if(!owner||getAssessmentMemberId()!==owner)return;
  try{const file=photoFile(owner,photo);const homePhotoId=stageHomePhoto(file,note?{owner,text:note.text}:undefined);const next={...marks,[photo.id]:Date.now()};localStorage.setItem(marksKey(owner),JSON.stringify(next));setMarks(next);navigate(HOME_PHOTO_ROUTE,{state:{homePhotoId,portalMode:"free"}})}catch{setError("load")}
 }
 async function remove(photo:PagePhoto){
  if(!owner||getAssessmentMemberId()!==owner||!window.confirm(t("voiceNotes.confirm",{ns:"lesson"})))return;
  const note=notes.find(item=>item.id===photo.id);
  let removed=false;
  try{if(note){changeNote(owner,note,true);removed=true}await deletePhoto(owner,photo.id);const next={...marks};delete next[photo.id];localStorage.setItem(marksKey(owner),JSON.stringify(next));setMarks(next);void refresh()}
  catch{if(removed&&note&&getAssessmentMemberId()===owner){try{changeNote(owner,note)}catch{/* Keep the storage error visible. */}}setError("load")}
 }
 if(!ready)return <p role="status">{t("common:loading")}</p>;
 const askLogin=()=>navigate("/account");
 return <div className="learn-collection-wall" aria-label={t("learnSlim.wallLabel")}>
  <header className="learn-collection-heading"><small>{t("wallSubtitle")}</small></header>
  <div className="learn-collection-grid">
   <button className="learn-collection-add" type="button" onClick={()=>owner?setOpenRequest(value=>value+1):askLogin()}><span aria-hidden="true">＋</span><strong>{t("wallAdd")}</strong></button>
   {!owner&&<p className="learn-collection-empty">{t("wallLogin")}</p>}
   {owner&&photos.length===0&&<p className="learn-collection-empty">{t("wallEmpty")}</p>}
   {owner&&photos.map((photo,index)=>{const note=notes.find(item=>item.id===photo.id),studiedAt=marks[photo.id];return <article className="learn-collection-polaroid" key={photo.id} style={{"--wall-tilt":`${[-2,1.5,-1,2,-1.5][index%5]}deg`} as React.CSSProperties}>
    <span className="learn-collection-pin" aria-hidden="true"/>
    <img src={photo.preview} loading="lazy" decoding="async" alt={t("voiceNotes.photo",{ns:"lesson"})}/>
    <p>{note?.text||" "}</p><time dateTime={new Date(note?.createdAt||Number(photo.id.split(":")[2])||Date.now()).toISOString()}>{new Date(note?.createdAt||Number(photo.id.split(":")[2])||Date.now()).toLocaleDateString(i18n.language)}</time>
    <span className={studiedAt?"learn-collection-again":"learn-collection-pending"}>{t(studiedAt?"wallAgain":"wallPending")}</span>
    <button type="button" className="learn-collection-study" onClick={()=>study(photo,note)}>{t(studiedAt?"wallAgain":"lesson:voiceNotes.study")}</button>
    <button type="button" className="learn-collection-delete" onClick={()=>void remove(photo)} aria-label={t("teacher:phrasebook.delete")}>{t("teacher:phrasebook.delete")}</button>
   </article>})}
  </div>
  {more&&<button className="learn-collection-more" type="button" onClick={onViewAll}>{t("wallAll")}</button>}
  {error&&<p className="learn-collection-error" role="status">{t("wallLoadError")}</p>}
  {owner&&openRequest>0&&<Suspense fallback={<p role="status">{t("common:loading")}</p>}><PhotoNoteClass target={target} native={native} hideEntry openRequest={openRequest} onSaved={()=>void refresh()}/></Suspense>}
 </div>;
}
