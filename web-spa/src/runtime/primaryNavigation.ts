/** Primary-tab warmup and local-only User Timing diagnostics. No new network APIs. */
const primaryRoutes=new Set(["/","/notes","/adventure","/explore","/learn","/me"]);
const normalize=(path:string)=>path.replace(/\/+$/,"")||"/";
export function isPrimaryRoute(path:string){return primaryRoutes.has(normalize(path))}
type ConnectionHint={saveData?:boolean;effectiveType?:string;downlink?:number};
function mayWarm(){
 const connection=(navigator as Navigator & {connection?:ConnectionHint}).connection;
 // Avoid competing with the current page's LCP on a slow or unknown link.
 return document.visibilityState==="visible"&&navigator.onLine!==false&&
  !connection?.saveData&&connection?.effectiveType==="4g"&&(connection.downlink??0)>=5;
}
const warmState:Record<string,0|1|2>={};
export function schedulePrimaryRouteWarmup(load:()=>Promise<unknown>,route="default"){
 if(warmState[route]||!mayWarm())return;
 let cancelled=false;
 let idle:number|undefined;
 let timer:number|undefined;
 let frame:number|undefined;
 const warm=()=>{
  if(cancelled||warmState[route]||!mayWarm())return;
  // Failure is optional; a later real navigation still uses the normal lazy loader.
  warmState[route]=1;
  Promise.resolve().then(load).then(()=>{warmState[route]=2},()=>{delete warmState[route]});
 };
 const schedule=()=>{
  if(cancelled||!mayWarm())return;
  if(typeof window.requestIdleCallback==="function"&&typeof window.cancelIdleCallback==="function"){
   idle=window.requestIdleCallback(warm,{timeout:750});
  }else timer=window.setTimeout(warm,150);
 };
 // Do not wait for below-the-fold images or other window.load resources.
 // Two frames let the current page paint before optional network work begins.
 if(typeof window.requestAnimationFrame==="function"&&typeof window.cancelAnimationFrame==="function"){
  frame=window.requestAnimationFrame(()=>{if(!cancelled)frame=window.requestAnimationFrame(schedule)});
 }else schedule();
 return ()=>{
  cancelled=true;
  if(frame!==undefined)window.cancelAnimationFrame(frame);
  if(idle!==undefined)window.cancelIdleCallback(idle);
  if(timer!==undefined)window.clearTimeout(timer);
 };
}

type Pending={to:string;start:number;sequence:number};
let sequence=0;
let committedPath="";
let pending:Pending|undefined;
export function beginPrimaryNavigation(from:string,to:string,start=performance.now()){
 pending=undefined;
 sequence++;
 const target=normalize(to);
 if(normalize(from)===target||!isPrimaryRoute(target))return;
 pending={to:target,start,sequence};
}
function measure(phase:string,entry:Pending,end=performance.now()){
 const name="koolo:primary:"+phase+":"+(entry.to==="/"?"home":entry.to.slice(1));
 // Bound the timeline to the latest sample per route and phase; never send or persist.
 try{
  performance.clearMeasures(name);
  performance.measure(name,{start:entry.start,end});
 }catch{/* Older browsers may lack User Timing options. */}
}
export function finishPrimaryNavigation(path:string,end=performance.now()){
 committedPath=normalize(path);
 // Local-only readiness sample, including a cold direct entry with no dock click.
 if(isPrimaryRoute(committedPath))try{
  const name="koolo:primary:mounted:"+(committedPath==="/"?"home":committedPath.slice(1));
  performance.clearMarks(name);performance.mark(name);
 }catch{/* User Timing is optional. */}
 const entry=pending;
 if(!entry)return;
 if(committedPath!==entry.to){pending=undefined;return}
 measure("commit",entry,end);
 pending=undefined;
 // Only soften a committed tab change. First loads, the dock and header stay still.
 if(window.matchMedia?.("(prefers-reduced-motion: no-preference)").matches){
  document.getElementById("crew-main-content")?.animate?.([{opacity:.82},{opacity:1}],{duration:145,easing:"ease-out"});
 }
 // Two frames approximate the first painted destination; not a guaranteed paint timestamp.
 if(typeof window.requestAnimationFrame==="function"){
  window.requestAnimationFrame(()=>window.requestAnimationFrame(()=>{
   if(sequence===entry.sequence&&committedPath===entry.to&&document.visibilityState==="visible")measure("paint-estimate",entry);
  }));
 }
}

/** Capture global dock/rail clicks once per document after a primary page mounts.
 * The listener stays active across SPA route changes; no entry-bundle hook needed.
 */
let observing=false;
export function observePrimaryNavigation(){
 if(observing)return;
 observing=true;
 document.addEventListener("click",event=>{
  if(event.defaultPrevented||event.button!==0||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
  const link=event.target instanceof Element?event.target.closest<HTMLAnchorElement>(".crew-mobile-dock a, .global-nav a"):null;
  if(!link){pending=undefined;sequence++;return}
  const target=new URL(link.href,window.location.href);
  const current=new URL(window.location.href);
  if(target.origin!==current.origin)return;
  const path=(url:URL)=>normalize(url.hash.startsWith("#/")?url.hash.slice(1).split("?")[0]:url.pathname);
  if(path(target)===path(current))return;
  // Only the four fixed navigation links match the selector; locale prefixes
  // and legacy HashRouter paths are reduced to the final tab segment.
  const tab="/"+path(target).split("/").pop();
  beginPrimaryNavigation(current.href,isPrimaryRoute(tab)?tab:"/");
 },true);
 window.addEventListener("popstate",()=>{pending=undefined;sequence++});
}
