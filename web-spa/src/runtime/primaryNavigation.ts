/** Primary-tab warmup and local-only User Timing diagnostics. No new network APIs. */
const primaryRoutes=new Set(["/","/chat","/learn","/explore","/me"]);
const normalize=(path:string)=>path.replace(/\/+$/,"")||"/";
export function isPrimaryRoute(path:string){return primaryRoutes.has(normalize(path))}
type ConnectionHint={saveData?:boolean;effectiveType?:string};
function mayWarm(){
 const connection=(navigator as Navigator & {connection?:ConnectionHint}).connection;
 return document.visibilityState==="visible"&&!connection?.saveData&&!/^(slow-)?2g$/.test(connection?.effectiveType||"");
}
let warmed=false;
let warming:Promise<unknown>|undefined;
export function schedulePrimaryRouteWarmup(load:()=>Promise<unknown>){
 if(warmed||warming||!mayWarm())return;
 let cancelled=false;
 let idle:number|undefined;
 let timer:number|undefined;
 const warm=()=>{
  if(cancelled||warmed||warming||!mayWarm())return;
  // Failure is optional; a later real navigation still uses the normal lazy loader.
  warming=Promise.resolve().then(load).then(()=>{warmed=true},()=>{}).finally(()=>{warming=undefined});
 };
 const schedule=()=>{
  if(cancelled||!mayWarm())return;
  if(typeof window.requestIdleCallback==="function"&&typeof window.cancelIdleCallback==="function"){
   idle=window.requestIdleCallback(warm);
  }else timer=window.setTimeout(warm,1500);
 };
 if(document.readyState==="complete")schedule();
 else window.addEventListener("load",schedule,{once:true});
 return ()=>{
  cancelled=true;
  window.removeEventListener("load",schedule);
  if(idle!==undefined)window.cancelIdleCallback(idle);
  if(timer!==undefined)window.clearTimeout(timer);
 };
}

type NavClick={button:number;altKey:boolean;ctrlKey:boolean;metaKey:boolean;shiftKey:boolean;defaultPrevented:boolean};
type Pending={to:string;start:number;sequence:number};
let sequence=0;
let committedPath="";
let pending:Pending|undefined;
export function beginPrimaryNavigation(event:NavClick,from:string,to:string){
 if(event.defaultPrevented||event.button!==0||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
 pending=undefined;
 sequence++;
 const target=normalize(to);
 if(normalize(from)===target||!isPrimaryRoute(target))return;
 pending={to:target,start:performance.now(),sequence};
}
function measure(phase:string,entry:Pending){
 const name="koolo:primary:"+phase+":"+(entry.to==="/"?"home":entry.to.slice(1));
 // Bound the timeline to the latest sample per route and phase; never send or persist.
 try{
  performance.clearMeasures(name);
  performance.measure(name,{start:entry.start,end:performance.now()});
 }catch{/* Older browsers may lack User Timing options. */}
}
export function finishPrimaryNavigation(path:string){
 committedPath=normalize(path);
 const entry=pending;
 if(!entry)return;
 if(committedPath!==entry.to){pending=undefined;return}
 measure("commit",entry);
 pending=undefined;
 // Two frames approximate the first painted destination; not a guaranteed paint timestamp.
 if(typeof window.requestAnimationFrame==="function"){
  window.requestAnimationFrame(()=>window.requestAnimationFrame(()=>{
   if(sequence===entry.sequence&&committedPath===entry.to&&document.visibilityState==="visible")measure("paint-estimate",entry);
  }));
 }
}
