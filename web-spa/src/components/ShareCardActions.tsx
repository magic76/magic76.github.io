import {useState} from "react";
import {useTranslation} from "react-i18next";
import {copyShareLink,nativeShare,publicShareUrl,shareLabels,type ShareSurface} from "../lib/shareTools";
import {trackShareAction} from "../analytics/usage";

type Preview={src:string;file:File};
export function ShareCardActions({surface,title,build,filename}:{surface:Extract<ShareSurface,"assessment"|"nonsense">;title:string;build:()=>HTMLCanvasElement;filename:string}){
 const {i18n}=useTranslation("common"),locale=i18n.resolvedLanguage||i18n.language;
 const labels=shareLabels(locale),url=publicShareUrl(surface,locale);
 const [preview,setPreview]=useState<Preview|null>(null),[status,setStatus]=useState(""),[busy,setBusy]=useState(false);
 function toggle(){
  setStatus("");
  if(preview){setPreview(null);return}
  trackShareAction("open",surface);
  try{
   const src=build().toDataURL("image/png"),payload=src.split(",")[1];
   if(!payload)throw Error("Image unavailable");
   const bytes=Uint8Array.from(atob(payload),c=>c.charCodeAt(0));
   setPreview({src,file:new File([bytes],filename,{type:"image/png"})});
  }catch{setStatus(labels.error)}
 }
 async function copy(){
  if(await copyShareLink(url)){trackShareAction("copy",surface);setStatus(labels.copied)}
  else setStatus(labels.error);
 }
 async function share(){
  if(!preview||busy)return;
  setBusy(true);setStatus("");
  try{
   let supportsFiles=false;
   try{supportsFiles=!!navigator.canShare?.({files:[preview.file]})}catch{/* platform limitation */}
   const result=await nativeShare(supportsFiles?{files:[preview.file],title,text:labels.invite+" "+url}:{title,text:labels.invite,url});
   if(result==="shared")trackShareAction("native",surface);
   else if(result==="unsupported")await copy();
  }finally{setBusy(false)}
 }
 function download(){
  if(!preview)return;
  const a=document.createElement("a");a.href=preview.src;a.download=filename;document.body.appendChild(a);a.click();a.remove();
  trackShareAction("download",surface);
 }
 return <div style={{display:"grid",gap:10,minWidth:0}}>
  <button type="button" className="btn secondary" aria-expanded={!!preview} disabled={busy} onClick={toggle}>{labels.share}</button>
  {preview&&<>
   <img src={preview.src} alt={title+" · "+labels.preview} style={{display:"block",width:"100%",maxWidth:360,margin:"0 auto",borderRadius:14}}/>
   <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
    <button type="button" className="btn primary" disabled={busy} onClick={()=>void share()}>{labels.shareCard}</button>
    <button type="button" className="btn secondary" onClick={download}>{labels.download}</button>
    <button type="button" className="btn secondary" onClick={()=>void copy()}>{labels.copyLink}</button>
   </div>
  </>}
  {status&&<p role="status" style={{margin:0}}>{status}</p>}
 </div>;
}
