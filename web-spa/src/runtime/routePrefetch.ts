// Speculative route resources only: never mount a page or start a session.
type Task=()=>Promise<unknown>;
type NetworkInfo={saveData?:boolean;effectiveType?:string;downlink?:number};
type PrefetchWindow=Window&{navigator:Navigator&{connection?:NetworkInfo}};
const hubs=["/learn","/chat","/explore","/me","/"] as const;
const next:Record<string,readonly string[]>={
 "/learn":["/teacher/live","/teacher/pronunciation","/lab/ai-talk","/games"],
 "/chat":["/friend/live","/games"],
 "/explore":["/explore/translate","/fortune"]
};
export function routePrefetchPlan(pathname:string):string[]{
 const path=pathname.replace(/\/+$/,"")||"/";
 if(!hubs.some(hub=>hub===path))return [];
 return [...new Set([...(next[path]??[]),...hubs])].filter(route=>route!==path);
}
const complete=new WeakSet<Task>();
let inFlight:Promise<void>|undefined;
function allowed(browser:PrefetchWindow){
 const connection=browser.navigator.connection;
 return browser.document.visibilityState==="visible"&&browser.navigator.onLine!==false&&
  !connection?.saveData&&!["slow-2g","2g","3g"].includes(connection?.effectiveType??"")&&
  !(typeof connection?.downlink==="number"&&connection.downlink<1.5);
}
/** Wait for the current document and route to settle, then warm one route at a time.
 * Dynamic imports already underway cannot be aborted; navigation cancels the rest.
 */
export function scheduleRoutePrefetch(tasks:readonly Task[],browser:PrefetchWindow=window){
 if(!tasks.length)return ()=>{};
 let cancelled=false,index=0,timer:number|undefined,idle:number|undefined;
 const pending=()=>!cancelled&&allowed(browser);
 function schedule(delay=600){
  if(!pending())return;
  timer=browser.setTimeout(()=>{
   timer=undefined;
   if(!pending())return;
   if(typeof browser.requestIdleCallback==="function"){
    idle=browser.requestIdleCallback(()=>{idle=undefined;run()});
   }else run();
  },delay);
 }
 function run(){
  if(!pending())return;
  if(inFlight){void inFlight.then(()=>schedule());return;}
  while(index<tasks.length&&complete.has(tasks[index]))index++;
  const task=tasks[index++];
  if(!task)return;
  const work=Promise.resolve().then(()=>{if(!pending())return;return task().then(()=>{complete.add(task)})}).catch(()=>{/* Speculation must not show a route error. */});
  inFlight=work;
  void work.then(()=>{if(inFlight===work)inFlight=undefined;schedule()});
 }
 const start=()=>schedule(1500);
 if(browser.document.readyState==="complete")start();
 else browser.addEventListener("load",start,{once:true});
 return ()=>{
  cancelled=true;
  browser.removeEventListener("load",start);
  if(timer!==undefined)browser.clearTimeout(timer);
  if(idle!==undefined&&typeof browser.cancelIdleCallback==="function")browser.cancelIdleCallback(idle);
 };
}
