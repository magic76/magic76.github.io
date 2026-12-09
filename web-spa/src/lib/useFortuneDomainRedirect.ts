import{useEffect}from"react";
import{fortuneDomainDestination,isFortuneDomain}from"./fortuneDomain";

export function useFortuneDomainRedirect(pathname:string){
 const fortuneDestination=isFortuneDomain()?fortuneDomainDestination(window.location.origin,window.location.pathname,window.location.search,window.location.hash,window.location.pathname.slice(0,window.location.pathname.length-pathname.length)):null;
 useEffect(()=>{if(fortuneDestination)window.location.replace(fortuneDestination)},[fortuneDestination]);
 return fortuneDestination;
}
