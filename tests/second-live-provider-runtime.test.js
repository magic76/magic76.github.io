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
test("connected auxiliary WS supplies both translation and reply hints without HTTP",async()=>{
 const h=harness({send:(session,prompt)=>{
  const task=JSON.parse(prompt).task;
  const response=task==="translate"?{translation:"你好"}:{replies:[{text:"I'm fine",translation:"我很好"},{text:"How about you?",translation:"你呢"}]};
  session.options.onGenerationComplete(JSON.stringify(response));
 }});
 h.api.startAuxiliarySession();
 assert.equal(await h.translate(),"你好");
 assert.equal((await h.suggest()).length,2);
 assert.deepEqual(h.stats(),{httpTranslations:0,httpHints:0});
 assert.equal(h.sessions.length,1);
 assert.equal(h.sessions[0].options.textOnly,true);
 assert.equal(h.sessions[0].options.tools,undefined);
 h.api.stopAuxiliarySession();
 await settle();
});
test("session.start failure falls back to HTTP translation",async()=>{
 const h=harness({startError:true});
 h.api.startAuxiliarySession();
 assert.equal(await h.translate(),"HTTP translation");
 assert.equal(h.stats().httpTranslations,1);
 h.api.stopAuxiliarySession();
});
for(const event of ["onTerminal","onError"]){
 test("mid-request "+event+" falls back and never stops the main session",async()=>{
  const h=harness({send:session=>session.options[event](new Error("disconnect"))});
  h.api.startAuxiliarySession();
  assert.equal(await h.translate(),"HTTP translation");
  assert.equal(h.stats().httpTranslations,1);
  h.api.stopAuxiliarySession();
 });
}
test("10-second silent WS request times out into HTTP fallback",async()=>{
 const h=harness({clock:true});
 h.api.startAuxiliarySession();
 const task=h.translate();
 await settle();
 const timeout=[...h.timeouts.values()].find(timer=>timer.delay===10000);
 assert.ok(timeout,"request deadline must be armed");
 timeout.fn();
 assert.equal(await task,"HTTP translation");
 assert.equal(h.stats().httpTranslations,1);
 h.api.stopAuxiliarySession();
});
test("queued translation ignores late output and close events from its timed-out socket",async t=>{
 const sent=[];
 const h=harness({clock:true,send:(session,prompt)=>sent.push({session,sentence:JSON.parse(prompt).sentence})});
 const shown=[];
 const translate=sentence=>h.api.translateWithProvider(sentence,"en","zh-TW",value=>shown.push(value),new AbortController().signal);
 h.api.startAuxiliarySession();
 t.after(()=>h.api.stopAuxiliarySession());
 const first=translate("first sentence");
 const second=translate("second sentence");
 await settle();
 assert.deepEqual(sent.map(call=>call.sentence),["first sentence"]);
 const oldSession=sent[0].session;
 const deadline=[...h.timeouts.values()].find(timer=>timer.delay===10000);
 assert.ok(deadline,"first request has a deadline");
 deadline.fn();
 assert.equal(await first,"HTTP translation");
 await settle();
 assert.deepEqual(sent.map(call=>call.sentence),["first sentence","second sentence"]);
 const current=sent[1].session;
 assert.notEqual(current,oldSession,"queued request must use a fresh connection");
 assert.ok(oldSession.stops>0,"timed-out connection is closed");

 oldSession.options.onGenerationComplete(JSON.stringify({translation:"舊譯文"}));
 oldSession.options.onState("stopped");
 oldSession.options.onError(new Error("late connection error"));
 oldSession.options.onTerminal();
 current.options.onGenerationComplete(JSON.stringify({translation:"新譯文"}));
 assert.equal(await second,"新譯文");
 assert.deepEqual(shown,["HTTP translation","新譯文"]);
 assert.equal(await translate("second sentence"),"新譯文","only the matching translation is cached");
 assert.equal(sent.length,2);
 assert.equal(h.stats().httpTranslations,1,"only the timed-out request needs HTTP fallback");
});
for(const payload of ["not json",'{"missing":"translation"}','{"translation":"  "}','{"translation":42}']){
 test("malformed translation "+payload+" falls back without displaying garbage",async()=>{
  const h=harness({send:session=>session.options.onGenerationComplete(payload)});
  const shown=[];
  h.api.startAuxiliarySession();
  assert.equal(await h.translate(value=>shown.push(value)),"HTTP translation");
  assert.deepEqual(shown,["HTTP translation"]);
  h.api.stopAuxiliarySession();
 });
}
for(const translation of ["这个","三公里","皇后"]){
 test("friend accepts nonempty translation without character filtering: "+translation,async t=>{
  const h=harness({send:session=>session.options.onGenerationComplete(JSON.stringify({translation}))});
  h.api.startAuxiliarySession();t.after(()=>h.api.stopAuxiliarySession());
  const shown=[];
  assert.equal(await h.translate(value=>shown.push(value)),translation);
  assert.deepEqual(shown,[translation]);
  assert.deepEqual(h.stats(),{httpTranslations:0,httpHints:0});
 });
}
test("too few suggestions falls back to original HTTP generator",async()=>{
 const h=harness({send:session=>session.options.onGenerationComplete('{"replies":[{"text":"Hi","translation":"嗨"}]}')});
 h.api.startAuxiliarySession();
 const hints=await h.suggest();
 assert.equal(hints[0].text,"HTTP first");
 assert.equal(h.stats().httpHints,1);
 h.api.stopAuxiliarySession();
});
test("text-http flag never constructs a secondary session",async()=>{
 const h=harness({mode:"text-http"});
 h.api.startAuxiliarySession();
 assert.equal(await h.translate(),"HTTP translation");
 assert.equal((await h.suggest())[0].text,"HTTP first");
 assert.equal(h.sessions.length,0);
 assert.equal(h.stats().httpTranslations,1);
 assert.equal(h.stats().httpHints,1);
});
test("JSON markdown fences are accepted before strict validation",()=>{
 const h=harness();
 assert.equal(h.api.parseAuxiliaryJson("\u0060\u0060\u0060json\n{\"translation\":\"你好\"}\n\u0060\u0060\u0060").translation,"你好");
});

test("teacher completes translation and hints in one Live 4 request with no HTTP",async t=>{
 const calls=[];
 const h=harness({send:(session,prompt)=>{
  calls.push(JSON.parse(prompt));
  session.options.onTurnComplete({output:JSON.stringify({translation:"你好。你今天好嗎？",replies:[{text:"I'm fine.",translation:"我很好"},{text:"How about you?",translation:"你呢"}]})});
 }});
 h.api.startAuxiliarySession(true);t.after(()=>h.api.stopAuxiliarySession());
 const result=await h.api.requestTeacherTurnAssist([{input:"Hello",output:"Hello. How are you today?"}],"英文","zh-TW",true,true);
 assert.equal(calls.length,1);
 assert.equal(calls[0].task,"teacher_turn_assist");
 assert.equal(calls[0].output,"Hello. How are you today?");
 assert.equal(calls[0].translate,true);assert.equal(calls[0].suggest,true);
 assert.equal(result.translation,"你好。你今天好嗎？");assert.equal(result.replies.length,2);
 assert.equal(h.sessions.length,1);
 assert.equal(h.sessions[0].options.models.join(","),"gemini-4-live");
 assert.equal(h.sessions[0].options.maxLiveAttempts,1);
 assert.deepEqual(h.stats(),{httpTranslations:0,httpHints:0});
});
test("teacher respects independent switches and sends no request when both are off",async t=>{
 const calls=[];
 const h=harness({send:(session,prompt)=>{
  const request=JSON.parse(prompt);calls.push(request);
  session.options.onTurnComplete({output:JSON.stringify({translation:"你好",replies:[{text:"Hi",translation:"你好"},{text:"Good morning",translation:"早安"}]})});
 }});
 h.api.startAuxiliarySession(true);t.after(()=>h.api.stopAuxiliarySession());
 const turns=[{input:"Hi",output:"Hello!"}];
 const translate=await h.api.requestTeacherTurnAssist(turns,"英文","zh-TW",true,false);
 const suggest=await h.api.requestTeacherTurnAssist(turns,"英文","zh-TW",false,true);
 const neither=await h.api.requestTeacherTurnAssist(turns,"英文","zh-TW",false,false);
 assert.equal(calls.length,2);
 assert.equal(calls[0].suggest,false);assert.equal(calls[0].recent,undefined);
 assert.equal(translate.translation,"你好");assert.equal(translate.replies.length,0);
 assert.equal(calls[1].translate,false);assert.equal(suggest.translation,"");assert.equal(suggest.replies.length,2);
 assert.equal(neither.translation,"");assert.equal(neither.replies.length,0);
 assert.deepEqual(h.stats(),{httpTranslations:0,httpHints:0});
});
test("teacher ignores HTTP-only legacy flag and does not fall back to Flash Lite after timeout",async t=>{
 const h=harness({mode:"text-http",clock:true});
 h.api.startAuxiliarySession(true);t.after(()=>h.api.stopAuxiliarySession());
 const work=h.api.requestTeacherTurnAssist([{output:"Hello"}],"英文","zh-TW",true,true);
 const rejected=assert.rejects(work,/auxiliary timeout/);
 await settle();
 assert.equal(h.sessions.length,1);
 const deadline=[...h.timeouts.values()].find(timer=>timer.delay===10000);
 assert.ok(deadline);deadline.fn();await rejected;
 assert.ok(h.sessions[0].stops>0);
 assert.deepEqual(h.stats(),{httpTranslations:0,httpHints:0});
});
test("teacher retains valid suggestions if translation is malformed and vice versa",async t=>{
 let response={translation:42,replies:[{text:"Hi",translation:"嗨"},{text:"Hello",translation:"你好"}]};
 const h=harness({send:session=>session.options.onTurnComplete({output:JSON.stringify(response)})});
 h.api.startAuxiliarySession(true);t.after(()=>h.api.stopAuxiliarySession());
 const turns=[{output:"Hello!"}];
 const first=await h.api.requestTeacherTurnAssist(turns,"英文","zh-TW",true,true);
 assert.equal(first.translation,"");assert.equal(first.replies.length,2);
 response={translation:"你好",replies:[]};
 const second=await h.api.requestTeacherTurnAssist(turns,"英文","zh-TW",true,true);
 assert.equal(second.translation,"你好");assert.equal(second.replies.length,0);
 assert.deepEqual(h.stats(),{httpTranslations:0,httpHints:0});
});

test("teacher accepts nonempty translations without character filtering and never falls back",async t=>{
 let response="这个";
 const h=harness({send:session=>session.options.onTurnComplete({output:JSON.stringify({translation:response})})});
 h.api.startAuxiliarySession(true);t.after(()=>h.api.stopAuxiliarySession());
 for(const expected of ["这个","三公里","皇后"]){
  response=" "+expected+" ";
  const result=await h.api.requestTeacherTurnAssist([{output:"Hello"}],"英文","zh-TW",true,false);
  assert.equal(result.translation,expected);
 }
 response="  ";
 assert.equal((await h.api.requestTeacherTurnAssist([{output:"Hello"}],"英文","zh-TW",true,false)).translation,"");
 assert.deepEqual(h.stats(),{httpTranslations:0,httpHints:0});
});
test("teacher waits for the final transcript rather than parsing an early generation event",async t=>{
 const h=harness({clock:true});
 h.api.startAuxiliarySession(true);t.after(()=>h.api.stopAuxiliarySession());
 const work=h.api.requestTeacherTurnAssist([{output:"Hello"}],"英文","zh-TW",true,false);
 await settle();
 const session=h.sessions[0];
 assert.equal(session.options.onGenerationComplete,undefined);
 session.options.onGenerationComplete?.('{"translation":');
 session.options.onTurnComplete({output:'{"translation":"你好"}'});
 assert.equal((await work).translation,"你好");
 assert.deepEqual(h.stats(),{httpTranslations:0,httpHints:0});
});

test("teacher preserves a single valid reply with its translation without extra model requests",async t=>{
 let calls=0;
 const h=harness({send:session=>{calls++;session.options.onTurnComplete({output:JSON.stringify({translation:"你好",replies:[{text:"Hi",translation:"嗨"},{text:"invalid",translation:""}]})})}});
 h.api.startAuxiliarySession(true);t.after(()=>h.api.stopAuxiliarySession());
 const result=await h.api.requestTeacherTurnAssist([{id:"1",output:"Hello"}],"英文","zh-TW",true,true);
 assert.equal(result.translation,"你好");assert.equal(result.replies.length,1);assert.equal(result.replies[0].text,"Hi");
 assert.equal(calls,1);assert.deepEqual(h.stats(),{httpTranslations:0,httpHints:0});
});
