const test=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const vm=require("node:vm");
const {stripTypeScriptTypes}=require("node:module");

const read=path=>readFileSync(path,"utf8");
const gate=read("web-spa/src/onboarding/OnboardingGate.tsx");
const app=read("web-spa/src/App.tsx");
const settings=read("web-spa/src/pages/SettingsPage.tsx");
const copySrc=read("web-spa/src/onboarding/copy.ts");

test("shared guide is mounted in the React app, including Android WebView",()=>{
 assert.match(app,/const OnboardingGate=lazy\(\(\)=>import\("\.\/onboarding\/OnboardingGate"\)/);
 assert.match(app,/pathname==="\/"\|\|pathname==="\/settings"/);
 assert.match(app,/<OnboardingGate pathname=\{pathname\}\/>/);
 assert.doesNotMatch(gate,/isCrewAndroidShell\(/);
 assert.match(gate,/if\(pathname!=="\/"\)return/);
});

test("optional guide preserves existing-user marker, skip, completion and explicit replay draft",()=>{
 assert.match(gate,/if\(localStorage\.getItem\(ONBOARDING_DONE_KEY\)\)return/);
 assert.match(gate,/if\(previousCrewActivity\(\)\)/);
 assert.match(gate,/sessionStorage\.getItem\(REPLAY_SESSION_KEY\)==="1"&&sessionStorage\.getItem\(DRAFT_KEY\)/);
 assert.match(gate,/localStorage\.setItem\(ONBOARDING_DONE_KEY,begin\?"completed":"skipped"\)/);
 assert.match(gate,/onCancel=\{event=>\{event\.preventDefault\(\);finish\(false\)\}\}/);
 assert.match(gate,/if\(begin\)navigate\(destinations\[chosenGoal\]\)/);
 assert.match(gate,/onClick=\{\(\)=>finish\(true,item\.id\)\}/);
 assert.doesNotMatch(gate,/getUserMedia|requestPermission|fetch\(/);
});

test("first-run destinations open real experiences, not feature indexes",()=>{
 const routes={
  chat:"/friend/live?id=zoe&from=home",
  learn:"/teacher/live?lesson=daily_u1_l1",
  play:"/games/1a2b",
  explore:"/fortune"
 };
 for(const [goal,path] of Object.entries(routes)){
  assert.ok(gate.includes(`${goal}:"${path}"`),`${goal} must route directly to its first action`);
 }
 assert.ok(app.includes('path="/games/1a2b" element={<AppChrome'),"onboarding reaches the playable game rather than a redirect");
 assert.doesNotMatch(gate,/games\/(number-bomb|memory|taboo)/);
 assert.match(gate,/if\(begin\)navigate\(destinations\[chosenGoal\]\)/);
 assert.match(gate,/onClick=\{\(\)=>finish\(true,item\.id\)\}/);
 assert.doesNotMatch(gate,/guestTrial\.onboardingCTA|guestAvailable|fetchGuestTrialConfig/);
 assert.match(gate,/step===2\?firstAction:c.next/);
 assert.match(gate,/firstAction=\{chat:c\.firstChat,learn:c\.firstLearn,play:c\.firstPlay,explore:c\.firstExplore\}\[goal\]/);
 assert.doesNotMatch(gate,/trackUsageEvent\(|setOnboardingFirstActionPending|clearOnboardingFirstActionPending|FIRST_ACTION_KEY|onboarding_first_action/);
 assert.doesNotMatch(gate,/navigate\("\/(chat|learn|games|explore)"\)/);
});

test("settings can reopen without resetting past progress or API key",()=>{
 assert.match(settings,/REOPEN_ONBOARDING_EVENT/);
 assert.match(settings,/window\.dispatchEvent\(new Event\(REOPEN_ONBOARDING_EVENT\)\)/);
 assert.match(gate,/window\.addEventListener\(REOPEN_ONBOARDING_EVENT,onReplay\)/);
 assert.doesNotMatch(gate,/removeItem\(["']crew_teacher|clear\(\)/);
});

test("onboarding text exists in all supported interface languages",()=>{
 const locales=JSON.parse(read("config/ui-locales.json")).locales.map(x=>x.code);
 const js=stripTypeScriptTypes(copySrc.replace(/^import .*;\s*$/gm,"").replace(/\bexport\s+(?=(?:const|function|type)\b)/g,""),{mode:"strip"});
 const ctx={normalizeUiLocale:language=>locales.includes(language)?language:null};
 const {getOnboardingCopy}=vm.runInNewContext("(function(){"+js+"\nreturn {getOnboardingCopy};})()",ctx);
 const reference=Object.keys(getOnboardingCopy("en"));
 for(const locale of locales){
  const strings=getOnboardingCopy(locale);
  assert.deepEqual(Object.keys(strings).sort(),reference.slice().sort(),locale+" keys");
  for(const [key,value] of Object.entries(strings)){
   assert.ok(typeof value==="string"&&value.trim(),locale+" "+key);
   assert.doesNotMatch(value,/\bCrew\b/i,locale+" "+key+" uses Koolo branding");
  }
  assert.match(strings.firstPlay,/1A2B/,locale+" first game must match the actual destination");
  for(const key of ["firstChat","firstLearn","firstPlay","firstExplore"]){
   assert.ok(strings[key],locale+" "+key+" must be localized");
  }
 }
 assert.equal(getOnboardingCopy("zh-TW").welcomeTitle,"歡迎來到 Koolo");
 assert.equal(getOnboardingCopy("unknown").welcomeTitle,"Welcome to Koolo");
});

test("guide visible branding uses Koolo without changing persisted identifiers",()=>{
 assert.match(gate,/<strong>Koolo<\/strong>/);
 assert.match(gate,/✳<\/span> Koolo/);
 assert.match(gate,/crew_onboarding_web_v1/);
});
