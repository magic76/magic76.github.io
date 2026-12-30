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
