/**
 * Zero-byte Web Audio API procedural sound effects for Koolo Duck Cinema Show.
 * Safe on mobile & desktop: lazy AudioContext, zero external files, NT$0 cost.
 */
export type DuckSfxKind="hop"|"chalk"|"ding"|"hmm"|"aha";

let audioCtx:AudioContext|null=null;

function getCtx():AudioContext|null{
  if(typeof window==="undefined")return null;
  if(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)return null;
  const Ctor=window.AudioContext||(window as unknown as {webkitAudioContext?:typeof AudioContext}).webkitAudioContext;
  if(!Ctor)return null;
  try{
    if(!audioCtx)audioCtx=new Ctor();
    if(audioCtx.state==="suspended")void audioCtx.resume();
    return audioCtx;
  }catch{
    return null;
  }
}

function tone(ctx:AudioContext,type:OscillatorType,fStart:number,fEnd:number,startAt:number,dur:number,peakGain:number){
  const osc=ctx.createOscillator();
  const gain=ctx.createGain();
  osc.type=type;
  osc.frequency.setValueAtTime(fStart,startAt);
  if(fEnd!==fStart)osc.frequency.exponentialRampToValueAtTime(Math.max(40,fEnd),startAt+dur);
  gain.gain.setValueAtTime(0.0001,startAt);
  gain.gain.linearRampToValueAtTime(peakGain,startAt+0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001,startAt+dur);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(startAt);
  osc.stop(startAt+dur+0.02);
}

export function playDuckSfx(kind:DuckSfxKind){
  const ctx=getCtx();
  if(!ctx)return;
  const now=ctx.currentTime;
  try{
    if(kind==="hop"){
      tone(ctx,"sine",210,430,now,0.13,0.09);
    }else if(kind==="ding"){
      tone(ctx,"triangle",523.25,523.25,now,0.16,0.08);
      tone(ctx,"triangle",783.99,783.99,now+0.09,0.24,0.09);
    }else if(kind==="aha"){
      tone(ctx,"sine",440,659.25,now,0.15,0.08);
    }else if(kind==="hmm"){
      tone(ctx,"triangle",329.63,246.94,now,0.2,0.07);
    }else if(kind==="chalk"){
      // Short soft band-pass filtered noise burst resembling chalk on slate
      const len=Math.floor(ctx.sampleRate*0.09);
      const buf=ctx.createBuffer(1,len,ctx.sampleRate);
      const data=buf.getChannelData(0);
      for(let i=0;i<len;i++)data[i]=(Math.random()*2-1)*(1-i/len);
      const src=ctx.createBufferSource();
      src.buffer=buf;
      const filter=ctx.createBiquadFilter();
      filter.type="bandpass";
      filter.frequency.setValueAtTime(2400,now);
      filter.Q.setValueAtTime(2.5,now);
      const gain=ctx.createGain();
      gain.gain.setValueAtTime(0.045,now);
      gain.gain.exponentialRampToValueAtTime(0.0001,now+0.09);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now);
    }
  }catch{
    // Ignore audio context autoplay errors silently
  }
}
