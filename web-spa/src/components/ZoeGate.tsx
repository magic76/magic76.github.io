import {lazy,Suspense,useEffect,useState} from "react";
import {OptionalWidgetBoundary} from "./OptionalWidgetBoundary";
import {isFortuneDomain} from "../lib/fortuneDomain";
import {loadUiNamespace} from "../i18n";

import {createZoeAdminCheck} from "./zoeAdminAccess";

const Helper=lazy(()=>Promise.all([import("./ZoeHelper"),loadUiNamespace("zoeHelper")]).then(([module])=>({default:module.ZoeHelper})));
const isAdmin=createZoeAdminCheck(()=>sessionStorage,(url,options)=>fetch(url,options));
function idle(callback:()=>void){
 if(typeof window.requestIdleCallback==="function"){
  const id=window.requestIdleCallback(callback,{timeout:2500});return()=>window.cancelIdleCallback(id);
 }
 const id=window.setTimeout(callback,2000);return()=>window.clearTimeout(id);
}
export function ZoeGate(){
 const [allowed,setAllowed]=useState(false);
 useEffect(()=>{
  if(isFortuneDomain())return;
  let disposed=false;let stop=()=>{};
  // Wait until the page has loaded before even probing the Access endpoint.
  const start=()=>{stop=idle(()=>{void isAdmin().then(admin=>{if(admin&&!disposed)stop=idle(()=>{if(!disposed)setAllowed(true)})})})};
  if(document.readyState==="complete")start();else window.addEventListener("load",start,{once:true});
  return()=>{disposed=true;window.removeEventListener("load",start);stop()};
 },[]);
 return allowed?<OptionalWidgetBoundary><Suspense fallback={null}><Helper/></Suspense></OptionalWidgetBoundary>:null;
}
