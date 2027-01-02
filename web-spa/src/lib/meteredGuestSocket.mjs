// Web-only transport adapter: existing CrewLive and TalkSession keep their
// Gemini frame interface. One real socket carries up to three logical sockets.
const PREFIX="koolo-relay-v1.";
const PAID_PREFIX="koolo-paid-relay-v1.";
const parse=token=>typeof token==="string"?( /^koolo-relay-v1\.([A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]+)\.([012])$/.exec(token)||/^koolo-paid-relay-v1\.((?:f[01]-l[01]-v(?:none|reply|course|reading|assessment)-a[01](?:-r1)?|scene-[23]|word-(?:twenty-questions|mystery))\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)\.([012])$/.exec(token)):null;
export const isMeteredVoiceToken=token=>typeof token==="string"&&(token.startsWith(PREFIX)||token.startsWith(PAID_PREFIX));
export function makeMeteredSocketFactory({Socket,endpoint,refresh,arm=setTimeout,disarm=clearTimeout}){
 const groups=new Map();
 function create(token,onMeter){
  const parsed=parse(token);if(!parsed)throw Error("Invalid metered grant");
  const ticket=parsed[1],index=Number(parsed[2]);
  let group=groups.get(ticket);
  if(!group){
   const physical=new Socket(endpoint,["koolo-metered-v1","grant."+ticket]);
   const channels=new Map();
   let closed=false,closing=false,refreshed=false,timer=null,heartbeatTimer=null;
   const stopHeartbeat=()=>{if(heartbeatTimer!==null){disarm(heartbeatTimer);heartbeatTimer=null}};
   const update=()=>{if(!refreshed){refreshed=true;refresh()}};
   const shutdown=(code=1006)=>{
    if(closed)return;closed=true;stopHeartbeat();if(timer!==null)disarm(timer);
    groups.delete(ticket);
    for(const ch of channels.values())ch.finish(code);
    update();
   };
   const send=value=>{if(physical.readyState!==1)throw Error("Relay not open");physical.send(JSON.stringify(value))};
   // Capability advertised by the Worker; older deployed Workers never see
   // heartbeat frames and retain their original protocol.
   const startHeartbeat=ms=>{
    stopHeartbeat();
    if(!Number.isFinite(ms)||ms<1000||ms>20000)return;
    const beat=()=>{heartbeatTimer=null;if(closed||closing||physical.readyState!==1)return;
     try{send({kooloHeartbeat:true});heartbeatTimer=arm(beat,ms)}catch{try{physical.close()}catch{};shutdown()}
    };beat();
   };
   group={physical,channels,add(ch){
    if(closed||closing||channels.has(ch.index))throw Error("Relay grant already used");
    channels.set(ch.index,ch);
    if(physical.readyState===1)Promise.resolve().then(()=>{if(!closed)ch.open()});
   },send(ch,data){
    if(closed||closing||ch.readyState!==1)throw Error("Relay channel closed");
    send({channel:ch.index,body:JSON.parse(data)});
   },end(ch){
    if(closed||ch.readyState>=2)return;
    ch.readyState=2;
    if(ch.index===0){
     closing=true;stopHeartbeat();
     if(physical.readyState===1){
      try{send({channel:0,close:true});timer=arm(()=>{try{physical.close()}catch{};shutdown()},12000);return}catch{}
     }
     try{physical.close()}catch{};shutdown();return;
    }
    if(physical.readyState===1){try{send({channel:ch.index,close:true})}catch{}}
    else if(physical.readyState===0)return;
    ch.finish(1000);
   }};
   groups.set(ticket,group);
   physical.addEventListener("open",()=>{
    if(closed)return;
    for(const ch of channels.values()){
     if(ch.readyState===2){try{send({channel:ch.index,close:true})}catch{};ch.finish(1000)}
     else ch.open();
    }
   });
   physical.addEventListener("message",event=>{
    if(closed||typeof event.data!=="string")return;
    try{
     const value=JSON.parse(event.data);
     if(value?.kooloMeter){
      if(value.kooloMeter.type==="active")startHeartbeat(value.kooloMeter.heartbeatMs);
      else if(value.kooloMeter.type==="closing"||value.kooloMeter.type==="settled"||value.kooloMeter.type==="error")stopHeartbeat();
      // Meter frames are never passed to Gemini consumers.
      for(const ch of channels.values())try{ch.onMeter?.(value.kooloMeter)}catch{}
      if(value.kooloMeter.type==="settled")update();
      return;
     }
     const ch=channels.get(value?.channel);
     if(!ch)return;
     if(value.closed){ch.finish(1000);return}
     if(ch.readyState===1&&value.body&&typeof value.body==="object")ch.emit("message",new MessageEvent("message",{data:JSON.stringify(value.body)}));
    }catch{try{physical.close()}catch{};shutdown()}
   });
   physical.addEventListener("error",()=>{for(const ch of channels.values())if(ch.readyState<2)ch.emit("error",new Event("error"))});
   physical.addEventListener("close",event=>shutdown(event.code));
  }
  class Channel extends EventTarget{
   constructor(){super();this.index=index;this.onMeter=onMeter;this.readyState=0;this.binaryType="arraybuffer";this.onopen=null;this.onmessage=null;this.onerror=null;this.onclose=null}
   get bufferedAmount(){return group.physical.bufferedAmount||0}
   emit(type,event){this.dispatchEvent(event);this["on"+type]?.call(this,event)}
   open(){if(this.readyState!==0)return;this.readyState=1;this.emit("open",new Event("open"))}
   finish(code){if(this.readyState===3)return;this.readyState=3;const event=new Event("close");Object.defineProperty(event,"code",{value:code});this.emit("close",event)}
   send(data){group.send(this,data)}
   close(){group.end(this)}
  }
  const channel=new Channel();group.add(channel);return channel;
 }
 return create;
}
