import {lazy,Suspense,useEffect,useRef,useState} from "react";
import {useNavigate} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {Icon} from "../components/Icon";
import "./homeNoteEntry.css";

const Dialog=lazy(()=>import("./HomeNoteDialog"));
type Preview={owner:string;text:string};

export function HomeNoteEntry(){
 const {t}=useTranslation("homePhoto");
 const [open,setOpen]=useState(false),[preview,setPreview]=useState<Preview|null>(null);
 const navigate=useNavigate(),refreshNotes=useRef<()=>void>(()=>{});
 useEffect(()=>{
  let active=true,detach=()=>{};
  async function observe(){
   const [{fetchAccountSession,getAssessmentMemberId,subscribeAssessmentMember},{readNotes}]=await Promise.all([
    import("../lib/accountSession"),import("./voiceNoteStore")
   ]);
   if(!active)return;
   const refresh=()=>{
    const owner=getAssessmentMemberId();
    try{
     const note=owner&&localStorage.getItem("crew_home_hide_message_preview_v1")!=="1"?readNotes(owner)[0]:null;
     setPreview(owner&&note?.text.trim()?{owner,text:note.text}:null);
    }catch{setPreview(null)}
   };
   refreshNotes.current=refresh;
   detach=subscribeAssessmentMember(refresh);
   refresh();
   if(!getAssessmentMemberId())void fetchAccountSession().catch(()=>{});
   window.addEventListener("crew-home-preview-visibility-changed",refresh);
   window.addEventListener("storage",refresh);
   const unsubscribe=detach;
   detach=()=>{unsubscribe();window.removeEventListener("crew-home-preview-visibility-changed",refresh);window.removeEventListener("storage",refresh)};
  }
  const timer=window.setTimeout(()=>void observe().catch(()=>{}),650);
  return()=>{active=false;window.clearTimeout(timer);detach()};
 },[]);
 async function practice(item:Preview){
  const [{getAssessmentMemberId},{stageHomeNote}]=await Promise.all([import("../lib/accountSession"),import("./homeNotePractice")]);
  if(getAssessmentMemberId()!==item.owner)return;
  navigate("/teacher/live?intent=continue&from=home-note",{state:{homeNoteId:stageHomeNote(item.owner,item.text),confirmVoiceStart:true}});
 }
 return <section className="home-note-entry">
  {preview?<><button type="button" className="home-note-row" onClick={()=>void practice(preview).catch(()=>setOpen(true))}>
   <Icon name="book-open"/><span className="home-note-copy"><strong>{t("lifeNote.practice")}</strong><span>{preview.text}</span></span>
  </button><button type="button" className="btn secondary small home-note-capture" aria-haspopup="dialog" aria-expanded={open} onClick={()=>setOpen(true)}>{t("lifeNote.capture")}</button></>:
  <button type="button" className="home-note-row" aria-haspopup="dialog" aria-expanded={open} onClick={()=>setOpen(true)}>
   <Icon name="book-open"/><span className="home-note-copy"><strong>{t("lifeNote.capture")}</strong><span>{t("lifeNote.hint")}</span></span><span className="home-note-chevron" aria-hidden="true">›</span>
  </button>}
  {open&&<Suspense fallback={<p role="status">{t("common:loading")}</p>}><Dialog onClose={()=>{setOpen(false);refreshNotes.current()}}/></Suspense>}
 </section>;
}
