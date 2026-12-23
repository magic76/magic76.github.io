const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {stripTypeScriptTypes}=require("node:module");
const root=path.resolve(__dirname,"..");
const src=p=>fs.readFileSync(path.join(root,p),"utf8");
const shared=src("web-spa/src/live/voiceIdentity.ts");
const bridge=src("web-spa/src/souls/soulVoice.ts");
const data=src("web-spa/src/souls/soulData.ts");
const page=src("web-spa/src/souls/SoulsPage.tsx");
const draft=src("web-spa/src/souls/SoulDraftDetails.tsx");
const chat=src("web-spa/src/souls/SoulChat.tsx");
const match=shared.match(/export const LIVE_VOICES=\[([\s\S]+?)\] as const/);
assert.ok(match,"shared Gemini Live voice pool must exist");
const voices=Array.from(match[1].matchAll(/"([^"]+)"/g),m=>m[1]);
assert.equal(voices.length,30);
const js=stripTypeScriptTypes(bridge,{mode:"strip"})
 .replace(/^import .+;\n/m,"")
 .replace(/\bexport\s+function\s+/g,"function ");
const mod={exports:{}};
const normalizeLiveVoice=voice=>voices.find(x=>x.toLowerCase()===String(voice||"").toLowerCase())||"Kore";
new Function("module","LIVE_VOICES","normalizeLiveVoice",
 js+"\nmodule.exports={randomSoulVoice,soulVoiceLabel};")(mod,voices,normalizeLiveVoice);
const {randomSoulVoice,soulVoiceLabel}=mod.exports;

test("every random index is one of the 30 shared Gemini Live prebuilt voices",()=>{
 for(let i=0;i<30;i++){
  const candidate=randomSoulVoice(undefined,()=>i/30);
  assert.equal(candidate,voices[i]);
 }
 assert.equal(randomSoulVoice(undefined,()=>1),voices[29]);
 assert.equal(randomSoulVoice(undefined,()=>-1),voices[0]);
 assert.equal(randomSoulVoice(undefined,()=>NaN),voices[0]);
});

test("shuffle never repeats the current supported voice",()=>{
 for(const previous of voices){
  const options=new Set();
  for(let i=0;i<29;i++){
   const v=randomSoulVoice(previous,()=>i/29);
   assert.ok(voices.includes(v));
   assert.notEqual(v,previous);
   options.add(v);
  }
  assert.equal(options.size,29);
 }
});

test("voice labels normalize older or missing choices rather than crashing",()=>{
 assert.equal(soulVoiceLabel("aoede"),"Aoede");
 assert.equal(soulVoiceLabel(undefined),"Kore");
 assert.equal(soulVoiceLabel("not-a-voice"),"Kore");
});

test("new Soul voice is picked once on photo selection and saved independently of personality",()=>{
 assert.match(page,/setDraftVoice\(previous=>randomSoulVoice\(previous\)\)/);
 assert.match(page,/voice:draftVoice,photos:\[draft\]/);
 assert.doesNotMatch(page,/voice:persona\[personality\]\[2\]/);
 const create=page.slice(page.indexOf("async function create("),page.indexOf("async function choose("));
 assert.match(create,/await save\(s\)/);
 assert.match(create,/voice:draftVoice/);
 const session=src("web-spa/src/live/useLiveSession.ts");
 assert.match(chat,/voice:normalizeLiveVoice\(soul\.voice\)/);
 assert.match(session,/const selectedVoice=voiceRoleKey\?await resolveCharacterVoice\([^\n]+\):configRef\.current\.voice;/);
 assert.match(session,/openingPrompt:continuation\?\.answer\?resumeReply\(continuation\.answer\):continuation\?"":resumeRun\?\.restore\?checkpointOpening\(resumeRun\.prefix,memoryConfig\.languageDirective\):sessionContext\.openingPrompt,voice:selectedVoice/);
});

test("existing Souls only reroll after an explicit click and persist via original IndexedDB",()=>{
 assert.match(page,/async function rerollSavedVoice\(\)/);
 assert.match(page,/await update\(id,current=>\(\{\.\.\.current,voice:randomSoulVoice\(current\.voice\)\}\)\)/);
 assert.match(page,/onClick=\{\(\)=>void rerollSavedVoice\(\)\}/);
 assert.match(page,/重新連接 Live 時生效/);
 assert.match(data,/voice:string/);
 assert.match(data,/indexedDB\.open\("crew-souls-local-v1",1\)/);
 assert.match(draft,/onClick=\{\(\)=>setDraftVoice\(previous=>randomSoulVoice\(previous\)\)\}/);
});

test("custom character catalog selection retains the exact provider ID and uses Live 4 without changing grant authority",()=>{
 const picker=src("web-spa/src/souls/CustomFriendVoicePicker.tsx");
 const custom=src("web-spa/src/souls/CustomFriendsPage.tsx");
 const session=src("web-spa/src/live/useLiveSession.ts");
 const preview=src("web-spa/src/teacher/teacherVoicePreview.ts");
 assert.match(picker,/fetchLiveVoiceCatalog\(geminiKey\(\),controller.signal\)/);
 assert.match(picker,/value=\{v.id\}/);
 assert.match(picker,/customCharacterVoiceId:value/);
 assert.match(picker,/request.current\?\.abort\(\);stopPreview.current\?\.\(\)/);
 assert.match(custom,/voice:validVoiceId\(v.voice\)\?v.voice:"Kore"/);
 assert.match(chat,/customVoiceId:custom&&validVoiceId\(soul.voice\)\?soul.voice:undefined/);
 assert.match(session,/memoryConfig.pageKey.startsWith\("friend-soul-"\)&&memoryConfig.customVoiceId&&\(!grant\|\|grant.model==="gemini-4-live"\)/);
 assert.match(session,/voice:memoryConfig.customVoiceId,models:\["gemini-4-live"\]/);
 assert.ok(session.indexOf('...(grant?{models:[grant.model]')>session.indexOf('voice:memoryConfig.customVoiceId'));
 assert.match(preview,/catalogVoice&&\(!validVoiceId\(catalogVoice\)\|\|!await checkAdminLiveAccess\(\)\)/);
 assert.match(preview,/customVoice&&!validVoiceId\(customVoice\)/);
 assert.match(preview,/selectedVoice=catalogVoice\|\|customVoice\|\|await resolveCharacterVoice/);
 assert.doesNotMatch(picker,/getUserMedia|trackUsageEvent|\/api\/voice\/character-voices/);
});
