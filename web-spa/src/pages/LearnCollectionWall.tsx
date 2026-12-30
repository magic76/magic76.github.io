import {lazy,Suspense,useCallback,useEffect,useLayoutEffect,useRef,useState} from "react";
import {Link,useLocation,useNavigate,useNavigationType} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {fetchAccountSession,getAssessmentMemberId} from "../lib/accountSession";
import {useAssessmentAccount} from "../teacher/useAssessmentAccount";
import {useRouteNamespace} from "../i18n/useRouteNamespace";
import {HOME_PHOTO_ROUTE,stageHomePhoto} from "./homePhotoHandoff";
import {syncSpeechLocale} from "../teacher/syncTeachingSpeech";
import {haptics} from "../lib/haptics";
import {motion,PhotoPreview} from "./WallPhotoPreview";
import {WallReview} from "./WallReview";
import {canPreviewPhoto,preparePhotoRemoval,photoFile,readPhotos,isPhotoNoteId,type PagePhoto} from "./photoNoteMedia";
import {changeNote,readNotes,type VoiceNote} from "./voiceNoteStore";
import {PhotoMoment} from "./PhotoMoment";
import "./learnCollectionWall.css";
import {CollectionWallLoading} from "./CollectionWallLoading";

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
type Deletion={photo:PagePhoto;timer:number;commit:()=>void;hidden:boolean;busy:boolean};
export function LearnCollectionWall({target,native}:{target:string;native:string}){
 const {t,i18n}=useTranslation(["photoNoteClass","teacher","lesson","common"]),ready=useRouteNamespace("photoNoteClass"),navigate=useNavigate();
 const lessonReady=useRouteNamespace("lesson");
 const {account,loading}=useAssessmentAccount(),owner=account?.user?.id||null;
 const [loadedOwner,setLoadedOwner]=useState<string|null>(null),[stored,setPhotos]=useState<PagePhoto[]>([]),[notes,setNotes]=useState<VoiceNote[]>([]),[marks,setMarks]=useState<Marks>({}),[loaded,setLoaded]=useState(false),[openRequest,setOpenRequest]=useState(0),[error,setError]=useState(""),[editing,setEditing]=useState(false),[page,setPage]=useState(0);
 const [preview,setPreview]=useState<string|null>(null),[pile,setPile]=useState(false),[reviewing,setReviewing]=useState(false);
 const [caption,setCaption]=useState<{owner:string;id:string;text:string}|null>(null),[captionError,setCaptionError]=useState(false);
 const location=useLocation(),navigation=useNavigationType();
 const requested=useRef(navigation==="PUSH"?location.state?.previewPhotoId:undefined);
 useEffect(()=>{
  if(!requested.current||loading||!loaded||loadedOwner!==owner)return;
  const id=requested.current;
  requested.current=undefined;
  if(owner&&canPreviewPhoto(owner,id)&&stored.some(photo=>photo.id===id))setPreview(id);
 },[loading,loaded,loadedOwner,owner,stored]);
 const captionDialog=useRef<HTMLDialogElement>(null);
 const captionOpen=!!caption&&caption.owner===owner&&!loading&&loadedOwner===owner;
 useLayoutEffect(()=>{const node=captionDialog.current;if(!captionOpen||!node)return;node.showModal();return()=>node.close()},[captionOpen]);
 const queue=useRef(new Map<string,Deletion>()),restoring=useRef("");
 const [deletions,setDeletions]=useState<Deletion[]>([]);
 const photos=deletions.length?stored.filter(photo=>!queue.current.get(photo.id)?.hidden):stored;
 const hold=useRef<{timer:number;x:number;y:number;id:number}|null>(null),suppress=useRef(false);
 function cancelHold(){
  if(hold.current)clearTimeout(hold.current.timer);
  hold.current=null;
 }
 function press(event:React.PointerEvent<HTMLButtonElement>){
  cancelHold();
  if(!event.isPrimary||event.button!==0)return;
  suppress.current=false;
  if(editing)return;
  event.currentTarget.setPointerCapture(event.pointerId);
  hold.current={id:event.pointerId,x:event.clientX,y:event.clientY,timer:window.setTimeout(()=>{
   hold.current=null;suppress.current=true;setEditing(true);haptics.tap();
  },450)};
 }
 useLayoutEffect(()=>{
  const entries=queue.current;
  const flush=()=>{for(const entry of entries.values())entry.commit()};
  window.addEventListener("pagehide",flush);
  return ()=>{cancelHold();flush();entries.clear();window.removeEventListener("pagehide",flush)};
 },[owner]);

 const pages=useRef<HTMLDivElement>(null),positions=useRef(new Map<string,DOMRect>());
 const cards=useCallback(()=>pages.current?.children[page]?.querySelectorAll<HTMLElement>("[data-wall-id]")??[],[page]);
 useLayoutEffect(()=>{
  if(!positions.current.size&&!restoring.current)return;
  for(const card of cards()){
   if(card.dataset.wallId===restoring.current&&motion()){
    card.animate?.([{scale:".6",opacity:0},{scale:"1",opacity:1}],{duration:320,easing:"cubic-bezier(.34,1.56,.64,1)"});
    continue;
   }
   const from=positions.current.get(card.dataset.wallId!);
   if(!from)continue;
   const to=card.getBoundingClientRect();
   const x=from.left-to.left,y=from.top-to.top;
   if(Math.abs(x)>3||Math.abs(y)>3)card.animate?.([{translate:`${x}px ${y}px`},{translate:"0 0"}],{duration:220,easing:"ease-out"});
  }
  restoring.current="";positions.current.clear();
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
 useEffect(()=>{setDeletions([]);setCaption(null);setCaptionError(false);setPreview(null);setEditing(false);setOpenRequest(0);setPage(0)},[owner]);
 useEffect(()=>{setPage(value=>Math.min(value,Math.max(0,Math.ceil((photos.length+1)/PAGE_SIZE)-1)))},[photos.length]);
 function study(photo:PagePhoto,note?:VoiceNote){
  if(!owner||getAssessmentMemberId()!==owner)return;
  if(editing){const next={...marks};if(next[photo.id])delete next[photo.id];else next[photo.id]=Date.now();try{localStorage.setItem(marksKey(owner),JSON.stringify(next));setMarks(next)}catch{setError("load")}return}
  try{const file=photoFile(owner,photo);const homePhotoId=stageHomePhoto(file,note?{owner,text:note.text}:undefined);localStorage.setItem(pendingKey(owner),JSON.stringify({id:photo.id,startedAt:Date.now()} satisfies Pending));navigate(HOME_PHOTO_ROUTE,{state:{homePhotoId,portalMode:"free",startVoice:true}})}catch{setError("load")}
 }
 function editCaption(photo:PagePhoto,note?:VoiceNote){
  if(!owner||getAssessmentMemberId()!==owner||queue.current.has(photo.id))return;
  setCaptionError(false);setCaption({owner,id:photo.id,text:note?.text??""});
 }
 function saveCaption(){
  if(!caption||!owner||caption.owner!==owner||getAssessmentMemberId()!==owner||!isPhotoNoteId(owner,caption.id)||queue.current.has(caption.id)||!stored.some(photo=>photo.id===caption.id))return;
  try{
   const existing=readNotes(owner).find(note=>note.id===caption.id);
   const note=existing??{id:caption.id,text:"",createdAt:Number(caption.id.split(":")[2]),spoken:syncSpeechLocale(native),target:syncSpeechLocale(target)};
   if(!Number.isSafeInteger(note.createdAt))throw Error("Invalid photo date");
   const next=changeNote(owner,{...note,text:caption.text},!caption.text.trim());
   cancelRefresh();setNotes(next);setCaption(null);haptics.success();
  }catch{setCaptionError(true)}
 }
 function remember(){
  if(motion())for(const card of cards())positions.current.set(card.dataset.wallId!,card.getBoundingClientRect());
 }
 function publish(){setDeletions([...queue.current.values()])}
 function undo(entry:Deletion){
  if(entry.busy||queue.current.get(entry.photo.id)!==entry||getAssessmentMemberId()!==owner)return;
  clearTimeout(entry.timer);
  remember();restoring.current=entry.photo.id;
  queue.current.delete(entry.photo.id);publish();
 }
 function remove(photo:PagePhoto,card:HTMLElement|null){
  if(!owner||getAssessmentMemberId()!==owner||queue.current.has(photo.id))return;
  const deletePhoto=preparePhotoRemoval(owner,photo.id);
  const entry:Deletion={photo,timer:window.setTimeout(commit,5000),commit,hidden:false,busy:false};
  queue.current.set(photo.id,entry);
  haptics.success();
  function hide(){
   if(queue.current.get(photo.id)!==entry||entry.busy)return;
   remember();entry.hidden=true;publish();
  }
  if(motion()&&card?.animate){
   const exit=card.animate([{scale:"1",opacity:1},{translate:"0 -24px",scale:".55",opacity:0}],{duration:160,easing:"ease-in",fill:"forwards"});
   exit.finished.then(hide,hide);
  }else hide();

  async function commit(){
   if(entry.busy||queue.current.get(photo.id)!==entry||!owner)return;
   entry.busy=true;clearTimeout(entry.timer);publish();
   const active=()=>getAssessmentMemberId()===owner&&queue.current.get(photo.id)===entry;
   let removed=false,note:VoiceNote|undefined;
   try{
    note=readNotes(owner).find(item=>item.id===photo.id);
    if(note){changeNote(owner,note,true);removed=true}
    await deletePhoto();
    const next=readMarks(owner);delete next[photo.id];
    localStorage.setItem(marksKey(owner),JSON.stringify(next));
    try{
     const pending=JSON.parse(localStorage.getItem(pendingKey(owner))||"null") as Pending|null;
     if(pending?.id===photo.id)localStorage.removeItem(pendingKey(owner));
    }catch{/* The photo and studied mark are already removed. */}
    if(active()){
     cancelRefresh();setMarks(next);
     setPhotos(items=>items.filter(item=>item.id!==photo.id));setNotes(items=>items.filter(item=>item.id!==photo.id));
    }
   }catch{
    if(removed&&note){try{changeNote(owner,note)}catch{/* Keep the storage error visible. */}}
    if(active())setError("load");
   }finally{
    if(queue.current.get(photo.id)===entry){queue.current.delete(photo.id);publish()}
   }
  }
 }
 function togglePile(){
  const before=motion()?Array.from(cards()).map(card=>[card,card.getBoundingClientRect()] as const):[];
  setPile(value=>!value);
  requestAnimationFrame(()=>{
   for(const [card,from] of before){
    if(!card.isConnected)continue;
    const to=card.getBoundingClientRect(),x=from.left-to.left,y=from.top-to.top;
    if(Math.abs(x)>3||Math.abs(y)>3)card.animate?.([{translate:`${x}px ${y}px`},{translate:"0 0"}],{duration:620,easing:"cubic-bezier(.4,0,.2,1)"});
   }
  });
 }
 function markReviewed(photo:PagePhoto){
  if(!owner||getAssessmentMemberId()!==owner)return;
  const next={...marks,[photo.id]:Date.now()};
  try{localStorage.setItem(marksKey(owner),JSON.stringify(next));setMarks(next)}catch{setError("load")}
 }
 function pageChanged(event:React.TouchEvent<HTMLDivElement>){const width=event.currentTarget.clientWidth;if(width)setPage(Math.max(0,Math.min(Math.round(event.currentTarget.scrollLeft/width),Math.max(0,Math.ceil((photos.length+1)/PAGE_SIZE)-1))))}
 if(!ready||!lessonReady)return <p role="status">{t("common:loading")}</p>;
 const currentLoaded=!loading&&loaded&&loadedOwner===owner;
 const selected=preview&&currentLoaded&&photos.find(item=>item.id===preview);
 const selectedIndex=selected?photos.indexOf(selected):-1;
 const selectedNote=selected?notes.find(item=>item.id===selected.id):undefined;
 const pageCount=Math.max(1,Math.ceil((photos.length+1)/PAGE_SIZE));
 return <div className="learn-collection-wall" aria-label={t("wallLabel")}>
  <header className="learn-collection-heading"><small>{t("wallSubtitle")}</small>{owner&&currentLoaded&&<span className="learn-collection-tools">
   {photos.some(photo=>!marks[photo.id])&&<button type="button" className="learn-collection-edit" onClick={()=>setReviewing(true)}>{t("wallReview")}</button>}
   {photos.length>1&&<button type="button" className="learn-collection-edit" aria-pressed={pile} onClick={togglePile}>{t(pile?"wallGrid":"wallPile")}</button>}
   <button type="button" className="learn-collection-edit" onClick={()=>setEditing(value=>!value)}>{t(editing?"wallDone":"wallEdit")}</button></span>}</header>
  {!currentLoaded?<CollectionWallLoading/>:<>
  <div ref={pages} className={"learn-collection-pages"+(pile&&photos.length?" is-pile":"")} onScroll={pageChanged}>
   {Array.from({length:pageCount},(_,pageIndex)=><div className="learn-collection-grid" key={pageIndex} aria-label={t("wallPage",{current:pageIndex+1,total:pageCount})}>
    {pageIndex===0&&<button className="learn-collection-add" type="button" onClick={()=>owner?setOpenRequest(value=>value+1):navigate("/account")}><span aria-hidden="true">＋</span><strong>{t(photos.length?"wallAdd":"takePhoto")}</strong></button>}
    {photos.slice(Math.max(0,pageIndex*PAGE_SIZE-1),Math.max(0,pageIndex*PAGE_SIZE-1)+PAGE_SIZE-(pageIndex===0?1:0)).map((photo,index)=>{const note=notes.find(item=>item.id===photo.id),studiedAt=marks[photo.id];return <article data-wall-id={photo.id} className={"learn-collection-polaroid"+(editing?" is-editing":"")} key={photo.id} style={{"--wall-tilt":`${[-2,1.5,-1,2,-1.5][index%5]}deg`,"--pile-x":`${[34,8,58,20,46,14][index%6]}%`,"--pile-y":`${[6,26,18,44,38,58][index%6]}%`,"--pile-r":`${[-9,6,11,-4,3,-13][index%6]}deg`} as React.CSSProperties}>
     <span className="learn-collection-pin" aria-hidden="true"/>{editing&&<button type="button" className="learn-collection-delete" onClick={event=>void remove(photo,event.currentTarget.parentElement)} aria-label={t("wallDelete")}>×</button>}
     <button type="button" className="learn-collection-card-action" aria-label={editing?t("lesson:voiceNotes.edit"):t("photoPreview")} aria-haspopup="dialog" onPointerDown={press} onPointerUp={cancelHold} onPointerCancel={cancelHold} onLostPointerCapture={cancelHold}
      onPointerMove={event=>{
       const start=hold.current;
       if(start?.id===event.pointerId&&Math.hypot(event.clientX-start.x,event.clientY-start.y)>10){cancelHold();suppress.current=true}
      }}
      onContextMenu={event=>event.preventDefault()}
      onClick={event=>{if(suppress.current&&event.detail){suppress.current=false;return}editing?editCaption(photo,note):setPreview(photo.id)}}>
      <span className="learn-collection-image-frame">{photo.preview?<img draggable={false} src={photo.preview} loading="lazy" decoding="async" onLoad={event=>event.currentTarget.classList.add("is-loaded")} alt={t("voiceNotes.photo",{ns:"lesson"})}/>:null}</span><p>{note?.text||" "}</p><time dateTime={new Date(note?.createdAt||Number(photo.id.split(":")[2])||Date.now()).toISOString()}>{new Date(note?.createdAt||Number(photo.id.split(":")[2])||Date.now()).toLocaleDateString(i18n.language)}</time>
      <span className={studiedAt?"learn-collection-again":"learn-collection-pending"}>{t(studiedAt?"wallAgain":"wallPending")}</span>
     </button>
    </article>})}
    {photos.length===0&&pageIndex===0&&<div className="learn-collection-empty">
     <PhotoMoment target={target} hint={t("entry")}/>
     <p>{t(owner?"wallEmpty":"wallLogin")}</p>
     {!owner&&<Link className="btn learn-collection-login" to="/account">{t("common:guestTrial.signInAction")}</Link>}
    </div>}
   </div>)}
  </div>
  {pageCount>1&&<nav className="learn-collection-dots" aria-label={t("wallPages")}>{Array.from({length:pageCount},(_,index)=><button type="button" key={index} aria-label={t("wallPage",{current:index+1,total:pageCount})} aria-current={index===page?"page":undefined} onClick={()=>{document.querySelectorAll<HTMLElement>(".learn-collection-pages")[0]?.scrollTo({left:index*(document.querySelector(".learn-collection-pages")?.clientWidth||0),behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});setPage(index)}}/>)}</nav>}
  </>}
  {selected&&preview&&<PhotoPreview photo={selected} previous={photos[selectedIndex-1]} next={photos[selectedIndex+1]} select={setPreview}
   source={()=>{
    const box=pages.current?.getBoundingClientRect();
    const source=Array.from(cards()).find(card=>card.dataset.wallId===selected.id);
    if(!box||!source)return;
    const rect=source.getBoundingClientRect();
    if(rect.left>=box.left-8&&rect.right<=box.right+8&&rect.bottom>0&&rect.top<innerHeight)return source;
   }} text={selectedNote?.text} studied={!!marks[selected.id]}
   onStudy={()=>{setPreview(null);study(selected,selectedNote)}} onClose={()=>setPreview(null)}/>}
  {captionOpen&&caption&&<dialog ref={captionDialog} className="learn-photo-preview learn-caption-editor" aria-label={t("lesson:voiceNotes.edit")} onCancel={event=>{event.preventDefault();setCaption(null)}} onClick={event=>{if(event.target===event.currentTarget)setCaption(null)}}>
   <div>
    <header><strong>{t("noteLabel")}</strong><button type="button" autoFocus className="learn-caption-close" aria-label={t("common:language.close")} onClick={()=>setCaption(null)}>×</button></header>
    <textarea rows={4} aria-label={t("noteLabel")} value={caption.text} onChange={event=>{setCaption({...caption,text:event.target.value});setCaptionError(false)}} placeholder={t("placeholder")}/>
    {captionError&&<p role="alert">{t("errors.storage")}</p>}
    <button type="button" className="learn-caption-status" aria-pressed={!!marks[caption.id]} onClick={()=>{const photo=stored.find(item=>item.id===caption.id);if(photo)study(photo)}}><span aria-hidden="true">{marks[caption.id]?"✓":"○"}</span>{t(marks[caption.id]?"wallMarkPending":"wallMarkStudied")}</button>
    <button type="button" className="btn" onClick={saveCaption}>{t("lesson:voiceNotes.save")}</button>
   </div>
  </dialog>}
  {reviewing&&<WallReview photos={photos.filter(photo=>!marks[photo.id])} notes={notes} onMark={markReviewed} onClose={()=>setReviewing(false)}/>}
  {currentLoaded&&deletions.length>0&&<div className="learn-wall-toasts" aria-live="polite">
   {deletions.map(entry=>entry.hidden&&!entry.busy&&<div key={entry.photo.id}>
    <img src={entry.photo.preview} alt=""/>{t("wallDeleted")}
    <button type="button" onClick={()=>undo(entry)}>{t("wallUndo")}</button>
   </div>)}
  </div>}
  {currentLoaded&&error&&<p className="learn-collection-error" role="status">{t("wallLoadError")}</p>}
  {owner&&openRequest>0&&<Suspense fallback={<p role="status">{t("common:loading")}</p>}><PhotoNoteClass target={target} native={native} openRequest={openRequest} onSaved={()=>void refresh()}/></Suspense>}
 </div>;
}
