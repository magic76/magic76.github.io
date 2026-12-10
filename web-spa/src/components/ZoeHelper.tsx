import {useCallback,useEffect,useRef,useState,type PointerEvent as ReactPointerEvent} from "react";
import {useTranslation} from "react-i18next";
import "./zoe-helper.css";

const expressions=["laugh","wink","surprise"] as const;
type Command={type:"zoe-expr";name:"smile"|"normal"|typeof expressions[number]}|{type:"zoe-talk"}|{type:"zoe-gaze";on:boolean};
type Position={right:number;bottom:number};
export function ZoeHelper(){
 const {t}=useTranslation("zoeHelper");
 const [expanded,setExpanded]=useState(false),[ready,setReady]=useState(false),[failed,setFailed]=useState(false);
 const [position,setPosition]=useState<Position|null>(null);
 const iframe=useRef<HTMLIFrameElement>(null),mini=useRef<HTMLButtonElement>(null),panel=useRef<HTMLDivElement>(null),index=useRef(0);
 const drag=useRef<{x:number;y:number;right:number;bottom:number;moved:boolean}|null>(null);
 const suppressClick=useRef(false),greetOnReady=useRef(false),restoreFocus=useRef(false);
 const post=useCallback((message:Command)=>iframe.current?.contentWindow?.postMessage(message,window.location.origin),[]);
 const greet=useCallback(()=>{post({type:"zoe-expr",name:"smile"});post({type:"zoe-talk"})},[post]);
 useEffect(()=>{
  const receive=(event:MessageEvent)=>{
   if(event.origin!==window.location.origin||event.source!==iframe.current?.contentWindow)return;
   if(event.data?.type==="zoe-ready"){
    setReady(true);setFailed(false);
    if(greetOnReady.current){greetOnReady.current=false;greet()}
   }else if(event.data?.type==="zoe-error"){setFailed(true);setReady(false)}
  };
  window.addEventListener("message",receive);return()=>window.removeEventListener("message",receive);
 },[greet]);
 useEffect(()=>{
  if(expanded)panel.current?.focus();else if(restoreFocus.current){restoreFocus.current=false;mini.current?.focus()}
 },[expanded]);
 useEffect(()=>{
  const reset=()=>setPosition(null);window.addEventListener("resize",reset);return()=>window.removeEventListener("resize",reset);
 },[]);
 function changeView(next:boolean){
  setReady(false);setFailed(false);greetOnReady.current=next;index.current=0;restoreFocus.current=!next;setExpanded(next);
 }
 function pointerDown(event:ReactPointerEvent<HTMLButtonElement>){
  if(event.button!==0)return;
  suppressClick.current=false;
  const rect=event.currentTarget.getBoundingClientRect();
  drag.current={x:event.clientX,y:event.clientY,right:window.innerWidth-rect.right,bottom:window.innerHeight-rect.bottom,moved:false};
  event.currentTarget.setPointerCapture(event.pointerId);
 }
 function pointerMove(event:ReactPointerEvent<HTMLButtonElement>){
  const d=drag.current;if(!d)return;
  const dx=event.clientX-d.x,dy=event.clientY-d.y;
  if(!d.moved&&Math.hypot(dx,dy)<6)return;
  d.moved=true;suppressClick.current=true;
  const minimumBottom=window.matchMedia("(max-width:767px)").matches?90:16;
  setPosition({right:Math.min(Math.max(12,d.right-dx),Math.max(12,window.innerWidth-76)),bottom:Math.min(Math.max(minimumBottom,d.bottom-dy),Math.max(minimumBottom,window.innerHeight-76))});
 }
 function endDrag(){drag.current=null}
 const src="/zoe-avatar/?model=zoe&view="+(expanded?"full":"mini");
 const frame=<iframe key={src} ref={iframe} src={src} title={t("avatar")} tabIndex={expanded?0:-1} allow="camera 'none'; microphone 'none'" aria-hidden={!expanded} className="zoe-helper-frame"/>;
 if(!expanded)return <div className="zoe-helper zoe-helper-mini" style={position??undefined}>
  {frame}<button type="button" ref={mini} className="zoe-helper-launch" aria-label={t("open")} aria-expanded={false}
   onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={endDrag} onPointerCancel={endDrag} onLostPointerCapture={endDrag}
   onClick={event=>{if(suppressClick.current&&event.detail!==0){suppressClick.current=false;return}changeView(true)}}>{(!ready||failed)&&<span aria-hidden="true">Zoe</span>}</button>
 </div>;
 return <div className="zoe-helper zoe-helper-panel" ref={panel} role="region" tabIndex={-1} aria-label={t("open")} onKeyDown={event=>{if(event.key==="Escape")changeView(false)}}>
  <div className="zoe-helper-art">{frame}</div>
  <div className="zoe-helper-actions">
   <button type="button" disabled={!ready} onClick={greet}>{t("greet")}</button>
   <button type="button" disabled={!ready} onClick={()=>{post({type:"zoe-expr",name:expressions[index.current++%expressions.length]})}}>{t("expression")}</button>
   <button type="button" onClick={()=>changeView(false)}>{t("close")}</button>
  </div>
 </div>;
}
