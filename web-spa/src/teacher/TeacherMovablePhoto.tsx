import {useLayoutEffect,useRef} from "react";
import {createPortal} from "react-dom";
import {useTranslation} from "react-i18next";
import type {TeacherProfile} from "./teacherProfiles";
import {attachTeacherPhoto} from "./teacherPhotoPosition";

export function TeacherMovablePhoto({profile,onClose}:{profile:TeacherProfile;onClose:()=>void}){
 const {t,i18n}=useTranslation("lesson");
 const layer=useRef<HTMLDivElement>(null),panel=useRef<HTMLDivElement>(null),move=useRef<HTMLButtonElement>(null),dismiss=useRef<HTMLButtonElement>(null),closeRef=useRef(onClose);
 closeRef.current=onClose;
 useLayoutEffect(()=>{
  if(layer.current&&panel.current&&move.current&&dismiss.current)return attachTeacherPhoto(layer.current,panel.current,move.current,dismiss.current,()=>closeRef.current());
 },[]);
 const moveLabel=i18n.language.startsWith("zh")?"移動照片（點按換角落，方向鍵微調）":"Move photo (press to switch corners, arrow keys to adjust)";
 return createPortal(<div className="teacher-photo-layer" ref={layer}>
  <div className="teacher-movable-photo" ref={panel} role="group" aria-label={profile.name} onClick={event=>event.stopPropagation()}>
   <img src={profile.avatar} alt={profile.name} draggable={false}/>
   <button ref={move} type="button" className="teacher-photo-move" title={moveLabel} aria-label={moveLabel}>✥</button>
   <button ref={dismiss} type="button" className="teacher-photo-dismiss" aria-label={t("textbook.camera.restore")}>×</button>
  </div>
 </div>,document.body);
}
