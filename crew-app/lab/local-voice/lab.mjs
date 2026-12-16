const el = id => document.getElementById(id);
const log = message => { el("status").textContent += message + "\n"; };
const gpu = navigator.gpu;
el("gpu").textContent = gpu ? "WebGPU：API 可用，尚未驗證模型" : "WebGPU：不支援";
let audioUrl;
el("run").addEventListener("click", async () => {
  const frameFile = el("frame").files[0], decoderFile = el("decoder").files[0];
  el("status").textContent = "";
  el("audio").hidden = true;
  if (audioUrl) { URL.revokeObjectURL(audioUrl); audioUrl = undefined; }
  if (!gpu || !frameFile || !decoderFile) { log("需要 WebGPU 與兩個 ONNX 模型檔案"); return; }
  el("run").disabled = true;
  let frame, decoder;
  try {
    const adapter = await gpu.requestAdapter();
    if (!adapter) throw Error("No WebGPU adapter");
    log("GPU adapter available");
    const ort = await import("https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/ort.webgpu.min.mjs");
    ort.env.logLevel = "verbose";
    const gpuProfileEvents = [];
    ort.env.webgpu.profiling = {mode:"default", ondata:data => gpuProfileEvents.push(data)};
    const options = {executionProviders:["webgpu"], enableCpuMemArena:false};
    const start = performance.now();
    frame = await ort.InferenceSession.create(await frameFile.arrayBuffer(), options);
    decoder = await ort.InferenceSession.create(await decoderFile.arrayBuffer(), options);
    log("Model load: " + Math.round(performance.now()-start) + " ms");
    const shape = [16,1,16,13,64], count = shape.reduce((a,b)=>a*b,1), frames=12;
    const i64 = (data,dims) => new ort.Tensor("int64",BigInt64Array.from(data,BigInt),dims);
    const cache = () => new ort.Tensor("float32",new Float32Array(count),shape);
    const states = [[cache(),cache()],[cache(),cache()]];
    let previous = [Array(8).fill(2048),Array(8).fill(2048)];
    const delayed = [[],[]], times=[];
    for(let t=0;t<=frames;t++){
      const begin=performance.now(), next=[];
      for(let s=0;s<2;s++){
        const forced=Array.from({length:8},(_,k)=>t===0&&k>0?2048:-2);
        const out=await frame.run({tokens:i64([...previous[s],...previous[1-s]],[1,16]),position:i64([t],[1]),keys:states[s][0],values:states[s][1],forced:i64(forced,[1,8])});
        const tokens=Array.from(out.output.data,Number);
        if(tokens.length!==8||tokens.some((v,k)=>!Number.isInteger(v)||v<0||v>2048||(forced[k]>=0?v!==forced[k]:v===2048))) throw Error("Invalid frame tokens");
        states[s]=[out.next_keys,out.next_values]; next.push(tokens); delayed[s].push(tokens);
      }
      previous=next; times.push(performance.now()-begin); log("Frame "+(t+1)+"/"+(frames+1));
    }
    const channels=[];
    for(let s=0;s<2;s++){
      const codes=Array.from({length:8},(_,k)=>Array.from({length:frames},(_,t)=>delayed[s][t+(k?1:0)][k])).flat();
      const out=await decoder.run({codes:i64(codes,[1,8,frames])});
      const pcm=out.audio.data;
      if(pcm.length!==frames*1920||!pcm.every(Number.isFinite)) throw Error("Invalid decoded PCM");
      channels.push(pcm);
    }
    const n=channels[0].length, buffer=new ArrayBuffer(44+n*4), view=new DataView(buffer);
    const str=(offset,s)=>{for(let i=0;i<s.length;i++)view.setUint8(offset+i,s.charCodeAt(i));};
    str(0,"RIFF");view.setUint32(4,36+n*4,true);str(8,"WAVE");str(12,"fmt ");view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,2,true);view.setUint32(24,24000,true);view.setUint32(28,96000,true);view.setUint16(32,4,true);view.setUint16(34,16,true);str(36,"data");view.setUint32(40,n*4,true);
    for(let i=0;i<n;i++)for(let s=0;s<2;s++)view.setInt16(44+i*4+s*2,Math.round(Math.max(-1,Math.min(1,channels[s][i]))*32767),true);
    audioUrl=URL.createObjectURL(new Blob([buffer],{type:"audio/wav"}));el("audio").src=audioUrl;el("audio").hidden=false;
    times.sort((a,b)=>a-b);log("Two-speaker median: "+times[Math.floor(times.length/2)].toFixed(1)+" ms/frame (codec excluded).");
    log("WebGPU profiling events: "+gpuProfileEvents.length);
    if (gpuProfileEvents.length) log("GPU profile sample: "+JSON.stringify(gpuProfileEvents[0]).slice(0,1200));
    else throw Error("No WebGPU profiling events were reported; GPU execution is NOT verified (possible CPU fallback or unsupported WebGPU kernels).");
  } catch(error){log("Failed: "+String(error));}
  finally {try{await frame?.release();await decoder?.release();}finally{el("run").disabled=false;}}
});
