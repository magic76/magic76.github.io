// Single-socket administrator acceptance transport. No browser receives a
// Gemini credential or supplies elapsed seconds. Public Live paths stay intact.
import {mintToken} from "../functions/api/guest/token.js";
const UPSTREAM="https://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained";
export const METER_PROTOCOL="koolo-metered-v1";
const MAX_FRAME=1024*1024;
export const meterError=(status=503)=>new Response("Voice unavailable",{status,headers:{"Cache-Control":"private, no-store"}});
const close=(ws,code=1000)=>{try{ws.close(code,"Voice ended")}catch{/* already closed */}};
function frame(data){
 if(typeof data==="string"){if(data.length>MAX_FRAME)throw Error("FRAME_SIZE");return JSON.parse(data)}
 if(data instanceof ArrayBuffer&&data.byteLength<=MAX_FRAME)return JSON.parse(new TextDecoder().decode(data));
 throw Error("FRAME_TYPE");
}

// Dependency injection is solely for deterministic offline socket tests.
export function bindMeteredSockets({client,upstream,lease,activate,settle,readBalance,waitUntil=()=>{},now=Date.now,arm=setTimeout,disarm=clearTimeout}){
 let current=lease,stage="setup",started=false,ended=false,upstreamClosed=false,setupSent=false;
 let activation=null,cutoff=0,deadlineTimer=null,closeTimer=null,settlementTask=null,finishClose=null;
 const emit=value=>{try{if(client.readyState===1)client.send(JSON.stringify({kooloMeter:value}))}catch{/* disconnected */}};
 const schedule=()=>{if(deadlineTimer!==null)disarm(deadlineTimer);deadlineTimer=arm(()=>end("limit"),Math.max(0,current.deadlineMs-now()))};
 const settleClosed=()=>{
  if(!ended||!upstreamClosed||settlementTask)return;
  settlementTask=(async()=>{
   if(activation)await activation;
   // Activation must have succeeded before any model acknowledgement or input is delivered.
   const timestamp=started?Math.max(cutoff,started):cutoff;
   const reason=started?(timestamp>=current.deadlineMs?"expired":"closed"):"connect_failed";
   const result=await settle(reason,timestamp);
   if(["settled","duplicate"].includes(result.status)){
    const balance=await readBalance();
    emit({type:"settled",usedSeconds:result.session?.usedSeconds,balance});
    close(client,1000);
   }else{emit({type:"error",code:"SETTLEMENT_PENDING"});close(client,1011)}
  })().catch(()=>{emit({type:"error",code:"SETTLEMENT_PENDING"});close(client,1011)});
  waitUntil(settlementTask);
  void settlementTask.finally(()=>finishClose?.());
 };
 const end=(reason)=>{
  if(!ended){
   ended=true;cutoff=now();stage="closing";
   if(deadlineTimer!==null)disarm(deadlineTimer);
   // Stop forwarding synchronously before closing. Never allow another input
   // or output frame after the authoritative deadline or a client close.
   // Preserve the close/settlement operation even when the browser disconnects.
   const completion=new Promise(resolve=>{finishClose=resolve});waitUntil(completion);
   if(!upstreamClosed)closeTimer=arm(()=>{emit({type:"error",code:"CLOSURE_UNCONFIRMED"});close(client,1011);finishClose?.()},5000);
   close(upstream,1000);
   emit({type:"closing",reason});
  }
  settleClosed();
 };
 const check=()=>{if(ended)return false;if(now()>=current.deadlineMs){end("limit");return false}return true};
 client.addEventListener("message",event=>{
  if(!check())return;
  try{
   const value=frame(event.data);
   if(value?.kooloEnd===true&&Object.keys(value).length===1){end("manual");return}
   if(!value||typeof value!=="object"||Array.isArray(value))throw Error("FRAME");
   if(!setupSent){
    const setup=value.setup;
    if(Object.keys(value).length!==1||!setup||setup.model!=="models/gemini-4-live"||(setup.sessionResumption&&Object.keys(setup.sessionResumption).length)||(setup.session_resumption&&Object.keys(setup.session_resumption).length)||(setup.tools?.length??0)>0)throw Error("SETUP");
    // Legacy CrewLive emits an empty resumption object even for one-use grants.
    delete setup.sessionResumption;delete setup.session_resumption;
    setupSent=true;upstream.send(JSON.stringify(value));return;
   }
   if(stage!=="active")throw Error("NOT_READY");
   if(Object.keys(value).length!==1||!["realtimeInput","clientContent","toolResponse"].includes(Object.keys(value)[0]))throw Error("INPUT");
   upstream.send(typeof event.data==="string"?event.data:JSON.stringify(value));
  }catch{end("protocol")}
 });
 upstream.addEventListener("message",event=>{
  if(!check())return;
  try{
   const value=frame(event.data);
   if(value?.setupComplete&&!started&&!activation&&setupSent){
    stage="activating";
    const at=now();
    activation=(async()=>{
     const result=await activate(at);
     if(result.status!=="active"||!result.session){end("activation_failed");return}
     current=result.session;started=at;
     if(ended){settleClosed();return}
     stage="active";schedule();
     if(!check())return;
     emit({type:"active",deadlineMs:current.deadlineMs,serverNowMs:now(),reservedSeconds:current.reservedSeconds});
     client.send(JSON.stringify(value));
    })().catch(()=>end("activation_failed"));
    waitUntil(activation);
    return;
   }
   if(stage==="active")client.send(JSON.stringify(value));
   else if(!activation)end("upstream_setup_failed");
  }catch{end("upstream_protocol")}
 });
 upstream.addEventListener("close",()=>{upstreamClosed=true;if(closeTimer!==null)disarm(closeTimer);end("upstream_closed")});
 // Error by itself is not proof of upstream closure.
 upstream.addEventListener("error",()=>end("upstream_error"));
 client.addEventListener("close",()=>end("client_closed"));
 client.addEventListener("error",()=>end("client_error"));
 schedule();
 return {end};
}

export async function openMeteredRelay({key,lease,activate,settle,readBalance,ctx,protocol=false,releaseUnissued=async()=>{}}){
 let upstream=null,setupBound=false,issued=false;
 try{
  // Constrain the token to the reserved model and audio, without tools.
  // Its expiry is an additional limit, never the source of billed time.
  const issuedAt=Date.now();
  const expiry=lease.deadlineMs+lease.reservedSeconds*1000;
  if(issuedAt>=lease.deadlineMs)throw Error("LEASE_EXPIRED");
  const token=await mintToken(key,issuedAt,false,false,undefined,false,expiry);
  issued=true;
  const result=await fetch(UPSTREAM+"?access_token="+encodeURIComponent(token),{headers:{Upgrade:"websocket"},signal:AbortSignal.timeout(Math.max(1,Math.min(12000,lease.deadlineMs-Date.now())))});
  upstream=result.webSocket;
  if(result.status!==101||!upstream)throw Error("UPSTREAM_UPGRADE");
  upstream.accept();upstream.binaryType="arraybuffer";
  const [browser,client]=Object.values(new WebSocketPair());
  client.accept();client.binaryType="arraybuffer";
  bindMeteredSockets({client,upstream,lease,activate,settle,readBalance,waitUntil:p=>ctx.waitUntil(p)});
  setupBound=true;
  return new Response(null,{status:101,webSocket:browser,headers:protocol?{"Sec-WebSocket-Protocol":METER_PROTOCOL}:{}});
 }catch{
  // Before binding, the relay never forwarded a setup or any client input.
  // The browser never receives the token, so no other connection can use it.
  if(!setupBound){if(upstream)close(upstream);await settle("connect_failed",Date.now()).catch(()=>{});if(!issued)await releaseUnissued().catch(()=>{})}
  return meterError();
 }
}
