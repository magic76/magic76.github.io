import {useState} from "react";
import {useTranslation} from "react-i18next";
import {useLocation} from "react-router-dom";
import {QuickDialog} from "./QuickDialog";
import {copyShareLink,nativeShare,publicShareUrl,shareLabels,type ShareSurface} from "../lib/shareTools";
import {trackShareAction} from "../analytics/usage";

const publicPages:Record<string,ShareSurface>={
 "/":"home","/learn":"learn","/teacher":"teacher","/chat":"friend","/explore":"explore",
 "/adventure":"games","/games":"games","/games/nonsense":"nonsense","/games/crazy-court":"games",
 "/games/friend-gomoku":"games","/games/1a2b":"games",
 "/teacher/practice":"teacher","/teacher/course":"learn","/teacher/vocabulary":"learn",
 "/teacher/pronunciation":"learn","/teacher/phrasebook":"learn","/teacher/reading-library":"learn",
 "/teacher/confusing-words":"learn","/teacher/irregular-verbs":"learn","/teacher/level-check":"learn",
 "/teacher/workplace-english":"learn","/teacher/english-tools":"learn","/teacher/chinese":"learn",
 "/teacher/japanese":"learn","/teacher/scenarios":"learn","/teacher/mixed-quiz":"learn",
 "/news":"learn","/story":"story","/research":"research"
};
export function PageShareButton({disabled=false}:{disabled?:boolean}){
 const {pathname}=useLocation(),{t,i18n}=useTranslation("common");
 const path=pathname.replace(/\/+$/,"")||"/",surface=publicPages[path];
 const locale=i18n.resolvedLanguage||i18n.language,labels=shareLabels(locale);
 const [open,setOpen]=useState(false),[status,setStatus]=useState(""),[busy,setBusy]=useState(false);
 if(!surface)return null;
 const navKey=({home:"home",learn:"learn",teacher:"learn",friend:"chat",explore:"explore",games:"explore",story:"story",research:"explore",fortune:"fortune",assessment:"learn",nonsense:"explore"} as const)[surface];
 const title="Koolo · "+t("nav."+navKey),url=publicShareUrl(surface,locale,path);
 async function start(){
  if(busy)return;
  setBusy(true);setStatus("");trackShareAction("open",surface);
  try{
   const result=await nativeShare({title,text:labels.invite,url});
   if(result==="shared")trackShareAction("native",surface);
   else if(result==="unsupported")setOpen(true);
  }finally{setBusy(false)}
 }
 async function copy(){
  if(await copyShareLink(url)){trackShareAction("copy",surface);setStatus(labels.copied)}
  else setStatus(labels.error);
 }
 return <>
  <button className="crew-header-share" type="button" aria-label={labels.share} title={labels.share} disabled={disabled||busy} onClick={()=>void start()}>
   <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.7 10.5 6.6-4m-6.6 7 6.6 4"/></svg>
  </button>
  {open&&<QuickDialog title={labels.share} onClose={()=>setOpen(false)}>
   <p>{title}</p><p>{labels.invite}</p>
   <div style={{display:"grid",gap:8}}>
    <a className="btn secondary" href={"https://social-plugins.line.me/lineit/share?url="+encodeURIComponent(url)} target="_blank" rel="noopener noreferrer" onClick={()=>trackShareAction("external",surface)}>LINE</a>
    <a className="btn secondary" href={"https://www.threads.net/intent/post?text="+encodeURIComponent(title+"\n"+labels.invite+"\n"+url)} target="_blank" rel="noopener noreferrer" onClick={()=>trackShareAction("external",surface)}>Threads</a>
    <button type="button" className="btn primary" onClick={()=>void copy()}>{labels.copyLink}</button>
    <input aria-label={labels.copyLink} readOnly value={url} onFocus={event=>event.currentTarget.select()} style={{width:"100%",minWidth:0}}/>
    {status&&<p role="status">{status}</p>}
   </div>
  </QuickDialog>}
 </>;
}
