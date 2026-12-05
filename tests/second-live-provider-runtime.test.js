import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
import {transformSync} from "esbuild";

// Execute the real TS provider module with only its network/clock dependencies replaced.
function harness({mode="live-ws",startError=false,send,clock=false}={}){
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
  "../lib/runtime":{ensureLive:async()=>{},geminiKey:()=>"test-key"},
  "./suggestReplies":{parseSuggestedReplies},
  "../friends/callTranslate":{translateCallSentence:fallback.translateCallSentence},
  "./replyHintText":{generateReplyHints:fallback.generateReplyHints}
 };
 const module={exports:{}};
 const source=readFileSync("web-spa/src/live/secondLiveProvider.ts","utf8");
 const js=transformSync(source,{loader:"ts",format:"cjs",target:"es2022"}).code;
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
test("translation and hints share exactly one silent Live 4 socket, with separate requests",async t=>{
 const calls=[];
 const h=harness({send:(session,prompt)=>{
  const request=JSON.parse(prompt);calls.push(request);
  const response=request.task==="translate"?{translation:"你好"}:{replies:[{text:"Hi",translation:"嗨"}]};
  session.options.onTurnComplete({output:JSON.stringify(response)});
 }});
 h.api.startAuxiliarySession();t.after(()=>h.api.stopAuxiliarySession());
 assert.equal(await h.translate(),"你好");assert.equal((await h.suggest()).length,1);
 assert.deepEqual(calls.map(call=>call.task),["translate","suggest"]);
 assert.equal(h.sessions.length,1);const options=h.sessions[0].options;
 assert.equal(options.textOnly,true);assert.equal(options.tools,undefined);
 assert.equal(options.models.join(","),"gemini-4-live");assert.equal(options.maxLiveAttempts,1);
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
test("queued translation takes priority over hints without interrupting active work",async t=>{
 const calls=[];
 const h=harness({send:(session,prompt)=>calls.push({session,request:JSON.parse(prompt)})});
 h.api.startAuxiliarySession();t.after(()=>h.api.stopAuxiliarySession());
 const first=h.translate();await settle();
 const hint=h.suggest();
 const second=h.api.translateWithProvider("Next","en","zh-TW",()=>{},new AbortController().signal);
 assert.equal(calls.length,1);
 const session=calls[0].session;
 session.options.onTurnComplete({output:'{"translation":"你好"}'});assert.equal(await first,"你好");await settle();
 assert.equal(calls[1].request.sentence,"Next");
 session.options.onTurnComplete({output:'{"translation":"下一句"}'});assert.equal(await second,"下一句");await settle();
 assert.equal(calls[2].request.task,"suggest");
 session.options.onTurnComplete({output:'{"replies":[{"text":"Hi","translation":"嗨"}]}'});
 assert.equal((await hint).length,1);assert.equal(h.sessions.length,1);
 assert.deepEqual(h.stats(),{httpTranslations:0,httpHints:0});
});
test("aborted queued work never sends another request",async t=>{
 const calls=[];
 const h=harness({send:(session,prompt)=>calls.push({session,request:JSON.parse(prompt)})});
 h.api.startAuxiliarySession();t.after(()=>h.api.stopAuxiliarySession());
 const first=h.translate();await settle();
 const controller=new AbortController();
 const hint=h.api.suggestWithProvider([{id:"a",output:"Hi"}],"英文","zh-TW",controller.signal);
 const rejected=assert.rejects(hint,/Aborted/);controller.abort();
 calls[0].session.options.onTurnComplete({output:'{"translation":"你好"}'});
 await first;await rejected;assert.equal(calls.length,1);
});
test("10-second timeout closes old socket and late events cannot resolve the next translation",async t=>{
 const calls=[];
 const h=harness({clock:true,send:(session,prompt)=>calls.push({session,request:JSON.parse(prompt)})});
 h.api.startAuxiliarySession();t.after(()=>h.api.stopAuxiliarySession());
 const first=h.translate(),rejected=assert.rejects(first,/auxiliary timeout/);
 const second=h.api.translateWithProvider("Next","en","zh-TW",()=>{},new AbortController().signal);
 await settle();const deadline=[...h.timeouts.values()].find(timer=>timer.delay===10000);assert.ok(deadline);
 deadline.fn();await rejected;await settle();
 const old=calls[0].session,current=calls[1].session;
 assert.notEqual(old,current);assert.ok(old.stops>0);
 old.options.onTurnComplete({output:'{"translation":"舊譯文"}'});old.options.onState("stopped");old.options.onError(new Error("late"));
 current.options.onTurnComplete({output:'{"translation":"新譯文"}'});
 assert.equal(await second,"新譯文");
 assert.equal(await h.api.translateWithProvider("Next","en","zh-TW",()=>{},new AbortController().signal),"新譯文");
 assert.equal(calls.length,2);assert.deepEqual(h.stats(),{httpTranslations:0,httpHints:0});
});
for(const payload of ["not json",'{"missing":"translation"}','{"translation":"  "}','{"translation":42}']){
 test("malformed translation rejects without displaying garbage or fallback: "+payload,async t=>{
  const h=harness({send:session=>session.options.onTurnComplete({output:payload})});
  h.api.startAuxiliarySession();t.after(()=>h.api.stopAuxiliarySession());
  const shown=[];await assert.rejects(h.translate(value=>shown.push(value)));
  assert.deepEqual(shown,[]);assert.deepEqual(h.stats(),{httpTranslations:0,httpHints:0});
 });
}
for(const translation of ["这个","三公里","皇后"]){
 test("accepts nonempty translations without character filtering: "+translation,async t=>{
  const h=harness({send:session=>session.options.onTurnComplete({output:JSON.stringify({translation})})});
  h.api.startAuxiliarySession();t.after(()=>h.api.stopAuxiliarySession());
  assert.equal(await h.translate(),translation);assert.deepEqual(h.stats(),{httpTranslations:0,httpHints:0});
 });
}
test("invalid hints do not cause HTTP fallback",async t=>{
 const h=harness({send:session=>session.options.onTurnComplete({output:'{"replies":[{"text":"Hi","translation":""}]}'})});
 h.api.startAuxiliarySession();t.after(()=>h.api.stopAuxiliarySession());
 assert.equal((await h.suggest()).length,0);assert.deepEqual(h.stats(),{httpTranslations:0,httpHints:0});
});
test("legacy HTTP-only preference is ignored; final transcript is required",async t=>{
 const h=harness({mode:"text-http",clock:true});
 h.api.startAuxiliarySession();t.after(()=>h.api.stopAuxiliarySession());
 const work=h.translate();await settle();const session=h.sessions[0];
 assert.equal(session.options.onGenerationComplete,undefined);
 session.options.onGenerationComplete?.('{"translation":');
 session.options.onTurnComplete({output:'{"translation":"你好"}'});
 assert.equal(await work,"你好");assert.deepEqual(h.stats(),{httpTranslations:0,httpHints:0});
});
test("JSON markdown fences are accepted before strict validation",()=>{
 const h=harness();assert.equal(h.api.parseAuxiliaryJson("\u0060\u0060\u0060json\n{\"translation\":\"你好\"}\n\u0060\u0060\u0060").translation,"你好");
});
test("closing the auxiliary rejects active and queued work",async()=>{
 const h=harness({clock:true});
 h.api.startAuxiliarySession();const first=h.translate(),second=h.suggest();
 const a=assert.rejects(first,/closed/),b=assert.rejects(second,/closed/);await settle();h.api.stopAuxiliarySession();
 await Promise.all([a,b]);assert.ok(h.sessions[0].stops>0);assert.deepEqual(h.stats(),{httpTranslations:0,httpHints:0});
});
