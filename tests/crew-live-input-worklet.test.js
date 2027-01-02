const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");

test("input Worklet emits one 40ms frame and produces silent output",()=>{
  let Processor;
  class AudioWorkletProcessor{
    constructor(){this.port={messages:[],postMessage:(value)=>this.port.messages.push(value)};}
  }
  const scope={AudioWorkletProcessor,sampleRate:48000,Float32Array,Math,
    registerProcessor:(name,type)=>{assert.equal(name,"crew-live-input");Processor=type;}};
  const source=fs.readFileSync(path.join(__dirname,"../crew-live-input-worklet.js"),"utf8");
  vm.runInNewContext(source,scope);
  assert.ok(Processor);
  const processor=new Processor();
  for(let i=0;i<15;i++){
    const output=new Float32Array(128).fill(1);
    processor.process([[new Float32Array(128).fill(0.2)]],[[output]]);
    assert.equal(output.every(value=>value===0),true);
  }
  assert.equal(processor.port.messages.length,1);
  const packet=processor.port.messages[0];
  assert.equal(packet.type,"mic-frame");
  assert.equal(new Float32Array(packet.samples).length,640);
  assert.ok(Math.abs(packet.rms-0.2)<0.00001);
});

test("Cloudflare publishes both Live Worklets",()=>{
  const script=fs.readFileSync(path.join(__dirname,"../scripts/prepare-cloudflare.mjs"),"utf8");
  assert.match(script,/crew-live-input-worklet\.js/);
  assert.match(script,/crew-live-output-worklet\.js/);
  const live=fs.readFileSync(path.join(__dirname,"../crew-live.js"),"utf8");
  assert.match(live,/\/crew-live-input-worklet\.js/);
  assert.match(live,/\/crew-live-output-worklet\.js/);
  assert.match(live,/outputWorkletReady:Boolean\(this\.outputWorkletReady\)/);
  assert.match(live,/output-worklet-fallback/);
});

function liveOutput(rate=48000){
  let Processor;
  class AudioWorkletProcessor{
    constructor(){this.port={messages:[],postMessage(value){this.messages.push(value);}};}
  }
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,"../crew-live-output-worklet.js"),"utf8"),{
    AudioWorkletProcessor,sampleRate:rate,Float32Array,Math,
    registerProcessor(name,ctor){assert.equal(name,"crew-live-output");Processor=ctor;}
  });
  return new Processor();
}
function queueTone(processor,tempo,frequency,samples){
  for(let offset=0;offset<samples;offset+=641){
    const data=Float32Array.from({length:Math.min(641,samples-offset)},(_,i)=>0.6*Math.sin(2*Math.PI*frequency*(offset+i)/48000));
    processor.port.onmessage({data:{type:"output",samples:data.buffer,sampleRate:48000,tempo}});
  }
}
function complete(processor){
  processor.port.onmessage({data:{type:"turn-complete"}});
  const rendered=new Float32Array(processor.samples);
  for(let i=0;i<rendered.length;i+=128)processor.render(rendered.subarray(i,i+128));
  return rendered;
}
test("streamed tempo changes sample count without transposing pitch",()=>{
  for(const tempo of [0.9,1,1.2]){
    for(const tone of [115,220]){
      const p=liveOutput();
      queueTone(p,tempo,tone,24001);
      const rendered=complete(p);
      assert.equal(rendered.length,Math.round(24001/tempo));
      let crossings=0;
      for(let i=1000;i<rendered.length-1000;i++)if(rendered[i-1]<=0&&rendered[i]>0)crossings++;
      const frequency=crossings*48000/(rendered.length-2000);
      assert.ok(Math.abs(frequency-tone)<tone*0.035,`${tempo}× converted ${tone}Hz to ${frequency}Hz`);
      assert.equal(p.port.messages.at(-1).type,"output-drained");
    }
  }
});
test("turn completion flushes short speech; interruption drops audio and tempo state",()=>{
  const p=liveOutput();
  queueTone(p,1.2,220,250);
  assert.ok(p.port.messages.at(-1).samples>0);
  assert.equal(complete(p).length,208);
  queueTone(p,0.9,220,1003);
  p.port.onmessage({data:{type:"clear-output"}});
  assert.equal(p.port.messages.at(-1).type,"output-drained");
  queueTone(p,1,220,7000);
  assert.equal(complete(p).length,7000);
});

/** Original per-sample clamp correlation, independent of the optimized kernel. */
function referenceBestStart(input,tail,lo,hi,expected,base,overlap){
  const sample=at=>input[Math.max(0,Math.min(input.length-1,at-base))]||0;
  let best=-Infinity,start=Math.max(lo,Math.min(expected,hi));
  for(let at=lo;at<=hi;at+=2){
    let dot=0,energy=0;
    for(let j=0;j<overlap;j+=4){
      const next=sample(at+j);
      dot+=tail[j]*next;
      energy+=next*next;
    }
    const score=dot/Math.sqrt(energy+1e-8)-0.001*Math.abs(at-expected);
    if(score>best){best=score;start=at;}
  }
  return start;
}
test("optimized correlation preserves interior and clamped edge candidates",()=>{
  const p=liveOutput();
  const signal=Float32Array.from({length:1200},(_,i)=>Math.sin(i*.021)*Math.cos(i*.067));
  signal[7]=NaN; // Preserve the original sample fallback on invalid input.
  const silent=new Float32Array(1200);
  const tail=signal.slice(400,880);
  for(const input of [signal,silent]){
    for(const [lo,hi,expected,base,overlap] of [[100,400,260,0,480],[800,1200,1000,0,480],[80,120,100,100,480],[1700,2000,1800,1000,480],[100,101,101,100,480]]){
      assert.equal(p.bestStart(input,tail,lo,hi,expected,base,overlap),referenceBestStart(input,tail,lo,hi,expected,base,overlap));
    }
  }
});
test("optimized tempo produces identical streamed PCM and queue events",()=>{
  const sourceRate=24000;
  for(const rate of [44100,48000]){
    for(const tempo of [.8,.9,1,1.2,1.5]){
      const candidate=liveOutput(rate),reference=liveOutput(rate);
      reference.bestStart=referenceBestStart;
      let offset=0;
      for(const size of [53,641,2104,17,877,711,265]){
        // Vary voiced and quiet portions and use nonaligned packet lengths.
        const data=Float32Array.from({length:size},(_,i)=>{
          const t=(offset+i)/sourceRate;
          return Math.fround(t<.015?0:.32*Math.sin(2*Math.PI*183*t)+.12*Math.sin(2*Math.PI*379*t));
        });
        offset+=size;
        for(const processor of [candidate,reference]){
          processor.port.onmessage({data:{type:"output",samples:data.buffer,sampleRate:sourceRate,tempo}});
        }
      }
      const actual=complete(candidate),expected=complete(reference);
      assert.equal(actual.length,expected.length,`rate ${rate}, tempo ${tempo}`);
      assert.equal(Buffer.from(actual.buffer).equals(Buffer.from(expected.buffer)),true,`rate ${rate}, tempo ${tempo}`);
      assert.equal(JSON.stringify(candidate.port.messages),JSON.stringify(reference.port.messages));
    }
  }
});

function queueLevel(p,count,tempo=1){
  const data=new Float32Array(count).fill(0.6);
  p.port.onmessage({data:{type:"output",samples:data.buffer,sampleRate:48000,tempo}});
}
test("normal speed fades only the end of an exhausted buffer and resumes without a click",()=>{
  for(const count of [6000,6144,6145]){
    const p=liveOutput();
    queueLevel(p,count);
    const rendered=new Float32Array(Math.ceil(count/128)*128+256);
    for(let i=0;i<rendered.length;i+=128)p.render(rendered.subarray(i,i+128));
    assert.equal(rendered[count-1],0);
    assert.ok(Math.abs(rendered[count-128]-rendered[count-127])<.005);
    assert.ok(Math.abs(rendered[count-2]-rendered[count-1])<.005);
    assert.equal(rendered[count],0);
    assert.equal(rendered[256],Math.fround(.6));
    assert.equal(rendered[5120],Math.fround(.6));
    assert.equal(p.port.messages.filter(e=>e.type==="output-underrun").length,0,"empty queue alone does not prove a mid-response gap");
    const resumed=new Float32Array(128);
    for(let i=0;i<20;i++)p.render(resumed);
    queueLevel(p,6144);
    p.render(resumed);
    assert.ok(resumed.every(x=>x===0),"rebuffer after starvation before playing a small packet");
    queueLevel(p,6144);
    p.render(resumed);
    const gaps=p.port.messages.filter(e=>e.type==="output-underrun");
    assert.equal(gaps.length,1);
    assert.ok(gaps[0].gapMs>=40);
    assert.equal(resumed[0],0);
    assert.ok(resumed[127]>.59);
  }
});
test("contiguous network packets are not tapered at packet boundaries",()=>{
  const p=liveOutput();
  queueLevel(p,1000);queueLevel(p,6000);
  const rendered=complete(p);
  assert.equal(rendered[999],Math.fround(.6));
  assert.equal(rendered[1000],Math.fround(.6));
  assert.equal(rendered.at(-1),0);
  assert.equal(p.port.messages.filter(e=>e.type==="output-underrun").length,0);
});
test("empty turn completion cannot bypass the next turn startup threshold",()=>{
  const p=liveOutput();
  p.port.onmessage({data:{type:"turn-complete"}});
  queueLevel(p,300);
  const rendered=new Float32Array(128);
  p.render(rendered);
  assert.ok(rendered.every(x=>x===0));
  assert.equal(p.port.messages.filter(e=>e.type==="output-started").length,0);
  p.port.onmessage({data:{type:"turn-complete"}});
  p.render(rendered);
  assert.ok(rendered[127]>0);
});
test("a packet arriving during the taper ramps smoothly back to full volume",()=>{
  const p=liveOutput();
  queueLevel(p,6080);
  const block=new Float32Array(128);
  for(let i=0;i<47;i++)p.render(block);
  const previous=block[127];
  assert.ok(previous<.4&&previous>.2);
  queueLevel(p,6144);
  p.render(block);
  assert.ok(Math.abs(block[0]-previous)<.006);
  assert.ok(block[127]>.59);
  assert.equal(p.port.messages.filter(e=>e.type==="output-underrun").length,0);
});

test("normal delayed turn-complete is not an underrun and a short next turn still plays",()=>{
 for(const tempo of [1,1.2]){
  const p=liveOutput(),block=new Float32Array(128);
  queueLevel(p,18000,tempo);
  for(let i=0;i<450;i++)p.render(block);
  assert.equal(p.port.messages.filter(e=>e.type==="output-underrun").length,0);
  p.port.onmessage({data:{type:"turn-complete"}});
  for(let i=0;i<100;i++)p.render(block);
  // For tempos that retain a final stretch frame, the actual resumed tail may
  // be a gap; a fully drained normal-rate turn must never report one.
  if(tempo===1)assert.equal(p.port.messages.filter(e=>e.type==="output-underrun").length,0);
  assert.equal(p.port.messages.at(-1).type,"output-drained");
  queueLevel(p,480,tempo);
  p.port.onmessage({data:{type:"turn-complete"}});
  p.render(block);
  assert.ok(block.some(v=>v>0),"completion bypasses rebuffer threshold");
 }
});
test("starved turn flushes a small continuation when the provider completes",()=>{
 const p=liveOutput(),block=new Float32Array(128);
 queueLevel(p,6144);
 for(let i=0;i<75;i++)p.render(block);
 queueLevel(p,480);
 p.render(block);
 assert.ok(block.every(x=>x===0));
 p.port.onmessage({data:{type:"turn-complete"}});
 p.render(block);
 assert.ok(block.some(v=>v>0));
 assert.equal(p.port.messages.filter(m=>m.type==="output-underrun").length,1);
});
