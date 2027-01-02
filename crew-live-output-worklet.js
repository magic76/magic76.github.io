'use strict';

class CrewLiveOutputProcessor extends AudioWorkletProcessor {
  constructor(){
    super();
    this.queue=[];
    this.offset=0;
    this.samples=0;
    this.playing=false;
    this.forceOutput=false;
    this.fadeRemaining=0;
    this.starved=false;
    this.gapSamples=0;
    this.edgeGain=1;
    this.turnOpen=false;
    this.stretch=null;
    this.startThresholdSamples=Math.max(256,Math.round(sampleRate*0.12));
    this.resumeThresholdSamples=Math.round(sampleRate*0.24);

    this.port.onmessage=(event)=>{
      const message=event.data||{};
      if(message.type==='output'&&message.samples){
        const source=new Float32Array(message.samples);
        const converted=this.resample(source,Number(message.sampleRate)||24000,sampleRate);
        if(converted.length){
          this.turnOpen=true;
          const rawTempo=Number(message.tempo);
          const tempo=Number.isFinite(rawTempo)&&rawTempo>=0.8&&rawTempo<=1.5?rawTempo:1;
          if(!this.stretch&&tempo!==1)this.stretch={tempo,input:new Float32Array(0),base:0,total:0,produced:0,tail:null};
          if(this.stretch){
            const state=this.stretch,joined=new Float32Array(state.input.length+converted.length);
            joined.set(state.input);
            joined.set(converted,state.input.length);
            state.input=joined;
            state.total+=converted.length;
            this.stretchOutput(false);
          }else this.enqueue(converted);
          this.postQueueState();
        }
      }else if(message.type==='clear-output'){
        this.queue=[];
        this.offset=0;
        this.samples=0;
        this.playing=false;
        this.forceOutput=false;
        this.fadeRemaining=0;
        this.starved=false;
        this.gapSamples=0;
        this.edgeGain=1;
        this.turnOpen=false;
        this.stretch=null;
        this.port.postMessage({type:'output-drained'});
      }else if(message.type==='turn-complete'){
        if(this.stretch){
          this.stretchOutput(true);
          this.stretch=null;
          this.postQueueState();
        }
        this.turnOpen=false;
        this.forceOutput=this.samples>0;
        if(!this.samples){
          this.starved=false;
          this.gapSamples=0;
          if(this.playing){
            this.playing=false;
            this.port.postMessage({type:'output-drained'});
          }
        }
      }
    };
  }

  enqueue(samples){
    this.queue.push(samples);
    this.samples+=samples.length;
  }

  postQueueState(){
    const state=this.stretch;
    const remaining=state?Math.max(0,Math.round(state.total/state.tempo)-state.produced):0;
    this.port.postMessage({type:'queue-state',samples:this.samples+remaining});
  }

  // Move analysis frames instead of resampling speech, aligning each overlap
  // to the previous waveform so the selected tempo doesn't transpose pitch.
  stretchOutput(flush){
    const state=this.stretch;
    const hop=Math.round(sampleRate*0.02),overlap=Math.round(sampleRate*0.01),search=Math.round(sampleRate*0.006);
    const target=flush?Math.round(state.total/state.tempo):Infinity;
    const input=state.input;
    const sample=at=>input[Math.max(0,Math.min(input.length-1,at-state.base))]||0;
    while(state.produced<target){
      const expected=Math.round(state.produced*state.tempo);
      if(!flush&&expected+hop+overlap+search>state.total)break;
      const count=Math.min(hop,target-state.produced);
      const lo=Math.max(state.base,expected-search);
      const hi=Math.max(lo,Math.min(expected+search,state.total-count));
      let start=Math.max(lo,Math.min(expected,hi));
      if(state.tail&&hi>lo){
        start=this.bestStart(input,state.tail,lo,hi,expected,state.base,overlap);
      }
      const frame=new Float32Array(count);
      for(let j=0;j<count;j++){
        const next=sample(start+j);
        frame[j]=state.tail&&j<overlap?state.tail[j]+(next-state.tail[j])*(j+1)/overlap:next;
      }
      const tail=state.tail||new Float32Array(overlap);
      for(let j=0;j<overlap;j++)tail[j]=sample(start+hop+j);
      state.tail=tail;
      state.produced+=count;
      this.enqueue(frame);
    }
    const keep=Math.max(state.base,Math.floor(state.produced*state.tempo)-search);
    if(keep>state.base){state.input=input.slice(keep-state.base);state.base=keep;}
  }

  // The interior window is known to be in bounds. Clamp only the edge
  // candidates (including the final flush) instead of every correlation tap.
  bestStart(input,tail,lo,hi,expected,base,overlap){
    let best=-Infinity,start=Math.max(lo,Math.min(expected,hi));
    const len=input.length;
    for(let at=lo;at<=hi;at+=2){
      let dot=0,energy=0,offset=at-base;
      if(offset>=0&&offset+overlap<=len){
        for(let j=0;j<overlap;j+=4){
          const next=input[offset+j]||0;
          dot+=tail[j]*next;
          energy+=next*next;
        }
      }else{
        for(let j=0;j<overlap;j+=4){
          const next=input[Math.max(0,Math.min(len-1,offset+j))]||0;
          dot+=tail[j]*next;
          energy+=next*next;
        }
      }
      const score=dot/Math.sqrt(energy+1e-8)-0.001*Math.abs(at-expected);
      if(score>best){best=score;start=at;}
    }
    return start;
  }

  resample(input,sourceRate,targetRate){
    if(!input.length||sourceRate<=0||targetRate<=0)return new Float32Array(0);
    if(sourceRate===targetRate)return new Float32Array(input);
    const outputLength=Math.max(1,Math.round(input.length*targetRate/sourceRate));
    const output=new Float32Array(outputLength);
    const ratio=sourceRate/targetRate;
    for(let i=0;i<outputLength;i++){
      const position=i*ratio;
      const left=Math.min(input.length-1,Math.floor(position));
      const right=Math.min(input.length-1,left+1);
      const fraction=position-left;
      output[i]=input[left]+(input[right]-input[left])*fraction;
    }
    return output;
  }

  render(channel){
    channel.fill(0);
    let out=0;

    // Preserve low first-audio latency; refill a larger buffer only after
    // real starvation. A completed tail must never wait for more packets.
    if(!this.playing||this.starved){
      const threshold=this.starved?this.resumeThresholdSamples:this.startThresholdSamples;
      if(!this.samples||(!this.forceOutput&&this.samples<threshold)){
        if(this.starved)this.gapSamples+=channel.length;
        return;
      }
      if(this.starved&&this.gapSamples>=sampleRate*0.04){
        this.port.postMessage({type:'output-underrun',gapMs:Math.round(this.gapSamples/sampleRate*1000)});
      }
      const started=!this.playing;
      this.playing=true;
      this.fadeRemaining=128;
      this.edgeGain=1;
      this.starved=false;
      this.gapSamples=0;
      if(started)this.port.postMessage({type:'output-started'});
    }

    // A streaming PCM buffer can run out on a nonzero sample. Taper only
    // its final 128 samples so a network gap never creates a hard edge.
    const taper=this.samples>0&&this.samples<channel.length+128;

    while(out<channel.length&&this.queue.length){
      const head=this.queue[0];
      const available=head.length-this.offset;
      const count=Math.min(channel.length-out,available);
      for(let i=0;i<count;i++){
        let value=head[this.offset+i];
        if(this.fadeRemaining>0){
          value*=1-(this.fadeRemaining/128);
          this.fadeRemaining--;
        }
        if(taper||this.edgeGain<1){
          const target=taper?Math.min(1,(this.samples-i-1)/127):1;
          this.edgeGain=Math.min(target,this.edgeGain+1/127);
          value*=this.edgeGain;
        }
        channel[out+i]=value;
      }
      out+=count;
      this.offset+=count;
      this.samples-=count;
      if(this.offset>=head.length){
        this.queue.shift();
        this.offset=0;
      }
    }

    if(this.samples===0&&this.turnOpen&&!this.starved){
      this.starved=true;
      this.gapSamples=channel.length-out;
    }
    if(this.playing&&this.samples===0&&this.queue.length===0&&!this.stretch){
      this.playing=false;
      this.forceOutput=false;
      this.port.postMessage({type:'output-drained'});
    }
  }

  process(inputs,outputs){
    const output=outputs[0];
    if(output&&output.length){
      this.render(output[0]);
      for(let i=1;i<output.length;i++)output[i].set(output[0]);
    }
    return true;
  }
}

registerProcessor('crew-live-output',CrewLiveOutputProcessor);
