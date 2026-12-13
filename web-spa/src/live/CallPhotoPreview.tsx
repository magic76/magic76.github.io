import {useEffect,useState} from "react";
import {fetchAdminDisplayAccess} from "../lib/adminDisplayAccess";
import "./callPhotoPreview.css";

type Character={role:"teacher"|"friend"|"custom";id:string;name:string;photo:string};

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

function PhotoPreview({character,zh,onClose}:{character:Character;zh:boolean;onClose:()=>void}){
 const {name,photo}=character;
 const [failed,setFailed]=useState(false);
 return <div className="call-photo-preview">
  {photo&&!failed?<img className="call-photo-image" src={photo} alt={name} onError={()=>setFailed(true)}/>:<span className="call-photo-initial" role="img" aria-label={name}>{name.slice(0,1)}</span>}
  <button className="call-photo-close" type="button" aria-label={zh?"關閉照片模式":"Close photo mode"} onClick={onClose}>×</button>
 </div>;
}

// There is no saved mode selector: old video/art sessions always open as photo.
// Scope opening to the selected character, and close on disconnect.
export function usePhotoPreview(eligible:boolean,zh:boolean,setMenu:(open:boolean)=>void,role:Character["role"],profile:{id:string;name:string;avatar:string}){
 const {id,name,avatar:photo}=profile;
 const character={role,id,name,photo};
 const identity=role+":"+id+":"+photo;
 const [opened,setOpened]=useState<string|null>(null);
 const open=eligible&&opened===identity;
 useEffect(()=>{if(!eligible||opened!==identity)setOpened(null)},[eligible,identity,opened]);
 return {
  button:eligible&&<PhotoPreviewButton key={identity} open={open} zh={zh} onToggle={()=>{setOpened(open?null:identity);setMenu(false)}}/>,
  portrait:open&&<PhotoPreview key={identity} character={character} zh={zh} onClose={()=>setOpened(null)}/>
 };
}
