/**
 * Zero-byte Web Audio API procedural sound effects for Koolo Duck Cinema Show.
 * Safe on mobile & desktop: lazy AudioContext, zero external files, NT$0 cost.
 */
export type DuckSfxKind="hop"|"chalk"|"ding"|"hmm"|"aha"|"dance"|"whoa"|"bell"|"chime"|"whoosh";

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
    }else if(kind==="whoa"){
      tone(ctx,"sine",293.66,587.33,now,0.14,0.08);
      tone(ctx,"triangle",587.33,440,now+0.11,0.12,0.06);
    }else if(kind==="dance"){
      // Upbeat 6-note playful victory dance groove (C5-E5-G5-A5-G5-C6)
      const notes:[number,number,number][]=[
        [523.25,0,0.12],[659.25,0.13,0.12],[783.99,0.26,0.12],
        [880.0,0.39,0.13],[783.99,0.53,0.11],[1046.5,0.66,0.24]
      ];
      for(const [freq,offset,dur] of notes){
        tone(ctx,"triangle",freq,freq,now+offset,dur,0.075);
      }
    }else if(kind==="bell"){
      // Warm café shop-door ding-dong chime (E5 -> C5)
      tone(ctx,"sine",659.25,659.25,now,0.22,0.07);
      tone(ctx,"sine",523.25,523.25,now+0.13,0.3,0.065);
    }else if(kind==="chime"){
      // Gentle 3-note airport/station announcement chime (C5 -> E5 -> G5)
      tone(ctx,"sine",523.25,523.25,now,0.16,0.055);
      tone(ctx,"sine",659.25,659.25,now+0.11,0.16,0.06);
      tone(ctx,"sine",783.99,783.99,now+0.22,0.28,0.065);
    }else if(kind==="whoosh"){
      // Soft air-slide swish for prop handoff across the stage
      const len=Math.floor(ctx.sampleRate*0.16);
      const buf=ctx.createBuffer(1,len,ctx.sampleRate);
      const data=buf.getChannelData(0);
      for(let i=0;i<len;i++){
        const env=Math.sin((i/len)*Math.PI);
        data[i]=(Math.random()*2-1)*env;
      }
      const src=ctx.createBufferSource();
      src.buffer=buf;
      const filter=ctx.createBiquadFilter();
      filter.type="bandpass";
      filter.frequency.setValueAtTime(520,now);
      filter.frequency.exponentialRampToValueAtTime(1650,now+0.16);
      filter.Q.setValueAtTime(1.4,now);
      const gain=ctx.createGain();
      gain.gain.setValueAtTime(0.04,now);
      gain.gain.exponentialRampToValueAtTime(0.0001,now+0.16);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now);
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
