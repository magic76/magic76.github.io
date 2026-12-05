import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
import {transformSync} from "esbuild";
const read=path=>readFileSync(path,"utf8");
const page=read("web-spa/src/teacher/LivePage.tsx");
const hook=read("web-spa/src/live/useAuxiliaryLiveSession.ts");
const captions=read("web-spa/src/friends/FriendCallCaptions.tsx");
const provider=read("web-spa/src/live/secondLiveProvider.ts");
const bubbles=read("web-spa/src/friends/FriendCallBubbleList.tsx");

test("teacher voice and fortuneKind calls activate dedicated Live 4 auxiliary WS only when active and not text",()=>{
 assert.match(page,/import \{useAuxiliaryLiveSession\} from "\.\.\/live\/useAuxiliaryLiveSession"/);
 assert.match(page,/useAuxiliaryLiveSession\(sessionActive,false,true\)/);
 assert.match(page,/const sessionActive=\["requesting-mic","connecting","listening","speaking","ending","reporting"\]/);
 assert.match(hook,/if\(!active\|\|textMode\|\|!geminiKey\(\)\)return/);
 assert.match(hook,/startAuxiliarySession\(teacherTurnMode\)/);
 assert.match(hook,/return stopAuxiliarySession/);
 assert.match(page,/fortuneKind/);
});

test("teacher captions use one completed-turn request; the friend and no-key paths retain their existing translator",()=>{
 assert.match(page,/<FriendCallCaptions\b/);
 assert.match(page,/completedAssists=\{replyHints\.assists\}/);
 assert.match(captions,/const enabled=\(translationEnabled\?\?localEnabled\)&&!completedAssists/);
 assert.match(bubbles,/completedAssists\.get\(turnId\|\|""\)\?\.translation/);
 assert.match(bubbles,/renderTranslation\(turn\.output\?\.trim\(\)\|\|"",!showCurrentOutput&&latestAiKey===turn\.index,turn\.id\)/);
 assert.match(captions,/translateWithProvider\(part\.source,source,nativeLanguage/);
 assert.match(captions,/browser!\.instance!\.translate\(part\.source\)/);
 const hints=read("web-spa/src/live/useSuggestedReplies.ts");
 assert.match(hints,/requestTeacherTurnAssist\(turns,language,nativeLanguage,translate,suggest\)/);
 assert.match(hints,/assists:combinedTranslation!==undefined&&geminiKey\(\)\?assists:undefined/);
 assert.match(hints,/if\(epoch\.current!==scope\)return/);
 const combined=provider.slice(provider.indexOf("export async function requestTeacherTurnAssist"));
 assert.match(combined,/await active\.request\(/);
 assert.doesNotMatch(combined,/withFallback|translateCallSentence|generateReplyHints/);
 assert.match(provider,/AUX_PROVIDER_FLAG="koolo_aux_live_provider"/);
 assert.match(provider,/catch\{return http\(\)\}/);
});

test("teacher uses the combined settings, validates the completed output and stays below the TSX budget",()=>{
 assert.match(page,/useSuggestedReplies\(\{language:s\.targetLanguage,nativeLanguage:s\.nativeLanguage,combinedTranslation:display\.enabled\}\)/);
 assert.match(page,/if\(_turn\.hasValidOutput&&_turn\.output\?\.trim\(\)\)replyHints\.generate\(completedTurns\)/);
 assert.ok(Buffer.byteLength(page)<=26000,"teacher/LivePage.tsx exceeds 26000 B");
});


test("teacher assistance survives speech fragments and repeated output without crossing turn IDs",async()=>{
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
  "../teacher/targetLanguages":{TARGET_LANGUAGES:[{value:"英文",code:"en"}]},
  "./secondLiveProvider":{requestTeacherTurnAssist:(turns)=>new Promise(resolve=>requests.push({id:turns.at(-1).id,resolve})),suggestWithProvider:()=>{throw Error("unexpected friend request")}}
 };
 const module={exports:{}};
 const source=read("web-spa/src/live/useSuggestedReplies.ts");
 const js=transformSync(source,{loader:"ts",format:"cjs",target:"es2022"}).code;
 vm.runInNewContext(js,{module,exports:module.exports,require:name=>dependencies[name],localStorage:{getItem:()=>null}});
 const render=()=>{cursor=0;const hook=module.exports.useSuggestedReplies({language:"英文",combinedTranslation:true});if(first){first=false;for(const effect of effects)effect()}return hook};
 render();let hook=render();
 const a={id:"a",output:"How are you?"},b={id:"b",output:"How are you?"};
 hook.generate([a]);hook.generate([a]);hook.onInputSpeech();hook.generate([a,b]);
 assert.deepEqual(requests.map(r=>r.id),["a","b"],"one request per completed ID even when the text is identical");
 requests[1].resolve({translation:"第二輪",replies:[{text:"Fine",translation:"很好"}]});
 await Promise.resolve();await Promise.resolve();
 requests[0].resolve({translation:"第一輪",replies:[{text:"Great",translation:"很棒"}]});
 await Promise.resolve();await Promise.resolve();
 hook=render();
 assert.equal(hook.assists.get("a").translation.value,"第一輪");
 assert.equal(hook.assists.get("a").replies[0].text,"Great");
 assert.equal(hook.assists.get("b").translation.value,"第二輪");
 assert.equal(hook.assists.get("b").replies[0].text,"Fine");
 hook.generate([{id:"c",output:"New turn"}]);hook.reset();
 requests[2].resolve({translation:"late",replies:[]});
 await Promise.resolve();await Promise.resolve();
 assert.equal(render().assists.size,0,"ended session cannot repopulate state");
});
