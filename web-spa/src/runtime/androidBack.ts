import {useEffect,useRef} from "react";
import {useLocation,useNavigate} from "react-router-dom";
import {isCrewAndroidShell} from "../lib/platform";
import {isPrimaryRoute} from "./primaryNavigation";

const BACK="koolo:android-back";
const CALL_BACK="koolo:android-back-call";
const ACTIVE=["requesting-mic","connecting","listening","speaking","ending","reporting"];

export function androidBackDestination(pathname:string,search:string,detail:boolean,index:unknown){
 const path=pathname.replace(/\/+$/,"")||"/";
 if(path==="/")return "exit";
 if((isPrimaryRoute(path)||path==="/chat"||path==="/games")&&!search&&!detail)return "home";
 return typeof index==="number"&&index>0?"previous":"home";
}

/** Let actual dialog handlers close themselves; never click arbitrary controls. */
function closeOverlay(){
 const visible=Array.from(document.querySelectorAll<HTMLElement>('dialog[open],[role="dialog"][aria-modal="true"]'))
  .filter(element=>element.getClientRects().length>0&&!element.closest('[hidden],[inert],[aria-hidden="true"]'));
 const modal=visible.at(-1);
 if(!modal)return false;
 if(modal instanceof HTMLDialogElement){
  const dialog=modal as HTMLDialogElement&{requestClose?:()=>void};
  if(typeof dialog.requestClose==="function")dialog.requestClose();
  else if(dialog.dispatchEvent(new Event("cancel",{cancelable:true,bubbles:true})))dialog.close();
 }else{
  const target=modal.contains(document.activeElement)?document.activeElement:modal;
  target?.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",code:"Escape",bubbles:true,cancelable:true}));
 }
 // Even if an unknown modal has no Escape behavior, don't navigate behind it.
 return true;
}

export function dispatchAndroidBack(event:Event,closeModal:()=>boolean,closeCall:()=>boolean,destination:()=>string,navigateHome:()=>void,navigatePrevious:()=>void){
 if(event.defaultPrevented)return;
 if(closeModal()||closeCall()){event.preventDefault();return}
 const target=destination();
 if(target==="exit")return; // Only the native shell decides whether to exit.
 event.preventDefault();
 if(target==="previous")navigatePrevious();
 else navigateHome();
}

export function useAndroidBackNavigation(){
 const location=useLocation(),navigate=useNavigate();
 useEffect(()=>{
  if(!isCrewAndroidShell())return;
  const back=(event:Event)=>dispatchAndroidBack(event,closeOverlay,
   ()=>!window.dispatchEvent(new Event(CALL_BACK,{cancelable:true})),
   ()=>androidBackDestination(location.pathname,location.search,Boolean(location.state?.openFriendDirectory),window.history.state?.idx),
   ()=>navigate("/",{replace:true}),()=>navigate(-1));
  window.addEventListener(BACK,back);
  return()=>window.removeEventListener(BACK,back);
 },[location,navigate]);
}

export function interceptAndroidCallBack(event:Event,state:string,confirmEnd:()=>boolean,end:()=>void|Promise<unknown>){
 if(event.defaultPrevented||!ACTIVE.includes(state))return;
 event.preventDefault();
 // Never interrupt settlement or allow repeated back to skip an existing end.
 if(state!=="ending"&&state!=="reporting"&&confirmEnd())void end();
}

/** Reuse the exact existing end action, including report/assessment settlement. */
export function useAndroidCallBack(state:string,end:()=>void|Promise<unknown>,label:string){
 const latest=useRef({state,end,label});latest.current={state,end,label};
 useEffect(()=>{
  if(!isCrewAndroidShell())return;
  const back=(event:Event)=>{
   const current=latest.current;
   interceptAndroidCallBack(event,current.state,()=>window.confirm(current.label+"?"),current.end);
  };
  window.addEventListener(CALL_BACK,back);
  return()=>window.removeEventListener(CALL_BACK,back);
 },[]);
}
