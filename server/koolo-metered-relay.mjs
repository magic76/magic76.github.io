// Server-owned Live relay. One connection/window covers main and optional
// auxiliary or up to two required scene partners. No provider credential in browser.
const UPSTREAM="https://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained";
export const METER_PROTOCOL="koolo-metered-v1";
const MAX_FRAME=1024*1024;
const HEARTBEAT_MS=10000,CLIENT_IDLE_MS=30000;
export const meterError=(status=503)=>new Response("Voice unavailable",{status,headers:{"Cache-Control":"private, no-store"}});
const close=(ws,code=1000)=>{try{ws.close(code,"Voice ended")}catch{/* already closed */}};
function frame(data){
 if(typeof data==="string"){if(data.length>MAX_FRAME)throw Error("FRAME_SIZE");return JSON.parse(data)}
 if(data instanceof ArrayBuffer&&data.byteLength<=MAX_FRAME)return JSON.parse(new TextDecoder().decode(data));
 throw Error("FRAME_TYPE");
}
const object=value=>value&&typeof value==="object"&&!Array.isArray(value);

// Observe only final upstream turns, not incremental metadata frames.
// Never persist provider payloads, transcripts, user/session IDs or credentials.
const count=value=>Number.isSafeInteger(value)&&value>=0?value:null;
function writeLiveTurnUsage(dataset,source,channel,message){
 if(!dataset||!["free","paid"].includes(source)||message?.serverContent?.turnComplete!==true)return;
 const usage=message.usageMetadata;
 const input=count(usage?.promptTokenCount),output=count(usage?.candidatesTokenCount);
 const known=input!==null||output!==null;
 // Missing counts are not zero-cost turns; report coverage separately.
 const optional=key=>count(usage?.[key])??0;
 const modality=(key,kind)=>Array.isArray(usage?.[key])?usage[key].reduce((sum,item)=>item?.modality===kind?sum+(count(item.tokenCount)??0):sum,0):0;
 try{
  dataset.writeDataPoint({
   indexes:[crypto.randomUUID()],blobs:["live_provider_turn_v1","",source,channel,"","gemini-4-live"],
   doubles:[1,known?1:0,input??0,output??0,optional("thoughtsTokenCount"),optional("totalTokenCount"),optional("cachedContentTokenCount"),optional("toolUsePromptTokenCount"),
    modality("promptTokensDetails","TEXT"),modality("promptTokensDetails","AUDIO"),modality("promptTokensDetails","IMAGE"),modality("promptTokensDetails","VIDEO"),modality("candidatesTokensDetails","TEXT"),modality("candidatesTokensDetails","AUDIO"),input!==null?1:0,output!==null?1:0]
  });
 }catch{/* observation must never change transport, billing or settlement */}
}

// Existing admin single-socket caller and tests use the same group implementation.
export function bindMeteredSockets({upstream,...options}){
 return bindMeteredGroup({...options,channels:[{upstream,required:true,tools:[]}],multiplex:false});
}

export function bindMeteredGroup({client,channels,lease,activate,settle,readBalance,paidAvailableSeconds,usageDataset,usageSource,multiplex=true,waitUntil=()=>{},now=Date.now,arm=setTimeout,disarm=clearTimeout}){
 const peers=channels.map(c=>({...c,setupSent:false,ack:null,closed:!c.upstream,disabled:!c.upstream&&!c.connect}));
 if(!peers.length||!peers[0].required||peers.length>3)throw Error("INVALID_CHANNELS");
 let current=lease,stage="setup",started=null,ended=false;
 let activation=null,cutoff=0,deadlineTimer=null,closeTimer=null,settlementTask=null,finishClose=null;
 let lastClientActivity=0,idleTimer=null;
 const send=value=>{try{if(client.readyState===1)client.send(JSON.stringify(value))}catch{/* disconnected */}};
 const emit=value=>send({kooloMeter:value});
 const emitFrame=(index,value)=>send(multiplex?{channel:index,body:value}:value);
 const emitChannelEnd=index=>{if(multiplex)send({channel:index,closed:true})};
 const allClosed=()=>peers.every(p=>p.closed);
 const schedule=()=>{if(deadlineTimer!==null)disarm(deadlineTimer);deadlineTimer=arm(()=>end("limit"),Math.max(0,current.deadlineMs-now()))};
 // Only browser-to-server activity proves the client is still alive. Upstream
 // model audio must never extend a frozen or abandoned browser call.
 const checkIdle=()=>{
  idleTimer=null;if(ended||stage!=="active")return;
  const left=CLIENT_IDLE_MS-(now()-lastClientActivity);
  if(left<=0){end("client_idle");return}
  idleTimer=arm(checkIdle,left);
 };
 const settleClosed=()=>{
  if(!ended||!allClosed()||settlementTask)return;
  if(closeTimer!==null)disarm(closeTimer);
  settlementTask=(async()=>{
   if(activation)await activation;
   const timestamp=started!==null?Math.max(cutoff,started):cutoff;
   const reason=started!==null?(timestamp>=current.deadlineMs?"expired":"closed"):"connect_failed";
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
   if(idleTimer!==null)disarm(idleTimer);
   // All channels stop forwarding before any upstream is closed.
   const completion=new Promise(resolve=>{finishClose=resolve});waitUntil(completion);
   if(!allClosed())closeTimer=arm(()=>{emit({type:"error",code:"CLOSURE_UNCONFIRMED"});close(client,1011);finishClose?.()},5000);
   emit({type:"closing",reason});
   for(const peer of peers)if(!peer.closed&&!peer.disabled){peer.disabled=true;close(peer.upstream,1000)}
  }
  settleClosed();
 };
 const check=()=>{if(ended)return false;if(now()>=current.deadlineMs){end("limit");return false}return true};
 const activateIfReady=()=>{
  if(activation||ended||!peers.every(p=>!p.required||p.ack))return;
  stage="activating";
  const at=now();
  activation=(async()=>{
   const result=await activate(at);
   if(result.status!=="active"||!result.session){end("activation_failed");return}
   current=result.session;started=at;
   if(ended){settleClosed();return}
   stage="active";schedule();lastClientActivity=now();idleTimer=arm(checkIdle,CLIENT_IDLE_MS);
   if(!check())return;
   emit({type:"active",deadlineMs:current.deadlineMs,serverNowMs:now(),reservedSeconds:current.reservedSeconds,heartbeatMs:HEARTBEAT_MS,...(Number.isSafeInteger(paidAvailableSeconds)&&paidAvailableSeconds>=0?{paidAvailableSeconds}:{})});
   for(const [index,peer] of peers.entries())if(peer.ack&&!peer.disabled)emitFrame(index,peer.ack);
   for(const peer of peers)if(!peer.disabled)peer.startDeferred?.();
  })().catch(()=>end("activation_failed"));
  waitUntil(activation);
 };
 const disablePeer=(index,reason)=>{
  const p=peers[index];if(p.required){end(reason);return}
  if(!p.disabled){p.disabled=true;emitChannelEnd(index);if(!p.closed)close(p.upstream,1000)}
 };
 client.addEventListener("message",event=>{
  if(!check())return;
  try{
   const envelope=frame(event.data);
   if(envelope?.kooloEnd===true&&Object.keys(envelope).length===1){end("manual");return}
   if(envelope?.kooloHeartbeat===true&&Object.keys(envelope).length===1){if(stage==="active")lastClientActivity=now();return}
   const index=multiplex?envelope?.channel:0,peer=peers[index];
   if(!Number.isInteger(index)||!peer||!object(envelope))throw Error("CHANNEL");
   if(multiplex&&envelope.close===true&&Object.keys(envelope).length===2){disablePeer(index,"manual");return}
   if(peer.disabled||peer.closed&&!peer.connect){if(!peer.upstream)emitChannelEnd(index);return}
   if(multiplex&&Object.keys(envelope).length!==2)throw Error("FRAME");
   const value=multiplex?envelope.body:envelope;
   if(!object(value))throw Error("FRAME");
   if(!peer.setupSent){
    const setup=value.setup;
    if(Object.keys(value).length!==1||!object(setup)||setup.model!=="models/gemini-4-live"||
       (setup.sessionResumption&&Object.keys(setup.sessionResumption).length)||
       (setup.session_resumption&&Object.keys(setup.session_resumption).length))throw Error("SETUP");
    const allowed=peer.tools||[];
    if(!allowed.length&&((setup.tools?.length??0)>0||setup.googleSearch))throw Error("TOOLS");
    // Provider token fieldMask also locks the server-authored model and tools.
    // Overwrite tool declarations, never accept a browser-supplied paid tool.
    if(allowed.length)setup.tools=allowed;else delete setup.tools;
    delete setup.sessionResumption;delete setup.session_resumption;
    peer.setupSent=true;
    if(peer.connect){
     // Only a validated setup can start a deferred peer. Do not buffer
     // audio, allocate another lease, or hold main activation on this work.
     const setupFrame=JSON.stringify(value);
     peer.startDeferred=()=>{
      peer.startDeferred=null;
      if(peer.disabled||!check())return;
      const pending=(async()=>{
       const upstream=await peer.connect(()=>({deadline:ended||peer.disabled?0:current.deadlineMs,expiry:current.deadlineMs}));
       if(peer.disabled||!check()){close(upstream);return}
       peer.upstream=upstream;peer.closed=false;
       watchPeer(index,peer);
       upstream.send(setupFrame);
      })().catch(()=>disablePeer(index,"upstream_setup_failed"));
      waitUntil(pending);
     };
     if(stage==="active")peer.startDeferred();
    }else peer.upstream.send(JSON.stringify(value));
    return;
   }
   if(peer.connect&&!peer.upstream)return;
   if(stage!=="active"||!peer.ack)throw Error("NOT_READY");
   if(Object.keys(value).length!==1||!["realtimeInput","clientContent","toolResponse"].includes(Object.keys(value)[0]))throw Error("INPUT");
   lastClientActivity=now();
   peer.upstream.send(JSON.stringify(value));
  }catch{end("protocol")}
 });
 function watchPeer(index,peer){
  peer.upstream.addEventListener("message",event=>{
   if(!check()||peer.disabled)return;
   try{
    const value=frame(event.data);
    if(value?.setupComplete&&!peer.ack&&peer.setupSent){
     peer.ack=value;
     if(stage==="active")emitFrame(index,value);else activateIfReady();
     return;
    }
    if(stage==="active"&&peer.ack){
     try{writeLiveTurnUsage(usageDataset,usageSource,index===0?"main":peer.required?"partner":"aux",value)}catch{/* optional telemetry */}
     emitFrame(index,value);
    }
    else if(!peer.ack)disablePeer(index,"upstream_setup_failed");
   }catch{disablePeer(index,"upstream_protocol")}
  });
  peer.upstream.addEventListener("close",()=>{
   peer.closed=true;
   if(ended){settleClosed();return}
   disablePeer(index,"upstream_closed");
  });
  peer.upstream.addEventListener("error",()=>disablePeer(index,"upstream_error"));
 }
 for(const [index,peer] of peers.entries())if(peer.upstream)watchPeer(index,peer);
 client.addEventListener("close",()=>end("client_closed"));
 client.addEventListener("error",()=>end("client_error"));
 schedule();
 return {end};
}

// The handshake timeout must not remain armed for the lifetime of an
// upgraded WebSocket. An AbortSignal.timeout cannot be disarmed after 101.
export async function fetchLiveUpgrade(token,timeoutMs,{request=fetch,arm=setTimeout,disarm=clearTimeout}={}){
 const controller=new AbortController();
 const timer=arm(()=>controller.abort(),timeoutMs);
 try{
  return await request(UPSTREAM+"?access_token="+encodeURIComponent(token),{headers:{Upgrade:"websocket"},signal:controller.signal});
 }finally{disarm(timer)}
}

export async function openMeteredRelay({key,lease,activate,settle,readBalance,paidAvailableSeconds,ctx,protocol=false,multiplex=false,channelSpecs,mint,usageDataset,usageSource,releaseUnissued=async()=>{}}){
 const opened=[];
 let setupBound=false,issued=false;
 try{
  const issuedAt=Date.now(),expiry=lease.deadlineMs+lease.reservedSeconds*1000;
  if(issuedAt>=lease.deadlineMs)throw Error("LEASE_EXPIRED");
  const specs=channelSpecs||[{required:true,tools:[],mint}];
  if(!specs.length||specs.length>3||!specs[0].required)throw Error("INVALID_CHANNELS");
  // Paid and scene calls retain their existing upfront provisioning.
  // Only explicitly deferred, optional channels can join this same lease later.
  const deferred=spec=>spec.defer===true&&!spec.required;
  const dial=async(spec,limits)=>{
   const {deadline,expiry}=limits();
   const startedAt=deferred(spec)?Date.now():issuedAt;
   if(Date.now()>=deadline)throw Error("LEASE_EXPIRED");
   const token=await spec.mint(key,startedAt,expiry);
   if(!token)throw Error("TOKEN_UNAVAILABLE");
   issued=true;
   const remaining=Math.min(deadline,limits().deadline)-Date.now();
   if(remaining<=0)throw Error("LEASE_EXPIRED");
   const result=await fetchLiveUpgrade(token,Math.max(1,Math.min(12000,remaining)));
   const upstream=result.webSocket;
   if(result.status!==101||!upstream)throw Error("UPSTREAM_UPGRADE");
   if(!deferred(spec))opened.push(upstream);
   upstream.accept();upstream.binaryType="arraybuffer";
   return upstream;
  };
  // Wait for every upfront promise before releasing a reservation on failure.
  const results=await Promise.allSettled(specs.map(async spec=>deferred(spec)?{
   required:false,tools:spec.tools,connect:limits=>dial(spec,limits)
  }:{upstream:await dial(spec,()=>({deadline:lease.deadlineMs,expiry})),required:spec.required,tools:spec.tools}));
  if(results.some((r,i)=>r.status!=="fulfilled"&&(specs[i].required||!specs[i].allowUnavailable)))throw Error("UPSTREAM_UNAVAILABLE");
  // Keep the channel index stable, including missing optional translators.
  const channels=results.map(r=>r.status==="fulfilled"?r.value:{upstream:null,required:false,tools:[]});
  const [browser,client]=Object.values(new WebSocketPair());
  client.accept();client.binaryType="arraybuffer";
  bindMeteredGroup({client,channels,lease,activate,settle,readBalance,paidAvailableSeconds,usageDataset,usageSource,multiplex,waitUntil:p=>ctx.waitUntil(p)});
  setupBound=true;
  return new Response(null,{status:101,webSocket:browser,headers:protocol?{"Sec-WebSocket-Protocol":METER_PROTOCOL}:{}});
 }catch{
  if(!setupBound){for(const upstream of opened)close(upstream);await settle("connect_failed",Date.now()).catch(()=>{});if(!issued)await releaseUnissued().catch(()=>{})}
  return meterError();
 }
}
