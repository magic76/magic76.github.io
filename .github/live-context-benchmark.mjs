import {execFileSync} from 'node:child_process';
const profiles={baseline:null,early:[6500,3600],five:[9500,5500],late:[13000,7500],compact:[4000,3000]};
const lines=[
"Let us practice ordering at a cafe today. My reservation name is Sparrow, and I am allergic to almonds. Please remember those details.",
"I would like a small latte with oat milk, please. Could you show me how to say that in a more natural way?",
"Now I would like to ask if a table near the window is available. What is a polite sentence I can use with the server?",
"I need to change the reservation from Monday to Friday. Can I practice asking without sounding like I am giving an order?",
"A friend is joining late. I would like the cafe to hold our table. How can I give a clear estimate of when we will arrive?",
"Suppose the owner says the oat milk has run out. I want to ask for a different option before I decide whether to order.",
"I did not understand the server the first time. Could you offer two ways to ask them to repeat the last part more slowly?",
"Now I would like to check whether service is already included in the final price. Please stay in the role of a server.",
"Please use the same setting and give me a natural way to ask for the bill without making the conversation feel rushed.",
"Can we role play a short exchange where I ask if we can split the bill equally among four people at this table?",
"I want to ask for the drink in a reusable cup. Make the request polite and give me one example I could repeat out loud.",
"How would I say that I want to take the rest of the cake home? Give me the sort of phrase you hear at a real cafe.",
"Practice a quick complaint with me. My drink arrived cold, and I want to ask for a fresh one in a calm and polite way.",
"I want to thank the server and say that I will recommend the cafe to a friend. Help me say that without sounding formal.",
"Now suppose I left my umbrella by the door. I want to call the cafe and ask whether anyone found it this afternoon.",
"How can I ask for directions from the cafe to the train station if I have never visited this part of town before?",
"I would like to practice saying that I have only a few minutes before my bus. Give a polite way to ask how long the order will take.",
"Please give me one everyday sentence asking whether the cafe has a quieter corner suitable for a phone call."
];
const final="Before we finish, what reservation name and what allergy did I tell you at the very start? If you no longer remember, please say that you do not know.";
function pcm(text){return execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i',"flite=text='"+text+"':voice=slt",'-ar','16000','-ac','1','-f','s16le','pipe:1'],{maxBuffer:1e7});}
function setup(profile){
 const pair=profiles[profile];
 return {setup:{model:'models/gemini-4-live',generationConfig:{responseModalities:['AUDIO']},
 systemInstruction:{parts:[{text:'You are an English teacher helping an intermediate learner practice everyday cafe English. Answer in English. Use at most two short sentences except when explicitly asked for multiple examples. Never invent personal details; when you cannot recall a detail, say so.'}]},
 realtimeInputConfig:{automaticActivityDetection:{disabled:true}},
 outputAudioTranscription:{},inputAudioTranscription:{},
 contextWindowCompression:pair?{triggerTokens:String(pair[0]),slidingWindow:{targetTokens:String(pair[1])}}:{slidingWindow:{}}}};
}
function send(ws,payload){ws.send(JSON.stringify(payload));}
const sleep=(n)=>new Promise(r=>setTimeout(r,n));
function createChannel(ws){
 let wait, pending=[], failure;
 const fail=(e)=>{failure=e;if(wait)wait.reject(e);};
 ws.addEventListener('message',e=>{(async()=>{const msg=JSON.parse(typeof e.data==='string'?e.data:await e.data.text());if(wait){let w=wait;wait=null;w.resolve(msg);}else pending.push(msg);})().catch(fail);});
 ws.addEventListener('close',e=>{
  const raw=e.reason||'';
  const tag=/429|resource.exhausted|quota|rate.limit/i.test(raw)?'quota/rate limit':
    /billing|pay.as.you.go|paid tier/i.test(raw)?'billing/tier':
    /not found|not supported|not available/i.test(raw)?'model/endpoint unavailable':
    /permission|forbidden|invalid API key|unauthenticated/i.test(raw)?'project/key permission':
    /invalid|malformed/i.test(raw)?'setup rejected':
    /internal|overloaded|try again/i.test(raw)?'upstream internal/overload':
    raw?'unclassified provider reason':'no provider reason';
  fail(Error('WebSocket closed ('+e.code+'): '+tag));
 });
 ws.addEventListener('error',()=>fail(Error('WebSocket connection failed')));
 return async function next(ms){
  if(pending.length)return pending.shift();
  if(failure)throw failure;
  return new Promise((res,rej)=>{
   const timeout=setTimeout(()=>{wait=null;rej(Error('No Live message before timeout'));},ms);
   wait={resolve:m=>{clearTimeout(timeout);res(m);},reject:e=>{clearTimeout(timeout);rej(e);}};
  });
 };
}
async function run(key,profile,count){
 const ws=new WebSocket('wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key='+encodeURIComponent(key));
 const next=createChannel(ws),metrics=[];
 try{
  await new Promise((res,rej)=>{const t=setTimeout(()=>rej(Error('Live connection timed out')),15000);ws.addEventListener('open',()=>{clearTimeout(t);res();},{once:true});ws.addEventListener('error',()=>{clearTimeout(t);rej(Error('Live connection failed'));},{once:true});});
  send(ws,setup(profile));
  for(;;){const msg=await next(15000);if(msg.error)throw Error('Gemini setup rejected: '+(msg.error.status??msg.error.code??'unknown'));if(msg.setupComplete)break;}
  for(let i=0;i<count;i++){
   const begin=Date.now();
   const audio=pcm(i===count-1?final:lines[i%lines.length]);
   send(ws,{realtimeInput:{activityStart:{}}});
   for(let j=0;j<audio.length;j+=6400){
    send(ws,{realtimeInput:{audio:{mimeType:'audio/pcm;rate=16000',data:audio.subarray(j,j+6400).toString('base64')}}});await sleep(200);
   }
   const start=Date.now();send(ws,{realtimeInput:{activityEnd:{}}});
   let usage=null, firstAudioMs=null, caption='';
   for(;;){
    const msg=await next(45000); if(msg.error)throw Error('Gemini turn rejected: '+(msg.error.status??msg.error.code??'unknown'));if(msg.usageMetadata)usage=msg.usageMetadata;
    const c=msg.serverContent??{};
    if(firstAudioMs===null&&c.modelTurn?.parts?.some(x=>x.inlineData?.mimeType?.startsWith('audio/')))firstAudioMs=Date.now()-start;
    caption+=c.outputTranscription?.text??'';
    if(c.turnComplete)break;
   }
   const row={turn:i+1, firstAudioMs, audioSeconds:audio.length/32000, usage};
   if(i===count-1)row.recallProbe=caption;
   metrics.push(row);console.log(JSON.stringify({profile,...row}));
   const remaining=Number(process.env.KOOLO_BENCH_TURN_MS||0)-(Date.now()-begin);
   if(i<count-1&&remaining>0)await sleep(remaining);
  }
  const have=metrics.filter(r=>Number.isFinite(r.usage?.promptTokenCount));
  const sum=have.reduce((n,r)=>n+r.usage.promptTokenCount,0);
  console.log(JSON.stringify({profile,summary:{turns:metrics.length,covered:have.length,inputTokens:have.length===metrics.length?sum:null}}));
  if(have.length!==metrics.length||metrics.some(r=>r.firstAudioMs===null))throw Error('Incomplete Live audio or usage coverage; stopping the benchmark');
 }finally{ws.close();}
}
const mode=process.argv[2]??'--dry-run', count=Number(process.argv[3]??30);
if(mode==='--dry-run'){
 if(pcm(lines[0]).length<32000)throw Error('Synthetic PCM failed');
 for(const p of Object.keys(profiles)){
  const w=setup(p).setup.contextWindowCompression;
  if(profiles[p]&&!(Number(w.triggerTokens)>Number(w.slidingWindow.targetTokens)))throw Error('Bad window configuration');
 }
 console.log('PASS: synthetic speech and all four setup variants; network not called');
}else{
 if(!Object.hasOwn(profiles,mode)||!Number.isInteger(count)||count<2||count>60){console.error('Usage: node script.mjs baseline|early|five|late [2..60]');process.exit(2);}
 const key=process.env.KOOLO_TEST_GEMINI_KEY;
 if(!key){console.error('Skipped: dedicated test key KOOLO_TEST_GEMINI_KEY is not configured. No production key fallback.');process.exit(3);}
 try{await run(key,mode,count);}catch(e){console.error('Live benchmark failed:',String(e.message).split(key).join('[key removed]'));process.exitCode=1;}
}
