import {toPcm16,MAX_MIC_SAMPLES} from "./guidedTalk.mjs";
export type LearnerCapture={finish:()=>Int16Array|null;stop:()=>void};
// Only mounted for an explicit learner recording; never monitors the room continuously.
export async function captureLearner(ctx:AudioContext,signal:AbortSignal):Promise<LearnerCapture>{
 const stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});
 const tracks=()=>stream.getTracks().forEach(track=>track.stop());
 if(signal.aborted){tracks();throw Error("Recording cancelled")}
 let source:MediaStreamAudioSourceNode|undefined,node:AudioWorkletNode|ScriptProcessorNode|undefined,silent:GainNode|undefined;
 let stopped=false,rate=16000,length=0;const chunks:Float32Array[]=[];
 function stop(){
  if(stopped)return;stopped=true;
  signal.removeEventListener("abort",stop);
  if(node instanceof ScriptProcessorNode)node.onaudioprocess=null;
  else if(node&&"port" in node){node.port.onmessage=null;node.port.close()}
  source?.disconnect();node?.disconnect();silent?.disconnect();tracks();
 }
 function append(samples:Float32Array){
  if(stopped)return;
  const count=Math.min(samples.length,Math.floor(MAX_MIC_SAMPLES*rate/16000)-length);
  if(count>0){chunks.push(samples.slice(0,count));length+=count}
 }
 signal.addEventListener("abort",stop,{once:true});
 try{
  await ctx.resume();
  if(signal.aborted||stopped)throw Error("Recording cancelled");
  if(ctx.state!=="running")throw Error("AudioContext not running");
  source=ctx.createMediaStreamSource(stream);silent=ctx.createGain();silent.gain.value=0;
  if(ctx.audioWorklet&&typeof AudioWorkletNode!=="undefined"){
   try{
    await ctx.audioWorklet.addModule("/crew-live-input-worklet.js?v=20261024a");
    if(signal.aborted||stopped)throw Error("Recording cancelled");
    const worklet=new AudioWorkletNode(ctx,"crew-live-input",{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[1]});
    worklet.port.onmessage=e=>{if(e.data?.type==="mic-frame"&&e.data.samples)append(new Float32Array(e.data.samples))};
    node=worklet;
   }catch{if(signal.aborted||stopped)throw Error("Recording cancelled")}
  }
  if(!node){
   rate=ctx.sampleRate;
   const processor=ctx.createScriptProcessor(2048,1,1);
   processor.onaudioprocess=e=>append(e.inputBuffer.getChannelData(0));
   node=processor;
  }
  source.connect(node);node.connect(silent);silent.connect(ctx.destination);
  return {stop,finish(){
   if(stopped)return null;
   stop();
   const samples=new Float32Array(length);let offset=0;
   for(const chunk of chunks){samples.set(chunk,offset);offset+=chunk.length}
   const pcm=toPcm16(samples,rate);
   if(pcm.length<4000)return null;
   let voiced=0;
   for(let i=0;i<pcm.length;i+=320){let power=0;const end=Math.min(i+320,pcm.length);for(let j=i;j<end;j++)power+=pcm[j]*pcm[j];if(Math.sqrt(power/(end-i))>180)voiced+=end-i}
   return voiced>=1600?pcm:null;
  }};
 }catch(e){stop();throw e}
}
