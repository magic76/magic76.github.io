import {useLayoutEffect,useRef,useState,type ReactNode} from "react";
import {Link,useNavigate} from "react-router-dom";
import {useTranslation} from "react-i18next";
import type {LearningLanguageCode} from "./learningLanguages";
import {StudyMenu} from "./StudyMenu";
import "./practiceRoom.css";

export function PracticeRoom({language,title,back,children,extra}:{language:LearningLanguageCode;title:string;back:string;children:ReactNode;extra?:ReactNode}){
 const ref=useRef<HTMLDialogElement>(null),trigger=useRef<HTMLButtonElement>(null);
 const [open,setOpen]=useState(false);
 const {i18n}=useTranslation("teacher"),locale=i18n.resolvedLanguage||"en",zh=locale.startsWith("zh"),ja=locale.startsWith("ja");
 const more=zh?"更多練習":ja?"その他の練習":"More practice",close=zh?"關閉":ja?"閉じる":"Close";
 const navigate=useNavigate();
 useLayoutEffect(()=>{
  const dialog=ref.current!;
  dialog.showModal();dialog.focus();
  return ()=>dialog.close();
 },[]);
 function dismiss(){setOpen(false);trigger.current?.focus()}
 return <dialog ref={ref} className="practice-room" aria-label={title} onCancel={e=>{e.preventDefault();if(open)dismiss();else navigate(back)}}>
  <div className="practice-body" inert={open}>
   <header className="practice-top">
    <Link to={back} aria-label={close}>×</Link><h1>{title}</h1>
    <button type="button" ref={trigger} aria-label={more} aria-expanded={open} onClick={()=>setOpen(true)}>•••</button>
   </header>
   {children}
  </div>
  {open&&<div className="practice-shade" onClick={e=>{if(e.target===e.currentTarget)dismiss()}}>
   <div className="practice-menu" role="group" aria-label={more} onClick={e=>{if((e.target as Element).closest("a"))dismiss()}}>
    <button type="button" className="practice-close" autoFocus aria-label={close} onClick={dismiss}>×</button>
    <StudyMenu language={language}/>
    {extra}
   </div>
  </div>}
 </dialog>;
}
