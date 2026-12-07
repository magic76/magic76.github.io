import {useEffect,useRef} from "react";
import {trackUsageEvent} from "./usage";
export type CommerceOffer="bazi"|"tarot"|"vedic"|"voice"|"bazi_admin"|"tarot_admin"|"vedic_admin"|"voice_admin";
export function useCommerceOffer(enabled:boolean,offer:CommerceOffer,checkoutHref?:string){
 const ref=useRef<HTMLElement>(null);
 const seen=useRef(new Set<CommerceOffer>());
 // Observe native link activation without replacing navigation or requesting checkout.
 useEffect(()=>{
  const node=ref.current;
  if(!enabled||!node||!checkoutHref)return;
  const link=Array.from(node.querySelectorAll("a[href]")).find(a=>a.getAttribute("href")===checkoutHref);
  if(!link)return;
  const record=()=>trackUsageEvent("commerce_buy_click",offer);
  link.addEventListener("click",record,{passive:true});
  return()=>link.removeEventListener("click",record);
 },[enabled,offer,checkoutHref]);
 useEffect(()=>{
  const node=ref.current;
  if(!enabled||!node||seen.current.has(offer)||typeof IntersectionObserver==="undefined")return;
  const observer=new IntersectionObserver(entries=>{
   if(document.visibilityState!=="visible"||seen.current.has(offer)||!entries.some(entry=>entry.isIntersecting&&entry.intersectionRatio>=0.25))return;
   seen.current.add(offer);trackUsageEvent("commerce_offer_view",offer);observer.disconnect();
  },{threshold:0.25});
  const observe=()=>{if(document.visibilityState==="visible"&&!seen.current.has(offer)){observer.unobserve(node);observer.observe(node)}};
  observer.observe(node);document.addEventListener("visibilitychange",observe);
  return()=>{observer.disconnect();document.removeEventListener("visibilitychange",observe)};
 },[enabled,offer]);
 return ref;
}
