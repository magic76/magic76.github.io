export type CameraGestureCue="arm"|"shutter"|"speak";

let audioCtx:AudioContext|null=null;

function getAudioContext():AudioContext|null{
 if(typeof window==="undefined")return null;
 const Ctor=window.AudioContext||(window as unknown as {webkitAudioContext?:typeof AudioContext}).webkitAudioContext;
 if(!Ctor)return null;
 if(!audioCtx||audioCtx.state==="closed")audioCtx=new Ctor();
 if(audioCtx.state==="suspended")void audioCtx.resume().catch(()=>{});
 return audioCtx;
}

function tone(ctx:AudioContext,start:number,freq:number,duration:number,gainPeak:number,type:OscillatorType="sine"){
 const osc=ctx.createOscillator(),gain=ctx.createGain();
 osc.type=type;
 osc.frequency.setValueAtTime(freq,start);
 gain.gain.setValueAtTime(0.0001,start);
 gain.gain.linearRampToValueAtTime(gainPeak,start+0.01);
 gain.gain.exponentialRampToValueAtTime(0.0001,start+duration);
 osc.connect(gain);
 gain.connect(ctx.destination);
 osc.start(start);
 osc.stop(start+duration+0.015);
}

/** Play a lightweight synthesized audio cue for hands-free camera gestures. */
export function playCameraGestureCue(kind:CameraGestureCue){
 try{
  const ctx=getAudioContext();
  if(!ctx)return;
  const now=ctx.currentTime+0.01;
  if(kind==="arm"){
   tone(ctx,now,880,0.085,0.14,"sine");
  }else if(kind==="shutter"){
   tone(ctx,now,1046.5,0.06,0.15,"triangle");
   tone(ctx,now+0.065,1318.5,0.095,0.16,"sine");
  }else{
   tone(ctx,now,587.3,0.075,0.14,"sine");
   tone(ctx,now+0.08,880,0.12,0.16,"sine");
  }
 }catch{
  // Ignore audio playback failures when autoplay policy or hardware blocks Web Audio.
 }
}
