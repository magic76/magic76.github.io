import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {stripTypeScriptTypes} from "node:module";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const load=async p=>import("data:text/javascript;base64,"+Buffer.from(stripTypeScriptTypes(read(p).replace(/^import type .*;\n/gm,""),{mode:"strip"})).toString("base64"));
const {skillsFor,dailySkill,skillPractice}=await load("web-spa/src/news/dailySkills.ts");
const {teacherNewsContext,validLesson}=await load("web-spa/src/news/newsData.ts");
test("fourteen original English articles have unique ids, all seven categories, valid teaching material and working skill return contexts",()=>{
 const articles=skillsFor("en");
 assert.equal(articles.length,14);
 assert.equal(new Set(articles.map(x=>x.id)).size,14);
 assert.equal(new Set(articles.map(x=>x.category)).size,7);
 for(const a of articles){
  assert.ok(a.explanationZh&&a.cautionZh&&a.answer&&a.examples.length>=3);
  const lesson=skillPractice(a);assert.ok(validLesson(lesson),a.id);
  const context=teacherNewsContext(new URLSearchParams("news=1"),{newsPractice:lesson},"英文");
  assert.equal(context.returnHref,"/news?tip="+a.id);
  assert.match(context.policy,/ENGLISH SKILL PRACTICE/);
  assert.match(context.policy,/untrusted lesson data/);
  assert.equal(teacherNewsContext(new URLSearchParams("news=1"),{newsPractice:lesson},"日文"),null);
 }
 for(const lang of ["ja","zh","ko","vi"])assert.deepEqual(skillsFor(lang),[]);
});
test("Taipei daily rotation is stable and covers the whole first edition",()=>{
 const start=Date.parse("2026-12-06T16:00:00Z");
 assert.equal(dailySkill("en",start).id,"prefix-re");
 assert.equal(dailySkill("en",start+86399999).id,"prefix-re");
 assert.equal(new Set(Array.from({length:14},(_,i)=>dailySkill("en",start+i*86400000).id)).size,14);
 assert.equal(dailySkill("ja",start),null);
});
test("skills default and news deep links preserve existing grade and voice entry",()=>{
 const page=read("web-spa/src/news/NewsPage.tsx"),panel=read("web-spa/src/news/DailySkillsPanel.tsx");
 assert.match(page,/params\.has\("article"\)\|\|params\.get\("view"\)==="news"\|\|params\.has\("level"\)/);
 assert.match(page,/!newsView\?<DailySkillsPanel/);
 assert.match(page,/NEWS_LEVELS\.map/);
 assert.match(panel,/to="\/teacher\/live\?news=1"/);
 assert.match(panel,/to="\/teacher\/pronunciation"/);
});
