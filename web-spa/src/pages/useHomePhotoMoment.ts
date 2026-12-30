import {useEffect,useState,useSyncExternalStore} from "react";
import {getAssessmentMemberId,subscribeAssessmentMember,fetchAccountSession} from "../lib/accountSession";
import type {PagePhoto} from "./photoNoteMedia";

const hiddenKey="crew_home_hide_message_preview_v1";
function mayPreview(){
 try{return !document.hidden&&localStorage.getItem(hiddenKey)!=="1"}catch{return false}
}

// The home session is already resolved by useLearningPlanRecommendation.
// Read one local image only for a verified member. Never use the pending note
// (which can outlive the photo), upload an image or start a call here.
export function useHomePhotoMoment(home:boolean){
 const member=useSyncExternalStore(subscribeAssessmentMember,getAssessmentMemberId,()=>null);
 const owner=home?member:null;
 const [result,setResult]=useState<{owner:string;photo:PagePhoto}|null>(null);
 const [revision,setRevision]=useState(0);
 useEffect(()=>{
  if(!owner)return;
  let version=0;
  async function refresh(current:string,recheck=false){
   const request=++version;
   const valid=()=>request===version&&getAssessmentMemberId()===current&&mayPreview();
   setResult(null);
   if(!valid())return;
   try{
    if(recheck)await fetchAccountSession({fresh:true});
    if(!valid())return;
    const {readPhotos,canPreviewPhoto}=await import("./photoNoteMedia");
    if(!valid())return;
    const [photo]=await readPhotos(current,0,1);
    if(valid()&&photo&&canPreviewPhoto(current,photo.id)&&photo.preview?.startsWith("data:image/jpeg;base64,"))setResult({owner:current,photo});
   }catch{/* Keep the public example when storage or the session is unavailable. */}
  }
  void refresh(owner);
  const update=()=>void refresh(owner,true);
  const storage=(event:StorageEvent)=>{if(event.key===hiddenKey||event.key===null)update()};
  window.addEventListener("storage",storage);
  window.addEventListener("crew-home-preview-visibility-changed",update);
  document.addEventListener("visibilitychange",update);
  return()=>{
   version++;
   window.removeEventListener("storage",storage);
   window.removeEventListener("crew-home-preview-visibility-changed",update);
   document.removeEventListener("visibilitychange",update);
  };
 },[owner,revision]);
 return {photo:result&&result.owner===owner?result.photo:undefined,refresh:()=>setRevision(value=>value+1)};
}
