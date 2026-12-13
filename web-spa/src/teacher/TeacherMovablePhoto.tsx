import {useLayoutEffect,useRef} from "react";
import {createPortal} from "react-dom";
import {useTranslation} from "react-i18next";
import type {TeacherProfile} from "./teacherProfiles";
import {attachTeacherPhoto} from "./teacherPhotoPosition";

export function TeacherMovablePhoto({profile,onClose}:{profile:TeacherProfile;onClose:()=>void}){
 const {t,i18n}=useTranslation("lesson");
 const layer=useRef<HTMLDivElement>(null),panel=useRef<HTMLDivElement>(null),image=useRef<HTMLImageElement>(null),dismiss=useRef<HTMLButtonElement>(null),closeRef=useRef(onClose);
 closeRef.current=onClose;
 useLayoutEffect(()=>{
  if(layer.current&&panel.current&&image.current&&dismiss.current)return attachTeacherPhoto(layer.current,panel.current,image.current,dismiss.current,()=>closeRef.current());
 },[]);
 const moveLabel=i18n.language.startsWith("zh")?"拖曳照片或使用方向鍵移動":"Drag photo or use arrow keys to move";
 return createPortal(<div className="teacher-photo-layer" ref={layer}>
  <div className="teacher-movable-photo" ref={panel} role="group" tabIndex={0} aria-label={profile.name+" · "+moveLabel} onClick={event=>event.stopPropagation()}>
   <img ref={image} src={profile.avatar} alt={profile.name} draggable={false}/>
   <button ref={dismiss} type="button" className="teacher-photo-dismiss" aria-label={t("textbook.camera.restore")}>×</button>
  </div>
 </div>,document.body);
}
