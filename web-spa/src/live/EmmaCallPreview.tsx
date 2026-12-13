import {lazy,Suspense,useEffect,useState} from "react";
import {OptionalWidgetBoundary} from "../components/OptionalWidgetBoundary";
import {fetchAdminDisplayAccess} from "../lib/adminDisplayAccess";
import type {ReturnTypeOfLive} from "./types";

const EmmaAvatar=lazy(()=>import("./EmmaAvatar"));

// Mounted only inside the open call menu. A failed check leaves voice untouched.
function EmmaPreviewButton({open,zh,onToggle}:{open:boolean;zh:boolean;onToggle:()=>void}){
 const [allowed,setAllowed]=useState(false);
 useEffect(()=>{
  let active=true;
  void fetchAdminDisplayAccess().then(value=>{if(active)setAllowed(value)});
  return()=>{active=false};
 },[]);
 if(!allowed)return null;
 return <div className="teacher-live-entry-actions"><button type="button" aria-pressed={open} onClick={onToggle}>
  {zh?"Emma 動態人像（管理員測試）":"Emma animated portrait (admin preview)"}
 </button></div>;
}

type PreviewProps={live:Pick<ReturnTypeOfLive,"observeOutputLevel"|"state"|"muted">;onClose:()=>void};

// Keep meter updates local so the transcript and dock do not rerender at audio cadence.
function MeteredPortrait({live,onClose}:PreviewProps){
 const [level,setLevel]=useState(0);
 const {observeOutputLevel,state,muted}=live;
 useEffect(()=>observeOutputLevel(setLevel),[observeOutputLevel]);
 return <div className="teacher-emma-preview">
  <EmmaAvatar level={level} speaking={state==="speaking"} listening={state==="listening"&&!muted} onClose={onClose}/>
 </div>;
}

export function useEmmaPreview(live:PreviewProps["live"],eligible:boolean,zh:boolean,closeMenu:()=>void){
 const [open,setOpen]=useState(false);
 useEffect(()=>{if(!eligible)setOpen(false)},[eligible]);
 return {
  button:eligible&&<EmmaPreviewButton open={open} zh={zh} onToggle={()=>{setOpen(v=>!v);closeMenu()}}/>,
  portrait:eligible&&open&&<EmmaCallPreview live={live} onClose={()=>setOpen(false)}/>
 };
}

function EmmaCallPreview(props:PreviewProps){
 return <OptionalWidgetBoundary><Suspense fallback={null}><MeteredPortrait {...props}/></Suspense></OptionalWidgetBoundary>;
}
