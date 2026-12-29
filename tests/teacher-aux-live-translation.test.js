import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
import {rolldown} from "rolldown";
const read=path=>readFileSync(path,"utf8");
async function compileCjs(entry){
 const bundle=await rolldown({input:entry,external:()=>true});
 const {output}=await bundle.generate({format:"cjs"});
 await bundle.close();
 return output[0].code;
}
const hookCjs=await compileCjs("web-spa/src/live/useAuxiliaryLiveSession.ts");
const suggestedRepliesCjs=await compileCjs("web-spa/src/live/useSuggestedReplies.ts");
const page=read("web-spa/src/teacher/LivePage.tsx");
const hook=read("web-spa/src/live/useAuxiliaryLiveSession.ts");
const captions=read("web-spa/src/friends/FriendCallCaptions.tsx");
const provider=read("web-spa/src/live/secondLiveProvider.ts");
const bubbles=read("web-spa/src/friends/FriendCallBubbleList.tsx");

test("teacher voice and fortuneKind calls activate dedicated Live 4 auxiliary WS only when active and not text",()=>{
 assert.match(page,/import \{useAuxiliaryLiveSession\} from "\.\.\/live\/useAuxiliaryLiveSession"/);
 assert.match(page,/useAuxiliaryLiveSession\(sessionActive,false,guestAuxiliaryToken\)/);
 assert.match(page,/const sessionActive=\["requesting-mic","connecting","listening","speaking","ending","reporting"\]/);
 assert.match(hook,/if\(!active\|\|textMode\|\|\(!guestToken&&!geminiKey\(\)\)\)return/);
 assert.match(hook,/startAuxiliarySession\(guestToken\)/);
 assert.match(hook,/return stopAuxiliarySession/);
 assert.match(page,/fortuneKind/);
});

test("auxiliary lifecycle starts only for an active voice call with BYOK or a guest grant and cleans up on transition",()=>{
 const module={exports:{}},events=[];
 let previous,cleanup,key="";
 const react={useEffect(effect,deps){
  if(previous&&deps.every((value,index)=>Object.is(value,previous[index])))return;
  cleanup?.();previous=deps;cleanup=effect();
 }};
 const dependencies={
  react,
  "../lib/runtime":{geminiKey:()=>key},
  "./secondLiveProvider":{
   startAuxiliarySession:token=>events.push(["start",token]),
   stopAuxiliarySession:()=>events.push(["stop"])
  }
 };
 vm.runInNewContext(hookCjs,{
  module,exports:module.exports,require:name=>dependencies[name]
 });
 const render=module.exports.useAuxiliaryLiveSession;
 render(false,false,"guest-token"); // idle even if a token exists
 render(true,true,"guest-token"); // text mode
 render(true,false); // missing both credentials
 assert.deepEqual(events,[]);
 render(true,false,"guest-token");
 render(true,false,"guest-token");
 assert.deepEqual(events,[["start","guest-token"]],"one socket per unchanged active call");
 render(false,false,"guest-token");
 assert.deepEqual(events,[["start","guest-token"],["stop"]],"hangup closes the guest socket");
 render(false,false);
 key="byok-test";
 render(true,true);
 assert.equal(events.length,2,"BYOK cannot open a text-only call helper");
 render(true,false);
 render(true,false);
 render(true,true);
 assert.deepEqual(events,[["start","guest-token"],["stop"],["start",undefined],["stop"]]);
 render(true,false);
 cleanup?.();
 assert.deepEqual(events,[["start","guest-token"],["stop"],["start",undefined],["stop"],["start",undefined],["stop"]],"unmount closes the active helper");
});

test("teacher and friend share streaming captions and separately generated turn-bound hints",()=>{
 const friend=read("web-spa/src/friends/FriendLiveConversation.tsx");
 for(const view of [page,friend]){
  assert.match(view,/<FriendCallCaptions\b/);
  assert.match(view,/completedAssists=\{replyHints\.assists\}/);
 }
 assert.match(captions,/const enabled=translationEnabled\?\?localEnabled/);
 assert.match(captions,/historicalTranslationsRef\.current\.set\(turn\.id\|\|"caption:"\+index,partsRef\.current\)/);
 assert.match(bubbles,/historicalTranslations\.get\(turnId\)/);
 assert.match(captions,/advance\(currentReply,false\)/);
 assert.match(captions,/translateWithProvider\(part\.source,source,nativeLanguage/);
 assert.match(captions,/browser!\.instance!\.translate\(part\.source\)/);
 const hints=read("web-spa/src/live/useSuggestedReplies.ts");
 assert.match(hints,/suggestWithProvider\(turns,language,nativeLanguage,controller\.signal\)/);
 assert.doesNotMatch(provider,/teacher_turn_assist|withFallback|translateCallSentence|generateReplyHints/);
 assert.match(provider,/task:"translate"/);assert.match(provider,/task:"suggest"/);
});

test("teacher uses independent settings, validates the completed output and stays below the TSX budget",()=>{
 assert.match(page,/useSuggestedReplies\(\{language:s\.targetLanguage,nativeLanguage:s\.nativeLanguage,guestAuxiliary:(?:Boolean\(guestAuxiliaryToken\)|!!guestAuxiliaryToken)\}\)/);
 assert.match(page,/if\(_turn\.hasValidOutput&&_turn\.output\?\.trim\(\)\)replyHints\.generate\(completedTurns\)/);
 assert.ok(Buffer.byteLength(page)<=26000,"teacher/LivePage.tsx exceeds 26000 B");
});


test("latest hints deduplicate repeated callbacks, ignore stale results and reset safely",async()=>{
 const slots=[],effects=[],requests=[];
 let cursor=0,first=true;
 const react={
  useState(initial){const i=cursor++;if(!(i in slots))slots[i]=typeof initial==="function"?initial():initial;return [slots[i],next=>{slots[i]=typeof next==="function"?next(slots[i]):next}]},
  useRef(initial){const i=cursor++;if(!(i in slots))slots[i]={current:initial};return slots[i]},
  useCallback(fn){return fn},
  useEffect(fn){if(first)effects.push(fn)}
 };
 const dependencies={
  react,
  "../lib/runtime":{geminiKey:()=>"test-key"},
  "./secondLiveProvider":{suggestWithProvider:(turns,_language,_native,signal)=>new Promise(resolve=>requests.push({id:turns.at(-1).id,resolve,signal}))}
 };
 const module={exports:{}};
 const js=suggestedRepliesCjs;
 vm.runInNewContext(js,{module,exports:module.exports,require:name=>dependencies[name],localStorage:{getItem:()=>null},AbortController});
 const render=()=>{cursor=0;const hook=module.exports.useSuggestedReplies({language:"英文"});if(first){first=false;for(const effect of effects)effect()}return hook};
 render();let hook=render();
 const a={id:"a",output:"How are you?"},b={id:"b",output:"How are you?"};
 hook.generate([a]);hook.generate([a]);hook.generate([a,b]);
 assert.equal(requests[0].signal.aborted,true);
 assert.deepEqual(requests.map(r=>r.id),["a","b"],"one request per completed ID even when the text is identical");
 requests[1].resolve([{text:"Fine",translation:"很好"}]);
 await Promise.resolve();await Promise.resolve();
 requests[0].resolve([{text:"Great",translation:"很棒"}]);
 await Promise.resolve();await Promise.resolve();
 hook=render();
 assert.equal(hook.assists.has("a"),false);
 assert.equal(hook.assists.get("b").replies[0].text,"Fine");
 hook.generate([{id:"c",output:"New turn"}]);hook.reset();
 requests[2].resolve([{text:"late",translation:"晚到"}]);
 await Promise.resolve();await Promise.resolve();
 assert.equal(render().assists.size,0,"ended session cannot repopulate state");
});


test("caption updates retain completed translations and interrupt uses the latest output",()=>{
 const effects=captions.slice(captions.indexOf(" useEffect(()=>{\n  const key=JSON.stringify"),captions.indexOf(" // Keep the spoken original readable"));
 assert.ok(effects.includes("historicalTranslationsRef.current.set"));
 const run=new Function("useEffect","translationConfigRef","streamRef","historicalTranslationsRef","partsRef","heardInputRef","cancel","reset","advance","publish","turns","currentReply","enabled","needTranslation","source","nativeLanguage","window","input","speaking",effects);
 const config={current:null},stream={current:{raw:"",closed:0,count:0,completed:"",final:false,suspended:""}},history={current:new Map()},parts={current:[]},heard={current:""};
 let cancels=0,resets=0,cursor=0;
 const slots=[],listeners=new Map();
 const win={addEventListener:(name,fn)=>listeners.set(name,fn),removeEventListener:(name,fn)=>{if(listeners.get(name)===fn)listeners.delete(name)}};
 const cancel=()=>{cancels++;history.current.clear();config.current=null;parts.current=[]};
 const reset=()=>{resets++;Object.assign(stream.current,{raw:"",completed:"",final:false,suspended:""});parts.current=[]};
 const advance=(text,final)=>{stream.current.raw=text;stream.current.final=final;parts.current=[{text}]};
 const publish=()=>{};
 const useEffect=(fn,deps)=>{const i=cursor++;const previous=slots[i];if(previous&&deps.every((v,j)=>Object.is(v,previous.deps[j])))return;previous?.cleanup?.();slots[i]={deps,cleanup:fn()}};
 const render=(turns,currentReply)=>{cursor=0;run(useEffect,config,stream,history,parts,heard,cancel,reset,advance,publish,turns,currentReply,true,true,"en","zh-TW",win,"",true)};
 render([],"First.");
 assert.equal(cancels,1);
 const first={id:"one",output:"First."};
 render([first],"");
 assert.deepEqual(history.current.get("one"),[{text:"First."}]);
 render([first],"Second.");
 render([first],"Second. More");
 assert.equal(cancels,1,"subtitle changes must not clear completed translations");
 assert.equal(resets,2,"only initial configuration and the next turn reset the stream");
 assert.equal(history.current.has("one"),true);
 listeners.get("crew-friend-call-interrupt")();
 assert.equal(stream.current.suspended,"Second. More","interrupt must use current, not initial, subtitle");
 assert.equal(resets,3,"manual interruption resets the stream once");
 assert.equal(history.current.has("one"),true);
 for(const slot of slots)slot.cleanup?.();
 assert.equal(cancels,2,"unmount cancels outstanding translation");
 assert.equal(history.current.size,0);
});

test("guest teacher generates hints from completed turns without enabling persistent page callbacks",()=>{
 assert.match(page,/teacherAuxiliary learningFeedback/);
 assert.match(page,/setGuestAuxiliaryToken\(grant.auxiliaryToken\)/);
 assert.match(page,/guestAuxiliaryToken&&sessionActive\)generateGuestHints\(live.turns\)/);
 assert.match(captions,/useKey=guestAuxiliary\|\|!!geminiKey\(\)/);
 assert.match(read("web-spa/src/live/useLiveSession.ts"),/if\(!guestModeRef\.current\)configRef\.current\.onTurnComplete/);
});

test("textbook captions use the call-scoped auxiliary provider for BYOK and signed-in grants",()=>{
 const textbook=read("web-spa/src/teacher/TextbookPage.tsx");
 const view=read("web-spa/src/teacher/TextbookCallView.tsx");
 assert.match(textbook,/useAuxiliaryLiveSession\(callRequested&&textbookCallActive\(live\.state\),false,auxiliaryToken\)/);
 assert.match(textbook,/<GuestLiveStarter role="teacher" memberOnly teacherAuxiliary/);
 assert.match(textbook,/onGrant=\{async grant=>\{setAuxiliaryToken\(grant\.auxiliaryToken\);setMemberGranted\(true\);await live\.start\(grant\)/);
 assert.match(textbook,/onMeteredContinuation:grant=>setAuxiliaryToken\(grant\.auxiliaryToken\)/);
 assert.match(textbook,/memberAutoStarted\.current=false;setAuxiliaryToken\(undefined\);setMemberGranted\(false\)/);
 assert.match(textbook,/guestAuxiliary=\{Boolean\(auxiliaryToken\)\}/);
 assert.match(view,/<FriendCallCaptions guestAuxiliary=\{guestAuxiliary\}/);
});
