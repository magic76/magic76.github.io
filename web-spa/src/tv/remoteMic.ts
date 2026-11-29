// Experimental LG companion bridge. No microphone is requested by this module.
// A user-started teacher session is the only consumer of the paired port.
export type RemoteMicHandlers={
 start:()=>boolean;
 frame:(samples:Float32Array)=>void;
 end:()=>void;
};
export type RemoteMicSource={subscribe:(handlers:RemoteMicHandlers)=>()=>void};

const enabled=typeof window!=="undefined"&&window.parent!==window&&
 /^\/tv\/app(?:\/|$)/.test(window.location.pathname);
const nonce=enabled?new URLSearchParams(window.location.search).get("lgMic")||"":"";
const optedIn=/^[a-f0-9]{32}$/.test(nonce);
let port:MessagePort|null=null;
let consumer:RemoteMicHandlers|null=null;
let recording=false;

function send(type:string){
 try{port?.postMessage({type})}catch{/* The TV container may have closed. */}
}
function end(){
 if(!recording)return;
 recording=false;
 consumer?.end();
}
function receive(event:MessageEvent){
 const message=event.data;
 if(!message||typeof message!=="object")return;
 if(message.type==="audio_start"){
  if(recording||!consumer||!consumer.start()){send("audio_error");return;}
  recording=true;send("audio_ready");return;
 }
 if(message.type==="audio_end"||message.type==="audio_cancel"){
  end();send("audio_done");return;
 }
 if(message.type!=="audio_frame"||!recording||!consumer)return;
 const buffer=message.buffer;
 if(!(buffer instanceof ArrayBuffer)||buffer.byteLength===0||
  buffer.byteLength>32000||buffer.byteLength%2!==0)return;
 const view=new DataView(buffer),samples=new Float32Array(buffer.byteLength/2);
 for(let i=0;i<samples.length;i++)samples[i]=view.getInt16(i*2,true)/32768;
 consumer.frame(samples);
}
if(optedIn){
 window.addEventListener("message",event=>{
  // Packaged webOS pages may have an opaque file origin or the exact App ID.
  // Require the actual
  // parent, an explicit per-iframe nonce and one transferred MessagePort.
  // Never accept audio directly from the ambient window message channel.
  if(event.source!==window.parent||
   !(event.origin==="null"||event.origin==="file://"||event.origin==="file://com.example.hellotv")||
   event.data?.type!=="koolo-lg-mic-v1"||event.data.nonce!==nonce||
   event.ports.length!==1)return;
  end();port?.close();
  port=event.ports[0];
  port.onmessage=receive;
  port.onmessageerror=()=>{end();send("audio_error")};
  send("bridge_ready");
 });
 window.addEventListener("pagehide",()=>{end();send("session_closed");port?.close();port=null});
}
export function getLgRemoteMic():RemoteMicSource|undefined{
 if(!optedIn)return undefined;
 if(!port)throw new Error("手機麥克風橋接尚未連線，請返回 LG App 重新開啟 Koolo。");
 return {subscribe(handlers){
  if(consumer)throw new Error("手機麥克風已被另一個通話使用。");
  consumer=handlers;send("session_available");
  return ()=>{
   if(consumer!==handlers)return;
   end();consumer=null;send("session_closed");
  };
 }};
}
