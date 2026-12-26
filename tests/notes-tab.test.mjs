import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read=path=>fs.readFileSync(path,"utf8");

test("Notes is a lazy primary tab with the shared photo wall and four translated nav labels",()=>{
 const app=read("web-spa/src/App.tsx"),chrome=read("web-spa/src/components/AppChrome.tsx");
 const nav=read("web-spa/src/pages/crewNavigation.ts"),page=read("web-spa/src/pages/NotesPage.tsx");
 const learn=read("web-spa/src/pages/LearnSectionPage.tsx"),icon=read("web-spa/src/components/Icon.tsx"),wall=read("web-spa/src/pages/LearnCollectionWall.tsx"),loading=read("web-spa/src/pages/CollectionWallLoading.tsx");
 assert.match(app,/const NotesPage=lazy\(/);assert.match(app,/path="\/notes"/);
 assert.match(chrome,/id:"notes",to:"\/notes",icon:"sticky-note"/);
 assert.deepEqual([...chrome.split("const NAV_SECTIONS=[")[1].split("] as const")[0].matchAll(/id:"([^"]+)"/g)].map(m=>m[1]),["home","notes","learn","me"]);
 assert.match(nav,/if\(root==="notes"\)return "notes"/);
 assert.match(page,/LearnCollectionWall target=/);assert.match(page,/CollectionWallLoading/);assert.match(page,/native=\{ready\?native:"zh-TW"\}/);
 assert.match(wall,/CollectionWallLoading/);assert.match(loading,/learn-collection-loading/);assert.match(loading,/Array\.from\(\{length:6\}/);assert.doesNotMatch(page,/notes-skeleton/);assert.doesNotMatch(learn,/LearnCollectionWall/);assert.match(learn,/crew-learn-friend/);
 assert.match(icon,/"sticky-note":/);assert.match(icon,/strokeLinecap="round" strokeLinejoin="round"/);
 for(const {code} of JSON.parse(read("config/ui-locales.json")).locales){
  const common=JSON.parse(read(`web-spa/src/i18n/locales/${code}/common.json`));
  const teacher=JSON.parse(read(`web-spa/src/i18n/locales/${code}/teacher.json`));
  for(const key of ["notes","notesTitle"])assert.ok(common.nav[key]?.trim(),`${code}:nav.${key}`);
  for(const key of ["aiFriend","chatFriend"])assert.ok(teacher.learnSlim[key]?.trim(),`${code}:learnSlim.${key}`);
 }
});

test("Explore keeps a direct route and games and Zoe remain reachable without its primary entry",()=>{
 const app=read("web-spa/src/App.tsx"),chrome=read("web-spa/src/components/AppChrome.tsx"),menu=read("web-spa/src/components/CrewFeatureMenuPanel.tsx"),learn=read("web-spa/src/pages/LearnSectionPage.tsx");
 assert.match(app,/path="\/explore"/);assert.match(app,/path="\/games"/);
 assert.doesNotMatch(chrome,/id:"adventure"/);assert.doesNotMatch(menu,/{id:"explore",/);
 assert.match(learn,/to="\/friend\/live\?id=zoe"/);
});
