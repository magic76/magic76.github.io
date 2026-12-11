import {lazy,Suspense,useEffect,useRef,useState} from "react";
import {useTranslation} from "react-i18next";
import {Arrow} from "../components/Arrow";
import {Icon} from "../components/Icon";
import {QuickDialog} from "../components/QuickDialog";
import {fetchAdminDisplayAccess,invalidateAdminDisplayAccess} from "../lib/adminDisplayAccess";
import {learningPreferencePilotCopy} from "../teacher/learningPreferencePilotCopy";

const Pilot=lazy(()=>import("../teacher/LearningPreferencePilot").then(m=>({default:m.LearningPreferencePilot})));
/** Mounted only inside the existing server-checked KooloAdminEntry. */
export function AdminLearningPreferencesEntry(){
 const {i18n}=useTranslation("teacher");
 const copy=learningPreferencePilotCopy(i18n.resolvedLanguage||i18n.language);
 const [open,setOpen]=useState(false),[checking,setChecking]=useState(false),[message,setMessage]=useState<"denied"|"saved"|null>(null);
 const mounted=useRef(false);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false}},[]);
 async function launch(){
  setChecking(true);setMessage(null);
  invalidateAdminDisplayAccess();
  const allowed=await fetchAdminDisplayAccess().catch(()=>false);
  if(!mounted.current)return;
  setChecking(false);
  if(allowed)setOpen(true);else setMessage("denied");
 }
 return <>
  <button type="button" className="koolo-account-row" aria-haspopup="dialog" disabled={checking} onClick={()=>void launch()}>
   <Icon name="settings"/><span className="koolo-account-label">{copy.entry}{message&&<small className="koolo-account-detail" role="status">{copy[message]}</small>}{checking&&<small className="koolo-account-detail">{copy.checking}</small>}</span><Arrow direction="chevron-right" size={16}/>
  </button>
  {open&&<QuickDialog title={copy.entry} onClose={()=>setOpen(false)}>
   <Suspense fallback={<p role="status">{copy.checking}</p>}><Pilot onClose={()=>setOpen(false)} onSaved={()=>{setMessage("saved");setOpen(false)}}/></Suspense>
  </QuickDialog>}
 </>;
}
