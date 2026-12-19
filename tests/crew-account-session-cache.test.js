const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {stripTypeScriptTypes}=require("node:module");
const source=fs.readFileSync(path.join(__dirname,"../web-spa/src/lib/accountSession.ts"),"utf8");
function compile(fetch,clock){
 const js=stripTypeScriptTypes(source,{mode:"strip"}).replace(/^export /gm,"");
 return new Function("fetch","Date",js+"\nreturn {fetchAccountSession,invalidateAccountSession,getAssessmentMemberId,subscribeAssessmentMember};")(fetch,clock);
}
const value={enabled:true,providers:{google:true,github:false},user:{id:"u",name:"User",provider:"google"},trial:{used:1,limit:5}};
const response=(v=value)=>({ok:true,json:async()=>v});
test("account discovery shares in-flight GET and short-lived display cache",async()=>{
 let now=1000,calls=0,release;
 const gate=new Promise(resolve=>{release=resolve});
 const {fetchAccountSession:get}=compile(async(url,options)=>{
  assert.equal(url,"/api/auth/session");assert.deepEqual(options,{credentials:"same-origin",cache:"no-store"});
  calls++;await gate;return response();
 },{now:()=>now});
 const a=get(),b=get();assert.equal(calls,1);release();
 assert.deepEqual(await a,value);assert.deepEqual(await b,value);
 await get();assert.equal(calls,1);
 now+=15000;await get();assert.equal(calls,2);
});
test("logout or quota invalidation discards older in-flight response",async()=>{
 let calls=0,release;
 const gate=new Promise(resolve=>{release=resolve});
 const next={...value,user:null};
 const {fetchAccountSession:get,invalidateAccountSession:invalidate}=compile(async()=>{
  calls++;if(calls===1){await gate;return response()}return response(next);
 },{now:()=>1000});
 const old=get();const rejected=assert.rejects(old,/invalidated/);
 invalidate();assert.deepEqual(await get(),next);release();await rejected;
 assert.deepEqual(await get(),next);assert.equal(calls,2);
});
test("account cache expires at Taipei midnight and errors are never cached",async()=>{
 let now=Date.parse("2026-12-03T15:59:59Z"),calls=0;
 const {fetchAccountSession:get}=compile(async()=>{
  calls++;return calls===2?{ok:false}:response();
 },{now:()=>now});
 await get();now+=2000;
 await assert.rejects(get(),/unavailable/);
 await get();assert.equal(calls,3);
});
test("all five discovery consumers use shared GET, never cache credential POSTs",()=>{
 const base=path.join(__dirname,"../web-spa/src");
 for(const name of ["lib/useGuestTrialQuota.ts","pages/AccountPage.tsx","live/GuestLiveStarter.tsx","labs/GuestDiscussionStarter.tsx","live/guestTextQuota.ts"]){
  const code=fs.readFileSync(path.join(base,name),"utf8");
  assert.match(code,/fetchAccountSession\(\)/);assert.doesNotMatch(code,/fetch\("\/api\/auth\/session"/);
 }
 for(const name of ["live/GuestLiveStarter.tsx","labs/GuestDiscussionStarter.tsx","live/guestTextQuota.ts"]){
  const code=fs.readFileSync(path.join(base,name),"utf8");
  const request=name==="live/guestTextQuota.ts"?/fetch\("\/api\/auth\/guest-ticket",\{\s*method:"POST",credentials:"same-origin",cache:"no-store"/:/fetch\(meteredAdmin\?"\/api\/voice\/metered":"\/api\/auth\/guest-ticket",\{\s*method:"POST",credentials:"same-origin",cache:"no-store"/;
  assert.match(code,request,name);
 }
});
test("guest text quota updates invalidate shared account display cache outside the large panel",()=>{
 const hook=fs.readFileSync(path.join(__dirname,"../web-spa/src/live/guestTextQuota.ts"),"utf8");
 assert.match(hook,/function updateRemaining\(value:number\|null\)\{\s*invalidateAccountSession\(\);\s*setRemaining\(value\);/);
 assert.match(hook,/setRemaining:updateRemaining/);
 const panel=fs.readFileSync(path.join(__dirname,"../web-spa/src/live/TextChatPanel.tsx"),"utf8");
 assert.match(panel,/if\(typeof data\.remaining==="number"\)setRemaining\(data\.remaining\)/);
 assert.ok(Buffer.byteLength(panel)<26000);
});

test("assessment member is confirmed in memory only and stale responses cannot restore it",async()=>{
 let id="A",resolveOld;
 const response=()=>({ok:true,json:async()=>({enabled:true,providers:{google:true,github:true},user:id?{id,name:id,provider:"google"}:null})});
 let hold=false;
 const s=compile(async()=>{if(hold){const saved=response();await new Promise(r=>{resolveOld=r});return saved}return response()},{now:()=>1000});
 const changes=[];const unsubscribe=s.subscribeAssessmentMember(()=>changes.push(s.getAssessmentMemberId()));
 assert.equal(s.getAssessmentMemberId(),null);await s.fetchAccountSession();assert.equal(s.getAssessmentMemberId(),"A");
 s.invalidateAccountSession();assert.equal(s.getAssessmentMemberId(),null);
 hold=true;const stale=s.fetchAccountSession();const rejected=assert.rejects(stale,/Session invalidated/);s.invalidateAccountSession();hold=false;id="B";await s.fetchAccountSession();resolveOld();await rejected;
 assert.equal(s.getAssessmentMemberId(),"B");s.invalidateAccountSession();id=null;await s.fetchAccountSession();assert.equal(s.getAssessmentMemberId(),null);
 assert.deepEqual(changes,["A",null,"B",null]);unsubscribe();
});

test("installed app can refresh a cached guest after browser LINE sign-in",async()=>{
 let calls=0, release;
 const gate=new Promise(resolve=>{release=resolve});
 const {fetchAccountSession:get}=compile(async()=>{
  if(++calls===1)return response({...value,user:null});
  await gate;return response({...value,user:{id:"line-user",name:"LINE user",provider:"line"}});
 },{now:()=>1000});
 assert.equal((await get()).user,null);
 assert.equal((await get()).user,null);
 const a=get({fresh:true}),b=get({fresh:true});
 assert.equal(a,b);assert.equal(calls,2);release();
 assert.equal((await a).user.provider,"line");
 assert.equal((await get()).user.id,"line-user");
});

test("installed Koolo uses LINE verification without showing the legacy browser fallback",()=>{
 const s=fs.readFileSync(path.join(__dirname,"../web-spa/src/pages/AccountPage.tsx"),"utf8");
 assert.match(s,/href="\/api\/auth\/line\/start" onClick=\{markLineAttempt\}/);
 assert.match(s,/pwaLineHandoff\?<LinePwaSignIn/);
 const pwa=fs.readFileSync(path.join(__dirname,"../web-spa/src/pages/LinePwaSignIn.tsx"),"utf8");
 assert.match(pwa,/method="post" action="\/api\/auth\/line\/pwa"/);
 assert.match(pwa,/fetch\("\/api\/auth\/line\/pwa-finish"/);
 assert.doesNotMatch(s,/lineBrowser|start\?pwa=1/);
 assert.match(s,/fetchAccountSession\(\{fresh:true\}\)/);
});

test("the sign-in hint keeps only the last confirmed provider on this device",async()=>{
 const fs=require("node:fs"),path=require("node:path");
 const {transformWithOxc}=await import("vite");
 const hintFile=fs.readFileSync(path.join(__dirname,"../web-spa/src/pages/lastSignInMethod.ts"),"utf8");
 const {code}=await transformWithOxc(hintFile.replace(/^import .*\n/gm,"").replaceAll("export function ","function "),"sign-in-hint.ts");
 const create=new Function("localStorage","accountProviders",code+"\nreturn {readLastSignInMethod,rememberConfirmedSignIn};");
 const data=new Map();
 const store={getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)};
 const fixture={enabled:true,user:{id:"never-persist-id",name:"never-persist-name",email:"never-persist-email",provider:"google"},providers:{google:true,github:true,line:true}};
 const hint=create(store,["google","github","line"]);
 assert.equal(hint.readLastSignInMethod(),null);
 hint.rememberConfirmedSignIn(fixture);
 assert.equal(hint.readLastSignInMethod(),"google");
 hint.rememberConfirmedSignIn({...fixture,user:null});
 hint.rememberConfirmedSignIn({...fixture,enabled:false,user:{...fixture.user,provider:"github"}});
 assert.equal(hint.readLastSignInMethod(),"google");
 hint.rememberConfirmedSignIn({...fixture,user:{...fixture.user,provider:"line"}});
 assert.deepEqual([...data.values()],["line"],"no IDs, names, emails, credentials or click intents");
 const blocked=create({getItem(){throw Error("denied")},setItem(){throw Error("denied")}},["google","github","line"]);
 assert.doesNotThrow(()=>blocked.rememberConfirmedSignIn(fixture));
 assert.equal(blocked.readLastSignInMethod(),null);
 data.set([...data.keys()][0],"unknown");
 assert.equal(hint.readLastSignInMethod(),null);
 const page=fs.readFileSync(path.join(__dirname,"../web-spa/src/pages/AccountPage.tsx"),"utf8");
 assert.match(page,/useEffect\(\(\)=>\{rememberConfirmedSignIn\(state\)\}/);
 for(const provider of ["google","github","line"])assert.match(page,new RegExp('lastMethod==="'+provider+'"'));
 assert.match(page,/lastUsed=\{lastMethod==="line"\}/);
 assert.match(page,/t\("auth.existingAccountHint"\)/);
});
