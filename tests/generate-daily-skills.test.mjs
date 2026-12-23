import test from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,readFile,writeFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {runSkills} from "../scripts/generate-daily-skills.mjs";
import {dailySkill,skillsFor,skillPractice,validGeneratedSkills} from "../web-spa/src/news/dailySkills.ts";
import {validLesson} from "../web-spa/src/news/newsData.ts";
const now=Date.parse("2026-12-08T16:00:00Z");
const article={...skillsFor("en")[0],id:"prefix-mis",title:"mis-: wrongly",titleZh:"mis-：錯誤地"};
const mock=a=>async()=>({ok:true,json:async()=>({candidates:[{content:{parts:[{text:JSON.stringify(a)}]}}]})});
async function workspace(t){const dir=await mkdtemp(join(tmpdir(),"skills-"));t.after(()=>rm(dir,{recursive:true,force:true}));return dir;}
test("daily skills append once per Taipei date, preserve original articles and recommend the new lesson",async t=>{
 const dir=await workspace(t);
 const first=await runSkills({dir,key:"test",now,request:mock(article)});
 assert.equal(first[0].date,"2026-12-09");
 assert.equal(dailySkill("en",now,first).id,article.id);
 assert.equal(skillsFor("en",first).length,15);
 assert.equal(skillsFor("ja",first).length,0);
 assert.ok(validLesson(skillPractice(first[0].article)));
 assert.deepEqual(await runSkills({dir,key:"",now,request:()=>{throw Error("must not call")}}),first);
 const next=await runSkills({dir,key:"test",now:now+86400000,request:mock({...article,id:"prefix-over",title:"over-: too much"})});
 assert.equal(next.length,2);assert.deepEqual(next[0],first[0]);
 assert.equal(dailySkill("en",now+86400000,next).id,"prefix-over");
 assert.equal(dailySkill("en",now+2*86400000,next).id,dailySkill("en",now+2*86400000).id);
});
test("bad response, duplicate id/title, unavailable key and failed request retain the archive byte-for-byte",async t=>{
 const dir=await workspace(t),path=join(dir,"daily-skills.json");
 await runSkills({dir,key:"test",now,request:mock(article)});
 const before=await readFile(path,"utf8"),later=now+86400000;
 for(const a of [article,{...article,id:"other"},{...article,id:"different",title:"New",examples:[]},skillsFor("en")[0]]){
  await assert.rejects(runSkills({dir,key:"test",now:later,request:mock(a)}),/Invalid or duplicate/);
 }
 await assert.rejects(runSkills({dir,key:"",now:later}),/key unavailable/);
 await assert.rejects(runSkills({dir,key:"test",now:later,request:async()=>({ok:false,status:503})}),/HTTP 503/);
 assert.equal(await readFile(path,"utf8"),before);
 assert.equal(validGeneratedSkills([{date:"2026-02-31",article}]),false);
 await writeFile(path,"{}");
 await assert.rejects(runSkills({dir,key:"test",now:later,request:mock(article)}),/Invalid existing/);
 assert.equal(await readFile(path,"utf8"),"{}");
});
test("generated public archive is validated and uses the existing workflow publication path",async()=>{
 const archive=JSON.parse(await readFile(new URL("../web-spa/public/language-news/daily-skills.json",import.meta.url),"utf8"));
 assert.ok(validGeneratedSkills(archive));
 const workflow=await readFile(new URL("../.github/workflows/crew-briefing-daily.yml",import.meta.url),"utf8");
 assert.match(workflow,/node --experimental-strip-types scripts\/generate-daily-skills\.mjs/);
 assert.match(workflow,/git add web-spa\/public\/language-news/);
 assert.match(workflow,/news_status.*skill_status/);
});

test("daily skill 429 makes one request and retains previous archive",async t=>{
 const dir=await workspace(t),path=join(dir,"daily-skills.json");
 await runSkills({dir,key:"test",now,request:mock(article)});
 const before=await readFile(path,"utf8");
 let attempts=0;
 await assert.rejects(runSkills({dir,key:"test",now:now+86400000,request:async()=>{attempts++;return {ok:false,status:429}}}),/HTTP 429/);
 assert.equal(attempts,1);
 assert.equal(await readFile(path,"utf8"),before);
});

test("master push validates offline without extra Gemini generation or publication",async()=>{
 const workflow=await readFile(new URL("../.github/workflows/crew-briefing-daily.yml",import.meta.url),"utf8");
 assert.match(workflow,/id: generate\s+if: github.event_name != 'push'/);
 assert.match(workflow,/id: validate\s+if: .*steps.generate.outcome == 'skipped'/);
 assert.match(workflow,/name: Commit validated content\s+if: .*github.event_name != 'push'.*steps.validate.outcome == 'success'/);
 assert.match(workflow,/schedule:\s+- cron: "53 22 \* \* \*"/);
 assert.match(workflow,/workflow_dispatch:/);
});
