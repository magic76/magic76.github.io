import {useSheetDrag} from "../lib/useSheetDrag";
import {useLayoutEffect,useId,useRef,type ReactNode} from "react";
import {useTranslation} from "react-i18next";
import "./quickDialog.css";

/** Mount only while requested. Keep the native modal active until its exit animation ends. */
export function QuickDialog({title,onClose,children,returnFocus}:{title:string;onClose:()=>void;children:ReactNode;returnFocus?:HTMLElement|null}){
 const {t}=useTranslation("common");
 const ref=useRef<HTMLDialogElement>(null),titleId=useId(),closing=useRef(false),timer=useRef<number|null>(null);
 const returnFocusRef=useRef(returnFocus);
 useLayoutEffect(()=>{
  const dialog=ref.current;if(!dialog)return;
  const focused=returnFocusRef.current??(document.activeElement instanceof HTMLElement?document.activeElement:null),overflow=document.body.style.overflow;
  closing.current=false;delete dialog.dataset.closing;
  dialog.showModal();document.body.style.overflow="hidden";
  dialog.querySelector<HTMLButtonElement>(".crew-quick-dialog-close")?.focus();
  return()=>{if(timer.current!==null)window.clearTimeout(timer.current);timer.current=null;if(dialog.open)dialog.close();document.body.style.overflow=overflow;if(focused?.isConnected)focused.focus()};
 },[]);
 function finish(){if(!closing.current)return;closing.current=false;if(timer.current!==null)window.clearTimeout(timer.current);timer.current=null;onClose()}
 const requestClose=useSheetDrag(ref,true,()=>{
  if(ref.current?.hasAttribute("data-sheet")){onClose();return}
  const dialog=ref.current;if(!dialog||closing.current)return;
  closing.current=true;
  if(window.matchMedia("(prefers-reduced-motion: reduce)").matches){finish();return}
  dialog.dataset.closing="true";
  timer.current=window.setTimeout(finish,200);
 },".crew-quick-dialog-header");
 return <dialog ref={ref} className="crew-quick-dialog" role="dialog" aria-modal="true" aria-labelledby={titleId} onCancel={event=>{event.preventDefault();requestClose()}} onAnimationEnd={event=>{if(event.target===event.currentTarget&&event.animationName==="crew-quick-dialog-out")finish()}} onClick={event=>{if(event.target===event.currentTarget){const r=event.currentTarget.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)requestClose()}}}>
  <header className="crew-quick-dialog-header"><h2 id={titleId}>{title}</h2><button type="button" className="btn secondary small crew-quick-dialog-close" onClick={requestClose} aria-label={t("language.close")}>×</button></header>
  <div className="crew-quick-dialog-body">{children}</div>
 </dialog>;
}
