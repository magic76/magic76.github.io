import {lazy,Suspense,useEffect,useMemo,useState} from "react";
import {OptionalWidgetBoundary} from "../components/OptionalWidgetBoundary";
import {fetchAdminDisplayAccess} from "../lib/adminDisplayAccess";
import {photoCalibration,type PhotoCalibration} from "./callPhotoCalibration";
import type {ReturnTypeOfLive} from "./types";
import "./callPhotoPreview.css";

const CallPhotoAvatar=lazy(()=>import("./CallPhotoAvatar"));
type Character={role:"teacher"|"friend"|"custom";id:string;name:string;photo:string};
type Live=Pick<ReturnTypeOfLive,"observeOutputLevel"|"state"|"muted">;

// The check runs only when the existing call options menu is opened.
function PhotoPreviewButton({open,zh,onToggle}:{open:boolean;zh:boolean;onToggle:()=>void}){
 const [allowed,setAllowed]=useState(false);
 useEffect(()=>{
  let active=true;
  void fetchAdminDisplayAccess().then(value=>{if(active)setAllowed(value)});
  return()=>{active=false};
 },[]);
 if(!allowed)return null;
 return <div className="teacher-live-entry-actions"><button className="call-photo-menu-button" type="button" aria-pressed={open} onClick={onToggle}>
  {zh?"照片模式（管理員測試）":"Photo mode (admin preview)"}
 </button></div>;
}

function MeteredPortrait({live,photo,calibration}:{live:Live;photo:string;calibration:PhotoCalibration}){
 const [level,setLevel]=useState(0),[tone,setTone]=useState(.5);
 const {observeOutputLevel,state,muted}=live;
 useEffect(()=>observeOutputLevel((volume,shape)=>{setLevel(volume);setTone(shape??.5)}),[observeOutputLevel]);
 return <CallPhotoAvatar photo={photo} calibration={calibration} level={level} tone={tone} speaking={state==="speaking"} listening={state==="listening"&&!muted}/>;
}

function PhotoPreview({live,character,zh,onClose}:{live:Live;character:Character;zh:boolean;onClose:()=>void}){
 const {role,id,name,photo}=character;
 const calibration=useMemo(()=>photoCalibration(role,id,photo),[role,id,photo]);
 const [failed,setFailed]=useState(false);
 return <div className="call-photo-preview">
  {photo&&!failed?<img className="call-photo-image" src={photo} alt={name} onError={()=>setFailed(true)}/>:<span className="call-photo-initial" role="img" aria-label={name}>{name.slice(0,1)}</span>}
  {calibration&&!failed&&<OptionalWidgetBoundary><Suspense fallback={null}><MeteredPortrait live={live} photo={photo} calibration={calibration}/></Suspense></OptionalWidgetBoundary>}
  <button className="call-photo-close" type="button" aria-label={zh?"關閉照片模式":"Close photo mode"} onClick={onClose}>×</button>
 </div>;
}

// There is no saved mode selector: old video/art sessions always open as photo.
// Scope opening to the selected character, and close on disconnect.
export function usePhotoPreview(live:Live,eligible:boolean,zh:boolean,setMenu:(open:boolean)=>void,role:Character["role"],profile:{id:string;name:string;avatar:string}){
 const {id,name,avatar:photo}=profile;
 const character={role,id,name,photo};
 const identity=role+":"+id+":"+photo;
 const [opened,setOpened]=useState<string|null>(null);
 const open=eligible&&opened===identity;
 useEffect(()=>{if(!eligible||opened!==identity)setOpened(null)},[eligible,identity,opened]);
 return {
  button:eligible&&<PhotoPreviewButton key={identity} open={open} zh={zh} onToggle={()=>{setOpened(open?null:identity);setMenu(false)}}/>,
  portrait:open&&<PhotoPreview key={identity} live={live} character={character} zh={zh} onClose={()=>setOpened(null)}/>
 };
}
