import type {LiveReadingDebugEvent} from "../lib/runtime";

const MAX_AUDIO_BYTES=16000*2*300;
const MAX_EVENTS=240;
const round=(value:number)=>Math.round(value);
export function createPronunciationDebug(now=()=>Date.now()){
 let startedAt=0,capturedMs=0,sentMs=0,voicedMs=0,localPauses=0,serverTurns=0,transcribedTurns=0,toolCalls=0,acceptedTools=0,droppedEvents=0;
 let consent=false,audioBytes=0,audioCapped=false;
 let chunks:string[]=[],events:Record<string,unknown>[]=[];
 let previousSentMs=0,previousVoicedMs=0;
 function reset(){
  startedAt=now();capturedMs=sentMs=voicedMs=localPauses=serverTurns=transcribedTurns=toolCalls=acceptedTools=droppedEvents=0;
  previousSentMs=previousVoicedMs=0;audioBytes=0;audioCapped=false;chunks=[];events=[];
 }
 function setConsent(value:boolean){
  consent=value;
  if(!value){chunks=[];audioBytes=0;audioCapped=false}
 }
 function observe(event:LiveReadingDebugEvent){
  if(event.kind==="session-start"){reset();return}
  if(!startedAt)return;
  if(event.kind==="capture"){capturedMs+=event.ms;return}
  if(event.kind==="sent"){
   sentMs+=event.ms;if(event.voiced)voicedMs+=event.ms;
   if(consent){
    const bytes=event.pcm.length/4*3-(event.pcm.endsWith("==")?2:event.pcm.endsWith("=")?1:0);
    if(!audioCapped&&audioBytes+bytes<=MAX_AUDIO_BYTES){chunks.push(event.pcm);audioBytes+=bytes}
    else audioCapped=true;
   }
   return;
  }
  let detail:Record<string,unknown>={kind:event.kind};
  if(event.kind==="local-pause")localPauses++;
  if(event.kind==="server-turn"){
   serverTurns++;
   if(event.input.trim())transcribedTurns++;
   detail={...detail,input:event.input.slice(0,4000),output:event.output.slice(0,4000),transcriptWordCount:event.input.trim().split(/\s+/).filter(Boolean).length,hadAudio:event.hadAudio,interrupted:event.interrupted,sentSincePreviousServerTurnMs:round(sentMs-previousSentMs),voicedSincePreviousServerTurnMs:round(voicedMs-previousVoicedMs)};
   previousSentMs=sentMs;previousVoicedMs=voicedMs;
  }
  if(event.kind==="tool"){
   toolCalls++;if(event.ok&&event.displayed)acceptedTools++;
   detail={...detail,name:event.name,ok:event.ok,displayed:event.displayed,error:event.error,argsJson:JSON.stringify(event.args??null).slice(0,10000)};
  }
  if(event.kind==="setup")detail={...detail,model:event.model,tools:event.tools,silenceMs:event.silenceMs};
  if(event.kind==="state")detail={...detail,state:event.state};
  if(events.length>=MAX_EVENTS){events.shift();droppedEvents++}
  events.push({...detail,atMs:now()-startedAt,capturedMs:round(capturedMs),sentMs:round(sentMs),voicedMs:round(voicedMs)});
 }
 function summary(){return {startedAt,capturedMs:round(capturedMs),sentMs:round(sentMs),voicedMs:round(voicedMs),localPauses,serverTurns,transcribedTurns,toolCalls,acceptedTools,droppedEvents,consent,audioMs:audioBytes/32,audioCapped}}
 function report(context:Record<string,unknown>){return {schema:1,scope:"pronunciation-real-live-local-debug",note:"Capture counts unmuted mic callback duration including blocked frames. Sent counts PCM accepted by browser WebSocket.send, not server acknowledgement. Voiced is a local RMS estimate. Server turns are turnComplete events, not direct server VAD boundaries. WAV is only sent PCM during explicit consent. Transcript word count is approximate, not a pronunciation score.",summary:summary(),context,events:events.slice()}}
 function wav(){
  if(!consent||!audioBytes)return null;
  const buffer=new ArrayBuffer(44+audioBytes),view=new DataView(buffer),bytes=new Uint8Array(buffer);
  const ascii=(offset:number,value:string)=>{for(let i=0;i<value.length;i++)bytes[offset+i]=value.charCodeAt(i)};
  ascii(0,"RIFF");view.setUint32(4,36+audioBytes,true);ascii(8,"WAVE");ascii(12,"fmt ");view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);view.setUint32(24,16000,true);view.setUint32(28,32000,true);view.setUint16(32,2,true);view.setUint16(34,16,true);ascii(36,"data");view.setUint32(40,audioBytes,true);
  let offset=44;
  for(const chunk of chunks){const binary=atob(chunk);for(let i=0;i<binary.length;i++)bytes[offset++]=binary.charCodeAt(i)}
  return buffer;
 }
 return {observe,setConsent,summary,report,wav};
}
export type PronunciationDebug=ReturnType<typeof createPronunciationDebug>;
