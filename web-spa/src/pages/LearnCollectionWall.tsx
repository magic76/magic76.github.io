import {lazy,Suspense,useCallback,useEffect,useRef,useState} from "react";
import {useNavigate} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {fetchAccountSession,getAssessmentMemberId} from "../lib/accountSession";
import {useAssessmentAccount} from "../teacher/useAssessmentAccount";
import {useRouteNamespace} from "../i18n/useRouteNamespace";
import {HOME_PHOTO_ROUTE,stageHomePhoto} from "./homePhotoHandoff";
import {deletePhoto,photoFile,readPhotos,type PagePhoto} from "./photoNoteMedia";
import {changeNote,readNotes,type VoiceNote} from "./voiceNoteStore";
import "./learnCollectionWall.css";

const marksKey=(owner:string)=>"koolo_learn_photo_studied_v1:"+encodeURIComponent(owner);
const pendingKey=(owner:string)=>"koolo_learn_photo_pending_session_v1:"+encodeURIComponent(owner);
const PhotoNoteClass=lazy(()=>import("./PhotoNoteClass").then(module=>({default:module.PhotoNoteClass})));
type Marks=Record<string,number>;
type Pending={id:string;startedAt:number};
const PAGE_SIZE=6, READ_PAGE_SIZE=5, MIN_STUDY_MS=30_000;
function readMarks(owner:string):Marks{try{const value=JSON.parse(localStorage.getItem(marksKey(owner))||"{}");return value&&typeof value==="object"&&!Array.isArray(value)?value:{}}catch{return {}}}
function finishPending(owner:string):Marks{
 const current=readMarks(owner);try{const key=pendingKey(owner),raw=localStorage.getItem(key);if(!raw)return current;const pending=JSON.parse(raw) as Pending;localStorage.removeItem(key);if(pending&&typeof pending.id==="string"&&Number.isFinite(pending.startedAt)&&Date.now()-pending.startedAt>=MIN_STUDY_MS){const next={...current,[pending.id]:Date.now()};localStorage.setItem(marksKey(owner),JSON.stringify(next));return next}}catch{/* Keep malformed progress isolated and recoverable. */}return current;
}
export function LearnCollectionWall({target,native}:{target:string;native:string}){
 const {t,i18n}=useTranslation(["photoNoteClass","teacher","lesson"]),ready=useRouteNamespace("photoNoteClass"),navigate=useNavigate();
 const {account,loading}=useAssessmentAccount(),owner=account?.user?.id||null;
 const [loadedOwner,setLoadedOwner]=useState<string|null>(null),[photos,setPhotos]=useState<PagePhoto[]>([]),[notes,setNotes]=useState<VoiceNote[]>([]),[marks,setMarks]=useState<Marks>({}),[loaded,setLoaded]=useState(false),[openRequest,setOpenRequest]=useState(0),[error,setError]=useState(""),[editing,setEditing]=useState(false),[page,setPage]=useState(0);
 const refreshRevision=useRef(0);
 const cancelRefresh=useCallback(()=>{refreshRevision.current++},[]);
 const refresh=useCallback(async()=>{
  const current=owner;
  if(getAssessmentMemberId()!==current)return;
  const revision=++refreshRevision.current;
  const valid=()=>revision===refreshRevision.current&&getAssessmentMemberId()===current;
  setLoaded(false);
  if(!current){setPhotos([]);setNotes([]);setMarks({});setError("");setLoadedOwner(null);setLoaded(true);return}
  try{
   const all:PagePhoto[]=[];
   for(let index=0;index<100;index++){
    const rows=await readPhotos(current,index);if(!valid())return;
    all.push(...(index?rows.slice(1):rows));if(rows.length<READ_PAGE_SIZE)break;
   }
   if(!valid())return;
   const nextNotes=readNotes(current),nextMarks=finishPending(current);
   setPhotos(all);setNotes(nextNotes);setMarks(nextMarks);setError("");
  }catch{if(valid()){setPhotos([]);setNotes([]);setMarks({});setError("load")}}
  finally{if(valid()){setLoadedOwner(current);setLoaded(true)}}
 },[owner]);
 useEffect(()=>{
  if(!loading)void refresh();
  return cancelRefresh;
 },[loading,refresh,cancelRefresh]);
 useEffect(()=>{
  let active=true;
  const sync=()=>{void fetchAccountSession({fresh:true}).catch(()=>{}).finally(()=>{if(active)void refresh()})};
  window.addEventListener("focus",sync);return()=>{active=false;window.removeEventListener("focus",sync)};
 },[refresh]);
 useEffect(()=>{setEditing(false);setOpenRequest(0);setPage(0)},[owner]);
 useEffect(()=>{setPage(value=>Math.min(value,Math.max(0,Math.ceil((photos.length+1)/PAGE_SIZE)-1)))},[photos.length]);
 function study(photo:PagePhoto,note?:VoiceNote){
  if(!owner||getAssessmentMemberId()!==owner)return;
  if(editing){const next={...marks};if(next[photo.id])delete next[photo.id];else next[photo.id]=Date.now();try{localStorage.setItem(marksKey(owner),JSON.stringify(next));setMarks(next)}catch{setError("load")}return}
  try{const file=photoFile(owner,photo);const homePhotoId=stageHomePhoto(file,note?{owner,text:note.text}:undefined);localStorage.setItem(pendingKey(owner),JSON.stringify({id:photo.id,startedAt:Date.now()} satisfies Pending));navigate(HOME_PHOTO_ROUTE,{state:{homePhotoId,portalMode:"free",startVoice:true}})}catch{setError("load")}
 }
 async function remove(photo:PagePhoto){
  if(!owner||getAssessmentMemberId()!==owner||!window.confirm(t("voiceNotes.confirm",{ns:"lesson"})))return;
  const note=notes.find(item=>item.id===photo.id);let removed=false;
  try{if(note){changeNote(owner,note,true);removed=true}await deletePhoto(owner,photo.id);const next={...marks};delete next[photo.id];localStorage.setItem(marksKey(owner),JSON.stringify(next));try{const pending=JSON.parse(localStorage.getItem(pendingKey(owner))||"null") as Pending|null;if(pending?.id===photo.id)localStorage.removeItem(pendingKey(owner))}catch{/* The photo and studied mark are already removed. */}if(getAssessmentMemberId()===owner){setMarks(next);void refresh()}}
  catch{if(removed&&note&&getAssessmentMemberId()===owner){try{changeNote(owner,note)}catch{/* Keep the storage error visible. */}}if(getAssessmentMemberId()===owner)setError("load")}
 }
 function pageChanged(event:React.TouchEvent<HTMLDivElement>){const width=event.currentTarget.clientWidth;if(width)setPage(Math.max(0,Math.min(Math.round(event.currentTarget.scrollLeft/width),Math.max(0,Math.ceil((photos.length+1)/PAGE_SIZE)-1))))}
 if(!ready)return <p role="status">{t("common:loading")}</p>;
 const currentLoaded=!loading&&loaded&&loadedOwner===owner;
 const pageCount=Math.max(1,Math.ceil((photos.length+1)/PAGE_SIZE));
 return <div className="learn-collection-wall" aria-label={t("wallLabel")}>
  <header className="learn-collection-heading"><small>{t("wallSubtitle")}</small>{owner&&currentLoaded&&<button type="button" className="learn-collection-edit" onClick={()=>setEditing(value=>!value)}>{t(editing?"wallDone":"wallEdit")}</button>}</header>
  {!currentLoaded?<div className="learn-collection-pages" aria-busy="true"><div className="learn-collection-grid"><div className="learn-collection-add-skeleton"/><div className="learn-collection-skeleton"/><div className="learn-collection-skeleton"/><div className="learn-collection-skeleton"/></div></div>:<>
  <div className="learn-collection-pages" onScroll={pageChanged}>
   {Array.from({length:pageCount},(_,pageIndex)=><div className="learn-collection-grid" key={pageIndex} aria-label={t("wallPage",{current:pageIndex+1,total:pageCount})}>
    {pageIndex===0&&<button className="learn-collection-add" type="button" onClick={()=>owner?setOpenRequest(value=>value+1):navigate("/account")}><span aria-hidden="true">＋</span><strong>{t("wallAdd")}</strong></button>}
    {photos.slice(Math.max(0,pageIndex*PAGE_SIZE-1),Math.max(0,pageIndex*PAGE_SIZE-1)+PAGE_SIZE-(pageIndex===0?1:0)).map((photo,index)=>{const note=notes.find(item=>item.id===photo.id),studiedAt=marks[photo.id];return <article className={"learn-collection-polaroid"+(editing?" is-editing":"")} key={photo.id} style={{"--wall-tilt":`${[-2,1.5,-1,2,-1.5][index%5]}deg`} as React.CSSProperties}>
     <span className="learn-collection-pin" aria-hidden="true"/>{editing&&<button type="button" className="learn-collection-delete" onClick={()=>void remove(photo)} aria-label={t("wallDelete")}>×</button>}
     <button type="button" className="learn-collection-card-action" aria-label={t(editing?(studiedAt?"wallMarkPending":"wallMarkStudied"):(studiedAt?"wallAgain":"lesson:voiceNotes.study"))} onClick={()=>study(photo,note)}>
      <span className="learn-collection-image-frame">{photo.preview?<img src={photo.preview} loading="lazy" decoding="async" onLoad={event=>event.currentTarget.classList.add("is-loaded")} alt={t("voiceNotes.photo",{ns:"lesson"})}/>:null}</span><p>{note?.text||" "}</p><time dateTime={new Date(note?.createdAt||Number(photo.id.split(":")[2])||Date.now()).toISOString()}>{new Date(note?.createdAt||Number(photo.id.split(":")[2])||Date.now()).toLocaleDateString(i18n.language)}</time>
      <span className={studiedAt?"learn-collection-again":"learn-collection-pending"}>{t(studiedAt?"wallAgain":"wallPending")}</span>{!editing&&<span className="learn-collection-study">{t(studiedAt?"wallAgain":"lesson:voiceNotes.study")}</span>}
     </button>
    </article>})}
    {owner&&photos.length===0&&pageIndex===0&&<p className="learn-collection-empty">{t("wallEmpty")}</p>}{!owner&&pageIndex===0&&<p className="learn-collection-empty">{t("wallLogin")}</p>}
   </div>)}
  </div>
  {pageCount>1&&<nav className="learn-collection-dots" aria-label={t("wallPages")}>{Array.from({length:pageCount},(_,index)=><button type="button" key={index} aria-label={t("wallPage",{current:index+1,total:pageCount})} aria-current={index===page?"page":undefined} onClick={()=>{document.querySelectorAll<HTMLElement>(".learn-collection-pages")[0]?.scrollTo({left:index*(document.querySelector(".learn-collection-pages")?.clientWidth||0),behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});setPage(index)}}/>)}</nav>}
  </>}
  {currentLoaded&&error&&<p className="learn-collection-error" role="status">{t("wallLoadError")}</p>}
  {owner&&openRequest>0&&<Suspense fallback={<p role="status">{t("common:loading")}</p>}><PhotoNoteClass target={target} native={native} hideEntry openRequest={openRequest} onSaved={()=>void refresh()}/></Suspense>}
 </div>;
}
