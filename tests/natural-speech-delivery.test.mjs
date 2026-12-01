import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {stripTypeScriptTypes} from "node:module";
import {runInNewContext} from "node:vm";
import {naturalSpeechDelivery} from "../web-spa/src/live/naturalSpeechDelivery.mjs";
import {setupFor} from "../web-spa/src/labs/talkSession.mjs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const actor=(kind,name,voice)=>({kind,name,voice,personality:"curious"});
test("delivery varies by mode and preserves language, pace and exact examples",()=>{
 for(const mode of ["friend","teacher","scene"]){
  const prompt=naturalSpeechDelivery(mode);
  assert.match(prompt,/Vary pitch, emphasis, energy and emotional tone/);
  assert.match(prompt,/brief natural pauses/);
  assert.match(prompt,/occasionally use a short interjection/);
  assert.match(prompt,/never force a filler/);
  assert.match(prompt,/Preserve the selected language mode, speaking pace, accent/);
  assert.match(prompt,/exact quoted or modeled text/);
 }
 assert.match(naturalSpeechDelivery("teacher"),/Never add praise as a filler/);
 assert.match(naturalSpeechDelivery("scene"),/fictional scene and character/);
 const precise=naturalSpeechDelivery("pronunciation");
 assert.match(precise,/Read exact target examples verbatim/);
 assert.doesNotMatch(precise,/NATURAL SPEECH DELIVERY|occasionally use/);
});
test("friend and teacher voice identities use delivery policy; reading opts out",()=>{
 const source=read("web-spa/src/live/voiceIdentity.ts");
 const js=stripTypeScriptTypes(source,{mode:"strip"}).replace(/^import.*;\s*$/gm,"").replace(/\bexport\s+(?=function|const)/g,"");
 const context={naturalSpeechDelivery};
 runInNewContext(js+"\nthis.prompt=voiceIdentityPrompt;",context);
 assert.match(context.prompt("friend","zoe","en"),/NATURAL SPEECH DELIVERY/);
 assert.match(context.prompt("teacher","emma","en"),/Keep expressiveness moderate/);
 const precise=context.prompt("teacher","emma","en",undefined,undefined,undefined,true);
 assert.match(precise,/PRECISE SPEECH DELIVERY/);
 assert.doesNotMatch(precise,/NATURAL SPEECH DELIVERY/);
 assert.match(read("web-spa/src/teacher/PronunciationPage.tsx"),/voiceIdentityPrompt\("teacher",profile\.id,target,[^\n]+undefined,undefined,true\)/);
});
test("Talk Lab keeps speech config and language guard while sharing delivery",()=>{
 const friend=actor("friend","Zoe","Leda"),teacher=actor("teacher","Emma","Kore");
 for(const [role,partner,guided,debate] of [[friend,teacher,false,false],[teacher,friend,true,false],[teacher,friend,true,true]]){
  const setup=setupFor("test-model",role,partner,"Travel in Japanese",guided,debate).setup;
  assert.equal(setup.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName,role.voice);
  assert.equal(setup.realtimeInputConfig.automaticActivityDetection.disabled,true);
  assert.match(setup.systemInstruction.parts[0].text,/NATURAL SPEECH DELIVERY/);
 }
 assert.match(read("web-spa/src/labs/talkSession.mjs"),/function sceneSetup[\s\S]*?naturalSpeechDelivery\("scene"\)/);
});
