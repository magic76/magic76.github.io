import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import {rolldown} from "rolldown";
import {parseAuxiliaryCorrections} from "../web-spa/src/live/learningFeedback.mjs";

const secondLiveProviderBundle=await rolldown({input:"web-spa/src/live/secondLiveProvider.ts",external:()=>true});
const {output:[{code:secondLiveProviderCjs}]}=await secondLiveProviderBundle.generate({format:"cjs"});
await secondLiveProviderBundle.close();

// Execute the real TS provider module with only its network/clock dependencies replaced.
function harness({mode="live-ws",startError=false,send,clock=false,key="test-key"}={}){
 const sessions=[],timeouts=new Map();
 let nextTimer=0,httpTranslations=0,httpHints=0;
 const storage=new Map([["koolo_aux_live_provider",mode]]);
 const localStorage={getItem:key=>storage.get(key)||null,setItem:(key,value)=>storage.set(key,value)};
 class Session{
  constructor(options){this.options=options;this.ready=false;this.running=false;this.stops=0;sessions.push(this)}
  async start(){if(startError)throw new Error("cannot connect");this.ready=true;this.running=true;this.options.onState?.("ready")}
  async stop(){this.stops++;this.ready=false;this.running=false}
  sendText(prompt){if(send)send(this,prompt);return true}
 }
 const window={CrewLive:{Session}};
 const fallback={
  translateCallSentence:async(_sentence,_source,_target,onText)=>{httpTranslations++;onText("HTTP translation");return "HTTP translation"},
  generateReplyHints:async()=>{httpHints++;return [{text:"HTTP first",translation:"一"},{text:"HTTP second",translation:"二"}]}
 };
 const parseSuggestedReplies=(value,minReplies=2)=>{
  if(!Array.isArray(value?.replies))return [];
  const valid=value.replies.filter(row=>typeof row?.text==="string"&&typeof row?.translation==="string"&&row.text.trim()&&row.translation.trim());
  return valid.length>=minReplies?valid.slice(0,3):[];
 };
 const dependencies={
  "../lib/runtime":{ensureLive:async()=>{},geminiKey:()=>key},
  "../lib/meteredGuestVoice":{meteredGuestOptions:token=>{assert.ok(!token?.startsWith("koolo-relay-v1."),"real relay behavior is exercised separately");return {}}},
  "./suggestReplies":{parseSuggestedReplies},
  "./learningFeedback.mjs":{parseAuxiliaryCorrections},
  "../friends/callTranslate":{translateCallSentence:fallback.translateCallSentence},
  "./replyHintText":{generateReplyHints:fallback.generateReplyHints}
 };
 const module={exports:{}};
 const js=secondLiveProviderCjs;
 const context={module,exports:module.exports,require:name=>{
  if(!(name in dependencies))throw new Error("unexpected dependency: "+name);
  return dependencies[name];
 },window,localStorage,DOMException,console,
  setTimeout:(fn,delay)=>clock?(timeouts.set(++nextTimer,{fn,delay}),nextTimer):setTimeout(fn,delay),
  clearTimeout:id=>clock?timeouts.delete(id):clearTimeout(id)
 };
 vm.runInNewContext(js,context,{filename:"secondLiveProvider.js"});
 const api=module.exports;
 const translate=async(onText=()=>{})=>api.translateWithProvider("Hello","en","zh-TW",onText,new AbortController().signal);
 const suggest=()=>api.suggestWithProvider([{input:"Hello",output:"How are you?"}],"en","zh-TW");
 return {api,window,storage,sessions,translate,suggest,timeouts,stats:()=>({httpTranslations,httpHints})};
}
const settle=async()=>{for(let i=0;i<50;i++)await Promise.resolve()};
function result(session,request,value,complete=true){
 const ack=session.options.onToolCall({name:request.task==="translate"?"deliver_translation":request.task==="correct"?"deliver_corrections":"deliver_replies",args:{requestId:request.requestId,...value}});
 if(complete)session.options.onTurnComplete({output:""});
 return ack;
}
test("translation and hints share exactly one silent Live 4 socket, with separate structured requests",async t=>{
 const calls=[];
 const h=harness({send:(session,prompt)=>{
  const request=JSON.parse(prompt);calls.push(request);
  const response=request.task==="translate"?{translation:"你好"}:{replies:[{text:"Hi",translation:"嗨"}]};
  assert.equal(result(session,request,response).ok,true);
 }});
 h.api.startAuxiliarySession();t.after(()=>h.api.stopAuxiliarySession());
 assert.equal(await h.translate(),"你好");assert.equal((await h.suggest()).length,1);
 assert.deepEqual(calls.map(call=>call.task),["translate","suggest"]);
 assert.notEqual(calls[0].requestId,calls[1].requestId);
 assert.equal(h.sessions.length,1);const options=h.sessions[0].options;
 assert.equal(options.textOnly,true);assert.equal(options.auxiliaryToolMode,true);
 assert.equal(options.tools[0].functionDeclarations.length,3);
 assert.equal(options.models.join(","),"gemini-4-live");assert.equal(options.maxLiveAttempts,1);
 assert.deepEqual(h.stats(),{httpTranslations:0,httpHints:0});
});
test("tool arguments display immediately while next task waits for turn completion",async t=>{
 const calls=[];
 const h=harness({send:(session,prompt)=>calls.push({session,request:JSON.parse(prompt)})});
 h.api.startAuxiliarySession();t.after(()=>h.api.stopAuxiliarySession());
 const first=h.translate();await settle();const hint=h.suggest();
 const second=h.api.translateWithProvider("Next","en","zh-TW",()=>{},new AbortController().signal);
 const {session,request}=calls[0];
 assert.equal(result(session,request,{translation:"你好"},false).ok,true);
 assert.equal(await first,"你好");await settle();assert.equal(calls.length,1);
 session.options.onTurnComplete({output:""});await settle();
 assert.equal(calls[1].request.sentence,"Next");
 assert.equal(result(session,request,{translation:"舊譯文"},false).ok,false);
 assert.equal(result(session,calls[1].request,{translation:"下一句"}).ok,true);
 assert.equal(await second,"下一句");await settle();
 assert.equal(calls[2].request.task,"suggest");
 result(session,calls[2].request,{replies:[{text:"Hi",translation:"嗨"}]});
 assert.equal((await hint).length,1);assert.equal(h.sessions.length,1);
 const stats=h.api.getAuxiliaryTimings();assert.equal(stats.length,3);
 assert.ok(stats.every(row=>row.resultMs!==null&&row.queueMs>=0&&row.totalMs>=row.resultMs));
 assert.deepEqual(h.stats(),{httpTranslations:0,httpHints:0});
});
test("failed startup never falls back to HTTP",async t=>{
 const h=harness({startError:true});h.api.startAuxiliarySession();t.after(()=>h.api.stopAuxiliarySession());
 await assert.rejects(h.translate(),/cannot connect|auxiliary/);
 assert.deepEqual(h.stats(),{httpTranslations:0,httpHints:0});
});
for(const event of ["onTerminal","onError"]){
 test("mid-request "+event+" rejects without affecting any other socket",async t=>{
  const h=harness({send:session=>session.options[event](new Error("disconnect"))});
  h.api.startAuxiliarySession();t.after(()=>h.api.stopAuxiliarySession());
  await assert.rejects(h.translate(),/auxiliary/);assert.deepEqual(h.stats(),{httpTranslations:0,httpHints:0});
 });
}
test("aborted queued work never sends another request",async t=>{
 const calls=[];
 const h=harness({send:(session,prompt)=>calls.push({session,request:JSON.parse(prompt)})});
 h.api.startAuxiliarySession();t.after(()=>h.api.stopAuxiliarySession());
 const first=h.translate();await settle();
 const controller=new AbortController();
 const hint=h.api.suggestWithProvider([{id:"a",output:"Hi"}],"英文","zh-TW",controller.signal);
 const rejected=assert.rejects(hint,/Aborted/);controller.abort();
 result(calls[0].session,calls[0].request,{translation:"你好"});
 await first;await rejected;assert.equal(calls.length,1);
});
test("10-second timeout closes old socket and late tools cannot resolve the next translation",async t=>{
 const calls=[];
 const h=harness({clock:true,send:(session,prompt)=>calls.push({session,request:JSON.parse(prompt)})});
 h.api.startAuxiliarySession();t.after(()=>h.api.stopAuxiliarySession());
 const first=h.translate(),rejected=assert.rejects(first,/auxiliary timeout/);
 const second=h.api.translateWithProvider("Next","en","zh-TW",()=>{},new AbortController().signal);
 await settle();const deadline=[...h.timeouts.values()].find(timer=>timer.delay===10000);assert.ok(deadline);
 deadline.fn();await rejected;await settle();
 const old=calls[0],current=calls[1];
 assert.notEqual(old.session,current.session);assert.ok(old.session.stops>0);
 assert.equal(result(old.session,old.request,{translation:"舊譯文"}).ok,false);
 old.session.options.onState("stopped");old.session.options.onError(new Error("late"));
 result(current.session,current.request,{translation:"新譯文"});
 assert.equal(await second,"新譯文");
 assert.equal(await h.api.translateWithProvider("Next","en","zh-TW",()=>{},new AbortController().signal),"新譯文");
 assert.equal(calls.length,2);assert.deepEqual(h.stats(),{httpTranslations:0,httpHints:0});
});
test("after a valid tool result a stuck turn retires the socket after a short grace period",async t=>{
 const calls=[];
 const h=harness({clock:true,send:(session,prompt)=>calls.push({session,request:JSON.parse(prompt)})});
 h.api.startAuxiliarySession();t.after(()=>h.api.stopAuxiliarySession());
 const first=h.translate();await settle();const second=h.suggest();
 result(calls[0].session,calls[0].request,{translation:"你好"},false);
 assert.equal(await first,"你好");
 const grace=[...h.timeouts.values()].find(timer=>timer.delay===2000);assert.ok(grace);
 grace.fn();await settle();assert.equal(calls.length,2);assert.ok(calls[0].session.stops>0);
 result(calls[1].session,calls[1].request,{replies:[{text:"Hi",translation:"嗨"}]});
 assert.equal((await second).length,1);
});
for(const payload of [null,{}, {translation:"  "},{translation:42}]){
 test("malformed tool translation rejects without displaying garbage or fallback: "+JSON.stringify(payload),async t=>{
  const h=harness({send:(session,prompt)=>{
   const request=JSON.parse(prompt);
   assert.equal(result(session,request,payload).ok,false);
  }});
  h.api.startAuxiliarySession();t.after(()=>h.api.stopAuxiliarySession());
  const shown=[];await assert.rejects(h.translate(value=>shown.push(value)),/invalid auxiliary tool result/);
  assert.deepEqual(shown,[]);assert.deepEqual(h.stats(),{httpTranslations:0,httpHints:0});
 });
}
for(const translation of ["这个","三公里","皇后"]){
 test("accepts nonempty translations without character filtering: "+translation,async t=>{
  const h=harness({send:(session,prompt)=>result(session,JSON.parse(prompt),{translation})});
  h.api.startAuxiliarySession();t.after(()=>h.api.stopAuxiliarySession());
  assert.equal(await h.translate(),translation);assert.deepEqual(h.stats(),{httpTranslations:0,httpHints:0});
 });
}
test("invalid hints do not cause HTTP fallback",async t=>{
 const h=harness({send:(session,prompt)=>result(session,JSON.parse(prompt),{replies:[{text:"Hi",translation:""}]})});
 h.api.startAuxiliarySession();t.after(()=>h.api.stopAuxiliarySession());
 await assert.rejects(h.suggest(),/invalid auxiliary tool result/);assert.deepEqual(h.stats(),{httpTranslations:0,httpHints:0});
});
test("legacy HTTP preference is ignored; spoken JSON is never parsed",async t=>{
 const h=harness({mode:"text-http",send:session=>session.options.onTurnComplete({output:'{"translation":"你好"}'})});
 h.api.startAuxiliarySession();t.after(()=>h.api.stopAuxiliarySession());
 await assert.rejects(h.translate(),/invalid auxiliary tool result/);
 assert.equal(h.sessions[0].options.onGenerationComplete,undefined);
 assert.deepEqual(h.stats(),{httpTranslations:0,httpHints:0});
});
test("closing the auxiliary rejects active and queued work",async()=>{
 const h=harness({clock:true});
 h.api.startAuxiliarySession();const first=h.translate(),second=h.suggest();
 const a=assert.rejects(first,/closed/),b=assert.rejects(second,/closed/);await settle();h.api.stopAuxiliarySession();
 await Promise.all([a,b]);assert.ok(h.sessions[0].stops>0);assert.deepEqual(h.stats(),{httpTranslations:0,httpHints:0});
});

test("guest auxiliary uses its one-use credential without BYOK and cannot re-redeem it",async t=>{
 const h=harness({key:"",send:(session,prompt)=>{
  const req=JSON.parse(prompt);
  result(session,req,req.task==="translate"?{translation:"你好"}:req.task==="correct"?{corrections:[{original:"I goes",corrected:"I go",explanation:"Subject agreement",type:"grammar"}]}:{replies:[{text:"Hi",translation:"嗨"}]});
 }});
 h.api.startAuxiliarySession("ephemeral-auxiliary-test");t.after(()=>h.api.stopAuxiliarySession());
 assert.equal(await h.translate(),"你好");assert.equal((await h.suggest()).length,1);
 assert.equal(h.sessions.length,1);assert.equal(h.sessions[0].options.guestAccessToken,"ephemeral-auxiliary-test");
 assert.equal(h.sessions[0].options.tools[0].functionDeclarations.length,3);
 assert.equal((await h.api.correctWithProvider("I goes.",[],"en","zh-TW"))[0].corrected,"I go");
 h.sessions[0].options.onTerminal();
 await assert.rejects(h.suggest(),/credential spent/);
 assert.equal(h.sessions.length,1);
});

test("strict corrections share the BYOK socket, keep multiple exact spans and allow an empty result",async t=>{
 const calls=[];
 const h=harness({send:(session,prompt)=>{
  const request=JSON.parse(prompt);calls.push(request);
  if(request.task==="correct"){
   const corrections=request.input==="I go."?[]:[
    {original:"does you",corrected:"do you",explanation:"Subject agreement.",type:"grammar"},
    {original:"how how how",corrected:"how",explanation:"Repetition.",type:"natural"},
    {original:"invented",corrected:"wrong",explanation:"Not present.",type:"wording"}
   ];
   assert.equal(result(session,request,{corrections}).ok,true);
  }else result(session,request,{translation:"你好"});
 }});
 h.api.startAuxiliarySession();t.after(()=>h.api.stopAuxiliarySession());
 const fixes=await h.api.correctWithProvider("So how how how does you",[],"en","zh-TW");
 assert.equal(fixes.length,2);assert.equal(fixes[0].original,"how how how");assert.equal(fixes[1].corrected,"do you");
 assert.equal((await h.api.correctWithProvider("I go.",[],"en","zh-TW")).length,0);
 assert.equal(await h.translate(),"你好");assert.equal(h.sessions.length,1);
 assert.equal(calls.map(v=>v.task).join(","),"correct,correct,translate");
});

test("BYOK auxiliary opens on first real task, not when the main call starts",async t=>{
 const h=harness({send:(session,prompt)=>result(session,JSON.parse(prompt),{translation:"你好"})});
 h.api.startAuxiliarySession();t.after(()=>h.api.stopAuxiliarySession());
 await settle();assert.equal(h.sessions.length,0);
 assert.equal(await h.translate(),"你好");assert.equal(h.sessions.length,1);
});
test("BYOK auxiliary stopped before a task never opens a socket",async()=>{
 const h=harness();h.api.startAuxiliarySession();h.api.stopAuxiliarySession();await settle();
 assert.equal(h.sessions.length,0);
});
test("server-issued one-use grant retains eager auxiliary setup",async t=>{
 const h=harness({key:""});h.api.startAuxiliarySession("ephemeral-auxiliary-test");t.after(()=>h.api.stopAuxiliarySession());
 await settle();assert.equal(h.sessions.length,1);
});

test("reply suggestions send two bounded exchanges unless the latest turn explicitly refers back",async t=>{
 const calls=[];
 const h=harness({send:(session,prompt)=>{
  const req=JSON.parse(prompt);calls.push(req);
  result(session,req,{replies:[{text:"I'll check.",translation:"我會確認。"}]});
 }});
 h.api.startAuxiliarySession();t.after(()=>h.api.stopAuxiliarySession());
 const turns=Array.from({length:7},(_,i)=>({input:`Learner ${i} `+"a".repeat(500),output:`Teacher ${i} `+"b".repeat(650)}));
 await h.api.suggestWithProvider(turns,"en","zh-TW");
 assert.equal(calls[0].recent.length,2);
 assert.ok(calls[0].recent[0].learner.startsWith("Learner 5 "));
 assert.equal(calls[0].recent[0].learner.length,350);
 assert.equal(calls[0].recent[1].friend.length,500);
 for(const [input,output] of [["What I mentioned earlier.","Could you confirm?"],["好啊","剛剛那個例子，你會怎麼說？"],["はい","さっきの例はどうですか？"]]){
  await h.api.suggestWithProvider([...turns.slice(0,-1),{input,output}],"en","zh-TW");
  assert.equal(calls.at(-1).recent.length,5);
  assert.ok(calls.at(-1).recent[0].learner.startsWith("Learner 2 "));
  assert.deepEqual(calls.at(-1).recent.at(-1),{learner:input,friend:output});
 }
 assert.equal((await h.api.suggestWithProvider([{input:"Hi"}],"en","zh-TW")).length,0);
 assert.equal(calls.length,4);
 assert.equal(h.sessions.length,1);
});

test("correction review skips acknowledgements and sends only one previous turn; short errors still receive review",async t=>{
 const calls=[];
 const h=harness({send:(session,prompt)=>{
  const request=JSON.parse(prompt);calls.push(request);
  result(session,request,{corrections:[{original:"He go",corrected:"He goes",explanation:"Third-person agreement.",type:"grammar"}]});
 }});
 h.api.startAuxiliarySession();t.after(()=>h.api.stopAuxiliarySession());
 for(const input of ["Yes.","OK","Thank you!","嗯","  "])assert.equal((await h.api.correctWithProvider(input,[],"英文","zh-TW")).length,0);
 assert.equal(h.sessions.length,0);
 const history=[{input:"old private subject",output:"old teacher context"},{input:"other topic",output:"more old context"},{input:"I live in Taipei.",output:"What does your friend do?"}];
 const fixes=await h.api.correctWithProvider("He go.",history,"英文","zh-TW");
 assert.equal(fixes[0].corrected,"He goes");
 assert.equal(calls.length,1);assert.equal(calls[0].recent.length,1);
 assert.equal(calls[0].recent[0].friend,history[2].output);
 assert.doesNotMatch(JSON.stringify(calls[0]),/old private subject|more old context/);
 assert.match(calls[0].instructions,/do not skip an error merely because meaning is understandable/);
 assert.equal((await h.api.correctWithProvider("He go.",[{input:"Please don't correct me."},...history],"en","zh-TW")).length,0);
 assert.equal(calls.length,1);
 await h.api.correctWithProvider("He go.",[{input:"Please don't correct me."},...history,{input:"Please correct me again."}],"en","zh-TW");
 assert.equal(calls.length,2);
});
