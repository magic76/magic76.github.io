import test from "node:test";
import assert from "node:assert/strict";
import {candidates,validateLevels,allowedUrl,run,BriefingRateLimitError,generateBriefingJson} from "../scripts/generate-language-news.mjs";
import {mkdtemp,readFile,writeFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {readFileSync} from "node:fs";
import {spawnSync} from "node:child_process";
const now=Date.parse("2026-12-07T08:00:00Z");
const item={url:"https://www.nasa.gov/news/a",title:"A space project",abstract:"A public source description.",publishedAt:"2026-12-06T00:00:00Z"};
const lesson=n=>({title:"News",titleZh:"新聞",text:Array(n).fill("word").join(" "),translation:"中文翻譯",words:[{word:"one",meaning:"一"},{word:"two",meaning:"二"}],questions:["What happened?","What do you think?"]});
const levels={A1:lesson(20),A2:lesson(40),B1:lesson(60),B2:lesson(90)};
test("news discovery rejects untrusted hosts, old/future items and duplicate URLs",()=>{
 assert.equal(allowedUrl("https://nasa.gov.evil.test/a"),false);
 assert.equal(allowedUrl("http://nasa.gov/a"),false);
 assert.equal(candidates([item,{...item,url:item.url+"?tracking=1"},{...item,url:"https://evil.test/a"},{...item,url:"https://nasa.gov/b",publishedAt:"2027-01-01"},{...item,url:"https://nasa.gov/c",publishedAt:"2026-11-01"}],now).length,1);
 assert.equal(candidates([item],now,[item.url]).length,0);
});
test("all four levels must have bounded reading, vocabulary and questions",()=>{
 assert.ok(validateLevels(levels));assert.equal(validateLevels({...levels,B2:lesson(4)}),false);assert.equal(validateLevels({A1:lesson(20)}),false);
});
test("unavailable sources or key never replace last published edition",async t=>{
 const dir=await mkdtemp(join(tmpdir(),"news-"));t.after(()=>rm(dir,{recursive:true,force:true}));
 const last=JSON.stringify({date:"2026-12-06",articles:[],seen:[]});await writeFile(join(dir,"latest.json"),last);
 await assert.rejects(run({dir,key:"",now}),/key unavailable/);
 await assert.rejects(run({dir,key:"test",now,request:async()=>({ok:false,status:503})}),/No validated news/);
 assert.equal(await readFile(join(dir,"latest.json"),"utf8"),last);
});
test("real feed metadata is mapped to a four-level edition and published once",async t=>{
 const dir=await mkdtemp(join(tmpdir(),"news-"));t.after(()=>rm(dir,{recursive:true,force:true}));
 const xml="<rss><channel><item><title>Space project</title><link>https://www.nasa.gov/news/a</link><pubDate>Sun, 06 Dec 2026 00:00:00 GMT</pubDate><description>A public source description.</description></item></channel></rss>";
 const request=async url=>url.includes("generativelanguage")?{ok:true,json:async()=>({candidates:[{content:{parts:[{text:JSON.stringify(levels)}]}}]})}:{ok:true,text:async()=>xml};
 const d=await run({dir,key:"test",now,request});
 assert.equal(d.articles.length,1);assert.deepEqual(d.articles[0].levels,levels);
 assert.equal(d.articles[0].url,item.url);assert.equal(d.date,"2026-12-07");
 const next=await run({dir,key:"test",now,request});assert.equal(next.articles.length,1);
});

test("scheduled news uses the existing Shorts generation secret, not a separate briefing or user key",()=>{
 const workflow=readFileSync(new URL("../.github/workflows/crew-briefing-daily.yml",import.meta.url),"utf8");
 const generator=readFileSync(new URL("../scripts/generate-language-news.mjs",import.meta.url),"utf8");
 assert.match(workflow,/GEMINI_API_KEY: \$\{\{ secrets\.GEMINI_API_KEY \}\}/);
 assert.doesNotMatch(workflow,/secrets\.CREW_BRIEFING_GEMINI_KEY/);
 assert.match(generator,/key=process\.env\.GEMINI_API_KEY/);
 assert.doesNotMatch(generator,/process\.env\.CREW_BRIEFING_GEMINI_KEY/);
});

const threeItems="<rss><channel>"+[1,2,3].map(n=>'<item><title>Space project '+n+'</title><link>https://www.nasa.gov/news/'+n+'</link><pubDate>Sun, 06 Dec 2026 00:00:00 GMT</pubDate><description>A public source description.</description></item>').join("")+"</channel></rss>";
test("rate limit stops all further news candidates; retains existing edition or publishes only validated partial results",async t=>{
 const dir=await mkdtemp(join(tmpdir(),"news-"));t.after(()=>rm(dir,{recursive:true,force:true}));
 const path=join(dir,"latest.json"),last=JSON.stringify({date:"2026-12-06",articles:[],seen:[]});
 await writeFile(path,last);
 for(const successCount of [0,1]){
  let attempts=0;
  const request=async url=>{
   if(!url.includes("generativelanguage"))return {ok:true,text:async()=>threeItems};
   attempts++;
   return attempts<=successCount?{ok:true,json:async()=>({candidates:[{content:{parts:[{text:JSON.stringify(levels)}]}}]})}:{ok:false,status:429};
  };
  await assert.rejects(run({dir,key:"test",now,request}),BriefingRateLimitError);
  assert.equal(attempts,successCount+1);
  const result=await readFile(path,"utf8");
  if(!successCount)assert.equal(result,last);
  else assert.equal(JSON.parse(result).articles.length,1);
 }
});
test("shared generation uses the supported model and JSON without deprecated sampling parameters",async t=>{
 const original=process.env.CREW_BRIEFING_MODEL;
 delete process.env.CREW_BRIEFING_MODEL;
 t.after(()=>{if(original===undefined)delete process.env.CREW_BRIEFING_MODEL;else process.env.CREW_BRIEFING_MODEL=original});
 const result=await generateBriefingJson("test","test",async(url,options)=>{
  assert.match(url,/models\/gemini-3\.5-flash-lite:generateContent$/);
  assert.deepEqual(JSON.parse(options.body).generationConfig,{responseMimeType:"application/json"});
  return {ok:true,json:async()=>({candidates:[{content:{parts:[{text:"hidden",thought:true},{text:"{}"}]}}]})};
 });
 assert.deepEqual(result,{});
});
test("workflow preserves independent skill generation on ordinary error, but skips it for a shared Gemini 429",()=>{
 const workflow=readFileSync(new URL("../.github/workflows/crew-briefing-daily.yml",import.meta.url),"utf8");
 assert.match(workflow,/CREW_BRIEFING_MODEL: gemini-3\.5-flash-lite/);
 const shell=workflow.split("        run: |\n")[1].split("        env:")[0];
 for(const status of [0,1,75]){
  const script='node() { if [[ "$1" == "scripts/generate-language-news.mjs" ]]; then return '+status+'; else echo SKILLS_CALLED; fi; }\n'+shell;
  const result=spawnSync("bash",["-c",script],{encoding:"utf8"});
  assert.equal(result.status,status===0?0:1);
  assert.equal(result.stdout.includes("SKILLS_CALLED"),status!==75);
 }
});
