const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {stripTypeScriptTypes}=require("node:module");
const root=path.join(__dirname,"..");
const read=p=>fs.readFileSync(path.join(root,p),"utf8");
test("New version notice does not interrupt any long-running Crew workflow",()=>{
 const source=read("web-spa/src/components/CrewUpdateNotice.tsx");
 const start=source.indexOf("export function canOfferCrewRefresh(");
 const end=source.indexOf("export function CrewUpdateNotice(",start);
 assert.ok(start>=0&&end>start);
 const method=stripTypeScriptTypes(source.slice(start,end),{mode:"strip"}).replace("export function","function");
 const canOffer=new Function(method+"\nreturn canOfferCrewRefresh;")();
 for(const safe of ["/","/chat","/learn","/explore","/me","/settings","/teacher/roles","/research","/en/learn","/ja/teacher/roles","/timeline/compare"]){
  assert.equal(canOffer(safe),true,safe);
 }
 for(const unsafe of ["/mate","/magic","/town","/orb","/games","/games/taboo","/en/games/1a2b",
  "/teacher/live","/friend/live","/story/live","/fortune/live","/timeline/live",
  "/teacher/board","/teacher/textbook","/teacher/course",
  "/teacher/practice","/teacher/pronunciation","/story/create","/story/edit/private",
  "/story/read/private","/story/physical","/fortune/reading",
  "/ja/magic","/en/mate","/circle","/lab/ai-talk","/explore/translate","/ja/explore/translate",
  "/teacher/pronunciation-practice","/teacher/reading-library"]){
  assert.equal(canOffer(unsafe),false,unsafe);
 }
 assert.match(source,/hasNewBuild\(latest\)/);
 assert.match(source,/refreshCrewBuild/);
});
test("Update notice is dismissible per build while manual update remains in Settings",()=>{
 const source=read("web-spa/src/components/CrewUpdateNotice.tsx");
 const css=read("web-spa/src/components/crew-update-notice.css");
 const version=read("web-spa/src/components/BuildVersion.tsx");
 assert.match(source,/dismissed === latest\.buildId/);
 assert.match(source,/localStorage\.getItem\(dismissedBuildKey\)/);
 assert.match(source,/localStorage\.setItem\(dismissedBuildKey, buildId\)/);
 assert.match(source,/aria-label=\{later\}><span aria-hidden="true">×<\/span>/);
 assert.match(css,/min-width: 44px;\s+min-height: 44px/);
 assert.match(css,/white-space: nowrap/);
 assert.match(version,/outdated && <button[^>]+onClick=\{refreshCrewBuild\}/);
});
test("Update notice stays right aligned with two visibly distinct touch controls",()=>{
 const css=read("web-spa/src/components/crew-update-notice.css");
 const notice=css.match(/^\.crew-update-notice \{([^}]+)\}/m)?.[1]??"";
 const button=css.match(/^\.crew-update-notice button \{([^}]+)\}/m)?.[1]??"";
 const later=css.match(/^\.crew-update-notice \.crew-update-later \{([^}]+)\}/m)?.[1]??"";
 assert.match(notice,/right: max\(12px, env\(safe-area-inset-right, 0px\)\)/);
 assert.doesNotMatch(notice,/margin-inline: auto|inset-inline:/);
 assert.match(button,/background: #5145c5;\s+color: #fff;/);
 assert.match(later,/width: 44px;[\s\S]+border: 1px solid[\s\S]+background: var\(--surface-alt,/);
});
test("Usage journey consists only of private, per-period distinct browser aggregates",()=>{
 const api=read("functions/api/usage/report.ts");
 const ui=read("web-spa/src/analytics/UsageDashboardPage.tsx");
 const journey=read("web-spa/src/analytics/UsageJourneySection.tsx");
 assert.match(api,/verifyAccess\(request,env\)/);
 assert.match(api,/journeyClickEvents/);
 assert.match(api,/journeyStartEvents/);
 assert.match(api,/COUNT\(DISTINCT blob2\) AS users/);
 for(const stage of ["opened","clicked","started","engaged","returned"]){
  assert.match(api,new RegExp(stage+":Number\\("));
  assert.match(journey,new RegExp('key:"'+stage+'"'));
 }
 assert.match(journey,/不是同一批人的精準轉換漏斗或次日留存率/);
 assert.match(ui,/<UsageJourneySection days=\{days\} journey=\{data\.journey\} rows=\{rows\}\/>/);
 assert.match(ui,/journey\?:JourneyCounts/);
 assert.doesNotMatch(api,/SELECT\s+blob2\s+AS\s+/);
 // Authentication and feedback have separate D1 tables and legitimate joins.
 // The anonymous Analytics Engine path must remain read-only and unjoined.
 const start=api.indexOf('if(view!==null)return respond({error:"Invalid report view"},400);');
 const end=api.indexOf("export async function onRequestPost(",start);
 assert.ok(start>=0&&end>start,"anonymous report branch must exist");
 const aggregate=api.slice(start,end);
 assert.match(aggregate,/sql\(env,"SELECT COUNT\(DISTINCT blob2\) AS users FROM crew_usage WHERE /);
 assert.doesNotMatch(aggregate,/\b(?:JOIN|INSERT\s+INTO|CREATE\s+TABLE|UPDATE|DELETE\s+FROM)\b/i);
 assert.doesNotMatch(aggregate,/\.prepare\s*\(/,"no D1 query in anonymous aggregate path");
 assert.doesNotMatch(aggregate,/SELECT\s+blob2\s+AS\s+/i);
 const home=read("web-spa/src/pages/HomePortal.tsx");
 assert.match(home,/trackUsageEvent\("home_entry_click",exhausted&&\(next==="chat"\|\|next==="learn"\)\?"settings":next==="chat"\?"friend":next\)/);
 assert.match(home,/trackUsageEvent\("home_entry_click",exhausted\?"settings":"friend"\)/);
 const rail=read("web-spa/src/pages/HomeModeRail.tsx");
 const details=[...rail.matchAll(/\{id:"(chat|learn|fortune|play)"[^\n]*entry:"([^"]+)"/g)].map(([,mode,detail])=>[mode,detail]);
 assert.deepEqual(details,[["chat","friend"],["learn","learn"],["fortune","fortune"],["play","play"]]);
});
