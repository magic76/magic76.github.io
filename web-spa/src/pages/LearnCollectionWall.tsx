import {lazy,Suspense,useCallback,useEffect,useLayoutEffect,useRef,useState} from "react";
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
const motion=()=>!matchMedia("(prefers-reduced-motion: reduce)").matches;
function PhotoPreview({photo,text,source,studied,onStudy,onClose}:{photo:PagePhoto;text?:string;source:HTMLElement;studied:boolean;onStudy:()=>void;onClose:()=>void}){
 const {t}=useTranslation(["photoNoteClass","common","lesson"]);
 const dialog=useRef<HTMLDialogElement>(null),drag=useRef<{id:number;y:number}|null>(null),closing=useRef(false);
 const origin=useCallback((node:HTMLDialogElement)=>{
  const card=source.getBoundingClientRect();
  return {transform:`translate(${card.left+card.width/2-node.offsetLeft-node.offsetWidth/2}px,${card.top+card.height/2-node.offsetTop-node.offsetHeight/2}px) scale(${card.width/node.offsetWidth})`,opacity:.35};
 },[source]);
 useLayoutEffect(()=>{
  const node=dialog.current!;
  node.showModal();
  const enter=motion()&&node.animate?.([origin(node),{transform:"none",opacity:1}],{duration:230,easing:"cubic-bezier(.2,.8,.2,1)"});
  return ()=>{if(enter)enter.cancel();node.close()};
 },[origin]);
 function close(){
  const node=dialog.current;
  if(!node||closing.current)return;
  closing.current=true;
  if(!motion()||!node.animate||!source.isConnected){onClose();return}
  const exit=node.animate([origin(node)],{duration:180,easing:"ease-in",fill:"forwards"});
  exit.onfinish=exit.oncancel=onClose;
 }
 function release(event:React.PointerEvent<HTMLImageElement>){
  const node=dialog.current,start=drag.current;
  if(!node||!start||start.id!==event.pointerId)return;
  drag.current=null;
  if(event.type==="pointerup"&&event.clientY-start.y>Math.min(90,node.offsetHeight*.23)){close();return}
  if(node.style.transform&&motion())node.animate?.([{transform:node.style.transform},{transform:"none"}],{duration:160,easing:"ease-out"});
  node.style.transform="";
 }
 return <dialog ref={dialog} className="learn-photo-preview" aria-label={t("photoPreview")}
  onCancel={event=>{event.preventDefault();close()}} onClick={event=>{if(event.target===event.currentTarget)close()}}>
  <div>
   <button type="button" className="learn-preview-close" aria-label={t("common:language.close")} onClick={close}>×</button>
   <img src={photo.preview} alt={t("photoPreview")} draggable={false}
    onPointerDown={event=>{
     if(!event.isPrimary||event.button!==0||closing.current)return;
     event.currentTarget.setPointerCapture(event.pointerId);
     drag.current={id:event.pointerId,y:event.clientY};
    }}
    onPointerMove={event=>{
     if(drag.current?.id===event.pointerId&&dialog.current&&motion())dialog.current.style.transform=`translateY(${Math.max(0,event.clientY-drag.current.y)}px)`;
    }}
    onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}/>
   {text&&<p>{text}</p>}
   <button className="btn" type="button" onClick={onStudy}>{t(studied?"wallAgain":"lesson:voiceNotes.study")}</button>
  </div>
 </dialog>;
}
export function LearnCollectionWall({target,native}:{target:string;native:string}){
 const {t,i18n}=useTranslation(["photoNoteClass","teacher","lesson"]),ready=useRouteNamespace("photoNoteClass"),navigate=useNavigate();
 const {account,loading}=useAssessmentAccount(),owner=account?.user?.id||null;
 const [loadedOwner,setLoadedOwner]=useState<string|null>(null),[photos,setPhotos]=useState<PagePhoto[]>([]),[notes,setNotes]=useState<VoiceNote[]>([]),[marks,setMarks]=useState<Marks>({}),[loaded,setLoaded]=useState(false),[openRequest,setOpenRequest]=useState(0),[error,setError]=useState(""),[editing,setEditing]=useState(false),[page,setPage]=useState(0);
 const [preview,setPreview]=useState<{id:string;source:HTMLElement}|null>(null);
 const pages=useRef<HTMLDivElement>(null),positions=useRef(new Map<string,DOMRect>());
 const cards=useCallback(()=>pages.current?.children[page]?.querySelectorAll<HTMLElement>("[data-wall-id]")??[],[page]);
 useLayoutEffect(()=>{
  if(!positions.current.size)return;
  for(const card of cards()){
   const from=positions.current.get(card.dataset.wallId!);
   if(!from)continue;
   const to=card.getBoundingClientRect();
   const x=from.left-to.left,y=from.top-to.top;
   if(Math.abs(x)>3||Math.abs(y)>3)card.animate?.([{translate:`${x}px ${y}px`},{translate:"0 0"}],{duration:220,easing:"ease-out"});
  }
  positions.current.clear();
 },[photos,cards]);
 const refreshRevision=useRef(0);
 const cancelRefresh=useCallback(()=>{refreshRevision.current++},[]);
 const refresh=useCallback(async()=>{
  const current=owner;
  if(getAssessmentMemberId()!==current)return;
  const revision=++refreshRevision.current;
  const valid=()=>revision===refreshRevision.current&&getAssessmentMemberId()===current;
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
 useEffect(()=>{setPreview(null);setEditing(false);setOpenRequest(0);setPage(0)},[owner]);
 useEffect(()=>{setPage(value=>Math.min(value,Math.max(0,Math.ceil((photos.length+1)/PAGE_SIZE)-1)))},[photos.length]);
 function study(photo:PagePhoto,note?:VoiceNote){
  if(!owner||getAssessmentMemberId()!==owner)return;
  if(editing){const next={...marks};if(next[photo.id])delete next[photo.id];else next[photo.id]=Date.now();try{localStorage.setItem(marksKey(owner),JSON.stringify(next));setMarks(next)}catch{setError("load")}return}
  try{const file=photoFile(owner,photo);const homePhotoId=stageHomePhoto(file,note?{owner,text:note.text}:undefined);localStorage.setItem(pendingKey(owner),JSON.stringify({id:photo.id,startedAt:Date.now()} satisfies Pending));navigate(HOME_PHOTO_ROUTE,{state:{homePhotoId,portalMode:"free",startVoice:true}})}catch{setError("load")}
 }
 async function remove(photo:PagePhoto,card:HTMLElement|null){
  if(!owner||getAssessmentMemberId()!==owner||!window.confirm(t("voiceNotes.confirm",{ns:"lesson"})))return;
  const note=notes.find(item=>item.id===photo.id);let removed=false;
  try{if(note){changeNote(owner,note,true);removed=true}await deletePhoto(owner,photo.id);const next={...marks};delete next[photo.id];localStorage.setItem(marksKey(owner),JSON.stringify(next));try{const pending=JSON.parse(localStorage.getItem(pendingKey(owner))||"null") as Pending|null;if(pending?.id===photo.id)localStorage.removeItem(pendingKey(owner))}catch{/* The photo and studied mark are already removed. */}if(getAssessmentMemberId()===owner){
    if(motion()&&card?.animate){
     const exit=card.animate([{scale:"1",opacity:1},{scale:".65",opacity:0}],{duration:130,easing:"ease-in",fill:"forwards"});
     await exit.finished.catch(()=>{});
     if(getAssessmentMemberId()!==owner)return;
    }
    if(motion())for(const card of cards())positions.current.set(card.dataset.wallId!,card.getBoundingClientRect());
    setMarks(next);setPhotos(items=>items.filter(item=>item.id!==photo.id));setNotes(items=>items.filter(item=>item.id!==photo.id));
   }}
  catch{if(removed&&note&&getAssessmentMemberId()===owner){try{changeNote(owner,note)}catch{/* Keep the storage error visible. */}}if(getAssessmentMemberId()===owner)setError("load")}
 }
 function pageChanged(event:React.TouchEvent<HTMLDivElement>){const width=event.currentTarget.clientWidth;if(width)setPage(Math.max(0,Math.min(Math.round(event.currentTarget.scrollLeft/width),Math.max(0,Math.ceil((photos.length+1)/PAGE_SIZE)-1))))}
 if(!ready)return <p role="status">{t("common:loading")}</p>;
 const currentLoaded=!loading&&loaded&&loadedOwner===owner;
 const selected=preview&&currentLoaded&&photos.find(item=>item.id===preview.id);
 const selectedNote=selected?notes.find(item=>item.id===selected.id):undefined;
 const pageCount=Math.max(1,Math.ceil((photos.length+1)/PAGE_SIZE));
 return <div className="learn-collection-wall" aria-label={t("wallLabel")}>
  <header className="learn-collection-heading"><small>{t("wallSubtitle")}</small>{owner&&currentLoaded&&<button type="button" className="learn-collection-edit" onClick={()=>setEditing(value=>!value)}>{t(editing?"wallDone":"wallEdit")}</button>}</header>
  {!currentLoaded?<div className="learn-collection-pages" aria-busy="true"><div className="learn-collection-grid"><div className="learn-collection-add-skeleton"/><div className="learn-collection-skeleton"/><div className="learn-collection-skeleton"/><div className="learn-collection-skeleton"/></div></div>:<>
  <div ref={pages} className="learn-collection-pages" onScroll={pageChanged}>
   {Array.from({length:pageCount},(_,pageIndex)=><div className="learn-collection-grid" key={pageIndex} aria-label={t("wallPage",{current:pageIndex+1,total:pageCount})}>
    {pageIndex===0&&<button className="learn-collection-add" type="button" onClick={()=>owner?setOpenRequest(value=>value+1):navigate("/account")}><span aria-hidden="true">＋</span><strong>{t("wallAdd")}</strong></button>}
    {photos.slice(Math.max(0,pageIndex*PAGE_SIZE-1),Math.max(0,pageIndex*PAGE_SIZE-1)+PAGE_SIZE-(pageIndex===0?1:0)).map((photo,index)=>{const note=notes.find(item=>item.id===photo.id),studiedAt=marks[photo.id];return <article data-wall-id={photo.id} className={"learn-collection-polaroid"+(editing?" is-editing":"")} key={photo.id} style={{"--wall-tilt":`${[-2,1.5,-1,2,-1.5][index%5]}deg`} as React.CSSProperties}>
     <span className="learn-collection-pin" aria-hidden="true"/>{editing&&<button type="button" className="learn-collection-delete" onClick={event=>void remove(photo,event.currentTarget.parentElement)} aria-label={t("wallDelete")}>×</button>}
     <button type="button" className="learn-collection-card-action" aria-label={t(editing?(studiedAt?"wallMarkPending":"wallMarkStudied"):"photoPreview")} aria-haspopup={editing?undefined:"dialog"} onClick={event=>editing?study(photo,note):setPreview({id:photo.id,source:event.currentTarget})}>
      <span className="learn-collection-image-frame">{photo.preview?<img src={photo.preview} loading="lazy" decoding="async" onLoad={event=>event.currentTarget.classList.add("is-loaded")} alt={t("voiceNotes.photo",{ns:"lesson"})}/>:null}</span><p>{note?.text||" "}</p><time dateTime={new Date(note?.createdAt||Number(photo.id.split(":")[2])||Date.now()).toISOString()}>{new Date(note?.createdAt||Number(photo.id.split(":")[2])||Date.now()).toLocaleDateString(i18n.language)}</time>
      <span className={studiedAt?"learn-collection-again":"learn-collection-pending"}>{t(studiedAt?"wallAgain":"wallPending")}</span>
     </button>
    </article>})}
    {owner&&photos.length===0&&pageIndex===0&&<p className="learn-collection-empty">{t("wallEmpty")}</p>}{!owner&&pageIndex===0&&<p className="learn-collection-empty">{t("wallLogin")}</p>}
   </div>)}
  </div>
  {pageCount>1&&<nav className="learn-collection-dots" aria-label={t("wallPages")}>{Array.from({length:pageCount},(_,index)=><button type="button" key={index} aria-label={t("wallPage",{current:index+1,total:pageCount})} aria-current={index===page?"page":undefined} onClick={()=>{document.querySelectorAll<HTMLElement>(".learn-collection-pages")[0]?.scrollTo({left:index*(document.querySelector(".learn-collection-pages")?.clientWidth||0),behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});setPage(index)}}/>)}</nav>}
  </>}
  {selected&&preview&&<PhotoPreview photo={selected} source={preview.source} text={selectedNote?.text} studied={!!marks[selected.id]}
   onStudy={()=>{setPreview(null);study(selected,selectedNote)}} onClose={()=>setPreview(null)}/>}
  {currentLoaded&&error&&<p className="learn-collection-error" role="status">{t("wallLoadError")}</p>}
  {owner&&openRequest>0&&<Suspense fallback={<p role="status">{t("common:loading")}</p>}><PhotoNoteClass target={target} native={native} openRequest={openRequest} onSaved={()=>void refresh()}/></Suspense>}
 </div>;
}
