const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path");
const {stripTypeScriptTypes}=require("node:module");
const root=path.join(__dirname,"..");
const read=p=>fs.readFileSync(path.join(root,p),"utf8");

function browserTracker(start,search="",storageMode={}){
 const src=read("web-spa/src/analytics/usage.ts").replace(/^import \{usagePlatform\} from "\.\/usagePlatform";\n/,"");
 const js=stripTypeScriptTypes(src,{mode:"strip"}).replace(/\bexport (function|const)\b/g,"$1");
 const clock={now:Date.parse(start)};
 class FakeDate extends Date{static now(){return clock.now}}
 const makeStore=(mode)=>{
  const map=new Map();
  return{
   getItem:key=>{if(mode==="blocked")throw Error("blocked");return map.get(key)??null},
   setItem:(key,value)=>{if(mode==="blocked")throw Error("blocked");if(mode!=="discard")map.set(key,String(value))},
   removeItem:key=>map.delete(key)
  };
 };
 const localStorage=makeStore(storageMode.local),sessionStorage=makeStore(storageMode.session),events=[],payloads=[];
 let nextId=0,nextTask=0;
 const listeners=new Map(),docListeners=new Map(),timers=new Map(),idles=new Map();
 const listenerApi=map=>({addEventListener:(name,fn)=>map.set(name,fn),removeEventListener:(name,fn)=>{if(map.get(name)===fn)map.delete(name)}});
 const document={referrer:"",readyState:"loading",visibilityState:storageMode.deferStartup?"visible":"hidden",...listenerApi(docListeners)};
 const browser={...listenerApi(listeners),dispatchEvent:()=>{},
  setTimeout:(fn,ms)=>{timers.set(++nextTask,{fn,ms});return nextTask},clearTimeout:id=>timers.delete(id),
  requestIdleCallback:fn=>{idles.set(++nextTask,fn);return nextTask},cancelIdleCallback:id=>idles.delete(id)};
 const location={hostname:"koolo.app",pathname:"/",search};
 const fakeFetch=(url,opts)=>{const payload=JSON.parse(opts.body);payloads.push(payload);events.push(payload.event);return Promise.resolve(new Response(null,{status:204}))};
 const tracker=new Function("Date","localStorage","sessionStorage","location","navigator","window","document","fetch","crypto","usagePlatform","Event",js+
  "\nreturn {trackAppOpen,trackUsageEvent,taipeiUsageDay,taipeiDayGap,setUsageDisabled,setDeveloperUsageMode};")(
  FakeDate,localStorage,sessionStorage,location,
  {doNotTrack:"0"}, {...browser,location},document,fakeFetch,
  {randomUUID:()=> "aab11919-1a11-4c99-a011-"+String(++nextId).padStart(12,"0")},()=>"web",class Event{});
 return {clock,events,payloads,localStorage,sessionStorage,...tracker,
  fire:name=>listeners.get(name)?.(),load:()=>{document.readyState="complete";listeners.get("load")?.()},
  idle:()=>{for(const fn of [...idles.values()])fn()},
  deadline:()=>{for(const {fn,ms} of [...timers.values()])if(ms===5000)fn()},
  hide:()=>{document.visibilityState="hidden";docListeners.get("visibilitychange")?.()}};

}
test("QA and workbench preview do not create analytics or retention events",()=>{
 for(const query of ["?qa=1","?kooloPreview=1"]){
  const t=browserTracker("2026-11-21T15:59:00.000Z",query);
  t.trackAppOpen();t.trackUsageEvent("game_completed");
  assert.deepEqual(t.events,[]);
  assert.equal(t.localStorage.getItem("crew_usage_visitor_v1"),null);
 }
});
test("Taipei dates roll at 00:00, not UTC midnight nor 24 hours",()=>{
 const t=browserTracker("2026-11-21T15:59:00.000Z");
 assert.equal(t.taipeiUsageDay(t.clock.now),"2026-11-21");
 assert.equal(t.taipeiUsageDay(Date.parse("2026-11-21T16:00:00Z")),"2026-11-22");
 assert.equal(t.taipeiDayGap("2026-11-21","2026-11-22"),1);
 assert.equal(t.taipeiDayGap("2026-11-15","2026-11-22"),7);
});
test("Same UUID survives revisits; crossing Taipei midnight emits one D1 and effective return",()=>{
 const t=browserTracker("2026-11-21T15:59:00.000Z");
 t.trackAppOpen();
 const uuid=t.localStorage.getItem("crew_usage_visitor_v1");
 assert.ok(uuid);
 assert.equal(t.events.filter(e=>e==="retention_cohort_started").length,1);
 t.clock.now=Date.parse("2026-11-21T16:02:00Z");
 t.trackAppOpen(); // Same tab: the opened flag must not block day transitions.
 assert.equal(t.localStorage.getItem("crew_usage_visitor_v1"),uuid);
 assert.equal(t.events.filter(e=>e==="user_returned").length,1);
 assert.equal(t.events.filter(e=>e==="retention_d1_returned").length,1);
 t.trackUsageEvent("game_completed");
 t.trackUsageEvent("game_completed");
 assert.equal(t.events.filter(e=>e==="user_returned_engaged").length,1);
 t.trackAppOpen();
 assert.equal(t.events.filter(e=>e==="user_returned").length,1);
 t.clock.now=Date.parse("2026-11-28T01:00:00Z");
 t.trackAppOpen();
 assert.equal(t.events.filter(e=>e==="retention_d7_returned").length,1);
 assert.equal(t.events.filter(e=>e==="retention_cohort_started").length,1);
});
test("Legacy UUID migration never forges a new cohort or an unknowable return",()=>{
 const t=browserTracker("2026-11-21T17:00:00Z");
 t.localStorage.setItem("crew_usage_visitor_v1","aab11919-1a11-4c99-a011-000000000003");
 t.localStorage.setItem("crew_usage_last_day_v1","2026-11-20");
 t.trackAppOpen();
 assert.ok(!t.events.includes("retention_cohort_started"));
 assert.ok(!t.events.includes("user_returned"));
 t.clock.now=Date.parse("2026-11-22T16:01:00Z");
 t.trackAppOpen();
 assert.ok(t.events.includes("user_returned"));
 assert.ok(!t.events.includes("retention_d1_returned"));
});
test("D1/D7 denominators use the exact eligible cohort dates and exclude today",()=>{
 const src=read("functions/api/usage/report.ts");
 const block=src.slice(src.indexOf("function taipeiReportDay("),src.indexOf("async function sql("));
 const js=stripTypeScriptTypes(block,{mode:"strip"}).replace(/\bexport (function|const)\b/g,"$1");
 const retention=new Function(js+"\nreturn retentionSummary;")();
 const rows=[
  {day:"2026-11-14",event:"retention_cohort_started",users:10},
  {day:"2026-11-15",event:"retention_cohort_started",users:12},
  {day:"2026-11-21",event:"retention_d7_returned",users:4},
  {day:"2026-11-21",event:"retention_d1_returned",users:3},
  {day:"2026-11-20",event:"retention_cohort_started",users:8},
  {day:"2026-11-22",event:"retention_d1_returned",users:99}
 ];
 assert.deepEqual(retention(rows,1,"2026-11-22"),{d1:{eligible:8,returned:3},d7:{eligible:10,returned:4}});
 assert.match(src,/formatDateTime\(timestamp, '%Y-%m-%d', 'Asia\/Taipei'\)/);
 assert.doesNotMatch(src,/SELECT\s+blob2\s+AS\s+/);
 assert.doesNotMatch(src,/JOIN crew_usage/);
});
test("Privacy opt-out clears cohort keys and analytics event contract is explicit",()=>{
 const src=read("web-spa/src/analytics/usage.ts");
 const ingest=read("functions/api/usage/event.ts");
 for(const name of ["retention_cohort_started","retention_d1_returned","retention_d7_returned","user_returned_engaged"]){
  assert.ok(src.includes('"'+name+'"')&&ingest.includes('"'+name+'"'));
 }
 assert.match(src,/\[KEY,SESSION,LAST,LOCAL_DAY,COHORT_DAY,RETURN_DAY,ENGAGED_DAY\]\.forEach/);
 assert.match(read("web-spa/src/analytics/RetentionUsagePanel.tsx"),/尚無已成熟的新訪客樣本/);
});

test("blocked or silently discarded storage does not fabricate browser or session identities",()=>{
 for(const storageMode of [{local:"blocked"},{local:"discard"},{session:"blocked"},{session:"discard"}]){
  const t=browserTracker("2026-12-04T00:00:00.000Z","",storageMode);
  t.trackAppOpen();t.trackUsageEvent("game_completed");
  t.clock.now+=3000;t.trackAppOpen();t.trackUsageEvent("game_completed");
  assert.deepEqual(t.payloads,[],JSON.stringify(storageMode));
 }
});
test("cohort, app open and later interactions share the persisted visitor and session IDs",()=>{
 const t=browserTracker("2026-12-04T00:00:00.000Z");
 t.trackAppOpen();t.trackUsageEvent("game_completed");
 t.clock.now+=3000;t.trackAppOpen();t.trackUsageEvent("game_completed");
 assert.deepEqual(t.events,["visitor_first_seen","retention_cohort_started","app_opened","game_completed","game_completed"]);
 assert.deepEqual([...new Set(t.payloads.map(p=>p.visitorId))],[t.localStorage.getItem("crew_usage_visitor_v1")]);
 assert.deepEqual([...new Set(t.payloads.map(p=>p.sessionId))],[t.sessionStorage.getItem("crew_usage_session_v1")]);
});

test("visible startup observations wait for load and idle, preserving IDs, order and dedupe",()=>{
 const t=browserTracker("2026-12-04T00:00:00.000Z","",{deferStartup:true});
 t.trackAppOpen();t.trackAppOpen();t.trackUsageEvent("pwa_install_view","nudge");t.trackUsageEvent("pwa_install_view","nudge");
 assert.deepEqual(t.events,[]);
 t.load();assert.deepEqual(t.events,[]);
 t.idle();assert.deepEqual(t.events,["visitor_first_seen","retention_cohort_started","app_opened","pwa_install_view"]);
 assert.equal(new Set(t.payloads.map(p=>p.visitorId)).size,1);
 assert.equal(new Set(t.payloads.map(p=>p.sessionId)).size,1);
 t.fire("pagehide");t.deadline();assert.equal(t.events.length,4);
});
test("startup delivery is bounded without load and flushes synchronously on gesture or exit",()=>{
 for(const release of [t=>t.deadline(),t=>t.fire("pointerdown"),t=>t.fire("pagehide"),t=>t.hide()]){
  const t=browserTracker("2026-12-04T00:00:00.000Z","",{deferStartup:true});
  t.trackAppOpen();assert.deepEqual(t.events,[]);release(t);
  assert.deepEqual(t.events,["visitor_first_seen","retention_cohort_started","app_opened"]);
  t.load();t.idle();t.deadline();assert.equal(t.events.length,3);
 }
});
test("actual interactions never wait and preserve earlier startup event order",()=>{
 const t=browserTracker("2026-12-04T00:00:00.000Z","",{deferStartup:true});
 t.trackAppOpen();t.trackUsageEvent("game_completed");
 assert.deepEqual(t.events,["visitor_first_seen","retention_cohort_started","app_opened","game_completed"]);
});
test("opt-out, test mode, and preview discard queued startup events before transmission",()=>{
 for(const suppress of [t=>{t.setUsageDisabled(true);t.setUsageDisabled(false)},t=>{t.setDeveloperUsageMode(true);t.setDeveloperUsageMode(false)}]){
  const t=browserTracker("2026-12-04T00:00:00.000Z","",{deferStartup:true});
  t.trackAppOpen();suppress(t);t.deadline();assert.deepEqual(t.events,[]);
 }
 for(const search of ["?qa=1","?kooloPreview=1"]){
  const t=browserTracker("2026-12-04T00:00:00.000Z",search,{deferStartup:true});
  t.trackAppOpen();t.deadline();assert.deepEqual(t.events,[]);
 }
});
test("startup near Taiwan midnight does not defer retention attribution",()=>{
 const t=browserTracker("2026-12-04T15:59:55.000Z","",{deferStartup:true});
 t.trackAppOpen();assert.deepEqual(t.events,["visitor_first_seen","retention_cohort_started","app_opened"]);
});
