const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const {stripTypeScriptTypes}=require("node:module");
const source=fs.readFileSync("web-spa/src/teacher/learningSpeech.ts","utf8");
const code=stripTypeScriptTypes(source.replace(/^import .*;$/gm,"").replace(/\bexport\s+/g,""),{mode:"strip"});
const voice=(lang,localService=true,isDefault=false)=>({lang,localService,default:isDefault});
function load({mode="browser",voices=[],autoEnd=true,piperInstalled=false,piperError,synthError}={}){
 const said=[],native=[],piper=[];
 const synth={getVoices:()=>voices,cancel(){},speak(u){said.push(u);if(synthError)u.onerror({error:synthError});else if(autoEnd)u.onend()}};
 class Utterance{constructor(text){this.text=text}}
 const context={console,TARGET_LANGUAGES:[{code:"ja",value:"日文",spoken:"Japanese"}],window:{speechSynthesis:synth},SpeechSynthesisUtterance:Utterance,
  getDeviceCapabilities:()=>({tts:mode}),speakText:async(text,options)=>native.push([text,options.speed]),
  isPiperVoiceInstalled:async()=>piperInstalled,speakWithPiper:async(text,speed,scale)=>{piper.push([text,speed,scale]);if(piperError)throw piperError},stopPiperSpeech(){}};
 const api=vm.runInNewContext(code+";({normalizeLearningLanguage,selectLearningVoice,speakLearningText,stopLearningSpeech,isLearningSpeechAutoplayBlocked})",context);
 return {...api,said,native,piper};
}
test("all learning languages use explicit locale and matching device voice, never an unrelated voice",async()=>{
 const us=voice("en-US"),gb=voice("en-GB"),ja=voice("ja-JP"),de=voice("de-DE"),zh=voice("zh-TW");
 const api=load({voices:[us,gb,ja,de,zh]});
 for(const [lang,locale,expected] of [["en","en-US",us],["en-GB","en-GB",gb],["日文","ja-JP",ja],["de","de-DE",de],["zh","zh-TW",zh],["fr","fr-FR",undefined]]){
  await api.speakLearningText("test",lang);
  const u=api.said.at(-1);assert.equal(u.lang,locale);assert.equal(u.voice,expected);assert.equal(u.rate,1);
 }
 assert.equal(api.native.length,0);
});
test("exact locale wins over another accent; default then local within exact matches",()=>{
 const gb=voice("en-GB",true,true),remote=voice("en-US",false),local=voice("en-US"),def=voice("en-US",false,true);
 const api=load();
 assert.equal(api.selectLearningVoice([gb,remote,local],"en-US"),local);
 assert.equal(api.selectLearningVoice([gb,remote,local,def],"en-US"),def);
 assert.equal(api.selectLearningVoice([gb],"en-US"),gb);
});
test("native Android English preserves rate; other languages keep browser locale",async()=>{
 for(const mode of ["native-message","native-legacy"]){
  const api=load({mode});
  await api.speakLearningText("negotiate","en",{speed:"slow"});
  assert.deepEqual(api.native,[["negotiate","slow"]]);
  await api.speakLearningText("bonjour","fr",{speed:"slow"});
  assert.equal(api.said[0].lang,"fr-FR");assert.equal(api.said[0].rate,0.8);
 }
});
test("installed Piper Kristin handles English learning speech before native or browser TTS",async()=>{
 const api=load({mode:"native-message",piperInstalled:true});
 await api.speakLearningText("Could I get a latte, please?","en",{speed:"slow",rateScale:1.1});
 assert.deepEqual(api.piper,[["Could I get a latte, please?","slow",1.1]]);
 assert.equal(api.native.length,0);assert.equal(api.said.length,0);
});
test("browser waits for playback end, settles interrupted speech and reports synthesis failures",async()=>{
 const api=load({autoEnd:false});
 let ended=false;const first=api.speakLearningText("first","en").then(()=>{ended=true});
 await new Promise(resolve=>setImmediate(resolve));assert.equal(ended,false);
 const second=api.speakLearningText("second","en");
 await first;assert.equal(ended,true);
 api.said[1].onend();await second;
 const failed=api.speakLearningText("third","en");
 await new Promise(resolve=>setImmediate(resolve));
 api.said[2].onerror({error:"synthesis-failed"});
 await assert.rejects(failed,/synthesis-failed/);
 await assert.rejects(api.speakLearningText(" ","en"),/EMPTY_SPEECH_TEXT/);
});
test("multi-character dialogue selects distinct voice, pitch and rateScale per speaker",async()=>{
 const female={lang:"en-US",name:"en-us-x-sfg-local",localService:true,default:true};
 const male={lang:"en-GB",name:"en-gb-x-gbd-local",localService:true,default:false};
 const api=load({voices:[female,male]});
 assert.equal(api.selectLearningVoice([female,male],"en-US",0),female);
 assert.equal(api.selectLearningVoice([female,male],"en-US",1),male);
 await api.speakLearningText("Hello","en",{speed:"normal",voiceIndex:0,pitch:1.35,rateScale:1.04});
 await api.speakLearningText("Hi there","en",{speed:"normal",voiceIndex:1,pitch:0.72,rateScale:0.94});
 assert.equal(api.said[0].voice,female);assert.equal(api.said[0].pitch,1.35);assert.equal(api.said[0].rate,1.04);
 assert.equal(api.said[1].voice,male);assert.equal(api.said[1].pitch,0.72);assert.equal(api.said[1].rate,0.94);
});

test("lesson autoplay block survives Kitten error without losing the current utterance",async()=>{
 const blocked=Object.assign(Error("Gesture required"),{name:"NotAllowedError"});
 const api=load({piperInstalled:true,piperError:blocked});
 await assert.rejects(api.speakLearningText("First line","en",{stopOnAutoplayBlock:true}),e=>api.isLearningSpeechAutoplayBlocked(e));
 assert.equal(api.said.length,0);assert.equal(api.piper[0][0],"First line");
 // Existing callers still get native/browser fallback.
 const ordinary=load({piperInstalled:true,piperError:blocked});
 await ordinary.speakLearningText("Vocabulary","en");
 assert.equal(ordinary.said[0].text,"Vocabulary");
});
test("browser speech not-allowed is distinguishable from unrelated synthesis errors",async()=>{
 const blocked=load({synthError:"not-allowed"});
 await assert.rejects(blocked.speakLearningText("First line","en"),e=>blocked.isLearningSpeechAutoplayBlocked(e));
 const failure=load({synthError:"synthesis-failed"});
 await assert.rejects(failure.speakLearningText("First line","en"),e=>!failure.isLearningSpeechAutoplayBlocked(e)&&/synthesis-failed/.test(e.message));
});

test("duck acting uses the same Kitten voices, explicit tempo and pitch, and a matching browser fallback",async()=>{
 const raw=source.replace(/^import .*;$/gm,"").replace(/\bexport\s+/g,"");
 const args=[],said=[];
 class Utterance{constructor(text){this.text=text}}
 const synth={getVoices:()=>[],cancel(){},speak(u){said.push(u);u.onend()}};
 const ctx={console,TARGET_LANGUAGES:[],window:{speechSynthesis:synth},SpeechSynthesisUtterance:Utterance,
  getDeviceCapabilities:()=>({tts:"browser"}),speakText:async()=>{},
  isPiperVoiceInstalled:async()=>true,speakWithPiper:async(...values)=>{args.push(values)},stopPiperSpeech(){}};
 const speak=vm.runInNewContext(stripTypeScriptTypes(raw,{mode:"strip"})+";speakLearningText",ctx);
 await speak("So do I!","en",{rateScale:1.1,piperPitchScale:1.03,piperVoiceId:"kitten-frank",expressive:true});
 assert.deepEqual(args[0],["So do I!","normal",1.1,1.03,undefined,"kitten-frank",true]);
 assert.equal(said.length,0);
 ctx.isPiperVoiceInstalled=async()=>false;
 await speak("A mouse?","en",{rateScale:1.04,pitch:1.053,expressive:true,speed:"slow"});
 assert.equal(said[0].rate,.83);
 assert.equal(said[0].pitch,1.053);
});

test("Kitten acting preserves punctuation within a full sentence and trims only silence",()=>{
 const worker=fs.readFileSync("web-spa/src/teacher/learningPiper.worker.ts","utf8");
 const section=worker.slice(worker.indexOf("type ProsodyClause="),worker.indexOf("function concatClausesWithFades"));
 const api=vm.runInNewContext(stripTypeScriptTypes(section,{mode:"strip"})+";({splitProsodyClauses,trimActingSilence})",{SAMPLE_RATE:24000,Float32Array});
 const text="Actually, I caught a mouse. It had a USB cable.";
 const acting=api.splitProsodyClauses(text,true);
 assert.deepEqual(Array.from(acting,x=>x.text),["Actually, I caught a mouse.","It had a USB cable."]);
 assert.equal(acting[0].pauseMs,140);
 assert.ok(api.splitProsodyClauses(text).length>acting.length);
 const pcm=new Float32Array(24000);pcm.fill(.1,4800,16800);
 const result=api.trimActingSilence(pcm);
 assert.ok(result.length>12000&&result.length<16000);
 assert.equal(Array.from(result).filter(x=>x>.09).length,12000);
});

test("acting pre-renders only one next utterance and consumes it without another synthesis",async()=>{
 const media=fs.readFileSync("web-spa/src/teacher/learningMedia.ts","utf8");
 const piper=(media+"\n"+fs.readFileSync("web-spa/src/teacher/learningPiper.ts","utf8").replace(/^import .*from "\.\/learningMedia";\n/m,"")).replace(/import\.meta\.url/g,JSON.stringify("http://example.test")).replace(/\bexport\s+/g,"");
 const messages=[],audios=[];
 class WorkerMock{
  postMessage(message){messages.push(message);queueMicrotask(()=>this.onmessage({data:{id:message.id,type:"result",value:message.type==="status"?true:new Blob(["wav"])}}))}
 }
 class AudioMock{
  constructor(src){this.src=src;audios.push(this)}
  pause(){} removeAttribute(){} load(){}
  async play(){this.onplaying?.();this.onended?.()}
 }
 const context={Worker:WorkerMock,Audio:AudioMock,URL,Blob,window:{speechSynthesis:{cancel(){}}},queueMicrotask};
 const api=vm.runInNewContext(stripTypeScriptTypes(piper,{mode:"strip"})+";({isPiperVoiceInstalled,preparePiperSpeech,speakWithPiper,piperDelivery})",context);
 await api.isPiperVoiceInstalled();
 api.preparePiperSpeech("So do I!","normal",1.1,1.03,"kitten-frank");
 api.preparePiperSpeech("So do I!","normal",1.1,1.03,"kitten-frank");
 await api.speakWithPiper("So do I!","normal",1.1,1.03,undefined,"kitten-frank",true);
 assert.equal(messages.filter(x=>x.type==="speak").length,1);
 assert.equal(messages.find(x=>x.type==="speak").expressive,true);
 assert.equal(audios[0].playbackRate,1.03);
 assert.ok(Math.abs(messages.find(x=>x.type==="speak").speed*audios[0].playbackRate-1.1)<1e-6);
 assert.equal(api.piperDelivery("slow",1.1,1.03,false).modelSpeed,.86);
});

test("a strict WebView's element-scoped audio permission survives asynchronous synthesis and both speakers",async()=>{
 const media=fs.readFileSync("web-spa/src/teacher/learningMedia.ts","utf8");
 const piper=(media+"\n"+fs.readFileSync("web-spa/src/teacher/learningPiper.ts","utf8").replace(/^import .*from "\.\/learningMedia";\n/m,"")).replace(/import\.meta\.url/g,JSON.stringify("http://example.test")).replace(/\bexport\s+/g,"");
 const audios=[],starts=[];
 let gesture=false,allowPlayback=true;
 class WorkerMock {
  postMessage(message){setTimeout(()=>this.onmessage({data:{id:message.id,type:"result",value:message.type==="status"?true:new Blob(["wav"])}}),10)}
 }
 class AudioMock {
  paused=true;
  authorized=false;
  constructor(){audios.push(this)}
  pause(){this.paused=true}
  removeAttribute(){this.src=""}
  load(){}
  async play(){
   if(gesture&&allowPlayback)this.authorized=true;
   if(!this.authorized||!allowPlayback)throw Object.assign(Error("gesture required"),{name:"NotAllowedError"});
   this.paused=false;
   this.onplaying?.();
   this.paused=true;
   this.onended?.();
  }
 }
 const context={Worker:WorkerMock,Audio:AudioMock,URL,Blob,window:{speechSynthesis:{cancel(){}}},setTimeout,clearTimeout};
 const api=vm.runInNewContext(stripTypeScriptTypes(piper,{mode:"strip"})+";({primeLearningMedia,hasUnlockedLearningMedia,speakWithPiper,stopPiperSpeech})",context);
 // Direct entry without a gesture must fail; no silent advancement or fake success.
 await assert.rejects(api.speakWithPiper("First beat"),{name:"NotAllowedError"});
 assert.equal(api.hasUnlockedLearningMedia(),false);
 // The button calls prime() synchronously; the actual audio arrives much later.
 gesture=true;api.primeLearningMedia();gesture=false;
 await api.speakWithPiper("First beat","normal",1,1.08,a=>starts.push(a),"kitten-eleanor",true);
 await api.speakWithPiper("Second speaker","normal",1,1,a=>starts.push(a),"kitten-frank",true);
 assert.equal(audios.length,1);
 assert.equal(starts.length,2);
 assert.equal(starts[0],starts[1]);
 assert.equal(audios[0].playbackRate,1);
 assert.equal(audios[0].preservesPitch,true);
 assert.equal(api.hasUnlockedLearningMedia(),true);
 // A later platform denial must revoke claimed permission and allow retry.
 allowPlayback=false;
 await assert.rejects(api.speakWithPiper("Third beat"),{name:"NotAllowedError"});
 assert.equal(api.hasUnlockedLearningMedia(),false);
 allowPlayback=true;gesture=true;api.primeLearningMedia();gesture=false;
 await api.speakWithPiper("Third beat","normal",1,1,a=>starts.push(a));
 assert.equal(starts.length,3);
 assert.equal(audios.length,1);
 api.stopPiperSpeech();
});

test("Kitten pronounces TV and known initialisms as vowel-bearing letter names, not bare consonants",()=>{
 const worker=fs.readFileSync("web-spa/src/teacher/learningPiper.worker.ts","utf8");
 const section=worker.slice(worker.indexOf("const ONES="),worker.indexOf("type ProsodyClause="));
 const api=vm.runInNewContext(stripTypeScriptTypes(section,{mode:"strip"})+";({lookupWord,textToTokenIds})");
 // Mirror actual CMU/Misaki entries: tv is absent, while ai and id are ordinary words.
 const dict={the:"ðə",my:"mˈI",i:"ˈI",ai:"ˈI",id:"ˈɪd",usb:"jˈuˈɛsbˈi",is:"ɪz"};
 const vocab=Object.fromEntries(Array.from("tˈi vðəmIzAdɪj uɛsbpʤkjɑɹf").map((c,i)=>[c,i+1]));
 assert.equal(api.lookupWord("TV",dict),"tˈi vˈi");
 assert.equal(api.lookupWord("tv",dict),"tˈi vˈi");
 assert.equal(api.lookupWord("TVs",dict),"tˈi vˈiz");
 assert.equal(api.lookupWord("TV's",dict),"tˈi vˈiz");
 assert.equal(api.lookupWord("AI",dict),"ˈA ˈI");
 assert.equal(api.lookupWord("ID",dict),"ˈI dˈi");
 assert.equal(api.lookupWord("MY",dict),"mˈI");
 assert.equal(api.lookupWord("I",dict),"ˈI");
 assert.equal(api.lookupWord("id",dict),"ˈɪd");
 assert.equal(api.lookupWord("USB",dict),"jˈu ˈɛs bˈi");
 const enc=s=>Array.from(s,c=>vocab[c]).filter(x=>typeof x==="number");
 assert.deepEqual(Array.from(api.textToTokenIds("The TV is",dict,vocab)),[0,...enc("ðə tˈi vˈi ɪz"),0]);
});
