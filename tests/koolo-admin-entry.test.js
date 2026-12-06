const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const read=p=>fs.readFileSync(p,"utf8");
test("Mine admin entry is gated by a server-authorized capability",()=>{
 const page=read("web-spa/src/pages/MeSectionPage.tsx");
 const entry=read("web-spa/src/pages/KooloAdminEntry.tsx");
 const endpoint=read("functions/api/usage/admin.ts");
 assert.match(page,/<MyAccountGroups items=\{items\}\/>/);
 assert.match(read("web-spa/src/pages/MyAccountGroups.tsx"),/<KooloAdminEntry>/);
 const shared=read("web-spa/src/lib/adminDisplayAccess.ts");
 assert.match(entry,/fetchAdminDisplayAccess\(\)/);
 assert.match(entry,/setAuthorized\(allowed\)/);
 assert.match(shared,/fetch\("\/api\/usage\/admin"/);
 assert.match(shared,/typeof value\?\.admin!=="boolean"/);
 assert.match(entry,/if\(!authorized\)return null/);
 assert.match(entry,/to="\/usage"/);
 assert.doesNotMatch(entry,/shanliyoung|KOOLO_ADMIN_EMAILS/);
 assert.match(endpoint,/await verifyAccess\(request,env\)/);
 assert.match(endpoint,/"Cache-Control":"no-store"/);
});

test("unreleased paid account entries mount only inside the verified admin group until rollout",()=>{
 const page=read("web-spa/src/pages/MyAccountGroups.tsx");
 const entry=read("web-spa/src/pages/KooloAdminEntry.tsx");
 assert.match(page,/const PAID_ACCOUNT_FEATURES_PUBLIC=false/);
 const paid=page.slice(page.indexOf("function PaidAccountRows"),page.indexOf("export function MyAccountGroups"));
 const mine=page.slice(page.indexOf("export function MyAccountGroups"));
 for(const route of ["/me/voice-credits","/me/orders"]){
  assert.ok(paid.includes('to="'+route+'"'),route);
  assert.ok(!mine.includes('to="'+route+'"'),route);
 }
 assert.doesNotMatch(paid+mine,/useSummary\(|\/api\/fortune\/reports|\/api\/voice\/credits/);
 assert.match(read("web-spa/src/fortune/PurchasedReportsPage.tsx"),/\/api\/fortune\/reports/);
 assert.match(read("web-spa/src/pages/VoiceCreditsPage.tsx"),/\/api\/voice\/credits/);
 assert.match(mine,/\{PAID_ACCOUNT_FEATURES_PUBLIC&&<section[^\n]+<PaidAccountRows\/>/);
 assert.match(mine,/<KooloAdminEntry>\{!PAID_ACCOUNT_FEATURES_PUBLIC&&<PaidAccountRows\/>\}<\/KooloAdminEntry>/);
 assert.ok(entry.indexOf("if(!authorized)return null")<entry.lastIndexOf("{children}"));
 assert.match(mine,/to="\/purchase-info"/);
 assert.doesNotMatch(mine,/to="\/fortune\/premium"/);
 assert.match(read("web-spa/src/pages/MeSectionPage.tsx"),/to:"\/fortune\/purchases"/);
 assert.match(read("web-spa/src/fortune/HistoryPage.tsx"),/<Navigate to="\/fortune\/purchases" replace\/>/);
});
