const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const root=path.resolve(__dirname,".."),read=p=>fs.readFileSync(path.join(root,p),"utf8");

test("Settings defaults to Gemini 4 Live and preserves older explicit choices",()=>{
 const settings=read("web-spa/src/pages/SettingsPage.tsx"),store=read("web-spa/src/store/teacherStore.ts");
 for(const id of ["gemini-3.8-live","gemini-3.1-flash-live-preview"]){
  assert.match(settings,new RegExp(id));assert.match(store,new RegExp(id));
 }
 assert.match(settings,/setLiveModel/);
 assert.match(store,/liveModel:validateLiveModel/);
 assert.match(store,/DEFAULT_LIVE_MODEL:LiveModel="gemini-4-live"/);
 assert.match(store,/read\("liveModelV2",DEFAULT_LIVE_MODEL\)/);
 assert.match(settings,/<option value=\{EXPERIMENTAL_LIVE_MODEL\}>Gemini 4 Live \(Default\)/);
});
test("Legacy admin opt-in still rechecks admin capability; public default is independent",async()=>{
 const {stripTypeScriptTypes}=require("node:module"),vm=require("node:vm");
 const source=stripTypeScriptTypes(read("web-spa/src/live/adminLiveModel.ts"),{mode:"strip"}).replace(/\bexport\s+/g,"");
 const data=new Map();
 let requests=0,admin=true,fail=false;
 const api=vm.runInNewContext("(function(){"+source+";return {readAdminLiveModel,writeAdminLiveModel,resolveAdminLiveModel};})()",{
  localStorage:{getItem:key=>data.get(key)||null,setItem:(key,value)=>data.set(key,value),removeItem:key=>data.delete(key)},
  fetch:async(url,options)=>{requests++;assert.equal(url,"/api/usage/admin");assert.equal(options.cache,"no-store");assert.equal(options.credentials,"same-origin");if(fail)throw Error("offline");return {ok:true,json:async()=>({admin})}}
 });
 assert.equal(await api.resolveAdminLiveModel(),null);assert.equal(requests,0);
 assert.equal(api.writeAdminLiveModel(true),true);
 assert.equal(await api.resolveAdminLiveModel(),"gemini-4-live");
 admin=false;assert.equal(await api.resolveAdminLiveModel(),null);
 admin=true;fail=true;assert.equal(await api.resolveAdminLiveModel(),null);
 fail=false;assert.equal(await api.resolveAdminLiveModel(),"gemini-4-live");
 assert.equal(api.writeAdminLiveModel(false),false);
 assert.equal(await api.resolveAdminLiveModel(),null);assert.equal(requests,4);
 const settings=read("web-spa/src/pages/SettingsPage.tsx"),hook=read("web-spa/src/live/useLiveSession.ts");
 assert.match(settings,/<option value=\{EXPERIMENTAL_LIVE_MODEL\}>Gemini 4 Live/);
 assert.match(hook,/teacherVoiceSession&&!grant\?await resolveAdminLiveModel\(\):null/);
 assert.match(hook,/grant\?\{models:\[grant\.model\]/);
});
test("Live audio and preview use the chosen model, never automatically switch for A-B tests",()=>{
 const hook=read("web-spa/src/live/useLiveSession.ts"),preview=read("web-spa/src/teacher/teacherVoicePreview.ts");
 const types=read("web-spa/src/lib/runtime.ts");
 assert.ok(hook.includes("models:teacherVoiceSession?[useTeacherStore.getState().liveModel]:undefined"));
 assert.ok(hook.includes("maxLiveAttempts:teacherVoiceSession?1:2"));
 assert.match(types,/models\?:string\[\]/);
 assert.match(preview,/const model=useTeacherStore\.getState\(\)\.liveModel/);
 assert.doesNotMatch(preview,/const model="gemini-3\.8-live"/);
});
test("Crew Friend and Crew Teacher persona do not impose British, Taiwanese or other English accents",()=>{
 const identity=read("web-spa/src/live/voiceIdentity.ts");
 const f=read("web-spa/src/friends/FriendLiveConversation.tsx");
 assert.match(identity,/const voiceAccent=accent\?\?"auto"/);
 assert.doesNotMatch(identity,/const friendAccent:/);
 assert.doesNotMatch(identity,/const teacherAccent:/);
 assert.match(f,/buildAccentPrompt\(language,region,accentStrength,customAccent\)/);
 assert.match(identity,/When speaking the learner's SELECTED target language/);
 assert.match(identity,/Follow the session language policy, including permitted native-language explanations/);
 assert.doesNotMatch(identity,/Always respond in the learner's SELECTED target language/);
});

test("Textbook uses the selected teacher model, mapped voice and delivery preferences without a generic opening",()=>{
 const hook=read("web-spa/src/live/useLiveSession.ts"),page=read("web-spa/src/teacher/TextbookPage.tsx");
 const scope=hook.slice(hook.indexOf("const teacherVoiceSession="),hook.indexOf("const levelSetting="));
 assert.match(scope,/pageKey==="teacher_textbook"/);
 assert.match(page,/voice:normalizeLiveVoice\(voice\),promptRoleId:profile.id/);
 assert.match(page,/voiceIdentityPrompt\("teacher",profile.id,language\)/);
 assert.match(page,/buildAccentPrompt\(language,accentRegion,regionStrength,regionCustom\)/);
 assert.match(page,/const \{region:accentRegion,strength:regionStrength,custom:regionCustom\}=region/);
 assert.match(page,/buildPacePrompt\(speakingPace\)/);
 assert.match(page,/rememberPlaybackVolume:true/);
 assert.match(page,/openingPrompt:""/);
 assert.match(page,/live.sendPreparedImage\(image,prompt\)/);
});

test("admin Live module is not a static dependency of the shared call hook",()=>{
 const hook=read("web-spa/src/live/useLiveSession.ts");
 assert.doesNotMatch(hook,/from "\.\/adminLiveModel"/);
 assert.match(hook,/const resolveAdminLiveModel=\(\)=>import\("\.\/adminLiveModel"\)\.then\(m=>m\.resolveAdminLiveModel\(\)\)/);
 assert.match(hook,/const adminModel=interpreterSession&&!grant\?await resolveAdminLiveModel\(\):teacherVoiceSession&&!grant\?await resolveAdminLiveModel\(\):null/);
});
