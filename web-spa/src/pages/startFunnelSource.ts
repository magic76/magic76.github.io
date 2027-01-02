export function funnelSourceDetail():"home_stranger"|""{
 try{
  if(new URLSearchParams(location.search).get("utm_source")==="home_stranger"){
   sessionStorage.setItem("funnel_v1","home_stranger");
   return "home_stranger";
  }
  return sessionStorage.getItem("funnel_v1")==="home_stranger"?"home_stranger":"";
 }catch{return ""}
}
